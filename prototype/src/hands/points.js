// What somebody on foot can take hold of at a machine (ROADMAP 1h.4). Plain data: the moves are those of the
// models in assets3d/equipment, the commands those of the training modules in src/ops. The hands only pass a
// command on; the machine decides what happens. ILLUSTRATIVE (Class C): a plausible arrangement, no real layout.
//
// how      wheel   both hands, one after the other, around the rim (r: radius of the rim, m)
//          lever   one hand at the end of a lever; tip: from the pivot to the grip at angle 0
//          pull    one hand around a bar that slides; bar: direction of the bar
//          flap    one hand around the grip of a cover; tip as for a lever
//                  hold, sweep: other angles than usual (./grip.js), for a wheel above the shoulders
//          press   the fingers of one hand on a button; deep: how far its top stands above the pivot
//          knob    the fingers around a knob or a turning switch; deep as for a button
// control  id of a control of the module (its present action is carried out) or
// cmd      one command of the module
// back     true: the part of the machine goes the other way when its value rises (closed = 1)
// behind   field of the machine view that must be true before a hand gets there; opener: the point that makes it so
// side     1 right hand, 0 left hand
// weight   the higher, the earlier it is offered among its neighbours
// keep     the hand stays on the lever until it is needed elsewhere or the person walks
// far      how far in front of it one stands, m
// stand    at a panel with several places to stand (`square`): the one for this control; without it the first one
// pitch    how far one looks down at it (`square`); without it as at the beginning
// only     field of the machine view that must be true for it to be offered: nothing to wash, no button for it; a tap on it still works
// nth      which one it is of several models of a kind that stand beside each other; without it the first one
// place    number of the place it is worked from, when one lesson has several of them (`apart`); walks: they are only some steps from each other
/** The control panel in the driller's cabin (equipment/driller_desk): the left hand has pumps, brake and slips, the right one the lever and the top drive. */
const DESK = [
  { id: 'lever', move: 'lever', how: 'lever', tip: [0, 0.123, 0], side: 1, control: 'lever', keep: true, weight: 0.3 },
  { id: 'brake', move: 'brake', how: 'lever', tip: [0, 0.151, 0], bar: [0, 0, 1], side: 0, control: 'brake', weight: 0.3 },
  { id: 'slips', move: 'slips', how: 'knob', deep: 0.024, side: 0, control: 'slips' },
  { id: 'connection', move: 'connection', how: 'knob', deep: 0.024, side: 1, control: 'connection' },
  { id: 'pumps_start', move: 'pumps_start', how: 'press', deep: 0.017, side: 0, cmd: 'start' },
  { id: 'pumps_stop', move: 'pumps_stop', how: 'press', deep: 0.034, side: 0, cmd: 'stop' },
  { id: 'pumps_rate', move: 'pumps_rate', how: 'knob', deep: 0.024, side: 0, control: 'rate' },
  { id: 'drive_start', move: 'drive_start', how: 'press', deep: 0.017, side: 1, cmd: 'startRotation' },
  { id: 'drive_stop', move: 'drive_stop', how: 'press', deep: 0.034, side: 1, cmd: 'stopRotation' },
  { id: 'drive_rate', move: 'drive_rate', how: 'knob', deep: 0.024, side: 1, control: 'rpm' },
].map((p) => ({ ...p, model: 'driller_desk' }));
/** Second panel, at the left hand (equipment/pipe_panel): elevator and iron roughneck. For it one takes a step to the left. */
const PIPE = [
  { id: 'links', move: 'links', how: 'knob', deep: 0.024, control: 'links' },
  { id: 'elevator', move: 'elevator', how: 'knob', deep: 0.024, control: 'elevator' },
  { id: 'wrench', move: 'roughneck', how: 'knob', deep: 0.024, control: 'wrench' },
  { id: 'spin', move: 'spin', how: 'press', deep: 0.017, cmd: 'spinIn' },
  { id: 'tighten', move: 'tighten', how: 'press', deep: 0.017, cmd: 'tighten' },
].map((p) => ({ ...p, model: 'pipe_panel', side: 0, stand: [-4.5, 7.07, 4.2] }));
/** At the desk one stands in one place in front of the whole panel (`square`): the body does not turn to each control, the eyes only a little. */
const AT_DESK = { desk: true, begin: { at: [-4.46, 7.07, 4.57], yaw: -Math.PI / 2, pitch: -0.9 }, near: 1.5, from: [-1, 0, 0], square: true };
/** The cones on the end tank (1h.7b): a panel for both banks, desander at the right hand, desilter at the left; the levers of the tips a step to each side. */
const CONES = [
  { id: 'start1', move: 'start1', how: 'press', deep: 0.017, side: 1, cmd: 'desanderOn' }, { id: 'stop1', move: 'stop1', how: 'press', deep: 0.034, side: 1, cmd: 'desanderOff' }, { id: 'wash1', move: 'wash1', how: 'press', deep: 0.017, side: 1, cmd: 'desanderClean', only: 'dirty1' },
  { id: 'start2', move: 'start2', how: 'press', deep: 0.017, side: 0, cmd: 'desilterOn' }, { id: 'stop2', move: 'stop2', how: 'press', deep: 0.034, side: 0, cmd: 'desilterOff' }, { id: 'wash2', move: 'wash2', how: 'press', deep: 0.017, side: 0, cmd: 'desilterClean', only: 'dirty2' },
].map((p) => ({ ...p, model: 'cone_panel' })).concat([
  { id: 'lever1', move: 'lever1', how: 'lever', tip: [0, 0.19, 0], side: 1, control: 'apex1', pitch: -0.28, stand: [3.78, 2.77, 14.08] }, { id: 'lever2', move: 'lever2', how: 'lever', tip: [0, 0.19, 0], side: 0, control: 'apex2', pitch: -0.28, stand: [4.86, 2.77, 14.08] },
].map((p) => ({ ...p, model: 'hydrocyclones' })));
/** The centrifuge on the tank at the other end of the row: its panel, and the valve of its feed line. */
const BOWL = [
  { id: 'start', move: 'start', how: 'press', deep: 0.017, side: 0, cmd: 'bowlOn' }, { id: 'stop', move: 'stop', how: 'press', deep: 0.034, side: 1, cmd: 'bowlOff' }, { id: 'wash', move: 'wash', how: 'press', deep: 0.017, side: 1, cmd: 'flush', only: 'inBowl' },
].map((p) => ({ ...p, model: 'bowl_panel', stand: [-20.4, 2.77, 13.14] })).concat({ id: 'feed_valve', model: 'centrifuge', move: 'feed_valve', how: 'lever', tip: [-0.155, 0, -0.012], bar: [1, 0, 0], side: 1, control: 'feed', pitch: -0.55, stand: [-21.92, 2.77, 13.5] }).map((p) => ({ ...p, place: 1 }));
/** The mud tanks (1h.7b2): a panel at the rail of the middle tank, and the levers of the valves, which stand above the rails of the decks on rods. */
const PITS = [1, 2, 3].flatMap((n) => [
  { id: 'start' + n, move: 'start' + n, how: 'press', deep: 0.017, side: n > 1 ? 1 : 0, cmd: 'startAgitator' + n }, { id: 'stop' + n, move: 'stop' + n, how: 'press', deep: 0.034, side: n > 1 ? 1 : 0, cmd: 'stopAgitator' + n },
]).concat([{ id: 'pump_start', move: 'pump_start', how: 'press', deep: 0.017, side: 1, cmd: 'startPump' }, { id: 'pump_stop', move: 'pump_stop', how: 'press', deep: 0.034, side: 1, cmd: 'stopPump' }]).map((p) => ({ ...p, model: 'pit_panel' }));
const TANK_LEVER = { model: 'tank_fittings', how: 'lever', pitch: -0.32 };
const TANK_VALVES = [
  ...[[2, 0, { stand: [-5.6, 2.77, 15] }], [3, 1, {}], [1, 2, {}]].map(([n, place, more]) => ({ ...TANK_LEVER, id: 'suction' + n, move: `tank${n}_suction`, tip: n === 1 ? [-0.27, 0.08, 0] : [0, 0.08, -0.27], side: 1, control: 'suction' + n, place, ...more })),
  ...[['equalizer12', 3], ['equalizer23', 4]].map(([id, place]) => ({ ...TANK_LEVER, id, move: id, tip: [-0.25, 0.058, 0], side: 0, control: id, place, pitch: -0.42 })),
];
/** The shaker (1h.7b2): a panel beside it, and a rack with new screens a step to the left. */
const SHAKER = [
  { id: 'start', move: 'start', how: 'press', deep: 0.017, side: 0, cmd: 'motorOn' }, { id: 'stop', move: 'stop', how: 'press', deep: 0.034, side: 0, cmd: 'motorOff' },
  { id: 'feed', move: 'feed', how: 'knob', deep: 0.024, side: 1, control: 'feed' }, { id: 'angle', move: 'angle', how: 'knob', deep: 0.024, side: 1, control: 'tilt' },
  ...['fine', 'coarse'].map((k) => ({ id: 'screen_' + k, move: 'screen_' + k, how: 'pull', bar: [0, 0, 1], tip: [0, 0.565, 0.42], side: 0, cmd: k === 'fine' ? 'fitFine' : 'fitCoarse', pitch: -0.95, stand: [-1.3, 2.77, 13.75] })),
].map((p) => ({ ...p, model: 'shaker_panel' }));
/** The mixing hopper (1h.7g): panel, gate and water valve in front of it; a step to the right the table with the sacks, the mask on its hook and the cup at the tank. */
const HOPPER = [
  { id: 'start', model: 'hopper_panel', move: 'start', how: 'press', deep: 0.017, side: 0, cmd: 'pumpOn' }, { id: 'stop', model: 'hopper_panel', move: 'stop', how: 'press', deep: 0.034, side: 0, cmd: 'pumpOff' },
  { id: 'shake', model: 'hopper_panel', move: 'shake', how: 'press', deep: 0.017, side: 0, cmd: 'shake' },
  { id: 'gate', move: 'gate', how: 'lever', tip: [-0.206, 0.301, 0.03], side: 1, control: 'gate', pitch: -0.72 },
  { id: 'water', move: 'water', how: 'lever', tip: [0.15, 0, 0.02], side: 0, control: 'water', named: true, pitch: -0.72, stand: [-28.2, 0, 14.72] },
  { id: 'mask', move: 'mask', how: 'pull', bar: [1, 0, 0], tip: [0, 0.05, 0.05], side: 1, control: 'mask', pitch: -0.72, place: 1 },
  ...['barite', 'clay'].map((k) => ({ id: 'sack_' + k, move: 'sack_' + k, how: 'pull', bar: [1, 0, 0], tip: [k === 'clay' ? -0.06 : 0, 0.02, 0.26], side: 1, cmd: k === 'clay' ? 'pourClay' : 'pourBarite', pitch: -0.5, place: 1 })),
  { id: 'cup', move: 'cup', how: 'pull', bar: [0, 1, 0], tip: [-0.06, 0.06, 0], side: 1, cmd: 'sample', pitch: -0.62, place: 2 },
].map((p) => ({ model: 'mixing_hopper', ...p }));
/** The control unit of the preventers (1h.7c): three levers side by side, the last one under a hood; the switches of the pumps a step to the left, the valve of the bottles a step to the right. */
const CLOSING = [
  ...['annular', 'pipe', 'blind'].map((n) => ({ id: 'lever_' + n, move: 'lever_' + n, how: 'lever', tip: [0, 0.15, 0.06], side: 1, control: n === 'annular' ? n : n + 'Rams', turns: true, ...(n === 'blind' && { behind: 'coverOpen', opener: 'cover' }) })),
  { id: 'cover', move: 'cover', how: 'flap', tip: [0, -0.311, 0.046], bar: [1, 0, 0], side: 1, control: 'cover' },
  ...['electric', 'air'].map((n) => ({ id: n, move: n, how: 'lever', tip: [0, 0, 0.034], bar: [0, 1, 0], side: 0, control: n, named: true, stand: [12.62, 0, -8.74] })),
  { id: 'bank', move: 'bank', how: 'lever', tip: [0, 0.135, 0.006], side: 1, control: 'bank', named: true, stand: [13.3, 0, -8.74] },
].map((p) => ({ ...p, model: 'accumulator' }));
/** The choke manifold (1h.7c): the lines are worked from both sides, the valve towards the flare from its end, the remote choke from its panel on the drill floor. */
const VALVE = (n, place, more = {}) => ({ id: 'valve' + n, model: 'choke_manifold', move: 'valve_' + n, how: 'wheel', r: n > 6 ? 0.13 : 0.15, control: 'valve' + n, named: true, place, ...more });
const MANIFOLD = [
  VALVE(1, 0), VALVE(2, 0), VALVE(7, 0, { pitch: -0.2, hold: 90, sweep: 74, stand: [10.08, 0, 3.66] }), VALVE(8, 0, { pitch: -0.2, hold: 90, sweep: 74, stand: [10.46, 0, 3.66] }), VALVE(3, 0, { stand: [12.12, 0, 3.72] }),
  { id: 'choke_hand', model: 'choke_manifold', move: 'choke_hand', how: 'wheel', r: 0.17, control: 'hand', place: 0, stand: [11.4, 0, 3.4] },
  VALVE(4, 1), VALVE(5, 1), VALVE(6, 1, { stand: [12.12, 0, 6.72] }), VALVE(9, 2),
  { id: 'narrower', model: 'choke_panel', move: 'narrower', how: 'press', deep: 0.017, side: 0, cmd: 'farNarrower', place: 3 }, { id: 'wider', model: 'choke_panel', move: 'wider', how: 'press', deep: 0.017, side: 1, cmd: 'farWider', place: 3 },
];
/** The panel of the test separator on the production platform (1h.7d2): what opens and shuts the well at the left hand, valves above, emergency button at the right.
 *  A switch with four places is turned straight to one of them. The button that stops everything stays in; to let it out one takes hold of it. */
