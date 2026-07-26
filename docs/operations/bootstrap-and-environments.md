# Bootstrap and environment operations

This runbook covers the production foundation only. Production and demo builds
are deliberately separate: `npm run build` includes only migrated production
modules, while `npm run build:demo` preserves the legacy prototype and its
fictitious data.

## Local Supabase

Prerequisites are Docker Desktop and the repository dependencies installed with
`npm ci`. Create the ignored local Edge Function environment from its safe,
local-only template, then start the versioned stack from the repository root:

```powershell
Copy-Item supabase/functions/.env.example supabase/functions/.env
npx supabase start
npx supabase status
```

Apply every migration and reload the deterministic local-only seed:

```powershell
npx supabase db reset
npm run test:db
npx supabase db lint --local --level warning
```

`db reset` destroys all data in the local Supabase instance. Confirm that
`npx supabase status` reports `http://127.0.0.1:54321` before running it. Never
run a linked or remote reset as part of local setup. Stop the stack when it is
not needed:

```powershell
npx supabase stop
```

The seeded accounts and password exist only for E2E tests. They must never be
copied to a hosted project.

## Owner bootstrap

Run bootstrap only after migrations are current. The script is idempotent for
the same email, organization name, and slug, and refuses to reactivate
suspended records. It does not load `.env` files.

Set these values in the current operator shell, not in source control:

```powershell
$env:SUPABASE_URL = '<target Supabase API URL>'
$env:SUPABASE_SERVICE_ROLE_KEY = '<target service-role key>'
$env:BOOTSTRAP_OWNER_EMAIL = '<owner email>'
$env:BOOTSTRAP_ORGANIZATION_NAME = '<organization name>'
$env:BOOTSTRAP_ORGANIZATION_SLUG = '<lowercase-kebab-slug>'
npm run bootstrap:owner
```

Verify the printed identifiers in the target project, then remove all
server-only values from the shell:

```powershell
Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY
Remove-Item Env:BOOTSTRAP_OWNER_EMAIL
Remove-Item Env:BOOTSTRAP_ORGANIZATION_NAME
Remove-Item Env:BOOTSTRAP_ORGANIZATION_SLUG
Remove-Item Env:SUPABASE_URL
```

For local use, obtain the API URL and service-role key from
`npx supabase status --output env`. Do not paste its output into a ticket or
commit it. For hosted environments, retrieve the values immediately before the
operation from the Supabase project settings and do not place the service-role
key in Vercel.

## Environment isolation

Use three independent environments:

