// Training module "Making a connection" (ROADMAP 1h.7a): a stand of drill pipe comes from the racking board, is
// lowered into the pipe that hangs in the slips and screwed in by the iron roughneck; then the top drive takes the
// string again. The hoist is the one of ./hoist.js. ILLUSTRATIVE (Class C): heights are shares of the travel of the
// block, turning and tightening are shares of a finished joint without a torque value, and the refusals are logic of
// this training model. Real rigs have their own interlocks, equipment and procedures.
import { keysOf, round, toward } from '../machine.js';
import { HOIST_STATE, go, hookHelp, hoistCommands, hoistControls, hoistEffects, hoistHints, hoistReadouts, hoistRules, hoistScene, restHelp, stepHoist, viewHoist } from './hoist.js';

/** Heights of the block, 0..1. The scene is built for them: src/scene/opsBinding.js, test/connection.test.js. */
export const CONNECTION = Object.freeze({
  floor: 0.02, // lowest place of the block with the slips out: the joint is then where the wrench reaches it
  stand: 0.8907, // length of a stand
  gap: 0.0026, // the elevator holds the stand this far below the drive
  board: [0.795, 0.838], // here the elevator reaches the stand at the racking board
  lifts: 0.84, // above this the elevator lifts the stand off the floor
  clear: 0.9, // above this (counted from the lower joint) the end of the stand passes over the joint
  joint: 0.025, // highest place of the lower joint that the wrench reaches
  over: 0.1, // room under the drive that the wrench needs
});
const C = CONNECTION;
const SECONDS = { links: 2.5, door: 0.8, derrickman: 3, travel: 4, spin: 5, tighten: 4, pressure: 4 };
const HARD = 0.06; // speed above which the stand hits the joint hard
const DRY = 0.05;

export const CONNECTION_STATE = {
  ...HOIST_STATE, height: 0.12, seat: 0.12, slips: false, slipsPos: 0, connected: true, load: 1, rpmTarget: 60,
  pumps: false, pressure: 0, stub: 0, stand: 'rack', lean: 0, links: false, linksPos: 0, shut: false, shutPos: 0, holds: null,
  wrench: false, wrenchPos: 0, job: null, spin: 0, torque: 0, hit: 0,
};

/** What limits the way of the block besides crown and slips. */
function ends(s) {
  const floor = { floor: C.floor, onFloor: 'floor', rest: 1 };
  if (s.stand === 'held') {
    if (s.linksPos > 0.98) return { ...floor, low: C.board[0], onLow: 'stand' };
    // nothing slows the block down before the stand touches the joint: the driller has to
    return { ...floor, low: s.linksPos < 0.02 ? s.stub + C.stand - 0.1 : Math.min(s.height, s.stub + C.clear), onLow: 'box' };
  }
  if (s.connected) return floor;
  // a closed elevator holds what is screwed to the string or stands in the wrench: the block cannot leave
  if (s.holds === 'string' || (s.stand === 'stabbed' && s.holds && (s.spin > 0 || s.wrenchPos > DRY))) return { ...floor, top: s.seat + C.gap + 0.0005, onTop: 'elevator', low: s.seat, onLow: 'pipe' };
  if (s.wrenchPos > DRY && s.stand !== 'stabbed' && s.stand !== 'string') return { ...floor, low: s.stub + C.over, onLow: 'wrench' };
  if (s.shut && !s.holds) return { ...floor, low: s.seat + 0.028, onLow: 'shut' };
  return floor;
}

