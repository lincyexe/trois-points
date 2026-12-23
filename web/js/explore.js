// Section 2: Interactive 30-season court + 3-line SVG chart that IS the season slider.
import { createCourt } from './court/index.js';
import { fmtPct, isReducedMotion, tr } from './i18n.js';
import { COPY, formatExploreAriaText } from './content.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const STEP_MS = 230;

const SERIES = [
  { key: 'close', cls: 'close' },
  { key: 'mid', cls: 'mid' },
  { key: 'three', cls: 'three' },
];

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function shareOf(season, key) {
  if (!season?.shots) return 0;
  return (season.groups?.[key]?.a || 0) / season.shots;
}

export function createExplore({
  seasonsData,
  theme,
  colors,
  onCourtHover,
  els,
}) {
  const { cells, close, seasons } = seasonsData;
  const radius = seasonsData.meta?.grid?.radius ?? 1.3856;
  const count = seasons.length;

  let activeIdx = count - 1;
  let activeView = 'hero';
  let playing = false;
  let timerId = null;
  let dragging = false;

  let cursorLine = null;
  let dotEls = {};
  let layout = null;

  // Ceiling to next 10% step (min 50%)
  let maxVal = 0.48;
  for (const s of seasons) {
    for (const ser of SERIES) {
      const v = shareOf(s, ser.key);
      if (v > maxVal) maxVal = v;
    }
  }
  const yMax = Math.ceil(maxVal * 10) / 10;

  const court = createCourt(els.canvasEl, {
    cells,
    close,
    radius,
    theme,
    colors,
    interactive: true,
    onHover: (hit) => {
      if (!hit) {
        court.highlight(null);
        onCourtHover(null);
        return;
      }
      const s = seasons[activeIdx];
      const attempts = s?.a?.[hit.index] || 0;
      if (attempts <= 0) {
        court.highlight(null);
        onCourtHover(null);
        return;
      }
      court.highlight(hit.index);
      onCourtHover({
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
  court.setInsets({ top: 16, right: 28, bottom: 28, left: 28 });

  const viewBtns = [...els.viewSwitchEl.querySelectorAll('.view-tabs__btn')];
  if (!court.supported) {
    els.fallbackEl.textContent = tr(COPY.explore.fallback2d);
    els.fallbackEl.hidden = false;
    activeView = 'top';
    viewBtns.forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.view === 'top' ? 'true' : 'false');
      if (b.dataset.view === 'hero') b.disabled = true;
    });
  }

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.view;
      if (next === activeView || !court.supported) return;
      activeView = next;
      viewBtns.forEach((b) => {
        b.setAttribute('aria-pressed', b.dataset.view === activeView ? 'true' : 'false');
      });
      court.setView(activeView, { duration: isReducedMotion() ? 0 : 550 });
    });
  });

  function renderReadout() {
    const s = seasons[activeIdx];
    els.seasonEl.textContent = s.id;
    els.readoutEl.textContent = '';

    for (const ser of SERIES) {
      const span = document.createElement('span');
      span.className = `explore__stat explore__stat--${ser.cls}`;

      const name = document.createElement('span');
      name.className = 'explore__stat-name';
      name.textContent = tr(COPY.groups[ser.key]);

      const val = document.createElement('span');
      val.className = 'explore__stat-val';
      val.textContent = fmtPct(shareOf(s, ser.key), 1);

      span.append(name, val);
      els.readoutEl.appendChild(span);
    }

    els.chartEl.setAttribute('aria-valuemax', String(Math.max(0, count - 1)));
    els.chartEl.setAttribute('aria-valuenow', String(activeIdx));
    els.chartEl.setAttribute('aria-valuetext', formatExploreAriaText(s));
    els.chartEl.setAttribute('aria-label', tr(COPY.explore.sliderLabel));

    els.playBtnEl.setAttribute('aria-pressed', playing ? 'true' : 'false');
    els.playBtnEl.setAttribute('aria-label', tr(playing ? COPY.explore.pause : COPY.explore.play));
  }

  function updateCursor() {
    if (!layout || !cursorLine) return;
    const x = layout.xFor(activeIdx);
    cursorLine.setAttribute('x1', x.toFixed(1));
    cursorLine.setAttribute('x2', x.toFixed(1));

    const s = seasons[activeIdx];
    for (const ser of SERIES) {
      const dot = dotEls[ser.key];
      if (!dot) continue;
      dot.setAttribute('cx', x.toFixed(1));
      dot.setAttribute('cy', layout.yFor(shareOf(s, ser.key)).toFixed(1));
    }
  }

  function renderSvg() {
    const width = Math.max(280, Math.round(els.chartEl.clientWidth || 540));
    const compact = width < 460;
    const height = compact ? 270 : 340;
    const pad = {
      top: 16,
      right: compact ? 114 : 138,
      bottom: 32,
      left: compact ? 42 : 48,
    };
    const plotW = Math.max(110, width - pad.left - pad.right);
    const plotH = height - pad.top - pad.bottom;

    const xFor = (i) => pad.left + (count > 1 ? (i / (count - 1)) * plotW : 0);
    const yFor = (v) => pad.top + (1 - v / yMax) * plotH;
    layout = { width, height, pad, plotW, plotH, xFor, yFor };

    const svg = svgEl('svg', {
      class: 'echart__svg',
      viewBox: `0 0 ${width} ${height}`,
      width,
      height,
      'aria-hidden': 'true',
    });

    // Horizontal grid lines & y ticks
    const steps = Math.round(yMax * 10);
    for (let k = 0; k <= steps; k++) {
      const val = k / 10;
      const y = yFor(val);
      svg.appendChild(svgEl('line', {
        class: k === 0 ? 'echart__axis' : 'echart__grid',
        x1: pad.left,
        x2: pad.left + plotW,
        y1: y.toFixed(1),
        y2: y.toFixed(1),
      }));

      const tick = svgEl('text', {
        class: 'echart__tick',
        x: pad.left - 10,
        y: (y + 4).toFixed(1),
        'text-anchor': 'end',
      });
      tick.textContent = fmtPct(val, 0);
      svg.appendChild(tick);
    }

    // Subtle vertical mark on 1996-97 (shorter 22 ft line)
    if (seasons[0]?.shortLine) {
      svg.appendChild(svgEl('line', {
        class: 'echart__short-mark',
        x1: xFor(0).toFixed(1),
        x2: xFor(0).toFixed(1),
        y1: yFor(shareOf(seasons[0], 'three')).toFixed(1),
        y2: (pad.top + plotH).toFixed(1),
      }));
    }

    // X-axis season ticks (mono, >= 13px)
    const tickIndices = compact
      ? [0, count - 1]
      : [0, Math.round((count - 1) * 0.5), count - 1];
    const uniqueTicks = [...new Set(tickIndices)];
    uniqueTicks.forEach((idx, pos) => {
      const x = xFor(idx);
      const anchor = pos === 0 ? 'start' : pos === uniqueTicks.length - 1 ? 'end' : 'middle';
      const txt = svgEl('text', {
        class: 'echart__tick echart__tick--season',
        x: x.toFixed(1),
        y: height - 6,
        'text-anchor': anchor,
      });
      txt.textContent = seasons[idx].id;
      svg.appendChild(txt);
    });

    // Active season vertical cursor
    cursorLine = svgEl('line', {
      class: 'echart__cursor',
      x1: xFor(activeIdx).toFixed(1),
      x2: xFor(activeIdx).toFixed(1),
      y1: pad.top,
      y2: pad.top + plotH,
    });
    svg.appendChild(cursorLine);

    // 3 lines: close, mid, three
    for (const ser of SERIES) {
      const d = seasons.map((s, i) => {
        const cmd = i === 0 ? 'M' : 'L';
        return `${cmd}${xFor(i).toFixed(1)},${yFor(shareOf(s, ser.key)).toFixed(1)}`;
      }).join(' ');
      svg.appendChild(svgEl('path', {
        class: `echart__line echart__line--${ser.cls}`,
        d,
      }));
    }

    // Active season dots
    dotEls = {};
    for (const ser of SERIES) {
      const dot = svgEl('circle', {
        class: `echart__dot--${ser.cls}`,
        r: ser.key === 'three' ? 4.5 : 3.8,
        cx: xFor(activeIdx).toFixed(1),
        cy: yFor(shareOf(seasons[activeIdx], ser.key)).toFixed(1),
      });
      dotEls[ser.key] = dot;
      svg.appendChild(dot);
    }

    // Direct right-end labels with collision avoidance
    const lastSeason = seasons[count - 1];
    const labels = SERIES.map((ser) => ({
      ser,
      y: yFor(shareOf(lastSeason, ser.key)),
      text: tr(COPY.groups[ser.key]),
    })).sort((a, b) => a.y - b.y);

    const minGap = 20;
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i < labels.length; i++) {
        const gap = labels[i].y - labels[i - 1].y;
        if (gap < minGap) {
          const shift = (minGap - gap) / 2;
          labels[i - 1].y -= shift;
          labels[i].y += shift;
        }
      }
      for (const item of labels) {
        item.y = Math.max(pad.top + 8, Math.min(pad.top + plotH - 8, item.y));
      }
    }

    const labelX = pad.left + plotW + 10;
    for (const item of labels) {
      const txt = svgEl('text', {
        class: `echart__end-label echart__end-label--${item.ser.cls}`,
        x: labelX.toFixed(1),
        y: item.y.toFixed(1),
      });
      txt.textContent = item.text;
      svg.appendChild(txt);
    }

    els.chartEl.textContent = '';
    els.chartEl.appendChild(svg);
  }

  function select(idx, { duration } = {}) {
    const clamped = Math.max(0, Math.min(count - 1, idx));
    activeIdx = clamped;
    const s = seasons[activeIdx];
    updateCursor();
    renderReadout();
    onCourtHover(null);
    court.highlight(null);
    const dur = isReducedMotion() ? 0 : (duration ?? 320);
    court.setData(
      { a: s.a, t: s.t, total: s.shots, shortLine: Boolean(s.shortLine) },
      { duration: dur },
    );
  }

  function stop() {
    if (!playing) return;
    playing = false;
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    renderReadout();
  }

  function play() {
    if (count < 2) return;
    stop();
    if (activeIdx >= count - 1) {
      select(0, { duration: 180 });
    }
    playing = true;
    renderReadout();
    timerId = window.setInterval(() => {
      if (activeIdx >= count - 1) {
        stop();
        return;
      }
      select(activeIdx + 1, { duration: STEP_MS - 20 });
    }, STEP_MS);
  }

  function idxFromClientX(clientX) {
    if (!layout) return activeIdx;
    const rect = els.chartEl.getBoundingClientRect();
    const localX = clientX - rect.left;
    const ratio = (localX - layout.pad.left) / layout.plotW;
    return Math.max(0, Math.min(count - 1, Math.round(ratio * (count - 1))));
  }

  els.chartEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    stop();
    dragging = true;
    els.chartEl.setPointerCapture(e.pointerId);
    select(idxFromClientX(e.clientX), { duration: 140 });
  });

  els.chartEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const next = idxFromClientX(e.clientX);
    if (next !== activeIdx) select(next, { duration: 0 });
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    try { els.chartEl.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  };
  els.chartEl.addEventListener('pointerup', endDrag);
  els.chartEl.addEventListener('pointercancel', endDrag);

  els.chartEl.addEventListener('keydown', (e) => {
    let next = null;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = activeIdx - 1;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = activeIdx + 1;
    else if (e.key === 'PageDown') next = activeIdx - 5;
    else if (e.key === 'PageUp') next = activeIdx + 5;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = count - 1;
    else if (e.key === ' ') {
      e.preventDefault();
      if (playing) stop();
      else play();
      return;
    }
    if (next !== null) {
      e.preventDefault();
      stop();
      select(next, { duration: 220 });
    }
  });

  els.playBtnEl.addEventListener('click', () => {
    if (playing) stop();
    else play();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });

  const ro = new ResizeObserver(() => {
    renderSvg();
  });
  ro.observe(els.chartEl);

  renderSvg();
  select(count - 1, { duration: 0 });

  return {
    setTheme(nextTheme, nextColors) {
      court.setTheme(nextTheme, nextColors);
    },
    refreshLocale() {
      if (!court.supported) els.fallbackEl.textContent = tr(COPY.explore.fallback2d);
      renderSvg();
      renderReadout();
    },
    destroy() {
      stop();
      ro.disconnect();
      court.destroy();
    },
  };
}
