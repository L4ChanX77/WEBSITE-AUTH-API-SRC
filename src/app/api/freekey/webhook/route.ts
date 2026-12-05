import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
    const secret = req.headers.get('x-webhook-secret') || new URL(req.url).searchParams.get('secret');
    
    if (!secret || !process.env.SHORTLINK_WEBHOOK_SECRET) {
        return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    if (!crypto.timingSafeEqual(Buffer.from(secret), Buffer.from(process.env.SHORTLINK_WEBHOOK_SECRET))) {
        return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const token = new URL(req.url).searchParams.get('token') || body.token || body.destination?.split('t=')[1];

    if (!token) return NextResponse.json({ error: 'MISSING_TOKEN' }, { status: 400 });

    const pool = getPool();
    const client = await pool.connect();
    try {
        await client.query("UPDATE free_key_tokens SET completed = true WHERE token = $1 AND status = 'pending'", [token]);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Webhook error:', error);
        return NextResponse.json({ error: 'INTERNAL_ERROR' }, { status: 500 });
    } finally {
        client.release();
    }
}
