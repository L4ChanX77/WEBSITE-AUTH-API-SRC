import { randomInt } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminMutationRequest, isAdminRequest } from "@/lib/auth";
import { getRequestIp, query, serverErrorResponse, withTransaction } from "@/lib/db";
import { getPanelLock } from "@/lib/panel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const STATUSES = new Set(["active", "expired", "revoked", "banned"]);

type LicenseRow = {
  id: string; key_code: string; hwid: string | null; status: string; expires_at: string | null;
  max_devices: number; note: string; last_ip: string | null; last_seen_at: string | null;
  created_at: string; updated_at: string; project_id: string | null; project_name?: string | null;
};

function errorJson(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function hasExpired(expiresAt: string | null) {
  return expiresAt !== null && new Date(expiresAt).getTime() <= Date.now();
}

function makeKey(prefix: string) {
  const segment = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${prefix}-${segment()}-${segment()}-${segment()}`;
}

async function lockedReply(): Promise<NextResponse | null> {
  const lock = await getPanelLock();
  if (!lock.locked) return null;
  return errorJson(lock.reason || "Control panel is locked remotely.", 423);
}

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return errorJson("Admin session required.", 401);
  const locked = await lockedReply();
  if (locked) return locked;
  const params = request.nextUrl.searchParams;
  const search = (params.get("search") ?? "").trim().slice(0, 120);
  const requestedStatus = (params.get("status") ?? "all").toLowerCase();
  if (requestedStatus !== "all" && !STATUSES.has(requestedStatus)) return errorJson("Invalid status filter.", 400);
  const rawProjectId = (params.get("projectId") ?? "").trim();
  if (rawProjectId && (!/^\d+$/.test(rawProjectId) || Number(rawProjectId) < 1)) return errorJson("Invalid project filter.", 400);
  const limit = Math.min(100, Math.max(1, Number.parseInt(params.get("limit") ?? "20", 10) || 20));
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const offset = (page - 1) * limit;
  try {
    const [result, countResult, metrics] = await Promise.all([
      query<LicenseRow>(
        `SELECT l.id, l.key_code, l.hwid,
          CASE WHEN l.status = 'active' AND l.expires_at IS NOT NULL AND l.expires_at <= NOW() THEN 'expired' ELSE l.status END AS status,
          l.expires_at, l.max_devices, l.note, l.last_ip, l.last_seen_at, l.created_at, l.updated_at,
          l.project_id, p.name AS project_name
         FROM license_keys l LEFT JOIN projects p ON p.id = l.project_id AND p.deleted_at IS NULL
         WHERE ($1 = '' OR l.key_code ILIKE '%' || $1 || '%' OR COALESCE(l.hwid, '') ILIKE '%' || $1 || '%')
           AND ($2 = 'all' OR (CASE WHEN l.status = 'active' AND l.expires_at IS NOT NULL AND l.expires_at <= NOW() THEN 'expired' ELSE l.status END) = $2)
           AND ($3 = '' OR l.project_id = NULLIF($3, '')::bigint)
         ORDER BY l.created_at DESC LIMIT $4 OFFSET $5`,
        [search, requestedStatus, rawProjectId, limit, offset],
      ),
      query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM license_keys l
         WHERE ($1 = '' OR l.key_code ILIKE '%' || $1 || '%' OR COALESCE(l.hwid, '') ILIKE '%' || $1 || '%')
           AND ($2 = 'all' OR (CASE WHEN l.status = 'active' AND l.expires_at IS NOT NULL AND l.expires_at <= NOW() THEN 'expired' ELSE l.status END) = $2)
           AND ($3 = '' OR l.project_id = NULLIF($3, '')::bigint)`,
        [search, requestedStatus, rawProjectId],
      ),
      query<{ total: string; active: string; bound: string; expired_revoked: string; expired: string; revoked: string; banned: string }>(
        `SELECT COUNT(*)::text AS total,
          COUNT(*) FILTER (WHERE status = 'active' AND (expires_at IS NULL OR expires_at > NOW()))::text AS active,
          COUNT(*) FILTER (WHERE hwid IS NOT NULL AND hwid <> '')::text AS bound,
          COUNT(*) FILTER (WHERE status IN ('expired', 'revoked') OR (status = 'active' AND expires_at IS NOT NULL AND expires_at <= NOW()))::text AS expired_revoked,
          COUNT(*) FILTER (WHERE status = 'expired' OR (status = 'active' AND expires_at IS NOT NULL AND expires_at <= NOW()))::text AS expired,
          COUNT(*) FILTER (WHERE status = 'revoked')::text AS revoked,
          COUNT(*) FILTER (WHERE status = 'banned')::text AS banned
         FROM license_keys l WHERE ($1 = '' OR l.project_id = NULLIF($1, '')::bigint)`,
        [rawProjectId],
      ),
    ]);
    const total = Number(countResult.rows[0]?.total ?? 0);
    return NextResponse.json({
      keys: result.rows,
      metrics: metrics.rows[0],
      pagination: { page, pageSize: limit, total, pageCount: Math.max(1, Math.ceil(total / limit)) },
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    const failure = serverErrorResponse(error);
    return errorJson(failure.error, failure.status);
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return errorJson("Admin session required.", 401);
  if (!isAdminMutationRequest(request)) return errorJson("Same-origin request required.", 403);
  const locked = await lockedReply();
  if (locked) return locked;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return errorJson("Invalid JSON body.", 400); }
  const count = Number(body.count ?? 1);
  const days = body.lifetime === true ? null : Number(body.days ?? 30);
  const customKey = String(body.customKey ?? "").trim().toUpperCase();
  const prefix = String(body.prefix ?? process.env.DEFAULT_KEY_PREFIX ?? "XK").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  const note = String(body.note ?? "").trim();
  const rawProjectId = String(body.projectId ?? "").trim();
  const projectId = rawProjectId ? Number(rawProjectId) : null;
  if (!Number.isInteger(count) || count < 1 || count > 100) return errorJson("Create between 1 and 100 keys at a time.", 400);
  if (customKey && (count !== 1 || !/^[A-Z0-9][A-Z0-9_-]{5,127}$/.test(customKey))) return errorJson("A custom key must be 6–128 letters, numbers, hyphens, or underscores, and can only be created one at a time.", 400);
  if (days !== null && (!Number.isInteger(days) || days < 1 || days > 36500)) return errorJson("Duration must be between 1 and 36,500 days, or lifetime.", 400);
  if (!customKey && (!prefix || prefix.length > 12)) return errorJson("Use a prefix containing 1–12 letters or numbers.", 400);
  if (note.length > 500) return errorJson("Notes are limited to 500 characters.", 400);
  if (rawProjectId && (!Number.isSafeInteger(projectId) || (projectId ?? 0) < 1)) return errorJson("Invalid project ID.", 400);

  try {
    const created = await withTransaction(async (client) => {
      if (projectId !== null) {
        const project = await client.query<{ id: string }>("SELECT id FROM projects WHERE id = $1 AND deleted_at IS NULL", [projectId]);
        if (!project.rows[0]) throw Object.assign(new Error("Project was not found or is deleted."), { status: 404 });
      }
      const rows: LicenseRow[] = [];
      const ip = getRequestIp(request.headers.get("x-forwarded-for"), request.headers.get("x-real-ip"));
      for (let index = 0; index < count; index++) {
        let createdRow: LicenseRow | undefined;
        for (let attempt = 0; attempt < (customKey ? 1 : 5) && !createdRow; attempt++) {
          const code = customKey || makeKey(prefix);
          const result = await client.query<LicenseRow>(
            `INSERT INTO license_keys (project_id, key_code, status, expires_at, note, last_ip)
             VALUES ($1, $2, 'active', CASE WHEN $3::integer IS NULL THEN NULL ELSE NOW() + ($3::integer * INTERVAL '1 day') END, $4, $5)
             ON CONFLICT (key_code) DO NOTHING
             RETURNING id, key_code, hwid, status, expires_at, max_devices, note, last_ip, last_seen_at, created_at, updated_at, project_id`,
            [projectId, code, days, note, ip],
          );
          createdRow = result.rows[0];
        }
        if (customKey && !createdRow) throw Object.assign(new Error("This custom key already exists."), { status: 409 });
        if (!createdRow) throw new Error("Could not generate a unique key.");
        rows.push(createdRow);
        await client.query(
          `INSERT INTO auth_logs (key_code, action, success, reason, ip_address, project_id)
           VALUES ($1, 'admin_create', TRUE, $2, $3, $4)`,
          [createdRow.key_code, days === null ? "Lifetime license created" : `License created for ${days} days`, ip, projectId],
        );
      }
      return rows;
    });
    return NextResponse.json({ keys: created }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = typeof error === "object" && error !== null && "status" in error ? Number((error as { status: number }).status) : 500;
    if (error instanceof Error && Number.isInteger(status) && status >= 400 && status < 500) return errorJson(error.message, status);
    const failure = serverErrorResponse(error);
    return errorJson(failure.error, failure.status);
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAdminRequest(request)) return errorJson("Admin session required.", 401);
  if (!isAdminMutationRequest(request)) return errorJson("Same-origin request required.", 403);
  const locked = await lockedReply();
  if (locked) return locked;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return errorJson("Invalid JSON body.", 400); }
  const keyCode = String(body.keyCode ?? "").trim().slice(0, 128);
  const action = String(body.action ?? "");
  if (!keyCode) return errorJson("Key code is required.", 400);
  const ip = getRequestIp(request.headers.get("x-forwarded-for"), request.headers.get("x-real-ip"));
  try {
    const result = await withTransaction(async (client) => {
      const lookup = await client.query<LicenseRow>("SELECT * FROM license_keys WHERE key_code = $1 FOR UPDATE", [keyCode]);
      const key = lookup.rows[0];
      if (!key && action !== "delete") throw Object.assign(new Error("KEY_NOT_FOUND"), { status: 404 });
      const projectId = key?.project_id ?? null;
      const log = async (event: string, reason: string, hwid: string | null = key?.hwid ?? null) => {
        await client.query(
          `INSERT INTO auth_logs (key_code, hwid, action, success, reason, ip_address, project_id)
           VALUES ($1, $2, $3, TRUE, $4, $5, $6)`,
          [keyCode, hwid, event, reason, ip, projectId],
        );
      };
      if (action === "extend") {
        const days = Number(body.days);
        if (!Number.isInteger(days) || days < 1 || days > 36500) throw Object.assign(new Error("Extension must be between 1 and 36,500 days."), { status: 400 });
        if (key!.expires_at === null) throw Object.assign(new Error("Lifetime keys cannot be extended."), { status: 409 });
        await client.query(`UPDATE license_keys SET expires_at = GREATEST(expires_at, NOW()) + ($2::integer * INTERVAL '1 day'), status = CASE WHEN status = 'expired' THEN 'active' ELSE status END WHERE key_code = $1`, [keyCode, days]);
        const message = `License extended by ${days} days`;
        await log("admin_extend", message);
        return { message };
      }
      if (action === "reset_hwid") {
        await client.query("UPDATE license_keys SET hwid = NULL WHERE key_code = $1", [keyCode]);
        const message = "Bound HWID reset";
        await log("admin_reset_hwid", message);
        return { message };
      }
      if (action === "toggle_status") {
        const status = key!.status === "active" ? "revoked" : "active";
        if (key!.status === "banned") throw Object.assign(new Error("Banned keys must be reviewed manually."), { status: 409 });
        if (status === "active" && hasExpired(key!.expires_at)) throw Object.assign(new Error("Extend the expired license before reactivating it."), { status: 409 });
        await client.query("UPDATE license_keys SET status = $2 WHERE key_code = $1", [keyCode, status]);
        const message = status === "revoked" ? "License revoked" : "License reactivated";
        await log("admin_revoke", message);
        return { message, status };
      }
      if (action === "set_status") {
        const status = String(body.status ?? "");
        if (!STATUSES.has(status)) throw Object.assign(new Error("Invalid license status."), { status: 400 });
        if (status === "active" && hasExpired(key!.expires_at)) throw Object.assign(new Error("Extend the expired license before reactivating it."), { status: 409 });
        await client.query("UPDATE license_keys SET status = $2 WHERE key_code = $1", [keyCode, status]);
        const message = `License status set to ${status}`;
        await log("admin_status", message);
        return { message, status };
      }
      if (action === "delete") {
        if (key) {
          await log("admin_delete", "License deleted by administrator");
          await client.query("DELETE FROM license_keys WHERE key_code = $1", [keyCode]);
        }
        return { message: "License deleted" };
      }
      throw Object.assign(new Error("Unsupported key action."), { status: 400 });
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = typeof error === "object" && error !== null && "status" in error ? Number((error as { status: number }).status) : 500;
    const message = error instanceof Error && error.message === "KEY_NOT_FOUND" ? "License key was not found." : error instanceof Error && status < 500 ? error.message : "Database operation failed. Check server configuration and logs.";
    if (status >= 500 && !(error instanceof Error && error.message === "KEY_NOT_FOUND")) console.error("XANOUAR key action failed:", error);
    return errorJson(message, status);
  }
}