function step(s, dt) {
  s.pressure = toward(s.pressure, s.pumps ? 1 : 0, dt / SECONDS.pressure);
  s.linksPos = toward(s.linksPos, s.links ? 1 : 0, dt / SECONDS.links);
  s.shutPos = toward(s.shutPos, s.shut ? 1 : 0, dt / SECONDS.door);
  s.wrenchPos = toward(s.wrenchPos, s.wrench ? 1 : 0, dt / SECONDS.travel);
  if (s.job) {
    s[s.job] = toward(s[s.job], 1, dt / (s.job === 'spin' ? SECONDS.spin : SECONDS.tighten));
    if (s[s.job] >= 1) {
      if (s.job === 'torque') { s.stand = 'string'; if (s.holds) s.holds = 'string'; }
      s.job = null;
    }
  }
  // the derrickman brings the next stand to the open elevator, and takes it back when the block moves on
  const reach = s.linksPos >= 1 && !s.shut && !s.connected && Math.abs(s.v) < 0.005 && s.height >= C.board[0] && s.height <= C.board[1];
  if (s.stand === 'rack' || s.stand === 'leaned') { s.lean = toward(s.lean, reach ? 1 : 0, dt / SECONDS.derrickman); s.stand = s.lean >= 1 ? 'leaned' : 'rack'; }
  const fall = s.v;
  stepHoist(s, dt, ends(s));
  s.hit = 0;
  if (s.stand === 'held' && s.linksPos < 0.02 && s.height <= s.stub + C.stand + C.gap) {
    s.stand = 'stabbed';
    s.seat = round(s.stub + C.stand, 5);
    s.hit = fall < -HARD ? 1 : 0;
  } else if (s.stand === 'stabbed' && s.spin === 0 && s.holds && s.height > s.seat + C.gap + 0.002) { s.stand = 'held'; s.seat = s.stub; }
  if (s.stand === 'held' && s.height > C.lifts) s.load = 0.04; // the stand itself
}

const guard = (command, test) => ({ when: (s, arg) => (command.when ? command.when(s, arg) : null) || test(s, arg), do: command.do });
/** A closed elevator cannot go around the pipe: it stays open until the links hang straight. */
const inWay = (s) => (!s.holds && s.linksPos > 0.02 && (s.connected || s.height - s.seat < 0.028) ? 'pipeInWay' : null);
const away = (s) => (s.wrenchPos > DRY ? 'wrenchAtPipe' : null);
const commands = {
  ...hoistCommands,
  connect: guard(hoistCommands.connect, (s) => (s.stand === 'stabbed' ? 'jointLoose' : null)),
  disconnect: {
    when: (s) => hoistCommands.disconnect.when(s) || (s.pumps || s.pressure > DRY ? 'mudInString' : null),
    do(s) {
      hoistCommands.disconnect.do(s);
      if (s.height < 0.8) Object.assign(s, { stub: s.seat, stand: 'rack', lean: 0, spin: 0, torque: 0 }); // the string ends here: room for the next stand
    },
  },
  pullSlips: guard(hoistCommands.pullSlips, away),
  startRotation: guard(hoistCommands.startRotation, (s) => (s.shut ? 'turnInElevator' : null)),
  startPumps: { when: (s) => (s.pumps ? 'already' : !s.connected ? 'openEnd' : null), do: (s) => { s.pumps = true; } },
  stopPumps: { when: (s) => (s.pumps ? null : 'already'), do: (s) => { s.pumps = false; } },
  linksOut: { when: (s) => (s.links ? 'already' : s.holds === 'string' || s.stand === 'stabbed' ? 'elevatorHolds' : null), do: (s) => { s.links = true; } },
  linksIn: {
    when: (s) => (!s.links ? 'already' : s.stand !== 'held' ? (s.shut ? inWay(s) : null) : s.wrenchPos > DRY ? 'wrenchAtPipe' : s.stub > C.joint ? 'jointTooHigh' : s.height < s.stub + C.clear ? 'hitsJoint' : null),
    do: (s) => { s.links = false; },
  },
  closeElevator: {
    when: (s) => (s.shut ? 'already' : s.linksPos < 0.02 && (s.rotating || s.rpm > 0) ? 'turns' : s.stand === 'rack' && s.lean > 0 ? 'notYet' : s.links && s.linksPos > 0.3 ? null : inWay(s)),
    do(s) {
      s.shut = true;
      if (s.stand === 'leaned') { s.stand = 'held'; s.holds = 'stand'; } else if (s.linksPos < 0.02 && (s.connected || s.height - s.seat < 0.024)) s.holds = s.stand === 'stabbed' ? 'stand' : 'string';
    },
  },
  openElevator: {
    when: (s) => (!s.shut ? 'already' : (s.stand === 'held' && !(s.linksPos >= 1 && s.height <= C.lifts)) || (s.stand === 'stabbed' && s.spin < 1) ? 'standFalls' : null),
    do(s) { s.shut = false; s.holds = null; if (s.stand === 'held') { s.stand = 'leaned'; s.lean = 1; } },
  },
  wrenchIn: { when: (s) => (s.wrench ? 'already' : !s.slips ? 'needSlips' : s.stand === 'held' ? 'standSwings' : s.stub > C.joint && !s.connected ? 'jointTooHigh' : s.height < s.stub + C.over ? 'driveInWay' : null), do: (s) => { s.wrench = true; } },
  wrenchOut: { when: (s) => (!s.wrench ? 'already' : s.job ? 'wrenchWorks' : null), do: (s) => { s.wrench = false; } },
  spinIn: { when: (s) => (s.job ? 'wrenchWorks' : s.wrenchPos < 1 ? 'wrenchNotThere' : s.stand === 'string' ? 'tight' : s.stand !== 'stabbed' ? 'nothingThere' : s.spin >= 1 ? 'spunIn' : null), do: (s) => { s.job = 'spin'; } },
  tighten: { when: (s) => (s.job ? 'wrenchWorks' : s.wrenchPos < 1 ? 'wrenchNotThere' : s.stand === 'string' ? 'tight' : s.stand !== 'stabbed' ? 'nothingThere' : s.spin < 1 ? 'spinFirst' : null), do: (s) => { s.job = 'torque'; } },
};

