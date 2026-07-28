import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const organizationId = '10000000-0000-4000-8000-000000000001';
// A date no other run would choose, so the cleanup below can key on it.
const sessionDate = '2019-03-14';
const recordedAt = `${sessionDate}T00:00:00+00`;

function runSql(sql: string): void {
  execFileSync(
    process.execPath,
    [
      resolve('node_modules/supabase/dist/supabase.js'),
      'db',
      'query',
      '--local',
      sql.trim(),
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
}

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

test.describe.configure({ mode: 'serial' });

// The first test publishes through the interface, which only works from a
// known starting point. Without this the spec passes once and then fails on
// a disabled button for the rest of the day.
// `supabase db query` runs one statement, so both hooks use a do block.
const resetSql = `
  do $reset$
  begin
    delete from public.form_responses
    where organization_id = ${quote(organizationId)}
      and recorded_at = ${quote(recordedAt)}::timestamptz;

    update public.organization_form_templates
    set status = 'retired'
    where organization_id = ${quote(organizationId)}
      and definition_key = 'attendance.session'
      and status <> 'retired';
  end
  $reset$;
`;

test.beforeAll(() => {
  runSql(resetSql);
});

test.afterAll(() => {
  runSql(resetSql);
});

test.describe('attendance capture', () => {
  test.describe('as the owner', () => {
    test.use({ storageState: 'playwright/.auth/owner.json' });

    test('publishes the attendance template', async ({ page }) => {
      await page.goto('/admin/forms');

      const row = page
        .getByRole('listitem')
        .filter({ hasText: 'Asistencia a la sesión' });
      await row.getByRole('button', { name: 'Publicar' }).click();
      await expect(row).toContainText('Publicado');
    });
  });

  test.describe('as the coach', () => {
    test.use({ storageState: 'playwright/.auth/coach.json' });

    test('records attendance, reloads, and corrects it', async ({ page }) => {
      await page.goto('/data-entry');
      await expect(
        page.getByRole('heading', { name: 'Formularios para completar' }),
      ).toBeVisible();

      await page
        .getByRole('listitem')
        .filter({ hasText: 'Asistencia a la sesión' })
        .getByRole('link', { name: 'Completar' })
        .click();

      await expect(
        page.getByRole('heading', { name: 'Asistencia' }),
      ).toBeVisible();
      await page.getByLabel('Fecha').fill(sessionDate);

      const athleteRow = page
        .getByRole('listitem')
        .filter({ hasText: 'Player One Local' });
      await athleteRow.getByRole('radio', { name: 'Presente' }).check();
      await page.getByRole('button', { name: 'Guardar asistencia' }).click();
      await expect(page.getByText('Asistencia guardada.')).toBeVisible();

      // A direct reload must show the stored state, not a blank grid.
      await page.goto('/data-entry/attendance');
      await page.getByLabel('Fecha').fill(sessionDate);
      await expect(
        athleteRow.getByRole('radio', { name: 'Presente' }),
      ).toBeChecked();

      // Correcting the same session must replace it, never duplicate it.
      await athleteRow.getByRole('radio', { name: 'Tarde' }).check();
      await page.getByRole('button', { name: 'Guardar asistencia' }).click();
      await expect(page.getByText('Asistencia guardada.')).toBeVisible();

      await page.goto('/data-entry/attendance');
      await page.getByLabel('Fecha').fill(sessionDate);
      await expect(
        athleteRow.getByRole('radio', { name: 'Tarde' }),
      ).toBeChecked();
      await expect(
        athleteRow.getByRole('radio', { name: 'Presente' }),
      ).not.toBeChecked();
    });
  });

  test.describe('as a player', () => {
    test.use({ storageState: 'playwright/.auth/player.json' });

    test('is refused the capture routes', async ({ page }) => {
      await page.goto('/data-entry');
      await expect(
        page.getByRole('heading', { name: '403 Forbidden' }),
      ).toBeVisible();

      await page.goto('/data-entry/attendance');
      await expect(
        page.getByRole('heading', { name: '403 Forbidden' }),
      ).toBeVisible();
    });
  });
});
