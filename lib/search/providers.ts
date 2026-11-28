// Free evidence providers. None needs a credit card. Each returns its own status so the UI can show what was unavailable.
import * as cheerio from "cheerio";
import { cachedFetch } from "./fetchcache";
import { cleanWhitespace, domainOf, tokens } from "../nlp/text";
import { ratingStance, Stance } from "../nlp/stance";

export interface Candidate { provider: string; url: string; title: string; domain: string; publishedAt: string | null; text: string; rating?: string; ratingStance?: Stance }
export interface ProviderStatus { provider: string; ok: boolean; count: number; note: string }

function keywordQuery(claim: string, max = 8) {
  const seen = new Set<string>(); const out: string[] = [];
  for (const w of tokens(claim)) { if (!seen.has(w)) { seen.add(w); out.push(w); } }
  return out.slice(0, max).join(" ");
}

export async function wikipedia(claim: string, lang: "en" | "ar"): Promise<{ items: Candidate[]; status: ProviderStatus }> {
  const q = keywordQuery(claim, 7);
  try {
    const sUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=4&format=json&origin=*`;
    const s = await cachedFetch(sUrl, { ttlSec: 86400 });
    if (s.status !== 200) throw new Error("HTTP " + s.status);
    const hits = JSON.parse(s.body)?.query?.search ?? [];
    if (!hits.length) return { items: [], status: { provider: "wikipedia", ok: true, count: 0, note: "No articles matched" } };
    const ids = hits.map((h: any) => h.pageid).join("|");
    const eUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts|info&exintro=1&explaintext=1&exlimit=4&inprop=url&pageids=${ids}&format=json&origin=*`;
    const e = await cachedFetch(eUrl, { ttlSec: 86400 });
    const pages = JSON.parse(e.body)?.query?.pages ?? {};
    const items: Candidate[] = Object.values<any>(pages).map((p) => ({
      provider: "wikipedia", url: p.fullurl, title: p.title, domain: domainOf(p.fullurl), publishedAt: p.touched ? String(p.touched).slice(0, 10) : null,
      text: cleanWhitespace(p.extract || ""),
    })).filter((x) => x.url && x.text);
    return { items, status: { provider: "wikipedia", ok: true, count: items.length, note: "Date shown is the page's last edit" } };
  } catch (err: any) { return { items: [], status: { provider: "wikipedia", ok: false, count: 0, note: String(err.message || err) } }; }
}

