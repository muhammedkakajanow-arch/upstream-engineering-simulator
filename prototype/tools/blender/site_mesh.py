"""Mesh accumulator, vertex-colour bake and compact GLB writer used by build_site.py.

The shape helpers of build_rig.py (box, cyl, beam, rod, sphere, ring) are reused unchanged:
they ask the asset for a bmesh by (node, material). Here the "material" is a colour name of
PAL, or one of the two glass/lamp materials, and every call gets a fresh bmesh, so each
primitive keeps its own colour, shade and plan key until the bake.

bake() then
  * drops faces nobody can see (buried inside another solid, or flat on the ground),
  * computes auto-smooth normals,
  * paints short-range ambient occlusion, ground dust and slight colour variation into
    COLOR_0 (linear RGB; alpha 1, or a tint mask for the crew asset).
write_glb() writes glTF 2.0 with float positions, 8-bit normals (KHR_mesh_quantization,
supported by three.js without a decoder) and 8-bit colours. It is written here and not with
Blender's exporter: the result is byte-identical between runs and a vertex takes 20 bytes
instead of 32.

All coordinates given to the helpers are THREE.JS metres (x east, y up, z south).
"""
import json
import math
import random
import struct

import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

OPAQUE = 'Site_VC'
MATERIALS = {  # name: (linear base colour, metallic, roughness)
    'Site_VC': ((1.0, 1.0, 1.0), 0.1, 0.62),
    'Site_Window': ((0.022, 0.034, 0.043), 0.0, 0.12),
    'Lamp': ((1.0, 0.905, 0.672), 0.0, 0.3),
}

# Materials with a picture and baked shading: name -> metres per picture. They get vertex colours and a
# box-projected TEXCOORD_0. Filled by the scripts that use them (build_jackup.py); empty for the land site.
SURFACES = {}

# sRGB colours. Illustrative, unbranded.
PAL = {
    'white': 0xD8D7CF, 'cream': 0xCFC6AE, 'lgrey': 0xA9ABAA, 'grey': 0x7B7F84, 'dgrey': 0x53575C,
    'dark': 0x35383C, 'black': 0x1E1F21, 'rubber': 0x27282A, 'rim': 0xA2A4A4, 'galv': 0x9CA1A3,
    'steel': 0x868B90, 'yellow': 0xD79C1D, 'orange': 0xCB5F1B, 'red': 0xA02B20, 'dred': 0x7C241C,
    'blue': 0x2E5D8B, 'lblue': 0x7299B4, 'green': 0x2F6B45, 'olive': 0x66705A, 'rust': 0x7B4B31,
    'wood': 0xA3835A, 'dwood': 0x7D6243, 'concrete': 0xA9A498, 'soil': 0x75634A, 'dsoil': 0x5F503B,
    'mud': 0x4E4338, 'gravel': 0x9A9284, 'sack': 0xC9BFA6, 'bag': 0xDAD7CC, 'liner': 0x2A2C30,
    'burnt': 0x322A24, 'fabric': 0xC4C6BD, 'tarp': 0x3F6E77, 'amber': 0xE08A12, 'tail': 0xB01E16,
    'hivis': 0xD6E03A, 'silver': 0xC9CCCB, 'skin': 0xB98262, 'cloth': 0xECECEA, 'hat': 0xF0EFEA,
    'glove': 0xC7A24A, 'boot': 0x2B2623, 'lens': 0x2A3033,
}
SOIL = {'soil', 'dsoil', 'mud', 'burnt'}
TINTABLE = {'cloth'}  # alpha 1 in assets with a tint mask


