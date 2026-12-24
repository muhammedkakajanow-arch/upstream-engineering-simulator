// Open sea (ROADMAP 1g.1; waves, depth and seabed follow in 1g.2): one large surface that mirrors
// the sky, with small waves from a picture computed here. Purely visual, no wave model.
import * as THREE from 'three';
import { noise2 } from '../terrain.js';

/** Small waves as a normal map (seeded, repeats without a seam). */
function waveNormals(n = 256) {
  const h = new Float32Array(n * n), data = new Uint8Array(n * n * 4);
  const waves = [];
  for (let k = 0; k < 28; k++) {
    const kx = Math.round((noise2(k * 1.7, 3.1) - 0.5) * 34), kz = Math.round((noise2(k * 2.3, 9.4) - 0.35) * 30);
    if (kx || kz) waves.push([kx, kz, noise2(k * 3.9, 5.2) * 6.283, 1 / Math.hypot(kx, kz) ** 1.1]);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let v = 0;
    for (const [kx, kz, p, a] of waves) v += Math.sin(((i * kx + j * kz) / n) * 6.28318 + p) * a;
    h[j * n + i] = v;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const dx = h[j * n + ((i + 1) % n)] - h[j * n + ((i + n - 1) % n)], dz = h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i];
    const l = Math.hypot(dx * 2.2, dz * 2.2, 1);
    data.set([127.5 - (dx * 2.2 / l) * 127.5, 127.5 - (dz * 2.2 / l) * 127.5, 127.5 + (1 / l) * 127.5, 255], (j * n + i) * 4);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function createSea({ level, detail }) {
  const group = new THREE.Group();
  group.name = 'sea';
  const R = 1600;
  const geometry = new THREE.CircleGeometry(R, detail ? 96 : 48).rotateX(-Math.PI / 2);
  const map = waveNormals(detail ? 256 : 128);
  map.repeat.set(R / 14, R / 14);
  const material = new THREE.MeshStandardMaterial({ color: 0x0d3440, roughness: 0.16, metalness: 0.02, normalMap: map, envMapIntensity: 1.25 });
  material.normalScale.set(0.5, 0.5);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = level;
  group.add(mesh);
  return {
    group,
    update(t) { map.offset.set(t * 0.012, t * 0.007); },
    applyTime(s) { material.envMapIntensity = 0.9 + 0.5 * (1 - s.stars); },
  };
}
