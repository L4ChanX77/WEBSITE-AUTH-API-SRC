import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminSession } from '@/lib/auth';
import { getPool } from '@/lib/db';

async function checkOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  return origin && appUrl && origin === appUrl;
}

export async function GET(req: NextRequest) {
  const session = await verifyAdminSession(req);
  if (!session || !await checkOrigin(req)) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const pool = getPool();
  const client = await pool.connect();
  try {
    const settings = await client.query('SELECT * FROM free_key_settings WHERE project_id IS NULL LIMIT 1');
    const tokens = await client.query(`
      SELECT t.token, t.status, t.fingerprint_hash, t.ip, t.created_at, t.expires_at, k.key_code as claimed_key_code
      FROM free_key_tokens t
      LEFT JOIN license_keys k ON t.claimed_key_id = k.id
      ORDER BY t.created_at DESC LIMIT 50
    `);
    const stats = await client.query(`
      SELECT COUNT(*) FILTER (WHERE status = 'claimed' AND created_at > NOW() - INTERVAL '1 day') as today_claimed,
             (SELECT daily_cap FROM free_key_settings WHERE project_id IS NULL LIMIT 1) as daily_cap
      FROM free_key_tokens
    `);

    return NextResponse.json({
      settings: settings.rows[0] || { enabled: false, key_duration_hours: 24, cooldown_hours: 24, daily_cap: 100, vpn_check_enabled: false, shortlink_template: '' },
      tokens: tokens.rows,
      stats: stats.rows[0]
    });
  } finally {
    client.release();
  }
}

export async function PATCH(req: NextRequest) {
  const session = await verifyAdminSession(req);
  if (!session || !await checkOrigin(req)) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = await req.json();
  const pool = getPool();
  const client = await pool.connect();
  try {
    const { enabled, shortlink_template, key_duration_hours, cooldown_hours, daily_cap, vpn_check_enabled } = body;
    const existing = await client.query('SELECT id FROM free_key_settings WHERE project_id IS NULL LIMIT 1');
    
    if (existing.rows.length > 0) {
      await client.query(`
        UPDATE free_key_settings SET enabled = $1, shortlink_template = $2, key_duration_hours = $3, 
        cooldown_hours = $4, daily_cap = $5, vpn_check_enabled = $6, updated_at = NOW() WHERE id = $7
      `, [enabled, shortlink_template, key_duration_hours, cooldown_hours, daily_cap, vpn_check_enabled, existing.rows[0].id]);
    } else {
      await client.query(`
        INSERT INTO free_key_settings (project_id, enabled, shortlink_template, key_duration_hours, cooldown_hours, daily_cap, vpn_check_enabled)
        VALUES (NULL, $1, $2, $3, $4, $5, $6)
      `, [enabled, shortlink_template, key_duration_hours, cooldown_hours, daily_cap, vpn_check_enabled]);
    }
    return NextResponse.json({ success: true });
  } finally {
    client.release();
  }
}
