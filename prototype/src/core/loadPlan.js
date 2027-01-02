// What the 3D scene needs, in the order in which it is fetched (ROADMAP 1e.1), one plan per
// environment (1g.1). required: the installation itself. As soon as it stands, the scene can be used;
// everything else arrives while the learner is already inside, and a missing part never blocks the
// rest. The files of one environment are never fetched for the other one, except what both use: surfaces,
// people and the machines of a drilling rig.
import SIZES from './assetSizes.json';

const surfaces = (sets) => sets.flatMap((s) => ['diff', 'nor', 'arm'].map((k) => 'textures/' + s + '_' + k + '.ktx2'));
const equipment = (ids) => ids.flatMap((n) => ['.glb', '.json'].map((e) => 'equipment/' + n + e));
const steps = (stage, ids) => ids.map((id) => ({ id, stage }));
/** The production area beside the land rig (1i), both qualities; the world leaves out the one the tier does not draw. */
const production = (names) => ['high', 'mobile'].flatMap((q) => names.flatMap((n) => [`production/${q}/${n}.glb`, `production/${q}/${n}.json`]));
export const PRODUCTION_SITE = ['field', 'srp_unit', 'esp_surface', 'jet_surface'];
/** The well intervention equipment on its service pad (1j), both qualities, like the production area. */
const intervention = (names) => ['high', 'mobile'].flatMap((q) => names.flatMap((n) => [`intervention/${q}/${n}.glb`, `intervention/${q}/${n}.json`]));
export const INTERVENTION_SITE = ['int_staging', 'sl_unit', 'sl_pce', 'ct_unit', 'ct_injector', 'ct_pce', 'ct_pump', 'ct_fluids'];
/** The machines one drives or operates (1k), both qualities. */
const fieldops = (names) => ['high', 'mobile'].flatMap((q) => names.flatMap((n) => [`fieldops/${q}/${n}.glb`, `fieldops/${q}/${n}.json`]));
export const FIELD_OPS_SITE = ['fo_pickup', 'fo_crane', 'fo_yard', 'fo_workover', 'fo_wo_floor'];
/** The well service base round the service pad and the crane yard (1l), both qualities. */
const servicesite = (names) => ['high', 'mobile'].flatMap((q) => names.flatMap((n) => [`servicesite/${q}/${n}.glb`, `servicesite/${q}/${n}.json`]));
export const SERVICE_SITE = ['ss_civil', 'ss_fluids', 'ss_support', 'ss_yard'];
/** The assemblies of the inspection view (1i, 1j) that the world does not draw: fetched when it opens, never at the start. */
export const INSPECT_FILES = [...production(['srp_completion', 'esp_completion', 'jet_completion']), ...intervention(['sl_tools', 'ct_bha'])];

/** The figures with a skeleton (1h.5): one mesh for all bodies and three pictures; ../people/crowd.js. */
export const PEOPLE = ['people/people.bin', 'people/people_colour.webp', 'people/people_relief.webp', 'people/people_masks.webp'];

