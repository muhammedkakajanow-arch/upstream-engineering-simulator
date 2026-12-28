"""Mesh kit for the close-up equipment models (ROADMAP 1e.4), used by build_equipment_b.py.

A Hero collects parts by (node, material). The helpers make machined shapes: rounded castings,
turned parts, swept pipes and hoses, bolt circles, handwheels, motors. finish() then
  * drops triangles that lie completely inside other parts,
  * computes auto-smooth normals weighted by face size (a small bevel then reads as a round edge),
  * bakes ambient occlusion into COLOR_0 (grey, 1 = open) with rays against the model, and splits
    long edges where the shading between two corners would be wrong,
  * writes <name>.glb and <name>.json (schema use.equipment/1).

Coordinates are THREE.JS metres (x east, y up, z south). Deterministic: no random numbers and an
own glTF writer, so a rebuild gives the same bytes.

ILLUSTRATIVE (Class C): generic shapes, no manufacturer's design, no claimed dimensions.
"""
import contextlib
import heapq
import json
import math
import os
import struct

import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

from equip_info import write_info

PI = math.pi
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
NX, NY, NZ = (-1, 0, 0), (0, -1, 0), (0, 0, -1)
UV_SCALE = {'Grating': 1.0, 'Floor_Plate': 1.5, 'Concrete': 3.0}  # metres per UV unit, as in build_rig.py


def vec(p):
    return np.array(p, float)


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def across(d):
    """Two unit vectors square to d."""
    d = unit(d)
    u = vec(Y) if abs(d[1]) < 0.9 else vec(X)
    x = unit(np.cross(u, d))
    return x, np.cross(d, x)


def frame(o=(0, 0, 0), x=X, y=Y):
    """Local frame: origin o, local +X along x, local +Y as close to y as possible."""
    a = unit(x)
    b = np.asarray(y, float)
    b = unit(b - a * a.dot(b))
    M = np.eye(4)
    M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = a, b, np.cross(a, b), o
    return M


def rounded(poly, r=0.0, seg=1):
    """Polygon with rounded corners -> [(u, v, ou, ov)]; o = outward offset direction.

    r is one radius or one per corner; seg 1 gives a chamfer."""
    P = [np.array(p, float) for p in poly]
    n = len(P)
    if sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)) < 0:
        P = P[::-1]
        r = r if np.isscalar(r) else list(r)[::-1]
    R = [r] * n if np.isscalar(r) else list(r)
    out = []
    for i in range(n):
        p0, p1, p2 = P[i - 1], P[i], P[(i + 1) % n]
        d0, d1 = unit(p1 - p0), unit(p2 - p1)
        n0, n1 = np.array([d0[1], -d0[0]]), np.array([d1[1], -d1[0]])
        c = max(-1.0, min(1.0, d0.dot(d1)))
        ang = math.acos(c)
        sg = 1 if d0[0] * d1[1] - d0[1] * d1[0] > 0 else -1
        if R[i] <= 1e-9 or ang < 0.02:
            m = (n0 + n1) / (1 + c)
            out.append((p1[0], p1[1], m[0], m[1]))
            continue
        t = min(R[i] * math.tan(ang / 2), 0.498 * np.linalg.norm(p1 - p0), 0.498 * np.linalg.norm(p2 - p1))
        rr = t / math.tan(ang / 2)
        cc = p1 - d0 * t - n0 * rr * sg
        for k in range(seg + 1):
            a = sg * ang * k / seg
            m = np.array([n0[0] * math.cos(a) - n0[1] * math.sin(a), n0[0] * math.sin(a) + n0[1] * math.cos(a)])
            q = cc + m * rr * sg
            out.append((q[0], q[1], m[0], m[1]))
    return out


def arc(cx, cy, r, a0, a1, n):
    """Polygon points on an arc, angles in degrees."""
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


class Prim:
    __slots__ = ('node', 'mat', 'v', 'f', 'uv', 'tag', 'smooth', 'uvs')


