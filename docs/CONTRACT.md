# Contract

Static page, bilingual FR/EN, served at https://trois-points.pages.dev with a strict CSP (`web/_headers`).
Every number shown is computed from the data. Nothing is invented.

## Hard rules
- No build step, no library, no CDN. ES modules, relative URLs only (`./data/seasons.json`).
- CSP: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'`.
  So: no inline `<script>`, `<style>` or `style=""` attribute, no eval, no blob worker. `el.style.setProperty()` from JS is fine.
- `prefers-reduced-motion` respected. Works from 360 px to 1920 px, keyboard and touch. No horizontal page scroll.
- No NBA or team logo, no player photo.
- Never run git. The integrator commits.
- Only edit the files you own.

## Ownership
| Files | Owner |
|---|---|
| `pipeline/*`, `web/data/*` | DATA |
| `web/js/court/*` | SCENE |
| `web/index.html`, `web/css/*`, `web/js/*.js` | PAGE |
| the rest | integrator |

## Units
Feet. Origin = centre of the hoop. `x` = lateral (-25..25), `y` = towards midcourt. Baseline at `y = -5.25`.
Raw `LOC_X` / `LOC_Y` are tenths of a foot. NBA line: 23.75 ft arc, 22 ft in the corners (straight where |x| = 22, up to y ≈ 8.95).
1996-97 only: uniform 22 ft line (the NBA shortened it from 1994-95 to 1996-97).

## `web/data/seasons.json`
```
{ "meta": { "source": "...", "grid": { "spacing": 2.4, "radius": 1.3856, "rimPoolRadius": 4 } },
  "cells": [[x, y], ...],              // pointy-top hexagon centres, one (0,0) cell, y from -5.25 to 32
  "close": [0, 1, ...],                // per cell: 1 = in the paint, 0 = outside
  "seasons": [{
    "id": "1996-97", "year": 1997,     // year = end of the season
    "games": 1189, "shots": 188589, "threes": n, "threesMade": n,
    "pct3": 0.212,                     // threes / shots
    "threesPerTeamGame": 16.8, "avgDist": 11.9,   // avgDist in feet
    "shortLine": true,                 // 1996-97 only, else false
    "zones": { "rim": {"a":n,"m":n}, "paint": .., "mid": .., "corner3": .., "above3": .., "back": .. },
    "groups": { "close": {"a":n,"m":n}, "mid": .., "three": .. },   // no overlap, add up to shots
    "a": [..], "m": [..], "t": [..]    // per cell: attempts, makes, attempts worth 3. Same order as cells
  }] }
```
Zones come from `SHOT_ZONE_BASIC`: Restricted Area → rim, In The Paint (Non-RA) → paint, Mid-Range → mid,
Left/Right Corner 3 → corner3, Above the Break 3 → above3, Backcourt → back. They add up to `shots`.
`groups` is what the page tells: `three` = every 3-pointer, `close` = 2-pointers in the paint, `mid` = all other 2-pointers.
Cells within 4 ft of the hoop share their shots equally (`meta.rimPoolRadius`): before 2010 the NBA logged nearly all
of them at one point, (0,0). The totals are untouched. The page says so.
Shots beyond y = 32 stay in the totals but have no cell. Regular season only.

## `web/data/players.json`
```
{ "players": [{ "id": 201939, "name": "Stephen Curry", "from": "2009-10", "to": "2025-26",
    "shots": n, "threes": n, "pct3": x, "avgDist": x, "fg": x, "zones": {..}, "groups": {..same..},
    "c": [[cellIndex, a, m, t], ...] }] }     // sparse, same cells as seasons.json
```

## Colours, one meaning each, everywhere on the page
`three` = orange, `mid` = the strongest neutral (near black on light, near white on dark), `close` = a mid grey.
A column takes the colour of the kind of shot that is most common there.

## `web/js/court/index.js`
```
export function createCourt(canvas, {
  cells, close, radius,     // from seasons.json
  theme,                    // 'light' | 'dark'
  colors,                   // { close, mid, three, line, floor, bg } CSS hex strings
  interactive = false,      // drag to orbit (Explore only). No idle sway anywhere.
  onHover,                  // ({ index, clientX, clientY } | null) => void
  onFrame                   // () => void, after each drawn frame: the page moves its labels
}) → {
  setData({ a, t, total, shortLine }, { duration = 700 } = {}),  // duration 0 = follow a scroll scrub exactly
  setView('hero' | 'top', { duration } = {}),
  setFocus(null | ['mid', 'three', ...]),             // fades the other kinds towards the floor colour
  setColumns(0..1, { duration } = {}),                // 0 = bare court, 1 = full height
  setInsets({ top, right, bottom, left }),
  project(x, y, z) → { x, y } | null,                 // feet → CSS px in the canvas
  setTheme(theme, colors), highlight(index | null), resize(), destroy(), supported: boolean
}
```
- `hero` is symmetrical: camera on the court's axis, behind midcourt, high enough to read both the floor and the heights. No tilt to one side.
- Column height is proportional to `sqrt(a / total)`, one fixed scale for every season and player. The page says so.
- Without WebGL2 (`supported: false`) it draws a static top view in Canvas 2D through the same API.
- `touch-action: pan-y`: a vertical swipe always scrolls the page.
- Rendering stops when the canvas is off screen, the tab is hidden, or nothing moves.
