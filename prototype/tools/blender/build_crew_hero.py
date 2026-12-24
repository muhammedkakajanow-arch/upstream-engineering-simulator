"""Close-up figure of a rig worker (ROADMAP 1f.2): crew_hero.glb.

Run with Blender's Python (bpy 4.x/5.x) plus scikit-image (build time only), headless:

    python -I tools/blender/build_crew_hero.py [output_dir]   # default public/assets3d/models

Same five parts and pivots as crew.glb (build_site.py), so the same instanced animation drives it;
arms and legs also bend at the elbow and the knee in the vertex shader (src/scene/crew.js). Shapes are
blended distance fields (body, folded cloth, gloves, boots) and lofts (helmet, straps), generated here;
no third-party geometry, no real person. ILLUSTRATIVE (Class C).
"""
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
OUT = os.path.abspath(_args[0]) if _args else os.path.normpath(os.path.join(HERE, '../../public/assets3d/models'))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
from skimage.measure import marching_cubes  # noqa: E402

from site_mesh import OPAQUE, PAL_LIN, lin, write_glb  # noqa: E402

PI = math.pi
SHOULDER, HIP = (0.2, 1.42, 0.0), (0.088, 0.93, 0.0)
PIVOTS = {'crew_torso': (0.0, 0.95, 0.0)}
C = {k: PAL_LIN[k] for k in ('cloth', 'skin', 'hat', 'hivis', 'silver', 'glove', 'boot', 'black', 'dark')}
C['sole'] = lin(0x15130F)
C['strap'] = lin(0xD9A514)
C['web'] = lin(0x1D1F22)
C['lens'] = lin(0x1B222A)
C['muff'] = lin(0xC23A1B)


# ------------------------------------------------------------ distance fields
def length(v):
    return np.sqrt((v * v).sum(-1))


def ellipsoid(p, c, r):
    q = (p - np.array(c)) / np.array(r)
    k = length(q)
    return (k - 1) * min(r)


def capsule(p, a, b, ra, rb=None):
    a, b = np.array(a, float), np.array(b, float)
    rb = ra if rb is None else rb
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return length(p - (a + t[..., None] * ab)) - (ra + (rb - ra) * t)


def slab(p, c, half, r):
    q = np.abs(p - np.array(c)) - (np.array(half) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r


def union(ds, k=0.03):
    d = ds[0]
    for e in ds[1:]:
        h = np.clip(0.5 + 0.5 * (e - d) / k, 0, 1)
        d = e * (1 - h) + d * h - k * h * (1 - h)
        d = d if k else np.minimum(d, e)
    return d


def wave(p, f, seed):
    """Smooth pseudo-noise from a few turned sine waves; the same for every run."""
    rng = np.random.RandomState(seed)
    out = 0
    for _ in range(5):
        d = rng.normal(size=3)
        d /= np.linalg.norm(d)
        out = out + np.sin((p @ d) * f * rng.uniform(0.7, 1.4) + rng.uniform(0, 6.28))
    return out / 5


def folds(p, y, width, depth, seed, tilt=18.0):
    """Sharp-crested folds around the height y, as cloth throws them where a body bends."""
    w = np.exp(-(((p[..., 1] - y) / width) ** 2))
    s = np.sin(p[..., 1] * 58 + tilt * p[..., 0] + 5 * wave(p, 14, seed) + 3)
    return -depth * w * (1 - np.abs(s)) ** 1.25


def solid(fn, lo, hi, step):
    n = [int(math.ceil((b - a) / step)) + 1 for a, b in zip(lo, hi)]
    g = np.stack(np.meshgrid(*[a + step * np.arange(k) for a, k in zip(lo, n)], indexing='ij'), -1)
    v, f, _, _ = marching_cubes(fn(g), 0.0, spacing=(step,) * 3)
    return v + np.array(lo), f


# ---------------------------------------------------------------------- mesh
PARTS = []  # (node, verts, faces, colour per face)


def reduce(v, f, target, cuts=()):
    """Decimates to about `target` triangles, then cuts the mesh along level planes (crisp colours)."""
    me = bpy.data.meshes.new('m')
    me.from_pydata([tuple(p) for p in v], [], [tuple(int(i) for i in t) for t in f])
    ob = bpy.data.objects.new('m', me)
    bpy.context.collection.objects.link(ob)
    mod = ob.modifiers.new('d', 'DECIMATE')
    mod.ratio = min(1.0, target / len(f))
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    bm.from_mesh(ob.evaluated_get(dg).to_mesh())
    for y in cuts:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, y, 0), plane_no=(0, 1, 0))
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.verts.ensure_lookup_table()
    V = np.array([p.co[:] for p in bm.verts])
    F = np.array([[q.index for q in x.verts] for x in bm.faces])
    bm.free()
    bpy.data.objects.remove(ob)
    return V, F


