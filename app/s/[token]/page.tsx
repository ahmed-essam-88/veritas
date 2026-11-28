import { notFound } from "next/navigation";
import { one } from "@/lib/db";
import { detail } from "@/lib/investigations";
import { ReportView } from "@/components/ReportView";

export const metadata = { robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[\w-]{10,64}$/.test(token)) notFound();
  const inv = await one<any>("SELECT * FROM investigations WHERE share_token=$1 AND visibility IN ('link','review','public')", [token]);
  if (!inv) notFound();
  const d = await detail(inv, null, { publicView: true });
  return <ReportView initial={JSON.parse(JSON.stringify(d))} mode="public" token={token} />;
}
