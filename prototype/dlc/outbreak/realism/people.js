// The people of the realism edition: the finer meshes reach farther, the cloth has a weave, and everybody wears
// what a worker offshore carries: a belt with pouches, a radio, a gas detector, the strap of the helmet. The
// things move with the bones of the figure; nothing of who stands where or does what is touched.
// ILLUSTRATIVE (Class C) looks, fiction.
import { createShape } from '../world/shapes.js';

/** Up to which distance (m) the near and the middle mesh are drawn, per tier. */
export const REACH = { high: [14, 30], medium: [10, 22], low: [2.6, 8] };
const WEBBING = 0x23211d, LEATHER = 0x3a2c1c, CASE = 0x17191b, YELLOW = 0xc9a11c, METAL = 0x8c9296;

/** The points of one part of a figure as it stands at rest: [[x, y, z], ...]. */
function pointsOf(file, position, part) {
  const row = file.parts.find((p) => p[0] === part), out = [];
  if (row) for (let i = row[1]; i < row[1] + row[2]; i++) out.push([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]);
  return out;
}
/** The foremost place of the clothes near (x, y). */
function front(points, x, y, near = 0.035) {
  let z = -Infinity;
  for (const p of points) if (Math.abs(p[0] - x) < near && Math.abs(p[1] - y) < near) z = Math.max(z, p[2]);
  return z;
}

/** A belt all around the waist, as wide as the clothes are there, with a buckle and two pouches. */
function belt(cloth, y) {
  const band = cloth.filter((p) => Math.abs(p[1] - y) < 0.035 && Math.abs(p[0]) < 0.24); // the hands hang beside
  if (band.length < 8) return null;
  const cz = (Math.min(...band.map((p) => p[2])) + Math.max(...band.map((p) => p[2]))) / 2, BINS = 28, far = new Array(BINS).fill(0);
  for (const p of band) {
    const k = Math.floor(((Math.atan2(p[2] - cz, p[0]) / (Math.PI * 2)) + 1) % 1 * BINS), r = Math.hypot(p[0], p[2] - cz);
    far[k] = Math.max(far[k], r);
  }
  for (let k = 0; k < BINS; k++) if (!far[k]) far[k] = far[(k + 1) % BINS] || far[(k + BINS - 1) % BINS] || 0.14;
  const at = (k, lift, out = 0) => { const a = ((k + 0.5) / BINS) * Math.PI * 2, r = (far[(k + BINS) % BINS] + far[(k + BINS - 1) % BINS] + far[(k + 1) % BINS]) / 3 + 0.004 + out; return [Math.cos(a) * r, y + lift, cz + Math.sin(a) * r]; };
  const shape = createShape(), ring = (lift, radius, colour) => shape.tube(Array.from({ length: BINS + 1 }, (_, k) => at(k % BINS, lift)), radius, colour, { sides: 6, closed: false });
  ring(-0.011, 0.0058, WEBBING); ring(0, 0.0058, WEBBING); ring(0.011, 0.0058, WEBBING);
  const b = at(Math.round(BINS / 4) - 1, 0, 0.006); // the front looks to +z
  shape.box([b[0] - 0.028, y - 0.022, b[2] - 0.004], [b[0] + 0.028, y + 0.022, b[2] + 0.008], METAL);
  for (const [k, colour, h] of [[1, LEATHER, 0.11], [Math.round(BINS / 2) - 2, WEBBING, 0.09]]) {
    const p = at(k, 0, 0.022);
    shape.box([p[0] - 0.026, y - h + 0.01, p[2] - 0.038], [p[0] + 0.026, y + 0.01, p[2] + 0.038], colour, { foot: 0.35 })
      .box([p[0] - 0.029, y - 0.012, p[2] - 0.041], [p[0] + 0.029, y + 0.016, p[2] + 0.041], colour);
  }
  return shape.build();
}

/** A hand radio in its clip and a gas detector, on the two sides of the chest. */
function chest(cloth, y) {
  const shape = createShape(), lz = front(cloth, 0.095, y), rz = front(cloth, -0.095, y - 0.03);
  if (lz > 0) {
    const z = lz + 0.004;
    shape.box([0.073, y - 0.045, z - 0.008], [0.117, y + 0.042, z + 0.024], CASE).box([0.077, y + 0.042, z - 0.004], [0.113, y + 0.051, z + 0.02], 0x2b2e31)
      .tube([[0.108, y + 0.05, z + 0.008], [0.11, y + 0.11, z + 0.006]], [0.0052, 0.0036], CASE)
      .tube([[0.085, y + 0.05, z + 0.008], [0.085, y + 0.063, z + 0.008]], 0.0065, 0x2b2e31)
      .box([0.08, y - 0.002, z + 0.024], [0.11, y + 0.027, z + 0.0255], 0x3d4a52)
      .box([0.083, y - 0.058, z + 0.002], [0.107, y - 0.045, z + 0.014], WEBBING);
  }
  if (rz > 0) {
    const z = rz + 0.004;
    shape.box([-0.117, y - 0.062, z - 0.006], [-0.077, y + 0.002, z + 0.018], YELLOW).box([-0.111, y - 0.032, z + 0.018], [-0.083, y - 0.01, z + 0.02], 0x1c2a22)
      .tube([[-0.097, y - 0.048, z + 0.018], [-0.097, y - 0.048, z + 0.022]], 0.0072, CASE).box([-0.105, y + 0.002, z], [-0.089, y + 0.018, z + 0.01], METAL);
  }
  return lz > 0 || rz > 0 ? shape.build() : null;
}

