"""Industrial detail for the platform of OUTBREAK, fitted to the real model by Blender.

    python -I structure.py <public/assets3d> <keep_clear.json> <out folder> <master folder> [<preview folder>]

The platform (platform_main.glb with everything placed on it) is read, and rays against it decide where things can
go: pipe runs with flanges, bolts, hangers and valves and cable trays under the decks, base plates, bolts and gussets
at the columns, junction boxes with conduits on walls, drain gratings, cages around the lamps. Nothing is put where
it would run through the model, block a ladder, a door or a spot of the game, or hang lower than a head on a walkway.

    out/structure.glb              for the game: few sides, merged by part of the platform
    master/structure_master.glb    round, bevelled: kept for later, with structure_master.blend
    preview/*.png                  the platform before and after, rendered by Blender

A plausible arrangement for fiction, ILLUSTRATIVE (Class C): no engineering design, no standard, no rating.
"""
import json
import math
import os
import sys

import bpy  # first: it brings bmesh and mathutils
import bmesh
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from glbq import quantize  # noqa: E402

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
assets, keep_file, out, master = ARGS[:4]
previews = ARGS[4] if len(ARGS) > 4 else None
CLEAR = json.load(open(keep_file))
KEEP = CLEAR['places']
LAYOUT = json.load(open(os.path.join(assets, 'offshore/platform_layout.json')))
DECKS = (0.0, 7.0)  # floors that have a deck above them


def G(x, y, z):
    """A place of the game (x along, y up, z across) in Blender."""
    return Vector((x, -z, y))


# ------------------------------------------------------------------ the platform as it is
def read_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    def load(path):
        have = set(bpy.context.scene.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(assets, path))
        return [o for o in bpy.context.scene.objects if o not in have and o.type == 'MESH']

    main = load('offshore/platform_main.glb')
    placed = []
    for model, places in (('offshore/platform_kit.glb', 'offshore/platform_details.json'), ('models/detail_kit.glb', 'offshore/platform_fittings.json'), ('offshore/offshore_kit.glb', 'offshore/platform_shared.json')):
        parts = load(model)
        data = json.load(open(os.path.join(assets, places)))['kits']
        bpy.context.view_layer.update()
        for o in parts:
            kit = o.name.split('__')[0]
            for x, y, z, qx, qy, qz, qw, s in data.get(kit, {}).get('instances', []):
                if s <= 0:
                    continue
                turn = Quaternion((qw, qx, -qz, qy))
                at = Matrix.LocRotScale(G(x, y, z), turn, Vector((s, s, s)))
                copy = o.copy()
                copy.matrix_world = at @ o.matrix_world
                bpy.context.scene.collection.objects.link(copy)
                placed.append(copy)
        for o in parts:
            bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    return main + placed


def tree(objects):
    verts, tris = [], []
    for o in objects:
        o.data.calc_loop_triangles()
        base = len(verts)
        verts += [o.matrix_world @ v.co for v in o.data.vertices]
        tris += [[base + i for i in t.vertices] for t in o.data.loop_triangles]
    for thing in CLEAR['things']:
        base, p = len(verts), thing['pos']
        verts += [G(*p[i:i + 3]) for i in range(0, len(p), 3)]
        tris += [[base + i for i in thing['index'][k:k + 3]] for k in range(0, len(thing['index']), 3)]
    return BVHTree.FromPolygons(verts, tris)


def forbidden(x, y, z, r=0.0):
    def inside(k):
        if k['kind'] == 'room':
            return all(a - r - 0.15 <= v <= b + r + 0.15 for v, a, b in zip((x, y, z), k['min'], k['max']))
        return k['y'][0] - r <= y <= k['y'][1] + r and math.hypot(x - k['x'], z - k['z']) < k['r'] + r

    return any(inside(k) for k in KEEP)


class Site:
    def __init__(self, bvh):
        self.bvh = bvh

    def free(self, x, y, z, r):
        """Nothing of the platform closer than r, and no place of the game."""
        near = self.bvh.find_nearest(G(x, y, z), r)
        return near[0] is None and not forbidden(x, y, z, r)

    def ray(self, start, way, reach):
        """-> (distance, normal in Blender) of what stands in the way, or None."""
        d = G(*way).normalized()
        hit = self.bvh.ray_cast(G(*start), d, reach)
        return None if hit[0] is None else (hit[3], hit[1])

    def ceiling(self, x, y, z, reach=4.0):
        hit = self.ray((x, y, z), (0, 1, 0), reach)
        return None if hit is None else y + hit[0]


