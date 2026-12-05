import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminMutationRequest, isAdminRequest } from "@/lib/auth";
import { getRequestIp, query, serverErrorResponse, withTransaction } from "@/lib/db";
import { getPanelLock } from "@/lib/panel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ProjectRow = {
  id: string; name: string; public_key: string; enabled: boolean; announcement: string;
  latest_version: string; update_url: string; auto_expire_days: number; expires_at: string | null;
  deleted_at: string | null; created_at: string; updated_at: string; license_count?: string;
};

function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

function inputError(error: unknown): { status: number; message: string } | null {
  if (error instanceof Error && "status" in error) return { status: Number((error as Error & { status: number }).status), message: error.message };
  if (typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "23505") {
    return { status: 409, message: "A project with that name already exists." };
  }
  return null;
}

function normalizeVersion(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/[\uFF10-\uFF19]/g, (d) => String(d.charCodeAt(0) - 0xFF10))
    .replace(/[\u066B\u066C]/g, ".")
    .trim();
}

async function lockedReply(): Promise<NextResponse | null> {
  const lock = await getPanelLock();
  if (!lock.locked) return null;
  return reply({ error: lock.reason || "Control panel is locked remotely." }, 423);
}

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return reply({ error: "Admin session required." }, 401);
  const locked = await lockedReply();
  if (locked) return locked;
  const trash = request.nextUrl.searchParams.get("trash") === "true";
  try {
    const result = await query<ProjectRow>(
      `SELECT p.id, p.name, p.public_key, p.enabled, p.announcement, p.latest_version, p.update_url,
        p.auto_expire_days, p.expires_at, p.deleted_at, p.created_at, p.updated_at,
        COUNT(l.id)::text AS license_count
       FROM projects p LEFT JOIN license_keys l ON l.project_id = p.id
       WHERE (p.deleted_at IS NOT NULL) = $1
       GROUP BY p.id ORDER BY p.created_at DESC LIMIT 200`,
      [trash],
    );
    return reply({ projects: result.rows });
  } catch (error) {
    const failure = serverErrorResponse(error);
    return reply({ error: failure.error }, failure.status);
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return reply({ error: "Admin session required." }, 401);
  if (!isAdminMutationRequest(request)) return reply({ error: "Same-origin request required." }, 403);
  const locked = await lockedReply();
  if (locked) return locked;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return reply({ error: "Invalid JSON body." }, 400); }
  const name = String(body.name ?? "").trim();
  const rawDays = body.autoExpireDays === undefined ? 60 : Number(body.autoExpireDays);
  if (!name || name.length > 120) return reply({ error: "Project name must contain 1–120 characters." }, 400);
  if (!Number.isInteger(rawDays) || rawDays < 0 || rawDays > 36500) return reply({ error: "Auto-expire days must be between 0 and 36,500." }, 400);
  const ip = getRequestIp(request.headers.get("x-forwarded-for"), request.headers.get("x-real-ip"));
  const publicKey = `XKS_${randomBytes(18).toString("base64url")}`;
  try {
    const project = await withTransaction(async (client) => {
      const created = await client.query<ProjectRow>(
        `INSERT INTO projects (name, public_key, enabled, announcement, latest_version, update_url, auto_expire_days, expires_at)
         VALUES ($1, $2, TRUE, 'Project is online.', '1.0.0', '', $3, CASE WHEN $3 = 0 THEN NULL ELSE NOW() + ($3::integer * INTERVAL '1 day') END)
         RETURNING id, name, public_key, enabled, announcement, latest_version, update_url, auto_expire_days, expires_at, deleted_at, created_at, updated_at`,
        [name, publicKey, rawDays],
      );
      const row = created.rows[0];
      if (!row) throw new Error("Project creation failed.");
      await client.query(
        `INSERT INTO auth_logs (key_code, action, success, reason, ip_address, project_id)
         VALUES ($1, 'admin_project_create', TRUE, $2, $3, $4)`,
        [`project:${row.id}`, `Project created: ${name}`, ip, row.id],
      );
      return row;
    });
    return reply({ project }, 201);
  } catch (error) {
    const known = inputError(error);
    if (known) return reply({ error: known.message }, known.status);
    const failure = serverErrorResponse(error);
    return reply({ error: failure.error }, failure.status);
  }
}