const SEPARATOR = [
  ...['well', 'inlet'].flatMap((n) => ['open', 'shut'].map((k) => ({ id: `${n}_${k}`, move: `${n}_${k}`, how: 'press', deep: 0.017, side: 0, named: true, cmd: (k === 'open' ? 'open' : 'close') + (n === 'well' ? 'Well' : 'Inlet') }))),
  { id: 'narrower', move: 'narrower', how: 'press', deep: 0.017, side: 1, cmd: 'chokeNarrower' }, { id: 'wider', move: 'wider', how: 'press', deep: 0.017, side: 1, cmd: 'chokeWider' },
  ...['gas', 'oil', 'water'].map((n) => ({ id: n, move: n, how: 'knob', deep: 0.024, side: 0, control: n, named: true })),
  { id: 'test', move: 'test', how: 'press', deep: 0.017, side: 1, control: 'test', named: true }, { id: 'reset', move: 'reset', how: 'press', deep: 0.017, side: 1, control: 'reset', named: true },
  { id: 'stop', move: 'stop', how: 'press', deep: 0.034, side: 1, cmd: 'stop', named: true }, { id: 'release', move: 'stop', how: 'knob', deep: 0.024, side: 1, cmd: 'release', named: true },
].map((p) => ({ ...p, model: 'separator_panel' }));
/** The export pumps of the platform (1h.7d3), worked from the side where the wheels are: valves at the inlet end, the post with the buttons some steps along the motor; and the panel of the oil meters. */
const PUMP = (n, nth) => {
  const x = -72.25, z = 3.75 - 2.7 * nth, post = { model: 'pump_post', how: 'press', named: true, pitch: -0.72, stand: [-69.55, 0, 4.32 - 2.7 * nth] };
  return [
    { id: 'suction' + n, model: 'export_pump', move: 'suction', how: 'wheel', r: 0.17, control: 'suction' + n, named: true, pitch: -0.82 },
    { id: 'outlet' + n, model: 'export_pump', move: 'outlet', how: 'wheel', r: 0.16, control: 'out' + n, pitch: -0.2 },
    { id: 'vent' + n, model: 'export_pump', move: 'vent', how: 'lever', tip: [0.125, 0, 0.021], bar: [1, 0, 0], side: 1, control: 'vent' + n, named: true, pitch: -0.72, stand: [-71.2, 0, z] },
    { ...post, id: 'start' + n, move: 'start', deep: 0.017, side: 0, cmd: 'start' + n }, { ...post, id: 'stop' + n, move: 'stop', deep: 0.034, side: 1, cmd: 'stop' + n },
  ].map((p) => ({ stand: [x, 0, z], ...p, nth, place: nth }));
};
const EXPORT = [...PUMP('A', 0), ...PUMP('B', 1), { id: 'meter', model: 'meter_panel', move: 'selector', how: 'knob', deep: 0.024, side: 1, control: 'meter', named: true, place: 2 }];
/** The panel of the wells (1h.7i): oil pump and the three valves of the well at the left hand, the manifold, the inhibitor and the two buttons at the right one; the choke is turned at the tree itself. */
const WELLS = [
  ...['pump', 'deep', 'master'].map((id) => ({ id, how: 'knob', deep: 0.024, side: 0, control: id, named: true, stand: [-88.94, 0, 9.37] })), { id: 'wing', how: 'knob', deep: 0.024, side: 0, control: 'wing', named: true }, ...['main', 'test', 'inject'].map((id) => ({ id, how: 'knob', deep: 0.024, side: 1, control: id, named: true })),
  { id: 'reset', how: 'press', deep: 0.017, side: 1, control: 'reset', named: true }, { id: 'stop', how: 'press', deep: 0.034, side: 1, cmd: 'stop', named: true }, { id: 'release', move: 'stop', how: 'knob', deep: 0.024, side: 1, cmd: 'release', named: true, stand: [-88.94, 0, 8.7] },
  { id: 'choke', model: 'well_tree', how: 'wheel', r: 0.155, control: 'choke', place: 1 },
].map((p) => ({ model: 'well_panel', move: p.id, ...p }));
/** The gas compressor (1h.7h): oil, motor and inlet at the left hand, the line back in the middle, outlet, second fan and the two buttons of the protection at the right; the hand drain at the vessel. */
const COMPRESSOR = [
  { id: 'pump', how: 'knob', deep: 0.024, side: 0, control: 'pump', named: true }, { id: 'start', how: 'press', deep: 0.017, side: 0, cmd: 'start', named: true }, { id: 'stop', how: 'press', deep: 0.034, side: 0, cmd: 'stop', named: true },
  { id: 'inlet', how: 'knob', deep: 0.024, side: 0, control: 'inlet', named: true }, { id: 'back', how: 'knob', deep: 0.024, side: 1, control: 'back' }, { id: 'outlet', how: 'knob', deep: 0.024, side: 1, control: 'outlet', named: true },
  { id: 'fan', how: 'knob', deep: 0.024, side: 1, control: 'fan', named: true }, { id: 'ack', how: 'press', deep: 0.017, side: 1, control: 'ack', named: true }, { id: 'reset', how: 'press', deep: 0.017, side: 1, control: 'reset', named: true },
  { id: 'drain', model: 'compressor', how: 'lever', tip: [-0.125, 0, -0.021], bar: [1, 0, 0], side: 1, control: 'drain', named: true, place: 1 },
].map((p) => ({ model: 'compressor_panel', move: p.id, ...p }));
/** The switch house (1h.7e): the cabinet of each generator, between them the needle; then lights and drives, the switch of the top drive two steps further on.
 *  The knobs stand on upright doors, so the hand comes from the front and turns with them. */