class Hero:
    def __init__(self, name, title, floor=None, ao=0.6):
        self.name, self.title, self.floor, self.ao = name, title, floor, ao
        self.prims, self.M = [], np.eye(4)
        self.node, self.tag, self.uvs = 'static', '', 1.0
        self.moves, self.anchors = {}, {}
        self.occ = []  # extra occluders (world boxes), not exported
        self.view = {'az': 0.0, 'el': 0.3, 'dist': 6.0}
        self.extra, self.groups = {}, {}

    # -------------------------------------------------------------- frames, nodes
    @contextlib.contextmanager
    def at(self, o=(0, 0, 0), x=X, y=Y):
        keep = self.M
        self.M = keep @ frame(o, x, y)
        yield self
        self.M = keep

    @contextlib.contextmanager
    def on(self, node=None, tag=None, uvs=None):
        keep = self.node, self.tag, self.uvs
        self.node, self.tag, self.uvs = node or self.node, tag or self.tag, uvs or self.uvs
        yield self
        self.node, self.tag, self.uvs = keep

    def pt(self, p):
        return self.M[:3, :3] @ vec(p) + self.M[:3, 3]

    def dr(self, d):
        return self.M[:3, :3] @ vec(d)

    def move(self, name, kind, pivot, axis, rng=None, rest=0.0, parent=None):
        """Registers a moving part and returns the context for its geometry. Local coordinates.
        parent: another moving part that carries this one."""
        ax = unit(self.dr(axis))
        self.moves[name] = {'kind': kind, 'axis': [round(float(v), 4) + 0.0 for v in ax], 'range': rng, 'rest': rest,
                            'pivot': [float(v) for v in self.pt(pivot)]}
        if parent:
            self.moves[name]['parent'] = parent
        return self.on('move_' + name)

    def anchor(self, name, p):
        self.anchors[name] = [round(float(v), 3) for v in self.pt(p)]

    # -------------------------------------------------------------- raw polygons
    def add(self, mat, verts, faces, uv=None, smooth=50, solid=True):
        """verts local; faces = index lists, wound the same way; solid: turn the faces outwards."""
        P = np.asarray(verts, float) @ self.M[:3, :3].T + self.M[:3, 3]
        if solid:
            c = P.mean(0)
            vol = 0.0
            for f in faces:
                q = P[f] - c
                for k in range(1, len(f) - 1):
                    vol += np.dot(q[0], np.cross(q[k], q[k + 1]))
            if vol < 0:
                faces = [list(f)[::-1] for f in faces]
                uv = [list(u)[::-1] if u else None for u in uv] if uv else None
        p = Prim()
        p.node, p.mat, p.v, p.f, p.uv, p.tag, p.smooth, p.uvs = self.node, mat, P, [list(f) for f in faces], uv, self.tag, smooth, self.uvs
        self.prims.append(p)

    def skin(self, mat, rings, caps=True, closed=True, loop=False, uv=None, smooth=50):
        """Loft over equal-length rings. uv = (list per ring of u per point + closing u, v per ring)."""
        n = len(rings[0])
        m = n if closed else n - 1
        V = [p for r in rings for p in r]
        F, U = [], []
        nr = len(rings)
        for i in range(nr if loop else nr - 1):
            j = (i + 1) % nr
            for k in range(m):
                k1 = (k + 1) % n
                F.append([i * n + k, i * n + k1, j * n + k1, j * n + k])
                if uv:
                    u, v = uv
                    v1 = v[i + 1]
                    U.append([(u[k], v[i]), (u[k + 1], v[i]), (u[k + 1], v1), (u[k], v1)])
        if caps and closed and not loop:
            for i, rev in ((0, True), (nr - 1, False)):
                if (i == 0 and caps == 'end') or (i and caps == 'start'):
                    continue
                idx = [i * n + k for k in range(n)]
                F.append(idx[::-1] if rev else idx)
                if uv:
                    U.append(None)
        self.add(mat, V, F, U if uv else None, smooth)

    # -------------------------------------------------------------- shapes
    def cast(self, mat, poly, lo, hi, axis='z', r=0.0, seg=1, b=0.0, bseg=None, smooth=50):
        """Extruded polygon with rounded corners (r, seg) and bevelled end faces (b, bseg).

        axis 'z': poly = (x, y); 'x': (z, y); 'y': (x, z)."""
        bseg = bseg or seg
        if b > 0:  # an outer corner must be at least as round as the bevel is deep
            P = [np.array(p, float) for p in poly]
            n = len(P)
            area = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n))
            R = [r] * n if np.isscalar(r) else list(r)
            for i in range(n):
                d0, d1 = P[i] - P[i - 1], P[(i + 1) % n] - P[i]
                if (d0[0] * d1[1] - d0[1] * d1[0]) * area > 0:
                    R[i] = max(R[i], b)
            r = R
        pts = rounded(poly, r, seg)

        def pt(u, v, w):
            return {'z': (u, v, w), 'x': (w, v, u), 'y': (u, w, v)}[axis]
        steps = [(b * (1 - math.sin(k / bseg * PI / 2)), b * (1 - math.cos(k / bseg * PI / 2))) for k in range(bseg + 1)] if b > 0 else [(0, 0)]
        lv = [(t, lo + w) for t, w in steps] + [(t, hi - w) for t, w in steps[::-1]]
        self.skin(mat, [[pt(u - ou * t, v - ov * t, w) for u, v, ou, ov in pts] for t, w in lv], smooth=smooth)

    def box(self, mat, c, size, b=0.0, seg=1):
        x, y, z = c
        w, h, d = (s / 2 for s in size)
        self.cast(mat, [(x - w, y - h), (x + w, y - h), (x + w, y + h), (x - w, y + h)], z - d, z + d, 'z', 0, seg, b)

    def bar(self, mat, p, q, w, h=None, up=Y, b=0.0, seg=1):
        """Box member from p to q: w across, h along up."""
        h = w if h is None else h
        P, Q = vec(p), vec(q)
        d = Q - P
        L = np.linalg.norm(d)
        u = vec(up)
        if abs(unit(d).dot(unit(u))) > 0.99:
            u = vec(X) if abs(d[0]) < 0.9 * L else vec(Z)
        with self.at(P, d, u):
            self.box(mat, (L / 2, 0, 0), (L, h, w), b, seg)

    def lathe(self, mat, c, axis, prof, seg=24, caps=True, loop=False, phase=0.0, smooth=50, uv=True):
        """Turned part: prof = [(radius, distance along axis)]."""
        C, d = vec(c), unit(axis)
        x, y = across(d)
        rings, vv, s = [], [], 0.0
        rm = max(p[0] for p in prof)
        for i, (r, t) in enumerate(prof):
            rings.append([C + d * t + (x * math.cos(phase + 2 * PI * k / seg) + y * math.sin(phase + 2 * PI * k / seg)) * max(r, 1e-6) for k in range(seg)])
            if i:
                s += math.hypot(r - prof[i - 1][0], t - prof[i - 1][1])
            vv.append(s)
        vv.append(s + math.hypot(prof[0][0] - prof[-1][0], prof[0][1] - prof[-1][1]))
        self.skin(mat, rings, caps=caps, loop=loop, smooth=smooth, uv=([2 * PI * rm * k / seg for k in range(seg + 1)], vv) if uv else None)

    def disc(self, mat, c, axis, r, t0, t1, seg=24, b=0.0, caps=True, phase=0.0, smooth=50):
        """Short cylinder from t0 to t1 with chamfered rims."""
        p = [(r, t0), (r, t1)] if b <= 0 else [(r - b, t0), (r, t0 + b), (r, t1 - b), (r - b, t1)]
        self.lathe(mat, c, axis, p, seg, caps, phase=phase, smooth=smooth)

    def rod(self, mat, p, q, r, seg=10, b=0.0, caps=True):
        P, Q = vec(p), vec(q)
        self.disc(mat, P, Q - P, r, 0.0, float(np.linalg.norm(Q - P)), seg, b, caps, smooth=75)

    def tube(self, mat, pts, r, seg=10, bend=None, n=3, caps=False):
        """Pipe or hose along pts with swept bends of radius bend."""
        P = [vec(p) for p in pts]
        path = [P[0]]
        for i in range(1, len(P) - 1):
            a0, a1 = P[i - 1] - P[i], P[i + 1] - P[i]
            l0, l1 = np.linalg.norm(a0), np.linalg.norm(a1)
            d0, d1 = a0 / l0, a1 / l1
            ang = math.acos(max(-1, min(1, d0.dot(d1))))
            if ang > math.radians(176):
                path.append(P[i])
                continue
            t = min((3 * r if bend is None else bend) / math.tan(ang / 2), l0 * 0.49, l1 * 0.49)
            s, e = P[i] + d0 * t, P[i] + d1 * t
            R = t * math.tan(ang / 2)
            c = P[i] + unit(d0 + d1) * (R / math.sin(ang / 2))
            u, w = s - c, e - c
            sw = PI - ang
            for k in range(n + 1):
                a = k / n
                path.append(c + (u * math.sin((1 - a) * sw) + w * math.sin(a * sw)) / math.sin(sw) if sw > 1e-4 else s)
        path.append(P[-1])
        self.sweep(mat, path, r, seg, caps)

    def sweep(self, mat, path, r, seg=8, caps=False):
        path = [p for i, p in enumerate(path) if i == 0 or np.linalg.norm(p - path[i - 1]) > 1e-5]
        d = Vector(path[1] - path[0]).normalized()
        x, y = (Vector(v) for v in across(d))
        rings, vv, s = [], [], 0.0
        for i, p in enumerate(path):
            d0 = Vector(path[i] - path[i - 1]).normalized() if i else Vector(path[1] - path[0]).normalized()
            d1 = Vector(path[i + 1] - path[i]).normalized() if i < len(path) - 1 else d0
            m = (d0 + d1).normalized()
            q = d.rotation_difference(m)
            x, y, d = q @ x, q @ y, m
            rr = r[i] if isinstance(r, (list, tuple)) else r
            rings.append([p + np.array(x) * math.cos(2 * PI * k / seg) * rr + np.array(y) * math.sin(2 * PI * k / seg) * rr for k in range(seg)])
            if i:
                s += float(np.linalg.norm(path[i] - path[i - 1]))
            vv.append(s)
        rm = max(r) if isinstance(r, (list, tuple)) else r
        self.skin(mat, rings, caps=caps, smooth=80, uv=([2 * PI * rm * k / seg for k in range(seg + 1)], vv))

    def hose(self, pts, r=0.014, seg=7, n=4, bend=None, ends=True, mat='Rubber', fit='Steel_Bare'):
        """Hydraulic hose through pts (smooth curve) with crimped end fittings."""
        P = [vec(p) for p in pts]
        if len(P) > 2:  # Catmull-Rom
            Q = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
            path = []
            for i in range(1, len(Q) - 2):
                a, b, c, d = Q[i - 1:i + 3]
                for k in range(n):
                    t = k / n
                    path.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
            path.append(P[-1])
        else:
            path = P
        self.sweep(mat, path, r, seg)
        if ends:
            for p, q in ((path[0], path[1]), (path[-1], path[-2])):
                d = unit(q - p)
                self.lathe(fit, p, d, [(r * 1.6, -0.2 * r), (r * 1.6, 1.8 * r), (r * 1.25, 4.6 * r)], 6, caps='start')

    def ringbar(self, mat, c, axis, R, r, seg=20, rseg=6, a0=0.0, a1=None, start=None):
        """Torus (handwheel rim) or, with a1, a bent round bar (lifting eye, U-bolt)."""
        C, d = vec(c), unit(axis)
        x, y = across(d)
        if start is not None:
            x = unit(vec(start) - d * d.dot(vec(start)))
            y = np.cross(d, x)
        full = a1 is None
        a1 = 2 * PI if full else a1
        rings = []
        for i in range(seg if full else seg + 1):
            t = a0 + (a1 - a0) * i / seg
            e = x * math.cos(t) + y * math.sin(t)
            rings.append([C + e * (R + r * math.cos(2 * PI * k / rseg)) + d * r * math.sin(2 * PI * k / rseg) for k in range(rseg)])
        self.skin(mat, rings, caps=not full, loop=full, smooth=80,
                  uv=([2 * PI * r * k / rseg for k in range(rseg + 1)], [R * (a1 - a0) * i / seg for i in range(len(rings) + 1)]))

    def ibeam(self, mat, p, q, h, w, t=None, up=Y):
        """Rolled I-section; p, q on the centre line."""
        t = t or h * 0.09
        P, Q = vec(p), vec(q)
        L = float(np.linalg.norm(Q - P))
        s = t * 0.6
        poly = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, -h / 2 + t), (s, -h / 2 + t), (s, h / 2 - t), (w / 2, h / 2 - t),
                (w / 2, h / 2), (-w / 2, h / 2), (-w / 2, h / 2 - t), (-s, h / 2 - t), (-s, -h / 2 + t), (-w / 2, -h / 2 + t)]
        with self.at(P, Q - P, up):
            self.cast(mat, poly, 0, L, 'x')

    def channel(self, mat, p, q, h, w, t=0.012, up=Y):
        """U-section, open side towards local +Z of the frame (p -> q, up)."""
        P, Q = vec(p), vec(q)
        L = float(np.linalg.norm(Q - P))
        poly = [(0, -h / 2), (w, -h / 2), (w, -h / 2 + t), (t, -h / 2 + t), (t, h / 2 - t), (w, h / 2 - t), (w, h / 2), (0, h / 2)]
        with self.at(P, Q - P, up):
            self.cast(mat, poly, 0, L, 'x')

    # -------------------------------------------------------------- machine parts
    def nut(self, mat, c, axis, r, h, phase=0.0, stud=0.0):
        """Hexagon head or nut on a surface; stud: length of the visible thread."""
        self.lathe(mat, c, axis, [(r, 0), (r, h)], 6, caps='end', phase=phase, uv=False)
        if stud:
            self.lathe(mat, vec(c) + unit(axis) * h, axis, [(r * 0.55, 0), (r * 0.55, stud)], 5, caps='end', uv=False)

    def bolts(self, mat, c, axis, R, n, r, h, phase=0.0, a1=None, stud=0.0):
        C, d = vec(c), unit(axis)
        x, y = across(d)
        for k in range(n):
            t = phase + (2 * PI * k / n if a1 is None else (a1 - phase) * k / max(n - 1, 1))
            self.nut(mat, C + (x * math.cos(t) + y * math.sin(t)) * R, axis, r, h, t, stud)

    def joint(self, mat, c, axis, r, R=None, t=0.032, nb=8, seg=16, bolt='Steel_Bare', hub=0.03, nr=None, plain=False):
        """Bolted flange pair on a pipe of radius r, with weld-neck hubs and a visible gap."""
        R = R or r * 1.9
        d, C = unit(axis), vec(c)
        ch = 0.006
        prof = [(R - ch, -t), (R, -t + ch), (R, -0.004), (R - 0.012, 0), (R, 0.004), (R, t - ch), (R - ch, t)]
        if plain:
            prof = [(R, -t), (R, -0.004), (R - 0.012, 0), (R, 0.004), (R, t)]
        k = r + (R - r) * 0.32
        if hub:
            prof = [(r * 1.02, -t - hub), (k, -t)] + prof + [(k, t), (r * 1.02, t + hub)]
        self.lathe(mat, C, d, prof, seg, caps=not hub, phase=PI / seg)
        nr = nr or R * 0.105
        Rb = r + (R - r) * 0.64
        for s in (-1, 1):
            self.bolts(bolt, C + d * s * t, d * s, Rb, nb, nr, nr * 1.1, PI / nb)

    def half_joint(self, mat, c, axis, r, R=None, t=0.034, nb=8, seg=14, bolt='Steel_Bare'):
        """Flange bolted to the flat face of a block; c on the face, axis points away from the block."""
        R = R or r * 1.9
        self.lathe(mat, c, axis, [(R, 0.002), (R, t)], seg, caps='end', phase=PI / seg)
        self.bolts(bolt, vec(c) + unit(axis) * t, axis, r + (R - r) * 0.64, nb, R * 0.105, R * 0.115, PI / nb)

    def blind(self, mat, c, axis, r, R=None, t=0.032, nb=8, seg=16, bolt='Steel_Bare'):
        """Blind (target) flange on the end of a block or pipe; axis points outwards."""
        R = R or r * 1.9
        self.lathe(mat, c, axis, [(R, 0), (R, t - 0.004), (R - 0.012, t), (R, t + 0.004), (R, 2 * t)], seg, caps='end', phase=PI / seg)
        nr = R * 0.105
        self.bolts(bolt, vec(c) + unit(axis) * 2 * t, axis, r + (R - r) * 0.64, nb, nr, nr * 1.1, PI / nb)

    def handwheel(self, mat, c, axis, R, seg=20, rseg=6, spokes=4, w=0.09, dish=0.18, hub='Steel_Bare', phase=0.0):
        """Dished handwheel; c = centre of the rim plane, the hub sits behind it along -axis."""
        C, d = vec(c), unit(axis)
        x, y = across(d)
        r = R * w
        self.ringbar(mat, C, d, R, r, seg, rseg)
        H = C - d * R * dish
        for k in range(spokes):
            t = 2 * PI * (k + 0.5) / spokes + phase
            e = x * math.cos(t) + y * math.sin(t)
            f = x * math.cos(t + 0.35) + y * math.sin(t + 0.35)
            self.sweep(mat, [H + e * R * 0.12, H + e * R * 0.55 + d * R * 0.02, C + f * R * 0.97], [r * 0.95, r * 0.8, r * 0.75], 5)
        self.lathe(mat, H, d, [(R * 0.19, -R * 0.12), (R * 0.2, R * 0.08), (R * 0.15, R * 0.12)], 9)
        self.nut(hub, H + d * R * 0.12, d, R * 0.1, R * 0.09)

    def eye(self, mat, c, normal, R=0.05, t=0.02, up=Y, seg=10):
        """Pad eye: rounded plate with a hole, standing on c."""
        with self.at(c, np.cross(vec(up), unit(normal)), up):
            n = seg
            out = [(math.cos(PI * k / n) * R, R * 1.1 + math.sin(PI * k / n) * R) for k in range(n + 1)] + [(-R * 1.25, 0), (R * 1.25, 0)]
            m = len(out)
            inn = []
            for k in range(m):
                a = math.atan2(out[k][1] - R * 1.1, out[k][0])
                inn.append((math.cos(a) * R * 0.48, R * 1.1 + math.sin(a) * R * 0.48))
            rings = [[(u, v, w) for u, v in ring] for ring, w in ((out, -t / 2), (out, t / 2), (inn, t / 2), (inn, -t / 2))]
            self.skin(mat, rings, loop=True)

    def gusset(self, mat, p, a, b, t):
        """Triangular stiffener with cut tips: corner p, legs a and b (vectors), thickness t."""
        p, a, b = vec(p), vec(a), vec(b)
        n = unit(np.cross(a, b)) * t / 2
        k = 0.12
        q = [p, p + a, p + a + b * k, p + b + a * k, p + b]
        self.skin(mat, [[v - n for v in q], [v + n for v in q]])

    def gland(self, c, d, r=0.016, mat='Steel_Bare', cable=None, cr=None, n=3):
        """Cable gland on a box, d = direction out of the box; cable: further points of the cable."""
        d = unit(d)
        self.lathe(mat, c, d, [(r, 0), (r, r * 0.9), (r * 0.8, r), (r * 0.6, r * 2.3)], 6, caps='end')
        if cable:
            P = [vec(c) + d * r * 1.5] + [vec(p) for p in cable]
            self.hose(P, cr or r * 0.5, 5, n, ends=False)

    def plate_label(self, c, normal, w=0.14, h=0.08, up=Y, mat='Steel_Bare'):
        """Blank name plate with two rivets."""
        n = unit(normal)
        with self.at(c, np.cross(vec(up), n), up):
            self.box(mat, (0, 0, 0.002), (w, h, 0.008), 0.002)
            for i in (-1, 1):
                self.lathe(mat, (i * (w / 2 - 0.012), 0, 0.005), Z, [(0.006, 0), (0.004, 0.005)], 5, caps='end', uv=False)

    def gauge(self, name, c, face, R=0.075, stem=0.1, up=Y, stem_dir=None, body='Steel_Bare', dial='Interior', needle='Paint_Red', band=None):
        """Pressure gauge with a turning needle (move <name>); c = foot of the stem. band: a yellow arc on the scale between two shares of it."""
        F = unit(face)
        u = vec(up)
        s = unit(stem_dir) if stem_dir is not None else u
        C = vec(c) + s * (stem + R * 0.95)
        self.nut(body, vec(c), s, R * 0.24, R * 0.3)
        self.rod(body, c, vec(c) + s * (stem + R * 0.3), R * 0.13, 7)
        self.nut(body, vec(c) + s * (stem - R * 0.42), s, R * 0.22, R * 0.36)
        with self.at(C, np.cross(u, F), u):
            self.lathe(body, (0, 0, 0), Z, [(R * 0.86, -R * 0.42), (R * 0.96, -R * 0.34), (R * 0.96, R * 0.14), (R * 1.06, R * 0.16), (R * 1.06, R * 0.27), (R * 0.98, R * 0.31), (R * 0.9, R * 0.27), (R * 0.9, R * 0.12)],
                       20, caps='start')
            self.lathe(dial, (0, 0, 0), Z, [(R * 0.93, R * 0.1), (R * 0.93, R * 0.14)], 20, caps='end')
            for k in range(7):  # scale marks without numbers
                a = math.radians(225 - 45 * k)
                e = vec((math.cos(a), math.sin(a), 0))
                self.bar('Rubber', e * R * 0.68 + vec((0, 0, R * 0.142)), e * R * 0.84 + vec((0, 0, R * 0.142)), R * 0.05, R * 0.012, up=Z)
            if band:
                m = 6
                a = [math.radians(225 - 270 * (band[0] + (band[1] - band[0]) * k / m)) for k in range(m + 1)]
                for p, q in zip(a, a[1:]):
                    ring = [vec((math.cos(t) * R * d, math.sin(t) * R * d, 0)) for t, d in ((p, 0.52), (q, 0.52), (q, 0.64), (p, 0.64))]
                    self.skin('Paint_Yellow', [[v + vec((0, 0, R * 0.12)) for v in ring[::-1]], [v + vec((0, 0, R * 0.148)) for v in ring[::-1]]])
            with self.move(name, 'needle', (0, 0, R * 0.19), Z, [0.0, round(-1.5 * PI, 4)]):
                a = math.radians(225)
                e, f = vec((math.cos(a), math.sin(a), 0)), vec((-math.sin(a), math.cos(a), 0))
                z0, z1 = vec((0, 0, R * 0.17)), vec((0, 0, R * 0.205))
                q = [e * R * 0.74, -e * R * 0.2 + f * R * 0.055, -e * R * 0.2 - f * R * 0.055]
                self.skin(needle, [[p + z0 for p in q], [p + z1 for p in q]])
                self.lathe(needle, z0, Z, [(R * 0.1, 0), (R * 0.1, R * 0.06), (R * 0.06, R * 0.08)], 8, caps='end')
            self.anchors[name] = [round(float(v), 3) for v in self.pt((0, R * 1.25, 0))]

    def motor(self, mat, c, axis, R, L, up=Y, ribs=22, seg=24, feet=True, box=1, box_mat=None, cowl='Paint_Dark', foot_drop=None, gland_pts=None, sleek=False):
        """Fan-cooled electric motor. c = drive-end face, axis = from the drive end to the fan."""
        with self.at(c, axis, up):
            f0, f1 = L * 0.13, L * 0.72
            prof = []
            for k in range(ribs):
                a = 2 * PI * k / ribs
                da = PI / ribs
                for w, r in ((-0.92, 0.86), (-0.22, 0.985), (0.22, 0.985), (0.92, 0.86)) if not sleek else ((-0.5, 0.88), (0.5, 0.98)):
                    prof.append((math.cos(a + da * w) * R * r, math.sin(a + da * w) * R * r))
            self.skin(mat, [[(x, v, u) for u, v in prof] for x in (f0, f1)], caps=False, smooth=20)
            self.lathe(mat, (0, 0, 0), X, [(R * 0.55, 0), (R * 0.9, L * 0.045), (R, L * 0.075), (R, f0 + 0.006), (R * 0.84, f0 + 0.006)], seg, caps='start')
            self.lathe(cowl, (0, 0, 0), X, [(R * 0.84, f1 - 0.006), (R * 1.0, f1 - 0.006), (R * 1.0, L * 0.95), (R * 0.94, L * 0.99), (R * 0.8, L), (R * 0.78, L - 0.014), (0, L - 0.014)], seg, caps=False)
            for k in range(2):  # grille rings and bars of the fan cowl
                rr = R * (0.55 - 0.25 * k)
                self.lathe(mat, (0, 0, 0), X, [(rr - R * 0.025, L - 0.014), (rr, L), (rr + R * 0.025, L - 0.014)], max(8, seg - 8 * k - 8), caps=False)
            for k in range(4):
                a = PI * k / 4
                e = vec((0, math.cos(a), math.sin(a))) * R * 0.78
                self.bar(mat, -e + vec((L - 0.004, 0, 0)), e + vec((L - 0.004, 0, 0)), R * 0.035, 0.008, up=X)
            if feet:
                drop = foot_drop or R * 1.12
                for s in (-1, 1):
                    z = s * R * 0.66
                    self.cast(mat, [(z - s * R * 0.18, -R * 0.62), (z + s * R * 0.12, -R * 0.42), (z + s * R * 0.22, -drop), (z - s * R * 0.2, -drop)], f0 + 0.01, f1 - 0.01, 'x', b=0.004)
                    self.box(mat, ((f0 + f1) / 2, -drop + R * 0.05, z + s * R * 0.1), (f1 - f0 + 0.02, R * 0.1, R * 0.5))
                    for x in (f0 + L * 0.06, f1 - L * 0.06):
                        self.nut('Steel_Bare', (x, -drop + R * 0.1, z + s * R * 0.22), Y, R * 0.07, R * 0.07)
            self.eye(mat, ((f0 + f1) / 2 + L * 0.1, R * 0.95, 0), X, R * 0.13, R * 0.07, seg=5)
            if box:
                w, h, d = L * 0.3, R * 0.5, R * 0.62
                with self.at(((f0 + f1) / 2 - L * 0.08, R * 0.55, box * R * 0.72), X, unit((0, 1, box * 1.0))):
                    m2 = box_mat or mat
                    self.box(m2, (0, h * 0.35, 0), (w * 0.8, h * 0.8, d * 0.8))
                    self.box(m2, (0, h * 0.75, 0), (w, h * 0.55, d), 0.008)
                    self.box(m2, (0, h * 1.06, 0), (w * 1.05, h * 0.09, d * 1.05), 0.006)
                    for i in (-1, 1):
                        for j in (-1, 1):
                            self.nut('Steel_Bare', (i * w * 0.42, h * 1.1, j * d * 0.42), Y, R * 0.035, R * 0.03)
                    for k, i in enumerate((-0.24, 0.24)):
                        g = (gland_pts or [None, None])[k]
                        Mi = np.linalg.inv(self.M)
                        loc = [Mi[:3, :3] @ vec(p) + Mi[:3, 3] for p in g] if g else None
                        self.gland((i * w, h * 0.72, box * d * 0.5), (0, 0, box), max(0.014, R * 0.07), cable=loc)

    def small_motor(self, mat, c, axis, R, L, up=Y, seg=16, box=1, cable=None, foot=None):
        """Simplified fan-cooled motor for the smaller drives; arguments as for motor()."""
        with self.at(c, axis, up):
            n, f0, f1 = 10, L * 0.12, L * 0.72
            prof = [(math.cos(2 * PI * (k + w) / n) * R * r, math.sin(2 * PI * (k + w) / n) * R * r) for k in range(n) for w, r in ((0.0, 0.88), (0.42, 0.88), (0.5, 0.99), (0.92, 0.99))]
            self.skin(mat, [[(x, v, u) for u, v in prof] for x in (f0, f1)], caps=False, smooth=20)
            self.lathe(mat, (0, 0, 0), X, [(R * 0.8, 0), (R, L * 0.05), (R, f0 + 0.004), (R * 0.84, f0 + 0.004)], seg, caps=False)
            self.lathe(mat, (0, 0, 0), X, [(R, f1), (R, L * 0.93), (R * 0.84, L), (R * 0.8, L - 0.012)], seg, caps='end')
            for k in range(2):
                e = vec((0, math.cos(PI * k / 2), math.sin(PI * k / 2))) * R * 0.8
                self.bar(mat, -e + vec((L - 0.005, 0, 0)), e + vec((L - 0.005, 0, 0)), R * 0.07, 0.006, up=X)
            if foot:
                for z in (-1, 1):
                    self.cast(mat, [(z * R * 0.5, -R * 0.7), (z * R * 0.75, -R * 0.55), (z * R * 1.05, -foot), (z * R * 0.55, -foot)], f0 + 0.02, f1 - 0.02, 'x')
            with self.at(((f0 + f1) / 2, R * 0.6, box * R * 0.72), X, unit((0, 1, box))):
                self.box(mat, (0, R * 0.12, 0), (L * 0.2, R * 0.4, R * 0.5))
                self.box(mat, (0, R * 0.36, 0), (L * 0.26, R * 0.22, R * 0.62))
                Mi = np.linalg.inv(self.M)
                loc = [Mi[:3, :3] @ vec(p) + Mi[:3, 3] for p in cable] if cable else None
                self.gland((0, R * 0.34, box * R * 0.3), (0, 0, box), max(0.014, R * 0.09), cable=loc, n=2)

    # ------------------------------------------------------------------ bake
    def finish(self, out, rays=48, refine=0.16, skip_bounds=(), report=True):
        nodes = []
        for p in self.prims:
            if p.node not in nodes:
                nodes.append(p.node)
        G = {}
        statics = [p for p in self.prims if p.node == 'static']
        spin = [p for p in self.prims if p.node != 'static' and self.moves[p.node[5:]]['kind'] in ('spin', 'wheel', 'needle', 'slide')]
        G['static'] = _bake(statics, spin, self.occ, self.floor, self.ao, rays, refine)
        for n in nodes:
            if n != 'static':
                G[n] = _bake([p for p in self.prims if p.node == n], [], [], None, self.ao, rays, refine * 0.5)
        meshes = {}
        for n, parts in G.items():
            for mat, m in parts.items():
                meshes[(n, mat)] = m
        os.makedirs(out, exist_ok=True)
        path = os.path.join(out, self.name + '.glb')
        piv = {'move_' + k: v['pivot'] for k, v in self.moves.items()}
        tris = _write(path, meshes, piv, {'move_' + k: 'move_' + v['parent'] for k, v in self.moves.items() if 'parent' in v})
        lo = np.min([m['pos'].min(0) for k, m in meshes.items() if k[1] not in skip_bounds], 0)
        hi = np.max([m['pos'].max(0) for k, m in meshes.items() if k[1] not in skip_bounds], 0)
        moves = {k: {**v, 'nodes': [f'{n}__{m}' for n, m in meshes if n == 'move_' + k]} for k, v in self.moves.items()}
        doc = write_info(path[:-4] + '.json', self.name, self.title, lo, hi, moves, self.anchors, self.view, self.groups, self.extra)
        if report:
            tags = {}
            for parts in G.values():
                for m in parts.values():
                    for t, c in m['tags'].items():
                        tags[t] = tags.get(t, 0) + c
            mats = sorted({k[1] for k in meshes})
            print(f'{self.name}: {tris} tris, {len(meshes)} nodes, {len(mats)} materials {mats}, {os.path.getsize(path) / 1024:.0f} KB, bounds {doc["bounds"]}')
            print('   ', dict(sorted(tags.items(), key=lambda v: -v[1])))
        return tris


