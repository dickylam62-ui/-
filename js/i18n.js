// =========================================================================
// i18n Engine — Multi-language support (EN / 粵語 / 中文)
// Zero build dependencies; works via file:// and static hosting.
// =========================================================================
window.I18N_PACKS = window.I18N_PACKS || {};

const I18N_LANG_KEY = 'dimsum_lang';
const I18N_SUPPORTED = ['zh', 'yue', 'en'];
const I18N_HTML_LANG = {
  zh: 'zh-Hant',
  yue: 'zh-HK',
  en: 'en'
};
const I18N_DATE_LOCALE = {
  zh: 'zh-Hant',
  yue: 'zh-HK',
  en: 'en-GB'
};

let currentLang = (() => {
  try {
    const saved = localStorage.getItem(I18N_LANG_KEY);
    if (saved && I18N_SUPPORTED.includes(saved)) return saved;
  } catch (e) {}
  return 'zh';
})();

function getLang() {
  return currentLang;
}

function getDateLocale() {
  return I18N_DATE_LOCALE[currentLang] || 'zh-Hant';
}

function t(key, vars) {
  const pack = window.I18N_PACKS[currentLang] || window.I18N_PACKS.zh || {};
  const fallback = window.I18N_PACKS.zh || {};
  let str = Object.prototype.hasOwnProperty.call(pack, key)
    ? pack[key]
    : (Object.prototype.hasOwnProperty.call(fallback, key) ? fallback[key] : key);
  if (vars && typeof str === 'string') {
    str = str.replace(/\{(\w+)\}/g, (match, name) => (
      vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : match
    ));
  }
  return str;
}

function applyI18nToDOM() {
  document.documentElement.lang = I18N_HTML_LANG[currentLang] || 'zh-Hant';
  document.title = t('app.docTitle');

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });

  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const key = el.getAttribute('data-i18n-html');
    if (key) el.innerHTML = t(key);
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) el.setAttribute('placeholder', t(key));
  });

  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const key = el.getAttribute('data-i18n-aria');
    if (key) el.setAttribute('aria-label', t(key));
  });

  document.querySelectorAll('.lang-btn[data-lang]').forEach(btn => {
    const isActive = btn.dataset.lang === currentLang;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
}

function setLang(lang) {
  if (!I18N_SUPPORTED.includes(lang)) return;
  currentLang = lang;
  try {
    localStorage.setItem(I18N_LANG_KEY, lang);
  } catch (e) {}
  applyI18nToDOM();
  if (typeof rebuildStimulusIcons === 'function') rebuildStimulusIcons();
  if (typeof window.refreshLocalizedUI === 'function') window.refreshLocalizedUI();
}
