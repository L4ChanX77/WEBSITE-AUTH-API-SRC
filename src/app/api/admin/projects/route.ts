import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminMutationRequest, isAdminRequest } from "@/lib/auth";
import { getRequestIp, query, serverErrorResponse, withTransaction } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ProjectRow = {
  id: string; name: string; public_key: string; enabled: boolean; announcement: string;
  latest_version: string; update_url: string; created_at: string; updated_at: string; license_count?: string;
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

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return reply({ error: "Admin session required." }, 401);
  try {
    const result = await query<ProjectRow>(
      `SELECT p.id, p.name, p.public_key, p.enabled, p.announcement, p.latest_version, p.update_url, p.created_at, p.updated_at,
        COUNT(l.id)::text AS license_count
       FROM projects p LEFT JOIN license_keys l ON l.project_id = p.id
       GROUP BY p.id ORDER BY p.created_at DESC LIMIT 200`,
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
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return reply({ error: "Invalid JSON body." }, 400); }
  const name = String(body.name ?? "").trim();
  if (!name || name.length > 120) return reply({ error: "Project name must contain 1–120 characters." }, 400);
  const ip = getRequestIp(request.headers.get("x-forwarded-for"), request.headers.get("x-real-ip"));
  const publicKey = `XKS_${randomBytes(18).toString("base64url")}`;
  try {
    const project = await withTransaction(async (client) => {
      const created = await client.query<ProjectRow>(
        `INSERT INTO projects (name, public_key, enabled, announcement, latest_version, update_url)
         VALUES ($1, $2, TRUE, 'Project is online.', '1.0.0', '')
         RETURNING id, name, public_key, enabled, announcement, latest_version, update_url, created_at, updated_at`,
        [name, publicKey],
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

function normalizeVersion(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/[\uFF10-\uFF19]/g, (d) => String(d.charCodeAt(0) - 0xFF10))
    .replace(/[\u066B\u066C]/g, ".")
    .trim();
}

export async function PATCH(request: NextRequest) {
  if (!isAdminRequest(request)) return reply({ error: "Admin session required." }, 401);
  if (!isAdminMutationRequest(request)) return reply({ error: "Same-origin request required." }, 403);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return reply({ error: "Invalid JSON body." }, 400); }
  const projectId = Number(body.projectId);
  if (!Number.isSafeInteger(projectId) || projectId < 1) return reply({ error: "A valid project ID is required." }, 400);
  const name = String(body.name ?? "").trim();
  const announcement = String(body.announcement ?? "").trim();
  const latestVersion = normalizeVersion(String(body.latestVersion ?? body.latest_version ?? ""));
  const updateUrl = String(body.updateUrl ?? body.update_url ?? "").trim();
  const enabled = body.enabled;
  if (!name || name.length > 120) return reply({ error: "Project name must contain 1–120 characters." }, 400);
  if (typeof enabled !== "boolean") return reply({ error: "Project enabled state must be boolean." }, 400);
  if (announcement.length > 500) return reply({ error: "Announcement is limited to 500 characters." }, 400);
  if (!latestVersion || !/^[A-Za-z0-9][A-Za-z0-9._+-]{0,49}$/.test(latestVersion)) return reply({ error: "Version must be 1–50 letters, numbers, dots, plus signs, or hyphens." }, 400);
  if (updateUrl) {
    try {
      const parsed = new URL(updateUrl);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("bad url");
    } catch { return reply({ error: "Update URL must be a valid HTTPS link." }, 400); }
  }
  const ip = getRequestIp(request.headers.get("x-forwarded-for"), request.headers.get("x-real-ip"));
  try {
    const project = await withTransaction(async (client) => {
      const updated = await client.query<ProjectRow>(
        `UPDATE projects SET name = $2, enabled = $3, announcement = $4, latest_version = $5, update_url = $6
         WHERE id = $1
         RETURNING id, name, public_key, enabled, announcement, latest_version, update_url, created_at, updated_at`,
        [projectId, name, enabled, announcement, latestVersion, updateUrl],
      );
      const row = updated.rows[0];
      if (!row) throw Object.assign(new Error("Project was not found."), { status: 404 });
      await client.query(
        `INSERT INTO auth_logs (key_code, action, success, reason, ip_address, project_id)
         VALUES ($1, 'admin_project_update', TRUE, $2, $3, $4)`,
        [`project:${projectId}`, enabled ? "Project online settings updated" : "Project disabled or update settings changed", ip, projectId],
      );
      return row;
    });
    return reply({ project });
  } catch (error) {
    const known = inputError(error);
    if (known) return reply({ error: known.message }, known.status);
    const failure = serverErrorResponse(error);
    return reply({ error: failure.error }, failure.status);
  }
}
