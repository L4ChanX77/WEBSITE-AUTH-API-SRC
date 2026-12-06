# XANOUAR KeyAuth SQL

**A project-aware license verification, free-key, and administration panel built with Next.js, TypeScript, and PostgreSQL.**

Manage license keys, control project status and remote messages, inspect device bindings (HWID), review authentication audit logs, hand out time-limited free keys through a shortlink gate, and monitor approximate country-level request signals — all from one responsive black-glass dashboard.

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)](https://nextjs.org/) [![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/) [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-336791?logo=postgresql&logoColor=white)](https://supabase.com/) [![Deploy](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel)](https://vercel.com/) [![License](https://img.shields.io/badge/License-Free%20to%20use-success)](#license)

[![Visit anwarmods.dynv6.net](https://img.shields.io/badge/%F0%9F%8C%90%20Visit%20Website-anwarmods.dynv6.net-8B0000?style=for-the-badge)](https://anwarmods.dynv6.net)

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
- [Usage Guide](#usage-guide)
- [Free Key Gate](#free-key-gate)
- [API Reference](#api-reference)
- [Client Integration](#client-integration)
- [Security Model](#security-model)
- [Troubleshooting](#troubleshooting)
- [Useful SQL Queries](#useful-sql-queries)
- [Roadmap](#roadmap)
- [Changelog](#changelog)
- [Resources](#resources)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

XANOUAR KeyAuth SQL provides three cooperating parts:

1. **A public verification API** that client applications call to validate a license key against a project, bind it to a device identifier, and read project status metadata (enabled state, message, latest version, update link).
2. **An administrator dashboard** protected by KeyAuth license sign-in, used to create projects, generate and manage license keys, publish remote messages, and review devices and audit logs.
3. **A Free Key Gate** — a public page where visitors complete a shortlink and receive a temporary key, with server-side limits against abuse.

Reference clients are included: a platform-agnostic C++17 header and an Android/NDK client with Java bindings (see [Client Integration](#client-integration)).

The design goal is a small, auditable codebase with no static admin password, no public signup, and no client-side secrets.

---

## Features

### Administration dashboard

- Responsive, English-only interface with a near-black glass theme, a single cyan accent, icon set, mobile slide-in navigation, and reduced-motion support.
- Sign-in through KeyAuth API 1.3 with a server-side HMAC-signed session cookie (24-hour lifetime).
- Remote panel lock: the dashboard can be locked so every admin route answers `423` until it is unlocked with the KeyAuth license key.
- Demo mode (`Explore read-only demo`) with fictional data; demo actions never write to the database.

### Projects and remote messages

- Create projects with a unique public project identifier (`XKS_…`).
- Enable or disable a project, publish a client-facing announcement, a latest-version string, and an optional HTTPS update link — all from **Projects → Show settings**.
- Optional automatic project expiry, soft delete (Trash), restore, and permanent purge.

### License keys

- Batch generation (1–100 keys per request), optional custom keys, and project association.
- Expiry by days or lifetime, notes, search, status and project filters, and pagination.
- Actions: copy, extend, revoke / reactivate, set status, reset HWID, and delete.

### Devices and audit

- Inventory of bound HWIDs with project, country, last IP, last-seen time, and key status — read live from PostgreSQL.
- Authentication and administrator audit log with search and limits.
- Approximate country totals for the last 30 days, derived from a trusted Vercel header.

### Free Key Gate

- Public `/get-key/<projectKey>` page with a browser fingerprint, a shortlink round-trip, and one-time key delivery.
- Server-side daily cap, per-device cooldown, pending-token limit, webhook secret, and an optional VPN/proxy check.
- A **Free Keys** dashboard tab with the gate settings, a live cap meter, and the latest claim tokens.

### Database

- PostgreSQL schema designed to be re-runnable (`ADD COLUMN IF NOT EXISTS`, `CREATE TABLE IF NOT EXISTS`).
- Migrations preserve existing license and audit records.

### Client examples

- `examples-On-game-src/Auth.h` — platform-agnostic C++17 example using libcurl and nlohmann/json to read project status and verify a license.
- `examples-On-game-src/AuthXAnouar.h` + `x77-auth.h` + `side.h` — an Android/NDK client with JNI exports, a background poller for a remote kill-switch and update checks, and obfuscated-at-rest endpoint/project-key storage.
- `examples-On-game-src/java/` — reference Java bindings (`LoginActivity.java`, `MainActivity.java`) showing how an Android app calls into the JNI client above.

---

## Architecture

### System map

```mermaid
flowchart TB
  subgraph CL["Clients"]
    direction LR
    D["Desktop / engine app<br/>Auth.h (C++17)"]
    A["Android app<br/>Java → JNI → AuthXAnouar.h"]
    V["Visitor browser<br/>/get-key/PROJECT_KEY"]
    ADM["Administrator browser"]
  end
  subgraph VC["Next.js on Vercel"]
    direction LR
    PUB["Public API<br/>YourAuth · x77-auth<br/>project/status · freekey/*"]
    PAGES["Pages<br/>Dashboard · Get Key"]
    ADMAPI["Admin API<br/>admin/* · panel<br/>session + same-origin"]
  end
  subgraph EXT["External services"]
    direction LR
    DB[("PostgreSQL<br/>Supabase pooler")]
    KA["KeyAuth API 1.3<br/>admin sign-in only"]
    SL["Shortlink provider"]
  end
  D --> PUB
  A --> PUB
  V --> PAGES
  ADM --> PAGES
  PAGES --> PUB
  PAGES --> ADMAPI
  PUB --> DB
  ADMAPI --> DB
  ADMAPI --> KA
  PAGES -. "visitor is redirected" .-> SL
  SL -. "postback + secret" .-> PUB
```

Every client — the desktop header, the Android JNI client, and the Get Key page — talks to the same public API, so rate limits, HWID binding, and the project kill-switch apply identically everywhere. Administrator routes are reachable only with a valid session cookie, and every mutation also requires a same-origin request.

### License verification flow

```mermaid
flowchart TD
  R["POST /api/YourAuth<br/>projectKey + key + hwid"] --> RL{"Rate limit<br/>60 / min / IP"}
  RL -- exceeded --> E429["429 RATE_LIMITED"]
  RL -- ok --> PR{"Project found,<br/>enabled, not expired?"}
  PR -- no --> E403P["403 PROJECT_DISABLED / PROJECT_EXPIRED<br/>404 PROJECT_NOT_FOUND"]
  PR -- yes --> K{"Key exists for<br/>this project?"}
  K -- no --> E401["401 INVALID_KEY"]
  K -- yes --> S{"Status active and<br/>not past expiry?"}
  S -- "revoked / banned / expired" --> E403S["403 REVOKED / BANNED / EXPIRED"]
  S -- ok --> H{"HWID bound?"}
  H -- "bound to another device" --> E403H["403 HWID_MISMATCH"]
  H -- "not bound yet" --> B["Bind HWID<br/>log bind_hwid"]
  H -- "same device" --> OK
  B --> OK["200 VERIFIED<br/>update last_seen + last_ip<br/>log verify"]
```

Every outcome — success or rejection — is written to `auth_logs`, which feeds the **Activity** and **Devices** tabs.

---

## Repository Structure

```
WEBSITE-AUTH-API-SRC/
├── examples-On-game-src/
│   ├── Auth.h                       # C++17 client (libcurl + nlohmann/json), platform-agnostic
│   ├── AuthXAnouar.h                # Android NDK client: Login(), JNI exports, watchdog
│   ├── x77-auth.h                   # Endpoint storage, session cache, secure-wipe helpers
│   ├── side.h                       # Background poller: remote kill-switch / update checks
│   ├── gen_enc.py                   # Generates XOR-encoded byte arrays for new deployments
│   ├── CMakeLists.txt               # Reference CMake snippet for NDK builds
│   └── java/
│       ├── LoginActivity.java       # Java binding example: Check() / getKeyUrl() / telegramUrl() / websiteUrl()
│       └── MainActivity.java        # Java binding example: watchdog polling, update/announcement handling
├── public/
│   ├── xanouar-dragon.webp          # Brand image (optimized)
│   └── xanouar-routes.json          # Branded route manifest
├── sql/
│   └── schema.sql                   # PostgreSQL schema (re-runnable migration)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── YourAuth/route.ts            # Public license verification
│   │   │   ├── x77-auth/route.ts            # Verification endpoint used by the Android client
│   │   │   ├── project/status/route.ts      # Public project status
│   │   │   ├── freekey/
│   │   │   │   ├── start/route.ts           # Begin a free-key claim; returns the shortlink URL
│   │   │   │   ├── status/route.ts          # Idempotent claim status; mints the key once
│   │   │   │   └── webhook/route.ts         # Shortlink provider postback (secret required)
│   │   │   ├── health/route.ts              # Health check
│   │   │   ├── panel/route.ts               # Remote lock / unlock of the dashboard
│   │   │   └── admin/
│   │   │       ├── devices/route.ts         # Devices and country totals
│   │   │       ├── freekeys/route.ts        # Free-key settings and live tokens
│   │   │       ├── keys/route.ts            # License-key administration
│   │   │       ├── login/route.ts           # KeyAuth sign-in
│   │   │       ├── logout/route.ts          # Session logout
│   │   │       ├── logs/route.ts            # Audit trail
│   │   │       ├── projects/route.ts        # Project administration
│   │   │       └── session/route.ts         # Safe session status
│   │   ├── get-key/[projectKey]/page.tsx    # Public Get Key page
│   │   ├── globals.css                      # Theme and responsive styles
│   │   ├── layout.tsx                       # Metadata and theme
│   │   ├── not-found.tsx                    # 404 page
│   │   └── page.tsx                         # Dashboard and sign-in UI
│   └── lib/
│       ├── auth.ts                          # KeyAuth verification, HMAC session, origin checks
│       ├── db.ts                            # PostgreSQL pool and transactions
│       ├── panel.ts                         # Cached remote-lock state
│       └── rate-limit.ts                    # Database-backed rate limiting
├── Dockerfile                       # Container build
├── .env.example                     # Variable names and placeholders only
├── app.config.ts                    # Public configuration
├── next.config.ts                   # Route alias configuration
├── plan.md / TODO.md                # Working notes
├── package.json
├── package-lock.json
└── tsconfig.json
```

Generated folders (`.next/`, `node_modules/`, `.vercel/`, `coverage/`, `*.tsbuildinfo`) are not source deliverables and should stay out of version control.

---

## Requirements

| Component  | Version / Notes                                   |
| ---------- | ------------------------------------------------- |
| Node.js    | 20 LTS or newer                                   |
| npm        | Bundled with Node.js                              |
| PostgreSQL | Supabase recommended for managed hosting          |
| Vercel     | Public Next.js hosting                            |
| KeyAuth    | Account and application for administrator sign-in |
| Android NDK (optional) | Only needed to build the Android client in `examples-On-game-src/` |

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

| Step             | Request                                                                                   | Purpose                                                       |
| ---------------- | ------------------------------------------------------------------------------------------| -------------------------------------------------------------- |
| 1. Initialize    | `GET https://keyauth.win/api/1.3/?type=init&ver=1.0&name=…&ownerid=…`                     | Returns a `sessionid` if the application exists and is active |
| 2. License login | `GET https://keyauth.win/api/1.3/?type=license&key=…&sessionid=…&name=…&ownerid=…&hwid=…` | Validates and binds the license to the fixed admin HWID       |

The server uses a fixed admin HWID (`XANOUAR-ADMIN-PANEL-01` by default). If a license was previously bound to another device, reset it in KeyAuth: **Licenses → License → Reset HWID**.

> **HWID length:** KeyAuth requires HWIDs of at least 20 characters. If you override `KEYAUTH_ADMIN_HWID`, make sure it meets this requirement.

### 2. Environment variables

Add these in **Vercel → Project → Settings → Environment Variables**, selecting the correct environment (Production, Preview, and/or Development) for each. Redeploy after any change.

**Core**

| Variable               | Required | Description                                                                 | Example                                                                                   |
| ---------------------- | -------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `KEYAUTH_NAME`         | Yes      | KeyAuth application name (exact match)                                      | `My Control Panel`                                                                        |
| `KEYAUTH_OWNERID`      | Yes      | KeyAuth owner ID                                                            | `aBcDeFgHiJ`                                                                              |
| `ADMIN_SESSION_SECRET` | Yes      | HMAC-SHA256 signing secret, at least 32 bytes                               | Generate with `openssl rand -hex 32`                                                      |
| `DATABASE_URL`         | Yes      | PostgreSQL URI (Transaction pooler for Vercel)                              | `postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres` |
| `KEYAUTH_APP_VERSION`  | No       | Application version sent at init (default `1.0`)                            | `1.0`                                                                                     |
| `KEYAUTH_BASE_URL`     | No       | KeyAuth API 1.3 endpoint (default `https://keyauth.win/api/1.3/`)           | `https://keyauth.win/api/1.3/`                                                            |
| `KEYAUTH_ADMIN_HWID`   | No       | Fixed admin HWID (default `XANOUAR-ADMIN-PANEL-01`; padded to 20 characters) | `XANOUAR-ADMIN-PANEL-01`                                                                  |
| `DATABASE_CA_CERT`     | No       | PEM certificate for providers using a private CA                            | `-----BEGIN CERTIFICATE-----…`                                                            |
| `COOKIE_SECURE`        | No       | Keep `true` on HTTPS. Set `false` only for plain-HTTP localhost             | `true`                                                                                    |
| `DEFAULT_KEY_PREFIX`   | No       | Prefix for generated keys (default `XK`; the dashboard form suggests `XKS`) | `XKS`                                                                                     |

The dashboard reports `configured: false` until the four required variables exist.

**Free Key Gate**

| Variable                   | Required                  | Description                                                                          | Example                              |
| -------------------------- | ------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------ |
| `NEXT_PUBLIC_APP_URL`      | Yes, for free keys        | Public origin used to build the callback link. Not a secret                          | `https://your-domain.com`            |
| `SHORTLINK_WEBHOOK_SECRET` | Yes, for provider postbacks | Shared secret that authenticates the provider's postback to `/api/freekey/webhook` | Generate with `openssl rand -hex 32` |
| `SHORTLINK_API_URL`        | No                        | Provider API endpoint when links are created dynamically                             | `https://provider.example/api`       |
| `SHORTLINK_API_KEY`        | No                        | API key for the provider above                                                       | —                                    |
| `IP_INTELLIGENCE_API_URL`  | No                        | Paid VPN/proxy lookup endpoint, used only when the VPN check toggle is on            | —                                    |

> **Do not add** `ADMIN_PANEL_PASSWORD`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, or `SUPABASE_JWKS_URL`. This application does not use them.

Never prefix server-side secrets with `NEXT_PUBLIC_`; `NEXT_PUBLIC_APP_URL` is the one intentional exception because it only contains your public origin. Never expose `KEYAUTH_NAME`, `KEYAUTH_OWNERID`, `ADMIN_SESSION_SECRET`, `DATABASE_URL`, `DATABASE_CA_CERT`, or `SHORTLINK_WEBHOOK_SECRET` to the browser, a client application, public logs, or GitHub.

---

## Database Setup

This application connects with the Node `pg` driver using a server-only `DATABASE_URL`. It does not use the Supabase REST API or any browser-side key.

1. Create a project at [supabase.com](https://supabase.com).
2. Open **Connect** and copy the connection string for a serverless application. Use the exact host, username, port, and URI shown in your dashboard.
3. Apply `sql/schema.sql` completely using the Supabase SQL Editor or a trusted migration connection. The file is safe to re-run.
4. Store the URI as `DATABASE_URL`. URL-encode reserved characters in the password (`@`, `#`, `/`, and similar).

### Connection modes

| Mode               | Host pattern                         | Port   | Recommended for                          |
| ------------------ | --------------------------------------| ------ | ------------------------------------------|
| Direct             | `db.[project-ref].supabase.co`       | `5432` | Local development, IPv6-capable networks |
| Transaction pooler | `aws-0-[region].pooler.supabase.com` | `6543` | **Vercel serverless deployments**        |

> Vercel functions connect over IPv4. The direct connection on the free tier may be IPv6-only, which causes timeouts. Use the **Transaction pooler** URI on Vercel.

**Finding the pooler URI:** Supabase Dashboard → Project → **Connect** → **Connection pooling** → **Transaction pooler**.

### TLS

Connections to any non-loopback host are encrypted with TLS. In the current code (`src/lib/db.ts`) the server certificate chain is **not validated** (`rejectUnauthorized: false`), so `DATABASE_CA_CERT` is passed to the driver but does not turn validation on. This protects against passive sniffing, not against an active man-in-the-middle. Do not set `sslmode=disable` for a remote database.

To enforce validation, change the TLS options in `src/lib/db.ts` so verification is on when a CA is supplied:

```ts
ssl: useTls ? { rejectUnauthorized: Boolean(ca), ...(ca ? { ca } : {}) } : undefined,
```

Then add the provider's CA certificate (PEM) to `DATABASE_CA_CERT` on the server only.

### Migrating an existing database

The schema preserves existing license keys and audit records. Existing keys receive a `NULL` `project_id` and remain **global keys**. A project-bound key can only be verified with its matching `projectKey`; a global key only verifies when the request carries no `projectKey`.

Version 2.1 adds the `free_key_settings` and `free_key_tokens` tables. Re-run the whole `sql/schema.sql` — it is idempotent and safe on an existing database.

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

## Usage Guide

### 1. Sign in (or explore the demo)

Open your deployment URL and paste the KeyAuth license key to sign in. If you only want to look around, choose **Explore read-only demo**:

- All data is fictional (sample projects, keys, devices, and countries).
- Nothing is read from or written to the database; every write button answers "Demo mode is read-only."
- Input fields in project settings are disabled, and the footer shows `READ-ONLY SAMPLE`.

### 2. Create a project

**Projects → New project.** Enter a name and an auto-expire period (0 disables expiry). A public identifier (`XKS_…`) is generated; copy it from the project card. Clients send it as `projectKey`.

### 3. Publish remote messages and an update link

Open **Projects**, press **Show settings** on a project card, edit the fields, and press **Save remote settings**. The card collapses after saving; reopen it to confirm.

| Field                         | Rule                                                              | What the client receives            |
| ----------------------------- | ----------------------------------------------------------------- | ----------------------------------- |
| Announcement / client message | Up to 500 characters                                              | `project.message`                   |
| Latest version                | 1–50 characters: letters, digits, `.`, `_`, `+`, `-` (starts with a letter or digit) | `project.latestVersion`             |
| Optional update URL           | HTTPS only, no embedded credentials                               | `project.updateUrl`                 |
| Auto-expire days              | 0–36,500 (0 disables expiry)                                      | Verification fails after expiry     |
| ONLINE / PAUSED switch        | Paused projects reject every verification                         | `enabled`, plus the message         |

Clients read these values from `GET /api/project/status`. The **Update** button is client logic: the app compares `latestVersion` with its own version and, when they differ, shows a button that opens `updateUrl`. The reference clients do exactly this (`GetProjectStatus()` in `Auth.h`; `SideNeedsUpdate()`, `SideUpdateUrl()`, and `SideAnnouncement()` in `side.h`, shown in `java/MainActivity.java`). The server never pushes files and never installs anything; see the [Roadmap](#roadmap) for hosted update files.

### 4. Generate license keys

**License Keys → Create keys.**

| Option          | Rule                                                                              |
| --------------- | --------------------------------------------------------------------------------- |
| Project         | Required — every key created here is bound to a project                           |
| Quantity        | 1–100                                                                             |
| Prefix          | 1–12 letters or digits                                                            |
| Duration        | 1–36,500 days, or **Lifetime**                                                    |
| Custom key      | Optional, single key, 6–128 characters (`A–Z`, `0–9`, `-`, `_`)                   |
| Note            | Up to 500 characters                                                              |

Generated keys look like `PREFIX-XXXX-XXXX-XXXX` and use an alphabet without look-alike characters (no `0`, `O`, `1`, `I`).

### 5. Manage keys

Each row offers **Extend**, **Reset HWID**, **Revoke / Reactivate**, and **Delete**. A key shows as `expired` as soon as its expiry passes. Banned keys cannot be toggled from the dashboard and must be reviewed manually. Search by key, HWID, or project; filter by status or project; 100 rows per page.

### 6. Devices & HWIDs

The **Devices & HWIDs** tab lists every license that currently has a bound device: HWID, license key, project, country, last IP, last seen, and status (most recent first, up to 250 rows). Values come straight from `license_keys` (`hwid`, `last_ip`, `last_seen_at`) and the latest country recorded in `auth_logs`; nothing is simulated outside demo mode. The country panel ranks the last 30 days of requests.

What the server can know about a device is limited to the HWID string the client sends (the reference Android client sends the Android ID), the IP address it connects from, and the Vercel country header. Hardware identifiers such as an IMEI are not available to the server or to a web page.

By default one HWID is bound to one key. To move a key to another device, use **Reset HWID** on the key. The `max_devices` column exists in the schema but verification currently enforces a single bound HWID.

### 7. Activity

The **Activity** tab shows verification outcomes and administrator events: `verify`, `bind_hwid`, `reject_*` (invalid key, project, expired, revoked, banned, HWID mismatch, rate limited), `admin_create`, `admin_extend`, `admin_reset_hwid`, `admin_revoke`, `admin_status`, `admin_delete`, and `admin_project_*`.

### 8. Trash

Deleting a project moves it to **Trash** (soft delete): clients that send its `projectKey` get `PROJECT_NOT_FOUND`. From Trash you can **Restore** it or **Purge** it permanently. Purging deletes the project row only — its keys are **not** deleted; they lose their project link and become global keys. Delete or revoke a project's keys before purging it.

### 9. Lock the panel remotely

The dashboard can be locked remotely. While locked, every admin route answers `423` and the sign-in screen asks for the KeyAuth license key to unlock. The lock state is stored in `panel_settings` and cached for ten seconds.

### 10. Free keys

See [Free Key Gate](#free-key-gate).

---

## Free Key Gate

The Free Key Gate lets visitors claim a temporary license key after completing a shortlink. The flow is server-authoritative: the shortlink only *unlocks* a claim, and the key is minted by the server exactly once per token.

```mermaid
sequenceDiagram
  autonumber
  actor U as Visitor
  participant P as /get-key page
  participant API as /api/freekey/*
  participant DB as PostgreSQL
  participant S as Shortlink provider
  U->>P: Open /get-key/PROJECT_KEY
  P->>P: Build browser fingerprint (SHA-256)
  U->>P: Press "Get Key"
  P->>API: POST /start (projectKey, fingerprint)
  API->>DB: Check enabled, daily cap, cooldown, pending limit
  API->>DB: Insert pending token (expires in minutes)
  API-->>P: token + shortlink URL
  P->>S: Redirect visitor to the shortlink
  U->>S: Completes the required steps
  S->>API: Postback to /webhook (token + secret)
  API->>DB: Mark token completed
  S-->>U: Redirect to /get-key/PROJECT_KEY?t=TOKEN
  P->>API: GET /status?token=TOKEN
  API->>DB: Lock token row, mint key once, mark claimed
  API-->>P: key + expiry
  P-->>U: Show key with copy button
```

### Set it up

1. **Apply the schema.** Re-run `sql/schema.sql` (adds `free_key_settings` and `free_key_tokens`).
2. **Add the environment variables** from [Configuration](#configuration): `NEXT_PUBLIC_APP_URL` and `SHORTLINK_WEBHOOK_SECRET` at minimum. Redeploy.
3. **Configure your shortlink provider.** Create the monetized link template and, if the provider supports server postbacks, point the postback to `https://YOUR-DOMAIN/api/freekey/webhook` and include the secret (`x-webhook-secret` header or `?secret=` query parameter) and the visitor token.
4. **Open the dashboard → Free Keys.** Set the shortlink template, key duration, cooldown, daily cap, and the VPN check toggle, then enable the gate and save.
5. **Share the link:** `https://YOUR-DOMAIN/get-key/<projectKey>`, using the project's public key.

### What visitors see

1. They open the link and press **Get Key**.
2. They finish the shortlink steps and return to the page.
3. The page confirms completion and shows the key with a copy button, its expiry, and a cooldown notice. The key is delivered in the page body only — never in the URL.

If a claim is refused, the page explains why: gate disabled, cooldown active, daily cap reached, or VPN/proxy detected.

### Anti-abuse layers

| Layer                | Behavior                                                                                                         |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Daily cap            | Global ceiling on keys issued per day (circuit breaker)                                                          |
| Cooldown             | One free key per browser fingerprint / IP within the configured window                                           |
| Pending-token limit  | At most 3 uncompleted tokens per fingerprint / IP per hour, so the token table cannot be flooded                 |
| Opaque tokens        | 32 random bytes (base64url), short-lived, single use                                                             |
| Webhook secret       | `/api/freekey/webhook` rejects requests without the matching secret (constant-time comparison)                   |
| Single mint          | The claim row is locked inside a transaction, so concurrent requests cannot mint two keys from one token         |
| Key entropy          | Free keys use 8 random bytes with a retry on unique-constraint collisions                                        |
| VPN / proxy check    | Optional; needs a paid IP-intelligence endpoint (`IP_INTELLIGENCE_API_URL`)                                      |

### Endpoints

| Method | Endpoint                                | Access        | Purpose                                                                                                |
| ------ | --------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------ |
| `GET`  | `/get-key/<projectKey>`                 | Public page   | Get Key page with fingerprinting and token recovery                                                    |
| `POST` | `/api/freekey/start`                    | Public        | Validate cap, cooldown, and pending limit; create a pending token; return the shortlink URL            |
| `GET`  | `/api/freekey/status?token=…`           | Public        | Idempotent status. After completion the first call mints the key; later calls return the same key      |
| `POST` | `/api/freekey/webhook`                  | Provider only | Mark a token completed; requires `SHORTLINK_WEBHOOK_SECRET`                                            |
| `GET`  | `/api/admin/freekeys`                   | Admin session | Current settings, latest tokens, today's issued-versus-cap counter                                     |
| `PATCH`| `/api/admin/freekeys`                   | Admin + same-origin | Save the gate settings                                                                           |

### Database

- `free_key_settings` — one global row (enabled flag, shortlink template, key duration, cooldown, daily cap, VPN toggle). A functional unique index on `COALESCE(project_id, -1)` keeps the global row unique.
- `free_key_tokens` — one row per claim attempt: opaque token, status (`pending`, `claimed`, `expired`), completion flag, fingerprint hash, IP, VPN flag, timestamps, and a reference to the issued key.

Remove old tokens periodically (back up first):

```sql
DELETE FROM free_key_tokens WHERE expires_at < NOW() - INTERVAL '7 days';
```

### Dashboard tab

**Free Keys** has three parts: the *gate settings* card, a *circuit breaker* meter (keys issued today versus the daily cap), and a live table of the latest tokens (status, fingerprint prefix, IP, issued key, timestamps).

### Limitations

- A browser fingerprint is a deterrent, not an identity guarantee: another browser, a private window, or cleared storage produces a different fingerprint.
- VPN detection reduces casual abuse but does not stop a determined user rotating residential proxies.
- Completion is only as reliable as the provider's postback. Without a postback the server can only infer completion from the visitor returning to the page.
- Shared mobile or campus IP addresses can make an IP-based cooldown affect several people.

---

## API Reference

All responses are JSON. Public endpoints are rate-limited and must be called over HTTPS. `/api/admin/*` requires an authenticated session; mutation routes also require a same-origin request. **Admin endpoints must never be called from a public client.**

### `POST /api/YourAuth` — Verify a license

The Android reference client calls `POST /api/x77-auth`, which accepts the same request body.

**Request**

```json
{
  "projectKey": "XKS_REPLACE_WITH_PROJECT_KEY",
  "key": "XKS-ABCD-1234-EFGH",
  "hwid": "your-app-device-id"
}
```

`key` and `hwid` are required (key up to 128 characters, HWID up to 255). `projectKey` is optional: when present it must match `XKS_` followed by 24–64 letters, digits, `_` or `-`.

**Success** (`200`)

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

For lifetime licenses, `expiry` is `null`. The first successful request binds an unbound key to the supplied HWID inside a database transaction; a key stays bound to one HWID until an administrator resets it.

**Denial reasons**

| HTTP | `reason`                  | Meaning                                         |
| ---- | ------------------------- | ----------------------------------------------- |
| 400  | `INVALID_JSON`            | The body is not a JSON object                   |
| 400  | `MISSING_KEY_OR_HWID`     | `key` or `hwid` is missing                      |
| 400  | `INVALID_PROJECT`         | `projectKey` has an invalid format              |
| 404  | `PROJECT_NOT_FOUND`       | Unknown or deleted project                      |
| 403  | `PROJECT_DISABLED`        | Project is paused by the administrator          |
| 403  | `PROJECT_EXPIRED`         | Project auto-expired                            |
| 401  | `INVALID_KEY`             | Key not found for this project                  |
| 403  | `EXPIRED`                 | License has expired                             |
| 403  | `REVOKED`                 | License was revoked                             |
| 403  | `BANNED`                  | License is banned                               |
| 403  | `HWID_MISMATCH`           | Key is bound to a different HWID                |
| 429  | `RATE_LIMITED`            | More than 60 requests per minute from one IP    |
| 503  | `DATABASE_NOT_CONFIGURED` | Server database settings are missing            |
| 500  | `SERVER_ERROR`            | Unexpected server failure                       |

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

| Method  | Endpoint                                              | Purpose                                                                                                          |
| ------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `GET`   | `/api/admin/session`                                  | Session state, configuration presence, and lock state (never returns secret values)                              |
| `POST`  | `/api/admin/logout`                                   | Clear the session                                                                                                |
| `GET`   | `/api/admin/projects`                                 | List projects with license counts (`?trash=true` lists deleted projects)                                         |
| `POST`  | `/api/admin/projects`                                 | Create a project; returns its public key                                                                         |
| `PATCH` | `/api/admin/projects`                                 | Update `projectId`, `name`, `enabled`, `announcement`, `latestVersion`, `updateUrl`, `autoExpireDays`; or `action`: `delete`, `restore`, `purge` |
| `GET`   | `/api/admin/keys?search=&status=all&limit=100&page=1` | List keys with metrics and pagination (add `projectId=` to filter)                                               |
| `POST`  | `/api/admin/keys`                                     | Create keys: `projectId`, `count` (1–100), `prefix`, `days` or `lifetime: true`, `note`, optional `customKey`    |
| `PATCH` | `/api/admin/keys`                                     | Act on `keyCode`: `extend` (with `days`), `reset_hwid`, `toggle_status`, `set_status` (with `status`), `delete`  |
| `GET`   | `/api/admin/devices`                                  | Bound devices and 30-day country aggregates                                                                      |
| `GET`   | `/api/admin/logs?search=&limit=120`                   | Audit entries                                                                                                    |
| `GET`   | `/api/admin/freekeys`                                 | Free-key settings, latest tokens, and today's counter                                                            |
| `PATCH` | `/api/admin/freekeys`                                 | Save the free-key gate settings                                                                                  |
| `POST`  | `/api/panel`                                          | Lock the dashboard (`action: "lock"`) or unlock it with the KeyAuth license key (`action: "unlock"`)             |
| `GET`   | `/api/health`                                         | Unauthenticated deployment health check                                                                          |

The free-key public endpoints are listed under [Free Key Gate](#free-key-gate).

---

## Client Integration

Two client references live in `examples-On-game-src/`, both talking to the same `/api/YourAuth` and `/api/project/status` endpoints documented above.

### Desktop / engine-agnostic (C++)

`examples-On-game-src/Auth.h` is a C++17 example using **libcurl** and **nlohmann/json**. Configure the platform's trusted TLS certificate store.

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

### Android (NDK + JNI)

`examples-On-game-src/AuthXAnouar.h`, `x77-auth.h`, and `side.h` implement the same protocol for an Android app via JNI. `examples-On-game-src/java/` has matching Java binding examples (`LoginActivity.java`, `MainActivity.java`).

**Build dependencies**

| Dependency | Notes |
| --- | --- |
| Android NDK | provides `<jni.h>` and the standard toolchain |
| libcurl (Android) | static or shared build for your target ABI; not vendored — place it at `external/curl/curl-android-<ABI>/` relative to the repo root |
| `obfuscate.h` | provides the `OBFUSCATE(...)` macro used for a few plaintext strings (e.g. [adamyaxley/Obfuscate](https://github.com/adamyaxley/Obfuscate) or equivalent) |

See `examples-On-game-src/CMakeLists.txt` for a reference snippet wiring these into a native build target.

**Required global definitions.** `AuthXAnouar.h` declares these as `extern`; define them exactly once in one of your app's own `.cpp` files:

```cpp
std::string g_Token;
std::string g_Auth;
bool bValid = false;
std::string EXP;
```

**How the native ↔ Java linking works.** JNI resolves a native function by the
*exact* fully-qualified name it's exported under. `AuthXAnouar.h` exports
(among others):

```
Java_xyz_anwarxcheat_games_activity_LoginActivity_Check
Java_xyz_anwarxcheat_games_activity_LoginActivity_getKeyUrl
Java_xyz_anwarxcheat_games_activity_LoginActivity_telegramUrl
Java_xyz_anwarxcheat_games_activity_LoginActivity_websiteUrl
Java_xyz_anwarxcheat_games_activity_MainActivity_getRemainingSeconds
Java_xyz_anwarxcheat_games_activity_MainActivity_isLicenseExpired
Java_xyz_anwarxcheat_games_activity_MainActivity_getServerMessage
Java_xyz_anwarxcheat_games_activity_MainActivity_sideShouldTerminate
Java_xyz_anwarxcheat_games_activity_MainActivity_sideKillReason
Java_xyz_anwarxcheat_games_activity_MainActivity_sideAnnouncement
Java_xyz_anwarxcheat_games_activity_MainActivity_sideUpdateUrl
Java_xyz_anwarxcheat_games_activity_MainActivity_sideNeedsUpdate
Java_xyz_anwarxcheat_games_activity_MainActivity_licenseWatchdog
Java_xyz_anwarxcheat_games_activity_MainActivity_telegramUrl
Java_xyz_anwarxcheat_games_activity_MainActivity_websiteUrl
Java_xyz_anwarxcheat_games_activity_MainActivity_getKeyUrl
```

The pattern is `Java_<package_with_underscores>_<ClassName>_<methodName>`. On
the Java side, each matching class declares the same method as `private
native`, with no body:

```java
package xyz.anwarxcheat.games.activity;

public class LoginActivity extends AppCompatActivity {
    static { System.loadLibrary("x77_auth_client"); } // your CMake target name
    private native String Check(Context context, String userKey);
    // ...
}
```

If you rename the app's package or an activity/fragment class, you must
rename **both** sides together: the `Java_..._ClassName_methodName` export
in `AuthXAnouar.h`/`side.h`, and the `package`/class declaration in the
`.java` file. Renaming only one side compiles fine and fails at runtime with
`UnsatisfiedLinkError` the first time the method is called. Regenerating
signatures with `javac -h .` (or your IDE's JNI helper) after a rename is
the safest way to keep both sides in sync.

See `examples-On-game-src/java/LoginActivity.java` for the full login flow
(must run `Check()` off the main thread — it blocks on network IO) and
`examples-On-game-src/java/MainActivity.java` for a watchdog loop built on
`isLicenseExpired()` / `sideShouldTerminate()` / `licenseWatchdog()` that
reacts to a remote kill-switch or expiry without waiting for the next
server round-trip from `Login()`.

**Configuring a new deployment.** The endpoint URL, status URL, and project
key are stored XOR-obfuscated in `x77-auth.h` / `side.h`. To point them at
your own deployment:

```bash
python3 examples-On-game-src/gen_enc.py "https://your-domain.com/api/YourAuth"
python3 examples-On-game-src/gen_enc.py "XKS_your_project_key"
```

Paste the printed byte array into the corresponding `ENC_*` constant.

**Security notes.** The XOR scheme deters casual static analysis only — it
is **not encryption** and will not stop a motivated reverse engineer who
dumps the `.so`. The real security boundary is server-side: HWID binding,
rate limiting, and the remote kill-switch `side.h` polls for.
`g_Token`/`g_Auth`/`bValid`/`EXP`/`g_expiry_timestamp` are written during
`Login()` and read from JNI calls that may run on other threads; guard them
with `g_login_mutex` (or a dedicated state mutex) if you see inconsistent
reads under load.

---

## Security Model

| Area                 | Implementation                                                                                           |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| Admin authentication | KeyAuth API 1.3 license verification; no static password                                                 |
| Sessions             | HMAC-SHA256 signed token, constant-time comparison, HttpOnly cookie, 24-hour expiry                      |
| CSRF protection      | Same-origin check (`Origin` header) on all admin mutation routes                                         |
| Rate limiting        | Database-backed limits on sign-in, verification, and the free-key endpoints                              |
| Transport            | HTTPS to clients; TLS to the database (certificate chain not validated — see [TLS](#tls))                |
| Secrets              | Environment variables only; none shipped in the repository                                               |
| Public identifiers   | Project keys are identifiers, not secrets or signing keys                                                |
| Geolocation          | Only the trusted Vercel country header is used; client-supplied country values are ignored               |
| Free-key claims      | Opaque single-use tokens, webhook secret, row-locked single mint, cooldown, daily cap                    |

### Known limitations and responsibilities

- **A license gate is not tamper-proof.** Client code can be modified or bypassed. Always validate on the server, and treat client-supplied HWIDs as untrusted input — an HWID is a string the client chooses.
- **Public verification accepts untrusted input.** Review abuse, privacy, and legal requirements before production use.
- **Personal data.** Device rows contain IP addresses and device identifiers. Define a retention policy and limit administrator access.
- **Country data is approximate.** It reflects network origin, not precise location, and does not count unique people.
- **One device per key.** The `max_devices` column is not enforced yet; verification binds a single HWID.
- **Purged projects leave global keys.** Deleting a project row does not delete its keys; revoke or delete them first.
- **No update delivery.** The project never runs commands, ships scripts, or installs updates. Verify any downloaded package with your own signing and integrity controls.
- **Free keys are a deterrent model.** Fingerprints, IP cooldowns, and VPN checks raise the cost of abuse but cannot identify a person.
- **Destructive SQL.** The maintenance queries in this README permanently delete data. Take a backup first.
- **Client-side obfuscation (Android).** The XOR scheme in `x77-auth.h`/`side.h` is a deterrent, not a security boundary — see [Client Integration](#client-integration).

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

### Android: `UnsatisfiedLinkError` on a native method

The Java method name/package doesn't match the `Java_..._ClassName_method`
export in `AuthXAnouar.h`/`side.h`, or `System.loadLibrary(...)` is loading
the wrong (or no) `.so`. See [Client Integration → Android](#client-integration)
for how the two sides must stay in sync.

---

### Free keys: the Get Key page shows an error

| Message / state     | Cause and fix                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| `DISABLED`          | The gate is off. Enable it in **Free Keys** and save.                                               |
| `COOLDOWN`          | This browser or IP already claimed a key. Wait for the cooldown or lower it in the settings.        |
| `DAILY_CAP_REACHED` | Today's cap is used up. Raise the cap or wait for the window to roll over.                          |
| `VPN_DETECTED`      | The VPN/proxy check flagged the IP. Turn the check off or ask the visitor to disconnect.            |
| Stuck on "waiting"  | The provider postback never arrived. Check `SHORTLINK_WEBHOOK_SECRET`, the postback URL, and that the token is included. |
| `401` on the webhook| The secret is missing or wrong. Send it as `x-webhook-secret` or `?secret=`.                         |

### Project settings fields are greyed out

You are in demo mode, which is read-only by design. Sign out and sign in with the KeyAuth license key.

### Android: keys are rejected after the project was purged

Purging a project leaves its keys as global keys. Delete or revoke the keys before purging, or bind them to another project with the SQL in [Useful SQL Queries](#useful-sql-queries).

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

## Roadmap

Planned work — none of this is implemented yet:

- **Device control from the Devices tab:** kick a device from a key and block an HWID permanently, enforced at verification.
- **Hosted update files:** upload an installer from the dashboard to object storage, store its SHA-256 and size, and let clients verify the hash before a user-confirmed install.
- **Multiple devices per key:** enforce `max_devices` instead of a single bound HWID.
- **Per-project free-key settings:** the schema already carries `project_id`; the dashboard currently edits the global row.

---

## Changelog

### 2.1.0 — Free Key Gate and black glass theme

- **Free Key Gate:** public `/get-key/<projectKey>` page, `start` / `status` / `webhook` endpoints, `free_key_settings` and `free_key_tokens` tables, and the **Free Keys** dashboard tab.
- **Security:** webhook secret verified in constant time; claim row locked inside a transaction so a token mints one key; unique index that keeps the global settings row unique; free keys use 64-bit random suffixes with collision retry; pending-token limit; admin routes reuse the existing session and same-origin helpers.
- **Theme:** near-black base with a single cyan accent, glass panels, reduced-motion support kept, and a mobile slide-in navigation drawer.
- **Documentation:** this README now documents the remote panel lock, the project trash lifecycle, the `max_devices` limitation, the real TLS behavior, the verification reason codes, the Android/JNI client, and the Free Key Gate.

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
