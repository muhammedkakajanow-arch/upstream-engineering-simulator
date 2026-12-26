// Geological model of the training block (ROADMAP 1f.3). Pure and deterministic: no DOM, no three.js,
// no random numbers. Everything on the screen (block, core, bit, logs) asks this one model.
//
// ILLUSTRATIVE (Class C): an invented block, not a real field. The geometry follows the rules of
// structural geology (bedding, folding, faulting, unconformity); depths and thicknesses are made up.
//
// Coordinates in metres: x to the east, y to the north (into the picture), d = depth, down.
// The section seen from the south is the plane y = 0; the well lies in it.

export const BLOCK = { x0: -1600, x1: 1600, y0: 0, y1: 900, depth: 2300 };

// from the surface down. kind: rock type; young: lies flat above the unconformity;
// t: thickness in metres (illustrative); the numbers in `log` (response of a
// log), `pace` (progress of a bit) and `flow` (pore space, ease of flow) are relative, 0 low .. 1 high (Class C)
export const UNITS = [
  { id: 'alluvium', kind: 'sand', young: true, base: 45, log: { gamma: 0.3, res: 0.5, dens: 0.1, sonic: 0.95 }, pace: { pdc: 1, cone: 0.95 }, flow: { por: 0.9, perm: 0.9 } },
  { id: 'claystone', kind: 'claystone', young: true, base: 235, log: { gamma: 0.72, res: 0.16, dens: 0.3, sonic: 0.82 }, pace: { pdc: 0.95, cone: 0.7 }, flow: { por: 0.5, perm: 0.05 } },
  { id: 'conglomerate', kind: 'conglomerate', young: true, base: 330, log: { gamma: 0.34, res: 0.46, dens: 0.52, sonic: 0.48 }, pace: { pdc: 0.28, cone: 0.5 }, flow: { por: 0.45, perm: 0.5 } },
  { id: 'greyshale', kind: 'shale', t: 300, log: { gamma: 0.82, res: 0.2, dens: 0.42, sonic: 0.7 }, pace: { pdc: 0.85, cone: 0.5 }, flow: { por: 0.3, perm: 0.03 } },
  { id: 'dunesand', kind: 'sandstone', t: 160, log: { gamma: 0.2, res: 0.24, dens: 0.4, sonic: 0.56 }, pace: { pdc: 0.75, cone: 0.55 }, flow: { por: 0.7, perm: 0.7 } },
  { id: 'redmud', kind: 'mudstone', t: 130, log: { gamma: 0.7, res: 0.26, dens: 0.46, sonic: 0.62 }, pace: { pdc: 0.8, cone: 0.5 }, flow: { por: 0.35, perm: 0.05 } },
  { id: 'limestone', kind: 'limestone', t: 200, log: { gamma: 0.14, res: 0.68, dens: 0.72, sonic: 0.26 }, pace: { pdc: 0.5, cone: 0.42 }, flow: { por: 0.2, perm: 0.12 } },
  { id: 'dolomite', kind: 'dolomite', t: 140, log: { gamma: 0.16, res: 0.62, dens: 0.8, sonic: 0.22 }, pace: { pdc: 0.4, cone: 0.38 }, flow: { por: 0.4, perm: 0.3 } },
  { id: 'anhydrite', kind: 'evaporite', t: 100, log: { gamma: 0.05, res: 0.98, dens: 0.98, sonic: 0.12 }, pace: { pdc: 0.45, cone: 0.36 }, flow: { por: 0.02, perm: 0.01 } },
  { id: 'reservoir', kind: 'sandstone', t: 170, log: { gamma: 0.18, res: 0.18, dens: 0.34, sonic: 0.6 }, pace: { pdc: 0.7, cone: 0.52 }, flow: { por: 0.75, perm: 0.75 } },
  { id: 'blackshale', kind: 'shale', t: 220, log: { gamma: 0.98, res: 0.4, dens: 0.34, sonic: 0.76 }, pace: { pdc: 0.7, cone: 0.45 }, flow: { por: 0.3, perm: 0.02 } },
  { id: 'basement', kind: 'basement', t: Infinity, log: { gamma: 0.56, res: 0.95, dens: 0.74, sonic: 0.1 }, pace: { pdc: 0.12, cone: 0.25 }, flow: { por: 0.02, perm: 0.02 } },
];
export const UNIT_INDEX = Object.fromEntries(UNITS.map((u, i) => [u.id, i]));
export const FIRST_OLD = UNITS.findIndex((u) => !u.young);

/** Depth below the datum at which every old unit begins, before folding. */
export const STRAT_TOP = UNITS.reduce((a, u, i) => { a[i] = u.young ? null : i === FIRST_OLD ? 0 : a[i - 1] + UNITS[i - 1].t; return a; }, []);

