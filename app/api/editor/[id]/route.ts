import { z } from "zod";
import { query } from "@/lib/db";
import { audit, fail, isResp, json, requireUser } from "@/lib/http";
import { loadInvestigation } from "@/lib/investigations";

// Editors review and approve or reject public investigations. Only an approval makes an investigation public.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser("editor"); if (isResp(u)) return u;
  const { id } = await params;
  const inv = await loadInvestigation(Number(id));
  if (!inv) return fail("Not found", 404);
  const p = z.object({ decision: z.enum(["approved", "rejected", "changes_requested", "unpublish"]), comment: z.string().max(2000).optional(), editor_assessment: z.enum(["supported", "contradicted", "mixed", "inconclusive"]).optional(), note: z.string().max(2000).optional(), category_id: z.number().int().nullable().optional() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid decision");
  const d = p.data;
  if (d.decision === "approved") {
    if (inv.status !== "done") return fail("The investigation has not finished.", 409);
    if (inv.owner_id === u.id && u.role !== "admin") return fail("Editors cannot approve their own investigations.", 403);
    await query("UPDATE investigations SET visibility='public', published_at=now(), reviewed_by=$2, editor_assessment=$3, editor_note=$4, category_id=COALESCE($5,category_id) WHERE id=$1", [inv.id, u.id, d.editor_assessment ?? null, d.note ?? null, d.category_id ?? null]);
  } else if (d.decision === "unpublish") {
    await query("UPDATE investigations SET visibility='private', published_at=NULL WHERE id=$1", [inv.id]);
  } else {
    await query("UPDATE investigations SET visibility='private' WHERE id=$1", [inv.id]);
  }
  if (d.decision !== "unpublish") await query("INSERT INTO editorial_reviews(investigation_id,editor_id,decision,comment) VALUES ($1,$2,$3,$4)", [inv.id, u.id, d.decision, d.comment ?? null]);
  await audit(u.id, "editor." + d.decision, id);
  return json({ ok: true });
}
