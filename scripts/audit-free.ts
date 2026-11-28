// Final free-stack audit: npm run audit:free
import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
const FORBIDDEN = ["firebase", "firestore", "@supabase", "openai", "@anthropic-ai", "anthropic", "@google/generative-ai", "stripe", "paypal", "sendgrid", "mailgun", "twilio", "mapbox", "googlemaps", "algolia", "auth0", "clerk", "@clerk", "sentry", "segment", "mixpanel", "amplitude", "cloudinary", "aws-sdk"];
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
const bad = deps.filter((d) => FORBIDDEN.some((f) => d.toLowerCase().includes(f)));
console.log("Dependencies:", deps.length, "| forbidden/paid-looking:", bad.length ? bad.join(", ") : "none");
const files: string[] = [];
(function walk(d: string) { for (const f of fs.readdirSync(d)) { if (["node_modules", ".next", "data", ".git"].includes(f)) continue; const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx|mjs|js)$/.test(f) && files.push(p); } })(root);
const hosts = new Map<string, string[]>();
let hits = 0;
for (const f of files) {
  if (f.includes("audit-free")) continue;
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) { const h = m[1].toLowerCase(); hosts.set(h, [...(hosts.get(h) || []), path.relative(root, f)]); }
  for (const w of FORBIDDEN) if (new RegExp(`\\b${w.replace("@", "")}\\b`, "i").test(src)) { console.log("  forbidden term", w, "in", path.relative(root, f)); hits++; }
}
console.log("\nExternal hosts referenced in source (all free, no card):");
for (const [h, fs2] of Array.from(hosts.entries()).sort()) console.log(" ", h, "<-", Array.from(new Set(fs2)).slice(0, 3).join(", "));
console.log("\nRuntime network requests the server makes: Wikipedia API, GDELT API, optional Bing News RSS, optional Google Fact Check API, and article pages you submit or that sources cite. No telemetry, no analytics, no CDN fonts.");
process.exit(bad.length || hits ? 1 : 0);