const inBoard = (h) => h >= C.board[0] && h <= C.board[1];
function view(s) {
  const above = s.height - s.stub;
  return {
    ...viewHoist(s), pumps: s.pumps, pressurePercent: round(s.pressure * 100), dry: !s.pumps && s.pressure <= DRY,
    place: s.stand === 'held' && above >= C.clear ? 'clear' : inBoard(s.height) ? 'board' : s.height > C.board[1] ? 'above' : s.height <= C.joint ? 'floor' : 'between',
    stub: round(s.stub, 4), stand: s.stand, lean: round(s.lean, 2), standWord: s.stand === 'rack' && s.lean > 0 ? 'coming' : s.stand,
    links: s.links, linksPos: round(s.linksPos, 3), shut: s.shut, shutPos: round(s.shutPos, 2), holds: s.holds,
    wrench: s.wrench, wrenchPos: round(s.wrenchPos, 3), job: s.job, spin: round(s.spin, 3), torque: round(s.torque, 3), torquePercent: round(s.torque * 100),
    joint: s.stand === 'string' ? 'tight' : s.stand !== 'stabbed' ? 'open' : s.spin >= 1 ? 'spun' : s.spin > 0 ? 'turning' : 'stabbed', hit: s.hit > 0,
  };
}
const machine = { id: 'connection', initial: CONNECTION_STATE, commands, step, view };

