// Logical backup of every table to a JSON file: npm run backup [file]
import fs from "node:fs";
import { query, ready } from "../lib/db";
const TABLES = ["users", "categories", "folders", "investigations", "investigation_members", "claims", "entities", "sources", "evidence", "timeline_events", "uploads", "reports", "editorial_reviews", "comments", "audit_logs"];
(async () => {
  await ready();
  const out: Record<string, any[]> = {};
  for (const t of TABLES) out[t] = (await query<any>(`SELECT * FROM ${t} ORDER BY 1`)).map((r) => { for (const k of Object.keys(r)) if (Buffer.isBuffer(r[k]) || r[k] instanceof Uint8Array) r[k] = { __b64: Buffer.from(r[k]).toString("base64") }; return r; });
  const file = process.argv[2] || `veritas-backup-${new Date().toISOString().slice(0, 10)}.json`;
  fs.writeFileSync(file, JSON.stringify({ version: 1, tables: out }));
  console.log("Backup written to", file);
  process.exit(0);
})();
