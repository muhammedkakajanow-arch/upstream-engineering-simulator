"""Procedural drilling-site assets: everything around the rig (camp, yard, vehicles, crew).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_site.py [output_dir]     # default public/assets3d/models

Outputs (glTF 2.0 binary, Y-up, metres):
    site_main.glb      one-off static geometry, nodes "<zone>__Site_VC" with the zones well,
                       mud, camp, yard, pit, field (frustum culling), far_choke (simple choke
                       manifold, hidden near its close-up model), plus camp__Site_Window
                       and camp__Lamp with the few window and lamp quads of all zones
    site_kit.glb       repeated parts, each once at the origin, nodes "<kit>__<material>"
    site_details.json  placements of the kit parts, schema use.rig-details/1 (same format and
                       runtime path as rig_details.json)
    crew.glb           one worker in five rigid parts for instanced animation
    site_layout.json   key points: lamps, smoke, windsock, flare tip, footprints, vehicle sizes

Conventions: vehicles point along +X with the origin on the ground at the centre; the door
side of a camp wagon is +Z. Colours, dirt and ambient occlusion are painted into COLOR_0
(see site_mesh.py); there are no textures.

ENGINEERING STATUS: every shape, size, route and position is ILLUSTRATIVE (Class C). They are
chosen to look plausible for a generic land drilling site. They are not a piping, lifting,
fire-protection, electrical or site-layout design, carry no ratings and reproduce no
manufacturer's product. No third-party geometry is used.
"""
import json
import math
import os
import re
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
OUT = os.path.abspath(_args[-1]) if _args else os.path.normpath(os.path.join(HERE, '../../public/assets3d/models'))
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0], OUT]  # build_rig reads its output directory at import time

import bpy  # noqa: E402,F401  (must precede bmesh)
import numpy as np  # noqa: E402
from mathutils import Quaternion, Vector  # noqa: E402

import build_rig as rig  # noqa: E402
from build_rig import beam, cyl, ring, rod, sphere  # noqa: E402
from site_mesh import B, SiteAsset, bake, cord, lathe, line, loft, prism, quad, sag, slab, tube, write_glb  # noqa: E402

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
NX, NZ = (-1, 0, 0), (0, 0, -1)
PI = math.pi
N90 = PI / 2  # yaw that turns local +X to world -Z (north)
GATE_OPEN = 1.36  # rad, raised barrier arm

LAYOUT = {'units': 'm', 'class': 'C (illustrative)', 'lamps': [], 'doorLamps': [], 'smoke': [],
          # stacks of the generator houses in rig_main.glb (build_rig.build_container)
          'rigExhausts': [[x, 4.3, z] for z in (-5.5, -1.8, 1.9) for x in (-31.0, -27.0)]}
HEAD = {}  # kit -> two headlight points
PUTS = []  # (kit, position, quaternion, plan key)


def put(kit, x, z, y=0.0, yaw=0.0, s=1.0, key=None, lift=0.0):
    """One kit instance; yaw in radians about +Y, then lift about the part's own Z axis."""
    q = Quaternion(Y, yaw) @ Quaternion(Z, lift)
    rig.DETAILS.setdefault(kit, []).append([round(v, 4) for v in (x, y, z, q.x, q.y, q.z, q.w, s)])
    PUTS.append((kit, (x, y, z), q, key))


