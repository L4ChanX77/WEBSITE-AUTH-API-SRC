import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest, isServerConfigured } from "@/lib/auth";
import { getPanelLock } from "@/lib/panel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const configured = isServerConfigured();
  const authenticated = configured && isAdminRequest(request);
  const lock = await getPanelLock();
  return NextResponse.json(
    { configured, authenticated, locked: lock.locked, lockReason: lock.reason },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