def _ray_set(n):
    out = []
    for i in range(n):
        phi = i * 2.399963
        r = math.sqrt((i + 0.5) / n)
        out.append((r * math.cos(phi), r * math.sin(phi), math.sqrt(1 - r * r)))
    return np.array(out)


def _sphere_set(n):
    out = []
    for i in range(n):
        phi = i * 2.399963
        z = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(1 - z * z)
        out.append(Vector((r * math.cos(phi), r * math.sin(phi), z)))
    return out


def _triangulate(p):
    """Prim -> welded vertices, triangles, corner index in the polygon, polygon id, polygon normals and areas."""
    key = np.round(p.v * 1e6).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    V = p.v[first]
    T, C, F, FN, FA = [], [], [], [], []
    for fi, f in enumerate(p.f):
        q = p.v[f]
        nr = np.zeros(3)
        for k in range(len(f)):
            nr += np.cross(q[k], q[(k + 1) % len(f)])
        a = np.linalg.norm(nr) / 2
        if a < 1e-10:
            FN.append(np.zeros(3))
            FA.append(0.0)
            continue
        n = nr / (2 * a)
        FN.append(n)
        FA.append(a)
        if len(f) == 3:
            ts = [(0, 1, 2)]
        elif len(f) == 4:
            ts = [(0, 1, 2), (0, 2, 3)] if np.linalg.norm(q[0] - q[2]) <= np.linalg.norm(q[1] - q[3]) + 1e-9 else [(0, 1, 3), (1, 2, 3)]
        else:
            ts = tessellate_polygon([[Vector(v) for v in q]])
        for t in ts:
            i = [int(inv[f[k]]) for k in t]
            if len(set(i)) < 3:
                continue
            e = np.cross(V[i[1]] - V[i[0]], V[i[2]] - V[i[0]])
            if np.linalg.norm(e) < 1e-10:
                continue
            t = list(t)
            if e.dot(n) < 0:
                i, t = i[::-1], t[::-1]
            T.append(i)
            C.append(t)
            F.append(fi)
    return V, T, C, F, FN, FA


