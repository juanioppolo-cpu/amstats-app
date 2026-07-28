import { mkdir } from 'node:fs/promises';
import { expect, test as setup } from '@playwright/test';

const authDirectory = 'playwright/.auth';
const password = 'Local-Test-Only-2026!';

const accounts = [
  { name: 'owner', email: 'owner@example.test', membership: 'active' },
  { name: 'coach', email: 'coach@example.test', membership: 'active' },
  { name: 'player', email: 'player@example.test', membership: 'active' },
  {
    name: 'second-owner',
    email: 'second-owner@example.test',
    membership: 'active',
  },
  {
    name: 'unaffiliated',
    email: 'unaffiliated@example.test',
    membership: 'pending',
  },
  {
    name: 'suspended',
    email: 'suspended@example.test',
    membership: 'pending',
  },
] as const;

setup.beforeAll(async () => {
  await mkdir(authDirectory, { recursive: true });
});

for (const account of accounts) {
  setup(`authenticate ${account.name}`, async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();

    // The local Auth and PostgREST containers can straddle a one-second clock
    // boundary. Re-entering the protected route after the token's iat avoids a
    // local-only "JWT issued at future" response without weakening assertions.
    await page.waitForTimeout(1_100);
    await page.goto('/');
    if (account.membership === 'active') {
      await expect(page).toHaveURL(/\/$/);
      // The production shell's brand. There is no heading named "AMS" and
      // never was, so the previous assertion could only ever time out.
      await expect(
        page.getByRole('link', { name: 'AMS — Inicio' }),
      ).toBeVisible();
    } else {
      await expect(page).toHaveURL(/\/membership-pending$/);
      await expect(
        page.getByRole('heading', { name: 'Membership pending' }),
      ).toBeVisible();
    }
    await page.context().storageState({
      path: `${authDirectory}/${account.name}.json`,
    });
  });
}
