// Géométrie du terrain et échelles de lecture. Unité : le pied.
// Repère 3D : x = latéral, y = hauteur, z = vers le milieu de terrain.

export const COURT = {
  halfWidth: 25,
  baseline: -5.25,
  front: 32, // la maquette est coupée ici : plus loin, presque personne ne tire
  arc: 23.75,
  shortArc: 22, // ligne unique de 1996-97
  corner: 22,
  freeThrow: 13.75,
  laneHalf: 8,
  apron: 1.4,
  slab: 0.8,
};

// Échelle unique, toutes saisons et tous joueurs : hauteur = HEIGHT * sqrt(a / total).
export const HEIGHT = 84;

// Hauteur gardée dans le cadre : la plus haute case (Shaquille O'Neal) fait 7,5 % des tirs.
export const HEADROOM = 0.275 * HEIGHT;

// Une case qui pèse moins d'un tir sur mille n'est pas dessinée.
const HIDDEN = Math.sqrt(0.001);
const RISE = 0.9; // elle sort du sol juste avant le seuil, au lieu d'apparaître d'un coup

export function visibleShare(s) {
  const k = Math.min(Math.max((s / HIDDEN - RISE) / (1 - RISE), 0), 1);
  return s * k * k * (3 - 2 * k);
}

// Vue de dessus : l'aire de l'hexagone suit la part des tirs, case pleine à FULL².
export const FULL = 0.085;

// Reste de couleur d'un type de tir mis en retrait par setFocus.
export const FADED = 0.1;

// Range les cellules dans une petite grille (lignes impaires décalées d'une
// demi-case) : la carte graphique y lit la hauteur d'une case et de ses voisines.
export function buildGrid(cells, radius) {
  const stepX = radius * Math.sqrt(3);
  const stepY = radius * 1.5;
  const rows = cells.map(([, y]) => Math.round(y / stepY));
  const cols = cells.map(([x], i) => Math.round(x / stepX - (rows[i] & 1) * 0.5));
  // Une case de marge : les voisines du bord existent toujours et valent zéro.
  const col0 = Math.min(...cols) - 1;
  const row0 = Math.min(...rows) - 1;
  const width = Math.max(...cols) - col0 + 2;
  const height = Math.max(...rows) - row0 + 2;
  const slots = Uint32Array.from(cells, (_, i) => (rows[i] - row0) * width + cols[i] - col0);
  return { col0, row0, width, height, slots };
}

export function parseHex(hex) {
  let h = hex.trim().replace('#', '');
  if (h.length < 6) h = [...h].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

export const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
