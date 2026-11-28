import crypto from "node:crypto";
import { one } from "./db";

export const MAX_UPLOAD = 4 * 1024 * 1024; // 4 MB (also fits serverless request limits)
export const ALLOWED: Record<string, string> = { "text/plain": "txt", "text/markdown": "md", "text/html": "html", "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Decide the real type from magic bytes. The client-supplied MIME type is never trusted. */
export function sniff(buf: Buffer, filename: string): string | null {
  if (buf.length > 4 && buf.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length > 12 && buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  const ext = filename.toLowerCase().split(".").pop();
  const head = buf.subarray(0, 2000);
  if (head.includes(0)) return null; // binary data pretending to be text
  if (ext === "md") return "text/markdown";
  if (ext === "html" || ext === "htm") return "text/html";
  if (ext === "txt") return "text/plain";
  return null;
}

export const sha256 = (b: Buffer) => crypto.createHash("sha256").update(b).digest("hex");

export async function extractUploadText(uploadId: number): Promise<{ text: string; note: string }> {
  const up = await one<any>("SELECT mime,data FROM uploads WHERE id=$1", [uploadId]);
  if (!up) throw new Error("Upload not found");
  const buf: Buffer = Buffer.from(up.data);
  if (up.mime === "application/pdf") {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return { text: String(text), note: `PDF, ${pdf.numPages} page(s)` };
  }
  if (up.mime === "text/html") {
    const { articleText } = await import("./search/providers");
    return { text: articleText(buf.toString("utf8")), note: "HTML document" };
  }
  if (up.mime.startsWith("text/")) return { text: buf.toString("utf8"), note: "Text document" };
  throw new Error("This file type has no extractable text");
}

export async function imageMetadata(buf: Buffer, mime: string) {
  const exifr = (await import("exifr")).default;
  let tags: any = null;
  try { tags = await exifr.parse(buf, { gps: true, tiff: true, exif: true, xmp: false, ifd1: false }); } catch { /* no EXIF */ }
  const pick = (k: string) => (tags && tags[k] != null ? (tags[k] instanceof Date ? tags[k].toISOString() : String(tags[k])) : null);
  return {
    mime, bytes: buf.length, sha256: sha256(buf),
    hasExif: !!tags,
    camera: [pick("Make"), pick("Model")].filter(Boolean).join(" ") || null,
    software: pick("Software"),
    capturedAt: pick("DateTimeOriginal") || pick("CreateDate"),
    modifiedAt: pick("ModifyDate"),
    gps: tags && tags.latitude != null ? { lat: tags.latitude, lon: tags.longitude } : null,
    notes: tags ? [] : ["No EXIF metadata found. Social networks and messaging apps usually strip it, so absence proves nothing."],
  };
}
