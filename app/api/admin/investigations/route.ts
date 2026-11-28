import { z } from "zod";
import { query } from "@/lib/db";
import { audit, fail, isResp, json, requireUser } from "@/lib/http";
export async function GET() {
  const u = await requireUser("admin"); if (isResp(u)) return u;
  return json({ investigations: await query("SELECT i.id,i.title,i.status,i.visibility,COALESCE(i.editor_assessment,i.assessment) AS assessment,i.created_at,u.email AS owner FROM investigations i JOIN users u ON u.id=i.owner_id ORDER BY i.id DESC LIMIT 300") });
}
export async function DELETE(req: Request) {
  const u = await requireUser("admin"); if (isResp(u)) return u;
  const p = z.object({ id: z.number().int() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid input");
  await query("DELETE FROM investigations WHERE id=$1", [p.data.id]);
  await audit(u.id, "admin.investigation_delete", String(p.data.id));
  return json({ ok: true });
}
