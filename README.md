# XANOUAR KEYAUTH SQL

A project-aware license and authentication control panel built with Next.js, TypeScript, and PostgreSQL. Manage license keys, project status, HWID bindings, audit activity, and approximate country-level request signals from one responsive red-glass dashboard.

> **Security first:** This repository contains no administrator password, database password, or live session secret. The sample project identifiers and records shown in demo mode are fictional. Choose and store your own secrets in Vercel Environment Variables.

## Screenshots

![Overview dashboard screenshot — add Picture1.png](./Picture1.png)

![Project controls screenshot — add Picture2.png](./Picture2.png)

![License and device management screenshot — add Picture3.png](./Picture3.png)

![Mobile dashboard screenshot — add Picture4.png](./Picture4.png)

![Mobile dashboard screenshot — add Picture5.png](./Picture5.png)

## Features

- English-only responsive administrator UI with a deep crimson palette, iPhone-inspired glass panels, Lucide security/developer icons, restrained 3D depth, and reduced-motion support.
- Password-only administrator sign-in backed by a server-side HMAC session cookie. There is no public signup or shipped/default password.
- Project creation with a unique public project identifier, project-scoped keys, enable/disable controls, a client-facing announcement, a latest-version field, and an optional HTTPS update link.
- License-key generation in batches of 1–100, optional custom keys, project association, expiry or lifetime duration, notes, search, filters, pagination, copy, extend, revoke/reactivate, status changes, HWID reset, and delete.
- Bound-device/HWID inventory, last-seen and IP details, authentication audit logs, and Vercel country-header totals for recent requests.
- A read-only demo mode with clearly fictional sample data. Demo buttons do not write to the database.
- `examples/Auth.h`: a C++17 client example using libcurl and nlohmann/json to verify a license and request project status metadata.
- PostgreSQL migrations designed to add projects and country attribution without deleting existing license or audit records.

The software is free to use. Vercel, Supabase, GitHub, and network providers have their own quotas, terms, and pricing. Free tiers and limits can change; check the current provider terms before deployment.

## How the remote project controls work

Create a project from the dashboard and copy its `XKS_…` project identifier into your client configuration, such as `examples/Auth.h`. This value identifies a project; it is not an administrator credential and is not a secret. Anyone who receives a client binary may be able to extract it. Authorization still depends on the license key and HWID checked by the server.

For each project, the administrator can enable or disable verification, set an announcement, publish a version string, and optionally add an HTTPS update link. Clients can read this metadata from `GET /api/project/status`. A disabled project is also rejected by `POST /api/YourAuth`. These controls do **not** execute arbitrary commands, push code into a mod menu, install updates, or silently download files. The client decides how to display a message and whether to offer an update link. Keep updates user-confirmed and verify downloaded packages independently.

## Repository structure

```text
X77AUTH-FREE/
├── .dockerignore
├── .env.example                    # Placeholder variable names and local setup notes only
├── .gitignore
├── Dockerfile
├── README.md
├── TODO.md
├── app.config.ts                   # Stable project logo URL
├── examples/
│   └── Auth.h                      # C++17 client integration example
├── next-env.d.ts
├── next.config.ts                  # Preview route alias for the branded route manifest
├── package.json
├── package-lock.json
├── plan.md
├── public/
│   ├── xanouar-routes.json         # Branded manifest source; exposed at the Preview manifest URL
│   └── xanouar-dragon.webp         # Supplied brand image, optimized for the web
├── sql/
│   └── schema.sql                  # PostgreSQL schema and repeatable migration
├── src/
    ├── app/
    │   ├── api/
    │   │   ├── YourAuth/route.ts            # Public license verification
    │   │   ├── project/status/route.ts      # Public project status metadata
    │   │   ├── admin/
    │   │   │   ├── devices/route.ts         # Devices and country totals
    │   │   │   ├── keys/route.ts            # License-key administration
    │   │   │   ├── login/route.ts           # Password sign-in
    │   │   │   ├── logout/route.ts          # Session logout
    │   │   │   ├── logs/route.ts            # Audit trail
    │   │   │   ├── projects/route.ts        # Project administration
    │   │   │   └── session/route.ts         # Safe session/configuration status
    │   │   └── health/route.ts              # Health endpoint
    │   ├── globals.css                      # Red glass interface and responsive motion
    │   ├── layout.tsx                       # English document metadata and theme
    │   ├── not-found.tsx                    # Branded 404 page
    │   └── page.tsx                         # Dashboard and sign-in UI
    └── lib/
        ├── auth.ts                          # HMAC session and same-origin checks
        ├── db.ts                            # TLS PostgreSQL pool and transactions
        └── rate-limit.ts                    # Shared database-backed request limits
└── tsconfig.json
```

