import { one, query } from "./db";
import { extractClaims } from "./nlp/claims";
import { extractEntities } from "./nlp/entities";
import { isArabic, normalizeClaim, domainOf, registrable, cleanWhitespace } from "./nlp/text";
import { judgeStance } from "./nlp/stance";
import { assessClaim, assessInvestigation, Ev } from "./verdict";
import { Candidate, ProviderStatus, bingNews, factCheckApi, gdelt, pageMeta, articleText, wikipedia } from "./search/providers";
import { cachedFetch } from "./search/fetchcache";
import { extractUploadText } from "./upload";

const BUDGET_MS = 50_000;

async function timeline(invId: number, at: string, kind: string, label: string, url?: string) {
  await query("INSERT INTO timeline_events(investigation_id,at,kind,label,url) VALUES ($1,$2,$3,$4,$5)", [invId, at, kind, label, url ?? null]);
}

export async function runInvestigation(invId: number) {
  const started = Date.now();
  const inv = await one<any>("SELECT * FROM investigations WHERE id=$1", [invId]);
  if (!inv) throw new Error("Investigation not found");
  await query("UPDATE investigations SET status='running', error=NULL, updated_at=now() WHERE id=$1", [invId]);
  await query("DELETE FROM claims WHERE investigation_id=$1", [invId]); // cascades evidence + entities
  await query("DELETE FROM timeline_events WHERE investigation_id=$1", [invId]);
  const notes: string[] = [];
  try {
    await timeline(invId, new Date().toISOString(), "system", "Investigation started");
    let text = inv.original_text as string;
    let title = inv.title as string;

    if (inv.input_type === "url") {
      const r = await cachedFetch(inv.source_url, { guard: true, ttlSec: 3600, timeoutMs: 12000 });
      if (r.status !== 200) throw new Error(`Could not fetch the article (HTTP ${r.status}). Paste the text instead.`);
      const meta = pageMeta(r.body, inv.source_url);
      const body = articleText(r.body);
      if (body.length < 80) throw new Error("No readable article text was found at that URL (it may need JavaScript or a login). Paste the text instead.");
      text = body; title = meta.title.slice(0, 200);
      await query("UPDATE investigations SET original_text=$2, title=$3 WHERE id=$1", [invId, text.slice(0, 50000), title]);
      await timeline(invId, meta.publishedAt || new Date().toISOString().slice(0, 10), "publication", `Submitted article published by ${meta.siteName}${meta.publishedAt ? "" : " (publication date not found)"}`, inv.source_url);
    } else if (inv.input_type === "document") {
      const d = await extractUploadText(inv.upload_id);
      text = cleanWhitespace(d.text) ? d.text : "";
      if (text.trim().length < 40) throw new Error("No extractable text in the document (scanned PDFs need OCR, which is not available offline).");
      await query("UPDATE investigations SET original_text=$2 WHERE id=$1", [invId, text.slice(0, 50000)]);
      notes.push(`Document: ${d.note}`);
    } else if (inv.input_type === "image") {
      notes.push("Image analysis is limited to metadata and a content hash. The image itself is not interpreted: no OCR or visual model runs here. Claims below come from the caption you supplied.");
      const up = await one<any>("SELECT metadata FROM uploads WHERE id=$1", [inv.upload_id]);
      const m = up?.metadata;
      if (m?.capturedAt) await timeline(invId, String(m.capturedAt), "image", "Capture time recorded in image metadata (can be edited by anyone)");
    }

    const lang = isArabic(text) ? "ar" : "en";
    await query("UPDATE investigations SET lang=$2 WHERE id=$1", [invId, lang]);
    const extracted = extractClaims(text.slice(0, 30000), 14);
    const claimRows: any[] = [];
    let pos = 0;
    for (const c of extracted) {
      const row = await one<any>("INSERT INTO claims(investigation_id,position,text,kind,check_worthy,normalized) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *", [invId, pos++, c.text, c.kind, c.checkWorthy, normalizeClaim(c.text)]);
      claimRows.push(row);
      for (const e of extractEntities(c.text)) {
        await query("INSERT INTO entities(investigation_id,claim_id,kind,value) VALUES ($1,$2,$3,$4)", [invId, row.id, e.kind, e.value]);
        if (e.kind === "date") await timeline(invId, e.value, "mentioned", `Date mentioned in claim: "${c.text.slice(0, 90)}"`);
      }
    }

    const statuses: Record<string, ProviderStatus> = {};
    const targets = claimRows.filter((c) => c.kind === "factual" && c.check_worthy).slice(0, 6);
    const skipped: string[] = [];
    const srcRows = await query<any>("SELECT domain,credibility FROM sources");
    const cred = (dom: string) => { const r = registrable(dom); return srcRows.find((s) => s.domain === r || s.domain === dom || dom.endsWith("." + s.domain))?.credibility ?? "unrated"; };

    for (const claim of targets) {
      if (Date.now() - started > BUDGET_MS) { skipped.push(claim.text); continue; }
      const [wk, gd, fc, bn] = await Promise.all([wikipedia(claim.text, lang), gdelt(claim.text, lang), factCheckApi(claim.text, lang), bingNews(claim.text, lang)]);
      for (const s of [wk.status, gd.status, fc.status, bn.status]) statuses[s.provider] = s;
      const seen = new Set<string>();
      const cands: Candidate[] = [...fc.items, ...gd.items, ...bn.items, ...wk.items].filter((c) => (seen.has(c.url) ? false : (seen.add(c.url), true)));
      const judged = cands.map((c) => {
        if (c.ratingStance) return { c, stance: c.ratingStance, relevance: 1, quote: `Rating by ${c.domain}: ${c.rating}`, method: "published-rating" };
        const j = judgeStance(claim.text, c.text, c.title);
        return { c, stance: j.stance, relevance: j.relevance, quote: j.quote, method: j.method };
      }).sort((a, b) => b.relevance - a.relevance);
      const keep = [...judged.filter((j) => j.stance !== "related").slice(0, 8), ...judged.filter((j) => j.stance === "related").slice(0, 2)];
      const evs: Ev[] = [];
      for (const j of keep) {
        await query("INSERT INTO evidence(investigation_id,claim_id,provider,url,title,domain,published_at,quote,stance,stance_method,relevance,rating) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
          [invId, claim.id, j.c.provider, j.c.url, j.c.title.slice(0, 300), j.c.domain, j.c.publishedAt, j.quote || null, j.stance, j.method, j.relevance, j.c.rating ?? null]);
        if (j.c.publishedAt) await timeline(invId, j.c.publishedAt, "evidence", `${j.c.domain}: ${j.c.title.slice(0, 100)}`, j.c.url);
        evs.push({ domain: j.c.domain, stance: j.stance as any, relevance: j.relevance, provider: j.c.provider, credibility: cred(j.c.domain) });
      }
      const a = assessClaim(evs);
      await query("UPDATE claims SET assessment=$2,confidence=$3,explanation=$4 WHERE id=$1", [claim.id, a.assessment, a.confidence, a.explanation + " " + a.uncertainty]);
    }
    for (const c of claimRows) if (c.kind === "factual" && c.check_worthy && skipped.includes(c.text)) {
      await query("UPDATE claims SET assessment='inconclusive',confidence=0.1,explanation='Not checked: the research time budget ran out. Re-run the investigation.' WHERE id=$1", [c.id]);
    }
    const offline = Object.values(statuses).filter((s) => !s.ok && s.provider !== "google-factcheck" && s.provider !== "bing-news");
    if (offline.length) notes.push("Unavailable during this run: " + offline.map((s) => `${s.provider} (${s.note})`).join("; "));
    if (!process.env.FACTCHECK_API_KEY) notes.push("Google Fact Check Tools is not configured, so published fact-check ratings were not searched.");

    const finalClaims = await query<any>("SELECT kind,check_worthy,assessment,confidence FROM claims WHERE investigation_id=$1", [invId]);
    const o = assessInvestigation(finalClaims);
    const unc = [o.uncertainty, ...notes].join(" ");
    await query("UPDATE investigations SET status='done', assessment=$2, confidence=$3, explanation=$4, uncertainty=$5, updated_at=now() WHERE id=$1", [invId, o.assessment, o.confidence, o.explanation, unc]);
    await timeline(invId, new Date().toISOString(), "system", `Investigation finished: ${o.assessment}`);
  } catch (e: any) {
    await query("UPDATE investigations SET status='failed', error=$2, updated_at=now() WHERE id=$1", [invId, String(e.message || e).slice(0, 500)]);
    throw e;
  }
}

/** Claims in other investigations similar to the given claim (duplicate claim detection). */
export async function similarClaims(claimId: number, viewerId: number | null, threshold = 0.6) {
  const { jaccard } = await import("./nlp/text");
  const c = await one<any>("SELECT id,normalized,investigation_id FROM claims WHERE id=$1", [claimId]);
  if (!c) return [];
  const rows = await query<any>(`SELECT c.id,c.text,c.normalized,c.assessment,i.id AS investigation_id,i.title FROM claims c JOIN investigations i ON i.id=c.investigation_id
    WHERE c.id<>$1 AND c.kind='factual' AND (i.visibility='public' OR i.owner_id=$2) ORDER BY c.id DESC LIMIT 2000`, [claimId, viewerId ?? -1]);
  const a = c.normalized.split(" ");
  return rows.map((r) => ({ ...r, similarity: Math.round(jaccard(a, r.normalized.split(" ")) * 100) / 100 })).filter((r) => r.similarity >= threshold).sort((x, y) => y.similarity - x.similarity).slice(0, 5)
    .map(({ normalized, ...rest }) => rest);
}
