import { test, expect } from '@playwright/test';
import { offlinePhotos, trackErrors, ready } from './helpers.mjs';

// Column names and layout are the ones the shops really export; the parts are made up.
const LCSC = `LCSC Part Number,Manufacture Part Number,Manufacturer,Customer NO.,Package,Description,RoHS,Order Qty.,Min\\Mult Order Qty.,Unit Price,Order Price
C25804,0603WAF1002T5E,UNI-ROYAL,,0603,"10kΩ ±1% 100mW, Thick Film Resistor",YES,100,100\\100,$ 0.0107,$ 1.07
C7950,LM358DR2G,onsemi,,SOIC-8,"Operational Amplifier, dual",YES,5,5\\5,$ 0.1120,$ 0.56`;
const DIGIKEY = `\uFEFFIndex,DigiKey Part #,Manufacturer Part Number,Description,Customer Reference,Quantity,Backorder,Unit Price,Extended Price
1,296-1395-5-ND,LM358P,IC OPAMP GP 2 CIRCUIT 8DIP,,"1,000",0,$9.70000,"$9,700.00"
,,,,,,,Subtotal,"$9,700.00"`;
const MOUSER = `SHOPPING BASKET;;;;;;;;;
;;;;;;;;;
;Mouser No;Mfr. No;Manufacturer;Customer No;Description ;RoHS;Lifecycle;Order Qty.;Price (GBP);Ext.: (GBP)
1;512-BC547BTA;BC547BTA;onsemi;;Bipolar Transistors NPN;;;10;£0,462;£4,62`;

test.beforeEach(async ({ page }) => { await offlinePhotos(page); });
const open = async (page, seed = [], extra = '') => {
  await page.goto('/?lang=en' + extra); await ready(page);
  await page.evaluate(s => { items = s.map(migrate); cur = 'USD'; save(); render(true); openOrder(); }, seed);
};
const parts = page => page.evaluate(() => items.map(({ name, sku, qty, price, cat, pkg, loc }) => ({ name, sku, qty, price, cat, pkg, loc })));
const read = async (page, text) => { await page.fill('#oTxt', text); await page.getByRole('button', { name: 'Read the rows' }).click(); };

test('an LCSC order adds new parts and tops up known ones, and undo takes it back', async ({ page }) => {
  const errors = trackErrors(page);
  await open(page, [{ id: 1, name: 'Op amp', sku: 'c7950', cat: 'ic', qty: 2, loc: 'Box 1' }]);
  await read(page, LCSC);
  await expect(page.locator('#oSum')).toHaveText('2 rows, 1 new, 1 already in your vault');
  await page.click('#oGo');
  const all = await parts(page);
  expect(all).toHaveLength(2);
  expect(all.find(i => i.name === 'Op amp')).toMatchObject({ qty: 7, price: 0.112, loc: 'Box 1', pkg: 'SOIC-8' });
  expect(all.find(i => i.sku === 'C25804')).toMatchObject({ name: '0603WAF1002T5E', qty: 100, price: 0.0107 });
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await parts(page)).toHaveLength(1);
  expect((await parts(page))[0].qty).toBe(2);
  errors();
});

test('a DigiKey file with a byte order mark and a Subtotal row is read', async ({ page }) => {
  await open(page);
  await page.setInputFiles('#ordF', { name: 'order.csv', mimeType: 'text/csv', buffer: Buffer.from(DIGIKEY) });
  await page.click('#oGo');
  expect(await parts(page)).toEqual([expect.objectContaining({ name: 'LM358P', sku: '296-1395-5-ND', qty: 1000, price: 9.7 })]);
});

test('Mouser title rows are skipped and pounds need a rate', async ({ page }) => {
  await open(page);
  await read(page, MOUSER);
  await expect(page.locator('#oCur')).toHaveValue('GBP');
  await page.fill('#oRate', '1.25');
  await page.click('#oGo');
  expect(await parts(page)).toEqual([expect.objectContaining({ name: 'BC547BTA', sku: '512-BC547BTA', qty: 10, price: 0.5775 })]);
});

test('without a rate the price is left out, and an unticked row is not added', async ({ page }) => {
  await open(page);
  await read(page, MOUSER + '\n2;1-X;OTHER1;x;;y;;;4;£1,00;£4,00');
  await page.locator('.oline input').nth(1).uncheck();
  await expect(page.locator('#oGo')).toHaveText('Add 1 part to stock');
  await page.click('#oGo');
  expect(await parts(page)).toEqual([expect.objectContaining({ name: 'BC547BTA', price: 0 })]);
});

test('a row can be sent to another part, and columns can be changed', async ({ page }) => {
  await open(page, [{ id: 1, name: 'My resistor', cat: 'res', qty: 1 }]);
  await read(page, 'Part\tQty\tBox\nR-10K\t20\tSMD');
  await page.locator('.oline select').focus();
  await page.locator('.oline select').selectOption({ label: 'My resistor' });
  await expect(page.locator('.oline .bq small')).toHaveText('1 → 21');
  await page.locator('.ocols summary').click();
  await page.selectOption('#oc_pkg', { label: 'Box' });
  await page.locator('.oline select').focus();
  await page.locator('.oline select').selectOption({ label: 'My resistor' });
  await page.click('#oGo');
  expect(await parts(page)).toEqual([expect.objectContaining({ name: 'My resistor', qty: 21, pkg: 'SMD' })]);
});

test('Excel files and unreadable text explain what to do', async ({ page }) => {
  await open(page);
  await page.setInputFiles('#ordF', { name: 'o.xlsx', mimeType: 'application/zip', buffer: Buffer.from([0x50, 0x4b, 3, 4]) });
  await expect(page.locator('#oErr')).toContainText('Excel file');
  await read(page, 'hello\nworld');
  await expect(page.locator('#oErr')).toContainText('No parts found');
});

test('numbers in both styles, and markup in a file stays text', async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => [readNum('1,234.50', false, ','), readNum('1.234,50', false, ';'), readNum('$ 0.0107', false, ','), readNum('0,35 €', false, ';'), readNum('1.000', true, ';'), readNum('1.234.567', false, ';'), readNum('0,462', false, ';'), readNum('x')]))
    .toEqual([1234.5, 1234.5, 0.0107, 0.35, 1000, 1234567, 0.462, NaN]);
  await read(page, 'Part,Qty,Link\n<img src=x onerror=window.bad=1>,3,javascript:alert(1)');
  await page.click('#oGo');
  expect(await page.evaluate(() => [window.bad, items[0].url])).toEqual([undefined, '']);
});

test('the vault’s own CSV can be read back in every language', async ({ page }) => {
  await open(page);
  for (const l of ['en', 'tr', 'de']) {
    const col = await page.evaluate(l => { lang = l; return orderCols([t('f_name'), t('category'), t('qty'), t('lowL'), t('location'), t('package'), t('unitPrice'), t('stockVal'), t('descL'), 'Link', t('skuL')]); }, l);
    expect(col).toEqual({ name: 0, qty: 2, loc: 4, pkg: 5, price: 6, desc: 8, url: 9, sku: 10 });
  }
});
