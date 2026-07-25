# AMS Production Foundation Design

**Date:** 2026-07-25

**Status:** Architecture approved; written specification awaiting user review

**Scope:** Identity, organization tenancy, authorization, roster foundation, production safeguards

## 1. Purpose

AMS is a substantial product prototype for sports performance management. It already expresses useful workflows for roster management, dynamic forms, wellness, nutrition, medical follow-up, dashboards, calendar, match analysis, video tagging, and AI-assisted reporting. It is not yet safe or coherent enough for a real friends-and-family pilot because authentication, authorization, persistence, and runtime modes do not share a single contract.

This design establishes the production foundation on which the business modules will be migrated. It intentionally does not rewrite wellness, medical, nutrition, calendar, dashboards, or video tagging. Those domains will receive separate designs and implementation plans after the foundation is operational.

The foundation must support one pilot organization while making organization isolation a database invariant, so adding a second organization does not require another architectural migration.

## 2. Approved decisions

1. Keep React, TypeScript, Vite, React Query, and Supabase.
2. Deploy the client application as a Vite SPA on Vercel.
3. Use Supabase as the only production backend: Auth, Postgres, Row Level Security, Storage, and narrowly scoped RPC or Edge Functions.
4. Remove the nonexistent Axios REST backend rather than implement a second API.
5. Remove `localStorage` as a production data store. It may retain non-sensitive preferences such as sidebar state.
6. Keep athlete records independent from login accounts and link them explicitly when a player receives access.
7. Support multiple roles per organization membership.
8. Enforce authorization in Postgres RLS and protected server operations. Frontend route guards are an additional user-experience control, not the security boundary.
9. Keep clinical detail private. Coaches receive an availability projection, not diagnoses or clinical notes.
10. Preserve existing business rules through characterization tests before rewriting their modules. Existing behavior is evidence to review, not automatically proof that a formula is correct.
11. Use fixed, version-controlled role capabilities for the pilot. User-configurable authorization rules are deferred until the fixed model has production evidence.

## 3. Current problems addressed

The current prototype has the following foundation-level contradictions:

- Supabase, a nonexistent REST API, and browser storage are competing persistence systems.
- Missing Supabase configuration silently enables a permissive mock login.
- The authentication store persists a duplicate access token and does not perform a real refresh.
- Authenticated routes are not protected by capability or role guards.
- A user can update their own `profiles` row, including authorization-bearing columns.
- `players.id` is independent from `auth.users.id`, but some policies treat them as the same identifier.
- A profile belongs directly to one organization and has one role, preventing future multi-organization membership and legitimate combined roles.
- Foreign keys do not consistently prevent cross-organization relationships.
- Frontend queries refer to tables and columns absent from migrations.
- Data API grants are implicit even though new Supabase projects require explicit exposure.
- Demo data and production behavior are selected implicitly from missing environment variables.
- Sensitive player, medical, and identity data is stored in browser storage.

## 4. System architecture

```mermaid
flowchart LR
    Browser["React/Vite SPA on Vercel"]
    Auth["Supabase Auth"]
    API["Supabase Data API"]
    RPC["Postgres RPC"]
    Edge["Supabase Edge Functions"]
    DB["Postgres with RLS"]
    Storage["Supabase Storage"]
    AI["External AI provider"]

    Browser --> Auth
    Browser --> API
    API --> DB
    Browser --> RPC
    RPC --> DB
    Browser --> Edge
    Edge --> DB
    Edge --> AI
    Browser --> Storage
```

### 4.1 Responsibility boundaries

- **React/Vite SPA:** rendering, navigation, input validation for feedback, query orchestration, and non-sensitive preferences.
- **Supabase Auth:** credentials, sessions, password recovery, and invitation acceptance.
- **Postgres/Data API:** durable state, tenant isolation, authorization, relational integrity, and simple CRUD.
- **Postgres RPC:** operations that must be atomic across multiple tables.
- **Edge Functions:** operations requiring secrets or elevated privileges, including invitations and future AI calls.
- **Supabase Storage:** organization assets and future uploads, protected with storage RLS.
- **Vercel:** static delivery, preview deployments, SPA routing, build checks, and frontend observability.

