// Which detailed machines a training module uses, where its parts are and how the camera looks at
// them (ROADMAP 1e.5). Plain data: part ids are those of src/ops/modules, positions are label
// anchors of the models ('model:anchor') or world coordinates in metres. ILLUSTRATIVE (Class C).

// Travel of the block shown for the height 0..1 of the hoist model: tip of the saver sub, m.
export const BLOCK_LOW = 8.35;
export const BLOCK_HIGH = 39;
export const blockY = (h) => BLOCK_LOW + (BLOCK_HIGH - BLOCK_LOW) * h;
/** The other way round, for a lesson that begins where the block hangs. */
export const blockHeight = (y) => Math.max(0, Math.min(1, (y - BLOCK_LOW) / (BLOCK_HIGH - BLOCK_LOW)));

/** Moving parts of the lifting exercise. */
export const CRANE_PARTS = ['house', 'boom', 'winch', 'hook', 'slings', 'load', 'crew', 'rails', 'marks'];
/** What the exercise on the test separator can show. */
export const SEPARATOR_PARTS = ['vessel', 'inlet', 'well', 'choke', 'weir', 'gas_space', 'gas_valve', 'oil_valve', 'water_valve', 'glass', 'oil_glass', 'gauge', 'meters', 'panel', 'stop', 'relief'];
/** What the exercise on the export pumps can show. */
export const EXPORT_PARTS = ['suction', 'strainer', 'in_gauge', 'casing', 'vent', 'motor', 'out_gauge', 'heat_gauge', 'shake_gauge', 'back', 'check', 'outlet', 'line_gauge', 'meters', 'selector'];
/** What the exercise on the first well can show. */
export const WELL_PARTS = ['deep', 'master', 'wing', 'choke', 'hand', 'before_gauge', 'after_gauge', 'warm_gauge', 'inject', 'line', 'main', 'test', 'pump', 'oil_gauge', 'lamps', 'stop'];
/** What the exercise on the gas compressor can show. */
export const COMPRESSOR_PARTS = ['scrubber', 'level', 'drain', 'inlet', 'motor', 'casing', 'oil', 'oil_gauge', 'heat_gauge', 'shake_gauge', 'in_gauge', 'out_gauge', 'flow_gauge', 'back', 'check', 'outlet', 'cooler', 'gas_gauge', 'tiles'];
/** What the exercise on alarm and fire water can show. */
export const SAFETY_PARTS = ['gas_heads', 'flame_heads', 'panel', 'siren', 'stop', 'vent', 'line_gauge', 'ring_gauge', 'nozzles', 'water_valve', 'pump', 'pump_panel', 'screens'];
/** What the exercise with the muster area and the lifeboat can show. */
export const MUSTER_PARTS = ['people', 'board', 'radio', 'gripe1', 'gripe2', 'brake', 'winch', 'boat', 'engine', 'hatch', 'hooks', 'ropes'];
/** What the exercise at the helideck can show. */
export const HELIDECK_PARTS = ['panel', 'heli', 'crane', 'deck', 'crew', 'foam', 'sock', 'red', 'radio', 'sign', 'wheels', 'people', 'tail'];
/** Parts of the jack-up rig on its way over the well. */
export const JACKUP_PARTS = ['hull', 'legs', 'feet', 'jacks', 'tanks', 'gap', 'cantilever', 'floor', 'slot', 'string'];

