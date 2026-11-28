import { after } from "next/server";
import { currentUser } from "@/lib/auth";
import { canEdit, fail, json, rateLimit } from "@/lib/http";
import { loadInvestigation } from "@/lib/investigations";
import { enqueueInvestigation, processJobs } from "@/lib/jobs";
export const maxDuration = 60;
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const u = await currentUser();
  const inv = await loadInvestigation(Number(id));
  if (!inv || !u || !(await canEdit(u, inv))) return fail("Not found", 404);
  if (inv.visibility === "public") return fail("Published investigations cannot be re-run.", 409);
  if (!(await rateLimit("rerun:" + u.id, 20, 3600))) return fail("Hourly limit reached.", 429);
  await enqueueInvestigation(inv.id);
  after(() => processJobs(1));
  return json({ ok: true });
}
