import { describe, it, expect } from "vitest";
import { extractClaims, classifySentence, splitSentences } from "../lib/nlp/claims";
import { extractEntities } from "../lib/nlp/entities";
import { judgeStance, ratingStance } from "../lib/nlp/stance";
import { assessClaim, assessInvestigation } from "../lib/verdict";
import { jaccard, tokens, registrable } from "../lib/nlp/text";
import { isPrivateIp } from "../lib/search/fetchcache";
import { sniff } from "../lib/upload";

describe("claim extraction", () => {
  it("separates facts from opinions and questions", () => {
    expect(classifySentence("The government announced a 12% rise in prices in March 2024.").kind).toBe("factual");
    expect(classifySentence("I think this is the worst policy ever made.").kind).toBe("opinion");
    expect(classifySentence("Is this really true?").kind).toBe("unclear");
  });
  it("handles Arabic", () => {
    expect(classifySentence("أعلنت وزارة الصحة ارتفاع الإصابات بنسبة 15 بالمئة في يناير 2024.").kind).toBe("factual");
    expect(classifySentence("أعتقد أن هذا القرار فظيع جدا.").kind).toBe("opinion");
  });
  it("does not split on abbreviations", () => {
    expect(splitSentences("Dr. Smith said it rained. It did not snow.").length).toBe(2);
  });
  it("puts checkable claims first and de-duplicates", () => {
    const c = extractClaims("I love it here. WHO said 5 million people were vaccinated in 2021. WHO said 5 million people were vaccinated in 2021.");
    expect(c.filter((x) => x.text.includes("WHO")).length).toBe(1);
    expect(c[0].checkWorthy).toBe(true);
  });
});

describe("entities", () => {
  it("finds dates, orgs, places, numbers", () => {
    const e = extractEntities("The World Health Organization said on 12 March 2020 that 5 million people in Egypt were affected.");
    const kinds = e.map((x) => x.kind + ":" + x.value);
    expect(kinds.some((k) => k.startsWith("date:12 March 2020"))).toBe(true);
    expect(kinds.some((k) => k.startsWith("organization:World Health Organization"))).toBe(true);
    expect(kinds).toContain("place:Egypt");
    expect(kinds.some((k) => k.startsWith("number:5 million"))).toBe(true);
  });
  it("normalises Arabic-Indic digits in dates", () => {
    expect(extractEntities("في ١٢ مارس ٢٠٢٠ أعلنت الحكومة").some((x) => x.kind === "date")).toBe(true);
  });
});

describe("stance", () => {
  const claim = "The city banned cars from the old town in 2021.";
  it("marks matching text as supporting", () => {
    expect(judgeStance(claim, "Officials confirmed the city banned cars from the old town in 2021 after a vote.").stance).toBe("supports");
  });
  it("marks debunking text as challenging", () => {
    expect(judgeStance(claim, "Fact check: claim that the city banned cars from the old town in 2021 is false and misleading.").stance).toBe("challenges");
  });
  it("flags number mismatch", () => {
    expect(judgeStance(claim, "The city banned cars from the old town in 2019 after a vote.").stance).toBe("challenges");
  });
  it("unrelated text is only related", () => {
    expect(judgeStance(claim, "Football season starts next week with several matches.").stance).toBe("related");
  });
  it("detects negation as a challenge and ignores questions", () => {
    const c = "The Great Wall of China is visible from space with the naked eye.";
    expect(judgeStance(c, "The Great Wall of China is not actually visible from space with the naked eye.").stance).toBe("challenges");
    expect(judgeStance(c, "Is the Great Wall of China visible from space with the naked eye?").stance).toBe("related");
  });
  it("maps published ratings", () => {
    expect(ratingStance("False")).toBe("challenges");
    expect(ratingStance("True")).toBe("supports");
    expect(ratingStance("Half True")).toBe("related");
  });
});

describe("verdict rules", () => {
  const ev = (domain: string, stance: any, extra: any = {}) => ({ domain, stance, relevance: 0.8, provider: "x", credibility: "high", ...extra });
  it("is inconclusive with no evidence", () => expect(assessClaim([]).assessment).toBe("inconclusive"));
  it("is inconclusive with a single source", () => expect(assessClaim([ev("reuters.com", "supports")]).assessment).toBe("inconclusive"));
  it("needs independent domains", () => {
    expect(assessClaim([ev("a.reuters.com", "supports"), ev("b.reuters.com", "supports")]).assessment).toBe("inconclusive");
    expect(assessClaim([ev("reuters.com", "supports"), ev("bbc.com", "supports")]).assessment).toBe("supported");
  });
  it("wikipedia alone cannot decide", () => expect(assessClaim([ev("en.wikipedia.org", "supports"), ev("ar.wikipedia.org", "supports"), ev("wikidata.org", "supports")]).assessment).toBe("inconclusive"));
  it("detects contradiction and disagreement", () => {
    expect(assessClaim([ev("reuters.com", "challenges"), ev("bbc.com", "challenges")]).assessment).toBe("contradicted");
    expect(assessClaim([ev("reuters.com", "supports"), ev("bbc.com", "challenges")]).assessment).toBe("mixed");
  });
  it("reviewer stance overrides the heuristic and irrelevant removes evidence", () => {
    expect(assessClaim([ev("reuters.com", "supports", { reviewer_stance: "irrelevant" }), ev("bbc.com", "supports", { reviewer_stance: "irrelevant" })]).assessment).toBe("inconclusive");
  });
  it("never reports supported when claims are unverified", () => {
    expect(assessInvestigation([{ kind: "factual", check_worthy: true, assessment: "supported", confidence: 0.7 }, { kind: "factual", check_worthy: true, assessment: "inconclusive", confidence: 0.1 }]).assessment).toBe("inconclusive");
    expect(assessInvestigation([{ kind: "opinion", check_worthy: false, assessment: null, confidence: null }]).assessment).toBe("inconclusive");
  });
});

describe("utilities", () => {
  it("similarity", () => expect(jaccard(tokens("Egypt banned plastic bags in 2022"), tokens("In 2022 Egypt banned plastic bags"))).toBeGreaterThan(0.8));
  it("registrable domains", () => { expect(registrable("news.bbc.co.uk")).toBe("bbc.co.uk"); expect(registrable("a.b.reuters.com")).toBe("reuters.com"); });
  it("blocks private IPs (SSRF)", () => { expect(isPrivateIp("127.0.0.1")).toBe(true); expect(isPrivateIp("10.1.2.3")).toBe(true); expect(isPrivateIp("169.254.169.254")).toBe(true); expect(isPrivateIp("8.8.8.8")).toBe(false); });
  it("sniffs file types by content", () => {
    expect(sniff(Buffer.from("%PDF-1.4 hello"), "x.txt")).toBe("application/pdf");
    expect(sniff(Buffer.from([0x4d, 0x5a, 0, 0, 0]), "evil.txt")).toBeNull();
    expect(sniff(Buffer.from("hello world"), "a.txt")).toBe("text/plain");
  });
});
