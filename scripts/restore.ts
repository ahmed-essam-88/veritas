// Restore into an EMPTY database: npm run restore -- file.json  (migrations are applied first)
import fs from "node:fs";
import { query, ready } from "../lib/db";
(async () => {
  const file = process.argv[2]; if (!file) { console.error("Usage: npm run restore -- backup.json"); process.exit(1); }
  await ready();
  const existing = await query<any>("SELECT count(*)::int AS n FROM users");
  if (existing[0].n > 0 && process.env.FORCE !== "1") { console.error("Database is not empty. Set FORCE=1 to replace all data."); process.exit(1); }
  const { tables } = JSON.parse(fs.readFileSync(file, "utf8"));
  const order = ["users", "categories", "folders", "investigations", "investigation_members", "claims", "entities", "sources", "evidence", "timeline_events", "uploads", "reports", "editorial_reviews", "comments", "audit_logs"];
  if (process.env.FORCE === "1") await query(`TRUNCATE ${order.join(",")} RESTART IDENTITY CASCADE`);
  for (const t of order) {
    for (const row of tables[t] || []) {
      const cols = Object.keys(row);
      const vals = cols.map((c) => (row[c] && row[c].__b64 ? Buffer.from(row[c].__b64, "base64") : row[c] !== null && typeof row[c] === "object" ? JSON.stringify(row[c]) : row[c]));
      await query(`INSERT INTO ${t}(${cols.join(",")}) VALUES (${cols.map((_, i) => "$" + (i + 1)).join(",")}) ON CONFLICT DO NOTHING`, vals);
    }
    const seq = await query<any>("SELECT pg_get_serial_sequence($1,'id') AS s", [t]);
    if (seq[0]?.s) await query(`SELECT setval('${seq[0].s}', COALESCE((SELECT max(id) FROM ${t}),1))`);
  }
  console.log("Restore complete.");
  process.exit(0);
})();
