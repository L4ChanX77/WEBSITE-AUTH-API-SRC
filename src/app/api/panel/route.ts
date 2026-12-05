import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest, isSameOriginMutation, keyauthLicenseMatches } from "@/lib/auth";
import { query, serverErrorResponse } from "@/lib/db";
import { clearPanelLockCache, getPanelLock } from "@/lib/panel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function GET() {
  try {
    const lock = await getPanelLock();
    return reply({ ok: true, locked: lock.locked, reason: lock.reason });
  } catch (error) {
    const failure = serverErrorResponse(error);
    return reply({ ok: false, error: failure.error }, failure.status);
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return reply({ ok: false, error: "Same-origin request required." }, 403);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return reply({ ok: false, error: "Invalid JSON body." }, 400); }
  const action = String(body.action ?? "");
  const lock = await getPanelLock();

  try {
    if (action === "lock") {
      if (!isAdminRequest(request)) return reply({ ok: false, error: "Admin session required." }, 401);
      if (lock.locked) return reply({ ok: false, error: "Panel is already locked." }, 409);
      const reason = String(body.reason ?? "Locked by administrator").trim().slice(0, 200);
      await query("UPDATE panel_settings SET locked = TRUE, lock_reason = $1 WHERE id = 1", [reason]);
      clearPanelLockCache();
      return reply({ ok: true, locked: true, reason });
    }

    if (action === "unlock") {
      if (!lock.locked) return reply({ ok: false, error: "Panel is not locked." }, 409);
      const license = typeof body.password === "string" ? body.password.trim() : "";
      if (!(await keyauthLicenseMatches(license))) {
        return reply({ ok: false, error: "The license key was rejected by keyauth." }, 401);
      }
      await query("UPDATE panel_settings SET locked = FALSE, lock_reason = '' WHERE id = 1");
      clearPanelLockCache();
      return reply({ ok: true, locked: false });
    }

    return reply({ ok: false, error: "Unsupported panel action." }, 400);
  } catch (error) {
    const failure = serverErrorResponse(error);
    return reply({ ok: false, error: failure.error }, failure.status);
  }
}