def add(node, v, f, colour):
    """colour: name, or function(centres) -> list of names."""
    c = v[f].mean(1)
    names = colour(c) if callable(colour) else [colour] * len(f)
    PARTS.append((node, v, f, names))


def bands(levels, base='cloth'):
    """Reflective tape: levels = [(y0, y1, name)], later entries win."""
    def pick(c):
        out = np.array([base] * len(c), dtype=object)
        for y0, y1, name in levels:
            out[(c[:, 1] > y0) & (c[:, 1] < y1)] = name
        return list(out)
    return pick


def loft(node, rings, colour, caps=True, out=True):
    n = len(rings[0])
    v = [p for r in rings for p in r]
    f = []
    for a in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            f += [(a * n + i, a * n + j, (a + 1) * n + j), (a * n + i, (a + 1) * n + j, (a + 1) * n + i)]
    if caps:
        for a in (0, len(rings) - 1):
            v.append(tuple(np.mean(rings[a], 0)))
            for i in range(n):
                f.append((a * n + i, a * n + (i + 1) % n, len(v) - 1))
    v, f = np.array(v, float), np.array(f)
    if caps:
        bm = bmesh.new()
        vs = [bm.verts.new(p) for p in v]
        for t in f:
            try:
                bm.faces.new([vs[i] for i in t])
            except ValueError:
                pass
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.verts.index_update()
        f = np.array([[q.index for q in x.verts] for x in bm.faces])
        bm.free()
    add(node, v, f, colour)


def oval(y, rx, rz, cx=0.0, cz=0.0, n=28, front=0.0, drop=0.0):
    out = []
    for i in range(n):
        t = 2 * PI * i / n
        s = max(0.0, math.sin(t)) ** 2
        out.append((cx + rx * math.cos(t), y - drop * s, cz + rz * math.sin(t) + front * s))
    return out


def ribbon(node, fn, path, side, colour, w=0.042, off=0.005, steps=14):
    """Strap laid on a distance field: path = [(x, y)], seen from the front (side 1) or back (-1)."""
    path = np.array(path, float)
    t = np.linspace(0, len(path) - 1, steps)
    xy = np.stack([np.interp(t, range(len(path)), path[:, k]) for k in (0, 1)], 1)
    tan = np.gradient(xy, axis=0)
    tan /= np.linalg.norm(tan, axis=1)[:, None]
    nor = np.stack([-tan[:, 1], tan[:, 0]], 1)
    rings = []
    for p, q in zip(xy, nor):
        row = []
        for s in (-1, 0, 1):
            x, y = p + q * s * w / 2
            z = side * 0.3
            for _ in range(60):
                d = float(fn(np.array([[x, y, z]]))[0])
                if d < 0.0008:
                    break
                z -= side * d * 0.7
            row.append((x, y, z))
        top = [(x, y, z + side * off) for x, y, z in row]
        rings.append(top + [(x, y, z - side * 0.01) for x, y, z in row[::-1]])
    loft(node, rings, colour)


def girdle(node, fn, y0, y1, colour, off=0.007, n=30):
    """Belt: a closed band laid on a distance field, found by marching towards the axis."""
    def ring(y, o):
        out = []
        for i in range(n):
            a = 2 * PI * i / n
            r = 0.3
            for _ in range(60):
                d = float(fn(np.array([[r * math.cos(a), y, r * math.sin(a)]]))[0])
                if d < 0.0008:
                    break
                r -= d * 0.7
            out.append(((r + o) * math.cos(a), y, (r + o) * math.sin(a)))
        return out
    loft(node, [ring(y0, -0.01), ring(y0, off), ring(y1, off), ring(y1, -0.01)], colour, caps=False)