const KNOB = { how: 'lever', tip: [0, 0, 0.034], bar: [0, 1, 0], pitch: -0.42 }, DOORS_Z = 5.17;
const CABINETS = [
  ...['A', 'B'].flatMap((n, i) => {
    const k = n.toLowerCase(), at = { stand: [i ? -31.12 : -32.5, 0.2, DOORS_Z], named: true, place: 0 };
    return [
      { ...at, id: 'start' + n, move: 'start_' + k, how: 'press', deep: 0.017, side: 0, cmd: 'start' + n, pitch: -0.62 }, { ...at, id: 'stop' + n, move: 'stop_' + k, how: 'press', deep: 0.017, side: 0, cmd: 'stop' + n, pitch: -0.62 },
      { ...at, ...KNOB, id: 'trim' + n, move: 'knob_' + k, side: 0, control: 'trim' + n }, { ...at, ...KNOB, id: 'switch' + n, move: 'switch_' + k, side: 1, control: 'switch' + n },
    ];
  }),
  { ...KNOB, id: 'lights', move: 'lights', side: 0, control: 'lights', named: true, place: 1, stand: [-29.05, 0.2, DOORS_Z] },
  { ...KNOB, id: 'pumps', move: 'pumps', side: 1, control: 'pumps', place: 1 },
  { ...KNOB, id: 'top', move: 'top', side: 1, control: 'top', named: true, place: 1, stand: [-26.95, 0.2, DOORS_Z] },
].map((p) => ({ ...p, model: 'switchboard' }));
/** Alarm and fire water (1h.7f): the panel on the wall of the control room, the panel of the fire pump and the lever of the water valve, both one deck lower.
 *  The panel stands upright: its two switches are turned from the front like those of the switch house. */
