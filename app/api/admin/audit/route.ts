import { query } from "@/lib/db";
import { isResp, json, requireUser } from "@/lib/http";
export async function GET() {
  const u = await requireUser("admin"); if (isResp(u)) return u;
  return json({ logs: await query("SELECT a.id,a.created_at,a.action,a.target,a.detail,a.ip,u.email FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 200") });
}
