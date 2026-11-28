import { z } from "zod";
import { query } from "@/lib/db";
import { audit, fail, isResp, json, requireUser } from "@/lib/http";
const S = z.object({ domain: z.string().min(3).max(120).transform((s) => s.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "")), name: z.string().min(1).max(120), kind: z.string().max(40).default("unknown"), credibility: z.enum(["high", "medium", "low", "unrated"]), note: z.string().max(300).optional() });
export async function GET() {
  const u = await requireUser("editor"); if (isResp(u)) return u;
  return json({ sources: await query("SELECT * FROM sources ORDER BY domain") });
}
export async function POST(req: Request) {
  const u = await requireUser("admin"); if (isResp(u)) return u;
  const p = S.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid source");
  await query("INSERT INTO sources(domain,name,kind,credibility,note,rated_by) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (domain) DO UPDATE SET name=EXCLUDED.name,kind=EXCLUDED.kind,credibility=EXCLUDED.credibility,note=EXCLUDED.note,rated_by=EXCLUDED.rated_by", [p.data.domain, p.data.name, p.data.kind, p.data.credibility, p.data.note ?? null, u.email]);
  await audit(u.id, "admin.source_upsert", p.data.domain, { credibility: p.data.credibility });
  return json({ ok: true });
}
export async function DELETE(req: Request) {
  const u = await requireUser("admin"); if (isResp(u)) return u;
  const p = z.object({ domain: z.string() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid input");
  await query("DELETE FROM sources WHERE domain=$1", [p.data.domain]);
  await audit(u.id, "admin.source_delete", p.data.domain);
  return json({ ok: true });
}
