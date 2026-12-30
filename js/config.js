// =========================================================================
// 1. Config, Constants, Localized Stimulus Artwork & Shared State
// =========================================================================
const VERSION = 'dimsum-research-4.1';
const MAX_LOCAL_SESSIONS = 30;
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxpeelNFCI7yJC9jb0uXKWnOI5wMVOGNHjVaU5k67azOk3l3ye6PfSE5tlE4CmXkNII/exec";

const STAGE_KEYS = ['Stage0_SRT', 'Stage1_CRT', 'Stage2_GoNoGo', 'Stage3_1Back'];
const STAGE_COLORS = ['#e9c07e', '#7cc6ee', '#63d6ab', '#c3a4f5'];

const MODE_COUNTS = {
  quick:    { s0: 4,  s1: 10, s2: 10,  s3: 8 },
  short:    { s0: 6,  s1: 20, s2: 20,  s3: 18 },
  medium:   { s0: 8,  s1: 28, s2: 32,  s3: 28 },
  extended: { s0: 8,  s1: 40, s2: 40,  s3: 40 },
  long:     { s0: 10, s1: 54, s2: 72,  s3: 56 },
  research: { s0: 10, s1: 60, s2: 100, s3: 81 }
};

const PACES = {
  fast:           { feedback: 80,  isiMin: 180, isiSpan: 121 },
  standard:       { feedback: 180, isiMin: 350, isiSpan: 201 },
  relaxed:        { feedback: 350, isiMin: 500, isiSpan: 401 },
  research_fixed: { feedback: 180, isiMin: 500, isiSpan: 401 }
};

// Stage 3 (Go/No-Go) scientific refocus buffer parameters:
// 1. Base jittered ISI 850-1250 ms (+350 ms feedback = 1200-1600 ms RSI)
// 2. +250 ms after correct No-Go inhibition
// 3. +500 ms after an error (commission / timeout / anticipatory)
const GNG_REFOCUS_BUFFER = {
  baseIsiMinMs: 850,
  baseIsiSpanMs: 401,
  postNoGoBonusMs: 250,
  postErrorBonusMs: 500
};

const METRIC_KEYS = [
  'srt_median_ms', 'crt_median_ms', 'crt_revised_ms', 'crt_mean_ms', 'crt_sd_ms', 'crt_acc_pct',
  'gng_median_ms', 'gng_iiv_cv_pct', 'gng_commission_pct', 'gng_omission_pct',
  'nback_median_ms', 'nback_acc_pct', 'nback_balanced_acc_pct', 'gng_valid_rt_n',
  'nback_match_n', 'nback_nonmatch_n', 'qc_trim_pct'
];

// Fixed Traditional Chinese names preserved for CSV export compatibility
const STAGE_NAMES_EXPORT_ZH = ['蒸籠出爐', '奉茶與蝦餃', '揀選靚點心', '點心連連看'];
const STIM_NAMES_EXPORT_ZH = {
  steamer: '白色蒸籠', blueCup: '藍圓茗茶', orangeHarGow: '橙方蝦餃',
  greenGo: '綠色靚點心 (Go)', redNoGo: '紅色禁按! (No-Go)',
  itemTeapot: '茶壺', itemBun: '壽包', itemSiuMai: '燒賣', itemTart: '蛋撻'
};

// Localized lookup helpers
function getStageName(idx) { return t(`stage.name.${idx}`); }
function getStageTitle(idx) { return t(`stage.title.${idx}`); }
function getStageShort(idx) { return t(`stage.short.${idx}`); }
function getModeName(mode) {
  return t(`mode.${mode}`) !== `mode.${mode}` ? t(`mode.${mode}`) : mode;
}
function getGenderLabel(gender) {
  if (gender === 'male') return t('profile.genderMale');
  if (gender === 'female') return t('profile.genderFemale');
  if (gender === 'other') return t('profile.genderOther');
  return gender || t('report.genderUnset');
}
function getStimName(key) {
  const k = `stim.${key}`;
  const val = t(k);
  return val === k ? key : val;
}
function getActionLabel(action) {
  const k = `action.${action}`;
  const val = t(k);
  return val === k ? action : val;
}

