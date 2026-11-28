import { after } from "next/server";
import { query, one } from "@/lib/db";
import { audit, fail, ipOf, isResp, json, rateLimit, requireUser } from "@/lib/http";
import { enqueueInvestigation, processJobs } from "@/lib/jobs";
import { assertPublicUrl } from "@/lib/search/fetchcache";
import { ALLOWED, MAX_UPLOAD, imageMetadata, sha256, sniff } from "@/lib/upload";
import { cleanWhitespace } from "@/lib/nlp/text";

export const maxDuration = 60;

export async function GET(req: Request) {
  const u = await requireUser(); if (isResp(u)) return u;
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const folder = url.searchParams.get("folder");
  const params: any[] = [u.id]; let where = "(i.owner_id=$1 OR EXISTS (SELECT 1 FROM investigation_members m WHERE m.investigation_id=i.id AND m.user_id=$1))";
  if (q) { params.push("%" + q + "%"); where += ` AND (i.title ILIKE $${params.length} OR i.original_text ILIKE $${params.length} OR EXISTS (SELECT 1 FROM claims c WHERE c.investigation_id=i.id AND c.text ILIKE $${params.length}))`; }
  if (folder) { params.push(Number(folder)); where += ` AND i.folder_id=$${params.length}`; }
  const rows = await query<any>(`SELECT i.id,i.title,i.input_type,i.status,COALESCE(i.editor_assessment,i.assessment) AS assessment,i.confidence,i.visibility,i.folder_id,i.created_at,(i.owner_id<>$1) AS shared_with_me FROM investigations i WHERE ${where} ORDER BY i.id DESC LIMIT 200`, params);
  return json({ investigations: rows });
}

export async function POST(req: Request) {
  const u = await requireUser(); if (isResp(u)) return u;
  if (!(await rateLimit("inv:" + u.id, 30, 3600))) return fail("Hourly investigation limit reached.", 429);
  const ct = req.headers.get("content-type") || "";
  let type: string, text = "", sourceUrl: string | null = null, title = "", uploadId: number | null = null, folderId: number | null = null, categoryId: number | null = null;
  try {
    if (ct.includes("multipart/form-data")) {
      const f = await req.formData();
      type = String(f.get("type") || "");
      text = String(f.get("text") || "");
      title = String(f.get("title") || "");
      folderId = f.get("folder_id") ? Number(f.get("folder_id")) : null;
      categoryId = f.get("category_id") ? Number(f.get("category_id")) : null;
      const file = f.get("file") as File | null;
      if (type === "document" || type === "image") {
        if (!file || !file.size) return fail("Choose a file to upload.");
        if (file.size > MAX_UPLOAD) return fail("File is too large (max 4 MB).");
        const buf = Buffer.from(await file.arrayBuffer());
        const mime = sniff(buf, file.name);
        if (!mime || !ALLOWED[mime]) return fail("Unsupported file type. Allowed: PDF, TXT, MD, HTML, JPG, PNG, WEBP.");
        if (type === "image" && !mime.startsWith("image/")) return fail("That file is not an image.");
        if (type === "document" && mime.startsWith("image/")) return fail("Use the image option for images.");
        const meta = mime.startsWith("image/") ? await imageMetadata(buf, mime) : { mime, bytes: buf.length, sha256: sha256(buf) };
        const safeName = file.name.replace(/[^\w.\- \u0600-\u06FF]/g, "_").slice(0, 120);
        const up = await one<any>("INSERT INTO uploads(owner_id,filename,mime,size,sha256,data,metadata) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id", [u.id, safeName, mime, buf.length, sha256(buf), buf, JSON.stringify(meta)]);
        uploadId = up!.id;
        title = title || safeName;
        if (type === "image" && cleanWhitespace(text).length < 10) return fail("For images, add the caption or claim that accompanies the image (at least 10 characters).");
      }
    } else {
      const b = await req.json();
      type = String(b.type || ""); text = String(b.text || ""); sourceUrl = b.url ? String(b.url).trim() : null; title = String(b.title || "");
      folderId = b.folder_id ? Number(b.folder_id) : null; categoryId = b.category_id ? Number(b.category_id) : null;
    }
  } catch { return fail("Invalid request."); }
  if (!["text", "url", "document", "image"].includes(type)) return fail("Unknown input type.");
  if (type === "text") { text = text.trim(); if (text.length < 15 || text.length > 20000) return fail("Enter between 15 and 20,000 characters."); title = title || text.slice(0, 80); }
  if (type === "url") {
    try { await assertPublicUrl(sourceUrl || ""); } catch (e: any) { return fail("Invalid URL: " + e.message); }
    title = title || sourceUrl!.slice(0, 120);
  }
  if (folderId && !(await one("SELECT 1 FROM folders WHERE id=$1 AND owner_id=$2", [folderId, u.id]))) folderId = null;
  const row = await one<any>("INSERT INTO investigations(owner_id,folder_id,category_id,title,input_type,original_text,source_url,upload_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id", [u.id, folderId, categoryId, title.slice(0, 200), type, text, sourceUrl, uploadId]);
  await enqueueInvestigation(row!.id);
  await audit(u.id, "investigation.create", String(row!.id), { type }, ipOf(req));
  after(() => processJobs(1));
  return json({ id: row!.id }, 201);
}
