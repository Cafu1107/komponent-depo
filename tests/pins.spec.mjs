import { expect, test } from '@playwright/test';
import { offlinePhotos, ready, trackErrors } from './helpers.mjs';

test.beforeEach(async ({ page }) => offlinePhotos(page));

const order = (page, list) =>
  page.evaluate((list) => list.map(([name, pkg]) => pinout({ name, pkg })?.pins.join(' ') ?? null), list);

test('knows the pin order of common parts from their names', async ({ page }) => {
  await page.goto('/?lang=en');
  await ready(page);
  const got = await order(page, [
    ['NE555'], ['LM358 Op-Amp'], ['LM35DZ'], ['BC547B NPN'], ['2N3904'], ['L7805CV'], ['LM78L05'], ['LM7905'],
    ['LM317T'], ['IRFZ44N MOSFET'], ['IRLZ44N'], ['DS18B20'], ['AMS1117-3.3', 'SOT-223'], ['TIP120'], ['PC817'],
  ]);
  expect(got).toEqual([
    'GND TRIG OUT ~RESET CTRL THR DIS VCC',
    'OUT1 IN1− IN1+ V− IN2+ IN2− OUT2 V+',
    'VS VOUT GND', 'C B E', 'E B C', 'IN GND OUT', 'OUT GND IN', 'GND IN OUT',
    'ADJ OUT IN', 'G D S', 'G D S', 'GND DQ VDD', 'GND/ADJ OUT IN', 'B C E', 'A K E C',
  ]);
});

test('stays quiet when the pin order is not certain', async ({ page }) => {
  await page.goto('/?lang=en');
  await ready(page);
  const got = await order(page, [
    ['DS18B20 module'], ['LM35 sensör modülü'], ['BC547', 'SOT-23'], ['2N2222', 'TO-18'], ['ATmega328P-AU'], ['LM317L'],
    ['LM350'], ['7805', 'TO-252'], ['AMS1117', 'SOT-89'], ['L298N'], ['10k resistor'], ['Arduino Uno'], ['555 pcs LED'],
  ]);
  expect(got).toEqual(Array(13).fill(null));
  expect(await order(page, [['555 timer']])).not.toEqual([null]);
});

test('every drawing has a real package size', async ({ page }) => {
  await page.goto('/?lang=en');
  await ready(page);
  const bad = await page.evaluate(() =>
    PINS.filter(([, pk, p]) => {
      const n = p.split(' ').length;
      return pk === 'dip' ? ![4, 6, 8, 14, 16, 18, 28].includes(n) : n !== 3;
    }).map((x) => String(x[0])),
  );
  expect(bad).toEqual([]);
});

test('the part sheet draws the pins and warns about look-alikes', async ({ page }) => {
  const noErrors = trackErrors(page);
  await page.goto('/?lang=tr');
  await ready(page);
  const open = (name) =>
    page.evaluate((name) => {
      const it = { id: Date.now() + Math.random(), name, cat: 'ic', qty: 5, low: 1, hist: [] };
      items.push(it);
      detail(it.id);
    }, name);
  await open('NE555');
  await expect(page.getByRole('img', { name: '1 GND, 2 TRIG, 3 OUT, 4 RESET' })).toBeVisible();
  await expect(page.locator('.pinfig figcaption')).toContainText('datasheet');
  await open('2N2222');
  await expect(page.locator('.pinfig figcaption')).toContainText('multimetreyle');
  await open('Breadboard');
  await expect(page.locator('.pinfig')).toHaveCount(0);
  noErrors();
});
