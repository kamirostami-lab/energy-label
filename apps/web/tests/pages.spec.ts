// The pages beside the making of a label: what each line of the statement means, the prices, the
// saved labels and sign-in, on a desktop and on a phone.
import { expect, test } from '@playwright/test';
import { checkAxe, nav } from './helpers';

test('explains the statement line by line and leads to making one', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'The standard').click();
  await expect(page).toHaveURL(/\/standard$/);
  await expect(
    page.getByRole('heading', { name: 'What each line of the statement means' }),
  ).toBeVisible();
  for (const name of ['Servings per bottle', 'Serving size', 'Energy per serving']) {
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
  await expect(page.getByText(/Packaged from 13 August 2028/)).toBeVisible();
  await expect(page.getByText(/less than 100 cm² of surface/)).toBeVisible();
  await page.getByRole('link', { name: 'Make a label' }).click();
  await expect(page.getByRole('heading', { name: 'What are you labelling?' })).toBeVisible();
});

for (const [name, viewport] of [
  ['a desktop', { width: 1280, height: 800 }],
  ['a phone', { width: 390, height: 844 }],
] as const) {
  for (const path of ['/standard', '/billing', '/skus', '/sign-in', '/sign-in/confirm']) {
    test(`${path} has no serious accessibility faults and nothing cut off on ${name}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByText('Loading…')).toHaveCount(0);
      await checkAxe(page);
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over).toBe(0);
    });
  }
}
