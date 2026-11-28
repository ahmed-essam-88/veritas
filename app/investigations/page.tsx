import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { MyList } from "@/components/MyList";
export default async function Page() { const u = await currentUser(); if (!u) redirect("/login"); return <MyList canFolder={u.role !== "user"} />; }
