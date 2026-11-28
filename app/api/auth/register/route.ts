import { z } from "zod";
import { query, one } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { audit, fail, ipOf, json, rateLimit } from "@/lib/http";

const schema = z.object({ email: z.string().email().max(200), name: z.string().min(1).max(100), password: z.string().min(10).max(200), lang: z.enum(["en", "ar"]).default("en") });

export async function POST(req: Request) {
  const ip = ipOf(req);
  if (!(await rateLimit("register:" + ip, 10, 3600))) return fail("Too many attempts. Try again later.", 429);
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Provide a valid email, a name and a password of at least 10 characters.");
  const email = p.data.email.toLowerCase();
  if (await one("SELECT 1 FROM users WHERE email=$1", [email])) return fail("This email is already registered.", 409);
  const admins = (process.env.ADMIN_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const role = admins.includes(email) ? "admin" : "user";
  const u = await one<any>("INSERT INTO users(email,name,password_hash,role,lang) VALUES ($1,$2,$3,$4,$5) RETURNING id,role", [email, p.data.name, await hashPassword(p.data.password), role, p.data.lang]);
  await audit(u!.id, "user.register", String(u!.id), { role }, ip);
  await createSession(u!.id);
  return json({ ok: true, role });
}
