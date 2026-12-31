"""Cabin 03 of the quarters, built again in full detail for the realism edition, its light worked out by Cycles.

The measures (floor, walls, door openings) come from the game (tools/cabin_spec.mjs) and the things stand where
content/incident/place.js puts them, so walking, doors and what can be searched stay as they are. New here: the
shapes (beveled wood, cloth that Blender lets fall, pleated curtain, a window with a sill), surface pictures made
here from noise (wood, painted plaster, vinyl, woven cloth), and the light of the ceiling lamp, the bed lamp and
the moon, followed by Cycles with its shadows and bounces, once with the lamp on and once without power.

    python -I cabin.py <cabin.json> <out folder> <master folder> [light size] [samples] [preview width]

out/cabin.glb            the cabin in the coordinates of the game; TEXCOORD_0 surface, TEXCOORD_1 light
out/cabin_lit.webp       light with the lamps on:  sqrt(light / RANGE)
out/cabin_dark.webp      light without power (moon, the corridor behind the door)
out/cabin_report.json
master/cabin.blend, cabin_lit.png, cabin_dark.png, previews/*.png

ILLUSTRATIVE (Class C): a cabin of our own, lamp powers chosen for the picture. No AI service is called.
"""
import json
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from glbq import quantize  # noqa: E402
from packing import bake_two, unwrap_all  # noqa: E402
from textures import make_materials  # noqa: E402

SPEC = json.load(open(sys.argv[1]))
OUT, MASTER = os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3])
SIZE = int(sys.argv[4]) if len(sys.argv) > 4 else 2048
SAMPLES = int(sys.argv[5]) if len(sys.argv) > 5 else 256
PREVIEW = int(sys.argv[6]) if len(sys.argv) > 6 else 540
os.makedirs(OUT, exist_ok=True)
os.makedirs(os.path.join(MASTER, 'previews'), exist_ok=True)
T0 = time.time()

Y0, H = SPEC['y'], SPEC['height']
X0, X1 = SPEC['x'][0] + 0.06, SPEC['x'][1] - 0.06
Z0, Z1 = SPEC['z'][0] + 0.06, SPEC['z'][1] - 0.06
RNG = np.random.default_rng(3)

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = make_materials(os.path.join(MASTER, 'textures'))
OBJECTS = []  # everything that goes into the game


def g(p):
    """Game coordinates (y up) to Blender (z up)."""
    return Vector((p[0], -p[2], p[1]))


def link(name, verts, faces, mat, smooth=False, uvs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.materials.append(MATS[mat])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    for p in me.polygons:
        p.use_smooth = smooth
    if uvs is not None:
        layer = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li in p.loop_indices:
                layer.data[li].uv = uvs[me.loops[li].vertex_index]
    o['uv_done'] = uvs is not None
    OBJECTS.append(o)
    return o


def apply_modifiers(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    old = o.data
    o.modifiers.clear()
    o.data = me
    bpy.data.meshes.remove(old)


def bevel(o, width, segments=1):
    m = o.modifiers.new('bevel', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit = width, segments, 'ANGLE', math.radians(40)
    m.harden_normals = False
    apply_modifiers(o)
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(50))


def box(name, lo, hi, mat, r=0.008, segments=1, skip=()):
    """A box in game coordinates, rounded edges of r. skip: faces that nobody sees ('x-', 'y+' ...)."""
    x0, y0, z0 = (min(a, b) for a, b in zip(lo, hi))
    x1, y1, z1 = (max(a, b) for a, b in zip(lo, hi))
    c = [g(p) for p in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))]
    faces = {'z-': (0, 3, 2, 1), 'z+': (4, 5, 6, 7), 'y-': (0, 1, 5, 4), 'y+': (3, 7, 6, 2), 'x-': (0, 4, 7, 3), 'x+': (1, 2, 6, 5)}
    o = link(name, c, [f for k, f in faces.items() if k not in skip], mat)
    if r and not skip:
        bevel(o, min(r, 0.45 * min(x1 - x0, y1 - y0, z1 - z0)), segments)
    return o


def lathe(name, at, profile, mat, sides=40, axis='y'):
    """A turned part: profile [(radius, height)], standing at `at`."""
    verts, faces = [], []
    n = len(profile)
    for i in range(sides):
        a = 2 * math.pi * i / sides
        for rad, h in profile:
            p = (rad * math.cos(a), h, rad * math.sin(a))
            if axis == 'x':
                p = (h, p[0], p[2])
            if axis == 'z':
                p = (p[0], p[2], h)
            verts.append(g((at[0] + p[0], at[1] + p[1], at[2] + p[2])))
    for i in range(sides):
        j = (i + 1) % sides
        for k in range(n - 1):
            faces.append((i * n + k, i * n + k + 1, j * n + k + 1, j * n + k))
    o = link(name, verts, faces, mat, smooth=True)
    o.data.set_sharp_from_angle(angle=math.radians(40))
    return o