# ================================================================ small parts
def box(a, mat, c, size, yaw=0.0, node='static', bevel=0.0):
    """build_rig.box; with bevel > 0 the chamfered box is written out face by face, because
    Blender's bevel operator returns its faces in a different order on every run."""
    if bevel <= 0:
        rig.box(a, mat, c, size, yaw, node)
        return
    bm = a.bm(node, mat)
    cy, sy = math.cos(yaw), math.sin(yaw)
    h = [v / 2 for v in size]
    vs = {}
    for sg in [(i, j, k) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]:
        for ax in range(3):  # corner vertex on the face normal to 'ax'
            x, y, z = (sg[i] * (h[i] - (0 if i == ax else bevel)) for i in range(3))
            vs[sg, ax] = bm.verts.new(B((c[0] + cy * x + sy * z, c[1] + y, c[2] - sy * x + cy * z)))

    def sign(ax, s, u=0, v=0):
        o = [0, 0, 0]
        o[ax], o[(ax + 1) % 3], o[(ax + 2) % 3] = s, u, v
        return tuple(o)
    faces = []
    for ax in range(3):
        for s in (-1, 1):  # sides
            faces.append([vs[sign(ax, s, u, v), ax] for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        b = (ax + 1) % 3  # chamfers between the faces normal to ax and to b
        for s in (-1, 1):
            for t in (-1, 1):
                p, q = sign(ax, s, t, -1), sign(ax, s, t, 1)
                faces.append([vs[p, ax], vs[q, ax], vs[q, b], vs[p, b]])
    for sg in [(i, j, k) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]:
        faces.append([vs[sg, ax] for ax in range(3)])
    C = B(c)
    for f in faces:
        n = (f[1].co - f[0].co).cross(f[2].co - f[0].co)
        bm.faces.new(f if n.dot(f[0].co + f[2].co - 2 * C) > 0 else f[::-1])


def flange(a, p, d, r, t=0.045, col='grey', bolts=0, seg=12, k=1.9):
    """Flange pair face at p; d = pipe direction."""
    P, D = Vector(p), Vector(d).normalized()
    R = r * k
    rod(a, col, tuple(P - D * t), tuple(P + D * t), R, seg, caps=True)
    if bolts:
        u = D.orthogonal().normalized()
        v = D.cross(u)
        for i in range(bolts):
            t0 = 2 * PI * (i + 0.5) / bolts
            c = P + (u * math.cos(t0) + v * math.sin(t0)) * (R * 0.82)
            rod(a, 'steel', tuple(c - D * (t + 0.018)), tuple(c + D * (t + 0.018)), R * 0.1, 4, caps=True)


def handwheel(a, c, axis, R, col='dark', seg=12, spokes=3):
    """Rim of square section plus spokes; the wheel plane is normal to axis."""
    C, D = Vector(c), Vector(axis).normalized()
    u = D.orthogonal().normalized()
    v = D.cross(u)
    w = R * 0.1
    rings = []
    for dr, dd in ((-w, 0), (0, -w), (w, 0), (0, w)):
        rings.append([tuple(C + D * dd + (u * math.cos(2 * PI * k / seg) + v * math.sin(2 * PI * k / seg)) * (R + dr))
                      for k in range(seg)])
    loft(a, col, rings + [rings[0]], caps=False)
    for i in range(spokes):
        t = 2 * PI * i / spokes
        e = C + (u * math.cos(t) + v * math.sin(t)) * R
        rod(a, col, tuple(C), tuple(e), w * 0.8, 4)
    rod(a, col, tuple(C - D * w * 1.6), tuple(C + D * w * 1.6), R * 0.2, 8, caps=True)


def gate_valve(a, c, axis, stem, r, col='red', wheel=0.19, bolts=8, out=0.5):
    """Slab-type gate valve: block body, bonnet, stem, handwheel, two bolted end flanges."""
    C, D, S = Vector(c), Vector(axis).normalized(), Vector(stem).normalized()
    b = r * 3.4
    beam(a, col, tuple(C - S * b * 0.75), tuple(C + S * b * 0.55), b, b, up=tuple(D))
    for s in (-1, 1):
        rod(a, col, tuple(C + D * s * b * 0.4), tuple(C + D * s * (b * 0.5 + 0.07)), r * 1.35, 10)
        flange(a, tuple(C + D * s * (b * 0.5 + 0.09)), tuple(D), r, 0.03, col, bolts)
    t0 = b * 0.55
    lathe(a, col, tuple(C + S * t0), tuple(S), [(r * 1.9, 0), (r * 1.9, 0.045), (r * 1.15, 0.05), (r * 1.0, 0.16), (r * 0.6, 0.2)], 10)
    rod(a, 'steel', tuple(C + S * (t0 + 0.18)), tuple(C + S * (out + 0.03)), r * 0.35, 6)
    handwheel(a, tuple(C + S * out), tuple(S), wheel)


def choke_valve(a, c, axis, stem, r, hydraulic=False):
    """Adjustable choke: large round body across the run, long bonnet, small wheel or actuator."""
    C, D, S = Vector(c), Vector(axis).normalized(), Vector(stem).normalized()
    lathe(a, 'red', tuple(C), tuple(S), [(r * 2.1, -0.17), (r * 2.4, -0.13), (r * 2.4, 0.13), (r * 2.1, 0.17)], 14)
    for s in (-1, 1):
        rod(a, 'red', tuple(C + D * s * r * 1.8), tuple(C + D * s * 0.24), r * 1.35, 10)
        flange(a, tuple(C + D * s * 0.25), tuple(D), r, 0.03, 'red', 8)
    lathe(a, 'dgrey', tuple(C), tuple(S), [(r * 1.7, 0.17), (r * 1.7, 0.22), (r * 1.05, 0.23), (r * 1.05, 0.38)], 10)
    if hydraulic:
        lathe(a, 'yellow', tuple(C), tuple(S), [(r * 1.3, 0.38), (r * 1.5, 0.4), (r * 1.5, 0.66), (r * 1.3, 0.68)], 12)
        rod(a, 'steel', tuple(C + S * 0.68), tuple(C + S * 0.76), r * 0.5, 8, caps=True)
        for k in (0.44, 0.62):
            q = C + S * k + Vector(Y) * r * 1.5
            rod(a, 'black', tuple(q), tuple(q + Vector(Y) * 0.09), 0.018, 6)
    else:
        rod(a, 'steel', tuple(C + S * 0.38), tuple(C + S * 0.56), r * 0.4, 6)
        handwheel(a, tuple(C + S * 0.55), tuple(S), 0.14, spokes=3)


def gauge(a, c, face, h=0.2):
    """Dial gauge on a stem above c, dial towards 'face'."""
    x, y, z = c
    F = Vector(face).normalized()
    rod(a, 'steel', (x, y, z), (x, y + h, z), 0.014, 6)
    C = Vector((x, y + h + 0.06, z))
    rod(a, 'dark', tuple(C - F * 0.02), tuple(C + F * 0.03), 0.075, 12, caps=True)
    u = Vector(Y).cross(F).normalized()
    quad(a, 'white', [tuple(C + F * 0.03 + (u * math.cos(t) + Vector(Y) * math.sin(t)) * 0.06) for t in [k * PI / 5 for k in range(10)]], tuple(F), 0.003)


def ibeam(a, col, p, q, h, w):
    """I-section between two points of equal height; p, q on the bottom centre line."""
    P, Q = Vector(p), Vector(q)
    t = h * 0.12
    for y in (t / 2, h - t / 2):
        beam(a, col, (P.x, P.y + y, P.z), (Q.x, Q.y + y, Q.z), w, t)
    beam(a, col, (P.x, P.y + h / 2, P.z), (Q.x, Q.y + h / 2, Q.z), w * 0.22, h - 2 * t)


def guard(a, p, q, h=1.05, col='yellow', step=1.6, toe=True):
    """Handrail with posts, both rails and a toe board (one-off, merged)."""
    P, Q = Vector(p), Vector(q)
    n = max(1, math.ceil((Q - P).length / step))
    for i in range(n + 1):
        c = P.lerp(Q, i / n)
        rod(a, col, tuple(c), (c.x, c.y + h, c.z), 0.022, 5)
    for hh in (h, h * 0.55):
        rod(a, col, (P.x, P.y + hh, P.z), (Q.x, Q.y + hh, Q.z), 0.022, 5)
    if toe:
        beam(a, col, (P.x, P.y + 0.06, P.z), (Q.x, Q.y + 0.06, Q.z), 0.012, 0.1)


def ladder(a, foot, top, out, w=0.42, col='yellow', pitch=0.32, landing=None):
    """Ladder in the vertical plane whose climber side is 'out' (horizontal). landing: height of the floor one steps
    onto between the stiles; there are no rungs above it (1h.5)."""
    P, Q, O = Vector(foot), Vector(top), Vector(out).normalized()
    s = O.cross(Vector(Y)).normalized() * (w / 2)
    for k in (-1, 1):
        beam(a, col, tuple(P + s * k), tuple(Q + s * k), 0.05, 0.03, up=tuple(O))
    n = int(((Q - P).length if landing is None else landing - P.y + 0.02) / pitch)
    for i in range(1, n + 1):
        c = P.lerp(Q, i * pitch / (Q - P).length)
        rod(a, col, tuple(c - s), tuple(c + s), 0.014, 4)


def pipe_stand(a, x, z, y, r, along='x', base=0.0):
    """Post with foot plate and saddle carrying a pipe of radius r whose axis is at height y."""
    box(a, 'dgrey', (x, base + 0.02, z), (0.32, 0.04, 0.32))
    box(a, 'dgrey', (x, (base + y - r - 0.04) / 2, z), (0.07, y - r - 0.04 - base, 0.07))
    sz = (0.09, 0.05, r * 3.4) if along == 'x' else (r * 3.4, 0.05, 0.09)
    box(a, 'dgrey', (x, y - r - 0.02, z), sz)
    d = Z if along == 'x' else X
    for s in (-1, 1):
        rod(a, 'steel', (x + d[0] * s * r * 1.25, y - r - 0.02, z + d[2] * s * r * 1.25),
            (x + d[0] * s * r * 1.25, y + r * 0.5, z + d[2] * s * r * 1.25), 0.012, 4)


def sleeper(a, x, z, y, r, yaw=0.0):
    """Low timber sleeper with a chock under a ground line of radius r at height y."""
    a.vary(0.12)
    c, s = math.cos(yaw), math.sin(yaw)
    top = y - r
    beam(a, 'dwood', (x - c * 0.45, top / 2, z + s * 0.45), (x + c * 0.45, top / 2, z - s * 0.45), 0.2, top)
    for k in (-1, 1):
        q = (x + c * k * (r + 0.05), top + 0.03, z - s * k * (r + 0.05))
        box(a, 'dwood', q, (0.07, 0.07, 0.07), yaw=yaw)
    a.shade = 1.0


# ================================================================= well zone
def build_choke(a):
    a.node = 'well'
    R = 0.07
    # --- choke line from the BOP side outlet
    a.key = 'choke_line'
    G = 'grey'
    yl, zl = 1.1, 1.95
    tube(a, G, [(0, 1.6, 1.4), (0, 1.6, 1.66), (0, yl, zl), (9.6, yl, zl)], R, 12, bend=0.22)
    flange(a, (0, 1.6, 1.44), Z, R, 0.04, G, 8)
    gate_valve(a, (1.25, yl, zl), X, Y, R)
    box(a, G, (9.6, yl, zl), (0.27, 0.27, 0.27))  # targeted tee instead of a bend
    rod(a, G, (9.6, yl, zl), (9.86, yl, zl), 0.1, 10)
    flange(a, (9.84, yl, zl), X, R, 0.03, G, 8)
    tube(a, G, [(9.6, yl, zl), (9.6, yl, 4.5)], R, 12)
    for x in (3.1, 6.35, 9.38):
        flange(a, (x, yl, zl), X, R, 0.04, G, 8)
    for z in (2.2, 4.3):
        flange(a, (9.6, yl, z), Z, R, 0.04, G, 8)
    for x in (2.2, 4.6, 6.9, 8.6):
        pipe_stand(a, x, zl, yl, R, base=0.24 if 3.3 < x < 5.9 else 0.0)  # on the substructure mats
    pipe_stand(a, 9.6, 3.2, yl, R, 'z')

    # --- manifold skid, 4.0 x 2.2, x 9.5..13.5, z 4.1..6.3
    a.key = 'choke_manifold'
    a.node = 'far_choke'  # hidden while the close-up model equipment/choke_manifold.glb is shown (1e.4)
    D = 'dgrey'
    for z in (4.18, 6.22):
        ibeam(a, D, (9.5, 0, z), (13.5, 0, z), 0.22, 0.16)
    for x in (9.58, 11.5, 13.42):
        ibeam(a, D, (x, 0, 4.2), (x, 0, 6.2), 0.2, 0.12)
    for z in (4.18, 6.22):  # towing pipes across the skid ends
        for x in (9.5, 13.5):
            rod(a, D, (x - 0.06, 0.12, z), (x + 0.06, 0.12, z), 0.06, 8, caps=True)
    slab(a, 'galv', 9.55, 13.45, 4.23, 6.17, 0.2, 0.25, 0.45)  # walkway plate
    y = yl
    zs = (4.62, 5.2, 5.78)
    # inlet: block tee, header cross
    box(a, 'red', (9.6, y, 4.62), (0.27, 0.3, 0.27), bevel=0.018)
    rod(a, 'red', (9.6, y, 4.62), (9.6, y, 5.78), R * 1.25, 12)
    box(a, 'red', (9.6, y, 5.2), (0.27, 0.3, 0.27), bevel=0.018)
    box(a, 'red', (9.6, y, 5.78), (0.27, 0.3, 0.27), bevel=0.018)
    gauge(a, (9.6, y + 0.15, 5.2), (-1, 0.15, 0))
    for z in zs:
        s = {4.62: NZ, 5.2: Y, 5.78: Z}[z]
        rod(a, G, (9.7, y, z), (13.0, y, z), R, 12)
        o = 0.4 if s != Y else 0.5
        gate_valve(a, (10.15, y, z), X, s, R, out=o)
        gate_valve(a, (10.9, y, z), X, s, R, out=o)
        if z == 5.2:  # straight-through branch
            flange(a, (11.75, y, z), X, R, 0.035, G, 8)
            gate_valve(a, (12.3, y, z), X, s, R, out=o)
        else:
            choke_valve(a, (11.65, y, z), X, s, R, hydraulic=(z == 5.78))
            gate_valve(a, (12.4, y, z), X, s, R, out=o)
    # buffer chamber across the outlet end
    lathe(a, 'red', (13.1, y, 5.2), Z, [(0.1, -1.02), (0.2, -0.99), (0.25, -0.9), (0.25, 0.9), (0.2, 0.99), (0.1, 1.02)], 16)
    for z in zs:
        rod(a, 'red', (12.78, y, z), (12.92, y, z), R * 1.7, 12, caps=True)
    gauge(a, (13.1, y + 0.24, 4.9), (0, 0.15, -1))
    gauge(a, (13.1, y + 0.24, 5.5), (0, 0.15, 1))
    rod(a, G, (13.1, y, 5.2), (13.46, y, 5.2), 0.09, 12)
    flange(a, (13.46, y, 5.2), X, R * 1.1, 0.05, G, 8)  # blinded spare outlet
    for z in (4.45, 5.95):
        box(a, D, (13.1, (y - 0.24 + 0.22) / 2, z), (0.3, y - 0.24 - 0.22, 0.09))
        box(a, D, (13.1, y - 0.22, z), (0.44, 0.08, 0.1))
    for x in (9.6, 11.27, 12.02):  # frames under the branches
        for z in (4.4, 6.0):
            box(a, D, (x, (y - 0.16 + 0.22) / 2, z), (0.08, y - 0.16 - 0.22, 0.08))
        box(a, D, (x, y - 0.12, 5.2), (0.1, 0.08, 1.7))

    # --- outlet to the gas separator
    a.node = 'well'
    a.key = 'separator_lines'
    tube(a, G, [(13.1, y, 6.2), (13.1, y, 7.45), (13.1, 3.7, 7.45), (11.75, 3.7, 7.45), (11.75, 3.7, 8.86)], R, 12, bend=0.25)
    flange(a, (13.1, y, 6.3), Z, R, 0.045, G, 8)
    flange(a, (13.1, 2.4, 7.45), Y, R, 0.045, G, 8)
    flange(a, (11.75, 3.7, 8.45), Z, R, 0.04, G, 8)
    pipe_stand(a, 13.1, 6.95, y, R, 'z')


def build_separator(a):
    """Vertical mud-gas separator with skirt legs, manway, ladder, sight glass and vent."""
    a.node = 'well'
    a.key = 'gas_separator'
    cx, cz, D, S = 12.0, 9.4, 'dgrey', 'lgrey'
    for z in (8.48, 10.32):
        ibeam(a, D, (11.0, 0, z), (13.0, 0, z), 0.22, 0.16)
    for x in (11.08, 12.92):
        ibeam(a, D, (x, 0, 8.5), (x, 0, 10.3), 0.2, 0.12)
    slab(a, 'galv', cx - 0.95, cx + 0.95, cz - 0.87, cz + 0.87, 0.2, 0.25, 0.4)
    prof = [(0.12, 0.82), (0.36, 0.88), (0.54, 1.0), (0.6, 1.16), (0.6, 2.6), (0.605, 2.61), (0.605, 2.66), (0.6, 2.67), (0.6, 5.2),
            (0.54, 5.36), (0.36, 5.48), (0.12, 5.54)]
    lathe(a, S, (cx, 0, cz), Y, prof, 24)
    for k in range(4):
        t = PI / 4 + k * PI / 2
        c, s = math.cos(t), math.sin(t)
        beam(a, D, (cx + 0.6 * c, 0.24, cz + 0.6 * s), (cx + 0.6 * c, 1.5, cz + 0.6 * s), 0.14, 0.1, up=(c, 0, s))
        box(a, D, (cx + 0.6 * c, 0.26, cz + 0.6 * s), (0.26, 0.025, 0.26))
    # manway, east side
    rod(a, S, (cx + 0.5, 2.0, cz), (cx + 0.78, 2.0, cz), 0.26, 16)
    flange(a, (cx + 0.8, 2.0, cz), X, 0.18, 0.045, S, 12, 16)
    rod(a, D, (cx + 0.6, 2.45, cz - 0.3), (cx + 0.85, 2.45, cz - 0.3), 0.02, 5)
    tube(a, D, [(cx + 0.85, 1.9, cz - 0.3), (cx + 0.85, 2.5, cz - 0.3), (cx + 0.85, 2.5, cz)], 0.02, 5, bend=0.1)
    # sight glass, west side
    for yy in (1.3, 2.7):
        rod(a, D, (cx - 0.55, yy, cz - 0.28), (cx - 0.74, yy, cz - 0.28), 0.025, 6)
    rod(a, 'lblue', (cx - 0.74, 1.24, cz - 0.28), (cx - 0.74, 2.76, cz - 0.28), 0.028, 8, caps=True)
    for k in (-1, 1):
        rod(a, D, (cx - 0.74, 1.28, cz - 0.28 + k * 0.045), (cx - 0.74, 2.72, cz - 0.28 + k * 0.045), 0.008, 4)
    gauge(a, (cx - 0.35, 5.44, cz + 0.2), (-1, 0, 0.4), 0.12)
    # ladder, south side, with stand-off brackets and a safety hoop near the top
    zl = cz + 0.82
    ladder(a, (cx, 0.0, zl), (cx, 6.0, zl), Z)
    for yy in (1.4, 3.0, 4.8):
        for k in (-1, 1):
            rod(a, 'yellow', (cx + k * 0.21, yy, cz + 0.5), (cx + k * 0.21, yy, zl), 0.018, 4)
    for yy in (2.6, 3.4, 4.2, 5.0, 5.8):
        pts = [(cx + 0.33 * math.cos(t), yy, zl + 0.3 + 0.36 * math.sin(t)) for t in [math.radians(d) for d in range(-40, 221, 26)]]
        pts = [(cx + 0.21, yy, zl)] + pts + [(cx - 0.21, yy, zl)]
        for p, q in zip(pts, pts[1:]):
            beam(a, 'yellow', p, q, 0.008, 0.045)
    for d in (0, 90, 180):
        t = math.radians(d)
        x, z = cx + 0.325 * math.cos(t), zl + 0.3 + 0.355 * math.sin(t)
        beam(a, 'yellow', (x, 2.6, z), (x, 5.82, z), 0.035, 0.008, up=(math.cos(t), 0, math.sin(t)))
    # vent and lifting lugs on the top head
    for k in (-1, 1):
        box(a, S, (cx + k * 0.3, 5.56, cz - 0.1), (0.04, 0.2, 0.14))

    # --- lines that belong to the separator
    a.key = 'separator_lines'
    G = 'grey'
    # liquid leg: bottom outlet, up to deck height, over to tank 1 and down through the deck
    yt = 3.08
    tube(a, G, [(cx, 0.86, cz), (cx, 0.52, cz), (10.7, 0.52, cz), (10.7, yt, cz), (10.7, yt, 10.9), (3.2, yt, 10.9), (3.2, yt, 12.96),
                (3.2, 2.55, 12.96)], 0.1, 12, bend=0.26)
    flange(a, (11.2, 0.52, cz), X, 0.1, 0.045, G, 8)
    flange(a, (10.7, 1.7, cz), Y, 0.1, 0.045, G, 8)
    flange(a, (7.0, yt, 10.9), X, 0.1, 0.045, G, 8)
    rod(a, 'dgrey', (3.2, 2.78, 12.96), (3.2, 2.83, 12.96), 0.17, 12, caps=True)
    for x in (9.2, 6.4, 3.9):
        pipe_stand(a, x, 10.9, yt, 0.1)
    rod(a, D, (10.7, 2.9, cz), (cx - 0.58, 2.9, cz), 0.03, 6)  # clamp to the vessel
    # gas leg: top outlet, down beside the vessel, then along z 10.6 to the flare
    gx, gz, yg = 13.05, 8.7, 0.35
    r = 0.09
    tube(a, G, [(cx, 5.5, cz), (cx, 6.05, cz), (gx, 6.05, gz), (gx, yg, gz), (13.35, yg, gz)], r, 12, bend=0.3)
    flange(a, (cx, 5.66, cz), Y, r, 0.045, G, 8)
    flange(a, (gx, 3.0, gz), Y, r, 0.045, G, 8)
    for yy in (1.6, 4.4):
        rod(a, D, (gx, yy, gz), (cx + 0.45, yy, cz - 0.35), 0.03, 6)
    a.node = 'well'
    tube(a, G, [(13.35, yg, gz), (13.6, yg, gz), (13.6, yg, 10.6), (57.9, yg, 10.6)], r, 10, bend=0.3)
    for x in np.arange(18.0, 57.9, 9.0):
        flange(a, (x, yg, 10.6), X, r, 0.045, G)
    for x in np.arange(15.5, 57.5, 4.4):
        if not (20.6 < x < 23.0 or 44.0 < x < 50.0):
            sleeper(a, x, 10.6, yg, r, N90)
    # step-over for people and a ramped crossing for trucks
    build_crossing(a, 21.8, 10.6, 1.4, 1.3, 'yellow')
    build_crossing(a, 47.0, 10.6, 4.6, 2.3, 'dsoil')


def build_crossing(a, x, z, w, run, col):
    """Ramped bridge over the ground gas line; deck at 0.52 m."""
    h = 0.5
    t = 0.05
    for s in (-1, 1):
        # solid ramp on each side, flat landing over the pipe
        if col == 'yellow':
            poly = [(z + s * (0.22 + run), 0.0), (z + s * 0.22, 0.0), (z + s * 0.22, h)]
            prism(a, 'galv', poly, 'x', x - w / 2, x + w / 2)
            continue
        rings = []  # earth ramp: worn wheel tracks, sloughed ends
        for i in range(10):
            u = i / 9
            k = 0.12 if i in (0, 9) else 1.0
            xx = x + (u - 0.5) * (w + (0.7 if i in (0, 9) else -0.1))
            wear = 0.05 if i in (2, 3, 6, 7) else 0.0
            f = [(0.0, h), (0.35, h * 0.8 - wear), (0.72, h * 0.33 - wear), (1.0 + 0.1 * rig_rand(i * 3.3 + s), -0.03)]
            rings.append([(xx, -0.03, z + s * 0.22)] + [(xx, max(-0.03, yy * k + 0.02 * rig_rand(i * 2.1 + j * 5 + s)) if j else yy * k, z + s * (0.22 + run * t)) for j, (t, yy) in enumerate(f)])
        loft(a, col, rings)
    box(a, 'galv', (x, h + t / 2, z), (w, t, 0.62))
    if col == 'yellow':
        for k in (-1, 1):
            guard(a, (x + k * w / 2, 0.02, z - run - 0.1), (x + k * w / 2, h, z - 0.22), 0.95, toe=False)
            guard(a, (x + k * w / 2, h, z - 0.22), (x + k * w / 2, h, z + 0.22), 0.95, toe=False)
            guard(a, (x + k * w / 2, h, z + 0.22), (x + k * w / 2, 0.02, z + run + 0.1), 0.95, toe=False)
    else:
        for k in (-1, 1):  # marker posts
            for m in (-1, 1):
                rod(a, 'white', (x + k * (w / 2 + 0.25), 0, z + m * 0.9), (x + k * (w / 2 + 0.25), 1.0, z + m * 0.9), 0.045, 8, caps=True)
                rod(a, 'red', (x + k * (w / 2 + 0.25), 0.66, z + m * 0.9), (x + k * (w / 2 + 0.25), 0.84, z + m * 0.9), 0.05, 8)


def build_casing_rack(a):
    a.node = 'well'
    a.key = 'casing_rack'
    cx, cz = 44.0, -11.0
    for x in (cx - 4.2, cx, cx + 4.2):
        for z in (cz - 1.7, cz, cz + 1.7):
            box(a, 'yellow', (x, 0.36, z), (0.16, 0.72, 0.16))
            box(a, 'yellow', (x, 0.03, z), (0.42, 0.05, 0.42))
        ibeam(a, 'yellow', (x, 0.7, cz - 2.0), (x, 0.7, cz + 2.0), 0.2, 0.16)
        for s in (-1, 1):
            box(a, 'yellow', (x, 1.1, cz + s * 1.98), (0.12, 0.6, 0.06))
            beam(a, 'yellow', (x, 0.1, cz + s * 0.1), (x, 0.7, cz + s * 1.6), 0.07)
        for y in (1.18,):  # dunnage between the layers
            box(a, 'dwood', (x + 0.35, y - 0.01, cz), (0.1, 0.035, 3.8))
    r = 0.122
    for lay in range(2):
        n = 15 - lay
        for i in range(n):
            z = cz + (i - (n - 1) / 2) * 0.262
            put('casing_joint', cx + rig_rand(i + lay * 20) * 0.12, z, 0.9 + r + lay * 0.275, yaw=0.0 if (i * 7 + lay) % 3 else PI, key='casing_rack')


def rig_rand(i):
    return math.sin(i * 12.9898 + 1.3) * 0.5 + math.sin(i * 4.123) * 0.5


# ==================================================================== crane
def oct_ring(P, D, U, W, w, h, ch):
    """Boom cross-section ring at P: width w along W, height h along U, bottom corners cut by ch."""
    pts = [(-w / 2, h / 2), (w / 2, h / 2), (w / 2, -h / 2 + ch), (w / 2 - ch * 0.8, -h / 2), (-w / 2 + ch * 0.8, -h / 2), (-w / 2, -h / 2 + ch)]
    return [tuple(P + W * u + U * v) for u, v in pts]


def build_crane(a):
    """Four-axle mobile crane on outriggers, telescopic boom over the pipe racks."""
    a.node = 'well'
    a.key = 'crane'
    cx, cz = 38.0, 18.0
    a.at(cx, cz)
    C, D = 'yellow', 'dark'
    # carrier
    box(a, D, (-0.6, 0.98, 0), (9.0, 0.34, 1.0))
    box(a, C, (-1.0, 1.28, 0), (8.0, 0.34, 2.5), bevel=0.03)
    for x in (-3.9, -2.4, 2.05):  # mudguards
        fender(a, x, 0.62, 0.72, 1.24, 0.74, 'dark', 0.12, PI - 0.12)
        fender(a, x, 0.62, -1.24, -0.72, 0.74, 'dark', 0.12, PI - 0.12)
    box(a, C, (-4.95, 1.0, 0), (0.12, 0.5, 2.5))
    for s in (-1, 1):
        box(a, 'galv', (0.1, 0.8, s * 1.0), (0.9, 0.5, 0.5), bevel=0.05)  # tanks, tool boxes
        box(a, C, (-0.98, 0.82, s * 1.0), (0.85, 0.5, 0.46))
        quad(a, 'tail', [(-5.01, 1.05, s * 1.1), (-5.01, 1.05, s * 0.85), (-5.01, 1.17, s * 0.85), (-5.01, 1.17, s * 1.1)], NX)
    for x in (3.85, 2.05, -2.4, -3.9):
        rod(a, D, (x, 0.62, -0.8), (x, 0.62, 0.8), 0.1, 8)
        for s in (-1, 1):
            wheel(a, x, 0.62, s * 1.02, 0.62, 0.42, s)
    cab_over(a, 5.2, C, W=2.46, y0=0.98, H=1.75, L=2.0, wheel_x=3.85)
    # outriggers on timber mats
    for x in (1.0, -4.72):
        box(a, C, (x, 0.95, 0), (0.42, 0.42, 2.5))
        for s in (-1, 1):
            box(a, 'lgrey', (x, 0.95, s * 2.2), (0.3, 0.3, 2.0))
            box(a, C, (x, 0.95, s * 3.15), (0.36, 0.4, 0.3))
            line(a, 'red', (x - 0.15, 0.95, s * 3.3), (x + 0.15, 0.95, s * 3.3), 0.14, (0, 0, s))
            rod(a, C, (x, 0.75, s * 3.15), (x, 1.35, s * 3.15), 0.12, 10, caps=True)
            rod(a, 'silver', (x, 0.2, s * 3.15), (x, 0.8, s * 3.15), 0.075, 8)
            lathe(a, D, (x, 0.12, s * 3.15), Y, [(0.32, 0), (0.32, 0.04), (0.12, 0.1)], 12)
            for k in range(4):
                a.vary(0.12)
                box(a, 'dwood', (x - 0.41 + 0.273 * k, 0.06, s * 3.15), (0.26, 0.12, 1.1))
            a.shade = 1.0
    # superstructure: local +X = boom azimuth
    tip = Vector((28.0, 14.0, 6.0))
    sx, sz = cx - 1.5, cz
    yaw = math.atan2(-(tip.z - sz), tip.x - sx)
    reach = math.hypot(tip.x - sx, tip.z - sz)
    a.at(sx, sz, yaw)
    lathe(a, D, (0, 1.44, 0), Y, [(0.95, 0), (0.95, 0.2), (0.85, 0.24)], 20)
    box(a, C, (-0.7, 1.86, 0), (3.6, 0.36, 2.3), bevel=0.03)
    for s in (-1, 1):  # boom side plates
        prism(a, C, [(-1.75, 2.0), (0.55, 2.0), (-0.65, 3.25), (-1.3, 3.25)], 'z', s * 0.42 - 0.05, s * 0.42 + 0.05)
    rod(a, 'steel', (-1.0, 2.95, -0.52), (-1.0, 2.95, 0.52), 0.11, 12, caps=True)
    prism(a, 'dgrey', [(-3.35, 1.55), (-2.5, 1.55), (-2.5, 2.95), (-3.15, 2.95), (-3.35, 2.75)], 'z', -1.25, 1.25, inset=0.05, edge=0.1)  # counterweight
    for zz in (-0.42, 0.42):
        line(a, 'black', (-3.35, 1.95, zz), (-3.35, 2.74, zz), 0.03, NX, 0.004)
        rod(a, 'steel', (-2.9, 2.93, zz * 1.8), (-2.9, 3.06, zz * 1.8), 0.05, 6, caps=True)
    line(a, 'black', (-3.35, 2.32, -1.15), (-3.35, 2.32, 1.15), 0.03, NX, 0.004)
    for i in range(5):
        z = -1.0 + 0.5 * i
        quad(a, 'yellow' if i % 2 == 0 else 'black', [(-3.35, 1.72, z - 0.22), (-3.35, 1.72, z + 0.22), (-3.35, 1.9, z + 0.22), (-3.35, 1.9, z - 0.22)], NX)
    prism(a, C, [(-2.35, 2.04), (0.35, 2.04), (0.35, 2.75), (0.15, 2.95), (-2.35, 2.95)], 'z', 0.55, 1.2, inset=0.03, edge=0.06)  # engine housing
    for i in range(6):
        line(a, 'black', (-1.9 + 0.26 * i, 2.25, 1.2), (-1.9 + 0.26 * i, 2.75, 1.2), 0.12, Z)
    tube(a, 'steel', [(-1.6, 2.9, 0.85), (-1.6, 3.55, 0.85), (-1.75, 3.65, 0.85)], 0.06, 8, bend=0.1)
    LAYOUT['smoke'].append([round(v, 2) for v in a.point((-1.8, 3.72, 0.85))])
    for x in (-1.75, -2.25):  # winches
        rod(a, 'steel', (x, 2.35, -0.3), (x, 2.35, 0.3), 0.24, 12, caps=True)
        for s in (-1, 1):
            rod(a, D, (x, 2.35, s * 0.3), (x, 2.35, s * 0.34), 0.3, 12, caps=True)
    # crane operator's cabin on the left of the boom
    prism(a, C, [(-0.5, 1.7), (1.25, 1.7), (1.42, 1.95), (1.3, 2.75), (1.05, 3.3), (-0.5, 3.3)], 'z', -1.52, -0.62, inset=0.03, edge=0.06)
    W = 'Site_Window'
    quad(a, W, [(1.4, 2.05, -1.42), (1.4, 2.05, -0.72), (1.09, 3.18, -0.72), (1.09, 3.18, -1.42)], (1, 0.3, 0), 0.05)
    for z, o in ((-1.52, NZ), (-0.62, Z)):
        quad(a, W, [(-0.35, 2.3, z), (1.22, 2.3, z), (1.0, 3.15, z), (-0.35, 3.15, z)], o, 0.012)
    line(a, D, (0.42, 1.75, -1.52), (0.42, 3.22, -1.52), 0.05, NZ, 0.02)
    for i in range(3):  # step
        box(a, D, (0.1 + 0.35 * i, 1.62, -1.6), (0.3, 0.03, 0.25))
    # boom
    foot = Vector((-1.0, 2.95, 0))
    end = Vector((reach, tip.y + 0.15, 0))
    d = (end - foot).normalized()
    L = (end - foot).length
    u = Vector((-d.y, d.x, 0))
    w = Vector((0, 0, 1))
    for i, (t0, t1, bw, bh, col) in enumerate(((-0.3, L * 0.45, 0.62, 0.8, C), (L * 0.43, L * 0.74, 0.5, 0.65, C), (L * 0.72, L - 0.25, 0.39, 0.52, C))):
        off = -0.03 * i
        rings = [oct_ring(foot + d * t0 + u * off, d, u, w, bw, bh, bh * 0.28), oct_ring(foot + d * t1 + u * off, d, u, w, bw, bh, bh * 0.28)]
        loft(a, col, rings)
        c0 = foot + d * (t1 - 0.3) + u * off  # collar
        loft(a, 'dgrey', [oct_ring(c0, d, u, w, bw + 0.09, bh + 0.09, bh * 0.28), oct_ring(c0 + d * 0.26, d, u, w, bw + 0.09, bh + 0.09, bh * 0.28)])
    for t in (0.12, 0.2, 0.28):  # paint marks on the base section
        for s in (-1, 1):
            c = foot + d * (L * t)
            line(a, 'black', tuple(c + w * s * 0.31 - u * 0.12), tuple(c + w * s * 0.31 + u * 0.2 + d * 0.3), 0.16, (0, 0, s))
    # boom head with sheaves
    for s in (-1, 1):
        prism_plate(a, C, [end - d * 0.7 + u * 0.22, end + d * 0.15 + u * 0.16, end + d * 0.12 - u * 0.4, end - d * 0.35 - u * 0.42], w, s * 0.22, 0.03)
    for z in (-0.12, 0.0, 0.12):
        rod(a, D, (end.x, end.y - 0.12, z - 0.035), (end.x, end.y - 0.12, z + 0.035), 0.27, 14, caps=True)
    # lift cylinder
    q = foot + d * (L * 0.27) - u * 0.42
    p = Vector((0.75, 1.95, 0))
    e = (q - p).normalized()
    rod(a, D, tuple(p), tuple(p + e * (q - p).length * 0.58), 0.17, 12, caps=True)
    rod(a, 'silver', tuple(p + e * (q - p).length * 0.5), tuple(q), 0.1, 10)
    rod(a, D, (q.x, q.y, -0.34), (q.x, q.y, 0.34), 0.09, 8, caps=True)
    box(a, C, (0.75, 1.98, 0), (0.6, 0.3, 0.7))
    # ropes, hook block
    hy = 6.4
    top_r = foot + u * 0.5
    cord(a, 'black', [(-1.75, 2.6, 0.0), tuple(top_r + d * 1.2), tuple(end + u * 0.18)], 0.014)
    for z in (-0.12, 0.12):
        for dx in (-0.24, 0.24):
            cord(a, 'black', [(end.x + dx, end.y - 0.12, z), (end.x + dx * 0.8, hy + 0.3, z)], 0.012)
    hx = end.x
    prism(a, C, [(hx - 0.32, hy - 0.35), (hx + 0.32, hy - 0.35), (hx + 0.32, hy + 0.35), (hx + 0.12, hy + 0.5), (hx - 0.12, hy + 0.5), (hx - 0.32, hy + 0.35)], 'z', -0.2, 0.2)
    for i in range(3):
        for s in (-1, 1):
            line(a, 'black', (hx - 0.3, hy - 0.28 + 0.22 * i, s * 0.2), (hx + 0.3, hy - 0.12 + 0.22 * i, s * 0.2), 0.09, (0, 0, s))
    rod(a, 'steel', (hx, hy - 0.35, 0), (hx, hy - 0.55, 0), 0.07, 8)
    hk = [(hx, hy - 0.5, 0), (hx, hy - 0.68, 0)] + [(hx + 0.17 * math.sin(t), hy - 0.87 - 0.17 * -math.cos(t) - 0.0, 0) for t in [math.radians(v) for v in range(20, 261, 40)]]
    tube(a, 'red', hk, 0.05, 8, bend=0.02)
    LAYOUT['craneHook'] = [round(v, 2) for v in a.point((hx, hy - 1.05, 0))]
    a.at()


def prism_plate(a, col, pts, n, off, t):
    """Flat plate: polygon pts moved by off along n, thickness 2 t."""
    N = Vector(n).normalized()
    loft(a, col, [[tuple(Vector(p) + N * (off - t)) for p in pts], [tuple(Vector(p) + N * (off + t)) for p in pts]])


# ================================================================= mud zone
def build_mud_side(a):
    a.node = 'mud'
    a.key = 'cuttings_bins'
    # chute from the shaker discharge to the first bin
    p0, p1 = Vector((0.5, 3.42, 15.72)), Vector((2.35, 1.62, 17.75))
    d = (p1 - p0).normalized()
    side = Vector((d.z, 0, -d.x)).normalized()
    up = side.cross(d) * -1
    if up.y < 0:
        up = -up
    beam(a, 'steel', tuple(p0), tuple(p1), 1.0, 0.04, up=tuple(up))
    for s in (-1, 1):
        o = side * s * 0.5 + up * 0.17
        beam(a, 'steel', tuple(p0 + o), tuple(p1 + o), 0.035, 0.38, up=tuple(up))
    beam(a, 'mud', tuple(p0 + up * 0.035), tuple(p1 + up * 0.035 - d * 0.05), 0.72, 0.03, up=tuple(up))  # cuttings on the chute
    # catch hopper under the end of the screen
    prism(a, 'steel', [(15.62, 3.98), (15.68, 3.98), (15.68, 3.3), (15.62, 3.3)], 'x', -0.55, 1.55)
    loft(a, 'steel', [[(-0.55, 3.86, 15.66), (1.55, 3.86, 15.66), (1.55, 3.86, 16.15), (-0.55, 3.86, 16.15)],
                      [(0.0, 3.34, 15.66), (1.05, 3.34, 15.66), (1.2, 3.34, 16.0), (0.2, 3.34, 16.1)]], caps=True)
    quad(a, 'mud', [(-0.5, 3.86, 15.7), (1.5, 3.86, 15.7), (1.5, 3.86, 16.1), (-0.5, 3.86, 16.1)], Y, 0.004)
    for (x, z, y) in ((-0.42, 15.8, 3.5), (1.42, 15.8, 3.5), (1.12, 16.8, 2.25), (1.9, 16.3, 2.25)):
        rod(a, 'dgrey', (x, 0, z), (x, y, z), 0.045, 8)
        box(a, 'dgrey', (x, 0.03, z), (0.24, 0.05, 0.24))
    beam(a, 'dgrey', (1.12, 2.2, 16.8), (1.9, 2.2, 16.3), 0.07)
    beam(a, 'dgrey', (-0.42, 3.36, 15.8), (1.42, 3.36, 15.8), 0.07)
    beam(a, 'dgrey', (1.12, 0.3, 16.8), (1.9, 2.1, 16.3), 0.05)
    # spilled cuttings on the ground
    for x, z, r, h in ((4.5, 17.4, 0.5, 0.12), (4.55, 18.9, 0.7, 0.16), (1.0, 16.7, 0.55, 0.13)):
        heap(a, 'mud', x, 0.0, z, r, r * 0.8, h, 9)
    put('cuttings_bin', 2.6, 18.1, key='cuttings_bins')
    put('cuttings_bin', 6.4, 18.1, yaw=PI, key='cuttings_bins')
    put('cuttings_bin', -21.1, 17.75, yaw=PI, key='centrifuge_bin')  # what the centrifuge throws out (1h.7b)

    # --- fire point
    a.key = 'fire_point'
    a.at(-19.0, 31.0, PI)  # open side faces north, towards the pumps
    R = 'red'
    for x in (-1.25, 1.25):
        box(a, R, (x, 1.1, -0.22), (0.08, 2.2, 0.08))
        box(a, R, (x, 1.0, 0.24), (0.08, 2.0, 0.08))
    box(a, R, (0, 1.2, -0.2), (2.46, 1.6, 0.04))
    prism(a, R, [(-0.42, 2.3), (0.5, 2.02), (0.5, 2.07), (-0.42, 2.35)], 'x', -1.4, 1.4)
    box(a, R, (-0.55, 0.33, 0.08), (1.3, 0.62, 0.56), bevel=0.02)  # sand box
    prism(a, 'dred', [(-0.24, 0.72), (0.42, 0.6), (0.42, 0.64), (-0.24, 0.76)], 'x', -1.24, 0.14)
    for x in (-0.95, -0.55):  # conical buckets
        lathe(a, R, (x, 1.18, -0.02), Y, [(0.03, 0), (0.14, 0.3), (0.13, 0.3), (0.05, 0.08)], 10)
        ring(a, 'steel', (x, 1.5, -0.02), 0.12, 0.006, 'z', 8)
    rod(a, 'wood', (-0.12, 0.98, -0.12), (-0.12, 1.9, -0.12), 0.018, 6)  # shovel
    prism(a, 'steel', [(-0.24, 0.98), (-0.2, 0.74), (-0.12, 0.68), (-0.04, 0.74), (0.0, 0.98)], 'z', -0.13, -0.1)
    rod(a, 'wood', (0.15, 1.05, -0.12), (0.15, 1.85, -0.12), 0.018, 6)  # axe
    prism(a, 'steel', [(0.1, 1.72), (0.32, 1.66), (0.32, 1.9), (0.1, 1.82)], 'z', -0.14, -0.1)
    for x in (0.4, 0.62):  # extinguishers
        lathe(a, R, (x, 0.0, -0.02), Y, [(0.085, 0.02), (0.085, 0.42), (0.05, 0.5), (0.025, 0.52)], 10)
        rod(a, 'black', (x, 0.5, -0.02), (x, 0.58, -0.02), 0.03, 6, caps=True)
        tube(a, 'black', [(x, 0.55, -0.02), (x + 0.09, 0.5, 0.02), (x + 0.1, 0.2, 0.02)], 0.012, 5, bend=0.05)
    # hose reel on a stand beside the cabinet
    box(a, 'dgrey', (2.05, 0.03, 0), (0.9, 0.06, 0.8))
    for z in (-0.32, 0.32):
        beam(a, R, (1.75, 0.05, z), (2.05, 0.85, z), 0.06)
        beam(a, R, (2.35, 0.05, z), (2.05, 0.85, z), 0.06)
        rod(a, R, (2.05, 0.85, z - 0.02), (2.05, 0.85, z + 0.02), 0.46, 18, caps=True)
    rod(a, 'cream', (2.05, 0.85, -0.29), (2.05, 0.85, 0.29), 0.36, 18)
    for z in (-0.2, 0.0, 0.2):
        rod(a, 'cream', (2.05, 0.85, z - 0.07), (2.05, 0.85, z + 0.07), 0.39, 18)
    tube(a, 'cream', [(2.42, 0.8, 0.1), (2.44, 0.3, 0.15), (2.7, 0.05, 0.4), (3.1, 0.04, 0.3)], 0.03, 6, bend=0.15)
    rod(a, 'amber', (3.08, 0.04, 0.31), (3.3, 0.04, 0.27), 0.035, 8, caps=True)
    tube(a, R, [(1.55, 0.0, -0.45), (1.55, 1.0, -0.45), (1.55, 1.0, -0.1)], 0.045, 8, bend=0.1)  # hydrant riser
    handwheel(a, (1.55, 1.12, -0.45), Y, 0.1, 'red', 10)
    a.at()


def heap(a, col, x, y, z, rx, rz, h, seg=12, seed=0, node='static', levels=((1.0, 0.0), (0.72, 0.42), (0.4, 0.8), (0.12, 1.0))):
    """Irregular loose pile."""
    rings = []
    for li, (k, t) in enumerate(levels):
        r = []
        for i in range(seg):
            f = 1 + 0.16 * rig_rand(i * 3.1 + li * 7.7 + seed + x)
            an = 2 * PI * i / seg
            r.append((x + rx * k * f * math.cos(an), y + h * t * (1 + 0.12 * rig_rand(i + li * 5 + seed)) if li else y, z + rz * k * f * math.sin(an)))
        rings.append(r)
    loft(a, col, rings, node=node)


# =============================================================== containers
def corr_wall(x0, x1, pitch, d):
    """Trapezoid corrugation from x0 to x1: list of (x, depth) with depth 0 or -d."""
    n = max(1, round(abs(x1 - x0) / pitch))
    p = (x1 - x0) / n
    out = []
    for i in range(n):
        x = x0 + p * i
        out += [(x + p * 0.1, 0.0), (x + p * 0.4, 0.0), (x + p * 0.55, -d), (x + p * 0.95, -d)]
    return out


def container(a, cx, cz, col, y=0.0, door=1, L=12.19, W=2.44, H=2.59, frame=None, is_open=False):
    """Shipping-type container along x; door end at +x (door=1) or -x (door=-1)."""
    frame = frame or col
    hx, hz = L / 2, W / 2
    yb, yt = y + 0.16, y + H - 0.1
    e = 0.05
    S = [(cx + x, cz + hz - 0.02 + dd) for x, dd in corr_wall(-hx + 0.1, hx - 0.1, 0.62, e)]
    N = [(cx + x, cz - hz + 0.02 - dd) for x, dd in corr_wall(hx - 0.1, -hx + 0.1, 0.62, e)]
    if is_open:  # hollow, open at the door end
        t = 0.09
        dx = cx + door * (hx - 0.1)
        bx = cx - door * (hx - 0.1)
        if door > 0:
            poly = S + [(dx, cz + hz - t), (bx + t, cz + hz - t), (bx + t, cz - hz + t), (dx, cz - hz + t)] + N
        else:
            raise ValueError('open containers have their doors at +x')
        a.smooth = 12
        prism(a, col, poly, 'y', yb, yt)
        a.smooth = None
        box(a, 'dwood', (cx, y + 0.14, cz), (L - 0.2, 0.06, W - 0.16))
        box(a, col, (cx, y + H - 0.07, cz), (L - 0.05, 0.05, W - 0.06))
    else:
        a.smooth = 12
        prism(a, col, S + N, 'y', yb, yt)
        a.smooth = None
        box(a, col, (cx, y + H - 0.07, cz), (L - 0.05, 0.05, W - 0.06))
    for sz in (-1, 1):
        box(a, frame, (cx, y + 0.1, cz + sz * (hz - 0.05)), (L - 0.2, 0.16, 0.1))
        box(a, frame, (cx, y + H - 0.06, cz + sz * (hz - 0.04)), (L - 0.2, 0.1, 0.08))
        for sx in (-1, 1):
            box(a, frame, (cx + sx * (hx - 0.08), y + H / 2, cz + sz * (hz - 0.08)), (0.16, H, 0.16))
            for yy in (0.06, H - 0.055):  # corner castings
                box(a, 'dgrey', (cx + sx * (hx - 0.085), y + yy, cz + sz * (hz - 0.085)), (0.185, 0.13, 0.185))
    for sx in (-1, 1):
        box(a, frame, (cx + sx * (hx - 0.06), y + 0.1, cz), (0.12, 0.16, W - 0.3))
        box(a, frame, (cx + sx * (hx - 0.06), y + H - 0.06, cz), (0.12, 0.12, W - 0.3))
    # doors
    xd = cx + door * (hx - 0.05)
    lw, lh = hz - 0.17, H - 0.36
    for sz in (-1, 1):
        if is_open:
            ang = math.radians(200 if sz > 0 else 160)
            hinge = Vector((xd, 0, cz + sz * (hz - 0.13)))
            dirv = Vector((math.cos(math.radians(18)) * door, 0, sz * math.sin(math.radians(18))))
            nn = Vector((-dirv.z, 0, dirv.x))
            c = hinge + dirv * (lw / 2)
            beam(a, col, tuple(hinge + Vector((0, y + H / 2, 0))), tuple(hinge + dirv * lw + Vector((0, y + H / 2, 0))), 0.05, lh)
            for f in (0.35, 0.75):
                for s in (-1, 1):
                    q = hinge + dirv * (lw * f) + nn * 0.045 * s
                    rod(a, 'galv', (q.x, y + 0.2, q.z), (q.x, y + H - 0.2, q.z), 0.018, 5)
        else:
            zc = cz + sz * (hz - 0.17) / 2
            box(a, col, (xd - door * 0.03, y + H / 2, zc), (0.06, lh, lw))
            for f in (0.3, 0.72):
                z = cz + sz * lw * f
                rod(a, 'galv', (xd + door * 0.03, y + 0.2, z), (xd + door * 0.03, y + H - 0.2, z), 0.02, 5)
                box(a, 'galv', (xd + door * 0.05, y + 1.05, z + 0.1), (0.02, 0.05, 0.26))
            for yy in (0.45, 1.3, 2.15):
                box(a, 'dgrey', (xd, y + yy, cz + sz * (hz - 0.17)), (0.05, 0.12, 0.07))
    if not is_open:
        line(a, 'black', (xd, y + 0.22, cz), (xd, y + H - 0.2, cz), 0.03, (door, 0, 0), 0.006)


def build_warehouse(a):
    a.node = 'yard'
    a.key = 'warehouse'
    x = -50.0
    container(a, x, -38.0, 'lblue')
    container(a, x, -34.6, 'rust', is_open=True)
    container(a, x, -31.2, 'olive')
    container(a, x + 0.1, -38.0, 'cream', y=2.6)
    # shelves with boxes inside the open container, first metres behind the doors
    for s in (-1, 1):
        zc = -34.6 + s * 0.86
        for yy in (0.62, 1.15, 1.68):
            box(a, 'galv', (x + 3.0, yy, zc), (5.0, 0.03, 0.5))
        for xx in (0.5, 2.2, 3.9, 5.5):
            for dz in (-0.23, 0.23):
                box(a, 'galv', (x + xx, 1.1, zc + dz), (0.04, 1.9, 0.04))
        for i in range(14):
            a.vary(0.15)
            yy = (0.17, 0.64, 1.17, 1.7)[i % 4]
            bx = x + 0.95 + (i // 4) * 1.25 + 0.3 * rig_rand(i + s)
            h = 0.26 + 0.12 * abs(rig_rand(i * 2.3))
            box(a, ('cream', 'wood', 'blue', 'dgrey', 'red')[(i * 3 + (s > 0)) % 5], (bx, yy + h / 2, zc), (0.45 + 0.2 * abs(rig_rand(i)), h, 0.4))
        a.shade = 1.0
    box(a, 'Lamp', (x + 4.6, 2.44, -34.6), (0.9, 0.03, 0.12))
    # ramp plate at the open door
    prism(a, 'galv', [(x + 6.1, 0.17), (x + 7.0, 0.02), (x + 7.0, 0.0), (x + 6.1, 0.0)], 'z', -35.6, -33.6)
    # stacked pallets and drums between the container doors and the road
    for k in range(5):
        a.vary(0.12)
        pallet(a, -42.2, 0.13 * k, -38.3, 0.05 * rig_rand(k))
    a.shade = 1.0
    for i, (dx, dz) in enumerate(((0, 0), (0.64, 0.05), (0.3, 0.6), (0.95, 0.62))):
        drum(a, -42.4 + dx, 0, -31.4 + dz, ('blue', 'blue', 'red', 'blue')[i])


def pallet(a, x, y, z, yaw=0.0, node='static', L=1.2, W=1.0):
    """Reduced timber pallet, 0.13 m high."""
    old = a.xf
    if node == 'static' and old is None:
        a.at(x, z, yaw, y)
        x = y = z = 0
    for dz in (-W / 2 + 0.06, 0, W / 2 - 0.06):
        box(a, 'dwood', (x, y + 0.05, z + dz), (L, 0.1, 0.1), node=node)
    for i in range(6):
        box(a, 'wood', (x - L / 2 + 0.07 + i * (L - 0.14) / 5, y + 0.115, z), (0.14, 0.026, W), node=node)
    a.xf = old


def drum(a, x, y, z, col='blue', node='static'):
    lathe(a, col, (x, y, z), Y, [(0.29, 0.0), (0.29, 0.29), (0.305, 0.305), (0.29, 0.32), (0.29, 0.58), (0.305, 0.595), (0.29, 0.61), (0.29, 0.88), (0.27, 0.88), (0.265, 0.865)], 14, node=node)


# ================================================================== workshop
def build_workshop(a):
    a.node = 'yard'
    a.key = 'workshop'
    cx, cz = -42.0, 38.0
    container(a, cx, cz - 3.7, 'lblue', door=1)
    container(a, cx, cz + 3.7, 'cream', door=1)
    slab(a, 'concrete', cx - 6.3, cx + 6.7, cz - 2.45, cz + 2.45, 0.0, 0.09, 0.8)
    # fabric vault between the container roofs, scalloped between its ribs
    x0, x1 = cx - 6.7, cx + 6.7
    ys, rise, half = 2.62, 2.75, 3.25
    na, bays = 14, 6

    def arc(k, off):
        return [(cz + (half + off) * k * math.cos(PI * i / na), ys + (rise + off) * k * math.sin(PI * i / na)) for i in range(na + 1)]
    rings = []
    for b in range(bays * 2 + 1):
        x = x0 + (x1 - x0) * b / (bays * 2)
        k = 1.0 if b % 2 == 0 else 0.975
        o, i = arc(k, 0.03), arc(k, -0.03)
        rings.append([(x, y, z) for z, y in o] + [(x, y, z) for z, y in reversed(i)])
    loft(a, 'fabric', rings)
    for b in range(bays + 1):
        x = x0 + (x1 - x0) * b / bays
        pts = [(x, y, z) for z, y in arc(0.965, -0.06)]
        for p, q in zip(pts, pts[1:]):
            beam(a, 'galv', p, q, 0.06, 0.09, up=(1, 0, 0))
        for s in (-1, 1):
            box(a, 'galv', (x if abs(x - cx) < 6 else x - 0.65 * (1 if x > cx else -1), 2.62, cz + s * 3.15), (0.3, 0.06, 0.4))
    for t in (0.25, 0.5, 0.75):  # purlins
        y, z = ys + (rise - 0.1) * 0.96 * math.sin(PI * t), cz + (half - 0.1) * 0.96 * math.cos(PI * t)
        rod(a, 'galv', (x0 + 0.05, y, z), (x1 - 0.05, y, z), 0.03, 6)
    # closed west gable
    g = [(z, y) for z, y in arc(0.96, 0.0)]
    prism(a, 'fabric', [(cz + 2.5, 0.09), (cz - 2.5, 0.09), (cz - 2.5, 2.6)] + g[::-1] + [(cz + 2.5, 2.6)], 'x', x0 + 0.08, x0 + 0.13)
    # lamps under the vault
    for x in (cx - 3.4, cx + 1.1, cx + 5.2):
        box(a, 'dgrey', (x, 4.84, cz), (1.3, 0.05, 0.16))
        box(a, 'Lamp', (x, 4.8, cz), (1.2, 0.04, 0.1))
        for s in (-1, 1):
            cord(a, 'dark', [(x + s * 0.5, 4.86, cz), (x + s * 0.5, 5.22, cz)], 0.006)
        LAYOUT['lamps'].append([round(x, 2), 4.78, cz])
    # workbench with vise and tool board on the south side
    fl = 0.09
    zb = cz + 2.05
    box(a, 'wood', (cx - 2.0, fl + 0.88, zb), (3.6, 0.06, 0.75))
    for x in (-3.7, -2.0, -0.3):
        for dz in (-0.32, 0.32):
            box(a, 'blue', (cx + x, fl + 0.43, zb + dz), (0.07, 0.86, 0.07))
    box(a, 'galv', (cx - 2.0, fl + 0.25, zb), (3.5, 0.03, 0.65))
    box(a, 'blue', (cx - 3.0, fl + 0.65, zb), (0.9, 0.4, 0.66))
    for i in range(3):
        line(a, 'silver', (cx - 3.25, fl + 0.53 + 0.12 * i, zb - 0.33), (cx - 2.75, fl + 0.53 + 0.12 * i, zb - 0.33), 0.025, NZ)
    box(a, 'dgrey', (cx - 2.0, fl + 1.45, zb + 0.36), (3.4, 0.95, 0.03))
    for i in range(11):  # hanging tools
        x = cx - 3.45 + 0.29 * i
        L = 0.22 + 0.16 * abs(rig_rand(i * 1.7))
        box(a, ('silver', 'red', 'silver', 'yellow')[i % 4], (x, fl + 1.78 - L / 2, zb + 0.33), (0.035, L, 0.025))
        box(a, 'silver', (x, fl + 1.78, zb + 0.33), (0.09, 0.05, 0.025))
    box(a, 'dgrey', (cx - 0.7, fl + 0.98, zb - 0.2), (0.18, 0.14, 0.22))  # vise
    box(a, 'steel', (cx - 0.7, fl + 1.1, zb - 0.3), (0.2, 0.1, 0.06))
    box(a, 'steel', (cx - 0.7, fl + 1.1, zb - 0.17), (0.2, 0.1, 0.06))
    rod(a, 'steel', (cx - 0.7, fl + 1.02, zb - 0.55), (cx - 0.7, fl + 1.02, zb - 0.2), 0.02, 6)
    rod(a, 'steel', (cx - 0.82, fl + 1.02, zb - 0.54), (cx - 0.58, fl + 1.02, zb - 0.54), 0.01, 5)
    for i, x in enumerate((-2.7, -2.3, -1.5)):
        box(a, ('red', 'cream', 'blue')[i], (cx + x, fl + 0.99, zb + 0.1), (0.3, 0.16, 0.22))
    # tool cabinet
    box(a, 'red', (cx + 0.75, fl + 0.55, zb + 0.02), (0.75, 0.95, 0.5), bevel=0.015)
    for i in range(5):
        line(a, 'dred', (cx + 0.42, fl + 0.25 + 0.17 * i, zb - 0.23), (cx + 1.08, fl + 0.25 + 0.17 * i, zb - 0.23), 0.02, NZ, 0.006)
        line(a, 'silver', (cx + 0.55, fl + 0.34 + 0.17 * i, zb - 0.23), (cx + 0.95, fl + 0.34 + 0.17 * i, zb - 0.23), 0.02, NZ, 0.012)
    # welding set: power source, gas cylinders in a rack, cables, screen, work piece on trestles
    x, z = cx - 4.6, cz - 1.5
    box(a, 'orange', (x, fl + 0.5, z), (0.95, 0.6, 0.55), bevel=0.03)
    quad(a, 'black', [(x - 0.4, fl + 0.4, z + 0.275), (x + 0.4, fl + 0.4, z + 0.275), (x + 0.4, fl + 0.7, z + 0.275), (x - 0.4, fl + 0.7, z + 0.275)], Z)
    for dx in (-0.35, 0.35):
        for s in (-1, 1):
            rod(a, 'rubber', (x + dx, fl + 0.12, z + s * 0.24), (x + dx, fl + 0.12, z + s * 0.31), 0.12, 10, caps=True)
    tube(a, 'steel', [(x - 0.48, fl + 0.6, z - 0.2), (x - 0.75, fl + 0.95, z - 0.2), (x - 0.75, fl + 0.95, z + 0.2), (x - 0.48, fl + 0.6, z + 0.2)], 0.018, 5, bend=0.08)
    for i, col in enumerate(('blue', 'dgrey', 'red')):
        xx = cx - 3.1 + 0.27 * i
        lathe(a, col, (xx, fl, cz - 2.2), Y, [(0.11, 0.0), (0.115, 0.02), (0.115, 1.2), (0.09, 1.32), (0.045, 1.38), (0.045, 1.5), (0.02, 1.52)], 10)
    for yy in (0.4, 1.05):
        box(a, 'yellow', (cx - 2.83, fl + yy, cz - 2.06), (0.9, 0.04, 0.02))
    tube(a, 'red', [(cx - 2.56, fl + 1.45, cz - 2.2), (cx - 2.4, fl + 0.8, cz - 1.9), (cx - 2.0, fl + 0.03, cz - 1.5), (cx - 1.2, fl + 0.03, cz - 0.9), (cx - 0.7, fl + 0.5, cz - 0.55)], 0.013, 4, bend=0.3)
    tube(a, 'black', [(x + 0.45, fl + 0.4, z), (x + 0.9, fl + 0.03, z + 0.3), (cx - 2.4, fl + 0.03, cz - 0.3), (cx - 1.5, fl + 0.03, cz - 0.9), (cx - 1.0, fl + 0.75, cz - 0.5)], 0.018, 4, bend=0.3)
    for dx in (-1.9, 0.9):  # trestles
        for s in (-1, 1):
            beam(a, 'yellow', (cx + dx - 0.18, fl, cz - 0.5 + s * 0.35), (cx + dx, fl + 0.72, cz - 0.5 + s * 0.12), 0.05)
            beam(a, 'yellow', (cx + dx + 0.18, fl, cz - 0.5 + s * 0.35), (cx + dx, fl + 0.72, cz - 0.5 + s * 0.12), 0.05)
        box(a, 'yellow', (cx + dx, fl + 0.74, cz - 0.5), (0.1, 0.06, 0.7))
    rod(a, 'rust', (cx - 2.5, fl + 0.89, cz - 0.5), (cx - 0.95, fl + 0.89, cz - 0.5), 0.12, 14, caps=True)
    rod(a, 'grey', (cx - 0.93, fl + 0.89, cz - 0.5), (cx + 1.35, fl + 0.89, cz - 0.5), 0.12, 14, caps=True)
    flange(a, (cx + 1.37, fl + 0.89, cz - 0.5), X, 0.12, 0.045, 'grey', 8, 14, 1.6)
    box(a, 'orange', (cx - 0.9, fl + 1.0, cz - 1.62), (1.7, 1.6, 0.02))  # welding screen
    for dx in (-1.76, -0.04):
        rod(a, 'steel', (cx + dx, fl, cz - 1.62), (cx + dx, fl + 1.85, cz - 1.62), 0.02, 6)
        box(a, 'steel', (cx + dx, fl + 0.02, cz - 1.62), (0.06, 0.03, 0.5))
    # shelf rack and a pump module on a pallet near the entrance
    for yy in (0.3, 0.9, 1.5):
        box(a, 'galv', (cx + 2.9, fl + yy, cz + 2.15), (1.9, 0.03, 0.5))
        for i in range(4):
            a.vary(0.15)
            box(a, ('cream', 'blue', 'wood', 'dgrey')[(i + int(yy * 10)) % 4], (cx + 2.2 + 0.45 * i, fl + yy + 0.13, cz + 2.15), (0.34, 0.22, 0.36))
    a.shade = 1.0
    for dx in (1.97, 3.83):
        for dz in (1.93, 2.37):
            box(a, 'galv', (cx + dx, fl + 0.85, cz + dz), (0.04, 1.7, 0.04))
    pallet(a, cx + 3.6, fl, cz - 1.7)
    box(a, 'blue', (cx + 3.6, fl + 0.48, cz - 1.7), (0.7, 0.7, 0.55), bevel=0.04)
    rod(a, 'steel', (cx + 3.95, fl + 0.5, cz - 1.7), (cx + 4.05, fl + 0.5, cz - 1.7), 0.18, 14, caps=True)
    rod(a, 'steel', (cx + 3.6, fl + 0.83, cz - 1.7), (cx + 3.6, fl + 0.92, cz - 1.7), 0.15, 14, caps=True)
    drum(a, cx + 5.3, fl, cz + 2.0, 'yellow')
    drum(a, cx + 5.95, fl, cz + 2.0, 'dgrey')
    # air compressor
    lathe(a, 'dred', (cx + 1.95, fl + 0.42, cz - 2.05), X, [(0.12, -0.62), (0.24, -0.52), (0.24, 0.52), (0.12, 0.62)], 14)
    box(a, 'dgrey', (cx + 1.8, fl + 0.8, cz - 2.05), (0.4, 0.3, 0.34))
    rod(a, 'dgrey', (cx + 2.25, fl + 0.78, cz - 2.15), (cx + 2.25, fl + 0.78, cz - 1.85), 0.16, 12, caps=True)
    for dx in (1.6, 2.3):
        box(a, 'dgrey', (cx + dx, fl + 0.12, cz - 2.05), (0.06, 0.24, 0.36))


def build_chem_store(a):
    """Open sheet-roof store for sacked and bulk mud chemicals."""
    a.node = 'yard'
    a.key = 'chem_store'
    x0, x1, z0, z1 = -51.0, -41.0, 10.0, 18.0
    slab(a, 'concrete', x0, x1, z0, z1, 0.0, 0.12, 1.0)
    G = 'galv'
    hw, he = 4.3, 3.6  # roof height west / east
    for x in (x0 + 0.25, -46.0, x1 - 0.25):
        h = hw + (he - hw) * (x - x0) / (x1 - x0)
        for z in (z0 + 0.25, z1 - 0.25):
            box(a, G, (x, 0.12 + (h - 0.4) / 2, z), (0.16, h - 0.4, 0.16))
            box(a, G, (x, 0.135, z), (0.36, 0.03, 0.36))
        # truss across the short span
        beam(a, G, (x, h - 0.3, z0 + 0.1), (x, h - 0.3, z1 - 0.1), 0.1)
        beam(a, G, (x, h - 0.85, z0 + 0.3), (x, h - 0.85, z1 - 0.3), 0.08)
        n = 6
        for i in range(n):
            za, zb = z0 + 0.3 + (i * 7.4 / n), z0 + 0.3 + ((i + 1) * 7.4 / n)
            beam(a, G, (x, h - (0.85 if i % 2 == 0 else 0.3), za), (x, h - (0.3 if i % 2 == 0 else 0.85), zb), 0.05)
    slope = (he - hw) / (x1 - x0)
    for z in (z0 + 0.1, z0 + 2.65, z0 + 5.35, z1 - 0.1):  # purlins
        beam(a, G, (x0 - 0.2, hw - 0.2 - slope * -0.2, z), (x1 + 0.2, he - 0.2, z), 0.07, 0.1)
    # profiled roof sheets, ribs running down the slope
    prof = corr_wall(z0 - 0.35, z1 + 0.35, 0.42, 0.06)
    zz = [(z, 0.0 + d) for z, d in prof]
    rings = []
    for x, h in ((x0 - 0.4, hw - 0.09), (x1 + 0.4, he - 0.1)):
        rings.append([(x, h + d, z) for z, d in zz] + [(x, h + d - 0.02, z) for z, d in reversed(zz)])
    a.smooth = 12
    loft(a, 'lblue', rings)
    # cladding on the west side and half of the north side
    wall = corr_wall(z0 + 0.1, z1 - 0.1, 0.42, 0.04)
    prism(a, 'lblue', [(x0 + 0.12 + d, z) for z, d in wall] + [(x0 + 0.14 + 0.0, z1 - 0.1), (x0 + 0.14, z0 + 0.1)], 'y', 0.5, hw - 0.45)
    wall = corr_wall(x0 + 0.1, -46.1, 0.42, 0.04)
    prism(a, 'lblue', [(x, z0 + 0.12 + d) for x, d in wall] + [(-46.1, z0 + 0.14), (x0 + 0.1, z0 + 0.14)], 'y', 0.5, 3.75)
    a.smooth = None
    for yy in (0.6, 2.2):
        beam(a, G, (x0 + 0.2, yy, z0 + 0.3), (x0 + 0.2, yy, z1 - 0.3), 0.06)
    # fluorescent lamps
    for z in (12.0, 16.0):
        box(a, 'Lamp', (-46.0, 3.02, z), (0.12, 0.05, 1.2))
        LAYOUT['lamps'].append([-46.0, 2.98, z])
    # stock: two double rows with an aisle, big bags on the east side
    f = 0.12
    for i, z in enumerate((11.2, 12.6, 14.0, 15.4, 16.8)):
        put('sack_pallet', -49.9, z, f, yaw=N90 + 0.02 * rig_rand(i), key='chem_store')
        if i != 3:
            put('sack_pallet', -48.6, z, f, yaw=N90 + 0.03 * rig_rand(i + 9), key='chem_store')
    for i, z in enumerate((11.2, 12.6)):
        put('sack_pallet', -48.6 if i else -49.9, z + 0.02, f + 1.0, yaw=N90 - 0.03, key='chem_store')
    for i, (x, z) in enumerate(((-45.4, 11.0), (-44.2, 11.0), (-43.0, 11.1), (-45.4, 12.2), (-44.2, 12.3), (-43.0, 12.2),
                                (-45.4, 15.7), (-44.2, 15.6), (-45.3, 16.9), (-44.1, 16.9))):
        put('big_bag', x, z, f, yaw=0.12 * rig_rand(i), key='chem_store')
    for i, (x, z) in enumerate(((-44.8, 11.6),)):
        put('big_bag', x, z, f + 0.98, yaw=0.3, key='chem_store')
    # pallet truck in the aisle
    for s in (-1, 1):
        box(a, 'red', (-46.6 + s * 0.2, f + 0.09, 13.9), (0.16, 0.06, 1.15))
        rod(a, 'rubber', (-46.6 + s * 0.2 - 0.06, f + 0.06, 14.35), (-46.6 + s * 0.2 + 0.06, f + 0.06, 14.35), 0.055, 8, caps=True)
    box(a, 'red', (-46.6, f + 0.22, 13.25), (0.56, 0.34, 0.18), bevel=0.02)
    tube(a, 'red', [(-46.6, f + 0.3, 13.2), (-46.6, f + 1.12, 12.8)], 0.022, 6)
    rod(a, 'black', (-46.8, f + 1.13, 12.79), (-46.4, f + 1.13, 12.79), 0.022, 6, caps=True)
    rod(a, 'rubber', (-46.7, f + 0.09, 13.2), (-46.5, f + 0.09, 13.2), 0.09, 10, caps=True)


# ================================================================ camp zone
def build_camp(a):
    a.node = 'camp'
    a.key = 'camp'
    for i, x in enumerate((24.0, 33.0, 42.0, 51.0)):
        ka = 'camp_wagon_b' if i == 1 else 'camp_wagon'
        kb = 'camp_wagon_b' if i == 3 else 'camp_wagon'
        for kit, z, yaw in ((ka, 35.0, 0.0), (kb, 45.0, PI)):
            put(kit, x, z, yaw=yaw, key='camp')
            c, s = math.cos(yaw), math.sin(yaw)
            LAYOUT['doorLamps'].append([round(x + c * -1.9, 2), 2.42, round(z + c * 1.42, 2)])
            if kit == 'camp_wagon_b':
                LAYOUT['smoke'].append([round(x + c * 3.1, 2), 3.75, round(z + c * -0.6, 2)])
    # shade canopy with break tables; posts at z 38.95 / 41.05 leave > 1.4 m to the steps
    cx, cz, hl, hz = 37.5, 40.0, 5.6, 1.05
    ridge, eave = 3.15, 2.62
    for i in range(5):
        x = cx - hl + i * hl / 2
        for s in (-1, 1):
            box(a, 'white', (x, eave / 2, cz + s * hz), (0.09, eave, 0.09))
            box(a, 'galv', (x, 0.03, cz + s * hz), (0.28, 0.05, 0.28))
            beam(a, 'white', (x, eave - 0.03, cz + s * 1.7), (x, ridge - 0.06, cz), 0.06, 0.09)
        beam(a, 'white', (x, eave - 0.05, cz - 1.5), (x, eave - 0.05, cz + 1.5), 0.05)
    for s in (-1, 1):
        beam(a, 'white', (cx - hl - 0.4, eave + 0.05, cz + s * hz), (cx + hl + 0.4, eave + 0.05, cz + s * hz), 0.06, 0.08)
        w = corr_wall(cx - hl - 0.5, cx + hl + 0.5, 0.5, 0.045)
        rings = [[(x, y0 + d, z) for x, d in w] + [(x, y0 + d - 0.015, z) for x, d in reversed(w)]
                 for z, y0 in ((cz + s * 0.0, ridge + 0.03), (cz + s * 1.85, eave + 0.06))]
        a.smooth = 12
        loft(a, 'green', rings)
        a.smooth = None
    box(a, 'green', (cx, ridge + 0.06, cz), (2 * hl + 1.0, 0.03, 0.34))
    slab(a, 'concrete', cx - 6.2, cx + 6.2, cz - 1.25, cz + 1.25, 0.0, 0.07, 0.8)
    for x in (cx - 3.4, cx + 0.2):  # tables with benches
        box(a, 'wood', (x, 0.78, cz), (2.0, 0.05, 0.7))
        for s in (-1, 1):
            box(a, 'wood', (x, 0.48, cz + s * 0.72), (2.0, 0.045, 0.28))
        for dx in (-0.75, 0.75):
            for s in (-1, 1):
                beam(a, 'dgrey', (x + dx, 0.06, cz + s * 0.78), (x + dx, 0.76, cz + s * 0.2), 0.05)
            box(a, 'dgrey', (x + dx, 0.43, cz), (0.05, 0.05, 1.6))
        lathe(a, 'white', (x + 0.4, 0.805, cz - 0.1), Y, [(0.05, 0), (0.05, 0.1), (0.04, 0.1), (0.04, 0.01)], 8)
        box(a, 'blue', (x - 0.4, 0.86, cz + 0.12), (0.24, 0.1, 0.16))
    drum(a, cx + 2.3, 0.07, cz + 0.6, 'yellow')  # waste drum
    # water dispenser and a small stand
    box(a, 'white', (cx + 4.6, 0.55, cz + 0.6), (0.36, 1.0, 0.36), bevel=0.02)
    lathe(a, 'lblue', (cx + 4.6, 1.05, cz + 0.6), Y, [(0.06, 0), (0.14, 0.06), (0.14, 0.36), (0.12, 0.38)], 10)
    for x in (cx - 3.4, cx + 0.2, cx + 3.8):
        box(a, 'Lamp', (x, eave - 0.12, cz), (0.9, 0.04, 0.09))
        LAYOUT['lamps'].append([round(x, 2), 2.48, cz])
    # duckboard path between the rows
    # cable bridge and septic / water service: fresh-water tank on a stand behind the north row
    a.key = 'camp_services'
    x, z = 28.5, 31.9
    lathe(a, 'white', (x, 1.65, z), X, [(0.35, -1.6), (0.72, -1.5), (0.8, -1.35), (0.8, 1.35), (0.72, 1.5), (0.35, 1.6)], 18)
    for dx in (-0.95, 0.95):
        box(a, 'blue', (x + dx, 0.45, z), (0.14, 0.9, 1.3))
        box(a, 'blue', (x + dx, 0.04, z), (0.3, 0.06, 1.5))
    for s in (-1, 1):
        box(a, 'blue', (x, 0.72, z + s * 0.62), (2.1, 0.1, 0.1))
    lathe(a, 'white', (x + 0.5, 2.4, z), Y, [(0.24, 0), (0.24, 0.12), (0.2, 0.15)], 12)
    tube(a, 'blue', [(x, 0.88, z + 0.3), (x, 0.2, z + 0.3), (x, 0.2, z + 1.55), (x - 2.0, 0.2, z + 1.55)], 0.04, 8, bend=0.12)
    box(a, 'grey', (x + 9.0, 0.9, 32.7), (1.5, 1.5, 0.8), bevel=0.02)  # power distribution box
    box(a, 'dgrey', (x + 9.0, 0.08, 32.7), (1.6, 0.14, 0.9))
    for dx in (-0.36, 0.36):
        quad(a, 'lgrey', [(x + 9 + dx - 0.33, 0.25, 32.3), (x + 9 + dx + 0.33, 0.25, 32.3), (x + 9 + dx + 0.33, 1.55, 32.3), (x + 9 + dx - 0.33, 1.55, 32.3)], NZ)
    quad(a, 'yellow', [(x + 8.52, 1.2, 32.3), (x + 8.76, 1.2, 32.3), (x + 8.64, 1.42, 32.3)], NZ, 0.02)
    # camp cables on short posts behind the north row
    for i, x0 in enumerate((24.0, 33.0, 42.0)):
        cord(a, 'black', sag((x0 + 4.0, 2.3, 33.8), (x0 + 5.0, 2.3, 33.8), 0.12, 4), 0.014)
        cord(a, 'black', sag((x0 + 4.0, 2.3, 46.2), (x0 + 5.0, 2.3, 46.2), 0.12, 4), 0.014)
    cord(a, 'black', sag((37.2, 1.65, 32.9), (37.0, 2.3, 33.8), 0.05, 3), 0.02)

    # --- muster point
    a.key = 'muster'
    a.at(16.0, 40.0)
    slab(a, 'concrete', -2.0, 2.0, -1.2, 2.4, 0.0, 0.065, 0.8)
    for s in (-1, 1):
        box(a, 'green', (s * 2.0, 0.05, 0.6), (0.08, 0.1, 3.7))
        box(a, 'green', (0, 0.05, 0.6 + s * 1.82), (4.08, 0.1, 0.08))
        rod(a, 'galv', (s * 0.62, 0.0, -0.9), (s * 0.62, 2.75, -0.9), 0.035, 8, caps=True)
        box(a, 'concrete', (s * 0.62, 0.08, -0.9), (0.4, 0.12, 0.4))
    box(a, 'green', (0, 2.05, -0.9), (1.4, 1.4, 0.04))
    for s, o in ((1, Z), (-1, NZ)):  # pictogram: four arrows to the centre, both faces
        z = -0.9 + s * 0.02
        for k in range(4):
            t = PI / 4 + k * PI / 2
            c, si = math.cos(t), math.sin(t)

            def P(r, w, z=z, c=c, si=si):
                return (r * c - w * si, 2.05 + r * si + w * c, z)
            quad(a, 'white', [P(0.62, -0.06), P(0.62, 0.06), P(0.42, 0.06), P(0.42, -0.06)], o)
            quad(a, 'white', [P(0.44, -0.15), P(0.44, 0.15), P(0.24, 0.0)], o)
        for dx in (-0.09, 0.0, 0.09):
            quad(a, 'white', [(dx - 0.035, 1.9, z), (dx + 0.035, 1.9, z), (dx + 0.035, 2.08, z), (dx - 0.035, 2.08, z)], o, 0.012)
            quad(a, 'white', [(dx - 0.028, 2.1, z), (dx + 0.028, 2.1, z), (dx + 0.028, 2.16, z), (dx - 0.028, 2.16, z)], o, 0.012)
    a.at()

    build_gate(a)
    build_comms_mast(a)


def build_gate(a):
    a.node = 'camp'
    a.key = 'gate'
    z = 52.0
    # barrier machine on the east side; the arm itself is the kit part 'gate_arm'
    box(a, 'concrete', (8.6, 0.06, z), (1.0, 0.16, 0.9))
    box(a, 'orange', (8.6, 0.68, z), (0.42, 1.1, 0.5), bevel=0.03)
    box(a, 'dgrey', (8.6, 1.25, z), (0.46, 0.06, 0.54))
    rod(a, 'dgrey', (8.6, 1.0, z - 0.3), (8.6, 1.0, z - 0.42), 0.1, 10, caps=True)
    put('gate_arm', 8.6, z - 0.42, 1.0, yaw=PI, key='gate', lift=GATE_OPEN)
    LAYOUT['gateArm'] = {'hinge': [8.6, 1.0, z - 0.42], 'yaw': round(PI, 4), 'openLift': GATE_OPEN,
                         'note': 'placed open; closed = lift 0 about the kit Z axis'}
    # rest post on the west side
    box(a, 'galv', (-0.45, 0.45, z - 0.42), (0.1, 0.9, 0.1))
    box(a, 'galv', (-0.45, 0.92, z - 0.42), (0.1, 0.06, 0.28))
    for x in (-1.0, 9.6):  # portal posts with reflector bands
        rod(a, 'white', (x, 0, z + 1.1), (x, 1.5, z + 1.1), 0.09, 10, caps=True)
        for yy in (0.7, 1.15):
            rod(a, 'red', (x, yy, z + 1.1), (x, yy + 0.2, z + 1.1), 0.096, 10)
    # speed bump
    a.dirt = 0.35
    for i in range(12):
        prism(a, 'yellow' if i % 2 else 'black', [(47.35, 0.0), (47.4, 0.05), (47.55, 0.085), (47.7, 0.085), (47.85, 0.05), (47.9, 0.0)], 'x', -0.6 + i * 0.72, 0.12 + i * 0.72)
    a.dirt = 1.0
    # guard booth at (11.5, 49)
    bx, bz = 11.5, 49.0
    box(a, 'concrete', (bx, 0.07, bz), (2.6, 0.16, 2.6))
    a.at(bx, bz)
    W, H = 1.05, 2.5
    box(a, 'white', (0, 0.65, 0), (2.1, 1.0, 2.1))
    box(a, 'orange', (0, 0.28, 0), (2.12, 0.24, 2.12))
    for sx in (-1, 1):
        for sz in (-1, 1):
            box(a, 'white', (sx * (W - 0.06), 1.4, sz * (W - 0.06)), (0.12, 2.5, 0.12))
    box(a, 'white', (0, 2.42, 0), (2.1, 0.36, 2.1))
    box(a, 'dgrey', (0, 2.66, 0), (2.5, 0.1, 2.5), bevel=0.02)
    box(a, 'white', (0, 1.7, W - 0.05), (2.0, 1.1, 0.06))
    for o, ax in ((NX, 'x'), (X, 'x'), (NZ, 'z')):
        s = o[0] or o[2]
        if ax == 'x':
            quad(a, 'Site_Window', [(s * (W - 0.05), 1.15, -0.92), (s * (W - 0.05), 1.15, 0.92), (s * (W - 0.05), 2.24, 0.92), (s * (W - 0.05), 2.24, -0.92)], o, 0.0)
        else:
            quad(a, 'Site_Window', [(-0.92, 1.15, s * (W - 0.05)), (0.92, 1.15, s * (W - 0.05)), (0.92, 2.24, s * (W - 0.05)), (-0.92, 2.24, s * (W - 0.05))], o, 0.0)
        if ax == 'x':
            box(a, 'white', (s * (W - 0.04), 1.7, 0), (0.05, 1.1, 0.05))
    box(a, 'grey', (0.3, 1.2, W), (0.85, 2.05, 0.05))  # door, south side
    quad(a, 'Site_Window', [(0.02, 1.4, W + 0.025), (0.58, 1.4, W + 0.025), (0.58, 2.05, W + 0.025), (0.02, 2.05, W + 0.025)], Z)
    box(a, 'silver', (-0.02, 1.1, W + 0.06), (0.12, 0.03, 0.04))
    box(a, 'galv', (0.3, 0.09, W + 0.5), (1.0, 0.18, 0.4))
    box(a, 'lgrey', (0.0, 2.8, 0.3), (0.8, 0.26, 0.6), bevel=0.02)  # AC
    box(a, 'Lamp', (0, 2.56, -1.2), (0.7, 0.05, 0.08))
    LAYOUT['lamps'].append([bx, 2.52, bz - 1.22])
    a.at()
    # round stop disc and a blank notice board beside the road
    rod(a, 'galv', (-1.9, 0, 48.6), (-1.9, 2.5, 48.6), 0.03, 8)
    lathe(a, 'red', (-1.9, 2.25, 48.64), Z, [(0.3, 0), (0.3, 0.02)], 8, phase=PI / 8)
    line(a, 'white', (-2.08, 2.25, 48.66), (-1.72, 2.25, 48.66), 0.09, Z)
    for x in (12.9, 14.9):
        rod(a, 'galv', (x, 0, 46.4), (x, 2.5, 46.4), 0.035, 8)
    box(a, 'white', (13.9, 1.85, 46.44), (2.3, 1.2, 0.04))
    quad(a, 'blue', [(12.8, 2.25, 46.46), (15.0, 2.25, 46.46), (15.0, 2.42, 46.46), (12.8, 2.42, 46.46)], Z)
    for i, c in enumerate(('yellow', 'blue', 'red', 'green')):  # colour-coded pictogram tiles, no text
        xx = 13.05 + i * 0.57
        quad(a, c, [(xx - 0.2, 1.5, 46.46), (xx + 0.2, 1.5, 46.46), (xx + 0.2, 1.95, 46.46), (xx - 0.2, 1.95, 46.46)], Z)
        quad(a, 'white', [(xx + 0.12 * math.cos(t), 1.72 + 0.12 * math.sin(t), 46.46) for t in [k * PI / 4 for k in range(8)]], Z, 0.018)


def build_comms_mast(a):
    a.node = 'camp'
    a.key = 'comms_mast'
    cx, cz, H = 57.0, 40.0, 18.0
    box(a, 'concrete', (cx, 0.12, cz), (1.6, 0.26, 1.6))
    b, t = 0.42, 0.16
    n = 12

    def half(y):
        return b + (t - b) * (y - 0.25) / (H - 0.25)

    corners = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    for i in range(n):
        y0, y1 = 0.25 + (H - 0.25) * i / n, 0.25 + (H - 0.25) * (i + 1) / n
        col = 'red' if (i // 2) % 2 == 0 else 'white'
        h0, h1 = half(y0), half(y1)
        for sx, sz in corners:
            rod(a, col, (cx + sx * h0, y0, cz + sz * h0), (cx + sx * h1, y1, cz + sz * h1), 0.03, 5)
        for k in range(4):
            (ax, az), (bx, bz) = corners[k], corners[(k + 1) % 4]
            if i % 2:
                (ax, az), (bx, bz) = (bx, bz), (ax, az)
            rod(a, col, (cx + ax * h0, y0, cz + az * h0), (cx + bx * h1, y1, cz + bz * h1), 0.016, 3)
            rod(a, col, (cx + ax * h1, y1, cz + az * h1), (cx + bx * h1, y1, cz + bz * h1), 0.016, 3)
    # dishes, panel antennas, whip, obstruction light
    for y, dv, r in ((14.6, Vector((-0.8, 0.05, 0.6)), 0.45), (12.6, Vector((0.2, 0.05, -1.0)), 0.33)):
        d = dv.normalized()
        c = Vector((cx, y, cz)) + Vector((d.x, 0, d.z)).normalized() * 0.55
        lathe(a, 'white', tuple(c), tuple(d), [(0.08, -0.16), (r * 0.6, -0.1), (r, 0.0), (r, 0.03), (r * 0.6, -0.06), (0.05, -0.1)], 16)
        rod(a, 'galv', (cx, y, cz), tuple(c - d * 0.12), 0.03, 6)
        rod(a, 'dgrey', tuple(c - d * 0.1), tuple(c + d * r * 0.6), 0.015, 5, caps=True)
    for k in range(3):
        t0 = k * 2 * PI / 3 + 0.4
        x, z = cx + 0.42 * math.cos(t0), cz + 0.42 * math.sin(t0)
        box(a, 'white', (x, 17.0, z), (0.14, 1.1, 0.14), yaw=-t0)
        rod(a, 'galv', (cx, 17.1, cz), (x, 17.1, z), 0.02, 4)
    rod(a, 'white', (cx, H, cz), (cx, H + 1.7, cz), 0.018, 5)
    rod(a, 'red', (cx + 0.12, H, cz + 0.12), (cx + 0.12, H + 0.22, cz + 0.12), 0.07, 8, caps=True)
    LAYOUT['mastLight'] = [cx + 0.12, H + 0.15, cz + 0.12]
    ladder(a, (cx, 0.3, cz + 0.36), (cx, H - 1.2, cz + 0.16), Z, 0.34, 'galv', 0.4)
    # equipment cabinet and cable
    box(a, 'lgrey', (cx - 1.5, 0.85, cz), (0.7, 1.4, 0.7), bevel=0.02)
    box(a, 'concrete', (cx - 1.5, 0.08, cz), (0.9, 0.16, 0.9))
    quad(a, 'grey', [(cx - 1.85, 0.25, cz - 0.28), (cx - 1.85, 0.25, cz + 0.28), (cx - 1.85, 1.45, cz + 0.28), (cx - 1.85, 1.45, cz - 0.28)], NX)
    tube(a, 'black', [(cx - 1.2, 0.5, cz), (cx - 0.75, 0.35, cz), (cx - 0.36, 0.5, cz), (cx - 0.2, 12.0, cz)], 0.03, 5, bend=0.15)


# ================================================================= pit zone
def round_rect(hx, hz, r, nx, nz, nc=3):
    """Points of a rounded rectangle, counter-clockwise from +x."""
    pts = []
    for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(nc + 1):
            t = math.radians(a0 + 90 * i / nc)
            pts.append((sx * (hx - r) + r * math.cos(t), sz * (hz - r) + r * math.sin(t)))
        nxt = {0: (nx, 0), 90: (nz, 1), 180: (nx, 0), 270: (nz, 1)}[a0]
        x, z = pts[-1]
        ex, ez = (-x, z) if nxt[1] == 0 else (x, -z)
        for k in range(1, nxt[0]):
            pts.append((x + (ex - x) * k / nxt[0], z + (ez - z) * k / nxt[0]))
    return pts


def build_water_pit(a):
    """Lined reserve pit: soil berm, liner over the crest, floor at -1.6 m (ground stays open)."""
    a.node = 'pit'
    a.key = 'water_pit'
    cx, cz = 38.0, -30.0
    # (half x, half z, corner radius, y)
    soil = [(15.0, 8.0, 2.4, -0.05), (14.55, 7.55, 2.2, 0.3), (14.15, 7.15, 2.0, 0.5), (13.75, 6.75, 1.8, 0.5)]
    liner = [(14.25, 7.25, 2.0, 0.525), (13.8, 6.8, 1.8, 0.54), (13.6, 6.6, 1.7, 0.5), (13.1, 6.1, 1.5, 0.05), (12.1, 5.1, 1.2, -0.75), (11.05, 4.05, 1.0, -1.6)]

    def rings(levels, amp, ph):
        out = []
        for li, (hx, hz, r, y) in enumerate(levels):
            ps = round_rect(hx, hz, r, 12, 6)
            out.append([(cx + x, y + amp * rig_rand(i * 1.9 + li * 3 + ph) * (0 if y < -0.7 else 1), cz + z) for i, (x, z) in enumerate(ps)])
        return out
    s = rings(soil, 0.05, 0)
    s[0] = [(x, -0.05, z) for x, y, z in s[0]]
    loft(a, 'soil', s, caps=False, orient=Y)
    ln = rings(liner, 0.018, 5)
    n = len(ln[0])
    for li in range(len(ln)):
        for i in range(n):
            x, y, z = ln[li][i]
            k = 0.05 * rig_rand(i * 2.7 + li) if 1 < li < 5 else 0.0
            ln[li][i] = (x + k, y + 0.0, z + k)
    a.dirt = 0.2
    loft(a, 'liner', ln, caps=False, orient=Y)
    loft(a, 'liner', [ln[-1], [(cx + (x - cx) * 0.02, -1.6, cz + (z - cz) * 0.02) for x, y, z in ln[-1]]], caps=False, orient=Y)
    # liner skirt hanging over the outer crest
    a.dirt = 1.0
    # sand bags holding the liner edge
    for i, (x, z) in enumerate(round_rect(14.0, 7.0, 1.9, 9, 5, 2)):
        a.vary(0.1)
        a.at(cx + x, cz + z, 0.9 * rig_rand(i * 2.1), 0.51)
        sack(a, 0.0, 0.0, 0.0, 0.5, 0.28, 0.13, 'cream')
    a.at()
    a.shade = 1.0
    # fence on the berm shoulder; posts are kit parts, ropes are merged here
    fence = round_rect(14.6, 7.6, 2.0, 9, 5, 2)
    ends = []
    for i, (x, z) in enumerate(fence):
        p = (cx + x, 0.24, cz + z)
        put('fence_post', p[0], p[2], 0.22, yaw=0.0, key='water_pit')
        ends.append(p)
    gap = 3  # walk-in gap at the south-east corner side
    for i in range(len(ends)):
        if i == gap:
            continue
        p, q = ends[i], ends[(i + 1) % len(ends)]
        for h in (1.02, 0.58):
            cord(a, 'orange' if h > 0.8 else 'white', sag((p[0], p[1] + h, p[2]), (q[0], q[1] + h, q[2]), 0.04, 3), 0.011)
    # life ring on a board and a small transfer pump with its suction hose
    px, pz = cx + 4.0, cz + 8.6
    rod(a, 'white', (px - 2.4, 0, pz), (px - 2.4, 1.9, pz), 0.04, 6, caps=True)
    box(a, 'white', (px - 2.4, 1.45, pz + 0.05), (0.9, 0.9, 0.03))
    for k in range(4):
        col = 'red' if k % 2 else 'white'
        pts = [(px - 2.4 + 0.28 * math.cos(t), 1.45 + 0.28 * math.sin(t), pz + 0.11) for t in [k * PI / 2 + j * PI / 6 for j in range(4)]]
        tube(a, 'orange' if col == 'red' else 'white', pts, 0.055, 6, bend=0.01, n=1)
    a.key = 'pit_pump'
    box(a, 'dgrey', (px, 0.08, pz + 0.5), (1.7, 0.12, 0.8))
    box(a, 'orange', (px + 0.3, 0.52, pz + 0.5), (0.95, 0.72, 0.6), bevel=0.03)
    rod(a, 'black', (px + 0.55, 0.9, pz + 0.5), (px + 0.55, 1.15, pz + 0.5), 0.04, 8)
    lathe(a, 'blue', (px - 0.45, 0.42, pz + 0.5), X, [(0.12, -0.2), (0.24, -0.16), (0.24, 0.1), (0.14, 0.2)], 14)
    rod(a, 'blue', (px - 0.45, 0.6, pz + 0.5), (px - 0.45, 0.85, pz + 0.5), 0.08, 8, caps=True)
    tube(a, 'black', [(px - 0.6, 0.42, pz + 0.5), (px - 1.0, 0.42, pz + 0.4), (px - 1.0, 0.7, pz - 1.1), (px - 0.9, 0.62, pz - 2.0), (px - 0.6, -0.6, pz - 3.5), (px - 0.5, -0.9, pz - 3.9)], 0.07, 8, bend=0.5)
    tube(a, 'tarp', [(px - 0.45, 0.85, pz + 0.5), (px - 0.45, 1.0, pz + 0.75), (px - 0.4, 0.08, pz + 1.2), (px + 1.5, 0.07, pz + 1.9), (px + 5.0, 0.07, pz + 1.5)], 0.05, 6, bend=0.4)
    LAYOUT['holes'] = {'water_pit': [cx - 13.1, cz - 6.1, cx + 13.1, cz + 6.1]}
    LAYOUT['waterPlane'] = {'centre': [cx, -0.35, cz], 'size': [25.2, 11.2], 'note': 'liner opening at y -0.35, corner radius about 1.4'}

    # --- windsock pole
    a.node = 'well'
    a.key = 'windsock'
    wx, wz = 56.0, -4.0
    box(a, 'concrete', (wx, 0.1, wz), (0.9, 0.24, 0.9))
    rod(a, 'white', (wx, 0.2, wz), (wx, 3.6, wz), 0.06, 10)
    rod(a, 'white', (wx, 3.55, wz), (wx, 7.0, wz), 0.042, 10, caps=True)
    for y in (1.2, 2.8, 4.4, 5.8):
        rod(a, 'red', (wx, y, wz), (wx, y + 0.7, wz), 0.064 if y < 3 else 0.047, 10)
    box(a, 'galv', (wx, 0.24, wz), (0.36, 0.03, 0.36))
    for k in range(3):
        t = k * 2 * PI / 3 + 0.5
        cord(a, 'dgrey', [(wx, 4.6, wz), (wx + 1.9 * math.cos(t), 0.05, wz + 1.9 * math.sin(t))], 0.008)
        box(a, 'concrete', (wx + 1.9 * math.cos(t), 0.06, wz + 1.9 * math.sin(t)), (0.3, 0.14, 0.3))
    LAYOUT['windsock'] = [wx, 7.0, wz]


# ===================================================== perimeter berm, flare
def berm_strip(a, pts, h=1.0, taper=(True, True), w=1.7, seed=0):
    """Soil berm along a polyline (list of (x, z)); ends run out to grade when tapered."""
    P = [Vector((x, 0, z)) for x, z in pts]
    L = [0.0]
    for p, q in zip(P, P[1:]):
        L.append(L[-1] + (q - p).length)
    prof = [(-w, -0.08), (-w * 0.55, 0.62), (-w * 0.16, 1.0), (w * 0.2, 0.98), (w * 0.58, 0.55), (w, -0.08)]
    rings = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        s = Vector((-d.z, 0, d.x))
        k = 1.0
        if taper[0]:
            k = min(k, L[i] / 2.2)
        if taper[1]:
            k = min(k, (L[-1] - L[i]) / 2.2)
        k = max(k, 0.0) ** 0.7
        ring_ = []
        for j, (o, y) in enumerate(prof):
            n = rig_rand(i * 5.3 + j * 11.7 + seed)
            yy = y if j in (0, 5) else y * h * k * (1 + 0.13 * n)
            oo = o * (0.55 + 0.45 * k) + (0.12 * rig_rand(i * 3.7 + j * 2.9 + seed) if 0 < j < 5 else 0.18 * n)
            q = p + s * oo
            ring_.append((q.x, yy, q.z))
        rings.append(ring_)
    loft(a, 'soil', rings, caps=False, closed=False, orient=Y)


def path(points, step):
    """Resample a polyline at about 'step', keeping its corners rounded by the caller."""
    out = []
    for (x0, z0), (x1, z1) in zip(points, points[1:]):
        n = max(1, round(math.hypot(x1 - x0, z1 - z0) / step))
        out += [(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n) for i in range(n)]
    return out + [points[-1]]


def build_berm(a):
    a.key = 'berm'
    R = 4.0

    def corner(cx, cz, a0, a1, n=4):
        return [(cx + R * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + R * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    st = 2.4
    se, ne = corner(60 - R, 52 - R, 90, 0), corner(60 - R, -44 + R, 0, -90)
    nw, sw = corner(-60 + R, -44 + R, 270, 180), corner(-60 + R, 52 - R, 180, 90)
    a.node = 'camp'
    south_e = path([(9.8, 52.0), se[0]], st) + se[1:]
    berm_strip(a, south_e, taper=(True, False), seed=1)
    a.node = 'field'
    berm_strip(a, path([se[-1], ne[0]], st), taper=(False, False), seed=2)
    a.node = 'pit'
    berm_strip(a, ne + path([ne[-1], nw[0]], st)[1:] + nw[1:], taper=(False, False), seed=3)
    a.node = 'yard'
    berm_strip(a, path([nw[-1], sw[0]], st), taper=(False, False), seed=4)
    a.node = 'camp'
    berm_strip(a, sw + path([sw[-1], (-1.8, 52.0)], st)[1:], taper=(False, True), seed=5)
    LAYOUT['bermParts'] = {'halfWidth': 1.7, 'height': 1.0, 'centreline': [[60, 52], [60, -44], [-60, -44], [-60, 52]], 'gapX': [-1.8, 9.8]}


def build_flare(a):
    """Ground line over the field, bermed pit and vertical burner. Flame is drawn at runtime."""
    a.node = 'field'
    a.key = 'separator_lines'
    G = 'grey'
    y, r = 0.35, 0.09
    # sleeve through the perimeter berm, then diagonal run on sleepers
    rod(a, 'rust', (57.7, y, 10.6), (62.3, y, 10.6), 0.2, 12)
    A, E = Vector((63.0, y, 10.6)), Vector((104.0, y, -22.0))
    tube(a, G, [(57.8, y, 10.6), tuple(A), tuple(E), (106.0, y, -24.0), (107.3, y, -24.0)], r, 10, bend=0.8)
    d = (E - A).normalized()
    n = 12
    for i in range(1, n):
        p = A.lerp(E, i / n)
        yaw = math.atan2(-d.z, d.x)
        sleeper(a, p.x, p.z, y, r, yaw + N90)
        if i % 2 == 0:
            flange(a, tuple(p + d * 1.2), tuple(d), r, 0.045, G)
    sleeper(a, 105.0, -23.0, y, r, math.atan2(-d.z, d.x) + N90)
    # burner
    a.key = 'flare_pit'
    fx, fz = 108.0, -24.0
    slab(a, 'concrete', fx - 0.8, fx + 0.8, fz - 0.8, fz + 0.8, 0.0, 0.29, 0.55)
    lathe(a, 'dgrey', (fx, 0.3, fz), Y, [(0.2, 0.0), (0.2, 0.04), (0.1, 0.05), (0.1, 2.0), (0.13, 2.02), (0.13, 2.3)], 12)
    tube(a, G, [(107.2, y, fz), (fx - 0.12, y + 0.02, fz)], r, 10)
    flange(a, (107.3, y, fz), X, r, 0.045, G, 8)
    # tip: flame retention ring with slots, wind shield, pilot
    lathe(a, 'burnt', (fx, 2.3, fz), Y, [(0.13, 0), (0.17, 0.05), (0.17, 0.72), (0.14, 0.72), (0.13, 0.4)], 14)
    for k in range(8):
        t = 2 * PI * k / 8
        c, s = math.cos(t), math.sin(t)
        beam(a, 'rust', (fx + 0.42 * c, 2.35, fz + 0.42 * s), (fx + 0.5 * c, 3.05, fz + 0.5 * s), 0.3, 0.012, up=(c, 0, s))
        if k % 2 == 0:
            rod(a, 'rust', (fx + 0.13 * c, 2.5, fz + 0.13 * s), (fx + 0.44 * c, 2.5, fz + 0.44 * s), 0.015, 4)
    tube(a, 'steel', [(fx - 0.7, 0.32, fz + 0.25), (fx + 0.22, 0.32, fz + 0.25), (fx + 0.22, 3.0, fz + 0.12)], 0.018, 6, bend=0.15)
    for k in range(3):
        t = 2 * PI * k / 3 + 0.3
        cord(a, 'dgrey', [(fx, 2.2, fz), (fx + 2.6 * math.cos(t), 0.06, fz + 2.6 * math.sin(t))], 0.01)
        box(a, 'concrete', (fx + 2.6 * math.cos(t), 0.08, fz + 2.6 * math.sin(t)), (0.3, 0.2, 0.3))
    LAYOUT['flareTip'] = [fx, 3.02, fz]
    # scorched floor and berm ring, open towards the line (west-north-west gap for the pipe)
    for rr, y0, col in ((6.6, 0.03, 'dsoil'), (4.2, 0.045, 'burnt')):
        ringp = [(fx + rr * (1 + 0.1 * rig_rand(i * 1.3 + rr)) * math.cos(2 * PI * i / 18), y0, fz + rr * (1 + 0.1 * rig_rand(i * 2.1 + rr)) * math.sin(2 * PI * i / 18)) for i in range(18)]
        quad(a, col, ringp, Y, 0.0)
    pts = []
    for i in range(27):
        t = math.radians(168 + 324 * i / 26)
        pts.append((fx + 8.0 * math.cos(t), fz + 7.4 * math.sin(t)))
    # the gap faces the incoming line (from the north-west corner of the pit)
    berm_strip(a, pts, h=1.5, taper=(True, True), w=2.0, seed=9)
    # radiation shield between line end and burner, warning posts
    for z in (-26.2, -21.8):
        rod(a, 'dgrey', (105.2, 0, z), (105.2, 0.0 + 1.7, z), 0.05, 6, caps=True)


# ================================================================== vehicles
def wheel(a, x, y, z, r, w, side, seg=14, rim='rim', node='static', inner=False):
    """Tyre and dished rim; side = +1 when the visible face looks towards +z."""
    ax = (0, 0, side)
    if inner:  # inner tyre of a twin: tread only
        lathe(a, 'rubber', (x, y, z), ax, [(r, -w * 0.5), (r, w * 0.5)], seg, node=node)
        return
    lathe(a, 'rubber', (x, y, z), ax, [(r * 0.97, -w / 2), (r, -w * 0.36), (r, w * 0.36), (r * 0.93, w * 0.5), (r * 0.6, w * 0.5)],
          seg, caps='start', node=node)
    d = min(w, 0.4)
    loft_c = [(r * 0.61, w * 0.5), (r * 0.49, w * 0.5 - d * 0.24), (r * 0.25, w * 0.5 - d * 0.16), (r * 0.2, w * 0.5 + d * 0.04), (0.0, w * 0.5 + d * 0.04)]
    lathe_open(a, rim, (x, y, z), ax, loft_c, 10 if seg > 12 else 8, node)


def lathe_open(a, col, c, axis, prof, seg, node='static'):
    """Revolved surface without caps, seen from the +axis side."""
    C, D = Vector(c), Vector(axis).normalized()
    u = D.orthogonal().normalized()
    v = D.cross(u)
    rings = [[tuple(C + D * t + (u * math.cos(2 * PI * k / seg) + v * math.sin(2 * PI * k / seg)) * max(r, 1e-5)) for k in range(seg)] for r, t in prof]
    loft(a, col, rings, caps=False, orient=tuple(D), node=node)


def fender(a, x, y, z0, z1, r, col, a0=0.0, a1=PI, t=0.035, n=7):
    """Arched mudguard over a wheel centred at (x, y)."""
    o = [(x + r * math.cos(a0 + (a1 - a0) * i / n), y + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    i_ = [(x + (r - t) * math.cos(a0 + (a1 - a0) * i / n), y + (r - t) * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    prism(a, col, o + i_[::-1], 'z', min(z0, z1), max(z0, z1))


def lamp_pair(a, kit, x, y, z, w=0.3, h=0.15, out=X):
    for s in (-1, 1):
        quad(a, 'Lamp', [(x, y - h / 2, s * z - w / 2), (x, y - h / 2, s * z + w / 2), (x, y + h / 2, s * z + w / 2), (x, y + h / 2, s * z - w / 2)], out, 0.012)
    if kit:
        HEAD[kit] = [[round(x + 0.02, 3), round(y, 3), round(-z, 3)], [round(x + 0.02, 3), round(y, 3), round(z, 3)]]


def tail_pair(a, x, y, z, w=0.3, h=0.12):
    for s in (-1, 1):
        for k, c in ((-1, 'tail'), (1, 'amber')):
            zc = s * z + k * w * 0.25
            quad(a, c, [(x, y - h / 2, zc - w * 0.24), (x, y - h / 2, zc + w * 0.24), (x, y + h / 2, zc + w * 0.24), (x, y + h / 2, zc - w * 0.24)], NX, 0.012)


def mirror(a, x, y, z, s, h=0.42, w=0.2):
    rod(a, 'black', (x - 0.02, y + h * 0.4, z), (x + 0.06, y + h * 0.4, z + s * 0.2), 0.014, 5)
    rod(a, 'black', (x - 0.02, y - h * 0.4, z), (x + 0.06, y - h * 0.4, z + s * 0.2), 0.014, 5)
    box(a, 'black', (x + 0.07, y, z + s * 0.24), (0.07, h, w))
    quad(a, 'silver', [(x + 0.035, y - h * 0.4, z + s * 0.24 - w * 0.38), (x + 0.035, y - h * 0.4, z + s * 0.24 + w * 0.38),
                       (x + 0.035, y + h * 0.4, z + s * 0.24 + w * 0.38), (x + 0.035, y + h * 0.4, z + s * 0.24 - w * 0.38)], NX, 0.004)


def cab_over(a, xf, col, W=2.42, y0=1.0, H=1.95, L=1.95, wheel_x=None, kit=None, r=0.5, lower=0.42, stripe=None):
    """Cab-over truck cab; front face at x = xf, floor at y0, roof at y0 + H."""
    hw = W / 2
    xb = xf - L
    prof = [(xb, y0), (xf - 0.05, y0), (xf, y0 + 0.1), (xf, y0 + 0.82), (xf - 0.2, y0 + H - 0.16), (xf - 0.4, y0 + H), (xb + 0.08, y0 + H), (xb, y0 + H - 0.1)]
    prism(a, col, prof, 'z', -hw, hw, inset=0.05, edge=0.1)
    # bumper and entry steps below the floor, wheel arch behind them
    wx = wheel_x if wheel_x is not None else xf - 1.3
    x1 = min(wx + r + 0.12, xf - 0.35)
    prism(a, 'dgrey', [(x1, lower + 0.12), (x1 + 0.12, lower), (xf - 0.02, lower), (xf + 0.05, lower + 0.08), (xf + 0.05, y0 - 0.1), (xf - 0.02, y0 - 0.01), (x1, y0 - 0.01)], 'z', -hw, hw, inset=0.03, edge=0.06)
    for s in (-1, 1):
        z = s * hw
        quad(a, 'black', [(x1 + 0.08, lower + 0.24, z), (xf - 0.12, lower + 0.24, z), (xf - 0.12, lower + 0.3, z), (x1 + 0.08, lower + 0.3, z)], (0, 0, s))
        fender(a, wx, r, s * (hw - 0.42), s * (hw + 0.02), r + 0.1, 'dark', -0.1, PI * 0.96, n=6)
        # window, seams, handle
        w = [(xf - 0.3, y0 + 0.84), (xf - 0.46, y0 + H - 0.22), (xb + 0.52, y0 + H - 0.22), (xb + 0.52, y0 + 0.84)]
        quad(a, 'black', [(w[0][0] + 0.07, w[0][1] - 0.05, z), (w[1][0] + 0.05, w[1][1] + 0.05, z), (w[2][0] - 0.05, w[2][1] + 0.05, z), (w[3][0] - 0.05, w[3][1] - 0.05, z)], (0, 0, s), 0.006)
        quad(a, 'Site_Window', [(u, v, z) for u, v in w], (0, 0, s), 0.014)
        for p, q in (((xf - 0.16, y0 + 0.06), (xf - 0.16, y0 + 0.85)), ((xb + 0.4, y0 + 0.06), (xb + 0.4, y0 + H - 0.14)), ((xf - 0.16, y0 + 0.06), (xb + 0.4, y0 + 0.06))):
            line(a, 'black', (p[0], p[1], z), (q[0], q[1], z), 0.018, (0, 0, s), 0.004)
        box(a, 'black', (xb + 0.52, y0 + 0.7, z), (0.18, 0.04, 0.03))
        rod(a, 'silver', (xb + 0.3, y0 + 0.2, z + s * 0.05), (xb + 0.3, y0 + 1.1, z + s * 0.05), 0.014, 5)  # grab rail
        if stripe:
            line(a, stripe, (xf - 0.2, y0 + 0.42, z), (xb + 0.02, y0 + 0.42, z), 0.16, (0, 0, s), 0.003)
        mirror(a, xf - 0.12, y0 + H - 0.62, z, s, 0.5)
    # windscreen, visor, wipers
    n = (H - 0.98, 0.2, 0)
    f = lambda t, z: (xf - 0.2 * t, y0 + 0.82 + (H - 0.98) * t, z)
    quad(a, 'black', [f(0.02, -hw + 0.12), f(0.02, hw - 0.12), f(0.98, hw - 0.14), f(0.98, -hw + 0.14)], n, 0.006)
    quad(a, 'Site_Window', [f(0.08, -hw + 0.18), f(0.08, hw - 0.18), f(0.9, hw - 0.2), f(0.9, -hw + 0.2)], n, 0.014)
    for z in (-0.5, 0.35):
        line(a, 'black', f(0.05, z), f(0.5, z + 0.45), 0.02, n, 0.03)
    prism(a, 'black', [(xf - 0.2, y0 + H - 0.14), (xf + 0.08, y0 + H - 0.26), (xf + 0.08, y0 + H - 0.22), (xf - 0.2, y0 + H - 0.08)], 'z', -hw + 0.15, hw - 0.15)
    # grille
    quad(a, 'black', [(xf, y0 + 0.12, -hw + 0.3), (xf, y0 + 0.12, hw - 0.3), (xf, y0 + 0.62, hw - 0.3), (xf, y0 + 0.62, -hw + 0.3)], X, 0.006)
    for i in range(4):
        box(a, 'dgrey', (xf + 0.015, y0 + 0.18 + 0.125 * i, 0), (0.03, 0.05, W - 0.66))
    box(a, 'silver', (xf + 0.012, y0 + 0.7, 0), (0.024, 0.05, W - 0.6))
    lamp_pair(a, kit, xf + 0.05, y0 - 0.26, hw - 0.32, 0.36, 0.17)
    for s in (-1, 1):
        quad(a, 'amber', [(xf + 0.05, y0 - 0.32, s * (hw - 0.09) - 0.035), (xf + 0.05, y0 - 0.32, s * (hw - 0.09) + 0.035), (xf + 0.05, y0 - 0.2, s * (hw - 0.09) + 0.035), (xf + 0.05, y0 - 0.2, s * (hw - 0.09) - 0.035)], X)
    quad(a, 'white', [(xf + 0.05, lower + 0.1, -0.26), (xf + 0.05, lower + 0.1, 0.26), (xf + 0.05, lower + 0.21, 0.26), (xf + 0.05, lower + 0.21, -0.26)], X)
    lathe(a, 'amber', (xf - 0.9, y0 + H, 0.55), Y, [(0.09, 0), (0.09, 0.03), (0.07, 0.05), (0.07, 0.15), (0.04, 0.18)], 8)


def chassis(a, x0, x1, y=0.86, h=0.22, gauge_z=0.42):
    for s in (-1, 1):
        box(a, 'dark', ((x0 + x1) / 2, y, s * gauge_z), (x1 - x0, h, 0.09))
    n = max(2, round((x1 - x0) / 2.2))
    for i in range(n + 1):
        box(a, 'dark', (x0 + 0.08 + (x1 - x0 - 0.16) * i / n, y, 0), (0.1, h * 0.7, 2 * gauge_z))


def axle(a, x, r, w, track, twin=False, node='static', rim='rim', seg=None):
    """Axle beam with two wheels, or two twin wheels; track = outer face to outer face.

    twin='wide' draws one broad tyre per side (semitrailer).
    """
    if twin == 'wide':
        w = 0.56
    rod(a, 'dark', (x, r, -track / 2 + w), (x, r, track / 2 - w), r * 0.17, 8)
    if twin:
        rod(a, 'dark', (x - r * 0.42, r, 0), (x + r * 0.42, r, 0), r * 0.36, 8, caps=True)
    for s in (-1, 1):
        zc = s * (track / 2 - w / 2)
        wheel(a, x, r, zc, r, w, s, seg or (12 if twin else 14), rim=rim)
        if twin is True:
            wheel(a, x, r, zc - s * (w + 0.04), r, w, s, 12, inner=True)


def mudflap(a, x, z, w=0.55, y=0.3, h=0.5):
    box(a, 'black', (x, y + h / 2, z), (0.02, h, w))


def side_tank(a, x, z, s, L=1.0, col='galv'):
    """Fuel tank hung on the chassis with two straps."""
    lathe(a, col, (x, 0.68, z), X, [(0.2, -L / 2), (0.27, -L / 2 + 0.03), (0.27, L / 2 - 0.03), (0.2, L / 2)], 10)
    for k in (-0.3, 0.3):
        rod(a, 'dark', (x + k * L - 0.025, 0.68, z), (x + k * L + 0.025, 0.68, z), 0.292, 10)
    rod(a, 'black', (x + 0.25 * L, 0.9, z + s * 0.08), (x + 0.25 * L, 1.0, z + s * 0.1), 0.05, 8, caps=True)
    for k in (-0.3, 0.3):
        box(a, 'dark', (x + k * L, 0.72, z - s * 0.32), (0.06, 0.12, 0.3))


def exhaust_stack(a, x, z, y0, y1):
    rod(a, 'steel', (x, y0, z), (x, y1 - 0.5, z), 0.085, 8, caps=True)
    tube(a, 'steel', [(x, y1 - 0.5, z), (x, y1 - 0.05, z), (x - 0.12, y1 + 0.06, z)], 0.055, 6, bend=0.1, n=2)


def kit_pickup(a):
    """Double-cab pickup, 5.3 x 1.85 x 1.85 m."""
    n = a.node = 'pickup'
    C = 'white'
    hw, r = 0.9, 0.4
    xf, xr = 1.62, -1.62
    arch = lambda xc, rr=0.49: [(xc + rr * math.cos(t), r + rr * math.sin(t)) for t in [PI * i / 6 for i in range(7)]]  # from +x to -x
    yb = 0.4
    # front body and cabin sills (full width), wheel arches cut out
    low = [(-0.72, yb), (-0.72, 1.1), (0.92, 1.12), (1.2, 1.12), (2.3, 1.05), (2.5, 0.98), (2.56, 0.74), (2.56, yb + 0.05)] + [(xf + 0.49, yb)] + arch(xf) + [(xf - 0.49, yb)]
    prism(a, C, low, 'z', -hw, hw, inset=0.035, edge=0.07)
    box(a, 'black', (1.62, 0.62, 0), (1.05, 0.5, 1.3))  # closes the front wheel wells
    # load bed: floor, side panels with arches, tailgate
    side = [(-0.72, yb), (-0.72, 1.12), (-2.56, 1.12), (-2.6, 1.05), (-2.6, yb + 0.12), (xr - 0.49, yb + 0.04)] + arch(xr)[::-1] + [(xr + 0.49, yb)]
    for s in (-1, 1):
        prism(a, C, side, 'z', s * hw - (0.07 if s > 0 else 0), s * hw + (0.07 if s < 0 else 0))
        box(a, C, (-1.66, 1.12, s * (hw - 0.05)), (1.9, 0.05, 0.12))
        box(a, 'dark', (xr, 0.86, s * 0.68), (0.95, 0.3, 0.3))  # wheel box in the bed
    box(a, 'dark', (-1.66, 0.7, 0), (1.86, 0.06, 1.68))
    box(a, 'black', (-1.66, 0.55, 0), (1.8, 0.28, 1.1))
    box(a, C, (-2.57, 0.88, 0), (0.07, 0.5, 1.66))
    quad(a, 'lgrey', [(-2.605, 0.92, -0.2), (-2.605, 0.92, 0.2), (-2.605, 1.0, 0.2), (-2.605, 1.0, -0.2)], NX)
    # greenhouse
    lo = [(-0.72, 1.1), (1.02, 1.12)]
    hi = [(-0.52, 1.8), (0.18, 1.83)]
    zl, zh = hw - 0.05, hw - 0.2
    ring0 = [(lo[0][0], lo[0][1] - 0.03, -zl), (lo[1][0], lo[1][1] - 0.03, -zl), (lo[1][0], lo[1][1] - 0.03, zl), (lo[0][0], lo[0][1] - 0.03, zl)]
    ring1 = [(hi[0][0] - 0.06, hi[0][1] - 0.06, -zh), (hi[1][0] + 0.09, hi[1][1] - 0.06, -zh), (hi[1][0] + 0.09, hi[1][1] - 0.06, zh), (hi[0][0] - 0.06, hi[0][1] - 0.06, zh)]
    ring2 = [(hi[0][0] + 0.02, hi[0][1], -zh + 0.09), (hi[1][0] - 0.02, hi[1][1], -zh + 0.09), (hi[1][0] - 0.02, hi[1][1], zh - 0.09), (hi[0][0] + 0.02, hi[0][1], zh - 0.09)]
    loft(a, C, [ring0, ring1, ring2])

    def g(u, v, s):  # point on the side glass plane: u along x (0 rear..1 front), v up
        p = Vector(ring0[0]).lerp(Vector(ring0[1]), u)
        q = Vector(ring1[0]).lerp(Vector(ring1[1]), u)
        w = p.lerp(q, v)
        return (w.x, w.y, w.z * -s)
    for s in (-1, 1):
        o = (0, 0.25, s)
        quad(a, 'black', [g(0.03, 0.08, s), g(0.95, 0.08, s), g(0.95, 0.95, s), g(0.03, 0.95, s)], o, 0.004)
        for u0, u1 in ((0.07, 0.45), (0.5, 0.91)):
            quad(a, 'Site_Window', [g(u0, 0.12, s), g(u1, 0.12, s), g(u1, 0.9, s), g(u0, 0.9, s)], o, 0.012)
        z = s * hw
        for x in (-0.6, 0.12, 0.98):
            line(a, 'black', (x, 0.5, z), (x, 1.08, z), 0.014, (0, 0, s), 0.004)
        line(a, 'black', (-0.6, 0.5, z), (0.98, 0.5, z), 0.014, (0, 0, s), 0.004)
        line(a, 'orange', (-2.5, 0.92, z), (2.3, 0.92, z), 0.09, (0, 0, s), 0.003)
        for x in (-0.42, 0.3):
            box(a, 'black', (x, 0.99, z), (0.16, 0.035, 0.03))
        box(a, 'black', (0.15, 0.36, s * (hw - 0.02)), (1.75, 0.07, 0.16))  # step bar
        box(a, 'black', (0.86, 1.2, s * (hw + 0.1)), (0.1, 0.16, 0.18), bevel=0.02)
        fender(a, xf, r, s * (hw - 0.06), s * (hw + 0.045), 0.53, 'black', 0.02, PI - 0.02, 0.05, 6)
        fender(a, xr, r, s * (hw - 0.06), s * (hw + 0.045), 0.53, 'black', 0.02, PI - 0.02, 0.05, 6)
    quad(a, 'black', [(1.02, 1.1, -zl + 0.03), (1.02, 1.1, zl - 0.03), (0.27, 1.77, zh - 0.02), (0.27, 1.77, -zh + 0.02)], (0.6, 0.7, 0), 0.006)
    quad(a, 'Site_Window', [(0.97, 1.145, -zl + 0.09), (0.97, 1.145, zl - 0.09), (0.31, 1.735, zh - 0.06), (0.31, 1.735, -zh + 0.06)], (0.6, 0.7, 0), 0.014)
    quad(a, 'Site_Window', [(-0.7, 1.2, -zl + 0.12), (-0.7, 1.2, zl - 0.12), (-0.59, 1.68, zh - 0.05), (-0.59, 1.68, -zh + 0.05)], (-1, 0.2, 0), 0.02)
    # front: grille, lamps, bumper; rear bumper and lamps
    quad(a, 'black', [(2.56, 0.68, -0.52), (2.56, 0.68, 0.52), (2.507, 0.95, 0.52), (2.507, 0.95, -0.52)], X, 0.016)
    for i in range(3):
        box(a, 'silver', (2.56 - 0.018 * i, 0.74 + 0.075 * i, 0), (0.03, 0.022, 1.0))
    prism(a, 'dgrey', [(2.3, 0.36), (2.62, 0.36), (2.68, 0.44), (2.68, 0.58), (2.6, 0.64), (2.3, 0.64)], 'z', -hw - 0.01, hw + 0.01, inset=0.03, edge=0.12)
    HEAD[n] = [[2.56, 0.85, -0.71], [2.56, 0.85, 0.71]]
    for s in (-1, 1):
        quad(a, 'Lamp', [(2.556, 0.76, s * 0.71 - 0.15), (2.556, 0.76, s * 0.71 + 0.15), (2.511, 0.94, s * 0.71 + 0.15), (2.511, 0.94, s * 0.71 - 0.15)], X, 0.018)
        quad(a, 'tail', [(-2.6, 0.75, s * (hw - 0.08) - 0.05), (-2.6, 0.75, s * (hw - 0.08) + 0.05), (-2.6, 1.04, s * (hw - 0.08) + 0.05), (-2.6, 1.04, s * (hw - 0.08) - 0.05)], NX, 0.02)
        mudflap(a, xr - 0.46, s * 0.77, 0.28, 0.2, 0.3)
    box(a, 'dgrey', (-2.68, 0.5, 0), (0.14, 0.14, 1.75), bevel=0.02)
    quad(a, 'white', [(2.68, 0.44, -0.25), (2.68, 0.44, 0.25), (2.68, 0.54, 0.25), (2.68, 0.54, -0.25)], X)
    # roll bar with beacon, load in the bed
    for x in (-0.86,):
        tube(a, 'black', [(x, 0.72, -0.72), (x, 1.75, -0.62), (x, 1.75, 0.62), (x, 0.72, 0.72)], 0.035, 6, bend=0.15)
    lathe(a, 'amber', (-0.15, 1.82, 0), Y, [(0.09, 0), (0.09, 0.03), (0.07, 0.04), (0.07, 0.13), (0.03, 0.16)], 8)
    cord(a, 'black', [(-0.86, 1.75, 0.55), (-0.86, 2.75, 0.55)], 0.007)
    cyl(a, 'orange', (-0.86, 2.82, 0.55), 0.035, 0.14, seg=5)
    box(a, 'red', (-1.35, 0.92, -0.3), (0.55, 0.36, 0.45), bevel=0.02)
    box(a, 'dgrey', (-1.95, 0.85, 0.25), (0.5, 0.24, 0.6))
    for x in (xf, xr):
        axle(a, x, r, 0.26, 1.78, rim='lgrey')


def kit_bus(a):
    """Crew bus on a truck-type chassis, 9.0 x 2.45 x 3.05 m."""
    n = a.node = 'crew_bus'
    C, hw = 'white', 1.2
    r = 0.48
    x0, x1 = -4.4, 4.35
    xf, xr = 2.95, -2.45
    arch = lambda xc, rr=0.6: [(xc + rr * math.cos(t), r + rr * math.sin(t)) for t in [PI * i / 6 for i in range(7)]]
    yb = 0.5
    low = [(x0, yb + 0.1), (x0, 1.42), (x1, 1.42), (x1 + 0.06, 1.2), (x1 + 0.06, yb)] + [(xf + 0.6, yb)] + arch(xf) + [(xf - 0.6, yb), (xr + 0.6, yb)] + arch(xr) + [(xr - 0.6, yb)]
    prism(a, 'orange', low, 'z', -hw, hw, inset=0.04, edge=0.08)
    for x in (xf, xr):
        box(a, 'black', (x, 0.78, 0), (1.24, 0.6, 1.5))
    up = [(x0, 1.41), (x0 + 0.04, 2.75), (x0 + 0.2, 2.92), (x1 - 0.42, 2.92), (x1 - 0.2, 2.75), (x1, 1.41)]
    prism(a, C, up, 'z', -hw, hw, inset=0.06, edge=0.14)
    for s in (-1, 1):
        o = (0, 0, s)
        z = s * hw
        quad(a, 'black', [(x0 + 0.25, 1.62, z), (x1 - 0.3, 1.62, z), (x1 - 0.5, 2.5, z), (x0 + 0.25, 2.5, z)], o, 0.005)
        xs = [x0 + 0.32 + i * 1.12 for i in range(8)]
        for i, xa in enumerate(xs[:-1]):
            xb = xa + 1.04
            if s > 0 and 2.0 < xa < 3.0:
                pass
            if i == 6:
                quad(a, 'Site_Window', [(xa, 1.68, z), (x1 - 0.38, 1.68, z), (x1 - 0.54, 2.44, z), (xa, 2.44, z)], o, 0.014)
            else:
                quad(a, 'Site_Window', [(xa, 1.68, z), (xb, 1.68, z), (xb, 2.44, z), (xa, 2.44, z)], o, 0.014)
                line(a, 'dgrey', (xa, 2.2, z), (xb, 2.2, z), 0.02, o, 0.02)
        line(a, 'white', (x0 + 0.05, 1.2, z), (x1 - 0.1, 1.2, z), 0.07, o, 0.004)
        for i in range(3):
            xa = -1.6 + 1.2 * i
            for p, q in (((xa, 0.6), (xa + 1.0, 0.6)), ((xa, 1.05), (xa + 1.0, 1.05)), ((xa, 0.6), (xa, 1.05)), ((xa + 1.0, 0.6), (xa + 1.0, 1.05))):
                line(a, 'rust', (p[0], p[1], z), (q[0], q[1], z), 0.016, o, 0.004)
        mirror(a, x1 + 0.02, 2.0, z, s, 0.4, 0.18)
        fender(a, xf, r, s * (hw - 0.05), s * (hw + 0.03), 0.62, 'black', 0, PI, 0.05, 6)
        fender(a, xr, r, s * (hw - 0.05), s * (hw + 0.03), 0.62, 'black', 0, PI, 0.05, 6)
    # passenger door behind the front wheel, right side (+z)
    z = hw
    quad(a, 'dgrey', [(1.25, 0.56, z), (2.15, 0.56, z), (2.15, 2.62, z), (1.25, 2.62, z)], Z, 0.018)
    quad(a, 'Site_Window', [(1.33, 1.35, z), (2.07, 1.35, z), (2.07, 2.52, z), (1.33, 2.52, z)], Z, 0.026)
    box(a, 'galv', (1.7, 0.42, z + 0.06), (0.8, 0.04, 0.3))
    # front
    f = lambda t, zz: (x1 - 0.2 * t, 1.41 + 1.34 * t, zz)
    nn = (1.34, 0.2, 0)
    quad(a, 'black', [f(0.02, -hw + 0.1), f(0.02, hw - 0.1), f(0.97, hw - 0.14), f(0.97, -hw + 0.14)], nn, 0.006)
    quad(a, 'Site_Window', [f(0.1, -hw + 0.17), f(0.1, -0.02), f(0.86, -0.02), f(0.86, -hw + 0.2)], nn, 0.016)
    quad(a, 'Site_Window', [f(0.1, 0.02), f(0.1, hw - 0.17), f(0.86, hw - 0.2), f(0.86, 0.02)], nn, 0.016)
    for zz in (-0.6, 0.5):
        line(a, 'black', f(0.05, zz), f(0.5, zz + 0.4), 0.02, nn, 0.03)
    xx = x1 + 0.06
    quad(a, 'black', [(xx, 0.82, -0.55), (xx, 0.82, 0.55), (xx, 1.15, 0.55), (xx, 1.15, -0.55)], X, 0.006)
    for i in range(3):
        box(a, 'dgrey', (xx + 0.012, 0.89 + 0.1 * i, 0), (0.024, 0.035, 1.05))
    prism(a, 'dgrey', [(4.2, 0.42), (4.5, 0.42), (4.56, 0.5), (4.56, 0.68), (4.5, 0.74), (4.2, 0.74)], 'z', -hw, hw, inset=0.03, edge=0.14)
    lamp_pair(a, n, xx, 0.96, 0.84, 0.36, 0.2)
    for s in (-1, 1):
        quad(a, 'amber', [(xx, 0.88, s * 1.08 - 0.04), (xx, 0.88, s * 1.08 + 0.04), (xx, 1.04, s * 1.08 + 0.04), (xx, 1.04, s * 1.08 - 0.04)], X)
    # rear
    quad(a, 'Site_Window', [(x0 + 0.01, 1.7, -0.75), (x0 + 0.01, 1.7, 0.75), (x0 + 0.035, 2.5, 0.72), (x0 + 0.035, 2.5, -0.72)], NX, 0.016)
    tail_pair(a, x0, 1.0, 0.95, 0.32, 0.16)
    box(a, 'dgrey', (x0 - 0.05, 0.6, 0), (0.14, 0.18, 2.3), bevel=0.02)
    for i in range(5):
        line(a, 'black', (x0, 0.8 + 0.07 * i, -0.5), (x0, 0.8 + 0.07 * i, 0.5), 0.035, NX)
    # roof: AC unit, hatch, rack, beacon
    box(a, 'lgrey', (-1.2, 3.0, 0), (1.7, 0.2, 1.3), bevel=0.04)
    for z in (-0.32, 0.32):
        cyl(a, 'dark', (-1.2, 3.105, z), 0.24, 0.02, seg=12)
    box(a, 'lgrey', (1.4, 2.95, 0), (0.7, 0.07, 0.7), bevel=0.02)
    lathe(a, 'amber', (3.3, 2.92, 0), Y, [(0.09, 0), (0.09, 0.03), (0.07, 0.04), (0.07, 0.14), (0.03, 0.17)], 8)
    rod(a, 'dark', (-3.6, 0.45, 0.8), (-4.55, 0.42, 0.8), 0.05, 8, caps=True)  # tail pipe
    chassis(a, -4.2, 4.1, 0.62, 0.2)
    axle(a, xf, r, 0.27, 2.32)
    axle(a, xr, r, 0.27, 2.32, twin=True)
    for s in (-1, 1):
        mudflap(a, xr - 0.62, s * 0.88, 0.56, 0.22, 0.42)
    LAYOUT.setdefault('kitSmoke', {})[n] = [-4.6, 0.42, 0.8]


def kit_dump_truck(a):
    """Three-axle tipper, 8.2 x 2.5 x 3.2 m, loaded."""
    n = a.node = 'dump_truck'
    L2 = 4.1
    r, w = 0.52, 0.29
    cab_over(a, L2 - 0.06, 'orange', y0=1.05, H=1.9, L=1.9, wheel_x=2.72, kit=n, r=r)
    chassis(a, -3.75, 3.6, 0.92, 0.24)
    axle(a, 2.72, r, w, 2.42)
    for x in (-1.55, -2.95):
        axle(a, x, r, w, 2.44, twin=True)
        for s in (-1, 1):
            fender(a, x, r, s * 0.6, s * 1.22, r + 0.09, 'dark', 0.35, PI - 0.35, 0.025, 5)
    for s in (-1, 1):
        mudflap(a, -3.66, s * 0.92, 0.6, 0.28, 0.6)
    side_tank(a, 0.75, 0.92, 1, 1.1)
    box(a, 'dgrey', (0.75, 0.7, -0.95), (0.9, 0.5, 0.45), bevel=0.03)  # battery box
    for i in range(2):
        lathe(a, 'dark', (1.55, 0.72, s * 0.0 + (-0.95 if i == 0 else 0.95)), X, [(0.1, -0.22), (0.14, -0.2), (0.14, 0.2), (0.1, 0.22)], 8)
    exhaust_stack(a, 2.02, 0.98, 1.2, 3.35)
    # tipper body: tapered tub with ribs, rock lip over the cab
    C = 'orange'
    bx0, bx1 = -3.95, 1.75
    yb, yt = 1.22, 2.62
    hw = 1.22
    t = 0.07
    ob = [(bx0 + 0.25, yb), (bx1 - 0.25, yb), (bx1, yt), (bx0 - 0.05, yt)]  # side silhouette
    for s in (-1, 1):
        rings = [[(x, y, s * (hw - (0.16 if y < 2 else 0.0))) for x, y in ob], [(x, y, s * (hw - t - (0.16 if y < 2 else 0.0))) for x, y in ob]]
        loft(a, C, rings)
        for i in range(6):
            x = bx0 + 0.55 + i * 0.92
            beam(a, C, (x, yb + 0.02, s * (hw - 0.12)), (x, yt - 0.04, s * (hw + 0.035)), 0.09, 0.08, up=(0, 0, s))
        box(a, C, ((bx0 + bx1) / 2 - 0.02, yt, s * (hw + 0.0)), (bx1 - bx0 + 0.1, 0.12, 0.14))
    box(a, C, ((bx0 + bx1) / 2, yb + 0.02, 0), (bx1 - bx0 - 0.5, 0.08, 2.1))
    prism(a, C, [(bx1 - 0.25, yb), (bx1 - 0.18, yb), (bx1 + 0.07, yt), (bx1, yt)], 'z', -hw + 0.05, hw - 0.05)
    prism(a, C, [(bx0 + 0.25, yb - 0.05), (bx0 + 0.32, yb - 0.05), (bx0 + 0.03, yt), (bx0 - 0.05, yt)], 'z', -hw + 0.03, hw - 0.03)  # tail gate
    for z in (-0.6, 0.6):
        beam(a, C, (bx0 + 0.22, yb + 0.05, z), (bx0 - 0.09, yt - 0.05, z), 0.1, 0.06)
    prism(a, C, [(bx1, yt - 0.06), (bx1 + 0.06, yt), (2.2, 3.05), (2.55, 3.18), (2.55, 3.22), (2.15, 3.11), (bx1 - 0.02, yt + 0.02)], 'z', -hw + 0.12, hw - 0.12)
    box(a, 'dark', (-0.9, 1.1, 0), (4.6, 0.16, 0.9))  # sub-frame
    rod(a, 'silver', (1.0, 0.9, 0), (1.35, 1.6, 0), 0.09, 8)
    rod(a, 'dark', (-3.7, 1.08, -0.7), (-3.7, 1.08, 0.7), 0.07, 8, caps=True)
    # load
    lv = []
    for (k, hh) in ((1.0, 2.36), (0.72, 2.66), (0.38, 2.86), (0.08, 2.92)):
        lv.append([(-1.1 + 2.72 * k * cx * (1 + 0.05 * rig_rand(i + hh)), hh * (1 + 0.012 * rig_rand(i * 2 + hh * 9)), 1.12 * k * cz) for i, (cx, cz) in
                   enumerate([(1, -1), (0.33, -1), (-0.33, -1), (-1, -1), (-1, 0), (-1, 1), (-0.33, 1), (0.33, 1), (1, 1), (1, 0)])])
    loft(a, 'mud', lv)
    tail_pair(a, -3.8, 0.86, 0.95, 0.36, 0.14)
    box(a, 'dgrey', (-3.76, 0.86, 0), (0.08, 0.2, 2.3))
    LAYOUT.setdefault('kitSmoke', {})[n] = [1.9, 3.42, 0.98]


def kit_tanker(a):
    """Three-axle water tanker with an elliptical tank, 9.4 x 2.5 x 3.2 m."""
    n = a.node = 'tanker_truck'
    xf = 4.64
    r, w = 0.52, 0.29
    cab_over(a, xf, 'white', y0=1.05, H=1.9, L=1.9, wheel_x=3.3, kit=n, r=r, stripe='blue')
    chassis(a, -4.45, 4.2, 0.92, 0.24)
    axle(a, 3.3, r, w, 2.42, seg=12)
    for x in (-1.9, -3.3):
        axle(a, x, r, w, 2.44, twin=True)
        for s in (-1, 1):
            fender(a, x, r, s * 0.6, s * 1.22, r + 0.09, 'dark', 0.2, PI - 0.2, 0.025, 6)
    for s in (-1, 1):
        mudflap(a, -4.0, s * 0.92, 0.6, 0.28, 0.6)
    exhaust_stack(a, 2.58, -0.98, 1.2, 3.3)
    # tank
    yc, ry, rz = 2.12, 0.86, 1.2
    x0, x1 = -4.5, 2.4
    seg = 18

    def ell(x, k):
        return [(x, yc + ry * k * math.sin(2 * PI * i / seg), rz * k * math.cos(2 * PI * i / seg)) for i in range(seg)]
    T = 'lblue'
    a.smooth = 65
    loft(a, T, [ell(x0, 0.5), ell(x0 + 0.06, 0.78), ell(x0 + 0.16, 0.94), ell(x0 + 0.3, 1.0), ell(x1 - 0.3, 1.0), ell(x1 - 0.16, 0.94), ell(x1 - 0.06, 0.78), ell(x1, 0.5)])
    a.smooth = None
    for x in (-3.0, -1.05, 0.9):
        loft(a, 'silver', [ell(x - 0.035, 1.012), ell(x + 0.035, 1.012)], caps=False)
    for s in (-1, 1):
        line(a, 'white', (x0 + 0.4, yc, s * rz), (x1 - 0.4, yc, s * rz), 0.22, (0, 0, s), 0.006)
    for x in (-3.8, -2.3, -0.8, 0.7, 1.9):  # saddles
        prism(a, 'dark', [(-0.95, 1.52), (-0.5, 1.02), (0.5, 1.02), (0.95, 1.52), (0.5, 1.4), (-0.5, 1.4)], 'x', x - 0.05, x + 0.05)
    # catwalk with rail and manholes
    box(a, 'galv', ((x0 + x1) / 2, yc + ry + 0.05, 0), (x1 - x0 - 1.0, 0.04, 0.62))
    for x in (-2.4, 1.0):
        lathe(a, 'silver', (x, yc + ry + 0.02, 0), Y, [(0.27, 0), (0.27, 0.13), (0.3, 0.14), (0.3, 0.18), (0.1, 0.22)], 10)
    for s in (0.34,):
        for x in (-3.9, -1.95, 0.0, 1.8):
            rod(a, 'galv', (x, yc + ry, s), (x, yc + ry + 0.55, s), 0.018, 5)
        rod(a, 'galv', (-3.9, yc + ry + 0.55, s), (1.8, yc + ry + 0.55, s), 0.018, 5)
    ladder(a, (x0 - 0.1, 0.85, 0.55), (x0 - 0.02, yc + ry + 0.3, 0.55), NX, 0.4, 'galv', 0.3)
    # hose tubes, valve box, tank
    for s in (-1, 1):
        rod(a, 'galv', (-1.05, 0.98, s * 1.08), (2.1, 0.98, s * 1.08), 0.11, 8, caps=True)
        box(a, 'galv', (0.6, 0.72, s * 1.02), (0.5, 0.36, 0.4), bevel=0.02)
        tube(a, 'yellow', [(-1.25, 0.62, s * 1.18), (2.2, 0.62, s * 1.18)], 0.025, 5)  # side guard rail
        for x in (-1.1, 0.4, 2.0):
            rod(a, 'dark', (x, 0.62, s * 1.18), (x, 0.86, s * 0.5), 0.02, 5)
    side_tank(a, 1.75, 0.86, 1, 0.8)
    box(a, 'galv', (-4.62, 0.98, -0.35), (0.3, 0.6, 1.0), bevel=0.02)
    rod(a, 'steel', (-4.7, 0.82, 0.5), (-4.45, 0.82, 0.5), 0.09, 10, caps=True)
    flange(a, (-4.7, 0.82, 0.5), X, 0.075, 0.03, 'steel')
    tail_pair(a, -4.55, 0.7, 0.98, 0.36, 0.14)
    box(a, 'dgrey', (-4.5, 0.7, 0), (0.08, 0.2, 2.3))
    LAYOUT.setdefault('kitSmoke', {})[n] = [2.46, 3.36, -0.98]


def kit_pipe_truck(a):
    """Two-axle tractor with a flat-bed semitrailer carrying drill pipe, 13 x 2.5 x 3 m."""
    n = a.node = 'pipe_truck'
    xf = 6.45
    r, w = 0.5, 0.28
    cab_over(a, xf, 'blue', y0=1.02, H=2.0, L=2.0, wheel_x=5.1, kit=n, r=r)
    chassis(a, 1.7, 6.1, 0.9, 0.22)
    axle(a, 5.1, r, w, 2.4, seg=12)
    axle(a, 2.45, r, w, 2.44, twin=True)
    for s in (-1, 1):
        fender(a, 2.45, r, s * 0.6, s * 1.22, r + 0.09, 'dark', 0.1, PI - 0.1, 0.03, 5)
        mudflap(a, 1.8, s * 0.92, 0.6, 0.28, 0.5)
    side_tank(a, 3.75, 0.92, 1, 1.0)
    box(a, 'galv', (3.75, 0.7, -0.95), (0.8, 0.5, 0.42), bevel=0.03)
    exhaust_stack(a, 4.25, -0.9, 1.1, 3.3)
    lathe(a, 'dark', (2.45, 1.02, 0), Y, [(0.45, 0), (0.45, 0.1), (0.3, 0.16)], 12)  # fifth wheel
    tube(a, 'red', [(4.35, 1.6, 0.15), (3.95, 1.35, 0.2), (3.6, 1.55, 0.15)], 0.02, 4, bend=0.2, n=2, caps=False)
    tube(a, 'black', [(4.35, 1.6, -0.15), (3.95, 1.3, -0.2), (3.6, 1.55, -0.15)], 0.02, 4, bend=0.2, n=2, caps=False)
    # trailer
    x0, x1 = -6.5, 3.6
    yd = 1.42
    D = 'red'
    for s in (-1, 1):
        prism(a, D, [(x0, yd - 0.14), (x0, yd - 0.42), (1.2, yd - 0.42), (1.6, yd - 0.24), (x1, yd - 0.24), (x1, yd - 0.14)], 'z', s * 0.45 - 0.05, s * 0.45 + 0.05)
        box(a, D, ((x0 + x1) / 2, yd - 0.07, s * 1.2), (x1 - x0, 0.16, 0.08))
        for i in range(7):
            x = x0 + 0.5 + i * 1.44
            line(a, 'amber' if i % 2 else 'white', (x, yd - 0.07, s * 1.24), (x + 0.3, yd - 0.07, s * 1.24), 0.05, (0, 0, s))
    for i in range(5):
        a.vary(0.1)
        box(a, 'wood', (x0 + 1.01 + i * 2.02, yd - 0.02, 0), (2.0, 0.05, 2.34))
    a.shade = 1.0
    for x in np.arange(x0 + 0.3, x1, 2.2):
        box(a, D, (x, yd - 0.16, 0), (0.08, 0.1, 2.3))
    box(a, D, (x1 - 0.03, yd + 0.45, 0), (0.07, 0.95, 2.4))  # headboard
    for x in (-3.4, -4.7):
        axle(a, x, r, w, 2.44, twin='wide')
        for s in (-1, 1):
            fender(a, x, r, s * 0.6, s * 1.22, r + 0.08, 'dark', 0.45, PI - 0.45, 0.025, 3)
    for s in (-1, 1):
        mudflap(a, -5.35, s * 0.92, 0.6, 0.26, 0.6)
        box(a, 'dgrey', (0.35, 0.55, s * 0.75), (0.12, 0.95, 0.12))  # landing legs
        box(a, 'dgrey', (0.35, 0.05, s * 0.75), (0.28, 0.06, 0.24))
        tube(a, 'galv', [(-2.6, 0.72, s * 1.16), (-0.2, 0.72, s * 1.16)], 0.03, 5)
        for x in (-2.4, -0.4):
            rod(a, 'dark', (x, 0.72, s * 1.16), (x, 1.05, s * 0.6), 0.022, 5)
        for x in (-5.9, -3.2, -0.5, 2.4):  # stanchions
            box(a, 'dgrey', (x, yd + 0.46, s * 1.13), (0.08, 0.92, 0.07))
    box(a, 'dgrey', (-1.4, 0.95, 0.9), (1.0, 0.45, 0.45), bevel=0.02)
    tail_pair(a, x0 - 0.02, yd - 0.3, 0.95, 0.4, 0.14)
    box(a, 'dgrey', (x0 + 0.02, yd - 0.3, 0), (0.08, 0.2, 2.35))
    box(a, 'dgrey', (x0 + 0.05, 0.62, 0), (0.08, 0.12, 2.2))
    for s in (-1, 1):
        beam(a, 'dgrey', (x0 + 0.05, 0.65, s * 0.7), (x0 + 0.15, yd - 0.3, s * 0.7), 0.07)
    # load: pipe with collars on timber; only pipes that can be seen are drawn full length
    for x in (-5.3, -1.5, 2.3):
        box(a, 'dwood', (x, yd + 0.05, 0), (0.12, 0.09, 2.1))
    rp = 0.13
    for lay in range(3):
        k = 7 - lay
        for i in range(k):
            a.vary(0.12)
            z = (i - (k - 1) / 2) * 0.285
            yy = yd + 0.1 + rp + lay * 0.247
            dx = 0.12 * rig_rand(i * 1.3 + lay)
            if lay == 2 or i in (0, k - 1):
                rod(a, 'dgrey', (-6.1 + dx, yy, z), (3.35 + dx, yy, z), rp * 0.88, 6)
            seen = lay == 2 or i in (0, k - 1)
            m = 7 if seen else 6
            lathe(a, 'steel', (-6.3 + dx, yy, z), X, [(rp * 0.8, 0.0), (rp, 0.0), (rp, 0.35)][0 if seen else 1:], m, caps=False)
            quad(a, 'black', [(-6.299 + dx, yy + rp * math.sin(t) * (0.8 if seen else 0.95), z + rp * math.cos(t) * (0.8 if seen else 0.95)) for t in [2 * PI * (j + 0.5) / m for j in range(m)]], NX, 0.0)
    a.shade = 1.0
    for x in (-3.6, 0.6):  # ratchet straps
        top = yd + 0.1 + 0.13 * 2 + 0.247 * 2 + 0.012
        pts = [(x, yd - 0.05, -1.24), (x, yd + 0.22, -1.03), (x, top, -0.7), (x, top, 0.7), (x, yd + 0.22, 1.03), (x, yd - 0.05, 1.24)]
        for p, q in zip(pts, pts[1:]):
            line(a, 'amber', p, q, 0.06, (0, abs(q[2] - p[2]), (p[2] + q[2]) * abs(q[1] - p[1])), 0.004)
    LAYOUT.setdefault('kitSmoke', {})[n] = [4.13, 3.36, -0.9]


def kit_telehandler(a):
    """Telescopic handler with pallet forks, about 6.2 x 2.35 x 2.5 m."""
    n = a.node = 'telehandler'
    C = 'yellow'
    r, w = 0.6, 0.4
    # chassis with the boom trough on the right, cab on the left
    prism(a, 'dark', [(-2.3, 0.55), (1.9, 0.55), (1.9, 1.0), (-2.3, 1.0)], 'z', -0.62, 0.62)
    prism(a, C, [(-2.55, 0.75), (-2.45, 1.35), (-2.1, 1.55), (-0.9, 1.55), (-0.9, 0.85), (-2.2, 0.7)], 'z', -1.12, -0.35, inset=0.04, edge=0.08)
    prism(a, C, [(-1.0, 0.6), (-1.0, 1.32), (0.95, 1.32), (0.95, 0.6)], 'z', 0.38, 1.12, inset=0.04, edge=0.08)  # engine cover, right
    for i in range(6):
        line(a, 'black', (-0.7 + 0.2 * i, 0.8, 1.12), (-0.7 + 0.2 * i, 1.18, 1.12), 0.09, Z)
    box(a, C, (-2.25, 1.1, 0.0), (0.7, 0.7, 1.1), bevel=0.04)
    for x in (1.35, -1.55):
        rod(a, 'dark', (x, r, -0.7), (x, r, 0.7), 0.12, 8)
        for s in (-1, 1):
            wheel(a, x, r, s * 0.95, r, w, s, rim='white')
            fender(a, x, r, s * 0.72, s * 1.17, r + 0.1, 'black', 0.25, PI - 0.25, 0.03, 6)
    # cab
    prism(a, C, [(-0.85, 0.7), (0.85, 0.7), (0.85, 1.25), (-0.85, 1.25)], 'z', -1.12, -0.3, inset=0.03, edge=0.06)
    zc0, zc1 = -1.1, -0.3
    for x, x2 in ((-0.82, -0.72), (0.82, 0.62)):
        for z in (zc0 + 0.04, zc1 - 0.04):
            beam(a, 'black', (x, 1.2, z), (x2, 2.4, z), 0.07)
    box(a, C, (-0.05, 2.44, (zc0 + zc1) / 2), (1.5, 0.1, 0.86), bevel=0.03)
    cabin = [[(-0.79, 1.24, zc0 + 0.03), (0.79, 1.24, zc0 + 0.03), (0.79, 1.24, zc1 - 0.03), (-0.79, 1.24, zc1 - 0.03)],
             [(-0.7, 2.4, zc0 + 0.03), (0.6, 2.4, zc0 + 0.03), (0.6, 2.4, zc1 - 0.03), (-0.7, 2.4, zc1 - 0.03)]]
    loft(a, 'Site_Window', cabin)
    line(a, 'black', (0.1, 1.25, zc0), (0.1, 2.38, zc0), 0.05, NZ, 0.012)
    line(a, 'black', (-0.8, 1.72, zc0), (0.1, 1.72, zc0), 0.05, NZ, 0.012)
    box(a, 'black', (0.0, 0.55, -1.12), (0.6, 0.04, 0.24))
    mirror(a, 0.8, 1.9, zc0, -1, 0.3, 0.16)
    lathe(a, 'amber', (-0.3, 2.49, -0.7), Y, [(0.08, 0), (0.08, 0.03), (0.06, 0.04), (0.06, 0.13), (0.03, 0.16)], 8)
    # boom: rear pivot high, nose low
    p, q = Vector((-2.2, 1.72, 0.05)), Vector((2.35, 0.95, 0.05))
    d = (q - p).normalized()
    beam(a, C, tuple(p - d * 0.25), tuple(p.lerp(q, 0.78)), 0.36, 0.42)
    beam(a, 'dgrey', tuple(p.lerp(q, 0.74)), tuple(p.lerp(q, 0.8)), 0.4, 0.46)
    beam(a, C, tuple(p.lerp(q, 0.7)), tuple(q), 0.27, 0.32)
    prism(a, C, [(q.x - 0.15, q.y + 0.16), (q.x + 0.05, q.y + 0.16), (q.x + 0.32, 0.62), (q.x + 0.32, 0.36), (q.x + 0.15, 0.36), (q.x - 0.15, q.y - 0.16)], 'z', -0.1, 0.2)
    rod(a, 'dark', (-1.0, 1.0, 0.05), (-0.35, 1.22, 0.05), 0.09, 8, caps=True)
    rod(a, 'silver', (-0.5, 1.17, 0.05), (0.1, 1.33, 0.05), 0.055, 8)
    # carriage and forks
    fx = q.x + 0.36
    for y in (0.3, 0.72):
        box(a, 'dark', (fx, y, 0.05), (0.07, 0.1, 1.2))
    for s in (-1, 1):
        box(a, 'dark', (fx, 0.55, 0.05 + s * 0.57), (0.05, 0.75, 0.05))
        z = 0.05 + s * 0.34
        prism(a, 'dgrey', [(fx + 0.04, 0.85), (fx + 0.04, 0.13), (fx + 1.18, 0.11), (fx + 1.18, 0.13), (fx + 0.09, 0.18), (fx + 0.09, 0.85)], 'z', z - 0.065, z + 0.065)
    box(a, 'dark', (fx, 0.9, 0.05), (0.05, 0.05, 1.2))
    quad(a, 'black', [(-2.55, 0.8, -1.0), (-2.55, 0.8, -0.5), (-2.47, 1.3, -0.5), (-2.47, 1.3, -1.0)], NX)
    tail_pair(a, -2.61, 1.25, 0.42, 0.24, 0.1)
    HEAD[n] = [[1.95, 1.12, -0.95], [1.95, 1.12, 0.95]]
    for s in (-1, 1):
        box(a, 'black', (1.88, 1.18, s * 0.95), (0.1, 0.2, 0.2))
        rod(a, 'black', (1.86, 1.1, s * 0.95), (1.6, 0.9, s * 0.62), 0.025, 5)
        quad(a, 'Lamp', [(1.93, 1.11, s * 0.95 - 0.08), (1.93, 1.11, s * 0.95 + 0.08), (1.93, 1.25, s * 0.95 + 0.08), (1.93, 1.25, s * 0.95 - 0.08)], X)
    tube(a, 'steel', [(-1.9, 1.5, 0.75), (-1.9, 1.95, 0.75), (-2.05, 2.02, 0.75)], 0.045, 8, bend=0.08)
    prism(a, C, [(-2.45, 0.75), (-2.4, 1.5), (-1.0, 1.4), (-1.0, 0.75)], 'z', 0.36, 1.1, inset=0.03, edge=0.06)
    LAYOUT.setdefault('kitSmoke', {})[n] = [-2.1, 2.06, 0.75]


# =============================================================== small kits
def sack(a, x, y, z, L, W, h, col, node='static'):
    """Filled sack lying flat: 20 triangles."""
    def r(k, yy, kx=None):
        kx = k if kx is None else kx
        return [(x + sx * L / 2 * kx, yy, z + sz * W / 2 * k) for sx, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    loft(a, col, [r(0.82, y + 0.01, 0.86), r(1.0, y + h * 0.5), r(0.78, y + h, 0.84)], node=node)


def kit_small(a):
    # --- open cuttings skip, 3.4 x 2.0 x 1.3
    a.node = 'cuttings_bin'
    C = 'yellow'
    L, W, H, t = 3.4, 2.0, 1.3, 0.06
    k = 0.3  # end rake
    out = [(-L / 2 + k, 0.14), (L / 2 - k, 0.14), (L / 2, H), (-L / 2, H)]
    for s in (-1, 1):
        prism(a, C, out, 'z', s * W / 2 - (t if s > 0 else 0), s * W / 2 + (t if s < 0 else 0))
        box(a, C, (0, H - 0.02, s * (W / 2 + 0.02)), (L + 0.08, 0.1, 0.12))
        for x in (-1.0, -0.35, 0.35, 1.0):
            box(a, C, (x, 0.7, s * (W / 2 + 0.03)), (0.09, 1.1, 0.07))
        for x in (-0.95, 0.95):  # lifting trunnions
            rod(a, 'dgrey', (x, 0.92, s * (W / 2 + 0.06)), (x, 0.92, s * (W / 2 + 0.17)), 0.07, 8, caps=True)
        box(a, 'dgrey', (0, 0.07, s * 0.6), (L - 0.7, 0.14, 0.14))
    for s in (-1, 1):
        prism(a, C, [(s * (L / 2 - k), 0.14), (s * (L / 2 - k - t), 0.14), (s * (L / 2 - t), H), (s * L / 2, H)], 'z', -W / 2, W / 2)
        box(a, C, (s * (L / 2 + 0.01), H - 0.02, 0), (0.1, 0.1, W))
    box(a, C, (0, 0.17, 0), (L - 2 * k, 0.06, W - 0.05))
    n = 14
    lv = []
    for li, (kk, hh) in enumerate(((1.0, 1.02), (0.74, 1.2), (0.42, 1.44), (0.12, 1.55))):
        ring_ = []
        for i in range(n):
            th = 2 * PI * i / n
            c, s = math.cos(th), math.sin(th)
            m = max(abs(c), abs(s)) if li == 0 else 0.9 + 0.12 * rig_rand(i * 1.7 + li * 3)
            ring_.append((1.55 * kk * c / m, hh + 0.05 * rig_rand(i * 2.9 + li), 0.93 * kk * s / m))
        lv.append(ring_)
    loft(a, 'mud', lv)

    # --- palletised sacks, 5 layers
    a.node = 'sack_pallet'
    pallet(a, 0, 0, 0, node='sack_pallet')
    for lay in range(5):
        y = 0.13 + lay * 0.165
        lay_xy = [(-0.4, -0.25), (0.0, -0.25), (0.4, -0.25), (-0.3, 0.25), (0.3, 0.25)]
        for i, (x, z) in enumerate(lay_xy):
            if lay % 2:
                x, z = -x, -z
            a.vary(0.07)
            j = rig_rand(i + lay * 5) * 0.015
            if i < 3:
                sack(a, x + j, y, z, 0.39, 0.5, 0.17, 'sack')
            else:
                sack(a, x + j, y, z, 0.6, 0.48, 0.17, 'sack')
    a.shade = 1.0

    # --- bulk bag
    a.node = 'big_bag'
    pallet_h = 0.0
    lv = []
    for (kk, y) in ((0.86, 0.0), (0.98, 0.1), (1.05, 0.45), (1.0, 0.82), (0.8, 0.94), (0.3, 1.0), (0.18, 1.02), (0.22, 1.2)):
        ring_ = []
        for i in range(12):
            th = 2 * PI * i / 12
            c, s = math.cos(th), math.sin(th)
            m = (abs(c) ** 4 + abs(s) ** 4) ** 0.25
            f = 1 + (0.03 * rig_rand(i * 2.3 + y * 7) if 0 < y < 1 else 0)
            ring_.append((0.47 * kk * f * c / m, y + pallet_h, 0.47 * kk * f * s / m))
        lv.append(ring_)
    a.smooth = 70
    loft(a, 'bag', lv)
    a.smooth = None
    for sx in (-1, 1):
        for sz in (-1, 1):
            tube(a, 'blue', [(sx * 0.4, 0.78, sz * 0.4), (sx * 0.36, 1.08, sz * 0.3), (sx * 0.22, 1.1, sz * 0.4), (sx * 0.36, 0.8, sz * 0.43)], 0.022, 4, bend=0.05, n=2)

    # --- casing joint along +X, 11 m, hollow ends
    a.node = 'casing_joint'
    r = 0.122
    HL = 5.4
    a.dirt = 0.0
    lathe(a, 'rust', (0, 0, 0), X, [(r * 0.88, -HL + 0.05), (r * 0.88, -HL), (r, -HL), (r, HL - 0.18), (r * 1.1, HL - 0.18), (r * 1.1, HL + 0.06), (r * 0.9, HL + 0.06), (r * 0.9, HL)], 12)
    lathe(a, 'red', (0, 0, 0), X, [(r * 1.02, -HL), (r * 1.03, -HL + 0.14)], 12, caps=False)
    for x, s in ((-HL + 0.03, -1), (HL + 0.02, 1)):
        quad(a, 'black', [(x, r * 0.86 * math.cos(2 * PI * i / 12), r * 0.86 * math.sin(2 * PI * i / 12)) for i in range(12)], (s, 0, 0), 0.0)
    a.dirt = 1.0

    # --- traffic cone
    a.node = 'cone'
    a.dirt = 0.3
    box(a, 'black', (0, 0.02, 0), (0.38, 0.04, 0.38))
    lathe(a, 'orange', (0, 0.04, 0), Y, [(0.15, 0), (0.115, 0.2)], 10, caps=False)
    lathe(a, 'white', (0, 0.04, 0), Y, [(0.115, 0.2), (0.085, 0.37)], 10, caps=False)
    lathe(a, 'orange', (0, 0.04, 0), Y, [(0.085, 0.37), (0.03, 0.68), (0.012, 0.69)], 10, caps=False)

    # --- concrete road barrier, 2 m along X
    a.dirt = 0.7
    a.node = 'barrier_block'
    prof = [(-0.3, 0.0), (0.3, 0.0), (0.3, 0.09), (0.13, 0.36), (0.1, 0.82), (-0.1, 0.82), (-0.13, 0.36), (-0.3, 0.09)]
    prism(a, 'concrete', prof, 'x', -1.0, 1.0)
    for s in (-1, 1):
        for i in range(4):
            x = -0.8 + 0.5 * i
            quad(a, 'red', [(x - 0.1, 0.46, s * 0.122), (x + 0.12, 0.46, s * 0.122), (x + 0.22, 0.74, s * 0.105), (x, 0.74, s * 0.105)], (0, 0.05, s), 0.008)
    for x in (-0.5, 0.5):
        quad(a, 'black', [(x - 0.15, 0.0, 0.3), (x + 0.15, 0.0, 0.3), (x + 0.15, 0.07, 0.3), (x - 0.15, 0.07, 0.3)], Z, 0.004)

    # --- fence post
    a.node = 'fence_post'
    rod(a, 'white', (0, -0.05, 0), (0, 1.14, 0), 0.03, 7, caps=True)
    rod(a, 'orange', (0, 0.9, 0), (0, 1.08, 0), 0.034, 7)
    for h in (1.02, 0.58):
        rod(a, 'black', (0, h, -0.045), (0, h, 0.045), 0.02, 5, caps=True)

    # --- barrier arm along +X from its hinge
    a.node = 'gate_arm'
    a.dirt = 0.0
    n = 9
    for i in range(n):
        beam(a, 'red' if i % 2 == 0 else 'white', (0.15 + i * 1.0, 0, 0), (1.15 + i * 1.0, 0, 0), 0.045, 0.11)
    box(a, 'dgrey', (-0.45, 0, 0), (0.7, 0.26, 0.12))
    box(a, 'dgrey', (0.1, 0, 0), (0.6, 0.15, 0.07))
    a.dirt = 1.0

    # --- area light: 7 m pole with an LED head on a short arm along +X
    a.node = 'site_lamp'
    box(a, 'concrete', (0, 0.2, 0), (0.6, 0.44, 0.6), bevel=0.03)
    rod(a, 'galv', (0, 0.4, 0), (0, 3.6, 0), 0.07, 8)
    rod(a, 'galv', (0, 3.6, 0), (0, 7.0, 0), 0.052, 8, caps=True)
    beam(a, 'galv', (0, 6.9, 0), (0.75, 7.05, 0), 0.05)
    beam(a, 'galv', (0, 6.45, 0), (0.42, 6.98, 0), 0.03)
    prism(a, 'dgrey', [(0.62, 7.0), (1.22, 7.0), (1.2, 7.07), (0.95, 7.12), (0.62, 7.12)], 'z', -0.16, 0.16)
    quad(a, 'Lamp', [(0.68, 7.0, -0.13), (1.17, 7.0, -0.13), (1.17, 7.0, 0.13), (0.68, 7.0, 0.13)], (0, -1, 0), 0.006)
    box(a, 'lgrey', (0.0, 1.35, 0.1), (0.22, 0.36, 0.14))


def kit_wagon(a, name, body, trim, variant):
    """Camp wagon-house on skids, 8.0 x 2.6 x 2.8 m, door side +Z."""
    a.node = name
    hx, hz = 4.0, 1.3
    y0, y1 = 0.42, 2.62
    # skid runners with raised noses, cross-members
    for s in (-1, 1):
        prism(a, 'dgrey', [(-hx - 0.05, 0.16), (-hx + 0.25, 0.0), (hx - 0.25, 0.0), (hx + 0.05, 0.16), (hx + 0.05, 0.28), (-hx - 0.05, 0.28)], 'z', s * 0.85 - 0.07, s * 0.85 + 0.07)
    for x in (-3.6, 0.0, 3.6):
        box(a, 'dgrey', (x, 0.34, 0), (0.12, 0.12, 2.5))
    for s in (-1, 1):
        rod(a, 'dgrey', (s * (hx - 0.02), 0.2, -0.95), (s * (hx - 0.02), 0.2, 0.95), 0.05, 6, caps=True)  # tow bar
    box(a, 'dgrey', (0, 0.4, 0), (2 * hx + 0.02, 0.09, 2 * hz + 0.02))
    # corrugated walls
    f = [(x, hz + d) for x, d in corr_wall(-hx, hx, 0.8, 0.035)]
    b = [(x, -hz - d) for x, d in corr_wall(hx, -hx, 0.8, 0.035)]
    a.smooth = 8
    prism(a, body, [(-hx, hz)] + f + [(hx, hz), (hx, -hz)] + b + [(-hx, -hz)], 'y', y0, y1)
    a.smooth = None
    # roof with overhang
    prism(a, 'lgrey', [(-1.38, 2.6), (1.38, 2.6), (1.38, 2.67), (0, 2.8), (-1.38, 2.67)], 'x', -hx - 0.08, hx + 0.08)
    # trim band, corner posts
    for s in (-1, 1):
        line(a, trim, (-hx, 0.68, s * hz), (hx, 0.68, s * hz), 0.3, (0, 0, s), 0.006)
        for sx in (-1, 1):
            box(a, trim, (sx * (hx - 0.03), 1.52, s * (hz - 0.03)), (0.1, 2.2, 0.1))
        line(a, trim, (s * hx, 0.68, -hz), (s * hx, 0.68, hz), 0.3, (s, 0, 0), 0.006)

    def window(x, w, s, yb=1.35, yt=2.15):
        z = s * hz
        o = (0, 0, s)
        box(a, 'white', (x, (yb + yt) / 2, z), (w + 0.14, yt - yb + 0.14, 0.09))
        quad(a, 'Site_Window', [(x - w / 2, yb, z + s * 0.045), (x + w / 2, yb, z + s * 0.045), (x + w / 2, yt, z + s * 0.045), (x - w / 2, yt, z + s * 0.045)], o, 0.004)
        line(a, 'white', (x, yb, z + s * 0.045), (x, yt, z + s * 0.045), 0.05, o, 0.012)
        box(a, 'white', (x, yb - 0.09, z + s * 0.05), (w + 0.22, 0.04, 0.14))
    xd = -1.9
    if variant == 0:
        for x in (-3.2, 0.2, 2.4):
            window(x, 0.95, 1)
        for x in (-2.6, 0.0, 2.6):
            window(x, 0.95, -1)
    else:
        window(-3.25, 0.7, 1, 1.75, 2.2)
        for x in (0.4, 2.6):
            window(x, 1.5, 1)
        for x in (-2.0, 2.0):
            window(x, 1.2, -1)
    # door with frame, glazing, handle, small hood and lamp
    box(a, 'white', (xd, 1.47, hz), (1.06, 2.12, 0.08))
    box(a, trim, (xd, 1.45, hz + 0.03), (0.9, 1.98, 0.06))
    quad(a, 'Site_Window', [(xd - 0.2, 1.65, hz + 0.06), (xd + 0.2, 1.65, hz + 0.06), (xd + 0.2, 2.2, hz + 0.06), (xd - 0.2, 2.2, hz + 0.06)], Z, 0.004)
    box(a, 'silver', (xd + 0.34, 1.4, hz + 0.08), (0.14, 0.03, 0.05))
    prism(a, trim, [(hz, 2.6), (hz + 0.75, 2.5), (hz + 0.75, 2.53), (hz, 2.65)], 'x', xd - 0.65, xd + 0.65)
    box(a, 'Lamp', (xd, 2.42, hz + 0.1), (0.24, 0.09, 0.1))
    # landing and steps, handrail
    box(a, 'galv', (xd, 0.43, hz + 0.45), (1.2, 0.05, 0.82))
    box(a, 'galv', (xd, 0.215, hz + 1.0), (1.1, 0.045, 0.3))
    for s in (-1, 1):
        beam(a, 'dgrey', (xd + s * 0.56, 0.0, hz + 1.14), (xd + s * 0.56, 0.42, hz + 0.72), 0.04, 0.12)
        box(a, 'dgrey', (xd + s * 0.56, 0.2, hz + 0.1), (0.05, 0.42, 0.05))
    x = xd - 0.58
    for z, yb in ((hz + 0.08, 0.44), (hz + 0.84, 0.44)):
        rod(a, 'yellow', (x, yb, z), (x, yb + 0.95, z), 0.02, 5)
    rod(a, 'yellow', (x, 1.39, hz + 0.08), (x, 1.39, hz + 0.84), 0.02, 5)
    rod(a, 'yellow', (x, 1.39, hz + 0.84), (x, 0.95, hz + 1.2), 0.02, 5)
    rod(a, 'yellow', (x, 0.95, hz + 1.2), (x, 0.0, hz + 1.2), 0.02, 5)
    # AC on the end wall, cable box, roof parts
    for s, z in (((1, 0.35), (1, -0.45)) if variant else ((1, 0.0),)):
        c = (s * (hx + 0.24), 1.95, z)
        box(a, 'white', c, (0.42, 0.6, 0.78))
        quad(a, 'dark', [(c[0] + s * 0.21, 1.95 + 0.23 * math.sin(t), z + 0.23 * math.cos(t)) for t in [k * PI / 5 for k in range(10)]], (s, 0, 0), 0.006)
        box(a, 'dgrey', (s * (hx + 0.2), 1.62, z), (0.4, 0.05, 0.7))
    box(a, 'grey', (-hx - 0.07, 1.6, 0.6), (0.14, 0.5, 0.4))
    rod(a, 'black', (-hx - 0.05, 0.3, 0.6), (-hx - 0.05, 1.35, 0.6), 0.02, 4)
    if variant:
        rod(a, 'steel', (3.1, 2.6, -0.6), (3.1, 3.6, -0.6), 0.09, 8)
        lathe(a, 'steel', (3.1, 3.62, -0.6), Y, [(0.17, 0), (0.02, 0.12)], 8)
        box(a, 'lgrey', (0.8, 2.88, 0.1), (1.0, 0.24, 0.7), bevel=0.02)
        rod(a, 'white', (-2.6, 2.7, -0.5), (-2.6, 3.05, -0.5), 0.05, 6, caps=True)
    else:
        lathe(a, 'steel', (2.2, 2.7, -0.3), Y, [(0.06, 0), (0.06, 0.2), (0.12, 0.2), (0.02, 0.3)], 8)


# ==================================================================== crew
def build_crew(a):
    """One worker, 1.8 m, facing +Z. Alpha 1 = coverall cloth to be tinted at runtime."""
    a.dirt = 0.0
    a.smooth = 58  # eight- and ten-sided limbs read as round
    seg = 10

    def ell(y, rx, rz, cx=0.0, cz=0.0, n=seg, p=2.4):
        out = []
        for i in range(n):
            t = 2 * PI * i / n
            c, s = math.cos(t), math.sin(t)
            m = (abs(c) ** p + abs(s) ** p) ** (1 / p)
            out.append((cx + rx * c / m, y, cz + rz * s / m))
        return out

    # --- torso, neck, head, hat
    a.node = 'crew_torso'
    body = [(0.85, 0.135, 0.095, 0.0), (0.92, 0.172, 0.118, -0.005), (1.0, 0.168, 0.112, 0.0), (1.09, 0.163, 0.11, 0.003), (1.22, 0.183, 0.122, 0.006),
            (1.34, 0.2, 0.128, 0.004), (1.43, 0.196, 0.108, 0.0), (1.48, 0.13, 0.082, -0.004), (1.5, 0.075, 0.066, 0.0)]
    loft(a, 'cloth', [ell(y, rx, rz, 0, cz) for y, rx, rz, cz in body])

    def band(y0, y1, col, off=0.004):
        def at(y):
            for (ya, xa, za, ca), (yb, xb, zb, cb) in zip(body, body[1:]):
                if ya <= y <= yb:
                    t = (y - ya) / (yb - ya)
                    return ell(y, xa + (xb - xa) * t + off, za + (zb - za) * t + off, 0, ca + (cb - ca) * t)
            raise ValueError(y)
        loft(a, col, [at(y0), at(y1)], caps=False, orient=None)
    band(1.0, 1.035, 'dark', 0.006)  # belt
    for y in (1.12, 1.265):
        band(y - 0.032, y + 0.032, 'hivis')
        band(y - 0.02, y + 0.02, 'silver', 0.006)
    for s in (-1, 1):  # shoulder braces, front and back
        for sz in (-1, 1):
            pts = [(s * 0.1, 1.29, sz * 0.131), (s * 0.1, 1.38, sz * 0.127), (s * 0.095, 1.45, sz * 0.098)]
            for p, q in zip(pts, pts[1:]):
                line(a, 'silver', p, q, 0.042, (0, 0.2, sz), 0.006)
    loft(a, 'cloth', [ell(1.485, 0.078, 0.07), ell(1.535, 0.066, 0.064, 0, 0.004)], caps=False, orient=None)  # collar
    loft(a, 'skin', [ell(1.49, 0.053, 0.054), ell(1.6, 0.05, 0.054, 0, 0.004)], caps=False)
    head = [(1.555, 0.035, 0.045, 0.022), (1.575, 0.055, 0.072, 0.02), (1.625, 0.07, 0.09, 0.012), (1.68, 0.076, 0.097, 0.006), (1.725, 0.074, 0.093, 0.0)]
    loft(a, 'skin', [ell(y, rx, rz, 0, cz, 10, 2.2) for y, rx, rz, cz in head])
    prism(a, 'skin', [(0.096, 1.672), (0.126, 1.637), (0.095, 1.628)], 'x', -0.012, 0.012)  # nose
    # safety glasses: curved strip
    g = [(-0.083, -0.02), (-0.078, 0.055), (-0.045, 0.102), (0.0, 0.112), (0.045, 0.102), (0.078, 0.055), (0.083, -0.02)]
    loft(a, 'lens', [[(x, 1.665, z) for x, z in g], [(x * 0.98, 1.705, z * 0.99) for x, z in g]], caps=False, closed=False, orient=Z)
    # hard hat: shell, ridge, brim with peak
    shell = [(1.708, 0.1, 0.122, 0.0), (1.735, 0.098, 0.12, 0.0), (1.768, 0.082, 0.1, -0.002), (1.79, 0.052, 0.064, -0.004), (1.799, 0.016, 0.02, -0.005)]
    loft(a, 'hat', [ell(y, rx, rz, 0, cz, 10, 2.0) for y, rx, rz, cz in shell])
    prism(a, 'hat', [(-0.09, 1.762), (-0.045, 1.795), (0.0, 1.8), (0.05, 1.79), (0.1, 1.755), (0.0, 1.76)], 'x', -0.014, 0.014)
    brim_o, brim_i = [], []
    for i in range(10):
        t = 2 * PI * i / 10
        c, s = math.cos(t), math.sin(t)
        fr = max(0.0, s) ** 2
        brim_o.append((0.112 * c, 1.704 - 0.008 * fr, 0.134 * s + 0.045 * fr))
        brim_i.append((0.098 * c, 1.716, 0.12 * s))
    low = [(x, y - 0.007, z) for x, y, z in brim_o]
    loft(a, 'hat', [low, brim_o, brim_i])
    # radio on the belt, chest pocket
    box(a, 'black', (-0.176, 1.02, 0.03), (0.034, 0.11, 0.055))

    # --- arms: pivot at the shoulder
    P = {}
    for s, name in ((1, 'crew_armL'), (-1, 'crew_armR')):
        a.node = name
        px, py = s * 0.2, 1.42
        P[name] = (px, py, 0.0)
        arm = [(0.052, 0.026, 0.034, -0.012, 0.0), (0.034, 0.05, 0.058, -0.004, 0.0), (-0.02, 0.06, 0.068, 0.01, 0.0), (-0.15, 0.052, 0.058, 0.03, 0.0),
               (-0.28, 0.045, 0.051, 0.048, 0.006), (-0.41, 0.041, 0.046, 0.056, 0.028), (-0.5, 0.037, 0.041, 0.06, 0.046)]
        loft(a, 'cloth', [ell(py + dy, rx, rz, px + s * cx, cz, 8, 2.1) for dy, rx, rz, cx, cz in arm])
        for d0, d1, col, o in ((-0.325, -0.395, 'hivis', 0.004), (-0.34, -0.38, 'silver', 0.006)):
            def ar(d):
                for (ya, xa, za, ca, ka), (yb, xb, zb, cb, kb) in zip(arm, arm[1:]):
                    if yb <= d <= ya:
                        t = (d - ya) / (yb - ya)
                        return ell(py + d, xa + (xb - xa) * t + o, za + (zb - za) * t + o, px + s * (ca + (cb - ca) * t), ka + (kb - ka) * t, 8, 2.1)
            loft(a, col, [ar(d0), ar(d1)], caps=False)
        hand = [(-0.49, 0.045, 0.049, 0.06, 0.045), (-0.55, 0.036, 0.042, 0.062, 0.055), (-0.61, 0.027, 0.05, 0.062, 0.068), (-0.685, 0.02, 0.043, 0.054, 0.08)]
        loft(a, 'glove', [ell(py + dy, rx, rz, px + s * cx, cz, 8, 2.4) for dy, rx, rz, cx, cz in hand])
        rod(a, 'glove', (px + s * 0.045, py - 0.57, 0.1), (px + s * 0.036, py - 0.645, 0.125), 0.015, 4, caps=True)

    # --- legs: pivot at the hip
    for s, name in ((1, 'crew_legL'), (-1, 'crew_legR')):
        a.node = name
        px, py = s * 0.088, 0.93
        P[name] = (px, py, 0.0)
        leg = [(0.02, 0.07, 0.09, 0.0, 0.0), (-0.06, 0.084, 0.106, 0.002, 0.0), (-0.22, 0.08, 0.094, 0.004, 0.004), (-0.44, 0.063, 0.071, 0.006, 0.008),
               (-0.58, 0.061, 0.071, 0.008, -0.004), (-0.76, 0.057, 0.063, 0.01, -0.01), (-0.82, 0.062, 0.07, 0.01, -0.008)]
        loft(a, 'cloth', [ell(py + dy, rx, rz, px + s * cx, cz, 8, 2.1) for dy, rx, rz, cx, cz in leg])
        for d0, d1, col, o in ((-0.505, -0.575, 'hivis', 0.004), (-0.52, -0.56, 'silver', 0.006)):
            def lr(d):
                for (ya, xa, za, ca, ka), (yb, xb, zb, cb, kb) in zip(leg, leg[1:]):
                    if yb <= d <= ya:
                        t = (d - ya) / (yb - ya)
                        return ell(py + d, xa + (xb - xa) * t + o, za + (zb - za) * t + o, px + s * (ca + (cb - ca) * t), ka + (kb - ka) * t, 8, 2.1)
            loft(a, col, [lr(d0), lr(d1)], caps=False)
        bx = px + s * 0.012
        boot = [(0.0, 0.046, 0.13, 0.05), (0.03, 0.05, 0.138, 0.052), (0.07, 0.047, 0.122, 0.042), (0.105, 0.045, 0.085, 0.012), (0.16, 0.046, 0.058, -0.012)]
        loft(a, 'boot', [ell(y, rx, rz, bx + s * 0.004 * (1 - y / 0.16), cz, 8, 2.6) for y, rx, rz, cz in boot])
    P['crew_torso'] = (0.0, 0.95, 0.0)
    return P


# =============================================================== placements
def build_traffic():
    """Parked vehicles, lamps, cones, barriers (instances only)."""
    put('dump_truck', 8.5, 24.0, key='dump_truck')
    for x in (-8.0, -12.5, -17.0):
        put('pickup', x, 45.0, yaw=N90, key='parking')
    put('crew_bus', -26.0, 45.0, yaw=N90, key='parking')
    put('pipe_truck', 43.3, 1.0, yaw=N90, key='pipe_truck')  # west of the pickup round
    put('telehandler', 24.0, 16.5, yaw=PI, key='telehandler')
    rig.DETAILS.setdefault('tanker_truck', [])
    # area lights: x, z, yaw of the arm
    for x, z, yaw in ((28.4, 40.0, 0.0), (46.6, 40.0, PI), (-21.4, 41.2, 0.0), (-33.4, 43.6, N90), (-41.0, -36.3, 0.0), (-39.6, 19.4, N90),
                      (-3.2, 49.0, 0.0), (12.6, 42.8, 0.0), (52.0, -13.4, PI), (17.6, 17.6, 0.0)):
        put('site_lamp', x, z, yaw=yaw, key='site_lamps')
        LAYOUT['lamps'].append([round(x + 0.92 * math.cos(yaw), 2), 6.98, round(z - 0.92 * math.sin(yaw), 2)])
    # crane exclusion zone
    for x, z in ((31.6, 13.4), (35.0, 13.2), (39.0, 13.2), (43.0, 13.4), (45.0, 16.6), (45.0, 20.0), (42.0, 22.8), (37.5, 22.9), (32.0, 22.6)):
        put('cone', x, z, yaw=x, key='cones')
    for x, z in ((4.0, 21.6), (12.9, 25.8), (13.0, 22.4), (43.9, 8.4), (50.2, 8.4)):
        put('cone', x, z, yaw=x, key='cones')
    # barriers: gate funnel and parking edge
    for x, z, yaw in ((-1.6, 46.4, N90), (-1.6, 44.2, N90), (9.4, 45.6, N90), (9.4, 43.4, N90), (-22.0, 49.6, 0.0), (-19.7, 49.6, 0.0), (-14.8, 49.6, 0.0), (-10.2, 49.6, 0.0),
                      (13.6, 30.0, 0.5), (15.7, 28.9, 0.5)):
        put('barrier_block', x, z, yaw=yaw, key='barriers')


KIT_INFO = {
    'camp_wagon': 'camp wagon-house on skids, living type; door side +Z',
    'camp_wagon_b': 'camp wagon-house on skids, canteen/office type with stove pipe; door side +Z',
    'pickup': 'double-cab pickup, forward +X',
    'crew_bus': 'crew bus, forward +X, door on the right (+Z)',
    'dump_truck': 'three-axle tipper with cuttings, forward +X',
    'tanker_truck': 'three-axle water tanker, forward +X; no parked instance, driven at runtime',
    'pipe_truck': 'tractor with flat-bed semitrailer and drill pipe, forward +X',
    'telehandler': 'telescopic handler with forks, forward +X',
    'cuttings_bin': 'open skip with heaped cuttings, long side X',
    'sack_pallet': 'pallet with five layers of sacks',
    'big_bag': 'bulk bag with lifting loops',
    'casing_joint': 'casing joint along X with coupling and thread protector, origin on the pipe axis',
    'cone': 'traffic cone',
    'barrier_block': 'concrete road barrier, 2 m along X',
    'fence_post': 'steel fence post with rope clips',
    'gate_arm': 'road-barrier arm along +X from its hinge at the origin (pivot axis Z)',
    'site_lamp': 'area light, 7 m pole, head on an arm along +X',
}
NO_SHADOW = {'cone', 'fence_post'}


def aabb(lo, hi):
    return [[round(float(v), 3) for v in lo], [round(float(v), 3) for v in hi]]


def main():
    os.makedirs(OUT, exist_ok=True)
    rig.DETAILS.clear()

    kit = SiteAsset(seed=3)
    for fn in (kit_pickup, kit_bus, kit_dump_truck, kit_tanker, kit_pipe_truck, kit_telehandler):
        fn(kit)
    kit_wagon(kit, 'camp_wagon', 'white', 'blue', 0)
    kit_wagon(kit, 'camp_wagon_b', 'cream', 'orange', 1)
    kit_small(kit)
    # kits overlap at the origin: bake each one alone
    kit_out, kit_tris = {}, {}
    groups = {}
    for p in kit.prims:
        groups.setdefault(p.node, []).append(p)
    for name in KIT_INFO:
        sub = SiteAsset(ground=name != 'casing_joint')
        sub.prims = groups.pop(name)
        kit_out.update(bake(sub))
        kit_tris[name] = sum(sub.tris.values())
    if groups:
        raise SystemExit(f'kit parts without a description: {sorted(groups)}')

    m = SiteAsset(seed=11)
    m.hole = (24.9, -36.1, 51.1, -23.9)
    for fn in (build_choke, build_separator, build_casing_rack, build_crane, build_mud_side, build_workshop, build_warehouse, build_chem_store,
               build_camp, build_water_pit, build_berm, build_flare):
        fn(m)
    build_traffic()
    # glazing and lamp lenses are a handful of quads: one node each instead of one per zone
    for p in m.prims:
        if p.mat in ('Site_Window', 'Lamp'):
            p.node = 'camp'
    main_out = bake(m)

    crew = SiteAsset(ground=False, seed=5)
    pivots = build_crew(crew)
    crew_out = bake(crew, ao_dist=0.25, ao_strength=0.55, mask=True)

    t_main = write_glb(os.path.join(OUT, 'site_main.glb'), main_out)
    t_kit = write_glb(os.path.join(OUT, 'site_kit.glb'), kit_out)
    t_crew = write_glb(os.path.join(OUT, 'crew.glb'), crew_out, pivots)

    # --- placements
    unknown = set(rig.DETAILS) - set(KIT_INFO)
    if unknown:
        raise SystemExit(f'placements for unknown kit parts: {sorted(unknown)}')
    details = {
        'schema': 'use.rig-details/1', 'units': 'm', 'class': 'C (illustrative)',
        'source': 'prototype/tools/blender/build_site.py', 'kitFile': 'site_kit.glb',
        'placement': '[x, y, z, qx, qy, qz, qw, uniformScale] in three.js coordinates; '
                     'vehicles point along kit +X, wagon doors face kit +Z',
        'kits': {k: {'description': d, 'nominalPipeRadius': None, 'shadow': k not in NO_SHADOW,
                     'trianglesPerInstance': kit_tris[k], 'instances': rig.DETAILS.get(k, [])} for k, d in KIT_INFO.items()},
    }
    write_json('site_details.json', details)

    # --- layout: footprints from merged parts and placed kits
    kit_box = {}
    for (name, _), g in kit_out.items():
        lo, hi = g['pos'].min(0), g['pos'].max(0)
        if name in kit_box:
            lo, hi = np.minimum(lo, kit_box[name][0]), np.maximum(hi, kit_box[name][1])
        kit_box[name] = (lo, hi)
    boxes = {k: list(v) for k, v in m.boxes.items()}
    parts = {}
    for name, pos, q, key in PUTS:
        lo, hi = kit_box[name]
        P = [tuple(Vector(pos) + q @ Vector((u, v, w))) for u in (lo[0], hi[0]) for v in (lo[1], hi[1]) for w in (lo[2], hi[2])]
        b = (np.min(P, 0), np.max(P, 0))
        boxes.setdefault(key, []).append(b)
        parts.setdefault(key, []).append({'kit': name, 'box': aabb(*b)})
    foot = {k: aabb(np.min([b[0] for b in v], 0), np.max([b[1] for b in v], 0)) for k, v in sorted(boxes.items())}
    ground = {k: aabb(np.min([b[0] for b in v], 0), np.max([b[1] for b in v], 0))
              for k, v in ((k, [b for b in v if b[0][1] < 2.0]) for k, v in sorted(boxes.items())) if v}
    VEH = ('pickup', 'crew_bus', 'dump_truck', 'tanker_truck', 'pipe_truck', 'telehandler')
    LAYOUT.update({
        'windows': 'material Site_Window in site_main.glb and site_kit.glb: wagons, guard booth, crane and vehicle cabs',
        'footprints': foot,
        'footprintsBelow2m': ground,
        'footprintParts': {k: v for k, v in parts.items() if k in ('camp', 'parking', 'cuttings_bins', 'barriers', 'site_lamps')},
        'vehicleSizes': {k: [round(float(v), 3) for v in (kit_box[k][1] - kit_box[k][0])] for k in VEH},
        'headlights': {k: HEAD[k] for k in VEH},
        'crewPivots': {k: list(v) for k, v in pivots.items()},
        'triangles': {'site_main': t_main, 'site_kit': t_kit, 'crew': t_crew,
                      'site_kit_drawn': sum(kit_tris[k] * len(rig.DETAILS.get(k, [])) for k in KIT_INFO)},
    })
    write_json('site_layout.json', LAYOUT)

    size = sum(os.path.getsize(os.path.join(OUT, f)) for f in ('site_main.glb', 'site_kit.glb', 'crew.glb'))
    print(f'site_main {t_main} tris / {len(main_out)} meshes; site_kit {t_kit} tris / {len(kit_out)} meshes; crew {t_crew} tris; {size / 1e6:.2f} MB')
    for k in KIT_INFO:
        print(f'  {k:14s} {kit_tris[k]:5d} x {len(rig.DETAILS.get(k, []))}')
    print('  zones', {f'{k[0]}/{k[1]}': v for k, v in m.tris.items()})
    print('  keys', dict(sorted(m.key_tris.items(), key=lambda v: -v[1])))
    print('  crew', {k[0]: v for k, v in crew.tris.items()})
    print('  drawn', LAYOUT['triangles']['site_kit_drawn'])


def write_json(name, obj):
    txt = json.dumps(obj, indent=1)
    txt = re.sub(r'\[\s+([-\d.e,\s]+?)\s+\]', lambda g: '[' + ', '.join(v.strip() for v in g.group(1).split(',')) + ']', txt)
    with open(os.path.join(OUT, name), 'w') as fh:
        fh.write(txt + '\n')


if __name__ == '__main__':
    main()
