import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import crypto from 'crypto';

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token');
    if (!token) return NextResponse.json({ error: 'MISSING_TOKEN' }, { status: 400 });

    const pool = getPool();
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        
        const res = await client.query("SELECT * FROM free_key_tokens WHERE token = $1 FOR UPDATE", [token]);
        const row = res.rows[0];

        if (!row || new Date(row.expires_at) < new Date()) {
            if (row) await client.query("UPDATE free_key_tokens SET status = 'expired' WHERE token = $1", [token]);
            await client.query('COMMIT');
            return NextResponse.json({ status: 'expired' });
        }

        if (row.status === 'claimed') {
            const keyRes = await client.query("SELECT key_code, expires_at FROM license_keys WHERE id = $1", [row.claimed_key_id]);
            await client.query('COMMIT');
            return NextResponse.json({ status: 'claimed', key: keyRes.rows[0].key_code, expiry: keyRes.rows[0].expires_at });
        }

        if (row.status === 'pending' && row.completed) {
            const keyPrefix = process.env.DEFAULT_KEY_PREFIX || 'XKS';
            // Upgraded to 8 bytes (64 bits) for collision resistance
            const keyCode = `${keyPrefix}-FREE-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
            
            const settingsRes = await client.query(
                "SELECT key_duration_hours FROM free_key_settings WHERE project_id = $1 OR project_id IS NULL ORDER BY project_id DESC NULLS LAST LIMIT 1", 
                [row.project_id]
            );
            const hours = settingsRes.rows[0]?.key_duration_hours || 24;
            const expiry = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

            try {
                const keyInsert = await client.query(
                    `INSERT INTO license_keys (key_code, project_id, status, expires_at, note)
                     VALUES ($1, $2, 'active', $3, 'Free key claimed via shortlink')
                     RETURNING id, key_code, expires_at`,
                    [keyCode, row.project_id, expiry]
                );
                const newKey = keyInsert.rows[0];

                await client.query("UPDATE free_key_tokens SET status = 'claimed', claimed_key_id = $1 WHERE token = $2", [newKey.id, token]);
                await client.query('COMMIT');
                return NextResponse.json({ status: 'claimed', key: newKey.key_code, expiry: newKey.expires_at });
            } catch (dbError: any) {
                await client.query('ROLLBACK');
                if (dbError.code === '23505') { // Unique violation
                    return NextResponse.json({ error: 'KEY_COLLISION_RETRY' }, { status: 409 });
                }
                throw dbError;
            }
        }

        await client.query('COMMIT');
        return NextResponse.json({ status: 'pending' });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Freekey status error:', error);
        return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 });
    } finally {
        client.release();
    }
}