// ------------------------------------------------------------------------ structure
export const DATUM = 330; // depth of the top of the old sequence where it is not folded
export const FOLD = {
  anticline: { x: -450, height: 360, width: 520, plunge: 0.5 },
  syncline: { x: 480, height: -260, width: 460, plunge: 0.35 },
};
const DIP = (60 * Math.PI) / 180;
// normal fault: the plane dips to the east; the hanging wall (east side) slid down along it
export const FAULT = { x: 820, strike: 0.15, dip: DIP, slip: 230, dx: 230 * Math.cos(DIP), dd: 230 * Math.sin(DIP) };
// gas on oil on water in the reservoir sandstone under the arch; contacts are level
export const FLUIDS = { unit: 'reservoir', gasOil: 1070, oilWater: 1135, xMax: 260 };

const bump = (f, x, y) => f.height * Math.exp(-(((x - f.x) / f.width) ** 2)) * (1 - f.plunge * (y / BLOCK.y1) ** 2);
/** How far folding has lifted the old beds at a place (negative: pushed down). */
export const uplift = (x, y) => bump(FOLD.anticline, x, y) + bump(FOLD.syncline, x, y);
/** Old erosion surface (angular unconformity) under the young beds. */
export const unconformity = (x, y) => DATUM + 9 * Math.sin(x * 0.006 + 1) + 5 * Math.sin(x * 0.013 + y * 0.004);
/** Base of the young unit i at a place: a gentle dip to the east. */
export const youngBase = (i, x, y) => (i === FIRST_OLD - 1 ? unconformity(x, y) : UNITS[i].base + x * 0.006 * i + 3 * Math.sin(x * 0.009 + i * 2));
/** x of the fault plane at a depth. */
export const faultX = (y, d) => FAULT.x + FAULT.strike * y + (d - DATUM) / Math.tan(FAULT.dip);
/** East of the plane = above it = hanging wall. The fault is older than the unconformity. */
export const inHangingWall = (x, y, d) => d > unconformity(x, y) && x > faultX(y, d);

/** Position of a point in the pile of old beds before folding and faulting: { x, y, s }. */
export function restore(x, y, d) {
  if (inHangingWall(x, y, d)) { x -= FAULT.dx; d -= FAULT.dd; }
  return { x, y, s: d - DATUM + uplift(x, y) };
}

/** Index of the unit at a point; -1 above the ground or below the block. */
export function unitIndexAt(x, y, d) {
  if (d < 0 || d > BLOCK.depth) return -1;
  for (let i = 0; i < FIRST_OLD; i++) if (d < youngBase(i, x, y)) return i;
  const { s } = restore(x, y, d);
  for (let i = UNITS.length - 1; i > FIRST_OLD; i--) if (s >= STRAT_TOP[i]) return i;
  return FIRST_OLD;
}
export const unitAt = (x, y, d) => { const i = unitIndexAt(x, y, d); return i < 0 ? null : UNITS[i]; };

/** 'gas' | 'oil' | 'water' in the reservoir sandstone, null elsewhere. */
export function fluidAt(x, y, d) {
  if (unitIndexAt(x, y, d) !== UNIT_INDEX[FLUIDS.unit]) return null;
  if (x > FLUIDS.xMax || d > FLUIDS.oilWater) return 'water';
  return d < FLUIDS.gasOil ? 'gas' : 'oil';
}

/** Depth of the top of unit i at a place; null where erosion or the fault has removed it. */
export function topOf(i, x, y) {
  if (i === 0) return 0;
  if (UNITS[i].young || i === FIRST_OLD) { const d = i === FIRST_OLD ? unconformity(x, y) : youngBase(i - 1, x, y); return i === FIRST_OLD && unitIndexAt(x, y, d + 0.01) !== i ? null : d; }
  const u = unconformity(x, y);
  const foot = DATUM + STRAT_TOP[i] - uplift(x, y);
  const hang = DATUM + STRAT_TOP[i] - uplift(x - FAULT.dx, y) + FAULT.dd;
  // the bed ends at the plane on both sides; between the two ends it is missing
  const d = x > faultX(y, hang) ? hang : x <= faultX(y, foot) ? foot : null;
  return d === null || d < u ? null : d;
}
/** Upper side of everything from unit i down: used when the beds above it are taken off. */
export function surfaceOf(i, x, y) {
  if (i <= 0) return 0;
  if (i <= FIRST_OLD) return i === FIRST_OLD ? unconformity(x, y) : youngBase(i - 1, x, y);
  const u = unconformity(x, y);
  const foot = DATUM + STRAT_TOP[i] - uplift(x, y);
  const hang = DATUM + STRAT_TOP[i] - uplift(x - FAULT.dx, y) + FAULT.dd;
  // between the ends of the bed on both sides the fault plane itself is laid bare
  const plane = DATUM + (x - FAULT.x - FAULT.strike * y) * Math.tan(FAULT.dip);
  return Math.max(u, Math.min(Math.max(foot, plane), hang));
}

/** Angle of the bedding in the section y = const, radians, positive = down to the east. */
export function dipAt(x, y, d) {
  const e = 1;
  if (d < unconformity(x, y)) return Math.atan((youngBase(1, x + e, y) - youngBase(1, x - e, y)) / (2 * e));
  const at = inHangingWall(x, y, d) ? x - FAULT.dx : x;
  return Math.atan(-(uplift(at + e, y) - uplift(at - e, y)) / (2 * e));
}

