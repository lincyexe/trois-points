// Shared thick 3-part horizontal bar: serves as both legend and measure in Story and Duel.
import { fmtPct, tr } from './i18n.js';
import { COPY } from './content.js';

const KEYS = ['close', 'mid', 'three'];

export function createMixBar(containerEl, { digits = 0, labels = true } = {}) {
  containerEl.textContent = '';
  containerEl.classList.add('mixbar');

  const labelsRow = document.createElement('div');
  labelsRow.className = 'mixbar__labels';

  const track = document.createElement('div');
  track.className = 'mixbar__track';
  track.setAttribute('aria-hidden', 'true');

  const items = {};
  const segs = {};

  for (const key of KEYS) {
    const item = document.createElement('div');
    item.className = `mixbar__item mixbar__item--${key}`;

    const swatch = document.createElement('span');
    swatch.className = `mixbar__swatch mixbar__swatch--${key}`;
    swatch.setAttribute('aria-hidden', 'true');

    const name = document.createElement('span');
    name.className = 'mixbar__name';

    const pct = document.createElement('span');
    pct.className = 'mixbar__pct tnum';

    item.append(swatch, name, pct);
    labelsRow.appendChild(item);
    items[key] = { name, pct };

    const seg = document.createElement('span');
    seg.className = `mixbar__seg mixbar__seg--${key}`;
    track.appendChild(seg);
    segs[key] = seg;
  }

  if (labels) containerEl.append(labelsRow);
  containerEl.append(track);

  let lastGroups = null;
  let lastTotal = 0;

  function render() {
    for (const key of KEYS) {
      items[key].name.textContent = tr(COPY.groups[key]);
    }
    if (!lastGroups || !lastTotal) return;

    // Whole percentages that cleanly match the shares
    const shares = {
      close: (lastGroups.close?.a || 0) / lastTotal,
      mid: (lastGroups.mid?.a || 0) / lastTotal,
      three: (lastGroups.three?.a || 0) / lastTotal,
    };

    for (const key of KEYS) {
      items[key].pct.textContent = fmtPct(shares[key], digits);
      segs[key].style.setProperty('--w', `${(shares[key] * 100).toFixed(2)}%`);
    }
  }

  return {
    update(groups, total) {
      lastGroups = groups;
      lastTotal = total;
      render();
    },
    refreshLocale: render,
  };
}