| Environment | Supabase | Frontend variables | Server-only variables |
| --- | --- | --- | --- |
| Development | Local CLI stack | `.env.local`, never committed | Current shell/local CLI output |
| Preview | Dedicated hosted preview project | Vercel Preview scope | Supabase Edge Function secrets and operator shell |
| Production | Dedicated hosted production project | Vercel Production scope | Supabase Edge Function secrets and operator shell |

Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` may reach the
browser. `SUPABASE_SERVICE_ROLE_KEY` must never use the `VITE_` prefix and must
never be configured in Vercel. Keep `INVITE_REDIRECT_URL` and
`ALLOWED_ORIGINS` as Edge Function secrets in each Supabase project, using only
that environment's origins.

In Vercel Project Settings > Environment Variables, define the two `VITE_`
values separately for Preview and Production. Do not share values across
scopes. Development uses `.env.local`, copied from `.env.example`.

## Provision preview and production

Create two new Supabase projects in the Dashboard, in the intended region, with
distinct names and generated database passwords:

1. Create the preview project and record its project ref in the approved secret
   manager.
2. Create the production project independently; do not clone preview users or
   seed data.
3. In Authentication > URL Configuration, set the environment's Vercel site URL
   and exact `/auth/callback` redirect URLs. Preview redirects must not point at
   production.
4. Configure `INVITE_REDIRECT_URL` and `ALLOWED_ORIGINS` as Edge Function
   secrets for that same environment.
5. Configure the matching publishable URL/key pair in the corresponding Vercel
   environment scope.

Never run `supabase/seed.sql` against either hosted project.

After linking and migrating the selected project, configure its exact frontend
origins and deploy both protected functions:

```powershell
npx supabase secrets set INVITE_REDIRECT_URL=https://<environment-host>/auth/callback ALLOWED_ORIGINS=https://<environment-host> --project-ref <project-ref>
npx supabase functions deploy invite-member --project-ref <project-ref>
npx supabase functions deploy list-members-admin --project-ref <project-ref>
```

Use a stable Preview hostname or update the Preview allow-list deliberately;
never use `*`. Repeat these commands with the distinct Production project ref
and hostname only during the reviewed Production rollout.

## Migrations and database advisors

Link one environment at a time and verify the displayed project ref before any
remote command:

```powershell
npx supabase link --project-ref <preview-or-production-ref>
npx supabase migration list --linked
npx supabase db push --linked --dry-run
```

Review the dry-run output and the backup status. Apply migrations first to
Preview:

```powershell
npx supabase db push --linked
npx supabase migration list --linked
npx supabase db lint --linked --level warning
```

Run the application and E2E smoke checks against Preview. Only after review,
repeat the link, dry-run, backup check, push, migration list, and lint steps for
Production. In the Supabase Dashboard, review both Database > Advisors >
Security and Performance. Record every warning as fixed, accepted with an owner
and expiry date, or release-blocking. Never use `db reset` on a hosted project.

## Vercel preview and deep links

The Git integration may create Preview deployments after CI succeeds. Before
promotion, open each of these URLs directly in a new private browser session
and refresh it:

- `/login`
- `/auth/callback`
- `/roster`
- `/admin/members`
- an unknown route such as `/route-that-does-not-exist`

The SPA rewrite must return the application for deep links, while authentication
and capability guards still redirect or deny access. Verify that `/assets/...`
requests return their real static content and are not rewritten to
`index.html`. Check response headers:

```powershell
curl.exe -I https://<preview-host>/admin/members
curl.exe -I https://<preview-host>/assets/<built-asset-name>
```

The first response must be successful and include
`X-Content-Type-Options: nosniff`, `Referrer-Policy`,
`Permissions-Policy`, and `X-Frame-Options: DENY`. The asset must have its
actual content type.

No Content Security Policy is enabled yet. Before the pilot, use the Preview
deployment's browser Network panel to inventory every Supabase, Vercel, image,
font, script, style, and API origin across login, callback, roster, and admin
flows. Store only origin names, never query strings or credentials. Test a
`Content-Security-Policy-Report-Only` policy, review violations, then add and
verify the minimum enforced policy. An unobserved strict CSP is
release-blocking because it can break authentication and images.

## Backups and restore rehearsal

Complete this procedure before entering real user data:

1. In each hosted project's Database > Backups page, confirm the backup schedule,
   retention, latest successful backup, and the recovery method included in the
   selected plan. Enable PITR if the recovery objectives require it.
2. Record the UTC timestamp and backup identifier without copying connection
   strings, project refs, or user data.
3. Use an empty disposable recovery project when the selected backup mechanism
   supports restoring to another project. Otherwise rehearse an in-place
   restore only while the target contains no real user data and is approved as
   unavailable for the test window.
4. Restore the chosen backup using the Supabase Dashboard recovery workflow.
   Do not apply migrations during the restore.
5. After the project is healthy, verify `supabase_migrations.schema_migrations`,
   expected table counts, authentication, owner access, tenant isolation, and
   one direct protected route. Run `npx supabase db lint --linked --level
   warning` against the recovered target.
6. Record start/end time, recovery point, result, observed RTO/RPO, verifier,
   and cleanup. Delete the disposable recovery project only after evidence is
   reviewed.

A recent backup without a successful restore rehearsal is not sufficient for
pilot approval.

## Revoke a membership

Revocation is an access suspension, not a user or athlete deletion. An active
owner must authorize the request in a tracked ticket; a database operator then
executes it while signed in with an individually assigned operator account;
shared database or Dashboard accounts are prohibited. Before execution, a
reviewer must verify the named operator account in the Supabase/platform audit
log or approved change-management system, cross-check that identity with the
ticket assignment, and confirm that the ticket separately records the
requesting owner, organization, target membership, and authorization.

Record the requesting owner's user ID, the operator identifier, and the ticket
ID as three separate facts. The SQL operation is not performed through the
owner's authenticated session, so the application audit `actor_user_id` is
deliberately `NULL`; metadata records the supplied requester and operator
identifiers without falsely attributing the database operation to an
application actor.

Replace all five placeholders below. The transaction validates the active
organization and target membership, verifies that the supplied requester ID
currently belongs to an active owner, and requires non-placeholder operator and
ticket identifiers. It does **not** authenticate the operator, prove that the
requester authorized the change, or validate the ticket against an external
system; those controls are the required checks immediately before and after
execution. The transaction locks the organization row before counting owners;
the application role-management RPC takes the same lock, so concurrent owner
changes serialize before the last-owner check.

```sql
begin;

do $$
declare
  target_organization constant uuid := '<organization-id>';
  target_membership constant uuid := '<membership-id>';
  requested_by_owner constant uuid := '<requesting-owner-user-id>';
  operator_identity constant text := '<operator-identity>';
  authorization_ticket constant text := '<authorization-ticket>';
  organization_status public.organization_status;
  target_is_owner boolean;
  active_owner_count integer;
