import { z } from "zod";
import { query, one } from "@/lib/db";
import { fail, isResp, json, requireUser } from "@/lib/http";

export async function GET() {
  const u = await requireUser(); if (isResp(u)) return u;
  return json({ folders: await query("SELECT f.id,f.name,(SELECT count(*)::int FROM investigations i WHERE i.folder_id=f.id) AS count FROM folders f WHERE f.owner_id=$1 ORDER BY f.name", [u.id]) });
}
export async function POST(req: Request) {
  const u = await requireUser("researcher"); if (isResp(u)) return u;
  const p = z.object({ name: z.string().min(1).max(80) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Name the folder.");
  return json(await one("INSERT INTO folders(owner_id,name) VALUES ($1,$2) RETURNING id,name", [u.id, p.data.name]), 201);
}
export async function DELETE(req: Request) {
  const u = await requireUser(); if (isResp(u)) return u;
  const p = z.object({ id: z.number().int() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid input");
  await query("DELETE FROM folders WHERE id=$1 AND owner_id=$2", [p.data.id, u.id]);
  return json({ ok: true });
}
