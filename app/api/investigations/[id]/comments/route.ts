import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { canEdit, canView, fail, json } from "@/lib/http";
import { loadInvestigation } from "@/lib/investigations";
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const u = await currentUser();
  const inv = await loadInvestigation(Number(id));
  if (!inv || !u || !(await canView(u, inv)) || !(await canEdit(u, inv) || u.role === "editor")) return fail("Forbidden", 403);
  const p = z.object({ body: z.string().min(1).max(2000) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Write a comment (max 2000 characters).");
  await query("INSERT INTO comments(investigation_id,user_id,body) VALUES ($1,$2,$3)", [inv.id, u.id, p.data.body]);
  return json({ ok: true });
}
