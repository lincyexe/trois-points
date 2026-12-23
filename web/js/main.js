// V2 entry point: theme, language, shared tooltip, Story, Explore and Duel orchestration.
import { getLang, setLang, onLang, tr, fmtPct, fmtInt, fmtDist } from './i18n.js';
import { COPY } from './content.js';
import { createStory } from './story.js';
import { createExplore } from './explore.js';
import { createDuel } from './duel.js';

const THEME_KEY = 'lincy.theme';

const COURT_PALETTES = {
  light: {
    close: '#8C8C8C',
    mid: '#171717',
    three: '#D9480F',
    line: '#0A0A0A',
    floor: '#F5F5F5',
    bg: '#FFFFFF',
  },
  dark: {
    close: '#787878',
    mid: '#F0F0F0',
    three: '#FF6B2C',
    line: '#F4F4F4',
    floor: '#141414',
    bg: '#0A0A0A',
  },
};

function getTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function getNested(obj, path) {
  return path.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), obj);
}

const metaThemeEl = document.getElementById('meta-theme-color');
const brandLinkEl = document.getElementById('brand-link');
const headerGithubEl = document.getElementById('header-github');
const langGroupEl = document.getElementById('lang-group');
const langBtns = [...document.querySelectorAll('.lang-toggle__btn')];
const themeToggleEl = document.getElementById('theme-toggle');
const themeLabelEl = document.getElementById('theme-label');
const loadStatusEl = document.getElementById('load-status');
const storyCanvasEl = document.getElementById('story-canvas');
const exploreCanvasEl = document.getElementById('explore-canvas');
const viewSwitchEl = document.getElementById('view-switch');

const tooltipEl = document.getElementById('court-tooltip');
const tooltipDotEl = document.getElementById('tooltip-dot');
const tooltipTitleEl = document.getElementById('tooltip-title');
const tooltipLabelAttemptsEl = document.getElementById('tooltip-label-attempts');
const tooltipAttemptsEl = document.getElementById('tooltip-attempts');
const tooltipLabelShareEl = document.getElementById('tooltip-label-share');
const tooltipShareEl = document.getElementById('tooltip-share');
const tooltipLabelFgEl = document.getElementById('tooltip-label-fg');
const tooltipFgEl = document.getElementById('tooltip-fg');

let seasonsData = null;
let rimPoolIndices = [];
let rimPoolSet = new Set();
let story = null;
let explore = null;
let duel = null;

function updateThemeButton() {
  const isDark = getTheme() === 'dark';
  themeLabelEl.textContent = tr(isDark ? COPY.header.themeLightName : COPY.header.themeDarkName);
  themeToggleEl.setAttribute('aria-label', tr(isDark ? COPY.header.themeToLight : COPY.header.themeToDark));
  if (metaThemeEl) metaThemeEl.setAttribute('content', isDark ? '#0A0A0A' : '#FFFFFF');
}

function applyStaticI18n() {
  document.title = tr(COPY.meta.title);
  const descMeta = document.querySelector('meta[name="description"]');
  if (descMeta) descMeta.setAttribute('content', tr(COPY.meta.description));

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const val = getNested(COPY, el.dataset.i18n);
    if (val) el.textContent = tr(val);
  });

  brandLinkEl.setAttribute('aria-label', tr(COPY.header.homeLabel));
  headerGithubEl.setAttribute('aria-label', tr(COPY.header.githubLabel));
  langGroupEl.setAttribute('aria-label', tr(COPY.header.langGroup));
  storyCanvasEl.setAttribute('aria-label', tr(COPY.story.canvasLabel));
  exploreCanvasEl.setAttribute('aria-label', tr(COPY.explore.canvasLabel));
  viewSwitchEl.setAttribute('aria-label', tr(COPY.explore.viewGroup));

  const lang = getLang();
  langBtns.forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.lang === lang ? 'true' : 'false');
  });

  updateThemeButton();
  story?.refreshLocale();
  explore?.refreshLocale();
  duel?.refreshLocale();
}

function setTheme(next) {
  if (next !== 'light' && next !== 'dark') return;
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
  updateThemeButton();
  const colors = COURT_PALETTES[next];
  story?.setTheme(next, colors);
  explore?.setTheme(next, colors);
  duel?.setTheme(next, colors);
}

