// Builder of rooms and furniture (ROADMAP D3.3, pure logic: no three.js, no page). One mesh carries many
// surfaces: every point has a colour, a surface (LAYERS, drawn by place/surfaces.js) and, on larger faces, a
// place in the map of the light (tools/place/bake.py). Metres. ILLUSTRATIVE (Class C) shapes, fiction.

/** Kinds of surface: size of one tile in metres. The order is that of the pictures in place/surfaces.js. */
export const LAYERS = { paint: 1.6, vinyl: 2, panel: 1.2, wood: 1.1, cloth: 0.5, steel: 1, tile: 0.9, card: 0.8, plain: 0.6, rubber: 0.5, leather: 0.6, grime: 3 };
const LAYER = Object.fromEntries(Object.keys(LAYERS).map((k, i) => [k, i]));
const CHART = 0.045; // m²: smaller faces get the light of their place in the room instead of one of their own

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const linear = (hex) => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** A steady pseudo-random number 0..1 for a place in a list. */
export const chance = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** charts: false: nothing gets a place in the map of the light, everything takes the light of its place in the room. */
export function createMesh({ charts: own = true } = {}) {
  const pos = [], nor = [], col = [], uv = [], info = [], luv = [], index = [], charts = [], sway = [], glow = [], marks = [];
  let space = 0, wind = 0, m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], shade = 1, mirrored = false;
  /** Triangles; a mirrored part turns them round. */
  const tri = (...k) => { for (let i = 0; i < k.length; i += 3) index.push(k[i], k[i + (mirrored ? 2 : 1)], k[i + (mirrored ? 1 : 2)]); };
  const P = (p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[9], m[3] * p[0] + m[4] * p[1] + m[5] * p[2] + m[10], m[6] * p[0] + m[7] * p[1] + m[8] * p[2] + m[11]];
  const N = (n) => [m[0] * n[0] + m[1] * n[1] + m[2] * n[2], m[3] * n[0] + m[4] * n[1] + m[5] * n[2], m[6] * n[0] + m[7] * n[1] + m[8] * n[2]];
  /** p, n: local; chart: [number, s, t] or null. */
  function point(p, n, c, layer, u, v, chart, k = 1) {
    pos.push(...P(p)); nor.push(...N(n));
    for (let i = 0; i < 3; i++) col.push(Math.max(0, Math.min(1, Math.sqrt(c[i] * k * shade))));
    uv.push(u, v); sway.push(wind); info.push(LAYER[layer], space); luv.push(...(chart || [-1, 0, 0]));
    return pos.length / 3 - 1;
  }
  const tone = (c) => (Array.isArray(c) ? c : linear(c));

  const api = {
    /** Notes which points fill() makes and from what, for an edition that builds the same thing in more detail. Changes nothing. */
    mark(kind, data, fill) { const from = pos.length / 3; fill(api); marks.push({ kind, from, to: pos.length / 3, m: [...m], mirrored, ...data, ...(data.color !== undefined && { color: tone(data.color).map((c) => c * shade) }) }); return api; },
    /** Things made by fill(api) stand at x, y, z, turned by quarter turns: 0 front to +z, 1 +x, 2 -z, 3 -x; tilt: [around x, around z] in radians; mirror: left and right change places. */
    at(x, y, z, turn, fill, tilt = null, mirror = false) {
      const old = m, was = mirrored, a = (turn * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
      const mul = (A, B) => { const o = []; for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) o[r * 3 + k] = A[r * 3] * B[k] + A[r * 3 + 1] * B[3 + k] + A[r * 3 + 2] * B[6 + k]; return o; };
      let R = mul(old.slice(0, 9), [c, 0, s, 0, 1, 0, -s, 0, c]);
      if (tilt) { const [i, j] = tilt, ci = Math.cos(i), si = Math.sin(i), cj = Math.cos(j), sj = Math.sin(j); R = mul(mul(R, [1, 0, 0, 0, ci, -si, 0, si, ci]), [cj, -sj, 0, sj, cj, 0, 0, 0, 1]); }
      if (mirror) { R = R.map((v, i) => (i % 3 ? v : -v)); mirrored = !mirrored; }
      m = [...R, ...P([x, y, z])];
      fill(api);
      m = old;
      mirrored = was;
      return api;
    },
    /** Everything after this belongs to this room (number in the plan). */
    space(n) { space = n; return api; },
    /** What fill() makes moves in the wind: k(x, y, z) -> 0..1, how much, in the measures of the part. Only out on deck. */
    sway(k, fill) { const from = sway.length, old = m; fill(api); const M = old; for (let i = from; i < sway.length; i++) { const d = [pos[i * 3] - M[9], pos[i * 3 + 1] - M[10], pos[i * 3 + 2] - M[11]]; sway[i] = k(...[0, 1, 2].map((c) => M[c] * d[0] + M[3 + c] * d[1] + M[6 + c] * d[2])); } return api; },
    /** Something that shines by itself: four corners like quad(). what: a picture of the screens (0..7) or the name of a light. */
    glow(a, b, c, d, what) { glow.push({ at: (mirrored ? [b, a, d, c] : [a, b, c, d]).map(P), what, space }); return api; },
    /** The box around what fill() makes. */
    measure(fill) { const from = pos.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; fill(api); for (let i = from; i < pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], pos[i]); hi[k] = Math.max(hi[k], pos[i]); } return [lo, hi]; },
    /** Darkens or lightens what fill() makes. */
    dim(k, fill) { const old = shade; shade *= k; fill(api); shade = old; return api; },

    /** Four corners, counter-clockwise seen from the front. uv: metres along the two sides, or given. light: false: no light map of its own; soft: normals of the corners. */
    quad(a, b, c, d, color, layer = 'paint', { uvs = null, light = true, soft = null, fade = null, fine = 1, flip = false } = {}) {
      const u = len(sub(b, a)), v = len(sub(d, a)), n = unit(cross(sub(b, a), sub(d, a))), T = LAYERS[layer], t = tone(color);
      let chart = -1;
      if (own && light && u * v >= CHART && Math.min(u, v) > 0.06) { chart = charts.length; charts.push({ w: u, h: v, fine }); }
      const world = P(a), ox = (world[0] + world[1] + world[2]) / T; // tiles do not start anew at every face
      const st = [[0, 0], [1, 0], [1, 1], [0, 1]], k = [a, b, c, d].map((p, i) => point(p, soft ? soft[i] : n, t, layer, uvs ? uvs[i][0] : flip ? (st[i][1] * v) / T + ox : (st[i][0] * u) / T + ox, uvs ? uvs[i][1] : flip ? (st[i][0] * u) / T : (st[i][1] * v) / T, chart < 0 ? null : [chart, ...st[i]], fade ? fade[i] : 1));
      tri(k[0], k[1], k[2], k[0], k[2], k[3]);
      return api;
    },
    /** A box; r: rounded edges, skip: faces that nobody sees ('x-', 'y+', ...); foot: the lower edge is darker. */
    box(p, q, color, layer = 'paint', { r = 0, skip = '', foot = 0, fine = 1, flip = false } = {}) {
      const [x0, y0, z0] = p, [x1, y1, z1] = q, t = tone(color), e = Math.min(r, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01), f = 1 - foot, opt = { fine, flip };
      const F = [
        ['x+', [1, 0, 0], [x1, y0 + e, z1 - e], [x1, y0 + e, z0 + e], [x1, y1 - e, z0 + e], [x1, y1 - e, z1 - e], [f, f, 1, 1]], ['x-', [-1, 0, 0], [x0, y0 + e, z0 + e], [x0, y0 + e, z1 - e], [x0, y1 - e, z1 - e], [x0, y1 - e, z0 + e], [f, f, 1, 1]],
        ['z+', [0, 0, 1], [x0 + e, y0 + e, z1], [x1 - e, y0 + e, z1], [x1 - e, y1 - e, z1], [x0 + e, y1 - e, z1], [f, f, 1, 1]], ['z-', [0, 0, -1], [x1 - e, y0 + e, z0], [x0 + e, y0 + e, z0], [x0 + e, y1 - e, z0], [x1 - e, y1 - e, z0], [f, f, 1, 1]],
        ['y+', [0, 1, 0], [x0 + e, y1, z1 - e], [x1 - e, y1, z1 - e], [x1 - e, y1, z0 + e], [x0 + e, y1, z0 + e], null], ['y-', [0, -1, 0], [x0 + e, y0, z0 + e], [x1 - e, y0, z0 + e], [x1 - e, y0, z1 - e], [x0 + e, y0, z1 - e], [f, f, f, f]],
      ];
      for (const [name, , a, b, c, d, fade] of F) if (!skip.includes(name)) api.quad(a, b, c, d, t, layer, { ...opt, fade });
      if (!e) return api;
      // the edges: strips whose corners look the way of the two faces, which shades them round
      const gone = (n) => skip.includes(n), T = LAYERS[layer], put = (pt, n, k) => point(pt, n, t, layer, (pt[0] + pt[2]) / T, (pt[1] + pt[2]) / T, null, k), X = [x0, x1], Y = [y0, y1], Z = [z0, z1], S = [-1, 1], nm = (axis, s) => axis + (s > 0 ? '+' : '-');
      const strip = (a, b, c, d, na, nb, k0 = 1, k1 = 1) => { const g = cross(sub(b, a), sub(d, a)), ok = g[0] * (na[0] + nb[0]) + g[1] * (na[1] + nb[1]) + g[2] * (na[2] + nb[2]) > 0, i = [put(a, na, k0), put(b, na, k1), put(c, nb, k1), put(d, nb, k0)]; tri(...(ok ? [i[0], i[1], i[2], i[0], i[2], i[3]] : [i[0], i[2], i[1], i[0], i[3], i[2]])); };
      for (const i of [0, 1]) for (const j of [0, 1]) {
        const ex = X[i] - S[i] * e, ey = Y[j] - S[j] * e, ez = Z[j] - S[j] * e, ky = j ? 1 : f;
        if (!gone(nm('x', S[i])) && !gone(nm('y', S[j]))) strip([X[i], ey, z0 + e], [X[i], ey, z1 - e], [ex, Y[j], z1 - e], [ex, Y[j], z0 + e], [S[i], 0, 0], [0, S[j], 0], ky, ky);
        if (!gone(nm('x', S[i])) && !gone(nm('z', S[j]))) strip([X[i], y0 + e, ez], [X[i], y1 - e, ez], [ex, y1 - e, Z[j]], [ex, y0 + e, Z[j]], [S[i], 0, 0], [0, 0, S[j]], f, 1);
        const zz = Z[i] - S[i] * e;
        if (!gone(nm('z', S[i])) && !gone(nm('y', S[j]))) strip([x0 + e, ey, Z[i]], [x1 - e, ey, Z[i]], [x1 - e, Y[j], zz], [x0 + e, Y[j], zz], [0, 0, S[i]], [0, S[j], 0], ky, ky);
      }
      for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) {
        if (gone(nm('x', S[i])) || gone(nm('y', S[j])) || gone(nm('z', S[k]))) continue;
        const [ex, ey, ez] = [X[i] - S[i] * e, Y[j] - S[j] * e, Z[k] - S[k] * e], v = [put([X[i], ey, ez], [S[i], 0, 0], j ? 1 : f), put([ex, Y[j], ez], [0, S[j], 0], j ? 1 : f), put([ex, ey, Z[k]], [0, 0, S[k]], j ? 1 : f)];
        tri(...(S[i] * S[j] * S[k] > 0 ? v : [v[0], v[2], v[1]]));
      }
      return api;
    },
    /** A round bar along points; radius: a number or one for every point. ends: lids. */
    tube(points, radius, color, layer = 'paint', { sides = 8, ends = true, bend = 0 } = {}) {
      const t = tone(color), T = LAYERS[layer], r = (i) => (Array.isArray(radius) ? radius[i] : radius);
      let pts = points;
      if (bend) { // rounds the corners with three more points each
        pts = [points[0]];
        for (let i = 1; i + 1 < points.length; i++) { const p = points[i], a = unit(sub(points[i - 1], p)), b = unit(sub(points[i + 1], p)), s = (d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k], A = s(a, bend), B = s(b, bend); pts.push(A, ...[0.33, 0.67].map((w) => [0, 1, 2].map((k) => (1 - w) ** 2 * A[k] + 2 * w * (1 - w) * p[k] + w * w * B[k])), B); }
        pts.push(points[points.length - 1]);
      }
      let a = null, along = 0;
      const rings = pts.map((p, i) => {
        const d = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
        if (!a) a = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const k = a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
        a = unit([a[0] - d[0] * k, a[1] - d[1] * k, a[2] - d[2] * k]);
        const b = cross(d, a), ring = [];
        if (i) along += len(sub(p, pts[i - 1]));
        for (let s = 0; s <= sides; s++) { const w = (s / sides) * Math.PI * 2, n = [0, 1, 2].map((q) => a[q] * Math.cos(w) + b[q] * Math.sin(w)); ring.push(point([0, 1, 2].map((q) => p[q] + n[q] * r(i)), n, t, layer, ((s / sides) * Math.PI * 2 * Math.max(r(i), 0.02)) / T, along / T, null)); }
        return { ring, d, p, i };
      });
      for (let i = 0; i + 1 < rings.length; i++) for (let s = 0; s < sides; s++) { const [A, B] = [rings[i].ring, rings[i + 1].ring]; tri(A[s], A[s + 1], B[s], A[s + 1], B[s + 1], B[s]); }
      if (ends) for (const [e, sign] of [[rings[0], -1], [rings[rings.length - 1], 1]]) {
        if (r(e.i) < 1e-4) continue;
        const n = e.d.map((v) => v * sign), mid = point(e.p, n, t, layer, 0, 0, null), rim = [];
        for (let s = 0; s <= sides; s++) { const k = e.ring[s] * 3, w = (s / sides) * Math.PI * 2; rim.push(copy(k, n, [Math.cos(w) * r(e.i) / T, Math.sin(w) * r(e.i) / T])); }
        for (let s = 0; s < sides; s++) tri(mid, ...(sign < 0 ? [rim[s + 1], rim[s]] : [rim[s], rim[s + 1]]));
      }
      return api;
    },
    /** A body turned around the upright axis: profile [[radius, y], ...] from below. */
    turn(x, z, profile, color, layer = 'paint', { sides = 14 } = {}) {
      const t = tone(color), T = LAYERS[layer], rows = [];
      profile.forEach(([r, y], i) => {
        const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)], n = unit([b[1] - a[1], a[0] - b[0], 0]), row = [];
        for (let s = 0; s <= sides; s++) { const w = (s / sides) * Math.PI * 2; row.push(point([x + Math.sin(w) * r, y, z + Math.cos(w) * r], [Math.sin(w) * n[0], n[1], Math.cos(w) * n[0]], t, layer, ((s / sides) * 6.28 * Math.max(0.03, r)) / T, (y + r) / T, null)); }
        rows.push(row);
      });
      for (let i = 0; i + 1 < rows.length; i++) for (let s = 0; s < sides; s++) tri(rows[i][s], rows[i][s + 1], rows[i + 1][s + 1], rows[i][s], rows[i + 1][s + 1], rows[i + 1][s]);
      return api;
    },
    /** A bent sheet: f(u, v) -> [x, y, z] for u, v in 0..1, front where du × dv points. w, h: size in metres; both: seen from both sides; tint(u, v) -> factor. */
    sheet(nu, nv, f, w, h, color, layer = 'cloth', { light = true, both = false, tint = null, fine = 1 } = {}) {
      const t = tone(color), T = LAYERS[layer], g = [], make = (sign) => {
        const first = pos.length / 3;
        let chart = -1;
        if (own && light && w * h >= CHART) { chart = charts.length; charts.push({ w, h, fine }); }
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
          const at = (a, b) => g[Math.max(0, Math.min(nv, b)) * (nu + 1) + Math.max(0, Math.min(nu, a))], n = unit(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1))));
          point(at(i, j), n.map((v) => v * sign), t, layer, ((i / nu) * w) / T, ((j / nv) * h) / T, chart < 0 ? null : [chart, i / nu, j / nv], tint ? tint(i / nu, j / nv) : 1);
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = first + j * (nu + 1) + i, o = [k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1]; tri(...(sign > 0 ? o : [o[0], o[2], o[1], o[3], o[5], o[4]])); }
      };
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(f(i / nu, j / nv));
      make(1);
      if (both) make(-1);
      return api;
    },
    /** The finished arrays. info: surface and room of every point; luv: number of the chart, s, t. */
    build() {
      const p = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]], whole = []; // at the tip of a round body triangles have no area
      for (let i = 0; i < index.length; i += 3) { const a = p(index[i]); if (len(cross(sub(p(index[i + 1]), a), sub(p(index[i + 2]), a))) > 1e-9) whole.push(index[i], index[i + 1], index[i + 2]); }
      return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), col: Float32Array.from(col), uv: Float32Array.from(uv), info: Uint8Array.from(info), luv: Float32Array.from(luv), index: Uint32Array.from(whole), charts, glow, marks, sway: sway.some(Boolean) ? Float32Array.from(sway) : null };
    },
    get triangles() { return index.length / 3; },
  };
  /** The same place once more with another normal (for lids); k: first number of the point. */
  function copy(k, n, at) {
    pos.push(pos[k], pos[k + 1], pos[k + 2]); nor.push(...N(n)); col.push(col[k], col[k + 1], col[k + 2]); uv.push(...at);
    const p = k / 3;
    info.push(info[p * 2], space); luv.push(-1, 0, 0); sway.push(sway[p]);
    return pos.length / 3 - 1;
  }
  return api;
}

