// Moves the detailed machines (./equipment.js) with the illustrative state of the circulation. Shared
// by the land rig (./rig.js) and the jack-up rig (./offshore/jackup.js). Reads the state only.
import { moveValue } from './equipment.js';
import { PARAMS } from '../sim/circulation.js';

const psi = (v) => Math.min(1, v / 3000);
const HOISTING = ['drawworks', 'top_drive', 'crown_block'];

export function createMachineDrive(equipment) {
  const spin = { drum: 0, quill: 0, stir: 0, bowl: 0, clean: 0, lastY: null }; // clean: 0..1, cones and centrifuge at work
  return {
    spin,
    /** blockY: height of the block; hoisting: { quill } given by a lesson; owns(key): a lesson moves this one. */
    update(view, dt, { flowFrac, blockY, clock, hoisting = null, owns = () => false }) {
      const dy = spin.lastY === null ? 0 : blockY - spin.lastY;
      spin.lastY = blockY;
      spin.drum += dy * 2.4;
      spin.quill -= flowFrac > 0.01 ? dt * 1.9 : 0;
      spin.stir += dt * 3.2;
      const cleans = flowFrac > 0.01 || view.flowOutGpm > 4; // while mud comes back from the well
      spin.clean = Math.max(0, Math.min(1, spin.clean + (cleans ? dt : -dt) / 5));
      spin.bowl += dt * 26 * spin.clean;
      const stroke = view.strokesExact || 0;
      for (const p of equipment.shown) {
        if (owns(p.key) && !HOISTING.includes(p.id)) continue;
        const m = p.moves, put = (name, v) => equipment.set(m[name], v);
        switch (p.id) {
          case 'mud_pump':
            for (const k of [1, 2, 3]) put('rod' + k, 0.16 * Math.sin((stroke + (k - 1) / 3) * Math.PI * 2));
            put('sheave', stroke * Math.PI * 2 * 3.5);
            put('needle', moveValue(m.needle, psi(view.sppPsi)));
            break;
          case 'pump_control': put('lamp', view.pumpOn ? 1 : 0); put('rate', moveValue(m.rate, (view.spm || 0) / PARAMS.spmMax)); break;
          case 'driller_desk': // nobody works the hoist outside a lesson: brake set, lever in the middle
            put('pumps_lamp', view.pumpOn ? 1 : 0); put('pumps_rate', moveValue(m.pumps_rate, (view.spm || 0) / PARAMS.spmMax));
            put('drive_lamp', flowFrac > 0.01 ? 1 : 0); put('drive_rate', moveValue(m.drive_rate, flowFrac > 0.01 ? 0.5 : 0));
            put('brake', m.brake.range[1]); put('lever', 0); put('slips', m.slips.range[0]); put('connection', m.connection.range[1]);
            for (const n of ['lamp_slips', 'lamp_limit', 'lamp_relief']) put(n, 0);
            break;
          case 'pipe_panel': for (const n of ['links', 'elevator', 'roughneck']) put(n, m[n].range[0]); break;
          case 'shale_shaker': put('deck', flowFrac > 0.01 || view.flowOutGpm > 4 ? Math.sin(clock * 61) * 0.004 : 0); break;
          case 'drill_floor': for (const n of ['slip1', 'slip2', 'slip3']) put(n, m[n].range[1]); break; // the string turns: the wedges are lifted
          case 'drawworks': put('drum', spin.drum); break;
          case 'top_drive': put('quill', hoisting ? hoisting.quill : spin.quill); put('sheaves', spin.drum * 1.5); break;
          case 'crown_block': put('sheaves', spin.drum * 1.5); put('fast_sheave', spin.drum * 2.2); break;
          case 'standpipe_manifold': put('needle', moveValue(m.needle, psi(view.sppPsi))); break;
          case 'hydrocyclones': for (const n of ['gauge1', 'gauge2']) put(n, moveValue(m[n], 0.66 * spin.clean)); break;
          case 'cone_panel': for (const n of ['1', '2']) { put('head' + n, moveValue(m['head' + n], 0.66 * spin.clean)); put('lamp' + n, cleans ? 1 : 0); } put('lamp_plug', 0); break;
          case 'centrifuge': put('bowl', spin.bowl); put('feed_valve', moveValue(m.feed_valve, spin.clean)); break;
          case 'bowl_panel': put('speed', moveValue(m.speed, 0.8 * spin.clean)); put('load', moveValue(m.load, 0.36 * spin.clean)); put('lamp_bowl', spin.clean > 0.9 ? 1 : 0); put('lamp_feed', cleans && spin.clean > 0.9 ? 1 : 0); put('lamp_fault', 0); break;
          case 'accumulator': // ready: bottles open, pumps waiting, everything open, the cover down
            for (const n of ['annular', 'pipe', 'blind']) { put('lever_' + n, m['lever_' + n].range[0]); put(`lamp_${n}_open`, 1); put(`lamp_${n}_shut`, 0); }
            for (const n of ['bank', 'electric', 'air', 'store']) put(n, m[n].range[1]);
            for (const n of ['on_annular', 'on_rams', 'cover', 'lamp_run', 'lamp_air']) put(n, 0);
            break;
          case 'choke_manifold': // nothing comes from the preventers: all valves shut, no pressure
            for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) { put('valve_' + n, 0); put('flag_' + n, 0); }
            put('choke_hand', moveValue(m.choke_hand, 0.5)); put('needle1', 0); put('needle2', 0);
            break;
          case 'choke_panel': put('before', 0); put('position', moveValue(m.position, 0.5)); put('lamp_end', 0); break;
          case 'pit_panel':
            for (const n of ['1', '2', '3']) { put('level' + n, moveValue(m['level' + n], 0.5 + ((view.pitBbl || 400) - 400) / 12)); put('lamp' + n, 1); }
            put('flow', moveValue(m.flow, (view.spm || 0) / PARAMS.spmMax)); put('lamp_pump', view.pumpOn ? 1 : 0); put('lamp_air', 0);
            break;
          case 'shaker_panel': put('shake', moveValue(m.shake, cleans ? 0.7 : 0)); put('lamp_run', cleans ? 1 : 0); put('lamp_over', 0); put('feed', cleans ? 0 : m.feed.range[0]); put('angle', 0); break;
          case 'tank_fittings':
            for (const n of ['agitator1', 'agitator2a', 'agitator2b', 'agitator3a', 'agitator3b']) put(n, spin.stir);
            for (const n of ['level1', 'level2', 'level3']) put(n, moveValue(m[n], 0.5 + ((view.pitBbl || 400) - 400) / 12));
            break;
          default:
        }
      }
    },
  };
}