# ------------------------------------------------------------------ parts
PAINT = {  # linear colours and how rough, after the colours of the platform
    'oil': (0.13, 0.055, 0.022), 'gas': (0.50, 0.32, 0.035), 'fire': (0.36, 0.020, 0.012), 'grey': (0.19, 0.21, 0.22), 'white': (0.55, 0.57, 0.56),
    'dark': (0.022, 0.025, 0.028), 'green': (0.035, 0.12, 0.075), 'yellow': (0.62, 0.38, 0.01), 'clad': (0.45, 0.47, 0.49),
}
MATERIALS = {'Site_VC': (0.05, 0.55), 'Chrome': (0.9, 0.32), 'Rubber': (0.0, 0.85)}  # metalness, roughness


class Build:
    """Collects triangles by (chunk of the platform, material); one mesh each in the end."""

    def __init__(self, level):
        self.m, self.lean = level == 'master', level == 'mobile'
        self.sides = 28 if self.m else 5 if self.lean else 8
        self.chunks = {}

    def add(self, verts, faces, colour, material='Site_VC', smooth=True):
        c = sum(verts, Vector()) / len(verts)
        key = (('low' if c.z < 6.6 else 'high'), ('west' if c.x < -8 else 'mid' if c.x < 10 else 'east'), material)
        v, f, col, sm = self.chunks.setdefault(key, ([], [], [], []))
        base = len(v)
        v.extend(verts)
        for face in faces:
            f.append([base + i for i in face])
            col.append(colour)
            sm.append(smooth and len(face) == 4)

    def tube(self, a, b, r, colour, material='Site_VC', sides=None, caps=True):
        a, b = G(*a), G(*b)
        d = (b - a).normalized()
        u = d.orthogonal().normalized()
        w = d.cross(u)
        n = sides or self.sides
        if self.lean:
            n, caps = min(n, 5), False
        ring = [u * math.cos(2 * math.pi * k / n) * r + w * math.sin(2 * math.pi * k / n) * r for k in range(n)]
        verts = [a + q for q in ring] + [b + q for q in ring]
        faces = [[k, (k + 1) % n, n + (k + 1) % n, n + k] for k in range(n)]
        if caps:
            faces += [list(range(n))[::-1], list(range(n, 2 * n))]
        self.add(verts, faces, colour, material)

    def box(self, c, size, colour, material='Site_VC'):
        x, y, z = c
        dx, dy, dz = (s / 2 for s in size)
        verts = [G(x + sx * dx, y + sy * dy, z + sz * dz) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
        if self.m:  # the master has bevelled edges
            bm = bmesh.new()
            vs = [bm.verts.new(v) for v in verts]
            for f in faces:
                bm.faces.new([vs[i] for i in f])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(0.008, min(size) * 0.2), segments=2, affect='EDGES', clamp_overlap=True)
            bm.verts.index_update()
            self.add([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], colour, material, smooth=False)
            bm.free()
        else:
            self.add(verts, faces, colour, material, smooth=False)

    def bolt(self, at, way, size=0.022):
        """A hexagon head with its washer, standing on a surface that looks to way."""
        if self.lean:
            return
        x, y, z = at
        wx, wy, wz = way
        tip = (x + wx * size, y + wy * size, z + wz * size)
        if self.m:
            self.tube(at, (x + wx * size * 0.25, y + wy * size * 0.25, z + wz * size * 0.25), size * 1.35, PAINT['grey'], 'Chrome', sides=20)
        self.tube(at, tip, size * 0.85, PAINT['grey'], 'Chrome', sides=6)

    def elbow(self, centre, a, b, bend, r, colour):
        """A quarter bend around centre from direction a to direction b."""
        steps = 10 if self.m else 2 if self.lean else 3
        points = []
        for k in range(steps + 1):
            t = k / steps * math.pi / 2
            points.append(tuple(centre[i] + bend * (a[i] * math.cos(t) + b[i] * math.sin(t)) for i in range(3)))
        for p, q in zip(points, points[1:]):
            self.tube(p, q, r, colour, caps=False)

    def flange(self, at, axis, r, colour):
        """Two flanges face to face with their bolts."""
        a = [1.0 if i == axis else 0.0 for i in range(3)]
        step = lambda d: tuple(at[i] + a[i] * d for i in range(3))
        R = r + max(0.035, r * 0.55)
        for s in (-1, 1):
            self.tube(step(s * 0.004), step(s * 0.04), R, colour, sides=self.sides + 4)
        u, w = [i for i in range(3) if i != axis]
        n = 8 if self.m or r > 0.09 else 4
        for k in range(n):
            t = 2 * math.pi * (k + 0.5) / n
            p = list(at)
            p[u] += math.cos(t) * (R - 0.02)
            p[w] += math.sin(t) * (R - 0.02)
            for s in (-1, 1):
                q = list(p)
                q[axis] += s * 0.04
                self.bolt(tuple(q), tuple(a[i] * s for i in range(3)), 0.016)

    def valve(self, at, axis, r, colour):
        """Body, bonnet, stem and handwheel on a horizontal pipe."""
        x, y, z = at
        a = (1.0, 0, 0) if axis == 0 else (0, 0, 1.0)
        along = lambda d, dy=0.0: (x + a[0] * d, y + dy, z + a[2] * d)
        self.tube(along(-r * 1.6), along(r * 1.6), r * 1.45, colour)
        for s in (-1, 1):
            self.flange(along(s * (r * 1.6 + 0.045)), axis, r, colour)
        self.tube((x, y, z), (x, y - r * 2.2, z), r * 0.8, colour)  # the bonnet hangs down, within reach of no one
        self.tube((x, y - r * 2.2, z), (x, y - r * 2.2 - 0.14, z), 0.018, PAINT['grey'], 'Chrome')
        wheel, R, n = y - r * 2.2 - 0.14, max(0.1, r * 1.7), 24 if self.m else 10
        ring = [(x + math.cos(2 * math.pi * k / n) * R, wheel, z + math.sin(2 * math.pi * k / n) * R) for k in range(n)]
        for k in range(n):
            self.tube(ring[k], ring[(k + 1) % n], 0.014, PAINT['fire'], sides=8 if self.m else 4, caps=False)
        for k in range(0, n, n // 4 or 1):
            self.tube((x, wheel, z), ring[k], 0.009, PAINT['fire'], sides=6 if self.m else 4, caps=False)

    def meshes(self, name):
        made = []
        mats = {}
        for (level, part, material), (v, f, col, sm) in sorted(self.chunks.items()):
            me = bpy.data.meshes.new(f'{name}_{level}_{part}_{material}')
            me.from_pydata(v, [], f)
            me.update()
            paint = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
            values = []
            for face, c in zip(me.polygons, col):
                values += [*c, 1.0] * face.loop_total
                face.use_smooth = sm[face.index]
            paint.data.foreach_set('color', values)
            if material not in mats:
                mat = bpy.data.materials.get(material) or bpy.data.materials.new(material)
                mat.name = material
                mat.use_nodes = True
                nodes = mat.node_tree.nodes
                bsdf = nodes['Principled BSDF']
                bsdf.inputs['Metallic'].default_value, bsdf.inputs['Roughness'].default_value = MATERIALS[material]
                attr = nodes.new('ShaderNodeVertexColor')
                attr.layer_name = 'Color'
                mat.node_tree.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
                mats[material] = mat
            me.materials.append(mats[material])
            o = bpy.data.objects.new(me.name, me)
            bpy.context.scene.collection.objects.link(o)
            made.append(o)
        return made


# ------------------------------------------------------------------ where things go
def stretches(site, fixed, axis, y, span, r, floor, step=0.5, least=3.0):
    """Clear stretches along x (axis 0) or z (axis 2) at height y, under a deck."""
    found, start, u = [], None, span[0]
    while u <= span[1] + 1e-6:
        x, z = (u, fixed) if axis == 0 else (fixed, u)
        roof = site.ceiling(x, y, z, 2.6)
        ok = roof is not None and site.free(x, y, z, r + 0.12) and y > floor + 3.6
        if ok and start is None:
            start = u
        if (not ok or u + step > span[1]) and start is not None:
            end = u if ok else u - step
            if end - start >= least:
                found.append((start + 0.15, end - 0.15))
            start = None
        u += step
    return found


def pipe_run(site, build, fixed, axis, y, lo, hi, r, colour, floor, valve):
    at = (lambda u, h=y: (u, h, fixed)) if axis == 0 else (lambda u, h=y: (fixed, h, u))
    build.tube(at(lo), at(hi), r, colour, caps=False)
    # both ends turn up into the deck above
    for end, out in ((lo, -1), (hi, 1)):
        bend = r * 2.5
        x, _, z = at(end + out * bend)
        roof = site.ceiling(x, y + bend, z, 2.8)
        if roof and site.free(*at(end + out * bend, y + bend * 0.5), r):
            a = [0, -1, 0]
            b = [0, 0, 0]
            b[axis] = out
            build.elbow(at(end, y + bend), a, b, bend, r, colour)
            build.tube(at(end + out * bend, y + bend), at(end + out * bend, roof), r, colour, caps=False)
            build.flange(at(end + out * bend, roof - 0.06), 1, r, colour)
        else:
            build.flange(at(end), axis, r, colour)
    u = lo + 1.7
    while u < hi - 0.6:
        build.flange(at(u), axis, r, colour)
        u += 4.2
    u = lo + 0.7
    while u < hi - 0.3:  # hangers: a rod from the deck and a clamp around the pipe
        x, _, z = at(u)
        roof = site.ceiling(x, y + r + 0.02, z, 2.6)
        if roof:
            build.tube(at(u, y + r), at(u, roof), 0.012, PAINT['dark'], sides=6)
            build.tube(at(u - 0.025), at(u + 0.025), r + 0.012, PAINT['dark'])
            build.box(at(u, roof - 0.012), (0.12, 0.024, 0.12), PAINT['dark'])
            for dx in (-0.038, 0.038):
                build.bolt((x + dx, roof - 0.024, z), (0, -1, 0), 0.012)
        u += 2.4
    if valve and hi - lo > 5.0:
        u = lo + (hi - lo) * 0.55
        x, _, z = at(u)
        if site.free(x, y - r * 4, z, r * 1.8):
            build.valve(at(u), axis, r, colour)


def cable_tray(site, build, fixed, y, lo, hi):
    for side in (-0.2, 0.2):
        build.box(((lo + hi) / 2, y, fixed + side), (hi - lo, 0.07, 0.015), PAINT['clad'])
    u = lo + 0.1
    while u < hi:
        build.box((u, y - 0.025, fixed), (0.035, 0.012, 0.4), PAINT['clad'])
        u += 0.6 if build.m else 0.75
    for k, (dz, r) in enumerate(((-0.12, 0.022), (-0.06, 0.018), (0.01, 0.028), (0.09, 0.015), (0.14, 0.02))):
        build.tube((lo, y - 0.019 + r, fixed + dz), (hi, y - 0.019 + r, fixed + dz), r, PAINT['dark'] if k != 2 else (0.05, 0.012, 0.008), 'Rubber', sides=14 if build.m else 5)
    u = lo + 0.4
    while u < hi:
        roof = site.ceiling(u, y + 0.1, fixed, 2.6)
        if roof:
            for side in (-0.2, 0.2):
                build.tube((u, y, fixed + side), (u, roof, fixed + side), 0.009, PAINT['dark'], sides=5)
        u += 2.6


def overheads(site, build, counts):
    colours = ('oil', 'gas', 'grey', 'fire', 'white', 'green')
    k = 0
    for floor in DECKS:
        # along the platform, three heights so that runs cross over each other
        for row, z in enumerate((-13.4, -11.6, -7.4, -5.0, -0.8, 3.6, 6.4, 10.6, 12.6, 13.8)):
            y = floor + (4.75, 5.15, 5.5)[row % 3]
            r = (0.11, 0.065, 0.045, 0.085)[row % 4]
            for lo, hi in stretches(site, z, 0, y, (-26.2, 26.2), r, floor):
                pipe_run(site, build, z, 0, y, lo, hi, r, PAINT[colours[k % len(colours)]], floor, valve=k % 2 == 0)
                counts['pipe_runs'] += 1
                k += 1
                if r < 0.07:  # a thinner line beside it
                    if stretches(site, z + 0.22, 0, y, (lo, hi), 0.03, floor, least=hi - lo - 1.0):
                        pipe_run(site, build, z + 0.22, 0, y, lo, hi, 0.028, PAINT[colours[(k + 2) % len(colours)]], floor, valve=False)
                        counts['pipe_runs'] += 1
        # across it
        for row, x in enumerate((-22.5, -13.6, -3.0, 2.2, 8.4, 22.4)):
            y = floor + (4.45, 5.75)[row % 2]
            r = (0.075, 0.05)[row % 2]
            for lo, hi in stretches(site, x, 2, y, (-14.0, 14.0), r, floor):
                pipe_run(site, build, x, 2, y, lo, hi, r, PAINT[colours[k % len(colours)]], floor, valve=k % 3 == 0)
                counts['pipe_runs'] += 1
                k += 1
        for z in (-9.8, 1.4, 8.6):
            y = floor + 5.3
            for lo, hi in stretches(site, z, 0, y, (-26.0, 26.0), 0.22, floor):
                cable_tray(site, build, z, y, lo, hi)
                counts['cable_trays'] += 1


def columns(site, build, counts):
    for x0 in (-18.0, -6.0, 6.0, 18.0):
        for z0 in (-9.0, 9.0):
            for floor in (0.0, 7.0, 14.0):
                hits = []
                for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    hit = site.ray((x0 + dx * 2.0, floor + 0.9, z0 + dz * 2.0), (-dx, 0, -dz), 2.0)
                    if hit:
                        hits.append(2.0 - hit[0])
                if len(hits) < 2:
                    continue
                r = min(hits)  # the column itself: anything else near it only makes a ray come back sooner
                if not 0.15 < r < 0.9 or forbidden(x0, floor + 0.3, z0, r):
                    continue
                counts['columns'] += 1
                n = 32 if build.m else 16
                for y, h, grow in ((floor, 0.035, 0.16), (floor + 3.3, 0.07, 0.07)):
                    build.tube((x0, y, z0), (x0, y + h, z0), r + grow, PAINT['grey'], sides=n)
                    bolts = 16 if build.m else 12
                    for k in range(bolts):
                        t = 2 * math.pi * k / bolts
                        build.bolt((x0 + math.cos(t) * (r + grow - 0.045), y + h, z0 + math.sin(t) * (r + grow - 0.045)), (0, 1, 0), 0.026)
                for k in range(8):  # gussets on the base plate
                    t = 2 * math.pi * (k + 0.5) / 8
                    c, s = math.cos(t), math.sin(t)
                    side = Vector((-s, 0, c)) * 0.009
                    tri = [(x0 + c * r, floor + 0.035, z0 + s * r), (x0 + c * (r + 0.11), floor + 0.035, z0 + s * (r + 0.11)), (x0 + c * r, floor + 0.34, z0 + s * r)]
                    verts = [G(p[0] + side.x * f, p[1], p[2] + side.z * f) for f in (-1, 1) for p in tri]
                    build.add(verts, [[0, 1, 2], [5, 4, 3], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]], PAINT['grey'], smooth=False)


