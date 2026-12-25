import { NextRequest } from "next/server";
import { invoiceApiBase, serviceUnavailable, sessionToken, unauthorized } from "@/lib/bff";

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
    const upstream = await fetch(`${base}/api/v1/invoices/${encodeURIComponent(id)}/file`, {
      headers: { Authorization: `Bearer ${token}` }, redirect: "follow", cache: "no-store",
    });
    if (!upstream.ok || !upstream.body) {
      return Response.json({ detail: upstream.status === 404 ? "Original file not found." : "The stored file is unavailable." }, { status: upstream.status === 404 ? 404 : 502 });
    }
    const headers = new Headers();
    headers.set("Content-Type", upstream.headers.get("content-type") || "application/octet-stream");
    headers.set("Cache-Control", "private, max-age=60");
    const disposition = upstream.headers.get("content-disposition");
    if (disposition) headers.set("Content-Disposition", disposition);
    return new Response(upstream.body, { status: 200, headers });
  } catch {
    return serviceUnavailable("The invoice service is unavailable. Try again shortly.");
  }
}
