import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { isDemoMode } from "@/lib/format";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const store = await cookies();
  const session = store.get("ll_session")?.value;
  const demo = isDemoMode();
  if (!session) redirect("/login");
  const email = decodeURIComponent(store.get("ll_email")?.value || (demo ? "demo@ledgerlens.app" : "reviewer@company.com"));
  return <AppShell email={email} demo={demo}>{children}</AppShell>;
}
