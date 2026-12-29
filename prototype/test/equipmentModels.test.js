import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ASSETS, readGlb } from './glb.js';
import { TWINS } from '../src/scene/offshore/platform.js';

// Close-up models of tools/blender/build_equipment_a.py, _b.py (ROADMAP 1e.4), _c.py (1f.2), _d.py (1h.7b) and _e.py (1h.7d).
// ILLUSTRATIVE (Class C): these tests check the file contract (equip_info.py) and the fit into the
// site, not engineering.
const box = (pts) => pts.reduce((b, p) => { p.forEach((v, k) => { b[0][k] = Math.min(b[0][k], v); b[1][k] = Math.max(b[1][k], v); }); return b; }, [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]);
const infoOf = (name) => JSON.parse(readFileSync(ASSETS + `equipment/${name}.json`, 'utf8'));

const rig = readGlb('models/rig_main.glb');
const site = readGlb('models/site_main.glb');
const platform = readGlb('offshore/platform_main.glb'); // its machines are counted from the middle of the platform
const layout = JSON.parse(readFileSync(ASSETS + 'models/rig_layout.json', 'utf8'));
const group = (re) => [...rig.nodes, ...site.nodes, ...platform.nodes].filter((n) => re.test(n.id));
const far = (re) => box(group(re).flatMap((n) => n.points()));
const farArea = (re) => { const b = far(re); return [b[0][0], b[1][0], b[0][2], b[1][2]]; };
const seq = (n, f) => Array.from({ length: n }, (_, k) => f(k + 1));

