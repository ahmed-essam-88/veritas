"use client";
import { useEffect, useState } from "react";
import { Download, RefreshCw, Trash2, Share2, ExternalLink } from "lucide-react";
import { useI18n } from "./I18n";
import { AssessBadge, confLabel } from "./Badge";

type Mode = "owner" | "public";
const entKinds = ["date", "person", "place", "organization", "number"];

export function ReportView({ initial, mode, token }: { initial: any; mode: Mode; token?: string }) {
  const { t, lang } = useI18n();
  const [d, setD] = useState<any>(initial);
  const [msg, setMsg] = useState("");
  const live = d.status === "queued" || d.status === "running";
  async function reload() { const r = await fetch(`/api/investigations/${d.id}`); if (r.ok) setD(await r.json()); }
  useEffect(() => { if (mode !== "owner" || !live) return; const i = setInterval(reload, 3000); return () => clearInterval(i); }, [live, mode]);
  const post = async (path: string, body?: any, method = "POST") => {
    const r = await fetch(`/api/investigations/${d.id}${path}`, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) setMsg(j.error || t.err_generic); else setMsg(""); await reload(); return r.ok;
  };
  const owner = mode === "owner";
  const stName = (s: string) => (t as any)["st_" + s];
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const evFor = (cid: number, stance: string) => d.evidence.filter((e: any) => (e.reviewer_stance ?? e.stance) === stance && e.claim_id === cid);

  // Source comparison: one row per domain
  const byDomain = new Map<string, any>();
  for (const e of d.evidence) { const k = e.domain; const row = byDomain.get(k) ?? { domain: k, name: e.source_name, cred: e.credibility, n: 0, sup: 0, cha: 0, dates: [] as string[] }; row.n++; const s = e.reviewer_stance ?? e.stance; if (s === "supports") row.sup++; if (s === "challenges") row.cha++; if (e.published_at) row.dates.push(e.published_at); byDomain.set(k, row); }

  return (
    <article className="space-y-8">
      <header>
        <div className="flex flex-wrap items-center gap-3 mb-2">
          <AssessBadge a={d.status === "done" ? d.assessment : null} big />
          {d.status === "done" && <span className="text-sm">{t.confidence}: <strong>{confLabel(t, d.confidence)}</strong></span>}
          {live && <span className="chip border-ink/40" role="status">{(t as any)["status_" + d.status]}</span>}
          {d.status === "failed" && <span className="chip border-bad text-bad">{t.status_failed}</span>}
          {d.visibility === "public" && <span className="chip border-ok text-ok">{t.vis_public}</span>}
        </div>
        <h1 className="text-3xl font-bold leading-tight">{d.title}</h1>
        {d.status === "failed" && <p role="alert" className="text-bad mt-2">{d.error}</p>}
        {d.editor_assessment ? <p className="mt-2 text-ok font-medium">{t.editor_reviewed}.{d.editor_note ? ` ${t.editor_note}: ${d.editor_note}` : ""}</p> : d.status === "done" && <p className="mt-2 text-sm text-warn">{t.machine_warning}</p>}
        {d.explanation && <p className="mt-2">{d.explanation}</p>}
      </header>

      {d.status === "done" && (
        <div className="flex flex-wrap gap-2 no-print">
          <a className="btn-ghost" href={`/api/investigations/${d.id}/export${token ? `?token=${token}` : ""}`}><Download size={16} />{t.export_pdf}</a>
          {owner && <button className="btn-ghost" onClick={() => post("/rerun")} disabled={d.visibility === "public"}><RefreshCw size={16} />{t.rerun}</button>}
          {owner && <button className="btn-ghost" onClick={async () => { if (confirm("Delete?")) { await post("", undefined, "DELETE"); window.location.href = "/investigations"; } }}><Trash2 size={16} />{t.delete}</button>}
        </div>
      )}
      {msg && <p role="alert" className="text-bad text-sm">{msg}</p>}

      <section className="card">
        <h2 className="text-lg font-bold mb-2">{t.original}</h2>
        {d.source_url && <p dir="ltr"><a className="underline inline-flex items-center gap-1" href={d.source_url} rel="noopener noreferrer nofollow" target="_blank">{d.source_url}<ExternalLink size={14} /></a></p>}
        {d.input_type !== "url" && <p className="whitespace-pre-wrap max-h-56 overflow-auto">{d.original_text}</p>}
        {d.upload && <div className="mt-3 text-sm space-y-2">
          <p><strong>{d.upload.filename}</strong> ({d.upload.mime}, {Math.round(d.upload.size / 1024)} KB)</p>
          {d.upload.mime.startsWith("image/") && <img src={`/api/investigations/${d.id}/file${token ? `?token=${token}` : ""}`} alt={d.upload.filename} className="max-h-64 border border-rule" />}
          {d.upload.metadata && d.input_type === "image" && <div className="bg-paper p-3 border border-rule"><p className="font-medium">{t.upload_meta}</p><ul className="list-disc ms-5">
            <li>{t.sha}: <code className="break-all">{d.upload.metadata.sha256}</code></li>
            {d.upload.metadata.camera && <li>Camera: {d.upload.metadata.camera}</li>}
            {d.upload.metadata.software && <li>Software: {d.upload.metadata.software}</li>}
            {d.upload.metadata.capturedAt && <li>Captured: {d.upload.metadata.capturedAt}</li>}
            {d.upload.metadata.modifiedAt && <li>Modified: {d.upload.metadata.modifiedAt}</li>}
            {d.upload.metadata.gps && <li>GPS: {d.upload.metadata.gps.lat?.toFixed?.(4)}, {d.upload.metadata.gps.lon?.toFixed?.(4)}</li>}
            {(d.upload.metadata.notes || []).map((n: string) => <li key={n}>{n}</li>)}
          </ul>
            <p className="mt-2">{t.reverse}:</p>
            <p className="flex flex-wrap gap-3"><a className="underline" target="_blank" rel="noopener noreferrer" href="https://lens.google.com/">Google Lens</a><a className="underline" target="_blank" rel="noopener noreferrer" href="https://tineye.com/">TinEye</a><a className="underline" target="_blank" rel="noopener noreferrer" href="https://yandex.com/images/">Yandex Images</a></p>
          </div>}
        </div>}
      </section>

      {d.claims.map((c: any) => {
        const ents = d.entities.filter((e: any) => e.claim_id === c.id);
        return (
          <section key={c.id} className="card space-y-3" aria-label={`${t.claims} ${c.position + 1}`}>
            <div className="flex flex-wrap items-start gap-2">
              <span className={`chip ${c.kind === "factual" ? "border-ink" : "border-mute text-mute"}`}>{(t as any)["k_" + c.kind]}{c.check_worthy ? ` · ${t.checkable}` : ""}</span>
              {c.assessment && <AssessBadge a={c.assessment} />}
              {c.assessment && <span className="text-xs text-mute">{t.confidence}: {confLabel(t, c.confidence)}</span>}
            </div>
            <p className="serif text-xl">{c.text}</p>
            {c.explanation && <p className="text-sm text-mute">{c.explanation}</p>}
            {ents.length > 0 && <p className="text-sm flex flex-wrap gap-1.5">{ents.map((e: any, i: number) => <span key={i} className="chip border-rule bg-paper" title={e.kind}>{e.kind}: {e.value}</span>)}</p>}
            {c.check_worthy && (["supports", "challenges", "related"] as const).map((st) => {
              const list = evFor(c.id, st);
              if (!list.length && st === "related") return null;
              return (
                <div key={st} className={st === "supports" ? "border-s-4 border-ok ps-3" : st === "challenges" ? "border-s-4 border-bad ps-3" : "border-s-4 border-rule ps-3"}>
                  <h3 className="font-semibold text-sm mb-1">{st === "supports" ? t.supporting : st === "challenges" ? t.challenging : t.related} ({list.length})</h3>
                  {!list.length && <p className="text-sm text-mute">{t.no_evidence}</p>}
                  <ul className="space-y-3">{list.map((e: any) => (
                    <li key={e.id} className="text-sm">
                      <a className="underline font-medium" href={e.url} target="_blank" rel="noopener noreferrer nofollow" dir="auto">{e.title}</a>
                      <div className="text-mute flex flex-wrap gap-x-3"><span dir="ltr">{e.domain}</span><span>{e.published_at ? `${t.published} ${t.seen}: ${e.published_at}` : t.unknown_date}</span><span>{t.cred}: {(t as any)["cred_" + (e.credibility || "unrated")]}</span><span>{e.reviewer_stance ? t.method_reviewer : e.provider === "google-factcheck" ? t.method_rating : t.method_auto}</span></div>
                      {e.quote && <blockquote className="serif italic border-s-2 border-rule ps-2 mt-1" dir="auto">"{e.quote}"</blockquote>}
                      {owner && d.visibility !== "public" && <div className="no-print mt-1 flex flex-wrap items-center gap-1"><span className="text-xs">{t.review_stance}:</span>{["supports", "challenges", "related", "irrelevant"].map((s) => <button key={s} className="btn-ghost !py-0.5 !px-2 text-xs" aria-pressed={(e.reviewer_stance ?? e.stance) === s} onClick={() => post(`/evidence/${e.id}`, { stance: s })}>{stName(s)}</button>)}{e.reviewer_stance && <button className="text-xs underline" onClick={() => post(`/evidence/${e.id}`, { stance: null })}>{t.reset}</button>}</div>}
                    </li>))}</ul>
                </div>
              );
            })}
            {d.similar?.find((s: any) => s.claim_id === c.id) && <div className="text-sm bg-paper border border-rule p-2"><strong>{t.similar}</strong><ul className="list-disc ms-5">{d.similar.find((s: any) => s.claim_id === c.id).matches.map((m: any) => <li key={m.id}>{m.text} <a className="underline" href={`/investigations/${m.investigation_id}`}>#{m.investigation_id}</a> {m.assessment && <AssessBadge a={m.assessment} />} ({Math.round(m.similarity * 100)}%)</li>)}</ul></div>}
          </section>
        );
      })}

      {d.uncertainty && <section className="card"><h2 className="text-lg font-bold mb-1">{t.uncertainty}</h2><p>{d.uncertainty}</p></section>}

      {byDomain.size > 0 && <section className="card overflow-x-auto"><h2 className="text-lg font-bold mb-2">{t.source_compare}</h2>
        <table className="w-full text-sm"><thead><tr className="text-start border-b border-rule"><th className="text-start py-1">{t.domain}</th><th className="text-start">{t.cred}</th><th>{t.st_supports}</th><th>{t.st_challenges}</th><th className="text-start">{t.published}</th></tr></thead>
          <tbody>{Array.from(byDomain.values()).map((r) => <tr key={r.domain} className="border-b border-rule/50"><td className="py-1" dir="ltr">{r.domain}</td><td>{(t as any)["cred_" + (r.cred || "unrated")]}</td><td className="text-center">{r.sup}</td><td className="text-center">{r.cha}</td><td>{r.dates.sort()[0] || "-"}</td></tr>)}</tbody></table></section>}

      {d.timeline.length > 0 && <section className="card"><h2 className="text-lg font-bold mb-2">{t.timeline}</h2>
        <ol className="border-s-2 border-ink ps-4 space-y-2">{d.timeline.map((e: any, i: number) => <li key={i} className="text-sm relative"><span className="absolute -start-[1.45rem] top-1.5 w-2.5 h-2.5 rounded-full bg-brand" aria-hidden /><span className="font-mono text-xs text-mute" dir="ltr">{String(e.at).slice(0, 16).replace("T", " ")}</span> <span className="chip border-rule">{e.kind}</span> {e.url ? <a className="underline" href={e.url} target="_blank" rel="noopener noreferrer nofollow">{e.label}</a> : e.label}</li>)}</ol></section>}

      {owner && d.status === "done" && (
        <section className="card space-y-4 no-print">
          <h2 className="text-lg font-bold flex items-center gap-2"><Share2 size={18} />{t.share}</h2>
          <p className="text-sm">{(t as any)["vis_" + d.visibility]}{d.visibility === "review" && " - " + t.vis_review}</p>
          {d.visibility !== "public" && <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={() => post("/share", { visibility: "private" })}>{t.set_private}</button>
            <button className="btn-ghost" onClick={() => post("/share", { visibility: "link" })}>{t.set_link}</button>
            <button className="btn-ghost" onClick={() => post("/share", { visibility: "review" })}>{t.set_review}</button></div>}
          {d.share_token && <p className="text-sm break-all" dir="ltr">{t.copy_link}: {origin}/s/{d.share_token}</p>}
          <div><h3 className="font-semibold">{t.collaborators}</h3>
            <ul className="text-sm list-disc ms-5">{d.members.map((m: any) => <li key={m.id}>{m.name} ({m.email}){m.can_edit ? ` - ${t.can_edit}` : ""} <button className="underline" onClick={() => post("/members", { user_id: m.id }, "DELETE")}>x</button></li>)}</ul>
            <CollabForm onAdd={(email, can_edit) => post("/members", { email, can_edit })} label={t.add_collab} editLabel={t.can_edit} addLabel={t.add} /></div>
          <div><h3 className="font-semibold">{t.comments}</h3>
            <ul className="text-sm space-y-1">{d.comments.map((c: any) => <li key={c.id}><strong>{c.name}</strong>: {c.body}</li>)}</ul>
            <CommentForm onSend={(b) => post("/comments", { body: b })} ph={t.add_comment} send={t.send} /></div>
          {d.reviews?.length > 0 && <div><h3 className="font-semibold">{t.nav_editor}</h3><ul className="text-sm">{d.reviews.map((r: any, i: number) => <li key={i}>{r.name}: {r.decision}{r.comment ? ` - ${r.comment}` : ""}</li>)}</ul></div>}
        </section>
      )}
      {mode === "public" && <ReportIssue id={d.id} />}
    </article>
  );
}

function CollabForm({ onAdd, label, editLabel, addLabel }: { onAdd: (e: string, c: boolean) => void; label: string; editLabel: string; addLabel: string }) {
  const [e, setE] = useState(""); const [c, setC] = useState(false);
  return <form className="flex flex-wrap gap-2 items-center mt-1" onSubmit={(ev) => { ev.preventDefault(); onAdd(e, c); setE(""); }}><input className="input !w-64" type="email" required value={e} onChange={(x) => setE(x.target.value)} placeholder={label} aria-label={label} dir="ltr" /><label className="text-sm flex gap-1 items-center"><input type="checkbox" checked={c} onChange={(x) => setC(x.target.checked)} />{editLabel}</label><button className="btn-ghost">{addLabel}</button></form>;
}
function CommentForm({ onSend, ph, send }: { onSend: (b: string) => void; ph: string; send: string }) {
  const [b, setB] = useState("");
  return <form className="flex gap-2 mt-1" onSubmit={(ev) => { ev.preventDefault(); if (b.trim()) onSend(b); setB(""); }}><input className="input" maxLength={2000} value={b} onChange={(x) => setB(x.target.value)} placeholder={ph} aria-label={ph} /><button className="btn-ghost">{send}</button></form>;
}
function ReportIssue({ id }: { id: number }) {
  const { t } = useI18n(); const [r, setR] = useState(""); const [done, setDone] = useState(false); const [err, setErr] = useState("");
  if (done) return <p className="text-sm text-ok">{t.reported}</p>;
  return <form className="card no-print space-y-2" onSubmit={async (e) => { e.preventDefault(); const x = await fetch("/api/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ investigation_id: id, reason: r }) }); if (x.ok) setDone(true); else setErr((await x.json()).error); }}><h2 className="font-semibold">{t.report_issue}</h2><textarea className="input" rows={2} required minLength={5} maxLength={1000} value={r} onChange={(x) => setR(x.target.value)} placeholder={t.report_ph} aria-label={t.report_ph} />{err && <p className="text-bad text-sm">{err}</p>}<button className="btn-ghost">{t.send}</button></form>;
}
