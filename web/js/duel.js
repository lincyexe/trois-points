// Section 3: Head-to-head player comparison with two independent courts on the same scale.
import { createCourt } from './court/index.js';
import { fmtPct, fmtInt, fmtDist, fmtSeasonRange, isReducedMotion, tr } from './i18n.js';
import { COPY } from './content.js';

function unpackSparse(cellsCount, sparse) {
  const a = new Uint32Array(cellsCount);
  const m = new Uint32Array(cellsCount);
  const t = new Uint32Array(cellsCount);
  if (Array.isArray(sparse)) {
    for (let i = 0; i < sparse.length; i++) {
      const entry = sparse[i];
      const idx = entry[0];
      if (idx >= 0 && idx < cellsCount) {
        a[idx] = entry[1];
        m[idx] = entry[2];
        t[idx] = entry[3];
      }
    }
  }
  return { a, m, t };
}

function findPlayerIndex(players, query, fallback) {
  const lower = query.toLowerCase();
  const exact = players.findIndex((p) => p.name.toLowerCase() === lower);
  if (exact >= 0) return exact;
  const partial = players.findIndex((p) => p.name.toLowerCase().includes(lower));
  if (partial >= 0) return partial;
  return Math.min(fallback, Math.max(0, players.length - 1));
}

export function createDuel({
  cells,
  radius,
  players,
  theme,
  colors,
  onCourtHover,
  els,
}) {
  if (!players || !players.length) {
    return { setTheme() {}, refreshLocale() {}, resize() {}, destroy() {} };
  }

  const sides = [
    {
      selectEl: els.selectLeft,
      rangeEl: els.rangeLeft,
      noteEl: els.noteLeft,
      canvasEl: els.canvasLeft,
      statsEl: els.statsLeft,
      defaultIdx: findPlayerIndex(players, 'Michael Jordan', 0),
      selectLabel: COPY.duel.selectLeft,
      court: null,
      playerIdx: 0,
      unpacked: null,
    },
    {
      selectEl: els.selectRight,
      rangeEl: els.rangeRight,
      noteEl: els.noteRight,
      canvasEl: els.canvasRight,
      statsEl: els.statsRight,
      defaultIdx: findPlayerIndex(players, 'Stephen Curry', 1),
      selectLabel: COPY.duel.selectRight,
      court: null,
      playerIdx: 0,
      unpacked: null,
    },
  ];

  // Ensure two distinct defaults when possible
  if (players.length > 1 && sides[0].defaultIdx === sides[1].defaultIdx) {
    sides[1].defaultIdx = (sides[0].defaultIdx + 1) % players.length;
  }

// Players in the dataset whose NBA career started before 1996-97 (when shot tracking begins).
const PRE_1996_PLAYERS = new Set(['Michael Jordan', "Shaquille O'Neal"]);

function renderSideText(side, players) {
  const p = players[side.playerIdx];
  side.selectEl.setAttribute('aria-label', tr(side.selectLabel));
  side.canvasEl.setAttribute('aria-label', `${tr(COPY.duel.canvasLabel)} ${p.name}`);

  const sep = tr({ fr: '\u00A0: ', en: ': ' });
  side.rangeEl.textContent = `${tr(COPY.duel.seasonsLabel)}${sep}${fmtSeasonRange(p.from, p.to)}`;
  const hasMissingEarlier = p.from === '1996-97' && PRE_1996_PLAYERS.has(p.name);
  side.noteEl.hidden = !hasMissingEarlier;
  if (hasMissingEarlier) {
    side.noteEl.textContent = tr(COPY.duel.missingEarlier);
  }

  const rows = [
    { key: 'pct3', val: fmtPct(p.pct3, 1), isThree: true },
    { key: 'avgDist', val: fmtDist(p.avgDist, 1), isThree: false },
    { key: 'fg', val: fmtPct(p.fg, 1), isThree: false },
    { key: 'shots', val: fmtInt(p.shots), isThree: false },
  ];

  side.statsEl.textContent = '';
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = 'duel__stat-row';

    const dt = document.createElement('dt');
    dt.className = 'duel__stat-label';
    dt.textContent = tr(COPY.duel.stats[r.key]);

    const dd = document.createElement('dd');
    dd.className = r.isThree ? 'duel__stat-val duel__stat-val--three' : 'duel__stat-val';
    dd.textContent = r.val;

    row.append(dt, dd);
    side.statsEl.appendChild(row);
  }
}

  function applyPlayer(side, idx, { instant = false } = {}) {
    side.playerIdx = idx;
    const p = players[idx];
    const unpacked = unpackSparse(cells.length, p.c);
    side.unpacked = unpacked;
    renderSideText(side, players);

    if (side.court) {
      const duration = instant || isReducedMotion() ? 0 : 480;
      side.court.setData(
        { a: unpacked.a, t: unpacked.t, total: p.shots, shortLine: false },
        { duration },
      );
    }
  }

  for (const side of sides) {
    side.selectEl.textContent = '';
    players.forEach((p, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = p.name;
      side.selectEl.appendChild(opt);
    });
    side.selectEl.value = String(side.defaultIdx);

    side.court = createCourt(side.canvasEl, {
      cells,
      radius,
      theme,
      colors,
      interactive: true,
      onHover: (hit) => {
        if (!hit || !side.unpacked) {
          side.court.highlight(null);
          onCourtHover(null);
          return;
        }
        const p = players[side.playerIdx];
        const attempts = side.unpacked.a[hit.index] || 0;
        if (attempts <= 0) {
          side.court.highlight(null);
          onCourtHover(null);
          return;
        }
        side.court.highlight(hit.index);
        onCourtHover({
          index: hit.index,
          clientX: hit.clientX,
          clientY: hit.clientY,
          a: side.unpacked.a,
          m: side.unpacked.m,
          t: side.unpacked.t,
          total: p.shots,
        });
      },
    });
    side.court.setInsets({ top: 8, right: 8, bottom: 8, left: 8 });

    applyPlayer(side, side.defaultIdx, { instant: true });

    side.selectEl.addEventListener('change', () => {
      const nextIdx = Number(side.selectEl.value);
      if (Number.isInteger(nextIdx) && nextIdx >= 0 && nextIdx < players.length) {
        applyPlayer(side, nextIdx);
      }
    });
  }

  return {
    setTheme(nextTheme, nextColors) {
      for (const side of sides) {
        side.court?.setTheme(nextTheme, nextColors);
      }
    },
    refreshLocale() {
      for (const side of sides) {
        renderSideText(side, players);
      }
    },
    resize() {
      for (const side of sides) {
        side.court?.resize();
      }
    },
    destroy() {
      for (const side of sides) {
        side.court?.destroy();
      }
    },
  };
}
