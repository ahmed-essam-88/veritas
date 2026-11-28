import { NextResponse } from "next/server";
import { currentUser, hasRole, Role, SessionUser } from "./auth";
import { one, query } from "./db";

export const json = (data: any, status = 200) => NextResponse.json(data, { status });
export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function requireUser(min: Role = "user"): Promise<SessionUser | NextResponse> {
  const u = await currentUser();
  if (!u) return fail("Authentication required", 401);
  if (!hasRole(u, min)) return fail("Forbidden", 403);
  return u;
}
export const isResp = (x: any): x is NextResponse => x instanceof NextResponse;

export function ipOf(req: Request) { return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local"; }

export async function audit(userId: number | null, action: string, target?: string, detail?: any, ip?: string) {
  await query("INSERT INTO audit_logs(user_id,action,target,detail,ip) VALUES ($1,$2,$3,$4,$5)", [userId, action, target ?? null, detail ? JSON.stringify(detail) : null, ip ?? null]);
}

// Simple fixed-window rate limiter stored in the database.
export async function rateLimit(key: string, max: number, windowSec: number): Promise<boolean> {
  const w = Math.floor(Date.now() / 1000 / windowSec);
  const r = await one<any>("INSERT INTO rate_limits(key,window_start,count) VALUES ($1,$2,1) ON CONFLICT (key,window_start) DO UPDATE SET count=rate_limits.count+1 RETURNING count", [key, w]);
  if (Math.random() < 0.02) await query("DELETE FROM rate_limits WHERE window_start < $1", [w - 5]);
  return (r?.count ?? 1) <= max;
}

// Access: owner, member, or admin/editor for review.
export async function canView(u: SessionUser | null, inv: any) {
  if (inv.visibility === "public") return true;
  if (!u) return false;
  if (inv.owner_id === u.id || u.role === "admin") return true;
  if (u.role === "editor" && ["review", "public"].includes(inv.visibility)) return true;
  const m = await one("SELECT 1 FROM investigation_members WHERE investigation_id=$1 AND user_id=$2", [inv.id, u.id]);
  return !!m;
}
export async function canEdit(u: SessionUser | null, inv: any) {
  if (!u) return false;
  if (inv.owner_id === u.id || u.role === "admin") return true;
  const m = await one<any>("SELECT can_edit FROM investigation_members WHERE investigation_id=$1 AND user_id=$2", [inv.id, u.id]);
  return !!m?.can_edit;
}
