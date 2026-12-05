// ... inside the try block, after fetching settings
const pendingRes = await client.query(
    "SELECT COUNT(*) as count FROM free_key_tokens WHERE (fingerprint_hash = $1 OR ip = $2) AND status = 'pending' AND created_at > NOW() - INTERVAL '1 hour'",
    [fingerprintHash, ip]
);
if (parseInt(pendingRes.rows[0].count) >= 3) {
    return NextResponse.json({ error: 'RATE_LIMITED', message: 'Too many pending requests. Wait before trying again.' }, { status: 429 });
}
// ... proceed to token generation
