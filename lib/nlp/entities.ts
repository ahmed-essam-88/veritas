import { toAsciiDigits } from "./text";

export interface Ent { kind: "date" | "person" | "place" | "organization" | "number"; value: string }

const MONTHS_EN = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const MONTHS_AR = "(?:يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر|كانون الثاني|شباط|آذار|نيسان|أيار|حزيران|تموز|آب|أيلول|تشرين الأول|تشرين الثاني|كانون الأول)";
const DATE_RES = [
  /\b\d{4}-\d{2}-\d{2}\b/g,
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTHS_EN}\\.?,?\\s+\\d{4}\\b`, "gi"),
  new RegExp(`\\b${MONTHS_EN}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}\\b`, "gi"),
  new RegExp(`\\b${MONTHS_EN}\\.?\\s+\\d{4}\\b`, "gi"),
  new RegExp(`\\d{1,2}\\s+${MONTHS_AR}\\s+\\d{4}`, "g"),
  new RegExp(`${MONTHS_AR}\\s+\\d{4}`, "g"),
  /\b(?:1[5-9]|20)\d{2}\b/g,
];
const ORG_CUE = /\b((?:[A-Z][\w&'-]*\s+){0,4}(?:Inc|Corp|Corporation|Ltd|LLC|Company|University|Ministry|Department|Agency|Organization|Organisation|Association|Bank|Council|Committee|Commission|Union|Institute|Foundation|Party|Army|Police|Court|Parliament|Congress|Senate|Nations)\b)/g;
const ORG_ACR = /\b(WHO|UN|UNESCO|UNICEF|NATO|EU|FBI|CIA|IMF|NASA|OPEC|FIFA|BBC|CNN|AFP|AP|NGO|WTO|OECD)\b/g;
const ORG_AR = /((?:وزارة|جامعة|منظمة|شركة|بنك|مجلس|هيئة|حزب|جيش|الأمم المتحدة|الاتحاد|مؤسسة|محكمة|برلمان|مجمع)\s+[\u0600-\u06FF]+(?:\s+[\u0600-\u06FF]+)?)/g;
const PLACES = ["Egypt","Cairo","Alexandria","Giza","Gaza","Israel","Palestine","Lebanon","Syria","Iraq","Iran","Jordan","Saudi Arabia","Yemen","Sudan","Libya","Tunisia","Algeria","Morocco","Turkey","Russia","Ukraine","China","India","Pakistan","Japan","United States","USA","United Kingdom","UK","France","Germany","Italy","Spain","Canada","Brazil","Mexico","Australia","London","Paris","Berlin","Moscow","Beijing","Washington","New York","Dubai","Africa","Europe","Asia","America","Mediterranean","Nile","Suez"];
const PLACES_AR = ["مصر","القاهرة","الإسكندرية","الاسكندرية","الجيزة","غزة","إسرائيل","فلسطين","لبنان","سوريا","العراق","إيران","الأردن","السعودية","اليمن","السودان","ليبيا","تونس","الجزائر","المغرب","تركيا","روسيا","أوكرانيا","الصين","الهند","باكستان","اليابان","الولايات المتحدة","أمريكا","بريطانيا","فرنسا","ألمانيا","إيطاليا","إسبانيا","كندا","البرازيل","لندن","باريس","برلين","موسكو","بكين","واشنطن","دبي","أفريقيا","أوروبا","آسيا","النيل","السويس"];
const TITLES = /\b(?:Mr|Mrs|Ms|Dr|Prof|President|Minister|Prime Minister|King|Queen|Prince|Sheikh|Senator|General|Chairman|CEO)\.?\s+((?:[A-Z][a-z'’-]+)(?:\s+[A-Z][a-z'’-]+){0,2})/g;
const TITLES_AR = /(?:الرئيس|الدكتور|د\.|الوزير|رئيس الوزراء|الملك|الأمير|الشيخ|السيد|السيدة|المهندس|الجنرال)\s+([\u0600-\u06FF]+(?:\s+[\u0600-\u06FF]+){0,2})/g;
const CAPSEQ = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/g;

export function extractEntities(text: string): Ent[] {
  const t = toAsciiDigits(text);
  const out: Ent[] = [];
  const seen = new Set<string>();
  const add = (kind: Ent["kind"], value: string) => {
    const v = value.trim().replace(/[.,;:]+$/, "").replace(/^(?:The|A|An)\s+/, "");
    const k = kind + "|" + v.toLowerCase();
    if (v.length < 2 || seen.has(k)) return;
    seen.add(k); out.push({ kind, value: v });
  };
  let consumed = t;
  for (const re of DATE_RES) { for (const m of consumed.matchAll(re)) add("date", m[0]); consumed = consumed.replace(re, " "); }
  for (const m of t.matchAll(/\b\d+(?:[.,]\d+)*\s?(?:%|percent|per cent|million|billion|trillion|thousand|km|kg|m|USD|EUR|EGP|dollars?|euros?|pounds?|people|deaths|cases)\b|\b\d+(?:[.,]\d+)*\s?%/gi)) add("number", m[0]);
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)*)\s?(?:بالمئة|بالمائة|مليون|مليار|ألف|دولار|جنيه|يورو|شخص|قتيل)/g)) add("number", m[0]);
  for (const m of t.matchAll(ORG_CUE)) add("organization", m[1]);
  for (const m of t.matchAll(ORG_ACR)) add("organization", m[1]);
  for (const m of t.matchAll(ORG_AR)) add("organization", m[1]);
  for (const p of PLACES) if (new RegExp(`\\b${p}\\b`).test(t)) add("place", p);
  for (const p of PLACES_AR) if (t.includes(p)) add("place", p);
  for (const m of t.matchAll(TITLES)) add("person", m[1]);
  for (const m of t.matchAll(TITLES_AR)) add("person", m[1]);
  const known = new Set(out.map((e) => e.value.toLowerCase()));
  for (const m of t.matchAll(CAPSEQ)) {
    const v = m[1];
    if (known.has(v.toLowerCase()) || PLACES.includes(v)) continue;
    if (out.some((e) => e.value.toLowerCase().includes(v.toLowerCase()))) continue;
    if (/^(The|This|That|These|Those|According|However|In|On|At|It|He|She|They|We)\b/.test(v)) continue;
    add("person", v); // capitalised two-word sequence: likely a person (heuristic; reviewers can correct)
  }
  return out;
}
