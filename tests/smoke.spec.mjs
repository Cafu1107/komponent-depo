import { expect, test } from '@playwright/test';
import { offlinePhotos, ready, trackErrors } from './helpers.mjs';

test.beforeEach(async ({ page }) => offlinePhotos(page));

test('add a part, change its stock, and find it after a reload', async ({ page }) => {
  const noErrors = trackErrors(page);
  await page.goto('/?lang=en');
  await ready(page);
  await page.evaluate(() => openForm(null, ''));
  await page.locator('#f_name').fill('LM7805');
  await page.locator('#f_qty').fill('12');
  await page.locator('.btn.pri').last().click();
  await expect(page.locator('#toast')).toContainText('LM7805');
  expect(await page.evaluate(() => items.find((i) => i.name === 'LM7805')?.qty)).toBe(12);

  await page.reload();
  await ready(page);
  await page.locator('#q').fill('LM7805');
  await expect(page.getByText('LM7805').first()).toBeVisible();
  noErrors();
});

test('language, theme and settings', async ({ page }) => {
  const noErrors = trackErrors(page);
  await page.goto('/?lang=de&theme=light');
  await ready(page);
  expect(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dataset.theme])).toEqual(['de', 'light']);
  await page.evaluate(() => openSettings());
  await expect(page.locator('#usage')).toContainText('Belegter Speicher');
  noErrors();
});

test('the backup reminder appears after many changes and leads to a download', async ({ page }) => {
  await page.goto('/?lang=en');
  await ready(page);
  await page.evaluate(() => {
    for (let k = 0; k < 30; k++) {
      items[0].qty = k;
      save();
    }
  });
  await page.goto('/blank.html');
  await page.goto('/?lang=en');
  await ready(page);
  await expect(page.locator('#toast')).toContainText('never been backed up', { timeout: 8000 });
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#toast button').click()]);
  expect(download.suggestedFilename()).toMatch(/^komponent-depo-\d{4}-\d{2}-\d{2}\.json$/);
});

test('opens offline once the service worker has the page', async ({ page, context }) => {
  await page.goto('/');
  await ready(page);
  await page.waitForFunction(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => items.length)).toBe(6);
  await context.setOffline(false);
});

test('the Turkish download opens in Turkish', async ({ page }) => {
  const { execFileSync } = await import('node:child_process');
  execFileSync(process.execPath, ['tools/build-tr.mjs']);
  const noErrors = trackErrors(page);
  await page.goto('/dist/komponent-depo-tr.html');
  await ready(page);
  expect(await page.evaluate(() => [lang, document.documentElement.lang])).toEqual(['tr', 'tr']);
  await page.goto('/dist/komponent-depo-tr.html?lang=en');
  await ready(page);
  expect(await page.evaluate(() => lang)).toBe('en');
  noErrors();
});

test('stock state is written out in the list view, not only shown by colour', async ({ page }) => {
  await page.goto('/?lang=en');
  await ready(page);
  await page.evaluate(() => setView('list'));
  await expect(page.locator('.sti.st-low').first()).toHaveText('Low stock');
  await expect(page.locator('.sti.st-out').first()).toHaveText('Out of stock');
  await expect(page.locator('h1#partsH')).toHaveText('Parts');
  await page.evaluate(() => detail(items[0].id));
  await page.keyboard.press('Escape');
  await expect(page.locator('#sheet')).not.toHaveClass(/open/);
});
