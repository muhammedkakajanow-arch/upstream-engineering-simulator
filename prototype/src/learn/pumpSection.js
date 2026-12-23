// The mud pump cut open (ROADMAP 1d.8): content and motion. Structure and pure functions: no DOM,
// no three.js, no simulation. Texts: src/i18n/locales/<lang>/pump.json. ILLUSTRATIVE (Class C): one cylinder of a generic
// piston pump, proportions and lengths are chosen for the picture, the pace is slowed down.
// Nothing here calculates displacement, pressure or efficiency.

import { bindText, onLang, t } from '../i18n/i18n.js';
import { unspeakable } from './speakable.js';

/** Live bindings: importers always see these two in the current language. */
export let PUMP_NOTE = t('pump.note');
export let TRIPLEX = t('pump.triplex');
onLang(() => { PUMP_NOTE = t('pump.note'); TRIPLEX = t('pump.triplex'); });

// drawing units, x towards the fluid end, origin at the crankshaft
export const PUMP = { crank: 0.95, rod: 3.5, pistonOffset: 2.75, chamberX0: 7.55, chamberX1: 9.35, bore: 0.62, valveX: 8.55, suctionY: -1.25, dischargeY: 1.25, lift: 0.26, manifoldY: 2.75 };

export const PUMP_PARTS = ['crank', 'conrod', 'crosshead', 'piston', 'liner', 'suction', 'discharge', 'dampener']
  .map((id) => bindText({ id }, 'pump.parts.' + id, ['name', 'text']));

export const STAGES = {
  suction: bindText({}, 'pump.stages.suction', ['title', 'text']),
  discharge: bindText({}, 'pump.stages.discharge', ['title', 'text']),
};
export const WORN = bindText({}, 'pump.worn', ['title', 'text']);

/** Positions for a crank angle a (radians; 0 = piston at the fluid end). */
export function pumpPose(a) {
  const P = PUMP;
  const cx = P.crank * Math.cos(a), cy = P.crank * Math.sin(a);
  const head = cx + Math.sqrt(P.rod * P.rod - cy * cy);
  const v = -P.crank * Math.sin(a) - (P.crank * P.crank * Math.sin(a) * Math.cos(a)) / Math.sqrt(P.rod * P.rod - cy * cy);
  const vmax = P.crank * 1.04;
  const open = (x) => { const k = Math.min(1, Math.max(0, x / (0.45 * vmax))); return k * k * (3 - 2 * k); };
  return { pin: [cx, cy], crosshead: head, piston: head + P.pistonOffset, stage: v <= 0 ? 'suction' : 'discharge', suctionLift: open(-v), dischargeLift: open(v), speed: v / vmax };
}

const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
function along(pts, t) {
  const n = pts.length - 1;
  const k = Math.min(n - 1e-6, Math.max(0, t * n));
  return mix(pts[Math.floor(k)], pts[Math.floor(k) + 1], k - Math.floor(k));
}

/**
 * One mud particle for crank angle a. seed 0..1 spreads the particles. In the suction half they
 * run from the lower manifold into the cylinder, in the discharge half on to the outlet.
 * worn: some of them (kind 'leak') come back through the discharge valve during suction.
 */
export function pumpMud(a, seed, worn = false) {
  const P = PUMP;
  const TAU = Math.PI * 2;
  const c = (((a % TAU) + TAU) % TAU) / TAU; // 0..0.5 suction, 0.5..1 discharge
  const r1 = (seed * 7.13) % 1, r2 = (seed * 3.71) % 1, r3 = (seed * 5.39) % 1;
  const face = pumpPose(a).piston;
  const y = (r2 - 0.5) * 2 * (P.bore - 0.12), z = (r3 - 0.5) * 0.5;
  const rest = [face + 0.16 + r1 * (P.chamberX1 - 0.25 - face - 0.16), y, z];
  const spread = 0.55;
  const leak = worn && seed < 0.3;
  if (c < 0.5) {
    const t = Math.min(1, Math.max(0, (c / 0.5) * (1 + spread) - seed * spread));
    const path = leak ? [[P.valveX + 2.6, P.manifoldY, z], [P.valveX, P.manifoldY, z], [P.valveX + 0.34, P.dischargeY, z], rest]
      : [[P.valveX + (r1 - 0.5) * 2, -P.manifoldY, z], [P.valveX, -P.manifoldY + 0.2, z], [P.valveX + (r1 > 0.5 ? 0.34 : -0.34), P.suctionY, z], rest];
    return { pos: along(path, t), kind: leak ? 'leak' : 'in' };
  }
  const t = Math.min(1, Math.max(0, ((c - 0.5) / 0.5) * (1 + spread) - r1 * spread));
  return { pos: along([rest, [P.valveX + (r1 > 0.5 ? 0.34 : -0.34), P.dischargeY, z], [P.valveX + 0.2, P.manifoldY, z], [P.valveX + 3.4, P.manifoldY + (r2 - 0.5) * 0.5, z]], t), kind: 'out' };
}

/** Checks the texts of the current language; returns a list of problems (empty = valid). */
export function validatePumpSection() {
  const errors = [];
  const ids = new Set();
  for (const p of PUMP_PARTS) {
    if (ids.has(p.id)) errors.push(p.id + ': duplicate');
    ids.add(p.id);
  }
  const texts = [...PUMP_PARTS.map((p) => [p.id, p.name, p.text]), ...Object.entries(STAGES).map(([id, s]) => [id, s.title, s.text]), ['worn', WORN.title, WORN.text], ['triplex', TRIPLEX]];
  for (const [id, ...list] of texts) for (const x of list) if (!x || unspeakable(x)) errors.push(id + ': empty or cannot be spoken as written');
  return errors;
}
