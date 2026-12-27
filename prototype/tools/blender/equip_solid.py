"""Machine-part shapes, ambient-occlusion bake and GLB writer for the close-up equipment models
(ROADMAP 1e.4), used by build_equipment_a.py.

All coordinates are THREE.JS metres (x east, y up, z south), relative to the 'origin' of the
model. Every helper adds one closed solid; bake() then drops the faces nobody can see (buried
in another solid), computes area-weighted normals (so that one small chamfer reads as a rounded
machined edge) and paints ambient occlusion into COLOR_0.

Nodes in the GLB: 'static__<Material>' and 'move_<name>__<Material>'. The origin of a moving
node is its pivot. The result is byte-identical between runs.

Shapes are generic and ILLUSTRATIVE (Class C): no manufacturer's design, no real dimension.
"""
import json
import math
import os
import struct
from contextlib import contextmanager

import bpy  # noqa: F401  (must precede bmesh)
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import build_rig as rig
from equip_info import write_info
from site_mesh import B, _rays, loft, tube

X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
PI = math.pi


class Prim:
    __slots__ = ('node', 'mat', 'bm', 'ang', 'uv', 'tint', 'nrm')


class Equip:
    """Collects solids. 'node', 'ang' (smoothing angle), 'uv' (metres per tile) and 'tint' (grey factor on the
    baked shading) apply to what follows."""

    def __init__(self, origin=(0, 0, 0), floor=None):
        self.prims = []
        self.origin = np.array(origin, float)
        self.floor = floor  # local height of the ground or deck that darkens the parts standing on it
        self.node = 'static'
        self.ang = 50.0
        self.uv = None
        self.tint = 1.0
        self.moves, self.anchors = {}, {}

    def bm(self, node, mat):
        if mat not in rig.MATS:
            raise KeyError(mat)
        p = Prim()
        p.node = self.node if node == 'static' else node
        p.mat, p.ang, p.uv, p.tint, p.nrm, p.bm = mat, self.ang, self.uv, self.tint, None, bmesh.new()
        self.prims.append(p)
        return p.bm

    @contextmanager
    def move(self, name, kind, axis, pivot, rng, rest=0.0, parent=None):
        """Parts added inside belong to the moving node; range = (closed or low, open or high)."""
        self.moves[name] = {'kind': kind, 'axis': [round(float(v), 4) + 0.0 for v in axis], 'pivot': tuple(pivot),
                            'range': None if rng is None else [round(float(v), 4) + 0.0 for v in rng], 'rest': rest}
        if parent:
            self.moves[name]['parent'] = parent
        old, self.node = self.node, 'move_' + name
        yield
        self.node = old

    @contextmanager
    def look(self, ang=None, uv=None, tint=None):
        old = self.ang, self.uv, self.tint
        self.ang, self.uv, self.tint = ang or self.ang, uv or self.uv, tint or self.tint
        yield
        self.ang, self.uv, self.tint = old


# ------------------------------------------------------------------- shapes
def frame(n, up=None):
    """Two unit vectors (u, v) that span the plane normal to n; v is as close to 'up' as possible."""
    n = Vector(n).normalized()
    up = Vector(up) if up is not None else (Y if abs(n.y) < 0.9 else X)
    v = (up - n * up.dot(n)).normalized()
    return v.cross(n), v


def _bevel(bm, r, seg, limit=30):
    lim = math.radians(limit)
    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim]
    vs = list(dict.fromkeys(v for e in es for v in e.verts))  # fixed order: the result must not change between runs
    bmesh.ops.bevel(bm, geom=es + vs, offset=r, segments=seg, affect='EDGES', profile=0.5, clamp_overlap=True)


def _cut(bm, step):
    """Slices the solid with planes 'step' apart, so that large faces get vertices to shade."""
    for ax in range(3):
        c = [v.co[ax] for v in bm.verts]
        lo, hi = min(c), max(c)
        n = math.ceil((hi - lo) / step - 0.2)
        no = Vector([1.0 if k == ax else 0.0 for k in range(3)])
        for i in range(1, n):
            co = Vector([lo + (hi - lo) * i / n if k == ax else 0.0 for k in range(3)])
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=co, plane_no=no)
    # the cuts leave the faces in the order of memory addresses: same solid again, in a fixed order
    faces = []
    for f in bm.faces:
        q = [tuple(round(c, 6) + 0.0 for c in lp.vert.co) for lp in f.loops]
        k = q.index(min(q))
        faces.append(q[k:] + q[:k])
    bm.clear()
    vs = {}
    for q in sorted(faces):
        for p in q:
            if p not in vs:
                vs[p] = bm.verts.new(p)
        bm.faces.new([vs[p] for p in q])


