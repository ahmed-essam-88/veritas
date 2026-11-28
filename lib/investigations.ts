import { one, query } from "./db";
import { similarClaims } from "./pipeline";
import { SessionUser } from "./auth";

export async function loadInvestigation(id: number) { return one<any>("SELECT * FROM investigations WHERE id=$1", [id]); }

export async function detail(inv: any, viewer: SessionUser | null, opts: { publicView?: boolean } = {}) {
  const claims = await query<any>("SELECT id,position,text,kind,check_worthy,assessment,confidence,explanation FROM claims WHERE investigation_id=$1 ORDER BY position", [inv.id]);
  const entities = await query<any>("SELECT claim_id,kind,value FROM entities WHERE investigation_id=$1 ORDER BY id", [inv.id]);
  const evidence = await query<any>(`SELECT e.id,e.claim_id,e.provider,e.url,e.title,e.domain,e.published_at,e.retrieved_at,e.quote,e.stance,e.stance_method,e.relevance,e.rating,e.reviewer_stance,
      s.credibility,s.name AS source_name,s.kind AS source_kind FROM evidence e LEFT JOIN sources s ON (e.domain=s.domain OR e.domain LIKE '%.'||s.domain)
      WHERE e.investigation_id=$1 ORDER BY e.relevance DESC`, [inv.id]);
  const timeline = await query<any>("SELECT at,kind,label,url FROM timeline_events WHERE investigation_id=$1", [inv.id]);
  timeline.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const out: any = {
    id: inv.id, title: inv.title, input_type: inv.input_type, original_text: inv.original_text, source_url: inv.source_url, lang: inv.lang, status: inv.status,
    assessment: inv.editor_assessment ?? inv.assessment, machine_assessment: inv.assessment, confidence: inv.confidence, explanation: inv.explanation, uncertainty: inv.uncertainty,
    visibility: inv.visibility, editor_note: inv.editor_note, editor_assessment: inv.editor_assessment, published_at: inv.published_at, created_at: inv.created_at, error: inv.error,
    category_id: inv.category_id, folder_id: inv.folder_id, claims, entities, evidence, timeline,
  };
  if (inv.upload_id) out.upload = await one<any>("SELECT id,filename,mime,size,sha256,metadata FROM uploads WHERE id=$1", [inv.upload_id]);
  if (!opts.publicView) {
    out.share_token = inv.share_token;
    out.members = await query<any>("SELECT u.id,u.email,u.name,m.can_edit FROM investigation_members m JOIN users u ON u.id=m.user_id WHERE m.investigation_id=$1", [inv.id]);
    out.comments = await query<any>("SELECT c.id,c.body,c.created_at,u.name FROM comments c JOIN users u ON u.id=c.user_id WHERE c.investigation_id=$1 ORDER BY c.id", [inv.id]);
    out.reviews = await query<any>("SELECT r.decision,r.comment,r.created_at,u.name FROM editorial_reviews r JOIN users u ON u.id=r.editor_id WHERE r.investigation_id=$1 ORDER BY r.id", [inv.id]);
    out.similar = [];
    for (const c of claims.filter((c) => c.kind === "factual").slice(0, 8)) {
      const s = await similarClaims(c.id, viewer?.id ?? null);
      if (s.length) out.similar.push({ claim_id: c.id, matches: s });
    }
  }
  return out;
}
