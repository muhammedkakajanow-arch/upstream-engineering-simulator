// The well service base of the onshore field (ROADMAP 1l): the fence and gates, the working areas and their equipment
// round the service pad (1j) and the crane yard (1k). Models: tools/blender/build_service_site.py (world origin, all
// still scenery: one mesh per material and model). The sign boards carry words in the chosen language, drawn here
// from the 'signs' of the models. Two pickups of the same model as the one the player drives stand in the car park.
//
// ILLUSTRATIVE (Class C): a believable arrangement for training; no site plan, design rule or safety distance.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { productionQuality } from './production.js';
import { t, onLang } from '../i18n/i18n.js';

export const SERVICE_SITE_MODELS = ['ss_civil', 'ss_fluids', 'ss_support', 'ss_yard'];
export const serviceSiteFiles = (q) => SERVICE_SITE_MODELS.flatMap((n) => [`servicesite/${q}/${n}.glb`, `servicesite/${q}/${n}.json`]);
/** Where the parked pickups stand [x, z, yaw]: nose to the wheel stops of the car park. */
export const PARKED = [[-150.5, 110.5, -Math.PI / 2], [-144.5, 110.5, -Math.PI / 2]];
const STYLE = {
  info: ['#e4e3dc', '#1e1f21'], warn: ['#b3261e', '#ffffff'], notice: ['#1d4f91', '#ffffff'], safe: ['#1f7a3a', '#ffffff'],
};

export function createServiceSite({ files, parent, tier, prepare, compile, fx = () => {} }) {
  const q = productionQuality(tier);
  const group = new THREE.Group();
  group.name = 'servicesite';
  group.visible = false;
  parent.add(group);
  const M = {};
  let signs = null, endLang = () => {};
  const parked = [];

  async function load() {
    const loaded = await Promise.all(SERVICE_SITE_MODELS.map(async (name) => {
      const [bytes, json] = await Promise.all([files.bytes(`servicesite/${q}/${name}.glb`), files.bytes(`servicesite/${q}/${name}.json`)]);
      const glb = await files.model(`servicesite/${q}/${name}.glb`, bytes);
      return { name, scene: glb.scene, info: JSON.parse(new TextDecoder().decode(json)) };
    }));
    for (const m of loaded) {
      prepare(m.scene);
      m.scene.name = 'servicesite_' + m.name;
      merge(m.scene);
      M[m.name] = m;
      group.add(m.scene);
    }
    signs = signBoards(loaded.flatMap((m) => m.info.signs || []));
    group.add(signs.mesh);
    endLang = onLang(() => signs.draw());
    group.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) fx(o.material); });
    await compile(group);
    group.visible = true;
    return group;
  }

  /** Still scenery: join the meshes of one material into one. */
  function merge(root) {
    const bins = new Map();
    root.updateMatrixWorld(true);
    for (const o of [...root.children]) {
      if (!o.isMesh || o.isInstancedMesh) continue;
      const g = o.geometry;
      const key = o.material.name + '|' + Object.keys(g.attributes).sort().join(',') + '|' + (g.index ? 'i' : 'n') + '|' + (/^move_/.test(o.name) ? o.name : '');
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(o);
    }
    for (const list of bins.values()) {
      if (list.length < 2) continue;
      const merged = mergeGeometries(list.map((o) => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); }), false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, list[0].material);
      mesh.name = /^move_/.test(list[0].name) ? list[0].name : 'still__' + list[0].material.name;
      mesh.castShadow = mesh.receiveShadow = true;
      for (const o of list) { root.remove(o); o.geometry.dispose(); }
      root.add(mesh);
    }
  }

  /** Two pickups in the car park, copies of the model the player drives (./fieldOps.js), once it is there. */
  function park(pickupScene) {
    if (parked.length || !pickupScene) return;
    for (const [x, z, yaw] of PARKED) {
      const c = pickupScene.clone(true);
      c.name = 'parked_pickup';
      c.position.set(x, 0, z);
      c.rotation.set(0, yaw, 0);
      c.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      group.add(c);
      parked.push(c);
    }
  }

  function signBoards(list) {
    const W = 256, H = 160;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H * Math.max(1, list.length);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const pos = [], uv = [], idx = [];
    list.forEach((s, i) => {
      const n = new THREE.Vector3(...s.n), side = new THREE.Vector3(n.z, 0, -n.x), up = new THREE.Vector3(0, 1, 0);
      const c = new THREE.Vector3(...s.pos);
      const v0 = 1 - (i + 1) / list.length, v1 = 1 - i / list.length;
      for (const [a, b, u, v] of [[-1, -1, 0, v0], [1, -1, 1, v0], [1, 1, 1, v1], [-1, 1, 0, v1]]) {
        const p = c.clone().addScaledVector(side, (a * s.w) / 2).addScaledVector(up, (b * s.h) / 2);
        pos.push(p.x, p.y, p.z);
        uv.push(u, v);
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
    mesh.name = 'servicesite_signs';
    mesh.userData.noCollide = true;
    function draw() {
      const x = canvas.getContext('2d');
      list.forEach((s, i) => {
        const y0 = i * H, [bg, fg] = STYLE[s.style] || STYLE.info;
        x.fillStyle = bg;
        x.fillRect(0, y0, W, H);
        x.fillStyle = fg;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        const lines = t('fieldops.signs.' + s.key).split('\n');
        const size = Math.min(44, Math.floor((H - 20) / lines.length / 1.15));
        x.font = `bold ${size}px sans-serif`;
        lines.forEach((l, k) => x.fillText(l, W / 2, y0 + H / 2 + (k - (lines.length - 1) / 2) * size * 1.15, W - 16));
      });
      tex.needsUpdate = true;
    }
    draw();
    return { mesh, draw, list };
  }

  return {
    group, load, park, quality: q,
    get models() { return M; },
    get signs() { return signs ? signs.list : []; },
    get parked() { return parked; },
    dispose() { endLang(); },
  };
}