# ---------------------------------------------------------------- the worker
def torso():
    node = 'crew_torso'

    def body(p):
        q = p.copy()
        q[..., 0] = np.abs(q[..., 0])  # both sides alike before the folds
        d = union([
            ellipsoid(q, (0, 0.94, -0.012), (0.168, 0.12, 0.125)), ellipsoid(q, (0.075, 0.93, -0.055), (0.085, 0.09, 0.08)),
            ellipsoid(q, (0, 1.1, 0.0), (0.152, 0.17, 0.112)), ellipsoid(q, (0, 1.28, 0.006), (0.176, 0.175, 0.122)),
            ellipsoid(q, (0.075, 1.33, 0.05), (0.09, 0.075, 0.072)), ellipsoid(q, (0.09, 1.32, -0.055), (0.095, 0.12, 0.07)),
            capsule(q, (0, 1.425, -0.012), (0.158, 1.425, -0.012), 0.058, 0.062), capsule(q, (0, 1.44, -0.012), (0, 1.525, 0.0), 0.075, 0.066)], 0.055)
        return d + folds(p, 1.03, 0.07, 0.009, 3) + folds(p, 1.2, 0.1, 0.0045, 5, 30) + folds(p, 0.9, 0.06, 0.006, 9, -26) + 0.0022 * wave(p, 42, 4)

    v, f = solid(body, (-0.27, 0.82, -0.19), (0.27, 1.545, 0.2), 0.008)
    tape = [(y + a, y + b, n) for y in (1.13, 1.27) for a, b, n in ((-0.034, 0.034, 'hivis'), (-0.019, 0.019, 'silver'))]
    v, f = reduce(v, f, 2100, [y for a, b, _ in tape for y in (a, b)])
    add(node, v, f, bands(tape))
    # harness: shoulder straps crossing on the back, chest strap, belt with a D-ring
    for s in (-1, 1):
        ribbon(node, body, [(s * 0.085, 0.98), (s * 0.088, 1.2), (s * 0.092, 1.36), (s * 0.096, 1.455)], 1, 'web')
        ribbon(node, body, [(s * 0.096, 1.46), (s * 0.07, 1.38), (0, 1.25), (-s * 0.075, 1.1), (-s * 0.1, 0.98)], -1, 'web', steps=18)
        loft(node, [[(s * 0.096 + dx, 1.455 + 0.052 * math.sin(a), -0.012 + 0.074 * math.cos(a)) for dx in (-0.021, 0.021)] +
                    [(s * 0.096 + dx, 1.445 + 0.045 * math.sin(a), -0.012 + 0.06 * math.cos(a)) for dx in (0.021, -0.021)] for a in np.linspace(-0.15, PI + 0.15, 9)], 'web')
    ribbon(node, body, [(-0.1, 1.33), (0, 1.325), (0.1, 1.33)], 1, 'strap', 0.03, 0.0045, 7)
    girdle(node, body, 0.977, 1.023, 'web')
    loft(node, [[(0.03 * math.cos(a) * r, 1.29 + 0.036 * math.sin(a) * r, -0.148 + dz) for a in np.linspace(0, 2 * PI, 12, endpoint=False)] for r, dz in ((1.0, 0.0), (1.0, -0.006), (0.7, -0.006), (0.7, 0.0))], 'silver')
    # front opening of the coverall, pocket flaps, radio
    ribbon(node, body, [(0.006, 0.95), (0.006, 1.2), (0.004, 1.46)], 1, lambda c: ['dark'] * len(c), 0.012, 0.0035, 12)
    for s in (-1, 1):
        ribbon(node, body, [(s * 0.055, 1.362), (s * 0.135, 1.362)], 1, 'cloth', 0.04, 0.008, 5)
    loft(node, [[(-0.182 + x, y, 0.02 + z) for x, z in ((-0.018, -0.03), (0.018, -0.03), (0.018, 0.03), (-0.018, 0.03))] for y in (0.95, 1.06)], 'black')
    loft(node, [oval(y, 0.005, 0.005, -0.185, 0.0, 6) for y in (1.05, 1.17)], 'black')

    def head(p):
        q = p.copy()
        q[..., 0] = np.abs(q[..., 0])
        return union([
            ellipsoid(q, (0, 1.698, -0.006), (0.074, 0.098, 0.094)), ellipsoid(q, (0, 1.63, 0.018), (0.057, 0.064, 0.066)),
            ellipsoid(q, (0.037, 1.603, 0.026), (0.03, 0.022, 0.044)), ellipsoid(q, (0, 1.585, 0.064), (0.026, 0.02, 0.02)),
            ellipsoid(q, (0.04, 1.652, 0.057), (0.024, 0.02, 0.026)), capsule(q, (0, 1.692, 0.083), (0.04, 1.692, 0.068), 0.013, 0.011),
            capsule(q, (0, 1.688, 0.088), (0, 1.652, 0.108), 0.0085, 0.0115), ellipsoid(q, (0.011, 1.646, 0.099), (0.008, 0.007, 0.010)),
            ellipsoid(q, (0, 1.618, 0.052), (0.036, 0.034, 0.036)), capsule(q, (0, 1.6215, 0.083), (0.018, 1.619, 0.076), 0.0058, 0.004), capsule(q, (0, 1.6115, 0.082), (0.016, 1.612, 0.076), 0.006, 0.004),
            ellipsoid(q, (0.076, 1.662, -0.008), (0.011, 0.03, 0.018)), capsule(q, (0, 1.49, -0.016), (0, 1.6, -0.006), 0.056, 0.052)], 0.014)
    v, f = solid(head, (-0.1, 1.48, -0.12), (0.1, 1.80, 0.13), 0.005)
    v, f = reduce(v, f, 1500)
    keep = v[f].mean(1)[:, 1] < 1.745  # the helmet covers the rest
    add(node, v, f[keep], 'skin')
    # helmet: dome with a ridge, brim with a peak, liner band, ear muffs, glasses, chin strap
    dome = [(1.712, 0.103, 0.126), (1.735, 0.1025, 0.125), (1.762, 0.096, 0.117), (1.786, 0.081, 0.1), (1.804, 0.057, 0.071), (1.813, 0.029, 0.036), (1.815, 0.006, 0.008)]
    loft(node, [oval(y, rx, rz, 0, -0.002) for y, rx, rz in dome], 'hat')
    loft(node, [oval(1.711, 0.098, 0.12), oval(1.704, 0.121, 0.139, front=0.04, drop=0.006), oval(1.709, 0.122, 0.14, front=0.041, drop=0.006), oval(1.721, 0.101, 0.124)], 'hat')
    for x0 in (-0.03, 0.0, 0.03):
        loft(node, [[(x0 + dx, y + dy, z) for dx, dy in ((-0.006, -0.01), (0.006, -0.01), (0.004, 0.005), (-0.004, 0.005))] for y, z in
                    ((1.752, 0.112), (1.785, 0.094), (1.807, 0.062), (1.817 - abs(x0) * 0.12, 0.0), (1.807, -0.066), (1.785, -0.098), (1.752, -0.116))], 'hat')
    for s in (-1, 1):
        loft(node, [[(s * x, 1.655 + r * math.cos(a) * 1.25, -0.008 + r * math.sin(a)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)] for x, r in ((0.074, 0.026), (0.079, 0.031), (0.1, 0.031), (0.108, 0.022))], 'muff')
        loft(node, [[(s * (0.098 + dx), y, -0.008 + dz) for dx, dz in ((0, -0.008), (0.006, -0.008), (0.006, 0.008), (0, 0.008))] for y in (1.68, 1.725)], 'black')
        loft(node, [[(s * (0.079 - 0.022 * t) + dx, 1.70 - 0.115 * t, 0.012 + 0.03 * t + dz) for dx, dz in ((-0.002, -0.006), (0.002, -0.006), (0.002, 0.006), (-0.002, 0.006))] for t in (0, 0.5, 1)], 'black')
    g = [(-0.081, -0.005), (-0.079, 0.045), (-0.064, 0.082), (-0.036, 0.102), (0.0, 0.109), (0.036, 0.102), (0.064, 0.082), (0.079, 0.045), (0.081, -0.005)]
    lens = lambda y0, y1: [[(x, y0, z), (x, y1, z + 0.002), (x * 0.97, y1, z - 0.003), (x * 0.97, y0, z - 0.004)] for x, z in g]
    loft(node, lens(1.662, 1.696), 'lens')
    loft(node, lens(1.695, 1.699), 'black')


