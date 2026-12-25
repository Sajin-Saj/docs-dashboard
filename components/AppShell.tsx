"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/format";
import { IconChat, IconLogo, IconUpload } from "./Icons";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/upload", label: "Upload" },
  { href: "/chat", label: "Ask documents" },
];

export function AppShell({ children, email, demo }: { children: ReactNode; email: string; demo: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore network errors on logout
    }
    for (const name of ["ll_session", "ll_email"]) {
      document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="app-frame">
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/dashboard" className="brand" aria-label="LedgerLens home">
            <span className="brand-mark"><IconLogo size={17} /></span>
            <span>LedgerLens</span>
          </Link>
          <nav className="nav" aria-label="Main">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={cn("nav-link", pathname.startsWith(link.href) && "active")}>
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="topbar-right">
            {demo ? <span className="badge badge-purple">Demo · sample data</span> : <span className="badge badge-success">Live API</span>}
            <span className="user-chip">
              <span className="avatar">{email.slice(0, 1).toUpperCase()}</span>
              <span>{email}</span>
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={signOut} disabled={signingOut}>
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      </header>
      <main className="page">{children}</main>
      <footer className="footer">
        LedgerLens · Next.js dashboard for invoice extraction review and cited document Q&amp;A
        {" · "}
        {demo ? "public demo with sample data only" : "connected to invoice-extract-api and askdocs-rag"}
      </footer>
    </div>
  );
}
