import { expect, test } from '@playwright/test';
import { offlinePhotos, ready, trackErrors } from './helpers.mjs';

test.beforeEach(async ({ page }) => offlinePhotos(page));

test('reads resistor and capacitor values from part names', async ({ page }) => {
  await page.goto('/?lang=en');
  await ready(page);
  const got = await page.evaluate(() => {
    const r = (n, c) => readValue(n, c)?.v ?? null;
    return {
      guess: ['10k', '4k7', '220R', '2M2', '4n7', '1N4148', 'LM7805'].map(guess),
      res: [r('10k', 'res'), r('4k7', 'res'), r('220R', 'res'), r('2M2', 'res'), r('2.2k resistor', 'res'), r('330 ohm', 'res'), r('10 kΩ 1/4W', 'res'), r('4R7', 'res')],
      cap: [r('100nF', 'cap'), r('0,1µF', 'cap'), r('4n7', 'cap'), r('104 ceramic', 'cap'), r('1000uF 16V', 'cap')],
      none: [r('LM7805', 'pwr'), r('Breadboard', 'cap'), r('1k', 'cab')],
      bands: [bands(4700), bands(220), bands(4.7), bands(4750)].map((b) => b && b.map((x) => x[0]).join(' ')),
      code: [capCode(100e-9), capCode(22e-12), capCode(4.7e-6), capCode(1e-12)],
    };
  });
  expect(got.guess).toEqual(['res', 'res', 'res', 'res', 'cap', '', 'pwr']);
  expect(got.res).toEqual([10000, 4700, 220, 2200000, 2200, 330, 10000, 4.7]);
  got.cap.forEach((v, k) => expect(v).toBeCloseTo([100e-9, 0.1e-6, 4.7e-9, 100e-9, 1000e-6][k], 15));
  expect(got.none).toEqual([null, null, null]);
  expect(got.bands).toEqual([
    'yellow violet red gold',
    'red red brown gold',
    'yellow violet gold gold',
    'yellow violet green brown brown',
  ]);
  expect(got.code).toEqual(['104', '220', '475', '']);
});

test('the part sheet shows the value, colour bands and capacitor code', async ({ page }) => {
  const noErrors = trackErrors(page);
  await page.goto('/?lang=en');
  await ready(page);
  const [res, cap] = await page.evaluate(() => {
    const mk = (name, cat) => {
      const it = { id: Date.now() + Math.random(), name, cat, qty: 5, low: 1, hist: [] };
      items.push(it);
      return it.id;
    };
    return [mk('4k7', 'res'), mk('100nF ceramic', 'cap')];
  });
  await page.evaluate((id) => detail(id), res);
  await expect(page.locator('.val')).toContainText('4.7 kΩ');
  await expect(page.locator('.val')).toContainText('Colour bands');
  await expect(page.locator('.bands small')).toHaveText('yellow · violet · red · gold');
  await expect(page.locator('.rbody i')).toHaveCount(4);
  await page.evaluate((id) => detail(id), cap);
  await expect(page.locator('.val')).toContainText('100 nF = 0.1 µF');
  await expect(page.locator('.val .code')).toHaveText('104');
  noErrors();
});
