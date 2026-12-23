// Entry point: theme, language, Stage 3D court, insets, tooltip, timeline, zones chart & duel.
import { createCourt } from './court/index.js';
import { getLang, setLang, onLang, tr, fmtPct, fmtInt, fmtDist, isReducedMotion } from './i18n.js';
import { COPY, formatSeasonMeta, buildZonesSummary } from './content.js';
import { createTimeline } from './timeline.js';
import { createZonesChart } from './zones-chart.js';
import { createDuel } from './duel.js';

const THEME_KEY = 'lincy.theme';

const COURT_PALETTES = {
  light: {
    two: '#8A8A8A',
    three: '#D9480F',
    line: '#0A0A0A',
    floor: '#F6F6F6',
    bg: '#FFFFFF',
  },
  dark: {
    two: '#707070',
    three: '#FF6B2C',
    line: '#F4F4F4',
    floor: '#121212',
    bg: '#0A0A0A',
  },
};

function getTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function getNested(obj, path) {
  return path.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), obj);
}

// DOM refs
const metaThemeEl = document.getElementById('meta-theme-color');
const brandLinkEl = document.getElementById('brand-link');
const headerGithubEl = document.getElementById('header-github');
const langGroupEl = document.getElementById('lang-group');
const langBtns = [...document.querySelectorAll('.lang-toggle__btn')];
const themeToggleEl = document.getElementById('theme-toggle');
const themeLabelEl = document.getElementById('theme-label');

const stageCanvasEl = document.getElementById('stage-canvas');
const stageTopEl = document.getElementById('stage-top');
const stageBottomEl = document.getElementById('stage-bottom');
const stagePctEl = document.getElementById('stage-pct');
const stageSeasonEl = document.getElementById('stage-season');
const stageShortlineEl = document.getElementById('stage-shortline');
const stageMetaEl = document.getElementById('stage-meta');
const stageStatusEl = document.getElementById('stage-status');
const stageFallbackNoteEl = document.getElementById('stage-fallback-note');
const viewSwitchEl = document.getElementById('view-switch');
const viewBtns = [...viewSwitchEl.querySelectorAll('.segmented__btn')];

const playBtnEl = document.getElementById('play-btn');
const scrubberEl = document.getElementById('timeline-scrubber');
const ticksEl = document.getElementById('timeline-ticks');
const hoverTipEl = document.getElementById('timeline-hover-tip');

const zonesSummaryEl = document.getElementById('zones-summary');
const zonesReadoutEl = document.getElementById('zones-readout');
const zonesSvgWrapEl = document.getElementById('zones-svg-wrap');

const tooltipEl = document.getElementById('court-tooltip');
const tooltipDotEl = document.getElementById('tooltip-dot');
const tooltipDistEl = document.getElementById('tooltip-dist');
const tooltipLabelAttemptsEl = document.getElementById('tooltip-label-attempts');
const tooltipAttemptsEl = document.getElementById('tooltip-attempts');
const tooltipLabelShareEl = document.getElementById('tooltip-label-share');
const tooltipShareEl = document.getElementById('tooltip-share');
const tooltipLabelFgEl = document.getElementById('tooltip-label-fg');
const tooltipFgEl = document.getElementById('tooltip-fg');

let seasonsData = null;
let rimPoolIndices = [];
let rimPoolSet = new Set();
let stageCourt = null;
let timeline = null;
let zonesChart = null;
let duel = null;
let activeSeasonIdx = 0;
let activeView = 'hero';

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
  viewSwitchEl.setAttribute('aria-label', tr(COPY.stage.viewGroup));
  stageCanvasEl.setAttribute('aria-label', tr(COPY.stage.canvasLabel));

  const lang = getLang();
  langBtns.forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.lang === lang ? 'true' : 'false');
  });

  updateThemeButton();
  updateStageReadout();

  if (stageCourt && !stageCourt.supported) {
    stageFallbackNoteEl.textContent = tr(COPY.stage.fallback2d);
  }
  if (seasonsData) {
    zonesSummaryEl.textContent = buildZonesSummary(seasonsData.seasons);
  }
  timeline?.refreshLocale();
  zonesChart?.refreshLocale();
  duel?.refreshLocale();
}

function updateThemeButton() {
  const isDark = getTheme() === 'dark';
  // Button shows the target theme name, matching portfolio convention
  themeLabelEl.textContent = tr(isDark ? COPY.header.themeLightName : COPY.header.themeDarkName);
  themeToggleEl.setAttribute('aria-label', tr(isDark ? COPY.header.themeToLight : COPY.header.themeToDark));
  if (metaThemeEl) metaThemeEl.setAttribute('content', isDark ? '#0A0A0A' : '#FFFFFF');
}

