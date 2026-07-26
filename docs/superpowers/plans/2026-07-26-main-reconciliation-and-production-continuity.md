# Main Reconciliation and Production Continuity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reconcile `origin/main` into the production-foundation branch without exposing legacy modules, and leave an actionable roadmap for promoting those modules in future sessions.

**Architecture:** The standard Vite build continues to load `ProductionApp`; the original application remains isolated behind Vite's `demo` mode. Merge conflicts in shared legacy presentation files are resolved in favor of the production-foundation branch when accepting `main` would destabilize the production shell, while non-conflicting upstream improvements remain part of the merged history.

**Tech Stack:** Git, React 19, TypeScript, Vite, Vitest, Supabase, Vercel.

## Global Constraints

- Do not merge or push directly to `main`.
- Preserve `src/App.tsx` production/demo runtime separation.
- Do not expose a legacy route from `src/app/ProductionApp.tsx`.
- Keep the platform migrations in `supabase/migrations` as the active production schema.
- Treat the former feature migrations from `main` as historical inputs, not production-ready migrations.
- Use focused verification: route-boundary tests, unit tests, typecheck, and production build.

---

### Task 1: Reconcile `origin/main`

**Files:**
- Modify through merge: `src/components/calendar/widgets/HomeAgendaWidget.tsx`
- Modify through merge: `src/components/layout/Sidebar.tsx`
- Modify through merge: `src/index.css`
- Modify through merge: `src/pages/DashboardsHub.tsx`
- Modify through merge: `src/pages/DataEntry.tsx`
- Modify through merge: `src/pages/Home.tsx`

**Interfaces:**
- Consumes: merge base `234afedcad650b8fe8b297535ab01b60e1e52e50`, production branch `feat/ams-production-foundation`, and `origin/main`.
- Produces: a conflict-free merge result whose normal build still enters `ProductionApp`.

- [ ] **Step 1: Merge the updated remote branch without committing**

Run:

```powershell
git merge --no-commit --no-ff origin/main
```

Expected: Git reports conflicts only in the six previously identified shared presentation files.

- [ ] **Step 2: Resolve shared presentation conflicts for the production base**

Run:

```powershell
git checkout --ours -- src/components/calendar/widgets/HomeAgendaWidget.tsx src/components/layout/Sidebar.tsx src/index.css src/pages/DashboardsHub.tsx src/pages/DataEntry.tsx src/pages/Home.tsx
git add src/components/calendar/widgets/HomeAgendaWidget.tsx src/components/layout/Sidebar.tsx src/index.css src/pages/DashboardsHub.tsx src/pages/DataEntry.tsx src/pages/Home.tsx
```

Expected: the branch versions remain for the conflicting files, preserving their `react-router` imports and the production CSS foundation.

- [ ] **Step 3: Verify the merge has no unresolved entries**

Run:

```powershell
git diff --name-only --diff-filter=U
git status --short
```

Expected: the first command prints nothing; the second reports a merge in progress with staged upstream changes.

### Task 2: Document Future Feature Promotion

**Files:**
- Create: `docs/production/legacy-feature-promotion-roadmap.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: legacy routes from `src/app/DemoApp.tsx`, production routes from `src/app/ProductionApp.tsx`, and historical migrations from `origin/main`.
- Produces: a session-independent roadmap containing module scope, schema dependencies, target routes, delivery order, acceptance criteria, and verification commands.

- [ ] **Step 1: Write the production-promotion roadmap**

Create `docs/production/legacy-feature-promotion-roadmap.md` with:

- the production/legacy boundary;
- the exact upstream reference `origin/main@3738bdd`;
- a module inventory covering calendar, data entry/forms, dashboards, reports, sequences, video tagging, and legacy administration;
- the eight historical migration paths;
- phased delivery order based on dependencies;
- per-phase completion criteria;
- commands for typecheck, focused tests, production build, and browser verification.

- [ ] **Step 2: Link the roadmap from the repository README**

Add a “Continuidad funcional” entry to `README.md` pointing to `docs/production/legacy-feature-promotion-roadmap.md`.

- [ ] **Step 3: Validate the document has no unresolved placeholders**

Run:

```powershell
rg -n "TBD|TODO|fill in|por definir" docs/production/legacy-feature-promotion-roadmap.md
```

Expected: no matches.

### Task 3: Verify and Record the Reconciled Base

**Files:**
- Test: `src/app/ProductionRoutes.test.tsx`
- Test: existing Vitest suite
- Build: existing Vite production build

**Interfaces:**
- Consumes: the completed merge and roadmap.
- Produces: fresh evidence that production routes remain restricted and the branch compiles after reconciliation.

- [ ] **Step 1: Run the route-boundary test**

Run:

```powershell
npx vitest run src/app/ProductionRoutes.test.tsx
```

Expected: all route-boundary tests pass.

- [ ] **Step 2: Run the existing unit suite**

Run:

```powershell
npm test
```

Expected: 24 test files and 132 tests pass.

- [ ] **Step 3: Run typecheck and the production build**

Run:

```powershell
npm run typecheck
npm run build
```

Expected: both commands exit with code 0.

- [ ] **Step 4: Review the final merge and documentation diff**

Run:

```powershell
git diff --check
git status --short
git diff --cached --stat
```

Expected: no whitespace errors or unresolved conflicts; only the reconciled merge and documentation are staged.

- [ ] **Step 5: Commit the reconciled base**

Run:

```powershell
git add README.md docs/production/legacy-feature-promotion-roadmap.md docs/superpowers/plans/2026-07-26-main-reconciliation-and-production-continuity.md
git commit -m "merge: reconcile main with production foundation"
```

Expected: a merge commit is created on `feat/ams-production-foundation`, leaving `main` unchanged.
