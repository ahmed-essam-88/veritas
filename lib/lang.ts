import { cookies } from "next/headers";
import { dict, Lang } from "./i18n";
export async function getLang(): Promise<Lang> { const c = (await cookies()).get("lang")?.value; return c === "ar" ? "ar" : "en"; }
export async function getDict() { return dict[await getLang()]; }
