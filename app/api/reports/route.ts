import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { fail, ipOf, json, rateLimit } from "@/lib/http";

export async function POST(req: Request) {
  const u = await currentUser();
  if (!(await rateLimit("report:" + (u?.id ?? ipOf(req)), 10, 3600))) return fail("Too many reports.", 429);
  const p = z.object({ investigation_id: z.number().int(), reason: z.string().min(5).max(1000) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Describe the problem (5+ characters).");
  if (!(await one("SELECT 1 FROM investigations WHERE id=$1 AND visibility='public'", [p.data.investigation_id]))) return fail("Not found", 404);
  await query("INSERT INTO reports(investigation_id,reporter_id,reason) VALUES ($1,$2,$3)", [p.data.investigation_id, u?.id ?? null, p.data.reason]);
  return json({ ok: true }, 201);
}
