"""Procedural land-rig asset builder for Prototype 0.4 (Visual Benchmark).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I build_rig.py <output_dir>          # bpy pip wheel
    blender -b -P build_rig.py -- <output_dir>   # full Blender

Outputs (glTF 2.0 binary, Y-up, metres):
    rig_main.glb   static rig + named animated/highlight nodes
    top_drive.glb  travelling block + top drive (moved at runtime)
    rig_layout.json  key points used by the runtime (flow path, hose ends)
    detail_kit.glb   small repeated parts (valves, flanges, unions, pipe
                     supports, gauges; 1b.1b: cable-tray segments, tray
                     stands, junction boxes, floodlights; 1b.1c: handrail
                     posts, ladder-cage segments; 1b.1d: tool boxes, drums, crates,
                     pallets, storage boxes), one node per <kit>__<material>,
                     authored at the origin (ROADMAP 1b.1a)
    rig_details.json instance placements of the kit parts; the runtime
                     draws each <kit>__<material> as ONE THREE.InstancedMesh

Nodes 'far_<name>__<material>' of rig_main.glb are the simple versions of machines that have a
close-up model in public/assets3d/equipment/ (1e.4). The walking grid is computed from them.
Which close-up model hides which of them: 'places[].replaces' in equipment/<name>.json (equip_info.py).

ENGINEERING STATUS: every dimension below is ILLUSTRATIVE (Class C).
Proportions are chosen to look plausible for a generic modern land rig;
they are NOT taken from any manufacturer, rating or standard and must not
be used for engineering purposes. No third-party geometry is used.

Authoring convention: all helper functions take THREE.JS coordinates
(x east, y up, z towards the camera). They are converted to Blender's
Z-up space internally; the glTF exporter converts back to Y-up.
"""
import json
import math
import os
import re
import sys
from contextlib import contextmanager

import bpy  # noqa: E402  (must precede bmesh)
import bmesh
from mathutils import Matrix, Quaternion, Vector

OUT = sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith('.py') else 'out'
os.makedirs(OUT, exist_ok=True)


def V(x, y, z):
    """three.js (x, y-up, z) -> Blender (x, -z, y)."""
    return Vector((x, -z, y))


# ---------------------------------------------------------------- materials
def srgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]


# name: (sRGB colour, metallic, roughness). Runtime adds textures by name prefix.
MATS = {
    'Paint_Yellow': (0xE0A526, 0.2, 0.55),
    'Paint_Blue': (0x2F5E8C, 0.2, 0.5),
    'Paint_Red': (0xB3261E, 0.2, 0.5),
    'Paint_Orange': (0xD9541A, 0.05, 0.45),  # lifeboats, the same as 'boat' in build_jackup.py
    'Button_Green': (0x1F8A3D, 0.0, 0.4),
    'Paint_White': (0xE4E4DE, 0.1, 0.55),
    'Paint_Grey': (0x6E737A, 0.25, 0.55),
    'Paint_Green': (0x66705A, 0.15, 0.6),
    'Paint_Steel': (0x56677A, 0.25, 0.55),
    'Paint_Dark': (0x2E3238, 0.35, 0.5),
    'Steel_Bare': (0x9A9EA3, 1.0, 0.42),
    'Chrome': (0xD8DADC, 1.0, 0.14),
    'Floor_Plate': (0x8C8E8A, 0.7, 0.5),
    'Grating': (0x8E908C, 0.7, 0.55),
    'Rubber': (0x1E1F21, 0.0, 0.85),
    'Concrete': (0x9A9690, 0.0, 0.9),
    'Glass': (0x33495A, 0.0, 0.08),
    'Glass_Clear': (0x9FB4C0, 0.0, 0.05),  # windows of the rooms one can walk into (1d.7)
    'Interior': (0xB9BDB8, 0.0, 0.6),  # desks and paper indoors: clean, without the weathering mask
    'Lamp': (0xFFF4D6, 0.0, 0.3),
    'Wire': (0x3A3B3D, 0.9, 0.45),
    'Wood': (0x9C7A4D, 0.0, 0.85),
    'Container_White': (0xE2E2DC, 0.2, 0.55),
    'Container_Yellow': (0xD9A020, 0.2, 0.55),
    'Container_Blue': (0x3C6E9E, 0.2, 0.55),
    'Line_Suction': (0x4E5560, 0.4, 0.5),
    'Line_Discharge': (0x8E2A22, 0.3, 0.5),
    'Line_Return': (0x4E5560, 0.4, 0.5),
    'Line_Oil': (0x66492F, 0.3, 0.5),  # crude on the platform, the brown of build_platform.py
}
# texture-space metres per UV unit (world-space box projection)
UV_SCALE = {'Grating': 1.0, 'Floor_Plate': 1.5, 'Concrete': 3.0}


def make_material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    col, met, rough = MATS[name]
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = srgb(col)
    bsdf.inputs['Metallic'].default_value = met
    bsdf.inputs['Roughness'].default_value = rough
    return m


# ----------------------------------------------------------------- geometry
class Asset:
    """Accumulates geometry per (node, material) so the export has few draw calls."""

    def __init__(self):
        self.parts = {}
        self.tris_by_node = {}  # filled by export(), after vertex welding
        self.group = 'static'  # node that receives 'static' geometry, see far()

    def bm(self, node, mat):
        key = (self.group if node == 'static' else node, mat)
        if key not in self.parts:
            self.parts[key] = bmesh.new()
        return self.parts[key]


@contextmanager
def far(a, node):
    """Simple version of a machine in a node group of its own ('far_pump1', ...), so that the app
    can hide it while the close-up model of equipment/*.glb is shown (ROADMAP 1e.4)."""
    a.group = node
    yield
    a.group = 'static'


def _faces(verts):
    return list({f for v in verts for f in v.link_faces})


def box(a, mat, c, size, yaw=0.0, node='static', bevel=0.0):
    bm = a.bm(node, mat)
    M = Matrix.Translation(V(*c)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Diagonal((size[0], size[2], size[1], 1))
    verts = bmesh.ops.create_cube(bm, size=1.0, matrix=M)['verts']
    if bevel > 0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=verts + edges, offset=bevel, segments=1, affect='EDGES', profile=0.5)


_AX = {'y': Matrix.Identity(4), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'z': Matrix.Rotation(math.pi / 2, 4, 'X')}


def cyl(a, mat, c, r, length, axis='y', seg=16, node='static', r2=None, caps=True):
    bm = a.bm(node, mat)
    M = Matrix.Translation(V(*c)) @ _AX[axis]
    res = bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r,
                                radius2=r if r2 is None else r2, depth=length, matrix=M)
    ax = (M.to_3x3() @ Vector((0, 0, 1))).normalized()
    for f in _faces(res['verts']):
        f.normal_update()
        f.smooth = abs(f.normal.dot(ax)) < 0.9


def sphere(a, mat, c, r, seg=16, node='static'):
    bm = a.bm(node, mat)
    res = bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r,
                                    matrix=Matrix.Translation(V(*c)))
    for f in _faces(res['verts']):
        f.smooth = True


def _basis(d, up):
    d = d.normalized()
    up = up.normalized()
    if abs(d.dot(up)) > 0.95:
        up = Vector((1, 0, 0)) if abs(d.x) < 0.9 else Vector((0, 1, 0))
    x = up.cross(d).normalized()
    y = d.cross(x)
    m = Matrix((x, y, d)).transposed()
    return m.to_4x4()


def beam(a, mat, p, q, w, h=None, up=(0, 1, 0), node='static'):
    """Rectangular member from p to q (three coords); w across, h along 'up'."""
    h = w if h is None else h
    P, Q = V(*p), V(*q)
    d = Q - P
    if d.length < 1e-6:
        return
    R = _basis(d, V(*up))
    M = Matrix.Translation((P + Q) / 2) @ R @ Matrix.Diagonal((w, h, d.length, 1))
    bmesh.ops.create_cube(a.bm(node, mat), size=1.0, matrix=M)


def rod(a, mat, p, q, r, seg=8, node='static', caps=False):
    P, Q = V(*p), V(*q)
    d = Q - P
    if d.length < 1e-6:
        return
    M = Matrix.Translation((P + Q) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bm = a.bm(node, mat)
    res = bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r, radius2=r,
                                depth=d.length, matrix=M)
    dn = d.normalized()
    for f in _faces(res['verts']):
        f.normal_update()
        f.smooth = abs(f.normal.dot(dn)) < 0.9


def pipe(a, mat, pts, r, seg=12, node='static', flanges=True):
    for p, q in zip(pts, pts[1:]):
        rod(a, mat, p, q, r, seg, node)
    for p in pts[1:-1]:
        sphere(a, mat, p, r * 1.02, seg, node)
    if flanges:
        for p, q in ((pts[0], pts[1]), (pts[-1], pts[-2])):
            d = (V(*q) - V(*p)).normalized() * 0.04
            P = V(*p) + d
            rod(a, mat, (P.x, P.z, -P.y), p, r * 1.45, seg, node, caps=True)


def ring(a, mat, c, R, r, axis='y', seg=16, node='static'):
    """Torus-like ring (handwheel) made of short rods; circle normal = axis."""
    def pt(k):
        t = 2 * math.pi * k / seg
        u, v = R * math.cos(t), R * math.sin(t)
        if axis == 'y':
            return (c[0] + u, c[1], c[2] + v)
        if axis == 'x':
            return (c[0], c[1] + u, c[2] + v)
        return (c[0] + u, c[1] + v, c[2])
    for k in range(seg):
        rod(a, mat, pt(k), pt(k + 1), r, 6, node)


def rail(a, p, q, h=1.07, mat='Paint_Yellow', posts=True, node='static'):
    """Two-rail guard rail with toe board; posts are instanced 'rail_post' parts (illustrative)."""
    P, Q = Vector(p), Vector(q)
    n = max(1, math.ceil((Q - P).length / 1.8))
    if posts:
        for i in range(n + 1):
            post(tuple(P.lerp(Q, i / n)), h)
    for hh in (h, h * 0.5):
        rod(a, mat, (P.x, P.y + hh, P.z), (Q.x, Q.y + hh, Q.z), 0.024, 6, node)
    beam(a, mat, (P.x, P.y + 0.05, P.z), (Q.x, Q.y + 0.05, Q.z), 0.012, 0.1, node=node)


POST_H = 1.07  # handrail height of the 'rail_post' kit part at scale 1 (illustrative)
_POSTS = set()  # positions already holding a post (rails meeting at a corner share it)


def post(foot, h=POST_H):
    """One instanced handrail post standing on 'foot' (three coords), rail height h."""
    key = tuple(round(v, 2) for v in foot)
    if key in _POSTS:
        return
    _POSTS.add(key)
    place('rail_post', foot, s=h / POST_H)


def gate(a, hinge, end, h=1.0, swing=0.0):
    """Swing gate across a handrail opening, hinged at 'hinge' (static, illustrative).

    swing turns the leaf about the hinge (radians about +Y): the gates at the two stair heads
    stand open so that a player on foot can pass (ROADMAP 1d.1)."""
    H, E = Vector(hinge), Vector(end)
    if swing:
        d = E - H
        c, s = math.cos(swing), math.sin(swing)
        E = H + Vector((c * d.x + s * d.z, d.y, -s * d.x + c * d.z))
    u = (E - H).normalized()
    p0, p1 = H + u * 0.07, E - u * 0.07
    up = Vector((0, 1, 0))
    for hh in (0.22, h * 0.6, h):
        rod(a, 'Paint_Red', tuple(p0 + up * hh), tuple(p1 + up * hh), 0.022, 6)
    for p in (p0, p1):
        rod(a, 'Paint_Red', tuple(p + up * 0.22), tuple(p + up * h), 0.022, 6)
    rod(a, 'Paint_Red', tuple(p0 + up * 0.22), tuple(p1 + up * h), 0.016, 5)
    for hh in (0.35, h - 0.12):
        cyl(a, 'Steel_Bare', tuple(H + u * 0.045 + up * hh), 0.035, 0.1, seg=8)  # spring hinge barrel


def flight(a, p0, p1, width=1.0, rail_h=1.0):
    """Straight grating stair from p0 (bottom) to p1 (top), running along +-x or +-z."""
    P0, P1 = Vector(p0), Vector(p1)
    u = Vector((P1.x - P0.x, 0, P1.z - P0.z)).normalized()
    side = Vector((abs(u.z), 0, abs(u.x)))  # +x for runs along z, +z for runs along x
    size = (0.27, 0.04, width) if abs(u.x) > 0.5 else (width, 0.04, 0.27)
    n = round((P1.y - P0.y) / 0.19)
    for i in range(1, n + 1):
        c = P0.lerp(P1, i / n)
        box(a, 'Grating', (c.x, c.y - 0.02, c.z), size)
    for k in (-1, 1):
        o = side * (k * width / 2)
        beam(a, 'Paint_Yellow', tuple(P0 + o), tuple(P1 + o), 0.06, 0.28, up=(0, 1, 0))
        rail(a, tuple(P0 + o), tuple(P1 + o), rail_h)


# ------------------------------------------------------------- components
FLOOR_Y = 7.0
MAST_BASE, MAST_TOP_HALF, MAST_H = 2.6, 1.1, 40.0


def mast_half(y):
    return MAST_BASE - (MAST_BASE - MAST_TOP_HALF) * (y - FLOOR_Y) / MAST_H


def build_substructure(a):
    S = 'Paint_Steel'
    for sx in (-1, 1):
        box(a, 'Paint_Dark', (sx * 4.6, 0.12, 0), (2.5, 0.24, 17.0))  # steel mats
        xs = (sx * 3.7, sx * 5.5)
        zs = (-7.75, -3.9, 0.0, 3.9, 7.75)
        for x in xs:
            for y in (0.5, 6.4):
                box(a, S, (x, y, 0), (0.45, 0.5, 16.0), bevel=0.02)
            for z in zs:
                box(a, S, (x, 3.45, z), (0.38, 5.4, 0.38))
            for z0, z1 in zip(zs, zs[1:]):
                beam(a, S, (x, 0.75, z0), (x, 6.15, z1), 0.2, up=(1, 0, 0))
                beam(a, S, (x, 0.75, z1), (x, 6.15, z0), 0.2, up=(1, 0, 0))
        for z in zs:
            for y in (0.5, 6.4):
                box(a, S, (sx * 4.6, y, z), (1.8, 0.35, 0.3))
    # floor beams + drill floor
    for z in (-7.75, -3.9, -1.2, 1.2, 3.9, 7.75):
        box(a, S, (0, 6.5, z), (11.4, 0.4, 0.35))
    box(a, 'Floor_Plate', (0, FLOOR_Y - 0.15, 0), (12.4, 0.3, 16.0))
    # rotary table
    box(a, 'Paint_Grey', (0, FLOOR_Y, 0), (2.0, 0.3, 2.0), bevel=0.03)
    # turning part (node 'rotary', spun at runtime about the well axis, 1b.4)
    cyl(a, 'Steel_Bare', (0, FLOOR_Y + 0.18, 0), 0.75, 0.06, seg=32, node='rotary')
    cyl(a, 'Paint_Dark', (0, FLOOR_Y + 0.2, 0), 0.32, 0.08, seg=24, node='rotary')
    for k in range(4):
        t = math.pi / 2 * k
        box(a, 'Paint_Dark', (0.52 * math.cos(t), FLOOR_Y + 0.225, 0.52 * math.sin(t)), (0.16, 0.05, 0.16), yaw=-t, node='rotary')
    # mousehole
    cyl(a, 'Paint_Dark', (1.6, FLOOR_Y + 0.05, -1.4), 0.18, 0.1, seg=12)
    # floor guard rails (gaps: V-door, stairs landing, doghouse bridge, standpipe)
    y = FLOOR_Y
    rail(a, (6.15, y, -6.0), (6.15, y, -1.3))
    rail(a, (6.15, y, 1.3), (6.15, y, 7.95))
    rail(a, (-6.15, y, -7.95), (-6.15, y, -4.4))
    rail(a, (-6.15, y, -3.6), (-6.15, y, 2.8))
    rail(a, (-6.15, y, 6.4), (-6.15, y, 7.95))
    rail(a, (-6.15, y, 7.95), (6.15, y, 7.95))
    rail(a, (-6.15, y, -7.95), (1.4, y, -7.95))
    rail(a, (3.6, y, -7.95), (6.15, y, -7.95))
    # 1b.1c swing gates: V-door (two leaves) and the stair landing entry
    post((6.15, y, -1.3))
    post((6.15, y, 1.3))
    gate(a, (6.15, y, -1.3), (6.15, y, 0.0))
    gate(a, (6.15, y, 1.3), (6.15, y, 0.0))
    rail(a, (6.15, y, -7.95), (6.15, y, -7.6))
    gate(a, (6.15, y, -7.6), (6.15, y, -6.0), swing=-math.pi / 2)  # stands open, inwards
    with far(a, 'far_drawworks'):
        build_drawworks(a)
    build_cabin(a)
    with far(a, 'far_bop'):
        build_bop(a)
    build_vdoor(a)
    build_stairs(a)
    build_doghouse(a)


