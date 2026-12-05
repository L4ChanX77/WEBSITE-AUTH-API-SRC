import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, isSameOriginMutation } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ ok: false, error: "Same-origin request required." }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}
