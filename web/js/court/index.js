// Demi-terrain NBA en relief : une colonne hexagonale par endroit du parquet.
// API décrite dans docs/CONTRACT.md. WebGL2 écrit à la main, aucune dépendance.
import { createCamera } from './camera.js';
import { createFlatRenderer } from './fallback.js';
import { FADED, HEIGHT, buildGrid, visibleShare } from './layout.js';
import { pickColumn } from './picking.js';
import { attachPointer } from './pointer.js';
import { createRenderer } from './renderer.js';
import { Springs } from './springs.js';

const MAX_DPR = 2;
const ORBIT_LIMIT = 34;  // degrés de part et d'autre de l'axe
const KIND_BLEND = 220;  // ms, quand une case change de type de tir
const FOCUS_BLEND = 450;
const KINDS = ['close', 'mid', 'three'];

export function createCourt(canvas, {
  cells, close, radius, theme, colors, interactive = false, onHover, onFrame,
}) {
  const count = cells.length;
  const heights = new Springs(count); // racine de la part des tirs
  const kinds = new Springs(count);   // 0 = tir à 2 points, 1 = tir à 3 points
  const columns = new Springs(1);
  const top = new Springs(1);
  const focus = new Springs(3);
  const orbit = new Springs(1);
  const insets = new Springs(4);
  const short = new Springs(1);
  const springs = [heights, kinds, columns, top, focus, orbit, insets, short];
  for (const s of [columns, focus]) {
    s.target.fill(1);
    s.snap();
  }

  // Ce que lisent les deux moteurs de rendu.
  const state = { shares: new Float32Array(count), kinds: kinds.value, focus: focus.value };
  const view = { matrix: null, width: 0, height: 0, top: 0, short: 0, scale: HEIGHT, highlight: -1 };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  const supported = Boolean(gl);
  const camera = supported ? createCamera() : null;
  const renderer = supported
    ? createRenderer(gl, { cells, close, radius, state, grid: buildGrid(cells, radius) })
    : createFlatRenderer(canvas, { cells, close, radius, state });
  renderer.setColors(theme, colors);

  let request = 0, last = 0;
  let reshaped = true;   // les colonnes ont bougé : texture et ombres à refaire
  let framed = false;    // une première image existe : les cadrages suivants s'animent
  let onScreen = true, lost = false, destroyed = false;
  let pinned = -1, hovered = -1;
  let pointer = null;    // dernière position dans le canvas, pour suivre une colonne qui bouge

  const time = (duration) => (calm.matches || !supported ? 0 : duration);
  const visible = () => onScreen && !document.hidden && !lost && !destroyed && view.width > 0;

  function invalidate() {
    if (!request && visible()) request = requestAnimationFrame(frame);
  }

  function frame(now) {
    request = 0;
    if (!visible()) return;
    const dt = Math.min(last ? now - last : 16, 50) / 1000;
    last = now;
    const shaped = heights.step(dt) | kinds.step(dt) | columns.step(dt) | top.step(dt);
    for (const s of [focus, orbit, insets, short]) s.step(dt);
    if (shaped) reshaped = true;
    render();
    if (shaped && pointer) hover();
    if (springs.some((s) => s.moving)) invalidate();
    else last = 0;
  }

  function render() {
    if (reshaped) {
      for (let i = 0; i < count; i++) state.shares[i] = visibleShare(heights.value[i]) * columns.value[0];
    }
    view.short = short.value[0];
    view.highlight = pinned >= 0 ? pinned : hovered;
    aim();
    renderer.draw(view, reshaped);
    reshaped = false;
    framed = true;
    onFrame?.();
  }

  // Cadrage à l'instant présent. Peu coûteux : project() et le survol le refont
  // au besoin, donc ils ne dépendent pas d'une image déjà dessinée.
  function aim() {
    view.top = top.value[0];
    view.scale = HEIGHT * flatness();
    if (supported) {
      camera.update(view.width, view.height, insets.value, view.top, orbit.value[0]);
      view.matrix = camera.matrix;
    } else {
      renderer.frame(view.width, view.height, insets.value);
    }
  }
  // Vues de dessus, les colonnes s'écrasent : leur sommet ne déborde plus de leur case.
  const flatness = () => 1 - 0.97 * top.value[0];

  const ray = new Float32Array(3);
  function pick(x, y) {
    aim();
    if (!supported) return renderer.pick(x, y);
    camera.ray(x / view.width * 2 - 1, 1 - y / view.height * 2, ray);
    return pickColumn(cells, radius, state.shares, view.scale, camera.origin, ray);
  }

  function point(clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    pointer = { x: clientX - box.left, y: clientY - box.top };
    hover();
  }
  function hover() {
    if (!framed) return;
    const index = pick(pointer.x, pointer.y);
    if (index < 0) return clearHover();
    if (index !== hovered) {
      hovered = index;
      invalidate();
    }
    const box = canvas.getBoundingClientRect();
    onHover?.({ index, clientX: box.left + pointer.x, clientY: box.top + pointer.y });
  }
  function leave() {
    pointer = null;
    clearHover();
  }
  function clearHover() {
    if (hovered < 0) return;
    hovered = -1;
    onHover?.(null);
    invalidate();
  }

  canvas.style.touchAction = 'pan-y';
  const orbits = interactive && supported;
  const detachPointer = orbits || onHover ? attachPointer(canvas, {
    onPoint: point,
    onLeave: leave,
    onOrbit: orbits ? (dx) => {
      const next = orbit.target[0] - dx * 0.22;
      orbit.target[0] = Math.max(-ORBIT_LIMIT, Math.min(ORBIT_LIMIT, next));
      orbit.start(time(260));
      invalidate();
    } : null,
  }) : null;

  function resize() {
    if (destroyed) return;
    const box = canvas.getBoundingClientRect();
    view.width = box.width;
    view.height = box.height;
    if (!box.width || !box.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const width = Math.round(box.width * dpr), height = Math.round(box.height * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      // Changer la taille efface le canvas : on redessine tout de suite.
      if (visible() && framed) render();
    }
    invalidate();
  }

  const listeners = new AbortController();
  const { signal } = listeners;
  const resume = () => {
    last = 0;
    invalidate();
  };
  document.addEventListener('visibilitychange', resume, { signal });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer.build();
    lost = false;
    reshaped = true;
    resume();
  }, { signal });
  const watcher = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    resume();
  });
  watcher.observe(canvas);
  const sizer = new ResizeObserver(resize);
  sizer.observe(canvas);
  resize();

  // Lance les ressorts puis demande une image. Avec une durée nulle, la valeur
  // est exacte dès l'image suivante : le défilement pilote la scène sans retard.
  function animate(targets, duration) {
    for (const s of targets) s.start(time(duration));
    reshaped = true;
    invalidate();
  }

  return {
    supported,

    setData({ a, t, total, shortLine = false }, { duration = 700 } = {}) {
      for (let i = 0; i < count; i++) {
        heights.target[i] = total > 0 ? Math.sqrt(a[i] / total) : 0;
        if (a[i] > 0) kinds.target[i] = t[i] / a[i] > 0.5 ? 1 : 0;
        // Une colonne qui sort du sol naît avec sa couleur.
        if (state.shares[i] === 0) {
          kinds.value[i] = kinds.target[i];
          kinds.velocity[i] = 0;
        }
      }
      short.target[0] = shortLine ? 1 : 0;
      kinds.start(time(KIND_BLEND));
      animate([heights, short], duration);
    },

    setView(name, { duration = 900 } = {}) {
      top.target[0] = name === 'top' ? 1 : 0;
      animate([top], duration);
    },

    // `null` : tout est net. Sinon, seuls les types cités gardent leur couleur.
    setFocus(names) {
      KINDS.forEach((kind, i) => {
        focus.target[i] = !names || names.includes(kind) ? 1 : FADED;
      });
      focus.start(framed ? time(FOCUS_BLEND) : 0);
      invalidate();
    },

    setColumns(amount, { duration = 700 } = {}) {
      columns.target[0] = Math.min(Math.max(amount, 0), 1);
      animate([columns], duration);
    },

    setInsets({ top: t = 0, right = 0, bottom = 0, left = 0 }) {
      insets.target.set([t, right, bottom, left]);
      insets.start(framed ? time(450) : 0);
      invalidate();
    },

    // x, y au sol et z en hauteur, en pieds. De dessus, z s'écrase comme les colonnes.
    project(x, y, z = 0) {
      if (!view.width || !view.height || destroyed) return null;
      aim();
      if (!supported) return renderer.project(x, y);
      const p = camera.project(x, z * flatness(), y);
      return p && { x: (p.x + 1) / 2 * view.width, y: (1 - p.y) / 2 * view.height };
    },

    setTheme(nextTheme, nextColors) {
      renderer.setColors(nextTheme, nextColors);
      invalidate();
    },

    highlight(index) {
      pinned = index ?? -1;
      invalidate();
    },

    resize,

    destroy() {
      destroyed = true;
      cancelAnimationFrame(request);
      watcher.disconnect();
      sizer.disconnect();
      listeners.abort();
      detachPointer?.();
      renderer.destroy();
    },
  };
}