def arm(s):
    node = 'crew_armL' if s > 0 else 'crew_armR'
    PIVOTS[node] = (s * SHOULDER[0], *SHOULDER[1:])
    o = np.array(PIVOTS[node])

    def loc(p):
        q = p - o
        q[..., 0] *= s
        return q

    def sleeve(p):
        q = loc(p.copy())
        d = union([ellipsoid(q, (-0.004, -0.004, -0.004), (0.066, 0.068, 0.066)), capsule(q, (0.005, -0.03, 0), (0.044, -0.29, 0.002), 0.059, 0.049),
                   capsule(q, (0.044, -0.29, 0.002), (0.058, -0.51, 0.045), 0.05, 0.043)], 0.035)
        return d + folds(q, -0.28, 0.07, 0.009, 11, 34) + folds(q, -0.47, 0.05, 0.006, 13, -20) + folds(q, -0.1, 0.05, 0.0045, 15, 26) + 0.0018 * wave(q, 46, 6)
    lo, hi = o + np.array([-0.13, -0.545, -0.09]), o + np.array([0.13, 0.08, 0.11])
    v, f = solid(sleeve, lo, hi, 0.007)
    tape = [(o[1] - 0.2 + a, o[1] - 0.2 + b, n) for a, b, n in ((-0.034, 0.034, 'hivis'), (-0.019, 0.019, 'silver'))]
    v, f = reduce(v, f, 760, [y for a, b, _ in tape for y in (a, b)])
    add(node, v, f, bands(tape))

    def glove(p):
        q = loc(p.copy())
        w = np.array([0.060, -0.53, 0.048])
        ds = [capsule(q, w + (0, 0.035, -0.004), w, 0.044, 0.036), slab(q, w + (0, -0.062, 0.014), (0.019, 0.047, 0.043), 0.016)]
        for k in range(4):  # four fingers, slightly bent
            z = -0.015 + 0.0225 * k + 0.004
            L = (0.034, 0.041, 0.039, 0.031)[k]
            a = w + (0.002, -0.1, z)
            b = a + (-0.006, -L, 0.003)
            c = b + (-0.021, -L * 0.72, 0.003)
            ds += [capsule(q, a, b, 0.0115, 0.0105), capsule(q, b, c, 0.0105, 0.0095)]
        t = w + (-0.004, -0.045, 0.052)
        ds += [capsule(q, w + (0, -0.03, 0.03), t, 0.015, 0.0135), capsule(q, t, t + (-0.014, -0.046, 0.013), 0.013, 0.0105)]
        return union(ds, 0.007)
    v, f = solid(glove, o + np.array([-0.13, -0.74, -0.03]), o + np.array([0.13, -0.44, 0.15]), 0.0042)
    v, f = reduce(v, f, 760, [o[1] - 0.527])
    add(node, v, f, bands([(o[1] - 0.527, 9, 'black')], 'glove'))


