// Evidence-based assessment. An AI model never decides a verdict by itself:
// the result depends on independent sources found, their stance (heuristic or reviewer-corrected) and credibility.
import { registrable } from "./nlp/text";

export type Assessment = "supported" | "contradicted" | "mixed" | "inconclusive";
export interface Ev { domain: string; stance: "supports" | "challenges" | "related"; reviewer_stance?: string | null; relevance: number; provider: string; credibility?: string }

const credWeight = (c?: string) => (c === "high" ? 1 : c === "medium" ? 0.7 : c === "low" ? 0.25 : 0.5);

export function effectiveStance(e: Ev) {
  return (e.reviewer_stance ?? e.stance) as "supports" | "challenges" | "related" | "irrelevant";
}

export function assessClaim(evidence: Ev[]): { assessment: Assessment; confidence: number; explanation: string; uncertainty: string } {
  const side = { supports: new Map<string, number>(), challenges: new Map<string, number>() };
  for (const e of evidence) {
    const st = effectiveStance(e);
    if (st !== "supports" && st !== "challenges") continue;
    if (e.reviewer_stance == null && e.relevance < 0.35) continue;
    const dom = registrable(e.domain);
    // Fact-check provider entries and reviewer-confirmed items carry full relevance weight
    let w = credWeight(e.credibility);
    if (/wikipedia|wikidata/.test(dom)) w *= 0.5; // community-edited: helps, cannot decide alone
    if (e.reviewer_stance != null) w = Math.max(w, 0.8);
    const m = side[st];
    m.set(dom, Math.max(m.get(dom) ?? 0, w));
  }
  const sum = (m: Map<string, number>) => Array.from(m.values()).reduce((a, b) => a + b, 0);
  const sw = sum(side.supports), cw = sum(side.challenges);
  const sn = side.supports.size, cn = side.challenges.size;
  const nonWiki = (m: Map<string, number>) => Array.from(m.keys()).filter((d) => !/wikipedia|wikidata/.test(d)).length;
  const sup = `${sn} independent source(s) supporting`, chal = `${cn} independent source(s) challenging`;

  if (sw >= 1.5 && nonWiki(side.supports) >= 1 && cw < 0.5)
    return { assessment: "supported", confidence: Math.min(0.85, 0.35 + 0.15 * sw), explanation: `Found ${sup} and none credibly challenging.`, uncertainty: "Source stance is detected with a keyword heuristic unless a reviewer corrected it. Treat as supported by the sources listed, not as proven." };
  if (cw >= 1.5 && nonWiki(side.challenges) >= 1 && sw < 0.5)
    return { assessment: "contradicted", confidence: Math.min(0.85, 0.35 + 0.15 * cw), explanation: `Found ${chal} and none credibly supporting.`, uncertainty: "Source stance is detected with a keyword heuristic unless a reviewer corrected it. Check each source before relying on this." };
  if (sw >= 0.7 && cw >= 0.7)
    return { assessment: "mixed", confidence: 0.4, explanation: `Sources disagree: ${sup} and ${chal}.`, uncertainty: "Independent sources point in different directions. Read both sides and check the dates." };
  return { assessment: "inconclusive", confidence: 0.15, explanation: sn + cn === 0 ? "No independent source with a clear stance on this claim was found." : `Not enough independent, credible evidence: ${sup}, ${chal}.`, uncertainty: "Insufficient evidence. This does not mean the claim is true or false." };
}

export function assessInvestigation(claims: { kind: string; check_worthy: boolean; assessment: Assessment | null; confidence: number | null }[]) {
  const checked = claims.filter((c) => c.kind === "factual" && c.check_worthy);
  if (!checked.length) return { assessment: "inconclusive" as Assessment, confidence: 0.1, explanation: "No checkable factual claims were found in the submitted content.", uncertainty: "Opinions and questions are not fact-checked." };
  const n = (a: Assessment) => checked.filter((c) => c.assessment === a).length;
  const s = n("supported"), c = n("contradicted"), m = n("mixed"), i = n("inconclusive");
  const avg = checked.reduce((a, x) => a + (x.confidence ?? 0), 0) / checked.length;
  const detail = `${checked.length} checkable claim(s): ${s} supported, ${c} contradicted, ${m} mixed, ${i} inconclusive.`;
  const unc = i ? `${i} claim(s) could not be verified from the sources found.` : "Based on automated source search plus heuristic stance detection; editorial review is recommended before publishing.";
  let a: Assessment;
  if ((s > 0 && c > 0) || m > 0) a = "mixed";
  else if (c > 0) a = "contradicted";
  else if (s === checked.length) a = "supported";
  else a = "inconclusive";
  return { assessment: a, confidence: Math.round(avg * 100) / 100, explanation: detail, uncertainty: unc };
}

export const confidenceLevel = (c: number | null | undefined) => (c == null ? "n/a" : c >= 0.65 ? "high" : c >= 0.35 ? "medium" : "low");
