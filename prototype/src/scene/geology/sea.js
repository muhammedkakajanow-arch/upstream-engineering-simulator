// What the geological block has on top at sea (ROADMAP 1g.7): a layer of water, cut open like the rock,
// and small copies of the jack-up rig, the platform and the vessel. The rocks are those of the land
// block: src/geo/model.js knows nothing of the sea. ILLUSTRATIVE (Class C).
// Water depth and heights come from src/scene/offshore/layout.js, drawn 3.5 times larger than the rock.
import * as THREE from 'three';
import { BLOCK, WELL } from '../../geo/model.js';
import { DECKS, HULL, LEGS, LEG_RADIUS, SEABED, SLOTS, VESSEL_HULL, WATER_DEPTH, WELLHEAD, WELLHEAD_DECKS } from '../offshore/layout.js';
import { PAINT, buildMini } from './mini.js';
import { TAIL_GLSL } from './rocks.js';

const U = 0.07; // scene units per metre of an installation; the rock has 0.02
export const WATER = WATER_DEPTH * U; // height of the water in the picture
const up = (y) => (y - SEABED) * U; // height above the sea floor for a height in the offshore scene

// w, h: what has to fit into the free part of the screen; tall: how much higher the camera looks on a
// phone held upright, where the rig would hide behind the buttons. The views of the structures are those of the land
export const SEA_VIEWS = {
  whole: { pos: [-33, 18, 58], target: [-5, -17, -5], w: 86, h: 71, tall: 4 },
  section: { pos: [-4, -15, 76], target: [-5, -15.5, 0], w: 76, h: 62, tall: 4 },
  well: { pos: [-20, -5, 50], target: [-6, -13, 0], w: 24, h: 44 },
};