Generated folders such as `.next/`, `node_modules/`, `.vercel/`, `coverage/`, and `*.tsbuildinfo` are not source deliverables. Add `Picture1.png`–`Picture4.png` only when you have prepared screenshots.

## Requirements

Use Node.js 20 LTS or newer and npm. You also need a PostgreSQL database for live administration. Supabase is one supported managed PostgreSQL option. A Vercel account is used for public Next.js hosting, and GitHub can hold the public source repository.

## Configure Supabase PostgreSQL

This application uses the Node `pg` driver and a server-only `DATABASE_URL`. It does not use Supabase REST, `SUPABASE_URL`, or a browser-side `anon`/`service_role` key.

1. Create a Supabase project and open **Connect** in its dashboard.
2. Copy the connection string for a serverless application. Supabase offers direct and pooler modes; a shared transaction pooler is usually appropriate for short-lived serverless functions. Copy the exact host, username, port, and URI shown for your project rather than guessing them. The transaction pooler commonly uses port `6543`, but use the supplied URI as the source of truth. See the official [PostgreSQL connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres) and [pooling and connection limits guide](https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits).
3. Apply the schema using the Supabase SQL Editor or a trusted migration connection. Run the complete [`sql/schema.sql`](./sql/schema.sql) file. It is designed to be re-run and uses `ALTER TABLE … ADD COLUMN IF NOT EXISTS` to preserve current license rows.
4. Set the copied connection string as `DATABASE_URL` in Vercel. If the database password contains reserved URI characters such as `@`, `#`, or `/`, URL-encode them in the URI.
5. Remote PostgreSQL connections use TLS with certificate verification. Do not set `sslmode=disable` for a remote database. If your database provider requires a private CA certificate, add its PEM contents to `DATABASE_CA_CERT` on the server only.