const AGITATORS = ['agitator1', 'agitator2a', 'agitator2b', 'agitator3a', 'agitator3b'];
const TANK_VALVES = ['tank1_suction', 'tank2_suction', 'tank3_suction', 'equalizer12', 'equalizer23'];
const LEVELS = ['level1', 'level2', 'level3'];
// tris, kb, draws (nodes = draw calls): upper limits; areas: [x0, x1, z0, z1] that the model may use up to 2 m above
// its floor, as the simple version does; joins: ends of present lines it must meet, within 'gap' metres
const MODELS = {
  mud_pump: {
    tris: 24100, kb: 1170, draws: 16, floor: 0, areas: [farArea(/^(far_pump1|pump1_rod\d)$/)], joins: [[-11.6, 0.62, 20.5], [-11.45, 2.32, 20.9]], gap: 0.3,
    moves: ['rod1', 'rod2', 'rod3', 'sheave', 'suction_valve', 'discharge_valve', 'bleed_valve', 'relief_reset', 'needle'],
    anchors: ['power_end', 'belt_guard', 'motors', 'crossheads', 'liners', 'suction_valve', 'suction_manifold', 'valve_covers', 'discharge_manifold', 'discharge_valve', 'relief_valve', 'bleed_valve', 'dampener', 'gauge'],
  },
  // the box beside the pump that the learner works by hand (1h.4)
  pump_control: {
    tris: 1600, kb: 100, draws: 13, floor: 0, areas: [[-10.75, -10.5, 23.25, 23.65]], joins: [], gap: 0.3, moves: ['cover', 'start', 'slower', 'faster', 'stop', 'lamp', 'rate'], anchors: ['cover', 'start', 'slower', 'faster', 'stop', 'rate'],
  },
  // at sea only (1h.4b): the cabinet at the rail of the platform, and what one takes out of it. Small open things, nothing left out.
  driller_desk: { tris: 3700, kb: 180, draws: 30, floor: 7.77, middle: ['pumps_rate', 'drive_rate', 'brake', 'lever', 'slips', 'connection'], areas: [[-4.2, -3.84, 3.91, 5.75]], joins: [], moves: ['pumps_start', 'pumps_stop', 'pumps_rate', 'pumps_lamp', 'drive_start', 'drive_stop', 'drive_rate', 'drive_lamp', 'brake', 'lever', 'slips', 'connection', 'lamp_slips', 'lamp_limit', 'lamp_relief'], anchors: ['pump', 'brake', 'lever', 'slips', 'connection', 'rotation', 'lamps'] },
  pipe_panel: { tris: 2100, kb: 110, draws: 20, floor: 7.77, middle: ['links', 'elevator', 'roughneck'], areas: [[-4.2, -3.84, 3.49, 3.91]], joins: [], moves: ['links', 'elevator', 'roughneck', 'spin', 'tighten', 'torque', 'lamp_there', 'lamp_tight', 'lamp_stand'], anchors: ['links', 'elevator', 'roughneck', 'spin', 'tighten', 'torque'] },
  crane_station: { tris: 1100, kb: 66, draws: 12, floor: 14, areas: [[-5.56, -4.84, 14.4, 14.8]], joins: [], moves: ['lamp', 'radio'], anchors: ['unit', 'radio', 'cabinet'] },
  crane_unit: { tris: 2200, kb: 120, draws: 23, joins: [], middle: ['slew', 'boom', 'hoist'], moves: ['slew', 'boom', 'hoist', 'stop', 'speed', 'lamp', 'strap_worn', 'strap_neck', 'strap_hung', 'radio'], anchors: ['slew', 'boom', 'hoist', 'stop', 'speed'] },
  shale_shaker: {
    tris: 16000, kb: 700, draws: 10, floor: 2.77, areas: [farArea(/^(far_shaker|shaker_deck)$/)], joins: [[0.5, 4.8, 12.6], [1.85, 4.0, 14.3]], gap: 0.3, moves: ['deck', 'tilt', 'feed_gate', 'screens'],
    anchors: ['feeder', 'gate', 'screens', 'basket', 'motors', 'springs', 'angle', 'discharge', 'control_box'],
  },
  bop_stack: {
    tris: 22000, kb: 1170, draws: 7, floor: 0, areas: [farArea(/^far_bop$/)], joins: [[0, 1.6, 1.4], [0, 1.6, -1.4], [0, 5.8, 0.3]], gap: 0.3, moves: [],
    anchors: ['annular', 'pipe_rams', 'blind_rams', 'kill_line', 'choke_line', 'wellhead', 'bell_nipple', 'hoses'],
  },
  bop_cut: { // shown on its own stage
    tris: 16000, kb: 700, draws: 23, joins: [], moves: ['ram_pipe_l', 'ram_pipe_r', 'ram_blind_l', 'ram_blind_r', 'annular_piston', ...seq(6, (k) => 'annular_' + k), 'pipe'],
    anchors: ['annular', 'pipe_rams', 'blind_rams', 'bore', 'pipe'],
  },
  accumulator: {
    tris: 12600, kb: 700, draws: 31, floor: 0, areas: [farArea(/^far_accumulator$/)], joins: [], middle: ['lever_annular', 'lever_pipe', 'lever_blind', 'electric', 'air'],
    moves: ['lever_annular', 'lever_pipe', 'lever_blind', 'cover', 'bank', 'electric', 'air', 'store', 'on_annular', 'on_rams', 'lamp_run', 'lamp_air', ...['annular', 'pipe', 'blind'].flatMap((n) => [`lamp_${n}_open`, `lamp_${n}_shut`])],
    anchors: ['bottles', 'panel', 'pumps', 'tank', 'store', 'on_annular', 'on_rams', 'electric', 'air', 'bank', 'lamps', 'lever_annular', 'lever_pipe', 'lever_blind', 'cover'],
  },
  drawworks: { tris: 16000, kb: 870, draws: 11, floor: 7, areas: [[-6.0, -3.4, -2.8, 2.8]], joins: [], moves: ['drum', 'brake'], anchors: ['drum', 'line', 'brake', 'motors', 'gearbox', 'guard'] },
  top_drive: { tris: 22000, kb: 870, draws: 14, joins: [layout.topDrive.hoseEnd], gap: 0.2, moves: ['quill', 'sheaves', 'links', 'elevator', 'elev_door'], anchors: ['block', 'motor', 'gooseneck', 'quill', 'links', 'elevators', 'dolly'] },
  crown_block: { tris: 6000, kb: 870, draws: 6, floor: 46.5, areas: [farArea(/^far_crown$/)], joins: [], moves: ['sheaves', 'fast_sheave'], anchors: ['sheaves', 'platform'] },
  // the strip along the discharge line where nobody can walk (site_nav.bin)
  standpipe_manifold: { tris: 12000, kb: 870, draws: 9, floor: 7, areas: [[-6.15, -2.75, -4.25, -2.6]], joins: [[-3.1, 7.6, -3.9], [-6.0, 7.6, -3.9]], gap: 0.2, moves: ['sp_valve_a', 'sp_valve_b', 'sp_bleed', 'needle'], anchors: ['sp_valve_a', 'sp_valve_b', 'sp_bleed', 'needle', 'standpipe'] },
  // the tank row with the suction valves
  tank_fittings: { tris: 14200, kb: 640, draws: 21, floor: 0, areas: [[-26.1, 8.5, 12.4, 17.2]], joins: [[-17.5, 0.8, 15.72], [-5.75, 0.8, 15.72]], gap: 0.2,
    moves: [...AGITATORS, ...TANK_VALVES, ...LEVELS], anchors: [...AGITATORS, ...TANK_VALVES, ...LEVELS, 'mud_gun', 'deck'] },
  // at the west end of the row (1h.7g): cone, slide gate and jet, sack table, pump, water, mask, sample tap; the panel at its left leg
  mixing_hopper: {
    tris: 9600, kb: 390, draws: 24, floor: 0, areas: [farArea(/^far_hopper$/), [-26.48, -26.05, 14.95, 15.17]], joins: [[-26.05, 0.42, 13.6]], gap: 0.2,
    moves: ['gate', 'gate_plate', 'shaker', 'water', 'mask', 'sack_barite', 'sack_clay', 'cup', 'shaft'], anchors: ['cone', 'gate', 'throat', 'shaker', 'sack_barite', 'sack_clay', 'sacks', 'water', 'mask', 'cup', 'pump'],
  },
  hopper_panel: { tris: 2100, kb: 95, draws: 12, floor: 0, areas: [farArea(/^far_hopper$/)], joins: [], moves: ['draught', 'lamp_run', 'lamp_shake', 'start', 'stop', 'shake'], anchors: ['draught', 'start', 'stop', 'shake', 'lamps'] },
  // the skid, and the outlet to the flare beside the present separator line
  // what follows the shaker (1h.7b): the cones on the end tank with their chute to the ground, the centrifuge on the far tank, a panel at each
  hydrocyclones: {
    tris: 13000, kb: 500, draws: 18, floor: 0, areas: [farArea(/^far_cones$/)], joins: [], middle: ['lever1', 'lever2'], moves: ['apex1', 'apex2', 'lever1', 'lever2', 'gauge1', 'gauge2'],
    anchors: ['desander', 'desander_tips', 'desilter', 'desilter_tips', 'pump1', 'pump2', 'return', 'gauge1', 'gauge2'],
  },
  cone_panel: { tris: 2800, kb: 130, draws: 15, floor: 2.77, areas: [[4.0, 4.65, 14.43, 14.71]], joins: [], moves: ['start1', 'stop1', 'wash1', 'start2', 'stop2', 'wash2', 'head1', 'head2', 'lamp1', 'lamp2', 'lamp_plug'], anchors: ['start1', 'stop1', 'wash1', 'head1', 'start2', 'stop2', 'wash2', 'head2'] },
  centrifuge: { tris: 6800, kb: 280, draws: 14, floor: 0, areas: [farArea(/^far_centrifuge$/)], joins: [], moves: ['bowl', 'feed_valve'], anchors: ['bowl', 'feed', 'cake', 'return', 'gear', 'bin'] },
  // a panel at the rail of the middle tank; a panel beside the shaker with a rack of new screens (1h.7b2)
  pit_panel: { tris: 4500, kb: 210, draws: 21, floor: 2.77, areas: [[-4.93, -4.17, 15.05, 15.47]], joins: [], moves: ['1', '2', '3'].flatMap((n) => ['start' + n, 'stop' + n, 'level' + n, 'lamp' + n]).concat(['pump_start', 'pump_stop', 'flow', 'lamp_pump', 'lamp_air']), anchors: ['1', '2', '3'].flatMap((n) => ['level' + n, 'start' + n, 'stop' + n]).concat(['flow', 'pump']) },
  shaker_panel: { tris: 3600, kb: 190, draws: 17, floor: 2.77, areas: [[-0.95, -0.55, 12.5, 14.56]], joins: [], middle: ['feed', 'angle'], moves: ['start', 'stop', 'feed', 'angle', 'shake', 'lamp_run', 'lamp_over', 'screen_fine', 'screen_coarse'], anchors: ['start', 'stop', 'feed', 'angle', 'shake', 'screens'] },
  bowl_panel: { tris: 2300, kb: 110, draws: 12, floor: 2.77, areas: [[-20.62, -20.18, 13.51, 13.84]], joins: [], moves: ['start', 'stop', 'wash', 'speed', 'load', 'lamp_bowl', 'lamp_feed', 'lamp_fault'], anchors: ['start', 'stop', 'wash', 'speed', 'load'] },
  choke_manifold: { tris: 20500, kb: 900, draws: 29, floor: 0, areas: [farArea(/^far_choke$/), [13.4, 13.95, 5, 9.65]], joins: [[9.6, 1.17, 4.5], [13.1, 1.17, 6.2], [13.6, 0.44, 9.5]], gap: 0.2,
    moves: ['choke_hand', ...seq(9, (k) => 'valve_' + k), ...seq(9, (k) => 'flag_' + k), 'needle1', 'needle2'], anchors: ['buffer', 'hand_choke', 'remote_choke', 'valves', 'gauges'] },
  // on the drill floor before the driller's cabin (1h.7c)
  choke_panel: { tris: 1800, kb: 95, draws: 10, floor: 7, areas: [[-3.25, -2.8, 5.75, 6.25]], joins: [], moves: ['before', 'position', 'lamp_end', 'narrower', 'wider'], anchors: ['before', 'position', 'narrower', 'wider'] },
  // on the lower deck of the production platform (1h.7d): the vessel with its valves, and the panel in front of it
  test_separator: {
    tris: 26500, kb: 960, draws: 36, floor: -0.02, areas: [farArea(/^far_test_separator$/)], joins: [[-18.1, 1.7, 7.0], [-23.4, 6.9, 4.2]], gap: 0.3,
    moves: ['cover', 'inlet', 'gas', 'oil', 'water', 'vent', 'pressure', 'flow_gas', 'flow_oil', 'flow_water'], anchors: ['vessel', 'inlet', 'weir', 'gas_space', 'gas_valve', 'oil_valve', 'water_valve', 'glass', 'oil_glass', 'gauge', 'meters', 'relief', 'vent'],
  },
  separator_panel: { tris: 4800, kb: 220, draws: 42, floor: 0, areas: [farArea(/^far_separator_panel$/)], joins: [], middle: ['gas', 'oil', 'water'], moves: ['gas', 'oil', 'water', 'position', 'test', 'reset', 'well_open', 'well_shut', 'inlet_open', 'inlet_shut', 'narrower', 'wider', 'stop', ...['pressure', 'level', 'oil', 'water', 'stop', 'ready', 'test'].map((n) => 'lamp_' + n)], anchors: ['well', 'choke', 'inlet', 'gas', 'oil', 'water', 'test', 'reset', 'stop'] },
  // further along the same deck (1h.7d3): the pumps that send the oil ashore with a post at each, the meters behind them and their panel
  export_pump: {
    tris: 18500, kb: 700, draws: 20, floor: 0, areas: [farArea(/^far_export_pump_1$/)], joins: [], middle: ['check'], moves: ['suction', 'shaft', 'check', 'outlet', 'back', 'vent', 'in', 'press'],
    anchors: ['suction', 'outlet', 'vent', 'in', 'press', 'strainer', 'casing', 'motor', 'back', 'check', 'bearing'],
  },
  pump_post: { tris: 2500, kb: 115, draws: 12, floor: 0, areas: [farArea(/^far_pump_post_1$/)], joins: [], moves: ['heat', 'shake', 'lamp_run', 'lamp_warn', 'lamp_trip', 'start', 'stop'], anchors: ['heat', 'shake', 'start', 'stop', 'lamps'] },
  meter_skid: { tris: 16500, kb: 620, draws: 19, floor: 0, areas: [[-14.56, -5.04, -13.1, -10.65]], joins: [], moves: ['first_in', 'first_out', 'second_in', 'second_out', 'cross', 'read1', 'read2'], anchors: ['first_in', 'second_in', 'cross', 'read1', 'read2', 'meters'] },
  meter_panel: { tris: 2700, kb: 125, draws: 12, floor: 0, areas: [[-10.05, -9.15, -10.76, -10.2]], joins: [], middle: ['selector'], moves: ['meter1', 'meter2', 'line', 'lamp_first', 'lamp_second', 'lamp_differ', 'selector'], anchors: ['meter1', 'meter2', 'line', 'selector', 'lamps'] },
  // gas (1h.7h): the compressor with its oil and the drains of its scrubber, the panel in front of it, the fans on top of the coolers one deck higher
  compressor: {
    tris: 26500, kb: 1060, draws: 34, floor: 7, areas: [farArea(/^far_compressor_1$/)], joins: [[-11.4, 9.25, -6.6], [-12.6, 10.62, -7.3], [-15.2, 10.92, -6.0], [-13.9, 11.6, -8.0]], gap: 0.4, middle: ['level'],
    moves: ['shaft', 'fast', 'pump', 'oil_local', 'inlet', 'check', 'outlet', 'press_in', 'press_out', 'back', 'level', 'auto', 'drain'],
    anchors: ['oil_local', 'press_in', 'press_out', 'drain', 'scrubber', 'level', 'inlet', 'motor', 'gear', 'casing', 'oil', 'back', 'check', 'outlet', 'auto'],
  },
  compressor_panel: {
    tris: 8600, kb: 415, draws: 60, floor: 7, areas: [farArea(/^far_compressor_panel$/), [-14.9, -14.4, -8.9, -7.7]], joins: [], middle: ['pump', 'inlet', 'back', 'outlet', 'fan'],
    moves: [...['level', 'hot', 'oil', 'bearing', 'flow', 'stopped'].flatMap((n) => ['lamp_' + n, 'first_' + n]), 'flow', 'in', 'out', 'gas', 'heat', 'shake', 'oil', ...['oil_run', 'run', 'inlet', 'outlet', 'fan', 'reset'].map((n) => 'lamp_' + n), 'pump', 'inlet', 'outlet', 'fan', 'back', 'start', 'stop', 'ack', 'reset'],
    anchors: ['flow', 'in', 'out', 'gas', 'heat', 'shake', 'oil', 'tiles', 'pump', 'start', 'stop', 'inlet', 'outlet', 'fan', 'ack', 'reset', 'back_knob'],
  },
  // oil (1h.7i): the tree of the first well, which five others repeat, three of them turned about; the valves of the manifold; the panel that holds the valves open
  well_tree: {
    tris: 17400, kb: 700, draws: 19, floor: 0, areas: [[-15.95, -14.35, 0.95, 3.0]], joins: [[-15, 1.5, 2.95]], gap: 0.2,
    moves: ['master', 'wing', 'choke_mark', 'choke', 'before', 'warm', 'after'],
    anchors: ['before', 'warm', 'after', 'deep', 'master', 'wing', 'choke', 'hand', 'swab', 'inject', 'line', 'box'],
  },
  well_manifold: {
    tris: 13400, kb: 500, draws: 9, floor: 0, areas: [[-4.5, -1.75, -4.1, 4.1]], joins: [[-4.4, 1.3, 0.9], [-2.97, 1.95, 0.9], [-1.9, 1.5, 0.9]], gap: 0.2,
    moves: ['main', 'test'],
    anchors: ['main', 'test', 'line', 'main_header', 'test_header'],
  },
  well_panel: {
    tris: 10000, kb: 470, draws: 43, floor: 0, areas: [farArea(/^far_well_panel$/), [-19.8, -19.5, -0.7, 0.7]], joins: [], middle: ['pump', 'deep', 'master', 'wing', 'main', 'test', 'inject'],
    moves: ['lamp_high', 'lamp_low', 'lamp_oil', 'lamp_cold', 'lamp_stopped', 'oil', 'before', 'after', 'warm', 'lamp_run', 'pump', 'lamp_deep', 'deep', 'lamp_master', 'master', 'lamp_wing', 'wing', 'lamp_main', 'main', 'lamp_test', 'test', 'lamp_inject', 'inject', 'lamp_reset', 'reset', 'stop', 'lamp_ready'],
    anchors: ['oil', 'before', 'after', 'warm', 'lamps', 'pump', 'deep', 'master', 'wing', 'main', 'test', 'inject', 'reset', 'stop'],
  },
  cooler_fans: { tris: 3900, kb: 130, draws: 10, floor: 18.1, areas: [[-14.4, -10.4, -12, -4]], joins: [], moves: ['fan_a', 'fan_b'], anchors: ['fan_a', 'fan_b'] },
  // alarm and fire water (1h.7f): panel on the wall of the control room, panel at the skid of the fire pump, the pump, the pipes with nozzles, valve, detectors and siren
  safety_panel: {
    tris: 4800, kb: 225, draws: 45, floor: 8.02, areas: [[6.9, 7.2, -11.2, -9.7]], joins: [], middle: ['vent', 'water'],
    moves: ['pressure', 'ring', 'heat', 'quiet', 'siren', 'stop', 'reset', 'vent', 'water', ...['gas1', 'gas2', 'gas3', 'flame1', 'flame2', 'flame3', 'pump', 'buzzer', 'siren', 'stop', 'vent', 'water', 'reset'].map((n) => 'lamp_' + n)],
    anchors: ['lamps', 'flames', 'pressure', 'ring', 'heat', 'quiet', 'siren', 'stop', 'vent', 'water', 'reset'],
  },
  fire_pump_panel: { tris: 2100, kb: 95, draws: 15, floor: 0, areas: [[9.1, 9.8, 3.2, 3.9]], joins: [], moves: ['ring', 'lamp_run', 'lamp_call', 'start', 'stop'], anchors: ['ring', 'start', 'stop', 'lamps'] },
  fire_pump: { tris: 12000, kb: 450, draws: 14, floor: 0, areas: [farArea(/^far_fire_pump$/)], joins: [], moves: ['shaft', 'press'], anchors: ['pump', 'engine', 'coupling', 'batteries', 'press'] },
  deluge: { tris: 11500, kb: 460, draws: 16, floor: 0, areas: [farArea(/^far_deluge$/)], joins: [], moves: ['valve', 'press', 'lamp_gas1', 'lamp_gas2', 'lamp_gas3', 'lamp_flame1', 'lamp_flame2', 'lamp_flame3', 'lamp_beacon'], anchors: ['gas', 'flame', 'siren', 'nozzles', 'valve', 'press'] },
  // muster area (1h.7f2): the board with the tags; the lifeboat with its arms, winch and straps
  muster_board: {
    tris: 3600, kb: 200, draws: 42, floor: 0, areas: [[19.75, 20.95, 14.2, 14.5]], joins: [], middle: ['report'],
    moves: [...Array.from({ length: 9 }, (_, i) => 'tag' + i), 'report', 'sound', 'count', 'call', 'lamp_siren'], anchors: ['board', 'sound', 'count', 'call', 'report', 'radio'],
  },
  boat_station: {
    tris: 16500, kb: 640, draws: 48, floor: -0.96, areas: [[17.3, 26.2, 13.6, 18.4]], joins: [], middle: ['loose1', 'loose2', 'rudder'],
    moves: ['gripe1', 'gripe2', 'strap1', 'strap2', 'loose1', 'loose2', 'fall1', 'fall2', 'drum', 'hoist', 'brake', 'boat', 'hatch', 'hook1', 'hook2', 'propeller', 'rudder'],
    anchors: ['gripe1', 'gripe2', 'ropes', 'brake', 'winch', 'hoist', 'boat', 'engine', 'hatch', 'hooks'],
  },
  // helideck (1h.7f3): the helicopter is flown by the scene; monitors, red lights and the thing that lies loose; the panel beside the deck
  helicopter: { tris: 14500, kb: 470, draws: 32, moves: ['door_l', 'door_r', 'rotor', 'tail_rotor', 'lamp_beacon', 'chocks'], joins: [], anchors: ['rotor', 'tail', 'door_l', 'door_r', 'wheels', 'nose', 'beacon'] },
  helideck_gear: {
    tris: 7200, kb: 235, draws: 20, floor: 19.4, areas: [[16.2, 18.4, -4.8, 4.7]], joins: [], middle: ['aim1', 'aim2'], moves: ['foam', 'aim1', 'aim2', 'lamp_red', 'loose'], anchors: ['monitor1', 'monitor2', 'foam', 'light', 'loose', 'rescue'],
  },
  deck_panel: {
    tris: 3600, kb: 165, draws: 24, floor: 20.9, areas: [[17.6, 18.12, -0.36, 0.75]], joins: [], middle: ['wind', 'red'],
    moves: ['wind', 'red', 'lamp_red', 'no', 'clear', 'crane', 'sweep', 'posts', 'chocks', 'out', 'in'], anchors: ['wind', 'red', 'radio', 'no', 'clear', 'crane', 'sweep', 'posts', 'chocks', 'out', 'in'],
  },
  // a generator in its container, three times; the cabinets in the switch house (1h.7e)
  genset: {
    tris: 21500, kb: 830, draws: 23, floor: 0, areas: [[-35.1, -22.9, 0.18, 2.62]], joins: [[-35.12, 0.45, 1.85]], gap: 0.45,
    moves: ['lid', 'fan', 'belt', 'shaft', 'heat', 'speed', 'lamp_run', 'lamp_trip'], anchors: ['engine', 'radiator', 'generator', 'filter', 'panel', 'heat'],
  },
  switchboard: {
    tris: 18500, kb: 920, draws: 55, floor: 0.2, areas: [farArea(/^far_switchboard$/)], joins: [], middle: ['a', 'b'].flatMap((k) => ['knob_' + k, 'switch_' + k]).concat(['pumps', 'top', 'lights']),
    moves: ['a', 'b'].flatMap((k) => ['lamp_run_', 'lamp_on_', 'lamp_warn_', 'lamp_trip_', 'load_', 'heat_', 'knob_', 'switch_', 'start_', 'stop_'].map((n) => n + k))
      .concat(['scope', 'freq', 'leak', 'mud', 'drive', 'pumps', 'top', 'lights', ...['step', 'live', 'leak', 'lights', 'hold', 'hot', 'top', 'light', 'battery'].map((n) => 'lamp_' + n)]),
    anchors: ['scope', 'bar', 'freq', 'leak', 'lights', 'drives', 'drive', 'battery', ...['a', 'b'].flatMap((k) => ['governor_', 'switch_', 'load_', 'heat_', 'start_'].map((n) => n + k))],
  },
  // tools standing on the floor beside the well: between the drawworks, the doghouse and the V-door (1f.2)
  drill_floor: { tris: 36000, kb: 1320, draws: 28, floor: 7, areas: [[-3.4, 4.3, -6.35, 5.35]], joins: [], moves: ['rn_travel', 'rn_head', 'rn_torque', 'rn_roller1', 'rn_roller2', 'rn_roller3', 'rn_roller4', 'rn_needle1', 'rn_needle2', 'rn_needle3', 'slip1', 'slip2', 'slip3'], anchors: ['roughneck', 'roughneck_head', 'power_slips', 'slips', 'winch', 'subs'] },
};
const NAMES = Object.keys(MODELS);
const SMALL = ['pump_control', 'crane_unit', 'driller_desk', 'pipe_panel', 'cone_panel', 'bowl_panel', 'pit_panel', 'hopper_panel', 'shaker_panel', 'choke_panel', 'separator_panel', 'pump_post', 'meter_panel', 'compressor_panel', 'well_panel', 'safety_panel', 'fire_pump_panel', 'muster_board', 'deck_panel'], TWINLESS = ['drill_floor', 'pump_control', 'crane_station', 'driller_desk', 'pipe_panel', 'cone_panel', 'bowl_panel', 'pit_panel', 'hopper_panel', 'shaker_panel', 'choke_panel', 'safety_panel', 'fire_pump_panel', 'muster_board', 'helideck_gear', 'deck_panel'], ON_STAGE = ['bop_cut', 'crane_unit', 'helicopter']; // boxes one stands close to; without a simple version; not in a place of their own
const RIG_MATERIALS = [...readFileSync(fileURLToPath(new URL('../tools/blender/build_rig.py', import.meta.url)), 'utf8').matchAll(/^ {4}'([A-Z]\w+)': \(0x/gm)].map((m) => m[1]);
const KEYS = ['schema', 'class', 'model', 'file', 'units', 'bounds', 'places', 'moves', 'groups', 'anchors', 'view'];
const point = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);

