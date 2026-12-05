import "server-only";
import { createHmac } from "node:crypto";
import { query } from "@/lib/db";

type BucketRow = { request_count: number | string; window_started_at: string };

export type RateLimitResult = { limited: boolean; retryAfterSeconds: number };

export async function checkRateLimit(
  scope: string,
  identity: string | null,
  maximum: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.DATABASE_URL;
  if (!secret) throw new Error("DATABASE_NOT_CONFIGURED");

  const bucketKey = createHmac("sha256", secret)
    .update(`${scope}\u0000${identity || "unknown"}`)
    .digest("hex");
  const result = await query<BucketRow>(
    `INSERT INTO api_rate_limits (bucket_key, window_started_at, request_count, updated_at)
     VALUES ($1, NOW(), 1, NOW())
     ON CONFLICT (bucket_key) DO UPDATE SET
       window_started_at = CASE
         WHEN api_rate_limits.window_started_at <= NOW() - ($2::integer * INTERVAL '1 second') THEN NOW()
         ELSE api_rate_limits.window_started_at
       END,
       request_count = CASE
         WHEN api_rate_limits.window_started_at <= NOW() - ($2::integer * INTERVAL '1 second') THEN 1
         ELSE api_rate_limits.request_count + 1
       END,
       updated_at = NOW()
     RETURNING request_count, window_started_at`,
    [bucketKey, windowSeconds],
  );

  const bucket = result.rows[0];
  if (!bucket) throw new Error("RATE_LIMIT_BUCKET_UNAVAILABLE");
  const requestCount = Number(bucket.request_count);
  if (requestCount === 1) {
    await query("DELETE FROM api_rate_limits WHERE updated_at < NOW() - INTERVAL '1 day'");
  }
  const resetAt = new Date(bucket.window_started_at).getTime() + windowSeconds * 1000;
  return {
    limited: requestCount > maximum,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)),
  };
}
