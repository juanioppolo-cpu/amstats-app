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

`supabase db lint --local --level warning` returned no schema errors. The
Advisors checkpoint was run after the final database reset and pgTAP pass with:

```powershell
npx supabase db advisors --local --type all --level info --fail-on error
```

That checkpoint returned informational findings only, with no warning or error.
The exact number of `unused_index` notices is deliberately not release
evidence: those notices depend on statistics and on whether the checkpoint runs
before or after pgTAP or browser traffic. A review replay after reset and again
after pgTAP confirmed that their count changes with workload while severity
remains informational.

For a reproducible review, preserve the checkpoint labels and sequence:

```powershell
npx supabase db reset
npx supabase db advisors --local --type all --level info --fail-on error
# Record as: post-reset, pre-test workload.
npm run test:db
npx supabase db advisors --local --type all --level info --fail-on error
# Record as: post-pgTAP workload.
```

Compare severity and finding categories between checkpoints, not the volatile
unused-index total. The one non-index finding at the verified checkpoint was
`rls_enabled_no_policy` for the internal invitation-team junction. This is
intentional deny-by-default behavior: clients have no direct policy and access
is mediated by the audited invitation commands.

Hosted Security and Performance Advisors were not run because no hosted project
was linked. They remain a required rollout gate in the environment runbook.

On 2026-07-26, a full local logical dump was restored into a uniquely named
disposable database. Source and restored counts matched for 12 public tables,
9 local Auth fixtures, 2 organizations, 8 memberships, 2 players, and all
7 migration records. The temporary database and dump were then removed, the
Supabase stack was stopped, and port 4173 was confirmed free. This validates
the local logical restore mechanism only; it is not evidence of a hosted backup
or point-in-time recovery.

The following procedure reproduces that local-only rehearsal. It discovers the
container-local restore role without printing it, validates every generated
target name, refuses to overwrite an existing database, and removes only the
exact disposable database and dump in `finally`. It emits structural counts
only, never fixture identities.