The browser never receives a service-role key, AI provider secret, database connection string, or other privileged credential. Only the Supabase URL and publishable browser key are public build-time variables.

## 5. Domain boundaries

The first implementation creates a small platform kernel.

### 5.1 Identity

Owns authentication session integration and the public profile of a person. It does not own organization membership, roles, or athlete data.

### 5.2 Organizations and memberships

Owns organizations, invitations, active membership, assigned roles, and selection of the current organization.

### 5.3 Roster

Owns teams, athletes, team assignments, staff assignments, and optional links between athletes and authenticated users.

### 5.4 Authorization

Owns capability definitions, database authorization helpers, RLS policies, route guards, and the automated role-access test matrix.

### 5.5 Audit

Owns append-only records for security-sensitive administrative actions. It does not attempt to become a general analytics event stream.

Each boundary exposes typed query and command functions. UI components do not issue ad hoc table queries.

## 6. Data model

Every tenant-owned table carries `organization_id`. This controlled duplication makes RLS predicates explicit and indexable. Composite foreign keys ensure related rows belong to the same organization.

### 6.1 Core tables

| Table | Purpose | Important constraints |
|---|---|---|
| `profiles` | Non-sensitive display attributes linked 1:1 to `auth.users` | `id` references `auth.users(id)`; contains no role or organization; “display” does not mean anonymous access |
| `organizations` | Club or tenant | unique normalized `slug`; explicit status |
| `organization_memberships` | User membership in an organization | unique `(organization_id, user_id)`; status is `invited`, `active`, `suspended`, or `left` |
| `membership_roles` | One or more roles for a membership | unique `(membership_id, role)` |
| `organization_invitations` | Auditable invitation lifecycle | hashed token or provider invitation reference; expiry; one pending invitation per organization/email |
| `teams` | Sporting divisions or squads | unique `(organization_id, normalized_name)` |
| `players` | Athlete domain record independent from authentication | unique `(organization_id, id)` to support composite references |
| `player_accounts` | Optional athlete-to-user link | unique `(organization_id, player_id)` and `(organization_id, user_id)` |
| `team_players` | Athlete assignment to a team | composite foreign keys validate organization consistency |
| `team_staff` | Staff membership assignment to a team | composite foreign keys validate organization consistency |
| `audit_log` | Append-only sensitive action history | actor, organization, action, target, timestamp, and safe metadata |

### 6.2 Identifier rules

- UUIDs remain the primary identifier.
- Email is owned by Supabase Auth and is not duplicated as an authorization identifier.
- `profiles.id` and `players.id` are intentionally different concepts.
- `player_accounts` is the only accepted way to decide that an authenticated user represents an athlete.
- Client-provided organization IDs are treated as requested scope, never as proof of access.

### 6.3 Deletion and status

- Users and memberships are suspended before destructive deletion.
- Teams and players use an active/archive status so historical domain records retain referential integrity.
- Invitations may be revoked or expire.
- Audit records are append-only and are retained when an actor or target is later deactivated.

Hard deletion is reserved for explicit privacy or administrative workflows and is outside this first subproject.

## 7. Roles and capabilities

The pilot preserves these business-facing roles:

- `owner`
- `coach`
- `medical`
- `nutritionist`
- `analyst`
- `player`

A membership may hold multiple roles. Capabilities are fixed in migrations and application constants for the pilot.

