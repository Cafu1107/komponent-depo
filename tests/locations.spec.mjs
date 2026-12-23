import { test, expect } from '@playwright/test';
import { offlinePhotos, trackErrors, ready } from './helpers.mjs';

const PARTS = [
  { id: 1, name: 'R1', cat: 'res', qty: 10, loc: 'Cabinet A / Drawer 10' },
  { id: 2, name: 'R2', cat: 'res', qty: 5, loc: 'cabinet a / Drawer 2' },
  { id: 3, name: 'R3', cat: 'res', qty: 1, loc: 'Cabinet AB' },
  { id: 4, name: 'R4', cat: 'res', qty: 2, loc: 'Box 1/2' },
  { id: 5, name: 'R5', cat: 'res', qty: 3, loc: '' },
];
const names = (page) => page.locator('.card .nm').allTextContents().then((x) => x.sort());

test.beforeEach(async ({ page }) => {
  await offlinePhotos(page);
  await page.goto('/?lang=en'); await ready(page);
  await page.evaluate((s) => { items = s.map(migrate); save(); render(true); }, PARTS);
});

test('locations nest, count what is inside and filter the parts', async ({ page }) => {
  const noErrors = trackErrors(page);
  await page.click('#locBtn');
  await expect(page.locator('.lgo b')).toHaveText(['Box 1/2', 'Cabinet A', 'Drawer 2', 'Drawer 10', 'Cabinet AB', 'No location']);
  await expect(page.locator('.lgo small').nth(1)).toHaveText('2 types, 15 pcs');
  await page.locator('.lgo').nth(1).click();
  expect(await names(page)).toEqual(['R1', 'R2']);
  await page.keyboard.press('n');
  await expect(page.locator('#f_loc')).toHaveValue('Cabinet A');
  await page.keyboard.press('Escape');
  await page.locator('.chip.loc').click();
  expect(await names(page)).toHaveLength(5);
  await page.click('#locBtn');
  await page.locator('.lgo').last().click();
  expect(await names(page)).toEqual(['R5']);
  noErrors();
});

test('renaming a location moves everything inside, and undo puts it back', async ({ page }) => {
  await page.click('#locBtn');
  page.once('dialog', (d) => d.accept('Shelf B'));
  await page.getByRole('button', { name: 'Rename: Cabinet A', exact: true }).click();
  const locs = () => page.evaluate(() => items.map((i) => i.loc));
  expect(await locs()).toEqual(['Shelf B / Drawer 10', 'Shelf B / Drawer 2', 'Cabinet AB', 'Box 1/2', '']);
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await locs()).toEqual(PARTS.map((p) => p.loc));
});

test('a drawer label opens the drawer, by link and by scan', async ({ page }) => {
  await page.click('#locBtn');
  await page.getByRole('button', { name: 'Labels for all' }).click();
  await expect(page.locator('.lbl-prev .label')).toHaveCount(5);
  await expect(page.locator('.lbl-prev .label', { hasText: 'Drawer 2' })).toContainText('Cabinet A');
  await page.keyboard.press('Escape');
  await page.click('#scanBtn');
  await page.evaluate(() => onCode(qrBase() + '?loc=' + encodeURIComponent('Cabinet A / Drawer 2')));
  expect(await names(page)).toEqual(['R2']);
  await page.waitForTimeout(400); // let the save reach IndexedDB
  await page.goto('/?lang=en&loc=' + encodeURIComponent('Cabinet A / Drawer 10')); await ready(page);
  await expect(page.locator('.card')).toHaveCount(1);
  expect(await names(page)).toEqual(['R1']);
});
