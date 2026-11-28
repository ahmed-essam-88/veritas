import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { one, query } from "./db";

export type Role = "user" | "researcher" | "editor" | "admin";
export interface SessionUser { id: number; email: string; name: string; role: Role; lang: string }

const COOKIE = "veritas_session";
const rank: Record<Role, number> = { user: 0, researcher: 1, editor: 2, admin: 3 };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16 || s.startsWith("change-me")) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET must be set to a long random value");
    return new TextEncoder().encode("dev-only-insecure-secret-do-not-use-in-prod");
  }
  return new TextEncoder().encode(s);
}

export async function hashPassword(pw: string) {
  const argon2 = (await import("argon2")).default;
  return argon2.hash(pw, { type: argon2.argon2id });
}
export async function verifyPassword(hash: string, pw: string) {
  const argon2 = (await import("argon2")).default;
  try { return await argon2.verify(hash, pw); } catch { return false; }
}

export async function createSession(userId: number) {
  const token = await new SignJWT({ uid: userId }).setProtectedHeader({ alg: "HS256" })
    .setIssuedAt().setExpirationTime("7d").sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && (process.env.APP_URL || "").startsWith("https"), path: "/", maxAge: 60 * 60 * 24 * 7 });
}
export async function destroySession() { (await cookies()).delete(COOKIE); }

export async function currentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, secret());
    const u = await one<any>("SELECT id,email,name,role,lang,disabled FROM users WHERE id=$1", [payload.uid]);
    if (!u || u.disabled) return null;
    return { id: u.id, email: u.email, name: u.name, role: u.role, lang: u.lang };
  } catch { return null; }
}
export function hasRole(u: SessionUser | null, min: Role) { return !!u && rank[u.role] >= rank[min]; }

export async function ensureAdmin() {
  const n = await one<any>("SELECT count(*)::int AS n FROM users WHERE role='admin'");
  if (n && n.n > 0) return;
  const email = process.env.ADMIN_EMAIL, pw = process.env.ADMIN_PASSWORD;
  if (!email || !pw || pw.length < 10) return;
  await query("INSERT INTO users(email,name,password_hash,role) VALUES ($1,$2,$3,'admin') ON CONFLICT (email) DO NOTHING", [email.toLowerCase(), "Administrator", await hashPassword(pw)]);
}
