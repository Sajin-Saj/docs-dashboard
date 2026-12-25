"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { IconLogo } from "@/components/Icons";
import { isDemoMode } from "@/lib/format";

export default function LoginPage() {
  const demo = isDemoMode();
  const router = useRouter();
  const [email, setEmail] = useState(demo ? "demo@ledgerlens.app" : "");
  const [password, setPassword] = useState(demo ? "demo1234" : "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function nextPath(): string {
    const raw = new URLSearchParams(window.location.search).get("next") || "/dashboard";
    return raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      if (demo) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        if (email.trim().toLowerCase() !== "demo@ledgerlens.app" || password !== "demo1234") {
          setError("Use the demo credentials shown below: demo@ledgerlens.app / demo1234.");
          return;
        }
        document.cookie = "ll_session=demo-session; path=/; max-age=86400; samesite=lax";
        document.cookie = `ll_email=${encodeURIComponent(email.trim())}; path=/; max-age=86400; samesite=lax`;
        router.replace(nextPath());
        router.refresh();
        return;
      }
      const response = await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof body.detail === "string" ? body.detail : "Sign-in failed. Please try again.");
        return;
      }
      document.cookie = `ll_email=${encodeURIComponent(email.trim())}; path=/; max-age=7200; samesite=lax`;
      router.replace(nextPath());
      router.refresh();
    } catch {
      setError("Could not reach the sign-in service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-card">
          <Link href="/" className="brand">
            <span className="brand-mark"><IconLogo size={17} /></span>
            <span>LedgerLens</span>
          </Link>
          <h1>Welcome back</h1>
          <p className="muted">Sign in to review invoices and ask your documents.</p>
          {demo ? (
            <div className="alert alert-info" style={{ marginTop: 18 }}>
              <strong>Public demo.</strong>&nbsp;The credentials are prefilled — just press Sign in. Only sample data is used.
            </div>
          ) : null}
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <label className="field">
              <span className="label">Email</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="username" aria-label="Email" />
            </label>
            <label className="field">
              <span className="label">Password</span>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" aria-label="Password" />
            </label>
            {error ? <div className="alert alert-danger" role="alert">{error}</div> : null}
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
              {loading ? "Signing in…" : demo ? "Sign in to the demo" : "Sign in"}
            </button>
          </form>
          {demo ? (
            <div className="credential-box">
              <strong>Demo credentials</strong><br />
              Email: <code>demo@ledgerlens.app</code> &nbsp;·&nbsp; Password: <code>demo1234</code>
            </div>
          ) : (
            <p className="small muted" style={{ marginTop: 14 }}>
              Accounts are managed by the invoice-extraction API configured for this deployment.
            </p>
          )}
          <p className="small" style={{ marginTop: 18 }}><Link href="/">← Back to home</Link></p>
        </div>
      </div>
      <div className="auth-right">
        <div>
          <span className="badge badge-no-dot" style={{ background: "rgba(255,255,255,0.16)", color: "#fff", borderColor: "rgba(255,255,255,0.25)" }}>Why LedgerLens</span>
          <h2 style={{ marginTop: 16 }}>Invoices get flagged. People make the final call.</h2>
          <p style={{ marginTop: 12 }}>
            The extraction model is fast, not infallible. LedgerLens keeps the reviewer in the loop: arithmetic is checked in code,
            low-confidence fields are highlighted, and every correction is saved back as the reviewed record.
          </p>
        </div>
        <div className="auth-points">
          <div className="auth-point"><span className="tick">✓</span><div><strong>Side-by-side review.</strong> The original document stays on the left while fields are edited on the right.</div></div>
          <div className="auth-point"><span className="tick">✓</span><div><strong>Live validation.</strong> Totals and line amounts are re-computed as you type, before saving.</div></div>
          <div className="auth-point"><span className="tick">✓</span><div><strong>Grounded answers.</strong> Document chat streams responses with clickable page citations, and refuses when the answer is not in the sources.</div></div>
        </div>
      </div>
    </div>
  );
}
