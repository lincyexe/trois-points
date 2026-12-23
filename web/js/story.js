// Section 1: Guided sticky-court story with native scroll scrubbing & projected court labels.
import { createCourt } from './court/index.js';
import { fmtPct, isReducedMotion, tr } from './i18n.js';
import { COPY, buildWhyBody, computeWhyStats } from './content.js';
import { createMixBar } from './mixbar.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function createStory({
  seasonsData,
  theme,
  colors,
  els,
}) {
  const { cells, close, seasons } = seasonsData;
  const radius = seasonsData.meta?.grid?.radius ?? 1.3856;
  const lastIdx = seasons.length - 1;
  const idx1997 = Math.max(0, seasons.findIndex((s) => s.id === '1997-98'));
  const hoopCellIdx = cells.reduce((best, [x, y], i) => {
    const d = Math.hypot(x, y);
    return d < best.d ? { i, d } : best;
  }, { i: 0, d: Infinity }).i;

  // Les pourcentages sont déjà écrits sur le terrain : la barre reste sans texte.
  const mixbar = createMixBar(els.mixbarEl, { labels: false });
  const stepEls = [...els.stepsEl.querySelectorAll('[data-step]')];

  let activeStep = null;
  let activeSeasonIdx = lastIdx;
  let activeColumns = 1;
  let activeFocus = null;
  let activeLabelMode = 'none'; // 'none' | 'open' | 'rule' | 'groups' | 'why'
  let rafScroll = 0;

  // Pool of label DOM nodes & SVG leader lines (rebuilt cleanly on mode change)
  const labelSpecs = {
    hoop: { pos: [0, 0, 0.3], slot: 'top', cls: '' },
    arc: { pos: [0, 23.75, 0], slot: 'below', cls: '' },
    close: { pos: [0, 0.8, 5.2], slot: 'top', cls: 'close' },
    mid: { pos: [-10.5, 9, 2.2], slot: 'left', cls: 'mid' },
    three: { pos: [18.2, 15.8, 2.2], slot: 'right', cls: 'three' },
  };

  let mountedLabels = [];

  function mountLabels(keys) {
    els.labelsEl.textContent = '';
    els.leadersEl.textContent = '';
    mountedLabels = keys.map((key) => {
      const spec = labelSpecs[key];
      const div = document.createElement('div');
      div.className = spec.cls ? `court-label court-label--${spec.cls}` : 'court-label';
      els.labelsEl.appendChild(div);

      const line = svgEl('line', {
        class: spec.cls ? `story__leader-line story__leader-line--${spec.cls}` : 'story__leader-line',
      });
      const dot = svgEl('circle', {
        class: spec.cls ? `story__leader-dot story__leader-dot--${spec.cls}` : 'story__leader-dot',
        r: 3,
      });
      els.leadersEl.append(line, dot);

      return { key, spec, el: div, line, dot };
    });
    updateLabelTexts();
  }

  function updateLabelTexts() {
    const s = seasons[activeSeasonIdx];
    const g = s?.groups;
    const total = s?.shots || 1;

    for (const item of mountedLabels) {
      if (item.key === 'hoop') {
        item.el.textContent = tr(COPY.story.rule.labelHoop);
      } else if (item.key === 'arc') {
        item.el.textContent = tr(COPY.story.rule.labelArc);
      } else if (g && g[item.key]) {
        const name = document.createElement('span');
        name.className = 'court-label__name';
        name.textContent = tr(COPY.groups[item.key]);
        item.el.replaceChildren(name);
        // L'étape « pourquoi » parle de points, pas de parts : on n'y garde que les noms.
        if (activeLabelMode !== 'why') {
          const pct = document.createElement('span');
          pct.className = 'court-label__pct';
          pct.textContent = fmtPct(g[item.key].a / total, 0);
          item.el.prepend(pct);
        }
      }
    }
  }

  let currentInsets = { top: 52, right: 155, bottom: 28, left: 155 };

  function layoutLabels() {
    if (!mountedLabels.length || !court || typeof court.project !== 'function') return;

    const w = els.canvasWrapEl.clientWidth;
    const h = els.canvasWrapEl.clientHeight;
    if (w < 40 || h < 40) return;

    els.leadersEl.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const compact = w < 540;
    const padX = compact ? 6 : 8;
    const padTop = compact ? 4 : 10;
    const padBot = compact ? 6 : 12;

    const placed = [];

    const s = seasons[activeSeasonIdx];
    const rimShare = s && s.shots > 0 ? Math.sqrt((s.a?.[hoopCellIdx] || 0) / s.shots) : 0.18;
    // Match court HEIGHT = 84 ft so the leader touches the exact top cap of the rim column.
    const rimTopZ = Math.max(4, 84 * rimShare * activeColumns);

    for (const item of mountedLabels) {
      const [wx, wy, baseZ] = item.spec.pos;
      const wz = item.key === 'close' ? rimTopZ : baseZ;
      const pt = court.project(wx, wy, wz);
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
        item.el.hidden = true;
        item.line.setAttribute('opacity', '0');
        item.dot.setAttribute('opacity', '0');
        continue;
      }

      item.el.hidden = false;
      item.line.setAttribute('opacity', '1');
      item.dot.setAttribute('opacity', '1');

      const lw = item.el.offsetWidth || 120;
      const lh = item.el.offsetHeight || 22;

      let lx = pt.x - lw / 2;
      let ly = pt.y - lh / 2;
      let attach = item.spec.slot; // 'top' | 'left' | 'right' | 'bottom'

      if (item.spec.slot === 'top') {
        // Short, crisp leader line directly above the hoop / rim top cap
        lx = pt.x - lw / 2;
        // Le panier : étiquette au-dessus de la ligne de fond. Les colonnes : assez haut pour ne pas toucher leur sommet.
        const top = item.key === 'hoop' || !court.supported ? court.project(0, -7, 0).y - 6 : pt.y - (compact ? 18 : 40);
        ly = Math.max(padTop, top - lh);
        attach = 'top';
      } else if (item.spec.slot === 'below') {
        ly = pt.y + (compact ? 14 : 24);
        attach = 'bottom';
      } else if (item.spec.slot === 'left') {
        if (compact) {
          // On phone, sit cleanly in the open bottom-left whitespace below the court
          lx = padX;
          ly = h - lh - padBot;
          attach = 'bottom';
        } else {
          // On desktop, sit cleanly in the dedicated left inset outside the sideline
          lx = Math.max(padX, currentInsets.left - lw - 12);
          ly = clamp(pt.y - lh / 2, padTop + 36, h - lh - padBot);
          attach = 'left';
        }
      } else if (item.spec.slot === 'right') {
        if (compact) {
          // On phone, sit cleanly in the open bottom-right whitespace below the court
          lx = w - lw - padX;
          ly = h - lh - padBot;
          attach = 'bottom';
        } else {
          // On desktop, sit cleanly in the dedicated right inset outside the 3-point arc
          lx = Math.min(w - lw - padX, w - currentInsets.right + 12);
          ly = clamp(pt.y - lh / 2, padTop + 36, h - lh - padBot);
          attach = 'right';
        }
      }

      lx = clamp(lx, padX, Math.max(padX, w - lw - padX));
      ly = clamp(ly, padTop, Math.max(padTop, h - lh - padBot));

      placed.push({ item, pt, lx, ly, lw, lh, attach });
    }

    // Simple pairwise overlap separation
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i];
          const b = placed[j];
          const overlapX = a.lx < b.lx + b.lw + 8 && a.lx + a.lw + 8 > b.lx;
          const overlapY = a.ly < b.ly + b.lh + 6 && a.ly + a.lh + 6 > b.ly;
          if (overlapX && overlapY) {
            const topOne = a.ly <= b.ly ? a : b;
            const botOne = a.ly <= b.ly ? b : a;
            const needed = (topOne.ly + topOne.lh + 8) - botOne.ly;
            botOne.ly = clamp(botOne.ly + needed, padTop, Math.max(padTop, h - botOne.lh - padBot));
          }
        }
      }
    }

    for (const p of placed) {
      p.item.el.style.setProperty('--lx', `${Math.round(p.lx)}px`);
      p.item.el.style.setProperty('--ly', `${Math.round(p.ly)}px`);

      const cx = p.lx + p.lw / 2;
      const cy = p.ly + p.lh / 2;
      let tx = cx;
      let ty = cy;

      if (p.attach === 'top') {
        tx = clamp(p.pt.x, p.lx + 10, p.lx + p.lw - 10);
        ty = p.ly + p.lh + 2;
      } else if (p.attach === 'bottom') {
        tx = clamp(p.pt.x, p.lx + 14, p.lx + p.lw - 14);
        ty = p.ly - 2;
      } else if (p.attach === 'left') {
        tx = p.lx + p.lw + 2;
        ty = cy;
      } else if (p.attach === 'right') {
        tx = p.lx - 2;
        ty = cy;
      }

      p.item.line.setAttribute('x1', p.pt.x.toFixed(1));
      p.item.line.setAttribute('y1', p.pt.y.toFixed(1));
      p.item.line.setAttribute('x2', tx.toFixed(1));
      p.item.line.setAttribute('y2', ty.toFixed(1));
      p.item.dot.setAttribute('cx', p.pt.x.toFixed(1));
      p.item.dot.setAttribute('cy', p.pt.y.toFixed(1));
    }
  }

  const court = createCourt(els.canvasEl, {
    cells,
    close,
    radius,
    theme,
    colors,
    interactive: false,
    onFrame: layoutLabels,
  });

  function updateInsets() {
    const w = els.canvasWrapEl.clientWidth;
    const compact = w < 540;
    // Desktop: open side margins so left/right labels sit completely outside the columns.
    // Phone: open top & bottom margins so labels sit cleanly above & below the court.
    const side = compact ? 10 : 124;
    currentInsets = {
      top: compact ? 40 : 76,
      right: side,
      bottom: compact ? 62 : 24,
      left: side,
    };
    court.setInsets(currentInsets);
  }
  updateInsets();

  // Populate Why section dynamic prose & comparison bars from latest season
  function renderWhy() {
    const latest = seasons[lastIdx];
    els.whyBodyEl.textContent = buildWhyBody(latest);
    const { midPts, threePts } = computeWhyStats(latest);
    const maxPts = Math.max(midPts, threePts, 1);
    els.whyMidValEl.textContent = String(midPts);
    els.whyThreeValEl.textContent = String(threePts);
    els.whyMidFillEl.style.setProperty('--w', `${((midPts / maxPts) * 100).toFixed(1)}%`);
    els.whyThreeFillEl.style.setProperty('--w', `${((threePts / maxPts) * 100).toFixed(1)}%`);
  }
  renderWhy();

  function applyState({
    step,
    seasonIdx,
    columns,
    focus,
    labelMode,
    showBar,
    scrubbing = false,
  }) {
    const reduced = isReducedMotion();
    const dur = reduced || scrubbing ? 0 : 620;

    if (seasonIdx !== activeSeasonIdx || activeStep === null) {
      activeSeasonIdx = seasonIdx;
      const s = seasons[seasonIdx];
      court.setData(
        { a: s.a, t: s.t, total: s.shots, shortLine: Boolean(s.shortLine) },
        { duration: dur },
      );
      mixbar.update(s.groups, s.shots);
      els.shiftSeasonEl.textContent = s.id;
    }

    if (columns !== activeColumns || activeStep === null) {
      activeColumns = columns;
      if (typeof court.setColumns === 'function') {
        court.setColumns(columns, { duration: reduced ? 0 : 280 });
      }
    }

    const focusKey = focus ? focus.join(',') : '';
    const prevFocusKey = activeFocus ? activeFocus.join(',') : '';
    if (focusKey !== prevFocusKey || activeStep === null) {
      activeFocus = focus;
      if (typeof court.setFocus === 'function') {
        court.setFocus(focus);
      }
    }

    els.barSlotEl.setAttribute('data-visible', showBar ? 'true' : 'false');

    if (labelMode !== activeLabelMode) {
      activeLabelMode = labelMode;
      if (labelMode === 'rule') mountLabels(['hoop', 'arc']);
      else if (labelMode === 'groups') mountLabels(['close', 'mid', 'three']);
      else if (labelMode === 'open') mountLabels(['three']);
      else if (labelMode === 'why') mountLabels(['mid', 'three']);
      else mountLabels([]);
    } else if (mountedLabels.length) {
      updateLabelTexts();
    }

    activeStep = step;
    layoutLabels();
  }

  function evaluateScroll() {
    rafScroll = 0;
    const vh = window.innerHeight || 800;
    const isMobile = window.innerWidth < 900;
    const visualBottom = isMobile ? els.visualEl.getBoundingClientRect().bottom : 0;
    const readY = isMobile
      ? visualBottom + (vh - visualBottom) * 0.34
      : vh * 0.45;

    // Pick the active step containing readY (or closest passed step)
    let chosen = stepEls[0];
    for (const el of stepEls) {
      const r = el.getBoundingClientRect();
      if (r.top <= readY) {
        chosen = el;
      }
    }

    const stepName = chosen.dataset.step;

    if (stepName === 'open') {
      applyState({
        step: 'open',
        seasonIdx: lastIdx,
        columns: 1,
        focus: null,
        labelMode: 'open',
        showBar: false,
      });
    } else if (stepName === 'rule') {
      applyState({
        step: 'rule',
        seasonIdx: lastIdx,
        columns: 0,
        focus: null,
        labelMode: 'rule',
        showBar: false,
      });
    } else if (stepName === 'baseline') {
      applyState({
        step: 'baseline',
        seasonIdx: idx1997,
        columns: 1,
        focus: null,
        labelMode: 'groups',
        showBar: true,
      });
    } else if (stepName === 'shift') {
      const r = chosen.getBoundingClientRect();
      const stickySpan = isMobile ? vh * 0.45 : vh * 0.65;
      const travel = Math.max(1, r.height - stickySpan);
      const progress = clamp((readY - r.top) / travel, 0, 1);
      const scrubIdx = idx1997 + Math.round(progress * (lastIdx - idx1997));

      applyState({
        step: 'shift',
        seasonIdx: scrubIdx,
        columns: 1,
        focus: null,
        labelMode: 'groups',
        showBar: true,
        scrubbing: activeStep === 'shift',
      });
    } else if (stepName === 'why') {
      applyState({
        step: 'why',
        seasonIdx: lastIdx,
        columns: 1,
        focus: ['mid', 'three'],
        labelMode: 'why',
        showBar: false,
      });
    }
  }

  function scheduleScroll() {
    if (!rafScroll) rafScroll = requestAnimationFrame(evaluateScroll);
  }

  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('resize', () => {
    updateInsets();
    scheduleScroll();
  }, { passive: true });

  const ro = new ResizeObserver(() => {
    updateInsets();
    layoutLabels();
  });
  ro.observe(els.canvasWrapEl);

  // Initial state
  mixbar.update(seasons[idx1997].groups, seasons[idx1997].shots);
  evaluateScroll();

  return {
    setTheme(nextTheme, nextColors) {
      court.setTheme(nextTheme, nextColors);
    },
    refreshLocale() {
      renderWhy();
      mixbar.refreshLocale();
      updateLabelTexts();
      layoutLabels();
    },
    destroy() {
      if (rafScroll) cancelAnimationFrame(rafScroll);
      window.removeEventListener('scroll', scheduleScroll);
      ro.disconnect();
      court.destroy();
    },
  };
}
