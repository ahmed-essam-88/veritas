import { NextResponse } from "next/server";
import { cookies } from "next/headers";
export async function GET(req: Request) {
  const url = new URL(req.url);
  const to = url.searchParams.get("to") === "ar" ? "ar" : "en";
  (await cookies()).set("lang", to, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const back = req.headers.get("referer");
  let dest = "/";
  try { if (back && new URL(back).origin === url.origin) dest = new URL(back).pathname + new URL(back).search; } catch { /* ignore */ }
  return NextResponse.redirect(new URL(dest, url.origin), 303);
}
