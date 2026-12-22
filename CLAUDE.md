# Komponent Depo

Electronic-parts inventory app. Everything lives in one `index.html` (HTML + CSS + vanilla JS) with **zero dependencies and no build step**. Parts and projects are stored in the browser's IndexedDB (`komponent-depo` database, `kv` store, same JSON text as before under `komponent_depo` / `kd_projects`); small settings stay in `localStorage`. Without IndexedDB everything falls back to `localStorage`. Served from GitHub Pages on `main`.

## Rules

- Keep it a single file with no dependencies, frameworks or CDNs. `index.html` must keep working on its own (opened from disk). `sw.js`, `manifest.webmanifest` and `icons/` only add offline/install support on the hosted site; bump `CACHE` in `sw.js` when the shell file list changes.
- Never change the stored data shape without a migration: users have real inventories saved. Old category names are mapped via `OLDCAT`.
- UI text goes in `const I18N={tr,en,de}` in all three languages, with identical `{placeholders}`. Category labels also need `CAT_EN`. Check with the `i18n-check` skill (`node ~/.claude/skills/i18n-check/check-komponent.mjs index.html`).
- Test by opening `index.html` in a browser at desktop and phone widths, in both themes.
- README is English first with a Turkish section. Screenshots live in `docs/`.
- The owner reads Turkish, so explain changes to them in Turkish. Commit identity: `Cafu1107 <179776180+Cafu1107@users.noreply.github.com>`.
- Turkish-default download: `npm run build:tr` → `dist/komponent-depo-tr.html` (gitignored). Attach it to releases next to `index.html`.
- Tests: `npm test` (Playwright, Chromium). With `CI` unset an already running server on port 8931 is reused, so stop other servers on that port first.