export async function gdelt(claim: string, lang: "en" | "ar"): Promise<{ items: Candidate[]; status: ProviderStatus }> {
  const q = keywordQuery(claim, 6);
  if (!q) return { items: [], status: { provider: "gdelt", ok: true, count: 0, note: "No usable keywords" } };
  const sl = lang === "ar" ? " sourcelang:arabic" : " sourcelang:english";
  try {
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q + sl)}&mode=artlist&maxrecords=8&format=json&sort=hybridrel`;
    await gdeltSpacing();
    let r = await cachedFetch(url, { ttlSec: 6 * 3600, timeoutMs: 12000 });
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 5500)); await gdeltSpacing(); r = await cachedFetch(url, { ttlSec: 6 * 3600, timeoutMs: 12000 }); }
    if (r.status === 429) throw new Error("rate limited by GDELT (free service, 1 request per 5 s); retry later");
    if (r.status !== 200) throw new Error("HTTP " + r.status);
    let data: any;
    try { data = JSON.parse(r.body); } catch { throw new Error(cleanWhitespace(r.body).slice(0, 120) || "non-JSON response (rate limited?)"); }
    const arts: any[] = data.articles ?? [];
    const items: Candidate[] = [];
    for (const a of arts.slice(0, 5)) {
      let text = "";
      try {
        const page = await cachedFetch(a.url, { ttlSec: 86400, timeoutMs: 8000, guard: true });
        if (page.status === 200) text = articleText(page.body);
      } catch { /* page unreachable: keep title only */ }
      const d = String(a.seendate || "");
      items.push({ provider: "gdelt-news", url: a.url, title: a.title, domain: (a.domain || domainOf(a.url)).replace(/^www\./, ""), publishedAt: d.length >= 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : null, text: text || a.title });
    }
    return { items, status: { provider: "gdelt", ok: true, count: items.length, note: "Date shown is when GDELT first saw the article" } };
  } catch (err: any) { return { items: [], status: { provider: "gdelt", ok: false, count: 0, note: String(err.message || err) } }; }
}

let lastGdelt = 0;
async function gdeltSpacing() {
  const wait = lastGdelt + 5200 - Date.now();
  if (wait > 0) await new Promise((ok) => setTimeout(ok, Math.min(wait, 6000)));
  lastGdelt = Date.now();
}

/** Bing News RSS. Free, no key. Microsoft's RSS terms allow personal, non-commercial use only, so it is opt-in (ENABLE_BING_NEWS_RSS=1). */
export async function bingNews(claim: string, lang: "en" | "ar"): Promise<{ items: Candidate[]; status: ProviderStatus }> {
  if (process.env.ENABLE_BING_NEWS_RSS !== "1") return { items: [], status: { provider: "bing-news", ok: false, count: 0, note: "Disabled (opt-in: ENABLE_BING_NEWS_RSS=1, personal non-commercial use only)" } };
  const q = keywordQuery(claim, 8);
  try {
    const url = `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=${lang}`;
    const r = await cachedFetch(url, { ttlSec: 6 * 3600, timeoutMs: 10000 });
    if (r.status !== 200) throw new Error("HTTP " + r.status);
    const $ = cheerio.load(r.body, { xmlMode: true });
    const raw: { title: string; url: string; desc: string; date: string | null }[] = [];
    $("item").slice(0, 6).each((_, el) => {
      const link = $(el).find("link").first().text();
      let real = link;
      try { const u = new URL(link.replace(/&amp;/g, "&")); real = u.searchParams.get("url") || link; } catch { /* keep */ }
      const pd = $(el).find("pubDate").first().text();
      const d = pd ? new Date(pd) : null;
      raw.push({ title: cleanWhitespace($(el).find("title").first().text()), url: real, desc: cleanWhitespace($(el).find("description").first().text()), date: d && !isNaN(+d) ? d.toISOString().slice(0, 10) : null });
    });
    const items: Candidate[] = [];
    for (const a of raw.slice(0, 4)) {
      if (!/^https?:/.test(a.url)) continue;
      let text = "";
      try { const page = await cachedFetch(a.url, { ttlSec: 86400, timeoutMs: 7000, guard: true }); if (page.status === 200) text = articleText(page.body); } catch { /* title and snippet only */ }
      items.push({ provider: "bing-news", url: a.url, title: a.title, domain: domainOf(a.url), publishedAt: a.date, text: text || (a.title + ". " + a.desc) });
    }
    return { items, status: { provider: "bing-news", ok: true, count: items.length, note: "Date shown is the feed publication date" } };
  } catch (err: any) { return { items: [], status: { provider: "bing-news", ok: false, count: 0, note: String(err.message || err) } }; }
}

export async function factCheckApi(claim: string, lang: "en" | "ar"): Promise<{ items: Candidate[]; status: ProviderStatus }> {
  const key = process.env.FACTCHECK_API_KEY?.trim();
  if (!key) return { items: [], status: { provider: "google-factcheck", ok: false, count: 0, note: "Not configured (optional free API key FACTCHECK_API_KEY)" } };
  try {
    const url = `https://factchecktools.googleapis.com/v1alpha1/claims:search?query=${encodeURIComponent(claim.slice(0, 200))}&languageCode=${lang}&pageSize=5&key=${key}`;
    const r = await cachedFetch(url, { ttlSec: 86400 });
    if (r.status !== 200) throw new Error("HTTP " + r.status);
    const items: Candidate[] = [];
    for (const c of JSON.parse(r.body).claims ?? []) for (const rv of c.claimReview ?? []) {
      items.push({ provider: "google-factcheck", url: rv.url, title: rv.title || c.text, domain: domainOf(rv.url), publishedAt: rv.reviewDate ? String(rv.reviewDate).slice(0, 10) : null, text: `${c.text}. Rating: ${rv.textualRating}`, rating: rv.textualRating, ratingStance: ratingStance(rv.textualRating || "") });
    }
    return { items, status: { provider: "google-factcheck", ok: true, count: items.length, note: "Published fact-check ratings by the reviewing organisation" } };
  } catch (err: any) { return { items: [], status: { provider: "google-factcheck", ok: false, count: 0, note: String(err.message || err) } }; }
}

export function articleText(html: string): string {
  const $ = cheerio.load(html);
  $("script,style,nav,footer,header,aside,form,noscript,iframe").remove();
  const root = $("article").length ? $("article") : $("main").length ? $("main") : $("body");
  const paras = root.find("p").map((_, el) => $(el).text()).get().map(cleanWhitespace).filter((t) => t.length > 40);
  return paras.join("\n").slice(0, 20000);
}

export function pageMeta(html: string, url: string) {
  const $ = cheerio.load(html);
  const meta = (n: string) => $(`meta[property="${n}"],meta[name="${n}"]`).attr("content");
  return {
    title: cleanWhitespace(meta("og:title") || $("title").first().text() || url),
    publishedAt: (meta("article:published_time") || meta("date") || meta("pubdate") || $("time[datetime]").first().attr("datetime") || "").slice(0, 10) || null,
    siteName: meta("og:site_name") || domainOf(url),
  };
}
