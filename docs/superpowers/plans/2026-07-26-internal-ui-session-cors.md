# Internal UI, Session Focus, and CORS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver polished internal administration screens, eliminate visible session reloads on tab focus, and restore member-management Edge Function access from the stable Vercel preview.

**Architecture:** Keep the current repositories and authorization boundaries intact. Add a reusable CSS vocabulary to the existing semantic page markup, filter redundant same-user auth events inside `AuthProvider`, and update the exact-origin Supabase secret without weakening CORS.

**Tech Stack:** React 19, TypeScript, React Router, TanStack Query, Supabase Auth and Edge Functions, Vitest, CSS, Vercel.

## Global Constraints

- Do not add a UI library or new runtime dependency.
- Preserve existing form labels, validation, permissions, repositories, and mutation behavior.
- Keep Edge Function JWT verification and exact-origin matching enabled.
- Use only the production hostname and stable preview hostname in `ALLOWED_ORIGINS`.
- Keep testing light: one focused regression assertion per critical behavior.

---

### Task 1: Ignore redundant same-user auth events

**Files:**
- Modify: `src/modules/auth/AuthProvider.tsx`
- Modify: `src/modules/auth/AuthProvider.test.tsx`
- Modify: `src/app/ProductionApp.tsx`

**Interfaces:**
- Consumes: `supabase.auth.onAuthStateChange((event, session) => void)`
- Produces: unchanged `AuthContextValue`; repeated `SIGNED_IN` and `TOKEN_REFRESHED` events for the current user do not call `reloadSession`

- [ ] **Step 1: Write the failing focus regression test**

Capture the auth callback in `AuthProvider.test.tsx`, finish one active session
load, emit `SIGNED_IN` again with the same user, and assert that
`getActiveMemberships` remains at one call after timers are flushed.

- [ ] **Step 2: Run the focused test and verify it fails**

Run:

```powershell
npx vitest run src/modules/auth/AuthProvider.test.tsx
```

Expected: the same-user event triggers a second session bootstrap.

- [ ] **Step 3: Filter redundant events**

In `AuthProvider`, inspect the auth event and attached user ID. Schedule a reload
for initialization, sign-out, user changes, and user updates. Ignore
`SIGNED_IN` and `TOKEN_REFRESHED` when `activeUserId.current` already matches
the event user.

Configure the production `QueryClient` with a `60_000` millisecond `staleTime`
so focus revalidation remains background work instead of immediately repeating
fresh queries.

- [ ] **Step 4: Run focused auth and route tests**

```powershell
npx vitest run src/modules/auth/AuthProvider.test.tsx src/app/router/routeGuards.test.tsx
```

Expected: all tests pass.

### Task 2: Apply the workspace UI to internal tools

**Files:**
- Modify: `src/index.css`
- Modify: `src/modules/roster/RosterAdminPage.tsx`
- Modify: `src/modules/roster/components/PlayerEditor.tsx`
- Modify: `src/modules/roster/components/TeamEditor.tsx`
- Modify: `src/modules/organizations/MembersPage.tsx`
- Modify: `src/modules/organizations/OrganizationSettingsPage.tsx`
- Modify: `src/modules/roster/RosterAdminPage.test.tsx`
- Modify: `src/modules/organizations/MembersPage.test.tsx`
- Modify: `src/modules/organizations/OrganizationSettingsPage.test.tsx`

**Interfaces:**
- Produces shared classes `workspace-page`, `workspace-header`,
  `workspace-card`, `workspace-grid`, `workspace-field`,
  `workspace-actions`, `workspace-button`, `workspace-list`,
  `workspace-list__item`, `workspace-status`, and `role-chip`

- [ ] **Step 1: Add light structural assertions**

Add one assertion per page test confirming the page root and primary form card
use the shared workspace classes. Existing behavior assertions remain unchanged.

- [ ] **Step 2: Run the three focused page tests and verify failure**

```powershell
npx vitest run src/modules/roster/RosterAdminPage.test.tsx src/modules/organizations/MembersPage.test.tsx src/modules/organizations/OrganizationSettingsPage.test.tsx
```

Expected: structural class assertions fail.

- [ ] **Step 3: Restructure semantic markup without changing behavior**

Use page headers, cards, responsive field grids, action rows, list rows, status
cards, and role chips. Retain the same form controls, IDs, labels, submit
handlers, disabled states, query keys, and mutation functions.

- [ ] **Step 4: Add responsive workspace CSS**

Create dark glass cards, consistent borders, amber focus states, full-width
controls, primary/secondary/danger actions, role chips, empty states, and mobile
single-column layouts. Ensure touch targets are at least 42 pixels high and
respect reduced-motion settings.

- [ ] **Step 5: Run the focused page tests**

Run the command from Step 2. Expected: all tests pass.

### Task 3: Restore exact-origin Edge Function access

**External configuration:**
- Update Supabase secret `ALLOWED_ORIGINS`

**Interfaces:**
- Allows:
  - `https://ams-seven-vert.vercel.app`
  - `https://ams-maticirillo-9605-maticirillo-9605s-projects.vercel.app`
- Rejects unconfigured origins and wildcards

- [ ] **Step 1: Confirm the current failure**

Send an `OPTIONS` request to `list-members-admin` with the stable preview Origin,
POST method, and Supabase request headers. Expected before change: HTTP `403`.

- [ ] **Step 2: Set the exact origin secret**

```powershell
npx supabase secrets set --project-ref dgwqfysptggofurenlze "ALLOWED_ORIGINS=https://ams-seven-vert.vercel.app,https://ams-maticirillo-9605-maticirillo-9605s-projects.vercel.app"
```

- [ ] **Step 3: Verify both allow and deny behavior**

Repeat preflight from the stable preview. Expected: HTTP `204` with
`Access-Control-Allow-Origin` equal to the exact preview origin. Repeat from
`https://untrusted.example`; expected: HTTP `403` and no reflected allow-origin
header.

### Task 4: Full verification and deployment

**Files:**
- Commit all source and plan changes
- Deploy the current branch to Vercel preview

- [ ] **Step 1: Run complete verification**

```powershell
npm run typecheck
npm run lint
npm test -- --run
npm run build
git diff --check
```

Expected: every command succeeds.

- [ ] **Step 2: Commit and push**

Commit the implementation as `fix: finish internal production experience` and
push `feat/ams-production-foundation`.

- [ ] **Step 3: Deploy and inspect Vercel**

Run `vercel deploy --yes`, confirm `READY`, and inspect error-only build logs.
Confirm the stable alias points to the resulting commit.

- [ ] **Step 4: Verify Supabase logs**

After an authenticated member-page request, confirm the Edge Function preflight
returns `204` and the function request is no longer blocked by CORS.

