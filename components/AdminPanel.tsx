"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "./I18n";

const J = { "content-type": "application/json" };
export function AdminPanel() {
  const { t } = useI18n();
  const tabs = [["analytics", t.tab_analytics], ["users", t.tab_users], ["investigations", t.tab_inv], ["sources", t.tab_sources], ["categories", t.tab_cats], ["reports", t.tab_reports], ["audit", t.tab_audit]] as const;
  const [tab, setTab] = useState<string>("analytics"); const [data, setData] = useState<any>(null); const [err, setErr] = useState("");
  const load = async () => { setData(null); const r = await fetch(`/api/admin/${tab}`); setData(await r.json()); };
  useEffect(() => { load(); }, [tab]);
  const send = async (method: string, body: any, path = tab) => { const r = await fetch(`/api/admin/${path}`, { method, headers: J, body: JSON.stringify(body) }); setErr(r.ok ? "" : (await r.json()).error); load(); };
  return (
    <div className="space-y-4"><h1 className="text-3xl font-bold">{t.admin_title}</h1>
      <div role="tablist" className="flex flex-wrap gap-2">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`px-3 py-1.5 border rounded-sm text-sm ${tab === k ? "bg-ink text-paper" : "border-ink/30"}`}>{l}</button>)}</div>
      {err && <p role="alert" className="text-bad">{err}</p>}
      {!data ? <p>{t.loading}</p> : (
        <div className="card overflow-x-auto">
          {tab === "analytics" && <div className="space-y-6">
            <dl className="grid grid-cols-2 md:grid-cols-4 gap-3">{Object.entries(data.totals).map(([k, v]) => <div key={k} className="border border-rule p-3"><dt className="text-xs text-mute">{k.replace(/_/g, " ")}</dt><dd className="serif text-3xl">{String(v)}</dd></div>)}</dl>
            <Bars title="By assessment" rows={data.byAssessment} k="assessment" /><Bars title="By input type" rows={data.byInputType} k="input_type" /><Bars title="Evidence providers" rows={data.providers} k="provider" /><Bars title="Most cited domains" rows={data.topDomains} k="domain" /><Bars title="Investigations per day (30 days)" rows={data.perDay} k="day" /></div>}
          {tab === "users" && <table className="w-full text-sm"><thead><tr><th className="text-start">{t.email}</th><th className="text-start">{t.name}</th><th>{t.role}</th><th>{t.disabled}</th><th>#</th></tr></thead><tbody>{data.users.map((u: any) => <tr key={u.id} className="border-t border-rule"><td dir="ltr">{u.email}</td><td>{u.name}</td><td><select aria-label="role" className="input !w-auto" value={u.role} onChange={(e) => send("PATCH", { id: u.id, role: e.target.value })}>{["user", "researcher", "editor", "admin"].map((r) => <option key={r}>{r}</option>)}</select></td><td className="text-center"><input type="checkbox" aria-label="disabled" checked={u.disabled} onChange={(e) => send("PATCH", { id: u.id, disabled: e.target.checked })} /></td><td className="text-center">{u.investigations}</td></tr>)}</tbody></table>}
          {tab === "investigations" && <table className="w-full text-sm"><tbody>{data.investigations.map((i: any) => <tr key={i.id} className="border-t border-rule"><td>#{i.id}</td><td dir="auto"><Link className="underline" href={`/investigations/${i.id}`}>{i.title}</Link></td><td>{i.status}/{i.visibility}</td><td>{i.assessment}</td><td dir="ltr">{i.owner}</td><td><button className="underline text-bad" onClick={() => confirm("Delete?") && send("DELETE", { id: i.id })}>{t.delete}</button></td></tr>)}</tbody></table>}
          {tab === "sources" && <div className="space-y-3">
            <p className="text-sm text-mute">Starter ratings are editable defaults, not an authoritative ranking.</p>
            <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); send("POST", { domain: f.get("domain"), name: f.get("name"), kind: f.get("kind") || "unknown", credibility: f.get("credibility"), note: f.get("note") || undefined }); (e.target as HTMLFormElement).reset(); }}>
              <input name="domain" required className="input !w-48" placeholder={t.domain} dir="ltr" aria-label={t.domain} /><input name="name" required className="input !w-48" placeholder={t.name} aria-label={t.name} /><input name="kind" className="input !w-32" placeholder={t.kind} aria-label={t.kind} />
              <select name="credibility" className="input !w-auto" aria-label={t.cred}>{["high", "medium", "low", "unrated"].map((c) => <option key={c}>{c}</option>)}</select><input name="note" className="input !w-64" placeholder={t.note} aria-label={t.note} /><button className="btn">{t.add}</button></form>
            <table className="w-full text-sm"><tbody>{data.sources.map((s: any) => <tr key={s.id} className="border-t border-rule"><td dir="ltr">{s.domain}</td><td>{s.name}</td><td>{s.kind}</td><td><select aria-label={t.cred} className="input !w-auto" value={s.credibility} onChange={(e) => send("POST", { domain: s.domain, name: s.name, kind: s.kind, credibility: e.target.value, note: s.note || undefined })}>{["high", "medium", "low", "unrated"].map((c) => <option key={c}>{c}</option>)}</select></td><td className="text-xs text-mute">{s.rated_by}</td><td><button className="underline text-bad" onClick={() => send("DELETE", { domain: s.domain })}>x</button></td></tr>)}</tbody></table></div>}
          {tab === "categories" && <div className="space-y-3"><form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); send("POST", { slug: f.get("slug"), name_en: f.get("en"), name_ar: f.get("ar") }); (e.target as HTMLFormElement).reset(); }}><input name="slug" required className="input !w-36" placeholder="slug" dir="ltr" aria-label="slug" /><input name="en" required className="input !w-44" placeholder="English" aria-label="English name" /><input name="ar" required className="input !w-44" placeholder="العربية" aria-label="Arabic name" /><button className="btn">{t.add}</button></form>
            <ul className="text-sm">{data.categories.map((c: any) => <li key={c.id} className="border-t border-rule py-1">{c.slug}: {c.name_en} / {c.name_ar} <button className="underline text-bad" onClick={() => send("DELETE", { id: c.id })}>x</button></li>)}</ul></div>}
          {tab === "reports" && (data.reports.length === 0 ? <p className="text-mute">{t.none_yet}</p> : <ul className="space-y-2 text-sm">{data.reports.map((r: any) => <li key={r.id} className="border-t border-rule pt-2"><Link className="underline" href={`/r/${r.investigation_id}`}>{r.title}</Link>: {r.reason} <span className="chip border-rule">{r.status}</span> {r.status === "open" && <><button className="underline" onClick={() => send("PATCH", { id: r.id, status: "resolved" })}>resolve</button> <button className="underline" onClick={() => send("PATCH", { id: r.id, status: "dismissed" })}>dismiss</button></>}</li>)}</ul>)}
          {tab === "audit" && <table className="w-full text-xs"><tbody>{data.logs.map((l: any) => <tr key={l.id} className="border-t border-rule"><td>{String(l.created_at).slice(0, 19)}</td><td>{l.email || "-"}</td><td>{l.action}</td><td>{l.target}</td><td dir="ltr">{l.ip}</td></tr>)}</tbody></table>}
        </div>)}
    </div>
  );
}
function Bars({ title, rows, k }: { title: string; rows: any[]; k: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return <div><h3 className="font-semibold mb-1">{title}</h3>{rows.length === 0 ? <p className="text-sm text-mute">-</p> : <ul className="space-y-1">{rows.map((r) => <li key={r[k]} className="flex items-center gap-2 text-sm"><span className="w-40 truncate" dir="ltr">{r[k]}</span><span className="h-3 bg-brand" style={{ width: `${(r.n / max) * 60}%`, minWidth: 4 }} /><span>{r.n}</span></li>)}</ul>}</div>;
}
