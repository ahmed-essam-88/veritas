// Text normalisation shared by claim extraction, similarity and evidence matching (English + Arabic).
const EN_STOP = new Set("a an the and or but if then of to in on at by for with from as is are was were be been being this that these those it its he she they them his her their we you i not no do does did has have had will would can could should may might about into over after before than so such there which who whom whose what when where why how also just more most other some any each very".split(" "));
const AR_STOP = new Set("في من على الى إلى عن هذا هذه ذلك تلك هو هي هم هن نحن انا أنا انت أنت كان كانت يكون التي الذي الذين ان أن إن لا لم لن ما قد كل بعض بعد قبل مع بين حتى ثم او أو و ف ب ل ك لكن كما عند هناك حيث اذا إذا".split(" "));

export function toAsciiDigits(s: string) {
  return s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}
export function normalizeArabic(s: string) {
  return s.replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
}
export function isArabic(s: string) {
  const ar = (s.match(/[\u0600-\u06FF]/g) || []).length;
  const la = (s.match(/[A-Za-z]/g) || []).length;
  return ar > la;
}
export function tokens(s: string): string[] {
  const t = normalizeArabic(toAsciiDigits(s.toLowerCase())).replace(/[^\p{L}\p{N}%\s]/gu, " ").split(/\s+/).filter(Boolean);
  return t.filter((w) => w.length > 1 && !EN_STOP.has(w) && !AR_STOP.has(w));
}
export function normalizeClaim(s: string) { return tokens(s).join(" "); }
export function jaccard(a: string[], b: string[]) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let i = 0; A.forEach((x) => { if (B.has(x)) i++; });
  return i / (A.size + B.size - i);
}
export function cleanWhitespace(s: string) { return s.replace(/\s+/g, " ").trim(); }
export function domainOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; }
}
// crude registrable domain (handles co.uk-style suffixes)
export function registrable(host: string) {
  const p = host.split(".");
  if (p.length <= 2) return host;
  const sld = new Set(["co", "com", "org", "gov", "ac", "net", "edu"]);
  return sld.has(p[p.length - 2]) && p[p.length - 1].length === 2 ? p.slice(-3).join(".") : p.slice(-2).join(".");
}
