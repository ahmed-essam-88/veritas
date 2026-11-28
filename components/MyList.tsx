"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "./I18n";
import { AssessBadge } from "./Badge";

export function MyList({ canFolder }: { canFolder: boolean }) {
  const { t } = useI18n();
  const [rows, setRows] = useState<any[] | null>(null); const [folders, setFolders] = useState<any[]>([]);
  const [q, setQ] = useState(""); const [folder, setFolder] = useState<number | null>(null); const [nf, setNf] = useState("");
  async function load() {
    const p = new URLSearchParams(); if (q) p.set("q", q); if (folder) p.set("folder", String(folder));
    const [a, b] = await Promise.all([fetch("/api/investigations?" + p), fetch("/api/folders")]);
    setRows((await a.json()).investigations ?? []); setFolders((await b.json()).folders ?? []);
  }
  useEffect(() => { load(); }, [folder]);
  return (
    <div className="grid md:grid-cols-[220px_1fr] gap-8">
      <aside className="space-y-3"><h2 className="font-bold">{t.folders}</h2>
        <ul className="text-sm space-y-1"><li><button className={!folder ? "font-bold underline" : "underline"} onClick={() => setFolder(null)}>{t.all}</button></li>
          {folders.map((f) => <li key={f.id}><button className={folder === f.id ? "font-bold underline" : "underline"} onClick={() => setFolder(f.id)}>{f.name} ({f.count})</button> <button aria-label="delete folder" className="text-mute" onClick={async () => { await fetch("/api/folders", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: f.id }) }); setFolder(null); load(); }}>x</button></li>)}</ul>
        {canFolder && <form className="flex gap-1" onSubmit={async (e) => { e.preventDefault(); await fetch("/api/folders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: nf }) }); setNf(""); load(); }}><input className="input" value={nf} onChange={(e) => setNf(e.target.value)} placeholder={t.new_folder} aria-label={t.new_folder} maxLength={80} required /><button className="btn-ghost">+</button></form>}
      </aside>
      <section><h1 className="text-3xl font-bold mb-4">{t.my_inv}</h1>
        <form className="flex gap-2 mb-4" onSubmit={(e) => { e.preventDefault(); load(); }}><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search_ph} aria-label={t.search} /><button className="btn">{t.search}</button></form>
        {rows === null ? <p>{t.loading}</p> : rows.length === 0 ? <p className="text-mute">{t.none_yet}</p> :
          <ul className="space-y-3">{rows.map((r) => <li key={r.id} className="card flex flex-wrap items-center gap-3"><AssessBadge a={r.status === "done" ? r.assessment : null} /><Link className="underline font-medium flex-1 min-w-[12rem]" href={`/investigations/${r.id}`} dir="auto">{r.title}</Link><span className="text-xs text-mute">{r.input_type} · {(t as any)["status_" + r.status]} · {String(r.created_at).slice(0, 10)}</span></li>)}</ul>}
      </section>
    </div>
  );
}
