import { NextRequest } from "next/server";
import { askdocsBase, serviceUnavailable } from "@/lib/bff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const base = askdocsBase();
  if (!base) return serviceUnavailable("Live chat is not configured (set ASKDOCS_URL). The public demo uses built-in sample documents.");
  let body: { question?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ detail: "Invalid JSON body." }, { status: 400 });
  }
  const question = String(body.question ?? "").trim();
  if (!question) return Response.json({ detail: "Question cannot be empty." }, { status: 400 });
  let upstream: Response;
  try {
    upstream = await fetch(`${base}/api/v1/ask`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, mode: "hybrid", rerank: true, stream: true }),
      signal: request.signal, cache: "no-store",
    });
  } catch {
    return serviceUnavailable("The document Q&A service is unavailable. Try again shortly.");
  }
  if (!upstream.ok || !upstream.body) {
    let detail = `The document Q&A service returned HTTP ${upstream.status}.`;
    try {
      const payload = await upstream.json();
      if (typeof payload?.detail === "string") detail = payload.detail;
    } catch {
      // ignore
    }
    return Response.json({ detail }, { status: upstream.status >= 500 ? 502 : upstream.status });
  }
  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
