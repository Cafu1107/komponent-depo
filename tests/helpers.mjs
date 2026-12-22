import { expect } from '@playwright/test';

/** Photo sources answer with nothing, so tests never touch the network. */
export async function offlinePhotos(page) {
  await page.route(/wikimedia\.org|wikipedia\.org|openverse\.org/, (route) => route.fulfill({ json: {} }));
}

/** Fails the test on any uncaught page error. */
export function trackErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return () => expect(errors, errors.join('\n')).toEqual([]);
}

/** A value from the app's IndexedDB store, or null. */
export function idbGet(page, key) {
  return page.evaluate(
    (key) =>
      new Promise((resolve) => {
        const open = indexedDB.open('komponent-depo', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('kv');
        open.onsuccess = () => {
          const req = open.result.transaction('kv').objectStore('kv').get(key);
          req.onsuccess = () => {
            resolve(req.result ?? null);
            open.result.close();
          };
        };
      }),
    key,
  );
}

/** Waits until the app has loaded its data. */
export async function ready(page) {
  await page.waitForFunction(() => typeof items !== 'undefined' && items.length > 0);
}