// view: { model } uses the camera direction of that model; { pos, target } is a fixed camera.
// 'desk:<id>' is a lever on the desk of the driller's cabin (src/scene/console.js).
// parts: position, and optionally its own camera (used when a step is about this part).
const AT_CONES = { pos: [3.7, 5.35, 11.4], target: [4.35, 4.25, 14.95], w: 2.8, h: 3 }, AT_TIPS = { pos: [3.95, 4.62, 13.25], target: [4.35, 4.16, 14.95], w: 2.2, h: 1 };
const AT_BOWL = { pos: [-19.6, 5.5, 10.4], target: [-20.4, 4.1, 14.2], w: 4.2, h: 2.6 }, AT_CAKE = { pos: [-24.4, 5.4, 19.0], target: [-21.0, 2.7, 15.9], w: 2.8, h: 3.4 };
const AT_WELL = { pos: [1.7, 9.6, 2.3], target: [-0.4, 8.2, -0.5], w: 2.1, h: 2.4 }, AT_DRIVE = { pos: [2.77, 7.8, 0.75], target: [0.7, 7.92, 0], w: 1.4, h: 1.6, ride: true }; // through the open front of the derrick: nothing of it passes by while the block travels
const AT_BOARD = { pos: [12.95, 2.0, -7.3], target: [12.95, 1.5, -9.35], w: 1.75, h: 1.3 }, AT_LEVERS = { pos: [13.05, 1.75, -8.1], target: [12.98, 1.25, -9.3], w: 1.05, h: 0.6 };
// the choke manifold: from the side of the hand choke, from the side of the remote one, and the panel on the drill floor
const AT_FIRST = (x, w = 1.75) => ({ pos: [x, 4.2, 1.75], target: [x, 1.2, 4.2], w, h: 1.05 }), AT_LAST = (x, w = 1.75) => ({ pos: [x, 3.8, 8.35], target: [x, 1.05, 6.15], w, h: 0.95 });
// the switch house with its front wall and the generators with their roofs taken away
const AT_SETS = { pos: [-31.8, 1.75, 7.2], target: [-31.8, 1.68, 4.53], w: 2.34, h: 1.12 };
const AT_MOTORS = { pos: [-27.6, 1.75, 7.2], target: [-27.6, 1.66, 4.53], w: 2.5, h: 1.0 }, AT_LIGHTS = { pos: [-29.1, 1.75, 7.0], target: [-29.1, 1.68, 4.53], w: 1.3, h: 1.0 }, AT_ROOM = { pos: [-30.6, 2.2, 9.6], target: [-30.4, 1.6, 4.5], w: 5.6, h: 2.5 };
const AT_ENGINE = { pos: [-30.7, 6.9, 8.4], target: [-30.9, 1.45, 1.4], w: 5.2, h: 2.2 }, AT_FAN = { pos: [-31.9, 6.0, 6.6], target: [-33.6, 1.6, 1.4], w: 2.6, h: 2.2 };
const AT_HAND = AT_FIRST(11.65), AT_FAR = AT_LAST(11.6), AT_CHOKE_PANEL = { pos: [-2.2, 8.6, 6.0], target: [-3.02, 7.96, 6.0], w: 0.62, h: 0.6 };
export const OPS_VIEWS = {
  mudPump: {
    models: ['mud_pump', 'pump_control'], view: { model: 'mud_pump', wide: 1.12 }, hud: ['spm', 'psi'],
    parts: {
      motor: 'mud_pump:motors', power_end: 'mud_pump:power_end', fluid_end: 'mud_pump:valve_covers', suction_line: 'mud_pump:suction_manifold', strainer: [-11.28, 0.95, 20.25],
      suction_valve: 'mud_pump:suction_valve', discharge_valve: 'mud_pump:discharge_valve', dampener: 'mud_pump:dampener', gauge: 'mud_pump:gauge', relief: 'mud_pump:relief_valve', bleed_valve: 'mud_pump:bleed_valve',
      control_box: 'pump_control:stop',
    },
  },
  circulation: {
    models: ['mud_pump', 'standpipe_manifold', 'shale_shaker'], view: { pos: [16, 15, 35], target: [-4.5, 4.2, 9] }, flow: true,
    parts: {
      tanks: { at: [4.5, 3.4, 13.4], view: { pos: [16, 9, 27], target: [2, 2.6, 13] } }, pump: { at: 'mud_pump:power_end', view: { model: 'mud_pump', wide: 1.2 } }, relief: 'mud_pump:relief_valve',
      standpipe: { at: 'standpipe_manifold:standpipe', view: { model: 'standpipe_manifold', wide: 1.5 } }, standpipe_valve: { at: 'standpipe_manifold:sp_valve_a', view: { model: 'standpipe_manifold', wide: 1.2 } },
      gauge: { at: 'standpipe_manifold:needle', view: { model: 'standpipe_manifold', wide: 1.05 } }, drill_string: { at: [0, 10.5, 0], view: { pos: [15, 13, 12], target: [0, 10, 0] } },
      annulus: [0.4, 5.6, 0.5], flowline: { at: [0.3, 5.5, 5.5], view: { pos: [10.5, 8.6, 17.5], target: [0.4, 4.6, 8.5] } }, shaker: { at: 'shale_shaker:motors', view: { model: 'shale_shaker', wide: 1.3 } },
    },
  },
  tanks: {
    models: ['tank_fittings', 'mud_pump', 'pit_panel'], view: { pos: [2, 13, 34], target: [-9.5, 1.6, 14.6] },
    parts: {
      tank1: { at: 'tank_fittings:level1', view: { pos: [13.5, 7.5, 23.5], target: [3.5, 2.6, 14] } }, tank2: 'tank_fittings:level2', tank3: 'tank_fittings:level3',
      tank1_suction: { at: 'tank_fittings:tank1_suction', view: { pos: [-3.7, 5.5, 19.7], target: [-1.7, 3.0, 15.7] } }, tank2_suction: { at: 'tank_fittings:tank2_suction', view: { pos: [-3.6, 5.5, 19.7], target: [-5.75, 3.0, 15.7] } }, tank3_suction: { at: 'tank_fittings:tank3_suction', view: { pos: [-15.3, 5.5, 19.7], target: [-17.5, 3.0, 15.7] } },
      equalizer12: { at: 'tank_fittings:equalizer12', view: { pos: [-4.5, 5.8, 10.8], target: [-2.9, 3.4, 13.5] } }, equalizer23: { at: 'tank_fittings:equalizer23', view: { pos: [-13.0, 5.8, 10.8], target: [-14.6, 3.4, 13.5] } },
      agitator1: 'tank_fittings:agitator1', agitator2: { at: 'tank_fittings:agitator2b', view: { pos: [-1.5, 6.6, 19.5], target: [-7.5, 3, 14] } }, agitator3: 'tank_fittings:agitator3b', return: [0.6, 4.0, 14.2], suction_line: [-11.6, 1.05, 18.2],
      panel: { at: 'pit_panel:flow', view: { pos: [-4.3, 4.75, 13.6], target: [-4.6, 3.7, 15.3] } },
    },
  },
  hopper: {
    models: ['mixing_hopper', 'hopper_panel'], view: { pos: [-29.9, 2.9, 16.0], target: [-27.3, 0.98, 13.75], w: 2.7, h: 1.9 }, side: 'hopper', sideTop: true, hud: ['pull', 'powder'],
    parts: {
      cone: { at: 'mixing_hopper:cone', view: { pos: [-28.9, 2.7, 14.3], target: [-27.55, 1.2, 13.65] } }, gate: { at: 'mixing_hopper:gate', view: { pos: [-28.9, 1.5, 15.1], target: [-27.6, 0.82, 14.0] } },
      throat: { at: 'mixing_hopper:throat', view: { pos: [-29.3, 1.1, 14.9], target: [-27.4, 0.55, 13.7] } }, pump: { at: 'mixing_hopper:pump', view: { pos: [-28.6, 1.9, 11.4], target: [-26.95, 0.55, 13.3] } },
      gauge: { at: 'hopper_panel:draught', view: { pos: [-28.3, 1.75, 15.15], target: [-27.9, 1.3, 14.2] } }, panel: { at: 'hopper_panel:start', view: { pos: [-28.3, 1.75, 15.15], target: [-27.9, 1.3, 14.2] } },
      sacks: { at: 'mixing_hopper:sacks', view: { pos: [-28.7, 2.6, 15.0], target: [-26.9, 1.3, 13.8] } }, mask: { at: 'mixing_hopper:mask', view: { pos: [-27.6, 1.7, 15.2], target: [-26.6, 1.05, 14.2] } },
      shaker: { at: 'mixing_hopper:shaker', view: { pos: [-29.6, 1.75, 14.2], target: [-27.95, 1.05, 13.7] } }, water: { at: 'mixing_hopper:water', view: { pos: [-29.6, 2.2, 15.1], target: [-28.0, 1.3, 14.0] } },
      cup: { at: 'mixing_hopper:cup', view: { pos: [-27.7, 1.75, 15.45], target: [-26.35, 1.15, 15.03] } }, tank: { at: 'mixing_hopper:cup', view: { pos: [-31.5, 5.4, 9.4], target: [-24.0, 2.2, 13.8] } },
    },
  },
  shaker: {
    models: ['shale_shaker', 'shaker_panel'], view: { model: 'shale_shaker', wide: 1.08 },
    parts: { feed_gate: 'shale_shaker:gate', header_box: 'shale_shaker:feeder', deck: 'shale_shaker:basket', screen: 'shale_shaker:screens', pool: [0.05, 4.2, 14.2], motor: 'shale_shaker:motors', tilt: 'shale_shaker:angle', chute: 'shale_shaker:discharge', tank: [2.6, 2.95, 14.9], panel: { at: 'shaker_panel:shake', view: { pos: [-2.7, 5.0, 14.9], target: [-0.7, 3.6, 13.9] } }, rack: { at: 'shaker_panel:screens', view: { pos: [-2.7, 5.0, 14.9], target: [-0.7, 3.5, 13.7] } } },
  },
  hoist: {
    models: ['drawworks', 'top_drive', 'crown_block', 'drill_floor', 'driller_desk'], hud: ['height', 'load'], view: { pos: [18.5, 13.6, 1.6], target: [-1, 11, 0] }, follow: true,
    parts: {
      drum: { at: 'drawworks:drum', view: { model: 'drawworks', wide: 1.25 } }, brake: { at: 'drawworks:brake', view: { model: 'drawworks', wide: 1.25 } }, lever: 'desk:lever', line: 'drawworks:line', crown: 'crown_block:sheaves',
      block: 'top_drive:block', top_drive: 'top_drive:motor', quill: 'top_drive:quill', slips: [0, 7.55, 0], string: [0, 9.6, 0], weight: 'top_drive:links',
    },
  },
  // clear: the crew steps back from the well while this goes on
  // a view with `ride` moves with the block; it is given for the block at its lowest place
  connection: {
    models: ['drill_floor', 'top_drive', 'drawworks', 'driller_desk', 'pipe_panel'], clear: true, hud: ['height', 'load'], view: { pos: [18.5, 13.6, 1.6], target: [-1, 11, 0] }, follow: true,
    parts: {
      string: { at: [0, 9.6, 0], view: AT_WELL }, slips: { at: 'drill_floor:power_slips', view: AT_WELL }, joint: { at: [0, 8.35, 0], view: AT_WELL }, wrench: { at: 'drill_floor:roughneck', view: AT_WELL },
      block: 'top_drive:block', top_drive: 'top_drive:motor', quill: { at: 'top_drive:quill', view: AT_DRIVE }, links: { at: 'top_drive:links', view: AT_DRIVE }, elevator: { at: 'top_drive:elevators', view: AT_DRIVE },
      stand: { at: 'top_drive:elevators', view: AT_DRIVE }, board: { at: [3.4, 34.6, 0.1], view: AT_DRIVE }, lever: 'desk:lever', brake: 'desk:brake', weight: 'top_drive:links',
    },
  },
  // two machines at the two ends of the tank row (1h.7b); without a part in question the cones are shown
  solids: {
    models: ['hydrocyclones', 'cone_panel', 'centrifuge', 'bowl_panel'], hud: ['sand', 'silt', 'fine'], view: AT_CONES,
    parts: {
      desander: { at: 'hydrocyclones:desander', view: AT_CONES }, desilter: { at: 'hydrocyclones:desilter', view: AT_CONES }, gauge1: { at: 'hydrocyclones:gauge1', view: AT_CONES }, gauge2: { at: 'hydrocyclones:gauge2', view: AT_CONES },
      desander_tips: { at: 'hydrocyclones:desander_tips', view: AT_TIPS }, desilter_tips: { at: 'hydrocyclones:desilter_tips', view: AT_TIPS }, apex1: { at: 'hydrocyclones:desander_tips', view: AT_TIPS }, apex2: { at: 'hydrocyclones:desilter_tips', view: AT_TIPS },
      pump1: { at: 'hydrocyclones:pump1', view: AT_CONES }, pump2: { at: 'hydrocyclones:pump2', view: AT_CONES }, return: { at: 'hydrocyclones:return', view: AT_CONES },
      bowl: { at: 'centrifuge:bowl', view: AT_BOWL }, feed: { at: 'centrifuge:feed', view: AT_BOWL }, bowl_gauge: { at: 'bowl_panel:speed', view: AT_BOWL }, load_gauge: { at: 'bowl_panel:load', view: AT_BOWL },
      cake: { at: 'centrifuge:cake', view: AT_CAKE }, bin: { at: 'centrifuge:bin', view: AT_CAKE },
    },
  },
  bop: {
    models: ['bop_cut'], stage: 'bop', view: { model: 'bop_cut', wide: 1.25 },
    parts: { annular: 'bop_cut:annular', ram_pipe: 'bop_cut:pipe_rams', ram_blind: 'bop_cut:blind_rams', hole: 'bop_cut:pipe', side_outlets: [-0.75, -0.95, 0.2], control_unit: null },
  },
  // the board of the control unit (1h.7c). side: what the preventers do, cut open (src/ui/stackSide.js): they stand too far off to be seen from here. At the right, where the board has no gauges
  closing: {
    models: ['accumulator'], side: 'stack', sideRight: true, hud: ['store', 'pumps'], view: AT_BOARD,
    parts: {
      bottles: { at: 'accumulator:bottles', view: { model: 'accumulator', wide: 1.02 } }, pumps: { at: 'accumulator:pumps', view: { pos: [9.4, 2.7, -6.2], target: [11.3, 1.0, -9.9], w: 3.4, h: 1.9 } }, tank: 'accumulator:tank', panel: { at: 'accumulator:panel', view: AT_BOARD },
      gauge_store: { at: 'accumulator:store', view: AT_BOARD }, gauge_annular: 'accumulator:on_annular', gauge_rams: 'accumulator:on_rams', electric: { at: 'accumulator:electric', view: AT_BOARD }, air: { at: 'accumulator:air', view: AT_BOARD }, bank: { at: 'accumulator:bank', view: AT_BOARD },
      lever_annular: { at: 'accumulator:lever_annular', view: AT_LEVERS }, lever_pipe: { at: 'accumulator:lever_pipe', view: AT_LEVERS }, lever_blind: { at: 'accumulator:lever_blind', view: AT_LEVERS }, cover: { at: 'accumulator:cover', view: AT_LEVERS }, lamps: { at: 'accumulator:lamps', view: AT_LEVERS },
    },
  },
  // three lines with nine valves (1h.7c). side: a plan of them, for one never sees all the valves at once (src/ui/manifoldSide.js)
  manifold: {
    models: ['choke_manifold', 'choke_panel'], side: 'manifold', sideTop: true, hud: ['before', 'way'], view: { pos: [9.6, 4.5, 9.8], target: [11.5, 1.0, 5.3], w: 4.6, h: 2.2 },
    parts: {
      inlet: { at: [9.6, 1.1, 4.9], view: { pos: [7.9, 2.9, 3.2], target: [10.1, 1.1, 5.1], w: 2.4, h: 1.6 } }, choke_far: { at: 'choke_manifold:remote_choke', view: AT_FAR }, choke_hand: { at: 'choke_manifold:choke_hand', view: AT_HAND },
      middle: { at: [11.3, 1.12, 5.2], view: { pos: [11.0, 4.1, 8.0], target: [11.2, 1.1, 5.1], w: 3.4, h: 1.8 } }, buffer: { at: 'choke_manifold:buffer', view: { pos: [15.9, 3.4, 3.6], target: [13.0, 1.1, 5.4], w: 2.6, h: 1.8 } },
      gauge_before: { at: 'choke_manifold:needle1', view: { pos: [9.55, 2.1, 3.0], target: [9.7, 1.6, 5.2], w: 1.0, h: 0.7 } }, gauge_after: { at: 'choke_manifold:needle2', view: { pos: [12.7, 2.35, 3.1], target: [13.0, 1.6, 4.9], w: 1.2, h: 0.8 } },
      flare_line: { at: [13.6, 0.75, 7.6], view: { pos: [16.2, 3.0, 8.8], target: [13.5, 0.9, 7.0], w: 2.6, h: 1.8 } }, panel: { at: 'choke_panel:before', view: AT_CHOKE_PANEL },
      ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ['valve' + n, { at: 'choke_manifold:valve_' + n, view: n === 9 ? { pos: [15.6, 2.8, 6.4], target: [13.5, 1.2, 6.0], w: 1.6, h: 1.1 } : n === 6 ? AT_FAR : n === 3 ? AT_HAND : n === 4 || n === 5 ? AT_LAST(10.35) : AT_FIRST(10.3) }])),
    },
  },
  // two of three generators and the cabinets in the switch house (1h.7e). places: how many of a model stand here; open: what
  // is taken away to look inside; `_*`: the one of generator A or B; each: the same picture for each generator.
  // begin: at the part of the first step at once. side: the lines from the engines to the drives with the needle for joining (src/ui/powerSide.js)
  power: {
    models: ['switchboard', 'genset'], places: { genset: 3 }, open: { walls: ['cover_switch_house'], lids: 'genset' }, side: 'power', sideTop: true, begin: true, hud: ['freq', 'needle'], view: AT_SETS,
    parts: {
      engine: { at: 'genset:engine', view: AT_ENGINE, each: true }, radiator: { at: 'genset:radiator', view: AT_FAN, each: true }, generator: { at: 'genset:generator', view: AT_ENGINE, each: true },
      governor: { at: 'switchboard:governor_*', view: AT_SETS }, switch: { at: 'switchboard:switch_*', view: AT_SETS }, load_gauge: { at: 'switchboard:load_*', view: AT_SETS }, heat_gauge: { at: 'switchboard:heat_*', view: AT_SETS },
      scope: { at: 'switchboard:scope', view: AT_SETS }, bar: { at: 'switchboard:bar', view: AT_ROOM }, freq_gauge: { at: 'switchboard:freq', view: AT_SETS }, leak_gauge: { at: 'switchboard:leak', view: AT_SETS },
      drives: { at: 'switchboard:drives', view: AT_MOTORS }, drive_gauge: { at: 'switchboard:drive', view: AT_MOTORS }, lights: { at: 'switchboard:lights', view: AT_LIGHTS }, battery: { at: 'switchboard:battery', view: AT_ROOM },
    },
  },
  // offshore (1g.5b): the crane with its load and the people is one moving scene; src/scene/offshore/craneLesson.js
  // knows where every part is just now. whole: without it the lesson cannot be shown.
  crane: {
    models: [], station: 'platform', whole: true, follow: true, view: { live: true }, hud: ['height', 'swing'],
    parts: Object.fromEntries(CRANE_PARTS.map((p) => [p, 'crane:' + p])),
  },
  // offshore (1h.7d): the test separator of the platform with its front taken away; src/scene/offshore/separatorLesson.js.
  // side: all levels, valves and the pressure at one glance, for the camera is often at the panel (src/ui/separatorSide.js)
  separator: {
    models: [], station: 'platform', whole: true, side: 'separator', sideTop: true, view: { live: true }, hud: ['pressure', 'guard'],
    parts: Object.fromEntries(SEPARATOR_PARTS.map((p) => [p, 'separator:' + p])),
  },
  // offshore (1h.7d3): two pumps and two meters; src/scene/offshore/exportLesson.js. side: both pumps cut open (src/ui/pumpsSide.js)
  export: {
    models: [], station: 'platform', whole: true, side: 'pumps', sideTop: true, view: { live: true }, hud: ['meterA', 'line'],
    parts: Object.fromEntries(EXPORT_PARTS.map((p) => [p, 'export:' + p])),
  },
  // offshore (1h.7i): the first well with its tree, the two valves at the manifold and the panel; src/scene/offshore/wellLesson.js.
  // side: the well cut open and the way of its oil (src/ui/wellSide.js)
  wells: {
    models: [], station: 'platform', whole: true, side: 'wells', sideTop: true, view: { live: true }, hud: ['before', 'after'],
    parts: Object.fromEntries(WELL_PARTS.map((p) => [p, 'wells:' + p])),
  },
  // offshore (1h.7h): the gas compressor with its panel, scrubber and cooler; src/scene/offshore/compressorLesson.js.
  // side: the way of the gas and the inside of the machine (src/ui/compressorSide.js)
  compressor: {
    models: [], station: 'platform', whole: true, side: 'compressor', sideTop: true, view: { live: true }, hud: ['flow', 'first'],
    parts: Object.fromEntries(COMPRESSOR_PARTS.map((p) => [p, 'compressor:' + p])),
  },
  // offshore (1h.7f): the panel in the control room, the leak at the oil pumps, the fire pump; src/scene/offshore/safetyLesson.js.
  // side: all of it in one drawing (src/ui/safetySide.js)
  safety: {
    models: [], station: 'platform', whole: true, side: 'safety', sideTop: true, view: { live: true }, hud: ['alarm', 'ring'],
    parts: Object.fromEntries(SAFETY_PARTS.map((p) => [p, 'safety:' + p])),
  },
  // offshore (1h.7f2): the people at the muster area, their board, the lifeboat; src/scene/offshore/musterLesson.js. The camera
  // goes along with the boat. side: board and boat in one drawing (src/ui/boatSide.js)
  muster: {
    models: [], station: 'platform', whole: true, follow: true, side: 'boat', sideTop: true, view: { live: true }, hud: ['tags', 'heads', 'boat'],
    parts: Object.fromEntries(MUSTER_PARTS.map((p) => [p, 'muster:' + p])),
  },
  // offshore (1h.7f3): helicopter, deck crew, passengers and the crane beside the deck; src/scene/offshore/deckLesson.js.
  // side: the deck from above (src/ui/deckSide.js); what has to be found by looking around is not in it
  helideck: {
    models: [], station: 'platform', whole: true, side: 'pad', sideTop: true, view: { live: true }, hud: ['pilot', 'crew'],
    parts: Object.fromEntries(HELIDECK_PARTS.map((p) => [p, 'helideck:' + p])),
  },
  // offshore (1h.3b): the whole rig moves; src/scene/offshore/jackupLesson.js. side: a drawing of the rig from the side
  // shows what the sea hides (src/ui/jackupSide.js).
  jackup: {
    models: [], station: 'rig', whole: true, follow: true, side: 'jackup', view: { live: true },
    parts: Object.fromEntries(JACKUP_PARTS.map((p) => [p, 'jackup:' + p])),
  },
  cabin: {
    models: ['drawworks', 'top_drive', 'drill_floor', 'driller_desk'], room: 'hs-driller-cabin', flow: true, hud: ['height', 'spm', 'sppPsi'],
    parts: { screen_left: [-3.72, 8.36, 4.17], screen_right: [-3.72, 8.36, 4.97], console: 'desk:pump', pump: 'desk:pump', lever: 'desk:lever', brake: 'desk:brake', top_drive: 'desk:rotation', block: 'top_drive:block', slips: [0, 7.55, 0] },
  },
};
/** Every part of a module as { at, view }; at: 'model:anchor', [x, y, z] or null. */
export function partOf(moduleId, part) {
  const p = OPS_VIEWS[moduleId] && OPS_VIEWS[moduleId].parts[part];
  if (!p) return null;
  return Array.isArray(p) || typeof p === 'string' ? { at: p, view: null } : p;
}

// ways of the mud shown as moving rings: points in metres, r: ring radius
export const FLOWS = {
  suction: { r: 0.21, points: [[-11.6, 0.62, 18.4], [-11.6, 0.62, 20.0], [-11.38, 0.62, 20.7], [-11.38, 0.62, 23.1]] },
  discharge: { r: 0.17, points: [[-11.45, 2.32, 23.0], [-11.45, 2.32, 21.0], [-10.95, 2.32, 21.0]] },
  relief: { r: 0.12, points: [[-11.45, 2.62, 23.2], [-11.45, 1.9, 23.36], [-11.45, 0.35, 23.36]] },
  bleed: { r: 0.09, points: [[-11.16, 2.4, 22.32], [-10.98, 2.35, 22.32], [-10.98, 0.35, 22.32]] },
};
