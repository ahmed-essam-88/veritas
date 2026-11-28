import Link from "next/link";
import { query } from "@/lib/db";
import { getDict, getLang } from "@/lib/lang";
import { AssessBadgeServer } from "@/components/AssessBadgeServer";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; assessment?: string }> }) {
  const t = await getDict(); const lang = await getLang(); const sp = await searchParams;
  const params: any[] = []; let where = "i.visibility='public'";
  if (sp.q) { params.push("%" + sp.q.slice(0, 200) + "%"); where += ` AND (i.title ILIKE $${params.length} OR EXISTS (SELECT 1 FROM claims c WHERE c.investigation_id=i.id AND c.text ILIKE $${params.length}))`; }
  if (sp.category) { params.push(sp.category); where += ` AND c2.slug=$${params.length}`; }
  if (sp.assessment && ["supported", "contradicted", "mixed", "inconclusive"].includes(sp.assessment)) { params.push(sp.assessment); where += ` AND COALESCE(i.editor_assessment,i.assessment)=$${params.length}`; }
  const rows = await query<any>(`SELECT i.id,i.title,COALESCE(i.editor_assessment,i.assessment) AS assessment,i.published_at,c2.name_en,c2.name_ar FROM investigations i LEFT JOIN categories c2 ON c2.id=i.category_id WHERE ${where} ORDER BY i.published_at DESC NULLS LAST LIMIT 100`, params);
  const cats = await query<any>("SELECT slug,name_en,name_ar FROM categories ORDER BY name_en");
  return (
    <div className="space-y-6">
      <div><h1 className="text-3xl font-bold">{t.archive_title}</h1><p className="text-mute">{t.archive_sub}</p></div>
      <form className="flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={sp.q} className="input !w-72" placeholder={t.search_ph} aria-label={t.search} />
        <select name="category" defaultValue={sp.category || ""} className="input !w-auto" aria-label={t.category}><option value="">{t.category}: {t.any}</option>{cats.map((c) => <option key={c.slug} value={c.slug}>{lang === "ar" ? c.name_ar : c.name_en}</option>)}</select>
        <select name="assessment" defaultValue={sp.assessment || ""} className="input !w-auto" aria-label="assessment"><option value="">{t.any}</option>{["supported", "contradicted", "mixed", "inconclusive"].map((a) => <option key={a} value={a}>{(t as any)["a_" + a]}</option>)}</select>
        <button className="btn">{t.search}</button>
      </form>
      {rows.length === 0 ? <p className="text-mute">{t.none_yet}</p> : <ul className="grid sm:grid-cols-2 gap-4">{rows.map((r) => <li key={r.id} className="card"><div className="flex gap-2 items-center"><AssessBadgeServer a={r.assessment} t={t} />{r.name_en && <span className="chip border-rule">{lang === "ar" ? r.name_ar : r.name_en}</span>}</div><h2 className="font-bold mt-1"><Link className="underline" href={`/r/${r.id}`} dir="auto">{r.title}</Link></h2><p className="text-xs text-mute">{r.published_at ? String(r.published_at.toISOString?.() ?? r.published_at).slice(0, 10) : ""}</p></li>)}</ul>}
    </div>
  );
}
