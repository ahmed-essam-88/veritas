import { redirect } from "next/navigation";
import { currentUser, hasRole } from "@/lib/auth";
import { EditorPanel } from "@/components/EditorPanel";
export default async function Page() { const u = await currentUser(); if (!hasRole(u, "editor")) redirect("/login"); return <EditorPanel />; }