/** Origin: the sea floor at the well. The rig stands north of the well, its derrick reaches out over it. */
function installations() {
  const { yellow: Y, steel: S, green: G, white: W, blue: B } = PAINT, R = 0x9c2a24, D = 0x39414a, O = 0x1f3f5c;
  const mini = buildMini(({ bar, box, v }) => {
    // ---- jack-up rig: +x of the offshore scene points north here
    const at = (x, y, z) => v(z * U, up(y), -x * U);
    const lattice = (cx, cz, r, y0, y1, n, w, color) => {
      const c = (k, y) => at(cx + Math.cos((k * 2 * Math.PI) / 3) * r, y, cz + Math.sin((k * 2 * Math.PI) / 3) * r);
      for (let k = 0; k < 3; k++) {
        bar(c(k, y0), c(k, y1), w, color);
        for (let i = 0; i < n; i++) { const a = y0 + ((y1 - y0) * i) / n, b = y0 + ((y1 - y0) * (i + 1)) / n; bar(c(k, a), c(k + 1, b), w * 0.45, color); bar(c(k + 1, a), c(k, b), w * 0.45, color); }
      }
    };
    for (const [x, z] of LEGS) { lattice(x, z, LEG_RADIUS, SEABED - 3, 48, 14, 0.09, W); const f = at(x, SEABED, z); box(f.x, 0.02, f.z, 0.95, 0.14, 0.95, D); }
    const block = (x, y, z, sx, sy, sz, color) => { const p = at(x, y, z); box(p.x, p.y, p.z, sz * U, sy * U, sx * U, color); };
    block(66, 5, 0, 12, 10, 34, W); // living quarters
    for (let i = 0; i < 3; i++) block(66, 2.2 + i * 3, 0, 12.3, 1, 34.3, O);
    block(82, 12, 0, 18, 0.8, 18, G); // helideck
    for (const z of [-6, 6]) block(12, 2, z, 40, 3.4, 2, S); // cantilever
    block(0, 7, 0, 13, 1, 13, S);
    block(-4, 9.4, 6, 4, 4, 3, W);
    const foot = 5, head = 1.5, y0 = 7.5, y1 = 52, corner = (i, y) => { const q = foot + ((head - foot) * (y - y0)) / (y1 - y0); return at([-1, 1, 1, -1][i % 4] * q, y, [-1, -1, 1, 1][i % 4] * q); };
    for (let i = 0; i < 4; i++) {
      bar(corner(i, y0), corner(i, y1), 0.06, W);
      for (let k = 0; k < 7; k++) { const a = y0 + ((y1 - y0) * k) / 7, b = y0 + ((y1 - y0) * (k + 1)) / 7; bar(corner(i, a), corner(i + 1, b), 0.026, W); bar(corner(i, b), corner(i + 1, b), 0.026, W); }
    }
    for (const y of [12, 40]) for (let i = 0; i < 4; i++) { const a = corner(i, y), b = corner(i + 1, y); for (const d of [0, 0.09, 0.18]) bar(a.clone().setY(a.y + d), b.clone().setY(b.y + d), 0.09, B); }
    block(0, 53, 0, 4, 2, 4, Y);
    bar(at(0, SEABED, 0), at(0, 7, 0), 0.075, D); // the pipe through the water; the well goes on below
    for (const [x, z, a] of [[30, -30, 1], [44, 30, -1]]) { bar(at(x, 0, z), at(x, 9, z), 0.14, Y); bar(at(x, 9, z), at(x - 24, 24, z - a * 6), 0.07, Y); }
    // ---- wellhead platform below the derrick, on its own legs beside the rig
    const [low, top] = WELLHEAD_DECKS, wx = (WELLHEAD.minX + WELLHEAD.maxX) / 2, wz = WELLHEAD.maxZ, post = (k, y) => { const f = 0.72 + 0.34 * ((top - y) / (top - SEABED)); return at(wx + (k === 1 || k === 2 ? 11 : -11) * f, y, (k > 1 ? 11 : -11) * f); };
    for (const y of [low, top]) block(wx, y - 0.5, 0, WELLHEAD.maxX - WELLHEAD.minX, 0.9, wz * 2, y === top ? G : S);
    for (let k = 0; k < 4; k++) {
      bar(post(k, SEABED), post(k, top), 0.1, Y);
      for (const [a, b] of [[SEABED, -52], [-52, -34], [-34, -17]]) { bar(post(k, a), post(k + 1 & 3, b), 0.045, Y); bar(post(k, b), post(k + 1 & 3, b), 0.045, Y); }
    }
    for (const [x, z] of SLOTS) if (x || z) bar(at(x, SEABED, z), at(x, low, z), 0.045, D);
    // ---- production platform. It stands on the cut side of the block; for the picture it is drawn east of the wells
    const PX = 5.4, PZ = -1.35, q = (x, y, z) => v(PX - x * U, up(y), PZ - z * U);
    for (const d of [-0.9, 0.9]) for (const y of [0, 2.4]) bar(v(wz * U, up(y), 0.35 + d * U), v(PX - 26 * U, up(y), PZ + 0.9 + d * U), 0.04, Y); // the bridge
    const deckBox = (x, y, z, sx, sy, sz, color) => { const p = q(x, y, z); box(p.x, p.y, p.z, sx * U, sy * U, sz * U, color); };
    const lean = (y) => (-15.5 - y) / (-15.5 - SEABED), leg = (x, s, y) => q(x * (1 + 0.36 * lean(y)), y, s * (9 + 7.5 * lean(y)));
    const X = [-18, -6, 6, 18], levels = [SEABED, -52, -34, -15.5];
    for (const s of [-1, 1]) for (const [i, x] of X.entries()) {
      bar(leg(x, s, SEABED), leg(x, s, 0), 0.12, Y);
      for (let k = 0; k < 3; k++) { if (i < 3) { bar(leg(x, s, levels[k]), leg(X[i + 1], s, levels[k + 1]), 0.05, Y); bar(leg(x, s, levels[k + 1]), leg(X[i + 1], s, levels[k + 1]), 0.05, Y); } if (s > 0) bar(leg(x, -1, levels[k]), leg(x, 1, levels[k + 1]), 0.05, Y); }
    }
    for (const y of DECKS) { deckBox(0, y - 0.6, 0, 54, 1.2, 30, S); for (const s of [-1, 1]) for (const x of [-26, -13, 0, 13, 26]) if (y < 14) bar(q(x, y, s * 14.4), q(x, y + 7, s * 14.4), 0.045, Y); }
    deckBox(19, 19.5, 0, 14, 11, 24, W);
    for (let i = 0; i < 3; i++) deckBox(19, 16.6 + i * 3.4, 0, 14.3, 1, 24.3, O);
    deckBox(20, 26.2, 0, 20, 0.8, 20, G);
    for (let i = 0; i < 3; i++) { deckBox(-16 + i * 9, 3, 6, 6, 3.4, 5, i % 2 ? W : B); deckBox(-18 + i * 9, 10, 5, 6, 3.4, 6, i % 2 ? G : W); }
    bar(q(-27, 13, -8), q(-58, 44, -14), 0.09, Y);
    bar(q(-6, 14, 13), q(-6, 25, 13), 0.16, Y);
    bar(q(-6, 25, 13), q(8, 36, 34), 0.075, Y);
    for (const x of [-10, -7, -4]) bar(q(x, SEABED, 0), q(x, 0, 0), 0.05, D);
    // ---- supply vessel, bow to the east
    const s0 = PZ - 45 * U, { half, beam } = VESSEL_HULL;
    box(PX, WATER - 0.02, s0, (half * 2 - 14) * U, 5.5 * U, beam * 2 * U, O);
    box(PX + (half - 4) * U, WATER + 0.06, s0, 9 * U, 6 * U, beam * 1.1 * U, O);
    box(PX + (half - 17) * U, WATER + 0.42, s0, 14 * U, 9 * U, beam * 1.7 * U, W);
    for (let i = 0; i < 4; i++) box(PX + (i * 9 - 30) * U, WATER + 0.28, s0, 6 * U, 2.6 * U, 5 * U, [R, B, Y, G][i]);
    // ---- pipeline on the sea floor
    bar(q(-16, SEABED + 1, 12), v(34.6, 0.06, PZ - 3.2), 0.09, D);
  });
  const outline = new THREE.Shape(HULL.map(([x, z]) => new THREE.Vector2(z * U, x * U)));
  for (const [y, high, color] of [[-8, 3, R], [-5, 4.8, O], [-0.2, 0.3, G]]) {
    const part = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: high * U, bevelEnabled: false }).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15 }));
    part.position.y = up(y);
    mini.add(part);
  }
  return mini;
}

