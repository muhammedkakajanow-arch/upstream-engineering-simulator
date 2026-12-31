// The light of the benchmark of the realism edition: the pump bay on the process deck. Two lamps that throw real
// shadows (a warm one over the pumps, a cool floodlight from the side), and a picture of the bay all round, so
// that paint and metal mirror what stands there instead of an empty night. ILLUSTRATIVE (Class C) looks, fiction.
import * as THREE from 'three';

/** Places are metres from the middle of the platform, as the rules count, y up. */
export const BAY = { at: [0.2, 8.0, 5.0], near: 14, probe: [-1.0, 9.0, 1.6] };
export const LAMPS = [
  { at: [0.5, 12.6, 5.2], to: [0.0, 7.0, 4.8], colour: 0xffe2bd, power: 115, angle: 1.05, soft: 0.6 },
  { at: [-6.4, 11.4, 0.4], to: [0.4, 7.4, 5.4], colour: 0xcfe0ff, power: 150, angle: 0.62, soft: 0.75, seen: true },
];

/** The floodlight that is seen: a housing on an arm from the deck above, its glass lit. */
function fixture(lamp) {
  const group = new THREE.Group(), at = new THREE.Vector3(...lamp.at), to = new THREE.Vector3(...lamp.to);
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a3e42, roughness: 0.45, metalness: 0.6 });
  const head = new THREE.Group();
  head.position.copy(at);
  head.lookAt(to); // +z towards what it lights
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.16), steel);
  body.position.z = -0.12;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.19), new THREE.MeshBasicMaterial({ color: new THREE.Color(lamp.colour).multiplyScalar(3) }));
  glass.position.z = -0.038;
  head.add(body, glass);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 13.9 - at.y, 8), steel);
  arm.position.set(at.x, (13.9 + at.y) / 2, at.z);
  group.add(head, arm);
  group.name = 'realism_floodlight';
  return group;
}

/**
 * A copy of the picture all round with every point a usable number. One point that is not a number, or a flame too
 * bright for the format, would be smeared over the whole picture by the filtering and turn everything black.
 */
function cleaned(renderer, source) {
  const out = new THREE.WebGLCubeRenderTarget(source.width, { type: THREE.HalfFloatType });
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { map: { value: source.texture } },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform samplerCube map; varying vec3 way;
      float usable(float v) { return (v >= 0.0 && v < 1e4) ? min(v, 8.0) : 0.0; }
      void main() { vec3 c = textureCube(map, vec3(-way.x, way.yz)).rgb; gl_FragColor = vec4(usable(c.r), usable(c.g), usable(c.b), 1.0); }`,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), material), stage = new THREE.Scene();
  stage.add(box);
  new THREE.CubeCamera(0.1, 10, out).update(renderer, stage);
  box.geometry.dispose();
  material.dispose();
  return out;
}

export function createLighting() {
  const info = { mounted: 0, mirrored: false };
  let shell = null, origin = null, lamps = [], extras = [], env = null, platform = null, frames = 0, seen = 0;

  /** The bay all round, lit as it is now, for everything on the platform to mirror. */
  function mirror() {
    const { renderer, scene } = shell, target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    const eyes = new THREE.CubeCamera(0.25, 400, target);
    eyes.position.copy(origin).add(new THREE.Vector3(...BAY.probe));
    const people = [];
    scene.traverse((o) => { if (o.visible && /^(outbreak_people|person_player)$/.test(o.name)) { people.push(o); o.visible = false; } });
    eyes.update(renderer, scene);
    for (const o of people) o.visible = true;
    const clean = cleaned(renderer, target);
    const pmrem = new THREE.PMREMGenerator(renderer);
    env = pmrem.fromCubemap(clean.texture);
    pmrem.dispose();
    target.dispose();
    clean.dispose();
    platform.traverse((o) => {
      if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
      o.material.envMap = env.texture;
      o.material.envMapIntensity = o.material.metalness > 0.5 ? 1.5 : 1.1;
    });
    info.mirrored = true;
  }

  return {
    info,
    /** Before anything is compiled: more lamps mean other shaders. */
    mount(stage, deck) {
      shell = stage;
      platform = deck;
      origin = deck.getWorldPosition(new THREE.Vector3());
      const size = stage.tierName === 'high' ? 2048 : 1024;
      for (const l of LAMPS) {
        const light = new THREE.SpotLight(l.colour, l.power, 16, l.angle, l.soft, 2);
        light.position.set(...l.at).add(origin);
        light.target.position.set(...l.to).add(origin);
        light.castShadow = true;
        light.shadow.mapSize.set(size, size);
        Object.assign(light.shadow, { bias: -0.0002, normalBias: 0.025, radius: 3, autoUpdate: false, needsUpdate: true });
        Object.assign(light.shadow.camera, { near: 0.6, far: 16 });
        stage.surface.add(light, light.target);
        lamps.push({ light, power: l.power });
        if (l.seen) { const f = fixture(l); f.position.copy(origin); stage.surface.add(f); extras.push(f); }
      }
      info.mounted = lamps.length;
    },
    /** at: where the player or the camera is, in the world; inside: in the rooms; open: a game is on, out on deck. */
    frame({ at, inside, open }) {
      if (!shell) return;
      frames += 1;
      const near = !inside && Math.hypot(at.x - origin.x - BAY.at[0], at.z - origin.z - BAY.at[2]) < BAY.near;
      for (const { light, power } of lamps) {
        light.intensity = inside ? 0 : power;
        // the shadows stand still unless somebody is close enough to see their own move
        if (frames < 4 || (near && frames % 6 === 0)) { light.shadow.needsUpdate = true; shell.renderer.shadowMap.needsUpdate = true; }
      }
      // taken once, after the lamps and the lamplight painted on the deck have been in a few pictures
      if (!env && open && (seen += 1) > 2) mirror();
    },
    dispose() {
      for (const { light } of lamps) { light.removeFromParent(); light.target.removeFromParent(); light.dispose(); }
      for (const f of extras) { f.removeFromParent(); f.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
      if (env) env.dispose();
      lamps = []; extras = []; env = null; shell = null; seen = 0; frames = 0;
    },
  };
}
