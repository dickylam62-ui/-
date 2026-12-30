# 點心茶樓 · Dimsum Teahouse v4.1

A browser-based, elderly-friendly cognitive reaction-time (RT) assessment game designed for Mild Cognitive Impairment (MCI) research. Built with **zero build dependencies** (plain HTML, CSS, and modular JavaScript), it runs directly from a local file or any static host and supports **English (`EN`)**, **Hong Kong Cantonese (`粵語`)**, and **Traditional Chinese (`中文`)**.

> **Disclaimer / 免責聲明:** This tool is strictly for cognitive rhythm and reaction-time research reference. It is **not** a clinical diagnostic device and does not diagnose MCI or dementia.

---

## Key Features

- **4 Sequential Cognitive Stages** covering motor baseline, choice reaction, response inhibition, and working memory.
- **Multi-Language UI (`EN` / `粵語` / `中文`)** — switch languages live in the top header bar; preference persists in `localStorage` (`dimsum_lang`).
- **Trial-by-Trial Precision Timing** — logs every tap with `performance.now()`, `requestAnimationFrame` timestamps, device mode, and measured display refresh rate (FPS).
- **Personalized Visual Analytics** — High-DPI HTML5 Canvas charts with interactive tooltips:
  1. Trial-by-trial RT time-series trajectory + 7-trial rolling median
  2. RT distribution histogram + Gaussian KDE density curve (`P50` / `P90` markers)
  3. 4-stage horizontal box plots + jittered individual dots
- **Data Export & Cloud Sync** — exports trial-by-trial CSV, summary/distribution feature CSV, downloadable PNG chart sheet, and automatic Google Apps Script upload.
- **Touch & Keyboard Accessible** — auto-adapts to Phone, iPad/Tablet, and Desktop (`Space`, `F`/`←`, `J`/`→`, `Esc`).

---

## Quick Start

### Option 1: Open Directly
Double-click `index.html` in any modern browser (Chrome, Edge, Safari, Firefox). No build step or internet connection is required for gameplay or local charts.

### Option 2: Run a Local Static Server
```bash
# Python 3
python -m http.server 8000

# or Node.js
npx serve .
```
Then open `http://localhost:8000` in your browser.

---

## Project Architecture

```text
Dimsum/
├── index.html              # Semantic HTML shell, language switcher & defer script tags
├── README.md               # Project documentation
├── css/
│   ├── utilities.css       # Utility classes, device-mode layouts & stimulus resets
│   └── theme.css           # "Teahouse After Dark" visual theme + .lang-switcher styles
└── js/
    ├── i18n/
    │   ├── zh.js           # Traditional Chinese (中文) translation pack
    │   ├── yue.js          # Hong Kong Cantonese (粵語) translation pack
    │   └── en.js           # English (EN) translation pack
    ├── i18n.js             # i18n engine: getLang, setLang, t(), applyI18nToDOM()
    ├── config.js           # Constants, stage/mode configs, localized SVG artwork & shared state
    ├── audio.js            # Web Audio synthesizer, toast banner & FPS calibration
    ├── metrics.js          # RT cleaning, percentiles, histograms, analysis & demo generator
    ├── charts.js           # Canvas charts (trajectory, histogram/KDE, box/jitter), PNG & tables
    ├── export.js           # CSV builders/downloads & Google Sheet upload
    ├── history.js          # localStorage history (up to 30 sessions) & overwrite modal logic
    ├── engine.js           # Seeded RNG, trial generator, stage runner, input & pause/resume
    └── app.js              # Device mode, setup sync, view routing, i18n refresh & event bindings
```

**Script load order matters** (all loaded with `defer` in `index.html`):
`i18n/zh.js` → `i18n/yue.js` → `i18n/en.js` → `i18n.js` → `config.js` → `audio.js` → `metrics.js` → `charts.js` → `export.js` → `history.js` → `engine.js` → `app.js`.

---

## Multi-Language Support (`EN` / `粵語` / `中文`)

Use the pill toggle in the top header (`EN` | `粵語` | `中文`) at any time — including on the initial check-in screen, during lobby selection, or on the results page.

- **Static HTML text:** tagged with `data-i18n`, `data-i18n-html`, `data-i18n-placeholder`, or `data-i18n-aria`.
- **Dynamic JS text & SVG labels:** retrieved via `t('key', { var })` from `js/i18n/*.js`, and stimulus SVGs automatically rebuild on language change.
- **Data stability:** internal keys (`Stage0_SRT`–`Stage3_1Back`, stimulus IDs, metric keys, CSV column headers, `localStorage` keys) stay fixed regardless of UI language. The active language is recorded as `ui_language` in session metadata.