def _bake(prims, others, boxes, floor, dist, rays, refine):
    V, T, CN, UV, PR = [], [], [], [], []  # vertices, triangles, corner normals, corner uv, prim
    base = 0
    for pi, p in enumerate(prims):
        v, t, c, f, fn, fa = _triangulate(p)
        by = [set() for _ in v]
        for tri, fi in zip(t, f):
            for i in tri:
                by[i].add(fi)
        by = [sorted(s) for s in by]
        lim = math.cos(math.radians(p.smooth))
        us = p.uvs / UV_SCALE.get(p.mat, 2.0)
        for tri, cor, fi in zip(t, c, f):
            n = fn[fi]
            cn, uv = [], []
            for i, k in zip(tri, cor):
                w = np.zeros(3)
                for g in by[i]:
                    if fn[g].dot(n) > lim:
                        w += fn[g] * fa[g] ** 1.5
                cn.append(w / max(np.linalg.norm(w), 1e-12))
                if p.uv and p.uv[fi]:
                    uv.append((p.uv[fi][k][0] * us, p.uv[fi][k][1] * us))
                else:
                    ax = int(np.argmax(np.abs(n) + np.array([0, 1e-6, 0])))
                    q = v[i]
                    uv.append(tuple(np.array({1: (q[0], -q[2]), 0: (-q[2], q[1]), 2: (q[0], q[1])}[ax]) * us))
            T.append([i + base for i in tri])
            CN.append(cn)
            UV.append(uv)
            PR.append(pi)
        V.append(v)
        base += len(v)
    V = np.concatenate(V)
    # occluders: the model itself, the other nodes, the floor and helper boxes
    ov, ot = [V], [T]
    nb = len(V)
    for p in others:
        v, t, *_ = _triangulate(p)
        ov.append(v)
        ot.append([[i + nb for i in tri] for tri in t])
        nb += len(v)
    n_solid = sum(len(t) for t in ot)
    for lo, hi in boxes:
        c = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
        q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        ov.append(np.array(c, float))
        ot.append([[nb + a for a in t] for f in q for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))])
        nb += 8
    if floor is not None:
        R = 300.0
        ov.append(np.array([(-R, floor, -R), (R, floor, -R), (R, floor, R), (-R, floor, R)], float))
        ot.append([[nb, nb + 2, nb + 1], [nb, nb + 3, nb + 2]])
    allv = [tuple(q) for v in ov for q in v]
    tree = BVHTree.FromPolygons(allv, [tuple(t) for q in ot for t in q])
    del n_solid

    # --- triangles nobody can see: every ray from them first meets the inside of another part
    dirs = _sphere_set(16)
    bary = np.array([[1, 1, 1], [8, 1, 1], [1, 8, 1], [1, 1, 8], [5, 5, 1], [1, 5, 5], [5, 1, 5]], float)
    bary /= bary.sum(1)[:, None]
    keep = []
    for ti, t in enumerate(T):
        P = V[t]
        n = np.cross(P[1] - P[0], P[2] - P[0])
        n /= np.linalg.norm(n)
        if floor is not None and n[1] < -0.95 and P[:, 1].max() < floor + 0.02:
            continue
        seen = False
        for b in bary:
            o = Vector(b @ P + n * 0.0015)
            for d in dirs:
                h = tree.ray_cast(o, d)
                if h[0] is None or h[1].dot(d) < 0:
                    seen = True
                    break
            if seen:
                break
        if seen:
            keep.append(ti)
    T, CN, UV, PR = ([q[i] for i in keep] for q in (T, CN, UV, PR))
    V = [np.array(v) for v in V]

    # --- ambient occlusion per (vertex, normal)
    hemi = _ray_set(rays)
    memo = {}

    def ao(vid, n, cen):
        k = (vid, round(n[0], 1), round(n[1], 1), round(n[2], 1))
        if k in memo:
            return memo[k]
        P = V[vid]
        pull = cen - P
        L = np.linalg.norm(pull)
        pull = pull - n * pull.dot(n)
        pl = np.linalg.norm(pull)
        pull = pull / pl if pl > 1e-9 else pull * 0
        x, y = across(n)
        D = hemi @ np.stack([x, y, n], 0)
        occ = 0.0
        for step in (min(0.004, L * 0.3), min(0.02, L * 0.4), min(0.06, L * 0.5), min(0.2, L * 0.7), L * 0.9):
            o = Vector(P + n * 0.004 + pull * step)
            occ, inside = 0.0, 0
            for d in D:
                dv = Vector(d)
                h = tree.ray_cast(o, dv, dist)
                if h[0] is None:
                    continue
                if h[1].dot(dv) > 0:
                    inside += 1
                occ += (1 - h[3] / dist) ** 0.8
            if inside < rays * 0.25:
                break
        else:
            occ = min(occ, rays * 0.6)
        memo[k] = max(0.25, 1 - 0.95 * occ / rays)
        return memo[k]

    cen = [np.mean([V[i] for i in t], 0) for t in T]
    A = [[ao(t[k], CN[i][k], cen[i]) for k in range(3)] for i, t in enumerate(T)]

    # --- split edges where the straight blend between the two corners is wrong
    if refine > 0:
        budget = int(len(T) * refine)
        edges = {}
        for i, t in enumerate(T):
            for k in range(3):
                edges.setdefault(tuple(sorted((t[k], t[(k + 1) % 3]))), set()).add(i)
        pos_id = {}
        heap = []

        def test(e):
            a, b = e
            L = np.linalg.norm(V[a] - V[b])
            if L < 0.09:
                return
            m = pos_id.get(e)
            if m is None:
                m = pos_id[e] = len(V)
                V.append((V[a] + V[b]) / 2)
            worst = 0.0
            for i in edges.get(e, ()):
                ka, kb = T[i].index(a), T[i].index(b)
                n = unit(CN[i][ka] + CN[i][kb])
                worst = max(worst, abs(ao(m, n, cen[i]) - (A[i][ka] + A[i][kb]) / 2))
            s = worst * min(L, 0.8)
            if worst > 0.05 and s > 0.012:
                heapq.heappush(heap, (-s, e))
        for e in sorted(edges):
            test(e)
        while heap and budget > 0:
            _, e = heapq.heappop(heap)
            if e not in edges:
                continue
            a, b = e
            m = pos_id[e]
            touched = set()
            for i in sorted(edges.pop(e)):
                t = T[i]
                ka = t.index(a)
                kb = t.index(b)
                kc = 3 - ka - kb
                n = unit(CN[i][ka] + CN[i][kb])
                am = ao(m, n, cen[i])
                um = tuple((np.array(UV[i][ka]) + np.array(UV[i][kb])) / 2)
                j = len(T)
                tb, cb, ub, ab = list(t), list(CN[i]), list(UV[i]), list(A[i])
                tb[ka], cb[ka], ub[ka], ab[ka] = m, n, um, am
                t = list(t)
                CN[i], UV[i], A[i] = list(CN[i]), list(UV[i]), list(A[i])
                t[kb], CN[i][kb], UV[i][kb], A[i][kb] = m, n, um, am
                c = t[kc]
                T[i] = t
                T.append(tb)
                CN.append(cb)
                UV.append(ub)
                A.append(ab)
                PR.append(PR[i])
                cen[i] = np.mean([V[q] for q in t], 0)
                cen.append(np.mean([V[q] for q in tb], 0))
                bc = tuple(sorted((b, c)))
                edges[bc].discard(i)
                edges[bc].add(j)
                edges.setdefault(tuple(sorted((m, c))), set()).update((i, j))
                edges.setdefault(tuple(sorted((a, m))), set()).add(i)
                edges.setdefault(tuple(sorted((m, b))), set()).add(j)
                touched.update((tuple(sorted((m, c))), tuple(sorted((a, m))), tuple(sorted((m, b)))))
                budget -= 1
            for q in sorted(touched):
                test(q)

    out = {}
    for mat in sorted({p.mat for p in prims}):
        sel = [i for i in range(len(T)) if prims[PR[i]].mat == mat]
        if not sel:
            continue
        idx, seen, pos, nrm, uvs, col, tags = [], {}, [], [], [], [], {}
        for i in sel:
            tg = prims[PR[i]].tag
            tags[tg] = tags.get(tg, 0) + 1
            for k in range(3):
                P, n, u, a = V[T[i][k]], CN[i][k], UV[i][k], A[i][k]
                key = (tuple(np.round(P * 2e4).astype(int)), tuple(np.round(n * 100).astype(int)), round(u[0] * 800), round(u[1] * 800), round(a * 128))
                if key not in seen:
                    seen[key] = len(pos)
                    pos.append(P)
                    nrm.append(n)
                    uvs.append(u)
                    col.append(a)
                idx.append(seen[key])
        out[mat] = {'pos': np.array(pos), 'nrm': np.array(nrm), 'uv': np.array(uvs), 'ao': np.array(col), 'idx': np.array(idx), 'tags': tags}
    return out


