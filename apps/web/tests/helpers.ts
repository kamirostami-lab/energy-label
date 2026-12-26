// What the browser tests share: signing in through the local outbox, axe-core, and the FSANZ
// guidance example entered in the generator.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** The list beside the drawing: what is missing, what to look at, and what is finished. */
export const checks = (page: Page) =>
  page.getByRole('complementary', { name: 'Your label so far' }).getByRole('status');
export const drink = (page: Page, name: string) =>
  page.getByRole('link', { name: new RegExp(`^${name}`) });
export const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true });
export const next = (page: Page) => page.getByRole('button', { name: /^Next:/ }).click();
export const openStep = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Steps' }).getByRole('link', { name }).click();
export const uniqueEmail = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

/** The newest sign-in link sent to `email` (the Worker runs with MAIL_TRANSPORT=outbox). */
export async function signInLink(page: Page, email: string): Promise<string> {
  let link: string | undefined;
  await expect(async () => {
    const res = await page.request.get(`/api/dev/outbox?to=${encodeURIComponent(email)}`);
    const { messages } = (await res.json()) as { messages: Array<{ text: string }> };
    link = /(http\S+#token=[\w-]+)/.exec(messages.at(-1)?.text ?? '')?.[1];
    expect(link).toBeTruthy();
  }).toPass();
  return link!;
}

/** Asks for a link on the sign-in page, follows it and finishes signing in. */
export async function signIn(page: Page, email: string) {
  if (!page.url().endsWith('/sign-in')) await page.goto('/sign-in');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeFocused();
  const link = await signInLink(page, email);
  await page.goto(link);
  await expect(page).toHaveURL(/\/sign-in\/confirm$/); // the token leaves the address bar
  await page.getByRole('button', { name: 'Finish signing in' }).click();
  // Signed in once the page moves on, to the saved labels or the one being made.
  await expect(page).not.toHaveURL(/\/sign-in/);
}

export async function checkAxe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

/** Chooses a drink on the first screen, which has to be showing. */
export async function startLabel(page: Page, name: string) {
  await drink(page, name).click();
  await expect(page.getByRole('heading', { name: 'Tell us about the drink' })).toBeVisible();
  await expect(page.getByRole('radio', { name, exact: true })).toBeChecked();
}

/**
 * The FSANZ guidance example, from the first screen to the files: fortified wine, 21.1% ABV,
 * 720 mL, 592 kJ per 100 mL.
 */
export async function enterFsanzExample(page: Page) {
  await startLabel(page, 'Fortified wine');
  await page.getByLabel('Alcohol').fill('21.1');
  await page.getByLabel('Volume').fill('720');
  await next(page);
  await page.getByLabel('Average energy').fill('592');
  await next(page);
  await next(page);
  await expect(page.getByRole('heading', { name: 'Name the label' })).toBeVisible();
  await expect(checks(page)).toContainText('The statement is complete.');
}