/**
 * Puts all charts side by side into a map `wide` texels wide. per: texels per metre; keep: [w, h], a corner left free
 * at the origin. Returns { width, height, at: [[x, y, w, h], ...] }: the texels of a chart without its border of one.
 */
export function packCharts(charts, { wide = 1024, per = 18, keep = [0, 0] } = {}) {
  const at = new Array(charts.length), order = charts.map((c, i) => ({ i, w: Math.max(2, Math.round(c.w * per * c.fine) + 1), h: Math.max(2, Math.round(c.h * per * c.fine) + 1) }));
  for (const o of order) if (o.h > o.w) { o.turned = true; [o.w, o.h] = [o.h, o.w]; }
  order.sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
  let x = keep[0] ? keep[0] + 2 : 0, y = 0, high = 0, floor = 0;
  for (const o of order) {
    if (o.w + 2 > wide) throw new Error('packCharts: a face is wider than the map');
    if (x + o.w + 2 > wide) { y += high; x = y < keep[1] + 2 && keep[0] ? keep[0] + 2 : 0; high = 0; }
    at[o.i] = [x + 1, y + 1, o.w, o.h, o.turned ? 1 : 0];
    x += o.w + 2;
    high = Math.max(high, o.h + 2);
    floor = Math.max(floor, y + high);
  }
  return { width: wide, height: Math.max(floor, keep[1]), at };
}
/** Texel coordinates (middle of the texel = .5) of a point of a chart. */
export function texelOf([x, y, w, h, turned], s, t) { const [a, b] = turned ? [t, s] : [s, t]; return [x + 0.5 + a * (w - 1), y + 0.5 + b * (h - 1)]; }
