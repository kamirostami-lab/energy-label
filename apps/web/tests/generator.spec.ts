// Making a label in a real browser against the built Worker (Build Brief 01 sections 4 and 9):
// keyboard-only completion, the steps, validation states, the free preview export, and axe-core.
import { expect, test, type Page } from '@playwright/test';
import {
  checkAxe,
  checks,
  enterFsanzExample,
  next,
  openMenu,
  openPlace,
  openStep,
  startLabel,
} from './helpers';

/** Presses Tab until the element matching `selector` has focus: proves it is reachable. */
async function tabTo(page: Page, selector: string, max = 80) {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`${selector} could not be reached with the Tab key`);
}

const preview = (page: Page) => page.getByRole('img', { name: /^Preview of the energy statement/ });
const heading = (page: Page, name: string) => page.getByRole('heading', { name });
const makePreview = (page: Page) => page.getByRole('button', { name: 'Make the free preview' });

async function nameLabel(page: Page, name: string) {
  await page.getByLabel('Producer').fill('Komms-Haus');
  await page.getByLabel('Drink', { exact: true }).fill(name);
}

// E2E_CPU_THROTTLE=4 slows the browser's CPU fourfold, to shake out timing races locally.
test.beforeEach(async ({ page }) => {
  const rate = Number(process.env.E2E_CPU_THROTTLE ?? 1);
  if (rate > 1) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  }
});

test('says what the app is and shows a finished statement on the first screen', async ({
  page,
}) => {
  await page.goto('/');
  await expect(heading(page, 'Your energy statement, at the size it prints')).toBeVisible();
  await expect(page.getByText(/packaged from 13 August 2028 must carry this/)).toBeVisible();
  const example = page.getByRole('img', {
    name: /^ENERGY INFORMATION\. Servings per bottle: 7\.5/,
  });
  await expect(example).toBeVisible();
  await expect(page.getByRole('link', { name: 'Enter your numbers' })).toBeVisible();
  await checkAxe(page);
});

test('makes a label with the keyboard only', async ({ page }) => {
  await page.goto('/');
  await tabTo(page, 'main a.primary');
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Four numbers fill the statement')).toBeFocused();
  await tabTo(page, 'input[name="beverage"]');
  await page.keyboard.press('ArrowDown'); // fortified wine: 60 mL serving, "bottle"
  await expect(page.getByRole('radio', { name: 'Fortified wine' })).toBeChecked();
  await expect(page.getByLabel('One serving')).toHaveValue('60');
  await tabTo(page, '#abv');
  await page.keyboard.type('21.1');
  await tabTo(page, '#package-ml');
  await page.keyboard.type('720');
  await tabTo(page, '#kj');
  await page.keyboard.type('592');
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Set the size and the ink')).toBeFocused();
  await tabTo(page, 'button[type="submit"]');
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Name the drink and get the files')).toBeFocused();

  await expect(preview(page)).toHaveAttribute('alt', /Servings per bottle: 12\./);
  await expect(preview(page)).toHaveAttribute(
    'alt',
    /Serving size: 60 mL \(1 standard drink\)\. .*Average quantity per serving: 355 kJ\./,
  );
  await expect(checks(page)).toContainText('The statement is complete.');
  // 11.99 standard drinks: more than 10, so the nearest whole number (Standard 2.7.1—4(2)).
  await expect(checks(page)).toContainText('“12 standard drinks”');

  await tabTo(page, '#producer');
  await page.keyboard.type('Komms-Haus');
  await tabTo(page, '#sku');
  await page.keyboard.type('FSANZ example');
  await tabTo(page, '.ways button.primary');
  await page.keyboard.press('Enter');

  await expect(heading(page, 'Your preview files')).toBeFocused();
  const links = page.locator('ul.files a');
  await expect(links).toHaveCount(2);
  const names = await links.allTextContents();
  const stem = /^\d{8}-komms-haus-fsanz-example-energy-panel-50mm/;
  expect(names.every((name) => stem.test(name))).toBe(true);
  // Pixels only: no vector artwork to take the PREVIEW mark off.
  expect(names.map((name) => name.replace(stem, ''))).toEqual([
    '-preview.png',
    '-proof-preview.pdf',
  ]);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    (async () => {
      await tabTo(page, 'ul.files a');
      await page.keyboard.press('Enter');
    })(),
  ]);
  expect(download.suggestedFilename()).toMatch(/-preview\.png$/);
});

