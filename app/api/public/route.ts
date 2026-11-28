import { query } from "@/lib/db";
import { json } from "@/lib/http";

// Search editor-approved (published) investigations only.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim(); const cat = url.searchParams.get("category"); const as = url.searchParams.get("assessment");
  const params: any[] = []; let where = "i.visibility='public'";
  if (q) { params.push("%" + q + "%"); where += ` AND (i.title ILIKE $${params.length} OR EXISTS (SELECT 1 FROM claims c WHERE c.investigation_id=i.id AND c.text ILIKE $${params.length}))`; }
  if (cat) { params.push(cat); where += ` AND c2.slug=$${params.length}`; }
  if (as && ["supported", "contradicted", "mixed", "inconclusive"].includes(as)) { params.push(as); where += ` AND COALESCE(i.editor_assessment,i.assessment)=$${params.length}`; }
  const rows = await query<any>(`SELECT i.id,i.title,COALESCE(i.editor_assessment,i.assessment) AS assessment,i.confidence,i.published_at,i.lang,c2.slug AS category,c2.name_en,c2.name_ar
     FROM investigations i LEFT JOIN categories c2 ON c2.id=i.category_id WHERE ${where} ORDER BY i.published_at DESC NULLS LAST LIMIT 100`, params);
  return json({ investigations: rows });
}