def leg(s):
    node = 'crew_legL' if s > 0 else 'crew_legR'
    PIVOTS[node] = (s * HIP[0], *HIP[1:])
    o = np.array(PIVOTS[node])

    def loc(p):
        q = p - o
        q[..., 0] *= s
        return q

    def trouser(p):
        q = loc(p.copy())
        d = union([ellipsoid(q, (0.0, -0.05, -0.01), (0.083, 0.13, 0.105)), capsule(q, (0.004, -0.06, 0), (0.008, -0.44, 0.006), 0.084, 0.064),
                   capsule(q, (0.008, -0.44, 0.004), (0.012, -0.79, -0.012), 0.063, 0.061), ellipsoid(q, (0.01, -0.6, -0.022), (0.058, 0.13, 0.062))], 0.04)
        return d + folds(q, -0.46, 0.08, 0.009, 21, 30) + folds(q, -0.77, 0.07, 0.012, 23, -16) + folds(q, -0.1, 0.06, 0.006, 25, 40) + 0.002 * wave(q, 40, 8)
    v, f = solid(trouser, o + np.array([-0.13, -0.86, -0.13]), o + np.array([0.13, 0.09, 0.13]), 0.008)
    tape = [(o[1] - 0.56 + a, o[1] - 0.56 + b, n) for a, b, n in ((-0.034, 0.034, 'hivis'), (-0.019, 0.019, 'silver'))]
    v, f = reduce(v, f, 900, [y for a, b, _ in tape for y in (a, b)])
    add(node, v, f, bands(tape))

    def boot(p):
        q = loc(p.copy())
        q[..., 1] += o[1]  # height above the ground
        x = 0.014
        return union([capsule(q, (x, 0.2, -0.014), (x, 0.09, -0.012), 0.053, 0.05), ellipsoid(q, (x, 0.055, -0.022), (0.042, 0.05, 0.056)),
                      ellipsoid(q, (x + 0.002, 0.052, 0.06), (0.043, 0.042, 0.09)), ellipsoid(q, (x + 0.004, 0.05, 0.115), (0.047, 0.041, 0.062))], 0.03)
    v, f = solid(lambda p: np.maximum(boot(p), 0.022 - p[..., 1]), o + np.array([-0.09, -0.93, -0.12]), o + np.array([0.11, -0.68, 0.21]), 0.006)
    v, f = reduce(v, f, 520)
    add(node, v, f, 'boot')
    sole = lambda y, k: [(o[0] + s * (0.015 + x * k), y, z * k + 0.045 * (1 - k)) for x, z in
                         [(0.052 * math.copysign(abs(math.cos(t)) ** 0.8, math.cos(t)) * (1.0 if math.sin(t) > -0.1 else 0.84), 0.045 + 0.137 * math.sin(t)) for t in np.linspace(0, 2 * PI, 22, endpoint=False)]]
    loft(node, [sole(0.0, 0.97), sole(0.004, 1.0), sole(0.026, 1.0), sole(0.032, 0.95)], 'sole')


