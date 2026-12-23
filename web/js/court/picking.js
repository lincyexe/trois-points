// Survol : intersection d'un rayon avec les prismes hexagonaux, sur le CPU.
// Trois paires de faces par case : quelques microsecondes pour tout le terrain.
const AXES = [0, 60, 120].map((deg) => [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)]);

export function pickColumn(cells, radius, shares, scale, origin, dir) {
  const apothem = radius * Math.sqrt(3) / 2;
  let best = -1;
  let bestT = Infinity;
  for (let i = 0; i < cells.length; i++) {
    const top = shares[i] * scale;
    if (top <= 0) continue;
    let enter = (top - origin[1]) / dir[1];
    let leave = -origin[1] / dir[1];
    const ox = origin[0] - cells[i][0];
    const oz = origin[2] - cells[i][1];
    for (let k = 0; k < 3 && enter <= leave; k++) {
      const speed = dir[0] * AXES[k][0] + dir[2] * AXES[k][1];
      const start = ox * AXES[k][0] + oz * AXES[k][1];
      if (Math.abs(speed) < 1e-9) {
        if (Math.abs(start) > apothem) enter = Infinity;
        continue;
      }
      const half = apothem / Math.abs(speed);
      enter = Math.max(enter, -start / speed - half);
      leave = Math.min(leave, -start / speed + half);
    }
    if (enter <= leave && enter < bestT) {
      bestT = enter;
      best = i;
    }
  }
  return best;
}
