import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getDict, getLang } from "@/lib/lang";
import { SubmitForm } from "@/components/SubmitForm";
import { AssessBadgeServer } from "@/components/AssessBadgeServer";

export default async function Home() {
  const t = await getDict(); const lang = await getLang(); const u = await currentUser();
  const categories = await query<any>("SELECT id,name_en,name_ar FROM categories ORDER BY name_en");
  const folders = u ? await query<any>("SELECT id,name FROM folders WHERE owner_id=$1 ORDER BY name", [u.id]) : [];
  const recent = await query<any>("SELECT id,title,COALESCE(editor_assessment,assessment) AS assessment,published_at FROM investigations WHERE visibility='public' ORDER BY published_at DESC NULLS LAST LIMIT 6");
  const steps = [[t.how1, t.how1d], [t.how2, t.how2d], [t.how3, t.how3d], [t.how4, t.how4d]];
  return (
    <div className="space-y-12">
      <section className="grid md:grid-cols-2 gap-8 items-start">
        <div><h1 className="text-4xl md:text-5xl font-bold leading-tight">{t.tagline}</h1></div>
        <SubmitForm signedIn={!!u} folders={folders} categories={categories} />
      </section>
      <section aria-labelledby="how"><h2 id="how" className="text-2xl font-bold mb-4 h-rule pt-3">{t.how_title}</h2>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">{steps.map(([a, b], i) => <li key={i} className="card"><span className="serif text-3xl text-brand">{i + 1}</span><h3 className="font-bold">{a}</h3><p className="text-sm text-mute">{b}</p></li>)}</ol></section>
      {recent.length > 0 && <section><h2 className="text-2xl font-bold mb-4 h-rule pt-3">{t.archive_title}</h2><ul className="grid sm:grid-cols-2 gap-4">{recent.map((r) => <li key={r.id} className="card"><AssessBadgeServer a={r.assessment} t={t} /><h3 className="font-bold mt-1"><Link className="underline" href={`/r/${r.id}`}>{r.title}</Link></h3></li>)}</ul><p className="mt-3"><Link className="underline" href="/public">{t.nav_public} →</Link></p></section>}
      <span hidden>{lang}</span>
    </div>
  );
}
