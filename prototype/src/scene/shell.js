// The part of the 3D scene that both environments share (ROADMAP 1g.1): the renderer, the picture
// quality, the camera, sun and sky, time of day, shadows, surfaces and their pictures, the dark
// stages of the geology, selection, picking, the lost graphics context and the render loop.
//
// A "world" is what stands on this stage: ./rig.js (onshore) or ./offshore/index.js. There is
// only one at a time. enter() takes the old one apart and frees its memory before the next one is
// built; the renderer, the page and the learner's settings stay. The code and the files of the
// offshore world are fetched only when it is entered.
//
// A world is an object with
//   place     { overview, portrait, startWalk, reach, heightAt, shadow: { half, x, y, z } }
//   load()    fetches and builds; calls shell.arrive() as soon as the world can be used
// and, where it has them: before(view, dt, clock), after(view, dt, clock) (animation, before and
// after the camera moves), applyTime(state, underground), stage(name), roots(), dispose(), nav, people,
// crewAt, areas (ids of boxes people stand in), equipment, ops, showFlow, pumpRun, ...
// The scene only VISUALISES the simulation snapshot; it never computes engineering values.
import * as THREE from 'three';
import { applyWeathering, createWeatherTexture, plateParts } from './weathering.js';
import { applyWorldFx, clearPools, daylightHere, fxUniforms, setLampSlots, setSea, setSelection, stepDaylight, updateLamps, useDaylight } from './worldFx.js';
import { daylightTexture, eyesAt, readDaylight } from './daylight.js';
import { TIMES, mixTime } from './timeOfDay.js';
import { createSky } from './terrain.js';
import { createOnshoreWorld } from './rig.js';
import { createCameraDirector } from '../nav/cameraDirector.js';
import { pickItem, rayBox } from '../nav/picking.js';
import { createAssets, plainEnvironment, yieldNow } from './assets.js';
import { createShadowCache } from './shadowCache.js';
import { createSubsurface } from './subsurface.js';
import { QUALITY_TIERS, isSoftwareRenderer, pickTier, createGovernor, TRIAL, lowerTier, storedChoice, storedLearned, storeLearned } from '../core/quality.js';

const WORLDS = {
  onshore: async () => createOnshoreWorld, // part of the application: the first start stays as quick as it was
  offshore: async () => (await import('./offshore/index.js')).createOffshoreWorld,
};

// material-name prefix -> texture set produced by tools/prepare_textures.py
const TEX_RULES = [
  { test: /^(Paint_|Line_)/, set: 'paint', tint: true, normalScale: 0.55 },
  { test: /^Container_/, set: 'container', tint: true, normalScale: 0.9 },
  { test: /^Floor_Plate/, set: 'floor', tint: false, normalScale: 1.0, repeat: 3 }, // tread plate: a raised mark every 3-4 cm
  { test: /^Grating/, set: 'grating', tint: false, normalScale: 1.0 },
  { test: /^Concrete/, set: 'concrete', tint: false, normalScale: 0.8 },
];

