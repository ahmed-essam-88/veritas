import { z } from "zod";
import { currentUser, hasRole } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { audit, fail, json } from "@/lib/http";
import { loadInvestigation } from "@/lib/investigations";

type Ctx = { params: Promise<{ id: string }> };
async function guard(params: Ctx["params"]) {
  const { id } = await params; const u = await currentUser();
  const inv = await loadInvestigation(Number(id));
  if (!inv || !u || (inv.owner_id !== u.id && u.role !== "admin")) return null;
  return { inv, u };
}
export async function POST(req: Request, { params }: Ctx) {
  const g = await guard(params); if (!g) return fail("Not found", 404);
  if (!hasRole(g.u, "researcher")) return fail("Collaboration requires the researcher role.", 403);
  const p = z.object({ email: z.string().email(), can_edit: z.boolean().default(false) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid input");
  const target = await one<any>("SELECT id FROM users WHERE email=$1 AND disabled=false", [p.data.email.toLowerCase()]);
  if (!target) return fail("No registered user has that email.", 404);
  if (target.id === g.inv.owner_id) return fail("That user already owns it.");
  await query("INSERT INTO investigation_members(investigation_id,user_id,can_edit) VALUES ($1,$2,$3) ON CONFLICT (investigation_id,user_id) DO UPDATE SET can_edit=EXCLUDED.can_edit", [g.inv.id, target.id, p.data.can_edit]);
  await audit(g.u.id, "investigation.member_add", String(g.inv.id), { user: target.id });
  return json({ ok: true });
}
export async function DELETE(req: Request, { params }: Ctx) {
  const g = await guard(params); if (!g) return fail("Not found", 404);
  const p = z.object({ user_id: z.number().int() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid input");
  await query("DELETE FROM investigation_members WHERE investigation_id=$1 AND user_id=$2", [g.inv.id, p.data.user_id]);
  return json({ ok: true });
}