it('every file in equipment/ is covered here', () => {
  expect(readdirSync(ASSETS + 'equipment').sort()).toEqual(NAMES.flatMap((n) => [n + '.glb', n + '.json']).sort());
});

describe.each(Object.entries(MODELS))('close-up model %s', (name, want) => {
  const g = readGlb(`equipment/${name}.glb`);
  const info = infoOf(name);
  const pts = g.nodes.filter((n) => n.name !== 'static__Wire').flatMap((n) => n.points()); // the fast line runs up to the crown
  const all = box(pts);

  it('stays inside its budgets and uses the materials of the rig', () => {
    const tris = g.nodes.reduce((s, n) => s + g.doc.accessors[n.prim.indices].count / 3, 0);
    expect(tris).toBeLessThanOrEqual(want.tris);
    expect(tris).toBeGreaterThan(want.tris * 0.5);
    expect(g.nodes.length).toBeLessThanOrEqual(want.draws);
    expect(g.doc.materials.length).toBeLessThanOrEqual(8);
    for (const m of g.doc.materials) expect(RIG_MATERIALS).toContain(m.name);
    expect(g.doc.images).toBeUndefined();
    expect(statSync(ASSETS + `equipment/${name}.glb`).size / 1024).toBeLessThan(want.kb);
  });

  it('is described in the one format of all models', () => {
    expect(Object.keys(info).slice(0, KEYS.length)).toEqual(KEYS);
    for (const k of Object.keys(info).slice(KEYS.length)) expect(['views', 'reeving', 'note', 'flow', 'boat', 'heli']).toContain(k);
    expect(info).toMatchObject({ schema: 'use.equipment/1', class: 'C (illustrative)', file: name + '.glb', units: 'm' });
    expect([info.model, info.note, info.reeving && info.reeving.about, JSON.stringify(g.doc.asset.extras)].join(' ')).not.toMatch(/\d/); // no claimed sizes or ratings
    for (const m of Object.values(info.moves)) {
      for (const k of Object.keys(m)) expect(['kind', 'axis', 'range', 'rest', 'nodes', 'parent']).toContain(k);
      expect(['lever', 'wheel', 'spin', 'slide', 'needle', 'tilt', 'shake', 'static', 'lamp']).toContain(m.kind);
      expect(point(m.axis) && Number.isFinite(m.rest) && m.nodes.length > 0).toBe(true);
      expect(m.range === null || (m.range.length === 2 && m.range.every(Number.isFinite))).toBe(true);
      if ('parent' in m) expect(info.moves[m.parent]).toBeTruthy();
    }
    for (const list of Object.values(info.groups)) for (const id of list) expect(info.moves[id]).toBeTruthy();
    for (const v of [info.view, ...Object.values(info.views || {})]) {
      expect(Object.keys(v)).toEqual(['az', 'el', 'dist', 'target']);
      expect([v.az, v.el, v.dist].every(Number.isFinite) && point(v.target)).toBe(true);
      expect(v.dist).toBeGreaterThan(SMALL.includes(name) ? 1 : 2);
    }
  });

  it('names its nodes as the description says', () => {
    for (const n of g.nodes) {
      expect(n.name).toMatch(/^(static|move_[a-z][a-z0-9_]*?)__[A-Z][A-Za-z_]+$/);
      expect(n.mat).toBe(g.doc.materials[n.prim.material].name);
      expect([n.rotation, n.scale, n.matrix]).toEqual([undefined, undefined, undefined]);
      if (n.id === 'static') expect([n.translation, n.parent]).toEqual([undefined, null]);
    }
    expect(new Set(g.nodes.map((n) => n.name)).size).toBe(g.nodes.length);
    expect(Object.keys(info.moves).sort()).toEqual([...want.moves].sort());
    expect(Object.values(info.moves).flatMap((m) => m.nodes).sort()).toEqual(g.nodes.filter((n) => n.id !== 'static').map((n) => n.name).sort());
  });

  it('moves its parts about sensible pivots', () => {
    for (const [id, m] of Object.entries(info.moves)) {
      const own = g.nodes.filter((n) => n.id === 'move_' + id);
      expect(own.map((n) => n.name).sort()).toEqual(m.nodes);
      expect(new Set(own.map((n) => n.at.map((v) => v.toFixed(4)).join())).size, id).toBe(1); // one pivot
      for (const n of own) if (m.parent) expect(n.parent).toMatch(new RegExp(`^move_${m.parent}__`)); else expect(n.parent).toBe(null);
      expect(Math.hypot(...m.axis)).toBeCloseTo(1, 3);
      expect(m.rest, id).toBe(0); // no rotation at rest
      if (m.kind === 'spin' || m.kind === 'static') expect(m.range).toBe(null);
      else expect(['slide', 'shake'].includes(m.kind) || (want.middle || []).includes(id) ? Math.min(...m.range) <= 0 && Math.max(...m.range) >= 0 : m.range.includes(0), id).toBe(true);
      const b = box(own.flatMap((n) => n.points()));
      own[0].at.forEach((v, k) => { expect(v, id).toBeGreaterThan(b[0][k] - 0.07); expect(v, id).toBeLessThan(b[1][k] + 0.07); });
      if (m.kind === 'spin' || m.kind === 'wheel') { // round about the axis
        const side = [0, 1, 2].filter((k) => Math.abs(m.axis[k]) < 0.5);
        for (const k of side) expect(Math.abs(b[0][k] + b[1][k] - 2 * own[0].at[k]), id).toBeLessThan(0.08);
      }
    }
  });

  it('has clean geometry with baked shading', () => {
    let lo = 1, hi = 0;
    for (const n of g.nodes) {
      const a = n.prim.attributes, p = g.rows(a.POSITION), q = g.rows(a.NORMAL), u = g.rows(a.TEXCOORD_0), c = g.rows(a.COLOR_0);
      let ok = [q, u, c].every((r) => r.length === p.length) && g.rows(n.prim.indices).every(([i]) => i < p.length);
      p.forEach((_, i) => {
        ok = ok && [...p[i], ...u[i]].every(Number.isFinite) && Math.abs(Math.hypot(...q[i]) - 1) < 0.03 && c[i][0] === c[i][1] && c[i][1] === c[i][2] && c[i][3] === 1;
        lo = Math.min(lo, c[i][0]);
        hi = Math.max(hi, c[i][0]);
      });
      expect(ok, n.name).toBe(true);
    }
    expect(lo).toBeGreaterThan(0.24);
    expect(lo).toBeLessThan(0.45);
    expect(hi).toBeGreaterThan(0.97);
  });

  it('describes its extent, labels and camera', () => {
    for (const k of [0, 1, 2]) {
      expect(info.bounds[0][k]).toBeCloseTo(all[0][k], 2);
      expect(info.bounds[1][k]).toBeCloseTo(all[1][k], 2);
      expect(info.view.target[k]).toBeGreaterThan(all[0][k]);
      expect(info.view.target[k]).toBeLessThan(all[1][k]);
    }
    for (const a of want.anchors) expect(point(info.anchors[a]), a).toBe(true);
    for (const [id, p] of Object.entries(info.anchors)) p.forEach((v, k) => { expect(v, id).toBeGreaterThan(all[0][k] - 0.3); expect(v, id).toBeLessThan(all[1][k] + 0.3); });
  });

  it('stands where the simple version stands and meets the present lines', () => {
    for (const pl of info.places) {
      expect(Object.keys(pl)).toEqual(pl.turned ? ['offset', 'turned', 'replaces', 'at'] : ['offset', 'replaces', 'at']);
      pl.at.forEach((v, k) => expect(Math.abs(v - ((pl.turned && k !== 1 ? -1 : 1) * (all[0][k] + all[1][k])) / 2 - (pl.offset ? pl.offset[k] : 0))).toBeLessThan(0.02));
      expect(pl.replaces.length > 0).toBe(pl.offset !== null && !TWINLESS.includes(name));
    }
    expect(info.places[0].offset).toEqual(ON_STAGE.includes(name) ? null : [0, 0, 0]);
    if (want.areas) {
      const out = pts.filter((p) => p[1] < want.floor + 2 && !want.areas.some(([x0, x1, z0, z1]) => p[0] >= x0 - 0.15 && p[0] <= x1 + 0.15 && p[2] >= z0 - 0.15 && p[2] <= z1 + 0.15));
      expect(out.slice(0, 3)).toEqual([]);
      expect(all[0][1]).toBeGreaterThanOrEqual(want.floor - 0.002); // stands on its floor
      expect(all[0][1]).toBeLessThan(want.floor + 0.03);
    }
    for (const j of want.joins) expect(Math.min(...pts.map((p) => Math.hypot(p[0] - j[0], p[1] - j[1], p[2] - j[2]))), j.join()).toBeLessThan(want.gap);
  });
});

