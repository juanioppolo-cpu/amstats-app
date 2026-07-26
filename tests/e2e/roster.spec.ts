import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const organizationId = '10000000-0000-4000-8000-000000000001';
const runId = process.env.E2E_RUN_ID ?? 'missing-run-id';
const inviteEmail = `e2e-${runId}@example.test`;
const teamName = `E2E Team ${runId}`;
const playerName = `E2E Athlete ${runId}`;
const editedPlayerName = `${playerName} Edited`;

test.describe.configure({ mode: 'serial' });

test.afterAll(() => {
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
  const sql = `
    do $cleanup$
    declare
      invited_user_id uuid;
    begin
      select invited_user.id
      into invited_user_id
      from auth.users invited_user
      where lower(invited_user.email) = lower(${quote(inviteEmail)});

      update public.players
      set active = false
      where organization_id = ${quote(organizationId)}
        and full_name in (${quote(playerName)}, ${quote(editedPlayerName)});

      update public.teams
      set active = false
      where organization_id = ${quote(organizationId)}
        and name = ${quote(teamName)};

      update public.organization_invitations
      set status = 'revoked'
      where organization_id = ${quote(organizationId)}
        and email_normalized = lower(${quote(inviteEmail)})
        and status = 'pending';

      update public.organization_memberships membership
      set status = 'left'
      where membership.organization_id = ${quote(organizationId)}
        and membership.user_id = invited_user_id
        and membership.status = 'invited';

      delete from public.organization_invitations
      where organization_id = ${quote(organizationId)}
        and email_normalized = lower(${quote(inviteEmail)});

      delete from public.profiles
      where id = invited_user_id;

      delete from auth.users
      where id = invited_user_id;
    end
    $cleanup$;
  `.trim();

  execFileSync(
    process.execPath,
    [
      resolve('node_modules/supabase/dist/supabase.js'),
      'db',
      'query',
      '--local',
      sql,
    ],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
});

test.describe('owner roster administration', () => {
  test.use({ storageState: 'playwright/.auth/owner.json' });

  test('invites a member and creates a team and athlete', async ({
    page,
    request,
  }) => {
    await page.goto('/admin/members');
    await expect(
      page.getByRole('heading', { name: 'Miembros' }),
    ).toBeVisible();

    const emailInput = page.getByLabel(/Correo electr/);
    await emailInput.fill(inviteEmail);
    await page
      .getByRole('button', { name: /Enviar invitaci/ })
      .click();
    await expect(emailInput).toHaveValue('');

    await expect
      .poll(async () => {
        const response = await request.get(
          `http://127.0.0.1:54324/api/v1/search?query=to:${inviteEmail}`,
        );
        const body = (await response.json()) as { total: number };
        return body.total;
      })
      .toBeGreaterThan(0);

    await page.goto('/admin/roster');
    await expect(
      page.getByRole('heading', { name: 'Administrar plantel' }),
    ).toBeVisible();

    await page.getByLabel('Nombre del equipo').fill(teamName);
    await page.getByLabel(/Categor/).fill('E2E');
    await page.getByRole('button', { name: 'Guardar equipo' }).click();
    await expect(
      page.getByRole('listitem').filter({ hasText: teamName }),
    ).toBeVisible();

    await page.getByLabel('Nombre completo').fill(playerName);
    await page.getByLabel(/Posici/).fill('E2E');
    await page.getByRole('button', { name: 'Guardar atleta' }).click();
    await expect(
      page.getByRole('listitem').filter({ hasText: playerName }),
    ).toBeVisible();
  });
});

test.describe('player roster visibility', () => {
  test.use({ storageState: 'playwright/.auth/player.json' });

  test('sees only the linked athlete and cannot bypass roster administration', async ({
    page,
  }) => {
    await page.goto('/roster');

    await expect(
      page.getByRole('heading', { name: 'Plantel' }),
    ).toBeVisible();
    await expect(
      page.getByText('Player One Local', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('Player Two Local', { exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByText(playerName, { exact: true })).toHaveCount(
      0,
    );

    await page.goto('/admin/roster');
    await expect(
      page.getByRole('heading', { name: '403 Forbidden' }),
    ).toBeVisible();
  });
});

test.describe('coach roster administration', () => {
  test.use({ storageState: 'playwright/.auth/coach.json' });

  test('edits the roster without exposing role management', async ({ page }) => {
    await page.goto('/admin/roster');

    await expect(
      page.getByRole('heading', { name: 'Administrar plantel' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Miembros' }),
    ).toHaveCount(0);

    const playerRow = page.getByRole('listitem').filter({ hasText: playerName });
    await playerRow.getByRole('button', { name: 'Editar' }).click();
    await expect(
      page.getByRole('heading', { name: `Editar ${playerName}` }),
    ).toBeVisible();
    await page.getByLabel('Nombre completo').fill(editedPlayerName);
    await page.getByRole('button', { name: 'Guardar atleta' }).click();
    await expect(
      page.getByRole('listitem').filter({ hasText: editedPlayerName }),
    ).toBeVisible();

    const editedPlayerRow = page
      .getByRole('listitem')
      .filter({ hasText: editedPlayerName });
    await editedPlayerRow.getByRole('button', { name: 'Archivar' }).click();
    await expect(editedPlayerRow).toContainText('(archivado)');

    await page.goto('/admin/members');
    await expect(
      page.getByRole('heading', { name: '403 Forbidden' }),
    ).toBeVisible();
  });
});
