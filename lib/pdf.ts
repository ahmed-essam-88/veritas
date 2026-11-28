import PDFDocument from "pdfkit";
import { confidenceLevel } from "./verdict";

const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s || "");
// PDFKit's built-in fonts cannot shape Arabic. Arabic text is replaced with a placeholder and the report states it.
const t = (s: any) => { const v = String(s ?? ""); return hasArabic(v) ? v.replace(/[\u0600-\u06FF][\u0600-\u06FF\s\u064B-\u065F]*/g, "[Arabic text: see web version]") : v; };

export async function renderReportPdf(d: any, appUrl: string): Promise<Buffer> {
  const doc = new PDFDocument({ margin: 50, size: "A4", info: { Title: t(d.title).slice(0, 100), Producer: "VERITAS" } });
  const chunks: Buffer[] = [];
  doc.on("data", (c) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));
  const H = (s: string) => { doc.moveDown(0.8).font("Times-Bold").fontSize(14).fillColor("#8b1e1e").text(s).fillColor("#14110f"); doc.moveDown(0.2); };
  const P = (s: string, size = 10.5) => doc.font("Times-Roman").fontSize(size).text(t(s));

  doc.font("Times-Bold").fontSize(22).fillColor("#8b1e1e").text("VERITAS");
  doc.font("Times-Roman").fontSize(10).fillColor("#6b645a").text("Investigation report. Generated " + new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC").fillColor("#14110f");
  doc.moveDown().font("Times-Bold").fontSize(16).text(t(d.title));
  H("Final assessment");
  P(`${String(d.assessment || "pending").toUpperCase()}   (confidence: ${confidenceLevel(d.confidence)})`, 13);
  if (d.editor_assessment) P("Reviewed by an editor." + (d.editor_note ? " Editor note: " + d.editor_note : ""));
  else P("Machine-generated assessment. It has NOT been reviewed by an editor.");
  if (d.explanation) P(d.explanation);
  H("Uncertainty");
  P(d.uncertainty || "None recorded.");
  H("Original submission");
  P(d.source_url ? `URL: ${d.source_url}` : (d.original_text || "").slice(0, 1500));
  H("Claims and evidence");
  for (const c of d.claims) {
    if (doc.y > 700) doc.addPage();
    doc.moveDown(0.4).font("Times-Bold").fontSize(11).text(`${c.position + 1}. [${c.kind}${c.check_worthy ? ", checkable" : ""}] ${t(c.text)}`);
    if (c.assessment) P(`Assessment: ${c.assessment} (${confidenceLevel(c.confidence)} confidence). ${c.explanation || ""}`, 10);
    const ev = d.evidence.filter((e: any) => e.claim_id === c.id);
    for (const e of ev) {
      if (doc.y > 720) doc.addPage();
      const st = e.reviewer_stance ?? e.stance;
      doc.font("Times-Bold").fontSize(9.5).text(`  - ${st.toUpperCase()}${e.reviewer_stance ? " (reviewer)" : " (automatic)"}: ${t(e.title)}`);
      doc.font("Times-Roman").fontSize(9).fillColor("#6b645a").text(`    ${e.domain} | published/seen: ${e.published_at || "date unknown"} | credibility: ${e.credibility || "unrated"} | ${e.url}`).fillColor("#14110f");
      if (e.quote) doc.font("Times-Italic").fontSize(9).text(`    "${t(e.quote)}"`);
    }
    if (!ev.length && c.check_worthy) P("  No evidence retrieved.", 9.5);
  }
  if (d.timeline.length) { H("Timeline"); for (const ev of d.timeline.slice(0, 40)) P(`${ev.at}  ${ev.label}`, 9.5); }
  doc.moveDown(2).font("Times-Roman").fontSize(8).fillColor("#6b645a").text(`Source stances are detected with a keyword heuristic unless marked reviewer. Arabic text cannot be shown in this PDF; use the web version. ${appUrl}`);
  doc.end();
  return done;
}
