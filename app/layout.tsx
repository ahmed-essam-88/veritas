import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { currentUser, hasRole } from "@/lib/auth";
import { getDict, getLang } from "@/lib/lang";
import { I18nProvider } from "@/components/I18n";
import { LogoutButton } from "@/components/LogoutButton";

export const metadata: Metadata = { title: "VERITAS: claim investigation and fact-checking", description: "Open-source platform to investigate claims, weigh evidence from independent sources and mark results inconclusive when evidence is insufficient." };
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang(); const t = await getDict(); const u = await currentUser();
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <body>
        <I18nProvider t={t} lang={lang}>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:bg-white focus:p-2">Skip to content</a>
          <header className="bg-ink text-paper">
            <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link href="/" className="serif text-2xl font-bold tracking-wide flex items-center gap-2">
                <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="12" fill="#8b1e1e"/><circle cx="28" cy="28" r="14" fill="none" stroke="#f6f1e7" strokeWidth="5"/><path d="M38 38l14 14" stroke="#f6f1e7" strokeWidth="6" strokeLinecap="round"/><path d="M21 28l5 5 9-10" fill="none" stroke="#f6f1e7" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                {t.appName}
              </Link>
              <nav className="flex flex-wrap gap-4 text-sm" aria-label="Main">
                <Link href="/">{t.nav_home}</Link>
                {u && <Link href="/investigations">{t.nav_mine}</Link>}
                <Link href="/public">{t.nav_public}</Link>
                {hasRole(u, "editor") && <Link href="/editor">{t.nav_editor}</Link>}
                {hasRole(u, "admin") && <Link href="/admin">{t.nav_admin}</Link>}
                <Link href="/docs">{t.nav_docs}</Link>
              </nav>
              <div className="ms-auto flex items-center gap-4 text-sm">
                <a href={`/lang?to=${lang === "ar" ? "en" : "ar"}`} hrefLang={lang === "ar" ? "en" : "ar"}>{t.language}</a>
                {u ? (<><span className="opacity-80">{u.name} ({u.role})</span><LogoutButton label={t.logout} /></>) : (<><Link href="/login">{t.login}</Link><Link href="/register" className="bg-paper text-ink px-3 py-1 rounded-sm">{t.register}</Link></>)}
              </div>
            </div>
          </header>
          <main id="main" className="max-w-6xl mx-auto px-4 py-8">{children}</main>
          <footer className="max-w-6xl mx-auto px-4 py-8 text-sm text-mute border-t border-rule">VERITAS is open source (MIT). Automated assessments are aids, not verdicts.</footer>
        </I18nProvider>
      <footer style={{textAlign:"center",padding:"14px 16px",fontSize:13,opacity:0.75}}><span dir="rtl" lang="ar">© احمد عصام محمد توفيق حسن</span></footer></body>
    </html>
  );
}
