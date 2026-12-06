# XANOUAR KeyAuth SQL — Changelog & Update Summary

## Version 2.1.0 — Free Key Gate + Glassmorphism Redesign

### 🎨 Visual Redesign (Glassmorphism Theme)
- **Color palette**: Replaced the dark-red theme with a near-black base (`#0a0a0c`) and a single electric cyan accent (`#06b6d4` / `#22d3ee`).
- **Glass surfaces**: All panels, cards, and the login gate now use `backdrop-filter: blur(18px)` with a thin 1px white-opacity border and a subtle top-edge highlight.
- **3D & motion preserved**: `perspective` on `login-card`, `metric-card` hover tilt, `auth-orbit` rings, `visual-core` floating animation, and `orbit-spin` on the setup section — all retained from the original design.
- **Reduced-motion**: `@media (prefers-reduced-motion: reduce)` is preserved — all animations collapse to zero duration when the user requests it.
- **Typography**: Manrope + DM Mono kept; heavier weights on headings for readability against glass panels.
- **Mobile menu fixed**: Sidebar is `sticky` on desktop and `fixed + translateX(-105%)` on mobile (≤680px), opened only by the hamburger button. The `nav-backdrop` overlay closes it on tap.

### 🔑 New Feature: Free Key Shortlink Gate
A public, server-authoritative flow that lets visitors claim a temporary license key after completing a shortlink.

#### New Database Tables (`sql/schema.sql`)
- **`free_key_settings`**: Global (or per-project) configuration — enabled flag, shortlink template, key duration, cooldown, daily cap, VPN check toggle. Uses a functional unique index on `COALESCE(project_id, -1)` to correctly handle the global row.
- **`free_key_tokens`**: Ephemeral state machine — stores the opaque token, fingerprint hash, IP, completion flag, and a FK to the claimed key. Indexed on `(fingerprint_hash, ip, created_at)` and `(status, created_at)`.
- **Trigger**: `trg_free_key_settings_updated_at` auto-updates `updated_at` on every edit.

#### New Public Endpoints
- **`POST /api/freekey/start`** — Validates daily cap, cooldown, pending-rate-limit, and optional VPN flag. Generates a 32-byte base64url token, stores a `pending` row, and returns the shortlink redirect URL.
- **`GET /api/freekey/status?token=…`** — Idempotent, refresh-safe poll. Uses an explicit `BEGIN` / `COMMIT` / `ROLLBACK` transaction with `SELECT … FOR UPDATE` so a double-click or double-tab can never mint two keys from one token.
- **`POST /api/freekey/webhook`** — Accepts server-to-server postbacks from shortlink providers. Requires `SHORTLINK_WEBHOOK_SECRET` via `x-webhook-secret` header or `?secret=` query param, verified with `crypto.timingSafeEqual`.
- **`GET /get-key/[projectKey]`** — Public landing page with canvas-based SHA-256 browser fingerprint, localStorage-backed token recovery (refresh-safe), and a state-driven UI: `idle → redirecting → pending → claimed → expired → error`.

#### New Admin Endpoints
- **`GET /api/admin/freekeys`** — Returns current settings, last 50 tokens, and today's claimed-vs-cap counter. Protected by `isAdminRequest` + origin check.
- **`PATCH /api/admin/freekeys`** — Upserts the global settings row. Protected by `isAdminMutationRequest` (session + same-origin CSRF guard).

### 🛡️ Security Hardening
- **Webhook spoofing fixed**: `/api/freekey/webhook` now rejects any request that does not carry the matching `SHORTLINK_WEBHOOK_SECRET` via `timingSafeEqual` — prevents a visitor from self-completing their own token.
- **Race condition fixed**: `/api/freekey/status` wraps the `FOR UPDATE` lock + key INSERT + token UPDATE in a single explicit transaction, preventing double-mint under concurrent requests.
- **NULL-unique constraint fixed**: `free_key_settings` uses `CREATE UNIQUE INDEX … (COALESCE(project_id, -1))` instead of a naive `UNIQUE(project_id)` which would allow duplicate global rows.
- **Key entropy increased**: Free keys use 8 random bytes (64 bits) instead of 4, with a retry on `23505` unique-violation.
- **Pending-rate-limit**: `/api/freekey/start` caps uncompleted tokens per fingerprint/IP at 3 per hour to prevent table spam.
- **Admin CSRF parity**: New admin routes use the same `isAdminRequest` / `isAdminMutationRequest` helpers from `@/lib/auth` as the existing routes — no custom session verification.

