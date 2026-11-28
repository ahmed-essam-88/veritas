import crypto from "node:crypto";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { audit, fail, json } from "@/lib/http";
import { loadInvestigation } from "@/lib/investigations";

// Owner controls: private | link (anyone with the secret link) | review (send to editors for publication).
// "public" can only be set by an editor approval.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const u = await currentUser();
  const inv = await loadInvestigation(Number(id));
  if (!inv || !u || (inv.owner_id !== u.id && u.role !== "admin")) return fail("Not found", 404);
  const p = z.object({ visibility: z.enum(["private", "link", "review"]) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Invalid visibility");
  if (inv.status !== "done" && p.data.visibility !== "private") return fail("Wait until the investigation has finished.", 409);
  if (inv.visibility === "public") return fail("Already published. Ask an editor to unpublish it.", 409);
  const token = inv.share_token || crypto.randomBytes(18).toString("base64url");
  await query("UPDATE investigations SET visibility=$2, share_token=$3, updated_at=now() WHERE id=$1", [inv.id, p.data.visibility, p.data.visibility === "private" ? null : token]);
  await audit(u.id, "investigation.visibility", id, { visibility: p.data.visibility });
  return json({ visibility: p.data.visibility, share_token: p.data.visibility === "private" ? null : token });
}
