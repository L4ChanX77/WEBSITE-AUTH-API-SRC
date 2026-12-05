import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

export const SESSION_COOKIE = "xanouar_admin_session";
const SESSION_SECONDS = 60 * 60 * 24;

type SessionPayload = { role: "admin"; exp: number };

export function isServerConfigured(): boolean {
  return Boolean(
    process.env.ADMIN_PANEL_PASSWORD &&
    process.env.ADMIN_SESSION_SECRET &&
    process.env.DATABASE_URL,
  );
}

export function passwordMatches(candidate: string): boolean {
  const expected = process.env.ADMIN_PANEL_PASSWORD ?? "";
  const inputBytes = Buffer.from(candidate, "utf8");
  const expectedBytes = Buffer.from(expected, "utf8");
  return expectedBytes.length > 0 && inputBytes.length === expectedBytes.length &&
    timingSafeEqual(inputBytes, expectedBytes);
}

function signature(payload: string): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("ADMIN_SESSION_SECRET must contain at least 32 bytes.");
  }
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function createSessionToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_SECONDS * 1000;
  const payload = Buffer.from(JSON.stringify({ role: "admin", exp: expiresAt } satisfies SessionPayload))
    .toString("base64url");
  return { token: `${payload}.${signature(payload)}`, expiresAt };
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token || token.length > 2048) return false;
  const [payload, supplied, extra] = token.split(".");
  if (!payload || !supplied || extra !== undefined) return false;
  let expected: string;
  try {
    expected = signature(payload);
  } catch {
    return false;
  }
  const a = Buffer.from(supplied, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<SessionPayload>;
    return data.role === "admin" && typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}

export function isAdminRequest(request: NextRequest): boolean {
  return verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
}

export function isSameOriginMutation(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = (forwardedHost || request.headers.get("host") || "").toLowerCase();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = forwardedProto ? `${forwardedProto.replace(/:$/, "")}:` : request.nextUrl.protocol;
  if (!origin || !host || !["https:", "http:"].includes(protocol)) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host.toLowerCase() === host && parsed.protocol === protocol;
  } catch {
    return false;
  }
}

export function isAdminMutationRequest(request: NextRequest): boolean {
  return isAdminRequest(request) && isSameOriginMutation(request);
}

export function setSessionCookie(response: NextResponse, token: string): void {
  const secure = process.env.COOKIE_SECURE !== "false";
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  const secure = process.env.COOKIE_SECURE !== "false";
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}
