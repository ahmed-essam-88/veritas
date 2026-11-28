import { cleanWhitespace, isArabic, normalizeClaim, toAsciiDigits } from "./text";

export type ClaimKind = "factual" | "opinion" | "unclear";
export interface ExtractedClaim { text: string; kind: ClaimKind; checkWorthy: boolean }

const OPINION_EN = /\b(i think|i believe|i feel|in my opinion|we believe|should|ought to|must be|best|worst|beautiful|ugly|terrible|awful|amazing|wonderful|horrible|disgusting|incredible|probably|maybe|perhaps|appears? to|allegedly|i hope|i wish|unfair|better than|worse than|shameful|outrageous)\b/i;
const OPINION_AR = /(أعتقد|اعتقد|في رأيي|برأيي|أظن|اظن|أشعر|يجب أن|يجب ان|ينبغي|الأفضل|الافضل|الأسوأ|الاسوا|رائع|فظيع|مروع|ربما|يبدو أن|يبدو ان|على الأرجح|اتمنى|أتمنى|مخزي)/;
const FACT_EN = /\b(said|says|announced|reported|confirmed|stated|claimed|according to|killed|died|born|founded|signed|elected|released|increased|decreased|rose|fell|doubled|cost|costs|caused|causes|cures?|invented|discovered|won|lost|banned|approved|arrested|launched|published|found that|study|data|statistics|percent|million|billion|thousand)\b/i;
const FACT_AR = /(قال|قالت|أعلن|اعلن|أعلنت|أكد|اكد|ذكر|ذكرت|صرح|وفقا ل|وفقاً ل|حسب|مقتل|توفي|توفى|ولد|تأسس|وقع|انتخب|أصدر|ارتفع|انخفض|تضاعف|تسبب|يسبب|يعالج|اخترع|اكتشف|فاز|حظر|أقر|اعتقل|أطلق|نشر|دراسة|بيانات|إحصائيات|بالمئة|بالمائة|مليون|مليار|ألف)/;
const HAS_NUMBER = /\d/;
const HAS_DATE = /\b(1[5-9]\d\d|20\d\d)\b|\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|jun(e)?|jul(y)?|aug(ust)?|sep(tember)?|oct(ober)?|nov(ember)?|dec(ember)?)\b|يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر/i;
const ABBREV = /\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|No|Inc|Ltd|Co|U\.S|U\.K)\.$/i;

export function splitSentences(text: string): string[] {
  const t = text.replace(/\r/g, "").replace(/\n{2,}/g, "\n");
  const out: string[] = [];
  for (const line of t.split("\n")) {
    const parts = line.split(/(?<=[.!?؟…])\s+/);
    let buf = "";
    for (const p of parts) {
      buf = buf ? buf + " " + p : p;
      if (ABBREV.test(buf.trim())) continue;
      out.push(cleanWhitespace(buf)); buf = "";
    }
    if (buf) out.push(cleanWhitespace(buf));
  }
  return out.filter((s) => s.length > 0);
}

export function classifySentence(s: string): { kind: ClaimKind; checkWorthy: boolean } {
  const ar = isArabic(s);
  const norm = toAsciiDigits(s);
  const words = norm.split(/\s+/).filter(Boolean).length;
  if (/[?؟]\s*$/.test(s)) return { kind: "unclear", checkWorthy: false };
  if (words < 4) return { kind: "unclear", checkWorthy: false };
  const opinion = (ar ? OPINION_AR : OPINION_EN).test(s) || OPINION_EN.test(s) && !ar;
  const factual = (ar ? FACT_AR : FACT_EN).test(s) || HAS_NUMBER.test(norm) || HAS_DATE.test(norm);
  if (opinion && !HAS_NUMBER.test(norm) && !(ar ? FACT_AR : FACT_EN).test(s)) return { kind: "opinion", checkWorthy: false };
  if (opinion && factual) return { kind: "factual", checkWorthy: true }; // mixed sentence: the checkable part still matters
  if (factual) return { kind: "factual", checkWorthy: words >= 5 };
  // Declarative sentence with a proper-noun-like token and a copula is treated as a weak factual claim
  const proper = ar ? false : /\b[A-Z][a-z]+/.test(s.slice(1)) ;
  if (proper && /\b(is|are|was|were|has|have|had)\b/.test(s)) return { kind: "factual", checkWorthy: true };
  return { kind: "unclear", checkWorthy: false };
}

export function extractClaims(text: string, max = 12): ExtractedClaim[] {
  const seen = new Set<string>();
  const res: ExtractedClaim[] = [];
  for (const s of splitSentences(text)) {
    if (s.length > 600) continue;
    const key = normalizeClaim(s);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    res.push({ text: s, ...classifySentence(s) });
  }
  // Keep every checkable factual claim first, then others, up to max
  res.sort((a, b) => Number(b.checkWorthy) - Number(a.checkWorthy));
  return res.slice(0, max);
}
