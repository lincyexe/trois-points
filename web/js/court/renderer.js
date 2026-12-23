// Rendu WebGL2 : un prisme instancié par case, un plateau, une carte d'ombre.
import { COURT, HEADROOM, parseHex, toLinear } from './layout.js';
import * as shaders from './shaders.js';

const SHADOW_SIZE = 1024;
const LIGHT = normalize([-0.62, 1, 0.42]); // lumière unique : au-dessus, à gauche, légèrement de face

function normalize(v) {
  const n = Math.hypot(...v);
  return v.map((c) => c / n);
}

function buildProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const logs = gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s)).join('\n');
    throw new Error(`Shader: ${gl.getProgramInfoLog(program)}\n${logs}`);
  }
  const at = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i);
    at[name] = gl.getUniformLocation(program, name);
  }
  return { program, at };
}

// Oriente chaque triangle selon sa normale, pour pouvoir éliminer les faces arrière.
function pushTriangle(out, a, b, c, n) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const dot = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  for (const p of dot < 0 ? [a, c, b] : [a, b, c]) out.push(...p, ...n);
}

// Hexagone pointe en haut : dessus, biseau, côtés. Sommet = xz, niveau, face, normale.
function buildPrism() {
  const out = [];
  const corner = (k, level) => {
    const angle = (30 + 60 * k) * Math.PI / 180;
    return [Math.cos(angle), level, Math.sin(angle)];
  };
  const triangle = (k, points, n) => {
    const flat = [];
    pushTriangle(flat, ...points, n);
    for (let i = 0; i < flat.length; i += 6) out.push(...flat.slice(i, i + 3), k, ...flat.slice(i + 3, i + 6));
  };
  for (let k = 0; k < 6; k++) {
    const angle = (60 + 60 * k) * Math.PI / 180;
    const side = [Math.cos(angle), 0, Math.sin(angle)];
    const slope = normalize([side[0], 1, side[2]]);
    triangle(k, [[0, 2, 0], corner(k, 2), corner(k + 1, 2)], [0, 1, 0]);
    // Le biseau est plat vu en coordonnées unitaires : on l'oriente comme un côté.
    for (const [low, high, normal] of [[1, 2, slope], [0, 1, side]]) {
      const from = out.length;
      triangle(k, [corner(k, low), corner(k + 1, low), corner(k + 1, high)], side);
      triangle(k, [corner(k, low), corner(k + 1, high), corner(k, high)], side);
      for (let i = from; i < out.length; i += 7) out.splice(i + 4, 3, ...normal);
    }
  }
  return new Float32Array(out);
}

function buildFloor() {
  const x = COURT.halfWidth + COURT.apron;
  const z0 = COURT.baseline - COURT.apron, z1 = COURT.front + COURT.apron;
  const y = -COURT.slab;
  const out = [];
  const quad = (a, b, c, d, n) => {
    pushTriangle(out, a, b, c, n);
    pushTriangle(out, a, c, d, n);
  };
  const g = 9; // débord du sol qui reçoit l'ombre du plateau
  quad([-x - g, y, z0 - g], [x + g, y, z0 - g], [x + g, y, z1 + g], [-x - g, y, z1 + g], [0, 1, 0]);
  quad([-x, 0, z0], [x, 0, z0], [x, 0, z1], [-x, 0, z1], [0, 1, 0]);
  quad([-x, y, z1], [x, y, z1], [x, 0, z1], [-x, 0, z1], [0, 0, 1]);
  quad([-x, y, z0], [x, y, z0], [x, 0, z0], [-x, 0, z0], [0, 0, -1]);
  quad([x, y, z0], [x, y, z1], [x, 0, z1], [x, 0, z0], [1, 0, 0]);
  quad([-x, y, z0], [-x, y, z1], [-x, 0, z1], [-x, 0, z0], [-1, 0, 0]);
  return new Float32Array(out);
}

// Projection orthographique qui enveloppe le plateau et les plus hautes colonnes.
function buildLightMatrix() {
  const right = normalize([LIGHT[2], 0, -LIGHT[0]]);
  const up = [LIGHT[1] * right[2], LIGHT[2] * right[0] - LIGHT[0] * right[2], -LIGHT[1] * right[0]];
  const axes = [right, up, LIGHT.map((c) => -c)];
  const x = COURT.halfWidth + COURT.apron;
  const points = [];
  for (const px of [-x, x]) {
    for (const pz of [COURT.baseline - COURT.apron, COURT.front + COURT.apron]) {
      points.push([px, 0, pz], [px, 10, pz]);
    }
  }
  for (const px of [-5, 5]) points.push([px, HEADROOM, -5], [px, HEADROOM, 5]);
  const m = new Float32Array(16);
  axes.forEach((axis, i) => {
    const along = points.map((p) => p[0] * axis[0] + p[1] * axis[1] + p[2] * axis[2]);
    const lo = Math.min(...along) - 1, hi = Math.max(...along) + 1;
    for (let k = 0; k < 3; k++) m[k * 4 + i] = 2 * axis[k] / (hi - lo);
    m[12 + i] = -(hi + lo) / (hi - lo);
  });
  m[15] = 1;
  return m;
}

