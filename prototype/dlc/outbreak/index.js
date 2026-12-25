// OUTBREAK: Offshore Incident. An optional survival game inside the Upstream Engineering Simulator
// (ROADMAP, section OUTBREAK). Fiction: no training, no medical information, no safety instruction.
// The simulator calls open(host) after the player has chosen the game and guards every call; see
// src/app/addons.js. Marker for the check of the normal build: USE-OUTBREAK-CONTENT.
//
// D1: the connection. A dark empty deck proves the way in, the drawing and the way out.
import * as THREE from 'three';
import { createLoadTracker } from './host.js';
import en from './locales/en/ui.json';
import ru from './locales/ru/ui.json';

export const MARKER = 'USE-OUTBREAK-CONTENT';
const WORDS = { en, ru };

/** A world for src/scene/shell.js: a floor, a door frame and a lamp. */
function createDeck(shell, { tracker }) {
  const lamp = new THREE.PointLight(0xffd9a0, 30, 24);
  const make = () => {
    const steel = new THREE.MeshStandardMaterial({ color: 0x46535c, roughness: 0.8, name: 'Outbreak_Steel' });
    const box = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel); m.position.set(x, y, z); return m; };
    const g = new THREE.Group();
    g.add(box(16, 0.2, 16, 0, -0.1, 0), box(0.2, 2.4, 0.2, -0.7, 1.2, -4), box(0.2, 2.4, 0.2, 0.7, 1.2, -4), box(1.6, 0.2, 0.2, 0, 2.4, -4), lamp);
    lamp.position.set(0, 2.1, -3.4);
    return g;
  };
  return {
    surfaces: [],
    place: { overview: { pos: [3, 1.8, 7], target: [0, 1.2, -4] }, portrait: { pos: [2, 1.8, 8], target: [0, 1.3, -4] }, startWalk: { x: 0, y: 0, z: 4, yaw: 0 } },
    async load() {
      const g = make();
      shell.surface.add(g);
      shell.refreshTime();
      await shell.compile(g);
      await shell.reveal([g], true);
      shell.arrive(tracker);
      shell.ready();
      return true;
    },
    after(view, dt, clock) { lamp.intensity = 30 * (0.8 + 0.2 * Math.sin(clock * 7) * Math.sin(clock * 3.1)); },
  };
}

export async function open(host) {
  const text = () => WORDS[host.lang()];
  const page = document.createElement('div');
  const draw = () => {
    const title = Object.assign(document.createElement('h1'), { textContent: text().title });
    const note = Object.assign(document.createElement('p'), { textContent: text().fiction });
    const soon = Object.assign(document.createElement('p'), { textContent: text().soon });
    const out = Object.assign(document.createElement('button'), { type: 'button', textContent: text().exit, onclick: () => host.exit() });
    out.dataset.act = 'exit';
    page.replaceChildren(title, note, soon, out);
  };
  Object.assign(page.style, { position: 'absolute', inset: '0', padding: '10vh 24px 24px', background: 'linear-gradient(180deg, rgba(5,8,11,.9), rgba(5,8,11,.2))', color: '#e7edf3' });
  draw();
  const stop = host.onLang(draw);
  host.root.append(page);
  const tracker = createLoadTracker([{ id: 'world', required: true }], [{ id: 'world', stage: 'world' }]);
  host.scene.setTime('night', 0);
  if (await host.scene.load({ environment: 'outbreak', guest: createDeck, tracker }) === false) throw new Error('the deck could not be built');
  return { step() {}, frame() {}, close() { stop(); } };
}
