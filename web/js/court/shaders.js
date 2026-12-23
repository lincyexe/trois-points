// GLSL. Les couleurs sont traitées en lumière linéaire ; une face horizontale
// en pleine lumière ressort exactement à la couleur donnée par la page.
import { COURT, FULL } from './layout.js';

const f = (n) => n.toFixed(5);

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
`;

// Lecture de la grille : x = racine de la part des tirs, y = 1 si la case tire à 3 points.
const GRID = `
uniform sampler2D uGrid;
uniform ivec2 uGridOrigin;
uniform float uHeight;   // hauteur (pieds) pour une part de 100 %
uniform float uRadius;
uniform float uTop;      // 0 = hero, 1 = vue de dessus

vec2 cellAt(ivec2 c) {
  c -= uGridOrigin;
  if (any(lessThan(c, ivec2(0))) || any(greaterThanEqual(c, textureSize(uGrid, 0)))) return vec2(0.0);
  return texelFetch(uGrid, c, 0).xy;
}
// Voisine derrière la face k (normale à 60° * (k + 1)).
ivec2 neighbour(ivec2 c, int k) {
  int odd = c.y & 1;
  if (k == 0) return c + ivec2(odd, 1);
  if (k == 1) return c + ivec2(odd - 1, 1);
  if (k == 2) return c + ivec2(-1, 0);
  if (k == 3) return c + ivec2(odd - 1, -1);
  if (k == 4) return c + ivec2(odd, -1);
  return c + ivec2(1, 0);
}
float columnHeight(float s) { return max(s, 0.0) * uHeight; }
// Même largeur partout en hero ; de dessus, l'aire suit la part.
float columnRadius(float s) {
  return uRadius * 0.94 * mix(1.0, clamp(s / ${f(FULL)}, 0.0, 1.0), uTop);
}
`;

const PRISM = `
layout(location = 0) in vec4 aShape;   // xz = coin unitaire, y = 0 sol / 1 bas du biseau / 2 sommet, w = face
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aCentre;
layout(location = 3) in ivec2 aCell;
layout(location = 4) in int aClose;
vec3 columnPoint(float s, float r) {
  float h = columnHeight(s);
  float bevel = min(0.1, h * 0.4);
  float inner = aShape.y > 1.5 ? max(r - bevel, 0.0) : r;
  float y = aShape.y > 1.5 ? h : (aShape.y > 0.5 ? h - bevel : 0.0);
  return vec3(aCentre.x + aShape.x * inner, y, aCentre.y + aShape.z * inner);
}
`;

// Tracés du terrain, calculés au pixel : nets à toute distance.
const MARKS = `
uniform float uShort;    // 1 = ligne à 22 pieds de 1996-97

float stroke(float d, float w) {
  float px = max(fwidth(d), 1e-4);
  float width = max(w, px);                   // jamais sous un pixel...
  return clamp((width * 0.5 - abs(d)) / px + 0.5, 0.0, 1.0) * min(w / px, 1.0); // ...mais plus pâle
}
float span(float v, float a, float b) {
  float px = max(fwidth(v), 1e-4);
  return clamp((v - a) / px + 0.5, 0.0, 1.0) * clamp((b - v) / px + 0.5, 0.0, 1.0);
}
// x = lignes ordinaires, y = ligne à 3 points.
vec2 marks(vec2 p) {
  const float W = 0.2;
  const float BASE = ${f(COURT.baseline)};
  float ax = abs(p.x);
  float inside = span(ax, -1.0, ${f(COURT.halfWidth)} + W * 0.5) * span(p.y, BASE - W * 0.5, 99.0);
  float m = max(stroke(ax - ${f(COURT.halfWidth)}, W), stroke(p.y - BASE, W));
  // Raquette et cercle des lancers francs (moitié basse en pointillés)
  float ft = ${f(COURT.freeThrow)};
  m = max(m, stroke(ax - ${f(COURT.laneHalf)}, W) * span(p.y, BASE, ft));
  m = max(m, stroke(p.y - ft, W) * span(ax, -1.0, ${f(COURT.laneHalf)}));
  vec2 q = p - vec2(0.0, ft);
  float dash = q.y > 0.0 ? 1.0 : smoothstep(-0.15, 0.15, sin(atan(q.y, q.x) * 12.0));
  m = max(m, stroke(length(q) - 6.0, W) * dash);
  // Zone sans charge, planche, cercle
  float r = length(p);
  // (les deux branches sont évaluées partout : les dérivées restent continues)
  float bow = stroke(r - 4.0, W), legs = stroke(ax - 4.0, W) * span(p.y, -1.25, 1.0);
  m = max(m, p.y > 0.0 ? bow : legs);
  m = max(m, stroke(p.y + 1.25, 0.35) * span(ax, -1.0, 3.0));
  m = max(m, stroke(r - 0.75, 0.22));
  // Ligne à 3 points : arc et coins droits
  float arc = mix(${f(COURT.arc)}, ${f(COURT.shortArc)}, uShort);
  float join = sqrt(max(arc * arc - ${f(COURT.corner * COURT.corner)}, 0.0));
  float curve = stroke(r - arc, 0.5), corner = stroke(ax - ${f(COURT.corner)}, 0.5);
  float three = p.y > join ? curve : corner;
  return vec2(m, three) * inside;
}
`;

const LIGHT = `
uniform sampler2DShadow uShadow;
uniform mat4 uLightMatrix;
uniform vec3 uLight;
uniform float uAmbient;

