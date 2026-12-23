// Section 2: Four-zone SVG line chart with direct right-end labels and hover/keyboard read-out.
import { fmtPct, tr } from './i18n.js';
import { COPY } from './content.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function getZoneShare(season, key) {
  if (!season.shots) return 0;
  if (season.groups && typeof season.groups[key] === 'number') {
    return season.groups[key] / season.shots;
  }
  if (key === 'three') return season.pct3;
  return (season.zones?.[key]?.a || 0) / season.shots;
}

const SERIES = [
  { key: 'paint', cls: 'paint' },
  { key: 'rim', cls: 'rim' },
  { key: 'mid', cls: 'mid' },
  { key: 'three', cls: 'three' },
];

export function createZonesChart({ seasons, stageEl, readoutEl }) {
  const count = seasons.length;
  let activeIdx = count - 1;
  let dragging = false;

  stageEl.setAttribute('aria-valuemax', String(Math.max(0, count - 1)));

  // Compute y-axis ceiling cleanly to next 10% step (min 50%)
  let maxVal = 0.45;
  for (const s of seasons) {
    for (const ser of SERIES) {
      const v = getZoneShare(s, ser.key);
      if (v > maxVal) maxVal = v;
    }
  }
  const yMax = Math.ceil(maxVal * 10) / 10;

  let cursorLine = null;
  let dotEls = {};
  let layout = null;

  function renderReadout() {
    const s = seasons[activeIdx];
    readoutEl.textContent = '';

    const seasonSpan = document.createElement('span');
    seasonSpan.className = 'zchart__readout-season';
    seasonSpan.textContent = s.id;
    readoutEl.appendChild(seasonSpan);

    // Order in read-out: 3 points, Mid-range, At the rim, Short paint
    const order = ['three', 'mid', 'rim', 'paint'];
    const ariaParts = [s.id];

    for (const key of order) {
      const val = fmtPct(getZoneShare(s, key), 1);
      const label = tr(COPY.zones.series[key]);
      ariaParts.push(`${label} ${val}`);

      const item = document.createElement('span');
      item.className = `zchart__readout-item zchart__readout-item--${key}`;

      const nameEl = document.createElement('span');
      nameEl.textContent = label;
      const valEl = document.createElement('span');
      valEl.className = 'zchart__readout-val';
      valEl.textContent = val;

      item.append(nameEl, valEl);
      readoutEl.appendChild(item);
    }

    stageEl.setAttribute('aria-valuenow', String(activeIdx));
    stageEl.setAttribute('aria-valuetext', ariaParts.join(', '));
    stageEl.setAttribute('aria-label', tr(COPY.zones.chartLabel));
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
      dot.setAttribute('cy', layout.yFor(getZoneShare(s, ser.key)).toFixed(1));
    }
  }

  function renderSvg() {
    const width = Math.max(300, Math.round(stageEl.clientWidth || 720));
    const compact = width < 520;
    const height = compact ? 256 : 336;
    const pad = {
      top: 14,
      right: compact ? 84 : 112,
      bottom: 28,
      left: compact ? 38 : 44,
    };
    const plotW = Math.max(120, width - pad.left - pad.right);
    const plotH = height - pad.top - pad.bottom;

    const xFor = (i) => pad.left + (count > 1 ? (i / (count - 1)) * plotW : 0);
    const yFor = (v) => pad.top + (1 - v / yMax) * plotH;
    layout = { width, height, pad, plotW, plotH, xFor, yFor };

    const svg = svgEl('svg', {
      class: 'zchart__svg',
      viewBox: `0 0 ${width} ${height}`,
      width,
      height,
      'aria-hidden': 'true',
    });

    // Horizontal grid & y-axis labels
    const steps = Math.round(yMax * 10);
    for (let k = 0; k <= steps; k++) {
      const val = k / 10;
      const y = yFor(val);
      svg.appendChild(svgEl('line', {
        class: k === 0 ? 'zchart__axis-line' : 'zchart__grid',
        x1: pad.left,
        x2: pad.left + plotW,
        y1: y.toFixed(1),
        y2: y.toFixed(1),
      }));

      const label = svgEl('text', {
        class: 'zchart__tick',
        x: pad.left - 8,
        y: (y + 3.5).toFixed(1),
        'text-anchor': 'end',
      });
      label.textContent = fmtPct(val, 0);
      svg.appendChild(label);
    }

    // X-axis season ticks
    const tickIndices = compact
      ? [0, Math.round((count - 1) * 0.5), count - 1]
      : [0, Math.round((count - 1) * 0.33), Math.round((count - 1) * 0.67), count - 1];
    const uniqueTicks = [...new Set(tickIndices)];
    uniqueTicks.forEach((idx, pos) => {
      const x = xFor(idx);
      const anchor = pos === 0 ? 'start' : pos === uniqueTicks.length - 1 ? 'end' : 'middle';
      const txt = svgEl('text', {
        class: 'zchart__tick',
        x: x.toFixed(1),
        y: height - 6,
        'text-anchor': anchor,
      });
      txt.textContent = seasons[idx].id;
      svg.appendChild(txt);
    });

    // Vertical cursor hairline
    cursorLine = svgEl('line', {
      class: 'zchart__cursor',
      x1: xFor(activeIdx).toFixed(1),
      x2: xFor(activeIdx).toFixed(1),
      y1: pad.top,
      y2: pad.top + plotH,
    });
    svg.appendChild(cursorLine);

    // Polylines for each of the 4 zone groups
    for (const ser of SERIES) {
      const d = seasons.map((s, i) => {
        const cmd = i === 0 ? 'M' : 'L';
        return `${cmd}${xFor(i).toFixed(1)},${yFor(getZoneShare(s, ser.key)).toFixed(1)}`;
      }).join(' ');
      svg.appendChild(svgEl('path', {
        class: `zchart__line zchart__line--${ser.cls}`,
        d,
      }));
    }

    // Active season dots
    dotEls = {};
    for (const ser of SERIES) {
      const dot = svgEl('circle', {
        class: `zchart__dot--${ser.cls}`,
        r: ser.key === 'three' ? 4 : 3.2,
        cx: xFor(activeIdx).toFixed(1),
        cy: yFor(getZoneShare(seasons[activeIdx], ser.key)).toFixed(1),
      });
      dotEls[ser.key] = dot;
      svg.appendChild(dot);
    }

    // Direct right-end labels with simple collision avoidance
    const lastSeason = seasons[count - 1];
    const labels = SERIES.map((ser) => ({
      ser,
      y: yFor(getZoneShare(lastSeason, ser.key)),
      text: tr(COPY.zones.series[ser.key]),
    })).sort((a, b) => a.y - b.y);

    const minGap = compact ? 15 : 17;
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
        item.y = Math.max(pad.top + 6, Math.min(pad.top + plotH - 6, item.y));
      }
    }

    const labelX = pad.left + plotW + 10;
    for (const item of labels) {
      const txt = svgEl('text', {
        class: `zchart__end-label zchart__end-label--${item.ser.cls}`,
        x: labelX.toFixed(1),
        y: item.y.toFixed(1),
      });
      txt.textContent = item.text;
      svg.appendChild(txt);
    }

    stageEl.textContent = '';
    stageEl.appendChild(svg);
  }

  function select(idx) {
    const clamped = Math.max(0, Math.min(count - 1, idx));
    if (clamped === activeIdx) return;
    activeIdx = clamped;
    updateCursor();
    renderReadout();
  }

  function idxFromClientX(clientX) {
    if (!layout) return activeIdx;
    const rect = stageEl.getBoundingClientRect();
    const localX = clientX - rect.left;
    const ratio = (localX - layout.pad.left) / layout.plotW;
    return Math.max(0, Math.min(count - 1, Math.round(ratio * (count - 1))));
  }

  stageEl.addEventListener('pointerdown', (e) => {
    dragging = true;
    select(idxFromClientX(e.clientX));
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || dragging) {
      select(idxFromClientX(e.clientX));
    }
  });

  window.addEventListener('pointerup', () => { dragging = false; });

  stageEl.addEventListener('keydown', (e) => {
    let next = null;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = activeIdx - 1;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = activeIdx + 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = count - 1;
    if (next !== null) {
      e.preventDefault();
      select(next);
    }
  });

  const ro = new ResizeObserver(() => {
    renderSvg();
  });
  ro.observe(stageEl);

  renderSvg();
  renderReadout();

  return {
    refreshLocale: () => {
      renderSvg();
      renderReadout();
    },
    destroy: () => ro.disconnect(),
  };
}
