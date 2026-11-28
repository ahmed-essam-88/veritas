const color: Record<string, string> = { supported: "bg-ok text-white", contradicted: "bg-bad text-white", mixed: "bg-warn text-white", inconclusive: "bg-mute text-white", pending: "bg-rule text-ink" };
export function AssessBadgeServer({ a, t }: { a: string | null | undefined; t: any }) {
  const k = a || "pending";
  return <span className={`inline-block rounded-sm font-semibold px-2 py-0.5 text-xs ${color[k]}`}>{t["a_" + k]}</span>;
}
