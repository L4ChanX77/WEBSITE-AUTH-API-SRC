import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest, isServerConfigured } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const configured = isServerConfigured();
  return NextResponse.json(
    { configured, authenticated: configured && isAdminRequest(request) },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
