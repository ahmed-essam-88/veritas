import { z } from "zod";
import { query } from "@/lib/db";
import { audit, fail, isResp, json, requireUser } from "@/lib/http";
export async function GET() {
  const u = await requireUser("admin"); if (isResp(u)) return u;
  return json({ users: await query("SELECT id,email,name,role,disabled,created_at,(SELECT count(*)::int FROM investigations i WHERE i.owner_id=users.id) AS investigations FROM users ORDER BY id") });
}
export async function PATCH(req: Request) {
  const u = await requireUser("admin"); if (isResp(u)) return u;
  const p = z.object({ id: z.number().int(), role: z.enum(["user", "researcher", "editor", "admin"]).optional(), disabled: z.boolean().optional() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid input");
  if (p.data.id === u.id && (p.data.disabled || (p.data.role && p.data.role !== "admin"))) return fail("You cannot demote or disable yourself.", 409);
  if (p.data.role) await query("UPDATE users SET role=$2 WHERE id=$1", [p.data.id, p.data.role]);
  if (p.data.disabled !== undefined) await query("UPDATE users SET disabled=$2 WHERE id=$1", [p.data.id, p.data.disabled]);
  await audit(u.id, "admin.user_update", String(p.data.id), p.data);
  return json({ ok: true });
}
