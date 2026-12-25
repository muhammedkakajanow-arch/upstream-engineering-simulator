// The decks on the stage (ROADMAP D3.3b): what lies around outside, puddles, lit signs, screens and beacons.
// The surfaces are those of the rooms (world/place.js), the light is that of the simulator. It follows the state.
import * as THREE from 'three';
import { patchLoose, patchPuddle } from '../place/shader.js';
import { createScreens } from './screens.js';
import { createLabels, createShape } from './shapes.js';

/** built: buildDecks(); place: createPlace(); content: { DECKS, PUDDLES, SIGNS }; fx(material): the additions of the simulator. */
export function createDecks({ built, place, content, tierName, fx }) {
  const group = new THREE.Group(), fine = tierName === 'high' || tierName === 'medium', clock = { value: 0 }, uniforms = { uSurface: { value: place.surface }, uClock: clock }, high = Object.fromEntries(content.DECKS.map((d) => [d.id, d.y]));
  group.name = 'outbreak_decks';
  function own(material, code, key) {
    material.userData.noGrowth = true;
    fx(material);
    const before = material.onBeforeCompile, old = material.customProgramCacheKey.bind(material);
    material.onBeforeCompile = (shader, r) => { before.call(material, shader, r); Object.assign(shader.uniforms, uniforms); code(shader, { fine }); };
    material.customProgramCacheKey = () => old() + key;
    material.userData.air = true; // not lit by the rooms
    return material;
  }
  const loose = own(new THREE.MeshStandardMaterial({ name: 'Outbreak_Loose', roughness: 1, metalness: 0 }), patchLoose, fine ? '|loose|fine' : '|loose');
  const things = built.map((d) => { const m = place.meshOf(d, 'deck_' + d.id, loose); group.add(m); return m; });

  // ---- puddles: flat pieces a hair above the deck
  let water = null;
  if (fine) {
    const pos = [], nor = [], tile = [], index = [];
    for (const [deck, x, z, a, b] of content.PUDDLES) {
      const k = pos.length / 3, y = high[deck] + 0.012;
      for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { pos.push(x + u * a, y, z + v * b); nor.push(0, 1, 0); tile.push(u, v); }
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry();
    for (const [n, list, size] of [['position', pos, 3], ['normal', nor, 3], ['aTile', tile, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(list, size));
    g.setIndex(index);
    g.computeBoundingSphere();
    water = new THREE.Mesh(g, own(new THREE.MeshStandardMaterial({ name: 'Outbreak_Puddle', color: 0x14191a, roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), patchPuddle, '|puddle'));
    water.name = 'outbreak_puddles';
    group.add(water);
  }

  // ---- what shines
  const { screens, beacons } = createScreens(built.flatMap((d) => d.glow), 'outbreak_lights');
  group.add(screens);
  if (beacons) group.add(beacons);
  let labels = null, alarm = false;
  function sign(words) {
    const texts = content.SIGNS.map(([id]) => ({ text: words.place(id), back: '#10384a', ink: '#eaf6fa' }));
    if (labels) { labels.draw(texts); return; }
    labels = createLabels(texts);
    const s = createShape(), back = createShape();
    content.SIGNS.forEach(([, x, y, z, w, side], i) => {
      const h = w / labels.aspect, k = side[1] === '+' ? -1 : 1, d = 0.05, t = w / 2 + 0.03;
      s.sign([x, y, z], w, h, side, labels.rect(i));
      const [cx, cz] = side[0] === 'x' ? [x + k * (d + 0.002), z] : [x, z + k * (d + 0.002)], [hx, hz] = side[0] === 'x' ? [d, t] : [t, d];
      back.box([cx - hx, y - h / 2 - 0.03, cz - hz], [cx + hx, y + h / 2 + 0.03, cz + hz], 0x20282b);
    });
    const shine = new THREE.Mesh(s.build(), new THREE.MeshBasicMaterial({ name: 'Outbreak_DeckSign', map: labels.texture, color: 0xffffff })), cases = new THREE.Mesh(back.build(), new THREE.MeshStandardMaterial({ name: 'Outbreak_SignCase', vertexColors: true, roughness: 0.7 }));
    shine.material.color.multiplyScalar(0.9);
    fx(cases.material);
    cases.material.userData.air = true;
    group.add(shine, cases);
  }
  return {
    group, sign, things,
    /** The quarters have lost their power: the beacons turn. */
    follow(flags) { alarm = Boolean(flags.dark); },
    /** height: of the camera; a deck of steel hides what lies on the next one. */
    update(time, calm, height) {
      things.forEach((m, i) => { const y = height - content.DECKS[i].y; m.visible = y > -4.5 && y < (content.DECKS[i].y < 0 ? 14 : 6.8); });
      clock.value = calm ? 0 : time;
      if (beacons) beacons.material.color.setScalar(!alarm ? 0.05 : calm ? 1.2 : 0.12 + 2.6 * Math.max(0, Math.sin(time * 5.2)) ** 3);
    },
  };
}