def walls(site, build, counts):
    """Junction boxes with their conduits on walls that look to a walkway."""
    for floor in DECKS:
        x = -25.0
        while x < 26:
            z = -13.0
            while z < 13.5:
                for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    h = floor + 2.45
                    hit = site.ray((x, h, z), (dx, 0, dz), 1.7)
                    if not hit or hit[0] < 0.5:
                        continue
                    n = hit[1]
                    facing = abs(n.x * dx - n.y * dz)  # the wall looks back along the ray
                    px, pz = x + dx * hit[0], z + dz * hit[0]
                    if facing < 0.97 or forbidden(px, h, pz, 0.4):
                        continue
                    # flat: the wall goes on beside and above the box
                    side = (-dz, dx)
                    if any((site.ray((x + side[0] * s, h + up, z + side[1] * s), (dx, 0, dz), 2.0) or (9, None))[0] - hit[0] > 0.02 for s in (-0.3, 0.3) for up in (-0.3, 0.3)):
                        continue
                    if not site.free(px - dx * 0.16, h, pz - dz * 0.16, 0.1):
                        continue
                    k = counts['boxes']
                    wide, tall = ((0.46, 0.36), (0.3, 0.42), (0.55, 0.62))[k % 3]
                    colour = PAINT[('grey', 'white', 'yellow', 'grey')[k % 4]]
                    size = (lambda a, b, d: (d if dx else a, b, a if dx else d))
                    face = lambda d, u=0.0, v=0.0: (px - dx * d + side[0] * u, h + v, pz - dz * d + side[1] * u)
                    build.box(face(0.055), size(wide, tall, 0.11), colour)
                    build.box(face(0.118), size(wide - 0.06, tall - 0.06, 0.016), colour)
                    for u in (-1, 1):
                        for v in (-1, 1):
                            build.bolt(face(0.126, u * (wide / 2 - 0.055), v * (tall / 2 - 0.055)), (-dx, 0, -dz), 0.011)
                    build.box(face(0.128, 0, tall * 0.18), size(wide * 0.5, 0.055, 0.004), PAINT['dark'])
                    build.box(face(0.135, wide * 0.3, -tall * 0.05), size(0.025, 0.09, 0.02), PAINT['dark'])
                    top = floor + 5.4
                    for c, u in enumerate((-wide * 0.25, wide * 0.05, wide * 0.3)[: 2 + k % 2]):
                        reach = site.ceiling(*face(0.05, u, tall / 2 + 0.02), 4.0) or top
                        end = min(reach, top)
                        build.tube(face(0.05, u, tall / 2), face(0.05, u, end - h), 0.017, PAINT['clad'], 'Chrome')
                        v = tall / 2 + 0.15
                        while v < end - h - 0.1:
                            build.box(face(0.042, u, v), size(0.06, 0.03, 0.084), PAINT['dark'])
                            v += 0.9
                    counts['boxes'] += 1
                    break
                z += 3.7
            x += 3.7


