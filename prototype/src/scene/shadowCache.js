// Shadows of what stands still are drawn once and kept (ROADMAP 1d.9). Before, every update of the
// shadow map drew the whole installation again: on phones every third frame carried almost twice the
// work of its neighbours, which shows as an uneven picture. Now an update copies the kept map and
// draws only the casters that moved: people, vehicles, the hoist.
//
// Nobody has to say what moves. Every caster is compared with the last update; one that changed
// place counts as moving until it has rested for a while. The kept map is drawn again when the light,
// the lit area or the set of visible still casters changes.

/** Rest: updates without a movement after which a caster counts as still again. */
export const REST = 240;

/** Compares the visible casters with the last look. Pure apart from its own memory (exported for tests). */
export function createCasterWatch(rest = REST) {
  let seen = new WeakMap(), before = '';
  const moving = [], still = [];
  function look(o) {
    const g = o.geometry, p = g && g.attributes && g.attributes.position, m = o.matrixWorld.elements;
    const version = (o.instanceMatrix ? o.instanceMatrix.version * 4099 + o.count : 0) + ((p && p.version) || 0) * 65537 + (g && g.drawRange && Number.isFinite(g.drawRange.count) ? g.drawRange.count : 0) + (o.userData.motion || 0) * 0.5;
    let r = seen.get(o);
    if (!r) { r = { m: Float64Array.from(m), version, geometry: g, rested: Infinity }; seen.set(o, r); return { r, changed: false }; }
    let changed = r.version !== version || r.geometry !== g;
    for (let i = 0; i < 16 && !changed; i++) changed = Math.abs(r.m[i] - m[i]) > 1e-5;
    if (changed) { r.m.set(m); r.version = version; r.geometry = g; r.rested = 0; } else r.rested += 1;
    return { r, changed };
  }
  return {
    moving, still,
    /** root: scene; light: text that changes with the light. Returns { fresh: the kept map is out of date, moved: something moving changed }. */
    scan(root, light = '') {
      moving.length = still.length = 0;
      let key = light, moved = false;
      const walk = (o) => {
        if (!o.visible) return;
        if (o.castShadow && (o.isMesh || o.isLine || o.isPoints)) {
          const { r, changed } = look(o);
          if (changed) moved = true;
          if (r.rested < rest) moving.push(o); else { still.push(o); key += ',' + o.id; }
        }
        for (const c of o.children) walk(c);
      };
      walk(root);
      const fresh = key !== before;
      before = key;
      return { fresh, moved };
    },
    forget() { before = ''; },
    clear() { seen = new WeakMap(); before = ''; },
  };
}

/** Takes over renderer.shadowMap.render for one directional light. `count` is told about every pass that draws. */
export function createShadowCache({ THREE, renderer, light, diag = {} }) {
  const gl = renderer.getContext(), shadow = light.shadow, state = renderer.state;
  const draw = renderer.shadowMap.render;
  const watch = createCasterWatch();
  let kept = null, on = true, restore = false, checked = false, people = 0;
  const matrices = shadow.updateMatrices;
  const target = () => { const t = new THREE.WebGLRenderTarget(shadow.mapSize.x, shadow.mapSize.y, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.texture.name = 'kept shadows'; t.depthTexture = new THREE.DepthTexture(shadow.mapSize.x, shadow.mapSize.y, THREE.UnsignedShortType); return t; }; // half the memory of the usual depth; the shadows themselves are read from the picture
  const buffer = (t) => renderer.properties.get(t).__webglFramebuffer;
  // three.js clears the map and then asks for the matrices of the light: the moment to put the kept shadows back
  shadow.updateMatrices = function (...args) {
    matrices.apply(this, args);
    if (!restore) return;
    const w = shadow.map.width, h = shadow.map.height;
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, buffer(kept));
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, buffer(shadow.map));
    if (!checked) while (gl.getError() !== gl.NO_ERROR && !gl.isContextLost()) { /* older errors are not ours */ }
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    if (!checked) { checked = true; if (gl.getError() !== gl.NO_ERROR) { on = false; diag.shadowCache = 'refused'; } }
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    state.bindFramebuffer(gl.FRAMEBUFFER, buffer(shadow.map));
  };
  const quiet = (list, off) => { for (const o of list) o.castShadow = !off; };
  function render(lights, scene, camera) {
    const map = renderer.shadowMap;
    if (!map.enabled || !map.needsUpdate) return;
    if (on && lights.length > 1 && lights.includes(light)) { // lamps with shadows of their own are drawn as they are, when they ask
      const lamps = lights.filter((l) => l !== light && (l.shadow.autoUpdate || l.shadow.needsUpdate));
      if (lamps.length) { draw.call(map, lamps, scene, camera); map.needsUpdate = true; }
      lights = [light];
    }
    if (!on || lights.length !== 1 || lights[0] !== light) { draw.call(map, lights, scene, camera); return; }
    const c = shadow.camera, s = light.matrixWorld.elements, t = light.target.matrixWorld.elements;
    const { fresh, moved } = watch.scan(scene, [s[12], s[13], s[14], t[12], t[13], t[14], c.left, c.right, c.top, c.bottom, c.near, c.far, shadow.mapSize.x, camera.layers.mask].join());
    const count = watch.moving.length;
    if (!fresh && !moved && count === people && shadow.map) { map.needsUpdate = false; return; } // nothing changed at all
    people = count;
    if (!shadow.map) { shadow.map = target(); c.updateProjectionMatrix(); }
    if (kept && kept.width !== shadow.map.width) { kept.dispose(); kept = null; }
    const again = fresh || !kept;
    if (!kept) kept = target();
    try {
      if (again) {
        const shown = shadow.map;
        quiet(watch.moving, true);
        shadow.map = kept;
        try { draw.call(map, lights, scene, camera); } finally { shadow.map = shown; quiet(watch.moving, false); }
        diag.shadowFull = (diag.shadowFull || 0) + 1;
      }
      quiet(watch.still, true);
      restore = true;
      map.needsUpdate = true;
      draw.call(map, lights, scene, camera);
    } finally { restore = false; quiet(watch.still, false); }
    if (!on) { watch.forget(); map.needsUpdate = true; draw.call(map, lights, scene, camera); } // this device refuses the copy: draw everything, as before
  }
  renderer.shadowMap.render = function (lights, scene, camera) { render(lights, scene, camera); };
  diag.shadowCache = 'on';
  return {
    /** The kept shadows no longer match: a lost graphics card, new surfaces. */
    invalidate() { watch.forget(); },
    /** Another world: nothing of the old one is compared any more. */
    clear() { watch.clear(); },
    get moving() { return watch.moving.map((o) => o.name || (o.parent && o.parent.name) || o.type); },
    set on(v) { on = v; watch.forget(); }, get on() { return on; },
  };
}
