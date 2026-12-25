import { NextRequest } from "next/server";
import { invoiceApiBase, relay, serviceUnavailable, sessionToken, unauthorized } from "@/lib/bff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  const base = invoiceApiBase();
  if (!base) return serviceUnavailable("Live mode is not configured (set INVOICE_API_URL).");
  const token = await sessionToken();
  if (!token) return unauthorized();
  const { id } = await ctx.params;
  try {
    const upstream = await fetch(`${base}/api/v1/invoices/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
    });
    return relay(upstream);
  } catch {
    return serviceUnavailable("The invoice service is unavailable. Try again shortly.");
  }
}