def drains(site, build, counts):
    for floor in DECKS + (14.0,):
        for z in (-13.9, 13.9):
            x = -24.0
            while x < 25:
                hit = site.ray((x, floor + 0.6, z), (0, -1, 0), 0.8)
                if hit and abs(0.6 - hit[0]) < 0.06 and not forbidden(x, floor + 0.2, z, 0.3) and site.free(x, floor + 0.16, z, 0.13):
                    y = floor + 0.6 - hit[0]
                    build.box((x, y + 0.004, z - 0.11), (1.1, 0.008, 0.02), PAINT['dark'])
                    build.box((x, y + 0.004, z + 0.11), (1.1, 0.008, 0.02), PAINT['dark'])
                    for k in range(14):
                        build.box((x - 0.52 + k * 0.08, y + 0.005, z), (0.022, 0.008, 0.2), PAINT['grey'], 'Chrome')
                    counts['drains'] += 1
                x += 4.3


def lamp_cages(site, build, counts):
    for x, y, z in LAYOUT['lowLamps'] + LAYOUT['highLamps']:
        if forbidden(x, y, z, 0.2):
            continue
        roof = site.ceiling(x, y + 0.2, z, 2.0)
        for dz in (-0.19, 0.19):
            build.box((x, y + 0.085, z + dz), (1.3, 0.03, 0.035), PAINT['dark'])
        for k in range(5):
            u = x - 0.6 + k * 0.3
            path = [(u, y + 0.085, z - 0.19), (u, y - 0.075, z - 0.13), (u, y - 0.095, z), (u, y - 0.075, z + 0.13), (u, y + 0.085, z + 0.19)]
            for p, q in zip(path, path[1:]):
                build.tube(p, q, 0.007, PAINT['dark'], sides=10 if build.m else 3, caps=False)
        if roof:
            for dx in (-0.45, 0.45):
                build.tube((x + dx, y + 0.09, z), (x + dx, roof, z), 0.012, PAINT['dark'], sides=6)
        counts['lamp_cages'] += 1