def _write(path, meshes, pivots, carried=None):
    from build_rig import MATS, srgb
    blob = bytearray()
    views, accs, gm, nodes = [], [], [], []
    names = sorted({k[1] for k in meshes})

    def view(data, target, stride=None):
        while len(blob) % 4:
            blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), 'target': target}
        if stride:
            v['byteStride'] = stride
        blob.extend(data)
        views.append(v)
        return len(views) - 1

    total = 0
    for (node, mat), m in sorted(meshes.items(), key=lambda k: (k[0][0] != 'static', k[0])):
        piv = np.array(pivots.get(node, (0, 0, 0)), float)
        pos = (m['pos'] - piv).astype('<f4')
        n = len(pos)
        nrm = np.zeros((n, 4), 'i1')
        nn = m['nrm'] / np.maximum(np.linalg.norm(m['nrm'], axis=1), 1e-9)[:, None]
        nrm[:, :3] = np.clip(np.round(nn * 127), -127, 127)
        col = np.full((n, 4), 255, 'u1')
        col[:, :3] = np.round(m['ao'] * 255).astype('u1')[:, None]
        at = {}
        for key, data, stride, extra in (
                ('POSITION', pos.tobytes(), None, {'componentType': 5126, 'type': 'VEC3', 'min': [float(v) for v in pos.min(0)], 'max': [float(v) for v in pos.max(0)]}),
                ('NORMAL', nrm.tobytes(), 4, {'componentType': 5120, 'normalized': True, 'type': 'VEC3'}),
                ('TEXCOORD_0', m['uv'].astype('<f4').tobytes(), None, {'componentType': 5126, 'type': 'VEC2'}),
                ('COLOR_0', col.tobytes(), None, {'componentType': 5121, 'normalized': True, 'type': 'VEC4'})):
            accs.append({'bufferView': view(data, 34962, stride), 'count': n, **extra})
            at[key] = len(accs) - 1
        idx = m['idx'].astype('<u2' if n < 65536 else '<u4')
        accs.append({'bufferView': view(idx.tobytes(), 34963), 'componentType': 5123 if n < 65536 else 5125, 'count': len(idx), 'type': 'SCALAR'})
        total += len(idx) // 3
        name = f'{node}__{mat}'
        gm.append({'name': name, 'primitives': [{'attributes': at, 'indices': len(accs) - 1, 'material': names.index(mat)}]})
        nd = {'name': name, 'mesh': len(gm) - 1}
        by = (carried or {}).get(node)
        step = piv - np.array(pivots[by], float) if by else piv
        if np.any(step):
            nd['translation'] = [round(float(v), 6) for v in step]
        nodes.append(nd)
    while len(blob) % 4:
        blob.append(0)
    first, inner = {}, set()  # a carried part hangs on the first mesh of the part that carries it
    for i, nd in enumerate(nodes):
        first.setdefault(nd['name'].split('__')[0], i)
    for i, nd in enumerate(nodes):
        by = (carried or {}).get(nd['name'].split('__')[0])
        if by:
            nodes[first[by]].setdefault('children', []).append(i)
            inner.add(i)
    doc = {'asset': {'version': '2.0', 'generator': 'Upstream Engineering Simulator hero_mesh.py'},
           'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
           'scene': 0, 'scenes': [{'nodes': [i for i in range(len(nodes)) if i not in inner]}], 'nodes': nodes, 'meshes': gm,
           'materials': [{'name': n, 'pbrMetallicRoughness': {'baseColorFactor': srgb(MATS[n][0]), 'metallicFactor': MATS[n][1], 'roughnessFactor': MATS[n][2]}} for n in names],
           'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)))
        fh.write(struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    return total
