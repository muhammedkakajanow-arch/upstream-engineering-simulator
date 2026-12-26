// Crew figures (ROADMAP 1b.4): one worker model in five rigid parts, drawn for everybody with
// five instanced draw calls. poseWorker() is pure and tested; nothing here touches the
// simulation. One extra instance is the player's own figure in third-person view.
// 1f.2: the people next to the camera are drawn with a detailed figure (crew_hero.glb, same parts
// and pivots) whose elbows and knees bend; everybody else keeps the simple one.
import * as THREE from 'three';
import { routePoint, WALKING } from '../nav/traffic.js';

export { routePoint };

export const PARTS = ['crew_torso', 'crew_armL', 'crew_armR', 'crew_legL', 'crew_legR'];

/**
 * Joint angles in radians for one animation at time t (s).
 * Returns { lean, bob, armL: [x, z], armR: [x, z], legL, legR }. Negative x raises a limb forwards.
 */
export function poseWorker(anim, t, phase = 0, stride = 0) {
  const s = Math.sin, k = t + phase * 7;
  const breathe = s(k * 1.5) * 0.02;
  if (anim === 'walk') {
    const p = stride * 4.1;
    return { lean: 0.05, bob: Math.abs(s(p)) * 0.035 - 0.02, armL: [s(p) * 0.5, 0.06], armR: [-s(p) * 0.5, -0.06], legL: -s(p) * 0.52, legR: s(p) * 0.52 };
  }
  if (anim === 'work') {
    const w = s(k * 2.1) * 0.16 + s(k * 5.3) * 0.05;
    return { lean: 0.2 + s(k * 1.05) * 0.04, bob: 0, armL: [-0.98 + w, -0.12], armR: [-1.02 - w, 0.12], legL: -0.1, legR: 0.12 };
  }
  if (anim === 'signal') {
    return { lean: 0, bob: 0, armL: [-0.1 + breathe, 0.1], armR: [-2.55 + s(k * 2.4) * 0.22, -0.2 + Math.cos(k * 2.4) * 0.2], legL: 0, legR: 0 };
  }
  if (anim === 'note') {
    return { lean: 0.09, bob: 0, armL: [-0.86 + breathe, -0.24], armR: [-0.92 + s(k * 3.1) * 0.05, 0.24], legL: 0, legR: 0 };
  }
  const look = s(k * 0.31) * 0.04;
  return { lean: breathe, bob: 0, armL: [look + breathe, 0.07], armR: [-look + breathe, -0.07], legL: 0, legR: 0 };
}

/**
 * How far the lower half of each part bends, in radians: [torso, arm L, arm R, leg L, leg R].
 * Elbows bend forwards (negative), knees backwards (positive); taken from the same pose.
 */
export function bendOf(p, walking = false) {
  if (walking) {
    // the knee gives way while the leg swings forwards, and stays nearly straight under the body
    const knee = (leg) => 0.12 + 0.75 * Math.max(0, 0.45 - Math.abs(leg - 0.12)) * (leg < 0.4 ? 1 : 0.4);
    return [0, -0.42 + p.armL[0] * 0.45, -0.42 + p.armR[0] * 0.45, knee(p.legL), knee(p.legR)];
  }
  const elbow = (a) => (a < -1.8 ? -0.5 : a < -0.5 ? -0.55 : -0.2);
  return [0, elbow(p.armL[0]), elbow(p.armR[0]), 0.05 + Math.max(0, -p.legL) * 1.6, 0.05 + Math.max(0, -p.legR) * 1.6];
}
// where the lower half begins, measured from the pivot of the part: height and depth, m
const JOINT = [[-9, 0], [-0.29, 0.002], [-0.29, 0.002], [-0.44, 0.005], [-0.44, 0.005]];

/** The people nearest to the camera, at most n of them (indices; pure, exported for tests). */
export function nearestPeople(list, eye, n, reach = 16) {
  return list.map((c, i) => ({ i, d: Math.hypot(c.pos.x - eye.x, (c.pos.y + 1 - eye.y) * 1.2, c.pos.z - eye.z) }))
    .filter((x) => x.d < reach).sort((a, b) => a.d - b.d).slice(0, n).map((x) => x.i);
}

