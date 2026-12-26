// Accounts in a real browser (Build Brief 01 sections 5, 6 and 8): magic-link sign-in through the
// local outbox, SKU records saved from the generator, the account's free export stored and
// listed with its rules version, the SKU list and its CSV, and axe-core on the new pages.
import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { checkAxe, checks, enterFsanzExample, openStep, signIn, signInLink, startLabel, uniqueEmail, } from './helpers';
test('signs in with an emailed link, saves a SKU, exports it and lists it', async ({ page }) => {
    await signIn(page, uniqueEmail());
    await expect(page).toHaveURL(/\/skus$/);
    await expect(page.getByText('No SKUs yet.')).toBeVisible();
    await checkAxe(page);
    await page.getByLabel('Organisation name').fill('Komms-Haus');
    await page.getByRole('button', { name: 'Save account details' }).click();
    await expect(page.getByText('Account details saved.')).toBeVisible();
    await page.getByRole('link', { name: 'New SKU' }).click();
    await enterFsanzExample(page);
    await expect(page.getByLabel('Producer')).toHaveValue('Komms-Haus');
    await page.getByLabel('Drink', { exact: true }).fill('Reserve Tawny');
    await page.getByLabel('Vintage or batch').fill('Batch 7');
    await page.getByRole('button', { name: 'Save label' }).click();
    await expect(page.getByText('Saved to My labels.')).toBeVisible();
    await expect(page).toHaveURL(/\/\?sku=[\w-]+#files$/);
    await page.getByLabel('Vintage or batch').fill('Batch 8');
    await expect(page.getByText('Unsaved changes.')).toBeVisible();
    // Exporting saves the change first, then records the export against the SKU.
    await page.getByRole('button', { name: 'Make the free preview' }).click();
    await expect(page.getByRole('heading', { name: 'Your preview files' })).toBeFocused();
    const links = page.locator('ul.files a');
    await expect(links).toHaveCount(2);
    const names = await links.allTextContents();
    const stem = /^\d{8}-komms-haus-reserve-tawny-energy-panel-50mm/;
    expect(names.map((name) => name.replace(stem, ''))).toEqual([
        '-preview.png',
        '-proof-preview.pdf',
    ]);
    const [download] = await Promise.all([page.waitForEvent('download'), links.nth(1).click()]);
    expect(download.suggestedFilename()).toBe(names[1]);
    const pdf = await readFile((await download.path()));
    expect(pdf.subarray(0, 8).toString('latin1')).toBe('%PDF-1.6');
    await expect(page.getByText('Saved to My labels.')).toBeVisible();
    await expect(page.getByText('This account has used its free preview.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Make the free preview' })).toHaveCount(0);
    const history = page.locator('ol.history > li');
    await expect(history).toHaveCount(1);
    await expect(history.first()).toContainText(/Free preview, rules version \d+\.\d+\.\d+/);
    await checkAxe(page);
    await page.getByRole('link', { name: 'My labels' }).click();
    const row = page.getByRole('row', { name: /Reserve Tawny/ });
    await expect(row).toContainText('Fortified wine');
    await expect(row).toContainText('Komms-Haus');
    await expect(row).toContainText('Batch 8');
    await expect(row).toContainText(/\d+\.\d+\.\d+/);
    await checkAxe(page);
    const [csv] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('link', { name: 'Download the list (CSV)' }).click(),
    ]);
    expect(csv.suggestedFilename()).toMatch(/^\d{8}-komms-haus-energy-panel-skus\.csv$/);
    const text = await readFile((await csv.path()), 'utf8');
    expect(text.split('\r\n')[1]).toContain(',Reserve Tawny,Komms-Haus,fortified_wine,Batch 8,21.1,720,60,');
    const [record] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('link', { name: 'Download the export record (CSV)' }).click(),
    ]);
    expect(record.suggestedFilename()).toMatch(/^\d{8}-komms-haus-energy-panel-exports\.csv$/);
    const rows = (await readFile((await record.path()), 'utf8')).trim().split('\r\n');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatch(/,true,free,Komms-Haus,Reserve Tawny,Batch 8,21\.1,720,60,.*,[0-9a-f]{64}$/);
    // Opening the SKU from the list brings its values and exports back.
    await row.getByRole('link', { name: 'Reserve Tawny' }).click();
    await expect(page.getByLabel('Drink', { exact: true })).toHaveValue('Reserve Tawny');
    await expect(page.getByLabel('Vintage or batch')).toHaveValue('Batch 8');
    await expect(checks(page)).toContainText('The statement is complete.');
    await expect(page.locator('ol.history > li')).toHaveCount(1);
    await expect(page.getByText('Saved to My labels.')).toBeVisible();
    await openStep(page, 'Drink');
    await expect(page.getByLabel('Alcohol')).toHaveValue('21.1');
    // The header's "New label" leaves the saved one for a new, empty label.
    await page.getByRole('link', { name: 'New label' }).click();
    await expect(page).toHaveURL(/\/$/);
    await startLabel(page, 'Wine');
    await expect(page.getByLabel('Alcohol')).toHaveValue('');
    await openStep(page, 'Files');
    await expect(page.getByLabel('Drink', { exact: true })).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Save label' })).toBeVisible();
});
test('keeps values entered before signing in, to save them as a label', async ({ page }) => {
    await page.goto('/');
    await enterFsanzExample(page);
    await page.getByLabel('Producer').fill('Château Lune');
    await page.getByLabel('Drink', { exact: true }).fill('Tawny');
    await page.locator('form.step').getByRole('link', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await checkAxe(page);
    await signIn(page, uniqueEmail());
    await expect(page).toHaveURL(/\/#files$/);
    await expect(page.getByLabel('Producer')).toHaveValue('Château Lune');
    await expect(page.getByLabel('Drink', { exact: true })).toHaveValue('Tawny');
    await page.getByRole('button', { name: 'Save label' }).click();
    await expect(page.getByText('Saved to My labels.')).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('link', { name: 'Sign in' }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What are you labelling?' })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
});
test('uses each sign-in link once', async ({ page }) => {
    const email = uniqueEmail();
    await page.goto('/sign-in');
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    const link = await signInLink(page, email);
    await page.goto(link);
    await checkAxe(page);
    await page.getByRole('button', { name: 'Finish signing in' }).click();
    await expect(page).toHaveURL(/\/skus$/);
    await page.goto(link);
    await page.getByRole('button', { name: 'Finish signing in' }).click();
    await expect(page.getByRole('alert')).toHaveText('This sign-in link has expired or has already been used. Ask for a new one.');
    await expect(page.getByRole('link', { name: 'Ask for a new sign-in link' })).toBeVisible();
});
test('asks for a valid email address', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await expect(page.getByLabel('Email address')).toBeFocused();
    await expect(page.locator('#email-msg')).toHaveText('Enter your email address.');
    await page.getByLabel('Email address').fill('not-an-address');
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await expect(page.locator('#email-msg')).toHaveText('Enter a valid email address.');
    await expect(page.getByLabel('Email address')).toHaveAttribute('aria-invalid', 'true');
});
test('asks visitors who are signed out to sign in for SKUs', async ({ page }) => {
    await page.goto('/skus');
    await expect(page.getByRole('link', { name: 'Sign in' }).last()).toBeVisible();
    await expect(page.getByText(/to see your SKUs/)).toBeVisible();
    await page.goto('/?sku=missing');
    await expect(page.getByRole('alert')).toContainText('Sign in to open this label.');
});
test('deletes a SKU, then the account after its email address is typed', async ({ page }) => {
    const email = uniqueEmail();
    await signIn(page, email);
    await page.getByRole('link', { name: 'New SKU' }).click();
    await enterFsanzExample(page);
    await page.getByLabel('Producer').fill('Komms-Haus');
    await page.getByLabel('Drink', { exact: true }).fill('Short Run');
    await page.getByRole('button', { name: 'Make the free preview' }).click();
    await expect(page.getByRole('heading', { name: 'Your preview files' })).toBeFocused();
    await expect(page.locator('ol.history > li')).toContainText(/Files kept until \d+ \w+ \d{4}\./);
    await page.getByRole('link', { name: 'My labels' }).click();
    const remove = page.getByRole('button', { name: 'Delete Short Run' });
    // Declined: nothing changes.
    page.once('dialog', (dialog) => {
        expect(dialog.message()).toBe('Delete Short Run with its export and its files? This cannot be undone.');
        void dialog.dismiss();
    });
    await remove.click();
    await expect(remove).toBeVisible();
    page.once('dialog', (dialog) => void dialog.accept());
    await remove.click();
    await expect(page.getByText('Short Run was deleted.')).toBeVisible();
    await expect(page.getByText('No SKUs yet.')).toBeVisible();
    const confirmation = page.getByLabel('Email address of this account');
    await confirmation.fill('someone@example.com');
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await expect(page.getByRole('alert')).toHaveText('Enter the email address of this account to confirm.');
    await expect(confirmation).toBeFocused();
    await checkAxe(page);
    await confirmation.fill(email);
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await expect(page.getByText('Your account and everything stored for it have been deleted.')).toBeVisible();
    await page.reload();
    await expect(page.getByText(/to see your SKUs/)).toBeVisible();
});
test('shows a plain page for an address that does not exist', async ({ page }) => {
    const response = await page.goto('/no-such-page');
    expect(response.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await checkAxe(page);
});