function setTheme(next) {
  if (next !== 'light' && next !== 'dark') return;
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
  updateThemeButton();
  const colors = COURT_PALETTES[next];
  stageCourt?.setTheme(next, colors);
  duel?.setTheme(next, colors);
}

function updateStageReadout() {
  if (!seasonsData) return;
  const season = seasonsData.seasons[activeSeasonIdx];
  if (!season) return;

  stagePctEl.textContent = fmtPct(season.pct3, 1);
  stageSeasonEl.textContent = season.id;
  stageMetaEl.textContent = formatSeasonMeta(season);

  if (season.shortLine) {
    stageShortlineEl.textContent = tr(COPY.stage.shortLineBadge);
    stageShortlineEl.setAttribute('data-visible', 'true');
  } else {
    stageShortlineEl.textContent = '';
    stageShortlineEl.setAttribute('data-visible', 'false');
  }
}

function updateStageInsets() {
  if (!stageCourt) return;
  const cRect = stageCanvasEl.getBoundingClientRect();
  if (cRect.width === 0 || cRect.height === 0) return;

  const topRect = stageTopEl.getBoundingClientRect();
  const bottomRect = stageBottomEl.getBoundingClientRect();

  const top = Math.max(0, Math.round(topRect.bottom - cRect.top + 14));
  const bottom = Math.max(0, Math.round(cRect.bottom - bottomRect.top + 14));
  const sidePad = cRect.width < 520 ? 10 : 20;

  stageCourt.setInsets({
    top,
    right: sidePad,
    bottom,
    left: sidePad,
  });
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

  const isThree = !inRimPool && (threes / attempts) >= 0.5;
  const share = info.total > 0 ? attempts / info.total : 0;
  const fg = attempts > 0 ? makes / attempts : 0;

  tooltipDotEl.setAttribute('data-three', isThree ? 'true' : 'false');
  if (inRimPool) {
    tooltipDistEl.textContent = tr(COPY.stage.tooltip.atRim);
  } else {
    const distFeet = Math.hypot(cell[0], cell[1]);
    tooltipDistEl.textContent = `${fmtDist(distFeet, 1)} · ${tr(isThree ? COPY.stage.tooltip.threeTag : COPY.stage.tooltip.twoTag)}`;
  }

  tooltipLabelAttemptsEl.textContent = tr(COPY.stage.tooltip.attempts);
  tooltipAttemptsEl.textContent = fmtInt(attempts);
  tooltipLabelShareEl.textContent = tr(COPY.stage.tooltip.share);
  tooltipShareEl.textContent = fmtPct(share, 2);
  tooltipLabelFgEl.textContent = tr(COPY.stage.tooltip.fg);
  tooltipFgEl.textContent = fmtPct(fg, 1);

  tooltipEl.hidden = false;

  // Position near pointer, clamped strictly inside the viewport
  const tipW = tooltipEl.offsetWidth || 190;
  const tipH = tooltipEl.offsetHeight || 110;
  const margin = 12;
  const topRect = stageTopEl.getBoundingClientRect();
  const minTop = topRect.bottom > 0 && topRect.top >= 0 ? Math.max(margin, topRect.bottom + 8) : margin;
  let tx = info.clientX + 16;
  let ty = info.clientY - tipH - 14;

  if (tx + tipW + margin > window.innerWidth) {
    tx = info.clientX - tipW - 16;
  }
  if (tx < margin) tx = margin;
  if (ty < minTop) {
    ty = info.clientY + 18;
  }
  if (ty + tipH + margin > window.innerHeight) {
    ty = window.innerHeight - tipH - margin;
  }

  tooltipEl.style.setProperty('--tx', `${Math.round(tx)}px`);
  tooltipEl.style.setProperty('--ty', `${Math.round(ty)}px`);
}

// Wire header controls immediately
langBtns.forEach((btn) => {
  btn.addEventListener('click', () => setLang(btn.dataset.lang));
});

themeToggleEl.addEventListener('click', () => {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark');
});

onLang(() => {
  applyStaticI18n();
  // Text wrapping may change top HUD height -> recompute insets
  requestAnimationFrame(updateStageInsets);
});

viewBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = btn.dataset.view;
    if (next === activeView || !stageCourt || !stageCourt.supported) return;
    activeView = next;
    viewBtns.forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.view === activeView ? 'true' : 'false');
    });
    stageCourt.setView(activeView, { duration: isReducedMotion() ? 0 : 600 });
  });
});