def make(site, level):
    build, counts = Build(level), dict(pipe_runs=0, cable_trays=0, columns=0, boxes=0, drains=0, lamp_cages=0)
    overheads(site, build, counts)
    columns(site, build, counts)
    walls(site, build, counts)
    if not build.lean:
        drains(site, build, counts)
        lamp_cages(site, build, counts)
    return build, counts


def export(objects, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_texcoords=False, export_normals=True,
                              export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_animations=False)


def triangles(objects):
    total = 0
    for o in objects:
        o.data.calc_loop_triangles()
        total += len(o.data.loop_triangles)
    return total


VIEWS = {  # from, to, lens in mm
    'lower_deck': ((-1.0, 1.8, -3.0), (-12.0, 4.0, 4.0), 20),
    'main_deck': ((-2.0, 8.8, -4.0), (-13.0, 11.0, 5.0), 20),
    'column_and_pipes': ((-9.6, 1.5, 5.6), (-6.0, 2.0, 9.0), 26),
    'pipework_close': ((-16.0, 3.4, -2.0), (-20.0, 5.2, -7.5), 30),
    'from_outside': ((-40.0, 8.0, -36.0), (-4.0, 4.0, 0.0), 38),
}


def photograph(folder, extra):
    """The platform without and with the new parts, under the same lamps."""
    os.makedirs(folder, exist_ok=True)
    scene = bpy.context.scene
    world = bpy.data.worlds.new('night')
    world.use_nodes = True
    back = world.node_tree.nodes['Background']
    back.inputs['Color'].default_value, back.inputs['Strength'].default_value = (0.05, 0.08, 0.14, 1), 1.0
    scene.world = world
    sun = bpy.data.lights.new('moon', 'SUN')
    sun.energy, sun.angle, sun.color = 1.2, 0.02, (0.7, 0.8, 1.0)
    o = bpy.data.objects.new('moon', sun)
    o.rotation_euler = (0.85, 0.25, 0.6)
    scene.collection.objects.link(o)
    for x, y, z in LAYOUT['lowLamps'] + LAYOUT['highLamps']:
        lamp = bpy.data.lights.new('lamp', 'AREA')
        lamp.energy, lamp.size, lamp.color = 110, 1.1, (1.0, 0.86, 0.66)
        o = bpy.data.objects.new('lamp', lamp)
        o.location = G(x, y - 0.13, z)
        scene.collection.objects.link(o)
    cam = bpy.data.cameras.new('cam')
    eye = bpy.data.objects.new('cam', cam)
    scene.collection.objects.link(eye)
    scene.camera = eye
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.seed, scene.cycles.use_denoising = int(os.environ.get('SAMPLES', 48)), 1, True
    scene.render.resolution_x, scene.render.resolution_y = 1280, 800
    scene.render.resolution_percentage = int(os.environ.get('SCALE', 100))
    scene.view_settings.exposure = 0.35
    for name, (frm, to, lens) in VIEWS.items():
        eye.location = G(*frm)
        eye.rotation_euler = (G(*to) - G(*frm)).to_track_quat('-Z', 'Y').to_euler()
        cam.lens = lens
        for label, hidden in (('before', True), ('after', False)):
            for part in extra:
                part.hide_render = hidden
            scene.render.filepath = os.path.join(folder, f'{name}__{label}.png')
            bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(out, exist_ok=True)
    os.makedirs(master, exist_ok=True)
    platform = read_scene()
    site = Site(tree(platform))
    report = {'keep_clear': len(KEEP), 'platform_triangles': triangles(platform)}
    for label, path in (('high', os.path.join(out, 'structure.glb')), ('mobile', os.path.join(out, 'structure_mobile.glb')), ('master', os.path.join(master, 'structure_master.glb'))):
        build, counts = make(site, label)
        parts = build.meshes('rl')
        report[label] = {'placed': counts, 'triangles': triangles(parts), 'meshes': len(parts)}
        export(parts, path)
        if label != 'master':
            quantize(path)
        report[label]['bytes'] = os.path.getsize(path)
        have = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        again = [o for o in bpy.data.objects if o not in have and o.type == 'MESH']
        report[label]['reimported_triangles'] = triangles(again)
        if len(again) != len(parts) or triangles(again) != triangles(parts):
            raise RuntimeError(f'{label}: the file does not read back')
        for o in again:
            bpy.data.objects.remove(o)
        if label == 'master':
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(master, 'structure_master.blend'), compress=True)
            if previews:
                photograph(previews, parts)
        for o in parts:
            bpy.data.objects.remove(o)
        for me in [m for m in bpy.data.meshes if not m.users]:
            bpy.data.meshes.remove(me)
    json.dump(report, open(os.path.join(out, 'structure_report.json'), 'w'), indent=1)
    print(json.dumps(report, indent=1))


main()
