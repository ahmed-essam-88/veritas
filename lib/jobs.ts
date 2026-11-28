import { one, query } from "./db";
import { runInvestigation } from "./pipeline";

export async function enqueueInvestigation(id: number) {
  await query("INSERT INTO jobs(kind,payload) VALUES ('investigate',$1)", [JSON.stringify({ investigationId: id })]);
  await query("UPDATE investigations SET status='queued', updated_at=now() WHERE id=$1", [id]);
}

/** Claim and run queued jobs. Safe to call from a poller or from a request via after(). */
export async function processJobs(max = 3) {
  // Recover jobs that were left running by a crashed or timed-out process
  await query("UPDATE jobs SET status='queued' WHERE status='running' AND created_at < now() - interval '10 minutes' AND attempts < 3");
  for (let n = 0; n < max; n++) {
    const job = await one<any>(`UPDATE jobs SET status='running', attempts=attempts+1 WHERE id=(SELECT id FROM jobs WHERE status='queued' AND run_after<=now() ORDER BY id LIMIT 1) AND status='queued' RETURNING *`);
    if (!job) return;
    try {
      if (job.kind === "investigate") await runInvestigation(job.payload.investigationId);
      await query("UPDATE jobs SET status='done', finished_at=now() WHERE id=$1", [job.id]);
    } catch (e: any) {
      await query("UPDATE jobs SET status=$2, error=$3, finished_at=now() WHERE id=$1", [job.id, "failed", String(e.message || e).slice(0, 500)]);
    }
  }
}