### 🧭 New Admin Tab: "Free Keys"
Added as a full peer of Projects / Keys / Devices / Activity / Trash / Setup:
- **Gate Settings card**: Enable/disable kill switch, VPN toggle, shortlink template, duration, cooldown, daily cap.
- **Circuit breaker card**: Live meter showing today's issued keys vs the daily cap.
- **Live claim tokens table**: Status pill (pending/claimed/expired), truncated fingerprint hash, IP, issued key code, created/expired timestamps.
- **Known limitations notice**: Documents the fingerprint + VPN deterrent model.

### 📦 New Environment Variables
| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public origin for `/get-key` callback destinations |
| `SHORTLINK_WEBHOOK_SECRET` | Shared secret for `/api/freekey/webhook` postbacks |
| `SHORTLINK_API_URL` + `SHORTLINK_API_KEY` | Optional dynamic shortlink creation |
| `IP_INTELLIGENCE_API_URL` | Optional paid VPN/proxy lookup endpoint |

### 📱 Public Page: `/get-key/[projectKey]`
- Self-hosted canvas fingerprint (SHA-256 of userAgent + language + screen + timezone + canvas pixels).
- Token stored in `localStorage` keyed by project — survives page refresh and shortlink round-trip.
- Never exposes the issued key in the URL (delivered only via POST response body).
- Copy-to-clipboard button, expiry display, and cooldown notice on claim.

### 📝 Documentation
- `README.md` extended with a new **"Free Key Gate (Shortlink System)"** section covering tables, endpoints, env vars, and known limitations.
- `sql/schema.sql` remains fully re-runnable (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`).
- Cleanup query documented: `DELETE FROM free_key_tokens WHERE expires_at < NOW() - INTERVAL '7 days';`

### ✅ Backward Compatibility
- Existing `/api/YourAuth`, `/api/project/status`, `/api/admin/*`, and the Android client in `examples-On-game-src/` are **unchanged**.
- Existing "Create Key" admin flow and its required project selection are **untouched**.
- All existing CSS classes (`glass-panel`, `project-card`, `metric-card`, `auth-layout`, etc.) are preserved — only color variables changed.
- Build passes `npm run lint` and `npm run build` on Next.js 15.5.29.

### 🗂️ Files Modified / Added
| Path | Action |
| --- | --- |
| `sql/schema.sql` | Extended with `free_key_settings`, `free_key_tokens`, indexes, trigger |
| `src/app/globals.css` | Recolored to cyan/black; new classes `freekey-toggle-row`, `freekey-meter`, `freekey-status` |
| `src/app/page.tsx` | Added `freekeys` section, types, state, handlers; preserved all existing sections |
| `src/app/api/freekey/start/route.ts` | **New** |
| `src/app/api/freekey/status/route.ts` | **New** |
| `src/app/api/freekey/webhook/route.ts` | **New** |
| `src/app/api/admin/freekeys/route.ts` | **New** |
| `src/app/get-key/[projectKey]/page.tsx` | **New** |
| `README.md` | Extended with Free Key Gate section + env var table |

### 🧪 Known Limitations (carried forward)
- Browser fingerprinting is a deterrent, not a hard identity guarantee. Incognito / different browser / cleared cache produces a new fingerprint.
- VPN detection reduces casual abuse but does not stop a motivated attacker rotating residential proxies.
- The shortlink completion signal is only as reliable as the provider's webhook — without a webhook, the server can only infer completion from the user returning to `/get-key`.
- Destructive SQL (cleanup query) permanently deletes data — take a backup first.

---

**Maintainer**: L4ChanX77 · **Website**: anwarmods.dynv6.net · **Telegram**: @XANOUAR