const SAFETY = [
  ...[['quiet', 0, 0.017], ['siren', 0, 0.017], ['stop', 0, 0.034], ['reset', 1, 0.017]].map(([id, side, deep]) => ({ id, move: id, how: 'press', deep, side, control: id, named: true, model: 'safety_panel', place: 0 })),
  ...['vent', 'water'].map((id) => ({ id, move: id, how: 'lever', tip: [0.034, 0, 0], bar: [0, 1, 0], side: 1, control: id, named: true, model: 'safety_panel', place: 0 })),
  { id: 'start', move: 'start', how: 'press', deep: 0.017, side: 0, cmd: 'startPump', named: true, model: 'fire_pump_panel', place: 1 }, { id: 'end', move: 'stop', how: 'press', deep: 0.017, side: 1, cmd: 'stopPump', named: true, model: 'fire_pump_panel', place: 1 },
  { id: 'lever', move: 'valve', how: 'lever', tip: [0, 0.24, 0], bar: [0, 1, 0], side: 0, control: 'water', named: true, model: 'deluge', place: 2 },
];
/** Muster area and lifeboat (1h.7f2), without anybody aboard: the board with the tags, the winch, the lever of the strap at the bow and the one at the stern. The boat itself is worked from its seat, with the buttons on the screen. */
const MUSTER = [
  ...[['sound', 1, 'back'], ['count', 1, 'gathered'], ['call', 0, 'gathered']].map(([id, side, only]) => ({ id, move: id, how: 'press', deep: 0.017, side, cmd: id, named: true, only, model: 'muster_board', place: 0, pitch: -0.62 })),
  { id: 'report', move: 'report', how: 'lever', tip: [0, 0.003, -0.034], bar: [0, 1, 0], side: 1, control: 'report', named: true, only: 'counted', model: 'muster_board', place: 0, pitch: -0.3 },
  { id: 'brake', move: 'brake', how: 'lever', tip: [0, -0.172, -0.67], bar: [1, 0, 0], side: 0, control: 'brake', named: true, model: 'boat_station', place: 1, stand: [-47.1, 0, 22.3], pitch: -0.75 },
  { id: 'hoist', move: 'hoist', how: 'press', deep: 0.017, side: 1, control: 'hoist', named: true, model: 'boat_station', place: 1, stand: [-48.2, 0, 22.35], pitch: -0.72 },
  ...[['gripe1', 2], ['gripe2', 3]].map(([id, place]) => ({ id, move: id, how: 'lever', tip: [0, 0.31, -0.056], bar: [1, 0, 0], side: 1, control: id, named: true, model: 'boat_station', place })),
];
/** Helideck (1h.7f3): the sloping panel beside the deck, to the left what comes before the landing, to the right what comes after it; and the valve between the monitors. */
const HELIDECK = [
  { id: 'wind', move: 'wind', how: 'knob', deep: 0.024, side: 0, control: 'wind', named: true, model: 'deck_panel', place: 0 }, { id: 'red', move: 'red', how: 'knob', deep: 0.024, side: 0, control: 'red', named: true, model: 'deck_panel', place: 0 },
  ...[['no', 1], ['clear', 1], ['crane', 0], ['sweep', 0], ['posts', 0], ['chocks', 1, 'stands'], ['out', 1, 'stands'], ['in', 1, 'stands']].map(([id, side, only]) => ({ id, move: id, how: 'press', deep: 0.017, side, control: id, named: true, only, model: 'deck_panel', place: 0 })),
  { id: 'foam', move: 'foam', how: 'lever', tip: [0, 0.23, 0], bar: [0, 1, 0], side: 1, control: 'foam', named: true, model: 'helideck_gear', place: 1 },
];
export const HANDS = {
  mudPump: {
    /** One place for every machine of this kind, by the number of the machine: where one begins to work. */
    begin: { at: [-10.2, 0.62, 22.6], yaw: Math.PI / 2 },
    /** So near (m) the work on foot is offered. */
    near: 3.2,
    /** Direction from the controls to the person, in the model. */
    from: [1, 0, 0],
    /** Machines of this kind on the site: the place in the catalogue and how far each stands from the first one. */
    machines: [{ item: 'hs-mud-pump-1', offset: [0, 0, 0] }, { item: 'hs-mud-pump-2', offset: [10, 0, 0] }],
    points: [
      { id: 'suction_valve', model: 'mud_pump', move: 'suction_valve', how: 'wheel', r: 0.17, control: 'suction' },
      { id: 'discharge_valve', model: 'mud_pump', move: 'discharge_valve', how: 'wheel', r: 0.2, hold: 112, sweep: 64, far: 0.38, control: 'discharge' },
      { id: 'bleed_valve', model: 'mud_pump', move: 'bleed_valve', how: 'lever', tip: [0.045, 0, 0.2], side: 0, control: 'bleed' },
      { id: 'relief', model: 'mud_pump', move: 'relief_reset', how: 'pull', bar: [0, 0, 1], side: 1, control: 'resetRelief' },
      { id: 'stop', model: 'pump_control', move: 'stop', how: 'press', deep: 0.048, side: 1, cmd: 'stop' },
      { id: 'cover', model: 'pump_control', move: 'cover', how: 'flap', tip: [0.049, 0.161, 0], bar: [0, 0, 1], side: 1, control: 'cover' },
      { id: 'start', model: 'pump_control', move: 'start', how: 'press', deep: 0.018, side: 1, cmd: 'start', behind: 'coverOpen', opener: 'cover' },
      { id: 'slower', model: 'pump_control', move: 'slower', how: 'press', deep: 0.018, side: 1, cmd: 'rateDown', behind: 'coverOpen', opener: 'cover' },
      { id: 'faster', model: 'pump_control', move: 'faster', how: 'press', deep: 0.018, side: 1, cmd: 'rateUp', behind: 'coverOpen', opener: 'cover' },
    ],
  },
  cabin: { ...AT_DESK, machines: [{ item: 'hs-driller-cabin', offset: [0, 0, 0] }], points: DESK },
  hoist: { ...AT_DESK, machines: [{ item: 'hs-drawworks', offset: [0, 0, 0] }], points: DESK.filter((p) => !p.id.startsWith('pumps_')) },
  connection: {
    ...AT_DESK, machines: [{ item: 'hs-iron-roughneck', offset: [0, 0, 0] }],
    points: [...DESK.filter((p) => !p.id.endsWith('_rate')).map((p) => (p.id === 'pumps_start' ? { ...p, cmd: 'startPumps' } : p.id === 'pumps_stop' ? { ...p, cmd: 'stopPumps' } : p)), ...PIPE],
  },
  // Several places (`apart`): a point with `place` belongs to that one of the list, the others to the first one. A place is a machine
  // some way off the first one (`offset`), or is given by itself: at, yaw, pitch, from; part: a part of the module, for its name.
  solids: {
    begin: { at: [4.32, 2.77, 14.05], yaw: Math.PI, pitch: -0.8 }, near: 1.6, from: [0, 0, -1], square: true, apart: true,
    machines: [{ item: 'hs-hydrocyclones', offset: [0, 0, 0] }, { item: 'hs-centrifuge', offset: [-24.72, 0, -0.91] }], points: [...CONES, ...BOWL],
  },
  tanks: {
    begin: { at: [-4.55, 2.77, 14.75], yaw: Math.PI, pitch: -0.88 }, near: 1.4, from: [0, 0, -1], square: true, apart: true,
    machines: [
      { item: 'hs-mud-tanks', offset: [0, 0, 0], part: 'panel' }, { item: 'hs-mud-tanks', at: [-17.35, 2.77, 15], part: 'tank3_suction' }, { item: 'hs-mud-tanks', at: [-1.45, 2.77, 15], part: 'tank1_suction' },
      { item: 'hs-mud-tanks', at: [-2.875, 2.77, 14], yaw: 0, from: [0, 0, 1], part: 'equalizer12' }, { item: 'hs-mud-tanks', at: [-14.625, 2.77, 14], yaw: 0, from: [0, 0, 1], part: 'equalizer23' },
    ],
    points: [...PITS, ...TANK_VALVES],
  },
  closing: { begin: { at: [12.95, 0, -8.74], yaw: 0, pitch: -0.42 }, near: 1.6, from: [0, 0, 1], square: true, machines: [{ item: 'hs-bop-accumulator', offset: [0, 0, 0] }], points: CLOSING },
  manifold: {
    begin: { at: [10.25, 0, 3.55], yaw: Math.PI, pitch: -0.5 }, near: 1.8, from: [0, 0, -1], square: true, apart: true,
    machines: [
      { item: 'hs-choke-manifold', offset: [0, 0, 0], part: 'choke_hand' }, { item: 'hs-choke-manifold', at: [10.26, 0, 6.85], yaw: 0, from: [0, 0, 1], part: 'choke_far' },
      { item: 'hs-choke-manifold', at: [14.5, 0, 6.035], yaw: Math.PI / 2, from: [1, 0, 0], part: 'flare_line' }, { item: 'hs-choke-manifold', at: [-2.42, 7.07, 5.9], yaw: Math.PI / 2, pitch: -0.72, from: [1, 0, 0], part: 'panel', clear: true }, // clear: on a narrow screen no drawing in front of the gauges here
    ],
    points: MANIFOLD,
  },
  // at sea; places are counted in the world, like the walker
  // narrow: how much farther down one looks on a narrow screen; bend: how much farther down with every metre that the head comes nearer; turn: how far the eyes turn to a control on a narrow screen, 1: all the way; aside: the drawing of the vessel, which lies above the switches, goes out of the way of the hand that works
  separator: { environment: 'offshore', narrow: 0.12, bend: 0.4, turn: 0.95, aside: true, begin: { at: [-88.95, 0, 13.27], yaw: Math.PI, pitch: -0.62 }, near: 1.6, from: [0, 0, -1], square: true, machines: [{ item: 'hs-pf-test-separator', offset: [0, 0, 0] }], points: SEPARATOR },
  export: {
    environment: 'offshore', narrow: 0.12, bend: 0.4, turn: 0.95, aside: true, apart: true, begin: { at: [-72.25, 0, 3.75], yaw: 0, pitch: -0.5 }, near: 1.8, from: [0, 0, 1], square: true,
    machines: [{ item: 'hs-pf-export-pumps', offset: [0, 0, 0], name: 'runA' }, { item: 'hs-pf-export-pumps', offset: [0, 0, -2.7], name: 'runB' }, { item: 'hs-pf-metering', at: [-79.52, 0, -0.74], pitch: -0.72, part: 'selector' }],
    points: EXPORT,
  },
  wells: {
    environment: 'offshore', narrow: 0.12, bend: 0.4, turn: 0.95, aside: true, apart: true, begin: { at: [-88.94, 0, 8.95], yaw: Math.PI / 2, pitch: -0.5 }, near: 1.8, from: [1, 0, 0], square: true,
    machines: [{ item: 'hs-pf-well-panel', offset: [0, 0, 0], part: 'lamps' }, { item: 'hs-pf-wells', at: [-84.02, 0, 11.6], part: 'choke', pitch: -0.3 }],
    points: WELLS,
  },
  compressor: {
    environment: 'offshore', narrow: 0.12, bend: 0.4, turn: 0.95, aside: true, apart: true, begin: { at: [-84.65, 7, -0.72], yaw: Math.PI, pitch: -0.5 }, near: 1.8, from: [0, 0, -1], square: true,
    machines: [{ item: 'hs-pf-compressors', offset: [0, 0, 0], part: 'tiles' }, { item: 'hs-pf-compressors', at: [-81.02, 7, 1.0], part: 'drain', pitch: -0.6 }],
    points: COMPRESSOR,
  },
  safety: {
    environment: 'offshore', narrow: 0.12, bend: 0.4, turn: 0.95, aside: true, apart: true, begin: { at: [-62.29, 7, -1.42], yaw: Math.PI / 2, pitch: -0.32 }, near: 1.8, from: [1, 0, 0], square: true,
    machines: [{ item: 'hs-pf-control', offset: [0, 0, 0], part: 'panel' }, { item: 'hs-pf-fire-pump', at: [-60.62, 0, 11.83], yaw: Math.PI, pitch: -0.72, from: [0, 0, -1], part: 'pump_panel' }, { item: 'hs-pf-fire-pump', at: [-67.4, 0, 10.6], yaw: Math.PI, pitch: -0.5, from: [0, 0, -1], part: 'water_valve' }],
    points: SAFETY,
  },
  muster: {
    environment: 'offshore', narrow: 0.12, bend: 0.4, turn: 0.95, aside: true, apart: true, begin: { at: [-49.9, 0, 22.7], yaw: Math.PI, pitch: -0.4 }, near: 1.8, from: [0, 0, -1], square: true,
    machines: [{ item: 'hs-pf-lifeboats', offset: [0, 0, 0], part: 'board' }, { item: 'hs-pf-lifeboats', at: [-47.6, 0, 22.3], part: 'winch', pitch: -0.7 }, { item: 'hs-pf-lifeboats', at: [-45.1, 0, 22.6], part: 'gripe1', pitch: -0.4 }, { item: 'hs-pf-lifeboats', at: [-50.5, 0, 22.6], part: 'gripe2', pitch: -0.4 }],
    points: MUSTER,
  },
  helideck: {
    environment: 'offshore', narrow: 0.12, bend: 0.4, turn: 0.95, aside: true, apart: true, begin: { at: [-52.9, 20.9, 9.15], yaw: -Math.PI / 2, pitch: -0.62 }, near: 1.6, from: [-1, 0, 0], square: true,
    machines: [{ item: 'hs-pf-helideck', offset: [0, 0, 0], part: 'panel' }, { item: 'hs-pf-helideck', at: [-52.55, 20.9, 10.6], part: 'foam', pitch: -0.7 }],
    points: HELIDECK,
  },
  power: {
    begin: { at: [-31.8, 0.2, 5.2], yaw: 0, pitch: -0.3 }, near: 1.7, from: [0, 0, 1], square: true, apart: true, aside: true, turn: 0.95,
    machines: [{ item: 'hs-vfd-house', offset: [0, 0, 0], part: 'switch' }, { item: 'hs-vfd-house', at: [-28.62, 0.2, 5.17], part: 'drives' }], points: CABINETS,
  },
  hopper: {
    begin: { at: [-27.74, 0, 14.74], yaw: 0, pitch: -0.42 }, near: 1.5, from: [0, 0, 1], square: true, apart: true, walks: true, narrow: 0.12, bend: 0.4, turn: 0.95, aside: true,
    machines: [{ item: 'hs-mixing-hopper', offset: [0, 0, 0], part: 'panel' }, { item: 'hs-mixing-hopper', at: [-26.9, 0, 14.72], yaw: -0.3, pitch: -0.5, part: 'sacks' }, { item: 'hs-mixing-hopper', at: [-27.0, 0, 15.08], yaw: -Math.PI / 2, pitch: -0.62, part: 'cup' }],
    points: HOPPER,
  },
  shaker: { begin: { at: [-1.3, 2.77, 14.3], yaw: -Math.PI / 2, pitch: -0.8 }, near: 1.4, from: [-1, 0, 0], square: true, machines: [{ item: 'hs-shaker', offset: [0, 0, 0] }], points: SHAKER },
};
/** Models that belong to one machine and stand once beside each of them. */
export const PER_MACHINE = new Set(['mud_pump', 'pump_control']);
export const pointOf = (moduleId, id) => (HANDS[moduleId] ? HANDS[moduleId].points.find((p) => p.id === id) || null : null);

