import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const organizationId = '10000000-0000-4000-8000-000000000001';
// A definition this spec owns outright, so it cannot collide with the
// attendance template that data-entry.spec.ts publishes and retires.
const definitionKey = 'physical.field-session';

test.describe.configure({ mode: 'serial' });

test.afterAll(() => {
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

  execFileSync(
    process.execPath,
    [
      resolve('node_modules/supabase/dist/supabase.js'),
      'db',
      'query',
      '--local',
      `
        update public.organization_form_templates
        set status = 'retired'
        where organization_id = ${quote(organizationId)}
          and definition_key = ${quote(definitionKey)}
          and status <> 'retired';
      `.trim(),
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
});

test.describe('form catalog administration', () => {
  test.describe('as the owner', () => {
    test.use({ storageState: 'playwright/.auth/owner.json' });

    test('publishes and retires a template', async ({ page }) => {
      await page.goto('/admin/forms');
      await expect(
        page.getByRole('heading', { name: 'Formularios', exact: true }),
      ).toBeVisible();

      const row = page
        .getByRole('listitem')
        .filter({ hasText: 'Sesión de campo' });

      await row.getByRole('button', { name: 'Publicar' }).click();
      await expect(row).toContainText('Publicado');

      // A direct reload must show the persisted status, not optimistic state.
      await page.goto('/admin/forms');
      await expect(
        page.getByRole('listitem').filter({ hasText: 'Sesión de campo' }),
      ).toContainText('Publicado');

      await page
        .getByRole('listitem')
        .filter({ hasText: 'Sesión de campo' })
        .getByRole('button', { name: 'Retirar' })
        .click();
      await expect(
        page.getByRole('listitem').filter({ hasText: 'Sesión de campo' }),
      ).toContainText('Retirado');
    });
  });

  test.describe('as the coach', () => {
    test.use({ storageState: 'playwright/.auth/coach.json' });

    test('is refused the catalog', async ({ page }) => {
      await page.goto('/admin/forms');

      await expect(
        page.getByRole('heading', { name: '403 Forbidden' }),
      ).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'Formularios' }),
      ).toHaveCount(0);
    });
  });
});