const fmtNumber = (value, digits = 1) => Number.isFinite(value) ? value.toFixed(digits) : '—';
function currentPace() { return PACES.relaxed; }

// =========================================================================
// High-Contrast Accessible SVG Artwork (rebuilt on language switch)
// =========================================================================
function makeStimulusSVG(bg, stroke, shape, art, label, labelBg = 'rgba(2, 6, 23, 0.78)') {
  const frame = shape === 'square'
    ? `<rect x="8" y="8" width="104" height="104" rx="20" fill="${bg}" stroke="${stroke}" stroke-width="5"/>`
    : shape === 'diamond'
    ? `<polygon points="60,6 114,60 60,114 6,60" fill="${bg}" stroke="${stroke}" stroke-width="5"/>`
    : `<circle cx="60" cy="60" r="52" fill="${bg}" stroke="${stroke}" stroke-width="5"/>`;
  return `<svg aria-hidden="true" viewBox="0 0 120 120" class="w-28 h-28 mx-auto">${frame}${art}<rect x="24" y="84" width="72" height="24" rx="12" fill="${labelBg}"/><text x="60" y="100" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="900">${label}</text></svg>`;
}

let SVG_ICONS = {};

function rebuildStimulusIcons() {
  SVG_ICONS = {
    steamer: `<svg aria-hidden="true" viewBox="0 0 120 120" class="w-28 h-28 mx-auto"><circle cx="60" cy="60" r="52" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="6"/><circle cx="60" cy="56" r="36" fill="none" stroke="#94A3B8" stroke-width="3" stroke-dasharray="6 4"/><circle cx="46" cy="48" r="10" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/><circle cx="74" cy="48" r="10" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/><circle cx="60" cy="68" r="10" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/><rect x="26" y="84" width="68" height="24" rx="12" fill="#0F172A"/><text x="60" y="100" text-anchor="middle" fill="#F8FAFC" font-size="14" font-weight="900">${t('stim.svg.steamer')}</text></svg>`,
    blueCup: makeStimulusSVG('#38bdf8', '#0284c7', 'circle', '<path d="M81 44h6c16 0 14 23-5 23" fill="none" stroke="#fff" stroke-width="6"/><path d="M31 40h50v21c0 28-50 28-50 0Z" fill="#e0f2fe"/><path d="M47 21q-6 5 0 11m17-11q-6 5 0 11" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>', t('stim.svg.blueCup')),
    orangeHarGow: makeStimulusSVG('#fb923c', '#c2410c', 'square', '<path d="M27 66q2-34 33-38 31 4 33 38-33 16-66 0Z" fill="#ffedd5" stroke="#ea580c" stroke-width="3"/><path d="M44 33l-6 28m16-30v31m16-29l6 28" stroke="#fb923c" stroke-width="3" stroke-linecap="round"/>', t('stim.svg.orangeHarGow')),
    greenGo: makeStimulusSVG('#10b981', '#047857', 'circle', '<path d="m31 44 11 5 8-9 11 8 9-9 8 11 11-6-5 34H36Z" fill="#fef3c7" stroke="#047857" stroke-width="2.5"/><ellipse cx="60" cy="44" rx="26" ry="14" fill="#fde68a"/><circle cx="60" cy="42" r="8" fill="#f97316"/>', t('stim.svg.greenGo')),
    redNoGo: `<svg aria-hidden="true" viewBox="0 0 120 120" class="w-28 h-28 mx-auto"><polygon points="60,8 112,98 8,98" fill="#EF4444" stroke="#B91C1C" stroke-width="6"/><path d="M60 34v26" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/><circle cx="60" cy="72" r="4.5" fill="#FFFFFF"/><rect x="26" y="82" width="68" height="24" rx="12" fill="#450A0A"/><text x="60" y="98" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="900">${t('stim.svg.redNoGo')}</text></svg>`,
    itemTeapot: makeStimulusSVG('#0ea5e9', '#0369a1', 'circle', '<path d="M22 48q10-2 14 8l-4 10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M84 44h6c12 0 10 20-4 20" fill="none" stroke="#fff" stroke-width="5"/><ellipse cx="60" cy="56" rx="24" ry="19" fill="#e0f2fe"/><path d="M44 38h32" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="33" r="4" fill="#fff"/>', t('stim.svg.itemTeapot')),
    itemBun: makeStimulusSVG('#ec4899', '#be185d', 'circle', '<path d="M28 69q0-32 32-44 32 12 32 44-32 18-64 0Z" fill="#fce7f3" stroke="#db2777" stroke-width="3"/><path d="M60 25q-8 10-4 22m4-22q8 10 4 22" fill="none" stroke="#f472b6" stroke-width="3" stroke-linecap="round"/>', t('stim.svg.itemBun')),
    itemSiuMai: makeStimulusSVG('#eab308', '#a16207', 'square', '<path d="m31 44 11 5 8-9 11 8 9-9 8 11 11-6-5 34H36Z" fill="#fef08a" stroke="#a16207" stroke-width="2.5"/><ellipse cx="60" cy="44" rx="26" ry="14" fill="#fde047"/><circle cx="60" cy="42" r="8" fill="#ea580c"/>', t('stim.svg.itemSiuMai')),
    itemTart: makeStimulusSVG('#8b5cf6', '#5b21b6', 'diamond', '<circle cx="60" cy="52" r="26" fill="#f59e0b" stroke="#fde68a" stroke-width="3"/><circle cx="60" cy="52" r="19" fill="#fde047"/><path d="M50 45q10-8 20-2" fill="none" stroke="#fffbeb" stroke-width="4" stroke-linecap="round"/>', t('stim.svg.itemTart'))
  };
}
rebuildStimulusIcons();