```powershell
$projectLabel = 'ams-production-foundation'
$stamp = Get-Date -Format 'yyyyMMddHHmmss'
$restoreDatabase = "ams_restore_$stamp"
$containerDump = "/tmp/$restoreDatabase.dump"
$expectedBaseline = [ordered]@{
  public_tables = 12
  auth_fixtures = 9
  organizations = 2
  memberships = 8
  players = 2
  migrations = 7
}
$stackStartAttempted = $false
$stackStarted = $false
$dumpAttempted = $false
$databaseCreationAttempted = $false
$dbContainer = $null
$restoreRole = $null

if ($restoreDatabase -notmatch '^ams_restore_[0-9]{14}$') {
  throw 'Invalid disposable database name'
}
if ($containerDump -ne "/tmp/$restoreDatabase.dump") {
  throw 'Invalid disposable dump path'
}

try {
  $stackStartAttempted = $true
  npx supabase db start
  if ($LASTEXITCODE -ne 0) { throw 'Local database did not start' }
  $stackStarted = $true

  npx supabase db reset
  if ($LASTEXITCODE -ne 0) { throw 'Local baseline reset failed' }

  $containers = docker ps `
    --filter "label=com.supabase.cli.project=$projectLabel" `
    --format '{{.Names}}'
  $dbContainer = $containers | Where-Object { $_ -like 'supabase_db_*' }
  if (($dbContainer | Measure-Object).Count -ne 1) {
    throw 'Expected exactly one local database container'
  }

  $restoreRole = (docker exec $dbContainer printenv POSTGRES_USER).Trim()
  if ($restoreRole -notmatch '^[a-z_][a-z0-9_]*$') {
    throw 'Invalid container-local restore role'
  }
  $isSuperuser = docker exec $dbContainer psql -U $restoreRole -d postgres `
    -At -c 'select usesuper from pg_user where usename = current_user'
  if ($isSuperuser.Trim() -ne 't') {
    throw 'The container-local restore role cannot perform a full dump'
  }

  $existing = docker exec $dbContainer psql -U $restoreRole -d postgres `
    -At -c "select count(*) from pg_database where datname = '$restoreDatabase'"
  if ($existing.Trim() -ne '0') {
    throw 'Disposable database already exists; refusing to overwrite it'
  }

  $dumpAttempted = $true
  docker exec $dbContainer pg_dump -U $restoreRole -d postgres `
    -Fc -f $containerDump
  if ($LASTEXITCODE -ne 0) { throw 'Logical dump failed' }
  docker exec $dbContainer test -f $containerDump
  if ($LASTEXITCODE -ne 0) { throw 'Logical dump was not created' }

  $databaseCreationAttempted = $true
  docker exec $dbContainer psql -U $restoreRole -d postgres `
    -v ON_ERROR_STOP=1 -c "create database $restoreDatabase"
  if ($LASTEXITCODE -ne 0) { throw 'Disposable database creation failed' }

  docker exec $dbContainer pg_restore -U $restoreRole `
    --no-owner --no-privileges --exit-on-error `
    -d $restoreDatabase $containerDump
  if ($LASTEXITCODE -ne 0) { throw 'Logical restore failed' }

  $validationSql = @'
select json_build_object(
  'public_tables', (
    select count(*) from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
  ),
  'auth_fixtures', (select count(*) from auth.users),
  'organizations', (select count(*) from public.organizations),
  'memberships', (select count(*) from public.organization_memberships),
  'players', (select count(*) from public.players),
  'migrations', (
    select count(*) from supabase_migrations.schema_migrations
  )
);
'@
  $source = docker exec $dbContainer psql -U $restoreRole -d postgres `
    -At -c $validationSql
  if ($LASTEXITCODE -ne 0) { throw 'Source baseline query failed' }
  $restored = docker exec $dbContainer psql -U $restoreRole `
    -d $restoreDatabase -At -c $validationSql
  if ($LASTEXITCODE -ne 0) { throw 'Restored baseline query failed' }

  foreach ($checkpoint in ([ordered]@{
    source = $source
    restored = $restored
  }).GetEnumerator()) {
    $actual = $checkpoint.Value | ConvertFrom-Json
    foreach ($metric in $expectedBaseline.GetEnumerator()) {
      if ([int]$actual.($metric.Key) -ne $metric.Value) {
        throw "$($checkpoint.Key) baseline mismatch for $($metric.Key)"
      }
    }
  }
  Write-Output $restored
}
finally {
  if ($databaseCreationAttempted -and $dbContainer -and $restoreRole) {
    $existsNow = docker exec $dbContainer psql -U $restoreRole -d postgres `
      -At -c "select count(*) from pg_database where datname = '$restoreDatabase'"
    if ($existsNow.Trim() -eq '1') {
      docker exec $dbContainer psql -U $restoreRole -d postgres `
        -v ON_ERROR_STOP=1 -c "drop database $restoreDatabase with (force)"
    }
  }
  if ($dumpAttempted -and $dbContainer) {
    docker exec $dbContainer test -f $containerDump
    if ($LASTEXITCODE -eq 0) {
      docker exec $dbContainer rm -f -- $containerDump
    }
  }
  if ($stackStartAttempted) {
    npx supabase stop
  }
}
```

The expected baseline is part of this release evidence. A legitimate migration
or seed change that alters any metric must update the expected values in the
same reviewed change; otherwise the rehearsal fails instead of blessing a
contaminated or stale source.

Review validation inserted one additional non-identifying player record before
running the procedure. The mandatory reset removed it, and both source and
restored checkpoints matched the expected baseline. A separate injected
exception immediately after a successful start exercised the outer `finally`;
the stack stopped and post-checks found neither the generated database nor the
dump.

This procedure is intentionally separate from the hosted backup restore
rehearsal in `bootstrap-and-environments.md`. It does not validate hosted
backup retention, point-in-time recovery, platform audit records, RTO, or RPO.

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