function showTooltip(info) {
  if (!info || !seasonsData) {
    tooltipEl.hidden = true;
    return;
  }

  const cell = seasonsData.cells[info.index];
  if (!cell) {
    tooltipEl.hidden = true;
    return;
  }

  const inRimPool = rimPoolSet.has(info.index);
  let attempts = 0;
  let makes = 0;
  let threes = 0;

  if (inRimPool) {
    for (let i = 0; i < rimPoolIndices.length; i++) {
      const idx = rimPoolIndices[i];
      attempts += info.a?.[idx] || 0;
      makes += info.m?.[idx] || 0;
      threes += info.t?.[idx] || 0;
    }
  } else {
    attempts = info.a?.[info.index] || 0;
    makes = info.m?.[info.index] || 0;
    threes = info.t?.[info.index] || 0;
  }

  if (attempts <= 0) {
    tooltipEl.hidden = true;
    return;
  }

  const isCloseCell = Boolean(seasonsData.close?.[info.index]);
  const kind = inRimPool
    ? 'close'
    : (threes / attempts) >= 0.5
      ? 'three'
      : isCloseCell
        ? 'close'
        : 'mid';

  const share = info.total > 0 ? attempts / info.total : 0;
  const fg = attempts > 0 ? makes / attempts : 0;

  tooltipDotEl.setAttribute('data-kind', kind);
  if (inRimPool) {
    tooltipTitleEl.textContent = tr(COPY.explore.tooltip.atRim);
  } else {
    const distFeet = Math.hypot(cell[0], cell[1]);
    tooltipTitleEl.textContent = `${fmtDist(distFeet, 1)} · ${tr(COPY.groups[kind])}`;
  }

  tooltipLabelAttemptsEl.textContent = tr(COPY.explore.tooltip.attempts);
  tooltipAttemptsEl.textContent = fmtInt(attempts);
  tooltipLabelShareEl.textContent = tr(COPY.explore.tooltip.share);
  tooltipShareEl.textContent = fmtPct(share, 1);
  tooltipLabelFgEl.textContent = tr(COPY.explore.tooltip.fg);
  tooltipFgEl.textContent = fmtPct(fg, 1);

  tooltipEl.hidden = false;

  const tipW = tooltipEl.offsetWidth || 200;
  const tipH = tooltipEl.offsetHeight || 115;
  const margin = 12;
  let tx = info.clientX + 16;
  let ty = info.clientY - tipH - 14;

  if (tx + tipW + margin > window.innerWidth) tx = info.clientX - tipW - 16;
  if (tx < margin) tx = margin;
  if (ty < margin) ty = info.clientY + 18;
  if (ty + tipH + margin > window.innerHeight) ty = window.innerHeight - tipH - margin;

  tooltipEl.style.setProperty('--tx', `${Math.round(tx)}px`);
  tooltipEl.style.setProperty('--ty', `${Math.round(ty)}px`);
}

langBtns.forEach((btn) => {
  btn.addEventListener('click', () => setLang(btn.dataset.lang));
});

themeToggleEl.addEventListener('click', () => {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark');
});

onLang(applyStaticI18n);
applyStaticI18n();

async function init() {
  loadStatusEl.textContent = tr(COPY.explore.loading);
  loadStatusEl.hidden = false;

  let seasonsJson;
  let playersJson;
  try {
    const [sRes, pRes] = await Promise.all([
      fetch('./data/seasons.json'),
      fetch('./data/players.json'),
    ]);
    if (!sRes.ok) throw new Error(`seasons.json HTTP ${sRes.status}`);
    if (!pRes.ok) throw new Error(`players.json HTTP ${pRes.status}`);
    [seasonsJson, playersJson] = await Promise.all([sRes.json(), pRes.json()]);
  } catch (err) {
    console.error(err);
    loadStatusEl.textContent = tr(COPY.explore.error);
    return;
  }

  loadStatusEl.hidden = true;
  seasonsData = seasonsJson;

  const rimRadius = seasonsJson.meta?.grid?.rimPoolRadius ?? seasonsJson.meta?.rimPoolRadius ?? 4.0;
  rimPoolIndices = [];
  seasonsJson.cells.forEach(([x, y], idx) => {
    if (Math.hypot(x, y) <= rimRadius + 1e-6) rimPoolIndices.push(idx);
  });
  rimPoolSet = new Set(rimPoolIndices);

  const theme = getTheme();
  const colors = COURT_PALETTES[theme];
  const radius = seasonsJson.meta?.grid?.radius ?? 1.3856;

  // 1. Guided sticky-court story
  story = createStory({
    seasonsData: seasonsJson,
    theme,
    colors,
    els: {
      visualEl: document.getElementById('story-visual'),
      canvasWrapEl: document.getElementById('story-canvas-wrap'),
      canvasEl: storyCanvasEl,
      leadersEl: document.getElementById('story-leaders'),
      labelsEl: document.getElementById('story-labels'),
      barSlotEl: document.getElementById('story-bar-slot'),
      mixbarEl: document.getElementById('story-mixbar'),
      stepsEl: document.getElementById('story-steps'),
      shiftSeasonEl: document.getElementById('story-shift-season'),
      whyBodyEl: document.getElementById('story-why-body'),
      whyMidValEl: document.getElementById('why-mid-val'),
      whyThreeValEl: document.getElementById('why-three-val'),
      whyMidFillEl: document.getElementById('why-mid-fill'),
      whyThreeFillEl: document.getElementById('why-three-fill'),
    },
  });

  // 2. Explore all 30 seasons
  explore = createExplore({
    seasonsData: seasonsJson,
    theme,
    colors,
    onCourtHover: showTooltip,
    els: {
      canvasEl: exploreCanvasEl,
      seasonEl: document.getElementById('explore-season'),
      viewSwitchEl,
      fallbackEl: document.getElementById('explore-fallback'),
      playBtnEl: document.getElementById('explore-play'),
      readoutEl: document.getElementById('explore-readout'),
      chartEl: document.getElementById('explore-chart'),
    },
  });

  // 3. Compare two players
  duel = createDuel({
    cells: seasonsJson.cells,
    close: seasonsJson.close,
    radius,
    players: playersJson.players || [],
    theme,
    colors,
    onCourtHover: showTooltip,
    els: {
      selectLeft: document.getElementById('duel-select-left'),
      rangeLeft: document.getElementById('duel-range-left'),
      noteLeft: document.getElementById('duel-note-left'),
      canvasLeft: document.getElementById('duel-canvas-left'),
      mixbarLeft: document.getElementById('duel-mixbar-left'),
      statsLeft: document.getElementById('duel-stats-left'),
      selectRight: document.getElementById('duel-select-right'),
      rangeRight: document.getElementById('duel-range-right'),
      noteRight: document.getElementById('duel-note-right'),
      canvasRight: document.getElementById('duel-canvas-right'),
      mixbarRight: document.getElementById('duel-mixbar-right'),
      statsRight: document.getElementById('duel-stats-right'),
    },
  });

  window.addEventListener('scroll', () => showTooltip(null), { passive: true });
}

init();