def block(a, mat, c, size, r=0.012, seg=1, cut=0.0, xd=X, yd=Y):
    """Box with rounded edges (r up to 6 mm: sharp); xd and yd are its local x and y directions."""
    C, xd = Vector(c), Vector(xd).normalized()
    yd = Vector(yd)
    yd = (yd - xd * yd.dot(xd)).normalized()
    zd = xd.cross(yd)
    h = [s / 2 for s in size]
    bm = loft(a, mat, [[tuple(C + xd * i * h[0] + yd * j * h[1] + zd * k * h[2]) for i, k in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for j in (-1, 1)])
    if r > 0.006:
        _bevel(bm, min(r, min(h) * 0.9), seg)
    if cut:
        _cut(bm, cut)


def member(a, mat, p, q, w, h=None, r=0.006, up=Y, cut=0.0):
    """Rectangular bar from p to q: w across, h along 'up'; the four long edges are chamfered."""
    P, Q = Vector(p), Vector(q)
    d = (Q - P).normalized()
    up = Vector(up)
    if abs(d.dot(up)) > 0.95:
        up = X if abs(d.x) < 0.9 else Z
    v = (up - d * up.dot(d)).normalized()
    u = v.cross(d)
    x, y = w / 2, (h or w) / 2
    r = min(r, x * 0.6, y * 0.6) if min(x, y) > 0.012 else 0
    o = [(x, y), (-x, y), (-x, -y), (x, -y)] if r <= 0 else [(x, y - r), (x - r, y), (r - x, y), (-x, y - r), (-x, r - y), (r - x, -y), (x - r, -y), (x, r - y)]
    bm = loft(a, mat, [[tuple(e + u * i + v * j) for i, j in o] for e in (P, Q)])
    if cut:
        _cut(bm, cut)


def slab(a, mat, outline, n, lo, hi, r=0.012, seg=1, cut=0.0, u=None, c=(0, 0, 0)):
    """Extrudes a 2D outline [(u, v)] along n between lo and hi, with rounded edges.
    The outline lies in the plane through c spanned by u and n x u."""
    n, C = Vector(n).normalized(), Vector(c)
    if u is None:
        U, W = frame(n)
    else:
        U = Vector(u).normalized()
        W = n.cross(U)
    bm = loft(a, mat, [[tuple(C + U * p + W * q + n * t) for p, q in outline] for t in (lo, hi)])
    if r > 0:
        _bevel(bm, r, seg)
    if cut:
        _cut(bm, cut)


def side(a, mat, outline, z0, z1, r=0.012, seg=1, cut=0.0):
    """Side view: outline [(x, y)], extruded along z."""
    slab(a, mat, outline, Z, z0, z1, r, seg, cut, u=X)


def segs(r):
    """Segments that a round part of radius r needs; smooth normals hide the rest."""
    return 28 if r >= 0.45 else 24 if r >= 0.25 else 16 if r >= 0.13 else 12 if r >= 0.06 else 8


def turn(a, mat, c, axis, prof, seg=None, closed=False, caps=True, phase=0.0, arc=None):
    """Turned part: prof = [(radius, distance along axis)]; closed=True joins the last point to the first (rings, sleeves)."""
    C, d = Vector(c), Vector(axis).normalized()
    u, v = frame(d)
    seg = seg or segs(max(r for r, _ in prof))
    rings = []
    for r, t in prof:
        rings.append([tuple(C + d * t + (u * math.sin(phase + 2 * PI * k / seg) + v * math.cos(phase + 2 * PI * k / seg)) * max(r, 1e-5)) for k in range(seg)])
    if closed:
        rings.append(rings[0])
    loft(a, mat, rings, caps=caps and not closed)


def bar(a, mat, p, q, r, ch=0.0, seg=None, both=False, r2=None):
    """Round bar or disc from p to q; ch = chamfer at the end q (both: at both ends)."""
    P, Q = Vector(p), Vector(q)
    L = (Q - P).length
    r2 = r if r2 is None else r2
    ch = ch if r >= 0.12 else 0  # too small to see
    prof = [(r, 0), (r2, L)] if ch <= 0 else ([(r - ch, 0), (r, ch)] if both else [(r, 0)]) + [(r2, L - ch), (r2 - ch, L)]
    turn(a, mat, P, Q - P, prof, seg)


def disc(a, mat, c, n, r, t, ch=0.008, seg=None):
    """Disc of thickness t centred at c."""
    d = Vector(n).normalized() * (t / 2)
    bar(a, mat, Vector(c) - d, Vector(c) + d, r, ch, seg, True)


def sleeve(a, mat, p, q, r0, r1, ch=0.006, seg=None):
    """Open pipe or ring, inner radius r0, outer radius r1, chamfer at the end p."""
    P, Q = Vector(p), Vector(q)
    L = (Q - P).length
    turn(a, mat, P, Q - P, [(r0, 0), (r1, 0), (r1, L), (r0, L)] if ch <= 0 else [(r0, 0), (r1 - ch, 0), (r1, ch), (r1, L), (r0, L)], seg, closed=True)


def pipe(a, mat, pts, r, seg=None, bend=None, n=3, ang=75):
    with a.look(ang=ang):
        tube(a, mat, [tuple(p) for p in pts], r, seg=seg or (5 if r < 0.016 else 6 if r < 0.03 else segs(r)), bend=bend, n=n)


def spline(pts, m):
    """m + 1 evenly spaced points on a smooth curve (Catmull-Rom) through pts."""
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    t = [0.0]
    for p, q in zip(P, P[1:]):
        t.append(t[-1] + max((q - p).length, 1e-6) ** 0.5)
    fine = []
    for i in range(1, len(P) - 2):
        for k in range(12):
            u = t[i] + (t[i + 1] - t[i]) * k / 12
            A = [P[j] * ((t[j + 1] - u) / (t[j + 1] - t[j])) + P[j + 1] * ((u - t[j]) / (t[j + 1] - t[j])) for j in (i - 1, i, i + 1)]
            C = [A[j - i + 1] * ((t[j + 2] - u) / (t[j + 2] - t[j])) + A[j - i + 2] * ((u - t[j]) / (t[j + 2] - t[j])) for j in (i - 1, i)]
            fine.append(C[0] * ((t[i + 1] - u) / (t[i + 1] - t[i])) + C[1] * ((u - t[i]) / (t[i + 1] - t[i])))
    fine.append(P[-2])
    # keep the points where the curve bends
    keep = [0]
    turn_ = 0.0
    total = 0.0
    ang = [0.0]
    for a, b, c in zip(fine, fine[1:], fine[2:]):
        ang.append((b - a).angle(c - b, 0.0) + 0.02)
        total += ang[-1]
    for i in range(1, len(fine) - 1):
        turn_ += ang[i]
        if turn_ >= total / m:
            keep.append(i)
            turn_ = 0.0
    if keep[-1] != len(fine) - 1:
        keep.append(len(fine) - 1)
    return [fine[i] for i in keep]


def hose(a, pts, r=0.022, m=16, seg=6, ends='Steel_Bare', mat='Rubber'):
    """Flexible hose along a smooth curve through pts, with a crimped hexagon fitting at each end."""
    with a.look(ang=80):
        tube(a, mat, [tuple(p) for p in spline(pts, m)], r, seg=seg, bend=0.0, n=1)
    if ends:
        for p, q in ((pts[0], pts[1]), (pts[-1], pts[-2])):
            P = Vector(p)
            d = (Vector(q) - P).normalized()
            bar(a, ends, P - d * r * 0.3, P + d * r * 2.4, r * 1.35, seg=6)


def torus(a, mat, c, axis, R, r, seg=24, sec=6):
    C, d = Vector(c), Vector(axis).normalized()
    u, v = frame(d)
    rings = []
    for k in range(sec):
        t = 2 * PI * k / sec
        rings.append([tuple(C + d * r * math.sin(t) + (u * math.sin(2 * PI * i / seg) + v * math.cos(2 * PI * i / seg)) * (R + r * math.cos(t))) for i in range(seg)])
    with a.look(ang=80):
        loft(a, mat, rings + [rings[0]], caps=False)


def bolt(a, p, n, r=0.014, h=None, mat='Steel_Bare', stud=False):
    """Hexagon head standing on the surface point p; stud adds the end of the threaded bolt."""
    P, d = Vector(p), Vector(n).normalized()
    h = h or r * 1.1
    bar(a, mat, P - d * 0.003, P + d * h, r, seg=6)
    if stud:
        bar(a, mat, P + d * h * 0.9, P + d * (h + r * 0.8), r * 0.55, seg=5)


def circle(c, axis, R, n, phase=0.0):
    C, d = Vector(c), Vector(axis).normalized()
    u, v = frame(d)
    return [C + (u * math.sin(phase + 2 * PI * k / n) + v * math.cos(phase + 2 * PI * k / n)) * R for k in range(n)]


def bolts(a, c, axis, R, n, r=0.014, h=None, mat='Steel_Bare', stud=False, phase=None):
    for p in circle(c, axis, R, n, PI / n if phase is None else phase):
        bolt(a, p, axis, r, h, mat, stud)


def flange(a, mat, c, axis, r, t=0.04, n=8, seg=None, R=None, br=None, both=True, nuts=True):
    """Bolted flange pair on a pipe of radius r; c is the joint face, t the thickness of each half."""
    d = Vector(axis).normalized()
    C = Vector(c)
    R = R or r * 1.9
    br = br or r * 0.16
    g = 0.004
    for s in ((-1, 1) if both else (1,)):
        bar(a, mat, C + d * s * g, C + d * s * (g + t), R, min(0.008, t * 0.25), seg)
        if nuts:
            bolts(a, C + d * s * (g + t), d * s, (R + r * 1.12) / 2, n, br)
    if both:
        bar(a, 'Steel_Bare', C - d * g, C + d * g, (R + r) * 0.45, seg=14)


def rounded(w, h, r, n=2):
    """Outline of a rectangle with rounded corners, centred."""
    out = []
    for cx, cy, t0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        out += [(cx + r * math.cos(math.radians(t0 + 90 * k / n)), cy + r * math.sin(math.radians(t0 + 90 * k / n))) for k in range(n + 1)]
    return out


def cover(a, mat, c, n, w, h, t=0.018, nb=(3, 2), br=0.012, corner=0.04, handle=False, up=None, gap=0.03, seat=0.0):
    """Bolted inspection cover on a surface: w across, h along 'up', bolts around the rim."""
    C, n = Vector(c), Vector(n).normalized()
    u, v = frame(n, up)
    o = rounded(w, h, corner)
    ch = min(0.006, t * 0.4)
    k0, k1 = (w - 2 * ch) / w, (h - 2 * ch) / h
    rings = [[tuple(C + u * p + v * q + n * (-0.004 - seat)) for p, q in o], [tuple(C + u * p + v * q + n * (t - ch)) for p, q in o],
             [tuple(C + u * p * k0 + v * q * k1 + n * t) for p, q in o]]
    loft(a, mat, rings)
    top = C + n * t
    us = [(-0.5 + i / max(nb[0] - 1, 1)) * (w - 2 * gap) for i in range(nb[0])]
    vs = [(-0.5 + i / max(nb[1] - 1, 1)) * (h - 2 * gap) for i in range(nb[1])]
    seen = set()
    for i, p in enumerate(us):
        for j, q in enumerate(vs):
            if 0 < i < nb[0] - 1 and 0 < j < nb[1] - 1:
                continue
            if (i, j) not in seen:
                seen.add((i, j))
                bolt(a, top + u * p + v * q, n, br)
    if handle:
        grip(a, 'Steel_Bare', top, n, u, min(w, 0.16))


def grip(a, mat, c, n, along, w=0.14, r=0.009, off=0.045):
    """D-shaped handle."""
    C, n, u = Vector(c), Vector(n).normalized(), Vector(along).normalized()
    pipe(a, mat, [C - u * w / 2 - n * 0.002, C - u * w / 2 + n * off, C + u * w / 2 + n * off, C + u * w / 2 - n * 0.002], r, 4, 0.0, 1)


def rib(a, mat, p, q, s, t=0.014):
    """Triangular gusset: right angle at p, legs to q and s."""
    P, Q, S = Vector(p), Vector(q), Vector(s)
    n = (Q - P).cross(S - P).normalized() * (t / 2)
    f = 0.16  # the tips are cut off, as on welded gussets
    pts = [P, P.lerp(Q, 1.0), Q.lerp(S, f), S.lerp(Q, f), S]
    loft(a, mat, [[tuple(v - n) for v in pts], [tuple(v + n) for v in pts]])


def lug(a, mat, c, n, up=Y, R=0.06, t=0.022, hole=0.45, foot=None, seg=10):
    """Lifting eye: plate with a round head and a hole; c = centre of the hole."""
    C, n = Vector(c), Vector(n).normalized()
    u, v = frame(n, up)
    foot = R * 1.4 if foot is None else foot
    rings = []
    for k in range(seg):
        t0 = 2 * PI * k / seg
        s, co = math.sin(t0), math.cos(t0)
        o = u * s * R + v * co * R
        if co < 0:  # the lower half widens into a square foot
            m = max(abs(s) / 1.0, abs(co))
            o = u * (s / m) * R * 1.15 + v * (co / m) * foot
        i = (u * s + v * co) * R * hole
        rings.append([tuple(C + o - n * t / 2), tuple(C + o + n * t / 2), tuple(C + i + n * t / 2), tuple(C + i - n * t / 2)])
    loft(a, mat, rings + [rings[0]], caps=False)


def handwheel(a, mat, c, axis, R, r=0.015, spokes=4, seg=24, dish=0.03, hub=0.035):
    """Handwheel in the plane through c normal to axis; the hub lies 'dish' further in."""
    C, d = Vector(c), Vector(axis).normalized()
    torus(a, mat, C, d, R, r, seg, 5)
    H = C - d * dish
    bar(a, mat, H - d * hub * 0.6, H + d * hub * 0.6, hub, 0.004, 10)
    for p in circle(C, d, R, spokes):
        e = (p - C).normalized()
        member(a, mat, H + e * hub * 0.7, p - e * r * 0.4, r * 1.5, r * 0.9, 0, up=d)
    bolt(a, H + d * hub * 0.6, d, hub * 0.42, mat=mat)


def strip(a, mat, p, q, n, w=0.014, t=0.006, edges=False):
    """Flat bar lying in a plane with normal n, front and back only (mesh guards, dial marks); edges adds the long sides."""
    P, Q, n = Vector(p), Vector(q), Vector(n).normalized()
    s = (Q - P).cross(n).normalized() * (w / 2)
    n = n * (t / 2)
    if edges:
        loft(a, mat, [[tuple(e + s + n), tuple(e - s + n), tuple(e - s - n), tuple(e + s - n)] for e in (P, Q)], caps=False)
        return
    bm = a.bm('static', mat)
    for k in (1, -1):
        f = [bm.verts.new(B(v + n * k)) for v in (P - s, Q - s, Q + s, P + s)]
        bm.faces.new(f if k > 0 else f[::-1])


def wires(a, mat, lines, n, w, lean=0.9):
    """Woven wires seen from the side n: every line (p, q[, own normal]) is one flat strip of width w. Its normals
    lean over the two edges, so that two triangles shade like a round wire."""
    bm = a.bm('static', mat)
    nrm = []
    for ln in lines:
        P, Q = Vector(ln[0]), Vector(ln[1])
        up = Vector(ln[2] if len(ln) > 2 else n).normalized()
        s = (Q - P).cross(up).normalized()
        bm.faces.new([bm.verts.new(B(v)) for v in (P - s * w / 2, Q - s * w / 2, Q + s * w / 2, P + s * w / 2)][::-1])
        nrm += [Vector(B((up + s * k * lean).normalized())) for k in (-1, -1, 1, 1)]
    a.prims[-1].nrm = nrm


def clip(poly, p, d):
    """Part of the line p + t d inside a convex polygon given counter-clockwise: (t0, t1) or None."""
    lo, hi = -1e9, 1e9
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        nx, ny = -(y1 - y0), x1 - x0
        num, den = nx * (p[0] - x0) + ny * (p[1] - y0), nx * d[0] + ny * d[1]
        if abs(den) < 1e-9:
            if num < 0:
                return None
            continue
        t = -num / den
        if den > 0:
            lo = max(lo, t)
        else:
            hi = min(hi, t)
    return (lo, hi) if hi - lo > 0.02 else None


def lattice(a, mat, poly, to3, n, pitch=0.1, w=0.012, t=0.005, slope=0.55):
    """Expanded metal as real bars: two families of inclined strips clipped to a convex outline.
    to3 maps outline coordinates to three.js points."""
    xs = [p[0] for p in poly]
    ys = [p[1] for p in poly]
    d = 1 / math.hypot(1, slope)
    for s in (-1, 1):
        dv = (d, s * slope * d)
        y = min(ys) - (max(xs) - min(xs)) * slope
        while y < max(ys) + (max(xs) - min(xs)) * slope:
            r = clip(poly, (min(xs), y), dv)
            if r:
                strip(a, mat, to3(min(xs) + dv[0] * r[0], y + dv[1] * r[0]), to3(min(xs) + dv[0] * r[1], y + dv[1] * r[1]), n, w, t)
            y += pitch


def hull(p, r, q, s, seg=20):
    """Counter-clockwise outline around two circles (belt guard)."""
    pts = [(p[0] + r * math.cos(2 * PI * k / 64), p[1] + r * math.sin(2 * PI * k / 64)) for k in range(64)]
    pts += [(q[0] + s * math.cos(2 * PI * k / 64), q[1] + s * math.sin(2 * PI * k / 64)) for k in range(64)]
    pts = sorted(set((round(x, 5), round(y, 5)) for x, y in pts))

    def half(ps):
        out = []
        for c in ps:
            while len(out) > 1 and (out[-1][0] - out[-2][0]) * (c[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (c[0] - out[-2][0]) <= 0:
                out.pop()
            out.append(c)
        return out
    h = half(pts)[:-1] + half(pts[::-1])[:-1]
    return h[::max(1, round(len(h) / seg / 2))] if len(h) > seg * 2 else h


def coil(a, mat, p, q, R, r=0.014, turns=5, per=10, sec=5):
    """Helical spring."""
    P, Q = Vector(p), Vector(q)
    d = Q - P
    u, v = frame(d)
    n = turns * per
    pts = [P + d * (k / n) + (u * math.sin(2 * PI * k / per) + v * math.cos(2 * PI * k / per)) * R for k in range(n + 1)]
    pipe(a, mat, pts, r, sec, bend=0.0, n=1, ang=80)


def dial(a, c, face, R=0.075, body='Steel_Bare', plate='Steel_Bare', mark='Rubber', ticks=9, sweep=1.5 * PI, depth=0.05, up=Y):
    """Pressure gauge without any figures: case, dial, marks. Returns (pivot, direction of the low mark)."""
    C, f = Vector(c), Vector(face).normalized()
    right = f.cross(up) * -1  # as seen by someone who looks at the dial; up lies in its plane
    turn(a, body, C, f, [(R, -depth), (R, 0.004), (R * 0.9, 0.008), (R * 0.88, 0.0)], 18)
    bar(a, plate, C - f * 0.002, C + f * 0.001, R * 0.89, seg=18)
    for k in range(ticks):
        t = -sweep / 2 + sweep * k / (ticks - 1)
        e = right * math.sin(t) + up * math.cos(t)
        strip(a, mark, C + e * R * 0.66 + f * 0.0016, C + e * R * 0.82 + f * 0.0016, f, R * 0.05, 0.001)
    e = right * math.sin(-sweep / 2) + up * math.cos(-sweep / 2)
    return C + f * 0.004, e


def pointer(a, mat, c, face, e, R=0.075):
    """Needle of dial() that points along e."""
    C, f, e = Vector(c), Vector(face).normalized(), Vector(e)
    s = f.cross(e)
    loft(a, mat, [[tuple(p + f * t) for p in (C - e * R * 0.2 - s * R * 0.05, C - e * R * 0.2 + s * R * 0.05, C + e * R * 0.74 + s * R * 0.012, C + e * R * 0.74 - s * R * 0.012)] for t in (0.0, 0.0025)])
    bar(a, mat, C - f * 0.001, C + f * 0.005, R * 0.12, seg=8)


# --------------------------------------------------------------------- bake
def within(tree, p, dirs):
    """True when p lies inside a solid: more faces are left than entered on the way out (majority of the directions)."""
    votes = 0
    for d in dirs:
        o, s = p, 0
        for _ in range(64):
            hit = tree.ray_cast(o, d)
            if hit[0] is None:
                break
            s += 1 if hit[1].dot(d) > 0 else -1
            o = hit[0] + d * 2e-5
        votes += s > 0
        if s <= 0 and d is dirs[0]:
            return False
    return votes * 2 > len(dirs)


def bake(a, rays=56, dist=0.6, darkest=0.25, cull=True, groups=None):
    """Resolves the solids to {(node, material): arrays}. groups: {move: name of the group it is shaded with}."""
    groups = groups or {}
    cp, cn, cuv, cen, tnode, tgrp, tn, tprim = [], [], [], [], [], [], [], []
    for pi, p in enumerate(a.prims):
        bm = p.bm
        bm.normal_update()
        bm.verts.index_update()
        bm.faces.index_update()
        lim = math.cos(math.radians(p.ang))
        area = [f.calc_area() for f in bm.faces]
        nrm = [f.normal.copy() for f in bm.faces]
        mid = [f.calc_center_median() for f in bm.faces]
        corner = {}
        for v in bm.verts:
            fs = [f.index for f in v.link_faces]
            for i in fs:
                s = Vector((0, 0, 0))
                for j in fs:
                    if nrm[i].dot(nrm[j]) > lim:
                        s += nrm[j] * area[j]
                corner[(i, v.index)] = s.normalized() if s.length > 1e-12 else nrm[i]
                if p.nrm:
                    corner[(i, v.index)] = p.nrm[v.index]
        us = p.uv or rig.UV_SCALE.get(p.mat, 2.0)
        grp = p.node if p.node == 'static' else groups.get(p.node[5:], p.node)
        for tri in bm.calc_loop_triangles():
            i = tri[0].face.index
            if area[i] < 1e-10:
                continue
            n = nrm[i]
            ax = max(range(3), key=lambda k: abs(n[k]))
            q = [lp.vert.co for lp in tri]
            if (q[1] - q[0]).cross(q[2] - q[0]).length < 1e-11:
                continue
            cp.append([(v.x, v.z, -v.y) for v in q])
            cn.append([(m.x, m.z, -m.y) for m in (corner[(i, lp.vert.index)] for lp in tri)])
            cuv.append([((v.x if ax != 0 else v.y) / us, 1 - (v.y if ax == 2 else v.z) / us) for v in q])
            m = mid[i]
            cen.append((m.x, m.z, -m.y))
            tn.append((n.x, n.z, -n.y))
            tnode.append((p.node, p.mat))
            tgrp.append(grp)
            tprim.append(pi)
        bm.free()
    P, N, UV, C, TN = (np.array(v, float) for v in (cp, cn, cuv, cen, tn))
    grp = np.array(tgrp)
    keep = np.ones(len(P), bool)
    ao = np.ones((len(P), 3))
    look = [Vector(d).normalized() for d in ((0.31, 0.83, 0.46), (-0.72, 0.24, -0.65), (0.52, -0.38, 0.76))]
    few = np.array([[1, 1, 1], [60, 1, 1], [1, 60, 1], [1, 1, 60], [30, 30, 1], [1, 30, 30], [30, 1, 30]], float)
    k = 7  # long faces are sampled closely: one free spot is enough to keep them
    many = np.array([[1, 1, 1]] + [[i + 0.1, j + 0.1, k - i - j + 0.1] for i in range(k + 1) for j in range(k + 1 - i)], float)
    few, many = few / few.sum(1)[:, None], many / many.sum(1)[:, None]
    hemi = _rays(rays, True)
    for g in sorted(set(tgrp)):
        sel = np.nonzero(grp == g)[0]
        vs = P[sel].reshape(-1, 3)
        solid = BVHTree.FromPolygons([tuple(v) for v in vs], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(sel))])
        n_solid = len(sel)
        tree = solid
        if a.floor is not None and g == 'static':
            y, R = a.floor, 60.0
            f = [(-R, y, -R), (R, y, -R), (R, y, R), (-R, y, R)]
            k = len(vs)
            tree = BVHTree.FromPolygons([tuple(v) for v in vs] + f, [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(n_solid)] + [(k, k + 2, k + 1), (k, k + 3, k + 2)])
        if cull:
            for ti in sel:
                nn = TN[ti]
                if a.floor is not None and nn[1] < -0.95 and P[ti][:, 1].max() < a.floor + 0.03:
                    keep[ti] = False
                    continue
                buried = True
                size = max(np.ptp(P[ti], axis=0))
                for b in (many if size > 0.08 else few):
                    if not within(solid, Vector(b @ P[ti] + nn * 0.0015), look):
                        buried = False
                        break
                keep[ti] = not buried
        sel = sel[keep[sel]]
        # one shading value per position and normal
        p, n = P[sel].reshape(-1, 3), N[sel].reshape(-1, 3)
        c = np.repeat(C[sel], 3, axis=0)
        key = np.concatenate([np.round(p * 1e4), np.round(n * 40)], 1).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        inv = inv.reshape(-1)
        pull = np.zeros((len(first), 3))
        np.add.at(pull, inv, c - p)
        far = np.full(len(first), 1e9)
        np.minimum.at(far, inv, np.linalg.norm(c - p, axis=1))
        p, n = p[first], n[first]
        pull -= n * (pull * n).sum(1)[:, None]
        pull /= np.maximum(np.linalg.norm(pull, axis=1), 1e-9)[:, None]
        val = np.ones(len(first))
        for i in range(len(first)):
            u, v = frame(n[i])
            D = hemi @ np.stack([np.array(u), np.array(v), n[i]], 0)
            D = [Vector(d) for d in D]
            best = None
            # a corner inside another part must not darken the whole face: walk towards the middle of the face
            for step in (min(0.004, far[i] * 0.2), min(0.03, far[i] * 0.4), min(0.1, far[i] * 0.6), far[i] * 0.8):
                O = Vector(p[i] + n[i] * 0.003 + pull[i] * step)
                occ, inside = 0.0, 0
                for d in D:
                    hit = tree.ray_cast(O, d, dist)
                    if hit[0] is None:
                        continue
                    if hit[2] < n_solid and hit[1].dot(d) > 0:
                        inside += 1
                    occ += (1 - hit[3] / dist) ** 0.8 * (1.0 if hit[2] < n_solid else 0.55)  # open ground reflects light
                if inside < rays * 0.25:
                    best = occ
                    break
            if best is None:
                best = rays * 0.5
            val[i] = max(darkest, 1 - best / rays)
        ao[sel] = np.clip(val[inv].reshape(-1, 3) * np.array([a.prims[tprim[i]].tint for i in sel])[:, None], darkest, 1)
    a.kept = [0] * len(a.prims)  # triangles left of every solid, to see where the budget goes
    for i in np.nonzero(keep)[0]:
        a.kept[tprim[i]] += 1
    out = {}
    for key in sorted(set(tnode)):
        sel = np.array([keep[i] and tnode[i] == key for i in range(len(tnode))])
        if not sel.any():
            continue
        full = np.concatenate([np.round(P[sel].reshape(-1, 3) * 1e5), np.round(N[sel].reshape(-1, 3) * 127), np.round(UV[sel].reshape(-1, 2) * 1e4),
                               np.round(ao[sel].reshape(-1, 1) * 255)], 1).astype(np.int64)
        uq, first, inv = np.unique(full, axis=0, return_index=True, return_inverse=True)
        tri = inv.reshape(-1, 3)
        tri = tri[np.lexsort(tri.T[::-1])]
        order = np.full(len(uq), -1)
        nxt = 0
        for v in tri.reshape(-1):  # vertices in the order of first use
            if order[v] < 0:
                order[v] = nxt
                nxt += 1
        src = np.empty(len(uq), int)
        src[order] = np.arange(len(uq))
        u = uq[src]
        out[key] = {'pos': u[:, :3] / 1e5 + a.origin, 'nrm': u[:, 3:6], 'uv': u[:, 6:8] / 1e4, 'ao': u[:, 8], 'idx': order[tri.reshape(-1)]}
    return out


# --------------------------------------------------------------------- glTF
def write(a, meshes, path, model, view, groups=None):
    """Writes <path>.glb and <path>.json. Returns (triangles, bytes)."""
    pivots = {'move_' + k: np.array(m['pivot'], float) + a.origin for k, m in a.moves.items()}
    blob, views, accs, gm, nodes = bytearray(), [], [], [], []
    mats = [m for m in rig.MATS if any(k[1] == m for k in meshes)]

    def put(data, target, stride=None):
        while len(blob) % 4:
            blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), 'target': target}
        if stride:
            v['byteStride'] = stride
        blob.extend(data)
        views.append(v)
        return len(views) - 1

    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    index = {}
    for (node, mat), m in meshes.items():
        lo, hi = np.minimum(lo, m['pos'].min(0)), np.maximum(hi, m['pos'].max(0))
        piv = pivots.get(node, np.zeros(3))
        pos = (m['pos'] - piv).astype('<f4')
        n = len(pos)
        nrm, col = np.zeros((n, 4), 'i1'), np.full((n, 4), 255, 'u1')
        nrm[:, :3] = m['nrm']
        col[:, :3] = m['ao'][:, None]
        big = n > 65535
        first = len(accs)
        accs.append({'bufferView': put(pos.tobytes(), 34962), 'componentType': 5126, 'count': n, 'type': 'VEC3', 'min': [float(v) for v in pos.min(0)], 'max': [float(v) for v in pos.max(0)]})
        accs.append({'bufferView': put(nrm.tobytes(), 34962, 4), 'componentType': 5120, 'normalized': True, 'count': n, 'type': 'VEC3'})
        accs.append({'bufferView': put(m['uv'].astype('<f4').tobytes(), 34962), 'componentType': 5126, 'count': n, 'type': 'VEC2'})
        accs.append({'bufferView': put(col.tobytes(), 34962), 'componentType': 5121, 'normalized': True, 'count': n, 'type': 'VEC4'})
        accs.append({'bufferView': put(m['idx'].astype('<u4' if big else '<u2').tobytes(), 34963), 'componentType': 5125 if big else 5123, 'count': len(m['idx']), 'type': 'SCALAR'})
        name = f'{node}__{mat}'
        gm.append({'name': name, 'primitives': [{'attributes': {'POSITION': first, 'NORMAL': first + 1, 'TEXCOORD_0': first + 2, 'COLOR_0': first + 3}, 'indices': first + 4, 'material': mats.index(mat)}]})
        index.setdefault(node, len(nodes))
        nodes.append({'name': name, 'mesh': len(gm) - 1, '_at': piv, '_node': node})
    roots = []
    for i, nd in enumerate(nodes):
        node, at = nd.pop('_node'), nd.pop('_at')
        par = a.moves.get(node[5:], {}).get('parent') if node.startswith('move_') else None
        if par:  # child of the first mesh of its parent
            host = index['move_' + par]
            nodes[host].setdefault('children', []).append(i)
            at = at - pivots['move_' + par]
        else:
            roots.append(i)
        if np.any(np.abs(at) > 1e-9):
            nd['translation'] = [round(float(v), 5) for v in at]
    while len(blob) % 4:
        blob.append(0)
    doc = {
        'asset': {'version': '2.0', 'generator': 'Upstream Engineering Simulator equip_solid.py', 'extras': {'class': 'C (illustrative)', 'units': 'm'}},
        'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
        'scene': 0, 'scenes': [{'nodes': roots}], 'nodes': nodes, 'meshes': gm,
        'materials': [{'name': m, 'pbrMetallicRoughness': {'baseColorFactor': [round(v, 5) for v in rig.srgb(rig.MATS[m][0])], 'metallicFactor': rig.MATS[m][1], 'roughnessFactor': rig.MATS[m][2]}} for m in mats],
        'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
    }
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path + '.glb', 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
        fh.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        fh.write(struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    moves = {k: {**m, 'nodes': [n['name'] for n in nodes if n['name'].startswith(f'move_{k}__')]} for k, m in a.moves.items()}
    write_info(path + '.json', path.replace(os.sep, '/').split('/')[-1], model, lo, hi, moves, {k: np.array(v, float) + a.origin for k, v in a.anchors.items()}, view, groups)
    tris = sum(len(m['idx']) // 3 for m in meshes.values())
    size = 12 + 8 + len(js) + 8 + len(blob)
    print(f'{path.split("/")[-1]}.glb: {tris} triangles, {len(nodes)} nodes, {len(mats)} materials, {size / 1024:.0f} KB')
    return tris, size