| Capability | Owner | Coach | Medical | Nutritionist | Analyst | Player |
|---|---:|---:|---:|---:|---:|---:|
| Read organization identity | Yes | Yes | Yes | Yes | Yes | Yes |
| Update organization settings | Yes | No | No | No | No | No |
| Manage invitations and roles | Yes | No | No | No | No | No |
| Read full member directory | Yes | Limited | Limited | Limited | Limited | Self |
| Read roster | Yes | Yes | Yes | Yes | Yes | Self |
| Create or edit athletes and teams | Yes | Yes | No | No | No | No |
| Assign players and staff to teams | Yes | Yes | No | No | No | No |
| Read audit log | Yes | No | No | No | No | No |

“Limited” directory access means display name, role, and team assignment only. It excludes email, identity document, date of birth, and other personal administration fields unless a later approved workflow needs them.

Medical, nutrition, wellness, tagging, and reporting capabilities will be added by their domain specifications. In all future designs, clinical detail and generalized availability remain separate capabilities.

## 8. Database authorization design

### 8.1 Security invariants

1. Anonymous users cannot read or modify tenant data.
2. An authenticated user without an active organization membership cannot read or modify that organization's data.
3. A user cannot assign or change their own organization, membership status, or roles.
4. A player can only access the athlete record linked through `player_accounts`.
5. Cross-organization foreign-key relationships are rejected by constraints even when a caller knows both UUIDs.
6. UI visibility never grants data access.
7. Every table exposed through the Data API has explicit grants and RLS.
8. Privileged functions are not callable by `anon` and do not trust authorization metadata supplied by the client.

### 8.2 Authorization helpers

Stable helper functions live in an unexposed `app_private` schema:

- `is_active_member(organization_id)`
- `has_org_role(organization_id, allowed_roles[])`
- `is_linked_player(organization_id, player_id)`

Where `SECURITY DEFINER` is necessary to avoid recursive membership policies, each function:

- sets an empty `search_path`;
- fully qualifies referenced objects;
- checks `auth.uid()` internally;
- has execution revoked from `PUBLIC` and `anon`;
- is executable only by the roles that require it;
- returns the smallest possible value;
- is covered by role-matrix tests.

### 8.3 Grants and RLS

Migrations explicitly grant only required operations to `authenticated`. No tenant table is granted to `anon`. RLS policies specify `TO authenticated` and use indexed membership predicates.

The service role is used only inside protected administrative functions. The client never instantiates a service-role Supabase client.

### 8.4 Column exposure

Administrative personal data is not returned through general membership queries. The application uses narrow views or explicit column projections for staff directories. Views use `security_invoker = true` where available and are tested with the same access matrix as their base tables.

## 9. Authentication and invitation flows

### 9.1 Session initialization

1. The application creates one Supabase browser client.
2. Supabase owns session persistence and refresh.
3. The application subscribes to auth-state changes and derives an application session from the authenticated user plus active memberships.
4. React Query caches membership and profile data using keys scoped by user and organization.
5. No access or refresh token is copied into Zustand or application-managed storage.

### 9.2 Sign-in

After password sign-in, the application loads active memberships. A user with one organization enters it directly. The data model supports a future organization selector for multiple memberships, but the first pilot does not build that selector.

A user with no active membership receives a safe “membership pending” screen and no tenant queries.

### 9.3 Initial organization bootstrap

The first organization and owner are provisioned by a local administrative bootstrap command using protected credentials. The command is idempotent, records the created identifiers, and is never compiled into the browser application. Public sign-up cannot create an organization or grant the owner role.

### 9.4 Invitation

1. An owner submits email, initial roles, and optional team assignments.
2. A protected Edge Function validates the caller's JWT and owner membership.
3. The function creates or updates a pending invitation without exposing a service key.
4. The invitee completes the Supabase invitation flow.
5. Acceptance activates the membership and records an audit event.

Repeated invitation requests are idempotent. Expired, revoked, or already accepted invitations cannot be reused.

### 9.5 Sign-out and revoked access

Sign-out clears the Supabase session and React Query cache. Suspended memberships stop passing RLS immediately even if a previously issued access token is still valid, because authorization reads current membership rows instead of stale user-editable metadata.

