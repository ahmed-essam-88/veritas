"use client";
import { useI18n } from "./I18n";
const color: Record<string, string> = { supported: "bg-ok text-white", contradicted: "bg-bad text-white", mixed: "bg-warn text-white", inconclusive: "bg-mute text-white", pending: "bg-rule text-ink" };
export function AssessBadge({ a, big }: { a: string | null | undefined; big?: boolean }) {
  const { t } = useI18n(); const k = a || "pending";
  return <span className={`inline-block rounded-sm font-semibold ${big ? "px-3 py-1 text-lg" : "px-2 py-0.5 text-xs"} ${color[k]}`}>{(t as any)["a_" + k]}</span>;
}
export function confLabel(t: any, c: number | null | undefined) { return c == null ? "-" : c >= 0.65 ? t.c_high : c >= 0.35 ? t.c_medium : t.c_low; }