export function createScene(canvas) {
  const diag = (typeof window !== 'undefined' && window.__USE_DIAG) || {};
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const glRenderer = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const choice = storedChoice(store);
  const tierName = pickTier({
    search: location.search, userAgent: navigator.userAgent, screenW: screen.width, screenH: screen.height,
    softwareGL: isSoftwareRenderer(glRenderer), choice, learned: storedLearned(store),
  });
  const tier = QUALITY_TIERS[tierName];
  setLampSlots(tier.lamps);
  diag.glRenderer = glRenderer;
  const governor = createGovernor(tier, { enabled: choice === 'auto' && !tier.maxFps && !/[?&]quality=/.test(location.search), wish: TRIAL.wish });
  let pixelRatio = Math.min(window.devicePixelRatio || 1, tier.pixelRatio);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = tier.shadows !== 'off';
  renderer.shadowMap.type = tier.shadows === 'soft' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  const anisotropy = Math.min(tier.anisotropy, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb7cbe0);
  scene.fog = new THREE.Fog(0xc3ced6, 170, 1150);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.3, 2400);
  const director = createCameraDirector(camera, canvas);
  const controls = director.controls;
  // Benchmark/debug only: ?cam=px,py,pz,tx,ty,tz sets the initial view.
  const camArg = /[?&]cam=([-\d.,]+)/.exec(location.search);
  const debugView = camArg ? camArg[1].split(',').map(Number) : [];

  const hemi = new THREE.HemisphereLight(0xdfe9f5, 0x8a7656, 0.35);
  scene.add(hemi);
  // one directional light: the sun by day, the moon at night
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.castShadow = tier.shadows !== 'off';
  sun.shadow.mapSize.set(tier.shadowMap || 512, tier.shadowMap || 512);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 3;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false; // one frame can take several passes; render() starts the count
  scene.add(sun, sun.target);
  const sunDir = new THREE.Vector3(...TIMES.day.sunDir);
  const shadowBox = { half: 0, x: NaN, z: NaN };
  const SHADOW_BOXES = [20, 34, 50]; // half width, m; the world names the size of the whole installation
  const WHOLE = { half: 70, x: 0, y: 0, z: 0 };
  // the whole installation from above; a tighter, sharper box around the player on foot
  function placeSun(force) {
    const all = (world && world.place.shadow) || WHOLE;
    const w = director.mode === 'walk' ? director.walker : null;
    // near views get a smaller box, so the same map draws sharper shadows
    const reach = camera.position.distanceTo(controls.target);
    const half = w ? 30 : SHADOW_BOXES.find((h) => reach < h * (h === shadowBox.half ? 1.0 : 0.9)) || all.half;
    const texel = (half * 2) / (tier.shadowMap || 512);
    const at = w || (half < all.half ? controls.target : null);
    const x = at ? Math.round(at.x / (texel * 24)) * texel * 24 : all.x, z = at ? Math.round(at.z / (texel * 24)) * texel * 24 : all.z;
    if (!force && half === shadowBox.half && x === shadowBox.x && z === shadowBox.z) return;
    Object.assign(shadowBox, { half, x, z });
    sun.target.position.set(x, all.y, z);
    sun.position.set(x, all.y, z).addScaledVector(sunDir, 150);
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 20, far: 290 });
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  }

  // ------------------------------------------------------------- textures
  const assets = createAssets({ renderer, anisotropy, textureScale: tier.textureScale || 1 });
  const tex = assets.tex;
  function applySet(material, set, { tint, normalScale }, repeat = 1) {
    material.map = tex(set + '_diff', true, repeat);
    if (!tint) material.color.set(0xffffff);
    material.normalMap = tex(set + '_nor', false, repeat);
    material.normalScale.set(normalScale, normalScale);
    const arm = tex(set + '_arm', false, repeat);
    material.aoMap = arm;
    material.aoMapIntensity = 0.6;
    material.roughnessMap = arm;
    material.metalnessMap = arm;
    material.needsUpdate = true;
  }

  // --------------------------------------------------- sky and reflections
  const surface = new THREE.Group(); // everything that is hidden on the dark stages
  scene.add(surface);
  const sky = createSky();
  scene.add(sky.mesh);
  scene.background = null;
  let skyMap = null;
  let reflections = null;
  function updateEnvironment() {
    const pmrem = new THREE.PMREMGenerator(renderer); // its own two work pictures are as large as the result: not kept
    if (reflections) reflections.dispose();
    reflections = skyMap ? pmrem.fromEquirectangular(skyMap) : plainEnvironment(pmrem);
    pmrem.dispose();
    scene.environment = reflections.texture;
  }
  updateEnvironment();
  async function loadSky(files) {
    const map = await files.sky('env/sky_1k.hdr');
    if (map === skyMap) return;
    skyMap = map;
    updateEnvironment();
    skyMap.wrapS = THREE.RepeatWrapping;
    skyMap.needsUpdate = true;
    sky.uniforms.map.value = skyMap;
    sky.uniforms.hasMap.value = 1;
    diag.sky = 'ready';
  }

  /** What tools/build_light.mjs worked out for an installation (1h.9), for setDaylight(); at: where that stands. */
  async function loadDaylight(files, file, at = [0, 0, 0]) {
    const d = readDaylight(await new Response(new Blob([await files.bytes(file)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    diag.daylight = [...(diag.daylight || []), file];
    return Object.assign(d, { at, texture: daylightTexture(d) });
  }

  // ------------------------------------------------------------ surfaces
  // 1b.2 weathering mask: GPU tiers high and medium only (two extra texture reads per pixel)
  const weatherMap = tier.weathering ? createWeatherTexture(512) : null;
  let weathered = 0;
  const glowMats = { lamps: [], windows: [] }; // materials that light up in the evening
  const lineMats = {}; // materials of the pipes that light up while something flows
  // wet: the drill floor around the well; plates: { part of the model: 1 steel structure with welds, 2 panels in rooms only } (1h.9c)
  function upgradeMaterials(root, { moving = false, wet = !moving, plates = null } = {}) {
    const seen = new Set();
    if (plates && weatherMap && tier.daylight) plateParts(root, plates);
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const m = o.material;
      if (weatherMap && !seen.has(m)) {
        seen.add(m);
        if (applyWeathering(m, weatherMap, { local: moving, wet })) weathered += 1;
      }
      const rule = TEX_RULES.find((r) => r.test.test(m.name));
      if (rule) applySet(m, rule.set, rule, rule.repeat);
      if (/^Line_/.test(m.name)) lineMats[m.name] = m;
      if (m.name === 'Glass') Object.assign(m, { transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0, envMapIntensity: 1.6 });
      if (m.name === 'Glass_Clear') Object.assign(m, { transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0, envMapIntensity: 1.2, depthWrite: false });
      if (m.name === 'Lamp') { m.emissive.set(0xfff1d0); m.emissiveIntensity = 0.6; if (!glowMats.lamps.includes(m)) glowMats.lamps.push(m); }
      if (m.name === 'Site_Window' || m.name === 'Glass') { m.emissive.set(0xffc879); m.emissiveIntensity = 0; if (!glowMats.windows.includes(m)) glowMats.windows.push(m); }
      if (m.name === 'Site_Window') { m.roughness = 0.12; m.metalness = 0.2; }
      if (m.name === 'Site_VC') m.vertexColors = true;
      applyWorldFx(m);
      if (m.name === 'Chrome') m.envMapIntensity = 1.4;
    });
  }

  // Materials of the detailed machines are shared between the files: same name, same surface. Their
  // baked contact shading sits in the vertex colours; moving parts carry their dirt with them.
  const sharedMats = new Map();
  function prepareEquipment(root) {
    const fixed = new THREE.Group(), moved = new THREE.Group();
    root.traverse((o) => {
      if (!o.isMesh) return;
      const key = o.material.name + (/^move_/.test(o.name) ? '|move' : '|fixed');
      if (!sharedMats.has(key)) {
        sharedMats.set(key, o.material);
        (/^move_/.test(o.name) ? moved : fixed).add(new THREE.Mesh(o.geometry, o.material)); // stand-ins, only to set the materials up
      } else o.material = sharedMats.get(key);
      o.castShadow = o.receiveShadow = true;
    });
    upgradeMaterials(fixed);
    upgradeMaterials(moved, { moving: true });
  }

  // ------------------------------------------------------------ worlds
  let world = null, worldId = null, entry = 0, revealed = false;
  let onInteractive = () => {};
  /** Takes objects off the stage and gives their graphics memory back; shared pictures stay. */
  function freeTree(root) {
    const keep = new Set([...assets.textures(), weatherMap, skyMap]);
    const drop = (t) => { if (t && t.isTexture && !keep.has(t)) { keep.add(t); t.dispose(); } };
    const done = new Set();
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      for (const m of [o.material].flat()) {
        if (!m || done.has(m)) continue;
        done.add(m);
        for (const v of Object.values(m)) drop(v);
        for (const u of Object.values(m.uniforms || {})) drop(u && u.value);
        m.dispose();
      }
    });
    root.removeFromParent();
  }
  function leave() {
    setStage('surface');
    highlight(null);
    if (director.mode === 'walk') director.leaveWalk();
    director.setGrid(null);
    director.setBodies(null);
    director.clearAt = () => true;
    const roots = [...(world && world.roots ? world.roots() : []), ...(geology ? Object.values(geology.groups) : []), ...(well ? [well.group] : []), ...surface.children];
    if (world && world.dispose) world.dispose();
    world = null;
    revealed = false;
    geology = geoReach = geoComing = well = null;
    clearPools();
    useDaylight(false);
    setSea(null);
    for (const r of roots) freeTree(r);
    sharedMats.clear();
    glowMats.lamps.length = glowMats.windows.length = 0;
    for (const k of Object.keys(lineMats)) delete lineMats[k];
    weathered = 0;
    if (shadowCache) shadowCache.clear();
    renderer.renderLists.dispose();
  }
  /**
   * Puts a world on the stage: takes the present one apart, then makes the new one. The tracker
   * belongs to this visit. Leaving a world that is still loading ends its loading: its downloads
   * are let go, and nothing of it reaches the stage any more.
   */
  async function enter(id, tracker, guest) {
    if (!guest && !WORLDS[id]) throw new Error('unknown environment ' + id);
    const mine = ++entry;
    leave();
    const first = worldId === null;
    worldId = id;
    diag.environment = id;
    const files = assets.open(tracker);
    const make = guest || await WORLDS[id]();
    if (mine !== entry) return false;
    world = make(shell, { files, tracker });
    assets.keep(world.surfaces || []); // pictures of surfaces that only the other world has
    director.setPlace(world.place);
    if (first && debugView.length === 6 && debugView.every(Number.isFinite)) { camera.position.fromArray(debugView); controls.target.fromArray(debugView, 3); } else director.overview(0);
    applyTime(timeNow);
    return true;
  }
  /**
   * Enters the environment if it is not on the stage yet and loads everything that is missing.
   * Resolves to true when no work is left, to false when something required failed, and to null
   * when the learner went elsewhere in the meantime; never rejects.
   * guest: (shell, { files, tracker }) -> world, for a world that is handed in from outside (add-ons);
   * environment is its name then. It comes and goes like the others.
   */
  async function load({ environment = worldId || 'onshore', guest = null, tracker, onInteractive: ready = () => {} } = {}) {
    onInteractive = ready;
    diag.assets = 'loading';
    diag.loadError = null;
    if (!world || environment !== worldId) {
      try { if (!await tracker.run('world', () => enter(environment, tracker, guest))) return null; } catch (e) {
        if (environment !== worldId) return null;
        diag.loadError = String((e && e.message) || e);
        diag.assets = 'error: ' + diag.loadError;
        return false;
      }
    }
    const mine = entry;
    const ok = await world.load();
    return mine === entry ? ok : null;
  }
  /** The world can be used; called once by the world, after its first picture. */
  function arrive(tracker) {
    revealed = true;
    if (diag.interactiveMs === undefined) diag.interactiveMs = Math.round(performance.now());
    diag.environmentMs = Math.round(performance.now());
    tracker.mark('interactive', performance.now());
  }

  // ----------------------------------------------------------- time of day
  let timeName = (/[?&]time=(day|sunset|night)\b/.exec(location.search) || [])[1] || 'day';
  let timeFrom = mixTime(TIMES[timeName], TIMES[timeName], 0), timeNow = timeFrom, timeT = 1, timeDur = 1;
  let eyes = 1, exposure = 1; // eyes that get used to the shade under a deck (1h.9)
  let supply = 1; // less when an exercise has switched the electric light off (world.supply, 1h.7e)
  function applyTime(s) {
    timeNow = s;
    const under = underground, lamps = s.lamps * supply;
    if (under) sunDir.set(-0.35, 0.35, 0.87); else sunDir.fromArray(s.sunDir);
    sun.color.setRGB(...(under ? [1, 0.95, 0.88] : s.sun));
    sun.intensity = under ? 2.4 : s.sunI;
    hemi.color.setRGB(...(under ? [0.8, 0.85, 0.95] : s.hemiSky));
    hemi.groundColor.setRGB(...(under ? [0.5, 0.42, 0.34] : s.hemiGround));
    hemi.intensity = under ? 2.0 : s.hemiI;
    scene.environmentIntensity = under ? 0.55 : s.env;
    renderer.toneMappingExposure = under ? 1 : s.exposure;
    scene.fog.color.setRGB(...s.haze);
    scene.fog.near = s.fogNear;
    scene.fog.far = s.fogFar;
    const u = sky.uniforms;
    u.gain.value = s.skyGain;
    u.tint.value.setRGB(...s.skyTint);
    u.zenith.value.setRGB(...s.zenith);
    u.haze.value.setRGB(...s.haze);
    u.hazeAmt.value = s.hazeAmt;
    u.stars.value = s.stars;
    u.sunDir.value.copy(sunDir);
    u.sunColor.value.setRGB(...s.sun).multiplyScalar(s.stars > 0.5 ? 0.14 : 0.55);
    fxUniforms.fxNight.value = under ? 0 : lamps * 1.55;
    fxUniforms.fxRoom.value.set(1, 0.95, 0.86).multiplyScalar(1.6 * supply * (1 - 0.55 * s.lamps)); // at night the pools of light do the rest
    for (const m of glowMats.lamps) m.emissiveIntensity = 0.45 * supply + lamps * 2.6;
    for (const m of glowMats.windows) m.emissiveIntensity = s.windows * supply * 0.95;
    if (world && world.applyTime) world.applyTime(supply < 1 ? { ...s, lamps, headlamps: s.lamps } : s, under);
    exposure = renderer.toneMappingExposure;
    renderer.toneMappingExposure = exposure * eyes;
    placeSun(true);
  }
  let held = null; // light that an exercise needs; the learner's choice comes back afterwards
  function setTime(name, seconds = 2.2) {
    if (!TIMES[name]) return false;
    timeName = name;
    if (held) return true;
    timeFrom = timeNow;
    timeT = seconds > 0 ? 0 : 1;
    timeDur = seconds || 1;
    if (seconds <= 0) applyTime(mixTime(TIMES[name], TIMES[name], 1));
    return true;
  }

  function holdTime(name) {
    held = name;
    timeT = 1;
    const s = TIMES[held || timeName];
    applyTime(mixTime(s, s, 1));
  }

  // ------------------------------------------------------------- stages
  // 'surface' is the installation. The others stand on a dark stage of their own: 'geo', 'bit' and
  // 'core' are the geology, 'well' is ./subsurface.js in both environments, 'pump' and 'bop' come from the onshore world.
  let stage = 'surface';
  let underground = false; // true on every dark stage
  function setStage(name) {
    if (!revealed || name === stage) return;
    stage = name;
    const off = name !== 'surface';
    underground = off;
    surface.visible = !off;
    sky.mesh.visible = !off;
    if (name === 'well') ensureWell();
    if (well) well.group.visible = name === 'well';
    if (world.stage) world.stage(name);
    if (geology) geology.show(name);
    scene.background = off ? new THREE.Color(name === 'pump' || name === 'bop' ? 0x34434f : 0x0d0a08) : null;
    director.setUnderground(off, (geoReach && geoReach[name]) || undefined);
    applyTime(timeNow);
  }
  const setUnderground = (on) => setStage(on ? 'well' : 'surface');

  // The geological stages 'geo', 'bit' and 'core' (1f) are fetched and built when first asked for.
  let geology = null, geoReach = null, geoComing = null;
  /** The well from inside, built when first needed. Its rock looks better once the geology is loaded. */
  let well = null;
  function ensureWell() {
    if (well) return well;
    well = createSubsurface(worldId === 'onshore' ? applySet : null); // the pictures of the ground belong to the land
    well.group.visible = false;
    well.run = null; // { flow, turning } while the geology drives it, not the circulation model
    scene.add(well.group);
    compile(well.group);
    return well;
  }
  function loadGeology() {
    geoComing = geoComing || (async () => {
      const t0 = performance.now();
      const at = entry;
      const m = await import('./geology/index.js');
      const g = await m.createGeologyScene({ tier: tierName, anisotropy: tier.anisotropy, sea: worldId === 'offshore' });
      if (at !== entry) throw new Error('environment changed');
      const built = performance.now();
      for (const part of Object.values(g.groups)) { scene.add(part); await compile(part); }
      ensureWell().useRocks(g.wellRock);
      await compile(well.group);
      geoReach = m.GEO_REACH;
      geology = g;
      diag.geology = { loadMs: Math.round(built - t0), compileMs: Math.round(performance.now() - built) };
      return g;
    })().catch((e) => { geoComing = null; throw e; }); // the next request tries again
    return geoComing;
  }

  // First use of a shader program is synchronous in WebGL and can block the page for a long time.
  // compile() starts all programs of a hidden group and waits until the driver has them ready, but
  // at most COMPILE_MS: three's own compileAsync() waits for ever if one program never reports back
  // (lost context). reveal() then shows the group material by material on drivers that cannot
  // compile in parallel, so that one long freeze becomes many short pauses.
  const COMPILE_MS = 15000;
  async function compile(group) {
    const waitFor = renderer.compile(group, camera, scene);
    const end = performance.now() + COMPILE_MS;
    while (waitFor.size && performance.now() < end && !lost) {
      for (const m of [...waitFor]) { const p = renderer.properties.get(m).currentProgram; if (!p || p.isReady()) waitFor.delete(m); }
      if (waitFor.size) await new Promise((resolve) => setTimeout(resolve, 12));
    }
    if (waitFor.size) diag.compileTimeouts = (diag.compileTimeouts || 0) + 1;
  }
  const parallel = gl.getExtension('KHR_parallel_shader_compile') !== null && !tier.maxFps;
  let drawn = () => {}; // called by render() after every picture
  // Behind the loading screen several materials are built together, which is faster; the page still
  // answers in between, so a step ends after so many materials or programs that were not seen before.
  const AT_ONCE = 24, NEW_AT_ONCE = 7;
  function stepsOf(lists) {
    const steps = [], seen = new Set();
    let fresh = 0;
    for (const list of lists) {
      const program = renderer.properties.get(list[0].material).currentProgram, isNew = !program || !seen.has(program);
      if (program) seen.add(program);
      if (!steps.length || steps.at(-1).length >= AT_ONCE || (isNew && fresh >= NEW_AT_ONCE)) { steps.push([]); fresh = 0; }
      if (isNew) fresh += 1;
      steps.at(-1).push(list);
    }
    return steps;
  }
  async function reveal(groups, covered = false) {
    if (parallel) for (const g of groups) g.visible = true;
    else {
      const byMaterial = new Map();
      for (const g of groups) g.traverse((o) => { if (o.isMesh && o.visible) { byMaterial.set(o.material, [...(byMaterial.get(o.material) || []), o]); o.visible = false; } });
      for (const g of groups) g.visible = true;
      const lists = [...byMaterial.values()], show = (list, on) => { for (const o of list) o.visible = on; };
      if (covered) {
        for (const step of stepsOf(lists)) { show(step.flat(), true); await drawSmall(); show(step.flat(), false); }
        show(lists.flat(), true);
      } else for (const list of lists) { show(list, true); await nextPicture(); }
    }
    renderer.shadowMap.needsUpdate = true;
    if (covered) { if (!lost && !document.hidden) { resize(); renderer.render(scene, camera); } await yieldNow(); } else await nextPicture();
  }
  // Behind the loading screen a corner of the canvas is enough to make the driver build a program.
  async function drawSmall() {
    if (!lost && !document.hidden) {
      resize();
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, 8, 8);
      renderer.setViewport(0, 0, 8, 8);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, viewport.width, viewport.height);
    }
    await yieldNow();
  }
  /** The next picture of the normal render loop, or half a second when nothing is drawn. */
  const nextPicture = () => new Promise((resolve) => { const end = setTimeout(resolve, 500); drawn = () => { clearTimeout(end); drawn = () => {}; resolve(); }; });

  // ------------------------------------------------------------ lost graphics context
  // Phones take the graphics memory away from a page (other apps, low memory). three.js uploads
  // models and pictures again by itself; what lived only on the graphics card is rebuilt here.
  let lost = false;
  let onContext = () => {};
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; diag.contextLost = (diag.contextLost || 0) + 1; onContext('lost'); });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    updateEnvironment();
    if (shadowCache) shadowCache.invalidate();
    renderer.shadowMap.needsUpdate = true;
    diag.contextRestored = (diag.contextRestored || 0) + 1;
    onContext('restored');
  });

  // ------------------------------------------------------------- perf HUD
  const hud = document.createElement('div');
  hud.className = 'perf-hud';
  hud.setAttribute('aria-hidden', 'true');
  document.body.appendChild(hud);
  const perf = { ema: 60, frame: 1 / 60, acc: 0, lastHud: 0 };
  let measuring = null; // speed test (1d.9): told about every frame
  // three.js resets renderer.info AFTER the shadow-map pass, so info.render covers the main
  // pass only. Count the shadow pass separately for the benchmark (diag only, Stage 1b.1b).
  const shadowInfo = { calls: 0, triangles: 0, now: 0, nowTriangles: 0 };
  // contact shading on the screen: high tier with a real graphics card only
  let post = null;
  if (tier.ao && (!isSoftwareRenderer(glRenderer) || /[?&]ao=1\b/.test(location.search)) && !/[?&]ao=0\b/.test(location.search)) {
    import('./post.js').then((m) => { post = m.createPost(renderer, scene, camera); diag.ao = 'on'; }).catch((e) => { diag.ao = 'error: ' + ((e && e.message) || e); });
  }
  const shadowCache = tier.shadows === 'off' || /[?&]shadowcache=0\b/.test(location.search) ? null : createShadowCache({ THREE, renderer, light: sun, diag }); // 1d.9
  const shadowRender = renderer.shadowMap.render;
  renderer.shadowMap.render = function (...args) {
    const r = renderer.info.render;
    const c0 = r.calls, t0 = r.triangles;
    shadowRender.apply(this, args);
    if (r.calls > c0) Object.assign(shadowInfo, { calls: r.calls - c0, triangles: r.triangles - t0, now: r.calls - c0, nowTriangles: r.triangles - t0 }); // frames without a redraw keep the last count
  };

  const viewport = { width: 1, height: 1 }; // canvas size in CSS pixels at the last drawn frame
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    viewport.width = w;
    viewport.height = h;
    const pr = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr)) {
      renderer.setSize(w, h, false);
      director.resize(w, h);
      if (world && world.resize) world.resize(h * pr);
    }
  }

  function updatePerf(frameDt, began) {
    // the mean length of a frame, not the mean of the rates: uneven frames must not read better than they are
    if (frameDt > 0 && frameDt < 1) { perf.frame += (frameDt - perf.frame) * 0.05; perf.ema = 1 / perf.frame; }
    if (measuring) { measuring(frameDt, performance.now() - began); return; } // the speed test holds the quality still
    perf.acc += frameDt;
    // quality "Auto": step by step less when the device cannot keep up, remembered for the next start
    if (diag.assets === 'ready' && !document.hidden) {
      if (governor.step(perf.ema, frameDt, worldId + stage + director.mode)) {
        pixelRatio = Math.min(window.devicePixelRatio || 1, governor.now.pixelRatio);
        renderer.setPixelRatio(pixelRatio);
      } else if (governor.exhausted && lowerTier(tierName)) storeLearned(store, lowerTier(tierName));
    }
    if (perf.acc - perf.lastHud > 0.5) {
      perf.lastHud = perf.acc;
      const info = renderer.info.render;
      hud.textContent = Math.round(perf.ema) + ' FPS' + (document.body.dataset.step === 'explore' ? '' : ' · ' + tierName + ' · ' + pixelRatio.toFixed(2) + 'x');
      diag.perf = {
        fps: Math.round(perf.ema), tier: tierName, choice, level: governor.level, pixelRatio, environment: worldId, closeups: world && world.equipment ? world.equipment.shown.map((p) => p.key) : [], calls: info.calls - shadowInfo.now, triangles: info.triangles - shadowInfo.nowTriangles,
        shadowCalls: shadowInfo.calls, shadowTriangles: shadowInfo.triangles,
      };
    }
  }

  let skipped = 0, shadowsHeld = false;
  let clock = 0;
  let frameNo = 0;
  const lampFocus = new THREE.Vector3(), lampAt = [0, 0, 0], eyeAt = [0, 0, 0];
  // view: snapshot from the sim; frameDt: real seconds (visual animation only).
  // Returns true when a frame was drawn, false when the frame cap skipped it.
  function render(view, frameDt) {
    if (tier.maxFps) {
      // frame cap for software rendering; animation time accumulates across skipped frames
      skipped += frameDt;
      // while files are still being unpacked, that work goes before a smooth picture
      if (skipped < 1 / (diag.assets === 'loading' && document.body.dataset.step === 'home' ? 2 : tier.maxFps)) return false;
      frameDt = skipped;
      skipped = 0;
    }
    if (!revealed || lost) return false;
    const began = performance.now();
    resize();
    clock += frameDt;
    frameNo += 1;
    if (world.before) world.before(view, frameDt, clock);

    if (timeT < 1) {
      timeT = Math.min(1, timeT + frameDt / timeDur);
      const k = timeT * timeT * (3 - 2 * timeT);
      applyTime(mixTime(timeFrom, TIMES[timeName], k));
    }
    director.update(frameDt);
    placeSun(false);
    if (!underground) {
      const walker = director.mode === 'walk' ? director.walker : null;
      const away = walker ? 0 : camera.position.distanceTo(controls.target);
      if (walker) lampFocus.set(walker.x, walker.eyeY, walker.z); else lampFocus.copy(controls.target).lerp(camera.position, 0.35);
      updateLamps(lampFocus.toArray(lampAt), THREE.MathUtils.smoothstep(away, 26, 62), frameDt);
    }
    if (fxUniforms.fxSelAmt.value > 0) fxUniforms.fxSelAmt.value = selAmount * (0.8 + 0.2 * Math.sin(clock * 3.4));
    if (underground) fxUniforms.fxSkyAmt.value = 0; else stepDaylight(frameDt, world.displaced ? 0 : 1);
    const block = underground || world.displaced ? null : daylightHere(), wish = block ? eyesAt(block, camera.position.toArray(eyeAt), timeNow.lamps, supply) : 1;
    if (Math.abs(wish - eyes) > 0.002) { eyes += (wish - eyes) * (1 - Math.exp(-frameDt * 2.2)); renderer.toneMappingExposure = exposure * eyes; }
    if (world.after) world.after(view, frameDt, clock);
    const power = world.supply === undefined ? 1 : world.supply;
    if (power !== supply) { supply = power; applyTime(timeNow); }
    if (geology && underground) geology.update(stage, frameDt);
    if (well && well.run && stage === 'well') well.update(frameDt, well.run.flow, well.run.turning);
    const every = tier.shadowEvery * governor.now.shadow;
    if (!underground && !shadowsHeld && (every === 1 || frameNo % every === 0)) renderer.shadowMap.needsUpdate = true;
    renderer.info.reset();
    shadowInfo.now = shadowInfo.nowTriangles = 0;
    if (post && !underground) post.render(); else renderer.render(scene, camera);
    updatePerf(frameDt, began);
    drawn();
    return true;
  }

  // ------------------------------------------------- selection and picking
  let selAmount = 0;
  function highlight(item) {
    setSelection(item ? item.bounds : null);
    selAmount = item ? 1 : 0;
    fxUniforms.fxSelAmt.value = selAmount;
  }
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  /** What lies under a screen point (CSS px): { crew: id } | { item } | { ground: [x, y, z] } | null. */
  function pick(px, py, items) {
    ndc.set((px / viewport.width) * 2 - 1, 1 - (py / viewport.height) * 2);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin.toArray(), d = ray.ray.direction.toArray();
    const hit = pickItem(items, o, d);
    const deck = world && world.place.deckAt ? world.place.deckAt(o, d) : null, deckT = deck ? Math.hypot(...deck.map((v, i) => v - o[i])) : Infinity;
    let who = null;
    if (world && world.people && !underground) for (const c of world.people) {
      const b = [[c.pos.x - 0.42, c.pos.y, c.pos.z - 0.42], [c.pos.x + 0.42, c.pos.y + 1.85, c.pos.z + 0.42]];
      const t = rayBox(o, d, b);
      if (t !== null && t < 70 && t < deckT + 0.5 && (!who || t < who.t)) who = { id: c.id, t }; // nobody is touched through a deck
    }
    const big = hit && (hit.item.bounds[1][1] - hit.item.bounds[0][1] < 1 || (world.areas || []).includes(hit.item.id)); // decks and areas people stand in
    if (who && (!hit || big || who.t < hit.distance + 0.4)) return { crew: who.id };
    const level = (world && world.place.floor) || 0; // ground or sea
    if (deck && !(hit && hit.distance < deckT + 2)) return { ground: deck };
    const g = d[1] < -0.02 ? (level - o[1]) / d[1] : Infinity;
    if (hit && hit.distance < g + 2) return { item: hit.item };
    return g < 400 ? { ground: [o[0] + d[0] * g, level, o[2] + d[2] * g] } : null;
  }

  // 1c.1: hotspot anchors for the camera of the last drawn frame
  const project = (anchors, out) => projectAnchors(camera, anchors, out);

  /** What a world may use. */
  const shell = {
    diag, renderer, scene, camera, director, surface, sky, sun, hemi, tier, tierName, governor, anisotropy, weatherMap, lineMats,
    tex, applySet, upgradeMaterials, prepareEquipment, compile, reveal, arrive, loadSky, loadDaylight, setStage, yieldNow,
    ready: () => onInteractive(),
    redrawShadows() { if (shadowCache) shadowCache.invalidate(); renderer.shadowMap.needsUpdate = true; },
    refreshTime() { applyTime(timeNow); }, holdTime,
    ensureWell, get well() { return well; },
    get stage() { return stage; }, get underground() { return underground; }, get weathered() { return weathered; },
  };

  return {
    render, tier: tierName, project, viewport, isReady: () => revealed && !lost, load, onContext(fn) { onContext = fn; }, get lost() { return lost; },
    /** The environment on the stage and its place { overview, startWalk, ... }; null while none is there. */
    get memory() { return { ...renderer.info.memory, programs: renderer.info.programs.length }; }, get root() { return scene; }, // for the checks: nothing may pile up or stay moved
    get environment() { return worldId; }, get place() { return world ? world.place : null; },
    director, setTime, quality: { tier: tierName, choice, get level() { return governor.level; } }, get time() { return timeName; }, get timeHeld() { return held !== null; }, setUnderground, get underground() { return underground; }, setStage, get stage() { return stage; },
    /** Geology (1f): load() resolves to { block, bit, core, views, atlas, setDrill }; pick() names the rock under a screen point. */
    get well() { return well; },
    geo: { load: loadGeology, get now() { return geology; }, draw() { renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); }, // draw: at once, for the checks in tools/
      pick: (px, py) => (geology && stage === 'geo' ? geology.pick(camera, (px / viewport.width) * 2 - 1, 1 - (py / viewport.height) * 2) : null) },
    highlight, pick, shadowCache,
    /** Speed test (1d.9): fn(seconds, ms of work in here) for every drawn frame, null = over; the automatic quality waits meanwhile. */
    measure(fn, { ratio = null, shadows = true } = {}) {
      measuring = fn;
      shadowsHeld = Boolean(fn) && !shadows;
      const want = Math.min(window.devicePixelRatio || 1, (fn && ratio) || governor.now.pixelRatio);
      if (want !== renderer.getPixelRatio()) renderer.setPixelRatio(want);
      return want;
    },
    get pixelRatio() { return renderer.getPixelRatio(); }, get size() { return [canvas.width, canvas.height]; }, gpu: glRenderer,
    // what only some worlds have
    /** Offshore (1g.2): puts the camera under water or back above it. */
    dive(on) { return world && world.dive ? world.dive(on) : false; }, get diving() { return Boolean(world && world.diving); }, get rotor() { return (world && world.rotor) || null; }, get lift() { return (world && world.lift) || null; }, get marks() { return (world && world.marks) || []; },
    /** Offshore (1g.4): the installation where the visitor is, which ones are ready, and the way to another one. */
    get station() { return (world && world.station) || null; }, get stations() { return (world && world.stations) || {}; }, goTo: (id, how) => (world && world.goTo ? world.goTo(id, how) : false), get crossing() { return (world && world.crossing) || null; },
    get nav() { return world ? world.nav : null; }, get ladders() { return (world && world.ladders) || null; }, get doors() { return (world && world.doors) || null; }, get loads() { return (world && world.loads) || null; }, get company() { return (world && world.company) || null; }, get traffic() { return (world && world.traffic) || null; }, crewAt: (id) => (world && world.crewAt ? world.crewAt(id) : null),
    /** For checks (1h.5): the people of the place, and who of them is drawn with a skeleton now. */
    get people() { return (world && world.people) || []; }, get bodies() { return world && world.crowds ? world.crowds().flatMap((c) => c.shown) : []; },
    get ops() { return world && world.ops; }, get hands() { return world && world.hands; }, get equipment() { return world && world.equipment; }, showFlow(on) { if (world && world.showFlow) world.showFlow(on); },
    /** Production area (1i) of the land rig; inspect: another scene drawn with this renderer (src/app/inspect.js). */
    get production() { return (world && world.production) || null; }, get renderer() { return renderer; },
    get intervention() { return (world && world.intervention) || null; }, get fieldOps() { return (world && world.fieldOps) || null; }, get serviceSite() { return (world && world.serviceSite) || null; }, get loadInspect() { return (world && world.loadInspect) || null; },
    /** 1i inspection view: the surface of a material as in the world (textures), without weather or world effects. */
    dress(m) {
      const rule = TEX_RULES.find((r) => r.test.test(m.name));
      if (rule) applySet(m, rule.set, rule, rule.repeat);
      if (m.name === 'Chrome') m.envMapIntensity = 1.4;
      if (m.name === 'Lamp') { m.emissive.set(0xfff1d0); m.emissiveIntensity = 0.6; }
    },
    get reflections() { return scene.environment; },
    /** the canvas follows the screen while the world is not drawn (the inspection view draws instead) */
    fit() { resize(); },
    get pumpRun() { return world && world.pumpRun; }, markPumpPart(id) { if (world && world.markPumpPart) world.markPumpPart(id); }, get PUMP_VIEW() { return world && world.PUMP_VIEW; }, get WELL_VIEW() { return world && world.WELL_VIEW; },
  };
}

// 1c.1: world anchors [[x, y, z], ...] (m) -> [{ x, y, z (NDC), distance (m), behind }].
// Uses the camera's current matrixWorldInverse / projectionMatrix (the renderer updates them
// each drawn frame). Reuses `out` to avoid per-frame allocation.
const pv = new THREE.Vector3();
export function projectAnchors(camera, anchors, out = []) {
  out.length = anchors.length;
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    pv.set(a[0], a[1], a[2]).applyMatrix4(camera.matrixWorldInverse);
    const o = out[i] || (out[i] = {});
    o.behind = pv.z > -camera.near;
    o.distance = pv.length();
    pv.applyMatrix4(camera.projectionMatrix);
    o.x = pv.x;
    o.y = pv.y;
    o.z = pv.z;
  }
  return out;
}