def finish():
    """Ambient shading over the whole figure, then one indexed mesh per part."""
    vs, fs, n = [], [], 0
    for _, v, f, _ in PARTS:
        vs.append(v)
        fs.append(f + n)
        n += len(v)
    V, F = np.concatenate(vs), np.concatenate(fs)
    tree = BVHTree.FromPolygons([tuple(p) for p in V], [tuple(int(i) for i in t) for t in F])
    rays = []
    for i in range(40):
        z = (i + 0.5) / 40
        a = i * 2.399963
        r = math.sqrt(1 - z * z)
        rays.append((r * math.cos(a), r * math.sin(a), z))
    out, tris = {}, 0
    for node in ('crew_torso', 'crew_armL', 'crew_armR', 'crew_legL', 'crew_legR'):
        P, N, K, I = [], [], [], []
        for nd, v, f, names in PARTS:
            if nd != node:
                continue
            e1, e2 = v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]
            fn = np.cross(e1, e2)
            vn = np.zeros_like(v)
            for k in range(3):
                np.add.at(vn, f[:, k], fn)
            vn /= np.linalg.norm(vn, axis=1)[:, None] + 1e-12
            fu = fn / (np.linalg.norm(fn, axis=1)[:, None] + 1e-12)
            soft = {}
            for t, nm in enumerate(names):
                tri = []
                for k in range(3):
                    i = int(f[t, k])
                    hard = float(vn[i] @ fu[t]) < 0.62
                    key = (i, nm, t if hard else -1)
                    if key not in soft:
                        nn = fu[t] if hard else vn[i]
                        a = Vector(nn)
                        q = a.to_track_quat('Z', 'Y')
                        hit = 0.0
                        for d in rays:
                            r = tree.ray_cast(Vector(v[i]) + a * 0.004, q @ Vector(d), 0.22)
                            if r[0] is not None:
                                hit += (1 - r[3] / 0.22) * d[2] * 2
                        ao = max(0.28, 1 - 0.85 * hit / len(rays))
                        soft[key] = len(P)
                        P.append(v[i])
                        N.append(nn)
                        K.append([*(C[nm] * ao), 1.0 if nm == 'cloth' else 0.0])
                    tri.append(soft[key])
                I += tri
        out[(node, OPAQUE)] = {'pos': np.array(P), 'nrm': np.array(N), 'col': np.clip(np.array(K), 0, 1), 'idx': np.array(I)}
        tris += len(I) // 3
    path = os.path.join(OUT, 'crew_hero.glb')
    write_glb(path, out, PIVOTS)
    print(f'crew_hero.glb: {tris} tris, {os.path.getsize(path) // 1024} KB', {k[0]: len(m['idx']) // 3 for k, m in out.items()})


if __name__ == '__main__':
    torso()
    for side in (1, -1):
        arm(side)
        leg(side)
    finish()
