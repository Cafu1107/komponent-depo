// Writes dist/komponent-depo-tr.html: index.html with Turkish as the default
// language (for the offline download attached to releases). A language chosen
// in the app or with ?lang= still wins.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const swaps = [
  ['<html lang="en"', '<html lang="tr"'],
  ["I18N[ls.get(K_LANG)]?ls.get(K_LANG):'en';", "I18N[ls.get(K_LANG)]?ls.get(K_LANG):'tr';"],
];
for (const [from, to] of swaps) {
  if (html.split(from).length !== 2) throw new Error(`Expected exactly one "${from}" in index.html`);
  html = html.replace(from, to);
}

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', 'komponent-depo-tr.html');
fs.writeFileSync(out, html);
console.log(`Wrote ${path.relative(root, out)} (${(html.length / 1024).toFixed(0)} KB)`);
