import { test, expect } from '@playwright/test';
import { offlinePhotos, trackErrors, ready } from './helpers.mjs';

// Code layouts as printed on real bags (LCSC, DigiKey, Mouser).
const LCSC = '{pbn:PICK2009291337,on:SO2009291337,pc:C312270,pm:ST-1-102-A01-T000-RS,qty:2,mc:,cc:1,pdi:34421807}';
const DIGIKEY = '[)>\x1e06\x1dP296-LM358BIDDFRCT-ND\x1d1PLM358BIDDFR\x1dK\x1d1K72991337\x1dQ10\x1d11ZPICK\x1e\x04';
const MOUSER = '>[)>06\x1dKP0-1337\x1d14K011\x1d1PMC34063ADR\x1dQ3\x1d11K073121337\x1d4LMX\x1d1VTI\x1e\x04';

/** A camera made of a canvas and a reader that returns whatever `window.code` holds. */
const fakeCamera = (page) => page.addInitScript(() => {
  window.tracks = [];
  window.BarcodeDetector = class { static async getSupportedFormats() { return ['qr_code', 'data_matrix', 'ean_13']; } async detect() { return window.code ? [{ rawValue: window.code }] : []; } };
  navigator.mediaDevices.getUserMedia = async () => {
    const c = document.createElement('canvas'); const g = c.getContext('2d');
    setInterval(() => g.fillRect(0, 0, 9, 9), 40);
    const s = c.captureStream(20); window.tracks.push(...s.getTracks()); return s;
  };
});
const seed = (page, list) => page.evaluate((s) => { items = s.map(migrate); save(); render(true); }, list);

test.beforeEach(async ({ page }) => { await offlinePhotos(page); });

test('reads the codes on LCSC, DigiKey and Mouser bags', async ({ page }) => {
  await page.goto('/?lang=en'); await ready(page);
  const got = await page.evaluate((c) => c.map((x) => parseCode(x)), [LCSC, DIGIKEY, MOUSER, 'https://example.com/?q=BC547', 'https://example.com/', '{x}', '']);
  expect(got).toEqual([
    { name: 'ST-1-102-A01-T000-RS', sku: 'C312270', qty: 2, bag: true },
    { name: 'LM358BIDDFR', sku: '296-LM358BIDDFRCT-ND', qty: 10, bag: true },
    { name: 'MC34063ADR', sku: '', qty: 3, bag: true },
    { name: 'BC547', sku: '', qty: 0 }, null, null, null,
  ]);
});

test('the camera tops up a known bag, then stops when the sheet closes', async ({ page }) => {
  const noErrors = trackErrors(page);
  await fakeCamera(page);
  await page.goto('/?lang=en'); await ready(page);
  await seed(page, [{ id: 1, name: 'LM358BIDDFR', cat: 'ic', qty: 4 }]);
  await page.click('#scanBtn');
  await expect(page.locator('#cam')).toBeVisible();
  await page.evaluate((c) => { window.code = c; }, DIGIKEY);
  await expect(page.locator('#scanN')).toHaveValue('10');
  expect(await page.evaluate(() => tracks.every((x) => x.readyState === 'ended'))).toBe(true);
  await page.evaluate(() => { window.code = ''; });
  await page.click('#scanOk');
  expect(await page.evaluate(() => [items[0].qty, items[0].sku])).toEqual([14, '296-LM358BIDDFRCT-ND']);
  await expect(page.locator('#cam')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => tracks.length === 2 && tracks.every((x) => x.readyState === 'ended'))).toBe(true);
  noErrors();
});

test('a new bag opens a filled-in form; a printed label opens its part', async ({ page }) => {
  await fakeCamera(page);
  await page.goto('/?lang=en'); await ready(page);
  await seed(page, [{ id: 1, name: 'BC547', cat: 'tr', qty: 4 }]);
  await page.click('#scanBtn');
  await page.evaluate((c) => { window.code = c; }, LCSC);
  await expect(page.locator('#f_name')).toHaveValue('ST-1-102-A01-T000-RS');
  await expect(page.locator('#f_qty')).toHaveValue('2');
  await expect(page.locator('#f_sku')).toHaveValue('C312270');
  await page.evaluate(() => { window.code = qrBase() + '?q=BC547'; openScan(); });
  await expect(page.locator('#shTitle')).toHaveText('BC547');
});

test('without camera support the box still finds parts', async ({ page }) => {
  await page.addInitScript(() => { delete window.BarcodeDetector; });
  await page.goto('/?lang=en'); await ready(page);
  await seed(page, [{ id: 1, name: 'Timer', sku: 'C7593', cat: 'ic', qty: 4 }]);
  await page.click('#scanBtn');
  await expect(page.locator('#scanMsg')).toContainText('can’t read codes');
  await page.fill('#scanQ', 'nothing'); await page.keyboard.press('Enter');
  await expect(page.locator('#scanE')).toContainText('No part matches “nothing”');
  await page.fill('#scanQ', 'c7593'); await page.keyboard.press('Enter');
  await expect(page.locator('#shTitle')).toHaveText('Timer');
});

test('a refused camera is explained', async ({ page }) => {
  await fakeCamera(page);
  await page.goto('/?lang=en'); await ready(page);
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('NotAllowedError')); });
  await page.click('#scanBtn');
  await expect(page.locator('#scanMsg')).toContainText('camera didn’t open');
});
