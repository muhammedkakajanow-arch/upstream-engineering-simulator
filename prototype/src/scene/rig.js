// Procedural, simplified land-rig scene for the Prototype 0.1 PoC.
// Geometry is schematic only (no proprietary or third-party assets).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.2, ...extra });

function box(w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function beam(a, b, radius, material) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), 6), material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true;
  return m;
}

function buildMast(group, steel) {
  const baseHalf = 2.2, topHalf = 0.8, floorY = 7, topY = 40;
  const corners = (half, y) => [[-half, -half], [half, -half], [half, half], [-half, half]].map(([x, z]) => new THREE.Vector3(x, y, z));
  const levels = 8;
  let prev = corners(baseHalf, floorY);
  for (let i = 1; i <= levels; i++) {
    const t = i / levels;
    const cur = corners(baseHalf + (topHalf - baseHalf) * t, floorY + (topY - floorY) * t);
    for (let k = 0; k < 4; k++) {
      group.add(beam(prev[k], cur[k], 0.12, steel)); // legs
      group.add(beam(cur[k], cur[(k + 1) % 4], 0.07, steel)); // girts
      if (k !== 3) group.add(beam(prev[k], cur[(k + 1) % 4], 0.05, steel)); // braces (V-door side open)
    }
    prev = cur;
  }
  group.add(box(2.4, 1.2, 2.4, steel, 0, topY + 0.6, 0)); // crown
}

export function createRigScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa9c6de);
  scene.fog = new THREE.Fog(0xa9c6de, 120, 320);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 1000);
  camera.position.set(42, 26, 48);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 12, 6);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 15;
  controls.maxDistance = 160;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b5a3e, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(60, 90, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70 });
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat(0x9b8660, { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  scene.add(box(70, 0.2, 60, mat(0x8a8a86, { roughness: 1 }), 0, 0.1, 8)); // pad

  const steel = mat(0xd9a521, { metalness: 0.5 });
  const grey = mat(0x5f6670);
  const white = mat(0xe8e8e4);
  const blue = mat(0x2c5d9b);

  const rig = new THREE.Group();
  scene.add(rig);

  // Substructure + rig floor + doghouse
  for (const x of [-4, 4]) rig.add(box(1.5, 6.5, 14, grey, x, 3.35, 0));
  rig.add(box(12, 0.6, 14, grey, 0, 6.9, 0));
  rig.add(box(5, 3, 4, white, -6.5, 8.7, 4)); // driller's cabin / doghouse
  buildMast(rig, steel);

  // Travelling block (animated) and drill string
  const block = box(1.2, 2.2, 1.2, mat(0xc0392b), 0, 30, 0);
  rig.add(block);
  const kelly = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 22, 8), grey);
  kelly.position.set(0, 18, 0);
  rig.add(kelly);

  // Mud pumps (2) with animated pistons
  const pumps = [];
  for (const z of [22, 28]) {
    rig.add(box(6, 2.6, 3, blue, -14, 1.5, z));
    const piston = box(1.4, 0.5, 0.5, white, -10.2, 1.8, z);
    rig.add(piston);
    pumps.push(piston);
  }

  // Mud tanks
  for (let i = 0; i < 3; i++) rig.add(box(10, 3, 4, mat(0x6f7f5a), 10, 1.7, 16 + i * 4.5));

  // Lines: suction (tanks->pumps), standpipe (pumps->floor), flowline (bell nipple->tanks)
  const pipeIdle = mat(0x555555);
  const linesIn = [
    beam(new THREE.Vector3(5, 1, 20), new THREE.Vector3(-11, 1, 25), 0.25, pipeIdle),
    beam(new THREE.Vector3(-14, 3, 25), new THREE.Vector3(-4.5, 3, 8), 0.22, pipeIdle),
    beam(new THREE.Vector3(-4.5, 3, 8), new THREE.Vector3(-1.8, 22, 1.8), 0.18, pipeIdle),
  ];
  const linesOut = [beam(new THREE.Vector3(0, 6, 0), new THREE.Vector3(7, 3.5, 15), 0.3, pipeIdle.clone())];
  [...linesIn, ...linesOut].forEach((l) => rig.add(l));
  linesIn.forEach((l) => (l.material = linesIn[0].material));

  // Flow particles along the circulation path (visual only)
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(8, 3.4, 20), new THREE.Vector3(-11, 1.2, 25), new THREE.Vector3(-14, 3, 25),
    new THREE.Vector3(-4.5, 3, 8), new THREE.Vector3(-1.8, 22, 1.8), new THREE.Vector3(0, 6.5, 0),
    new THREE.Vector3(7, 3.6, 15), new THREE.Vector3(8, 3.4, 20),
  ], true);
  const particleCount = 60;
  const particles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3fd0ff }), particleCount);
  rig.add(particles);
  const tmp = new THREE.Object3D();
  let flowPhase = 0;
  let blockPhase = 0;

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
    }
  }

  // view: snapshot from the sim; frameDt: real seconds (visual animation only).
  function render(view, frameDt) {
    resize();
    const flowFrac = Math.min(view.flowInGpm / 480, 1);
    linesIn[0].material.color.setHex(flowFrac > 0.01 ? 0x1f8fbf : 0x555555);
    linesOut[0].material.color.setHex(view.flowOutGpm > 4 ? 0x1f8fbf : 0x555555);

    flowPhase = (flowPhase + frameDt * flowFrac * 0.08) % 1;
    const visible = flowFrac > 0.01 ? particleCount : 0;
    particles.count = visible;
    for (let i = 0; i < visible; i++) {
      tmp.position.copy(path.getPointAt((i / particleCount + flowPhase) % 1));
      tmp.updateMatrix();
      particles.setMatrixAt(i, tmp.matrix);
    }
    particles.instanceMatrix.needsUpdate = true;

    const stroke = Math.sin(view.strokesExact * Math.PI * 2);
    pumps.forEach((p, i) => (p.position.x = -10.2 + 0.6 * (i ? -stroke : stroke)));

    blockPhase += frameDt * 0.05;
    block.position.y = 28 + Math.sin(blockPhase) * 0.6;

    controls.update();
    renderer.render(scene, camera);
  }

  return { render };
}
