# AMS Production Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the prototype authentication and persistence foundation with a reproducible, tenant-safe Supabase platform that supports owner-managed invitations and roster administration for one real pilot organization.

**Architecture:** Keep the existing React/Vite application, but introduce a production entry point that depends only on typed platform modules. Supabase Auth owns sessions, Postgres plus RLS owns authorization and durable data, and a protected Edge Function owns invitations. Legacy modules remain available only in an explicit demo build until each domain is migrated.

**Tech Stack:** React 19, TypeScript 6, Vite 8, React Router 7, TanStack Query 5, Supabase Auth/Postgres/Edge Functions, Vitest, Testing Library, pgTAP through Supabase CLI, Playwright, GitHub Actions, Vercel

## Global Constraints

- The production target is one pilot organization, with organization isolation enforced for future tenants.
- Keep React, TypeScript, Vite, React Query, and Supabase.
- Supabase is the only production backend.
- The browser may receive only the Supabase URL and publishable key.
- Do not persist access tokens, identity data, roster data, or health data in application-managed browser storage.
- `profiles` contains no authorization-bearing organization or role fields.
- Athlete records and authenticated users remain separate and are linked only through `player_accounts`.
- A membership may hold multiple roles.
- RLS and protected server operations are authoritative; route guards are additional UX controls.
- Coaches may eventually receive availability projections but never clinical detail through foundation capabilities.
- Non-migrated domain modules are disabled in production and remain available only in explicit demo builds.
- Production configuration must fail closed; missing environment variables must never enable mock authentication.
- All exposed Supabase objects require explicit grants and tested RLS.
- Use characterization tests before changing existing business calculations.
- Each task follows red-green-refactor and ends with a focused commit.

---

## File map

### Production application shell

- `src/App.tsx`: compile-time selection between production and demo application entry points.
- `src/app/ProductionApp.tsx`: providers and production route tree.
- `src/app/DemoApp.tsx`: current prototype route tree, moved without behavioral changes.
- `src/app/router/routePolicy.ts`: route-to-capability declarations.
- `src/app/router/RequireAuth.tsx`: authentication boundary.
- `src/app/router/RequireMembership.tsx`: active-organization boundary.
- `src/app/router/RequireCapability.tsx`: capability boundary.
- `src/app/router/ForbiddenPage.tsx`: 403 page.
- `src/app/router/NotFoundPage.tsx`: 404 page.
- `src/app/ErrorBoundary.tsx`: production-safe fatal error boundary.

### Runtime and API

- `src/config/runtime.ts`: explicit production/demo configuration parser.
- `src/config/runtime.test.ts`: fail-closed configuration tests.
- `src/vite-env.d.ts`: typed build variables.
- `src/shared/api/supabase.ts`: the single browser Supabase client.
- `src/shared/api/database.types.ts`: generated database types.
- `.env.example`: documented public and server-only variables.

### Identity and authorization

- `src/modules/auth/authGateway.ts`: narrow wrapper around Supabase Auth.
- `src/modules/auth/authSession.ts`: application-session loader.
- `src/modules/auth/AuthProvider.tsx`: auth-state subscription and query-cache lifecycle.
- `src/modules/auth/useAuth.ts`: typed provider hook.
- `src/modules/auth/LoginPage.tsx`: production login.
- `src/modules/auth/AuthCallbackPage.tsx`: invitation and PKCE callback.
- `src/modules/auth/AccountSetupPage.tsx`: invited-user password and display-name setup.
- `src/modules/auth/MembershipPendingPage.tsx`: authenticated user without active membership.
- `src/modules/authorization/capabilities.ts`: fixed pilot capability mapping.
- `src/modules/authorization/capabilities.test.ts`: complete role matrix.

### Organizations and roster

- `src/modules/organizations/organizationRepository.ts`: membership and organization queries.
- `src/modules/organizations/invitationRepository.ts`: call the invitation Edge Function.
- `src/modules/organizations/OrganizationSettingsPage.tsx`: owner-only organization settings.
- `src/modules/organizations/MembersPage.tsx`: owner-only invitations and role management.
- `src/modules/roster/rosterRepository.ts`: team, athlete, and assignment operations.
- `src/modules/roster/RosterPage.tsx`: roster list and team filtering.
- `src/modules/roster/RosterAdminPage.tsx`: owner/coach roster mutations.
- `src/modules/roster/components/PlayerEditor.tsx`: validated athlete editing.
- `src/modules/roster/components/TeamEditor.tsx`: validated team editing.

### Supabase

- `supabase/config.toml`: local project configuration.
- `supabase/migrations/20260725000000_platform_schema.sql`: clean platform schema.
- `supabase/migrations/20260725000100_platform_security.sql`: grants, authorization helpers, RLS, and audit protections.
- `supabase/migrations/20260725000200_platform_commands.sql`: audited organization and roster commands plus invitation acceptance.
- `supabase/seed.sql`: deterministic local organizations, users, memberships, teams, and athletes.
- `supabase/tests/database/001_platform_rls.test.sql`: pgTAP authorization matrix.
- `supabase/tests/database/002_platform_integrity.test.sql`: tenant-integrity constraints.
- `supabase/functions/invite-member/index.ts`: owner-authorized invitation operation.
- `supabase/functions/_shared/authz.ts`: Edge Function caller validation.
- `supabase/functions/_shared/cors.ts`: explicit allowed-origin response headers.

### Operations and verification

- `scripts/bootstrap-owner.ts`: idempotent first-organization provisioning.
- `tests/e2e/auth.setup.ts`: Playwright authenticated state generation.
- `tests/e2e/authorization.spec.ts`: route and data-isolation browser checks.
- `tests/e2e/roster.spec.ts`: owner and coach roster flows.
- `playwright.config.ts`: local E2E configuration.
- `.github/workflows/ci.yml`: clean install, static analysis, unit tests, database tests, build, and E2E.
- `vercel.json`: SPA rewrite and security headers.
- `docs/operations/bootstrap-and-environments.md`: bootstrap, environment separation, and recovery checks.

---

### Task 1: Reproducible dependency and test baseline

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `vitest.config.ts`
- Create: `src/test/setup.ts`
- Create: `src/test/smoke.test.ts`

**Interfaces:**
- Consumes: existing npm project
- Produces: `npm ci`, `npm run typecheck`, `npm test`, `npm run test:db`, `npm run test:e2e`, and `npm run verify`

- [ ] **Step 1: Reproduce the clean-install failure**

Run:

```powershell
npm ci
```

Expected: FAIL because the committed lockfile is not synchronized with `package.json`; preserve the terminal output as verification evidence for the task.

- [ ] **Step 2: Repair the lockfile and install the verification toolchain**

Run:

```powershell
npm install --package-lock-only
npm install --save-dev vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test supabase tsx
```

Expected: `package.json` and `package-lock.json` change; install completes without a lock mismatch.

- [ ] **Step 3: Add exact scripts**

Update `package.json` scripts to include:

```json
{
  "typecheck": "tsc -b --pretty false",
  "test": "vitest run",
  "test:watch": "vitest",
  "test:coverage": "vitest run --coverage",
  "test:db": "supabase test db",
  "test:e2e": "playwright test",
  "verify": "npm run typecheck && npm run test && npm run build"
}
```

Keep the existing `dev`, `build`, `lint`, and `preview` scripts.

- [ ] **Step 4: Write the first test before adding Vitest configuration**

Create `src/test/smoke.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

describe('test harness', () => {
  it('runs TypeScript tests', () => {
    expect({ platform: 'supabase', frontend: 'vite' }).toEqual({
      platform: 'supabase',
      frontend: 'vite',
    });
  });
});
```

- [ ] **Step 5: Run the test and verify the environment failure**

Run:

```powershell
npm test
```

Expected: FAIL because the jsdom setup and alias-aware Vitest configuration do not exist.

- [ ] **Step 6: Configure Vitest**

Create `vitest.config.ts`:

```ts
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: [
      'src/**/*.test.{ts,tsx}',
      'scripts/**/*.test.ts',
      'supabase/functions/**/*.test.ts',
    ],
    clearMocks: true,
    restoreMocks: true,
  },
});
```