const PLACE = { rack: 'rack', leaned: 'rack', held: 'elevator', stabbed: 'joint', string: null }; // where the picture has the stand
const LIMITS = { elevator: 'elevatorStops', wrench: 'wrenchStops', shut: 'shutStops', stand: 'standStops' };
const effects = (a, b) => [...hoistEffects(a, b), ...keysOf([
  ['pumpsStop', !b.pumps && a.pumps], ['pressureGone', b.dry && !a.dry], ['pumpsStart', b.pumps && !a.pumps],
  ['linksOut', b.links && !a.links], ['linksIn', !b.links && a.links],
  ['standComes', b.lean > 0 && a.lean === 0 && b.stand === 'rack'], ['standThere', b.stand === 'leaned' && a.stand === 'rack'], ['standBack', b.stand === 'rack' && a.stand === 'leaned'],
  ['closesOnStand', b.shut && !a.shut && b.holds === 'stand'], ['closesOnString', b.shut && !a.shut && b.holds === 'string'], ['closesEmpty', b.shut && !a.shut && !b.holds], ['elevatorOpens', !b.shut && a.shut],
  ['standLifts', b.stand === 'held' && b.height > C.lifts && !(a.stand === 'held' && a.height > C.lifts) && a.stand !== 'stabbed'],
  ['stabbed', b.stand === 'stabbed' && a.stand !== 'stabbed' && !b.hit], ['stabHard', b.stand === 'stabbed' && a.stand !== 'stabbed' && b.hit], ['liftedOut', b.stand === 'held' && a.stand === 'stabbed'],
  ['wrenchComes', b.wrench && !a.wrench], ['wrenchGoes', !b.wrench && a.wrench],
  ['spinning', b.job === 'spin' && a.job !== 'spin'], ['spun', b.spin >= 1 && a.spin < 1], ['tightening', b.job === 'torque' && a.job !== 'torque'], ['tight', b.torque >= 1 && a.torque < 1],
  ...Object.entries(LIMITS).map(([limit, key]) => [key, b.limit === limit && a.limit !== limit]),
])];
const rules = {
  ...hoistRules,
  lever: (v, arg) => (arg === -2 && v.stand === 'held' && v.linksPos < 0.5 ? 'stabFast' : hoistRules.lever(v, arg)),
  startRotation: (v) => (!v.slips && !v.pumps ? 'turnDry' : null),
};
const hints = {
  ...hoistHints, stopRotation: { cmd: 'stopRotation' }, spinsDown: { part: 'quill' }, stopPumps: { cmd: 'stopPumps' }, pressureFalls: {}, setSlips: { cmd: 'setSlips' }, givingWeight: { part: 'weight' }, disconnect: { cmd: 'disconnect' },
  openElevator: { cmd: 'openElevator' }, closeElevator: { cmd: 'closeElevator' }, linksOut: { cmd: 'linksOut' }, linksIn: { cmd: 'linksIn' }, linksMove: { part: 'links' }, derrickman: { part: 'board' },
  wrenchIn: { cmd: 'wrenchIn' }, wrenchOut: { cmd: 'wrenchOut' }, wrenchMoves: { part: 'wrench' }, wrenchWorks: { part: 'joint' }, spinIn: { cmd: 'spinIn' }, tighten: { cmd: 'tighten' }, startPumps: { cmd: 'startPumps' },
};

