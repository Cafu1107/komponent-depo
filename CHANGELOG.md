# Changelog

All notable changes to Komponent Depo. Dates are YYYY-MM-DD.

## [Unreleased]

### Added
- **Resistor calculator.** *Calculate* works out the resistor for an LED (supply voltage, LED colour, current, how many in a row) and shows its colour bands, or finds two resistors that lower a voltage, for example 5 V to 3.3 V for an ESP32 pin. It looks in your own stock first and tells you which drawer they are in. A warning appears when the resistor would get too hot.

## [2.3.0] - 2026-12-26

### Added
- Pin drawings: the sheet of a common part (555, op-amps, 74HC and CD40 logic, L293D, ULN2003, ATmega328P, BC547, IRFZ44N, LM7805, LM317, DS18B20 and more) shows which leg is which. Nothing to fill in, the part is recognised by its name. Modules and packages with another pin order get no drawing, and parts sold with two orders say so.

## [2.2.0] - 2026-12-23

### Added
- **Import an order.** Open the CSV of an LCSC, DigiKey or Mouser order, or paste the rows from Excel, and the quantities go into stock. Parts you already have are matched by shop part number or name and topped up; the rest become new parts with description, package and price. You see every row first, can untick it, send it to another part or pick other columns, and undo the whole import. Prices in another currency are converted with the rate you type, or left out.
- **Scan codes with the camera.** *Scan* reads the labels you print here and the square codes on LCSC, DigiKey and Mouser bags. A known bag offers to add its quantity to stock; a new one opens the form already filled in. It needs a browser with a built-in code reader (Chrome on Android and macOS, for example); elsewhere the same box takes a typed part number.
- **Nested locations.** Write `Cabinet A / Drawer 3` and *Locations* shows the cabinet with its drawers and how much is in each. Open one to see only its parts, rename it with everything inside, or print a QR label for the drawer that opens its contents. Existing locations stay as they are.
- **Shop part number** on every part (for example `C25804`), searchable and included in the CSV export.

## [2.1.0] - 2026-12-23

### Added
- **Works offline and installs as an app.** A small service worker keeps the page for offline use (network first, so updates still arrive), with a web app manifest and icons. Photo search says plainly when you are offline.
- **Reads resistor and capacitor values.** A part named `4k7`, `220R`, `2M2` or `10 kΩ` shows its value and the matching colour bands (4 bands at 5%, 5 bands at 1%), with the colours also written out. Capacitors named `100nF`, `4n7` or `104` show the value in µF / nF / pF and the three-digit code. Short names like `4k7` or `4n7` now pick the right category by themselves; `1N4148` is no longer mistaken for a capacitor.
- **Backup reminder.** After 25 saves and 14 days without a backup (or with none at all), a small notice offers a one-click backup, at most once a day. Settings show when the last backup was made.

### Changed
- **No more 5 MB limit.** Parts and projects are stored in IndexedDB instead of `localStorage`, so an inventory with hundreds of photos fits. Existing inventories move over by themselves on first load: they are copied, read back, and only then removed from `localStorage`. Browsers without IndexedDB keep using `localStorage`.
- Settings show the real storage use and how much the browser allows, and whether the data is protected from automatic clean-up. Saving your first part asks the browser to keep the data (`navigator.storage.persist()`).

### Development
- `npm run build:tr` writes `dist/komponent-depo-tr.html`, a copy that opens in Turkish by default, for the offline download. It replaces the hand-edited copy.
- Playwright tests (`npm test`): storage, migration from `localStorage`, a 12 MB inventory, the `localStorage` fallback, a change made just before leaving, adding a part, languages and themes, the backup reminder and offline start. They run in CI on every push; Dependabot keeps the test tooling and Actions current.

### Fixed
- A change made right before closing the tab is no longer lost: unconfirmed writes are kept in `localStorage` on the way out and applied on the next visit.
- When a save fails, the warning now offers to download a backup right away.
- Accessibility: the list view now writes out “Low stock” / “Out of stock” next to the coloured light, and the stock state is announced in projects and the command palette. The parts page has a real (visually hidden) main heading, project cards use the right heading level, the part sheet is a proper dialog element, and the photo tools are fully disabled until a photo is added. axe reports no problems in either theme.

## [2.0.0] - 2026-09-29

### Added
- **Command palette** (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>K</kbd>): jump to any part or project, filter, switch theme or language, print labels, back up.
- **Projects**: parts lists with need vs. have per part, coverage cells, “ready to build ×N”, and **Build ×1** that takes the parts out of stock (with undo). Shortages of planned projects appear in the shopping list.
- **Bulk selection**: select parts (Shift-click for ranges, Ctrl+A for all), then move, recategorize, favorite, print labels or delete them together.
- **QR labels**: A4 sheets, 3 × 7 (63.5 × 38.1 mm) with name, category, location code and a QR code that opens the part. The QR encoder is built in.
- Stock lights with designed unlit states, a 10-cell level bar, and “used in projects” on each part.
- Link parameters `tab` and `q`; the location field suggests existing locations.
- Backups now include projects (older array backups still import).

### Changed
- **New look**: calm graphite surface with one amber accent, authored SVG icons (no emoji), circuit-symbol category icons, new logo.
- Details, the part form, settings, the shopping list and projects open in side sheets (bottom sheets on phones).
- Motion: drawer-curve sheets, short stagger on filter changes, a theme switch reveal, grid/list crossfade; everything respects reduced motion. The command palette opens instantly.
- Phone layout: status strip as a grid, larger touch targets, no input zoom, safe-area aware.
- Photo suggestion tiles are real buttons with a loading shimmer; card photos keep their placeholder until loaded.

## [1.0.0] - 2026-09-28

First public version: parts with photos found by name, photo editor, shopping list, stock history, three languages.

[Unreleased]: https://github.com/cankaragoz11/komponent-depo/compare/v2.3.0...HEAD
[2.3.0]: https://github.com/cankaragoz11/komponent-depo/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/cankaragoz11/komponent-depo/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/cankaragoz11/komponent-depo/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/cankaragoz11/komponent-depo/releases/tag/v2.0.0
[1.0.0]: https://github.com/cankaragoz11/komponent-depo/commits/549b6d7