/** The strap of the helmet, from before the ears under the chin. */
function strap(head, rim) {
  const chinY = Math.min(...head.filter((p) => Math.abs(p[0]) < 0.02 && p[2] > 0.04).map((p) => p[1])), top = Math.min(...rim.map((p) => p[1])) + 0.012;
  if (!Number.isFinite(chinY) || !Number.isFinite(top)) return null;
  const side = (y) => Math.max(0.03, ...head.filter((p) => Math.abs(p[1] - y) < 0.018 && Math.abs(p[2] - 0.0) < 0.05).map((p) => Math.abs(p[0]))) + 0.003;
  const chinZ = Math.max(...head.filter((p) => Math.abs(p[0]) < 0.02 && Math.abs(p[1] - chinY - 0.012) < 0.012).map((p) => p[2]));
  const mid = (chinY + top) / 2, shape = createShape();
  for (const s of [-1, 1]) shape.tube([[s * side(top), top, 0.012], [s * side(mid), mid, 0.022], [s * side(chinY + 0.035) * 0.8, chinY + 0.02, 0.045], [s * 0.025, chinY - 0.002, chinZ - 0.018]], 0.0028, WEBBING, { sides: 5 });
  shape.tube([[-0.025, chinY - 0.002, chinZ - 0.018], [0, chinY - 0.007, chinZ - 0.012], [0.025, chinY - 0.002, chinZ - 0.018]], 0.0045, LEATHER, { sides: 6 });
  return shape.build();
}

/** Dresses one figure. a: of world/people.js; hang(a, bone, geometry, material, levels) from there. */
export function equip(a, file, hang, material) {
  const position = a.body.mesh.geometry.getAttribute('position').array, rig = a.m.rig;
  const cloth = [...pointsOf(file, position, 'suit'), ...(a.wears.includes('vest') ? pointsOf(file, position, 'vest') : [])];
  const put = (bone, geometry) => { if (geometry) hang(a, bone, geometry, material, 1); };
  put('hips', belt(cloth, rig.of('hips')[1] + 0.055));
  put('chest', chest(cloth, rig.of('neck')[1] - 0.2));
  if (a.wears.includes('helmet')) put('head', strap(pointsOf(file, position, 'head'), pointsOf(file, position, 'helmet')));
}

/** The weave of the cloth and the grain of skin and leather, on the material of a figure. */
export const FABRIC = `
  {
    vec3 p = rlRest, w = abs(normalize(rlSide));
    w /= w.x + w.y + w.z;
    float scale = vKind < 0.5 ? 9.0 : vKind < 1.5 ? 14.0 : 7.0;
    vec3 d = texture2D(uDetail, p.zy * scale).rgb * w.x + texture2D(uDetail, p.xz * scale).rgb * w.y + texture2D(uDetail, p.xy * scale).rgb * w.z;
    vec3 worn = texture2D(uDetail, p.xy * 1.6 + 0.3).rgb * (w.z + w.x) + texture2D(uDetail, p.xz * 1.6).rgb * w.y;
    // those who wear a helmet wear gloves as well: the hands are the part of the skin below the hips
    if (vKind < 0.5 && uGloves > 0.5 && rlRest.y < 1.2) {
      pSkin = 0.0;
      diffuseColor.rgb = vec3(0.045, 0.047, 0.05) * (0.75 + 0.5 * d.r) + vec3(0.12, 0.05, 0.008) * smoothstep(0.55, 0.9, worn.b);
      rlHeight = d.r * 0.0005; rlRough = 0.18;
    }
    else if (vKind < 0.5) { diffuseColor.rgb *= 0.95 + 0.1 * d.r; rlHeight = d.r * 0.00012; rlRough = (worn.b - 0.5) * 0.22 - 0.1; }
    else if (vKind < 2.5) {
      float low = 1.0 - smoothstep(0.1, 0.65, p.y), grime = smoothstep(0.55, 0.9, worn.b) * (0.2 + 0.8 * low);
      diffuseColor.rgb *= (0.92 + 0.16 * d.r) * (1.0 - 0.13 * grime);
      rlHeight = d.r * (vKind < 1.5 ? 0.00045 : 0.0002);
      rlRough = vKind < 1.5 ? (d.r - 0.5) * 0.25 : (worn.g - 0.5) * 0.4 - 0.15;
      if (vKind < 1.5) { // the cloth gathers in folds where the body bends: knees, hips, elbows
        float knee = 1.0 - smoothstep(0.03, 0.17, abs(p.y - 0.52)), hip = 1.0 - smoothstep(0.03, 0.14, abs(p.y - 0.93));
        float elbow = (1.0 - smoothstep(0.03, 0.14, abs(p.y - 1.12))) * step(0.19, abs(p.x));
        float bend = max(max(knee, hip * 0.7), elbow), fold = sin(p.y * 150.0 + sin(p.x * 34.0 + p.z * 21.0) * 2.6 + worn.r * 3.0);
        rlHeight += bend * fold * 0.0022;
        diffuseColor.rgb *= 1.0 + bend * fold * 0.09;
      }
    }
  }`;
