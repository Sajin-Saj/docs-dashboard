import { NextRequest } from "next/server";
import { invoiceApiBase, relay, serviceUnavailable, sessionToken, unauthorized } from "@/lib/bff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, ctx: Ctx) {
  const base = invoiceApiBase();
  if (!base) return serviceUnavailable("Live mode is not configured (set INVOICE_API_URL).");
  const token = await sessionToken();
  if (!token) return unauthorized();
  const { id } = await ctx.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ detail: "Invalid JSON body." }, { status: 400 });
  }
  try {
    const upstream = await fetch(`${base}/api/v1/invoices/${encodeURIComponent(id)}/review`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body), cache: "no-store",
    });
    return relay(upstream);
  } catch {
    return serviceUnavailable("The invoice service is unavailable. Try again shortly.");
  }
}
