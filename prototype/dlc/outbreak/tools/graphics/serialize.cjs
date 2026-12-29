// The two functions of capture.cjs that run inside the page. They read what three.js holds and change nothing.

/** The camera of the picture just taken and the meshes that were drawn in it. */
function viewState() {
  const { scene, camera } = window.__cap, visible = [], lamps = [];
  scene.traverseVisible((o) => {
    if (!(o.isMesh || o.isPoints)) return;
    visible.push(o.uuid);
    if (o.name === 'lamps') lamps.push({ uuid: o.uuid, colour: o.material.color.toArray() });
  });
  return { camera: { position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), fov: camera.fov, aspect: camera.aspect }, visible, lamps };
}

/** Everything that hangs in the scene: objects, materials, geometry and pictures. */
async function scene() {
  const { scene, renderer } = window.__cap, gl = renderer.getContext();
  const b64 = (bytes) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result.slice(r.result.indexOf(',') + 1)); r.readAsDataURL(new Blob([bytes])); });
  const hash = async (buffers) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', await new Blob(buffers).arrayBuffer()))].slice(0, 10).map((v) => v.toString(16).padStart(2, '0')).join('');
  scene.updateMatrixWorld(true);

  // ---- pictures, read back from the graphics card, so that compressed and drawn ones come out alike
  let program = null;
  function draw() {
    const make = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s; };
    program = gl.createProgram();
    gl.attachShader(program, make(gl.VERTEX_SHADER, '#version 300 es\nout vec2 v; void main() { v = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0); }'));
    gl.attachShader(program, make(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; in vec2 v; out vec4 c; uniform sampler2D t; uniform float srgb; vec3 enc(vec3 x) { return mix(x * 12.92, 1.055 * pow(x, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, x)); } void main() { c = textureLod(t, v, 0.0); if (srgb > 0.5) c.rgb = enc(c.rgb); }'));
    gl.linkProgram(program);
  }
  const textures = {};
  async function picture(tex) {
    if (!tex || tex.isCubeTexture || tex.isData3DTexture || tex.isDataArrayTexture) return null;
    if (textures[tex.uuid] !== undefined) return textures[tex.uuid] && tex.uuid;
    const native = renderer.properties.get(tex).__webglTexture, img = tex.image || {};
    if (!native || !img.width) { textures[tex.uuid] = null; return null; }
    if (!program) draw();
    const w = Math.min(1024, img.width), h = Math.min(1024, img.height);
    renderer.resetState();
    const fb = gl.createFramebuffer(), to = gl.createTexture(), vao = gl.createVertexArray();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, to);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, native);
    gl.bindSampler(0, null);
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program, 't'), 0);
    gl.uniform1f(gl.getUniformLocation(program, 'srgb'), tex.colorSpace === 'srgb' ? 1 : 0);
    gl.bindVertexArray(vao);
    for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST]) gl.disable(c);
    gl.colorMask(true, true, true, true);
    gl.viewport(0, 0, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8ClampedArray(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.deleteFramebuffer(fb); gl.deleteTexture(to); gl.deleteVertexArray(vao);
    renderer.resetState();
    // the row of v = 0 goes to the bottom of the file
    const flipped = new Uint8ClampedArray(px.length);
    for (let y = 0; y < h; y++) flipped.set(px.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
    const canvas = new OffscreenCanvas(w, h);
    canvas.getContext('2d').putImageData(new ImageData(flipped, w, h), 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const id = await hash([blob]);
    await window.__save('tex', id + '.png', await b64(blob));
    textures[tex.uuid] = { file: id + '.png', width: w, height: h, repeat: tex.repeat.toArray(), offset: tex.offset.toArray(), srgb: tex.colorSpace === 'srgb', channel: tex.channel, name: tex.name };
    return tex.uuid;
  }

  const materials = {};
  async function material(m) {
    if (materials[m.uuid]) return m.uuid;
    materials[m.uuid] = {
      name: m.name || '', type: m.type, color: m.color ? m.color.toArray() : [1, 1, 1], emissive: m.emissive ? m.emissive.clone().multiplyScalar(m.emissiveIntensity).toArray() : [0, 0, 0],
      roughness: m.roughness ?? 0.8, metalness: m.metalness ?? 0, transparent: Boolean(m.transparent), opacity: m.opacity, vertexColors: Boolean(m.vertexColors), side: m.side,
      map: await picture(m.map), normalMap: await picture(m.normalMap), normalScale: m.normalScale ? m.normalScale.x : 1, roughnessMap: await picture(m.roughnessMap), emissiveMap: await picture(m.emissiveMap),
    };
    return m.uuid;
  }

  const geometries = {};
  /** Positions, normals, pictures' places and a colour for every point, as plain numbers. */
  async function geometry(o, m) {
    const g = o.geometry, ours = Boolean(g.attributes.aTone && g.attributes.aInfo), person = Boolean(o.isSkinnedMesh && g.attributes.tint);
    const key = g.uuid + (o.isSkinnedMesh ? o.uuid : '') + '|' + g.drawRange.start + ':' + g.drawRange.count;
    if (geometries[key]) return geometries[key];
    const P = g.attributes.position, N = g.attributes.normal, U = ours ? g.attributes.aTile : g.attributes.uv, C = g.attributes.color, T = person ? g.attributes.tint : ours ? g.attributes.aTone : null;
    if (!P) return null;
    const all = g.index ? g.index.count : P.count, from = g.drawRange.start, to = Math.min(all, from + (Number.isFinite(g.drawRange.count) ? g.drawRange.count : all));
    const groups = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: all, materialIndex: 0 }];
    const index = [], part = [];
    for (const gr of groups) for (let i = Math.max(from, gr.start); i + 2 < Math.min(to, gr.start + gr.count); i += 3) { for (let k = 0; k < 3; k++) index.push(g.index ? g.index.getX(i + k) : i + k); part.push(gr.materialIndex); }
    if (!index.length) return null;
    const used = new Map(), order = [];
    const idx = Uint32Array.from(index, (i) => { let n = used.get(i); if (n === undefined) { n = order.length; used.set(i, n); order.push(i); } return n; });
    const n = order.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = U ? new Float32Array(n * 2) : null, col = C || T ? new Float32Array(n * 3) : null, layer = ours ? new Float32Array(n) : null;
    const v = o.position.clone(), a = o.position.clone(), acc = o.position.clone(), M = o.matrixWorld.clone();
    for (let k = 0; k < n; k++) {
      const i = order[k];
      v.fromBufferAttribute(P, i);
      a.set(0, 1, 0);
      if (N) a.fromBufferAttribute(N, i);
      if (o.isSkinnedMesh) { // the pose of this moment
        const J = g.attributes.skinIndex, W = g.attributes.skinWeight, B = o.skeleton.source || o.skeleton.boneMatrices;
        v.applyMatrix4(o.bindMatrix);
        const p = v.toArray(), q = a.toArray(), sp = [0, 0, 0], sq = [0, 0, 0];
        for (let j = 0; j < 4; j++) {
          const w = W.getComponent(i, j), b = J.getComponent(i, j) * 16;
          if (!w) continue;
          for (let c = 0; c < 3; c++) { sp[c] += w * (B[b + c] * p[0] + B[b + 4 + c] * p[1] + B[b + 8 + c] * p[2] + B[b + 12 + c]); sq[c] += w * (B[b + c] * q[0] + B[b + 4 + c] * q[1] + B[b + 8 + c] * q[2]); }
        }
        v.fromArray(sp).applyMatrix4(o.bindMatrixInverse);
        a.fromArray(sq).normalize();
      }
      pos.set([v.x, v.y, v.z], k * 3);
      nor.set([a.x, a.y, a.z], k * 3);
      if (uv) uv.set([U.getX(i), U.getY(i)], k * 2);
      if (col) {
        const c = [1, 1, 1];
        if (T) for (let q = 0; q < 3; q++) c[q] = T.getComponent(i, q) ** 2; // the shaders of the game keep the root
        if (C) for (let q = 0; q < 3; q++) c[q] *= C.getComponent(i, q);
        col.set(c, k * 3);
      }
      if (layer) layer[k] = g.attributes.aInfo.getX(i);
    }
    const parts = { pos, nor, uv, col, layer, index: idx, part: Uint16Array.from(part) };
    const head = [], buffers = [];
    for (const [name, arr] of Object.entries(parts)) if (arr) { head.push([name, arr.constructor.name, arr.length]); buffers.push(new Uint8Array(arr.buffer)); }
    const id = await hash([JSON.stringify(head), ...buffers]);
    if (!geometries['#' + id]) { geometries['#' + id] = true; await window.__save('geo', id + '.bin', await b64(new Blob(buffers))); }
    geometries[key] = { id, head, vertices: n, triangles: idx.length / 3 };
    return geometries[key];
  }

  const objects = [], skipped = [];
  const all = [];
  scene.traverse((o) => all.push(o));
  for (const o of all) {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) continue;
    const chain = [];
    for (let p = o; p && p !== scene; p = p.parent) chain.unshift(p.name || p.type);
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const skip = (why) => skipped.push({ path: chain.join('/'), name: o.name, why, uuid: o.uuid });
    if (!o.isMesh) { skip('points, lines and sprites are effects of the running game'); continue; }
    if (list.some((m) => m.isShaderMaterial || m.isRawShaderMaterial)) { skip('drawn by a shader of its own (sea, sky, smoke, flame, glow): an effect of the running game'); continue; }
    if (o.isInstancedMesh && !o.count) { skip('no instance at this moment'); continue; }
    const geo = await geometry(o);
    if (!geo) { skip('no triangles'); continue; }
    const mats = [];
    for (const m of list) mats.push(await material(m));
    const entry = { uuid: o.uuid, name: o.name || o.type, path: chain, geometry: geo, materials: mats, matrix: o.matrixWorld.toArray(), skinned: Boolean(o.isSkinnedMesh), parent: o.parent.uuid };
    if (o.isInstancedMesh) {
      const m = o.matrixWorld.clone(), i4 = o.matrixWorld.clone();
      entry.instances = [];
      entry.instanceColours = o.instanceColor ? [] : null;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, i4);
        if (Math.abs(i4.determinant()) < 1e-9) continue; // taken away by the game
        entry.instances.push(m.copy(o.matrixWorld).multiply(i4).toArray());
        if (o.instanceColor) entry.instanceColours.push(Array.from(o.instanceColor.array.slice(i * 3, i * 3 + 3)));
      }
    }
    objects.push(entry);
  }

  const lights = [];
  scene.traverse((o) => { if (o.isLight) lights.push({ type: o.type, colour: o.color.toArray(), intensity: o.intensity, position: o.getWorldPosition(o.position.clone()).toArray() }); });
  const origin = scene.getObjectByName('outbreak').position.toArray();
  return { origin, objects, skipped, materials, textures: Object.fromEntries(Object.entries(textures).filter(([, v]) => v)), lights, unreadable: Object.entries(textures).filter(([, v]) => !v).length };
}

module.exports = { viewState, scene };