describe('simple versions of the machines', () => {
  const places = NAMES.flatMap((n) => infoOf(n).places.map((p) => ({ n, ...p })));
  const ids = new Set([...rig.nodes, ...site.nodes, ...platform.nodes].map((n) => n.id));
  it('are node groups of their own, and each is hidden by exactly one close-up model', () => {
    const hidden = places.flatMap((p) => p.replaces);
    expect(new Set(hidden).size).toBe(hidden.length);
    for (const id of hidden) if (id === 'top_drive') expect(existsSync(ASSETS + 'models/top_drive.glb')).toBe(true); else if (id.startsWith('kit_')) expect(TWINS[id], id).toBeTruthy(); else expect(ids.has(id), id).toBe(true); // kit_: one of the repeated parts, src/scene/offshore/platform.js
    for (const id of ids) if (/^(far_|pump\d_rod|shaker_deck)/.test(id)) expect(hidden, id).toContain(id);
    for (const id of ['rotary', 'line_suction', 'line_discharge', 'line_return', 'static']) { expect(ids.has(id), id).toBe(true); expect(hidden).not.toContain(id); }
    expect(group(/^far_choke$/).map((n) => n.mat)).toEqual(['Site_VC']);
  });
  it('take away exactly the small parts they stand for', () => {
    const kits = { own: 'platform_details', shared: 'platform_shared' }, placed = (id) => { const { kit, part, here } = TWINS[id], { kits: all } = JSON.parse(readFileSync(ASSETS + `offshore/${kits[kit]}.json`, 'utf8')); return all[part].instances.filter((p) => here(...p)); };
    expect(Object.keys(TWINS).sort()).toEqual(places.flatMap((p) => p.replaces).filter((id) => id.startsWith('kit_')).sort());
    for (const p of places.filter((x) => x.n === 'well_tree')) { const own = placed(p.replaces[0]); expect(own.length, p.replaces[0]).toBe(1); expect(Math.hypot(own[0][0] - p.at[0], own[0][2] - p.at[2]), p.replaces[0]).toBeLessThan(0.4); expect(Boolean(p.turned)).toBe(own[0][2] < 0); }
    expect([placed('kit_lifeboat').length, placed('kit_manifold').length]).toEqual([1, 12]);
  });
  it('stand at the offsets of the places', () => {
    const [a, b] = places.filter((p) => p.n === 'mud_pump');
    const p1 = far(/^far_pump1$/), p2 = far(/^far_pump2$/);
    b.offset.forEach((v, k) => expect(p2[0][k] - p1[0][k]).toBeCloseTo(v - a.offset[k], 3));
  });
  it('move the pump rods on the same lines, polished in both versions', () => {
    const g = readGlb('equipment/mud_pump.glb');
    for (const k of [1, 2, 3]) {
      const chrome = rig.nodes.find((n) => n.name === `pump1_rod${k}__Chrome`), s = box(chrome.points()), own = g.nodes.filter((n) => n.id === `move_rod${k}`);
      expect(own.map((n) => n.mat)).toEqual(['Chrome']);
      expect(own[0].at[1]).toBeCloseTo((s[0][1] + s[1][1]) / 2, 2);
      expect(own[0].at[2]).toBeCloseTo((s[0][2] + s[1][2]) / 2, 2);
    }
  });
  it('no longer have a head frame that floats above the accumulator bottles', () => {
    const y = (mat) => box(rig.nodes.find((n) => n.name === `far_accumulator__${mat}`).points());
    expect(y('Paint_Grey')[0][1]).toBeCloseTo(y('Paint_Red')[1][1], 3);
  });
});

