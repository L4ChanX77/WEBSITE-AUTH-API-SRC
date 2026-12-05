# XANOUAR KEYAUTH SQL — Implementation Plan

## Product, visual design, and brand

**Design movement:** a crimson command console layered with iPhone-inspired smoked glass and restrained industrial 3D. **Core principles:** security-first clarity; visible system state; dense data without visual noise; every remote action remains explicit. **Color philosophy:** near-black plum grounds the interface, while a focused signal red marks authority, errors, and active controls; muted rose text preserves long-session legibility and green is reserved for healthy/online state. **Layout paradigm:** fixed, collapsible workspace navigation with a broad, asymmetrical content canvas; summary signals lead into project and activity surfaces, while dense records use horizontal-scroll tables on small screens. **Signature elements:** a red-lit dragon emblem, thin orbital rings behind the login hero, and inset glass cards with a fine crimson edge.

**Interaction and animation:** small lift/tilt and parallax-like depth on large-screen cards, staggered country bars, low-amplitude status pulses, and explicit pressed/disabled states. Avoid motion that delays data access. `prefers-reduced-motion` disables transitions, transforms, and loops; mobile layouts keep the same controls without hover dependencies. **Typography:** Manrope for interface hierarchy and DM Mono for keys, API paths, and system labels, with system sans/mono fallbacks. **Brand essence:** private command center for project owners who need secure license operations and visible release controls; personality: precise, vigilant, controlled. **Brand voice:** concise technical language; examples: “Control the access layer.” and “Project disabled for client verification.” **Wordmark and logo:** use the user's supplied dragon art inside a compact rounded glass tile, paired with a custom two-tone XANOUAR / KEYAUTH wordmark; do not substitute generated art. **Signature brand color:** signal crimson `#ED2946`.

## Implementation architecture

- Product name is **XANOUAR KEYAUTH SQL**. The full interface and README are English-only. Use the supplied logo in the login, sidebar, favicon metadata, and project branding; keep Telegram `https://t.me/XANOUAR` and `https://anwarmods.dynv6.net` below the login button.
- Preserve Next.js App Router, TypeScript, server-only PostgreSQL access, HMAC administrator sessions, same-origin mutation checks, and database-backed rate limiting. Keep the read-only demo visibly synthetic.
- Extend PostgreSQL idempotently with a project registry/public identifier and project-scoped keys/logs, plus an optional country code; do not delete legacy keys or audit rows. Keep `sql/schema.sql` as the canonical migration.
- Provide protected admin APIs to create/update/list projects and manage project-scoped license keys; expose only public project enabled state, announcement, version, and HTTPS update URL through the client status API. Disabled projects must reject verification. Do not execute remote commands or install downloaded updates.
- Record a country code only from Vercel's deployment-owned request header. Show approximate request totals, devices, HWIDs, IP/last-seen data, and activity without inventing geography when the header is absent.
- Include `examples/Auth.h`, a C++17 libcurl/JSON example that checks project status and verifies key+HWID. Clearly label the embedded project identifier as public and extractable, not a credential.
- Keep `ADMIN_PANEL_PASSWORD`, `ADMIN_SESSION_SECRET`, `DATABASE_URL`, and any CA material server-only in Vercel Environment Variables. Never ship a password or live secret.
- Replace `README.md` with an English guide for GitHub, Vercel, Supabase, APIs, client integration, project tree, free-tier limits, and four future screenshot filenames (`Picture1.png`–`Picture4.png`).

## Project structure

- `src/app/page.tsx` owns the client dashboard and login experience; `src/app/globals.css` owns visual tokens, glass surfaces, responsiveness, and reduced-motion behavior; `src/app/layout.tsx` owns English metadata.
- `src/app/api/admin/` contains session-protected login, logout, keys, projects, devices, logs, and session-status routes. `src/app/api/YourAuth/` is public key verification. `src/app/api/project/status/` returns safe public project metadata.
- `src/lib/auth.ts`, `db.ts`, and `rate-limit.ts` keep session, TLS pool/transactions, and abuse limits server-only. `sql/schema.sql` is the repeatable database contract. `examples/Auth.h` shows the external client integration.
- `public/` contains browser-safe routes metadata and the optimized supplied brand mark. Root documentation and environment examples describe setup without credentials.

## Delivery target

Update the existing `X77AUTH-FREE` delivery folder and ZIP, exclude local secrets/dependencies/build output, run TypeScript/build and HTTP checks, and push the intended checkpoint to `origin/main` while keeping publication disabled.
