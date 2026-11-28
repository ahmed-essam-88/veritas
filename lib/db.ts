// Database layer. Real PostgreSQL either way:
//  - DATABASE_URL set  -> node-postgres against a PostgreSQL server
//  - DATABASE_URL empty -> PGlite (PostgreSQL compiled to WASM), persisted in ./data/pgdata
import fs from "node:fs";
import path from "node:path";

export type Row = Record<string, any>;
interface Driver { query(sql: string, params?: any[]): Promise<Row[]>; exec(sql: string): Promise<void>; kind: string }

const g = globalThis as any;

async function open(): Promise<Driver> {
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 3, keepAlive: true, idleTimeoutMillis: 10000, connectionTimeoutMillis: 15000 });
    pool.on("error", () => { /* idle client dropped by the serverless pooler; the pool replaces it */ });
    return {
      kind: "postgres",
      async query(sql, params) { const r = await pool.query(sql, params); return r.rows; },
      async exec(sql) { await pool.query(sql); },
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR || path.join(process.cwd(), "data", "pgdata");
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  return {
    kind: "pglite",
    async query(sql, params) { const r = await db.query(sql, params); return r.rows as Row[]; },
    async exec(sql) { await db.exec(sql); },
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const transient = (e: any) => /ECONNRESET|ETIMEDOUT|EPIPE|socket disconnected|Connection terminated|timeout/i.test(String(e?.code || "") + " " + String(e?.message || ""));

async function driver(): Promise<Driver> {
  if (!g.__veritasDb) {
    // Never cache a failed start: a single dropped TLS connection at cold start must not break the instance for good.
    const p = (async () => {
      let last: any;
      for (let i = 0; i < 4; i++) {
        try { const d = await open(); await migrate(d); return d; }
        catch (e) { last = e; if (!transient(e)) break; await sleep(400 * (i + 1)); }
      }
      throw last;
    })();
    g.__veritasDb = p;
    p.catch(() => { if (g.__veritasDb === p) g.__veritasDb = undefined; });
  }
  return g.__veritasDb;
}

async function withRetry<T>(fn: (d: Driver) => Promise<T>): Promise<T> {
  let last: any;
  for (let i = 0; i < 3; i++) {
    try { return await fn(await driver()); }
    catch (e) { last = e; if (!transient(e)) throw e; await sleep(300 * (i + 1)); }
  }
  throw last;
}

async function migrate(d: Driver) {
  await d.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())");
  const dir = path.join(process.cwd(), "migrations");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const done = new Set((await d.query("SELECT name FROM schema_migrations")).map((r) => r.name));
  for (const f of files) {
    if (done.has(f)) continue;
    await d.exec(fs.readFileSync(path.join(dir, f), "utf8"));
    await d.query("INSERT INTO schema_migrations(name) VALUES ($1)", [f]);
  }
}

export async function query<T = Row>(sql: string, params: any[] = []): Promise<T[]> {
  return (await withRetry((d) => d.query(sql, params))) as T[];
}
export async function one<T = Row>(sql: string, params: any[] = []): Promise<T | null> {
  const r = await query<T>(sql, params);
  return r[0] ?? null;
}
export async function dbKind() { return (await driver()).kind; }
export async function ready() { await driver(); }
