import { NextRequest } from "next/server";
import { invoiceApiBase, relay, serviceUnavailable, sessionToken, unauthorized } from "@/lib/bff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const base = invoiceApiBase();
  if (!base) return serviceUnavailable("Live mode is not configured (set INVOICE_API_URL).");
  const token = await sessionToken();
  if (!token) return unauthorized();
  const limit = request.nextUrl.searchParams.get("limit") ?? "50";
  try {
    const upstream = await fetch(`${base}/api/v1/invoices?limit=${encodeURIComponent(limit)}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
    });
    return relay(upstream);
  } catch {
    return serviceUnavailable("The invoice service is unavailable. Try again shortly.");
  }
}

export async function POST(request: NextRequest) {
  const base = invoiceApiBase();
  if (!base) return serviceUnavailable("Live mode is not configured (set INVOICE_API_URL).");
  const token = await sessionToken();
  if (!token) return unauthorized();

  let incoming: FormData;
  try {
    incoming = await request.formData();
  } catch {
    return Response.json({ detail: "Expected a multipart form with a file field." }, { status: 400 });
  }
  const file = incoming.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ detail: "Choose a non-empty invoice file to upload." }, { status: 400 });
  }
  const form = new FormData();
  form.append("file", file, file.name);
  try {
    const upstream = await fetch(`${base}/api/v1/invoices`, {
      method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form, cache: "no-store",
    });
    return relay(upstream);
  } catch {
    return serviceUnavailable("The invoice service is unavailable. Try again shortly.");
  }
}
