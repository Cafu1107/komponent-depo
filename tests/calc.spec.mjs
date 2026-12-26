import { expect, test } from '@playwright/test';
import { offlinePhotos, ready, trackErrors } from './helpers.mjs';

test.beforeEach(async ({ page }) => offlinePhotos(page));

/** Replaces the resistors in stock. list: [name, qty, location] */
const stockOf = (page, list) =>
  page.evaluate((list) => {
    items = items.filter((i) => i.cat !== 'res');
    list.forEach(([name, qty, loc], k) => items.push({ id: 9000 + k, name, cat: 'res', qty, low: 0, loc: loc || '', hist: [] }));
  }, list);

test('works out the resistor for an LED', async ({ page }) => {
  await page.goto('/?lang=en');
  await ready(page);
  const got = await page.evaluate(() => {
    const f = (v, vf, n, ma) => { const r = ledCalc({ v, vf, n, ma }); return r.err || [r.r, r.use, +r.ma.toFixed(2)]; };
    return [f(5, 2, 1, 10), f(3.3, 2, 1, 10), f(12, 3.1, 3, 20), f(9, 2, 1, 20), f(3.3, 3.3, 1, 10), f(5, 3, 2, 10), f(5, 0, 1, 10), f(NaN, 2, 1, 10)];
  });
  // the common value above the exact one, so the current stays at or below the wish
  expect(got).toEqual([[300, 330, 9.09], [130, 150, 8.67], [135, 150, 18], [350, 390, 17.95], 'cNoLed', 'cNoLed', 'cBad', 'cBad']);
  expect(await page.evaluate(() => [1, 100, 101, 820, 821, 4.7, 1e6].map(e12up))).toEqual([1, 100, 120, 820, 1000, 4.7, 1e6]);
});

test('picks a pair that lowers the voltage, and never one piece twice', async ({ page }) => {
  await page.goto('/?lang=en');
  await ready(page);
  const pairs = (list) => page.evaluate((list) => divPairs(5, 3.3, list).map((p) => [p.a.r, p.b.r, +p.v.toFixed(2)]), list);
  expect((await pairs([{ r: 10e3, qty: 5 }, { r: 20e3, qty: 5 }]))[0]).toEqual([10e3, 20e3, 3.33]);
  expect(await pairs([{ r: 10e3, qty: 5 }])).toEqual([]);
  const half = (qty) => page.evaluate((qty) => divPairs(5, 2.5, [{ r: 10e3, qty }]).length, qty);
  expect(await half(1)).toBe(0);
  expect(await half(2)).toBe(1);
});

test('the sheet looks in the stock first', async ({ page }) => {
  const noErrors = trackErrors(page);
  await page.goto('/?lang=en');
  await ready(page);
  await stockOf(page, [['220R', 9], ['330 ohm <b>', 4, 'Drawer 2'], ['470R', 0], ['10k', 5], ['20k', 5]]);
  await page.locator('#calcBtn').click();
  const out = page.locator('#calcOut');
  await expect(out).toContainText('330 Ω');
  await expect(out).toContainText('orange · orange · brown · gold');
  await expect(out.locator('.cfit > div')).toHaveCount(1); // 220R is too low, 470R is out of stock
  await expect(out.locator('.cfit')).toContainText('330 ohm <b>');
  await expect(out.locator('.cfit')).toContainText('Drawer 2');

  await page.locator('#c_col').selectOption('blue');
  await expect(page.locator('#c_vf')).toHaveValue('3.1');
  await page.locator('#c_vf').fill('6');
  await expect(page.locator('#c_col')).toHaveValue('');
  await expect(out).toContainText('5 V is not enough');
  await page.locator('#c_vf').fill('');
  await expect(out).toContainText('Fill in all the boxes');

  await page.getByRole('button', { name: 'Lower a voltage' }).click();
  await expect(out.locator('.cfit').first()).toContainText('10k on top, 20k to GND');
  await expect(out.locator('.cfit').first()).toContainText('gives 3.33 V');
  await page.locator('#c_vout').fill('9');
  await expect(out).toContainText('has to be lower');
  noErrors();
});

test('a missing resistor can be added from the calculator', async ({ page }) => {
  await page.goto('/?lang=en');
  await ready(page);
  await stockOf(page, []);
  await page.evaluate(() => { CALC.v = 12; openCalc('led'); });
  await page.getByRole('button', { name: /Add 1 kΩ/ }).click();
  await expect(page.locator('#f_name')).toHaveValue('1k');
  await expect(page.locator('#f_cat')).toHaveValue('res');
});

test('the calculator follows the language', async ({ page }) => {
  await page.goto('/?lang=tr');
  await ready(page);
  await page.evaluate(() => openCalc('div'));
  await expect(page.locator('#shTitle')).toHaveText('Direnç hesaplayıcı');
  await page.evaluate(() => setLang('de'));
  await expect(page.locator('#shTitle')).toHaveText('Widerstandsrechner');
});
