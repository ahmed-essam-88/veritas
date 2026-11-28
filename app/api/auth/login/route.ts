import { z } from "zod";
import { one } from "@/lib/db";
import { createSession, verifyPassword } from "@/lib/auth";
import { audit, fail, ipOf, json, rateLimit } from "@/lib/http";

export async function POST(req: Request) {
  const ip = ipOf(req);
  const p = z.object({ email: z.string().email(), password: z.string().min(1).max(200) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Enter your email and password.");
  const email = p.data.email.toLowerCase();
  if (!(await rateLimit("login:" + ip, 20, 900)) || !(await rateLimit("login-acct:" + email, 8, 900))) return fail("Too many attempts. Try again in 15 minutes.", 429);
  const u = await one<any>("SELECT id,password_hash,disabled FROM users WHERE email=$1", [email]);
  const ok = u && !u.disabled && (await verifyPassword(u.password_hash, p.data.password));
  if (!ok) { await audit(u?.id ?? null, "auth.login_failed", email, undefined, ip); return fail("Wrong email or password.", 401); }
  await createSession(u.id);
  await audit(u.id, "auth.login", String(u.id), undefined, ip);
  return json({ ok: true });
}
