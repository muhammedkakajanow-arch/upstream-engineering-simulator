// The light of the rooms as Blender has worked it out (blender/rooms.py): every lamp with the shadows of walls
// and furniture and the light they throw back, once with power and once without. The rooms stay the game's own:
// only a second place for every point is added. Cabin 03 has its own (cabin.js). ILLUSTRATIVE (Class C) light.
import * as THREE from 'three';
import { RANGE } from './baked.js';

/** How bright the stored light is drawn. */
export const ROOMS_GAIN = 1.9;

/** Reads rooms_<place>.bin: the list of rooms and where their arrays stand. */
export function readRooms(buffer) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));
  const start = 4 + n;
  return head.rooms.map((r) => {
    const Wide = r.wide === 2 ? Uint16Array : Uint32Array, take = (Type, [at, count]) => new Type(buffer.slice(start + at, start + at + count * Type.BYTES_PER_ELEMENT));
    const more = r.at.pos ? { pos: take(Float32Array, r.at.pos), nor: take(Int8Array, r.at.nor), tone: take(Uint8Array, r.at.tone), info: take(Uint8Array, r.at.info), tile: take(Float32Array, r.at.tile) } : null;
    return { ...r, more, src: take(Wide, r.at.src), uv: take(Uint16Array, r.at.uv), index: take(Wide, r.at.index) };
  });
}

/** True if the room of the game is the one the light was worked out for. */
export function fits(geometry, room) {
  const p = geometry.attributes.position;
  if (p.count !== room.points || geometry.index.count !== room.triangles * 3) return false;
  let sum = 0;
  for (let i = 0; i < p.array.length; i++) sum += Math.abs(p.array[i]);
  return Math.abs(sum - room.sum) < 2;
}

/** What the new points of a room have for each attribute of the game's own; aMap: no place in the game's light picture. */
const NEW = { position: 'pos', normal: 'nor', aTone: 'tone', aInfo: 'info', aTile: 'tile' };

/**
 * Gives a room its second places: the soft things that Blender has built again come behind the game's points, then
 * the points that need two places. The game's faces stay in order; those that were replaced are empty.
 */
export function unfold(geometry, room) {
  const own = room.points + (room.added || 0), total = own + room.src.length;
  for (const name of Object.keys(geometry.attributes)) {
    const a = geometry.attributes[name], size = a.itemSize, array = new a.array.constructor(total * size);
    array.set(a.array.subarray(0, room.points * size));
    if (room.added) {
      if (name === 'aMap') array.fill(65535, room.points * size, own * size);
      else if (NEW[name]) array.set(room.more[NEW[name]], room.points * size);
    }
    room.src.forEach((from, i) => { for (let k = 0; k < size; k++) array[(own + i) * size + k] = array[from * size + k]; });
    geometry.setAttribute(name, new THREE.BufferAttribute(array, size, a.normalized));
  }
  geometry.setAttribute('aLit', new THREE.BufferAttribute(room.uv, 2, true));
  geometry.setIndex(new THREE.BufferAttribute(total > 65535 ? Uint32Array.from(room.index) : Uint16Array.from(room.index), 1));
}

/** The room material, after patchRoom of place/shader.js: where a point has a place, its light comes from Blender. */
export function patchRooms(shader) {
  const sum = 'reflectedLight.indirectDiffuse += light * material.diffuseColor * max(0.3, 1.0 + 0.8 * dot(normal - sNormal, up));';
  if (!shader.fragmentShader.includes(sum)) throw new Error('realism: the light of the rooms has changed');
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 aLit; varying vec2 vLit;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLit = aLit;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform sampler2D uRoomsLit; uniform sampler2D uRoomsDark; uniform vec2 uRoomsPower; uniform float uRoomsGain; varying vec2 vLit;')
    .replace(sum, `if (vLit.x + vLit.y > 0.0) {
      float on = uHall[vRoom] > 0.5 ? uRoomsPower.x : uRoomsPower.y;
      vec3 a = texture2D(uRoomsLit, vLit).rgb, b = texture2D(uRoomsDark, vLit).rgb;
      vec4 door = texture2D(uLight, vMap.x > 0.9999 ? vec2(0.0) : vMap); // light that falls through an open door stays the game's
      light = mix(b * b, a * a, on) * (${RANGE.toFixed(2)} * uRoomsGain) + (vMap.x > 0.9999 ? vec3(0.0) : uGlow[uHall[vRoom] > 0.5 ? 4 : 3] * door.w * door.w * sState.r * (1.0 - on));
    }
    ${sum}`);
}

/** Reads the files; null if this build has none for the places. */
export async function loadRooms(made, tierName, bytes) {
  const small = tierName === 'low' ? '_mobile' : '', places = [];
  for (const place of ['incident', 'below']) {
    const names = [`./out/rooms_${place}.bin`, `./out/rooms_${place}_lit${small}.webp`, `./out/rooms_${place}_dark${small}.webp`];
    if (names.every((n) => made[n])) places.push({ place, names });
  }
  if (!places.length) return null;
  const textures = [], uniforms = { uRoomsLit: { value: null }, uRoomsDark: { value: null }, uRoomsPower: { value: new THREE.Vector2(1, 1) }, uRoomsGain: { value: ROOMS_GAIN } };
  const picture = async (name) => {
    const t = new THREE.Texture(await createImageBitmap(new Blob([await bytes(made[name])], { type: 'image/webp' }), { colorSpaceConversion: 'none' }));
    Object.assign(t, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, flipY: false, generateMipmaps: false, needsUpdate: true });
    textures.push(t);
    return t;
  };
  return {
    uniforms,
    /** Fits the light to the rooms that stand: those of one place only. Returns how many rooms got it. */
    async mount(group) {
      for (const { names } of places) {
        const list = readRooms(await bytes(made[names[0]]));
        const found = list.map((r) => [r, group.getObjectByName('room_' + r.id)]).filter(([r, mesh]) => mesh && fits(mesh.geometry, r));
        if (!found.length) continue;
        [uniforms.uRoomsLit.value, uniforms.uRoomsDark.value] = [await picture(names[1]), await picture(names[2])];
        for (const [r, mesh] of found) unfold(mesh.geometry, r);
        return found.length;
      }
      return 0;
    },
    dispose() { for (const t of textures) t.dispose(); },
  };
}
