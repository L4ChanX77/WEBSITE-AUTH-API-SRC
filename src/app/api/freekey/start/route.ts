import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
  const { projectKey, fingerprintHash } = await req.json();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const pool = getPool();
  const client = await pool.connect();

  try {
    let settings;
    if (projectKey) {
      const res = await client.query('SELECT * FROM free_key_settings JOIN projects ON free_key_settings.project_id = projects.id WHERE projects.public_key = $1 LIMIT 1', [projectKey]);
      settings = res.rows[0];
    }
    if (!settings) {
      const res = await client.query('SELECT * FROM free_key_settings WHERE project_id IS NULL LIMIT 1');
      settings = res.rows[0];
    }

    if (!settings || !settings.enabled) {
      return NextResponse.json({ error: 'DISABLED', message: 'Free keys are currently disabled.' }, { status: 403 });
    }

    const capRes = await client.query("SELECT COUNT(*) as count FROM free_key_tokens WHERE status = 'claimed' AND created_at > NOW() - INTERVAL '1 day'");
    if (parseInt(capRes.rows[0].count) >= settings.daily_cap) {
      return NextResponse.json({ error: 'DAILY_CAP_REACHED', message: 'Daily limit reached. Try again tomorrow.' }, { status: 429 });
    }

    const pendingRes = await client.query(
      "SELECT COUNT(*) as count FROM free_key_tokens WHERE (fingerprint_hash = $1 OR ip = $2) AND status = 'pending' AND created_at > NOW() - INTERVAL '1 hour'",
      [fingerprintHash, ip]
    );
    if (parseInt(pendingRes.rows[0].count) >= 3) {
      return NextResponse.json({ error: 'RATE_LIMITED', message: 'Too many pending requests. Wait before trying again.' }, { status: 429 });
    }

    const cooldownRes = await client.query(
      "SELECT created_at FROM free_key_tokens WHERE (fingerprint_hash = $1 OR ip = $2) AND status = 'claimed' AND created_at > NOW() - INTERVAL '1 hour' * $3 ORDER BY created_at DESC LIMIT 1",
      [fingerprintHash, ip, settings.cooldown_hours]
    );
    if (cooldownRes.rows.length > 0) {
      const nextAvailable = new Date(new Date(cooldownRes.rows[0].created_at).getTime() + settings.cooldown_hours * 60 * 60 * 1000);
      return NextResponse.json({ error: 'COOLDOWN', message: `Please wait until ${nextAvailable.toLocaleString()} before claiming another key.` }, { status: 429 });
    }

    let vpnFlag = false;
    if (settings.vpn_check_enabled && process.env.IP_INTELLIGENCE_API_URL) {
      // Placeholder for paid IP intelligence API
    }
    if (vpnFlag) {
      return NextResponse.json({ error: 'VPN_DETECTED', message: 'VPN/Proxy usage is not allowed for free keys.' }, { status: 403 });
    }

    const token = crypto.randomBytes(32).toString('base64url');
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://your-domain.com';
    const destination = `${appUrl}/get-key/${projectKey || 'global'}?t=${token}`;
    
    let redirectUrl = destination;
    if (settings.shortlink_template) {
      if (settings.shortlink_template.includes('{destination}')) {
        redirectUrl = settings.shortlink_template.replace('{destination}', encodeURIComponent(destination));
      } else if (process.env.SHORTLINK_API_URL && process.env.SHORTLINK_API_KEY) {
        try {
          const res = await fetch(process.env.SHORTLINK_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.SHORTLINK_API_KEY}` },
            body: JSON.stringify({ url: destination })
          });
          const data = await res.json();
          redirectUrl = data.short_url || data.url || destination;
        } catch (e) { console.error('Shortlink API failed', e); }
      } else {
        redirectUrl = `${settings.shortlink_template}?dest=${encodeURIComponent(destination)}`;
      }
    }

    await client.query(
      `INSERT INTO free_key_tokens (token, project_id, fingerprint_hash, ip, vpn_flag, expires_at)
       VALUES ($1, (SELECT id FROM projects WHERE public_key = $2 LIMIT 1), $3, $4, $5, NOW() + INTERVAL '15 minutes')`,
      [token, projectKey || null, fingerprintHash, ip, vpnFlag]
    );

    return NextResponse.json({ token, redirectUrl });
  } catch (error) {
    console.error('Freekey start error:', error);
    return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 });
  } finally {
    client.release();
  }
}