def tube(name, points, radius, mat, sides=14, bend=0.0):
    """A pipe or rail through the points, corners rounded."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', radius, max(1, sides // 4), True
    sp = cu.splines.new('POLY')
    pts = [Vector(p) for p in points]
    if bend and len(pts) > 2:
        out = [pts[0]]
        for i in range(1, len(pts) - 1):
            a, b, c = pts[i - 1], pts[i], pts[i + 1]
            p = b + (a - b).normalized() * min(bend, (a - b).length / 2)
            q = b + (c - b).normalized() * min(bend, (c - b).length / 2)
            out += [p.lerp(b, t).lerp(b.lerp(q, t), t) for t in (0, 0.25, 0.5, 0.75, 1)]
        pts = out + [pts[-1]]
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*g(p), 1)
    tmp = bpy.data.objects.new(name + '_curve', cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg), depsgraph=dg)
    bpy.data.objects.remove(tmp)
    me.materials.clear()
    me.materials.append(MATS[mat])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    for p in me.polygons:
        p.use_smooth = True
    OBJECTS.append(o)
    return o


def grid(name, nu, nv, at, mat, uvsize, away=None):
    """A sheet: at(u, v) -> game point; UVs in metres over uvsize = (width, height). away: a game point that the
    lit side turns away from (Cycles stores the light of one side only)."""
    verts, uvs, faces = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = i / nu, j / nv
            verts.append(g(at(u, v)))
            uvs.append((u * uvsize[0] / MATS[mat]['tile'], v * uvsize[1] / MATS[mat]['tile']))
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            faces.append((a, a + 1, a + nu + 2, a + nu + 1))
    if away is not None:
        from_, total = g(away), 0.0
        for f in faces:
            a, b, c, d = (verts[i] for i in f)
            total += (c - a).cross(d - b).dot((a + b + c + d) / 4 - from_)
        if total < 0:
            faces = [f[::-1] for f in faces]
    return link(name, verts, faces, mat, smooth=True, uvs=uvs)


def thicken(o, t, offset=0.0, sub=0):
    s = o.modifiers.new('solid', 'SOLIDIFY')
    s.thickness, s.offset, s.use_even_offset = t, offset, False
    if sub:
        m = o.modifiers.new('sub', 'SUBSURF')
        m.levels = m.render_levels = sub
    apply_modifiers(o)
    for p in o.data.polygons:
        p.use_smooth = True


def cloth(o, colliders, frames=45, pin=None, pressure=0.0, stiff=8.0, bending=0.4):
    """Lets Blender drop the sheet over the colliders and keeps the shape it comes to."""
    for c in colliders:
        if not any(m.type == 'COLLISION' for m in c.modifiers):
            c.modifiers.new('collision', 'COLLISION')
            c.collision.thickness_outer, c.collision.cloth_friction = 0.012, 18
    m = o.modifiers.new('cloth', 'CLOTH')
    s = m.settings
    s.quality, s.mass, s.air_damping = 7, 0.35, 1.5
    s.tension_stiffness = s.compression_stiffness = s.shear_stiffness = stiff
    s.bending_stiffness = bending
    if pressure:
        s.use_pressure, s.uniform_pressure_force = True, pressure
    if pin is not None:
        group = o.vertex_groups.new(name='pin')
        group.add(pin, 1.0, 'REPLACE')
        s.vertex_group_mass = 'pin'
    m.collision_settings.distance_min = 0.008
    m.collision_settings.use_self_collision = True
    m.collision_settings.self_distance_min = 0.006
    m.point_cache.frame_start, m.point_cache.frame_end = 1, frames
    scene = bpy.context.scene
    for f in range(1, frames + 1):
        scene.frame_set(f)
    apply_modifiers(o)
    scene.frame_set(1)


def noise2(x, z, seed=0, scale=1.0):
    """Smooth value noise, about -1..1."""
    x, z = np.asarray(x) * scale + seed * 17.3, np.asarray(z) * scale + seed * 5.1
    return float(np.sin(x * 1.7 + np.sin(z * 2.3)) * np.sin(z * 1.9 + np.sin(x * 1.3)) + 0.5 * np.sin(x * 4.1 + z * 3.3))


# ------------------------------------------------------------------------------------------------ the shell
def shell():
    openings = {o['side']: (o['from'], o['to']) for o in SPEC['openings']}
    box('floor', (X0 - 0.06, Y0 - 0.1, Z0 - 0.06), (X1 + 0.06, Y0, Z1 + 0.06), 'vinyl', r=0)
    box('ceiling', (X0 - 0.06, Y0 + H, Z0 - 0.06), (X1 + 0.06, Y0 + H + 0.08, Z1 + 0.06), 'ceiling', r=0)
    for k in np.arange(X0 + 1.0, X1, 1.2):  # joints of the ceiling panels
        box('joint', (k - 0.006, Y0 + H - 0.004, Z0), (k + 0.006, Y0 + H, Z1), 'trim', r=0)
    door_h = 2.1

    def wall(side):
        along = 'x' if side[0] == 'z' else 'z'
        lo, hi = (X0 - 0.06, X1 + 0.06) if along == 'x' else (Z0 - 0.06, Z1 + 0.06)
        fixed = {'x-': X0, 'x+': X1, 'z-': Z0, 'z+': Z1}[side]
        out = -0.06 if side[1] == '-' else 0.06

        def piece(a, b, ya, yb, mat='wall', d=0.0, t=None, r=0):
            if b - a < 0.005 or yb - ya < 0.005:
                return None
            f0, f1 = fixed + (d if side[1] == '-' else -d), fixed + out
            if t is not None:
                f1 = fixed + (d - t if side[1] == '-' else -d + t)
            if along == 'x':
                return box(side, (a, ya, f0), (b, yb, f1), mat, r=r)
            return box(side, (f0, ya, a), (f1, yb, b), mat, r=r)

        holes = [(openings[side][0], openings[side][1], 0, door_h, 'door')] if side in openings else []
        if side == 'x+':
            holes.append((3.6, 4.3, 1.2, 1.9, 'window'))
        a = lo
        for h0, h1, y0, y1, kind in sorted(holes):
            piece(a, h0, Y0, Y0 + H)
            piece(h0, h1, Y0 + y1, Y0 + H)
            piece(h0, h1, Y0, Y0 + y0)
            a = h1
            if kind == 'door':  # a steel frame and the sill
                for e0, e1 in ((h0 - 0.07, h0 + 0.02), (h1 - 0.02, h1 + 0.07)):
                    piece(e0, e1, Y0, Y0 + door_h + 0.06, 'frame', d=0.022, t=0.082, r=0.006)
                piece(h0 + 0.02, h1 - 0.02, Y0 + door_h - 0.02, Y0 + door_h + 0.06, 'frame', d=0.022, t=0.082, r=0.006)
                piece(h0 + 0.02, h1 - 0.02, Y0, Y0 + 0.012, 'steel', d=0.03, t=0.09, r=0.004)
        piece(a, hi, Y0, Y0 + H)
        # skirting and the coving under the ceiling, broken at the doors
        spans, a = [], lo + 0.06
        for h0, h1, _, _, kind in sorted(holes):
            if kind == 'door':
                spans.append((a, h0 - 0.07))
                a = h1 + 0.07
        spans.append((a, hi - 0.06))
        for s0, s1 in spans:
            piece(s0, s1, Y0, Y0 + 0.09, 'foot', d=0.012, t=0.012, r=0.004)
            piece(s0, s1, Y0 + H - 0.045, Y0 + H, 'frame', d=0.022, t=0.022, r=0.008)
        # seams of the wall panels
        for k in np.arange(lo + 1.26, hi - 0.3, 1.2):
            if not any(h0 - 0.1 < k < h1 + 0.1 for h0, h1, *_ in holes):
                piece(k - 0.005, k + 0.005, Y0 + 0.09, Y0 + H - 0.045, 'trim', d=0.003, t=0.003)

    for side in ('x-', 'x+', 'z-', 'z+'):
        wall(side)


# ------------------------------------------------------------------------------------------------ the window
def window():
    """In the wall towards +x, 0.7 x 0.7 m, its middle 1.55 m up at z 3.95; outside the night sky."""
    cz, cy = 3.95, Y0 + 1.55
    for a, b, c, d in ((-0.40, -0.40, 0.40, -0.35), (-0.40, 0.35, 0.40, 0.40), (-0.40, -0.35, -0.35, 0.35), (0.35, -0.35, 0.40, 0.35)):
        box('wframe', (X1 - 0.03, cy + b, cz + a), (X1 + 0.012, cy + d, cz + c), 'frame', r=0.008)
    box('mullion', (X1 - 0.012, cy - 0.35, cz - 0.014), (X1 + 0.02, cy + 0.35, cz + 0.014), 'frame', r=0.005)
    box('sill', (X1 - 0.14, cy - 0.45, cz - 0.47), (X1 + 0.03, cy - 0.40, cz + 0.47), 'enamel', r=0.012)
    box('reveal', (X1 + 0.02, cy - 0.35, cz - 0.35), (X1 + 0.03, cy + 0.35, cz + 0.35), 'night', r=0)
    # rod, rings and two curtains in deep pleats, one drawn across a third of the glass
    rod_y = cy + 0.52
    tube('rod', [(X1 - 0.11, rod_y, cz - 0.56), (X1 - 0.11, rod_y, cz + 0.56)], 0.011, 'brass')
    for s in (-0.57, 0.57):
        lathe('rodend', (X1 - 0.11, rod_y, cz + s), [(0.0, -0.022), (0.018, -0.012), (0.022, 0.0), (0.018, 0.012), (0.0, 0.022)], 'brass', sides=18)
    for z0, z1, folds, seed in ((cz - 0.52, cz - 0.16, 6, 1), (cz + 0.27, cz + 0.52, 5, 2)):
        def at(u, v, z0=z0, z1=z1, folds=folds, seed=seed):
            z = z0 + (z1 - z0) * u
            drop = v  # 0 top .. 1 hem
            deep = 0.022 + 0.022 * drop
            x = X1 - 0.11 - deep * math.sin(u * folds * 2 * math.pi + 0.5 * noise2(u, drop, seed, 3)) - 0.008 * noise2(u * 3, drop * 2, seed + 4, 2)
            spread = 1 + 0.10 * drop * (u - 0.5)
            return (x, rod_y - 0.02 - 1.05 * drop, (z0 + z1) / 2 + (z - (z0 + z1) / 2) * spread)
        o = grid('curtain', folds * 14, 30, at, 'curtain', (folds * 0.16, 1.05))
        thicken(o, 0.004)
        for k in range(folds + 1):
            zz = z0 + (z1 - z0) * k / folds
            ring = [(X1 - 0.11 + 0.017 * math.cos(a), rod_y + 0.017 * math.sin(a), zz) for a in np.linspace(0, 2 * math.pi, 13)]
            tube('ring', ring, 0.003, 'brass', sides=8)


# ------------------------------------------------------------------------------------------------ the bed
def bed():
    """Bunk 1.7 x 1.0 at (25.95, 2.7), head towards +x (the window wall)."""
    x0, x1, z0, z1, y = 25.10, 26.80, 2.20, 3.20, Y0
    for px in (x0 + 0.03, x1 - 0.03):
        for pz in (z0 + 0.03, z1 - 0.03):
            box('post', (px - 0.03, y, pz - 0.03), (px + 0.03, y + (0.95 if px > 26 else 0.62), pz + 0.03), 'oak', r=0.012, segments=3)
    colliders = []
    for pz in (z0 + 0.02, z1 - 0.02):
        box('rail', (x0 + 0.06, y + 0.24, pz - 0.018), (x1 - 0.06, y + 0.37, pz + 0.018), 'oak', r=0.008)
    box('footboard', (x0 + 0.012, y + 0.2, z0 + 0.06), (x0 + 0.048, y + 0.58, z1 - 0.06), 'oak', r=0.01)
    box('headboard', (x1 - 0.048, y + 0.2, z0 + 0.06), (x1 - 0.012, y + 0.92, z1 - 0.06), 'oak', r=0.012)
    box('headtop', (x1 - 0.064, y + 0.92, z0 + 0.0), (x1 + 0.0, y + 0.955, z1 - 0.0), 'oak', r=0.012)
    for k in range(9):
        xx = x0 + 0.14 + k * 0.175
        box('slat', (xx - 0.035, y + 0.27, z0 + 0.04), (xx + 0.035, y + 0.29, z1 - 0.04), 'pine', r=0.004)
    mattress = box('mattress', (x0 + 0.055, y + 0.29, z0 + 0.04), (x1 - 0.055, y + 0.47, z1 - 0.04), 'sheet', r=0.055, segments=5)
    colliders.append(mattress)
    for o in list(OBJECTS):
        if o.name.startswith(('rail', 'footboard')):
            colliders.append(o)
    # a pillow that keeps the hollow of a head
    px, pz = x1 - 0.30, 2.66

    def pill(u, v, side):
        a, b = 2 * u - 1, 2 * v - 1
        full = max(0.0, (1 - abs(a) ** 4)) ** 0.5 * max(0.0, (1 - abs(b) ** 4)) ** 0.5
        hollow = 0.55 * math.exp(-((a - 0.05) ** 2 * 5 + (b + 0.1) ** 2 * 7))
        h = 0.085 * full * (1 - (hollow if side > 0 else 0)) + 0.005 * noise2(u, v, 7, 9) * full
        pinch = 1 - 0.07 * (1 - full)
        return (px + a * 0.2 * (1 - 0.06 * b * b), y + 0.515 + (h if side > 0 else -h * 0.35), pz + b * 0.33 * pinch * (1 - 0.05 * a * a))
    grid('pillow_top', 36, 40, lambda u, v: pill(u, v, 1), 'cotton', (0.5, 0.7), away=(px, y + 0.515, pz))
    grid('pillow_under', 36, 40, lambda u, v: pill(1 - u, v, -1), 'cotton', (0.5, 0.7), away=(px, y + 0.515, pz))
    # the duvet: thrown back from the head end, hanging over the side that faces the room
    nu, nv = 78, 70
    bx0, bx1, bz0, bz1 = x0 + 0.075, x1 - 0.58, z0 - 0.30, z1 + 0.02

    def duvet(u, v):
        x = bx0 + (bx1 - bx0) * u
        z = bz0 + (bz1 - bz0) * v
        lift = 0.025 * noise2(x, z, 1, 6) + 0.05 * max(0.0, noise2(x, z, 2, 3))
        fold = 0.20 * max(0.0, (u - 0.80) / 0.20)  # the top edge turned back
        return (x - fold * 0.9, y + 0.60 + abs(lift) + fold * 0.5, z + 0.03 * noise2(x, z, 5, 4))
    sheet = grid('duvet', nu, nv, duvet, 'wool', (bx1 - bx0, bz1 - bz0), away=((bx0 + bx1) / 2, y - 3.0, (bz0 + bz1) / 2))
    cloth(sheet, colliders + [OBJECTS[[o.name for o in OBJECTS].index('floor')]], frames=40, stiff=6.0, bending=0.9)
    low = min(v.co.z for v in sheet.data.vertices)
    wide = max(v.co.y for v in sheet.data.vertices) - min(v.co.y for v in sheet.data.vertices)
    print('duvet lies from', round(low - y, 2), 'over', round(wide, 2), flush=True)
    if low < y - 0.02 or wide > 1.7:
        raise RuntimeError('the duvet did not come to rest')
    thicken(sheet, 0.009, offset=1.0, sub=1)
    # reading lamp on the headboard
    box('lampbase', (x1 - 0.09, y + 1.02, z0 + 0.14), (x1 - 0.064, y + 1.09, z0 + 0.3), 'enamel', r=0.008)
    tube('lamparm', [(x1 - 0.08, y + 1.055, z0 + 0.22), (x1 - 0.17, y + 1.10, z0 + 0.22), (x1 - 0.21, y + 1.075, z0 + 0.22)], 0.008, 'steel', bend=0.04)
    lathe('lampshade', (x1 - 0.23, y + 1.04, z0 + 0.22), [(0.062, 0.0), (0.038, 0.062), (0.014, 0.075), (0.0, 0.076)], 'green', sides=28)
    lathe('bulb', (x1 - 0.23, y + 1.035, z0 + 0.22), [(0.0, 0.0), (0.02, 0.008), (0.022, 0.022), (0.0, 0.036)], 'bulb', sides=18)


# ------------------------------------------------------------------------------------------------ furniture
def wardrobe():
    """At (26.35, 5.4): 1.0 along z, 0.88 deep, front towards -x, 2 m; one door ajar."""
    x0, x1, z0, z1 = 25.93, 26.80, 4.90, 5.90
    box('wback', (x1 - 0.02, Y0, z0), (x1, Y0 + 2.0, z1), 'oak', r=0.004)
    box('wside', (x0 + 0.03, Y0, z0), (x1, Y0 + 2.0, z0 + 0.024), 'oak', r=0.006)
    box('wside', (x0 + 0.03, Y0, z1 - 0.024), (x1, Y0 + 2.0, z1), 'oak', r=0.006)
    box('wtop', (x0, Y0 + 2.0, z0 - 0.015), (x1, Y0 + 2.04, z1 + 0.01), 'oak', r=0.01)
    box('wplinth', (x0 + 0.05, Y0, z0 + 0.02), (x1, Y0 + 0.08, z1 - 0.02), 'foot', r=0.004)
    box('wfloor', (x0 + 0.03, Y0 + 0.08, z0 + 0.02), (x1, Y0 + 0.10, z1 - 0.02), 'pine', r=0.004)
    box('wshelf', (x0 + 0.05, Y0 + 1.72, z0 + 0.02), (x1, Y0 + 1.74, z1 - 0.02), 'pine', r=0.004)
    tube('wrail', [(26.38, Y0 + 1.66, z0 + 0.03), (26.38, Y0 + 1.66, z1 - 0.03)], 0.011, 'steel')
    mid = (z0 + z1) / 2
    for hinge, sign, angle, name in ((z0 + 0.012, 1, 0.0, 'door_shut'), (z1 - 0.012, -1, 0.62, 'door_ajar')):
        before = len(OBJECTS)
        a, b = sorted((hinge, mid - sign * 0.003))
        box(name, (x0, Y0 + 0.09, a), (x0 + 0.022, Y0 + 1.99, b), 'oak', r=0.006)
        for yy in (Y0 + 0.2, Y0 + 1.1):  # raised panels
            box(name, (x0 - 0.008, yy, a + 0.07), (x0, yy + 0.75, b - 0.07), 'oak', r=0.008)
        hz = mid - sign * 0.05
        tube(name, [(x0 - 0.01, Y0 + 1.05, hz), (x0 - 0.04, Y0 + 1.06, hz), (x0 - 0.04, Y0 + 1.17, hz), (x0 - 0.01, Y0 + 1.18, hz)], 0.007, 'brass', bend=0.015)
        if angle:
            turn = Matrix.Translation(g((x0, 0, hinge))) @ Matrix.Rotation(-angle * sign, 4, 'Z') @ Matrix.Translation(-g((x0, 0, hinge)))
            for o in OBJECTS[before:]:
                o.data.transform(turn)
    for k, (zz, mat) in enumerate(((5.62, 'navy'), (5.74, 'orange'), (5.50, 'linen'))):
        hanger(26.38, Y0 + 1.66, zz, mat, seed=k + 3)
    for k, yy in enumerate((0, 0.06, 0.115)):
        box('folded', (26.1, Y0 + 1.74 + yy, 5.05 + 0.01 * k), (26.6, Y0 + 1.79 + yy, 5.45 - 0.008 * k), 'linen' if k != 1 else 'navy', r=0.022, segments=4)


def hanger(x, y, z, mat, seed=1, long=0.72, across='x'):
    """A shirt on a hanger; its shoulders run along `across`."""
    def put(u, v, d):
        return (x + u, y + v, z + d) if across == 'x' else (x + d, y + v, z + u)
    tube('hook', [put(0, 0, 0), put(0, -0.05, 0), put(0.02, -0.065, 0)], 0.0035, 'steel', sides=8)
    tube('bar', [put(-0.2, -0.11, 0), put(0, -0.06, 0), put(0.2, -0.11, 0)], 0.008, 'pine', sides=10, bend=0.05)

    def shirt(u, v, side):
        wide = 0.215 - 0.05 * min(1.0, v * 3) + 0.035 * v
        a = (2 * u - 1) * wide
        fold = 0.014 * math.sin(u * 17 + seed + 2 * v) * v + 0.006 * noise2(u, v, seed, 7)
        top = -0.085 - 0.06 * abs(2 * u - 1) ** 1.6
        return put(a, top - long * v - 0.008 * noise2(u, 0.0, seed, 5) * v, side * (0.022 * (1 - abs(2 * u - 1) ** 6) * (1 - 0.6 * v) + 0.003) + fold)
    for side in (1, -1):
        grid('shirt', 22, 26, lambda u, v, side=side: shirt(u if side > 0 else 1 - u, v, side), mat, (0.45, long), away=put(0, -0.45, 0))
    for s in (-1, 1):  # sleeves hang along the sides
        def sleeve(u, v, s=s):
            a = u * 2 * math.pi
            r = 0.04 - 0.012 * v
            return put(s * (0.19 + 0.045 * v) + r * math.cos(a) * 0.7, -0.14 - 0.56 * v + r * math.sin(a) * 0.25 * (1 - v), r * math.sin(a) * 0.55 + 0.006 * noise2(u, v, seed + s, 6))
        grid('sleeve', 14, 18, sleeve, mat, (0.25, 0.56), away=put(s * 0.212, -0.42, 0))


def shelf():
    """Open shelf at (26.45, 0.6): 1.2 along z, 0.7 deep, 1 m high, folded linen on it."""
    x0, x1, z0, z1 = 26.12, 26.80, 0.0, 1.2
    for zz in (z0, z1 - 0.03):
        box('send', (x0, Y0, zz), (x1, Y0 + 1.0, zz + 0.03), 'pine', r=0.008)
    box('sback', (x1 - 0.015, Y0, z0 + 0.03), (x1, Y0 + 1.0, z1 - 0.03), 'pine', r=0.003)
    for yy in (0.08, 0.52, 0.97):
        box('sboard', (x0, Y0 + yy, z0 + 0.03), (x1 - 0.015, Y0 + yy + 0.03, z1 - 0.03), 'pine', r=0.007)
    for level, yy in enumerate((0.11, 0.55)):
        z = z0 + 0.09
        while z < z1 - 0.34:
            wide = 0.28 + 0.05 * RNG.random()
            h = 0.0
            for k in range(int(2 + 3 * RNG.random())):
                t = 0.045 + 0.02 * RNG.random()
                if h + t > 0.36:
                    break
                dx, dz = 0.02 * RNG.random(), 0.02 * (RNG.random() - 0.5)
                box('linen', (x0 + 0.08 + dx, Y0 + yy + h, z + dz), (x1 - 0.07 - dx, Y0 + yy + h + t, z + wide + dz), ('linen', 'sheet', 'navy', 'linen')[int(4 * RNG.random())], r=0.02, segments=4)
                h += t * 0.96
            z += wide + 0.06
    # on top: a pile of books and a red mug
    y = Y0 + 1.0
    for k in range(4):
        w, d, t = 0.15 + 0.03 * RNG.random(), 0.21 + 0.03 * RNG.random(), 0.025 + 0.015 * RNG.random()
        book((26.5, y, 0.95), w, d, t, 0.35 * (RNG.random() - 0.5), ('red', 'navy', 'green', 'tan')[k])
        y += t
    mug((26.4, Y0 + 1.0, 0.42), 'red')


def book(at, w, d, t, turn, mat):
    before = len(OBJECTS)
    x, y, z = at
    box('pages', (x - w / 2 + 0.006, y + 0.004, z - d / 2 + 0.006), (x + w / 2 - 0.004, y + t - 0.004, z + d / 2 - 0.006), 'paper', r=0.002)
    for a, b in ((0.0, 0.004), (t - 0.004, t)):
        box('cover', (x - w / 2, y + a, z - d / 2), (x + w / 2, y + b, z + d / 2), mat, r=0.0015)
    box('spine', (x - w / 2 - 0.003, y, z - d / 2), (x - w / 2 + 0.006, y + t, z + d / 2), mat, r=0.004)
    spin = Matrix.Translation(g(at)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Translation(-g(at))
    for o in OBJECTS[before:]:
        o.data.transform(spin)


def mug(at, mat):
    lathe('mug', at, [(0.0, 0.004), (0.034, 0.0), (0.04, 0.006), (0.042, 0.092), (0.039, 0.096), (0.036, 0.092), (0.034, 0.016), (0.0, 0.014)], mat, sides=36)
    x, y, z = at
    tube('handle', [(x + 0.04, y + 0.078, z), (x + 0.066, y + 0.072, z), (x + 0.068, y + 0.045, z), (x + 0.056, y + 0.026, z), (x + 0.04, y + 0.024, z)], 0.0065, mat, sides=10, bend=0.012)


def seats():
    # stool (24.75, 3.35) with a mug; bench on the wall z+ with the bag, the towel above it
    box('stooltop', (24.59, Y0 + 0.41, 3.19), (24.91, Y0 + 0.45, 3.51), 'oak', r=0.014, segments=3)
    for dx in (-0.12, 0.12):
        for dz in (-0.12, 0.12):
            tube('leg', [(24.75 + dx * 1.15, Y0, 3.35 + dz * 1.15), (24.75 + dx, Y0 + 0.41, 3.35 + dz)], 0.016, 'oak')
    mug((24.72, Y0 + 0.45, 3.3), 'enamel')
    box('benchtop', (23.35, Y0 + 0.41, 5.56), (24.65, Y0 + 0.45, 5.89), 'oak', r=0.012, segments=3)
    for x in (23.42, 24.55):
        box('benchleg', (x, Y0, 5.6), (x + 0.04, Y0 + 0.41, 5.85), 'oak', r=0.008)
    box('benchbrace', (23.46, Y0 + 0.16, 5.70), (24.55, Y0 + 0.20, 5.74), 'oak', r=0.006)

    def duffel(u, v):
        a = u * 2 * math.pi
        k = max(0.0, 1 - (2 * v - 1) ** 6) ** 0.45
        slump = 0.9 if math.cos(a) > 0 else 1.0
        wr = 1 + 0.05 * noise2(u * 6, v * 4, 3, 2)
        return (23.75 + (v - 0.5) * 0.62, Y0 + 0.59 - 0.14 * k * math.cos(a) * slump * wr, 5.72 + 0.15 * k * math.sin(a) * wr)
    grid('duffel', 40, 28, duffel, 'rust', (0.9, 0.62), away=(23.75, Y0 + 0.59, 5.72))
    tube('strap', [(23.6, Y0 + 0.70, 5.72 - 0.06), (23.65, Y0 + 0.80, 5.69), (23.85, Y0 + 0.80, 5.69), (23.9, Y0 + 0.70, 5.66)], 0.011, 'webbing', bend=0.05)
    tube('zip', [(23.47, Y0 + 0.70, 5.72), (24.03, Y0 + 0.70, 5.72)], 0.006, 'webbing', sides=8)
    # towel over a short rail on the wall
    tube('towelrail', [(23.98, Y0 + 1.56, Z1), (23.98, Y0 + 1.56, Z1 - 0.06), (24.42, Y0 + 1.56, Z1 - 0.06), (24.42, Y0 + 1.56, Z1)], 0.008, 'steel', bend=0.012)

    def towel(u, v):
        x = 24.02 + 0.36 * u
        fold = 0.014 * math.sin(u * 12 + 2) * (0.2 + v) + 0.004 * noise2(u, v, 9, 8)
        over = 0.16
        s = v * 0.76
        if s < over:
            return (x, Y0 + 1.57 - (over - s), Z1 - 0.032 + 0.3 * fold)
        return (x, Y0 + 1.57 - (s - over), Z1 - 0.075 - fold)
    o = grid('towel', 30, 46, towel, 'rust', (0.36, 0.76))
    thicken(o, 0.008)


def wet_unit():
    """The wash cell at (22.56, 5.39): 1.4 x 1.1 x 2.34, its door towards -z."""
    x0, x1, z0, z1 = 21.86, 23.26, 4.84, 5.94
    box('wet_side', (x1 - 0.05, Y0, z0), (x1, Y0 + 2.34, z1), 'enamel', r=0.012)
    box('wet_front_a', (x0, Y0, z0), (x0 + 0.32, Y0 + 2.34, z0 + 0.05), 'enamel', r=0.012)
    box('wet_front_b', (x1 - 0.30, Y0, z0), (x1 - 0.05, Y0 + 2.34, z0 + 0.05), 'enamel', r=0.012)
    box('wet_head', (x0 + 0.32, Y0 + 2.04, z0), (x1 - 0.30, Y0 + 2.34, z0 + 0.05), 'enamel', r=0.008)
    box('wet_door', (x0 + 0.335, Y0 + 0.03, z0 + 0.012), (x1 - 0.315, Y0 + 2.02, z0 + 0.04), 'enamel', r=0.008)
    box('wet_top', (x0, Y0 + 2.34, z0), (x1, Y0 + 2.36, z1), 'enamel', r=0.006)
    for k in range(6):  # vent in the door
        box('louvre', (22.36, Y0 + 0.22 + k * 0.035, z0 + 0.004), (22.74, Y0 + 0.238 + k * 0.035, z0 + 0.016), 'frame', r=0.004)
    tube('wethandle', [(22.86, Y0 + 1.04, z0 + 0.012), (22.86, Y0 + 1.05, z0 - 0.035), (22.76, Y0 + 1.05, z0 - 0.035)], 0.009, 'steel', bend=0.014)
    lathe('rose', (22.86, Y0 + 1.04, z0 + 0.014), [(0.0, -0.008), (0.026, -0.008), (0.028, 0.0)], 'steel', sides=24, axis='z')


def floor_things():
    # the rug between door and bed
    box('rug', (23.15, Y0, 2.3), (24.85, Y0 + 0.012, 3.5), 'rug_edge', r=0.005)
    o = grid('rugfield', 60, 44, lambda u, v: (23.24 + 1.52 * u, Y0 + 0.0135 + 0.001 * noise2(u, v, 2, 22), 2.39 + 1.02 * v), 'rug', (1.52, 1.02), away=(24.0, Y0 - 3.0, 2.9))
    del o
    for x, z, turn, mat in ((25.0, 1.9, 0.12, 'leather'), (24.98, 2.04, -0.08, 'leather'), (23.62, 5.7, 3.14 + 0.1, 'boot'), (23.82, 5.7, 3.14 - 0.15, 'boot'), (24.14, 5.71, 3.3, 'boot')):
        shoe((x, Y0, z), turn, mat, high=mat == 'boot')
    crate((26.55, Y0, 1.5))
    # the laptop on the bed cover
    at = (25.38, Y0 + 0.585, 2.66)
    before = len(OBJECTS)
    box('lapbase', (at[0] - 0.12, at[1], at[2] - 0.17), (at[0] + 0.12, at[1] + 0.018, at[2] + 0.17), 'graphite', r=0.006)
    box('keys', (at[0] - 0.08, at[1] + 0.018, at[2] - 0.15), (at[0] + 0.04, at[1] + 0.02, at[2] + 0.15), 'webbing', r=0)
    b2 = len(OBJECTS)
    box('lapscreen', (at[0] - 0.135, at[1] + 0.018, at[2] - 0.17), (at[0] - 0.121, at[1] + 0.245, at[2] + 0.17), 'graphite', r=0.004)
    box('picture', (at[0] - 0.1205, at[1] + 0.03, at[2] - 0.155), (at[0] - 0.1195, at[1] + 0.233, at[2] + 0.155), 'screen', r=0)
    tip = Matrix.Translation(g((at[0] - 0.12, at[1] + 0.018, at[2]))) @ Matrix.Rotation(-0.22, 4, 'Y') @ Matrix.Translation(-g((at[0] - 0.12, at[1] + 0.018, at[2])))
    for o in OBJECTS[b2:]:
        o.data.transform(tip)
    spin = Matrix.Translation(g(at)) @ Matrix.Rotation(0.3, 4, 'Z') @ Matrix.Translation(-g(at))
    for o in OBJECTS[before:]:
        o.data.transform(spin)


def shoe(at, turn, mat, high=False):
    before = len(OBJECTS)
    x, y, z = at

    def upper(u, v):
        a = u * 2 * math.pi
        t = v  # heel 0 .. toe 1
        half = 0.048 + 0.008 * math.sin(t * math.pi) - 0.012 * t ** 6
        tall = (0.085 if not high else 0.10) - 0.045 * max(0.0, t - 0.45)
        end = max(0.0, 1 - (2 * t - 1) ** 8) ** 0.35
        return (x + half * math.cos(a) * end, y + 0.02 + tall * 0.5 + tall * 0.5 * math.sin(a) * end, z - 0.135 + 0.27 * t)
    grid('shoe', 26, 24, upper, mat, (0.3, 0.27), away=(x, y + 0.05, z))
    box('sole', (x - 0.055, y, z - 0.14), (x + 0.055, y + 0.028, z + 0.14), 'rubber', r=0.012, segments=3)
    if high:
        lathe('shaft', (x, y + 0.08, z - 0.07), [(0.052, 0.0), (0.055, 0.08), (0.058, 0.13), (0.052, 0.135), (0.048, 0.08)], mat, sides=24)
    spin = Matrix.Translation(g(at)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Translation(-g(at))
    for o in OBJECTS[before:]:
        o.data.transform(spin)


def crate(at):
    x, y, z = at
    for yy in (0.02, 0.11, 0.2):
        for a, b in (((-0.18, -0.27), (0.18, -0.255)), ((-0.18, 0.255), (0.18, 0.27)), ((-0.18, -0.255), (-0.165, 0.255)), ((0.165, -0.255), (0.18, 0.255))):
            box('crate', (x + a[0], y + yy, z + a[1]), (x + b[0], y + yy + 0.065, z + b[1]), 'plastic', r=0.005)
    for ix in (-0.08, 0.08):
        for iz in (-0.15, 0.0, 0.15):
            lathe('bottle', (x + ix, y + 0.01, z + iz), [(0.0, 0.0), (0.036, 0.0), (0.038, 0.02), (0.038, 0.2), (0.03, 0.235), (0.014, 0.255), (0.013, 0.285), (0.016, 0.29), (0.016, 0.3), (0.0, 0.302)], 'bottle', sides=24)


def fittings():
    top = Y0 + H
    # ceiling lamp housing around the tube that the game lights, at (24.3, 2.9)
    for a, b in (((-0.15, -0.73), (-0.12, 0.73)), ((0.12, -0.73), (0.15, 0.73)), ((-0.12, -0.73), (0.12, -0.70)), ((-0.12, 0.70), (0.12, 0.73))):
        box('lampframe', (24.3 + a[0], top - 0.055, 2.9 + a[1]), (24.3 + b[0], top, 2.9 + b[1]), 'enamel', r=0.008)
    for x, z, name in ((24.3, 0.9, 'vent'), (23.0, 4.0, 'detector')):
        if name == 'vent':
            box('ventframe', (x - 0.23, top - 0.022, z - 0.23), (x + 0.23, top, z + 0.23), 'enamel', r=0.008)
            for k in range(8):
                box('slot', (x - 0.19, top - 0.03, z - 0.19 + k * 0.05), (x + 0.19, top - 0.02, z - 0.165 + k * 0.05), 'frame', r=0.003)
        else:
            lathe('detector', (x, top - 0.055, z), [(0.0, 0.0), (0.03, 0.004), (0.048, 0.022), (0.06, 0.04), (0.06, 0.055)], 'enamel', sides=36)
    # coat rail by the door (24.95, on the wall z-) with two shirts
    tube('coatrail', [(24.5, Y0 + 1.8, Z0 + 0.09), (25.4, Y0 + 1.8, Z0 + 0.09)], 0.012, 'steel')
    for x in (24.5, 25.4):
        tube('bracket', [(x, Y0 + 1.8, Z0), (x, Y0 + 1.8, Z0 + 0.09)], 0.009, 'steel')
    for k, (x, mat) in enumerate(((24.72, 'orange'), (25.14, 'navy'))):
        hanger(x, Y0 + 1.8, Z0 + 0.09, mat, seed=k + 8, long=0.78)
    # switch and sockets by the door, a conduit up to the ceiling
    box('switch', (X0, Y0 + 1.12, 1.78), (X0 + 0.015, Y0 + 1.24, 1.88), 'enamel', r=0.006)
    box('rocker', (X0 + 0.012, Y0 + 1.15, 1.81), (X0 + 0.024, Y0 + 1.21, 1.85), 'graphite', r=0.004)
    tube('conduit', [(X0 + 0.01, Y0 + 1.24, 1.83), (X0 + 0.01, Y0 + H - 0.05, 1.83)], 0.009, 'frame')
    for x in (25.0, 26.3):
        box('socket', (x, Y0 + 0.28, Z0), (x + 0.11, Y0 + 0.38, Z0 + 0.014), 'enamel', r=0.006)
    # a pin board with papers over the shelf, a small mirror by the wash cell
    box('board', (X1 - 0.018, Y0 + 1.25, 0.2), (X1, Y0 + 1.85, 1.05), 'tan', r=0.006)
    for k in range(6):
        z, y = 0.27 + 0.12 * k + 0.02 * RNG.random(), Y0 + 1.36 + 0.24 * RNG.random()
        box('note', (X1 - 0.022, y, z), (X1 - 0.018, y + 0.14 + 0.05 * RNG.random(), z + 0.1 + 0.04 * RNG.random()), 'paper', r=0)
    box('mirrorframe', (23.26, Y0 + 1.15, 5.15), (23.29, Y0 + 1.8, 5.65), 'frame', r=0.008)
    box('mirror', (23.29, Y0 + 1.18, 5.18), (23.292, Y0 + 1.77, 5.62), 'mirror', r=0)


shell()
window()
bed()
wardrobe()
shelf()
seats()
wet_unit()
floor_things()
fittings()

# ------------------------------------------------------------------------------------------------ one object, two UV sets
for o in OBJECTS:
    for m in list(o.modifiers):
        o.modifiers.remove(m)
    if not o.get('uv_done'):
        me = o.data
        layer = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
        tile = me.materials[0]['tile']
        grain = me.materials[0].get('grain', False)
        ext = [max(v.co[i] for v in me.vertices) - min(v.co[i] for v in me.vertices) for i in range(3)]
        long_axis = int(np.argmax(ext))
        for p in me.polygons:
            n = p.normal
            axis = max(range(3), key=lambda i: abs(n[i]))
            u, v = [i for i in range(3) if i != axis]
            if grain and v == long_axis:  # wood runs along the longer side of a board
                u, v = v, u
            for li in p.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                layer.data[li].uv = (co[u] / tile, co[v] / tile)
bpy.ops.object.select_all(action='DESELECT')
for o in OBJECTS:
    o.select_set(True)
    o.data.uv_layers[0].name = 'UVMap'
bpy.context.view_layer.objects.active = OBJECTS[0]
bpy.ops.object.join()
cabin = bpy.context.view_layer.objects.active
cabin.name = 'cabin'
for c in [o for o in bpy.data.objects if o.type == 'MESH' and o != cabin]:
    bpy.data.objects.remove(c)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.quads_convert_to_tris(quad_method='BEAUTY', ngon_method='BEAUTY')
bpy.ops.object.mode_set(mode='OBJECT')
print('cabin', len(cabin.data.polygons), 'triangles', len(cabin.data.materials), 'materials', flush=True)
unwrap_all(cabin, SIZE)

# ------------------------------------------------------------------------------------------------ light
scene = bpy.context.scene
world = bpy.data.worlds.new('night')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.004, 0.007, 0.014, 1)
scene.world = world


def area(name, at, aim, w, h, power, colour):
    d = bpy.data.lights.new(name, 'AREA')
    d.shape, d.size, d.size_y, d.energy, d.color = 'RECTANGLE', w, h, power, colour
    o = bpy.data.objects.new(name, d)
    o.location = g(at)
    o.rotation_euler = (g(aim) - g(at)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    scene.collection.objects.link(o)
    return o


ceiling_lamp = area('ceiling', (24.3, Y0 + H - 0.065, 2.9), (24.3, Y0, 2.9), 0.22, 1.36, 46.0, (1.0, 0.88, 0.72))
fill_lamp = area('ceiling_up', (24.3, Y0 + H - 0.12, 2.9), (24.3, Y0 + H, 2.9), 0.3, 1.3, 1.4, (1.0, 0.9, 0.76))
bed_lamp = bpy.data.lights.new('reading', 'POINT')
bed_lamp.energy, bed_lamp.color, bed_lamp.shadow_soft_size = 10.0, (1.0, 0.66, 0.36), 0.025
bed_obj = bpy.data.objects.new('reading', bed_lamp)
bed_obj.location = g((26.57, Y0 + 1.015, 2.42))
scene.collection.objects.link(bed_obj)
moon = area('moon', (X1 + 0.012, Y0 + 1.55, 3.95), (25.4, Y0 + 0.2, 3.3), 0.66, 0.66, 5.0, (0.36, 0.52, 1.0))
corridor = area('corridor', (X0 - 0.02, Y0 + 1.9, 2.6), (24.0, Y0 + 0.6, 2.8), 0.9, 0.3, 1.2, (0.9, 0.95, 1.0))

report = bake_two(cabin, scene, SIZE, SAMPLES, OUT, MASTER, lit=[ceiling_lamp, fill_lamp, bed_obj], dark_only=[corridor], both=[moon], mats=MATS)


# ------------------------------------------------------------------------------------------------ previews
def shot(name, eye, look, fov=68):
    cam = bpy.data.cameras.new(name)
    cam.sensor_fit, cam.angle = 'VERTICAL', math.radians(fov)
    o = bpy.data.objects.new(name, cam)
    scene.collection.objects.link(o)
    o.location = g(eye)
    o.rotation_euler = (g(look) - g(eye)).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = o
    scene.render.filepath = os.path.join(MASTER, 'previews', name + '.png')
    scene.render.resolution_x, scene.render.resolution_y = PREVIEW, int(PREVIEW * 16 / 9)
    bpy.ops.render.render(write_still=True)


if PREVIEW:
    for light in (ceiling_lamp, fill_lamp, bed_obj, moon):
        light.hide_render = False
    corridor.hide_render = True
    scene.cycles.samples = max(48, SAMPLES // 3)
    scene.cycles.use_denoising = True
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = 0.35
    shot('from_door', (22.15, Y0 + 1.62, 2.55), (25.6, Y0 + 0.75, 3.0))
    shot('from_window', (26.0, Y0 + 1.62, 4.35), (22.9, Y0 + 0.8, 1.6))
    shot('bed', (24.3, Y0 + 1.5, 1.35), (26.0, Y0 + 0.62, 3.0), fov=62)
    shot('wardrobe', (23.0, Y0 + 1.62, 2.2), (25.4, Y0 + 0.9, 5.4), fov=70)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(MASTER, 'cabin.blend'), compress=True)

# ------------------------------------------------------------------------------------------------ for the game
for o in [o for o in bpy.data.objects if o != cabin]:
    bpy.data.objects.remove(o)
for m in cabin.data.materials:  # the light pictures of the bake are not a part of the model
    for n in [n for n in m.node_tree.nodes if n.name == 'bake target']:
        m.node_tree.nodes.remove(n)
cabin.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'cabin.glb'), export_format='GLB', use_selection=True, export_image_format='WEBP',
                          export_image_quality=82, export_apply=True, export_vertex_color='NONE', export_extras=True, export_yup=True)
quantize(os.path.join(OUT, 'cabin.glb'))
report.update({'triangles': len(cabin.data.polygons), 'vertices': len(cabin.data.vertices), 'materials': len(cabin.data.materials),
               'glb_bytes': os.path.getsize(os.path.join(OUT, 'cabin.glb')), 'seconds': round(time.time() - T0), 'room': SPEC['id']})
json.dump(report, open(os.path.join(OUT, 'cabin_report.json'), 'w'), indent=1)
print(json.dumps(report), flush=True)
