// The floor of the quarters on the stage, besides the rooms themselves (world/place.js): the leaves of the doors, signs and papers.
// Everything counts from the middle of the platform.
import * as THREE from 'three';
import { doorWidth, swingOf } from '../engine/floor.js';
import { createDoors } from './doors.js';
import { createPapers } from './papers.js';
import { createLabels, createShape } from './shapes.js';

const DOOR = 2.1, T = 0.06; // height of an opening, half a wall

/** Every wall as pieces between its openings: [axis, at, from, to, y from, y to]. */
export function wallPieces(plan, doors) {
  const { floor } = plan, top = floor.y + floor.height, E = T - 0.01, out = []; // an end stays inside the wall it meets
  for (const [axis, at, a, b] of plan.walls) {
    const holes = doors.filter((d) => d.side === axis && Math.abs((axis === 'x' ? d.at[1] : d.at[0]) - at) < 0.1 && (axis === 'x' ? d.at[0] : d.at[1]) > a && (axis === 'x' ? d.at[0] : d.at[1]) < b)
      .map((d) => [(axis === 'x' ? d.at[0] : d.at[1]) - doorWidth(d) / 2, (axis === 'x' ? d.at[0] : d.at[1]) + doorWidth(d) / 2]).sort((p, q) => p[0] - q[0]);
    let from = a - E;
    for (const [h0, h1] of holes) { out.push([axis, at, from, h0, floor.y, top], [axis, at, h0, h1, floor.y + DOOR, top]); from = h1; }
    out.push([axis, at, from, b + E, floor.y, top]);
  }
  return out;
}

/**
 * place: createPlace(); fx(material): the additions of the simulator. content: { PLATES, LANTERN, HALLS, PAPERS, pictures } of the level;
 * PLATES: [word, at [x, height above the floor, z], width, height, side it looks to, does it shine].
 */
export function createQuarters({ episode, place, material, fx, content }) {
  const { floor } = episode.plan, { PLATES, HALLS } = content, y0 = floor.y, doors = episode.doors.filter((d) => d.zone === 'quarters'), group = new THREE.Group();
  const pane = new THREE.MeshStandardMaterial({ name: 'Outbreak_Pane', color: 0x9aa5a3, roughness: 0.4 }), leaves = createDoors(doors, material, 'room', pane), papers = createPapers({ plan: episode.plan, doors, content });
  group.name = 'outbreak_quarters';
  // frosted glass: the colour of an instance is the light behind it
  pane.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', 'vec3 paneColour = diffuseColor.rgb;\n#include <color_fragment>\n diffuseColor.rgb = paneColour;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor;'); };
  pane.customProgramCacheKey = () => 'outbreak-pane';
  const behind = new THREE.Color(), warm = new THREE.Color(0.23, 0.21, 0.17), lantern = new THREE.Color(0.055, 0.04, 0.018);
  let bright = -1;
  leaves.shine(() => lantern); // before the first picture: the shader is made for it
  fx(papers.mesh.material);
  place.lightUp(papers.mesh.material);
  group.add(leaves.mesh, papers.mesh);

  // signs: over the doors, over the ways out, on the cabinet
  const named = [...new Set(doors.flatMap((d) => d.rooms).filter((r) => !HALLS.includes(r)))], plates = [...new Set(PLATES.map(([k]) => k))], look = { left: ['#d9dcd6'], right: ['#d9dcd6'], exit: ['#0f6b3c', '#eafff2'], fire: ['#0f6b3c', '#eafff2'] };
  const texts = (words) => [...named.map((r) => ({ text: words.place(r), back: '#2c4452', ink: '#f1f3ee' })), ...plates.map((k) => ({ text: words.sign(k), back: (look[k] || ['#20303a'])[0], ink: look[k] ? look[k][1] : '#e8e6df' }))];
  let labels = null, shine = null;
  function sign(words) {
    papers.draw(words);
    if (labels) { labels.draw(texts(words)); return; }
    labels = createLabels(texts(words));
    const a = createShape(), b = createShape(), n = named.length;
    for (const d of doors) {
      const r = d.rooms.find((x) => named.includes(x)), k = -swingOf(d); // on the side of the corridor
      if (d.plain) continue;
      if (d.side === 'z') a.sign([d.at[0] + k * 0.085, y0 + 1.62, d.at[1] + 1.12], 1.0, 0.125, k > 0 ? 'x+' : 'x-', labels.rect(named.indexOf(r)));
      else a.sign([d.at[0] + 1.12, y0 + 1.62, d.at[1] + k * 0.085], 1.0, 0.125, k > 0 ? 'z+' : 'z-', labels.rect(named.indexOf(r)));
    }
    for (const [key, [x, up, z], w, high, side, lit] of PLATES) (lit ? b : a).sign([x, y0 + up, z], w, high, side, labels.rect(n + plates.indexOf(key)));
    const flat = new THREE.Mesh(a.build(), new THREE.MeshStandardMaterial({ name: 'Outbreak_Sign', map: labels.texture, roughness: 0.6 }));
    shine = new THREE.Mesh(b.build(), new THREE.MeshBasicMaterial({ name: 'Outbreak_Exit', map: labels.texture, color: 0xb0b0b0 }));
    fx(flat.material);
    place.lightUp(flat.material);
    group.add(flat, shine);
  }
  return {
    group, sign, leaves,
    /** eye: camera from the middle of the platform; open(id) -> boolean; dt 0 puts everything there at once */
    update(dt, { eye, open, calm }) {
      leaves.update(dt, open);
      place.update(dt, { eye, openness: leaves.openness, calm });
      if (place.now(1) !== bright) { bright = place.now(1); leaves.shine((d) => { behind.copy(warm).multiplyScalar(bright); return d.rooms.includes(content.LANTERN) ? behind.add(lantern) : behind; }); }
    },
  };
}
