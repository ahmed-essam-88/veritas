import { currentUser } from "@/lib/auth";
import { canView, fail } from "@/lib/http";
import { detail, loadInvestigation } from "@/lib/investigations";
import { renderReportPdf } from "@/lib/pdf";
import { one } from "@/lib/db";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const u = await currentUser();
  const inv = await loadInvestigation(Number(id));
  const token = new URL(req.url).searchParams.get("token");
  const viaToken = inv && token && inv.share_token === token && ["link", "review", "public"].includes(inv.visibility);
  if (!inv || (!viaToken && !(await canView(u, inv)))) return fail("Not found", 404);
  if (inv.status !== "done") return fail("The investigation is not finished yet.", 409);
  const d = await detail(inv, u, { publicView: true });
  void one;
  const pdf = await renderReportPdf(d, process.env.APP_URL || "");
  return new Response(new Uint8Array(pdf), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="veritas-investigation-${inv.id}.pdf"` } });
}
