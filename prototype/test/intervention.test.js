// 1j: the well intervention equipment — slickline unit and coiled tubing spread on the service pad, the rig-up of one
// of them at a producing well (src/scene/interventionLayout.js), and their assemblies in the inspection view
// (src/learn/completions.js). Checks the generated models against the parts, texts, jobs and placements.
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { ASSEMBLIES, INTERVENTION_KEYS, INSPECT_KEYS, TOOL_LIBRARY, assetOf, boxText, direction, explodeMoveOf, followerOf, hiddenByVariant, jarStroke, partNames, partText, partsOf, sizeOf } from '../src/learn/completions.js';
import { BAYS, CT_STACK, DEFAULT_SCENARIO, SCENARIOS, SCENARIO_KEYS, SERVICE_PAD, TREE_TOPS, ZONES, legScale, onServicePad, place, yawTowards, zonePosts } from '../src/scene/interventionLayout.js';
import { PROD_PAD, WELLS } from '../src/scene/productionLayout.js';
import { INTERVENTION_MODELS, interventionFiles } from '../src/scene/intervention.js';
import { INSPECT_FILES, planOf } from '../src/core/loadPlan.js';
import SIZES from '../src/core/assetSizes.json';
import { LOCALES } from '../src/i18n/locales/index.js';
import { setLang, DEFAULT_LANG } from '../src/i18n/i18n.js';
import { HOTSPOTS } from '../src/learn/equipmentCatalogue.js';
import { SITE_LIMITS } from '../src/learn/hotspots.js';
import { terrainHeight } from '../src/scene/terrain.js';

const dir = (q) => new URL(`../public/assets3d/intervention/${q}/`, import.meta.url);
const json = (q, name) => JSON.parse(readFileSync(new URL(`${name}.json`, dir(q)), 'utf8'));
afterEach(() => setLang(DEFAULT_LANG, { persist: false }));

describe('intervention models', () => {
  for (const q of ['mobile', 'high']) {
    for (const key of INTERVENTION_KEYS) {
      it(`${q} ${key}: every part of the view is in the model, marked illustrative`, () => {
        expect(existsSync(new URL(`${key}.glb`, dir(q)))).toBe(true);
        const d = json(q, key);
        expect(d.class).toMatch(/^C/);
        expect(d.note).toMatch(/illustrative/i);
        expect(d.assembly).toBe(key);
        const follow = d.follow || {};
        const ids = partsOf(key, d.moves, follow);
        expect(ids).toEqual(ASSEMBLIES[key].parts); // nothing missing, nothing unknown
        for (const id of ids) expect(d.moves[id].nodes.length, id).toBeGreaterThan(0);
        for (const o of ASSEMBLIES[key].outer) expect(ids, o).toContain(o);
        for (const [piece, of] of Object.entries(follow)) { expect(d.moves[piece], piece).toBeTruthy(); expect(ids, piece + ' → ' + of).toContain(of); }
        // the moving parts name moves of the model
        for (const k of ['turn', 'conveyor', 'shuttle']) for (const m of Object.keys(d[k] || {})) expect(d.moves[m], k + ' ' + m).toBeTruthy();
      });
    }
    it(`${q}: the field models are there, with the connection points the world joins`, () => {
      for (const name of INTERVENTION_MODELS) expect(existsSync(new URL(`${name}.glb`, dir(q))), name).toBe(true);
      expect(json(q, 'sl_unit').wireOut).toHaveLength(3);
      expect(json(q, 'sl_pce').wireIn).toHaveLength(3);
      expect(json(q, 'ct_unit').ctOut).toHaveLength(3);
      expect(json(q, 'ct_unit').fluidIn).toHaveLength(3);
      expect(json(q, 'ct_injector').ctIn).toHaveLength(3);
      expect(json(q, 'ct_pce').returnOut).toHaveLength(3);
      expect(json(q, 'ct_pump').suctionIn).toHaveLength(3);
      expect(json(q, 'ct_fluids').returnIn).toHaveLength(3);
      // the generator and the runtime agree on the layout
      const st = json(q, 'int_staging');
      expect(st.pad).toEqual([SERVICE_PAD.minX, SERVICE_PAD.maxX, SERVICE_PAD.minZ, SERVICE_PAD.maxZ]);
      expect(st.bays).toEqual(BAYS);
      expect(st.tops).toEqual(TREE_TOPS);
      expect(st.ctStack).toBe(CT_STACK);
      expect(json(q, 'ct_pce').height).toBe(CT_STACK);
    });
  }
  it('keeps the master quality out of the app', () => {
    for (const f of [...planOf('onshore').files, ...INSPECT_FILES]) expect(f).not.toMatch(/master/);
    expect(interventionFiles('mobile').every((f) => f.startsWith('intervention/mobile/'))).toBe(true);
  });
  it('loads the field models with the production stage and the two inspection-only assemblies on demand', () => {
    const plan = planOf('onshore');
    expect(plan.filesOf('intervention')).toEqual(['high', 'mobile'].flatMap((q) => interventionFiles(q)));
    for (const k of INTERVENTION_KEYS) {
      const { dir: d, name } = assetOf(k);
      for (const q of ['high', 'mobile']) {
        const f = `${d}/${q}/${name}.glb`;
        expect(plan.files.includes(f) || INSPECT_FILES.includes(f), f).toBe(true);
        expect(SIZES[f], f).toBeGreaterThan(0);
      }
    }
  });
});