// ---- what is missing, for the guided lessons; each of them leads on from any state a learner may have got into
const quietHelp = (v) => (v.rotating ? 'stopRotation' : v.rpm > 0 ? 'spinsDown' : v.pumps ? 'stopPumps' : !v.dry ? 'pressureFalls' : null);
/** The block between two heights and at rest. */
const between = (v, lo, hi) => (v.height < lo ? go(v, 1, 'goingUp') : v.height > hi ? go(v, -1, 'goingDown') : restHelp(v));
/** The string down at working height; out of the slips first when they hold it higher. */
const lowHelp = (v) => (v.height > C.joint && v.slips ? hookHelp(v) : between(v, 0, C.joint));
/** ... and in the slips, quiet and without weight on the hook. */
const hangHelp = (v) => quietHelp(v) || (v.height > C.joint ? lowHelp(v) : !v.slips ? restHelp(v) || 'setSlips' : v.load > 0.02 ? go(v, -1, 'givingWeight') : null);
const parkHelp = (v) => (v.job ? 'wrenchWorks' : v.wrench ? 'wrenchOut' : v.wrenchPos > 0 ? 'wrenchMoves' : null);
const boardHelp = (v) => between(v, ...C.board);
/** The next stand from the board into the joint. */
const standHelp = (v) => {
  if (v.stand === 'stabbed' || v.stand === 'string') return null;
  if (v.connected) return hangHelp(v) || 'disconnect';
  if (v.stub > C.joint) return hookHelp(v); // hung too high: take it again
  if (parkHelp(v)) return parkHelp(v);
  if (v.stand === 'held') return v.links ? (v.place === 'clear' ? restHelp(v) || 'linksIn' : go(v, 1, 'goingUp')) : v.linksPos > 0 ? 'linksMove' : go(v, -1, 'goingDown');
  if (v.stand === 'leaned') return 'closeElevator';
  return v.shut ? 'openElevator' : !v.links ? boardHelp(v) || 'linksOut' : v.linksPos < 1 ? 'linksMove' : boardHelp(v) || 'derrickman';
};
/** The stand tight in the joint. */
const wrenchHelp = (v) => standHelp(v) || (v.job ? 'wrenchWorks' : !v.wrench ? 'wrenchIn' : v.wrenchPos < 1 ? 'wrenchMoves' : null);
const joinHelp = (v) => (v.stand === 'string' ? null : wrenchHelp(v) || (v.spin < 1 ? 'spinIn' : 'tighten'));
/** The string on the hook again. */
const takeHelp = (v) => (v.stand === 'held' || v.stand === 'stabbed' ? joinHelp(v) : parkHelp(v) || (v.shut && !v.holds ? 'openElevator' : hookHelp(v)));
const drillHelp = (v) => (v.shut ? 'openElevator' : !v.pumps ? 'startPumps' : !v.rotating ? 'startRotation' : !v.atRpm ? 'turning' : null);
const has = (v) => v.stand === 'held' || v.stand === 'stabbed';

const button = (id, cmd, part) => ({ id, kind: 'button', cmd, part });
const controls = [
  ...hoistControls.filter((c) => c.id !== 'rpm'),
  { id: 'pumps', kind: 'toggle', on: 'startPumps', off: 'stopPumps', field: 'pumps', words: 'pumps', part: 'string' },
  { id: 'links', kind: 'toggle', on: 'linksOut', off: 'linksIn', field: 'links', words: 'links', part: 'links' },
  { id: 'elevator', kind: 'toggle', on: 'closeElevator', off: 'openElevator', field: 'shut', words: 'elevator', part: 'elevator' },
  { id: 'wrench', kind: 'toggle', on: 'wrenchIn', off: 'wrenchOut', field: 'wrench', words: 'wrench', part: 'wrench' },
  button('spin', 'spinIn', 'joint'), button('tighten', 'tighten', 'joint'),
];
const HOIST = ['lever', 'brake'], TOP = [...HOIST, 'links', 'elevator'], WRENCH = ['wrench', 'spin', 'tighten'];
const HUNG = { height: 0.7, seat: 0, stub: 0, slips: true, slipsPos: 1, connected: false, load: 0 };
const DRILLING = { height: 0.12, seat: 0.12, rotating: true, rpm: 60, pumps: true, pressure: 1 };

