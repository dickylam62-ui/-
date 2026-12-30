# Update Log · 更新日誌

---

## 2026-12-30 — Synced `origin/main` (`a81bd33`: v4.1) into Branch `damn`

Pulled latest upstream commit from `origin/main` and ported all changes into the modularized, multi-language codebase on branch `damn`.

### Upstream Commit Reviewed
- **`a81bd33`** — `Update index.html to v4.1` (`+547 / -42` lines in single-file `index.html`)

### Changes Ported from `origin/main` (v4.0 → v4.1)

1. **Version Bump (`dimsum-research-4.0` → `dimsum-research-4.1`)**
   - Updated `VERSION` in `js/config.js`, page `<title>`, header badge, footer, and PNG chart export title across all 3 languages (`zh`, `yue`, `en`).

2. **Stage 4 (1-Back) Left/Right Key Swap**
   - Swapped button colors in `css/theme.css`: `#controlsDual.stage4-dual #btnTapLeft` is now **green** (Same / Match) and `#btnTapRight` is now **red** (Different / Non-match).
   - Updated trial generation in `js/engine.js` (`expected = stim === prev ? 'left' : 'right'`).
   - Updated balanced-accuracy calculation and synthetic demo generator in `js/metrics.js`.
   - Updated course card description in `index.html` and Stage 4 instructions/button labels in `js/i18n/{zh,yue,en}.js`.

3. **Stage 3 (Go/No-Go) Scientific Refocus Buffer (`GNG_REFOCUS_BUFFER`)**
   - Added `GNG_REFOCUS_BUFFER` in `js/config.js`:
     - Base jittered ISI: `850–1250 ms` (`baseIsiMinMs: 850`, `baseIsiSpanMs: 401`)
     - Post-correct No-Go bonus: `+250 ms` (`post_nogo`)
     - Post-error bonus: `+500 ms` (`post_error`)
   - Added `.refocus-hint` styling in `css/theme.css` and `#refocusHint` element in `index.html`.
   - Updated trial runner, outcome tracking (`lastStage2Outcome`), and pause/stop cleanup in `js/engine.js`.
   - Logged per-trial `isi_ms`, `refocus_buffer_ms`, and `refocus_reason` (and exported them in the trial-by-trial CSV), plus `gng_refocus_policy` in `sessionMeta` and `FEATURE_FIELD_LABELS` (`js/export.js`).
   - Added localized refocus buffer hints and updated Stage 3 intro modal description in `js/i18n/{zh,yue,en}.js`.

4. **Post-Game Feedback Box (Modal + Inline Card) & Dedicated `Feedback` Sheet Routing**
   - Added feedback panel/modal/star/chip/textarea styles in `css/theme.css`.
   - Added `#reportFeedbackCard` (inline on the report view) and `#postGameFeedbackModal` in `index.html`.
   - Added `SHEET1_EXCLUDE_FEEDBACK_KEYS` and `buildCloudSessionPayload()` in `js/export.js` so `Sheet1` remains pure cognitive RT data.
   - Added `uploadFeedbackOnlyToGoogleSheet()` targeting `target_sheet: 'Feedback'` (`record_type: 'feedback_only'`).
   - Added `flushPendingCloudUploadOnExit()` via `navigator.sendBeacon` on `pagehide`, `endSessionAndGoHome`, and `startSession`.
   - Added feedback state/draft sync/submission helpers (`resetFeedbackDraft`, `syncFeedbackControlsUI`, `openPostGameFeedbackModal`, `closePostGameFeedbackModal`, `hasAnyFeedbackInput`, `applyFeedbackToSession`, `submitModalFeedback`, `skipModalFeedback`, `submitInlineFeedback`) in `js/export.js`.
   - Hooked modal trigger on formal completion (`js/metrics.js`) and single-stage save resolution (`js/history.js`), plus history restore of `feedbackDraft`.
   - Bound feedback controls, `Escape` dismissal, and expanded modal focus trap to include `textarea`/`input`/`select` in `js/app.js`.
   - Added full `pfb.*` and `upload.fb*` translations in `js/i18n/{zh,yue,en}.js`.

---

## 2026-12-30 — Branch `damn` Modular Refactor, Multi-Language & Documentation

Initial refactor of the single-file `index.html` (3,897 lines) on branch `damn` (branched from `e000eee`):

- **Extracted CSS**
  - `css/utilities.css` — utility classes, device-mode rules, stimulus resets.
  - `css/theme.css` — visual theme ("Teahouse After Dark") + `.lang-switcher` styles.
- **Modularized JavaScript** (zero build dependencies; ordered `defer` script tags)
  - `js/config.js` — constants, mode/pace configs, localized SVG artwork builder, shared state.
  - `js/audio.js` — Web Audio synthesizer, toast banner, FPS calibration.
  - `js/metrics.js` — RT cleaning, percentiles, 50 ms histograms, analysis, demo generator.
  - `js/charts.js` — High-DPI Canvas charts (trajectory + tooltip, histogram/KDE, box/jitter), PNG export, KPI & table renderers.
  - `js/export.js` — trial-by-trial CSV, summary features CSV, Google Sheet upload.
  - `js/history.js` — `localStorage` session history (up to 30 runs) & single-stage overwrite modal.
  - `js/engine.js` — seeded RNG, trial generator, stage intro modal, trial runner, input & pause/resume.
  - `js/app.js` — device mode, setup sync, view routing, `refreshLocalizedUI()`, event bindings & hidden internal test panel.
- **Multi-Language Support (`EN` / `粵語` / `中文`)**
  - `js/i18n.js` engine with `localStorage` persistence (`dimsum_lang`).
  - `js/i18n/zh.js`, `js/i18n/yue.js`, `js/i18n/en.js` packs with 100% key parity.
  - Live header switcher (`EN | 粵語 | 中文`) updating static DOM (`data-i18n*`), dynamic JS text, SVG stimulus labels, charts, and tables.
- **Documentation**
  - Rewrote `README.md` with architecture diagram, quick start, i18n guide, stage/mode table, and data export instructions.