float sunlight(vec3 p, vec3 n) {
  vec3 q = (uLightMatrix * vec4(p + n * 0.12, 1.0)).xyz * 0.5 + 0.5;
  float sum = 0.0;
  for (int i = 0; i < 16; i++) {
    vec2 o = (vec2(i & 3, i >> 2) - 1.5) * 2.2 / 1024.0;
    sum += texture(uShadow, vec3(q.xy + o, q.z));
  }
  return sum / 16.0;
}
vec3 shade(vec3 albedo, vec3 p, vec3 n, float open) {
  float facing = dot(n, uLight);
  float sun = facing > 0.0 ? facing / uLight.y * sunlight(p, n) : 0.0;
  float sky = 0.82 + 0.18 * n.y;
  return albedo * (uAmbient * sky * open + (1.0 - uAmbient) * min(sun, 1.12) * mix(1.0, open, 0.5));
}
vec3 encode(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
`;

export const columnVertex = HEAD + GRID + PRISM + `
uniform mat4 uMatrix;
uniform int uHighlight;
uniform vec3 uClose, uMid, uThree, uFloor;
uniform vec3 uFocus;          // netteté de chaque type : raquette, mi-distance, 3 points
out vec3 vPos;
flat out vec3 vNormal;
flat out vec3 vAlbedo;
flat out float vLit;
out float vOpen;             // dégagement des coins du dessus
flat out float vWall;        // hauteur de la voisine face à ce côté
out float vEdge;

void main() {
  vec2 self = cellAt(aCell);
  float h = columnHeight(self.x);
  vNormal = aNormal;
  float three = clamp(self.y, 0.0, 1.0);
  vec4 two = aClose == 1 ? vec4(uClose, uFocus.x) : vec4(uMid, uFocus.y);
  vec4 kind = mix(two, vec4(uThree, uFocus.z), three);
  vAlbedo = mix(uFloor, kind.rgb, kind.a);
  // De dessus, la case désignée s'affiche en grand même si elle pèse peu.
  vLit = gl_InstanceID == uHighlight ? 1.0 : 0.0;
  vPos = columnPoint(self.x, mix(columnRadius(self.x), uRadius * 0.96, vLit));
  int k = int(aShape.w);
  vWall = columnHeight(cellAt(neighbour(aCell, k % 6)).x);
  // Le coin k touche les faces k - 1 et k : plus elles dominent, plus il est sombre.
  vOpen = 1.0;
  vEdge = 0.0;
  if (aShape.y > 1.5 && dot(aShape.xz, aShape.xz) > 0.5) {
    int corner = int(round((atan(aShape.z, aShape.x) - 0.5235988) / 1.0471976)) + 6;
    float a = columnHeight(cellAt(neighbour(aCell, corner % 6)).x) - h;
    float b = columnHeight(cellAt(neighbour(aCell, (corner + 5) % 6)).x) - h;
    vOpen = 1.0 - 0.5 * (smoothstep(0.0, 5.0, a) + smoothstep(0.0, 5.0, b)) * 0.7;
    vEdge = 1.0;
  }
  gl_Position = h > 0.004 ? uMatrix * vec4(vPos, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const columnFragment = HEAD + `
uniform vec3 uLine;
uniform float uTop;
` + MARKS + LIGHT + `
in vec3 vPos;
flat in vec3 vNormal;
flat in vec3 vAlbedo;
flat in float vLit;
in float vOpen;
flat in float vWall;
in float vEdge;
out vec4 color;

void main() {
  vec3 albedo = vAlbedo;
  float open = vOpen;
  vec2 m = marks(vPos.xz);
  if (vNormal.y > 0.9) {
    // De dessus, les tracés passent sur les cases ; en hero, ils restent au sol.
    albedo = mix(albedo, uLine, uTop * max(m.x * 0.35, m.y));
  } else if (vNormal.y < 0.1) {
    // Un côté s'assombrit vers le pied, là où il rejoint la voisine ou le sol.
    float rise = vPos.y - vWall;
    open = rise < 0.0 ? 0.5 : 1.0 - 0.42 * exp(-rise / 1.3);
  }
  vec3 c = shade(albedo, vPos, vNormal, open);
  if (vNormal.y > 0.1 && vNormal.y < 0.9) c = mix(c, albedo * 1.2 + 0.055, 0.6);
  if (vLit > 0.5) {
    float rim = vNormal.y > 0.1 ? smoothstep(0.62, 0.72, vEdge) : 0.0;
    c = mix(c * 1.35, uLine, rim);
  }
  color = vec4(encode(c), 1.0);
}`;

export const shadowVertex = HEAD + GRID + PRISM + `
uniform mat4 uLightMatrix;
void main() {
  float s = cellAt(aCell).x;
  gl_Position = columnHeight(s) > 0.004 ? uLightMatrix * vec4(columnPoint(s, columnRadius(s)), 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const shadowFragment = HEAD + 'void main() {}';

export const floorVertex = HEAD + `
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
uniform mat4 uMatrix;
out vec3 vPos;
flat out vec3 vNormal;
void main() {
  vPos = aPosition;
  vNormal = aNormal;
  gl_Position = uMatrix * vec4(aPosition, 1.0);
}`;

export const floorFragment = HEAD + `
uniform vec3 uFloor, uLine, uBackground;
` + GRID + MARKS + LIGHT + `
in vec3 vPos;
flat in vec3 vNormal;
out vec4 color;

// Occlusion au pied des colonnes : distance aux sept cases les plus proches.
float footing(vec2 p) {
  float stepX = uRadius * 1.7320508;
  int row = int(round(p.y / (uRadius * 1.5)));
  ivec2 home = ivec2(int(round(p.x / stepX - float(row & 1) * 0.5)), row);
  float open = 1.0;
  for (int k = 0; k < 7; k++) {
    ivec2 c = k == 6 ? home : neighbour(home, k);
    float s = cellAt(c).x;
    vec2 centre = vec2((float(c.x) + float(c.y & 1) * 0.5) * stepX, float(c.y) * uRadius * 1.5);
    float away = max(length(p - centre) - columnRadius(s) * 0.9, 0.0);
    float near = 1.0 - smoothstep(0.0, 1.6, away); // nulle avant la case d'après : pas de couture
    open *= 1.0 - 0.4 * smoothstep(0.0, 4.0, columnHeight(s)) * near;
  }
  return open;
}

void main() {
  if (vPos.y < ${f(-COURT.slab + 0.01)} && vNormal.y > 0.5) {
    // Ombre douce sous le plateau, fondue dans la page
    vec2 half_ = vec2(${f(COURT.halfWidth + COURT.apron)}, ${f((COURT.front - COURT.baseline) / 2 + COURT.apron)});
    vec2 d = abs(vPos.xz - vec2(0.8, ${f((COURT.front + COURT.baseline) / 2)} - 0.6)) - half_;
    float away = length(max(d, 0.0));
    color = vec4(encode(uBackground * (1.0 - 0.2 * exp(-away * away / 5.0) * (1.0 - smoothstep(3.0, 5.5, away)))), 1.0);
    return;
  }
  vec3 albedo = uFloor;
  float open = 1.0;
  if (vNormal.y > 0.5) {
    vec2 m = marks(vPos.xz);
    albedo = mix(albedo, uLine, max(m.x * 0.62, m.y));
    open = footing(vPos.xz);
  }
  color = vec4(encode(shade(albedo, vPos, vNormal, open)), 1.0);
}`;
