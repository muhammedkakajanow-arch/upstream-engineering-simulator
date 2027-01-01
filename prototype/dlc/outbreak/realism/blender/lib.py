"""Shared modelling for the Blender scripts of the realism edition. Places are those of the game (x along, y up,
z across, metres); every part ends up as one mesh per (group, material) with its colour in the points.

Three levels: 'master' (kept whole: round, bevelled, every bolt), 'high' (the game on strong phones) and
'mobile' (the same shapes with few sides). Shapes are ILLUSTRATIVE (Class C): no engineering design.
"""
import math

import bmesh
import bpy
from mathutils import Vector


def G(x, y, z):
    """A place of the game in Blender."""
    return Vector((x, -z, y))


def lin(h):
    """sRGB hex -> linear."""
    out = []
    for s in (16, 8, 0):
        c = ((h >> s) & 255) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


PAL = {name: lin(h) for name, h in {
    'white': 0xD8D7CF, 'lgrey': 0xA9ABAA, 'grey': 0x7B7F84, 'dgrey': 0x53575C, 'dark': 0x35383C, 'black': 0x1E1F21,
    'galv': 0x9CA1A3, 'steel': 0x868B90, 'bright': 0xC2C5C6, 'yellow': 0xD79C1D, 'red': 0xA02B20, 'dred': 0x7C241C,
    'blue': 0x2E5D8B, 'green': 0x2F6B45, 'teal': 0x1F6F73, 'rust': 0x7B4B31, 'concrete': 0xA9A498, 'glass': 0xCFDCE0,
}.items()}
MATERIALS = {'Site_VC': (0.05, 0.5), 'Chrome': (0.9, 0.3), 'Rubber': (0.0, 0.85)}  # metalness, roughness
SIDES = {'master': 40, 'high': 18, 'mobile': 8}


def frame(axis):
    """-> (a, u, w): the direction and two across it, as vectors of the game."""
    a = Vector(axis).normalized()
    u = a.orthogonal().normalized()
    return a, u, a.cross(u)


