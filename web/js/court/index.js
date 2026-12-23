// Demi-terrain NBA en relief : une colonne hexagonale par endroit du parquet.
// API décrite dans docs/CONTRACT.md. WebGL2 écrit à la main, aucune dépendance.
import { createCamera } from './camera.js';
import { createFlatRenderer } from './fallback.js';
import { HEIGHT, buildGrid } from './layout.js';
import { pickColumn } from './picking.js';
import { attachPointer } from './pointer.js';
import { createRenderer } from './renderer.js';
import { Springs } from './springs.js';

const MAX_DPR = 2;
const ORBIT_LIMIT = 34; // degrés de part et d'autre
const SWAY = { angle: 2.2, period: 26, interval: 32 }; // balancement au repos, à 30 images/s

export function createCourt(canvas, { cells, radius, theme, colors, interactive = true, onHover }) {
  const count = cells.length;
  const heights = new Springs(count);
  const ratios = new Springs(count);
  const state = { heights: heights.value, ratios: ratios.value };
  const top = new Springs(1, 900);
  const orbit = new Springs(1, 260);
  const insets = new Springs(4, 450);
  const short = new Springs(1);
  const springs = [heights, ratios, top, orbit, insets, short];

  const view = { matrix: null, width: 1, height: 1, top: 0, short: 0, highlight: -1 };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  const supported = Boolean(gl);
  const camera = supported ? createCamera() : null;
  const renderer = supported
    ? createRenderer(gl, { cells, radius, state, grid: buildGrid(cells, radius) })
    : createFlatRenderer(canvas, { cells, radius, state });
  renderer.setColors(theme, colors);

  let request = 0, last = 0;
  let stale = true;      // une image doit être dessinée
  let reshaped = true;   // les colonnes ont bougé : texture et ombres à refaire
  let framed = false;    // premiers réglages appliqués sans animation
  let onScreen = true, lost = false, destroyed = false;
  let swayPhase = 0, swaySpeed = 0;
  let dragging = false, pinned = -1, hovered = -1;
  let pointer = null;    // dernière position dans le canvas, pour suivre une colonne qui bouge

  const time = (duration) => (calm.matches || !supported ? 0 : duration);
  const visible = () => onScreen && !document.hidden && !lost && !destroyed;
  const swaying = () => supported && interactive && !calm.matches && top.target[0] === 0;

  function wake() {
    if (!request && visible()) request = requestAnimationFrame(frame);
  }
  function invalidate() {
    stale = true;
    wake();
  }

  function frame(now) {
    request = 0;
    if (!visible()) return;
    const elapsed = last ? now - last : 16;
    const moving = springs.some((s) => s.moving);
    // Seul le balancement tourne : la moitié des images suffit.
    if (!moving && !stale && elapsed < SWAY.interval - 4) return wake();
    last = now;
    const dt = Math.min(elapsed, 50) / 1000;

    const columnsMove = heights.step(dt) | ratios.step(dt) | top.step(dt);
    orbit.step(dt);
    insets.step(dt);
    short.step(dt);
    reshaped = reshaped || Boolean(columnsMove);

    // Le balancement ralentit quand on vise ou qu'on tourne, sans jamais sauter.
    const wanted = swaying() && !dragging && hovered < 0 ? 1 : 0;
    swaySpeed += (wanted - swaySpeed) * Math.min(dt * 2, 1);
    if (swaySpeed < 0.01 && !wanted) swaySpeed = 0;
    swayPhase += swaySpeed * dt * 2 * Math.PI / SWAY.period;

    render();
    if (columnsMove && pointer) hover();
    if (springs.some((s) => s.moving) || swaySpeed > 0 || wanted) wake();
    else last = 0;
  }

  function render() {
    view.top = top.value[0];
    view.short = short.value[0];
    view.highlight = pinned >= 0 ? pinned : hovered;
    if (supported) {
      const sway = calm.matches ? 0 : Math.sin(swayPhase) * SWAY.angle;
      camera.update(view.width, view.height, insets.value, view.top, orbit.value[0] + sway);
      view.matrix = camera.matrix;
    } else {
      renderer.frame(view.width, view.height, insets.value);
    }
    renderer.draw(view, reshaped);
    stale = reshaped = false;
    framed = true;
  }

  const ray = new Float32Array(3);
  function pick(x, y) {
    if (!supported) return renderer.pick(x, y);
    camera.ray(x / view.width * 2 - 1, 1 - y / view.height * 2, ray);
    return pickColumn(cells, radius, heights.value, HEIGHT * (1 - 0.97 * top.value[0]), camera.origin, ray);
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

  const detachPointer = attachPointer(canvas, {
    onPoint: point,
    onLeave: leave,
    onDrag(active) {
      dragging = active;
      canvas.style.cursor = active && interactive ? 'grabbing' : '';
      wake();
    },
    onOrbit: interactive && supported ? (dx) => {
      const next = orbit.target[0] - dx * 0.22;
      orbit.target[0] = Math.max(-ORBIT_LIMIT, Math.min(ORBIT_LIMIT, next));
      orbit.start(time(260));
      wake();
    } : null,
  });

  function resize() {
    if (destroyed) return;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const width = Math.round(box.width * dpr), height = Math.round(box.height * dpr);
    view.width = box.width;
    view.height = box.height;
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
  const onVisible = () => {
    last = 0;
    invalidate();
  };
  document.addEventListener('visibilitychange', onVisible, { signal });
  calm.addEventListener('change', onVisible, { signal });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer.build();
    lost = false;
    reshaped = true;
    onVisible();
  }, { signal });
  const watcher = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) onVisible();
  });
  watcher.observe(canvas);
  const sizer = new ResizeObserver(resize);
  sizer.observe(canvas);
  resize();

  return {
    supported,

    // `shortLine` (facultatif) déplace la ligne à 22 pieds, pour 1996-97.
    setData({ a, t, total, shortLine = false }, { duration = 700 } = {}) {
      for (let i = 0; i < count; i++) {
        heights.target[i] = total > 0 ? Math.sqrt(a[i] / total) : 0;
        if (a[i] > 0) {
          ratios.target[i] = t[i] / a[i];
          // Une colonne qui sort du sol naît avec sa couleur.
          if (heights.value[i] < 1e-3) {
            ratios.value[i] = ratios.target[i];
            ratios.velocity[i] = 0;
          }
        }
      }
      short.target[0] = shortLine ? 1 : 0;
      for (const s of [heights, ratios, short]) s.start(time(duration));
      reshaped = true;
      invalidate();
    },

    setView(name, { duration = 900 } = {}) {
      top.target[0] = name === 'top' ? 1 : 0;
      top.start(time(duration));
      reshaped = true;
      invalidate();
    },

    setInsets({ top: t = 0, right = 0, bottom = 0, left = 0 }) {
      insets.target.set([t, right, bottom, left]);
      insets.start(framed ? time(450) : 0);
      invalidate();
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
      detachPointer();
      renderer.destroy();
    },
  };
}
