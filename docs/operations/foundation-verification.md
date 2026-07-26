# Production foundation verification

Verification date: 2026-07-26 (America/Buenos_Aires)

## Candidate identity

- Verified implementation commit: `f6430cd12851d94b3ce00fb1afa0f9bd6815280f`
- Branch: `feat/ams-production-foundation`
- Evidence scope: local release candidate only; no push, merge, hosted migration,
  deployment, or production data operation was performed.

The evidence document is committed after the verified implementation commit so
that it can reference an immutable SHA without a self-referential commit hash.

## Toolchain

| Tool | Version |
| --- | --- |
| Node.js | 24.18.0 |
| npm | 11.16.0 |
| Supabase CLI | 2.109.1 |
| Playwright | 1.62.0 |
| Vite | 8.1.5 |

Node.js was downloaded from the official Node.js v24 distribution and its
SHA-256 was checked against the published `SHASUMS256.txt` before use. All npm
gates below used that Node.js installation explicitly.

## Verification results

| Gate | Result |
| --- | --- |
| Clean install (`npm ci`) | PASS; 438 packages installed |
| Production ESLint | PASS |
| Frontend TypeScript | PASS |
| Edge Function TypeScript | PASS |
| Vitest | PASS; 24 files, 127 tests |
| Local database reset | PASS; 7 migrations and deterministic seed applied |
| pgTAP | PASS; 6 files, 206 tests |
| Local database lint at warning level | PASS; 0 findings |
| Production build | PASS; 196 modules transformed |
| Playwright Chromium | PASS; 14 tests |
| Production dependency audit | PASS; 0 vulnerabilities |
| Post-E2E database reset and pgTAP | PASS; 206 tests |
| Local logical backup restore | PASS |

The browser total comprises six real Supabase login setup cases and eight
browser behavior cases. It covers unauthenticated access, owner, coach, player,
an authenticated account without a membership, a suspended membership, and
cross-organization isolation. The E2E cleanup is run-scoped; the suite was
followed by a database reset so generated invitations and roster records do not
accumulate.

## Production artifact

The production manifest contained only `index.html` and
`src/app/ProductionApp.tsx` as source entries.

| Asset | Raw size | Gzip size |
| --- | ---: | ---: |
| `ProductionApp-bxBC48sK.js` | 345,181 B | 92.87 kB |
| `index-Y3aWVQaN.js` | 193,350 B | 61.27 kB |
| `index-DkN1uh7F.css` | 8,057 B | 2.51 kB |

No production chunk exceeds 500 kB. Searches of the production artifact found
no XLSX/SheetJS, Firebase, Axios, mock authentication, legacy storage key,
legacy API URL, Firebase environment variable, or `src/legacy` marker.

## Legacy and forbidden-pattern checks

The initial source baseline found 12 matches for the requested legacy patterns:
the prototype API URL, Firebase configuration, mock token/storage, and demo
bypass were still in their original demo modules. Production directories had
no `localStorage` use. The only `service_role` source matches in production
directories were adversarial test strings that verify internal errors are
redacted.

The old auth store, dummy Supabase client, Axios client, and Firebase client
still have demo consumers, so they were not deleted. They now live under
`src/legacy/`; all imports from their former paths are gone. The production
manifest and artifact scans above prove that this graph is excluded from the
production build.

## Database lint, advisors, and restore

`supabase db lint --local --level warning` returned no schema errors.
`supabase db advisors --local --type all --level info --fail-on error` returned
17 informational findings and no warning or error:

- 16 unused-index notices. The deterministic fixture workload is intentionally
  too small to exercise production access paths; the indexes are retained for
  the documented tenant and roster queries.
- One `rls_enabled_no_policy` notice for the internal invitation-team junction.
  This is intentional deny-by-default behavior: clients have no direct policy
  and access is mediated by the audited invitation commands.

Hosted Security and Performance Advisors were not run because no hosted project
was linked. They remain a required rollout gate in the environment runbook.

On 2026-07-26, a full local logical dump was restored into a uniquely named
disposable database. Source and restored counts matched for 12 public tables,
9 local Auth fixtures, 2 organizations, 8 memberships, 2 players, and all
7 migration records. The temporary database and dump were then removed, the
Supabase stack was stopped, and port 4173 was confirmed free. This validates
the local logical restore mechanism only; it is not evidence of a hosted backup
or point-in-time recovery.

## Dependency and residual-risk decisions

- `npm audit --omit=dev --audit-level=high` found 0 vulnerabilities.
- The full development tree has one direct high-severity advisory:
  `xlsx@0.18.5`, with no available fix in its current package line. It remains a
  development-only dependency for the explicit demo build and was absent from
  the production manifest and bundle. The exception expires when game-sequence
  import is migrated or a maintained parser is selected.
- The demo still contains fictitious authentication, browser persistence,
  Firebase, Axios, XLSX, mock data, and a bundle larger than 500 kB. These are
  accepted only because demo mode is explicit and the production graph excludes
  them.
- Calendar, wellness/health domains, dashboards, reports, game sequences, and
  video analysis remain deferred and unavailable in production.
- An enforced Content Security Policy has not yet been established. The
  runbook requires a Preview origin inventory and report-only rehearsal before
  the pilot; skipping that gate is release-blocking.
- A hosted backup restore rehearsal and hosted Supabase Security/Performance
  Advisor review remain required before real user data or production rollout.

## Release boundary

This record supports a local production-foundation release candidate. It does
not authorize publication. Follow
`docs/operations/bootstrap-and-environments.md` for Preview provisioning,
hosted migration review, advisor triage, CSP rehearsal, backup restore, and
production promotion.
