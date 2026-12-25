import { cookies } from "next/headers";
import { NextResponse } from "next/server";

/** Server-only helpers for the live-mode BFF routes (never imported by client components). */

export function invoiceApiBase(): string | null {
  const url = process.env.INVOICE_API_URL?.trim();
  return url ? url.replace(/\/+$/, "") : null;
}

export function askdocsBase(): string | null {
  const url = process.env.ASKDOCS_URL?.trim();
  return url ? url.replace(/\/+$/, "") : null;
}

export async function sessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get("ll_session")?.value || null;
}

export async function relay(upstream: Response): Promise<NextResponse> {
  const text = await upstream.text();
  let payload: unknown;
  try {
    payload = text ? JSON.parse(text) : { ok: upstream.ok };
  } catch {
    payload = { detail: text.slice(0, 400) || `Upstream returned HTTP ${upstream.status}` };
  }
  return NextResponse.json(payload, { status: upstream.status });
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ detail: "Your session has expired. Please sign in again." }, { status: 401 });
}

export function serviceUnavailable(detail: string): NextResponse {
  return NextResponse.json({ detail }, { status: 503 });
}