def build_drawworks(a):
    y = FLOOR_Y
    box(a, 'Paint_Blue', (-4.7, y + 0.25, 0), (2.6, 0.5, 4.6), bevel=0.03)
    cyl(a, 'Steel_Bare', (-4.5, y + 1.1, 0), 0.55, 2.4, axis='z', seg=28)
    for s in (-1, 1):
        cyl(a, 'Paint_Blue', (-4.5, y + 1.1, s * 1.22), 0.82, 0.08, axis='z', seg=28)
        box(a, 'Paint_Blue', (-4.75, y + 1.15, s * 1.62), (2.3, 1.8, 0.7), bevel=0.05)
        cyl(a, 'Paint_Grey', (-5.25, y + 1.0, s * 2.35), 0.45, 0.9, axis='z', seg=20)
        for k in range(6):
            cyl(a, 'Paint_Grey', (-5.25, y + 1.0, s * (2.0 + 0.13 * k)), 0.5, 0.03, axis='z', seg=20)
    box(a, 'Paint_Blue', (-5.0, y + 1.95, 0), (1.4, 0.08, 2.5))
    # fast line drum -> crown (illustrative), hidden together with the simple drawworks
    rod(a, 'Wire', (-4.3, y + 1.6, 0.3), (-1.2, FLOOR_Y + MAST_H - 0.6, 0.35), 0.02, 5, node='far_fast_line')