const PLANS = {
  onshore: {
    stages: [
      { id: 'app', required: true }, { id: 'rig', required: true }, { id: 'graphics', required: true },
      { id: 'site', required: false }, { id: 'textures', required: false }, { id: 'extras', required: false },
      { id: 'production', required: false }, { id: 'intervention', required: false }, { id: 'fieldops', required: false }, { id: 'servicesite', required: false }, { id: 'equipment', required: false },
    ],
    files: {
      rig: ['models/rig_main.glb', 'models/top_drive.glb', 'models/rig_layout.json', 'models/site_layout.json', 'models/site_nav.bin'],
      site: ['models/detail_kit.glb', 'models/rig_details.json', 'models/site_main.glb', 'models/site_kit.glb', 'models/site_details.json', 'models/crew.glb'],
      textures: ['env/sky_1k.hdr', 'models/site_light.bin', ...surfaces(['paint', 'floor', 'grating', 'pad', 'ground', 'container', 'concrete'])],
      extras: [...PEOPLE, ...['korean_fire_extinguisher_01', 'metal_jerrycan', 'industrial_pastic_container', 'wooden_crate_01', 'propane_tank', 'utility_box_01', 'barrel_03'].map((p) => 'props/' + p + '.glb')],
      // close-up models (1e.4), shown instead of the simple 'far_...' machines of rig_main.glb and site_main.glb
      production: production(PRODUCTION_SITE),
      intervention: intervention(INTERVENTION_SITE),
      fieldops: fieldops(FIELD_OPS_SITE),
      servicesite: servicesite(SERVICE_SITE),
      equipment: equipment(['drill_floor', 'mud_pump', 'pump_control', 'shale_shaker', 'shaker_panel', 'bop_stack', 'bop_cut', 'accumulator', 'drawworks', 'top_drive', 'crown_block', 'driller_desk', 'pipe_panel', 'standpipe_manifold', 'tank_fittings', 'mixing_hopper', 'hopper_panel', 'pit_panel', 'hydrocyclones', 'cone_panel', 'centrifuge', 'bowl_panel', 'choke_manifold', 'choke_panel', 'genset', 'switchboard']),
    },
    steps: [...steps('app', ['world']), ...steps('graphics', ['build-rig', 'compile-rig', 'first-picture']), ...steps('site', ['build-site']), ...steps('production', ['build-production']), ...steps('intervention', ['build-intervention']), ...steps('fieldops', ['build-fieldops']), ...steps('servicesite', ['build-servicesite'])],
  },
  offshore: {
    stages: [
      { id: 'app', required: true }, { id: 'marine', required: true }, { id: 'rig', required: true }, { id: 'graphics', required: true },
      { id: 'site', required: false }, { id: 'textures', required: false }, { id: 'platform', required: false }, { id: 'vessel', required: false, after: 'platform' }, { id: 'extras', required: false }, { id: 'equipment', required: false },
    ],
    files: {
      rig: ['offshore/jackup_main.glb', 'offshore/offshore_kit.glb', 'offshore/jackup_details.json', 'models/top_drive.glb', 'offshore/jackup_layout.json', 'offshore/jackup_nav.bin', 'offshore/wellhead_main.glb', 'offshore/wellhead_layout.json'],
      site: ['models/detail_kit.glb', 'offshore/jackup_fittings.json', 'models/crew.glb', 'offshore/wellhead_fittings.json', 'offshore/wellhead_details.json', 'offshore/wellhead_bridge.glb'],
      textures: ['env/sky_1k.hdr', 'offshore/jackup_light.bin', 'offshore/platform_light.bin', ...surfaces(['paint', 'floor', 'grating', 'ground'])],
      platform: ['offshore/platform_main.glb', 'offshore/platform_kit.glb', 'offshore/platform_details.json', 'offshore/platform_shared.json', 'offshore/platform_fittings.json', 'offshore/platform_layout.json', 'offshore/platform_nav.bin'],
      vessel: ['offshore/vessel_main.glb', 'offshore/vessel_fittings.json', 'offshore/vessel_layout.json'],
      extras: [...PEOPLE],
      // the same machines as on land (1e.4), standing where this rig has them
      equipment: equipment(['drill_floor', 'mud_pump', 'shale_shaker', 'bop_stack', 'accumulator', 'drawworks', 'top_drive', 'crown_block', 'driller_desk', 'pipe_panel', 'standpipe_manifold', 'choke_manifold', 'choke_panel', 'crane_station', 'crane_unit', 'test_separator', 'separator_panel', 'export_pump', 'pump_post', 'meter_skid', 'meter_panel', 'compressor', 'compressor_panel', 'cooler_fans', 'well_panel', 'well_tree', 'well_manifold', 'safety_panel', 'fire_pump_panel', 'fire_pump', 'deluge', 'muster_board', 'boat_station', 'helideck_gear', 'deck_panel', 'helicopter']),
    },
    steps: [...steps('app', ['world']), ...steps('marine', ['build-marine']), ...steps('rig', ['build-rig']), ...steps('graphics', ['compile-marine', 'first-picture']), ...steps('site', ['build-site']), ...steps('vessel', ['build-vessel']), ...steps('platform', ['build-platform'])],
  },
};
/** Files of the geological views (1f): fetched when the learner opens one of them, never at the start. */
export const ON_DEMAND = ['geology/rocks_color.jpg', 'geology/rocks_height.jpg', 'geology/bit_pdc.glb', 'geology/bit_cone.glb'];

/** { stages, tasks, files, filesOf(stage) } of an environment, for the load tracker and its world. */
export function planOf(environment) {
  const p = PLANS[environment];
  const tasks = [
    { id: 'app', stage: 'app' },
    ...Object.entries(p.files).flatMap(([stage, files]) => files.map((f) => ({ id: f, stage, bytes: SIZES[f] || 0 }))),
    ...p.steps,
  ];
  return { stages: p.stages, tasks, files: Object.values(p.files).flat(), filesOf: (stage) => p.files[stage] || [] };
}
