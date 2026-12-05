import "server-only";
import { query } from "@/lib/db";

type LockCache = { locked: boolean; reason: string; at: number };
let cache: LockCache | null = null;
const CACHE_MS = 10_000;

export async function getPanelLock(): Promise<{ locked: boolean; reason: string }> {
  if (cache && Date.now() - cache.at < CACHE_MS) return { locked: cache.locked, reason: cache.reason };
  try {
    const result = await query<{ locked: boolean; lock_reason: string }>(
      "SELECT locked, lock_reason FROM panel_settings WHERE id = 1",
    );
    const row = result.rows[0] ?? { locked: false, lock_reason: "" };
    cache = { locked: row.locked, reason: row.lock_reason, at: Date.now() };
    return { locked: cache.locked, reason: cache.reason };
  } catch {
    return { locked: false, reason: "" };
  }
}

export function clearPanelLockCache(): void {
  cache = null;
}
