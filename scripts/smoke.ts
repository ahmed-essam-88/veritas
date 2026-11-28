// End-to-end check of the research pipeline against live free sources: npm run smoke -- "claim text"
import { one, query } from "../lib/db";
import { runInvestigation } from "../lib/pipeline";
(async () => {
  const text = process.argv.slice(2).join(" ") || "The Great Wall of China is visible from space with the naked eye.";
  const u = await one<any>("INSERT INTO users(email,name,password_hash) VALUES ($1,'smoke','x') ON CONFLICT (email) DO UPDATE SET name='smoke' RETURNING id", ["smoke@local.test"]);
  const inv = await one<any>("INSERT INTO investigations(owner_id,title,input_type,original_text) VALUES ($1,$2,'text',$3) RETURNING id", [u!.id, text.slice(0, 80), text]);
  await runInvestigation(inv!.id);
  const i = await one<any>("SELECT status,assessment,confidence,explanation,uncertainty FROM investigations WHERE id=$1", [inv!.id]);
  console.log(i);
  for (const c of await query<any>("SELECT id,kind,assessment,text FROM claims WHERE investigation_id=$1", [inv!.id])) {
    console.log("CLAIM", c.kind, c.assessment, c.text);
    for (const e of await query<any>("SELECT stance,relevance,provider,domain,published_at,quote FROM evidence WHERE claim_id=$1 ORDER BY relevance DESC", [c.id])) console.log("   ", e.stance, e.relevance, e.provider, e.domain, e.published_at, String(e.quote || "").slice(0, 90));
  }
  process.exit(0);
})();