Create `src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 7: Verify clean install and test baseline**

Run:

```powershell
npm ci
npm test
npm run typecheck
```

Expected: clean install succeeds, smoke test passes, and typecheck reports only pre-existing errors if TypeScript compilation differs from the current successful build. Do not suppress new errors.

- [ ] **Step 8: Commit**

```powershell
git add package.json package-lock.json vitest.config.ts src/test/setup.ts src/test/smoke.test.ts
git commit -m "test: establish reproducible verification baseline"
```

---

### Task 2: Fail-closed runtime modes and one Supabase client

**Files:**
- Create: `src/config/runtime.ts`
- Create: `src/config/runtime.test.ts`
- Create: `src/vite-env.d.ts`
- Create: `src/shared/api/supabase.ts`
- Create: `.env.example`
- Modify: `vite.config.ts`
- Deprecate after production entry-point migration: `src/lib/supabaseClient.ts`

**Interfaces:**
- Produces: `parseRuntimeConfig(mode, env): RuntimeConfig`
- Produces: `runtimeConfig: RuntimeConfig`
- Produces: `getSupabaseBrowserClient(): SupabaseClient<Database>`
- Consumes later: generated `Database` type from Task 6

- [ ] **Step 1: Write configuration tests**

Create `src/config/runtime.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { parseRuntimeConfig } from './runtime';

