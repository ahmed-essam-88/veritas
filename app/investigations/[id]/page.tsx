import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { canView } from "@/lib/http";
import { detail, loadInvestigation } from "@/lib/investigations";
import { ReportView } from "@/components/ReportView";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const u = await currentUser();
  if (!u) redirect("/login");
  const inv = await loadInvestigation(Number(id));
  if (!inv || !(await canView(u, inv))) notFound();
  const d = await detail(inv, u);
  const owner = inv.owner_id === u.id || u.role === "admin";
  return <ReportView initial={JSON.parse(JSON.stringify(d))} mode={owner ? "owner" : "public"} />;
}
