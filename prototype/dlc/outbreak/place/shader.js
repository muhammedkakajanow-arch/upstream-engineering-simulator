// What the rooms add to the standard material of three.js (GLSL, pure text): surfaces of place/surfaces.js, the light
// computed beforehand (tools/place/bake.py) and reflections of the ceiling lamps. ILLUSTRATIVE (Class C) light.
// Kinds of lamps: 0 corridor and lobby, 1 rooms, 2 own supply, 3 through an open door.
import { GRIME } from './surfaces.js';
import { LEVELS } from './volume.js';

/** Light of the air at p for a surface that looks to n: needs rooms (number of rooms). */
const AIR = (rooms) => `
uniform highp sampler3D uAir; uniform vec3 uAirSize; uniform vec2 uGridY[${rooms}];
uniform vec4 uGridA[${rooms}]; uniform vec4 uGridB[${rooms}]; uniform vec4 uRoom[${rooms}]; uniform float uHall[${rooms}];
uniform vec3 uAirGlow[5]; uniform sampler2D uStates;
vec4 stateAt(int r, float z) { return texture2D(uStates, vec2(z, (float(r) + 0.5) / ${rooms}.0)); }
int roomAt(vec2 p) { for (int i = 0; i < ${rooms}; i++) if (p.x >= uRoom[i].x && p.x < uRoom[i].y && p.y >= uRoom[i].z && p.y < uRoom[i].w) return i; return 1; }
vec3 airAt(int r, vec3 p, vec3 n) {
  vec4 a = uGridA[r], b = uGridB[r];
  vec3 g = vec3(clamp((p.x - b.x) * b.z, 0.0, a.z - 1.0), clamp((p.z - b.y) * b.w, 0.0, a.w - 1.0), clamp((p.y - uGridY[r].x) * uGridY[r].y, 0.0, ${LEVELS - 1}.0) + 0.5);
  vec2 at = (a.xy + g.xy + 0.5) * uAirSize.xy;
  vec4 c = texture(uAir, vec3(at, g.z * uAirSize.z)), x = texture(uAir, vec3(at, (g.z + ${LEVELS}.0) * uAirSize.z)) * 2.0 - 1.0, y = texture(uAir, vec3(at, (g.z + ${LEVELS * 2}.0) * uAirSize.z)) * 2.0 - 1.0, z = texture(uAir, vec3(at, (g.z + ${LEVELS * 3}.0) * uAirSize.z)) * 2.0 - 1.0;
  vec4 e = c * c * max(1.0 + x * n.x + y * n.y + z * n.z, 0.1);
  return uAirGlow[0] * e.x + uAirGlow[1] * e.y + uAirGlow[2] * e.z + uAirGlow[uHall[r] > 0.5 ? 4 : 3] * e.w * stateAt(r, (p.z - uRoom[r].z) / (uRoom[r].w - uRoom[r].z)).r;
}`;

const tail = (source, code) => source.replace(/\}\s*$/, `${code}\n}`);
const after = (source, chunk, code) => {
  if (!source.includes(`#include <${chunk}>`)) throw new Error('place: shader chunk not found: ' + chunk);
  return source.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
};

/** People, doors and small things take the light of the air where they are (uInside 1), at every point. */
export function patchAir(shader, { rooms }) {
  shader.vertexShader = tail(after(shader.vertexShader, 'common', `${AIR(rooms)}\nuniform vec3 uOrigin; uniform float uInside; varying vec3 vAir;`), `
  vAir = vec3(0.0);
  if (uInside > 0.5) { vec3 aN = normalize(vFxNrm), aP = vFxPos - uOrigin; vAir = airAt(roomAt(aP.xz + aN.xz * 0.12), aP + aN * 0.1, aN); }`);
  shader.fragmentShader = after(after(shader.fragmentShader, 'common', 'varying vec3 vAir;'), 'lights_fragment_end', `
  { vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; reflectedLight.indirectDiffuse += vAir * material.diffuseColor * max(0.2, 1.0 + 0.9 * dot(normal - nonPerturbedNormal, up)); reflectedLight.indirectSpecular += vAir * 0.05 * (1.0 - material.roughness) * (0.3 + pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0)); }`);
}

/** Direction of the surface from the picture of its grain; sNormal keeps the smooth one. */
const BUMPS = `
  sNormal = normal;
  #ifdef FINE
  {
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vTile), s1 = dFdy(vTile);
    vec3 a = cross(q1, normal), b = cross(normal, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B));
    vec2 n = sKind.gb * 2.0 - 1.0;
    if (d > 0.0) normal = normalize(normal + (T * n.x + B * n.y) * inversesqrt(d));
  }
  #endif`;

