import { z } from "zod";
import { query } from "@/lib/db";
import { audit, fail, isResp, json, requireUser } from "@/lib/http";
export async function GET() { return json({ categories: await query("SELECT * FROM categories ORDER BY name_en") }); }
export async function POST(req: Request) {
  const u = await requireUser("admin"); if (isResp(u)) return u;
  const p = z.object({ slug: z.string().regex(/^[a-z0-9-]{2,40}$/), name_en: z.string().min(1).max(80), name_ar: z.string().min(1).max(80) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid category (slug: lowercase letters, digits, dashes).");
  await query("INSERT INTO categories(slug,name_en,name_ar) VALUES ($1,$2,$3) ON CONFLICT (slug) DO UPDATE SET name_en=EXCLUDED.name_en,name_ar=EXCLUDED.name_ar", [p.data.slug, p.data.name_en, p.data.name_ar]);
  await audit(u.id, "admin.category_upsert", p.data.slug);
  return json({ ok: true });
}
export async function DELETE(req: Request) {
  const u = await requireUser("admin"); if (isResp(u)) return u;
  const p = z.object({ id: z.number().int() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid input");
  await query("DELETE FROM categories WHERE id=$1", [p.data.id]);
  return json({ ok: true });
}