/** What a point does now: { cmd, arg, label, idle } from the controls of the running lesson (trainingView), or null. idle: it would change nothing: the field of
 *  a button says that there is something to do, or with `once` that it has been done. */
export function actionOf(point, controls) {
  if (point.control) {
    const c = controls.find((x) => x.id === point.control);
    return c && c.enabled !== false && c.actions.length ? { ...c.actions[0], idle: c.kind === 'button' && Boolean(c.value) === c.once } : null;
  }
  for (const c of controls) { const a = c.enabled !== false && c.actions.find((x) => x.cmd === point.cmd); if (a) return a; }
  // a toggle shows only the action that makes sense now; the other button is there all the same
  return point.cmd ? { cmd: point.cmd, idle: true } : null;
}
/** Everything that can be done at a point now, the least first: [{ cmd, arg, label, idle, sign }]. A knob goes one step to either side, a
 *  lever one place to either side or straight to its middle. */
export function actionsOf(point, controls) {
  const c = point.control && controls.find((x) => x.id === point.control);
  if (c && c.enabled !== false && c.kind === 'stepper') return c.actions.map((a, i) => ({ ...a, sign: i ? '+' : '−' }));
  if (c && c.enabled !== false && c.kind === 'select') return c.actions.filter((a) => !a.active).map((a) => ({ ...a, sign: a.label, words: true })); // straight to any of its places
  if (c && c.enabled !== false && c.kind === 'lever' && point.turns) { // from the left to the right: one goes straight to each of its places
    const at = c.actions.findIndex((a) => a.active);
    return c.actions.map((a, i) => ({ ...a, sign: a.arg === 0 ? '■' : i < at ? '◀' : '▶' })).filter((a, i) => i !== at);
  }
  if (c && c.enabled !== false && c.kind === 'lever') {
    const at = c.actions.findIndex((a) => a.active), zero = c.actions.findIndex((a) => a.arg === 0);
    return [[at - 1, '▼'], [at === zero ? -1 : zero, '■'], [at + 1, '▲']].filter(([i], k, all) => c.actions[i] && all.findIndex(([j]) => j === i) === k).map(([i, sign]) => ({ ...c.actions[i], sign: i === zero ? '■' : sign })).sort((a, b) => a.arg - b.arg);
  }
  const a = actionOf(point, controls);
  return a ? [a] : [];
}
/** The one of them that a hint { cmd, arg } asks for, or the one that leads there; null: none. */
export function wantedOf(actions, hint) {
  const same = hint ? actions.filter((a) => a.cmd === hint.cmd && !a.idle) : [];
  if (hint && typeof hint.arg === 'string') return same.find((a) => a.arg === hint.arg) || null;
  if (hint && hint.arg !== undefined && same.length && same[0].arg !== undefined) return same.reduce((best, a) => (Math.abs(a.arg - hint.arg) < Math.abs(best.arg - hint.arg) ? a : best));
  return same[0] || null;
}
/** The machine whose controls are nearest to somebody at (x, y, z), or null when nobody could begin there: { module, n, item }. environment: only what stands there. */
export function machineNear(x, y, z, environment = 'onshore') {
  let best = null;
  for (const [module, def] of Object.entries(HANDS)) if ((def.environment || 'onshore') === environment) def.machines.forEach(({ item }, n) => {
    const at = beginAt(module, n), d = Math.hypot(x - at.x, z - at.z);
    if (Math.abs(y - at.y) < 1 && d < def.near && (!best || d < best.d)) best = { module, n, item, d };
  });
  return best;
}
/** Where one begins to work at machine number n. */
export function beginAt(moduleId, n) {
  const { begin, machines } = HANDS[moduleId], { at, offset, yaw = begin.yaw, pitch = begin.pitch || 0 } = machines[n], [x, y, z] = at || begin.at.map((v, i) => v + offset[i]);
  return { x, y, z, yaw, pitch, faceItem: true };
}
/** Direction from a control to the person who works it, in its model. */
export const fromOf = (moduleId, point) => { const def = HANDS[moduleId]; return (def.apart && def.machines[point.place || 0].from) || def.from; };
