import { expect, test } from '@playwright/test';
import { idbGet, offlinePhotos, ready, trackErrors } from './helpers.mjs';

test.beforeEach(async ({ page }) => offlinePhotos(page));

test('a fresh start saves the sample inventory to IndexedDB', async ({ page }) => {
  const noErrors = trackErrors(page);
  await page.goto('/');
  await ready(page);
  await expect.poll(async () => JSON.parse((await idbGet(page, 'komponent_depo')) ?? '[]').length).toBe(6);
  expect(await page.evaluate(() => localStorage.getItem('komponent_depo'))).toBeNull();
  noErrors();
});

test('an inventory from localStorage (v2.0) moves to IndexedDB', async ({ page }) => {
  const noErrors = trackErrors(page);
  const inv = JSON.stringify([
    { id: 1, name: 'NE555', cat: 'ic', qty: 7, low: 2 },
    { id: 2, name: 'BC547', cat: 'tr', qty: 40 },
  ]);
  const proj = JSON.stringify([{ id: 9, name: 'Timer', parts: [{ id: 1, qty: 1 }] }]);
  await page.goto('/blank.html');
  await page.evaluate(([a, b]) => {
    localStorage.setItem('komponent_depo', a);
    localStorage.setItem('kd_projects', b);
    localStorage.setItem('kd_lang', 'tr');
  }, [inv, proj]);

  await page.goto('/');
  await ready(page);
  expect(await page.evaluate(() => items.map((i) => i.name))).toEqual(['NE555', 'BC547']);
  // Saved again after load (normalised by migrate()), so compare the content.
  const saved = JSON.parse(await idbGet(page, 'komponent_depo'));
  expect(saved.map((i) => [i.name, i.qty])).toEqual([['NE555', 7], ['BC547', 40]]);
  expect(JSON.parse(await idbGet(page, 'kd_projects')).map((p) => p.name)).toEqual(['Timer']);
  expect(await page.evaluate(() => [localStorage.getItem('komponent_depo'), localStorage.getItem('kd_projects')])).toEqual([null, null]);
  expect(await page.evaluate(() => localStorage.getItem('kd_lang'))).toBe('tr');
  noErrors();
});

test('an inventory far beyond 5 MB saves and reloads', async ({ page }) => {
  const noErrors = trackErrors(page);
  await page.goto('/');
  await ready(page);
  await page.evaluate(() => {
    const img = 'data:image/webp;base64,' + 'A'.repeat(40_000);
    for (let k = 0; k < 300; k++) items.push(migrate({ id: 1e6 + k, name: 'Part ' + k, cat: 'oth', qty: 1, img }, k));
    save();
  });
  await expect.poll(async () => JSON.parse((await idbGet(page, 'komponent_depo')) ?? '[]').length).toBe(306);
  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => items.length)).toBe(306);
  await expect(page.locator('#toast')).not.toContainText(/full|save/i);
  noErrors();
});

test('without IndexedDB the app keeps using localStorage', async ({ page }) => {
  const noErrors = trackErrors(page);
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
  await page.goto('/');
  await ready(page);
  await page.evaluate(() => {
    items[0].qty = 42;
    save();
  });
  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => items[0].qty)).toBe(42);
  noErrors();
});

test('a change made just before leaving is kept', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await page.evaluate(() => {
    items[1].qty = 77;
    saveSoon(); // debounced: not written yet
  });
  await page.goto('/blank.html');
  await page.goto('/');
  await ready(page);
  expect(await page.evaluate(() => items[1].qty)).toBe(77);
  expect(await page.evaluate(() => localStorage.getItem('kd_pending'))).toBeNull();
});
