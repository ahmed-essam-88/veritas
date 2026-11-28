import { query } from "@/lib/db";
import { isResp, json, requireUser } from "@/lib/http";
export async function GET() {
  const u = await requireUser("editor"); if (isResp(u)) return u;
  const rows = await query("SELECT i.id,i.title,i.assessment,i.confidence,i.visibility,i.created_at,u.name AS author FROM investigations i JOIN users u ON u.id=i.owner_id WHERE i.visibility IN ('review','public') ORDER BY (i.visibility='review') DESC, i.updated_at DESC LIMIT 200");
  return json({ queue: rows });
}
