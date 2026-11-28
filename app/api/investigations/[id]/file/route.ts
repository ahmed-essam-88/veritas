import { currentUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { canView, fail } from "@/lib/http";
import { loadInvestigation } from "@/lib/investigations";

// Serves the uploaded image only to people who may view the investigation. Never served inline as HTML.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const u = await currentUser();
  const inv = await loadInvestigation(Number(id));
  const token = new URL(req.url).searchParams.get("token");
  const viaToken = inv && token && inv.share_token === token && inv.visibility !== "private";
  if (!inv || !inv.upload_id || (!viaToken && !(await canView(u, inv)))) return fail("Not found", 404);
  const up = await one<any>("SELECT filename,mime,data FROM uploads WHERE id=$1", [inv.upload_id]);
  if (!up || !up.mime.startsWith("image/")) return fail("Not found", 404);
  return new Response(new Uint8Array(up.data), { headers: { "content-type": up.mime, "content-disposition": "inline", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox" } });
}
