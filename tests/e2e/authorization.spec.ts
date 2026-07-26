import { expect, test } from '@playwright/test';

const organizationOneId = '10000000-0000-4000-8000-000000000001';
const organizationTwoPlayer = 'Player Two Local';

test('unauthenticated admin deep link redirects to login', async ({ page }) => {
  await page.goto('/admin/members');

  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole('heading', { name: 'Sign in to AMS' }),
  ).toBeVisible();
});

test.describe('player authorization', () => {
  test.use({ storageState: 'playwright/.auth/player.json' });

  test('direct admin navigation returns forbidden', async ({ page }) => {
    await page.goto('/admin/members');

    await expect(
      page.getByRole('heading', { name: '403 Forbidden' }),
    ).toBeVisible();
  });
});

test.describe('organization isolation', () => {
  test.use({ storageState: 'playwright/.auth/second-owner.json' });

  test('second organization cannot read the first organization roster', async ({
    page,
  }) => {
    await page.goto('/');

    const result = await page.evaluate(
      async ({ organizationId, supabaseUrl, publishableKey }) => {
        const storageKey = Object.keys(localStorage).find(
          (key) => key.startsWith('sb-') && key.endsWith('-auth-token'),
        );
        const storedSession = storageKey
          ? JSON.parse(localStorage.getItem(storageKey) ?? '{}')
          : null;
        const accessToken = storedSession?.access_token;

        const response = await fetch(
          `${supabaseUrl}/rest/v1/players?organization_id=eq.${organizationId}&select=full_name`,
          {
            headers: {
              apikey: publishableKey,
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );

        return {
          status: response.status,
          body: await response.text(),
        };
      },
      {
        organizationId: organizationOneId,
        supabaseUrl: process.env.E2E_SUPABASE_URL ?? '',
        publishableKey: process.env.E2E_SUPABASE_PUBLISHABLE_KEY ?? '',
      },
    );

    expect([200, 403]).toContain(result.status);
    if (result.status === 200) {
      expect(JSON.parse(result.body)).toEqual([]);
    }
    expect(result.body).not.toContain(organizationTwoPlayer);
    expect(result.body).not.toContain('Player One Local');
  });
});

test.describe('unaffiliated user authorization', () => {
  test.use({ storageState: 'playwright/.auth/unaffiliated.json' });

  test('authenticated user without a membership stays on the pending page', async ({
    page,
  }) => {
    await page.goto('/admin/members');

    await expect(page).toHaveURL(/\/membership-pending$/);
    await expect(
      page.getByRole('heading', { name: 'Membership pending' }),
    ).toBeVisible();
  });
});

test.describe('suspended member authorization', () => {
  test.use({ storageState: 'playwright/.auth/suspended.json' });

  test('suspended member cannot reopen a protected route', async ({ page }) => {
    await page.goto('/roster');

    await expect(page).toHaveURL(/\/membership-pending$/);
    await expect(
      page.getByRole('heading', { name: 'Membership pending' }),
    ).toBeVisible();
  });
});
