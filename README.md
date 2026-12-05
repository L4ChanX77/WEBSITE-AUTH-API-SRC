# XANOUAR KeyAuth SQL

**A project-aware license verification and administration panel built with Next.js, TypeScript, and PostgreSQL.**

Manage license keys, control project status, inspect device bindings (HWID), review authentication audit logs, and monitor approximate country-level request signals — all from one responsive dashboard.

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-336791?logo=postgresql&logoColor=white)](https://supabase.com/)
[![Deploy](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel)](https://vercel.com/)
[![License](https://img.shields.io/badge/License-Free%20to%20use-success)](#license)

<p align="center">
  <a href="https://anwarmods.dynv6.net">
    <img src="https://img.shields.io/badge/%F0%9F%8C%90%20Visit%20Website-anwarmods.dynv6.net-8B0000?style=for-the-badge" alt="Visit anwarmods.dynv6.net" />
  </a>
</p>

> [!WARNING]
> **Security first.** This repository contains no administrator password, database credential, or session secret. All sample keys, project identifiers, and records are fictional. Store your own secrets exclusively in environment variables (for example, Vercel Environment Variables) and never commit them.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Repository Structure](#repository-structure)
- [Requirements](#requirements)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Database Setup](#database-setup)
- [Deployment](#deployment)
- [API Reference](#api-reference)
- [Client Integration (C++)](#client-integration-c)
- [Security Model](#security-model)
- [Troubleshooting](#troubleshooting)
- [Useful SQL Queries](#useful-sql-queries)
- [Resources](#resources)
- [License](#license)

---

## Overview

XANOUAR KeyAuth SQL provides two cooperating parts:

1. **A public verification API** that client applications call to validate a license key against a project, bind it to a device identifier, and read project status metadata.
2. **An administrator dashboard** protected by KeyAuth license sign-in, used to create projects, generate and manage license keys, and review devices and audit logs.

The design goal is a small, auditable codebase with no static admin password, no public signup, and no client-side secrets.

---

## Features

### Administration dashboard
- Responsive, English-only interface with a glass-style dark-red theme, icon set, and reduced-motion support.
- Sign-in through KeyAuth API 1.3 with a server-side HMAC-signed session cookie (24-hour lifetime).
- Demo mode (`Explore read-only demo`) with fictional data; demo actions never write to the database.

### Projects
- Create projects with a unique public project identifier (`XKS_…`).
- Enable or disable a project, set a client-facing announcement, publish a latest-version string, and optionally attach an HTTPS update link.

### License keys
- Batch generation (1–100 keys per request), optional custom keys, and project association.
- Expiry by days or lifetime, notes, search, status and project filters, and pagination.
- Actions: copy, extend, revoke / reactivate, set status, reset HWID, and delete.

### Devices and audit
- Inventory of bound HWIDs with project, last-seen time, and IP address where available.
- Authentication audit log with search and limits.
- Approximate country totals for the last 30 days, derived from a trusted Vercel header.

### Database
- PostgreSQL schema designed to be re-runnable (`ADD COLUMN IF NOT EXISTS`).
- Migrations preserve existing license and audit records.

### Client example
- `examples/Auth.h`: a C++17 example using libcurl and nlohmann/json to read project status and verify a license.

---

## Architecture

```
┌──────────────────┐      HTTPS       ┌─────────────────────────────┐      TLS       ┌──────────────────┐
│  Client app      │ ───────────────▶ │  Next.js API (Vercel)       │ ─────────────▶ │  PostgreSQL      │
│  (Auth.h / any)  │  /api/YourAuth   │  verification & rate limits │   pg driver    │  (Supabase)      │
└──────────────────┘  /api/project/…  └──────────────▲──────────────┘                └──────────────────┘
                                                      │
┌──────────────────┐      HTTPS       ┌──────────────┴──────────────┐      HTTPS
│  Administrator   │ ───────────────▶ │  /api/admin/* (session)     │ ─────────────▶ KeyAuth API 1.3
│  browser         │  HttpOnly cookie │  HMAC session + same-origin │   license login
└──────────────────┘                  └─────────────────────────────┘
```

---

## Repository Structure

```
WEBSITE-AUTH-API-SRC/
├── examples/
│   └── Auth.h                       # C++17 client integration example
├── public/
│   ├── xanouar-dragon.webp          # Brand image (optimized)
│   └── xanouar-routes.json          # Branded route manifest
├── sql/
│   └── schema.sql                   # PostgreSQL schema (re-runnable migration)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── YourAuth/route.ts            # Public license verification
│   │   │   ├── project/status/route.ts      # Public project status
│   │   │   ├── health/route.ts              # Health check
│   │   │   └── admin/
│   │   │       ├── devices/route.ts         # Devices and country totals
│   │   │       ├── keys/route.ts            # License-key administration
│   │   │       ├── login/route.ts           # KeyAuth sign-in
│   │   │       ├── logout/route.ts          # Session logout
│   │   │       ├── logs/route.ts            # Audit trail
│   │   │       ├── projects/route.ts        # Project administration
│   │   │       └── session/route.ts         # Safe session status
│   │   ├── globals.css                      # Theme and responsive styles
│   │   ├── layout.tsx                       # Metadata and theme
│   │   ├── not-found.tsx                    # 404 page
│   │   └── page.tsx                         # Dashboard and sign-in UI
│   └── lib/
│       ├── auth.ts                          # KeyAuth verification, HMAC session, origin checks
│       ├── db.ts                            # TLS PostgreSQL pool and transactions
│       └── rate-limit.ts                    # Database-backed rate limiting
├── .env.example                     # Variable names and placeholders only
├── app.config.ts                    # Public configuration
├── next.config.ts                   # Route alias configuration
├── package.json
├── package-lock.json
└── tsconfig.json
```

Generated folders (`.next/`, `node_modules/`, `.vercel/`, `coverage/`, `*.tsbuildinfo`) are not source deliverables and should stay out of version control.

---

## Requirements

| Component | Version / Notes |
|---|---|
| Node.js | 20 LTS or newer |
| npm | Bundled with Node.js |
| PostgreSQL | Supabase recommended for managed hosting |
| Vercel | Public Next.js hosting |
| KeyAuth | Account and application for administrator sign-in |

---

## Quick Start

```bash
# 1. Install dependencies
npm ci

# 2. Create a local environment file (never commit it)
cp .env.example .env.local

# 3. Fill .env.local with local-only values (see Configuration)

# 4. Apply the database schema to your database
psql "$DATABASE_URL" -f sql/schema.sql

# 5. Start the development server
npm run dev
```

Open `http://localhost:3000`.

For local HTTP development, set `COOKIE_SECURE=false`. A local PostgreSQL instance may use `sslmode=disable` **only** on a loopback host; any remote database must use TLS.

To verify the build:

```bash
npm run lint
npm run build
```

> If you do not yet have a database or KeyAuth configuration, use **Explore read-only demo** on the sign-in screen.

---

## Configuration

### 1. KeyAuth application (administrator sign-in)

This project uses KeyAuth API 1.3 to verify administrator license keys. There is no static admin password.

1. Create an account at [keyauth.cc](https://keyauth.cc) and sign in.
2. Select **Create Application** and enter an application name (for example, `My Control Panel`).
3. Note the following from **Application Credentials**:
   - **Application Name** — exact name you chose (case-sensitive)
   - **Owner ID** — your owner identification code
   - **Application Version** — for example `1.0`
4. Go to **Licenses**, create a license with the desired duration, and copy the generated key.
5. Treat that license key as a credential: anyone holding it can sign in to the panel. To revoke access, delete or ban the license in KeyAuth.

**Sign-in flow:**

| Step | Request | Purpose |
|---|---|---|
| 1. Initialize | `GET https://keyauth.win/api/1.3/?type=init&ver=1.0&name=…&ownerid=…` | Returns a `sessionid` if the application exists and is active |
| 2. License login | `GET https://keyauth.win/api/1.3/?type=license&key=…&sessionid=…&name=…&ownerid=…&hwid=…` | Validates and binds the license to the fixed admin HWID |

The server uses a fixed admin HWID (`XANOUAR-ADMIN-PANEL-01` by default). If a license was previously bound to another device, reset it in KeyAuth: **Licenses → License → Reset HWID**.

> **HWID length:** KeyAuth requires HWIDs of at least 20 characters. If you override `KEYAUTH_ADMIN_HWID`, make sure it meets this requirement.

### 2. Environment variables

Add these in **Vercel → Project → Settings → Environment Variables**, selecting the correct environment (Production, Preview, and/or Development) for each. Redeploy after any change.

| Variable | Required | Description | Example |
|---|---|---|---|
| `KEYAUTH_NAME` | Yes | KeyAuth application name (exact match) | `My Control Panel` |
| `KEYAUTH_OWNERID` | Yes | KeyAuth owner ID | `aBcDeFgHiJ` |
| `KEYAUTH_APP_VERSION` | Yes | Application version sent at init | `1.0` |
| `KEYAUTH_BASE_URL` | Yes | KeyAuth API 1.3 endpoint | `https://keyauth.win/api/1.3/` |
| `KEYAUTH_ADMIN_HWID` | No | Fixed admin HWID (minimum 20 characters) | `XANOUAR-ADMIN-PANEL-01` |
| `ADMIN_SESSION_SECRET` | Yes | HMAC-SHA256 signing secret, at least 32 random bytes | Generate with `openssl rand -hex 32` |
| `DATABASE_URL` | Yes | PostgreSQL URI (Transaction pooler for Vercel) | `postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres` |
| `DATABASE_CA_CERT` | No | PEM certificate for providers using a private CA | `-----BEGIN CERTIFICATE-----…` |
| `COOKIE_SECURE` | No | Keep `true` on HTTPS. Set `false` only for plain-HTTP localhost | `true` |
| `DEFAULT_KEY_PREFIX` | No | Prefix for generated keys | `XKS` |

> **Do not add** `ADMIN_PANEL_PASSWORD`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, or `SUPABASE_JWKS_URL`. This application does not use them.

Never prefix server-side secrets with `NEXT_PUBLIC_`. Never expose `KEYAUTH_NAME`, `KEYAUTH_OWNERID`, `ADMIN_SESSION_SECRET`, `DATABASE_URL`, or `DATABASE_CA_CERT` to the browser, a client application, public logs, or GitHub.

---

## Database Setup

This application connects with the Node `pg` driver using a server-only `DATABASE_URL`. It does not use the Supabase REST API or any browser-side key.

1. Create a project at [supabase.com](https://supabase.com).
2. Open **Connect** and copy the connection string for a serverless application. Use the exact host, username, port, and URI shown in your dashboard.
3. Apply `sql/schema.sql` completely using the Supabase SQL Editor or a trusted migration connection. The file is safe to re-run.
4. Store the URI as `DATABASE_URL`. URL-encode reserved characters in the password (`@`, `#`, `/`, and similar).

### Connection modes

| Mode | Host pattern | Port | Recommended for |
|---|---|---|---|
| Direct | `db.[project-ref].supabase.co` | `5432` | Local development, IPv6-capable networks |
| Transaction pooler | `aws-0-[region].pooler.supabase.com` | `6543` | **Vercel serverless deployments** |

> Vercel functions connect over IPv4. The direct connection on the free tier may be IPv6-only, which causes timeouts. Use the **Transaction pooler** URI on Vercel.

**Finding the pooler URI:** Supabase Dashboard → Project → **Connect** → **Connection pooling** → **Transaction pooler**.

### TLS

Remote connections use TLS with certificate verification. Do not set `sslmode=disable` for a remote database. If your provider requires a private CA, add its PEM contents to `DATABASE_CA_CERT` on the server only.

### Migrating an existing database

The schema preserves existing license keys and audit records. Existing keys receive a `NULL` `project_id` and remain **global keys**. A project-bound key can only be verified with its matching `projectKey`.

Country data is recorded only for new requests on Vercel that carry a valid `x-vercel-ip-country` header. Historical rows are never assigned a country.

---

## Deployment

1. Import the repository into Vercel as a **Next.js** project.
2. Configure all required environment variables (see [Configuration](#configuration)).
3. Deploy and open the deployment URL.
4. Check the health endpoint: `GET /api/health`.
5. Sign in with a KeyAuth license key and confirm the session status at `GET /api/admin/session`.

Use a separate database for Preview deployments if you do not want test data in production, and do not expose production credentials to untrusted preview builds.

---

## API Reference

All responses are JSON. Public endpoints are rate-limited and must be called over HTTPS. `/api/admin/*` requires an authenticated session; mutation routes also require a same-origin request. **Admin endpoints must never be called from a public client.**

### `POST /api/YourAuth` — Verify a license

**Request**

```json
{
  "projectKey": "XKS_REPLACE_WITH_PROJECT_KEY",
  "key": "XKS-ABCD-1234-EFGH",
  "hwid": "your-app-device-id"
}
```

**Success**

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

For lifetime licenses, `expiry` is `null`. The first successful request binds an unbound key to the supplied HWID inside a database transaction. By default, each key is bound to one HWID.

**Denial reasons**

| `reason` | Meaning |
|---|---|
| `INVALID_KEY` | Key not found for this project |
| `PROJECT_DISABLED` | Project is currently disabled |
| `EXPIRED` | License has expired |
| `REVOKED` | License was revoked |
| `BANNED` | License is banned |
| `HWID_MISMATCH` | Key is bound to a different HWID |
| `RATE_LIMITED` | Too many requests |
| `DATABASE_NOT_CONFIGURED` | Server database settings are missing |

### `GET /api/project/status?projectKey=…` — Project status

```bash
curl "https://YOUR-DOMAIN/api/project/status?projectKey=XKS_REPLACE_WITH_PROJECT_KEY"
```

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

This endpoint returns only public status and release metadata. When `enabled` is `false`, clients should stop protected features and display the message. An `updateUrl` is informational: clients should present it as an optional link and must not download or execute anything automatically.

### `POST /api/admin/login` — Administrator sign-in

```json
{ "password": "KEYAUTH-XXXX-XXXX-XXXX-XXXX-XXXX" }
```

Returns `200` with `{"ok":true,"expiresAt":…}` and sets the HttpOnly cookie `xanouar_admin_session`. Returns `401` if KeyAuth rejects the license. Rate limit: 10 attempts per 15 minutes per IP.

### Protected administration endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/admin/session` | Session state and configuration presence (never returns secret values) |
| `POST` | `/api/admin/logout` | Clear the session |
| `GET` | `/api/admin/projects` | List projects with license counts |
| `POST` | `/api/admin/projects` | Create a project; returns its public key |
| `PATCH` | `/api/admin/projects` | Update `projectId`, `name`, `enabled`, `announcement`, `latestVersion`, `updateUrl` |
| `GET` | `/api/admin/keys?search=&status=all&limit=100&page=1` | List keys (add `projectId=` to filter) |
| `POST` | `/api/admin/keys` | Create keys: `projectId`, `count` (1–100), `prefix`, `days` or `lifetime: true`, `note`, optional `customKey` |
| `PATCH` | `/api/admin/keys` | Act on `keyCode`: `extend` (with `days`), `reset_hwid`, `toggle_status`, `set_status` (with `status`), `delete` |
| `GET` | `/api/admin/devices` | Bound HWIDs and country aggregates |
| `GET` | `/api/admin/logs?search=&limit=120` | Audit entries |
| `GET` | `/api/health` | Unauthenticated deployment health check |

---

## Client Integration (C++)

`examples/Auth.h` is a C++17 example using **libcurl** and **nlohmann/json**. Configure the platform's trusted TLS certificate store.

1. Set `kApiBaseUrl` to your HTTPS deployment origin.
2. Set `kProjectKey` to the public project identifier from the dashboard.
3. Never place the admin key, database URL, or session secret in client code.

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
    OfferUpdate(project.latestVersion, project.updateUrl);  // user-confirmed only
  }
  EnableProtectedFeature();
}
```

Replace the placeholder functions with your application's own implementations. Client-side checks can be modified by anyone with access to the binary, so **the server remains the source of truth**.

---

## Security Model

| Area | Implementation |
|---|---|
| Admin authentication | KeyAuth API 1.3 license verification; no static password |
| Sessions | HMAC-SHA256 signed token, constant-time comparison, HttpOnly cookie, 24-hour expiry |
| CSRF protection | Same-origin check on all mutation routes |
| Rate limiting | Database-backed limits on sign-in and public verification |
| Transport | TLS with certificate verification for the database |
| Secrets | Environment variables only; none shipped in the repository |
| Public identifiers | Project keys are identifiers, not secrets or signing keys |
| Geolocation | Only the trusted Vercel country header is used; client-supplied country values are ignored |

### Known limitations and responsibilities

- **A license gate is not tamper-proof.** Client code can be modified or bypassed. Always validate on the server, and treat client-supplied HWIDs as untrusted input.
- **Public verification accepts untrusted input.** Review abuse, privacy, and legal requirements before production use.
- **Personal data.** Device rows contain IP addresses and device identifiers. Define a retention policy and limit administrator access.
- **Country data is approximate.** It reflects network origin, not precise location, and does not count unique people.
- **No update delivery.** The project never runs commands, ships scripts, or installs updates. Verify any downloaded package with your own signing and integrity controls.
- **Destructive SQL.** The maintenance queries in this README permanently delete data. Take a backup first.

---

## Troubleshooting

### `Database operation failed. Check server configuration and logs.`

1. Confirm `DATABASE_URL` begins with `postgresql://` (not `https://`).
2. Use the **Transaction pooler** host and port `6543`, not the direct host.
3. Remove duplicate `DATABASE_URL` entries in Vercel.
4. Redeploy after changing the variable.

Test connectivity from a terminal:

```bash
psql "postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres" \
  -c "SELECT count(*) FROM api_rate_limits;"
```

A timeout usually indicates an incorrect host or port.

### `The license key was rejected by keyauth.`

1. Confirm `KEYAUTH_NAME` matches the KeyAuth application name exactly.
2. Confirm `KEYAUTH_OWNERID` matches the Owner ID.
3. Check the license status under **Licenses** in KeyAuth.
4. If the license is bound to another device, reset its HWID.
5. Confirm `KEYAUTH_ADMIN_HWID` is at least 20 characters.

Test the KeyAuth flow from a terminal (replace the placeholders):

```bash
SESSIONID=$(curl -s "https://keyauth.win/api/1.3/?type=init&ver=1.0&name=My+Control+Panel&ownerid=aBcDeFgHiJ" \
  | grep -o '"sessionid":"[^"]*"' | cut -d'"' -f4)

curl -s "https://keyauth.win/api/1.3/?type=license&key=YOUR-LICENSE-KEY&sessionid=$SESSIONID&name=My+Control+Panel&ownerid=aBcDeFgHiJ&hwid=XANOUAR-ADMIN-PANEL-01"
```

Expected: `{"success":true,"message":"Logged in"}`.

### `Version must be 1–50 letters, numbers, dots, plus signs, or hyphens`

The version field contains non-ASCII digits or separators. The current code normalizes Arabic-Indic numerals automatically; ensure you are running the latest `main` branch and have redeployed.

### `INVALID_KEY` during verification

The key and the `projectKey` belong to different projects (or one is global and the other is project-bound).

```sql
SELECT key_code, project_id, status FROM license_keys WHERE key_code = 'XKS-ABCD-1234-EFGH';
```

- Create a new key from the dashboard under the target project, **or**
- Bind the existing key explicitly: `UPDATE license_keys SET project_id = <id> WHERE key_code = '…';`

### `configured: true, authenticated: false`

Normal before sign-in. The environment is configured, but no session cookie exists yet.

### `429 Too many sign-in attempts`

Wait 15 minutes, or clear the rate-limit table (see [Useful SQL Queries](#useful-sql-queries)).

### Session expired

Sessions last 24 hours by design. Sign in again.

---

## Useful SQL Queries

> Run these only against the database you intend to modify. Back up before any `DELETE` or `UPDATE`.

```sql
-- List tables (expected: api_rate_limits, auth_logs, license_keys, projects)
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' ORDER BY table_name;

-- Projects
SELECT id, public_key, name, enabled FROM projects;

-- License keys
SELECT key_code, project_id, status, hwid, expires_at FROM license_keys;

-- Bind a key to a project
UPDATE license_keys SET project_id = 1 WHERE key_code = 'XKS-ABCD-1234-EFGH';

-- Reset a key's HWID
UPDATE license_keys SET hwid = NULL WHERE key_code = 'XKS-ABCD-1234-EFGH';

-- Keys per project
SELECT p.name, COUNT(l.id) AS key_count
FROM projects p LEFT JOIN license_keys l ON l.project_id = p.id
GROUP BY p.id, p.name;

-- Clear rate limits
DELETE FROM api_rate_limits;

-- Remove audit logs older than 30 days
DELETE FROM auth_logs WHERE created_at < NOW() - INTERVAL '30 days';

-- Remove keys marked expired
DELETE FROM license_keys WHERE status = 'expired';
```

---

## Resources

**Platform documentation**

- [Supabase: PostgreSQL connections](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [Supabase: Connection pooling and limits](https://supabase.com/docs/guides/database/connection-pooling)
- [Supabase: Vercel integration](https://supabase.com/docs/guides/getting-started/quickstarts/vercel)
- [Vercel: Environment variables](https://vercel.com/docs/environment-variables)
- [Vercel: Next.js deployment](https://vercel.com/docs/frameworks/nextjs)
- [KeyAuth API documentation](https://docs.keyauth.cc)
- [KeyAuth dashboard guide](https://docs.keyauth.cc/dashboard/manage-applications)

**Developer**

- Website: [anwarmods.dynv6.net](https://anwarmods.dynv6.net)
- Maintainer: [L4ChanX77](https://github.com/L4ChanX77)

---

## Contributing

Issues and pull requests are welcome. Before opening a pull request:

1. Run `npm run lint` and `npm run build`.
2. Do not commit secrets, `.env*` files, or database dumps.
3. Keep changes focused and describe the security impact of any change to authentication, sessions, or data handling.

Report security vulnerabilities privately through the maintainer's contact channels rather than in a public issue.

---

## License

The source code is free to use. Third-party services (Vercel, Supabase, KeyAuth, GitHub, and network providers) are governed by their own terms, quotas, and pricing. Free tiers and limits can change, so verify current provider terms before deploying.

<p align="center">
  <br />
  <a href="https://anwarmods.dynv6.net">
    <img src="https://img.shields.io/badge/%F0%9F%8C%90%20anwarmods.dynv6.net-Visit%20Site-8B0000?style=for-the-badge" alt="Visit anwarmods.dynv6.net" />
  </a>
</p>