// ----------------------------------------------------------------------------- well
// vertical to the kick-off point, then a bend of constant radius, then straight on into the arch
export const WELL = { x: -150, y: 0, kickOff: 350, radius: 700, target: { x: FOLD.anticline.x, d: 1005 }, end: 1580 };
const wellPlan = (() => {
  const reach = WELL.x - WELL.target.x, drop = WELL.target.d - WELL.kickOff;
  let lo = 0, hi = Math.PI / 2; // inclination that leads from the end of the bend through the target
  for (let k = 0; k < 60; k++) {
    const a = (lo + hi) / 2;
    const rx = reach - WELL.radius * (1 - Math.cos(a)), rd = drop - WELL.radius * Math.sin(a);
    if (Math.atan2(rx, rd) > a) lo = a; else hi = a;
  }
  const inc = (lo + hi) / 2;
  const bendEnd = WELL.kickOff + WELL.radius * inc;
  const x1 = WELL.x - WELL.radius * (1 - Math.cos(inc)), d1 = WELL.kickOff + WELL.radius * Math.sin(inc);
  return { inc, bendEnd, x1, d1, length: bendEnd + (WELL.end - d1) / Math.cos(inc) };
})();
export const WELL_LENGTH = wellPlan.length;
export const WELL_INCLINATION = wellPlan.inc;

/** Point of the well at a measured depth (length along the hole): { x, y, d, inc }. */
export function wellAt(md) {
  const m = Math.max(0, Math.min(WELL_LENGTH, md));
  if (m <= WELL.kickOff) return { x: WELL.x, y: WELL.y, d: m, inc: 0 };
  if (m <= wellPlan.bendEnd) {
    const a = (m - WELL.kickOff) / WELL.radius;
    return { x: WELL.x - WELL.radius * (1 - Math.cos(a)), y: WELL.y, d: WELL.kickOff + WELL.radius * Math.sin(a), inc: a };
  }
  const l = m - wellPlan.bendEnd;
  return { x: wellPlan.x1 - l * Math.sin(wellPlan.inc), y: WELL.y, d: wellPlan.d1 + l * Math.cos(wellPlan.inc), inc: wellPlan.inc };
}

/** The path as it was planned before drilling. The real one (wellAt) swings around it; how far is drawn, not calculated. */
export function planAt(md) {
  const p = wellAt(md), s = Math.max(0, Math.min(WELL_LENGTH, md) - WELL.kickOff), off = 34 * Math.sin(s / 210) * Math.min(1, s / 260);
  return { x: p.x + off * Math.cos(p.inc), y: p.y, d: p.d + off * Math.sin(p.inc), inc: p.inc };
}

/** Units in the order in which the bit meets them: [{ i, id, from, to, top, base }] (from/to along the hole, top/base vertical). */
export const INTERVALS = (() => {
  const out = [];
  const idx = (m) => { const p = wellAt(m); return unitIndexAt(p.x, p.y, Math.max(0.001, p.d)); };
  let cur = idx(0), from = 0;
  const close = (to) => out.push({ i: cur, id: UNITS[cur].id, from, to, top: wellAt(from).d, base: wellAt(to).d });
  for (let m = 1; m <= WELL_LENGTH; m += 1) {
    const i = idx(m);
    if (i === cur) continue;
    let lo = m - 1, hi = m;
    for (let k = 0; k < 24; k++) { const c = (lo + hi) / 2; if (idx(c) === cur) lo = c; else hi = c; }
    close(hi);
    cur = i;
    from = hi;
  }
  close(WELL_LENGTH);
  return out;
})();
export const intervalAt = (md) => INTERVALS.find((v) => md < v.to) || INTERVALS[INTERVALS.length - 1];

// ----------------------------------------------------------------------------- logs
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (v, seed) => { const i = Math.floor(v), f = v - i, u = f * f * (3 - 2 * f); return (hash(i + seed) * (1 - u) + hash(i + 1 + seed) * u) * 2 - 1; };
export const TRACKS = ['gamma', 'res', 'dens', 'sonic'];
/**
 * Educational log response along the hole, 0 (low) .. 1 (high). Not a measurement: a level per rock
 * type, the effect of the fluid on resistivity and density, thin-bed variation, and the smearing
 * of a tool that sees about two metres of hole.
 */
export function logAt(md) {
  const sample = (m) => {
    const p = wellAt(m), i = unitIndexAt(p.x, p.y, Math.max(0.001, p.d)), u = UNITS[i], f = fluidAt(p.x, p.y, p.d);
    const v = { ...u.log };
    if (f === 'gas') { v.res = 0.93; v.dens -= 0.17; v.sonic += 0.1; } else if (f === 'oil') { v.res = 0.84; v.dens -= 0.05; }
    TRACKS.forEach((k, n) => { v[k] += 0.05 * smooth(m / 2.7, n * 91 + i * 17) + 0.035 * smooth(m / 11, n * 57 + i * 7); });
    return v;
  };
  const a = sample(md - 1), b = sample(md), c = sample(md + 1);
  return Object.fromEntries(TRACKS.map((k) => [k, Math.max(0, Math.min(1, (a[k] + 2 * b[k] + c[k]) / 4))]));
}
