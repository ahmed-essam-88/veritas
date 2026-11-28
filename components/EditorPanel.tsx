"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "./I18n";
import { AssessBadge } from "./Badge";

export function EditorPanel() {
  const { t } = useI18n();
  const [q, setQ] = useState<any[] | null>(null); const [cats, setCats] = useState<any[]>([]); const [msg, setMsg] = useState("");
  const load = async () => { setQ((await (await fetch("/api/editor")).json()).queue ?? []); setCats((await (await fetch("/api/admin/categories")).json()).categories ?? []); };
  useEffect(() => { load(); }, []);
  async function act(id: number, decision: string, f: HTMLFormElement | null) {
    const fd = f ? new FormData(f) : new FormData();
    const body: any = { decision, comment: String(fd.get("comment") || "") || undefined };
    if (decision === "approved") { const a = String(fd.get("assessment") || ""); if (a) body.editor_assessment = a; const n = String(fd.get("note") || ""); if (n) body.note = n; const c = String(fd.get("cat") || ""); if (c) body.category_id = Number(c); }
    const r = await fetch(`/api/editor/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setMsg(r.ok ? "" : (await r.json()).error); load();
  }
  return (
    <div className="space-y-4"><h1 className="text-3xl font-bold">{t.editor_queue}</h1>{msg && <p role="alert" className="text-bad">{msg}</p>}
      {q === null ? <p>{t.loading}</p> : q.length === 0 ? <p className="text-mute">{t.none_yet}</p> : q.map((r) => (
        <form key={r.id} className="card space-y-2" onSubmit={(e) => e.preventDefault()}>
          <div className="flex flex-wrap items-center gap-3"><AssessBadge a={r.assessment} /><Link className="underline font-medium" href={`/investigations/${r.id}`} dir="auto">{r.title}</Link><span className="text-xs text-mute">{r.author} · {r.visibility === "review" ? t.vis_review : t.vis_public}</span></div>
          {r.visibility === "review" ? (<>
            <div className="flex flex-wrap gap-2"><select name="assessment" className="input !w-auto" aria-label={t.final_assess}><option value="">{t.keep_machine}</option>{["supported", "contradicted", "mixed", "inconclusive"].map((a) => <option key={a} value={a}>{(t as any)["a_" + a]}</option>)}</select>
              <select name="cat" className="input !w-auto" aria-label={t.category}><option value="">{t.category}</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}</select></div>
            <input name="note" className="input" placeholder={t.editor_note} maxLength={2000} /><input name="comment" className="input" placeholder={t.comment} maxLength={2000} />
            <div className="flex flex-wrap gap-2"><button className="btn" onClick={(e) => act(r.id, "approved", e.currentTarget.form)}>{t.approve}</button><button className="btn-ghost" onClick={(e) => act(r.id, "changes_requested", e.currentTarget.form)}>{t.changes}</button><button className="btn-ghost" onClick={(e) => act(r.id, "rejected", e.currentTarget.form)}>{t.reject}</button></div></>) :
            <button className="btn-ghost" onClick={() => act(r.id, "unpublish", null)}>{t.unpublish}</button>}
        </form>))}
    </div>
  );
}
