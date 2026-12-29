// The three geological stages of the scene, loaded when first needed (ROADMAP 1f): 'geo' the block
// below the rig, 'bit' the bottom of the hole, 'core' samples. Presentation only: rocks, depths and
// the state of the bit come from src/geo. At sea (1g.7) the same block has water on top. The fourth
// view, 'well', is ../subsurface.js: it gets its rock from here (1h.2).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { unpackGlb } from '../../core/glbPack.js';
import { fetchAsset } from '../../core/fetchAsset.js';
import { assetUrl } from '../assets.js';
import { drillView } from '../../geo/drill.js';
import { loadRocks } from './rocks.js';
import { BLOCK_VIEWS, createBlockView } from './blockView.js';
import { BIT_VIEWS, createBitView } from './bitView.js';
import { CORE_VIEWS, createCoreView } from './coreView.js';
import { SEA_VIEWS, WATER, createSeaPlace } from './sea.js';
import { createWellRock } from './wellRock.js';
import { wornSteel } from './surfaces.js';

// picture size per rock, relief and second layer of detail, cells of the block, chips behind the bit and in the dish
export const GEO_TIERS = {
  high: { tile: 512, rich: true, cells: [160, 40], chips: 170, dish: 320 },
  medium: { tile: 512, rich: true, cells: [112, 28], chips: 120, dish: 240 },
  low: { tile: 256, rich: false, cells: [80, 20], chips: 80, dish: 160 },
  minimal: { tile: 256, rich: false, cells: [64, 16], chips: 40, dish: 100 },
};
// how far the camera may go on each stage
export const GEO_REACH = {
  geo: { minY: -48, near: 9, far: 170, side: 1.45, polar: [0.35, Math.PI * 0.6] },
  bit: { minY: -2, near: 4.6, far: 30, side: 0.95, polar: [0.55, Math.PI * 0.56] },
  core: { minY: 0, near: 2.6, far: 24, side: 1.3, polar: [0.15, 1.35] },
  well: { minY: -35, near: 3.4, far: 120, side: 0.95, polar: [0.7, Math.PI * 0.6] },
};

export async function createGeologyScene({ tier = 'medium', anisotropy = 4, sea = false } = {}) {
  const T = GEO_TIERS[tier];
  const gltf = new GLTFLoader();
  const model = async (n) => (await gltf.parseAsync(unpackGlb(new Uint8Array(await fetchAsset(assetUrl(`geology/bit_${n}.glb`)))).buffer, '')).scene;
  const [pictures, pdc, cone] = await Promise.all([loadRocks(T.tile, anisotropy), model('pdc'), model('cone')]);
  for (const s of [pdc, cone]) s.traverse((o) => {
    if (!o.isMesh) return;
    o.material.vertexColors = true;
    // worn by the rock: no mirror that throws the light of the sky back from flat faces
    if (T.rich && /^Bit_(Steel|Body|Dark)$/.test(o.material.name)) wornSteel(o.material);
    if (o.material.name === 'Bit_Steel') { o.material.roughness = 0.56; o.material.metalness = 0.72; o.material.color.multiplyScalar(0.72); }
    if (o.material.name === 'Carbide') o.material.roughness = 0.42;
  });
  const rocks = pictures.texture;
  const block = createBlockView({ rocks, rich: T.rich, cells: T.cells, ...(sea && { place: createSeaPlace() }) });
  const bit = createBitView({ rocks, bits: { pdc, cone }, rich: T.rich, chips: T.chips });
  const core = createCoreView({ rocks, rich: T.rich, chips: T.dish });
  core.setTall(false);
  core.set(0);
  const groups = { geo: block.group, bit: bit.group, core: core.group };
  for (const g of Object.values(groups)) g.visible = false;
  let drill = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  return {
    groups, block, bit, core, wellRock: createWellRock({ rocks, rich: T.rich }), water: sea ? WATER : 0, atlas: pictures.small, views: { geo: sea ? { ...BLOCK_VIEWS, ...SEA_VIEWS } : BLOCK_VIEWS, bit: BIT_VIEWS, core: CORE_VIEWS },
    /** State of src/geo/drill.js that the bit shows. */
    setDrill(s) { drill = s; bit.reset(); },
    show(stage) { for (const [id, g] of Object.entries(groups)) g.visible = id === stage; },
    update(stage, dt) {
      if (stage === 'geo') block.update(dt);
      if (stage === 'bit' && drill) bit.update(drillView(drill), drill, dt);
    },
    /** Rock of the block under a point of the screen (-1 .. 1). */
    pick(camera, x, y) { ray.setFromCamera(ndc.set(x, y), camera); return block.pick(ray.ray.origin, ray.ray.direction); },
  };
}
