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
    const pool = new Pool({ connectionString: url, max: 10 });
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

async function driver(): Promise<Driver> {
  if (!g.__veritasDb) {
    g.__veritasDb = open().then(async (d) => { await migrate(d); return d; });
  }
  return g.__veritasDb;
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
  return (await (await driver()).query(sql, params)) as T[];
}
export async function one<T = Row>(sql: string, params: any[] = []): Promise<T | null> {
  const r = await query<T>(sql, params);
  return r[0] ?? null;
}
export async function dbKind() { return (await driver()).kind; }
export async function ready() { await driver(); }
