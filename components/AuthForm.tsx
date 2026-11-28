"use client";
import { useState } from "react";
import { useI18n } from "./I18n";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { t, lang } = useI18n();
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const f = new FormData(e.currentTarget);
    const body: any = { email: f.get("email"), password: f.get("password") };
    if (mode === "register") { body.name = f.get("name"); body.lang = lang; }
    const r = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error || t.err_generic); setBusy(false); return; }
    window.location.href = "/";
  }
  return (
    <form onSubmit={submit} className="card max-w-md mx-auto space-y-4">
      <h1 className="text-2xl font-bold">{mode === "login" ? t.login : t.register}</h1>
      {mode === "register" && <div><label className="label" htmlFor="name">{t.name}</label><input id="name" name="name" required maxLength={100} className="input" autoComplete="name" /></div>}
      <div><label className="label" htmlFor="email">{t.email}</label><input id="email" name="email" type="email" required className="input" autoComplete="email" dir="ltr" /></div>
      <div><label className="label" htmlFor="password">{t.password}</label><input id="password" name="password" type="password" required minLength={mode === "register" ? 10 : 1} className="input" autoComplete={mode === "login" ? "current-password" : "new-password"} dir="ltr" />{mode === "register" && <p className="text-xs text-mute mt-1">{t.password_hint}</p>}</div>
      {err && <p role="alert" className="text-bad text-sm">{err}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? t.working : mode === "login" ? t.login : t.register}</button>
      <p className="text-sm">{mode === "login" ? <>{t.no_account} <a className="underline" href="/register">{t.register}</a></> : <>{t.have_account} <a className="underline" href="/login">{t.login}</a></>}</p>
    </form>
  );
}