## 10. Frontend design

The application remains a SPA but gains explicit platform modules:

```text
src/
  app/
    providers/
    router/
  modules/
    auth/
    organizations/
    roster/
    authorization/
    audit/
  shared/
    api/
    components/
    errors/
    validation/
  legacy/
    adapters/
```

Existing business source code is preserved while modules are migrated. In demo builds, legacy pages remain reachable through fixture repositories. In production builds, a domain page is enabled only after it uses approved platform repositories and passes its authorization tests; otherwise the route displays an explicit “module not yet migrated” screen. New modules cannot import from `legacy`.

### 10.1 Route protection

- `RequireAuth` blocks unauthenticated access.
- `RequireMembership` blocks users without an active organization.
- `RequireCapability` protects administrative routes and actions.
- Unknown and forbidden routes render distinct 404 and 403 screens.

These guards prevent accidental exposure and confusing navigation. RLS remains authoritative if a route guard is bypassed.

### 10.2 Server state

- React Query owns server state.
- Query keys always include organization scope where applicable.
- Mutations invalidate narrowly scoped keys.
- Domain repositories centralize Supabase calls and map database rows to domain types.
- Database types are generated from the Supabase schema and checked in.

### 10.3 Client state and storage

Zustand may hold ephemeral interface state. Browser storage is limited to versioned, non-sensitive preferences. Missing Supabase configuration:

- fails the production build or startup with a clear error;
- never enables authentication bypass;
- may enable a separately invoked demo build that uses static fixtures and cannot be confused with production.

## 11. Demo mode

Demo mode is explicit and isolated:

- enabled only by a dedicated build mode;
- uses static fixture repositories;
- displays a persistent “Demo data” indicator;
- cannot connect to production Supabase;
- has no hidden fallback from missing variables;
- stores no real identity, health, or player data.

Production code does not contain a “log in as owner” control or accept arbitrary credentials.

## 12. Error handling and auditability

- Authentication errors use safe, user-facing messages and retain detailed causes only in development or protected logs.
- Data-access errors distinguish forbidden, unavailable, validation, conflict, and unexpected failures.
- Organization-changing mutations produce append-only audit records.
- Audit metadata excludes tokens, passwords, raw medical data, and unnecessary PII.
- React error boundaries prevent one page failure from blanking the entire application.
- Failed invitation and membership operations are atomic or idempotently retryable.

## 13. Migration strategy

There is no production database to preserve. The current migrations are treated as prototype artifacts and replaced with a clean, coherent baseline before the first real Supabase project is provisioned.

The implementation sequence is:

1. Repair dependency reproducibility and establish CI quality gates.
2. Add characterization tests around platform behavior that must remain visible during migration.
3. Create a new Supabase baseline with explicit grants, constraints, indexes, helpers, and RLS.
4. Generate TypeScript database types.
5. Replace authentication and session handling.
6. Implement memberships, invitations, and route guards.
7. Implement roster repositories and screens against the new schema.
8. Put non-migrated production routes behind explicit feature gates and keep their legacy behavior isolated to demo builds.
9. Remove production mock authentication, the ghost REST API, and sensitive browser persistence.
10. Verify all roles in local Supabase and browser end-to-end tests.

Seed data is deterministic and environment-specific. Production receives no demo users or fake player records.

## 14. Business-logic preservation

This foundation does not change calculations, availability thresholds, form formulas, RTP stages, tagging behavior, or import semantics.

Before a later module rewrite, the implementation will:

1. extract representative inputs and outputs from the current behavior;
2. write characterization tests;
3. identify domain assumptions and edge cases;
4. separate scientifically or medically unverified formulas from confirmed rules;
5. obtain domain validation when correctness affects health or availability;
6. run old and new implementations against the same approved cases;
7. retire the old implementation only after equivalence or an explicitly approved correction.

