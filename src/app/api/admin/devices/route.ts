import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/auth";
import { query, serverErrorResponse } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DeviceRow = {
  id: string; key_code: string; hwid: string; status: string; project_name: string | null;
  last_ip: string | null; last_seen_at: string | null; country_code: string | null;
};
type CountryRow = { country_code: string; requests: string; keys_seen: string };

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Admin session required." }, { status: 401 });
  try {
    const [devices, countries] = await Promise.all([
      query<DeviceRow>(
        `SELECT l.id, l.key_code, l.hwid, l.status, p.name AS project_name, l.last_ip, l.last_seen_at,
          (SELECT a.country_code FROM auth_logs a WHERE a.key_code = l.key_code AND a.country_code IS NOT NULL ORDER BY a.created_at DESC LIMIT 1) AS country_code
         FROM license_keys l LEFT JOIN projects p ON p.id = l.project_id
         WHERE l.hwid IS NOT NULL AND l.hwid <> ''
         ORDER BY l.last_seen_at DESC NULLS LAST LIMIT 250`,
      ),
      query<CountryRow>(
        `SELECT country_code, COUNT(*)::text AS requests, COUNT(DISTINCT key_code)::text AS keys_seen
         FROM auth_logs
         WHERE country_code ~ '^[A-Z]{2}$' AND created_at >= NOW() - INTERVAL '30 days'
         GROUP BY country_code ORDER BY COUNT(*) DESC LIMIT 12`,
      ),
    ]);
    return NextResponse.json({ devices: devices.rows, countries: countries.rows }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    const failure = serverErrorResponse(error);
    return NextResponse.json({ error: failure.error }, { status: failure.status });
  }
}
