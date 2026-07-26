# AMS

AMS is a tenant-safe sports organization platform foundation. The production
client is a React/Vite SPA hosted on Vercel. Supabase Auth owns sessions,
Postgres plus Row Level Security owns authorization and durable data, and
protected RPCs and Edge Functions own privileged mutations. React Query caches
data by user and organization; browser route guards provide UX boundaries in
addition to authoritative RLS.

Legacy business modules remain available only in the explicit demo build until
they are migrated. Production currently exposes identity, organization
membership, invitations, and roster administration.

## Prerequisites

- Node.js 24 for the supported local/CI toolchain (the package engine minimum is
  Node.js 22.22)
- npm matching the Node.js installation
- Docker Desktop for local Supabase
- Git

## Local production app

Install exactly the locked dependencies, create the local Edge Function
environment, start and reset the local platform, and write the two public
browser variables before running Vite:

```powershell
npm ci
Copy-Item supabase/functions/.env.example supabase/functions/.env
npx supabase start
npx supabase db reset
$localStatus = npx supabase status --output json | ConvertFrom-Json
$publicBrowserEnv = @"
VITE_SUPABASE_URL=$($localStatus.API_URL)
VITE_SUPABASE_PUBLISHABLE_KEY=$($localStatus.PUBLISHABLE_KEY)
"@
Set-Content -Path .env.local -Value $publicBrowserEnv
Remove-Variable localStatus, publicBrowserEnv
npm run dev
```

Both `.env.local` and `supabase/functions/.env` are ignored. The sequence above
writes only the local public URL and publishable key to `.env.local`; it does
not copy service-role or secret values. The production app fails closed when
those public values are absent.

Useful commands:

```powershell
npm run build
npm run preview
npm run bootstrap:owner
npx supabase stop
```

## Verification

```powershell
npm run lint
npm run typecheck
npm run typecheck:edge
npm test
npm run test:db
npm run test:e2e
npm audit --omit=dev --audit-level=high
npm run verify
```

Database and browser tests require the local Supabase stack. Playwright also
requires Chromium (`npx playwright install chromium`). CI runs clean install,
static analysis, unit tests, database tests and lint, production audit, build,
then E2E after the unit and database jobs pass.

## Environments

- **Development:** local Supabase and ignored `.env.local`.
- **Preview:** a dedicated Supabase preview project and Vercel Preview-scoped
  public variables.
- **Production:** a separate Supabase production project and Vercel
  Production-scoped public variables.

Preview and Production must never share a Supabase project, publishable key,
Auth redirect configuration, Edge Function secrets, users, or seed data.

## Explicit demo

The demo contains fictitious legacy data and dependencies and is never a
production fallback:

```powershell
npm run dev:demo
npm run build:demo
```

> **Production safety:** never expose a Supabase service-role key through a
> `VITE_` variable or Vercel, never run the local seed or `db reset` against a
> hosted project, and never treat the demo build as deployable production
> software. A release requires all CI gates, environment isolation, backup
> restore evidence, and Preview deep-link verification.

## Project documentation

- [Production foundation design](docs/superpowers/specs/2026-07-25-ams-production-foundation-design.md)
- [Implementation plan](docs/superpowers/plans/2026-07-25-ams-production-foundation.md)
- [Bootstrap and environment operations](docs/operations/bootstrap-and-environments.md)
- [Continuidad funcional y promoción de módulos legacy](docs/production/legacy-feature-promotion-roadmap.md)
