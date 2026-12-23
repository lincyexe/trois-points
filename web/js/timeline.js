// Signature 30-bar timeline scrubber: each bar's height is that season's 3-point share.
import { fmtPct, isReducedMotion } from './i18n.js';
import { COPY, formatSliderValueText } from './content.js';
import { tr } from './i18n.js';

const STEP_MS = 230;

export function createTimeline({
  seasons,
  scrubberEl,
  ticksEl,
  hoverTipEl,
  playBtnEl,
  onSelect,
}) {
  const count = seasons.length;
  const maxPct = Math.max(...seasons.map((s) => s.pct3), 0.01);

  let currentIndex = count - 1;
  let hoverIndex = -1;
  let playing = false;
  let timerId = null;
  let dragging = false;

  scrubberEl.style.setProperty('--bar-count', String(count));
  scrubberEl.setAttribute('aria-valuemax', String(Math.max(0, count - 1)));

  // Build 30 bar columns
  const barEls = seasons.map((season, i) => {
    const col = document.createElement('span');
    col.className = 'timeline__bar';
    col.dataset.index = String(i);
    if (season.shortLine) col.dataset.shortline = 'true';

    const fill = document.createElement('span');
    fill.className = 'timeline__bar-fill';
    // Honest 0-based scale proportional to pct3
    const heightPct = (season.pct3 / maxPct) * 100;
    fill.style.setProperty('--h', `${heightPct.toFixed(2)}%`);

    col.appendChild(fill);
    scrubberEl.appendChild(col);
    return col;
  });

  // Build clean x-axis season ticks
  function renderTicks() {
    ticksEl.textContent = '';
    if (!count) return;
    const indices = [
      0,
      Math.round((count - 1) * 0.33),
      Math.round((count - 1) * 0.67),
      count - 1,
    ];
    const unique = [...new Set(indices)];
    unique.forEach((idx, pos) => {
      const span = document.createElement('span');
      span.textContent = seasons[idx].id;
      if (pos > 0 && pos < unique.length - 1) {
        span.className = 'timeline__tick--mid';
      }
      ticksEl.appendChild(span);
    });
  }
  renderTicks();

  function updateAria() {
    const s = seasons[currentIndex];
    scrubberEl.setAttribute('aria-valuenow', String(currentIndex));
    scrubberEl.setAttribute('aria-valuetext', formatSliderValueText(s));
    scrubberEl.setAttribute('aria-label', tr(COPY.stage.sliderLabel));
    playBtnEl.setAttribute('aria-pressed', playing ? 'true' : 'false');
    playBtnEl.setAttribute('aria-label', tr(playing ? COPY.stage.pause : COPY.stage.play));
  }

  function setHover(idx) {
    if (hoverIndex === idx) return;
    if (hoverIndex >= 0 && barEls[hoverIndex]) {
      barEls[hoverIndex].removeAttribute('data-hover');
    }
    hoverIndex = idx;
    if (hoverIndex >= 0 && barEls[hoverIndex]) {
      barEls[hoverIndex].setAttribute('data-hover', 'true');
      const s = seasons[hoverIndex];
      const suffix = s.shortLine ? ` (${tr(COPY.stage.shortLineBadge)})` : '';
      hoverTipEl.textContent = `${s.id} · ${fmtPct(s.pct3, 1)}${suffix}`;
      const pctX = ((hoverIndex + 0.5) / count) * 100;
      const clampedX = Math.max(10, Math.min(90, pctX));
      hoverTipEl.style.setProperty('--tip-x', `${clampedX.toFixed(2)}%`);
      hoverTipEl.hidden = false;
    } else {
      hoverTipEl.hidden = true;
    }
  }

  function select(idx, { duration } = {}) {
    const clamped = Math.max(0, Math.min(count - 1, idx));
    const prev = currentIndex;
    currentIndex = clamped;

    if (barEls[prev]) barEls[prev].removeAttribute('data-active');
    if (barEls[currentIndex]) barEls[currentIndex].setAttribute('data-active', 'true');

    updateAria();
    onSelect(currentIndex, { duration });
  }

  function stop() {
    if (!playing) return;
    playing = false;
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    updateAria();
  }

  function play({ fromIndex } = {}) {
    if (count < 2) return;
    stop();
    if (typeof fromIndex === 'number') {
      select(fromIndex, { duration: 0 });
    } else if (currentIndex >= count - 1) {
      select(0, { duration: 220 });
    }
    playing = true;
    updateAria();
    timerId = window.setInterval(() => {
      if (currentIndex >= count - 1) {
        stop();
        return;
      }
      select(currentIndex + 1, { duration: STEP_MS - 20 });
    }, STEP_MS);
  }

  function indexFromClientX(clientX) {
    const rect = scrubberEl.getBoundingClientRect();
    if (rect.width <= 0) return currentIndex;
    const ratio = (clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(count - 1, Math.floor(ratio * count)));
  }

  scrubberEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    stop();
    dragging = true;
    scrubberEl.setPointerCapture(e.pointerId);
    const idx = indexFromClientX(e.clientX);
    setHover(idx);
    select(idx, { duration: 180 });
  });

  scrubberEl.addEventListener('pointermove', (e) => {
    const idx = indexFromClientX(e.clientX);
    if (dragging) {
      setHover(idx);
      if (idx !== currentIndex) {
        select(idx, { duration: 110 });
      }
    } else if (e.pointerType === 'mouse') {
      setHover(idx);
    }
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    try { scrubberEl.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    if (e.pointerType !== 'mouse') setHover(-1);
  };
  scrubberEl.addEventListener('pointerup', endDrag);
  scrubberEl.addEventListener('pointercancel', endDrag);
  scrubberEl.addEventListener('pointerleave', () => {
    if (!dragging) setHover(-1);
  });

  scrubberEl.addEventListener('keydown', (e) => {
    let next = null;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = currentIndex - 1;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = currentIndex + 1;
    else if (e.key === 'PageDown') next = currentIndex - 5;
    else if (e.key === 'PageUp') next = currentIndex + 5;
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
      select(next, { duration: 240 });
    }
  });

  playBtnEl.addEventListener('click', () => {
    if (playing) stop();
    else play();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });

  // Initial state: reduced motion -> latest season directly; else 1997-98 -> play once to latest.
  const idx1997 = seasons.findIndex((s) => s.id === '1997-98');
  const startIdx = idx1997 >= 0 ? idx1997 : 0;

  if (isReducedMotion()) {
    select(count - 1, { duration: 0 });
  } else {
    play({ fromIndex: startIdx });
  }

  return {
    getIndex: () => currentIndex,
    select,
    play,
    stop,
    refreshLocale: () => {
      updateAria();
      if (hoverIndex >= 0) {
        const s = seasons[hoverIndex];
        const suffix = s.shortLine ? ` (${tr(COPY.stage.shortLineBadge)})` : '';
        hoverTipEl.textContent = `${s.id} · ${fmtPct(s.pct3, 1)}${suffix}`;
      }
    },
  };
}
