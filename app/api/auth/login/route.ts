import { NextRequest, NextResponse } from "next/server";
import { invoiceApiBase } from "@/lib/bff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const base = invoiceApiBase();
  if (!base) {
    return NextResponse.json({ detail: "Live mode is not configured (set INVOICE_API_URL) or sign in from the public demo." }, { status: 503 });
  }
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ detail: "Invalid request body." }, { status: 400 });
  }
  const email = String(body.email ?? "").trim();
  const password = String(body.password ?? "");
  if (!email || !password) return NextResponse.json({ detail: "Email and password are required." }, { status: 400 });

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/api/v1/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username: email, password }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "The invoice service is unavailable. Try again shortly." }, { status: 502 });
  }
  if (!upstream.ok) {
    const detail = upstream.status === 401 ? "Incorrect email or password." : `Sign-in failed (HTTP ${upstream.status}).`;
    return NextResponse.json({ detail }, { status: upstream.status === 401 ? 401 : 502 });
  }
  const data = await upstream.json();
  const maxAge = Math.max(60, Number(data.expires_in) || 7200);
  const secure = process.env.COOKIE_SECURE === "true";
  const response = NextResponse.json({ ok: true, email });
  response.cookies.set("ll_session", String(data.access_token), { httpOnly: true, sameSite: "lax", path: "/", maxAge, secure });
  response.cookies.set("ll_email", email, { sameSite: "lax", path: "/", maxAge, secure });
  return response;
}