test('goes back and forward between the steps, and keeps the label on a reload', async ({
  page,
}) => {
  await page.goto('/');
  await startLabel(page, 'Beer');
  await page.getByLabel('Alcohol').fill('4.6');
  await page.getByLabel('Volume').fill('375');
  await page.getByLabel('Energy in 100 mL').fill('151');
  await next(page);
  await expect(page).toHaveURL(/\/#print$/);
  await page.getByRole('radio', { name: '35', exact: true }).check();

  await page.goBack();
  await expect(heading(page, 'Four numbers fill the statement')).toBeVisible();
  await expect(page.getByLabel('Alcohol')).toHaveValue('4.6');
  await page.goForward();
  await expect(page.getByRole('radio', { name: '35', exact: true })).toBeChecked();

  await page.reload();
  await expect(heading(page, 'Set the size and the ink')).toBeVisible();
  await expect(page.getByRole('radio', { name: '35', exact: true })).toBeChecked();
  await expect(checks(page)).toContainText('The statement is complete.');
  await openStep(page, 'Numbers');
  await expect(page.getByLabel('Volume')).toHaveValue('375');

  // The first screen offers the label under way, and a new one that starts from nothing.
  await openPlace(page, 'New label');
  await page.getByRole('link', { name: 'Continue your label' }).click();
  await expect(page.getByLabel('Volume')).toHaveValue('375');
  await openPlace(page, 'New label');
  await startLabel(page, 'Cider');
  await expect(page.getByLabel('Volume')).toHaveValue('');
});

test('opens the first step when it is asked for before the page has loaded', async ({ page }) => {
  // Hold the page's scripts until the link has been followed, as on a slow connection.
  let release!: () => void;
  const scripts = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/_app/immutable/**/*.js', async (route) => {
    await scripts;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await page.getByRole('link', { name: 'Enter your numbers' }).click({ noWaitAfter: true });
  await expect(page).toHaveURL(/\/#numbers$/);
  release();
  await expect(heading(page, 'Four numbers fill the statement')).toBeVisible();
});

test('opens the addresses the steps had before', async ({ page }) => {
  await page.goto('/#serving');
  await expect(heading(page, 'Four numbers fill the statement')).toBeVisible();
  await expect(page).toHaveURL(/\/#numbers$/);
});

test('fills the statement in while the numbers are entered', async ({ page }) => {
  await page.goto('/');
  await startLabel(page, 'Wine');
  const spot = (name: string) => page.locator(`[data-spot="${name}"]`);
  await expect(spot('serving_ml')).toHaveText('100 mL');
  await page.getByLabel('Volume').fill('750');
  await expect(spot('package_ml')).toHaveText('7.5');
  await page.getByLabel('Alcohol').fill('13.5');
  await expect(spot('abv')).toHaveText('(1.1 standard drinks)');
  await page.getByLabel('Energy in 100 mL').fill('316');
  // Complete: the drawn image takes the place of the words, with the same places marked on it.
  await expect(preview(page)).toBeVisible();
  await expect(page.locator('[data-spot]')).toHaveCount(4);
  await expect(page.locator('svg.line path')).toHaveAttribute('d', /^M[\d.]+ [\d.]+H/);
});

test('fills every step with an example', async ({ page }) => {
  await page.goto('/');
  await startLabel(page, 'Wine');
  await page.getByRole('button', { name: 'Show an example' }).click();
  await expect(checks(page)).toContainText('The statement is complete.');
  await expect(preview(page)).toHaveAttribute('alt', /Servings per bottle: 7\.5\./);
});

test('asks for what is missing before it goes on', async ({ page }) => {
  await page.goto('/');
  await startLabel(page, 'Wine');
  const button = page.locator('form.step button[type="submit"]');
  await expect(button).toHaveText('3 numbers still to enter');
  const abv = page.getByLabel('Alcohol');
  await expect(abv).not.toHaveAttribute('aria-invalid', 'true');
  await next(page);
  await expect(abv).toBeFocused();
  await expect(abv).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#abv-msg')).toContainText('Enter the alcohol content');
  await expect(heading(page, 'Four numbers fill the statement')).toBeVisible();
  await abv.fill('13.5');
  await page.getByLabel('Volume').fill('750');
  await expect(button).toHaveText('Still to enter: energy');
});

test('below 0.5% ABV asks whether the Code names the drink', async ({ page }) => {
  await page.goto('/');
  await startLabel(page, 'Beer');
  await page.getByLabel('Alcohol').fill('0.4');
  await page.getByLabel('Volume').fill('375');
  await page.getByLabel('Energy in 100 mL').fill('90');
  await expect(page.getByText('Is it one of the drinks the Code names?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'One question still to answer' })).toBeVisible();
  await next(page);
  await expect(page.getByRole('radio', { name: 'Yes' })).toBeFocused();

  await page.getByRole('radio', { name: 'Yes' }).check();
  await expect(checks(page)).toContainText('The statement is complete.');
  await expect(preview(page)).toHaveAttribute('alt', /Servings per can: 1\./);
});

test('shows field messages once a field has been left, and warnings do not block', async ({
  page,
}) => {
  await page.goto('/');
  await startLabel(page, 'Wine');
  const abv = page.getByLabel('Alcohol');
  await abv.fill('abc');
  await abv.blur();
  await expect(abv).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#abv-msg')).toContainText('Enter the alcohol content');

  await abv.fill('13.5');
  await page.getByLabel('Volume').fill('750');
  await page.getByText('Does this label need the statement?').click();
  await page.getByLabel('The label already has a nutrition information panel.').check();
  await page.getByLabel('Energy in 100 mL').fill('316');
  await expect(checks(page)).toContainText('The statement is complete.');
  await expect(checks(page)).toContainText('nutrition information panel');
});

test('shows the statement at its printed size, on a screen set with a bank card', async ({
  page,
}) => {
  await page.goto('/');
  await enterFsanzExample(page);
  await openStep(page, 'Print');
  await expect(page.getByText(/^Enlarged here\. It prints at 50 × /)).toBeVisible();
  await page.getByRole('button', { name: 'Show actual size' }).click();
  await expect(page.getByText(/^Shown at its printed size, 50 × /)).toBeVisible();
  const size = async (image: ReturnType<typeof preview>) =>
    image.evaluate((element) => element.getBoundingClientRect().width);
  const before = await size(preview(page));

  await page.getByRole('button', { name: 'Check it on your bottle' }).click();
  const dialog = page.getByRole('dialog', { name: 'Hold the screen beside your bottle' });
  await expect(dialog).toBeVisible();
  await checkAxe(page);
  expect(await size(dialog.getByRole('img'))).toBeCloseTo(before, 0);
  const scale = dialog.getByRole('slider', { name: 'Screen scale' });
  await scale.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  expect(await size(dialog.getByRole('img'))).toBeGreaterThan(before);
  const set = await scale.inputValue();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();

  // The browser remembers the scale.
  await page.reload();
  await page.getByRole('button', { name: 'Check it on your bottle' }).click();
  await expect(scale).toHaveValue(set);
});

test('asks before leaving the free files behind, and offers them in one download', async ({
  page,
}) => {
  await page.goto('/');
  await enterFsanzExample(page);
  await nameLabel(page, 'FSANZ example');
  await makePreview(page).click();
  await expect(page.locator('ul.files a')).toHaveCount(2);

  // Leaving is questioned, and staying keeps the files.
  const asked: string[] = [];
  page.once('dialog', async (dialog) => {
    asked.push(dialog.message());
    await dialog.dismiss();
  });
  await openPlace(page, 'Prices');
  await expect.poll(() => asked).toHaveLength(1);
  expect(asked[0]).toContain('not kept after you leave this page');
  await expect(page).toHaveURL(/\/#files$/);
  await expect(page.locator('ul.files a')).toHaveCount(2);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download both' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^\d{8}-komms-haus-fsanz-example-energy-panel-50mm-preview\.zip$/,
  );
  // Once downloaded, the page lets its visitor go without asking.
  await openPlace(page, 'Prices');
  await expect(page).toHaveURL(/\/billing$/);
});

test('allows one free preview export per browser', async ({ page }) => {
  await page.goto('/');
  await enterFsanzExample(page);
  await nameLabel(page, 'FSANZ example');
  await makePreview(page).click();
  await expect(page.locator('ul.files a')).toHaveCount(2);

  // The files were not downloaded, so the browser asks before the reload.
  page.once('dialog', (dialog) => dialog.accept());
  await page.reload();
  await expect(page.getByText('This browser has used its free preview.')).toBeVisible();
  await expect(makePreview(page)).toHaveCount(0);
});

test('exports the values on screen even when clicked straight after typing', async ({ page }) => {
  await page.goto('/');
  await enterFsanzExample(page);
  await nameLabel(page, 'Quick');
  await openStep(page, 'Print');
  // The width changes and the files are asked for before the preview has caught up.
  await page.getByRole('radio', { name: '35', exact: true }).check();
  await next(page);
  await makePreview(page).click();
  await expect(page.locator('ul.files a').first()).toContainText('-35mm-');
});

test('opens the unfinished step when the files are asked for too early', async ({ page }) => {
  await page.goto('/');
  await startLabel(page, 'Wine');
  await page.getByLabel('Alcohol').fill('13.5');
  await page.getByLabel('Volume').fill('750');
  await openStep(page, 'Files');
  await nameLabel(page, 'Blocked');
  await makePreview(page).click();
  await expect(heading(page, 'Four numbers fill the statement')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('Complete this step before the files are made.');
  await expect(page.getByLabel('Energy in 100 mL')).toBeFocused();
  await expect(page.locator('#kj_per_100ml-msg')).toContainText('Enter the average energy');
});

test('asks for the producer and the drink before exporting', async ({ page }) => {
  await page.goto('/');
  await enterFsanzExample(page);
  await makePreview(page).click();
  await expect(page.getByLabel('Producer')).toBeFocused();
  await expect(page.locator('#producer-msg')).toHaveText('Enter the producer’s name.');
});

for (const [name, viewport] of [
  ['a desktop', { width: 1280, height: 800 }],
  ['a phone', { width: 390, height: 844 }],
] as const) {
  test(`has no serious accessibility faults and nothing cut off on ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const check = async () => {
      await checkAxe(page);
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over).toBe(0);
    };
    await page.goto('/');
    await check();

    // Field errors, the question below the threshold and the exceptions.
    await startLabel(page, 'Beer');
    await page.getByLabel('Alcohol').fill('0.3');
    await next(page);
    await page.getByText('Does this label need the statement?').click();
    await check();
    await page.getByLabel('Volume').fill('330'); // less than the usual 375 mL serving
    await page.getByRole('radio', { name: 'Yes' }).check();
    await page.getByLabel('Energy in 100 mL').fill('80');
    await expect(preview(page)).toBeVisible();
    await check();
    await next(page);
    await page.getByRole('radio', { name: 'White' }).check();
    await expect(preview(page)).toBeVisible();
    await check();
    await next(page);
    await check();
    await openMenu(page);
    await check();
  });
}