This process preserves business knowledge without institutionalizing accidental defects.

## 15. Verification strategy

### 15.1 Unit tests

- authorization and role mapping;
- session-state transitions;
- repository row-to-domain mapping;
- validation and normalization;
- demo/production configuration selection.

### 15.2 Database tests

Automated SQL tests cover every operation for:

- anonymous;
- authenticated user without membership;
- owner;
- coach;
- medical;
- nutritionist;
- analyst;
- linked player;
- user from another organization;
- suspended member.

Tests verify both permitted access and required denial. They also attempt cross-organization inserts and authorization-field escalation.

### 15.3 Integration tests

- sign-in and session restoration;
- invitation creation and acceptance;
- membership suspension;
- team and athlete CRUD;
- player-account linking;
- audit-log creation;
- generated types matching migrations.

### 15.4 Browser tests

- unauthenticated redirect;
- direct `/admin` access by player returns 403;
- owner can invite and manage roster;
- coach can manage roster but not roles;
- linked player sees only their own athlete context;
- missing configuration cannot enter the production application.

### 15.5 CI gates

Every pull request must pass:

- reproducible clean install;
- formatting and lint;
- TypeScript check;
- unit tests;
- database migration and RLS tests;
- production build;
- critical browser authorization tests;
- dependency audit with an explicit, reviewed exception mechanism.

## 16. Production and deployment safeguards

- Vercel preview and production use different Supabase projects.
- Environment variables are configured separately for development, preview, and production.
- `VITE_` variables contain only intentionally public values.
- SPA rewrites support deep links without routing all static assets incorrectly.
- Security headers are defined centrally.
- Source maps and error reporting are configured so sensitive payloads are not attached.
- Supabase logs, database advisors, and Vercel build/runtime diagnostics are checked before pilot release.
- Database backup and recovery settings are documented before real user data is entered.

## 17. Acceptance criteria

The foundation is complete when all of the following are true:

1. A clean checkout installs and builds reproducibly.
2. CI enforces lint, types, tests, migrations, RLS, and build.
3. Production cannot start in mock or bypass mode.
4. Supabase owns token storage and refresh; the application does not persist tokens separately.
5. Owners can invite users, assign roles, create teams, and manage athletes.
6. Coaches can manage roster data but cannot manage roles or organization settings.
7. Players cannot open administrative pages and cannot read another player's record.
8. Users cannot change their own membership, organization, or roles.
9. Users from a second test organization cannot read, mutate, or reference first-organization rows.
10. Every exposed table has explicit grants and tested RLS.
11. No real identity, roster, or health data is persisted in browser storage.
12. The nonexistent REST backend and Firebase client-side AI path are absent from the production dependency graph.
13. The production build has no chunk larger than Vite's configured warning threshold.
14. Existing business calculations remain preserved in source and characterization tests; non-migrated modules run only in demo mode and are never presented as production-ready.

## 18. Deferred work

The following require separate specifications:

- wellness submissions, readiness, and alerts;
- dynamic forms and versioned formulas;
- medical cases and RTP;
- nutrition and anthropometry;
- dashboards and semantic queries;
- calendar, attendance, and notifications;
- video tagging and match sequences;
- AI report generation;
- user-configurable roles or permission matrices;
- multi-organization selection UI;
- legal retention and consent workflows.

The next design after this foundation will be the wellness vertical slice from player submission through staff dashboard and alert handling.

## 19. Reference basis

- Supabase Row Level Security: <https://supabase.com/docs/guides/database/postgres/row-level-security>
- Supabase User Management: <https://supabase.com/docs/guides/auth/managing-user-data>
- Supabase Data API Security: <https://supabase.com/docs/guides/api/securing-your-api>
- Supabase explicit Data API grants change: <https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically>
- Vercel Vite deployments: <https://vercel.com/docs/frameworks/frontend/vite>
- Vercel environment variables: <https://vercel.com/docs/environment-variables>
