// Caméra : une orientation (lacet, site) et un cadrage calculé d'un seul coup
// pour que le terrain remplisse la zone libre, quel que soit le format.
import { COURT, HEADROOM } from './layout.js';

const RAD = Math.PI / 180;
const SPREAD = Math.tan(13 * RAD); // focale longue : peu de fuyantes, comme une maquette
const PADDING = 0.95;

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createCamera() {
  const matrix = new Float32Array(16);
  const origin = new Float32Array(3);
  const right = new Float32Array(3);
  const up = new Float32Array(3);
  const forward = new Float32Array(3);
  // Volume à garder dans le cadre : les coins du plateau et le sommet du cercle.
  const x = COURT.halfWidth + COURT.apron;
  const back = COURT.baseline - COURT.apron;
  const front = COURT.midcourt + COURT.apron;
  const frame = [[-x, 0, back], [x, 0, back], [-x, 0, front], [x, 0, front], [0, 0, 0]];
  const peak = frame[4];
  let tanX = 1, tanY = 1, scaleX = 1, scaleY = 1, shiftX = 0, shiftY = 0;

  // `top` va de 0 (vue hero) à 1 (vue de dessus) ; `orbit` est en degrés.
  function update(width, height, insets, top, orbit) {
    const freeW = Math.max(width - insets[1] - insets[3], 40);
    const freeH = Math.max(height - insets[0] - insets[2], 40);
    const aspect = freeW / freeH;
    // En portrait, on se place plus haut et plus en face : la largeur est comptée.
    const wide = clamp((aspect - 0.7) / 0.7, 0, 1);
    const yaw = mix(mix(-11, -19, wide) + orbit, 0, top) * RAD;
    const pitch = mix(mix(47, 37, wide), 90, top) * RAD;

    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    right[0] = cy; right[1] = 0; right[2] = -sy;
    up[0] = -sy * sp; up[1] = cp; up[2] = -cy * sp;
    forward[0] = -sy * cp; forward[1] = -sp; forward[2] = -cy * cp;

    tanX = SPREAD * Math.sqrt(aspect) * PADDING;
    tanY = SPREAD / Math.sqrt(aspect) * PADDING;
    peak[1] = HEADROOM * (1 - top);

    // Chaque bord du cadre donne un plan ; la position s'en déduit sans itérer.
    let l = -Infinity, r = -Infinity, b = -Infinity, t = -Infinity, near = Infinity, far = -Infinity;
    for (const p of frame) {
      const px = right[0] * p[0] + right[2] * p[2];
      const py = up[0] * p[0] + up[1] * p[1] + up[2] * p[2];
      const pz = forward[0] * p[0] + forward[1] * p[1] + forward[2] * p[2];
      r = Math.max(r, px - tanX * pz);
      l = Math.max(l, -px - tanX * pz);
      t = Math.max(t, py - tanY * pz);
      b = Math.max(b, -py - tanY * pz);
      near = Math.min(near, pz);
      far = Math.max(far, pz);
    }
    const ex = (r - l) / 2;
    const ey = (t - b) / 2;
    const ez = Math.min(-(r + l) / (2 * tanX), -(t + b) / (2 * tanY));
    for (let i = 0; i < 3; i++) origin[i] = right[i] * ex + up[i] * ey + forward[i] * ez;

    scaleX = freeW / width * PADDING;
    scaleY = freeH / height * PADDING;
    shiftX = (insets[3] - insets[1]) / width;
    shiftY = (insets[2] - insets[0]) / height;

    const n = Math.max(near - ez - 45, 1), f = far - ez + 30;
    const zz = (f + n) / (f - n), zw = -2 * f * n / (f - n);
    for (let i = 0; i < 3; i++) {
      matrix[i * 4] = right[i] * scaleX / tanX + forward[i] * shiftX;
      matrix[i * 4 + 1] = up[i] * scaleY / tanY + forward[i] * shiftY;
      matrix[i * 4 + 2] = forward[i] * zz;
      matrix[i * 4 + 3] = forward[i];
    }
    matrix[12] = -ex * scaleX / tanX - ez * shiftX;
    matrix[13] = -ey * scaleY / tanY - ez * shiftY;
    matrix[14] = -ez * zz + zw;
    matrix[15] = -ez;
  }

  // Direction du rayon passant par un point de l'écran (coordonnées -1..1).
  function ray(ndcX, ndcY, out) {
    const u = (ndcX - shiftX) / scaleX * tanX;
    const v = (ndcY - shiftY) / scaleY * tanY;
    for (let i = 0; i < 3; i++) out[i] = forward[i] + right[i] * u + up[i] * v;
  }

  return { matrix, origin, update, ray };
}