describe('the rigid coiled tubing stack and the legs of the injector', () => {
  it('the ram pairs: blind, shear, slip and pipe rams from the top, the stripper above', () => {
    const d = json('high', 'ct_pce');
    expect(d.rams).toEqual(['pipe_rams', 'slip_rams', 'shear_rams', 'blind_rams']); // bottom to top
    for (const r of d.rams) { expect(d.moves[r]).toBeTruthy(); expect(d.follow[r + '_b']).toBe(r); }
  });
  it('extends the legs to the ground from any height above it', () => {
    const top = TREE_TOPS.jet + CT_STACK;
    expect(legScale(top) * 1.0 + 1.6).toBeCloseTo(top, 6);
    expect(legScale(1.0)).toBe(0.05); // on a stand they stay short
  });
});

describe('jobs: one unit at a well, never both', () => {
  it('has the parked layout and the default job among the jobs', () => {
    expect(SCENARIO_KEYS).toContain('staged');
    expect(SCENARIO_KEYS).toContain(DEFAULT_SCENARIO);
    expect(SCENARIOS.staged.unit).toBe(null);
  });
  it('sends slickline only into open tubing, coiled tubing only into the jet pump well', () => {
    for (const [k, sc] of Object.entries(SCENARIOS)) {
      if (!sc.unit) continue;
      expect(['sl', 'ct'], k).toContain(sc.unit);
      expect(sc.well, k).not.toBe('srp'); // the rods fill the tubing
      if (sc.unit === 'ct') expect(sc.well, k).toBe('jet'); // the ESP blocks the tubing
      expect(TREE_TOPS[sc.well], k).toBeGreaterThan(0);
    }
  });
  it('makes up the toolstring the job needs', () => {
    expect(ASSEMBLIES.sl_tools.variants).toContain(SCENARIOS['sl-p2'].tool);
    expect(ASSEMBLIES.sl_tools.variants).toContain(SCENARIOS['sl-p3'].tool);
    expect(ASSEMBLIES.ct_bha.variants).toContain(SCENARIOS['ct-p3'].tool);
  });
});