def lin(h):
    c = np.array([((h >> s) & 255) / 255 for s in (16, 8, 0)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


PAL_LIN = {k: lin(v) for k, v in PAL.items()}
DUST = lin(0xA8987A)


class Prim:
    __slots__ = ('node', 'mat', 'bm', 'key', 'shade', 'dirt', 'smooth', 'xf', 'two', 'skin', 'way')


class SiteAsset:
    """Accumulates primitives. Settings (node, key, shade, dirt, xf) apply to what follows."""

    def __init__(self, ground=True, seed=7):
        self.prims = []
        self.node = 'static'
        self.key = None
        self.shade = 1.0
        self.dirt = 1.0
        self.smooth = None
        self.xf = None
        self.ground = ground
        self.hole = None  # (x0, z0, x1, z1): opening in the ground plane (lined pit)
        self.rnd = random.Random(seed)
        self.boxes = {}  # plan key -> list of AABBs, filled by bake()
        self.tris = {}
        self.key_tris = {}

    # build_rig helpers call this once per primitive
    def bm(self, node, mat):
        if mat not in PAL and mat not in MATERIALS:
            raise KeyError(mat)
        p = Prim()
        p.node = self.node if node == 'static' else node
        p.mat, p.key, p.shade, p.dirt, p.smooth, p.xf = mat, self.key, self.shade, self.dirt, self.smooth, self.xf
        p.two = False
        p.skin = None  # a SURFACES material for a painted part; None: OPAQUE
        p.way = None  # middle line and radius of a pipe
        p.bm = bmesh.new()
        self.prims.append(p)
        return p.bm

    def vary(self, amount=0.05):
        """New random brightness for the following primitives."""
        self.shade = 1.0 + self.rnd.uniform(-amount, amount)

    def at(self, x=0.0, z=0.0, yaw=0.0, y=0.0):
        """Local frame for the following primitives; yaw in radians about +Y. at() resets."""
        if x == z == yaw == y == 0:
            self.xf = None
        else:
            self.xf = (x, y, z, math.cos(yaw), math.sin(yaw))

    def point(self, p):
        """Local -> world for the current frame."""
        if self.xf is None:
            return tuple(p)
        x, y, z, c, s = self.xf
        return (x + c * p[0] + s * p[2], y + p[1], z - s * p[0] + c * p[2])


# ------------------------------------------------------------ extra primitives
def B(p):
    """three.js -> Blender."""
    return Vector((p[0], -p[2], p[1]))


def _solid(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def loft(a, col, rings, caps=True, closed=True, node='static', orient=None):
    """Skin a list of rings (equal-length lists of three.js points).

    closed rings with caps give a solid (caps='start' leaves the last ring open); for open sheets pass orient=(x, y, z), the side
    that must be visible.
    """
    bm = a.bm(node, col)
    vs = [[bm.verts.new(B(p)) for p in r] for r in rings]
    n = len(rings[0])
    m = n if closed else n - 1
    for r0, r1 in zip(vs, vs[1:]):
        for i in range(m):
            j = (i + 1) % n
            q = [r0[i], r0[j], r1[j], r1[i]]
            uniq = []
            for v in q:
                if all((v.co - u.co).length > 1e-6 for u in uniq):
                    uniq.append(v)
            if len(uniq) >= 3:
                bm.faces.new(uniq)
    if caps and closed:
        for r in ((vs[0],) if caps == 'start' else (vs[0], vs[-1])):
            if (r[0].co - r[n // 2].co).length > 1e-6:
                bm.faces.new(r)
    if orient is None:
        _solid(bm)
    else:
        o = B(orient)
        tot = Vector()
        for f in bm.faces:
            f.normal_update()
            tot += f.normal * f.calc_area()
        if tot.dot(o) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    return bm


def prism(a, col, poly, axis, lo, hi, node='static', inset=0.0, edge=0.0):
    """Extrude a 2D polygon. axis 'z': poly = (x, y); 'x': (z, y); 'y': (x, z).

    With inset/edge the two end faces are pulled in by 'inset' over the last 'edge' metres,
    which gives chamfered side edges (cabs, bonnets, bus bodies).
    """
    def pt(u, v, w):
        return {'z': (u, v, w), 'x': (w, v, u), 'y': (u, w, v)}[axis]
    if inset > 0:
        cu = [p[0] for p in poly]
        cv = [p[1] for p in poly]
        mu, mv = (min(cu) + max(cu)) / 2, (min(cv) + max(cv)) / 2
        ku = 1 - 2 * inset / (max(cu) - min(cu))
        kv = 1 - 2 * inset / (max(cv) - min(cv))
        small = [(mu + (u - mu) * ku, mv + (v - mv) * kv) for u, v in poly]
        rings = [[pt(u, v, lo) for u, v in small], [pt(u, v, lo + edge) for u, v in poly],
                 [pt(u, v, hi - edge) for u, v in poly], [pt(u, v, hi) for u, v in small]]
    else:
        rings = [[pt(u, v, lo) for u, v in poly], [pt(u, v, hi) for u, v in poly]]
    return loft(a, col, rings, node=node)


def quad(a, col, pts, out, off=0.01, node='static'):
    """Single flat polygon raised 'off' along its normal; 'out' = side it is seen from.

    Cheap surface detail: door seams, stripes, grilles, window panes.
    """
    P = [B(p) for p in pts]
    n = (P[1] - P[0]).cross(P[2] - P[0]).normalized()
    if n.dot(B(out)) < 0:
        P.reverse()
        n = -n
    bm = a.bm(node, col)
    bm.faces.new([bm.verts.new(p + n * off) for p in P])


def line(a, col, p, q, w, out, off=0.01, node='static'):
    """Flat strip of width w from p to q lying on a surface whose normal is 'out'."""
    P, Q, O = Vector(p), Vector(q), Vector(out).normalized()
    s = (Q - P).cross(O).normalized() * (w / 2)
    quad(a, col, [tuple(P - s), tuple(Q - s), tuple(Q + s), tuple(P + s)], out, off, node)


def _frame(d):
    d = d.normalized()
    u = Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))
    x = u.cross(d).normalized()
    return x, d.cross(x)


def lathe(a, col, c, axis, prof, seg=12, caps=True, node='static', phase=0.0):
    """Revolve prof = [(radius, distance along axis), ...] about 'axis' through c."""
    C, d = Vector(c), Vector(axis).normalized()
    x, y = _frame(d)
    rings = []
    for r, t in prof:
        rings.append([tuple(C + d * t + (x * math.cos(phase + 2 * math.pi * k / seg) + y * math.sin(phase + 2 * math.pi * k / seg)) * max(r, 1e-5))
                      for k in range(seg)])
    return loft(a, col, rings, caps=caps, node=node)


def tube(a, col, pts, r, seg=10, bend=None, n=3, caps=True, node='static'):
    """Pipe along pts with swept bends of radius 'bend' (default 3 r) at the inner points."""
    P = [Vector(p) for p in pts]
    path = [P[0]]
    for i in range(1, len(P) - 1):
        a0, a1 = P[i - 1] - P[i], P[i + 1] - P[i]
        d0, d1 = a0.normalized(), a1.normalized()
        ang = math.acos(max(-1, min(1, d0.dot(d1))))
        if ang > math.radians(176):
            path.append(P[i])
            continue
        R = 3 * r if bend is None else bend
        t = min(R / math.tan(ang / 2), a0.length * 0.48, a1.length * 0.48)
        s, e = P[i] + d0 * t, P[i] + d1 * t
        for k in range(n + 1):  # quadratic Bezier is close enough to an arc
            u = k / n
            path.append(s * (1 - u) ** 2 + P[i] * 2 * u * (1 - u) + e * u ** 2)
    path.append(P[-1])
    path = [p for i, p in enumerate(path) if i == 0 or (p - path[i - 1]).length > 1e-5]
    d = (path[1] - path[0]).normalized()
    x, y = _frame(d)
    rings = []
    for i, p in enumerate(path):
        d0 = (path[i] - path[i - 1]).normalized() if i else (path[1] - path[0]).normalized()
        d1 = (path[i + 1] - path[i]).normalized() if i < len(path) - 1 else d0
        m = (d0 + d1).normalized()
        q = d.rotation_difference(m)
        x, y, d = q @ x, q @ y, m
        rings.append([tuple(p + (x * math.cos(2 * math.pi * k / seg) + y * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)])
    made = loft(a, col, rings, caps=caps, node=node)
    a.prims[-1].way = (np.array([tuple(p) for p in path]), r)
    return made


def pipe_place(way, xf, pos, nrm):
    """Where points on a pipe lie: the nearest points of its middle line, and texture coordinates in metres.

    The texture runs along the pipe and round it to both sides from one line: mirrored, so that no vertex is needed
    twice. Box projection would change its direction inside the long faces of a round pipe and draw the picture out
    into streaks that look like grain of wood. NaN on the ends, which are flat.
    """
    path, r = way
    if xf is not None:
        x, y, z, c, s = xf
        path = np.stack([x + c * path[:, 0] + s * path[:, 2], y + path[:, 1], z - s * path[:, 0] + c * path[:, 2]], 1)
    seg = path[1:] - path[:-1]
    size = np.linalg.norm(seg, axis=1)
    d = seg / size[:, None]
    refs, ref = [], np.array(_frame(Vector(d[0]))[0])
    for k in range(len(d)):  # carried along the bends
        ref = ref - d[k] * (ref @ d[k])
        ref = ref / np.linalg.norm(ref)
        refs.append(ref)
    refs, start = np.array(refs), np.concatenate([[0.0], np.cumsum(size)])
    rel = pos[:, None] - path[None, :-1]
    t = np.clip((rel * d).sum(2), 0, size)
    off = rel - t[..., None] * d
    k = np.linalg.norm(off, axis=2).argmin(1)
    i = np.arange(len(pos))
    o, dk, rk = off[i, k], d[k], refs[k]
    uv = np.stack([start[k] + t[i, k], r * np.abs(np.arctan2((np.cross(dk, rk) * o).sum(1), (rk * o).sum(1)))], 1)
    uv[np.abs((nrm * dk).sum(1)) > 0.8] = np.nan
    return pos - o, uv


def slab(a, col, x0, x1, z0, z1, y0, y1, step=1.0, node='static'):
    """Floor slab whose top is a grid, so that contact shading and stains stay local."""
    nx, nz = max(1, round((x1 - x0) / step)), max(1, round((z1 - z0) / step))
    bm = a.bm(node, col)
    g = [[bm.verts.new(B((x0 + (x1 - x0) * i / nx, y1, z0 + (z1 - z0) * j / nz))) for i in range(nx + 1)] for j in range(nz + 1)]
    for j in range(nz):
        for i in range(nx):
            bm.faces.new([g[j][i], g[j + 1][i], g[j + 1][i + 1], g[j][i + 1]])
    lo = [bm.verts.new(B(p)) for p in ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1))]
    edge = [g[0][::1], [r[-1] for r in g], g[-1][::-1], [r[0] for r in g][::-1]]
    for k in range(4):
        a0, a1 = lo[k], lo[(k + 1) % 4]
        bm.faces.new([a0] + edge[k] + [a1])
    for f in bm.faces:
        f.normal_update()
    c = B(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces if f.normal.dot(f.calc_center_median() - c) < 0])


def cord(a, col, pts, w=0.012, node='static'):
    """Thin rope or cable: triangular tube, 6 triangles per segment."""
    return tube(a, col, pts, w, seg=3, bend=0.0, n=1, caps=False, node=node)


def sag(p, q, drop, n=6):
    """Points of a slack line between p and q."""
    P, Q = Vector(p), Vector(q)
    return [tuple(P.lerp(Q, i / n) - Vector((0, 4 * drop * (i / n) * (1 - i / n), 0))) for i in range(n + 1)]


# ------------------------------------------------------------------- bake
def _rays(n, hemi):
    """n fixed directions: cosine-weighted about +Z, or uniform on the sphere."""
    out = []
    for i in range(n):
        phi = i * 2.399963
        if hemi:
            r = math.sqrt((i + 0.5) / n)
            out.append((r * math.cos(phi), r * math.sin(phi), math.sqrt(1 - r * r)))
        else:
            z = 1 - 2 * (i + 0.5) / n
            r = math.sqrt(1 - z * z)
            out.append((r * math.cos(phi), r * math.sin(phi), z))
    return np.array(out)


def _noise(p, f=0.9):
    x, y, z = p[0] * f, p[1] * f, p[2] * f
    return 0.5 + 0.25 * (math.sin(1.7 * x + 2.3 * z + 0.6) + math.sin(3.1 * y - 1.3 * x + 1.9 * z)) \
        * (0.6 + 0.4 * math.sin(4.7 * z + 3.9 * x))


def bake(a, ao_dist=1.6, ao_strength=0.85, dust=0.3, dust_h=0.3, top_dust=0.09, rays=32, ground_ao=0.45,
         mask=False, cull=True):
    """Resolve the primitives to {(node, material): arrays}. See the module docstring."""
    V, T, TN, CN, PR = [], [], [], [], []  # verts, tris, tri normals, corner normals, prim of tri
    base = 0
    for pi, p in enumerate(a.prims):
        bm = p.bm
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bm.verts.index_update()
        co = np.array([v.co[:] for v in bm.verts]).reshape(-1, 3)
        co = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)  # -> three.js
        tri = np.array([[v.index for v in f.verts] for f in bm.faces], int).reshape(-1, 3)
        smooth = np.array([f.smooth for f in bm.faces], bool)
        bm.free()
        if p.xf is not None:
            x, y, z, c, s = p.xf
            co = np.stack([x + c * co[:, 0] + s * co[:, 2], y + co[:, 1], z - s * co[:, 0] + c * co[:, 2]], 1)
        e = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]])
        area = np.linalg.norm(e, axis=1)
        ok = area > 1e-10
        tri, e, area, smooth = tri[ok], e[ok], area[ok], smooth[ok]
        if not len(tri):
            continue
        n = e / area[:, None]
        # auto smooth: 40 deg, or 62 deg between faces the helper marked smooth (few-sided pipes)
        by_v = [[] for _ in range(len(co))]
        for ti, t in enumerate(tri):
            for v in t:
                by_v[v].append(ti)
        cn = np.empty((len(tri), 3, 3))
        c40, c62 = math.cos(math.radians(40)), math.cos(math.radians(62))
        if p.smooth is not None:
            c40 = math.cos(math.radians(p.smooth))
        for ti, t in enumerate(tri):
            for k, v in enumerate(t):
                fs = by_v[v]
                d = n[fs] @ n[ti]
                lim = np.where(smooth[fs] & smooth[ti], min(c62, c40), c40)
                sel = d > lim - 1e-6
                w = (e[fs] * sel[:, None]).sum(0)
                cn[ti, k] = w / max(np.linalg.norm(w), 1e-12)
        V.append(co)
        T.append(tri + base)
        TN.append(n)
        CN.append(cn)
        PR.append(np.full(len(tri), pi))
        base += len(co)
        if p.key:
            a.boxes.setdefault(p.key, []).append((co.min(0), co.max(0)))
    V, T, TN, CN, PR = map(np.concatenate, (V, T, TN, CN, PR))
    a.prims_info = [(p.node, p.mat) for p in a.prims]

    occ_v, occ_t = V, T
    solid_tree = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in t) for t in T])
    if a.ground:
        R = 400.0
        strips = [(-R, -R, R, R)]
        if a.hole:
            x0, z0, x1, z1 = a.hole
            strips = [(-R, -R, R, z0), (-R, z1, R, R), (-R, z0, x0, z1), (x1, z0, R, z1)]
        for x0, z0, x1, z1 in strips:
            g = np.array([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], float)
            occ_t = np.concatenate([occ_t, np.array([[0, 2, 1], [0, 3, 2]]) + len(occ_v)])
            occ_v = np.concatenate([occ_v, g])
    tree = BVHTree.FromPolygons([tuple(v) for v in occ_v], [tuple(int(i) for i in t) for t in occ_t])

    # --- faces nobody can see
    keep = np.ones(len(T), bool)
    if cull:
        dirs = [Vector(d) for d in _rays(14, False)]
        bary = np.array([[1, 1, 1], [8, 1, 1], [1, 8, 1], [1, 1, 8], [5, 5, 1], [1, 5, 5], [5, 1, 5]], float)
        bary /= bary.sum(1)[:, None]
        for ti in range(len(T)):
            pts = V[T[ti]]
            if a.ground and TN[ti][1] < -0.95 and pts[:, 1].max() < 0.04:
                keep[ti] = False
                continue
            nn = TN[ti]
            buried = True
            for b in bary:
                o = Vector(b @ pts + nn * 0.003)
                for d in dirs:
                    hit = solid_tree.ray_cast(o, d)
                    if hit[0] is None or hit[1].dot(d) < 0:
                        buried = False
                        break
                if not buried:
                    break
            keep[ti] = not buried
    T, TN, CN, PR = T[keep], TN[keep], CN[keep], PR[keep]

    # --- corner attributes, then dedupe
    P = V[T].reshape(-1, 3)
    N = CN.reshape(-1, 3)
    cen = np.repeat(V[T].mean(1), 3, axis=0)
    prim = np.repeat(PR, 3)
    q = np.concatenate([np.round(P * 2e4), np.round(N * 50), prim[:, None]], 1).astype(np.int64)
    _, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    pull = np.zeros((len(first), 3))
    np.add.at(pull, inv, cen - P)
    # short faces must not be pulled past their own centre
    dist = np.full(len(first), 1e9)
    np.minimum.at(dist, inv, np.linalg.norm(cen - P, axis=1))
    P, N, prim = P[first], N[first], prim[first]
    # stay on the face: on a convex edge the raw direction would lead into the solid
    pull -= N * (pull * N).sum(1)[:, None]
    pull /= np.maximum(np.linalg.norm(pull, axis=1), 1e-9)[:, None]

    hemi = _rays(rays, True)
    n_solid = len(occ_t) - (0 if not a.ground else 2 * (4 if a.hole else 1))
    UV, middle = np.full((len(first), 2), np.nan), P.copy()
    for pi, pr in enumerate(a.prims):
        own = np.nonzero(prim == pi)[0] if pr.way is not None else ()
        if len(own):
            middle[own], UV[own] = pipe_place(pr.way, pr.xf, P[own], N[own])
    col = np.ones((len(first), 4))
    for i in range(len(first)):
        pr = a.prims[prim[i]]
        if pr.mat in MATERIALS and pr.mat not in SURFACES:
            continue
        n = N[i]
        x, y = _frame(Vector(n))
        D = hemi @ np.stack([np.array(x), np.array(y), n], 0)
        # A corner hidden inside another part (a wall end behind its corner post) must not
        # darken the whole face: walk towards the face centre until the point is in the open.
        for step in (min(0.03, dist[i] * 0.4), min(0.12, dist[i] * 0.5), min(0.3, dist[i] * 0.6), dist[i] * 0.8):
            o = P[i] + n * 0.012 + pull[i] * step
            if a.ground and -0.1 < o[1] < 0.03:
                o[1] = 0.03  # skirts dipping into the ground are lit like the ground line
            occ, inside = 0.0, 0
            O = Vector(o)
            for d in D:
                dv = Vector(d)
                hit = tree.ray_cast(O, dv, ao_dist)
                if hit[0] is None:
                    continue
                if hit[1].dot(dv) > 0:
                    inside += 1
                w = (1 - hit[3] / ao_dist) ** 0.7
                occ += w if hit[2] < n_solid else w * ground_ao  # open ground also bounces light
            if inside < rays * 0.3:
                break
        else:
            occ = min(occ, rays * 0.45)
        ao = 1 - ao_strength * occ / rays
        c = (np.ones(3) if pr.mat in SURFACES else PAL_LIN[pr.mat]) * pr.shade
        if pr.dirt > 0 and pr.mat not in SOIL:
            # dust on a pipe changes along it, not from side to side: its long faces would show that as grain of wood
            nz = _noise(middle[i])
            k = dust * math.exp(-max(P[i][1], 0) / dust_h) * (0.5 + nz)
            if pr.way is not None:
                k = max(k, top_dust * (0.4 + 1.2 * nz) * min(1.0, max(0.0, n[1])))
            elif n[1] > 0.5:
                k = max(k, top_dust * (0.4 + 1.2 * nz))
            k = min(k * pr.dirt, 0.6)
            c = c * (1 - k) + DUST * k
            c = c * (0.93 + 0.14 * nz)
        if pr.mat in SOIL:  # loose earth: strong small-scale variation instead of dust
            c = c * (0.84 + 0.32 * _noise(P[i], 2.7)) * (0.92 + 0.16 * _noise(P[i], 0.31))
        elif pr.mat == 'concrete':
            c = c * (0.86 + 0.22 * _noise(P[i], 1.9))
        col[i, :3] = np.clip(c * max(ao, 0.18), 0, 1)
        if mask:
            col[i, 3] = 1.0 if pr.mat in TINTABLE else 0.0

    out = {}
    tri_new = inv.reshape(-1, 3)
    prim_of_tri = PR
    info = a.prims_info
    mats = [(info[p][0], info[p][1] if info[p][1] in MATERIALS else a.prims[p].skin or OPAQUE) for p in range(len(info))]
    for key in sorted(set(mats[p] for p in set(prim_of_tri.tolist()))):
        sel = np.array([mats[p] == key for p in prim_of_tri])
        t = tri_new[sel]
        used, idx = np.unique(t, return_inverse=True)
        # merge corners that are equal except for their primitive
        full = np.concatenate([np.round(P[used] * 2e4), np.round(N[used] * 127), np.round(col[used] * 255)], 1).astype(np.int64)
        _, f2, inv2 = np.unique(full, axis=0, return_index=True, return_inverse=True)
        tri = inv2.reshape(-1)[idx.reshape(-1)].reshape(-1, 3)
        # order vertices by first use (better vertex-cache behaviour, stable output)
        order = np.full(len(f2), -1)
        nxt = 0
        flat = tri.reshape(-1)
        for v in flat:
            if order[v] < 0:
                order[v] = nxt
                nxt += 1
        src = np.empty(len(f2), int)
        src[order] = f2
        out[key] = {'pos': P[used][src], 'nrm': N[used][src], 'col': col[used][src], 'uv': UV[used][src], 'idx': order[flat]}
        a.tris[key] = len(tri)
    for p in prim_of_tri:
        k = a.prims[p].key or a.prims[p].node
        a.key_tris[k] = a.key_tris.get(k, 0) + 1
    return out


