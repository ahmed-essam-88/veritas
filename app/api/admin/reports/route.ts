import { z } from "zod";
import { query } from "@/lib/db";
import { audit, fail, isResp, json, requireUser } from "@/lib/http";
export async function GET() {
  const u = await requireUser("editor"); if (isResp(u)) return u;
  return json({ reports: await query("SELECT r.id,r.reason,r.status,r.created_at,r.investigation_id,i.title FROM reports r JOIN investigations i ON i.id=r.investigation_id ORDER BY (r.status='open') DESC, r.id DESC LIMIT 200") });
}
export async function PATCH(req: Request) {
  const u = await requireUser("editor"); if (isResp(u)) return u;
  const p = z.object({ id: z.number().int(), status: z.enum(["open", "resolved", "dismissed"]) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid input");
  await query("UPDATE reports SET status=$2 WHERE id=$1", [p.data.id, p.data.status]);
  await audit(u.id, "report." + p.data.status, String(p.data.id));
  return json({ ok: true });
}
