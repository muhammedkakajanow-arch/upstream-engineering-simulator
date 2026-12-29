// Crew figures (ROADMAP 1b.4): one worker model in five rigid parts, drawn for everybody with
// five instanced draw calls. poseWorker() is pure and tested; nothing here touches the
// simulation. One extra instance is the player's own figure in third-person view.
// 1h.5: the people around the camera are drawn as bodies with a skeleton (../people/crowd.js); this
// simple figure stays for those far away, for the weakest picture quality and until the bodies are there.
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
  if (anim === 'climb') { // stride: rungs so far, half a turn for each
    const u = s(stride);
    return { lean: 0.04, bob: 0, armL: [-2.35 + u * 0.3, 0.05], armR: [-2.35 - u * 0.3, -0.05], legL: -0.45 - u * 0.4, legR: -0.45 + u * 0.4 };
  }
  const look = s(k * 0.31) * 0.04;
  return { lean: breathe, bob: 0, armL: [look + breathe, 0.07], armR: [-look + breathe, -0.07], legL: 0, legR: 0 };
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
  const people = list.map((c, i) => ({ id: c.id, role: c.role, anim: c.anim, home: c.anim, act: c.act || null, route: c.route || null, dist: i * 3.1, stride: i * 3.1, go: 0, pos: new THREE.Vector3(...(c.place || [0, 0, 0])), yaw: c.yaw || 0, phase: (i * 0.618) % 1 }));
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

  let bodies = null;
  let guided = false;
  return {
    group, people, material,
    /** Somebody else moves the people on their rounds from now on (../nav/traffic.js). */
    set guided(on) { guided = Boolean(on); }, get guided() { return guided; },
    /** The figures with a skeleton (createCrowd); from now on they stand in for the people around the camera. */
    set bodies(crowd) { bodies = crowd; if (crowd) group.add(crowd.group); }, get bodies() { return bodies; },
    /** player: null, or { x, y, z, yaw, stride, moving, act, own } to draw the player's own figure (act: what the hands do; own: seen from its own eyes); visitor: the eyes of a player on foot. */
    update(t, dt, player = null, eye = null, visitor = null) {
      people.forEach((c, i) => {
        if (c.duty && c.duty.name === 'aboard') { for (const im of meshes) im.setMatrixAt(i, hidden); return; } // these figures cannot sit; nobody sees who sits in the boat from afar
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
        let p = c.route ? mixPose(poseWorker('idle', t, c.phase), poseWorker('walk', t, c.phase, c.stride), c.go) : poseWorker(c.heed || (c.duty && c.duty.kind !== 'act') ? 'idle' : c.anim, t, c.phase, c.dist);
        if (c.duty && c.duty.kind === 'lift') p = poseWorker('work', t, c.phase);
        else if (c.hold) p = { ...p, armL: c.hold.both ? [-0.95, -0.1] : [-0.05, 0.08], armR: c.hold.both ? [-0.95, 0.1] : p.armR };
        write(i, c.pos.x, c.pos.y, c.pos.z, c.yaw, p);
      });
      if (player && !player.own) {
        write(people.length, player.x, player.y, player.z, player.yaw, player.act && player.act.climb !== null && player.act.climb !== undefined ? poseWorker('climb', t, 0.3, player.act.climb) : poseWorker(player.moving ? 'walk' : 'idle', t, 0.3, player.stride * 0.72));
      } else meshes.forEach((im) => im.setMatrixAt(people.length, hidden));
      if (bodies && eye) for (const i of bodies.update(t, dt, eye, player, visitor)) for (const im of meshes) im.setMatrixAt(i, hidden);
      for (const im of meshes) im.instanceMatrix.needsUpdate = true;
    },
  };
}