/** Between two poses; k: 0 the first, 1 the second. */
export function mixPose(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const m = (x, y) => x + (y - x) * k, pair = (x, y) => [m(x[0], y[0]), m(x[1], y[1])];
  return { lean: m(a.lean, b.lean), bob: m(a.bob, b.bob), armL: pair(a.armL, b.armL), armR: pair(a.armR, b.armR), legL: m(a.legL, b.legL), legR: m(a.legR, b.legR) };
}

export function createCrew(root, pivots, list, { shadows = true } = {}) {
  const n = list.length + 1; // last one: the player
  const group = new THREE.Group();
  group.name = 'crew';
  const cloth = new Float32Array(n * 3);
  list.forEach((c, i) => cloth.set(c.cloth, i * 3));
  cloth.set([0.86, 0.23, 0.03], list.length * 3);
  let material = null;
  const meshes = PARTS.map((name) => {
    let src = null;
    root.traverse((o) => { if (!src && o.isMesh && (o.name === name || (o.parent && o.parent.name === name))) src = o; });
    if (!src) throw new Error('crew: part missing: ' + name);
    const geo = src.geometry.clone();
    geo.setAttribute('cloth', new THREE.InstancedBufferAttribute(cloth, 3));
    if (!material) {
      material = src.material.clone();
      material.name = 'Crew';
      material.vertexColors = true;
      material.roughness = 0.82;
      material.metalness = 0;
      // vertex alpha marks the coverall cloth: only that is tinted per person
      material.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cloth;')
          .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR_ALPHA\n vColor.rgb *= mix(vec3(1.0), cloth, vColor.a); vColor.a = 1.0;\n#endif');
      };
      material.userData.fxKey = 'crew';
    }
    const im = new THREE.InstancedMesh(geo, material, n);
    im.name = name;
    im.castShadow = shadows;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(im);
    return im;
  });
  const P = PARTS.map((k) => new THREE.Vector3(...pivots[k]));
  const people = list.map((c, i) => ({ id: c.id, role: c.role, anim: c.anim, route: c.route || null, dist: i * 3.1, stride: i * 3.1, go: 0, pos: new THREE.Vector3(...(c.place || [0, 0, 0])), yaw: c.yaw || 0, phase: (i * 0.618) % 1 }));
  const base = new THREE.Matrix4(), m = new THREE.Matrix4(), l = new THREE.Matrix4(), e = new THREE.Euler();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const write = (i, x, y, z, yaw, p) => {
    base.makeRotationY(yaw).setPosition(x, y + p.bob, z);
    const rot = [[p.lean, 0], p.armL, p.armR, [p.legL, 0], [p.legR, 0]];
    meshes.forEach((im, k) => {
      l.makeRotationFromEuler(e.set(rot[k][0], 0, rot[k][1]));
      // arms follow the lean of the torso
      const px = P[k].x;
      let py = P[k].y, pz = P[k].z;
      if (k === 1 || k === 2) { const dy = py - P[0].y; pz += Math.sin(p.lean) * dy; py = P[0].y + Math.cos(p.lean) * dy; }
      l.setPosition(px, py, pz);
      im.setMatrixAt(i, m.multiplyMatrices(base, l));
    });
  };

  // ---- detailed figures near the camera
  let hero = null; // { meshes, bend, cloth, count, busy }
  const bendCode = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 joint;\nmat3 bendX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n float bendA = joint.z * smoothstep(joint.x + 0.055, joint.x - 0.055, position.y);\n objectNormal = bendX(bendA) * objectNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float ba = joint.z * smoothstep(joint.x + 0.055, joint.x - 0.055, position.y); vec3 jo = vec3(0.0, joint.x, joint.y); transformed = bendX(ba) * (transformed - jo) + jo; }`);
  };
  /** root: crew_hero.glb; n: how many detailed figures at once. */
  function addHero(root, n) {
    if (hero || n < 1) return null;
    const mat = material.clone();
    mat.name = 'CrewHero';
    mat.roughness = 0.86;
    const tint = material.onBeforeCompile; // tint of the cloth and, once applied, the light effects of the site
    mat.onBeforeCompile = (sh, r) => { tint.call(material, sh, r); bendCode(sh); };
    mat.userData = { fx: true };
    mat.customProgramCacheKey = () => 'crew-hero';
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = bendCode;
    const colour = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    const set = PARTS.map((name, k) => {
      let src = null;
      root.traverse((o) => { if (!src && o.isMesh && (o.name === name || (o.parent && o.parent.name === name))) src = o; });
      if (!src) throw new Error('crew hero: part missing: ' + name);
      const geo = src.geometry.clone();
      const joint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < n; i++) joint.setXYZ(i, JOINT[k][0], JOINT[k][1], 0);
      geo.setAttribute('cloth', colour);
      geo.setAttribute('joint', joint);
      const im = new THREE.InstancedMesh(geo, mat, n);
      im.name = 'hero_' + name;
      im.customDepthMaterial = depth;
      im.castShadow = shadows;
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.count = 0;
      group.add(im);
      return { im, joint };
    });
    hero = { set, colour, n, material: mat };
    return mat;
  }
  /** Gives the detailed figures to `who` (people indices; people.length = the player). */
  function drawHeroes(who, poses) {
    who.forEach((i, slot) => {
      hero.colour.setXYZ(slot, cloth[i * 3], cloth[i * 3 + 1], cloth[i * 3 + 2]);
      hero.set.forEach(({ im, joint }, k) => {
        meshes[k].getMatrixAt(i, m);
        im.setMatrixAt(slot, m);
        joint.setZ(slot, poses[i][k]);
        meshes[k].setMatrixAt(i, hidden);
      });
    });
    hero.colour.needsUpdate = true;
    for (const { im, joint } of hero.set) { im.count = who.length; im.instanceMatrix.needsUpdate = true; joint.needsUpdate = true; }
  }

  let guided = false;
  return {
    group, people, material, addHero,
    /** Somebody else moves the people on their rounds from now on (../nav/traffic.js). */
    set guided(on) { guided = Boolean(on); }, get guided() { return guided; },
    get heroes() { return hero ? hero.set[0].im.count : 0; },
    /** player: null, or { x, y, z, yaw, stride, moving } to draw the player's own figure. */
    update(t, dt, player = null, eye = null) {
      const poses = [];
      people.forEach((c, i) => {
        if (c.route && !guided) { // nobody leads the walk (../nav/traffic.js): along the round, whatever is there
          c.dist += dt * WALKING.speed;
          c.stride += dt * WALKING.speed;
          c.go = 1;
          const r = routePoint(c.route, c.dist);
          c.pos.set(r.x, 0, r.z);
          const d = Math.atan2(Math.sin(r.yaw - c.yaw), Math.cos(r.yaw - c.yaw));
          c.yaw += d * Math.min(1, dt * 5);
        }
        // who stops on a round comes to rest; a lesson that leads a figure sets its way itself (dist)
        const p = c.route ? mixPose(poseWorker('idle', t, c.phase), poseWorker('walk', t, c.phase, c.stride), c.go) : poseWorker(c.anim, t, c.phase, c.dist);
        poses[i] = bendOf(p, c.route ? c.go > 0.5 : c.anim === 'walk');
        write(i, c.pos.x, c.pos.y, c.pos.z, c.yaw, p);
      });
      if (player) {
        const p = poseWorker(player.moving ? 'walk' : 'idle', t, 0.3, player.stride * 0.72);
        poses[people.length] = bendOf(p, player.moving);
        write(people.length, player.x, player.y, player.z, player.yaw, p);
      } else meshes.forEach((im) => im.setMatrixAt(people.length, hidden));
      if (hero && eye) drawHeroes([...(player ? [people.length] : []), ...nearestPeople(people, eye, hero.n - (player ? 1 : 0))], poses);
      for (const im of meshes) im.instanceMatrix.needsUpdate = true;
    },
  };
}