describe('fit of the close-up models', () => {
  it('keeps the heights of the simple top drive', () => {
    const g = readGlb('equipment/top_drive.glb');
    const pivot = (id) => g.nodes.find((n) => n.id === id).at;
    expect(pivot('move_sheaves')[1]).toBeCloseTo(layout.topDrive.sheaveY, 3);
    expect([pivot('move_quill')[0], pivot('move_quill')[2]]).toEqual([0, 0]);
    expect(box(g.nodes.filter((n) => n.id === 'move_quill').flatMap((n) => n.points()))[0][1]).toBeCloseTo(0, 3);
  });
  it('reeves block and crown with vertical ropes on the grooves of both sheave packs', () => {
    const { runs } = infoOf('crown_block').reeving;
    expect(runs).toHaveLength(10);
    for (const [low, high] of runs) {
      expect(low[1]).toBeCloseTo(layout.topDrive.sheaveY, 3);
      expect(high[1]).toBeCloseTo(layout.crownY + 0.75, 3);
      expect(low[0]).toBeCloseTo(high[0], 3);
      expect(Math.abs(low[2] - high[2])).toBeLessThan(0.25);
    }
  });
  it('shows the shaker screens as woven wire, not as a plate', () => {
    const [n, ...more] = readGlb('equipment/shale_shaker.glb').nodes.filter((x) => x.id === 'move_screens');
    expect(more).toEqual([]);
    expect(n.mat).toBe('Steel_Bare'); // no picture of a grating on it
  });
});