export function createRenderer(gl, { cells, close, radius, grid, state }) {
  const texels = new Float32Array(grid.width * grid.height * 2);
  const lightMatrix = buildLightMatrix();
  const palette = {};
  let columns, shadows, floor, passes, columnArray, floorArray, gridTexture, shadowTexture, shadowTarget, vertexCount;

  // Tout ce qui vit sur la carte graphique : rejoué après une perte de contexte.
  function build() {
    columns = buildProgram(gl, shaders.columnVertex, shaders.columnFragment);
    shadows = buildProgram(gl, shaders.shadowVertex, shaders.shadowFragment);
    floor = buildProgram(gl, shaders.floorVertex, shaders.floorFragment);
    passes = [columns, floor];

    const buffer = (data) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    };
    const attribute = (index, size, stride, offset, divisor = 0) => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(index, divisor);
    };

    columnArray = gl.createVertexArray();
    gl.bindVertexArray(columnArray);
    const prism = buildPrism();
    vertexCount = prism.length / 7;
    buffer(prism);
    attribute(0, 4, 28, 0);
    attribute(1, 3, 28, 16);
    buffer(new Float32Array(cells.flat()));
    attribute(2, 2, 8, 0, 1);
    buffer(cellCoordinates());
    gl.enableVertexAttribArray(3);
    gl.vertexAttribIPointer(3, 2, gl.INT, 8, 0);
    gl.vertexAttribDivisor(3, 1);

    buffer(Int32Array.from(close));
    gl.enableVertexAttribArray(4);
    gl.vertexAttribIPointer(4, 1, gl.INT, 4, 0);
    gl.vertexAttribDivisor(4, 1);

    floorArray = gl.createVertexArray();
    gl.bindVertexArray(floorArray);
    buffer(buildFloor());
    attribute(0, 3, 24, 0);
    attribute(1, 3, 24, 12);
    gl.bindVertexArray(null);

    const texture = (filter) => {
      const id = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, id);
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, filter);
      for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
      return id;
    };
    gl.activeTexture(gl.TEXTURE1);
    shadowTexture = texture(gl.LINEAR);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    shadowTarget = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTexture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    gl.activeTexture(gl.TEXTURE0);
    gridTexture = texture(gl.NEAREST);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32F, grid.width, grid.height);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    for (const { program, at } of [columns, shadows, floor]) {
      gl.useProgram(program);
      gl.uniform1i(at.uGrid, 0);
      gl.uniform1i(at.uShadow, 1);
      gl.uniform2i(at.uGridOrigin, grid.col0, grid.row0);
      gl.uniform1f(at.uRadius, radius);
      gl.uniformMatrix4fv(at.uLightMatrix, false, lightMatrix);
      gl.uniform3fv(at.uLight, LIGHT);
    }
  }

  function cellCoordinates() {
    const out = new Int32Array(cells.length * 2);
    grid.slots.forEach((slot, i) => {
      out[i * 2] = slot % grid.width + grid.col0;
      out[i * 2 + 1] = Math.floor(slot / grid.width) + grid.row0;
    });
    return out;
  }

  function setColors(theme, colors) {
    for (const key of ['close', 'mid', 'three', 'line', 'floor', 'bg']) palette[key] = parseHex(colors[key]).map(toLinear);
    palette.clear = parseHex(colors.bg);
    palette.ambient = theme === 'dark' ? 0.42 : 0.62;
  }

  // `state` : parts visibles, types et focus ; `view` : matrice, taille, réglages.
  function draw(view, dirty) {
    const { shares, kinds } = state;
    if (dirty) {
      for (let i = 0; i < cells.length; i++) {
        texels[grid.slots[i] * 2] = shares[i];
        texels[grid.slots[i] * 2 + 1] = kinds[i];
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, grid.width, grid.height, gl.RG, gl.FLOAT, texels);

      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
      gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      gl.useProgram(shadows.program);
      gl.uniform1f(shadows.at.uHeight, view.scale);
      gl.uniform1f(shadows.at.uTop, view.top);
      gl.bindVertexArray(columnArray);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, vertexCount, cells.length);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(palette.clear[0], palette.clear[1], palette.clear[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    for (const pass of passes) {
      const { at } = pass;
      gl.useProgram(pass.program);
      gl.uniformMatrix4fv(at.uMatrix, false, view.matrix);
      gl.uniform1f(at.uHeight, view.scale);
      gl.uniform1f(at.uTop, view.top);
      gl.uniform1f(at.uShort, view.short);
      gl.uniform1f(at.uAmbient, palette.ambient);
      gl.uniform3fv(at.uLine, palette.line);
      gl.uniform3fv(at.uFloor, palette.floor);
      if (pass === columns) {
        gl.uniform3fv(at.uClose, palette.close);
        gl.uniform3fv(at.uMid, palette.mid);
        gl.uniform3fv(at.uThree, palette.three);
        gl.uniform3fv(at.uFocus, state.focus);
        gl.uniform1i(at.uHighlight, view.highlight);
        gl.bindVertexArray(columnArray);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, vertexCount, cells.length);
      } else {
        gl.uniform3fv(at.uBackground, palette.bg);
        gl.bindVertexArray(floorArray);
        gl.drawArrays(gl.TRIANGLES, 0, 36);
      }
    }
  }

  // Libère la mémoire graphique ; le canvas n'est plus réutilisable ensuite.
  function destroy() {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  build();
  return { build, draw, setColors, destroy };
}
