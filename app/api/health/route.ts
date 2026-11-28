import { dbKind, one } from "@/lib/db";
import { json } from "@/lib/http";
export async function GET() {
  try { const r = await one<any>("SELECT count(*)::int AS users FROM users"); return json({ status: "ok", database: await dbKind(), users: r?.users, factcheckApi: !!process.env.FACTCHECK_API_KEY }); }
  catch (e: any) { return json({ status: "error", error: String(e.message) }, 500); }
}