// Initial static text pass
applyStaticI18n();

async function init() {
  stageStatusEl.textContent = tr(COPY.stage.loading);
  stageStatusEl.hidden = false;

  let seasonsJson;
  let playersJson;
  try {
    const [seasonsRes, playersRes] = await Promise.all([
      fetch('./data/seasons.json'),
      fetch('./data/players.json'),
    ]);
    if (!seasonsRes.ok) throw new Error(`seasons.json HTTP ${seasonsRes.status}`);
    if (!playersRes.ok) throw new Error(`players.json HTTP ${playersRes.status}`);
    [seasonsJson, playersJson] = await Promise.all([seasonsRes.json(), playersRes.json()]);
  } catch (err) {
    console.error(err);
    stageStatusEl.textContent = tr(COPY.stage.error);
    return;
  }

  stageStatusEl.hidden = true;
  seasonsData = seasonsJson;

  const rimRadius = seasonsJson.meta?.rimPoolRadius ?? 4.0;
  rimPoolIndices = [];
  seasonsJson.cells.forEach(([x, y], idx) => {
    if (Math.hypot(x, y) <= rimRadius + 1e-6) rimPoolIndices.push(idx);
  });
  rimPoolSet = new Set(rimPoolIndices);

  const theme = getTheme();
  const colors = COURT_PALETTES[theme];
  const radius = seasonsJson.meta?.grid?.radius ?? 0.9238;

  // 1. Stage 3D court
  stageCourt = createCourt(stageCanvasEl, {
    cells: seasonsJson.cells,
    radius,
    theme,
    colors,
    interactive: true,
    onHover: (hit) => {
      if (!hit) {
        stageCourt.highlight(null);
        showTooltip(null);
        return;
      }
      const s = seasonsJson.seasons[activeSeasonIdx];
      const attempts = s?.a?.[hit.index] || 0;
      if (attempts <= 0) {
        stageCourt.highlight(null);
        showTooltip(null);
        return;
      }
      stageCourt.highlight(hit.index);
      showTooltip({
        index: hit.index,
        clientX: hit.clientX,
        clientY: hit.clientY,
        a: s.a,
        m: s.m,
        t: s.t,
        total: s.shots,
      });
    },
  });

  if (!stageCourt.supported) {
    stageFallbackNoteEl.textContent = tr(COPY.stage.fallback2d);
    stageFallbackNoteEl.hidden = false;
    activeView = 'top';
    viewBtns.forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.view === 'top' ? 'true' : 'false');
      if (b.dataset.view === 'hero') b.disabled = true;
    });
  }

  updateStageInsets();

  // 2. Signature 30-bar timeline scrubber
  timeline = createTimeline({
    seasons: seasonsJson.seasons,
    scrubberEl,
    ticksEl,
    hoverTipEl,
    playBtnEl,
    onSelect: (idx, { duration } = {}) => {
      activeSeasonIdx = idx;
      const s = seasonsJson.seasons[idx];
      updateStageReadout();
      showTooltip(null);
      stageCourt.highlight(null);
      const dur = isReducedMotion() ? 0 : (duration ?? 450);
      stageCourt.setData(
        { a: s.a, t: s.t, total: s.shots, shortLine: Boolean(s.shortLine) },
        { duration: dur },
      );
    },
  });

  // 3. Where the shots went (SVG line chart)
  zonesSummaryEl.textContent = buildZonesSummary(seasonsJson.seasons);
  zonesChart = createZonesChart({
    seasons: seasonsJson.seasons,
    stageEl: zonesSvgWrapEl,
    readoutEl: zonesReadoutEl,
  });

  // 4. Duel (side-by-side players)
  duel = createDuel({
    cells: seasonsJson.cells,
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
      statsLeft: document.getElementById('duel-stats-left'),
      selectRight: document.getElementById('duel-select-right'),
      rangeRight: document.getElementById('duel-range-right'),
      noteRight: document.getElementById('duel-note-right'),
      canvasRight: document.getElementById('duel-canvas-right'),
      statsRight: document.getElementById('duel-stats-right'),
    },
  });

  // Keep stage insets and canvases perfectly fitted on any resize or font load
  const ro = new ResizeObserver(() => {
    stageCourt?.resize();
    updateStageInsets();
    duel?.resize();
  });
  ro.observe(stageCanvasEl);
  ro.observe(stageTopEl);
  ro.observe(stageBottomEl);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      updateStageInsets();
    });
  }

  window.addEventListener('scroll', () => {
    showTooltip(null);
  }, { passive: true });
}

init();