/** Things out on the decks: the same surfaces in the light of the simulator, dirt from weather, and what is loose moves in the wind. */
export function patchLoose(shader, { fine }) {
  shader.vertexShader = after(after(shader.vertexShader, 'common', `
attribute vec4 aTone; attribute vec2 aTile; attribute vec4 aInfo; uniform float uClock;
varying vec3 vTone; varying vec2 vTile; varying vec3 vPlace; varying vec3 vSide; flat varying float vLayer;`), 'begin_vertex', `
  vTone = aTone.rgb * aTone.rgb; vTile = aTile; vPlace = position; vSide = normal; vLayer = aInfo.x;
  if (aInfo.z > 0.0) { float k = aInfo.z / 255.0, t = uClock * 2.3 + dot(position, vec3(1.7, 0.9, 1.3)); transformed += k * (vec3(0.10, 0.035, 0.06) * (sin(t) + 0.45 * sin(t * 2.7 + 1.0)) + vec3(0.05, 0.0, 0.03) * sin(uClock * 0.6)); }`);
  let f = after(shader.fragmentShader, 'common', `
uniform highp sampler2DArray uSurface;
varying vec3 vTone; varying vec2 vTile; varying vec3 vPlace; varying vec3 vSide; flat varying float vLayer;
vec4 sKind; float sRough; vec3 sNormal;`);
  f = after(f, 'map_fragment', `
  sKind = vLayer > ${GRIME}.0 - 0.5 ? vec4(0.62, 0.5, 0.5, 0.8) : texture(uSurface, vec3(vTile, vLayer));
  sRough = sKind.a;
  vec3 tone = vTone * (sKind.r * 1.5);
  #ifdef FINE
  {
    vec3 side = abs(vSide); vec2 at = side.y > 0.6 ? vPlace.xz : side.x > side.z ? vPlace.zy : vPlace.xy;
    vec4 dirt = texture(uSurface, vec3(at / 2.0, ${GRIME}.0));
    float worn = clamp(dirt.r * 0.75 + dirt.b * 0.5 * (1.0 - side.y) + dirt.g * 0.2, 0.0, 1.0);
    tone = mix(tone, vec3(0.085, 0.04, 0.02) + tone * 0.22, worn * 0.72); sRough = clamp(sRough + worn * 0.3 - 0.22 * smoothstep(0.7, 1.0, vSide.y), 0.12, 1.0);
  }
  #endif
  diffuseColor.rgb *= tone;`);
  f = after(f, 'roughnessmap_fragment', '  roughnessFactor = sRough;');
  shader.fragmentShader = (fine ? '#define FINE\n' : '') + after(f, 'normal_fragment_maps', BUMPS);
}

/** Water standing on a deck: uv -1..1 over the puddle; its shape comes from the picture of the dirt. */
export function patchPuddle(shader) {
  shader.vertexShader = after(after(shader.vertexShader, 'common', 'attribute vec2 aTile; varying vec2 vTile; varying vec3 vPlace;'), 'begin_vertex', '  vTile = aTile; vPlace = position;');
  let f = after(shader.fragmentShader, 'common', 'uniform highp sampler2DArray uSurface; uniform float uClock; varying vec2 vTile; varying vec3 vPlace;');
  f = after(f, 'map_fragment', `
  vec4 spot = texture(uSurface, vec3(vPlace.xz / 3.7, ${GRIME}.0));
  float edge = 1.0 - length(vTile) + 0.5 * (spot.r - 0.35) + 0.22 * spot.a, film = smoothstep(0.02, 0.3, edge), deep = smoothstep(0.3, 0.42, edge);
  diffuseColor.a = 0.34 * film + 0.3 * deep;`);
  // the deck above with its lamps, or the sky, upside down in the water: the light map of the simulator, seen where the ray meets the ceiling
  f = after(f, 'lights_fragment_end', `
  {
    vec3 v = normalize(vViewPosition), w = inverseTransformDirection(reflect(-v, normal), viewMatrix); float lines = 0.55 + 0.45 * smoothstep(-0.2, 0.5, sin((vFxPos.x + w.x * min(5.6 / max(w.y, 0.05), 40.0)) * 2.1)); // the beams up there
    float fresnel = 0.03 + 0.97 * pow(1.0 - clamp(dot(normal, v), 0.0, 1.0), 5.0);
    vec4 over = texture2D(fxPool, (vFxPos.xz + w.xz * min(5.6 / max(w.y, 0.05), 40.0) - fxPoolRect.xy) * fxPoolRect.zw); float lamp = max(over.r * over.r, over.g * over.g) * 4.0;
    reflectedLight.indirectSpecular += (fxPoolColor * fxNight * (0.15 * lines * min(lamp, 1.4) * smoothstep(-19.0, -6.5, vFxPos.y)) + vec3(0.012, 0.016, 0.022)) * fresnel * deep / max(diffuseColor.a, 0.3);
  }`);
  f = after(f, 'roughnessmap_fragment', '  roughnessFactor = mix(0.5, 0.05, deep);');
  f = after(f, 'normal_fragment_maps', '  normal = normalize(normal + deep * 0.012 / (1.0 + 0.08 * dot(vViewPosition, vViewPosition)) * (viewMatrix * vec4(sin(vPlace.x * 23.0 + uClock * 2.1) + sin(vPlace.z * 31.0 - uClock * 2.7), 0.0, cos(vPlace.z * 27.0 + uClock * 1.9), 0.0)).xyz);');
  shader.fragmentShader = f;
}

