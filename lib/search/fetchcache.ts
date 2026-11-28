import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
import { one, query } from "../db";

const UA = "VeritasFactCheckBot/1.0 (+open-source; contact: set APP_URL)";

export function isPrivateIp(ip: string) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const l = ip.toLowerCase();
  return l === "::1" || l === "::" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80") || l.startsWith("::ffff:127.") || l.startsWith("::ffff:10.") || l.startsWith("::ffff:192.168.");
}

/** SSRF guard: only public http(s) hosts. */
export async function assertPublicUrl(raw: string) {
  const u = new URL(raw);
  if (!["http:", "https:"].includes(u.protocol)) throw new Error("Only http(s) URLs are allowed");
  if (u.username || u.password) throw new Error("Credentials in URLs are not allowed");
  const host = u.hostname;
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Private hosts are not allowed");
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  for (const a of addrs) if (isPrivateIp(a.address)) throw new Error("Private network addresses are not allowed");
  return u;
}

export async function cachedFetch(url: string, opts: { ttlSec?: number; timeoutMs?: number; maxBytes?: number; headers?: Record<string, string>; guard?: boolean } = {}) {
  const key = crypto.createHash("sha256").update(url).digest("hex");
  const hit = await one<any>("SELECT body,status FROM http_cache WHERE key=$1 AND expires_at>now()", [key]);
  if (hit) return { status: hit.status as number, body: hit.body as string, cached: true };
  if (opts.guard) await assertPublicUrl(url);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 9000);
  try {
    let cur = url, res: Response | null = null;
    for (let i = 0; i < 4; i++) {
      res = await fetch(cur, { signal: ctl.signal, redirect: "manual", headers: { "user-agent": UA, accept: "text/html,application/json;q=0.9,*/*;q=0.5", ...(opts.headers || {}) } });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        cur = new URL(res.headers.get("location")!, cur).toString();
        if (opts.guard) await assertPublicUrl(cur);
        continue;
      }
      break;
    }
    if (!res) throw new Error("no response");
    const buf = Buffer.from(await res.arrayBuffer());
    const body = buf.subarray(0, opts.maxBytes ?? 1_500_000).toString("utf8");
    if (res.status < 500 && res.status !== 429) {
      await query("INSERT INTO http_cache(key,body,status,expires_at) VALUES ($1,$2,$3, now() + ($4 || ' seconds')::interval) ON CONFLICT (key) DO UPDATE SET body=EXCLUDED.body,status=EXCLUDED.status,fetched_at=now(),expires_at=EXCLUDED.expires_at", [key, body, res.status, String(opts.ttlSec ?? 3600)]);
    }
    return { status: res.status, body, cached: false };
  } finally { clearTimeout(t); }
}
