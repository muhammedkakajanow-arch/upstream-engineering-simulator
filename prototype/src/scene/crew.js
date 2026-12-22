// Crew figures (ROADMAP 1b.4): one worker model in five rigid parts, drawn for everybody with
// five instanced draw calls. poseWorker() is pure and tested; nothing here touches the
// simulation. One extra instance is the player's own figure in third-person view.
import * as THREE from 'three';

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

/** Position on a closed way-point route after `dist` metres: { x, z, yaw, length }. */
export function routePoint(route, dist) {
  const n = route.length;
  const seg = route.map((a, i) => Math.hypot(route[(i + 1) % n][0] - a[0], route[(i + 1) % n][1] - a[1]));
  const length = seg.reduce((a, b) => a + b, 0);
  let d = ((dist % length) + length) % length;
  let i = 0;
  while (d > seg[i]) { d -= seg[i]; i = (i + 1) % n; }
  const a = route[i], b = route[(i + 1) % n];
  const f = d / seg[i];
  return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), length };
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
  const people = list.map((c, i) => ({ id: c.id, role: c.role, anim: c.anim, route: c.route || null, dist: i * 3.1, pos: new THREE.Vector3(...(c.place || [0, 0, 0])), yaw: c.yaw || 0, phase: (i * 0.618) % 1 }));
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
  const speed = 1.15;
  return {
    group, people, material,
    /** player: null, or { x, y, z, yaw, stride, moving } to draw the player's own figure. */
    update(t, dt, player = null) {
      people.forEach((c, i) => {
        if (c.route) {
          c.dist += dt * speed;
          const r = routePoint(c.route, c.dist);
          c.pos.set(r.x, 0, r.z);
          const d = Math.atan2(Math.sin(r.yaw - c.yaw), Math.cos(r.yaw - c.yaw));
          c.yaw += d * Math.min(1, dt * 5);
        }
        write(i, c.pos.x, c.pos.y, c.pos.z, c.yaw, poseWorker(c.anim, t, c.phase, c.dist));
      });
      if (player) write(people.length, player.x, player.y, player.z, player.yaw, poseWorker(player.moving ? 'walk' : 'idle', t, 0.3, player.stride * 0.72));
      else meshes.forEach((im) => im.setMatrixAt(people.length, hidden));
      for (const im of meshes) im.instanceMatrix.needsUpdate = true;
    },
  };
}
