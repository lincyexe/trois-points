// Language state (shared lincy.lang key) and locale-aware number/unit formatters.
const LANG_KEY = 'lincy.lang';
const SUPPORTED = ['fr', 'en'];
const FEET_TO_METRES = 0.3048;

function detectLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (SUPPORTED.includes(q)) return q;
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (SUPPORTED.includes(saved)) return saved;
  } catch { /* storage blocked */ }
  return (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

let currentLang = detectLang();
document.documentElement.lang = currentLang;

export const getLang = () => currentLang;

export function setLang(next) {
  if (!SUPPORTED.includes(next) || next === currentLang) return;
  currentLang = next;
  document.documentElement.lang = currentLang;
  try { localStorage.setItem(LANG_KEY, currentLang); } catch { /* ignore */ }
  try {
    const url = new URL(location.href);
    url.searchParams.set('lang', currentLang);
    history.replaceState(history.state, '', url);
  } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('langchange', { detail: { lang: currentLang } }));
}

export function onLang(cb) {
  const handler = (e) => cb(e.detail.lang);
  window.addEventListener('langchange', handler);
  return () => window.removeEventListener('langchange', handler);
}

export function tr(entry) {
  if (entry == null) return '';
  if (typeof entry === 'string') return entry;
  return entry[currentLang] ?? entry.fr ?? '';
}

export function isReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function numLocale() {
  return currentLang === 'fr' ? 'fr-FR' : 'en-US';
}

export function fmtPct(ratio, digits = 1) {
  if (!Number.isFinite(ratio)) return '';
  return new Intl.NumberFormat(numLocale(), {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(ratio);
}

export function fmtInt(value) {
  if (!Number.isFinite(value)) return '';
  return new Intl.NumberFormat(numLocale(), {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function fmtDecimal(value, digits = 1) {
  if (!Number.isFinite(value)) return '';
  return new Intl.NumberFormat(numLocale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function fmtDist(feet, digits = 1) {
  if (!Number.isFinite(feet)) return '';
  if (currentLang === 'fr') {
    return `${fmtDecimal(feet * FEET_TO_METRES, digits)}\u00A0m`;
  }
  return `${fmtDecimal(feet, digits)}\u00A0ft`;
}

export function fmtSeasonRange(from, to) {
  if (!from && !to) return '';
  if (from === to) return from;
  return currentLang === 'fr' ? `${from} à ${to}` : `${from} to ${to}`;
}