begin
  if nullif(btrim(operator_identity), '') is null
    or operator_identity like '<%>' then
    raise exception 'operator identity is required';
  end if;

  if nullif(btrim(authorization_ticket), '') is null
    or authorization_ticket like '<%>' then
    raise exception 'authorization ticket is required';
  end if;

  select organization.status
  into organization_status
  from public.organizations organization
  where organization.id = target_organization
  for update;

  if not found then
    raise exception 'organization not found';
  end if;

  if organization_status <> 'active' then
    raise exception 'organization is not active';
  end if;

  if not exists (
    select 1
    from public.organization_memberships membership
    join public.membership_roles role
      on role.organization_id = membership.organization_id
     and role.membership_id = membership.id
    where membership.organization_id = target_organization
      and membership.user_id = requested_by_owner
      and membership.status = 'active'
      and role.role = 'owner'
  ) then
    raise exception 'requesting user is not an active owner';
  end if;

  perform 1
  from public.organization_memberships membership
  where membership.organization_id = target_organization
    and membership.id = target_membership
    and membership.status = 'active'
  for update;

  if not found then
    raise exception 'active target membership not found';
  end if;

  select exists (
    select 1
    from public.membership_roles role
    where role.organization_id = target_organization
      and role.membership_id = target_membership
      and role.role = 'owner'
  )
  into target_is_owner;

  select count(distinct membership.id)
  into active_owner_count
  from public.organization_memberships membership
  join public.membership_roles role
    on role.organization_id = membership.organization_id
   and role.membership_id = membership.id
  where membership.organization_id = target_organization
    and membership.status = 'active'
    and role.role = 'owner';

  if target_is_owner and active_owner_count <= 1 then
    raise exception 'cannot suspend the last active owner';
  end if;

  update public.organization_memberships
  set status = 'suspended', updated_at = now()
  where organization_id = target_organization
    and id = target_membership
    and status = 'active';

  if not found then
    raise exception 'active target membership not found or already suspended';
  end if;

  insert into public.audit_log (
    organization_id,
    actor_user_id,
    action,
    target_type,
    target_id,
    metadata
  ) values (
    target_organization,
    null,
    'membership.suspended',
    'membership',
    target_membership::text,
    jsonb_build_object(
      'source', 'operator_runbook',
      'operator_identity', btrim(operator_identity),
      'authorization_ticket', btrim(authorization_ticket),
      'requested_by_user_id', requested_by_owner
    )
  );
end
$$;

commit;
```

After execution, a reviewer other than the operator must:

1. Verify that the membership is `suspended`, the application audit row has a
   `NULL` actor and the three separate metadata fields, and the user can no
   longer open a protected route with the existing session.
2. Verify the actual executing account and UTC execution time against the
   Supabase/platform audit log or approved change-management record.
3. Cross-check the authenticated account with `operator_identity`, and match
   `authorization_ticket`, `requested_by_user_id`, organization, target, and
   outcome to the approved ticket.
4. Attach redacted evidence of both the platform/change record and application
   audit row to the ticket. Do not include tokens, connection details, project
   refs, email addresses, or unneeded personal identifiers.

If the transaction raises an exception, issue `rollback;` before leaving the
SQL Editor. If any identity, authorization, audit, or post-commit access check
does not match, treat it as an authorization incident and escalate; do not
delete the membership or Auth user.

## Tracked dependency exception: demo-only XLSX parser

`xlsx@0.18.5` is retained temporarily as a development dependency used only by
the demo game-sequences import. Its published security advisory has no patched
release in the current package line, so it must never enter the production
dependency graph or production bundle.

On every release:

```powershell
npm audit --omit=dev --audit-level=high
npm run build
rg -n "xlsx|sheetjs" dist
```

The audit must exit zero and the production `dist` search must have no matches.
Review the exception owner and expiry in the release record. This exception
expires when game sequences are migrated; that work must remove `xlsx` or
replace it with a maintained parser before enabling the feature in production.

## Logs and support evidence

Treat logs, HAR files, traces, and screenshots as sensitive. Before sharing:

- remove `Authorization`, cookies, JWTs, refresh tokens, API keys, connection
  strings, project refs, invite links/codes, and query strings;
- redact email addresses, user and membership identifiers, roster details, and
  all health or availability information;
- crop screenshots to the minimum UI area and replace personal values with
  neutral labels;
- reproduce with local fixture accounts whenever possible;
- store sanitized evidence only in the approved support system with the
  shortest applicable retention.

Never upload raw Playwright authentication state, browser storage, Supabase
status output, database dumps, or unredacted screenshots to CI artifacts or
source control.
