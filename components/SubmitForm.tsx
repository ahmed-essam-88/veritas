"use client";
import { useState } from "react";
import { FileText, Link2, FileUp, Image as ImageIcon } from "lucide-react";
import { useI18n } from "./I18n";

export function SubmitForm({ signedIn, folders = [], categories = [] }: { signedIn: boolean; folders?: { id: number; name: string }[]; categories?: { id: number; name_en: string; name_ar: string }[] }) {
  const { t, lang } = useI18n();
  const [type, setType] = useState<"text" | "url" | "document" | "image">("text");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const tabs = [["text", t.t_text, FileText], ["url", t.t_url, Link2], ["document", t.t_document, FileUp], ["image", t.t_image, ImageIcon]] as const;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr("");
    if (!signedIn) { window.location.href = "/login"; return; }
    setBusy(true);
    const f = new FormData(e.currentTarget); f.set("type", type);
    let r: Response;
    if (type === "document" || type === "image") r = await fetch("/api/investigations", { method: "POST", body: f });
    else r = await fetch("/api/investigations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type, text: f.get("text"), url: f.get("url"), category_id: f.get("category_id") ? Number(f.get("category_id")) : null, folder_id: f.get("folder_id") ? Number(f.get("folder_id")) : null }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error || t.err_generic); setBusy(false); return; }
    window.location.href = `/investigations/${d.id}`;
  }
  return (
    <form onSubmit={submit} className="card space-y-4" aria-labelledby="submit-h">
      <h2 id="submit-h" className="text-xl font-bold">{t.submit_claim}</h2>
      <div role="tablist" className="flex flex-wrap gap-2">
        {tabs.map(([k, label, Icon]) => (
          <button type="button" role="tab" aria-selected={type === k} key={k} onClick={() => setType(k as any)} className={`inline-flex items-center gap-2 px-3 py-1.5 border rounded-sm text-sm ${type === k ? "bg-ink text-paper border-ink" : "border-ink/30"}`}><Icon size={16} />{label}</button>
        ))}
      </div>
      {type === "text" && <textarea name="text" required minLength={15} maxLength={20000} rows={5} className="input" placeholder={t.claim_ph} aria-label={t.t_text} />}
      {type === "url" && <input name="url" type="url" required className="input" placeholder={t.url_ph} dir="ltr" aria-label={t.t_url} />}
      {type === "document" && <div><input name="file" type="file" required accept=".pdf,.txt,.md,.html,.htm" aria-label={t.choose_file} /><p className="text-xs text-mute mt-1">{t.file_hint_doc}</p></div>}
      {type === "image" && <div className="space-y-2"><input name="file" type="file" required accept="image/jpeg,image/png,image/webp" aria-label={t.choose_file} /><p className="text-xs text-mute">{t.file_hint_img}</p><textarea name="text" required minLength={10} rows={3} className="input" placeholder={t.caption_ph} aria-label={t.caption_ph} /></div>}
      <div className="flex flex-wrap gap-3 items-end">
        {categories.length > 0 && <div><label className="label" htmlFor="cat">{t.category}</label><select id="cat" name="category_id" className="input"><option value="">{t.any}</option>{categories.map((c) => <option key={c.id} value={c.id}>{lang === "ar" ? c.name_ar : c.name_en}</option>)}</select></div>}
        {folders.length > 0 && <div><label className="label" htmlFor="fold">{t.folders}</label><select id="fold" name="folder_id" className="input"><option value="">-</option>{folders.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>}
        <button className="btn" disabled={busy}>{busy ? t.working : t.start}</button>
      </div>
      {!signedIn && <p className="text-sm text-mute">{t.sign_in_first}</p>}
      {err && <p role="alert" className="text-bad text-sm">{err}</p>}
    </form>
  );
}
