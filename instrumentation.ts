export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { ensureAdmin } = await import("./lib/auth");
  const { processJobs } = await import("./lib/jobs");
  try { await ensureAdmin(); } catch (e) { console.error("ensureAdmin failed", e); }
  if (process.env.VERCEL) return; // serverless: jobs run from requests via after()
  setInterval(() => { processJobs().catch((e) => console.error("job poll", e)); }, 5000);
}
