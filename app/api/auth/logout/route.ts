import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  for (const name of ["ll_session", "ll_email"]) {
    response.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
  return response;
}