// =========================================================================
// Shared Mutable Application State
// =========================================================================
let measuredFPS = 60;
let frameIntervalMs = 16.67;
let fpsUsingDefault = false;

let currentDeviceMode = 'ipad';
let lastViewportWidth = window.innerWidth;

let gameConfig = {
  mode: 'research',
  counts: { s0: 10, s1: 60, s2: 100, s3: 81 }
};

let currentStageIdx = 0;
let stageTrials = [];
let currentTrialIdx = 0;
let trialActive = false;
let stimulusOnsetTime = 0;
let activeTimeoutId = null;
let isiTimeoutId = null;
let allRecordedTrials = [];
let activeVizStageFilter = 'all'; // 'all' | '0' | '1' | '2' | '3'
let trajectoryHitPoints = [];     // cached screen coords for hover/touch tooltip

let computedMetrics = Object.fromEntries(METRIC_KEYS.map(k => [k, null]));
let computedDistributions = null; // Stores per-stage & overall raw RT arrays, percentiles & 50ms histograms

let phase = 'idle', runToken = 0, rafId = null, feedbackTimer = null;
let practiceMode = false, dataSource = 'empty', sessionMeta = {}, interruptions = 0, earlyTaps = 0;
let historyEntries = [];
let pendingResponse = null, stimulusHideTimer = null, trialOnsetRaf = null, stageAttempt = 1;
let auditEvents = [], rngState = 1;
let singleStageIdx = null;
let resultDecisionPending = false;
let lastStage2Outcome = null;
let sessionCloudUploaded = false;
let feedbackModalOpen = false;
let feedbackDraft = { rating: null, difficulty: '', comment: '' };
let confirmYesHandler = null;
const heldKeys = new Set();

function getOrCreateParticipantId() {
  try {
    let pid = localStorage.getItem('dimsum_participant_id');
    if (!pid) {
      pid = 'P-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
      localStorage.setItem('dimsum_participant_id', pid);
    }
    return pid;
  } catch {
    return 'P-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  }
}

function readContext() {
  return Object.fromEntries([...document.querySelectorAll('[data-context]')].map(e => [e.id, e.value === '' ? null : e.value]));
}
const BIOMARKER_IDS = [];
function clearBiomarkers() {}
function biomarkerData() { return {}; }
function restoreBiomarkers() {}