export async function PATCH(request: NextRequest) {
  if (!isAdminRequest(request)) return reply({ error: "Admin session required." }, 401);
  if (!isAdminMutationRequest(request)) return reply({ error: "Same-origin request required." }, 403);
  const locked = await lockedReply();
  if (locked) return locked;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return reply({ error: "Invalid JSON body." }, 400); }
  const projectId = Number(body.projectId);
  if (!Number.isSafeInteger(projectId) || projectId < 1) return reply({ error: "A valid project ID is required." }, 400);
  const action = String(body.action ?? "");
  const ip = getRequestIp(request.headers.get("x-forwarded-for"), request.headers.get("x-real-ip"));

  try {
    const result = await withTransaction(async (client) => {
      if (action === "delete") {
        const updated = await client.query<ProjectRow>(
          `UPDATE projects SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL
           RETURNING id, name, public_key, enabled, announcement, latest_version, update_url, auto_expire_days, expires_at, deleted_at, created_at, updated_at`,
          [projectId],
        );
        const row = updated.rows[0];
        if (!row) throw Object.assign(new Error("Project was not found or already deleted."), { status: 404 });
        await client.query(
          `INSERT INTO auth_logs (key_code, action, success, reason, ip_address, project_id)
           VALUES ($1, 'admin_project_delete', TRUE, 'Project moved to trash', $2, $3)`,
          [`project:${projectId}`, ip, projectId],
        );
        return { message: "Project moved to trash.", project: row };
      }
      if (action === "restore") {
        const updated = await client.query<ProjectRow>(
          `UPDATE projects SET deleted_at = NULL WHERE id = $1 AND deleted_at IS NOT NULL
           RETURNING id, name, public_key, enabled, announcement, latest_version, update_url, auto_expire_days, expires_at, deleted_at, created_at, updated_at`,
          [projectId],
        );
        const row = updated.rows[0];
        if (!row) throw Object.assign(new Error("Deleted project was not found."), { status: 404 });
        await client.query(
          `INSERT INTO auth_logs (key_code, action, success, reason, ip_address, project_id)
           VALUES ($1, 'admin_project_restore', TRUE, 'Project restored from trash', $2, $3)`,
          [`project:${projectId}`, ip, projectId],
        );
        return { message: "Project restored.", project: row };
      }
      if (action === "purge") {
        const deleted = await client.query(
          `DELETE FROM projects WHERE id = $1 AND deleted_at IS NOT NULL RETURNING id`,
          [projectId],
        );
        if (!deleted.rows[0]) throw Object.assign(new Error("Only trashed projects can be purged."), { status: 409 });
        await client.query(
          `INSERT INTO auth_logs (key_code, action, success, reason, ip_address, project_id)
           VALUES ($1, 'admin_project_purge', TRUE, 'Project permanently deleted', $2, $3)`,
          [`project:${projectId}`, ip, projectId],
        );
        return { message: "Project permanently deleted." };
      }

      const name = String(body.name ?? "").trim();
      const announcement = String(body.announcement ?? "").trim();
      const latestVersion = normalizeVersion(String(body.latestVersion ?? body.latest_version ?? ""));
      const updateUrl = String(body.updateUrl ?? body.update_url ?? "").trim();
      const enabled = body.enabled;
      const rawDays = body.autoExpireDays === undefined ? null : Number(body.autoExpireDays);
      if (!name || name.length > 120) return { error: "Project name must contain 1–120 characters." };
      if (typeof enabled !== "boolean") return { error: "Project enabled state must be boolean." };
      if (announcement.length > 500) return { error: "Announcement is limited to 500 characters." };
      if (!latestVersion || !/^[A-Za-z0-9][A-Za-z0-9._+-]{0,49}$/.test(latestVersion)) return { error: "Version must be 1–50 letters, numbers, dots, plus signs, or hyphens." };
      if (updateUrl) {
        try {
          const parsed = new URL(updateUrl);
          if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("bad url");
        } catch { return { error: "Update URL must be a valid HTTPS link." }; }
      }
      if (rawDays !== null && (!Number.isInteger(rawDays) || rawDays < 0 || rawDays > 36500)) return { error: "Auto-expire days must be between 0 and 36,500." };

      const updated = await client.query<ProjectRow>(
        `UPDATE projects SET
           name = $2, enabled = $3, announcement = $4, latest_version = $5, update_url = $6,
           auto_expire_days = COALESCE($7::integer, auto_expire_days),
           expires_at = CASE
             WHEN $7::integer IS NULL THEN expires_at
             WHEN $7::integer = 0 THEN NULL
             ELSE created_at + ($7::integer * INTERVAL '1 day')
           END
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id, name, public_key, enabled, announcement, latest_version, update_url, auto_expire_days, expires_at, deleted_at, created_at, updated_at`,
        [projectId, name, enabled, announcement, latestVersion, updateUrl, rawDays],
      );
      const row = updated.rows[0];
      if (!row) throw Object.assign(new Error("Project was not found."), { status: 404 });
      await client.query(
        `INSERT INTO auth_logs (key_code, action, success, reason, ip_address, project_id)
         VALUES ($1, 'admin_project_update', TRUE, $2, $3, $4)`,
        [`project:${projectId}`, enabled ? "Project online settings updated" : "Project disabled or update settings changed", ip, projectId],
      );
      return { message: "Project settings saved.", project: row };
    });
    if ("error" in result) return reply({ error: result.error }, 400);
    return reply(result);
  } catch (error) {
    const known = inputError(error);
    if (known) return reply({ error: known.message }, known.status);
    const failure = serverErrorResponse(error);
    return reply({ error: failure.error }, failure.status);
  }
}