export const connection = {
  id: 'connection',
  items: ['hs-iron-roughneck', 'hs-drill-floor', 'hs-racking-board'],
  parts: ['string', 'slips', 'joint', 'wrench', 'block', 'top_drive', 'quill', 'links', 'elevator', 'stand', 'board', 'lever', 'brake', 'weight'],
  textFrom: ['hoist'],
  machine, effects, rules, hints, controls,
  readouts: [
    hoistReadouts[0], { id: 'place', words: 'place' }, { id: 'stand', field: 'standWord', words: 'stand' }, { id: 'joint', words: 'joint' }, { id: 'torque', field: 'torquePercent', max: 100 },
    { id: 'load', field: 'loadPercent', max: 100 }, { id: 'pressure', field: 'pressurePercent', max: 100 }, { id: 'limit', field: 'limitWord', words: 'limit' },
  ],
  /**
   * moves and effects of the module `hoist`, and
   * moves   links 0 straight down .. 1 out to the board; elevator 0 open .. 1 closed; wrench 0 parked .. 1 at the pipe; wrench_lift 0..1 height of the
   *         joint above its lowest place (1: C.joint); rollers turns of the pipe; torque 0..1 (gauge); squeeze 0 | 1 the wrenches pull
   * effects stand null | 'rack' | 'elevator' | 'joint'; lean 0..1 from the board to the elevator; lifted: hangs in the elevator; stub 0..1 height of the
   *         pipe end in the slips; job null | 'spin' | 'torque'; spin, torque 0..1 of the joint; tight
   */
  scene(v) {
    const h = hoistScene(v);
    return {
      moves: { ...h.moves, pump_knob: 0.5, pump_lamp: v.pumps ? 1 : 0, links: v.linksPos, links_switch: v.links ? 1 : 0, elevator: v.shutPos, elevator_switch: v.shut ? 1 : 0, wrench: v.wrenchPos, wrench_switch: v.wrench ? 1 : 0,
        wrench_lift: round(Math.min(1, v.stub / C.joint), 3), rollers: v.job === 'spin' ? 1 : 0, squeeze: v.job === 'torque' ? 1 : 0, torque: v.torque },
      effects: {
        ...h.effects, stringHeight: v.connected ? v.height : v.stand === 'string' ? round(v.height - v.clear, 4) : v.stub,
        stand: PLACE[v.stand],
        lean: v.lean, lifted: v.stand === 'held' && v.height > C.lifts, stub: v.stub, job: v.job, spin: v.spin, torque: v.torque, tight: v.joint === 'tight',
      },
    };
  },
  lessons: [
    {
      id: 'works', mode: 'learn', start: { ...DRILLING, height: 0.06, seat: 0.06 },
      steps: [
        { id: 'why', part: 'string', demo: [3, ['stopRotation'], (v) => v.rpm === 0, ['stopPumps'], (v) => v.dry] },
        { id: 'hang', part: 'slips', demo: [['releaseBrake'], ['lever', -1], (v) => v.limit === 'floor' && v.block === 'still', ['lever', 0], 1, ['setSlips'], 2, ['lever', -1], (v) => v.load <= 0.02 && v.block === 'still', ['lever', 0], 1, ['disconnect']] },
        { id: 'board', part: 'board', demo: [['lever', 2], (v) => v.height > 0.66, ['lever', 1], (v) => v.height > 0.806, ['lever', 0], (v) => v.block === 'still', ['linksOut'], (v) => v.stand === 'leaned', ['closeElevator'], 1.5] },
        { id: 'stab', part: 'stand', demo: [['lever', 1], (v) => v.height > 0.912, ['lever', 0], (v) => v.block === 'still', ['linksIn'], (v) => v.linksPos === 0, 1, ['lever', -1], (v) => v.stand === 'stabbed' && v.block === 'still', ['lever', 0], 1] },
        { id: 'wrench', part: 'wrench', demo: [['wrenchIn'], (v) => v.wrenchPos === 1, 1, ['spinIn'], (v) => v.spin === 1, 1, ['tighten'], (v) => v.joint === 'tight', 1.5, ['wrenchOut'], (v) => v.wrenchPos === 0] },
        { id: 'take', part: 'quill', demo: [['connect'], 1.5, ['lever', 1], (v) => v.load >= 0.98, ['pullSlips'], ['lever', 0], (v) => v.block === 'still', ['openElevator'], 1, ['startPumps'], 2, ['startRotation'], (v) => v.atRpm] },
      ],
    },
    {
      id: 'hang', mode: 'guided', start: DRILLING, controls: [...HOIST, 'rotation', 'pumps', 'slips', 'connection'], readouts: ['height', 'place', 'load', 'pressure', 'limit'],
      steps: [
        { id: 'quiet', part: 'quill', goal: (v) => !quietHelp(v), help: quietHelp },
        { id: 'lower', part: 'string', goal: (v) => v.height <= C.joint && !restHelp(v), help: lowHelp },
        { id: 'slips', part: 'slips', goal: (v) => v.slips && v.load <= 0.02 && v.stub <= C.joint, help: hangHelp },
        { id: 'free', part: 'block', goal: (v) => !v.connected && v.clear >= C.over && !restHelp(v), help: (v) => (v.connected ? hangHelp(v) || 'disconnect' : v.clear < C.over ? go(v, 1, 'goingUp') : restHelp(v)) },
      ],
    },
    {
      id: 'stand', mode: 'guided', start: HUNG, controls: TOP, readouts: ['height', 'place', 'stand', 'limit'],
      steps: [
        { id: 'board', part: 'elevator', goal: (v) => has(v) || !boardHelp(v), help: boardHelp },
        { id: 'offer', part: 'board', goal: (v) => has(v) || v.stand === 'leaned', help: standHelp },
        { id: 'latch', part: 'elevator', goal: has, help: standHelp },
        { id: 'lift', part: 'stand', goal: (v) => has(v) && (!v.links || (v.place === 'clear' && !restHelp(v))), help: standHelp },
        { id: 'swing', part: 'links', goal: (v) => has(v) && v.linksPos === 0, help: standHelp },
        { id: 'stab', part: 'joint', hold: 1, goal: (v) => v.stand === 'stabbed' && !restHelp(v), help: (v) => standHelp(v) || restHelp(v) },
      ],
    },
    {
      id: 'join', mode: 'guided', readouts: ['height', 'joint', 'torque', 'load', 'pressure', 'limit'],
      start: { ...HUNG, height: round(C.stand + C.gap, 4), seat: C.stand, stand: 'stabbed', shut: true, shutPos: 1, holds: 'stand' },
      steps: [
        { id: 'come', part: 'wrench', goal: (v) => v.wrenchPos === 1 && !standHelp(v), help: wrenchHelp },
        { id: 'spin', part: 'joint', goal: (v) => v.stand === 'string' || (v.stand === 'stabbed' && v.spin === 1), help: joinHelp },
        { id: 'tighten', part: 'joint', goal: (v) => v.joint === 'tight', help: joinHelp },
        { id: 'leave', part: 'wrench', goal: (v) => v.wrenchPos === 0, help: parkHelp },
        { id: 'connect', part: 'quill', goal: (v) => v.connected, help: takeHelp },
        { id: 'weight', part: 'weight', goal: (v) => !v.slips && !restHelp(v), help: (v) => takeHelp(v) || restHelp(v) },
        { id: 'resume', part: 'elevator', hold: 2, goal: (v) => !v.slips && !drillHelp(v), help: (v) => takeHelp(v) || drillHelp(v) },
      ],
    },
    { id: 'practice', mode: 'practice', start: HUNG, discover: ['closesEmpty', 'shutStops', 'standBack', 'stabHard', 'liftedOut', 'elevatorStops', 'tight'] },
    {
      id: 'whole', mode: 'assess',
      start(rng) { const height = 0.06 + 0.03 * Math.floor(rng() * 5), rpm = 40 + 20 * Math.floor(rng() * 3); return { ...DRILLING, height, seat: height, rpm, rpmTarget: rpm }; },
      criteria: [
        { id: 'joined', repeat: 'join', test: ({ view: v }) => v.stand === 'string' && v.connected && !v.slips && v.load >= 0.98 },
        { id: 'ready', repeat: 'join', test: ({ view: v }) => v.stand === 'string' && !v.shut && !v.wrench && v.pumps && v.rotating },
        { id: 'noForce', repeat: 'hang', test: ({ refused }) => !['wouldDrop', 'mudInString', 'standFalls', 'jointLoose', 'pullNotConnected'].some((k) => refused(k)) },
        { id: 'softly', must: false, repeat: 'stand', test: ({ harm, seen }) => harm() === 0 && !seen('stabHard', 'hardStop', 'limitCrown', 'rides') },
        { id: 'noRefusal', must: false, repeat: 'stand', test: ({ refused }) => refused() === 0 },
      ],
    },
  ],
};
