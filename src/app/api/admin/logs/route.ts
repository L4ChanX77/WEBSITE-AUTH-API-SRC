import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { query, serverErrorResponse } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type LogRow = {
  id: string; key_code: string; hwid: string | null; action: string; success: boolean;
  reason: string; ip_address: string | null; country_code: string | null; project_name: string | null; created_at: string;
};

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Admin session required." }, { status: 401 });
  const limit = Math.min(250, Math.max(1, Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "100", 10) || 100));
  const search = (request.nextUrl.searchParams.get("search") ?? "").trim().slice(0, 120);
  try {
    const result = await query<LogRow>(
      `SELECT a.id, a.key_code, a.hwid, a.action, a.success, a.reason, a.ip_address, a.country_code,
        COALESCE(p.name, p2.name) AS project_name, a.created_at
       FROM auth_logs a
       LEFT JOIN projects p ON p.id = a.project_id
       LEFT JOIN license_keys k ON k.key_code = a.key_code
       LEFT JOIN projects p2 ON p2.id = k.project_id
       WHERE ($1 = '' OR a.key_code ILIKE '%' || $1 || '%' OR COALESCE(a.hwid, '') ILIKE '%' || $1 || '%' OR a.action ILIKE '%' || $1 || '%' OR COALESCE(p.name, p2.name, '') ILIKE '%' || $1 || '%')
       ORDER BY a.created_at DESC LIMIT $2`,
      [search, limit],
    );
    return NextResponse.json({ logs: result.rows }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    const failure = serverErrorResponse(error);
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }
}