def build_cabin(a):
    """Driller's cabin, open to walk in (1d.7): walls with window openings, door on the +z side,
    desk, chair and screen housings. The pictures on the screens are drawn at runtime
    (src/scene/console.js). ILLUSTRATIVE (Class C), not a console or ergonomics design."""
    y = FLOOR_Y
    X0, X1, Z0, Z1, T = -6.05, -3.45, 2.95, 6.25, 0.08

    def b(mat, x0, x1, y0, y1, z0, z1, bevel=0.0):
        box(a, mat, ((x0 + x1) / 2, y + (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), bevel=bevel)

    W, D = 'Paint_White', 'Paint_Dark'
    b('Rubber', X0 + 0.02, X1 - 0.02, 0.0, 0.07, Z0 + 0.02, Z1 - 0.02)  # floor (its edge must not lie on a nav cell border)
    b(W, X0, X1, 2.62, 2.8, Z0, Z1)  # ceiling
    b(D, X0 - 0.15, X1 + 0.15, 2.8, 2.9, Z0 - 0.15, Z1 + 0.15)  # roof
    b(W, X0, X0 + T, 0, 2.62, Z0, Z1)  # west wall, closed
    # east wall towards the well: big window
    b(W, X1 - T, X1, 0, 0.82, Z0, Z1)
    b(W, X1 - T, X1, 2.42, 2.62, Z0, Z1)
    for z0, z1 in ((Z0, Z0 + 0.12), (Z1 - 0.12, Z1), (4.56, 4.64)):
        b(W, X1 - T, X1, 0.82, 2.42, z0, z1)
    b('Glass_Clear', X1 - 0.05, X1 - 0.03, 0.82, 2.42, Z0 + 0.1, Z1 - 0.1)
    # north wall towards the drawworks: window
    b(W, X0, X1, 0, 1.0, Z0, Z0 + T)
    b(W, X0, X1, 2.42, 2.62, Z0, Z0 + T)
    for x0, x1 in ((X0, X0 + 0.5), (X1 - 0.12, X1)):
        b(W, x0, x1, 1.0, 2.42, Z0, Z0 + T)
    b('Glass_Clear', X0 + 0.45, X1 - 0.1, 1.0, 2.42, Z0 + 0.03, Z0 + 0.05)
    # south wall with the doorway; frame, leaf and handle are drawn by src/scene/doorways.js (1h.5)
    b(W, X0, -5.35, 0, 2.62, Z1 - T, Z1)
    b(W, -4.3, X1, 0, 2.62, Z1 - T, Z1)
    b(W, -5.35, -4.3, 2.2, 2.62, Z1 - T, Z1)
    # desk along the window, side panel, screens (housings), levers
    b(D, -4.05, X1 - T, 0.07, 0.72, 3.45, 5.75, bevel=0.02)
    b('Interior', -4.2, X1 - T, 0.72, 0.77, 3.35, 5.85, bevel=0.01)
    screens = (4.17, 4.97)
    for zc in screens:
        beam(a, 'Rubber', (-3.66, y + 0.77, zc), (-3.66, y + 0.95, zc), 0.08)
        b('Rubber', -3.70, -3.65, 0.88, 1.36, zc - 0.385, zc + 0.385, bevel=0.01)
    b('Lamp', -4.95, -4.75, 2.59, 2.62, 3.5, 5.7)  # ceiling light
    # the levers and the pump switch on the desk move with the lessons: src/scene/console.js
    for k in range(5):
        cyl(a, ('Paint_Red', 'Paint_Yellow', 'Paint_White')[k % 3], (-4.05, y + 0.78, 5.35 + 0.09 * k), 0.022, 0.02, seg=8)
    # chair
    cx, cz = -4.85, 3.62
    for k in range(5):
        t = 2 * math.pi * k / 5
        beam(a, D, (cx, y + 0.13, cz), (cx + 0.3 * math.cos(t), y + 0.1, cz + 0.3 * math.sin(t)), 0.05)
    cyl(a, 'Steel_Bare', (cx, y + 0.3, cz), 0.035, 0.34, seg=10)
    box(a, 'Rubber', (cx, y + 0.5, cz), (0.52, 0.1, 0.5), bevel=0.03)
    beam(a, 'Rubber', (cx - 0.24, y + 0.55, cz), (cx - 0.33, y + 1.15, cz), 0.46, 0.09, up=(1, 0, 0))
    for sz in (-1, 1):
        beam(a, D, (cx - 0.18, y + 0.72, cz + sz * 0.28), (cx + 0.16, y + 0.72, cz + sz * 0.28), 0.06)
    # wall board and coat hook opposite the desk
    b('Interior', X0 + T, X0 + T + 0.02, 1.15, 2.0, 3.5, 4.9)
    LAYOUT['screens'] = [{'pos': [-3.704, y + 1.125, zc], 'normal': [-1, 0, 0], 'size': [0.72, 0.405]} for zc in screens]


def build_bop(a):
    for x0, x1, z0, z1 in ((-1.7, 1.7, -1.7, -1.45), (-1.7, 1.7, 1.45, 1.7), (-1.7, -1.45, -1.45, 1.45), (1.45, 1.7, -1.45, 1.45)):
        box(a, 'Concrete', ((x0 + x1) / 2, 0.08, (z0 + z1) / 2), (x1 - x0, 0.16, z1 - z0))
    cyl(a, 'Paint_Grey', (0, 0.3, 0), 0.42, 0.6, seg=24)
    cyl(a, 'Steel_Bare', (0, 0.8, 0), 0.28, 0.4, seg=20)
    for yy in (0.62, 0.98):
        cyl(a, 'Steel_Bare', (0, yy, 0), 0.44, 0.06, seg=24)
    box(a, 'Paint_Red', (0, 1.6, 0), (1.9, 1.2, 0.95), bevel=0.05)
    box(a, 'Paint_Red', (0, 2.53, 0), (1.9, 0.62, 0.95), bevel=0.05)
    for s in (-1, 1):
        for yy in (1.3, 1.9, 2.53):
            cyl(a, 'Paint_Red', (s * 1.2, yy, 0), 0.27, 0.55, axis='x', seg=20)
            cyl(a, 'Steel_Bare', (s * 1.5, yy, 0), 0.12, 0.08, axis='x', seg=12)
        pipe(a, 'Steel_Bare', [(0, 1.6, s * 0.5), (0, 1.6, s * 1.4)], 0.07, 10)
        box(a, 'Paint_Red', (0, 1.6, s * 1.05), (0.3, 0.32, 0.25))
    cyl(a, 'Paint_Red', (0, 3.37, 0), 0.82, 1.05, seg=28)
    cyl(a, 'Paint_Red', (0, 4.08, 0), 0.82, 0.38, seg=28, r2=0.38)
    cyl(a, 'Steel_Bare', (0, 5.4, 0), 0.3, 2.3, seg=20)


def build_vdoor(a):
    # V-door ramp + catwalk (illustrative)
    beam(a, 'Floor_Plate', (6.2, FLOOR_Y - 0.15, 0), (19.0, 1.15, 0), 2.0, 0.3)
    for s in (-1, 1):
        beam(a, 'Paint_Yellow', (6.2, FLOOR_Y + 0.05, s * 1.05), (19.0, 1.35, s * 1.05), 0.1, 0.45)
    for x in (11.0, 15.5):
        yy = FLOOR_Y - 0.3 - (FLOOR_Y - 1.0) * (x - 6.2) / 12.8
        for s in (-1, 1):
            beam(a, 'Paint_Steel', (x, 0, s * 0.8), (x, yy, s * 0.8), 0.2)
    box(a, 'Paint_Yellow', (25.0, 0.64, 0), (12.0, 1.28, 2.2), bevel=0.03)
    box(a, 'Floor_Plate', (25.0, 1.3, 0), (12.0, 0.04, 2.0))
    for x in (20.5, 25.0, 29.5):
        for s in (-1, 1):
            box(a, 'Paint_Dark', (x, 1.15, s * 1.6), (0.15, 0.15, 1.0))


def build_pipe_rack(a, cz):
    for x in (20.0, 25.0, 30.0):
        for s in (-1, 1):
            beam(a, 'Paint_Yellow', (x, 0, cz + s * 1.25), (x, 0.95, cz + s * 1.25), 0.2)
        box(a, 'Paint_Yellow', (x, 1.05, cz), (0.25, 0.22, 2.9))
    for k in range(3):
        n = 17 - k
        y = 1.23 + k * 0.122
        for i in range(n):
            z = cz - 1.08 + (i + 0.5 * k) * 0.135
            rod(a, 'Paint_Dark', (20.2, y, z), (29.8, y, z), 0.064, 8)
            for x in (20.05, 29.95):
                rod(a, 'Steel_Bare', (x - 0.2, y, z), (x + 0.2, y, z), 0.083, 8, caps=True)


def build_stairs(a):
    x0, x1 = 6.8, 7.8
    xc = (x0 + x1) / 2
    flight(a, (xc, 0.0, -18.0), (xc, 3.5, -13.4))
    box(a, 'Grating', (xc, 3.48, -12.8), (1.0, 0.05, 1.2))
    for z in (-13.4, -12.2):
        for x in (x0, x1):
            beam(a, 'Paint_Yellow', (x, 0, z), (x, 3.45, z), 0.1)
    rail(a, (x1, 3.5, -13.4), (x1, 3.5, -12.2))
    flight(a, (xc, 3.5, -12.2), (xc, FLOOR_Y, -7.6))
    box(a, 'Grating', ((6.2 + x1) / 2, FLOOR_Y - 0.02, -6.8), (x1 - 6.2, 0.05, 1.6))
    rail(a, (x1, FLOOR_Y, -7.6), (x1, FLOOR_Y, -6.0))
    rail(a, (6.2, FLOOR_Y, -6.0), (x1, FLOOR_Y, -6.0))
    for x in (x0, x1):
        beam(a, 'Paint_Yellow', (x, 0, -6.1), (x, FLOOR_Y - 0.05, -6.1), 0.12)


def build_doghouse(a):
    """Crew room beside the drill floor, open to walk in (1d.7). ILLUSTRATIVE (Class C)."""
    y = FLOOR_Y
    zc = -10.05
    X0, X1, Z0, Z1, T = -4.0, 4.0, zc - 1.3, zc + 1.3, 0.08
    W, D = 'Container_White', 'Paint_Dark'

    def b(mat, x0, x1, y0, y1, z0, z1, bevel=0.0):
        box(a, mat, ((x0 + x1) / 2, y + (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), bevel=bevel)

    b('Paint_Steel', X0, X1, -0.12, 0.0, Z0, Z1)
    b('Concrete', X0 + 0.02, X1 - 0.02, 0.0, 0.05, Z0 + 0.02, Z1 - 0.03)  # floor covering
    b(W, X0, X1, 2.72, 2.9, Z0, Z1, bevel=0.03)
    b(W, X0, X1, 0, 2.72, Z0, Z0 + T)
    b(W, X0, X0 + T, 0, 2.72, Z0, Z1)
    b(W, X1 - T, X1, 0, 2.72, Z0, Z1)
    # front wall towards the drill floor: two windows and the doorway (door: src/scene/doorways.js)
    cuts = [(-3.05, -1.75, 1.35, 2.25), (-0.65, 0.65, 1.35, 2.25), (2.0, 3.0, 0.0, 2.15)]
    x = X0
    for x0, x1, y0, y1 in cuts:
        b(W, x, x0, 0, 2.72, Z1 - T, Z1)
        if y0 > 0:
            b(W, x0, x1, 0, y0, Z1 - T, Z1)
            b('Glass_Clear', x0, x1, y0, y1, Z1 - 0.05, Z1 - 0.03)
        b(W, x0, x1, y1, 2.72, Z1 - T, Z1)
        x = x1
    b(W, x, X1, 0, 2.72, Z1 - T, Z1)
    # inside: long table with benches, lockers, shelf, notice board, heater, coat hooks
    b('Interior', -3.2, -0.6, 0.74, 0.79, zc - 0.95, zc - 0.25, bevel=0.01)
    for x in (-3.0, -0.8):
        b(D, x - 0.04, x + 0.04, 0.05, 0.74, zc - 0.85, zc - 0.35)
    b('Paint_Blue', -3.2, -0.6, 0.44, 0.49, zc + 0.02, zc + 0.36, bevel=0.01)
    for x in (-3.0, -0.8):
        b(D, x - 0.04, x + 0.04, 0.05, 0.44, zc + 0.08, zc + 0.3)
    for k in range(5):  # lockers along the back wall
        x = 0.55 + 0.46 * k
        b('Paint_Blue', x, x + 0.44, 0.05, 1.95, Z0 + T, Z0 + T + 0.48, bevel=0.01)
        b(D, x + 0.36, x + 0.38, 0.95, 1.15, Z0 + T + 0.48, Z0 + T + 0.5)
        for v in range(3):
            b(D, x + 0.12, x + 0.32, 1.66 + 0.05 * v, 1.675 + 0.05 * v, Z0 + T + 0.48, Z0 + T + 0.485)
    b('Paint_Dark', -3.1, -0.7, 1.3, 2.1, Z0 + T, Z0 + T + 0.03)  # board
    for k, (bx, by, mat) in enumerate(((-2.8, 1.45, 'Interior'), (-2.3, 1.5, 'Interior'), (-1.8, 1.42, 'Paint_Yellow'), (-1.2, 1.5, 'Interior'))):
        b(mat, bx, bx + 0.32, by, by + 0.44, Z0 + T + 0.03, Z0 + T + 0.035)
    b('Paint_White', -2.35, -2.0, 0.79, 0.805, zc - 0.75, zc - 0.5)  # open log book
    b('Paint_Red', -2.0, -1.65, 0.79, 0.81, zc - 0.75, zc - 0.5)
    for x, mat in ((-2.7, 'Paint_Yellow'), (-1.3, 'Paint_Blue'), (-1.05, 'Paint_Red')):  # mugs
        cyl(a, mat, (x, y + 0.84, zc - 0.55), 0.045, 0.1, seg=10)
    b('Paint_White', X0 + T, X0 + T + 0.12, 0.2, 0.75, zc - 0.6, zc + 0.6)  # heater
    for k in range(4):
        b(D, X0 + T, X0 + T + 0.05, 1.7, 1.73, zc - 0.75 + 0.5 * k, zc - 0.72 + 0.5 * k)
        hm, hz = ('Interior', 'Paint_Yellow')[k % 2], zc - 0.73 + 0.5 * k  # helmets on hooks: crown and brim
        sphere(a, hm, (X0 + T + 0.15, y + 1.75, hz), 0.125, 10)
        cyl(a, hm, (X0 + T + 0.17, y + 1.70, hz), 0.165, 0.02, seg=14)
        cyl(a, D, (X0 + T + 0.15, y + 1.655, hz), 0.115, 0.07, seg=12)
    b('Lamp', -2.6, -1.2, 2.69, 2.72, zc - 0.1, zc + 0.1)
    b('Lamp', 1.0, 2.4, 2.69, 2.72, zc - 0.1, zc + 0.1)
    box(a, 'Paint_White', (4.25, y + 2.1, zc), (0.5, 0.8, 1.0))  # AC unit
    cyl(a, 'Paint_Dark', (4.51, y + 2.1, zc), 0.28, 0.03, axis='x', seg=16)
    for x in (-3.8, 3.8):
        for z in (zc - 1.15, zc + 1.15):
            beam(a, 'Paint_Yellow', (x, 0, z), (x, y - 0.12, z), 0.25)
    box(a, 'Grating', (2.5, y - 0.03, -8.3), (2.0, 0.06, 0.9))
    rail(a, (1.5, y, -8.6), (1.5, y, -7.95))
    rail(a, (3.5, y, -8.6), (3.5, y, -7.95))


LADDER_Z = -0.6  # mast ladder centre line (illustrative)
CAGE_SEG = 0.9  # length of one 'cage_seg' kit part at scale 1 (illustrative)


def caged_run(p0, p1, outward):
    """Stack instanced cage segments along a ladder from p0 to p1; 'outward' = climber side."""
    P0, P1 = Vector(p0), Vector(p1)
    d = P1 - P0
    L = d.length
    u = d.normalized()
    O = Vector(outward)
    O = (O - u * O.dot(u)).normalized()  # square to the ladder
    n = max(1, round(L / CAGE_SEG))
    for i in range(n):
        place('cage_seg', tuple(P0 + u * (L * i / n)), tuple(O), up=tuple(u), s=L / (CAGE_SEG * n))


def build_mast(a):
    Y = 'Paint_Yellow'
    y0, y1 = FLOOR_Y, FLOOR_Y + MAST_H
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for sx, sz in corners:
        beam(a, Y, (sx * MAST_BASE, y0, sz * MAST_BASE), (sx * MAST_TOP_HALF, y1, sz * MAST_TOP_HALF), 0.38, up=(1, 0, 0))
        box(a, 'Paint_Steel', (sx * MAST_BASE, y0 + 0.25, sz * MAST_BASE), (0.8, 0.5, 0.8))  # shoe
    levels = [y0 + 4.0 * i for i in range(1, 11)]
    prev = y0 + 0.6
    for i, yl in enumerate(levels):
        hp, hl = mast_half(prev), mast_half(yl)
        # back (-x) and side (+-z) faces braced; front (+x) V-door face open below racking
        for face in ('back', 'left', 'right', 'front'):
            if face == 'back':
                A = lambda h, y, s: (-h, y, s * h)
            elif face == 'front':
                A = lambda h, y, s: (h, y, s * h)
            elif face == 'left':
                A = lambda h, y, s: (s * h, y, -h)
            else:
                A = lambda h, y, s: (s * h, y, h)
            if face != 'front' or yl > 34:
                beam(a, Y, A(hl, yl, -1), A(hl, yl, 1), 0.18)
            if face != 'front':
                s0, s1 = (-1, 1) if i % 2 == 0 else (1, -1)
                beam(a, Y, A(hp, prev, s0), A(hl, yl, s1), 0.13)
        prev = yl
    # torque-track guide rails for the top drive
    for s in (-1, 1):
        box(a, 'Paint_Dark', (-1.0, (y0 + 1.0 + y1 - 2.0) / 2, s * 0.42), (0.18, y1 - y0 - 3.0, 0.18))
    # A-leg raising struts
    for s in (-1, 1):
        beam(a, Y, (-5.9, y0, s * 2.6), (-mast_half(17.0) - 0.05, 17.0, s * 2.3), 0.3)
        box(a, 'Paint_Steel', (-5.9, y0 + 0.2, s * 2.6), (0.7, 0.4, 0.7))
    # racking board
    ry = 34.0
    hx = mast_half(ry)
    box(a, 'Grating', (hx + 1.4, ry, 0), (2.8, 0.08, 4.4))
    for zz in (-1.6, -1.2, -0.8, 0.8, 1.2, 1.6):
        box(a, Y, (hx + 2.4, ry + 0.05, zz), (2.6, 0.1, 0.08))
    rail(a, (hx, ry, -2.2), (hx + 2.8, ry, -2.2))
    rail(a, (hx, ry, 2.2), (hx + 2.8, ry, 2.2))
    rail(a, (hx + 2.8, ry, -2.2), (hx + 2.8, ry, -0.4))
    rail(a, (hx + 2.8, ry, 0.4), (hx + 2.8, ry, 2.2))
    for s in (-1, 1):
        beam(a, Y, (hx + 2.8, ry - 0.05, s * 2.1), (mast_half(ry - 4), ry - 4, s * 2.0), 0.12)
    # setback: drill pipe stands (illustrative count)
    for side in (-1, 1):
        for ix in range(3):
            for iz in range(3):
                x = 2.95 + ix * 0.42
                z = side * (1.5 + iz * 0.32)
                rod(a, 'Paint_Grey', (x, FLOOR_Y + 0.05, z), (x + 0.15, ry + 0.9, z * 1.02), 0.064, 6)
    # crown ('far_' nodes: hidden while the close-up model of equipment/*.glb is shown, 1e.4)
    top = y1
    F = 'far_crown'
    box(a, 'Grating', (0, top + 0.05, 0), (3.6, 0.1, 3.6), node=F)
    box(a, Y, (0, top - 0.25, 0), (2.4, 0.5, 2.4), node=F)
    for zz in [-0.5 + 0.2 * k for k in range(6)]:
        cyl(a, 'Paint_Yellow', (-0.1, top + 0.75, zz), 0.72, 0.1, axis='z', seg=24, node=F)
    box(a, Y, (-0.1, top + 0.4, 0), (1.9, 0.6, 1.4), node=F)
    for s in (-1, 1):
        beam(a, Y, (-1.4, top + 0.1, s * 0.9), (-0.2, top + 3.0, s * 0.2), 0.14, node=F)
    box(a, Y, (-0.25, top + 3.0, 0), (0.25, 0.25, 0.8), node=F)
    for p, q in (((-1.8, top, -1.8), (1.8, top, -1.8)), ((-1.8, top, 1.8), (1.8, top, 1.8)),
                 ((-1.8, top, -1.8), (-1.8, top, 1.8)), ((1.8, top, -1.8), (1.8, top, 1.8))):
        rail(a, p, q, 1.0)
    # ladder outside the back face, offset to -z so the fast line stays clear; caged from 2.4 m up
    lb = (-MAST_BASE - 0.24, y0, LADDER_Z)
    lt = (-MAST_TOP_HALF - 0.24, top, LADDER_Z)
    for s in (-1, 1):
        beam(a, Y, (lb[0], lb[1], LADDER_Z + s * 0.24), (lt[0], lt[1], LADDER_Z + s * 0.24), 0.05, 0.07)
    n = int(MAST_H / 0.32)
    for i in range(1, n):
        t = i / n
        x = lb[0] + (lt[0] - lb[0]) * t
        yy = y0 + MAST_H * t
        rod(a, Y, (x, yy, LADDER_Z - 0.24), (x, yy, LADDER_Z + 0.24), 0.016, 5)
    for yl in levels:  # stand-off brackets to the back-face girts
        x = lb[0] + (lt[0] - lb[0]) * (yl - y0) / MAST_H
        for s in (-1, 1):
            beam(a, Y, (x, yl, LADDER_Z + s * 0.24), (-mast_half(yl), yl, LADDER_Z + s * 0.24), 0.04)
    P0, P1 = Vector(lb), Vector(lt)
    caged_run(tuple(P0.lerp(P1, 2.4 / MAST_H)), tuple(P0.lerp(P1, 1 - 0.2 / MAST_H)), (-1, 0, 0))


def build_tank(a, cx, cz, agitators=(-2.75, 2.75), suction_x=None, gaps=(), chutes=()):
    """gaps: openings [(from x, to x)] of the rail on the side of the rig (-z); chutes: those on the other side."""
    L, W = 11.0, 3.0
    for s in (-1, 1):
        box(a, 'Paint_Dark', (cx, 0.15, cz + s * 1.2), (L, 0.3, 0.3))
    box(a, 'Paint_Green', (cx, 1.5, cz), (L, 2.4, W), bevel=0.03)
    for i in range(11):
        x = cx - L / 2 + 0.5 + i * 1.0
        for s in (-1, 1):
            box(a, 'Paint_Green', (x, 1.5, cz + s * (W / 2 + 0.05)), (0.12, 2.3, 0.1))
    for s in (-1, 1):
        box(a, 'Paint_Green', (cx, 2.6, cz + s * (W / 2 + 0.06)), (L, 0.15, 0.14))
        box(a, 'Paint_Green', (cx + s * (L / 2 + 0.05), 1.5, cz), (0.1, 2.3, W))
    box(a, 'Grating', (cx, 2.74, cz), (L, 0.06, W))
    for s, open_at in ((1, chutes), (-1, gaps)):
        ends = [cx - L / 2] + [x for g in open_at for x in g] + [cx + L / 2]
        for x0, x1 in zip(ends[::2], ends[1::2]):
            rail(a, (x0, 2.77, cz + s * 1.42), (x1, 2.77, cz + s * 1.42))
    for ax in agitators:
        x = cx + ax
        F = 'far_agitators'
        box(a, 'Paint_Grey', (x, 3.0, cz), (0.6, 0.45, 0.6), bevel=0.03, node=F)
        cyl(a, 'Paint_Blue', (x + 0.55, 3.02, cz), 0.22, 0.6, axis='x', seg=16, node=F)
        cyl(a, 'Paint_Grey', (x + 0.88, 3.02, cz), 0.16, 0.08, axis='x', seg=16, node=F)
    # suction outlet stub on the pump side, aligned with the suction line
    # (0.4 placed it at cx - 3.0, 6 m away from the pipe it should feed)
    if suction_x is not None:
        rod(a, 'Line_Suction', (suction_x, 0.62, cz + W / 2), (suction_x, 0.62, cz + W / 2 + 0.25), 0.2, 12, caps=True)


def build_shaker(a, cx, cz):
    y = 2.77
    box(a, 'Paint_Grey', (cx, y + 0.3, cz + 0.2), (1.9, 0.6, 2.6), bevel=0.03)
    for s in (-1, 1):
        beam(a, 'Paint_Blue', (cx + s * 0.88, y + 0.9, cz - 1.0), (cx + s * 0.88, y + 1.25, cz + 1.4), 0.12, 0.6, up=(0, 1, 0), node='shaker_deck')
        x, w = (cx + 1.1, 0.4) if s > 0 else (cx - 0.96, 0.26)  # on the other side stands the panel of the shaker
        cyl(a, 'Paint_Dark', (x, y + 1.25, cz + 0.2), 0.22, w, axis='x', seg=16, node='shaker_deck')
    beam(a, 'Grating', (cx, y + 0.75, cz - 0.95), (cx, y + 1.05, cz + 1.35), 1.6, 0.04, up=(0, 1, 0), node='shaker_deck')  # vibrates at runtime (1b.4)
    box(a, 'Paint_Grey', (cx, y + 1.5, cz - 1.15), (1.8, 0.75, 0.6), bevel=0.03)  # header box / possum belly


def build_cones(a):
    """Simple twin of equipment/hydrocyclones.glb (build_equipment_d.py), 1h.7b."""
    d, row = 2.77, 14.98
    for x in (3.32, 5.36):
        for z in (14.70, 15.34):
            box(a, 'Paint_Grey', (x, d + 1.36, z), (0.08, 2.72, 0.08))
        beam(a, 'Paint_Grey', (x, d + 2.68, 14.70), (x, d + 2.68, 15.34), 0.07)
    for y, z in ((1.08, 14.70), (2.68, 14.70), (2.68, 15.34)):
        beam(a, 'Paint_Grey', (3.32, d + y, z), (5.36, d + y, z), 0.07)
    box(a, 'Paint_Grey', (4.34, d + 1.29, row), (1.94, 0.2, 0.4))
    for x, r, low, high, mat in [(x, 0.125, 0.6, 0.24, 'Paint_Green') for x in (3.60, 3.98)] + [(4.32 + 0.145 * k, 0.056, 0.42, 0.13, 'Paint_White') for k in range(7)]:
        cyl(a, mat, (x, d + 1.58 + low / 2, row), r * 0.33, low, seg=8, r2=r)
        cyl(a, mat, (x, d + 1.58 + low + high / 2, row), r, high, seg=8)
    for x0, x1, y, r in ((3.2, 4.12, 2.55, 0.085), (4.28, 5.48, 2.34, 0.065)):
        end = x0 if x0 < 3.5 else x1
        rod(a, 'Line_Return', (x0, d + y, 15.25), (x1, d + y, 15.25), r, 8)
        rod(a, 'Line_Return', (end, d, 15.25), (end, d + y, 15.25), r, 8)
    for x in (3.72, 4.86):
        box(a, 'Paint_Blue', (x, d + 0.32, 15.05), (0.12, 0.44, 0.36))
        cyl(a, 'Paint_Blue', (x + 0.53, d + 0.36, 15.05), 0.14, 0.46, axis='x', seg=10)
        rod(a, 'Paint_Blue', (x, d + 0.5, 15.0), (x, d + 2.2, 15.25), 0.055, 8)
    beam(a, 'Paint_Grey', (5.12, d + 1.2, 15.14), (5.32, 1.78, 17.22), 0.36, 0.1)
    box(a, 'Paint_Dark', (4.32, d + 0.95, 14.55), (0.62, 0.2, 0.2))


def build_centrifuge(a):
    """Simple twin of equipment/centrifuge.glb (build_equipment_d.py), 1h.7b."""
    d, y, z, x0, x1 = 2.77, 2.77 + 1.76, 14.22, -21.46, -19.36
    for x in (x0 - 0.05, x1 + 0.55):
        for s in (-1, 1):
            box(a, 'Paint_Grey', (x, d + 0.6, z + s * 0.4), (0.1, 1.2, 0.1))
    for s in (-1, 1):
        box(a, 'Paint_Grey', ((x0 + x1) / 2 + 0.26, d + 1.24, z + s * 0.4), (x1 - x0 + 0.92, 0.16, 0.1))
    box(a, 'Paint_Blue', ((x0 + x1) / 2 + 0.26, d + 1.43, z), (x1 - x0 + 0.92, 0.14, 0.92))
    cyl(a, 'Paint_White', ((x0 + x1) / 2, y, z), 0.31, x1 - x0, axis='x', seg=16)
    for x in (x0 - 0.13, x1 + 0.13):
        box(a, 'Paint_Blue', (x, y - 0.1, z), (0.16, 0.5, 0.36))
    cyl(a, 'Paint_Yellow', (x1 + 0.48, y, z), 0.235, 0.46, axis='x', seg=12)
    cyl(a, 'Paint_Blue', (x1 - 0.13, y + 0.62, z), 0.17, 0.6, axis='x', seg=12)
    box(a, 'Paint_Blue', (x1 - 0.16, y + 0.2, z), (0.45, 0.42, 0.5))
    rod(a, 'Line_Return', (-21.92, d, z), (-21.92, y, z), 0.045, 8)
    rod(a, 'Line_Return', (x1 - 0.3, d, z), (x1 - 0.3, d + 1.3, z), 0.085, 8)
    beam(a, 'Paint_Grey', (-21.1, d + 1.04, 14.2), (-21.1, d + 0.42, 15.78), 0.42, 0.1)
    beam(a, 'Paint_Grey', (-21.1, d + 0.42, 15.78), (-21.1, 1.72, 16.75), 0.42, 0.1)
    box(a, 'Paint_Dark', (-20.4, d + 1.0, 13.65), (0.4, 0.22, 0.2))


def build_pump(a, n, px, pz):
    def L(x, y, z):
        return (px + x, y, pz + z)

    for s in (-1, 1):
        box(a, 'Paint_Grey', L(0, 0.175, s * 1.25), (7.0, 0.35, 0.3))
    for x in (-3.3, -1.2, 1.0, 3.2):
        box(a, 'Paint_Grey', L(x, 0.175, 0), (0.25, 0.3, 2.5))
    box(a, 'Floor_Plate', L(0, 0.37, 0), (7.0, 0.04, 2.7))
    # power end
    box(a, 'Paint_Blue', L(-0.3, 1.17, 0), (2.6, 1.55, 2.2), bevel=0.06)
    cyl(a, 'Paint_Blue', L(-0.3, 1.95, 0), 0.8, 2.2, axis='z', seg=28)
    cyl(a, 'Paint_Blue', L(-0.5, 1.45, -1.2), 1.05, 0.2, axis='z', seg=32)
    cyl(a, 'Paint_Blue', L(-1.55, 0.95, -1.35), 0.28, 0.3, axis='z', seg=16)
    # crosshead extension (open so the rods are visible)
    box(a, 'Paint_Blue', L(1.45, 1.95, 0), (0.9, 0.12, 2.0))
    box(a, 'Paint_Blue', L(1.45, 0.55, 0), (0.9, 0.12, 2.0))
    for s in (-1, 1):
        box(a, 'Paint_Blue', L(1.45, 1.25, s * 1.0), (0.9, 1.4, 0.1))
    box(a, 'Paint_Blue', L(1.88, 1.25, 0), (0.06, 1.3, 1.9))  # diaphragm plate
    zs = (-0.65, 0.0, 0.65)
    for i, z in enumerate(zs, start=1):
        node = f'pump{n}_rod{i}'
        cyl(a, 'Chrome', L(1.45, 1.25, z), 0.075, 1.0, axis='x', seg=14, node=node)
        box(a, 'Steel_Bare', L(1.45, 1.25, z), (0.14, 0.26, 0.26), node=node)
    # fluid end (three modules)
    for z in zs:
        box(a, 'Paint_Grey', L(2.35, 1.3, z), (0.85, 1.3, 0.58), bevel=0.04)
        cyl(a, 'Steel_Bare', L(2.83, 1.25, z), 0.23, 0.12, axis='x', seg=24)
        for k in range(8):
            ang = 2 * math.pi * k / 8
            cyl(a, 'Steel_Bare', L(2.9, 1.25 + 0.17 * math.sin(ang), z + 0.17 * math.cos(ang)), 0.035, 0.06, axis='x', seg=6)
        cyl(a, 'Steel_Bare', L(2.83, 0.8, z), 0.16, 0.1, axis='x', seg=20)
        cyl(a, 'Steel_Bare', L(2.2, 2.0, z), 0.2, 0.14, axis='y', seg=20)
        rod(a, 'Paint_Grey', L(2.55, 1.95, z), L(2.55, 2.32, z), 0.08, 10)
    cyl(a, 'Paint_Grey', L(2.55, 2.32, -0.1), 0.11, 2.1, axis='z', seg=14)
    # pulsation dampener, relief valve, gauge
    rod(a, 'Paint_Red', L(2.55, 2.32, 0.75), L(2.55, 2.65, 0.75), 0.12, 12)
    sphere(a, 'Paint_Red', L(2.55, 3.0, 0.75), 0.42, 20)
    cyl(a, 'Steel_Bare', L(2.55, 3.45, 0.75), 0.13, 0.12, seg=12)
    cyl(a, 'Steel_Bare', L(2.55, 2.5, -0.6), 0.1, 0.3, seg=12)
    cyl(a, 'Paint_White', L(2.66, 2.72, -0.6), 0.1, 0.04, axis='x', seg=16)
    # suction manifold + stabiliser
    cyl(a, 'Paint_Grey', L(2.4, 0.62, -0.15), 0.18, 2.7, axis='z', seg=16)
    cyl(a, 'Paint_Grey', L(2.4, 0.62, -1.5), 0.27, 0.06, axis='z', seg=16)
    cyl(a, 'Paint_Red', L(2.4, 1.0, 1.35), 0.2, 0.75, seg=16)
    # AC motor with fins, terminal box, blower
    cyl(a, 'Paint_Grey', L(-2.55, 1.35, -0.05), 0.62, 1.7, axis='z', seg=28)
    for k in range(11):
        cyl(a, 'Paint_Grey', L(-2.55, 1.35, -0.8 + 0.15 * k), 0.68, 0.04, axis='z', seg=28)
    box(a, 'Paint_Grey', L(-2.55, 0.62, -0.05), (1.0, 0.55, 1.4))
    box(a, 'Paint_Grey', L(-2.55, 2.1, -0.45), (0.5, 0.4, 0.5), bevel=0.02)
    box(a, 'Paint_Grey', L(-2.55, 2.15, 0.45), (0.6, 0.45, 0.6), bevel=0.02)
    cyl(a, 'Paint_Dark', L(-2.55, 2.4, 0.45), 0.24, 0.06, seg=16)
    # belt guard on +z side
    box(a, 'Paint_Yellow', L(-1.55, 1.3, 1.3), (2.05, 1.3, 0.3))
    cyl(a, 'Paint_Yellow', L(-2.55, 1.35, 1.3), 0.7, 0.3, axis='z', seg=24)
    cyl(a, 'Paint_Yellow', L(-0.55, 1.2, 1.3), 0.5, 0.3, axis='z', seg=24)
    # lube system
    box(a, 'Paint_Grey', L(-1.0, 0.65, -1.15), (0.7, 0.5, 0.45), bevel=0.02)
    for k in range(2):
        cyl(a, 'Steel_Bare', L(-1.2 + 0.4 * k, 1.05, -1.15), 0.08, 0.3, seg=10)


# Generator containers and switch house (1h.7e), shared with build_equipment_g.py and build_controls.py: half length, half
# width and top of the walls; closed parts, openings, sill and lintel of the front wall (x from the middle); where engine
# and generator stand; the stack. ILLUSTRATIVE (Class C).
GENSET = {'x': -29.0, 'z': (1.4, -2.3, -6.0), 'hx': 6.1, 'hz': 1.22, 'top': 2.86, 'closed': ((-6.0, -4.95), (-1.65, -1.55), (1.65, 6.0)), 'open': ((-4.95, -1.65), (-1.55, 1.65)),
          'sill': 0.55, 'lintel': 2.52, 'louvre': (2.7, 4.4), 'engine': (-4.45, -1.75), 'alternator': -1.10, 'stack': (-2.0, 0.5)}
HOUSE = {'x': (-35.1, -22.9), 'z': (3.88, 6.32), 'floor': 0.2, 'top': 2.86, 'door': (-34.3, -33.3), 'high': 2.1, 'boards': 3.98, 'front': 4.53}
# name, middle and width of the cabinets, from the door to the far end
CABINETS = (('A', -32.60, 0.80), ('S', -31.80, 0.80), ('B', -31.00, 0.80), ('C', -30.20, 0.80), ('L', -29.35, 0.90), ('P', -28.10, 1.60), ('T', -26.80, 1.00), ('W', -25.75, 1.10), ('X', -24.45, 1.50))


def build_genset_far(a, z, node):
    """Simple version of a generator in its container: the openings show engine and generator as plain bodies."""
    G = GENSET
    x, hx, hz, top = G['x'], G['hx'], G['hz'], G['top']
    Y, D = 'Container_Yellow', 'Paint_Dark'
    with far(a, node):
        box(a, D, (x, 0.1, z), (2 * hx - 0.2, 0.2, 2 * hz - 0.14))
        box(a, D, (x, 0.21, z), (2 * hx - 0.2, 0.02, 2 * hz - 0.1))
        box(a, Y, (x, (0.2 + top) / 2, z - hz + 0.05), (2 * hx - 0.2, top - 0.2, 0.06))
        box(a, Y, (x, top + 0.09, z), (2 * hx, 0.14, 2 * hz), bevel=0.03)
        for x0, x1 in G['closed']:
            box(a, Y, (x + (x0 + x1) / 2, (0.2 + top) / 2, z + hz - 0.03), (x1 - x0, top - 0.2, 0.05))
        for x0, x1 in G['open']:
            for y0, y1 in ((0.2, G['sill']), (G['lintel'], top)):
                box(a, Y, (x + (x0 + x1) / 2, (y0 + y1) / 2, z + hz - 0.03), (x1 - x0, y1 - y0, 0.05))
        for sx in (-1, 1):
            for sz in (-1, 1):
                box(a, D, (x + sx * (hx - 0.05), 1.6, z + sz * (hz - 0.05)), (0.14, 2.8, 0.14))
        for dx in G['louvre']:
            box(a, 'Grating', (x + dx, 1.75, z + hz), (1.3, 1.0, 0.03))
        box(a, 'Paint_Grey', (x + hx + 0.005, 1.55, z), (0.03, 2.5, 2.1))  # end doors
        box(a, 'Grating', (x - hx + 0.02, 1.6, z), (0.04, 2.2, 2.0))  # radiator grille
        box(a, D, (x - hx + 0.25, 1.6, z), (0.36, 2.3, 2.0))
        e0, e1 = G['engine']
        box(a, 'Paint_Blue', (x + (e0 + e1) / 2, 1.1, z), (e1 - e0, 1.1, 0.9), bevel=0.08)
        box(a, 'Paint_Grey', (x + (e0 + e1) / 2, 1.76, z), (e1 - e0 - 0.1, 0.3, 1.3), bevel=0.06)
        cyl(a, 'Paint_Blue', (x + G['alternator'] + 0.85, 1.12, z), 0.56, 1.7, axis='x', seg=16)
        sx, sz = G['stack']
        cyl(a, 'Steel_Bare', (x + sx, 3.5, z + sz), 0.16, 1.4, seg=14)
        cyl(a, D, (x + sx, 4.25, z + sz), 0.19, 0.06, seg=14)


def build_switch_house(a):
    """House with the switchgear and the drives, open to walk in: shell, and in node groups of their own the front wall beside
    the door (a lesson takes it off to look inside) and plain cabinets. Door: src/scene/doorways.js."""
    H = HOUSE
    X0, X1 = H['x']
    Z0, Z1 = H['z']
    f, top, T = H['floor'], H['top'], 0.07
    W, D = 'Container_White', 'Paint_Dark'

    def b(mat, x0, x1, y0, y1, z0, z1, bevel=0.0):
        box(a, mat, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), bevel=bevel)

    b(D, X0 + 0.1, X1 - 0.1, 0.0, f - 0.02, Z0 + 0.07, Z1 - 0.07)
    b('Floor_Plate', X0 + T, X1 - T, f - 0.02, f, Z0 + T, Z1 - T)
    b('Floor_Plate', H['door'][1], H['door'][0], f - 0.02, f, Z1 - T, Z1)
    b(W, X0, X1, top, top + 0.14, Z0, Z1, bevel=0.03)
    b(W, X0, X1, f - 0.02, top, Z0, Z0 + T)
    b(W, X0, X0 + T, f - 0.02, top, Z0 + T, Z1)
    b(W, X1 - T, X1, f - 0.02, top, Z0 + T, Z1)
    b(W, X0 + T, H['door'][0], f - 0.02, top, Z1 - T, Z1)
    b(W, H['door'][0], H['door'][1], f + H['high'], top, Z1 - T, Z1)
    b(W, H['door'][1], H['door'][1] + 0.18, f - 0.02, top, Z1 - T, Z1)
    for x in (X0 + 0.05, X1 - 0.05):  # corner posts
        for z in (Z0 + 0.05, Z1 - 0.05):
            b(D, x - 0.07, x + 0.07, 0.18, top + 0.12, z - 0.07, z + 0.07)
    b('Paint_Grey', X1, X1 + 0.025, 0.35, 2.75, Z0 + 0.17, Z1 - 0.17)  # end doors
    b('Grating', H['door'][0] - 0.1, H['door'][1] + 0.1, 0.0, 0.1, Z1 + 0.06, Z1 + 0.75)  # step
    for dx in (-3.5, 0.0, 3.5):  # air conditioners
        xm = (X0 + X1) / 2 + dx
        b('Paint_White', xm - 0.5, xm + 0.5, 1.55, 2.45, Z0 - 0.555, Z0 - 0.005, bevel=0.02)
        cyl(a, D, (xm, 2.0, Z0 - 0.56), 0.3, 0.03, axis='z', seg=18)
    # inside: rubber mat in front of the cabinets, fire extinguisher and a shelf with batteries beside the door
    b('Rubber', -33.0, X1 - T - 0.1, f, f + 0.012, H['front'] + 0.1, H['front'] + 1.1)
    cyl(a, 'Paint_Red', (X0 + 0.2, f + 0.55, Z1 - 0.35), 0.075, 0.5, seg=14)
    cyl(a, D, (X0 + 0.2, f + 0.84, Z1 - 0.35), 0.03, 0.08, seg=8)
    b('Paint_Grey', X0 + T, X0 + T + 0.42, f, f + 0.9, Z0 + 0.2, Z0 + 1.2, bevel=0.01)
    b('Paint_Dark', X0 + T + 0.42, X0 + T + 0.425, f + 0.1, f + 0.82, Z0 + 0.28, Z0 + 1.12)
    b('Interior', X0 + T, X0 + T + 0.02, f + 1.2, f + 1.8, Z0 + 0.3, Z0 + 1.1)  # sheet with the plan of the lines
    with far(a, 'cover_switch_house'):
        b(W, H['door'][1] + 0.18, X1 - T, f - 0.02, top, Z1 - T, Z1)
        box(a, 'Paint_Grey', (-31.0, 0.75, Z1 + 0.02), (0.75, 0.35, 0.03))  # cable entry plate
    with far(a, 'far_switchboard'):
        for name, x, w in CABINETS:
            b('Paint_Grey', x - w / 2 + 0.005, x + w / 2 - 0.005, f, f + 2.08, H['boards'], H['front'], bevel=0.01)
            if name != 'X':
                b(D, x - 0.28, x + 0.28, f + 1.15, f + 1.95, H['front'], H['front'] + 0.012)
        for x in (-33.8, -30.2, -26.6):
            b('Lamp', x - 0.6, x + 0.6, top - 0.05, top - 0.01, 5.3, 5.5)


def build_site(a):
    for cz in (-4.6, 4.6):
        build_pipe_rack(a, cz)
    # mud system
    for cx in (3.0, -8.75, -20.5):
        build_tank(a, cx, 14.0, gaps=BYPASS if cx == 3.0 else (), agitators=((2.75,) if cx == 3.0 else (-2.75, 2.75)),
                   suction_x=None if cx == 3.0 else cx + 3.0, chutes=CHUTES.get(cx, ()))
    with far(a, 'far_cones'):
        build_cones(a)
    with far(a, 'far_centrifuge'):
        build_centrifuge(a)
    with far(a, 'far_shaker'):
        build_shaker(a, 0.5, 14.1)
    for n, px in ((1, -14.0), (2, -4.0)):
        with far(a, f'far_pump{n}'):
            build_pump(a, n, px, 22.0)
    # power area
    for k, z in enumerate(GENSET['z']):
        build_genset_far(a, z, f'far_genset{k + 1}')
    build_switch_house(a)
    cyl(a, 'Paint_White', (-29.0, 1.6, 17.5), 1.3, 8.0, axis='x', seg=28)
    for dx in (-2.8, 2.8):
        box(a, 'Paint_Dark', (-29.0 + dx, 0.45, 17.5), (0.4, 0.9, 2.2))
    # (0.4 flat cable channel VFD -> substructure replaced by instanced ladder trays, see build_power_lighting)
    # BOP control (accumulator) unit
    with far(a, 'far_accumulator'):
        box(a, 'Paint_Red', (12.0, 0.15, -10.0), (4.2, 0.3, 1.7))
        for i in range(8):
            for s in (-1, 1):
                cyl(a, 'Paint_Red', (10.3 + i * 0.48, 1.0, -10.0 + s * 0.42), 0.17, 1.4, seg=14)
        box(a, 'Paint_Grey', (12.0, 1.775, -10.0), (4.0, 0.15, 1.6))  # head frame rests on the bottles
    # light towers
    for (lx, lz) in ((15.0, 12.0), (-21.0, -13.0)):
        box(a, 'Paint_Yellow', (lx, 0.8, lz), (3.0, 1.0, 1.5), bevel=0.04)
        for s in (-1, 1):
            cyl(a, 'Rubber', (lx - 0.6, 0.35, lz + s * 0.8), 0.35, 0.25, axis='z', seg=18)
        rod(a, 'Steel_Bare', (lx + 0.8, 1.3, lz), (lx + 0.8, 9.5, lz), 0.09, 10)
        box(a, 'Paint_Dark', (lx + 0.8, 9.5, lz), (0.15, 0.15, 2.2))
        for s in (-1.5, -0.5, 0.5, 1.5):
            box(a, 'Lamp', (lx + 0.95, 9.75, lz + s * 0.48), (0.12, 0.4, 0.42))


# ------------------------------------------------------- access completion (1b.1c)
# openings of the rail of tank 1 on both sides of the shaker: ends of the way around it
BYPASS = ((-1.95, -0.75), (1.72, 2.75))
# openings of the rail on the other side, by the middle of the tank: chutes of the cones and of the centrifuge (1h.7b)
CHUTES = {3.0: ((4.94, 5.36),), -20.5: ((-21.33, -20.87),)}


def build_access(a):
    """Tank stair, inter-tank walkways, deck end rails with gates, caged tank ladder,
    pump fluid-end platforms. ILLUSTRATIVE (Class C): a plausible arrangement only, not an
    access design; no standard, load rating or dimension rule is represented.
    """
    deck = 2.77
    z_lo, z_hi = 14.0 - 1.42, 14.0 + 1.42  # tank side rails
    br0, br1 = 13.6, 14.4  # walkway between adjacent tanks

    def end_rail(x, gap0, gap1):
        rail(a, (x, deck, z_lo), (x, deck, gap0))
        rail(a, (x, deck, gap1), (x, deck, z_hi))

    # deck ends: tank 1 (x -2.5..8.5), tank 2 (-14.25..-3.25), tank 3 (-26..-15)
    end_rail(8.5, 14.0, 15.0)  # stair head
    for x in (-2.5, -3.25, -14.25, -15.0):
        end_rail(x, br0, br1)
    end_rail(-26.0, 14.25, 14.95)  # ladder head

    # walkways across the two gaps between tanks
    for x0, x1 in ((-3.25, -2.5), (-15.0, -14.25)):
        box(a, 'Grating', ((x0 + x1) / 2, deck - 0.03, (br0 + br1) / 2), (x1 - x0, 0.06, br1 - br0))
        for z in (br0, br1):
            rail(a, (x0, deck, z), (x1, deck, z))
            beam(a, 'Paint_Grey', (x0, deck - 0.1, z), (x1, deck - 0.1, z), 0.08)

    # stair at the east end of tank 1: ground -> landing -> deck
    zc = 14.5
    box(a, 'Grating', (8.98, deck - 0.03, zc), (0.95, 0.06, 1.0))
    for z in (14.0, 15.0):
        beam(a, 'Paint_Yellow', (9.4, 0, z), (9.4, deck - 0.06, z), 0.1)
        rail(a, (8.5, deck, z), (9.45, deck, z), 1.0)
    flight(a, (13.0, 0.0, zc), (9.45, deck, zc))
    gate(a, (8.5, deck, 14.0), (8.5, deck, 15.0), swing=-math.pi / 2)  # stands open, inwards

    # caged ladder at the west end of tank 3
    lx, lz = -26.24, 14.6
    for s in (-1, 1):
        rod(a, 'Paint_Yellow', (lx, 0, lz + s * 0.24), (lx, deck + 1.1, lz + s * 0.24), 0.025, 6)
        for y in (0.9, 2.3):
            beam(a, 'Paint_Yellow', (lx, y, lz + s * 0.24), (-26.0, y, lz + s * 0.24), 0.04)
    for i in range(1, int(deck / 0.3) + 1):
        rod(a, 'Paint_Yellow', (lx, i * 0.3, lz - 0.24), (lx, i * 0.3, lz + 0.24), 0.016, 5)
    caged_run((lx, 2.1, lz), (lx, deck + 1.1, lz), (-1, 0, 0))
    with far(a, 'ladder_gate'):  # it swings at runtime when somebody comes up or goes down (1h.5)
        gate(a, (-26.0, deck, 14.25), (-26.0, deck, 14.95))

    # way around the shaker box, which fills the deck of tank 1: outside the rail on the side of the rig, carried by
    # brackets on the tank wall, because the cable tray runs below it (1h.5)
    bx0, bx1, bz0, bz1 = BYPASS[0][0] - 0.1, BYPASS[1][1] + 0.05, 11.62, 12.5
    box(a, 'Grating', ((bx0 + bx1) / 2, deck - 0.03, (bz0 + bz1) / 2), (bx1 - bx0, 0.06, bz1 - bz0))
    beam(a, 'Paint_Yellow', (bx0, deck - 0.1, bz0 + 0.04), (bx1, deck - 0.1, bz0 + 0.04), 0.06, 0.12)
    for x in (bx0 + 0.05, (bx0 + bx1) / 2, bx1 - 0.05):
        beam(a, 'Paint_Yellow', (x, deck - 0.1, bz0 + 0.04), (x, deck - 0.1, bz1 - 0.02), 0.07)
        beam(a, 'Paint_Yellow', (x, deck - 0.13, bz0 + 0.1), (x, 1.72, bz1 - 0.06), 0.06)
    rail(a, (bx0, deck, bz0), (bx1, deck, bz0))
    for x in (bx0, bx1):
        rail(a, (x, deck, bz0), (x, deck, 14.0 - 1.42))

    # steps over the cable tray west of the tanks: the way from the road to the foot of the ladder
    top, z0, z1 = 0.82, 13.65, 14.75
    box(a, 'Grating', (-31.0, top - 0.025, (z0 + z1) / 2), (1.1, 0.05, z1 - z0))
    for z in (z0 + 0.04, z1 - 0.04):
        for x in (-31.5, -30.5):
            beam(a, 'Paint_Grey', (x, 0, z), (x, top - 0.05, z), 0.06)
        beam(a, 'Paint_Yellow', (-31.55, top - 0.07, z), (-30.45, top - 0.07, z), 0.05, 0.08)
        rail(a, (-31.55, top, z), (-30.45, top, z))
    for s in (-1, 1):
        x = -31.0 + s * 0.72
        box(a, 'Grating', (x, 0.39, (z0 + z1) / 2), (0.32, 0.04, z1 - z0))
        for z in (z0 + 0.04, z1 - 0.04):
            beam(a, 'Paint_Grey', (x, 0, z), (x, 0.37, z), 0.06)

    # low platform along the fluid end of each mud pump: the hand wheels and the control station of the pump are
    # within reach from here (1h.4). A step at the +z end; at the first pump the way leads over the cable tray.
    for px, over in ((-14.0, True), (-4.0, False)):
        x0, x1, z0, z1, y = px + 3.55, px + 4.35, 20.5, 23.8 if over else 23.2, 0.62
        box(a, 'Grating', ((x0 + x1) / 2, y - 0.025, (z0 + z1) / 2), (x1 - x0, 0.05, z1 - z0))
        for x in (x0 + 0.04, x1 - 0.04):
            for z in (z0 + 0.06, (z0 + z1) / 2, z1 - 0.06):
                beam(a, 'Paint_Grey', (x, 0, z), (x, y - 0.05, z), 0.07)
            beam(a, 'Paint_Yellow', (x, y - 0.07, z0), (x, y - 0.07, z1), 0.05, 0.08)
        rail(a, (x1, y, z0), (x1, y, z1))
        rail(a, (x0, y, z0), (x1, y, z0))
        steps = [(y / 2, z1 + 0.01, z1 + 0.29)]
        if over:  # up over the tray (its rungs at STAND_H, its middle at z 24.2) and down to the ground
            top, a0, a1 = 0.82, z1, 24.6
            x0, x1 = x0 - 0.17, x1 + 0.17
            box(a, 'Grating', ((x0 + x1) / 2, top - 0.025, (a0 + a1) / 2), (x1 - x0, 0.05, a1 - a0))
            for x in (x0 + 0.04, x1 - 0.04):
                for z in (a0 + 0.04, a1 - 0.04):
                    beam(a, 'Paint_Grey', (x, 0, z), (x, top - 0.05, z), 0.06)
                beam(a, 'Paint_Yellow', (x, top - 0.07, a0), (x, top - 0.07, a1), 0.05, 0.08)
                rail(a, (x, top, a0), (x, top, a1))
            steps = [(0.41, a1 + 0.01, a1 + 0.33)]
        for h, s0, s1 in steps:
            box(a, 'Grating', ((x0 + x1) / 2, h - 0.02, (s0 + s1) / 2), (x1 - x0, 0.04, s1 - s0))
            for x in (x0 + 0.04, x1 - 0.04):
                beam(a, 'Paint_Grey', (x, 0, (s0 + s1) / 2), (x, h - 0.04, (s0 + s1) / 2), 0.06)


LAYOUT = {}


def build_piping(a):
    # Suction (tanks -> pumps)
    hdr_z, dis_z = 18.2, 19.6
    pipe(a, 'Line_Suction', [(-17.5, 0.62, 15.75), (-17.5, 0.62, hdr_z), (-1.6, 0.62, hdr_z)], 0.18, 14, 'line_suction')
    pipe(a, 'Line_Suction', [(-5.75, 0.62, 15.75), (-5.75, 0.62, hdr_z)], 0.18, 14, 'line_suction')
    for px in (-14.0, -4.0):
        pipe(a, 'Line_Suction', [(px + 2.4, 0.62, hdr_z), (px + 2.4, 0.62, 20.5)], 0.16, 14, 'line_suction', flanges=False)
    # Discharge (pumps -> standpipe)
    for px in (-14.0, -4.0):
        pipe(a, 'Line_Discharge', [(px + 2.55, 2.32, 20.9), (px + 2.55, 2.32, 20.35), (px + 2.55, 0.3, 20.35), (px + 2.55, 0.3, dis_z)], 0.1, 12, 'line_discharge', flanges=False)
    route = [(-11.45, 0.3, dis_z), (-2.85, 0.3, dis_z), (-2.85, 0.3, 9.0), (-6.8, 0.3, 9.0), (-6.8, 0.3, -4.0),
             (-6.8, 7.6, -4.0), (-2.95, 7.6, -4.0), (-2.95, 7.6, -2.95), (-2.95, 24.0, -2.95),
             (-2.95, 24.5, -2.55), (-2.95, 24.1, -2.15)]
    pipe(a, 'Line_Discharge', [(-1.45, 0.3, dis_z), (-2.85, 0.3, dis_z)], 0.1, 12, 'line_discharge', flanges=False)
    pipe(a, 'Line_Discharge', route, 0.1, 12, 'line_discharge')
    for y in (11.0, 15.0, 19.0, 23.0):
        box(a, 'Paint_Dark', (-2.78, y, -2.78), (0.36, 0.12, 0.36))
    # (0.4 ground-run support blocks are replaced by instanced 'support_low' parts, see build_pipework_detail)
    # Return flowline (bell nipple -> shaker)
    ret = [(0.0, 5.8, 0.3), (0.0, 5.8, 1.0), (0.5, 4.8, 12.6)]
    pipe(a, 'Line_Return', ret, 0.16, 14, 'line_return')
    for z in (4.0, 8.0, 11.0):
        y = 5.8 - 1.0 * (z - 1.0) / 11.6
        beam(a, 'Paint_Dark', (0.2, 0.0, z), (0.2, y - 0.16, z), 0.12)
    LAYOUT['gooseneck'] = list(route[-1])
    LAYOUT['returnPath'] = [list(p) for p in ret] + [[0.5, 4.6, 12.95]]
    LAYOUT['flowPath'] = [
        [0.5, 4.2, 14.1], [0.5, 1.6, 14.1], [-17.5, 1.6, 14.1], [-17.5, 0.62, 15.75], [-17.5, 0.62, hdr_z],
        [-11.6, 0.62, hdr_z], [-11.6, 0.62, 20.5], [-11.45, 1.3, 21.0], [-11.45, 2.32, 20.9],
        [-11.45, 2.32, 20.35], [-11.45, 0.3, 20.35], [-11.45, 0.3, dis_z]] + [list(p) for p in route]


# ------------------------------------------------- instanced detail kit (1b.1a)
# Each kit part is authored ONCE at the origin in a canonical pose:
#   local +X = pipe axis, local +Y = stem / handle / "up", local +Z = X x Y.
# 'nominal_r' is the pipe radius the part fits at scale 1; a placement scales it
# uniformly to the actual line. Shapes are generic and ILLUSTRATIVE (Class C):
# no manufacturer design, pressure rating or size standard is represented.
# Kit parts must NOT use 'Line_*' materials (the runtime animates those by name).
KIT_INFO = {
    'valve_gate': {'nominal_r': 0.10, 'shadow': True, 'desc': 'flanged gate valve, rising stem + handwheel'},
    'valve_butterfly': {'nominal_r': 0.18, 'shadow': True, 'desc': 'wafer butterfly valve between flanges, lever'},
    'valve_ball': {'nominal_r': 0.05, 'shadow': False, 'desc': 'small threaded ball valve, lever'},
    'flange_bolted': {'nominal_r': 0.10, 'shadow': True, 'desc': 'bolted flange pair, 8 studs + nuts'},
    'union_hammer': {'nominal_r': 0.10, 'shadow': True, 'desc': 'wing (hammer) union, 3 lugs'},
    'support_low': {'nominal_r': 0.10, 'shadow': True, 'desc': 'pipe stand, pipe centre 0.30 m above grade'},
    'support_mid': {'nominal_r': 0.18, 'shadow': True, 'desc': 'H-frame pipe stand, pipe centre 0.62 m above grade'},
    'gauge': {'nominal_r': 0.10, 'shadow': False, 'desc': 'back-connection pressure gauge, dial faces +Z'},
    # 1b.1b power and lighting. Not pipe fittings: nominal_r is None and the size at
    # scale 1 is given in 'desc'. Local axes are stated per part in build_kit_power().
    'cable_tray': {'nominal_r': None, 'shadow': True,
                   'desc': 'ladder cable tray segment with a cable bundle, 2.0 m long (+X) x 0.6 m wide; origin = centre of the rung plane, open side +Y'},
    'tray_stand': {'nominal_r': None, 'shadow': True,
                   'desc': 'T-post tray stand; origin = centre of the tray rung plane, 0.55 m above grade at scale 1'},
    'junction_box': {'nominal_r': None, 'shadow': False,
                     'desc': 'wall-mounted junction box 0.40 x 0.50 x 0.20 m with cable glands below; origin = back centre, door faces +Z'},
    'floodlight': {'nominal_r': None, 'shadow': False,
                   'desc': 'floodlight head 0.42 m wide on a yoke; origin = pivot, light aims +X, yoke foot 0.28 m along -Y; no light source, emissive lens only'},
    # 1b.1c access parts (build_kit_access)
    'rail_post': {'nominal_r': None, 'shadow': True,
                  'desc': 'handrail post, rail height 1.07 m at scale 1, with base plate and rail collars; origin = foot, +Y up'},
    'cage_seg': {'nominal_r': None, 'shadow': True,
                 'desc': 'ladder cage segment 0.9 m long (+Y): one hoop and five flat bars; origin = ladder centre line at the segment bottom, +X = climber side'},
    # 1b.1d clutter (build_kit_clutter). Generic and unbranded; origin = base centre, +Y up.
    'tool_box': {'nominal_r': None, 'shadow': True,
                 'desc': 'tool chest 1.1 m (X) x 0.6 m (Z) x 0.66 m high with lid and handles; origin = base centre'},
    'drum': {'nominal_r': None, 'shadow': True,
             'desc': 'steel drum, 0.6 m diameter x 0.9 m high, two rolling ribs; origin = base centre'},
    'crate': {'nominal_r': None, 'shadow': True,
              'desc': 'wooden crate 0.9 m (X) x 0.8 m (Z) x 0.7 m high with battens; origin = base centre'},
    'pallet': {'nominal_r': None, 'shadow': False,
               'desc': 'wooden pallet 1.3 m (X) x 1.3 m (Z) x 0.14 m high; origin = base centre'},
    'store_box': {'nominal_r': None, 'shadow': True,
                  'desc': 'storage container 3.0 m (X) x 2.2 m (Z) x 2.3 m high, doors on +X; origin = base centre'},
}


def _bolt_circle(n, R, phase=0.0):
    return [(R * math.sin(2 * math.pi * k / n + phase), R * math.cos(2 * math.pi * k / n + phase)) for k in range(n)]


def build_kit(a):
    # gate valve -------------------------------------------------------------
    n, B, H = 'valve_gate', 'Paint_Grey', 'Paint_Red'
    cyl(a, B, (0, 0, 0), 0.13, 0.36, axis='x', seg=16, node=n)
    sphere(a, B, (0, 0, 0), 0.155, 14, node=n)
    for s in (-1, 1):
        cyl(a, B, (s * 0.2, 0, 0), 0.19, 0.04, axis='x', seg=20, node=n)
        for y, z in _bolt_circle(8, 0.155, math.pi / 8):
            cyl(a, B, (s * 0.2, y, z), 0.016, 0.08, axis='x', seg=6, node=n)
    cyl(a, B, (0, 0.25, 0), 0.085, 0.24, seg=14, node=n)  # bonnet
    cyl(a, B, (0, 0.16, 0), 0.125, 0.04, seg=16, node=n)  # bonnet flange
    for s in (-1, 1):
        beam(a, H, (0, 0.36, s * 0.06), (0, 0.6, s * 0.06), 0.03, node=n)  # yoke
    box(a, H, (0, 0.6, 0), (0.06, 0.04, 0.16), node=n)
    rod(a, H, (0, 0.36, 0), (0, 0.78, 0), 0.018, 8, node=n)  # stem
    ring(a, H, (0, 0.68, 0), 0.17, 0.016, axis='y', seg=16, node=n)  # handwheel
    for k in range(3):
        t = 2 * math.pi * k / 3
        rod(a, H, (0, 0.68, 0), (0.17 * math.cos(t), 0.68, 0.17 * math.sin(t)), 0.012, 5, node=n)
    cyl(a, H, (0, 0.68, 0), 0.035, 0.05, seg=8, node=n)

    # butterfly valve (wafer body clamped between two flanges) ----------------
    n, B, H = 'valve_butterfly', 'Paint_Grey', 'Paint_Red'
    cyl(a, B, (0, 0, 0), 0.25, 0.1, axis='x', seg=24, node=n)
    for s in (-1, 1):
        cyl(a, B, (s * 0.07, 0, 0), 0.3, 0.04, axis='x', seg=24, node=n)
    for y, z in _bolt_circle(8, 0.27, math.pi / 8):
        rod(a, B, (-0.13, y, z), (0.13, y, z), 0.016, 6, node=n)
        for s in (-1, 1):
            cyl(a, B, (s * 0.105, y, z), 0.027, 0.025, axis='x', seg=6, node=n)
    cyl(a, B, (0, 0.33, 0), 0.05, 0.16, seg=10, node=n)  # neck
    box(a, H, (0, 0.43, 0), (0.14, 0.04, 0.14), node=n)  # notch plate
    beam(a, H, (-0.04, 0.47, 0), (0.4, 0.47, 0), 0.035, 0.025, node=n)  # lever: along pipe = open
    box(a, H, (0.36, 0.47, 0), (0.1, 0.05, 0.05), node=n)

    # small ball valve ----------------------------------------------------------
    n, B, H = 'valve_ball', 'Steel_Bare', 'Paint_Red'
    sphere(a, B, (0, 0, 0), 0.065, 12, node=n)
    for s in (-1, 1):
        cyl(a, B, (s * 0.08, 0, 0), 0.058, 0.05, axis='x', seg=6, node=n)
    cyl(a, B, (0, 0.085, 0), 0.02, 0.05, seg=8, node=n)
    beam(a, H, (-0.02, 0.115, 0), (0.22, 0.115, 0), 0.03, 0.012, node=n)

    # bolted flange pair ------------------------------------------------------
    n, B, S = 'flange_bolted', 'Paint_Dark', 'Steel_Bare'
    for s in (-1, 1):
        cyl(a, B, (s * 0.02, 0, 0), 0.2, 0.04, axis='x', seg=24, node=n)
        cyl(a, B, (s * 0.065, 0, 0), 0.125, 0.05, axis='x', seg=16, node=n)  # hub
    for y, z in _bolt_circle(8, 0.16, math.pi / 8):
        rod(a, S, (-0.075, y, z), (0.075, y, z), 0.013, 6, node=n)
        for s in (-1, 1):
            cyl(a, S, (s * 0.052, y, z), 0.024, 0.022, axis='x', seg=6, node=n)

    # hammer (wing) union -------------------------------------------------------
    n, S = 'union_hammer', 'Steel_Bare'
    cyl(a, S, (0, 0, 0), 0.165, 0.12, axis='x', seg=16, node=n)
    for s in (-1, 1):
        cyl(a, S, (s * 0.1, 0, 0), 0.125, 0.08, axis='x', seg=16, node=n)
    for y, z in _bolt_circle(3, 1.0, math.pi / 6):
        beam(a, S, (0, 0.15 * y, 0.15 * z), (0, 0.26 * y, 0.26 * z), 0.05, 0.085, up=(1, 0, 0), node=n)

    # pipe stands (origin = pipe centre) ---------------------------------------
    n, D = 'support_low', 'Paint_Dark'
    box(a, D, (0, -0.295, 0), (0.3, 0.01, 0.4), node=n)
    box(a, D, (0, -0.205, 0), (0.1, 0.17, 0.1), node=n)
    box(a, D, (0, -0.11, 0), (0.14, 0.02, 0.42), node=n)  # saddle across the pipe
    for s in (-1, 1):
        box(a, D, (0, -0.15, s * 0.2), (0.12, 0.06, 0.02), node=n)
    _ubolt(a, D, 0.105, -0.11, n)

    n = 'support_mid'
    box(a, D, (0, -0.615, 0), (0.3, 0.01, 0.7), node=n)
    for s in (-1, 1):
        box(a, D, (0, -0.405, s * 0.26), (0.12, 0.41, 0.1), node=n)
        beam(a, D, (0, -0.6, s * 0.05), (0, -0.27, s * 0.25), 0.05, up=(1, 0, 0), node=n)
    box(a, D, (0, -0.215, 0), (0.14, 0.07, 0.66), node=n)
    _ubolt(a, D, 0.185, -0.18, n)

    # back-connection pressure gauge (origin = tapping point on the pipe) -------
    n, S, F = 'gauge', 'Steel_Bare', 'Paint_White'
    rod(a, S, (0, 0, 0), (0, 0, 0.09), 0.011, 6, node=n)
    cyl(a, S, (0, 0, 0.06), 0.02, 0.025, axis='z', seg=6, node=n)
    cyl(a, S, (0, 0, 0.115), 0.075, 0.045, axis='z', seg=20, node=n)
    cyl(a, F, (0, 0, 0.1385), 0.066, 0.003, axis='z', seg=20, node=n)
    beam(a, S, (0, 0, 0.1415), (0.035, 0.035, 0.1415), 0.008, 0.003, up=(0, 0, 1), node=n)


def _ubolt(a, mat, R, y_seat, node):
    """U-bolt over a pipe along X: upper half ring + two legs down to the saddle."""
    seg = 8
    pts = [(0, R * math.sin(math.pi * k / seg), R * math.cos(math.pi * k / seg)) for k in range(seg + 1)]
    for p, q in zip(pts, pts[1:]):
        rod(a, mat, p, q, 0.009, 5, node)
    for s in (-1, 1):
        rod(a, mat, (0, 0, s * R), (0, y_seat, s * R), 0.009, 5, node)


TRAY_LEN, TRAY_HW, TRAY_RAIL = 2.0, 0.30, 0.10  # ladder tray segment at scale 1 (illustrative)
STAND_H = 0.55  # tray rung plane above grade on a tray_stand at scale 1 (illustrative)


def build_kit_power(a):
    """1b.1b kit parts: cable tray, tray stand, junction box, floodlight (generic, Class C)."""
    # ladder cable tray segment: origin = centre of the rung plane, +X = run, +Y = open side
    n, S, C = 'cable_tray', 'Steel_Bare', 'Rubber'
    for s in (-1, 1):
        box(a, S, (0, TRAY_RAIL / 2 - 0.01, s * TRAY_HW), (TRAY_LEN, TRAY_RAIL, 0.012), node=n)  # side rail
        box(a, S, (0, TRAY_RAIL - 0.014, s * (TRAY_HW - 0.018)), (TRAY_LEN, 0.008, 0.036), node=n)  # inward lip
    for k in range(7):
        box(a, S, (-0.9 + 0.3 * k, 0.0, 0), (0.035, 0.016, 2 * TRAY_HW), node=n)  # rungs every 0.3 m
    # cable bundle lying on the rungs (sizes illustrative, not a cable schedule)
    for z, r in ((-0.21, 0.032), (-0.135, 0.032), (-0.062, 0.028), (0.005, 0.028), (0.07, 0.02), (0.115, 0.02), (0.155, 0.016)):
        rod(a, C, (-TRAY_LEN / 2, 0.008 + r, z), (TRAY_LEN / 2, 0.008 + r, z), r, 8, node=n)

    # T-post tray stand: origin = tray rung-plane centre; foot STAND_H below
    n, D = 'tray_stand', 'Paint_Dark'
    box(a, D, (0, -0.035, 0), (0.05, 0.05, 0.74), node=n)  # strut-channel crossarm under the rungs
    box(a, D, (0, -0.30, 0), (0.07, 0.48, 0.07), node=n)  # post
    box(a, D, (0, -STAND_H + 0.005, 0), (0.22, 0.01, 0.22), node=n)  # base plate on grade
    for s in (-1, 1):
        beam(a, D, (0, -0.24, 0), (0, -0.06, s * 0.27), 0.03, up=(1, 0, 0), node=n)  # knee braces
        box(a, D, (0, 0.03, s * (TRAY_HW + 0.025)), (0.04, 0.08, 0.012), node=n)  # hold-down clips

    # junction box: origin = back centre on the mounting surface, +Z = door normal, +Y = up
    n, G, S = 'junction_box', 'Paint_Grey', 'Steel_Bare'
    box(a, G, (0, 0, 0.1), (0.40, 0.50, 0.20), bevel=0.012, node=n)
    box(a, G, (0, 0.265, 0.11), (0.44, 0.03, 0.24), node=n)  # rain hood
    box(a, S, (0.16, 0, 0.205), (0.02, 0.10, 0.016), node=n)  # door handle
    for x in (-0.11, 0.0, 0.11):
        cyl(a, S, (x, -0.275, 0.1), 0.024, 0.05, seg=8, node=n)  # cable glands

    # floodlight: origin = pivot, light aims +X, yoke foot 0.28 m along -Y (lens is emissive only)
    n, D, L = 'floodlight', 'Paint_Dark', 'Lamp'
    box(a, D, (0, 0, 0), (0.12, 0.32, 0.42), bevel=0.01, node=n)  # housing
    box(a, L, (0.062, 0, 0), (0.006, 0.27, 0.37), node=n)  # lens
    for z in (-0.15, -0.075, 0.0, 0.075, 0.15):
        box(a, D, (-0.085, 0, z), (0.05, 0.28, 0.012), node=n)  # cooling fins
    for s in (-1, 1):
        box(a, D, (0, -0.10, s * 0.232), (0.04, 0.24, 0.016), node=n)  # yoke arms
    box(a, D, (0, -0.225, 0), (0.05, 0.03, 0.48), node=n)  # yoke bar
    box(a, D, (0, -0.26, 0), (0.06, 0.04, 0.06), node=n)  # mounting foot


def build_kit_access(a):
    """1b.1c kit parts: handrail post and ladder cage segment (generic, Class C)."""
    n, Y = 'rail_post', 'Paint_Yellow'
    box(a, Y, (0, POST_H / 2, 0), (0.05, POST_H, 0.05), node=n)
    box(a, Y, (0, 0.008, 0), (0.11, 0.016, 0.11), node=n)  # base plate
    for y in (POST_H, POST_H / 2):
        box(a, Y, (0, y, 0), (0.068, 0.055, 0.068), node=n)  # rail collar

    n = 'cage_seg'
    cx, R = 0.34, 0.38  # hoop centre offset and radius (illustrative)
    hoop = [(0.0, -0.24)]
    hoop += [(cx + R * math.cos(math.radians(d)), R * math.sin(math.radians(d))) for d in range(-130, 131, 26)]
    hoop.append((0.0, 0.24))
    for (xa, za), (xb, zb) in zip(hoop, hoop[1:]):
        beam(a, Y, (xa, CAGE_SEG / 2, za), (xb, CAGE_SEG / 2, zb), 0.008, 0.055, node=n)
    for d in (-90, -45, 0, 45, 90):
        c, sn = math.cos(math.radians(d)), math.sin(math.radians(d))
        x, z = cx + (R - 0.008) * c, (R - 0.008) * sn
        beam(a, Y, (x, 0.0, z), (x, CAGE_SEG, z), 0.04, 0.008, up=(c, 0, sn), node=n)


PALLET_H = 0.14  # deck height of the 'pallet' kit part at scale 1 (illustrative)


def build_kit_clutter(a):
    """1b.1d kit parts: generic, unbranded site clutter (ILLUSTRATIVE, Class C)."""
    n, R = 'tool_box', 'Paint_Red'
    box(a, R, (0, 0.27, 0), (1.1, 0.46, 0.6), bevel=0.015, node=n)
    box(a, R, (0, 0.56, 0), (1.14, 0.11, 0.64), bevel=0.02, node=n)  # lid
    box(a, R, (0, 0.635, 0), (0.36, 0.03, 0.05), node=n)  # top handle
    for x in (-0.45, 0.45):
        box(a, R, (x, 0.02, 0), (0.1, 0.04, 0.56), node=n)  # skids
    for x in (-0.3, 0.3):
        box(a, R, (x, 0.47, 0.32), (0.08, 0.12, 0.02), node=n)  # latches

    n, P = 'drum', 'Paint_Blue'
    cyl(a, P, (0, 0.45, 0), 0.29, 0.88, seg=18, node=n)
    for y in (0.015, 0.3, 0.6, 0.885):
        cyl(a, P, (0, y, 0), 0.305, 0.028, seg=18, node=n)  # chimes and rolling ribs
    cyl(a, P, (0.14, 0.9, 0.06), 0.04, 0.02, seg=8, node=n)  # bung

    n, W = 'crate', 'Wood'
    box(a, W, (0, 0.35, 0), (0.84, 0.66, 0.74), node=n)
    for y in (0.04, 0.66):
        for z in (-0.385, 0.385):
            box(a, W, (0, y, z), (0.9, 0.08, 0.03), node=n)
        for x in (-0.435, 0.435):
            box(a, W, (x, y, 0), (0.03, 0.08, 0.74), node=n)
    for x in (-0.42, 0.42):
        for z in (-0.385, 0.385):
            box(a, W, (x, 0.35, z), (0.07, 0.7, 0.035), node=n)
    for z in (-0.39, 0.39):
        beam(a, W, (-0.38, 0.1, z), (0.38, 0.6, z), 0.02, 0.07, node=n)

    n = 'pallet'
    for z in (-0.56, 0.0, 0.56):
        for x in (-0.56, 0.0, 0.56):
            box(a, W, (x, 0.06, z), (0.16, 0.08, 0.16), node=n)  # blocks
        box(a, W, (0, 0.01, z), (1.3, 0.02, 0.16), node=n)  # bottom boards
    for k in range(7):
        box(a, W, (0, 0.12, -0.57 + 0.19 * k), (1.3, 0.04, 0.14), node=n)  # deck boards

    n, C, D = 'store_box', 'Container_Blue', 'Paint_Dark'
    box(a, C, (0, 1.17, 0), (2.94, 2.14, 2.14), node=n)
    for x in (-1.45, 1.45):
        for z in (-1.05, 1.05):
            box(a, D, (x, 1.15, z), (0.1, 2.3, 0.1), node=n)  # corner posts
    for y in (0.05, 2.25):
        for z in (-1.05, 1.05):
            box(a, D, (0, y, z), (3.0, 0.1, 0.1), node=n)
        for x in (-1.45, 1.45):
            box(a, D, (x, y, 0), (0.1, 0.1, 2.2), node=n)
    for z in (-0.52, 0.0, 0.52):
        box(a, D, (1.49, 1.15, z), (0.02, 2.0, 0.05), node=n)  # door seams / lock rods


def put(kit, x, z, y=0.0, yaw=0.0, s=1.0):
    """Place an upright clutter part; yaw in radians about +Y."""
    place(kit, (x, y, z), axis=(math.cos(yaw), 0, -math.sin(yaw)), s=s)


def build_clutter():
    """1b.1d: drill-floor and site clutter, placed only on open ground / deck (instanced).

    ILLUSTRATIVE (Class C) dressing: positions carry no operational meaning (this is not
    a housekeeping, storage or hazardous-area layout). Items keep clear of equipment,
    cable trays and the access routes.
    """
    fy = FLOOR_Y
    # --- drill floor: edges only, rotary area, V-door and stair entry stay open
    put('tool_box', 4.9, -4.6, y=fy, yaw=math.pi / 2)
    put('tool_box', -1.2, 7.35, y=fy)
    put('drum', 5.55, 5.7, y=fy)
    put('drum', 5.55, 6.4, y=fy)
    put('crate', 4.5, 7.2, y=fy, yaw=0.15, s=0.8)

    # --- storage yard north of the substructure
    for x, yaw in ((-18.0, math.pi / 2), (-14.6, math.pi / 2), (-11.2, math.pi / 2 + 0.04)):
        put('store_box', x, -19.0, yaw=yaw)
    for x, z, yaw in ((-7.4, -18.6, 0.0), (-5.6, -18.5, 0.1)):
        put('pallet', x, z, yaw=yaw)
    for dx, dz in ((-0.31, -0.31), (0.31, -0.31), (-0.31, 0.31), (0.31, 0.31)):
        put('drum', -7.4 + dx, -18.6 + dz, y=PALLET_H, yaw=dx * 7)
    put('crate', -5.6, -18.5, y=PALLET_H, yaw=0.25)
    put('crate', -4.2, -18.4, yaw=-0.3)

    # --- by the pipe racks and the catwalk
    put('tool_box', 16.5, 3.6, yaw=-0.25)
    put('tool_box', 33.4, -3.6, yaw=math.pi / 2)
    put('pallet', 33.6, -6.0, yaw=0.3)
    put('crate', 33.6, -6.0, y=PALLET_H, yaw=0.3)

    # --- south laydown, east of the mud pumps
    for x, z, yaw in ((16.0, 22.5, 0.05), (17.6, 22.6, -0.08), (16.8, 24.3, 0.2)):
        put('pallet', x, z, yaw=yaw)
    for dx, dz in ((-0.31, -0.31), (0.31, -0.31), (-0.31, 0.31), (0.31, 0.31)):
        put('drum', 16.0 + dx, 22.5 + dz, y=PALLET_H, yaw=dz * 5)
    for x, z, y, yaw in ((17.6, 22.6, PALLET_H, -0.08), (17.62, 22.58, PALLET_H + 0.7, 0.18), (16.8, 24.3, PALLET_H, 0.2)):
        put('crate', x, z, y=y, yaw=yaw)
    for x, z in ((19.6, 21.8), (19.7, 22.5), (19.1, 22.2)):
        put('drum', x, z, yaw=x)
    put('pallet', 19.6, 24.8, yaw=0.4)


DETAILS = {}


def _placement(kit, pos, axis=(1, 0, 0), up=(0, 1, 0), r=None, s=None):
    """[x, y, z, qx, qy, qz, qw, scale] of a kit part. pos/axis/up are THREE.JS coords; r = line radius."""
    X = Vector(axis).normalized()
    U = Vector(up).normalized()
    if abs(X.dot(U)) > 0.99:
        raise ValueError(f'{kit}: axis and up are parallel at {pos}')
    Y = (U - X * U.dot(X)).normalized()
    Z = X.cross(Y)
    q = Matrix((X, Y, Z)).transposed().to_quaternion()
    if s is None:
        if r is not None and KIT_INFO[kit]['nominal_r'] is None:
            raise ValueError(f'{kit} is not a pipe fitting; pass s=, not r=')
        s = 1.0 if r is None else r / KIT_INFO[kit]['nominal_r']
    return [round(v, 4) for v in (pos[0], pos[1], pos[2], q.x, q.y, q.z, q.w, s)]


def place(kit, pos, axis=(1, 0, 0), up=(0, 1, 0), r=None, s=None):
    """Record one kit instance (drawn instanced)."""
    DETAILS.setdefault(kit, []).append(_placement(kit, pos, axis, up, r, s))


def merge_kit(a, node, kit, pos, axis=(1, 0, 0), up=(0, 1, 0), r=None, s=None):
    """A kit part as merged geometry in its own node instead of an instance, so that it can be hidden
    while a close-up model stands in its place (1e.4). Same shape, same position as place()."""
    p = _placement(kit, pos, axis, up, r, s)
    q = Quaternion((p[6], p[3], p[4], p[5])).normalized()
    src = Asset()
    build_kit(src)
    for (n, mat), bm in src.parts.items():
        if n == kit:
            dst = a.bm(node, mat)
            new = {}
            for v in bm.verts:
                w = q @ (Vector((v.co.x, v.co.z, -v.co.y)) * p[7]) + Vector(p[:3])
                new[v] = dst.verts.new(V(*w))
            for f in bm.faces:
                dst.faces.new([new[v] for v in f.verts]).smooth = f.smooth
        bm.free()


AX_X, AX_Y, AX_Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


# valves of the mud tanks: beside the wall, within reach of the decks (the same in build_equipment_b.py, tank_fittings)
VALVE_Z, EQUAL_Z = 15.72, 13.35


def build_pipework_detail(a):
    """Valves, flanges, unions, supports and gauges on the mud lines + new small lines.

    Static (merged) geometry for the one-off pipe runs; repeated fittings are
    recorded with place() and drawn instanced at runtime.
    """
    # --- suction side (tanks -> pumps), line r = 0.18 / 0.16 -------------------
    for x in (-17.5, -5.75):  # tank 3 and tank 2 outlets
        place('flange_bolted', (x, 0.62, 16.6), AX_Z, r=0.17)
        merge_kit(a, 'far_tank_valves', 'valve_butterfly', (x, 0.62, VALVE_Z), AX_Z, r=0.18)
        rod(a, 'Paint_Grey', (x, 1.0, VALVE_Z), (x, 3.93, VALVE_Z), 0.026, 6, 'far_tank_valves')  # its rod up to the deck
    for px in (-14.0, -4.0):  # pump suction branches
        place('valve_butterfly', (px + 2.4, 0.62, 19.12), AX_Z, r=0.16)
        place('flange_bolted', (px + 2.4, 0.62, 20.45), AX_Z, r=0.16)
    for x in (-15.2, -13.4, -8.7, -3.7):
        place('support_mid', (x, 0.62, 18.2), AX_X)

    # --- discharge side (pumps -> standpipe), line r = 0.10 ---------------------
    for px in (-14.0, -4.0):
        place('flange_bolted', (px + 2.55, 2.32, 20.72), AX_Z, r=0.1)
        place('valve_gate', (px + 2.55, 1.3, 20.35), AX_Y, up=AX_X, r=0.1)  # riser valve, stem east
    for x in (-9.2, -5.6):
        place('union_hammer', (x, 0.3, 19.6), AX_X)
    for x in (-10.3, -7.4, -4.4):
        place('support_low', (x, 0.3, 19.6), AX_X)
    for z in (17.4, 10.6):
        place('union_hammer', (-2.85, 0.3, z), AX_Z)
    for z in (16.6, 11.6):
        place('support_low', (-2.85, 0.3, z), AX_Z)
    place('support_low', (-4.4, 0.3, 9.0), AX_X)
    place('union_hammer', (-5.9, 0.3, 9.0), AX_X)
    for z in (6.0, 1.0, -2.8):
        place('support_low', (-6.8, 0.3, z), AX_Z)
    place('valve_gate', (-6.8, 0.3, 3.4), AX_Z)  # ground isolation valve, stem up
    place('union_hammer', (-6.8, 0.3, -1.4), AX_Z)
    place('union_hammer', (-6.8, 3.2, -4.0), AX_Y, up=AX_X)
    place('gauge', (-6.8, 1.6, -3.9), AX_X)
    merge_kit(a, 'far_standpipe', 'valve_gate', (-5.0, 7.6, -4.0), AX_X)  # standpipe valve at floor level, stem up
    place('gauge', (-2.95, 8.9, -2.85), AX_X)  # standpipe gauge facing the driller's cabin (+z)
    place('flange_bolted', (0.0, 5.8, 0.42), AX_Z, r=0.16)  # flowline at bell nipple

    # --- equalizer lines between adjacent tanks (static pipe + instanced valve) --
    for x0, x1 in ((-3.3, -2.45), (-15.05, -14.2)):
        rod(a, 'Paint_Grey', (x0, 1.0, EQUAL_Z), (x1, 1.0, EQUAL_Z), 0.12, 12)
        merge_kit(a, 'far_tank_valves', 'valve_butterfly', ((x0 + x1) / 2, 1.0, EQUAL_Z), AX_X, r=0.12)
        rod(a, 'Paint_Grey', ((x0 + x1) / 2, 1.2, EQUAL_Z), ((x0 + x1) / 2, 3.93, EQUAL_Z), 0.026, 6, 'far_tank_valves')

    # --- mud-gun lines on tanks 2 and 3 (static) + ball valves (instanced) -----
    for cx in (-8.75, -20.5):
        z, y = 15.25, 3.0
        x_feed = cx - 5.7
        pipe(a, 'Paint_Grey', [(x_feed, 0.55, z), (x_feed, y, z), (cx + 4.6, y, z)], 0.045, 8, flanges=False)
        cyl(a, 'Paint_Grey', (cx + 4.62, y, z), 0.05, 0.04, axis='x', seg=8)  # end cap
        for x in (cx - 3.8, cx - 0.6, cx + 2.6):
            beam(a, 'Paint_Dark', (x, 2.77, z), (x, y - 0.045, z), 0.05)
        for gx in (cx - 1.4, cx + 1.4):
            rod(a, 'Paint_Grey', (gx, y, z), (gx, 2.1, z), 0.04, 8)  # gun downcomer into the tank
            sphere(a, 'Paint_Grey', (gx, y, z), 0.05, 8)
            place('valve_ball', (gx - 0.3, y, z), AX_X, r=0.045)
        place('valve_ball', (x_feed, 1.3, z), AX_Y, up=AX_X, r=0.045)
        place('flange_bolted', (x_feed, 0.58, z), AX_Y, up=AX_Z, r=0.045)

    # --- mixing hopper at the west end of tank 3 (static) ----------------------
    hx, hz = -27.6, 13.6
    F = 'far_hopper'
    for sx in (-1, 1):
        for sz, ez in ((0.54, 0.43), (-0.62, -0.48)):
            beam(a, 'Paint_Grey', (hx + sx * 0.36, 0.0, hz + sz), (hx + sx * 0.36, 1.10, hz + ez), 0.05, node=F)
        box(a, 'Paint_Grey', (hx + sx * 0.36, 0.90, hz - 0.025), (0.05, 0.05, 0.95), node=F)
    cyl(a, 'Paint_Grey', (hx, 0.92, hz), 0.15, 0.44, seg=20, r2=0.55, caps=False, node=F)  # hopper cone (open)
    cyl(a, 'Paint_Grey', (hx, 1.27, hz), 0.56, 0.28, seg=20, caps=False, node=F)  # its collar
    cyl(a, 'Grating', (hx, 1.18, hz), 0.54, 0.02, seg=20, node=F)  # grid under the opening
    box(a, 'Paint_Grey', (-26.64, 1.26, 13.63), (0.72, 0.04, 1.06), node=F)  # sack table
    for x in (-26.97, -26.31):
        for z in (13.13, 14.13):
            beam(a, 'Paint_Grey', (x, 0.0, z), (x, 1.24, z), 0.045, node=F)
    for x in (-26.83, -26.46):
        box(a, 'Paint_White', (x, 1.35, 13.89), (0.32, 0.13, 0.52), node=F)  # sacks
        box(a, 'Paint_White', (x, 1.42, 13.365), (0.32, 0.27, 0.52), node=F)
    box(a, 'Paint_Dark', (-27.985, 1.345, 14.21), (0.36, 0.32, 0.12), node=F)  # panel at the left leg
    pipe(a, 'Paint_Blue', [(-28.33, 0.0, 14.2), (-28.33, 1.56, 14.2), (hx - 0.36, 1.56, hz + 0.22)], 0.022, 6, node=F, flanges=False)  # water
    box(a, 'Paint_Blue', (-27.05, 0.36, 13.29), (0.98, 0.52, 0.32), node=F)  # pump and motor
    pipe(a, 'Paint_Grey', [(-26.62, 0.62, 13.175), (-26.62, 0.79, 13.175), (hx - 0.55, 0.79, 13.175), (hx - 0.55, 0.42, hz), (hx, 0.42, hz)], 0.056, 8, node=F, flanges=False)
    pipe(a, 'Paint_Grey', [(hx, 0.72, hz), (hx, 0.42, hz), (-26.05, 0.42, hz)], 0.08, 12, node=F, flanges=False)


# ------------------------------------------------ power and lighting (1b.1b)
def tray_run(p0, p1, up=AX_Y, stands=True, keep_clear=(), every=2.6):
    """Ladder tray along p0 -> p1 (rung-plane centre line, three coords).

    The run is filled with n segments of length 2.0 * s (s close to 1, uniform scale)
    so the segments abut without gaps. Ground runs get a tray_stand about every
    'every' metres; a stand never sits within 0.45 m of a point in keep_clear
    (pipes crossing under the tray).
    """
    P0, P1 = Vector(p0), Vector(p1)
    d = P1 - P0
    L = d.length
    n = max(1, round(L / TRAY_LEN))
    s = L / (TRAY_LEN * n)
    if not 0.8 <= s <= 1.25:
        raise ValueError(f'tray run {p0}->{p1}: segment scale {s:.3f} out of range')
    u = d.normalized()
    for i in range(n):
        c = P0 + u * (L * (i + 0.5) / n)
        place('cable_tray', tuple(c), tuple(u), up=up, s=s)
    if not stands:
        return
    if abs(p0[1] - STAND_H) > 1e-6 or abs(p1[1] - STAND_H) > 1e-6:
        raise ValueError('stands only under level ground runs at STAND_H')
    m = max(1, round(L / every))
    clear = [(Vector(q) - P0).dot(u) for q in keep_clear]
    for k in range(m):
        t = L * (k + 0.5) / m
        for tq in clear:
            if abs(t - tq) < 0.45:
                t = tq + 0.6 if t >= tq else tq - 0.6
        c = P0 + u * t
        place('tray_stand', tuple(c), tuple(u), up=AX_Y)


def cable(a, pts, r=0.022):
    """Static cable (or bundle) between equipment and a tray / junction box."""
    pipe(a, 'Rubber', pts, r, 8, flanges=False)


def jbox(pos, facing, s=1.0):
    """Junction box with its back at pos, door facing 'facing' (horizontal)."""
    F = Vector(facing).normalized()
    X = Vector(AX_Y).cross(F)
    place('junction_box', pos, tuple(X), up=AX_Y, s=s)


def flood(pivot, target, up=AX_Y):
    """Floodlight with its pivot at 'pivot', aimed at 'target'; 'up' = direction foot -> head."""
    aim = Vector(target) - Vector(pivot)
    place('floodlight', pivot, tuple(aim.normalized()), up=up)


def light_pole(a, x, z, targets, h=10.0):
    """Fixed light pole (static) with three floodlights on a crossarm and a JB at the foot."""
    box(a, 'Concrete', (x, 0.15, z), (0.8, 0.3, 0.8))  # footing
    box(a, 'Steel_Bare', (x, 0.32, z), (0.45, 0.04, 0.45))  # base plate
    cyl(a, 'Steel_Bare', (x, (0.34 + h) / 2, z), 0.11, h - 0.34, seg=12, r2=0.07)  # tapered pole
    mean = sum((Vector(t) - Vector((x, h, z)) for t in targets), Vector())
    F = Vector((mean.x, 0, mean.z)).normalized()
    side = Vector(AX_Y).cross(F)  # crossarm direction
    beam(a, 'Steel_Bare', tuple(Vector((x, h, z)) - side * 0.75), tuple(Vector((x, h, z)) + side * 0.75), 0.08)
    for k, t in zip((-0.55, 0.0, 0.55), targets):
        p = Vector((x, h + 0.04 + 0.28, z)) + side * k
        flood(tuple(p), t)
    jbox((x + F.x * 0.09, 1.3, z + F.z * 0.09), tuple(F))


def build_power_lighting(a):
    """Cable trays, junction boxes, fuel / water lines, light poles and floodlights.

    ILLUSTRATIVE (Class C) layout: routes are chosen to look plausible and to keep clear
    of the existing equipment. They are not an electrical, lighting or piping design and
    carry no ratings. One-off geometry (poles, small lines, cables, water tank) is merged
    into rig_main; repeated parts are placed with place() and drawn instanced.
    """
    y = STAND_H
    # --- route A: VFD house east end -> substructure west face -> riser under the drill floor
    tray_run((-22.75, y, 5.8), (-8.0, y, 5.8))
    tray_run((-8.3, y, 5.5), (-8.3, y, -2.25))
    tray_run((-8.0, y, -1.95), (-5.99, y, -1.95), keep_clear=[(-6.8, y, -1.95)])  # over the discharge line
    tray_run((-5.95, y, -1.95), (-5.95, 6.55, -1.95), up=(-1, 0, 0), stands=False)  # riser, open side west
    for yy, x0 in ((0.65, -5.73), (3.45, -5.6), (6.35, -5.73)):  # riser brackets to the substructure
        box(a, 'Paint_Dark', ((x0 - 5.95) / 2, yy, -1.95), (abs(x0 + 5.95), 0.06, 0.72))
    box(a, 'Paint_Grey', (-22.88, 0.75, 5.8), (0.03, 0.35, 0.75))  # cable entry plate, VFD east end
    # --- route D: generator houses -> route A (along their east ends)
    tray_run((-21.5, y, -6.9), (-21.5, y, 5.5))
    for zg in (-6.0, -2.3, 1.4):
        zj = zg - 0.6
        jbox((-22.875, 1.25, zj), (1, 0, 0))
        cable(a, [(-22.775, 0.93, zj), (-22.775, 0.68, zj), (-21.75, 0.6, zj)], 0.03)
    # --- route B: VFD south side -> past tank 3 / fuel tank -> mud-pump motors
    tray_run((-31.0, y, 6.4), (-31.0, y, 16.3))
    tray_run((-30.7, y, 16.0), (-18.1, y, 16.0))
    tray_run((-18.4, y, 16.3), (-18.4, y, 24.5))
    tray_run((-18.1, y, 24.2), (-8.3, y, 24.2))
    tray_run((-8.6, y, 23.9), (-8.6, y, 21.9))
    for px in (-14.0, -4.0):
        xp = px - 3.95  # JB post just west of the pump skid
        xg = xp + 0.13  # gland line of the JB (door faces east)
        beam(a, 'Paint_Dark', (xp, 0, 21.6), (xp, 1.55, 21.6), 0.06)
        box(a, 'Paint_Dark', (xp, 0.01, 21.6), (0.2, 0.02, 0.2))
        jbox((xp + 0.03, 1.2, 21.6), (1, 0, 0))
        if px == -14.0:  # route B passes the JB: leave the tray sideways
            feed = [(-18.15, 0.6, 21.71), (-17.98, 0.72, 21.71)]
        else:  # route B ends 0.3 m short of the JB: leave the tray end
            feed = [(-8.45, 0.6, 22.0), (-8.45, 0.66, 21.85), (-8.2, 0.72, 21.71)]
        cable(a, feed + [(xg, 0.72, 21.71), (xg, 0.9, 21.71)])  # tray -> JB
        cable(a, [(xg, 0.9, 21.49), (xg, 0.7, 21.49), (px - 3.3, 0.7, 21.49), (px - 3.3, 2.1, 21.55),
                  (px - 2.8, 2.1, 21.55)], 0.026)  # JB -> motor terminal box
    # --- route C: along the north side of the mud tanks -> agitators and shaker
    tray_run((-30.7, y, 11.6), (7.0, y, 11.6), keep_clear=[(-2.85, y, 11.6)])  # over the discharge line
    stations = [(-20.5 + ax, 'agitator') for ax in (-2.75, 2.75)] + [(-8.75 + ax, 'agitator') for ax in (-2.75, 2.75)] + \
               [(5.75, 'agitator'), (1.5, 'shaker')]
    for xa, kind in stations:
        xj = xa + 0.9
        jbox((xj, 1.5, 12.4), (0, 0, -1))
        cable(a, [(xj - 0.11, 0.6, 11.6), (xj - 0.11, 0.75, 12.0), (xj - 0.11, 0.9, 12.3), (xj - 0.11, 1.21, 12.3)])
        xr = xa + 1.35  # riser beside the JB, clear of the handrail posts
        up = [(xj + 0.11, 1.21, 12.3), (xj + 0.11, 1.0, 12.28), (xr, 1.0, 12.28), (xr, 2.5, 12.28),
              (xr, 2.95, 12.45), (xr, 2.95, 13.3)]
        if kind == 'agitator':
            up.append((xa + 0.6, 2.95, 13.76))  # agitator motor (north side)
        else:
            up += [(2.0, 3.1, 14.3), (1.85, 4.0, 14.3)]  # shaker vibrator motor (east)
        cable(a, up)

    # --- fuel supply / return pair: fuel tank -> generator houses (west ends), on sleepers
    sup = [(-33.0, 0.5, 17.65), (-33.6, 0.5, 17.65), (-33.6, 0.15, 17.65), (-35.9, 0.15, 17.65), (-35.9, 0.15, -5.55),
           (-35.9, 0.45, -5.55), (-35.12, 0.45, -5.55)]
    ret = [(-33.0, 0.5, 17.35), (-33.4, 0.5, 17.35), (-33.4, 0.15, 17.35), (-35.75, 0.15, 17.35), (-35.75, 0.15, -5.35),
           (-35.75, 0.3, -5.35), (-35.12, 0.3, -5.35)]
    pipe(a, 'Paint_Dark', sup, 0.03, 8, flanges=False)
    pipe(a, 'Paint_Dark', ret, 0.03, 8, flanges=False)
    for zg in (-2.3, 1.4):  # tees for the other two generators (supply crosses over the return)
        pipe(a, 'Paint_Dark', [(-35.9, 0.15, zg + 0.45), (-35.9, 0.45, zg + 0.45), (-35.12, 0.45, zg + 0.45)], 0.03, 8, flanges=False)
        pipe(a, 'Paint_Dark', [(-35.75, 0.15, zg + 0.65), (-35.75, 0.3, zg + 0.65), (-35.12, 0.3, zg + 0.65)], 0.03, 8, flanges=False)
    for zg in (-6.0, -2.3, 1.4):
        place('valve_ball', (-35.5, 0.45, zg + 0.45), AX_X, r=0.03)  # supply isolation per generator
    place('valve_ball', (-33.3, 0.5, 17.65), AX_X, r=0.03)
    place('valve_ball', (-33.2, 0.5, 17.35), AX_X, r=0.03)
    for z in (14.5, 11.0, 7.5, 4.0, 0.0, -3.5):
        for x in (-35.9, -35.75):
            place('support_low', (x, 0.15, z), AX_Z, s=0.5)
    for x in (-34.4, -35.2):
        for z in (17.65, 17.35):
            place('support_low', (x, 0.15, z), AX_X, s=0.5)

    # --- water tank (generic, illustrative) and water line to tank 3
    wx, wz = -29.0, 23.6
    cyl(a, 'Paint_Blue', (wx, 1.5, wz), 1.2, 7.0, axis='x', seg=28)
    for dx in (-2.5, 2.5):
        box(a, 'Paint_Dark', (wx + dx, 0.4, wz), (0.4, 0.8, 2.0))
    cyl(a, 'Paint_Blue', (wx - 2.0, 2.72, wz), 0.3, 0.12, seg=16)  # manway
    rod(a, 'Steel_Bare', (wx + 2.2, 2.6, wz), (wx + 2.2, 3.1, wz), 0.04, 8)  # vent
    water = [(-25.5, 0.45, wz), (-24.6, 0.45, wz), (-24.6, 0.15, wz), (-24.6, 0.15, 16.5), (-24.6, 3.45, 16.5),
             (-24.6, 3.45, 15.0), (-24.6, 2.5, 15.0)]
    pipe(a, 'Paint_Blue', water, 0.05, 10, flanges=False)
    place('flange_bolted', (-25.45, 0.45, wz), AX_X, r=0.05)
    place('valve_gate', (-25.05, 0.45, wz), AX_X, r=0.05)
    place('valve_ball', (-24.6, 1.3, 16.5), AX_Y, up=AX_Z, r=0.05)
    for z in (21.8, 19.8, 17.8):
        place('support_low', (-24.6, 0.15, z), AX_Z, s=0.5)

    # --- light poles (static) with floodlights
    light_pole(a, -12.5, 27.0, [(-15.5, 1.5, 22.0), (-9.0, 1.5, 22.5), (-3.5, 1.5, 22.0)])  # mud pumps
    light_pole(a, -36.5, 11.0, [(-29.0, 1.0, 17.5), (-27.6, 1.0, 13.6), (-29.0, 1.0, 6.5)])  # fuel, hopper, power
    light_pole(a, -14.6, 9.0, [(-20.5, 2.0, 13.0), (-12.0, 2.0, 13.0), (-6.0, 2.0, 13.0)])  # mud tanks
    light_pole(a, 34.0, -8.0, [(25.0, 1.5, -4.6), (25.0, 1.3, 0.0), (25.0, 1.5, 4.6)])  # pipe racks, catwalk

    # --- floodlights on the mast (inside the legs, aimed at the rotary table)
    rotary = (0.0, 7.5, 0.0)
    for yl in (17.0, 29.0):
        h = mast_half(yl) - 0.42
        for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            flood((sx * h, yl, sz * h), rotary, up=(-sx, 0, -sz))
            beam(a, 'Paint_Dark', (sx * (h + 0.17), yl, sz * (h + 0.17)), (sx * (h + 0.34), yl, sz * (h + 0.34)), 0.16)  # bracket to the leg
    rb = mast_half(34.0) + 1.0  # under the racking board, aimed at the setback
    for sz in (-1, 1):
        flood((rb, 33.6, sz * 1.6), (2.8, 7.2, sz * 1.8), up=(1, 0, 0))
    # --- floodlights on the substructure (under the floor, at the BOP) and on the drill floor
    for sx in (-1, 1):
        for sz in (-1, 1):
            flood((sx * 2.9, 6.02, sz * 3.9), (0.0, 2.5, 0.0), up=(0, -1, 0))
    for x in (-2.0, 2.0):
        flood((x, FLOOR_Y + 2.9 + 0.28, -8.95), rotary)  # doghouse roof
    flood((-3.6, FLOOR_Y + 2.9 + 0.28, 3.2), rotary)  # driller's cabin roof


# ------------------------------------------------------------- top drive
def build_top_drive(a):
    """Origin = saver-sub tip; integrated block + top drive (illustrative)."""
    cyl(a, 'Steel_Bare', (0, 0.5, 0), 0.09, 1.0, seg=14)
    box(a, 'Paint_Red', (0, 1.75, 0), (1.3, 1.5, 1.1), bevel=0.06)
    cyl(a, 'Paint_Red', (0, 3.0, 0), 0.52, 1.1, seg=24)
    cyl(a, 'Paint_Dark', (0, 3.58, 0), 0.4, 0.06, seg=24)
    box(a, 'Paint_White', (0.55, 3.0, 0.35), (0.45, 0.6, 0.5), bevel=0.02)
    pipe(a, 'Steel_Bare', [(0.0, 2.5, -0.6), (0.0, 2.9, -0.8), (0.0, 3.2, -0.75)], 0.07, 10)
    box(a, 'Paint_Dark', (-0.85, 2.0, 0), (0.35, 2.6, 1.15))  # guide dolly
    for s in (-1, 1):
        box(a, 'Steel_Bare', (0.15, 0.25, s * 0.38), (0.08, 1.6, 0.1))
        beam(a, 'Steel_Bare', (0, 3.4, s * 0.62), (0, 4.5, s * 0.35), 0.1)
    box(a, 'Paint_Yellow', (0.15, -0.6, 0), (0.45, 0.25, 0.9), bevel=0.02)  # elevator
    box(a, 'Paint_Yellow', (0, 5.5, 0), (1.0, 2.2, 1.3), bevel=0.06)
    for zz in [-0.4 + 0.2 * k for k in range(5)]:
        cyl(a, 'Steel_Bare', (0, 6.55, zz), 0.6, 0.1, axis='z', seg=24)
    LAYOUT['topDrive'] = {'hoseEnd': [0.0, 3.2, -0.75], 'sheaveY': 6.55, 'nominalY': 25.0}


# ------------------------------------------------------------------ export
def uv_project(bm, mat):
    s = UV_SCALE.get(mat, 2.0)
    swap = mat.startswith('Container_')
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        f.normal_update()
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for lp in f.loops:
            co = lp.vert.co
            if ax == 2:
                u, v = co.x, co.y
            elif ax == 0:
                u, v = co.y, co.z
            else:
                u, v = co.x, co.z
            if swap and ax != 2:
                u, v = v, u
            lp[uv].uv = (u / s, v / s)


def export(a, path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tris = 0
    for (node, mat), bm in a.parts.items():
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        uv_project(bm, mat)
        n_tris = sum(len(f.verts) - 2 for f in bm.faces)
        a.tris_by_node[node] = a.tris_by_node.get(node, 0) + n_tris
        tris += n_tris
        me = bpy.data.meshes.new(f'{node}__{mat}')
        bm.to_mesh(me)
        bm.free()
        me.materials.append(make_material(mat))
        ob = bpy.data.objects.new(f'{node}__{mat}', me)
        bpy.context.scene.collection.objects.link(ob)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True,
                              export_texcoords=True, export_normals=True, export_materials='EXPORT',
                              export_cameras=False, export_lights=False, export_extras=False)
    print(f'{os.path.basename(path)}: {len(a.parts)} meshes, {tris} triangles, {os.path.getsize(path) / 1e6:.2f} MB')
    return tris


if __name__ == '__main__':
    main = Asset()
    build_substructure(main)
    build_mast(main)
    build_site(main)
    build_piping(main)
    build_pipework_detail(main)
    build_power_lighting(main)
    build_access(main)
    build_clutter()
    t1 = export(main, os.path.join(OUT, 'rig_main.glb'))
    td = Asset()
    build_top_drive(td)
    t2 = export(td, os.path.join(OUT, 'top_drive.glb'))
    kit = Asset()
    build_kit(kit)
    build_kit_power(kit)
    build_kit_access(kit)
    build_kit_clutter(kit)
    t3 = export(kit, os.path.join(OUT, 'detail_kit.glb'))
    kit_tris = kit.tris_by_node
    LAYOUT.update({'units': 'm', 'class': 'C (illustrative)', 'floorY': FLOOR_Y, 'crownY': FLOOR_Y + MAST_H,
                   'triangles': {'rig_main': t1, 'top_drive': t2, 'detail_kit': t3}})
    with open(os.path.join(OUT, 'rig_layout.json'), 'w') as fh:
        json.dump(LAYOUT, fh, indent=1)
    unknown = set(DETAILS) - set(KIT_INFO)
    if unknown:
        raise SystemExit(f'placements for unknown kit parts: {sorted(unknown)}')
    details = {
        'schema': 'use.rig-details/1',
        'units': 'm',
        'class': 'C (illustrative)',
        'source': 'prototype/tools/blender/build_rig.py',
        'kitFile': 'detail_kit.glb',
        'placement': '[x, y, z, qx, qy, qz, qw, uniformScale] in three.js coordinates; '
                     'kit local +X = pipe axis, +Y = stem/handle',
        'kits': {k: {'description': v['desc'], 'nominalPipeRadius': v['nominal_r'], 'shadow': v['shadow'],
                     'trianglesPerInstance': kit_tris.get(k, 0), 'instances': DETAILS.get(k, [])}
                 for k, v in KIT_INFO.items()},
    }
    txt = json.dumps(details, indent=1)
    # one placement per line (arrays of plain numbers only)
    txt = re.sub(r'\[\s+([-\d.e,\s]+?)\s+\]', lambda m: '[' + ', '.join(x.strip() for x in m.group(1).split(',')) + ']', txt)
    with open(os.path.join(OUT, 'rig_details.json'), 'w') as fh:
        fh.write(txt + '\n')
    n_inst = sum(len(v) for v in DETAILS.values())
    print(f'layout written; details: {n_inst} instances of {len(DETAILS)} kit parts')
