import { redirect } from "next/navigation";
import { currentUser, hasRole } from "@/lib/auth";
import { AdminPanel } from "@/components/AdminPanel";
export default async function Page() { const u = await currentUser(); if (!hasRole(u, "admin")) redirect("/login"); return <AdminPanel />; }
