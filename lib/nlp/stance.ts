import { splitSentences } from "./claims";
import { tokens, toAsciiDigits } from "./text";

export type Stance = "supports" | "challenges" | "related";
export interface StanceResult { stance: Stance; relevance: number; quote: string; method: string }

// Phrases that indicate the text disputes a claim. Heuristic, deliberately conservative.
const CHALLENGE = /\b(false|fake|hoax|debunk(?:ed|s)?|no evidence|misleading|fabricated|untrue|incorrect|baseless|unfounded|myth|denied|denies|refuted|not true|did not|didn'?t|never happened|satire|manipulated|doctored|out of context|misattributed|unproven)\b|غير صحيح|كاذب|كذب|شائعة|مضلل|ملفق|مفبرك|لا صحة|عارٍ عن الصحة|نفى|نفت|تكذيب|خارج السياق|زائف|مزيف/i;
const SUPPORT = /\b(true|accurate|confirmed|verified|correct|indeed|did happen|reported that|according to)\b|صحيح|مؤكد|أكدت|اكدت|تأكد|تم التحقق/i;

const NEG = /\b(not|no|never|neither|nor|cannot|can't|isn't|aren't|wasn't|weren't|doesn't|don't|didn't|won't|hasn't|haven't|none|nobody|nothing|without)\b|(^|\s)(لا|ليس|ليست|لم|لن|غير|بدون|دون)(\s|$)/gi;
const negCount = (x: string) => (x.match(NEG) || []).length;

function nums(s: string) {
  return (toAsciiDigits(s).match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(/,/g, ""));
}

/** Pick the sentence in `text` that overlaps most with the claim and judge a stance. */
export function judgeStance(claim: string, text: string, titleHint = ""): StanceResult {
  const ct = tokens(claim);
  const cset = new Set(ct);
  if (!cset.size) return { stance: "related", relevance: 0, quote: "", method: "lexical-heuristic" };
  const sentences = splitSentences((titleHint ? titleHint + ". " : "") + text).slice(0, 400);
  let best = { s: "", score: 0 };
  for (const s of sentences) {
    const st = new Set(tokens(s));
    let hit = 0; cset.forEach((w) => { if (st.has(w)) hit++; });
    const score = hit / cset.size;
    if (score > best.score) best = { s, score };
  }
  const quote = best.s.length > 320 ? best.s.slice(0, 317).replace(/\s+\S*$/, "") + "..." : best.s;
  const relevance = Math.round(best.score * 100) / 100;
  if (relevance < 0.3) return { stance: "related", relevance, quote, method: "lexical-heuristic" };
  const win = best.s;
  if (/[?؟]\s*$/.test(win.trim())) return { stance: "related", relevance, quote, method: "lexical-heuristic:question" };
  const cn = nums(claim), en = nums(win);
  const negMismatch = negCount(win) % 2 !== negCount(claim) % 2 && relevance >= 0.5;
  if (negMismatch && !CHALLENGE.test(claim)) return { stance: "challenges", relevance, quote, method: "lexical-heuristic:negation" };
  const challenged = CHALLENGE.test(win) && !CHALLENGE.test(claim);
  if (challenged) return { stance: "challenges", relevance, quote, method: "lexical-heuristic" };
  if (cn.length && en.length && !cn.some((n) => en.includes(n)) && relevance >= 0.5)
    return { stance: "challenges", relevance: Math.min(relevance, 0.5), quote, method: "lexical-heuristic:number-mismatch" };
  if (relevance >= 0.55 && (!cn.length || cn.some((n) => en.includes(n)))) return { stance: "supports", relevance, quote, method: SUPPORT.test(win) ? "lexical-heuristic" : "lexical-heuristic:overlap" };
  return { stance: "related", relevance, quote, method: "lexical-heuristic" };
}

/** Map a published fact-check rating (e.g. "False", "Mostly True") to a stance. */
export function ratingStance(rating: string): Stance {
  const r = rating.toLowerCase();
  if (/false|fake|incorrect|pants|misleading|wrong|hoax|fabricat|unproven|satire|scam|منشور كاذب|كاذب|مضلل|زائف/.test(r) && !/mostly true|half true/.test(r)) return "challenges";
  if (/true|correct|accurate|right|صحيح|صحيحة/.test(r) && !/not true|half|partly/.test(r)) return "supports";
  return "related";
}
