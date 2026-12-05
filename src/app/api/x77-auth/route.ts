import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { valid: false, reason: "bad_request" },
      { status: 400 }
    );
  }

  const key = typeof body?.key === "string" ? body.key.trim() : "";
  const hwid = typeof body?.hwid === "string" && body.hwid.trim().length > 0
    ? body.hwid.trim()
    : null;

  if (!key) {
    return NextResponse.json(
      { valid: false, reason: "missing_key" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("licenses")
    .select("id, license_key, hwid, is_banned, is_active, expires_at")
    .eq("license_key", key)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { valid: false, reason: "server_error" },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json({ valid: false, reason: "not_found" });
  }

  if (data.is_banned) {
    return NextResponse.json({ valid: false, reason: "banned" });
  }

  if (!data.is_active) {
    return NextResponse.json({ valid: false, reason: "revoked" });
  }

  const expTime = new Date(data.expires_at).getTime();
  if (!Number.isFinite(expTime) || expTime <= Date.now()) {
    return NextResponse.json({ valid: false, reason: "expired" });
  }

  if (hwid) {
    if (data.hwid && data.hwid !== hwid) {
      return NextResponse.json({ valid: false, reason: "hwid_mismatch" });
    }
    if (!data.hwid) {
      const { error: updateError } = await supabase
        .from("licenses")
        .update({ hwid })
        .eq("id", data.id);

      if (updateError) {
        return NextResponse.json(
          { valid: false, reason: "server_error" },
          { status: 500 }
        );
      }
    }
  }

  const expiry = new Date(expTime).toISOString().slice(0, 10);
  return NextResponse.json({ valid: true, expiry });
}
