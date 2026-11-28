"use client";
import { createContext, useContext } from "react";
import { Dict, Lang } from "@/lib/i18n";
const Ctx = createContext<{ t: Dict; lang: Lang } | null>(null);
export function I18nProvider({ t, lang, children }: { t: Dict; lang: Lang; children: React.ReactNode }) { return <Ctx.Provider value={{ t, lang }}>{children}</Ctx.Provider>; }
export function useI18n() { const c = useContext(Ctx); if (!c) throw new Error("I18nProvider missing"); return c; }
