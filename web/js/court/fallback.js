// Sans WebGL2 : la vue de dessus, dessinée une fois par changement en Canvas 2D.
// Même lecture que la vue `top` : l'aire de chaque hexagone suit la part des tirs.
import { COURT, FULL, parseHex, toLinear, toSrgb } from './layout.js';

export function createFlatRenderer(canvas, { cells, radius, state }) {
  const ctx = canvas.getContext('2d');
  let colors, two, three;
  let scale = 1, left = 0, top = 0;

  function setColors(_, next) {
    colors = next;
    two = parseHex(next.two).map(toLinear);
    three = parseHex(next.three).map(toLinear);
  }

  function frame(width, height, insets) {
    const freeW = width - insets[1] - insets[3], freeH = height - insets[0] - insets[2];
    const w = 2 * (COURT.halfWidth + COURT.apron);
    const h = COURT.midcourt - COURT.baseline + 2 * COURT.apron;
    scale = Math.max(Math.min(freeW / w, freeH / h) * 0.95, 0.1);
    left = insets[3] + freeW / 2;
    top = insets[0] + freeH / 2 - (COURT.midcourt + COURT.baseline) / 2 * scale;
  }

  function hexagon(x, y, r) {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const angle = (30 + 60 * k) * Math.PI / 180;
      ctx.lineTo(x + r * Math.cos(angle), y + r * Math.sin(angle));
    }
    ctx.closePath();
  }

  function markings(short) {
    const { halfWidth, baseline, midcourt, laneHalf, freeThrow, corner } = COURT;
    const arc = short > 0.5 ? COURT.shortArc : COURT.arc;
    const join = Math.sqrt(Math.max(arc * arc - corner * corner, 0));
    const angle = Math.atan2(join, corner);
    ctx.strokeStyle = colors.line;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = Math.max(0.17, 1 / scale);
    ctx.beginPath();
    ctx.rect(-halfWidth, baseline, 2 * halfWidth, midcourt - baseline);
    ctx.rect(-laneHalf, baseline, 2 * laneHalf, freeThrow - baseline);
    ctx.moveTo(6, freeThrow); ctx.arc(0, freeThrow, 6, 0, Math.PI);
    ctx.moveTo(4, -1.25); ctx.lineTo(4, 0); ctx.arc(0, 0, 4, 0, Math.PI); ctx.lineTo(-4, -1.25);
    ctx.moveTo(-3, -1.25); ctx.lineTo(3, -1.25);
    ctx.moveTo(0.75, 0); ctx.arc(0, 0, 0.75, 0, 2 * Math.PI);
    ctx.moveTo(-6, midcourt); ctx.arc(0, midcourt, 6, Math.PI, 2 * Math.PI);
    ctx.moveTo(-2, midcourt); ctx.arc(0, midcourt, 2, Math.PI, 2 * Math.PI);
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = Math.max(0.36, 1.5 / scale);
    ctx.beginPath();
    ctx.moveTo(corner, baseline);
    ctx.lineTo(corner, join);
    ctx.arc(0, 0, arc, angle, Math.PI - angle);
    ctx.lineTo(-corner, baseline);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function draw(view) {
    if (!ctx) return;
    const dpr = canvas.width / view.width;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * left, dpr * top);
    const { halfWidth, baseline, midcourt, apron } = COURT;
    ctx.fillStyle = colors.floor;
    ctx.fillRect(-halfWidth - apron, baseline - apron, 2 * (halfWidth + apron), midcourt - baseline + 2 * apron);
    for (let i = 0; i < cells.length; i++) {
      const size = Math.min(state.heights[i] / FULL, 1) * 0.96;
      if (size < 0.02) continue;
      const t = state.ratios[i];
      const [r, g, b] = two.map((c, k) => Math.round(255 * toSrgb(c + (three[k] - c) * t)));
      hexagon(cells[i][0], cells[i][1], radius * size);
      ctx.fillStyle = `rgb(${r} ${g} ${b})`;
      ctx.fill();
    }
    markings(view.short);
    if (view.highlight >= 0) {
      hexagon(cells[view.highlight][0], cells[view.highlight][1], radius);
      ctx.lineWidth = 0.3;
      ctx.strokeStyle = colors.line;
      ctx.stroke();
    }
  }

  // Case sous un point de l'écran, en pixels CSS.
  function pick(px, py) {
    const x = (px - left) / scale, y = (py - top) / scale;
    let best = -1, bestD = radius * radius;
    cells.forEach(([cx, cy], i) => {
      const d = (cx - x) ** 2 + (cy - y) ** 2;
      if (d < bestD && state.heights[i] > 0) [best, bestD] = [i, d];
    });
    return best;
  }

  return { frame, draw, pick, setColors, destroy() {} };
}