/** The water: a box without floor and back, so that everything behind its cut face is seen through it. */
function waterBox() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { clock: { value: 0 }, amount: { value: 1 } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform float clock, amount; varying vec3 vP; varying vec3 vN;
      float wave(vec2 p) { // crossing waves, bent so that no pattern repeats
        p += vec2(1.7 * sin(p.y * 0.31 + clock * 0.05), 1.3 * sin(p.x * 0.27 - clock * 0.04));
        return sin(dot(p, vec2(0.9, 1.7)) + clock * 0.7) + 0.8 * sin(dot(p, vec2(-1.6, 2.1)) - clock * 0.55) + 0.5 * sin(dot(p, vec2(3.7, 1.3)) + clock * 1.1) + 0.35 * sin(dot(p, vec2(-2.9, 5.1)) - clock * 1.6);
      }
      void main() {
        vec3 v = normalize(cameraPosition - vP);
        vec3 c; float a;
        if (vN.y > 0.5) {
          vec2 e = vec2(0.05, 0.0);
          float far = 1.0 + 9.0 * max(fwidth(vP.x), fwidth(vP.z)); // calmer where waves are smaller than pixels
          vec3 n = normalize(vec3(wave(vP.xz - e.xy) - wave(vP.xz + e.xy), 1.5 * far, wave(vP.xz - e.yx) - wave(vP.xz + e.yx)));
          float f = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          float s = pow(max(dot(n, normalize(normalize(vec3(-0.46, 0.52, 0.72)) + v)), 0.0), 60.0);
          c = mix(vec3(0.016, 0.115, 0.16), vec3(0.34, 0.50, 0.60), f) + vec3(0.55, 0.60, 0.60) * s;
          a = mix(0.62, 0.95, f);
        } else {
          float h = clamp(vP.y / ${WATER.toFixed(2)}, 0.0, 1.0);
          float along = abs(vN.x) > 0.5 ? vP.z : vP.x;
          float shaft = 0.5 + 0.5 * sin(along * 1.3 + vP.y * 0.7 + 1.4 * sin(along * 0.37 + clock * 0.12));
          c = mix(vec3(0.010, 0.085, 0.125), vec3(0.055, 0.33, 0.39), h * h) * (0.86 + 0.28 * shaft * h);
          a = mix(0.72, 0.5, h);
          float line = smoothstep(${(WATER - 0.09).toFixed(3)}, ${(WATER - 0.05).toFixed(3)}, vP.y);
          c = mix(c, vec3(0.55, 0.78, 0.82), line * 0.8);
          a = mix(a, 0.95, line);
        }
        gl_FragColor = vec4(c, a * amount);
        ${TAIL_GLSL}
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  mesh.name = 'water';
  mesh.renderOrder = 2;
  return mesh;
}

/** For createBlockView(): what stands on the block, its ground and what follows the cut. */
export function createSeaPlace() {
  const water = waterBox(), top = installations();
  return {
    top, at: [WELL.x, 0], ground: 'sea', extras: [water],
    /** The sea floor: nearly level, with low sand waves. Metres of depth, negative = higher. */
    relief: (x, y) => 2.5 * Math.sin(x * 0.0061 + y * 0.004) - 2.5 + 1.2 * Math.sin(x * 0.017 - y * 0.011),
    /** cut: where the front lies (m to the north); gone: 0 .. 1 how far the first bed has been taken off. */
    shape(cut, gone) {
      const M = 50, x0 = BLOCK.x0 / M, x1 = BLOCK.x1 / M, z0 = -BLOCK.y1 / M, z1 = -cut / M + 0.02;
      water.scale.set(x1 - x0, WATER, z1 - z0);
      water.position.set((x0 + x1) / 2, WATER / 2, (z0 + z1) / 2);
      water.material.uniforms.amount.value = Math.max(0, 1 - gone * 2);
      water.visible = gone < 0.5;
    },
    update(dt) { water.material.uniforms.clock.value += dt; },
  };
}
