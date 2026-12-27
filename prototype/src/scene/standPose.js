// Where a stand of drill pipe is while a connection is made (ROADMAP 1h.7a): on the floor at the racking board,
// leaning into the elevator, hanging in it, standing in the joint. Pure geometry in metres; the lesson model
// (src/ops/modules/connection.js) says what happens, the picture follows evenly. ILLUSTRATIVE (Class C).
import { CONNECTION } from '../ops/modules/connection.js';
import { BLOCK_HIGH, BLOCK_LOW, blockY } from './opsBinding.js';

export const STAND = {
  length: CONNECTION.stand * (BLOCK_HIGH - BLOCK_LOW),
  foot: [2.95, 7.05, 1.18], // its place at the racking board, beside the painted stands of the rig model
  box: 0.5, pin: 0.3, // lengths of the thick ends
  rise: 0.06, // so far a stand settles while it is screwed in
};
/** Links of the top drive (equipment/top_drive): their joint above the tip of the drive, their length, how far they swing. */
export const LINKS = { pivot: 1.14, length: 1.88, swing: 0.6, top: 0.66 }; // top: end of the pipe above the middle of the elevator
const TURNS = 6, WRENCH = 0.42;

/** Middle of the elevator for a block at height y (m) and links that are out by 0..1. */
export const elevatorAt = (y, out) => { const a = LINKS.swing * out; return [LINKS.length * Math.sin(a), y + LINKS.pivot - LINKS.length * Math.cos(a), 0]; };
const sub = (a, b) => a.map((v, i) => v - b[i]), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const smooth = (k) => k * k * (3 - 2 * k);
const ease = (from, to, dt, rate) => from + (to - from) * (1 - Math.exp(-rate * dt));

export const createStand = () => ({ hang: 0, foot: [STAND.foot[0], STAND.foot[2]], where: null });
/**
 * One picture further. fx: effects of the module `connection`; block: height of the block, m; links: 0..1; quill: angle of the string.
 * Returns { at: lower end, up: direction, turn: angle about its axis }, or null when no single stand is there.
 */
export function stepStand(s, fx, { block, links, quill = 0 }, dt) {
  if (!fx.stand) { s.where = null; return null; }
  const F = STAND.foot, E = elevatorAt(block, links);
  if (s.where === null) Object.assign(s, { hang: fx.stand === 'rack' || (fx.stand === 'elevator' && !fx.lifted) ? 0 : 1, foot: fx.stand === 'joint' ? [0, 0] : [F[0], F[2]] });
  s.where = fx.stand;
  if (fx.stand === 'joint') {
    s.foot = [0, 0]; s.hang = 1;
    return { at: [0, blockY(fx.stub) + STAND.rise * (1 - fx.spin), 0], up: [0, 1, 0], turn: quill + Math.PI * 2 * TURNS * (fx.spin - 1) - WRENCH * (1 - fx.torque) };
  }
  const up = fx.stand === 'elevator' && fx.lifted, to = up ? [E[0], E[2]] : [F[0], F[2]];
  s.hang = ease(s.hang, up ? 1 : 0, dt, 4);
  s.foot = s.foot.map((v, i) => ease(v, to[i], dt, 1.7)); // the crew leads the lower end over
  // standing: the foot on the floor, the pipe leans over to the elevator
  const along = E[1] - F[1], top = mix([F[0], F[1] + along, F[2]], [E[0], F[1] + along, E[2]], fx.stand === 'rack' ? smooth(fx.lean) : 1), lean = unit(sub(top, F));
  // hanging: the upper end above the elevator, the lower end swings under it
  const head = [E[0], E[1] + LINKS.top, E[2]], off = [head[0] - s.foot[0], head[2] - s.foot[1]], flat = Math.min(STAND.length, Math.hypot(...off)), free = unit([off[0], Math.sqrt(STAND.length ** 2 - flat ** 2), off[1]]);
  const hung = head.map((v, i) => v - free[i] * STAND.length), k = smooth(s.hang);
  return { at: mix(F, hung, k), up: unit(mix(lean, free, k)), turn: quill - Math.PI * 2 * TURNS - WRENCH };
}