### Updating or Adding a Language
1. Edit the corresponding key in `js/i18n/zh.js`, `js/i18n/yue.js`, and `js/i18n/en.js`.
2. To add a new language (e.g., `ja`), copy `js/i18n/en.js` to `js/i18n/ja.js`, register `window.I18N_PACKS.ja`, add `'ja'` to `I18N_SUPPORTED` / `I18N_HTML_LANG` / `I18N_DATE_LOCALE` in `js/i18n.js`, include the `<script defer src="js/i18n/ja.js">` tag in `index.html`, and add a `.lang-btn[data-lang="ja"]` button in `<header>`.

---

## The 4 Cognitive Stages & Game Modes

| Stage | Name (EN / 中文) | Task | Controls (Touch / Keyboard) | Valid RT Window |
| :--- | :--- | :--- | :--- | :--- |
| **01** | Steamer Ready / 蒸籠出爐 | Simple Reaction Time (SRT) — tap when white steamer appears | Single green button / `Space` | 150–&lt;2000 ms |
| **02** | Tea & Har Gow / 奉茶與蝦餃 | Choice Reaction Time (CRT) — blue teacup vs orange Har Gow | Left / Right (`F` / `J` or `←` / `→`) | 150–&lt;2000 ms |
| **03** | Pick Good Dim Sum / 揀選靚點心 | Go / No-Go — tap green dim sum (70%), hold back on red warning (30%); scientific refocus buffer (0.85–1.25s base, +250ms post-NoGo, +500ms post-error) | Single green button / `Space` | 150–&lt;1500 ms |
| **04** | Dim Sum Match / 點心連連看 | Visual 1-Back — compare current item to previous (1st item is warm-up) | Same: Green Left (`F`) / Different: Red Right (`J`) | 200–&lt;2000 ms |

### Game Modes
- **Formal Mode (Research · 251 trials):** Stage 1 (`10`) + Stage 2 (`60`) + Stage 3 (`100`) + Stage 4 (`81`, incl. 1 warm-up). Saved to local history and uploaded to the research sheet.
- **Practice Mode (Trial · 32 trials):** Stage 1 (`4`) + Stage 2 (`10`) + Stage 3 (`10`) + Stage 4 (`8`). Not saved to formal history or uploaded.
- **Internal Test Panel (Hidden):** Tap the invisible **top-right corner 5 times** quickly to open test settings (choose 32 / 64 / 96 / 128 / 192 / 251 trials or jump directly to any single stage).

---

## Data Export & Collection Guide (研究資料收集說明)

1. **Before starting:** Enter age (`1–120`) and gender on the check-in screen. An anonymous participant ID (e.g., `P-...`) is auto-generated.
2. **During gameplay:** Play all 4 stages in order (about 12–16 minutes for the 251-trial formal run). Avoid switching tabs or apps; interruptions are logged and pausing during Stage 4 restarts the memory block.
3. **After finishing:**
   - **Automatic upload:** Formal full-sequence runs automatically POST a summary + full JSON trial series to the configured Google Apps Script endpoint (`GOOGLE_SCRIPT_URL` in `js/config.js`).
   - **Manual CSV backup:** Click **Export Trial CSV (`匯出逐題反應 CSV`)** for raw trial rows, or **Export Summary CSV (`匯出統計與分佈特徵 CSV`)** for aggregated metrics, quantiles, and 50 ms histogram bins.
   - **Re-export from history:** Scroll to **Recent Formal Sessions** on the home screen (up to 30 runs stored in `localStorage` under `dimsum_history_v3`) and click **View Charts** to reopen any past run and export its CSV/PNG.
   - Send the downloaded `.csv` file to the research team via WhatsApp or email if auto-upload is unavailable.

### Key Metrics Computed
- **Stage 1 (SRT):** Median RT (`srt_median_ms`)
- **Stage 2 (CRT):** Median RT, Mean, SD, Accuracy %, and `CRT − SRT` difference (`crt_revised_ms`)
- **Stage 3 (Go/No-Go):** Go Median RT, IIV-RT coefficient of variation % (requires ≥30 valid Go trials), Commission Error % (No-Go taps), Omission Error % (Go timeouts)
- **Stage 4 (1-Back):** Balanced Accuracy % (`BA`), Accuracy %, Median RT
- **Distribution & QC:** `Min`, `P10`, `P25`, `P50`, `P75`, `P90`, `Max`, `IQR`, `CV%`, `Lapse Tail (P90 − P50)`, 50 ms histogram bins, and `quality_status`
