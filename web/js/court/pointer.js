// Souris, stylet et doigt. Glisser à l'horizontale tourne autour du terrain (si
// `onOrbit` est fourni) ;
// un tap ou un survol désigne une colonne ; le défilement vertical reste au navigateur.
const TAP_SLOP = 6;

export function attachPointer(canvas, { onPoint, onLeave, onOrbit }) {
  const drag = { id: null, x: 0, startX: 0, startY: 0, moved: false };
  const listeners = new AbortController();
  const on = (type, handler) => canvas.addEventListener(type, handler, { signal: listeners.signal });

  on('pointerdown', (e) => {
    if (e.button !== 0 || drag.id !== null) return;
    Object.assign(drag, { id: e.pointerId, x: e.clientX, startX: e.clientX, startY: e.clientY, moved: false });
  });

  on('pointermove', (e) => {
    if (e.pointerId !== drag.id) {
      if (drag.id === null && e.pointerType !== 'touch') onPoint(e.clientX, e.clientY);
      return;
    }
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < TAP_SLOP) return;
      drag.moved = true;
      drag.x = e.clientX;
      if (onOrbit) {
        canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = 'grabbing';
      }
      onLeave();
    }
    onOrbit?.(e.clientX - drag.x);
    drag.x = e.clientX;
  });

  const release = (e, picked) => {
    if (e.pointerId !== drag.id) return;
    drag.id = null;
    if (drag.moved) canvas.style.cursor = '';
    else if (picked) onPoint(e.clientX, e.clientY);
  };
  on('pointerup', (e) => release(e, true));
  on('pointercancel', (e) => release(e, false));
  on('pointerleave', (e) => {
    // Au doigt, la bulle ouverte par un tap reste affichée.
    if (e.pointerType !== 'touch') onLeave();
    if (!canvas.hasPointerCapture(e.pointerId)) release(e, false);
  });

  return () => listeners.abort();
}