Supabase's Vercel integration may create variables such as `POSTGRES_URL`; this code reads `DATABASE_URL`, so explicitly configure that exact name with the connection URI you intend to use. See the [Supabase/Vercel integration guide](https://supabase.com/docs/guides/integrations/vercel-marketplace). Shared transaction pooling does not support named prepared statements; this app's `pg` calls omit the optional query `name` property. Supabase documents this behavior in its [prepared-statement guidance](https://supabase.com/kb/troubleshooting/disabling-prepared-statements-qL8lEL).

### Existing database migration behavior

The schema keeps existing license keys and audit records. Existing keys receive a `NULL` `project_id` and remain legacy/global keys. New project-scoped clients must use keys created for the same project; a project-bound key cannot be verified against another project identifier. The country field is populated only for new authentication attempts on Vercel where the trusted `x-vercel-ip-country` header contains a valid two-letter country code. Historical rows are not assigned invented countries.

## Configure Vercel Environment Variables

After importing the repository as a Next.js project, open **Vercel → Project → Settings → Environment Variables**. Add each variable to the environment where it is needed. Use a separate database for preview/testing if you do not want test records in production. Vercel applies changed variables to new deployments, so redeploy after editing values. See [Vercel Environment Variables](https://vercel.com/docs/environment-variables) and [Vercel's Next.js framework guide](https://vercel.com/docs/frameworks/nextjs).

| Variable | Required | Purpose |
| --- | --- | --- |
| `ADMIN_PANEL_PASSWORD` | Yes | The private administrator password **you choose**. Use a strong, unique password from a password manager. There is no default password in the repository. |
| `ADMIN_SESSION_SECRET` | Yes | HMAC-SHA256 session signing secret. Use at least 32 random bytes. Generate one locally with `openssl rand -hex 32`, then paste the generated value into Vercel. |
| `DATABASE_URL` | Yes | PostgreSQL connection URI copied from your database provider's Connect dialog. |
| `DATABASE_CA_CERT` | No | PEM certificate when your provider uses a private certificate authority. |
| `COOKIE_SECURE` | No | Keep the default `true` on Vercel/HTTPS. Set to `false` only for plain-HTTP localhost development. |
| `DEFAULT_KEY_PREFIX` | No | Prefix used when creating random keys; defaults to `XKS`. |

Set `ADMIN_PANEL_PASSWORD` to the password you intend to use when signing in. This README cannot tell you a current password because none is provided or stored in the project. Do not share the value in a public issue, commit it to GitHub, or add it to `Auth.h`. Never prefix server-side secrets with `NEXT_PUBLIC_`.

For each variable, select **Production**, **Preview**, and/or **Development** explicitly. Do not expose production credentials to untrusted preview deployments. Once the schema and variables are ready, trigger a new Vercel deployment and open the deployment URL.

## Run locally

```bash
npm ci
cp .env.example .env.local
```

Fill `.env.local` with local-only values. The file is ignored by Git. For HTTP on `localhost`, set `COOKIE_SECURE=false`. A local PostgreSQL instance may use `sslmode=disable` only on a loopback host; remote connections must use TLS.

```bash
psql "$DATABASE_URL" -f sql/schema.sql
npm run dev
```

Open `http://localhost:3000`. To verify the code and create a production build:

```bash
npm run lint
npm run build
```

If you do not have the database or Vercel secrets configured, use **Explore read-only demo**. Demo values are fictional; buttons cannot write changes.

## API reference

All server responses use JSON. Public APIs are rate-limited and should be called over HTTPS. The `/api/admin/*` routes require the administrator session. Mutation routes additionally require a same-origin request and must never be called from a public client application.

### Verify a project license — `POST /api/YourAuth`

Send JSON containing the public project identifier, license key, and the HWID produced by your client:

```json
{
  "projectKey": "XKS_REPLACE_WITH_PROJECT_KEY",
  "key": "XKS-ABCD-1234-EFGH",
  "hwid": "your-app-device-id"
}
```

Example:

```bash
curl -X POST "https://YOUR-VERCEL-DOMAIN/api/YourAuth" \
  -H "Content-Type: application/json" \
  -d '{"projectKey":"XKS_REPLACE_WITH_PROJECT_KEY","key":"XKS-ABCD-1234-EFGH","hwid":"your-app-device-id"}'
```

A successful response resembles:

```json
{
  "ok": true,
  "valid": true,
  "key": "XKS-ABCD-1234-EFGH",
  "hwid": "your-app-device-id",
  "expiry": "2027-01-04T00:00:00.000Z",
  "reason": "VERIFIED"
}
```

For a lifetime license, `expiry` is `null`. A denial includes a machine-readable `reason` and a user-facing `message`; examples include `INVALID_KEY`, `PROJECT_DISABLED`, `EXPIRED`, `REVOKED`, `BANNED`, `HWID_MISMATCH`, `RATE_LIMITED`, and `DATABASE_NOT_CONFIGURED`. The first successful request binds an unbound license to that HWID inside a PostgreSQL transaction. The current schema allows one bound HWID per key by default.

### Read project status — `GET /api/project/status?projectKey=…`

Example:

```bash
curl "https://YOUR-VERCEL-DOMAIN/api/project/status?projectKey=XKS_REPLACE_WITH_PROJECT_KEY"
```

Response:

```json
{
  "ok": true,
  "project": {
    "enabled": true,
    "message": "Maintenance notice or release message",
    "latestVersion": "2.4.1",
    "updateUrl": "https://example.com/releases/latest"
  }
}
```

The status response is public by design and contains only project status and release metadata. When `enabled` is `false`, stop protected client features and display the server message. If an update link is returned, show it as an optional link for the user to review. Do not automatically download or execute an update.

### Protected administration endpoints

- `GET /api/admin/session` reports whether required server variables exist and whether the current session is authenticated; it never returns secret values.
- `POST /api/admin/login` accepts `{ "password": "your-private-password" }` and sets an HttpOnly session cookie. `POST /api/admin/logout` clears that session.
- `GET /api/admin/projects` lists projects and their license counts. `POST /api/admin/projects` accepts `{ "name": "Project name" }` and returns its unique public project key. `PATCH /api/admin/projects` updates `projectId`, `name`, `enabled`, `announcement`, `latestVersion`, and `updateUrl`.
- `GET /api/admin/keys?search=&status=all&limit=100&page=1` lists keys and project-scoped metrics. Add `projectId=<id>` to filter by project. `POST /api/admin/keys` accepts `projectId`, `count` (1–100), `prefix`, `days` or `lifetime: true`, `note`, and optionally one `customKey`.
- `PATCH /api/admin/keys` accepts `keyCode` and an action: `extend` with `days`, `reset_hwid`, `toggle_status`, `set_status` with `status`, or `delete`.
- `GET /api/admin/devices` returns bound HWIDs and country aggregates. `GET /api/admin/logs?search=&limit=120` returns audit entries.
- `GET /api/health` is an unauthenticated health check for deployment readiness.

## C++ client example (`examples/Auth.h`)

The header uses C++17, [libcurl](https://curl.se/libcurl/), and [nlohmann/json](https://github.com/nlohmann/json). Add those dependencies to your native project and configure the platform's trusted TLS certificate store. Open `examples/Auth.h` and set `kApiBaseUrl` to your Vercel HTTPS origin and `kProjectKey` to the public identifier generated for your project. Do not put the admin password, database URL, or session secret in the header.

```cpp
#include "Auth.h"

void StartProtectedFeature(const std::string& licenseKey,
                          const std::string& deviceId,
                          const std::string& currentVersion) {
  const auto project = xanouar::keyauth::GetProjectStatus();
  if (!project.available || !project.enabled) {
    ShowMessage(project.message.empty() ? "Project is unavailable." : project.message);
    return;
  }
  if (!project.message.empty()) ShowNotice(project.message);

  const auto auth = xanouar::keyauth::VerifyLicense(licenseKey, deviceId);
  if (!auth.valid) {
    ShowMessage(auth.message.empty() ? "License verification failed." : auth.message);
    return;
  }

  if (!project.latestVersion.empty() && project.latestVersion != currentVersion) {
    // Present the URL as an optional, user-confirmed action. Do not execute downloaded files.
    OfferUpdate(project.latestVersion, project.updateUrl);
  }
  EnableProtectedFeature();
}
```

Replace `ShowMessage`, `ShowNotice`, `OfferUpdate`, and `EnableProtectedFeature` with your application's own functions. Generate or obtain the HWID according to your app's platform and privacy requirements. Do not assume a client-provided HWID is tamper-proof; client checks can be modified by a determined user.

### Integration sequence

1. Create a project and copy its public project key from the dashboard into `Auth.h`.
2. Generate license keys with that project selected. A project-bound key must be checked with the matching `projectKey`.
3. Configure the deployed API origin and test status plus verification from your application.
4. In your application, display the announcement returned by the server. If a project is disabled or a license is rejected, stop the gated feature.
5. For releases, publish the version and optional HTTPS link in the dashboard. Let the user confirm any update and verify the downloaded package with your own signing and integrity controls.

## Country and device data

The server records a country code only when it runs on Vercel and the trusted `x-vercel-ip-country` request header contains a valid two-letter code. The dashboard totals authentication requests and distinct license keys observed per country for the last 30 days. These are approximate network signals, not a precise location, GPS coordinates, nationality, or necessarily a unique count of human users. Unknown values remain unknown. Other hosting platforms do not populate this field unless you deliberately adapt the code to a trusted provider-owned header.

Device rows show license keys, bound HWIDs, project names, last-seen times, and IP addresses where present. Treat IP and device identifiers as sensitive operational data. Define an appropriate retention policy before exposing this panel to multiple administrators.

## Security notes

- Administrator authentication uses one server-validated password, constant-time comparison, HMAC-SHA256 signed session tokens, an HttpOnly cookie, same-origin mutation checks, and database-backed rate limits. Sessions expire after 24 hours.
- The example public project identifier is intentionally usable in client code. It is not a secret, API signing key, or replacement for license validation.
- Never expose `ADMIN_PANEL_PASSWORD`, `ADMIN_SESSION_SECRET`, `DATABASE_URL`, or `DATABASE_CA_CERT` to the browser, a mod menu, mobile app, public logs, or GitHub.
- Public verification accepts untrusted client-supplied keys/HWIDs. Apply your own abuse, privacy, and legal review before production use. A license gate is not a guarantee against client modification.
- Country information is collected only from the configured trusted Vercel header; do not trust an arbitrary client-supplied country parameter.
- `updateUrl` is metadata only. This project does not run commands, ship arbitrary scripts, or silently install client updates.

## Free hosting notes

There is no paid license required to use this source code. A no-cost Vercel or Supabase tier may be sufficient for a small demonstration, but availability, quotas, connection limits, region features, and provider terms can change. Database hosting and network traffic are outside this repository, so “free” does not mean unlimited or guaranteed free forever.

## Official setup references

- [Supabase PostgreSQL connections](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [Supabase pooling and limits](https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits)
- [Supabase integration with Vercel](https://supabase.com/docs/guides/integrations/vercel-marketplace)
- [Supabase prepared-statement guidance](https://supabase.com/kb/troubleshooting/disabling-prepared-statements-qL8lEL)
- [Vercel Environment Variables](https://vercel.com/docs/environment-variables)
- [Vercel Next.js deployment](https://vercel.com/docs/frameworks/nextjs)