class Build:
    def __init__(self, level, chunk=None):
        self.level = level
        self.m, self.lean = level == 'master', level == 'mobile'
        self.sides = SIDES[level]
        self.chunk = chunk or (lambda centre: ('part',))  # centre in Blender places -> the group of a face
        self.group = None  # set to name the group instead
        self.chunks = {}

    def add(self, verts, faces, colour, material='Site_VC', smooth=True):
        """verts in Blender places; faces index them."""
        c = sum(verts, Vector()) / len(verts)
        key = ((self.group,) if self.group else self.chunk(c)) + (material,)
        v, f, col, sm = self.chunks.setdefault(key, ([], [], [], []))
        base = len(v)
        v.extend(verts)
        for face in faces:
            f.append([base + i for i in face])
            col.append(colour)
            sm.append(smooth)

    # ------------------------------------------------------------------ round things
    def lathe(self, origin, axis, profile, colour, material='Site_VC', sides=None, turn=0.0):
        """profile: [(radius, distance along the axis), ...]. Rings are joined smoothly unless the profile folds."""
        o = Vector(origin)
        a, u, w = frame(axis)
        n = sides or self.sides
        if self.lean:
            n = min(n, 8)
        dirs = [u * math.cos(turn + 2 * math.pi * k / n) + w * math.sin(turn + 2 * math.pi * k / n) for k in range(n)]
        rings = [[G(*(o + a * t + d * r)) for d in dirs] for r, t in profile]
        for k in range(len(rings) - 1):
            (r0, t0), (r1, t1) = profile[k], profile[k + 1]
            faces = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
            self.add(rings[k] + rings[k + 1], faces, colour, material, smooth=abs(r1 - r0) < abs(t1 - t0) * 2.5 or n > 12)

    def volute(self, centre, ring, thin, thick, colour, material='Site_VC'):
        """One smooth tube around the x axis, growing from thin to thick: the casing of a centrifugal pump."""
        c = Vector(centre)
        around, across = (72, 32) if self.m else (16, 8) if self.lean else (56, 24)
        rows = []
        for k in range(around + 1):
            t = 2 * math.pi * k / around
            out = Vector((0, math.cos(t), math.sin(t)))
            r = thin + (thick - thin) * k / around
            rows.append([G(*(c + out * ring + out * (math.cos(a) * r) + Vector((math.sin(a) * r, 0, 0))))
                         for a in (2 * math.pi * j / across for j in range(across))])
        verts = [p for row in rows for p in row]
        faces = [[k * across + j, (k + 1) * across + j, (k + 1) * across + (j + 1) % across, k * across + (j + 1) % across]
                 for k in range(around) for j in range(across)]
        faces.append([around * across + j for j in range(across)])  # the thick end, where it leaves the ring
        self.add(verts, faces, colour, material)

    def disc(self, centre, axis, r, colour, material='Site_VC', sides=None):
        o = Vector(centre)
        a, u, w = frame(axis)
        n = sides or self.sides
        if self.lean:
            n = min(n, 8)
        ring = [G(*(o + (u * math.cos(2 * math.pi * k / n) + w * math.sin(2 * math.pi * k / n)) * r)) for k in range(n)]
        self.add(ring, [list(range(n))], colour, material, smooth=False)

    def rod(self, a, b, r, colour, material='Site_VC', sides=None, caps=True):
        a, b = Vector(a), Vector(b)
        d = b - a
        if d.length < 1e-6:
            return
        self.lathe(a, d, [(r, 0), (r, d.length)], colour, material, sides)
        if caps and not self.lean:
            self.disc(a, -d, r, colour, material, sides)
            self.disc(b, d, r, colour, material, sides)

    def cylinder(self, origin, axis, r, length, colour, material='Site_VC', sides=None, chamfer=None):
        """A closed cylinder with broken edges."""
        c = min(r * 0.12, length * 0.2, 0.018) if chamfer is None else chamfer
        o, a = Vector(origin), Vector(axis).normalized()
        if self.lean:
            self.lathe(o, a, [(r, 0), (r, length)], colour, material, sides)
        else:
            self.lathe(o, a, [(r - c, 0), (r, c), (r, length - c), (r - c, length)], colour, material, sides)
        self.disc(o, -a, r if self.lean else r - c, colour, material, sides)
        self.disc(o + a * length, a, r if self.lean else r - c, colour, material, sides)

    def path(self, points, r, colour, material='Site_VC', sides=None):
        for p, q in zip(points, points[1:]):
            self.rod(p, q, r, colour, material, sides, caps=False)

    def ring(self, centre, axis, R, r, colour, material='Site_VC', steps=None):
        o = Vector(centre)
        a, u, w = frame(axis)
        n = steps or (40 if self.m else 10 if self.lean else 20)
        pts = [o + (u * math.cos(2 * math.pi * k / n) + w * math.sin(2 * math.pi * k / n)) * R for k in range(n + 1)]
        self.path(pts, r, colour, material, sides=10 if self.m else 4 if self.lean else 6)

    # ------------------------------------------------------------------ flat things
    def box(self, centre, size, colour, material='Site_VC', bevel=0.012, turn=None):
        """size along x, y, z. turn: (axis, angle) about the centre."""
        c = Vector(centre)
        dx, dy, dz = (s / 2 for s in size)
        pts = [Vector((sx * dx, sy * dy, sz * dz)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        if turn:
            from mathutils import Matrix
            m = Matrix.Rotation(turn[1], 3, Vector(turn[0]))
            pts = [m @ p for p in pts]
        verts = [G(*(c + p)) for p in pts]
        faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
        width = min(bevel, min(size) * 0.3)
        if self.lean or width <= 0.0015 or (not self.m and max(size) < 0.12):
            self.add(verts, faces, colour, material, smooth=False)
            return
        bm = bmesh.new()
        vs = [bm.verts.new(v) for v in verts]
        for f in faces:
            bm.faces.new([vs[i] for i in f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=width, segments=3 if self.m else 1, affect='EDGES', clamp_overlap=True)
        bm.verts.index_update()
        self.add([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], colour, material, smooth=False)
        bm.free()

    # ------------------------------------------------------------------ hardware
    def bolt(self, at, way, size=0.022):
        """A hexagon head with its washer and the end of the stud."""
        if self.lean:
            return
        at, a = Vector(at), Vector(way).normalized()
        if not self.m:  # a hexagon head and its face are all the game can show
            self.lathe(at, a, [(size, 0), (size * 0.85, size * 0.9)], PAL['steel'], 'Chrome', sides=6)
            self.disc(at + a * size * 0.9, a, size * 0.85, PAL['steel'], 'Chrome', sides=6)
            return
        self.lathe(at, a, [(size * 1.4, 0), (size * 1.4, size * 0.22)], PAL['dgrey'], 'Chrome', sides=16)
        self.lathe(at, a, [(size * 0.92, size * 0.2), (size * 0.92, size * 0.9), (size * 0.7, size)], PAL['steel'], 'Chrome', sides=6)
        self.disc(at + a * size, a, size * 0.7, PAL['steel'], 'Chrome', sides=6)
        self.rod(at + a * size, at + a * size * 1.45, size * 0.42, PAL['bright'], 'Chrome', sides=8)

    def bolt_circle(self, centre, axis, R, count, size=0.02, both=None):
        """Bolts on a circle around the axis, standing along it (both: as far on the other side too)."""
        o = Vector(centre)
        a, u, w = frame(axis)
        for k in range(count):
            t = 2 * math.pi * (k + 0.5) / count
            p = o + (u * math.cos(t) + w * math.sin(t)) * R
            self.bolt(p, a, size)
            if both is not None:
                self.bolt(p - a * both, -a, size)

    def flange(self, at, axis, r, colour, pair=True, thick=0.034):
        """A flange (or two with their gasket) around a pipe of radius r; at = the joint."""
        at, a = Vector(at), Vector(axis).normalized()
        R = r + max(0.045, r * 0.62)
        count = 8 if r < 0.13 else 12
        for s in ((-1, 1) if pair else (1,)):
            o = at + a * (s * 0.004)
            self.cylinder(o if s > 0 else o - a * thick, a, R, thick, colour)
            if not self.lean:  # the neck of the flange, welded to the pipe
                self.lathe(o + a * (s * thick), a * s, [(r * 1.28, 0), (r, max(0.03, r * 0.4))], colour)
        if pair:
            self.cylinder(at - a * 0.005, a, R * 0.82, 0.01, PAL['black'], 'Rubber', chamfer=0)
        face = at + a * (0.004 + thick)
        self.bolt_circle(face, a, R - min(0.026, r * 0.3), count, min(0.02, 0.008 + r * 0.08), both=2 * (0.004 + thick) if pair else None)

    def handwheel(self, centre, axis, R, colour, spokes=5):
        o = Vector(centre)
        a, u, w = frame(axis)
        self.ring(o, a, R, max(0.011, R * 0.075), colour)
        self.cylinder(o - a * 0.025, a, R * 0.17, 0.05, colour)
        for k in range(spokes):
            t = 2 * math.pi * k / spokes
            d = u * math.cos(t) + w * math.sin(t)
            self.path([o + d * R * 0.15, o + d * R * 0.6 - a * 0.012, o + d * R], max(0.008, R * 0.045), colour)
        self.bolt(o + a * 0.025, a, R * 0.09)

    def gauge(self, at, way, r=0.07):
        """A dial on a short stem; way: where its face looks."""
        at, a = Vector(at), Vector(way).normalized()
        self.rod(at - a * 0.07, at, r * 0.22, PAL['bright'], 'Chrome')
        self.cylinder(at, a, r, 0.045, PAL['steel'], 'Chrome')
        self.disc(at + a * 0.0462, a, r * 0.84, PAL['white'], sides=28 if self.m else 14)
        _, u, w = frame(a)
        self.rod(at + a * 0.048, at + a * 0.048 + (u * 0.6 + w * 0.5) * r * 0.8, r * 0.035, PAL['black'], caps=False)
        if not self.lean:
            for k in range(9):
                t = math.pi * (0.1 + k * 0.1) * 1.6
                d = u * math.cos(t) + w * math.sin(t)
                self.rod(at + a * 0.047 + d * r * 0.62, at + a * 0.047 + d * r * 0.76, r * 0.02, PAL['black'], caps=False)
            self.ring(at + a * 0.047, a, r * 0.93, r * 0.07, PAL['bright'], 'Chrome')

    # ------------------------------------------------------------------ out
    def meshes(self, prefix, name=None):
        """name(key) -> object name. Colours in the points, one material each."""
        made = []
        for key, (v, f, col, sm) in sorted(self.chunks.items()):
            material = key[-1]
            title = name(key) if name else '_'.join((prefix, *key))
            me = bpy.data.meshes.new(title)
            me.from_pydata(v, [], f)
            me.update()
            paint = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
            values = []
            for face, c in zip(me.polygons, col):
                values += [*c, 1.0] * face.loop_total
                face.use_smooth = sm[face.index]
            paint.data.foreach_set('color', values)
            me.materials.append(material_of(material))
            o = bpy.data.objects.new(title, me)
            o.name = title
            bpy.context.scene.collection.objects.link(o)
            made.append(o)
        return made


def material_of(name):
    """The material of this name, made once; its colour comes from the points."""
    mat = bpy.data.materials.get('rl_' + name)
    if mat:
        return mat
    mat = bpy.data.materials.new('rl_' + name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Metallic'].default_value, bsdf.inputs['Roughness'].default_value = MATERIALS[name]
    attr = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Color'
    mat.node_tree.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


def export(objects, path, texcoords=False):
    """The game knows the materials by their names. A part that is kept may bring a material of the same name:
    the new parts wear that one; what is left over of ours loses its 'rl_' while the file is written."""
    theirs = {m.name: m for m in bpy.data.materials if m.name in MATERIALS}
    for o in objects:
        for slot in o.material_slots:
            if slot.material and slot.material.name.startswith('rl_') and slot.material.name[3:] in theirs:
                slot.material = theirs[slot.material.name[3:]]
    renamed = [m for m in bpy.data.materials if m.name.startswith('rl_') and m.name[3:] not in theirs]
    for m in renamed:
        m.name = m.name[3:]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_texcoords=texcoords, export_normals=True,
                              export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_animations=False)
    for m in renamed:
        m.name = 'rl_' + m.name


def triangles(objects):
    total = 0
    for o in objects:
        o.data.calc_loop_triangles()
        total += len(o.data.loop_triangles)
    return total
