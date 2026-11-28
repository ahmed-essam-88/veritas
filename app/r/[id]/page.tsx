import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { detail, loadInvestigation } from "@/lib/investigations";
import { ReportView } from "@/components/ReportView";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await loadInvestigation(Number(id));
  if (!inv || inv.visibility !== "public") notFound();
  const d = await detail(inv, await currentUser(), { publicView: true });
  return <ReportView initial={JSON.parse(JSON.stringify(d))} mode="public" />;
}