describe('parseRuntimeConfig', () => {
  it('rejects missing production Supabase configuration', () => {
    expect(() => parseRuntimeConfig('production', {})).toThrow(
      'Production requires VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY',
    );
  });

  it('accepts only explicit demo mode without Supabase', () => {
    expect(parseRuntimeConfig('demo', {})).toEqual({
      mode: 'demo',
      supabase: null,
    });
  });

  it('returns public production configuration', () => {
    expect(
      parseRuntimeConfig('production', {
        VITE_SUPABASE_URL: 'https://project.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      }),
    ).toEqual({
      mode: 'production',
      supabase: {
        url: 'https://project.supabase.co',
        publishableKey: 'sb_publishable_test',
      },
    });
  });
});
```

- [ ] **Step 2: Run tests and verify failure**

Run:

```powershell
npm test -- src/config/runtime.test.ts
```

Expected: FAIL because `runtime.ts` does not exist.

- [ ] **Step 3: Implement the runtime parser**

Create `src/config/runtime.ts`:

```ts
export type RuntimeConfig =
  | { mode: 'demo'; supabase: null }
  | {
      mode: 'production';
      supabase: { url: string; publishableKey: string };
    };

type RuntimeEnvironment = Record<string, string | undefined>;

export function parseRuntimeConfig(
  mode: string,
  env: RuntimeEnvironment,
): RuntimeConfig {
  if (mode === 'demo') {
    return { mode: 'demo', supabase: null };
  }

  const url = env.VITE_SUPABASE_URL?.trim();
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) {
    throw new Error(
      'Production requires VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY',
    );
  }

  return {
    mode: 'production',
    supabase: { url, publishableKey },
  };
}

export const runtimeConfig = parseRuntimeConfig(import.meta.env.MODE, import.meta.env);
```

- [ ] **Step 4: Type the public environment**

Create `src/vite-env.d.ts`:

```ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

- [ ] **Step 5: Add the single browser client**

Create `src/shared/api/supabase.ts`:

```ts
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { runtimeConfig } from '@/config/runtime';

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient {
  if (runtimeConfig.mode !== 'production') {
    throw new Error('Supabase is unavailable in demo mode');
  }

  browserClient ??= createClient(
    runtimeConfig.supabase.url,
    runtimeConfig.supabase.publishableKey,
  );

  return browserClient;
}
```

Task 5 generates `Database` and updates this file to `SupabaseClient<Database>` in the same commit that introduces typed repositories.

- [ ] **Step 6: Document environments and explicit demo command**

Add `.env.example`:

```dotenv
# Public browser values
VITE_SUPABASE_URL=https://example.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_example_not_a_real_key

# Server-only values used by bootstrap scripts or protected functions.
# Never prefix these with VITE_ and never add real values to this file.
SUPABASE_SERVICE_ROLE_KEY=example_not_a_real_service_role_key
SUPABASE_URL=https://example.supabase.co
INVITE_REDIRECT_URL=http://127.0.0.1:5173/auth/callback
ALLOWED_ORIGINS=http://127.0.0.1:5173,http://127.0.0.1:4173
BOOTSTRAP_OWNER_EMAIL=owner@example.com
BOOTSTRAP_ORGANIZATION_NAME=Example Club
BOOTSTRAP_ORGANIZATION_SLUG=example-club
```

Add `"dev:demo": "vite --mode demo"` and `"build:demo": "tsc -b && vite build --mode demo"` to `package.json`.

- [ ] **Step 7: Verify**

Run:

```powershell
npm test -- src/config/runtime.test.ts
npm run typecheck
```

Expected: three configuration tests pass and no new TypeScript errors appear.

- [ ] **Step 8: Commit**

```powershell
git add .env.example package.json package-lock.json vite.config.ts src/config src/vite-env.d.ts src/shared/api
git commit -m "feat: add fail-closed runtime configuration"
```

---

### Task 3: Clean tenant-safe platform schema

**Files:**
- Delete: existing `supabase/migrations/*.sql`
- Create: `supabase/config.toml`
- Create: `supabase/migrations/20260725000000_platform_schema.sql`
- Replace: `supabase/seed.sql`
- Create: `supabase/tests/database/002_platform_integrity.test.sql`

**Interfaces:**
- Produces tables: `profiles`, `organizations`, `organization_memberships`, `membership_roles`, `organization_invitations`, `teams`, `players`, `player_accounts`, `team_players`, `team_staff`, `audit_log`
- Produces enums: `organization_status`, `membership_status`, `organization_role`, `sport_type`
- Produces composite keys used by Task 4 RLS and Task 6 repositories

- [ ] **Step 1: Create the integrity test first**

Create `supabase/tests/database/002_platform_integrity.test.sql` with pgTAP assertions:

```sql
begin;
select plan(6);

select has_table('public', 'organization_memberships');
select has_table('public', 'player_accounts');
select has_pk('public', 'players');
select col_is_pk('public', 'profiles', array['id']);
select has_index('public', 'organization_memberships', 'organization_memberships_org_user_key');
select has_index('public', 'team_players', 'team_players_pkey');

select * from finish();
rollback;
```

- [ ] **Step 2: Run the database test and verify failure**

Run:

```powershell
npx supabase start
npm run test:db
```

Expected: FAIL because the clean platform schema does not exist.

- [ ] **Step 3: Replace prototype migrations with the platform baseline**

Create `20260725000000_platform_schema.sql` using this structure and exact invariants:

```sql
create extension if not exists pgcrypto;
create schema if not exists app_private;

create type public.organization_status as enum ('active', 'suspended');
create type public.membership_status as enum ('invited', 'active', 'suspended', 'left');
create type public.organization_role as enum (
  'owner', 'coach', 'medical', 'nutritionist', 'analyst', 'player'
);
create type public.sport_type as enum ('rugby', 'hockey');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 120),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  slug text not null unique check (slug = lower(slug)),
  status public.organization_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status public.membership_status not null default 'invited',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id),
  unique (organization_id, id)
);

create table public.membership_roles (
  organization_id uuid not null,
  membership_id uuid not null,
  role public.organization_role not null,
  created_at timestamptz not null default now(),
  primary key (membership_id, role),
  foreign key (organization_id, membership_id)
    references public.organization_memberships(organization_id, id)
    on delete cascade
);

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email_normalized text not null check (email_normalized = lower(email_normalized)),
  roles public.organization_role[] not null check (cardinality(roles) > 0),
  status text not null check (status in ('pending', 'accepted', 'revoked', 'expired')),
  provider_invitation_id text,
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index organization_invitations_one_pending
  on public.organization_invitations (organization_id, email_normalized)
  where status = 'pending';

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  normalized_name text generated always as (lower(trim(name))) stored,
  sport public.sport_type not null,
  category text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, normalized_name)
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 160),
  date_of_birth date,
  sport public.sport_type not null,
  position text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);

create table public.player_accounts (
  organization_id uuid not null,
  player_id uuid not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (organization_id, player_id),
  unique (organization_id, user_id),
  foreign key (organization_id, player_id)
    references public.players(organization_id, id)
    on delete cascade,
  foreign key (organization_id, user_id)
    references public.organization_memberships(organization_id, user_id)
    on delete cascade
);

create table public.team_players (
  organization_id uuid not null,
  team_id uuid not null,
  player_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (organization_id, team_id, player_id),
  foreign key (organization_id, team_id)
    references public.teams(organization_id, id)
    on delete cascade,
  foreign key (organization_id, player_id)
    references public.players(organization_id, id)
    on delete cascade
);

create table public.team_staff (
  organization_id uuid not null,
  team_id uuid not null,
  membership_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (organization_id, team_id, membership_id),
  foreign key (organization_id, team_id)
    references public.teams(organization_id, id)
    on delete cascade,
  foreign key (organization_id, membership_id)
    references public.organization_memberships(organization_id, id)
    on delete cascade
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id),
  actor_user_id uuid references auth.users(id),
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index organization_memberships_user_status_idx
  on public.organization_memberships (user_id, status);
create index membership_roles_org_role_idx
  on public.membership_roles (organization_id, role);
create index players_org_active_idx
  on public.players (organization_id, active);
create index teams_org_active_idx
  on public.teams (organization_id, active);
create index audit_log_org_created_idx
  on public.audit_log (organization_id, created_at desc);
```

Add a non-privileged `updated_at` trigger function with `set search_path = ''` and attach it to mutable tables.

- [ ] **Step 4: Add deterministic local seed data**

Replace `supabase/seed.sql` with fixed UUID fixtures for two organizations and every role. Use these identifiers consistently in seed and database tests:

```text
organization_one       10000000-0000-4000-8000-000000000001
organization_two       10000000-0000-4000-8000-000000000002
owner_user              20000000-0000-4000-8000-000000000001
coach_user              20000000-0000-4000-8000-000000000002
medical_user            20000000-0000-4000-8000-000000000003
nutritionist_user       20000000-0000-4000-8000-000000000004
analyst_user            20000000-0000-4000-8000-000000000005
player_user             20000000-0000-4000-8000-000000000006
unaffiliated_user       20000000-0000-4000-8000-000000000007
suspended_user          20000000-0000-4000-8000-000000000008
second_org_owner_user   20000000-0000-4000-8000-000000000009
team_one                30000000-0000-4000-8000-000000000001
team_two                30000000-0000-4000-8000-000000000002
player_one              40000000-0000-4000-8000-000000000001
player_two              40000000-0000-4000-8000-000000000002
```

Create local `auth.users` rows using confirmed `owner@example.test`, `coach@example.test`, `medical@example.test`, `nutritionist@example.test`, `analyst@example.test`, `player@example.test`, `unaffiliated@example.test`, `suspended@example.test`, and `second-owner@example.test` accounts. Use the password `Local-Test-Only-2026!` only in local seed and E2E fixtures. Insert deterministic memberships, roles, teams, players, and player-account links. Do not include production-like DNI or medical records.

Seed Auth identities with:

```sql
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
select
  '00000000-0000-0000-0000-000000000000',
  fixture.id,
  'authenticated',
  'authenticated',
  fixture.email,
  crypt('Local-Test-Only-2026!', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('display_name', fixture.display_name),
  now(),
  now()
from (
  values
    ('20000000-0000-4000-8000-000000000001'::uuid, 'owner@example.test', 'Owner Local'),
    ('20000000-0000-4000-8000-000000000002'::uuid, 'coach@example.test', 'Coach Local'),
    ('20000000-0000-4000-8000-000000000003'::uuid, 'medical@example.test', 'Medical Local'),
    ('20000000-0000-4000-8000-000000000004'::uuid, 'nutritionist@example.test', 'Nutrition Local'),
    ('20000000-0000-4000-8000-000000000005'::uuid, 'analyst@example.test', 'Analyst Local'),
    ('20000000-0000-4000-8000-000000000006'::uuid, 'player@example.test', 'Player Local'),
    ('20000000-0000-4000-8000-000000000007'::uuid, 'unaffiliated@example.test', 'Unaffiliated Local'),
    ('20000000-0000-4000-8000-000000000008'::uuid, 'suspended@example.test', 'Suspended Local'),
    ('20000000-0000-4000-8000-000000000009'::uuid, 'second-owner@example.test', 'Second Owner Local')
) as fixture(id, email, display_name);
```

- [ ] **Step 5: Reset and verify integrity**

Run:

```powershell
npx supabase db reset
npm run test:db
```

Expected: six integrity assertions pass and all migrations apply from an empty database.

- [ ] **Step 6: Commit**

```powershell
git add supabase/config.toml supabase/migrations supabase/seed.sql supabase/tests/database/002_platform_integrity.test.sql
git commit -m "feat: create tenant-safe platform schema"
```

---

### Task 4: Explicit grants, RLS, immutable authorization, and audited commands

**Files:**
- Create: `supabase/migrations/20260725000100_platform_security.sql`
- Create: `supabase/migrations/20260725000200_platform_commands.sql`
- Create: `supabase/tests/database/001_platform_rls.test.sql`

**Interfaces:**
- Produces SQL functions:
  - `app_private.is_active_member(target_organization_id uuid) returns boolean`
  - `app_private.has_org_role(target_organization_id uuid, allowed_roles public.organization_role[]) returns boolean`
  - `app_private.is_linked_player(target_organization_id uuid, target_player_id uuid) returns boolean`
- Produces RPC commands:
  - `public.create_player(...)`
  - `public.update_player(...)`
  - `public.archive_player(...)`
  - `public.create_team(...)`
  - `public.assign_player_to_team(...)`
  - `public.update_organization(...)`
  - `public.set_membership_roles(...)`
  - `public.accept_invitation()`
- Consumes: platform schema from Task 3

- [ ] **Step 1: Write escalation and isolation tests**

Create `001_platform_rls.test.sql` with fixtures from the seed and assertions that:

```sql
begin;
select plan(20);

-- Authenticate as the fixed owner fixture.
select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
-- and set local role authenticated before each access assertion.

select is_empty(
  $$ select id from public.organizations
     where id = '10000000-0000-4000-8000-000000000002' $$,
  'owner cannot read another organization'
);

select throws_ok(
  $$ update public.organization_memberships
     set status = 'active'
     where user_id = auth.uid() $$,
  '42501',
  null,
  'member cannot update own membership'
);

select throws_ok(
  $$ select public.assign_player_to_team(
       '10000000-0000-4000-8000-000000000001',
       '30000000-0000-4000-8000-000000000001',
       '40000000-0000-4000-8000-000000000002'
     ) $$,
  '23503',
  null,
  'cross-organization team assignment is rejected'
);

select results_eq(
  $$ select count(*)::bigint
     from public.audit_log
     where action = 'player.created' $$,
  $$ values (0::bigint) $$,
  'direct callers cannot forge audit records'
);

select * from finish();
rollback;
```

The first 16 assertions must cover exactly:

| Assertion | Expected |
|---|---|
| anonymous organization read | denied |
| unaffiliated organization read | empty |
| suspended member organization read | empty |
| owner reads own organization | one row |
| owner reads second organization | empty |
| coach creates player through RPC | succeeds and adds one audit row |
| coach changes organization settings | denied |
| medical creates player | denied |
| nutritionist creates player | denied |
| analyst creates player | denied |
| linked player reads self | one row |
| linked player reads teammate | empty |
| player opens membership-role rows | empty |
| member updates own roles directly | denied |
| authenticated caller inserts audit row | denied |
| cross-organization team assignment | foreign-key rejection |

- [ ] **Step 2: Run tests and verify denial behavior is not implemented**

Run:

```powershell
npm run test:db
```

Expected: RLS tests fail because grants, helpers, and policies are absent.

- [ ] **Step 3: Implement protected helper functions**

Add to `20260725000100_platform_security.sql`:

```sql
create or replace function app_private.is_active_member(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships membership
    where membership.organization_id = target_organization_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
  );
$$;

create or replace function app_private.has_org_role(
  target_organization_id uuid,
  allowed_roles public.organization_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships membership
    join public.membership_roles assigned
      on assigned.organization_id = membership.organization_id
     and assigned.membership_id = membership.id
    where membership.organization_id = target_organization_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and assigned.role = any(allowed_roles)
  );
$$;

create or replace function app_private.is_linked_player(
  target_organization_id uuid,
  target_player_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.player_accounts account
    join public.organization_memberships membership
      on membership.organization_id = account.organization_id
     and membership.user_id = account.user_id
    where account.organization_id = target_organization_id
      and account.player_id = target_player_id
      and account.user_id = (select auth.uid())
      and membership.status = 'active'
  );
$$;

revoke all on schema app_private from public, anon;
grant usage on schema app_private to authenticated;
revoke execute on all functions in schema app_private from public, anon;
grant execute on function app_private.is_active_member(uuid) to authenticated;
grant execute on function app_private.has_org_role(uuid, public.organization_role[]) to authenticated;
grant execute on function app_private.is_linked_player(uuid, uuid) to authenticated;
```

- [ ] **Step 4: Add explicit grants and RLS**

Enable RLS on every public table. Grant `SELECT` only where reading is supported and mutation privileges only where policies permit them:

```sql
grant select, update (display_name, avatar_url) on public.profiles to authenticated;
grant select on public.organizations to authenticated;
grant select on public.organization_memberships, public.membership_roles to authenticated;
grant select on public.organization_invitations to authenticated;
grant select on public.teams, public.players to authenticated;
grant select on public.player_accounts, public.team_players, public.team_staff to authenticated;
grant select on public.audit_log to authenticated;

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.membership_roles enable row level security;
alter table public.organization_invitations enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.player_accounts enable row level security;
alter table public.team_players enable row level security;
alter table public.team_staff enable row level security;
alter table public.audit_log enable row level security;
```

Create named policies with these exact predicates:

| Table and operation | Predicate |
|---|---|
| `profiles SELECT` | own profile, or profile user shares an active organization with caller |
| `profiles UPDATE` | `id = auth.uid()`; revoke update permission on every column except `display_name` and `avatar_url` |
| `organizations SELECT` | `is_active_member(id)` |
| `organizations UPDATE` | `has_org_role(id, ARRAY['owner'])` in both `USING` and `WITH CHECK` |
| memberships and roles `SELECT` | active member sees non-sensitive membership and role rows from their organization; owner-only Auth emails come from Task 9 |
| invitations all operations | owner role in invitation organization |
| teams and players `SELECT` | active organization member; player rows additionally allow only linked self when caller has no staff role |
| teams and players mutations | owner or coach in both `USING` and `WITH CHECK` |
| assignment mutations | owner or coach and matching `organization_id` |
| audit log `SELECT` | owner |

Create `public.member_directory` with `security_invoker = true` and only `organization_id`, `user_id`, `display_name`, active roles, and team names. Grant `SELECT` to authenticated and add no email, birth date, or identity document.

Revoke all table privileges from `anon`. Revoke direct `INSERT`, `UPDATE`, and `DELETE` on `audit_log` from `authenticated`; audit writes occur only through protected commands.

- [ ] **Step 5: Implement audited command functions**

Create `20260725000200_platform_commands.sql`. Every command is `SECURITY DEFINER`, uses `set search_path = ''`, checks `auth.uid()`, calls `app_private.has_org_role`, writes the domain row and matching audit event in one transaction, and returns only the affected public row.

The command contracts are:

```sql
public.create_player(
  target_organization_id uuid,
  player_full_name text,
  player_date_of_birth date,
  player_sport public.sport_type,
  player_position text
) returns public.players

public.update_player(
  target_organization_id uuid,
  target_player_id uuid,
  player_full_name text,
  player_date_of_birth date,
  player_sport public.sport_type,
  player_position text
) returns public.players

public.archive_player(
  target_organization_id uuid,
  target_player_id uuid
) returns void

public.create_team(
  target_organization_id uuid,
  team_name text,
  team_sport public.sport_type,
  team_category text
) returns public.teams

public.assign_player_to_team(
  target_organization_id uuid,
  target_team_id uuid,
  target_player_id uuid
) returns void

public.update_organization(
  target_organization_id uuid,
  organization_name text,
  organization_slug text
) returns public.organizations

public.set_membership_roles(
  target_organization_id uuid,
  target_membership_id uuid,
  assigned_roles public.organization_role[]
) returns void

public.accept_invitation() returns uuid
```

Roster commands accept `owner` or `coach`; organization and membership commands accept only `owner`. `set_membership_roles` rejects an empty role array and refuses to remove the last owner role in an active organization.

`accept_invitation()` requires an authenticated user, reads that user's normalized email from `auth.users`, finds non-expired pending invitations for that email, creates active memberships and requested roles, marks invitations accepted with `accepted_user_id` and `accepted_at`, writes `member.invitation_accepted`, and returns the selected organization ID. It accepts no user ID, email, organization ID, or role from the client.

After creation, revoke and grant each application function explicitly:

```sql
revoke execute on function public.create_player(uuid, text, date, public.sport_type, text) from public, anon;
revoke execute on function public.update_player(uuid, uuid, text, date, public.sport_type, text) from public, anon;
revoke execute on function public.archive_player(uuid, uuid) from public, anon;
revoke execute on function public.create_team(uuid, text, public.sport_type, text) from public, anon;
revoke execute on function public.assign_player_to_team(uuid, uuid, uuid) from public, anon;
revoke execute on function public.update_organization(uuid, text, text) from public, anon;
revoke execute on function public.set_membership_roles(uuid, uuid, public.organization_role[]) from public, anon;
revoke execute on function public.accept_invitation() from public, anon;
grant execute on function public.create_player(uuid, text, date, public.sport_type, text) to authenticated;
grant execute on function public.update_player(uuid, uuid, text, date, public.sport_type, text) to authenticated;
grant execute on function public.archive_player(uuid, uuid) to authenticated;
grant execute on function public.create_team(uuid, text, public.sport_type, text) to authenticated;
grant execute on function public.assign_player_to_team(uuid, uuid, uuid) to authenticated;
grant execute on function public.update_organization(uuid, text, text) to authenticated;
grant execute on function public.set_membership_roles(uuid, uuid, public.organization_role[]) to authenticated;
grant execute on function public.accept_invitation() to authenticated;
```

Add `app_private.handle_new_auth_user()` as an `AFTER INSERT` trigger on `auth.users`. It creates only a profile from safe display metadata or the email prefix; creation of an Auth user is not treated as invitation acceptance.

Add `accepted_user_id uuid references auth.users(id)` to `organization_invitations` in the same migration. Revoke direct execution of the trigger function from all API roles. Add pgTAP coverage proving:

- Auth user creation produces a profile but no membership;
- an invited authenticated user calling `accept_invitation()` receives the requested active membership;
- an uninvited authenticated user calling `accept_invitation()` receives a controlled `P0001` error;
- a second call by the accepted user returns the same organization without duplicate rows.

- [ ] **Step 6: Verify the role matrix and audited commands**

Run:

```powershell
npx supabase db reset
npm run test:db
```

Expected: all 20 RLS/command/invitation assertions and six integrity assertions pass.

- [ ] **Step 7: Run advisors**

Run:

```powershell
npx supabase db lint --local --level warning
```

Expected: no RLS-disabled exposed table, unsafe function `search_path`, or missing primary-key warning.

- [ ] **Step 8: Commit**

```powershell
git add supabase/migrations/20260725000100_platform_security.sql supabase/migrations/20260725000200_platform_commands.sql supabase/tests/database
git commit -m "feat: enforce tenant authorization and audited commands"
```

---

### Task 5: Generated database types and typed repositories

**Files:**
- Generate: `src/shared/api/database.types.ts`
- Create: `src/modules/organizations/organization.types.ts`
- Create: `src/modules/organizations/organizationRepository.ts`
- Create: `src/modules/roster/roster.types.ts`
- Create: `src/modules/roster/rosterRepository.ts`
- Create: `src/modules/roster/rosterMappers.ts`
- Create: `src/modules/roster/rosterMappers.test.ts`

**Interfaces:**
- Produces: `OrganizationSummary`, `ActiveMembership`, `Player`, `Team`
- Produces: `createOrganizationRepository(client)`
- Produces: `createRosterRepository(client)`
- Consumes: generated `Database`, authenticated Supabase client, active organization ID

- [ ] **Step 1: Generate schema types**

Run:

```powershell
npx supabase gen types typescript --local
```

Capture the generated output in `src/shared/api/database.types.ts` and do not manually edit generated table declarations.

- [ ] **Step 2: Write mapper tests**

Create `rosterMappers.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { mapPlayerRow } from './rosterMappers';

describe('mapPlayerRow', () => {
  it('preserves the database birth-date contract', () => {
    expect(
      mapPlayerRow({
        id: 'player-1',
        organization_id: 'org-1',
        full_name: 'Ana Pérez',
        date_of_birth: '2001-02-03',
        sport: 'hockey',
        position: 'Arquera',
        active: true,
        created_at: '2026-07-25T00:00:00Z',
        updated_at: '2026-07-25T00:00:00Z',
      }),
    ).toMatchObject({
      id: 'player-1',
      organizationId: 'org-1',
      fullName: 'Ana Pérez',
      dateOfBirth: '2001-02-03',
    });
  });
});
```

- [ ] **Step 3: Run the mapper test and verify failure**

Run:

```powershell
npm test -- src/modules/roster/rosterMappers.test.ts
```

Expected: FAIL because the mapper does not exist.

- [ ] **Step 4: Implement domain types and mappers**

Define:

```ts
export interface Player {
  id: string;
  organizationId: string;
  fullName: string;
  dateOfBirth: string | null;
  sport: 'rugby' | 'hockey';
  position: string | null;
  active: boolean;
}

export interface Team {
  id: string;
  organizationId: string;
  name: string;
  sport: 'rugby' | 'hockey';
  category: string | null;
  active: boolean;
}
```

Implement `mapPlayerRow` and `mapTeamRow` as total, side-effect-free transformations. Never introduce the legacy `birth_date` property.

- [ ] **Step 5: Implement repository factories**

`createRosterRepository(client)` returns:

```ts
interface RosterRepository {
  listPlayers(organizationId: string): Promise<Player[]>;
  createPlayer(input: Omit<Player, 'id' | 'active'>): Promise<Player>;
  updatePlayer(player: Player): Promise<Player>;
  archivePlayer(organizationId: string, playerId: string): Promise<void>;
  listTeams(organizationId: string): Promise<Team[]>;
  createTeam(input: Omit<Team, 'id' | 'active'>): Promise<Team>;
  assignPlayer(
    organizationId: string,
    teamId: string,
    playerId: string,
  ): Promise<void>;
}
```

Every read query includes `.eq('organization_id', organizationId)` even though RLS also enforces scope. Every mutation uses the matching audited RPC from Task 4; repositories never insert or update roster tables directly. Throw a typed `RepositoryError` when Supabase returns an error; do not silently return mock data.

- [ ] **Step 6: Verify**

Run:

```powershell
npm test -- src/modules/roster/rosterMappers.test.ts
npm run typecheck
```

Expected: mapper test passes and repositories compile against generated types.

- [ ] **Step 7: Commit**

```powershell
git add src/shared/api src/modules/organizations src/modules/roster
git commit -m "feat: add typed platform repositories"
```

---

### Task 6: Supabase-owned session and application auth state

**Files:**
- Create: `src/modules/auth/auth.types.ts`
- Create: `src/modules/auth/authGateway.ts`
- Create: `src/modules/auth/authSession.ts`
- Create: `src/modules/auth/authSession.test.ts`
- Create: `src/modules/auth/AuthProvider.tsx`
- Create: `src/modules/auth/useAuth.ts`
- Create: `src/modules/auth/LoginPage.tsx`
- Create: `src/modules/auth/AuthCallbackPage.tsx`
- Create: `src/modules/auth/AccountSetupPage.tsx`
- Create: `src/modules/auth/MembershipPendingPage.tsx`

**Interfaces:**
- Produces: `AppSession`
- Produces: `loadAppSession(gateway, user): Promise<AppSession>`
- Produces: `AuthProvider` and `useAuth()`
- Produces: invitation callback that invokes `accept_invitation()` after verified authentication
- Consumes: Supabase Auth user, profile, memberships, and roles

- [ ] **Step 1: Write session tests with a fake gateway**

Create `authSession.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { loadAppSession } from './authSession';

describe('loadAppSession', () => {
  it('returns membership-pending without an active membership', async () => {
    const gateway = {
      getProfile: async () => ({ id: 'user-1', displayName: 'Test User' }),
      getActiveMemberships: async () => [],
    };

    await expect(
      loadAppSession(gateway, { id: 'user-1', email: 'test@example.com' }),
    ).resolves.toMatchObject({
      status: 'membership-pending',
      userId: 'user-1',
    });
  });

  it('selects the only active organization', async () => {
    const gateway = {
      getProfile: async () => ({ id: 'user-1', displayName: 'Owner' }),
      getActiveMemberships: async () => [
        {
          id: 'membership-1',
          organizationId: 'org-1',
          organizationName: 'Club Uno',
          roles: ['owner'],
        },
      ],
    };

    await expect(
      loadAppSession(gateway, { id: 'user-1', email: 'owner@example.com' }),
    ).resolves.toMatchObject({
      status: 'active',
      activeOrganizationId: 'org-1',
      roles: ['owner'],
    });
  });
});
```

- [ ] **Step 2: Run tests and verify failure**

Run:

```powershell
npm test -- src/modules/auth/authSession.test.ts
```

Expected: FAIL because the session loader is absent.

- [ ] **Step 3: Implement the gateway and session loader**

Define the discriminated union:

```ts
export type AppSession =
  | { status: 'signed-out' }
  | {
      status: 'membership-pending';
      userId: string;
      email: string;
      displayName: string;
    }
  | {
      status: 'active';
      userId: string;
      email: string;
      displayName: string;
      activeMembershipId: string;
      activeOrganizationId: string;
      activeOrganizationName: string;
      roles: OrganizationRole[];
    };
```

`loadAppSession` must select the single active membership for the pilot. If more than one exists, select the first stable ordering by organization name and log a non-sensitive warning; multi-organization UI is deferred.

- [ ] **Step 4: Implement AuthProvider**

The provider:

1. calls `supabase.auth.getUser()` for verified identity;
2. subscribes to `onAuthStateChange`;
3. loads the application session through `loadAppSession`;
4. clears React Query on sign-out or user change;
5. exposes `signIn(email, password)` and `signOut()`;
6. never stores tokens or passwords in component state beyond the active submit event.

- [ ] **Step 5: Implement production login, invitation callback, account setup, and pending screen**

`LoginPage` renders email and password inputs, disables duplicate submission, uses a generic invalid-credentials message, and has no bypass button. `MembershipPendingPage` displays the signed-in email and a sign-out action without issuing tenant queries.

`AuthCallbackPage` reads the PKCE `code` query parameter, calls `supabase.auth.exchangeCodeForSession(code)`, invokes `supabase.rpc('accept_invitation')`, reloads the application session, and redirects to `/account/setup`. Missing, expired, or reused codes render a safe recovery link to `/login`.

`AccountSetupPage` requires authentication, accepts a 1–120 character display name and a password of at least 12 characters, calls `supabase.auth.updateUser({ password })`, updates only `profiles.display_name`, and redirects to `/`. It never logs or persists the password.

- [ ] **Step 6: Verify**

Run:

```powershell
npm test -- src/modules/auth/authSession.test.ts
npm run typecheck
```

Expected: both session tests pass and no application-managed token type exists in the new module.

- [ ] **Step 7: Commit**

```powershell
git add src/modules/auth
git commit -m "feat: replace app-managed tokens with Supabase sessions"
```

---

### Task 7: Capability model and route guards

**Files:**
- Create: `src/modules/authorization/capabilities.ts`
- Create: `src/modules/authorization/capabilities.test.ts`
- Create: `src/app/router/RequireAuth.tsx`
- Create: `src/app/router/RequireMembership.tsx`
- Create: `src/app/router/RequireCapability.tsx`
- Create: `src/app/router/ForbiddenPage.tsx`
- Create: `src/app/router/NotFoundPage.tsx`
- Create: `src/app/router/routePolicy.ts`

**Interfaces:**
- Produces: `Capability`
- Produces: `can(roles: OrganizationRole[], capability: Capability): boolean`
- Produces: composable React Router guards
- Consumes: `useAuth()` from Task 6

- [ ] **Step 1: Write the full fixed-role matrix**

Create `capabilities.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { can, type Capability } from './capabilities';
import type { OrganizationRole } from '@/modules/auth/auth.types';

const allRoles = [
  'owner',
  'coach',
  'medical',
  'nutritionist',
  'analyst',
  'player',
] as const satisfies readonly OrganizationRole[];

const expected: Record<Capability, readonly OrganizationRole[]> = {
  'organization.read': ['owner', 'coach', 'medical', 'nutritionist', 'analyst', 'player'],
  'organization.update': ['owner'],
  'members.manage': ['owner'],
  'directory.read-limited': ['owner', 'coach', 'medical', 'nutritionist', 'analyst'],
  'roster.read-all': ['owner', 'coach', 'medical', 'nutritionist', 'analyst'],
  'roster.read-self': ['player'],
  'roster.manage': ['owner', 'coach'],
  'audit.read': ['owner'],
};

describe('pilot capabilities', () => {
  for (const [capability, roles] of Object.entries(expected)) {
    it(`${capability} matches the approved role matrix`, () => {
      for (const role of allRoles) {
        expect(can([role], capability as Capability)).toBe(roles.includes(role));
      }
    });
  }

  it('unions capabilities for multi-role memberships', () => {
    expect(can(['medical', 'coach'], 'roster.manage')).toBe(true);
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```powershell
npm test -- src/modules/authorization/capabilities.test.ts
```

Expected: FAIL because the capability implementation is missing.

- [ ] **Step 3: Implement the mapping**

Create a readonly role-to-capability mapping and implement `can` with `roles.some`. Do not read permissions from `localStorage`, profile metadata, or URL parameters.

- [ ] **Step 4: Implement guards**

Guard behavior:

```tsx
// RequireCapability core behavior
const { session } = useAuth();
if (session.status !== 'active') return <Navigate to="/login" replace />;
return can(session.roles, capability) ? <Outlet /> : <ForbiddenPage />;
```

`RequireAuth` waits for provider initialization before redirecting. `RequireMembership` sends `membership-pending` sessions to `/membership-pending`. `RequireCapability` renders 403 rather than pretending the route does not exist.

- [ ] **Step 5: Define route policy**

Export:

```ts
export const routePolicy = {
  '/admin/members': 'members.manage',
  '/admin/organization': 'organization.update',
  '/admin/roster': 'roster.manage',
  '/audit': 'audit.read',
} as const satisfies Record<string, Capability>;
```

- [ ] **Step 6: Verify**

Run:

```powershell
npm test -- src/modules/authorization/capabilities.test.ts
npm run typecheck
```

Expected: all capability cases pass.

- [ ] **Step 7: Commit**

```powershell
git add src/modules/authorization src/app/router
git commit -m "feat: enforce fixed pilot capabilities in routes"
```

---

### Task 8: Idempotent owner bootstrap

**Files:**
- Create: `scripts/bootstrap-owner.ts`
- Create: `scripts/bootstrap-owner.test.ts`
- Modify: `package.json`
- Modify: `.gitignore`
- Modify: `.env.example`

**Interfaces:**
- Produces: `buildBootstrapPlan(input): BootstrapPlan`
- Produces CLI: `npm run bootstrap:owner`
- Consumes server-only `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BOOTSTRAP_OWNER_EMAIL`, `BOOTSTRAP_ORGANIZATION_NAME`, `BOOTSTRAP_ORGANIZATION_SLUG`

- [ ] **Step 1: Write normalization and idempotency-plan tests**

```ts
import { describe, expect, it } from 'vitest';
import { buildBootstrapPlan } from './bootstrap-owner';

describe('buildBootstrapPlan', () => {
  it('normalizes email and slug', () => {
    expect(
      buildBootstrapPlan({
        email: ' Owner@Example.COM ',
        organizationName: ' Club Uno ',
        organizationSlug: 'Club-Uno',
      }),
    ).toMatchObject({
      email: 'owner@example.com',
      organizationName: 'Club Uno',
      organizationSlug: 'club-uno',
      roles: ['owner'],
    });
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```powershell
npm test -- scripts/bootstrap-owner.test.ts
```

Expected: FAIL because the bootstrap module is missing. The Task 1 Vitest pattern already includes `scripts/**/*.test.ts`.

- [ ] **Step 3: Implement bootstrap planning and execution**

The command:

1. validates all five server-only variables;
2. creates or retrieves the Auth user through `supabase.auth.admin`;
3. creates or retrieves the organization by slug;
4. upserts the profile, active membership, and owner role;
5. prints organization ID, user ID, and membership ID but never secrets;
6. exits nonzero on partial failure;
7. is safe to run twice and returns the same identifiers.

Use a separate `main()` guarded by `if (import.meta.url === pathToFileURL(process.argv[1]).href)` so tests import pure functions without executing the command.

- [ ] **Step 4: Add script and ignore rules**

Add:

```json
{
  "bootstrap:owner": "tsx scripts/bootstrap-owner.ts"
}
```

Ensure `.env`, `.env.local`, `.env.*.local`, and bootstrap output files are ignored while `.env.example` remains tracked.

- [ ] **Step 5: Verify against local Supabase twice**

Run:

```powershell
npx supabase status
npm run bootstrap:owner
npm run bootstrap:owner
```

Expected: second run reports the same IDs and creates no duplicate membership or role.

- [ ] **Step 6: Commit**

```powershell
git add scripts package.json package-lock.json .gitignore .env.example
git commit -m "feat: add idempotent owner bootstrap"
```

---

### Task 9: Owner-authorized invitation function

**Files:**
- Create: `supabase/functions/_shared/authz.ts`
- Create: `supabase/functions/_shared/authz.test.ts`
- Create: `supabase/functions/_shared/cors.ts`
- Create: `supabase/functions/invite-member/index.ts`
- Create: `supabase/functions/list-members-admin/index.ts`
- Create: `src/modules/organizations/invitationRepository.ts`
- Create: `src/modules/organizations/invitationRepository.test.ts`

**Interfaces:**
- Edge request: `{ organizationId: string; email: string; roles: OrganizationRole[]; teamIds?: string[] }`
- Edge response: `{ invitationId: string; status: 'pending' | 'accepted' }`
- Produces: `assertOwnerMembership(client, userId, organizationId): Promise<void>`
- Produces: `inviteMember(input): Promise<InvitationResult>`
- Produces: `listAdminMembers(organizationId): Promise<AdminMember[]>`

- [ ] **Step 1: Write authorization tests**

Test `assertOwnerMembership` with a fake query gateway:

```ts
it('rejects a caller without an active owner role', async () => {
  const gateway = {
    findActiveRoles: async () => ['coach'],
  };

  await expect(
    assertOwnerMembership(gateway, 'user-1', 'org-1'),
  ).rejects.toThrow('Owner membership required');
});
```

Test input normalization rejects an empty role list, invalid email, unsupported role, and organization mismatch.

- [ ] **Step 2: Run and verify failure**

Run:

```powershell
npm test -- supabase/functions/_shared/authz.test.ts
```

Expected: FAIL because authorization helpers do not exist.

- [ ] **Step 3: Implement the Edge Function**

The function must:

1. allow only configured Vercel preview/production origins;
2. require a bearer JWT;
3. validate the caller using an authenticated Supabase client;
4. confirm active owner membership from current database rows;
5. upsert the pending invitation with normalized email, requested roles, and expiry before creating the Auth user;
6. call `auth.admin.inviteUserByEmail(email, { redirectTo: INVITE_REDIRECT_URL })` only after the invitation row exists;
7. rely on the authenticated `accept_invitation()` RPC after the invitee opens the link; Auth user creation alone never activates membership;
8. write `member.invited` to `audit_log`;
9. return 200 for an equivalent pending or already accepted invitation;
10. mark the invitation revoked if the provider rejects a newly created invitation;
11. return 403 without revealing whether the target email already has an account;
12. keep the service-role client inside the function.

Implement `list-members-admin` with the same JWT and owner checks. It loads active organization membership user IDs, resolves their Auth emails with the service-role admin API, and returns only:

```ts
interface AdminMember {
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  status: 'invited' | 'active' | 'suspended' | 'left';
  roles: OrganizationRole[];
}
```

- [ ] **Step 4: Implement the browser repository**

`invitationRepository.ts` calls:

```ts
const { data, error } = await client.functions.invoke('invite-member', {
  body: input,
});
```

Map 401, 403, 409, validation, and unexpected errors to typed user-safe messages.

The same repository exposes `listAdminMembers`, plus `setMembershipRoles`, which invokes the audited `set_membership_roles` RPC rather than changing `membership_roles` directly.

- [ ] **Step 5: Verify locally**

Run:

```powershell
npx supabase functions serve invite-member --env-file .env.local
```

From a separate terminal, call the function with owner and coach access tokens. Expected: owner receives 200; coach receives 403; neither response includes service credentials or raw database errors.

- [ ] **Step 6: Commit**

```powershell
git add supabase/functions src/modules/organizations
git commit -m "feat: add owner-authorized member invitations"
```

---

### Task 10: Production roster and membership UI

**Files:**
- Create: `src/modules/roster/RosterPage.tsx`
- Create: `src/modules/roster/RosterAdminPage.tsx`
- Create: `src/modules/roster/components/PlayerEditor.tsx`
- Create: `src/modules/roster/components/PlayerEditor.test.tsx`
- Create: `src/modules/roster/components/TeamEditor.tsx`
- Create: `src/modules/organizations/MembersPage.tsx`
- Create: `src/modules/organizations/OrganizationSettingsPage.tsx`

**Interfaces:**
- Consumes: `useAuth`, `can`, `RosterRepository`, `InvitationRepository`
- Produces production flows: list roster, create/edit/archive athlete, create team, assign athlete, invite member

- [ ] **Step 1: Write the player editor test**

```tsx
it('submits the canonical dateOfBirth contract', async () => {
  const onSubmit = vi.fn();
  render(<PlayerEditor organizationId="org-1" onSubmit={onSubmit} />);

  await userEvent.type(screen.getByLabelText('Nombre completo'), 'Ana Pérez');
  await userEvent.type(screen.getByLabelText('Fecha de nacimiento'), '2001-02-03');
  await userEvent.selectOptions(screen.getByLabelText('Deporte'), 'hockey');
  await userEvent.click(screen.getByRole('button', { name: 'Guardar atleta' }));

  expect(onSubmit).toHaveBeenCalledWith(
    expect.objectContaining({
      organizationId: 'org-1',
      fullName: 'Ana Pérez',
      dateOfBirth: '2001-02-03',
      sport: 'hockey',
    }),
  );
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```powershell
npm test -- src/modules/roster/components/PlayerEditor.test.tsx
```

Expected: FAIL because the component is absent.

- [ ] **Step 3: Implement validated editors**

Use controlled inputs with these rules:

- full name: trimmed, 1–160 characters;
- date of birth: optional valid ISO date, not in the future;
- sport: exactly `rugby` or `hockey`;
- position and category: optional, trimmed, maximum 80 characters;
- team name: trimmed, 1–120 characters.

Disable duplicate submission and render field-specific messages.

- [ ] **Step 4: Implement roster queries and mutations**

Use query keys:

```ts
['organization', organizationId, 'players']
['organization', organizationId, 'teams']
['organization', organizationId, 'members']
```

On mutations, invalidate only the matching organization keys. Never use a global, unscoped `['players']` key.

- [ ] **Step 5: Implement membership and invitation UI**

`MembersPage` shows restricted directory data to staff. For owners, it uses `listAdminMembers`, renders an invitation form with email and multi-role selection, and permits role changes through `setMembershipRoles`. Do not expose DNI, date of birth, raw Auth metadata, or service errors.

- [ ] **Step 6: Verify**

Run:

```powershell
npm test -- src/modules/roster/components/PlayerEditor.test.tsx
npm run typecheck
```

Expected: editor test passes and all production pages compile.

- [ ] **Step 7: Commit**

```powershell
git add src/modules/roster src/modules/organizations
git commit -m "feat: add production roster administration"
```

---

### Task 11: Production route tree and legacy isolation

**Files:**
- Create: `src/app/ProductionApp.tsx`
- Create: `src/app/DemoApp.tsx`
- Create: `src/app/ErrorBoundary.tsx`
- Create: `src/app/ErrorBoundary.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/main.tsx`
- Move production-unused packages to `devDependencies`: `axios`, `firebase`, `xlsx`

**Interfaces:**
- Consumes: platform providers and guards from Tasks 2, 6, and 7
- Produces: production route graph without legacy data, AI, Axios, or XLSX modules
- Produces: explicit demo build containing the existing prototype

- [ ] **Step 1: Write the error-boundary test**

```tsx
it('shows a safe recovery screen without rendering raw errors', () => {
  const Thrower = () => {
    throw new Error('secret diagnostic');
  };

  render(
    <AppErrorBoundary>
      <Thrower />
    </AppErrorBoundary>,
  );

  expect(screen.getByText('No pudimos cargar esta pantalla')).toBeInTheDocument();
  expect(screen.queryByText('secret diagnostic')).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```powershell
npm test -- src/app/ErrorBoundary.test.tsx
```

Expected: FAIL because the boundary does not exist.

- [ ] **Step 3: Preserve the existing app as DemoApp**

Move the current route tree from `App.tsx` to `src/app/DemoApp.tsx` without changing its business behavior. Its root must display a persistent `Modo demo — datos ficticios` banner.

- [ ] **Step 4: Implement the production route tree**

`ProductionApp` contains:

```text
/login
/auth/callback
/account/setup
/membership-pending
/
/roster
/admin/roster
/admin/members
/admin/organization
/audit
/*
```

Wrap routes with `RequireAuth`, `RequireMembership`, and `RequireCapability` according to `routePolicy`. The home page identifies non-migrated domains as unavailable rather than linking to demo routes.

- [ ] **Step 5: Add compile-time entry selection**

Implement `App.tsx` so Vite can tree-shake the unused entry:

```tsx
import { lazy, Suspense } from 'react';

const RootApp =
  import.meta.env.MODE === 'demo'
    ? lazy(() => import('@/app/DemoApp'))
    : lazy(() => import('@/app/ProductionApp'));

export default function App() {
  return (
    <Suspense fallback={<div role="status">Cargando AMS…</div>}>
      <RootApp />
    </Suspense>
  );
}
```

Both modules use default exports. Confirm the production manifest contains no Firebase, Axios, XLSX, mock seed, or video-tagging entry.

- [ ] **Step 6: Move demo-only dependencies**

Move `axios`, `firebase`, and `xlsx` from `dependencies` to `devDependencies`. They remain available when building demo mode but are excluded from production dependency auditing. Add a tracked dependency exception note for the demo-only `xlsx` advisory in `docs/operations/bootstrap-and-environments.md`, with the requirement to remove or replace it in the game-sequences migration.

- [ ] **Step 7: Establish the production lint boundary**

Set the primary script to:

```json
{
  "lint": "eslint --no-error-on-unmatched-pattern src/App.tsx src/main.tsx src/app src/config src/modules src/shared scripts vitest.config.ts playwright.config.ts",
  "lint:legacy": "eslint src/pages src/components src/hooks src/lib src/store src/api"
}
```

`npm run lint` is the blocking production gate and must have zero errors. `npm run lint:legacy` remains a visible, non-blocking debt report until each domain moves out of demo. Do not disable rules or add blanket file-level suppressions to make production lint pass.

- [ ] **Step 8: Verify production and demo bundles**

Run:

```powershell
npm run build
npm run build:demo
npm audit --omit=dev
```

Expected:

- both builds succeed;
- the production build has no chunk above Vite's 500 kB warning threshold;
- production output contains no `mock-jwt-token`, Firebase AI initialization, Axios localhost URL, or XLSX module;
- production dependency audit has no high or critical vulnerability.

- [ ] **Step 9: Commit**

```powershell
git add src/App.tsx src/main.tsx src/app src/components/layout/AppShell.tsx package.json package-lock.json docs/operations
git commit -m "feat: isolate production app from legacy demo"
```

---

### Task 12: Browser authorization and roster verification

**Files:**
- Create: `playwright.config.ts`
- Create: `tests/e2e/auth.setup.ts`
- Create: `tests/e2e/authorization.spec.ts`
- Create: `tests/e2e/roster.spec.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: local Supabase seed users and production dev server
- Produces: browser proof for owner, coach, player, and unauthenticated flows

- [ ] **Step 1: Write the unauthorized route tests**

Create `authorization.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('unauthenticated admin deep link redirects to login', async ({ page }) => {
  await page.goto('/admin/members');
  await expect(page).toHaveURL(/\/login$/);
});

test.describe('player', () => {
  test.use({ storageState: 'playwright/.auth/player.json' });

  test('direct admin navigation returns forbidden', async ({ page }) => {
    await page.goto('/admin/members');
    await expect(page.getByRole('heading', { name: 'Acceso denegado' })).toBeVisible();
  });
});
```

Add a second-organization test that requests the first organization's roster through the browser client and expects an empty result or 403 without exposing row content.

- [ ] **Step 2: Run and verify failure**

Run:

```powershell
npx playwright install chromium
npm run test:e2e
```

Expected: FAIL because Playwright configuration and authenticated states are incomplete.

- [ ] **Step 3: Configure Playwright and auth setup**

Use:

```ts
export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
  ],
});
```

`auth.setup.ts` signs in fixed local owner, coach, and player accounts and writes storage states under ignored `playwright/.auth/`.

- [ ] **Step 4: Add roster E2E flows**

Verify:

- owner can invite a member;
- owner can create a team and athlete;
- coach can edit roster but sees no role-management control;
- player sees only the linked athlete;
- direct URL navigation cannot bypass capability guards.

Use unique deterministic names per test run and clean up through archived status, not broad table deletion.

- [ ] **Step 5: Run and verify**

Run:

```powershell
npm run test:e2e
```

Expected: all authorization and roster scenarios pass in Chromium.

- [ ] **Step 6: Commit**

```powershell
git add playwright.config.ts tests/e2e package.json package-lock.json .gitignore
git commit -m "test: verify production authorization flows"
```

---

### Task 13: CI and Vercel production safeguards

**Files:**
- Create: `.github/workflows/ci.yml`
- Create: `vercel.json`
- Create: `docs/operations/bootstrap-and-environments.md`
- Modify: `README.md`

**Interfaces:**
- Produces: required CI workflow and deployable Vercel configuration
- Consumes: all verification scripts from earlier tasks

- [ ] **Step 1: Create CI workflow**

Use this job order:

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm audit --omit=dev --audit-level=high
      - run: npm run build

  database:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npx supabase start
      - run: npm run test:db
      - run: npx supabase db lint --local --level warning
```

Add the Playwright job after unit and database jobs pass. Install only Chromium and upload traces on failure.

- [ ] **Step 2: Add SPA rewrites and security headers**

Create `vercel.json`:

```json
{
  "framework": "vite",
  "rewrites": [
    { "source": "/((?!assets/|favicon.svg|icons.svg).*)", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" },
        { "key": "X-Frame-Options", "value": "DENY" }
      ]
    }
  ]
}
```

Do not add a strict CSP until actual Supabase, asset, and Vercel origins have been observed in preview; an incorrect CSP would break authentication or images. The operations document must require CSP capture and tightening before the pilot.

- [ ] **Step 3: Write operations documentation**

Document exact procedures for:

- starting and resetting local Supabase;
- running owner bootstrap;
- managing development, preview, and production variables;
- creating separate preview and production Supabase projects;
- running migrations and database advisors;
- verifying Vercel deep links;
- checking backups and performing a test restore before real user data;
- revoking a membership;
- reviewing the temporary demo-only XLSX advisory exception;
- redacting logs and support screenshots.

- [ ] **Step 4: Replace boilerplate README**

README must include architecture summary, prerequisites, local commands, test commands, environment names, demo command, production safety warning, and links to the design, plan, and operations guide.

- [ ] **Step 5: Run full local gates**

Run:

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npx supabase db reset
npm run test:db
npx supabase db lint --local --level warning
npm run build
npm audit --omit=dev --audit-level=high
```

Expected: every command exits zero.

- [ ] **Step 6: Commit**

```powershell
git add .github/workflows/ci.yml vercel.json README.md docs/operations
git commit -m "ci: enforce production foundation gates"
```

---

### Task 14: Final cleanup and release-candidate verification

**Files:**
- Delete when no production import remains: `src/store/authStore.ts`
- Delete when no production import remains: `src/lib/supabaseClient.ts`
- Delete or isolate to demo: `src/api/client.ts`
- Delete or isolate to demo: `src/lib/firebaseClient.ts`
- Modify: imports reported by `rg`
- Create: `docs/operations/foundation-verification.md`

**Interfaces:**
- Consumes: completed Tasks 1–13
- Produces: auditable release-candidate evidence

- [ ] **Step 1: Write forbidden-pattern verification**

Run these searches before deletion and record the initial matches:

```powershell
rg -n "mock-jwt-token|Dev Bypass|localhost:3000/api|VITE_FIREBASE|ams-auth-storage" src
rg -n "localStorage" src/app src/modules src/shared
rg -n "service_role|SUPABASE_SERVICE_ROLE_KEY" src
```

Expected before cleanup: legacy files still match; production module directories contain no sensitive-storage or service-key match.

- [ ] **Step 2: Remove obsolete production paths**

Delete old auth, dummy Supabase, Axios, and Firebase modules only after `rg` proves no production import references them. If demo still consumes a module, move it under `src/legacy/` and confirm the production Vite manifest excludes it.

- [ ] **Step 3: Run complete verification from a clean install**

Run:

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npx supabase db reset
npm run test:db
npx supabase db lint --local --level warning
npm run build
npm run test:e2e
npm audit --omit=dev --audit-level=high
git status --short
```

Expected:

- every verification command exits zero;
- no production bundle chunk exceeds 500 kB;
- no high or critical production dependency vulnerability remains;
- browser tests prove owner, coach, player, unaffiliated, suspended, and cross-organization behavior;
- `git status --short` is empty.

- [ ] **Step 4: Record verification evidence**

Create `docs/operations/foundation-verification.md` containing:

- commit SHA;
- Node, npm, Supabase CLI, and Playwright versions;
- pass counts for unit, database, and browser tests;
- production bundle file sizes;
- dependency-audit summary;
- database-advisor summary;
- date of local restore test;
- explicitly accepted residual risks, limited to demo-only dependencies or deferred domains.

Do not paste tokens, database URLs, email addresses, or user identifiers.

- [ ] **Step 5: Commit**

```powershell
git add src docs/operations/foundation-verification.md
git commit -m "chore: complete production foundation verification"
```

- [ ] **Step 6: Final history check**

Run:

```powershell
git log --oneline --decorate -15
git status --short
```

Expected: focused commits for every task and a clean working tree. Do not push or deploy until the user explicitly authorizes external publication.

---

## Definition of done

The implementation is ready for the wellness vertical-slice design only when:

- all fourteen tasks are committed;
- clean install, lint, typecheck, unit, database, build, browser, and production audit gates pass;
- the production app has no mock authentication or sensitive browser persistence;
- route guards and RLS independently deny unauthorized access;
- cross-organization references fail at the database constraint layer;
- owner bootstrap and invitation are idempotent and audited;
- owner and coach roster workflows pass in Chromium;
- legacy modules are visibly demo-only and absent from the production bundle;
- the verification document contains current evidence without secrets.
