import { query, one } from "@/lib/db";
import { isResp, json, requireUser } from "@/lib/http";
export async function GET() {
  const u = await requireUser("admin"); if (isResp(u)) return u;
  const totals = await one<any>(`SELECT (SELECT count(*)::int FROM users) AS users,(SELECT count(*)::int FROM investigations) AS investigations,
     (SELECT count(*)::int FROM investigations WHERE visibility='public') AS published,(SELECT count(*)::int FROM investigations WHERE visibility='review') AS awaiting_review,
     (SELECT count(*)::int FROM investigations WHERE status='failed') AS failed,(SELECT count(*)::int FROM evidence) AS evidence,(SELECT count(*)::int FROM reports WHERE status='open') AS open_reports,
     (SELECT count(*)::int FROM jobs WHERE status IN ('queued','running')) AS pending_jobs`);
  return json({
    totals,
    byAssessment: await query("SELECT COALESCE(editor_assessment,assessment,'pending') AS assessment, count(*)::int AS n FROM investigations GROUP BY 1 ORDER BY 2 DESC"),
    byInputType: await query("SELECT input_type, count(*)::int AS n FROM investigations GROUP BY 1 ORDER BY 2 DESC"),
    perDay: await query("SELECT to_char(date_trunc('day',created_at),'YYYY-MM-DD') AS day, count(*)::int AS n FROM investigations WHERE created_at > now() - interval '30 days' GROUP BY 1 ORDER BY 1"),
    topDomains: await query("SELECT domain, count(*)::int AS n FROM evidence GROUP BY 1 ORDER BY 2 DESC LIMIT 10"),
    providers: await query("SELECT provider, count(*)::int AS n FROM evidence GROUP BY 1 ORDER BY 2 DESC"),
  });
}
