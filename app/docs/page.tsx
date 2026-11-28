import { getDict } from "@/lib/lang";
import { GET } from "../api/docs/route";

export default async function Page() {
  const t = await getDict();
  const spec: any = await (await GET()).json();
  return (
    <div className="space-y-4"><h1 className="text-3xl font-bold">{t.nav_docs}</h1>
      <p>{spec.info.description} Machine-readable: <a className="underline" href="/api/docs">/api/docs</a> (OpenAPI 3).</p>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><tbody>
        {Object.entries<any>(spec.paths).flatMap(([p, ops]) => Object.entries<any>(ops).map(([m, o]) => <tr key={p + m} className="border-t border-rule"><td className="py-1 font-mono uppercase text-brand">{m}</td><td className="font-mono" dir="ltr">{p}</td><td>{o.summary}{o.security ? " (auth)" : ""}</td></tr>))}
      </tbody></table></div></div>
  );
}
