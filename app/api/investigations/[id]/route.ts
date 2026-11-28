import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { audit, canEdit, canView, fail, json, ipOf } from "@/lib/http";
import { detail, loadInvestigation } from "@/lib/investigations";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params; const u = await currentUser();
  const inv = await loadInvestigation(Number(id));
  if (!inv || !(await canView(u, inv))) return fail("Not found", 404);
  return json(await detail(inv, u));
}
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params; const u = await currentUser();
  const inv = await loadInvestigation(Number(id));
  if (!inv || !(await canView(u, inv))) return fail("Not found", 404);
  if (!(await canEdit(u, inv))) return fail("Forbidden", 403);
  const p = z.object({ title: z.string().min(1).max(200).optional(), folder_id: z.number().int().nullable().optional(), category_id: z.number().int().nullable().optional() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid fields");
  if (p.data.title !== undefined) await query("UPDATE investigations SET title=$2,updated_at=now() WHERE id=$1", [inv.id, p.data.title]);
  if (p.data.folder_id !== undefined) {
    if (p.data.folder_id !== null) { const f = await query("SELECT 1 FROM folders WHERE id=$1 AND owner_id=$2", [p.data.folder_id, u!.id]); if (!f.length) return fail("Folder not found"); }
    await query("UPDATE investigations SET folder_id=$2 WHERE id=$1", [inv.id, p.data.folder_id]);
  }
  if (p.data.category_id !== undefined) await query("UPDATE investigations SET category_id=$2 WHERE id=$1", [inv.id, p.data.category_id]);
  return json({ ok: true });
}
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params; const u = await currentUser();
  const inv = await loadInvestigation(Number(id));
  if (!inv || !u || (inv.owner_id !== u.id && u.role !== "admin")) return fail("Not found", 404);
  await query("DELETE FROM investigations WHERE id=$1", [inv.id]);
  await audit(u.id, "investigation.delete", id, undefined, ipOf(req));
  return json({ ok: true });
}