describe('placements of the units at the wells', () => {
  const across = (at, yaw, half, len) => [place([0, 0, -half], at, yaw), place([len, 0, half], at, yaw)];
  it('keeps the slickline truck off the flowlines, the cable tray and the wellsite posts', () => {
    for (const k of ['sl-p2', 'sl-p3']) {
      const sc = SCENARIOS[k], [a, b] = across(sc.truck.at, sc.truck.yaw, 1.58, 8.74);
      const x0 = Math.min(a[0], b[0]), z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2]);
      expect(x0, k).toBeGreaterThan(-119.2 + 0.4); // cable tray at x -119.2
      for (const fz of [-10, 8, 27.3]) expect(fz < z0 - 0.3 || fz > z1 + 0.3, k + ' flowline ' + fz).toBe(true);
    }
  });
  it('spots the coiled tubing trailer between the tray and the turn of the jet pump flowline to the manifold', () => {
    const sc = SCENARIOS['ct-p3'];
    expect(sc.trailer.at[0]).toBeGreaterThan(-119.2 + 0.4);
    expect(sc.trailer.at[0] + 12.6).toBeLessThan(-103 - 1); // front of the trailer without its tractor
    expect(sc.trailer.at[2] + 1.71).toBeLessThan(27.3 - 0.2); // the flowline of the jet pump well
  });
  it('points the gooseneck and the stack at the unit', () => {
    const w = WELLS.jet, sc = SCENARIOS['ct-p3'];
    const lw = place([1.15, 4.15, 0], sc.trailer.at, sc.trailer.yaw);
    const yaw = yawTowards(w[0], w[2], lw[0], lw[2]);
    const tip = place([2.66, 0, 0], [w[0], 0, w[2]], yaw);
    // the tubing leaves the level wind nearly along the trailer: a small fleet angle in plan
    const fleet = Math.abs(Math.atan2(tip[2] - lw[2], lw[0] - tip[0]) - sc.trailer.yaw);
    expect(fleet).toBeLessThan((3 * Math.PI) / 180);
  });
  it('tapes off the rig-up without a post on a flowline or the tray', () => {
    for (const [well, z] of Object.entries(ZONES)) {
      const posts = zonePosts(z);
      expect(posts.length, well).toBeGreaterThan(8);
      for (const [x, pz] of posts) for (const [x0, x1, lz] of z.keep) if (x > x0 && x < x1) expect(Math.abs(pz - lz), well).toBeGreaterThan(0.4);
    }
  });
  it('lays the service pad flat, beside and not on the production pad, inside the map', () => {
    expect(SERVICE_PAD.minZ).toBeGreaterThan(PROD_PAD.maxZ + 3); // the pad road passes between
    expect(SERVICE_PAD.maxX).toBeLessThan(-117); // west of the road
    expect(SERVICE_PAD.maxZ).toBeLessThan(SITE_LIMITS.surface.max[2]);
    for (const [x, z] of Object.values(BAYS)) { expect(onServicePad(x, z)).toBe(true); expect(terrainHeight(x, z)).toBe(0); }
    expect(terrainHeight(-130, 70)).toBe(0);
  });
});