# -------------------------------------------------------------------- glTF
def write_glb(path, meshes, pivots=None, extras=None):
    """meshes: {(node, material): arrays}. Node name '<node>__<material>', or the bare node
    name when listed in pivots = {node: (x, y, z)} (geometry is then written relative to it).
    """
    pivots = pivots or {}
    blob = bytearray()
    views, accs, gm, nodes = [], [], [], []
    mat_names = [m for m in MATERIALS if any(k[1] == m for k in meshes)]

    def view(data, target, stride=None):
        while len(blob) % 4:
            blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), 'target': target}
        if stride:
            v['byteStride'] = stride
        blob.extend(data)
        views.append(v)
        return len(views) - 1

    for (node, mat), m in meshes.items():
        piv = np.array(pivots.get(node, (0, 0, 0)), float)
        pos = (m['pos'] - piv).astype('<f4')
        nrm = np.zeros((len(pos), 4), 'i1')
        nrm[:, :3] = np.clip(np.round(m['nrm'] * 127), -127, 127)
        n = len(pos)
        attrs = {}
        accs.append({'bufferView': view(pos.tobytes(), 34962), 'componentType': 5126, 'count': n, 'type': 'VEC3',
                     'min': [float(v) for v in pos.min(0)], 'max': [float(v) for v in pos.max(0)]})
        attrs['POSITION'] = len(accs) - 1
        accs.append({'bufferView': view(nrm.tobytes(), 34962, 4), 'componentType': 5120, 'normalized': True,
                     'count': n, 'type': 'VEC3'})
        attrs['NORMAL'] = len(accs) - 1
        if mat in SURFACES:  # box projection, as in build_rig.uv_project
            ax = np.abs(m['nrm']).argmax(1)
            p = m['pos'] / SURFACES[mat]
            uv = np.where((ax == 1)[:, None], p[:, [0, 2]], np.where((ax == 0)[:, None], p[:, [2, 1]], p[:, [0, 1]]))
            uv = np.where(np.isnan(m['uv']), uv, m['uv'] / SURFACES[mat]).astype('<f4')  # pipes: pipe_place()
            accs.append({'bufferView': view(uv.tobytes(), 34962), 'componentType': 5126, 'count': n, 'type': 'VEC2'})
            attrs['TEXCOORD_0'] = len(accs) - 1
        if mat == OPAQUE or mat in SURFACES:
            c = np.round(m['col'] * 255).astype('u1')
            accs.append({'bufferView': view(c.tobytes(), 34962), 'componentType': 5121, 'normalized': True,
                         'count': n, 'type': 'VEC4'})
            attrs['COLOR_0'] = len(accs) - 1
        big = n > 65535
        idx = m['idx'].astype('<u4' if big else '<u2')
        accs.append({'bufferView': view(idx.tobytes(), 34963), 'componentType': 5125 if big else 5123,
                     'count': len(idx), 'type': 'SCALAR'})
        name = node if node in pivots else f'{node}__{mat}'
        gm.append({'name': name, 'primitives': [{'attributes': attrs, 'indices': len(accs) - 1,
                                                 'material': mat_names.index(mat)}]})
        nd = {'name': name, 'mesh': len(gm) - 1}
        if node in pivots and np.any(piv):
            nd['translation'] = [float(v) for v in piv]
        nodes.append(nd)
    while len(blob) % 4:
        blob.append(0)
    doc = {
        'asset': {'version': '2.0', 'generator': 'Upstream Engineering Simulator build_site.py',
                  'extras': extras or {}},
        'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
        'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': gm,
        'materials': [{'name': m, 'pbrMetallicRoughness': {'baseColorFactor': [*MATERIALS[m][0], 1.0],
                                                           'metallicFactor': MATERIALS[m][1],
                                                           'roughnessFactor': MATERIALS[m][2]}} for m in mat_names],
        'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
    }
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
        fh.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        fh.write(struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    return sum(len(m['idx']) // 3 for m in meshes.values())