/** The rooms themselves. fine: grain of the surfaces, dirt and reflections; without it only colours and light. lights: the light loop of three.js, for the moon. */
export function patchRoom(shader, { rooms, fine, trails, lights }) {
  shader.vertexShader = tail(after(shader.vertexShader, 'common', `${AIR(rooms)}
attribute vec4 aTone; attribute vec2 aTile; attribute vec2 aMap; attribute vec4 aInfo;
varying vec3 vTone; varying vec2 vTile; varying vec2 vMap; varying vec3 vPlace; varying vec3 vSide; varying vec3 vAir; flat varying float vLayer; flat varying int vRoom;`), `
  vTone = aTone.rgb * aTone.rgb; vTile = aTile; vMap = aMap; vPlace = position; vSide = normal; vLayer = aInfo.x; vRoom = int(aInfo.y + 0.5);
  vAir = aMap.x > 0.9999 ? airAt(vRoom, position + normal * 0.1, normal) : vec3(0.0);`);
  let f = after(shader.fragmentShader, 'common', `
uniform highp sampler2DArray uSurface; uniform sampler2D uLight; uniform sampler2D uStates; uniform sampler2D uLamps;
uniform vec3 uGlow[5]; uniform vec3 uLampGlow[3]; uniform vec4 uRoom[${rooms}]; uniform float uHall[${rooms}]; uniform vec2 uFloor[${rooms}]; uniform vec2 uShift[${rooms}]; uniform float uSky; uniform float uMess; uniform vec4 uField; uniform vec4 uTrail[${trails}]; uniform float uTrailOn[${trails}];
varying vec3 vTone; varying vec2 vTile; varying vec2 vMap; varying vec3 vPlace; varying vec3 vSide; varying vec3 vAir; flat varying float vLayer; flat varying int vRoom;
vec4 sKind, sState; float sRough; vec3 sNormal;`);
  f = after(f, 'map_fragment', `
  vec4 room = uRoom[vRoom];
  sState = texture2D(uStates, vec2((vPlace.z - room.z) / (room.w - room.z), (float(vRoom) + 0.5) / ${rooms}.0));
  sKind = vLayer > ${GRIME}.0 - 0.5 ? vec4(0.62, 0.5, 0.5, 0.8) : texture(uSurface, vec3(vTile, vLayer));
  sRough = sKind.a;
  float high = vPlace.y - uFloor[vRoom].x;
  vec3 tone = vTone * (sKind.r * 1.5);
  #ifdef FINE
  {
    vec3 side = abs(vSide);
    vec2 at = side.y > 0.6 ? vPlace.xz : side.x > side.z ? vPlace.zy : vPlace.xy;
    vec4 dirt = texture(uSurface, vec3(at / 3.0, ${GRIME}.0));
    float much = sState.b * (0.7 + 0.6 * uMess), isFloor = step(0.6, vSide.y) * step(high, 0.05), isWall = 1.0 - step(0.4, side.y);
    vec2 rim = min(vPlace.xz - room.xz, room.yw - vPlace.xz); float corner = 1.0 - smoothstep(0.05, 0.55, min(rim.x, rim.y));
    if (isWall > 0.5 && vLayer < 0.5 && (side.x > side.z ? rim.x : rim.y) < 0.068) { // the walls are made of panels with a strip over every joint
      vec2 run = side.x > side.z ? vec2(vPlace.z - room.z, room.w - room.z) : vec2(vPlace.x - room.x, room.y - room.x);
      float n = max(1.0, floor(run.y / 1.2 + 0.5)), u = run.x / run.y * n, d = abs(fract(u + 0.5) - 0.5) * run.y / n, soft = max(0.0015, fwidth(run.x)), inner = step(0.5, u) * step(u, n - 0.5);
      tone *= 1.0 + inner * (0.05 * (1.0 - smoothstep(0.02, 0.02 + soft, d)) - 0.5 * min(1.0, 0.004 / soft) * (1.0 - smoothstep(0.001, 0.001 + soft, abs(d - 0.021))));
    }
    float stain = isFloor * clamp(dirt.r * 0.8 + corner * (0.25 + 0.5 * dirt.r) + dirt.g * 0.35, 0.0, 1.0) + isWall * (dirt.r * 0.75 * (1.0 - smoothstep(0.05, 0.75, high)) + dirt.b * 0.42 * smoothstep(0.9, 2.3, high) + dirt.g * 0.18) + (1.0 - isFloor - isWall) * dirt.r * 0.3;
    tone = mix(tone, tone * vec3(0.42, 0.36, 0.29) + vec3(0.012, 0.009, 0.006), clamp(stain * much, 0.0, 0.85));
    float wet = isFloor * smoothstep(1.0 - sState.g, 1.0 - sState.g + 0.12, dirt.a * 0.72 + dirt.r * 0.2);
    if (isFloor > 0.5) for (int i = 0; i < ${trails}; i++) if (uTrailOn[i] > 0.0) {
      vec4 t = uTrail[i]; vec2 way = t.zw - t.xy; float far = length(way); way /= far; vec2 q = vPlace.xz - t.xy; float s = dot(q, way), c = abs(dot(q, vec2(-way.y, way.x)) + 0.09 * sin(s * 1.7 + t.y) + 0.03 * sin(s * 5.3));
      float two = 1.0 - smoothstep(0.012, 0.05, abs(c - 0.12)), wide = 1.0 - smoothstep(0.05, 0.24, c), on = smoothstep(0.0, 0.5, s) * (1.0 - smoothstep(far - 0.9, far, s)) * uTrailOn[i];
      float mark = on * clamp(two * smoothstep(0.25, 0.7, 0.35 + dirt.r * 0.8 + 0.25 * sin(s * 9.0 + c * 40.0)) + wide * 0.35 * (0.3 + dirt.r), 0.0, 1.0);
      tone = mix(tone, vec3(0.035, 0.016, 0.011), mark * 0.82); sRough = mix(sRough, 0.36, mark);
    }
    sRough = mix(clamp(sRough + stain * much * 0.35, 0.05, 1.0), 0.07, wet); tone *= 1.0 - 0.45 * wet; sKind.gb = mix(sKind.gb, vec2(0.5), wet * 0.92);
  }
  #endif
  diffuseColor.rgb *= tone;`);
  f = after(f, 'roughnessmap_fragment', '  roughnessFactor = sRough;');
  f = after(f, 'normal_fragment_maps', BUMPS);
  const moon = 'getDirectionalLightInfo( directionalLight, directLight );';
  if (!lights.includes(moon)) throw new Error('place: the light loop has changed');
  f = f.replace('#include <lights_fragment_begin>', lights.replace(moon, moon + '\n directLight.color *= uSky;')); // neither does the moon
  f = after(f, 'lights_fragment_end', `
  {
    vec3 light;
    if (vMap.x > 0.9999) light = vAir;
    else { vec4 e = texture2D(uLight, vMap); e *= e; light = uGlow[0] * e.x + uGlow[1] * e.y + uGlow[2] * e.z + uGlow[uHall[vRoom] > 0.5 ? 4 : 3] * e.w * sState.r; }
    vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    reflectedLight.indirectDiffuse *= uSky; // the night sky does not shine into a room on deck
    reflectedLight.indirectDiffuse += light * material.diffuseColor * max(0.3, 1.0 + 0.8 * dot(normal - sNormal, up));
    #ifdef FINE
    // the ceiling with its lamps, seen in the surface; the rougher, the more it is blurred
    vec3 v = normalize(vViewPosition), w = inverseTransformDirection(reflect(-v, normalize(mix(normal, sNormal, 0.35))), viewMatrix);
    float f0 = 0.04 + 0.96 * pow(1.0 - clamp(dot(sNormal, v), 0.0, 1.0), 5.0) * (1.0 - material.roughness) * (1.0 - material.roughness);
    vec3 seen = light * 0.55;
    if (w.y > 0.02) {
      float far = (uFloor[vRoom].y - vPlace.y) / w.y; vec2 q = vPlace.xz + w.xz * far, in2 = min(q - room.xz, room.yw - q); float wide = far * sRough * sRough * 1.6, in_ = smoothstep(-0.05 - wide, 0.1 + wide, min(in2.x, in2.y)) * (1.0 - smoothstep(0.42, 0.7, sRough));
      if (in_ > 0.0) { vec4 l = textureLod(uLamps, (q + uShift[vRoom] - uField.xy) * uField.zw, log2(max(1.0, wide * 20.0))); seen += in_ * (uLampGlow[0] * l.r + uLampGlow[1] * l.g); }
    }
    reflectedLight.indirectSpecular += seen * f0;
    #endif
  }`);
  shader.fragmentShader = (fine ? '#define FINE\n' : '') + f;
}
