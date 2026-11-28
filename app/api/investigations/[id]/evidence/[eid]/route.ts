import { z } from "zod";
import { currentUser, hasRole } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { audit, canEdit, fail, json } from "@/lib/http";
import { loadInvestigation } from "@/lib/investigations";
import { assessClaim, assessInvestigation } from "@/lib/verdict";
import { registrable } from "@/lib/nlp/text";

// Human reviewers (researcher or above) can correct the automatic stance. The assessment is recomputed from the corrected evidence.
export async function POST(req: Request, { params }: { params: Promise<{ id: string; eid: string }> }) {
  const { id, eid } = await params; const u = await currentUser();
  const inv = await loadInvestigation(Number(id));
  if (!inv || !u || !(await canEdit(u, inv)) && !(u.role === "editor")) return fail("Forbidden", 403);
  if (!hasRole(u, "researcher")) return fail("Reviewing evidence requires the researcher role.", 403);
  if (inv.visibility === "public" && u.role !== "editor" && u.role !== "admin") return fail("Published investigations are locked.", 409);
  const p = z.object({ stance: z.enum(["supports", "challenges", "related", "irrelevant"]).nullable() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid stance");
  const ev = await one<any>("SELECT claim_id FROM evidence WHERE id=$1 AND investigation_id=$2", [Number(eid), inv.id]);
  if (!ev) return fail("Not found", 404);
  await query("UPDATE evidence SET reviewer_stance=$2 WHERE id=$1", [Number(eid), p.data.stance]);
  const rows = await query<any>("SELECT e.domain,e.stance,e.reviewer_stance,e.relevance,e.provider,s.credibility FROM evidence e LEFT JOIN sources s ON (e.domain=s.domain OR e.domain LIKE '%.'||s.domain) WHERE e.claim_id=$1", [ev.claim_id]);
  const a = assessClaim(rows.map((r) => ({ ...r, credibility: r.credibility ?? "unrated" })));
  await query("UPDATE claims SET assessment=$2,confidence=$3,explanation=$4 WHERE id=$1", [ev.claim_id, a.assessment, a.confidence, a.explanation + " (Includes human review.) " + a.uncertainty]);
  const cl = await query<any>("SELECT kind,check_worthy,assessment,confidence FROM claims WHERE investigation_id=$1", [inv.id]);
  const o = assessInvestigation(cl);
  await query("UPDATE investigations SET assessment=$2,confidence=$3,explanation=$4,updated_at=now() WHERE id=$1", [inv.id, o.assessment, o.confidence, o.explanation]);
  await audit(u.id, "evidence.review", eid, { stance: p.data.stance });
  void registrable;
  return json({ ok: true, claim_assessment: a.assessment });
}