describe('inspection of the intervention equipment', () => {
  it('opens every assembly from the cards of the units', () => {
    const keys = HOTSPOTS.filter((x) => Array.isArray(x.inspect)).flatMap((x) => x.inspect);
    expect(keys.sort()).toEqual([...INTERVENTION_KEYS].sort());
    expect(INSPECT_KEYS).toEqual(['srp', 'esp', 'jet', ...INTERVENTION_KEYS]);
  });
  it('every part has a name, function, construction, connections, material and parameters in both languages, without figures', () => {
    for (const lang of ['en', 'ru']) for (const key of INTERVENTION_KEYS) {
      const parts = LOCALES[lang].intervention[key].parts;
      expect(Object.keys(parts).sort(), lang + ' ' + key).toEqual([...ASSEMBLIES[key].parts].sort());
      for (const [id, p] of Object.entries(parts)) {
        for (const f of ['name', 'fn', 'build', 'links', 'material', 'params']) expect(p[f], `${lang} ${key} ${id} ${f}`).toBeTruthy();
        expect(JSON.stringify(p), `${lang} ${key} ${id}`).not.toMatch(/\d/);
      }
      for (const f of ['title', 'open', 'principle', 'config']) expect(LOCALES[lang].intervention[key][f], lang + key + f).toBeTruthy();
    }
    expect(partNames('ct_pce', 'shear_rams')).toEqual({ en: 'Shear rams', ru: 'Срезающие плашки' });
    expect(partText('sl_tools', 'jar_mandrel', 'en').fn).toMatch(/blow/);
  });
  it('groups the tools by what they are run for; a modelled tool names its part and its make-up', () => {
    for (const [key, groups] of Object.entries(TOOL_LIBRARY)) for (const g of groups) {
      for (const lang of ['en', 'ru']) expect(LOCALES[lang].intervention.library[g.group], g.group).toBeTruthy();
      for (const tool of g.tools) {
        for (const lang of ['en', 'ru']) expect(LOCALES[lang].intervention.tools[tool.id], tool.id).toBeTruthy();
        if (tool.part) expect(ASSEMBLIES[key].parts, tool.id).toContain(tool.part);
        if (tool.variant) expect(ASSEMBLIES[key].variants, tool.id).toContain(tool.variant);
      }
    }
  });
  it('shows one make-up at a time: the tools of the others are hidden', () => {
    const d = json('high', 'sl_tools');
    expect(Object.keys(d.variants)).toEqual(ASSEMBLIES.sl_tools.variants);
    const hidden = hiddenByVariant(d.variants, 'gauge');
    expect([...hidden].sort()).toEqual(['lock_mandrel', 'neck_pulling', 'pulling_tool', 'running_tool']);
    expect(hidden.has('gauge_cutter')).toBe(false);
    const bha = json('high', 'ct_bha');
    expect(hiddenByVariant(bha.variants, 'jet').has('mill')).toBe(true);
    expect(bha.variantFlow.mill.pumped.length).toBeGreaterThan(2);
    expect(hiddenByVariant(null, 'x').size).toBe(0);
  });
  it('lets the pieces of a part follow it, and explode on their own way where they have one', () => {
    const d = json('high', 'ct_injector');
    expect(followerOf('chain_b_in', d.moves.chain_b_in, d.follow)).toBe('chains');
    expect(followerOf('chains', d.moves.chains, d.follow)).toBe('chains');
    expect(followerOf('sl_depth', { kind: 'needle' }, json('high', 'sl_unit').follow)).toBe('console');
    expect(followerOf('x', { kind: 'needle' }, {})).toBe('wellhead'); // the completions of 1i
    const own = d.moves.side_frame_b, of = d.moves.side_frames;
    expect(explodeMoveOf(own, of)).toBe(own);
    expect(explodeMoveOf({ kind: 'needle' }, of)).toBe(of);
  });
  it('runs in and out, and strikes with the jar: slow pull, quick close', () => {
    expect(direction(1, 8)).toBe(1);
    expect(direction(9, 8)).toBe(-1);
    expect(direction(9, 0)).toBe(1);
    expect(jarStroke(0.4)).toBeCloseTo(0.5, 6);
    expect(jarStroke(0.9)).toBeCloseTo(0.5, 6);
    expect(jarStroke(1.0)).toBeCloseTo(0, 6);
  });
  it('gives vehicles their size as a box, tools as diameter and length', () => {
    expect(boxText([8.7, 3.8, 3.2])).toMatch(/8\.7.*3\.2.*3\.8/);
    expect(sizeOf('sl_unit', 'drum', [1, 1, 1])).toMatch(/1\.0/);
    expect(sizeOf('ct_bha', 'mill', [0.06, 0.12, 0.06])).toMatch(/60/);
    expect(sizeOf('sl_pce', 'wireline_valve', [1.02, 0.42, 0.3])).toMatch(/1\.0.*0\.3.*0\.4/); // the rams stand out sideways: no «diameter»
  });
});
