"""OUTBREAK trial: a plug-in relay module on its socket, built, rendered and exported by Blender.

A standalone visual asset. It is not part of the game or of any build of the application.
Original geometry and pictures made here, no maker's mark, no text. ILLUSTRATIVE (Class C):
shapes and sizes are chosen for the look, they describe no real product. Fiction.

    blender -b --factory-startup --python-exit-code 1 -P relay_module.py -- build   <out_dir>
    blender -b --factory-startup --python-exit-code 1 -P relay_module.py -- inspect <out_dir>

build writes relay_module.glb and relay_module.png; inspect imports the GLB into an empty
scene, checks it and writes relay_module_report.json.
"""
import json
import math
import os
import random
import struct
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

MODE, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
GLB = os.path.join(OUT, 'relay_module.glb')
PNG = os.path.join(OUT, 'relay_module.png')
REPORT = os.path.join(OUT, 'relay_module_report.json')
MAX_TRIANGLES = 30_000  # phone-conscious limits of this trial
MAX_BYTES = 700_000


# ---------------------------------------------------------------- materials
def linear(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]


def picture(name, colour, kind, size=256):
    """A small surface picture: paint with grime and scratches, or brushed bare metal."""
    rnd = random.Random(name)
    coarse = [[rnd.random() for _ in range(9)] for _ in range(9)]
    base = [((colour >> s) & 255) / 255 for s in (16, 8, 0)]
    value = [[1.0] * size for _ in range(size)]
    bare = set()
    for y in range(size):
        streak = rnd.uniform(-0.07, 0.07)
        for x in range(size):
            u, v = x / size * 8, y / size * 8
            i, j = int(u), int(v)
            a, b = u - i, v - j
            n = ((coarse[j][i] * (1 - a) + coarse[j][i + 1] * a) * (1 - b)
                 + (coarse[j + 1][i] * (1 - a) + coarse[j + 1][i + 1] * a) * b)
            value[y][x] = 1 + (streak if kind == 'metal' else 0) + (n - 0.5) * 0.22 + rnd.uniform(-0.025, 0.025)
    if kind == 'paint':
        for _ in range(45):  # scratches down to the metal
            x, y, a = rnd.uniform(0, size), rnd.uniform(0, size), rnd.uniform(-0.5, 0.5)
            for t in range(rnd.randint(3, 18)):
                bare.add((int(x + t * math.cos(a)) % size, int(y + t * math.sin(a)) % size))
    pixels = []
    for y in range(size):
        for x in range(size):
            c = (0.55, 0.56, 0.55) if (x, y) in bare else [k * value[y][x] for k in base]
            pixels.extend([min(1.0, max(0.0, k)) for k in c] + [1.0])
    img = bpy.data.images.new(name, size, size, alpha=False)
    img.pixels.foreach_set(pixels)
    img.file_format = 'PNG'
    img.pack()
    return img


def material(name, colour, metallic, roughness, kind=None, glow=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    p = nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = linear(colour)
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = roughness
    if glow:
        p.inputs['Emission Color'].default_value = linear(colour)
        p.inputs['Emission Strength'].default_value = glow
    if kind:
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = picture(name + '_picture', colour, kind)
        m.node_tree.links.new(tex.outputs['Color'], p.inputs['Base Color'])
    return m


# ---------------------------------------------------------------- geometry
# Metres, Blender axes: x to the right, z up, the front looks to -y. "d" is how far something stands
# out from the front face of the mounting plate, so y = -d.
PARTS = {}  # (node, material) -> list of meshes as (vertices, faces)
M = {}


def keep(node, mat, bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.index_update()
    PARTS.setdefault((node, mat), []).append(
        ([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces]))
    bm.free()


def box(node, mat, x0, x1, d0, d1, z0, z1, bevel=0.0015, segments=2):
    bm = bmesh.new()
    size = Vector((x1 - x0, d1 - d0, z1 - z0))
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(((x0 + x1) / 2, -(d0 + d1) / 2, (z0 + z1) / 2))
                        @ Matrix.Diagonal((*size, 1.0)), verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.3), segments=segments,
                        affect='EDGES', profile=0.5, clamp_overlap=True)
    keep(node, mat, bm)


def cylinder(node, mat, start, end, radius, sides=16, bevel=0.0):
    a, b = Vector(start), Vector(end)
    axis = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=radius, radius2=radius, depth=axis.length)
    if bevel:
        rims = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > 1.0]
        bmesh.ops.bevel(bm, geom=rims, offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)
    turn = Vector((0, 0, 1)).rotation_difference(axis.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ turn, verts=bm.verts)
    keep(node, mat, bm)


def tube(node, mat, points, radius, sides=10, steps=6):
    """A round bar or cable through the points (Catmull-Rom)."""
    p = [Vector(q) for q in points]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    path = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for s in range(steps):
            t = s / steps
            path.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    path.append(p[-2])
    bm = bmesh.new()
    rings, side = [], None
    for i, at in enumerate(path):
        along = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        if side is None:
            side = along.orthogonal().normalized()
        side = (side - along * side.dot(along)).normalized()
        other = along.cross(side)
        rings.append([bm.verts.new(at + (side * math.cos(k * math.tau / sides) + other * math.sin(k * math.tau / sides)) * radius)
                      for k in range(sides)])
    for r, s in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((r[k], r[(k + 1) % sides], s[(k + 1) % sides], s[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    keep(node, mat, bm)


def screw(node, x, d, z, r=0.0042, angle=0.0):
    """A slotted screw head with its washer, looking to the front."""
    cylinder(node, M['steel'], (x, -d, z), (x, -d - 0.0012, z), r * 1.35, 16)
    cylinder(node, M['steel'], (x, -d - 0.001, z), (x, -d - 0.0036, z), r, 16, 0.0007)
    dx, dz = math.cos(angle) * r * 0.82, math.sin(angle) * r * 0.82
    tube(node, M['dark'], [(x - dx, -d - 0.0036, z - dz), (x + dx, -d - 0.0036, z + dz)], 0.00065, 4, 1)


def hex_bolt(node, x, d, z, r=0.0065):
    cylinder(node, M['steel'], (x, -d, z), (x, -d - 0.0016, z), r * 1.45, 18, 0.0004)
    cylinder(node, M['steel'], (x, -d - 0.0014, z), (x, -d - 0.0064, z), r, 6, 0.0007)
    cylinder(node, M['steel'], (x, -d - 0.006, z), (x, -d - 0.0085, z), r * 0.48, 10, 0.0004)


def build_base():
    """What stays on the wall: plate, rail, socket with terminals, cable entries."""
    n = 'relay_base'
    box(n, M['plate'], -0.11, 0.11, -0.012, 0.0, 0.0, 0.30, 0.003)
    for x in (-0.093, 0.093):
        for z in (0.018, 0.282):
            hex_bolt(n, x, 0.0, z)
    # top-hat rail: web and two lips
    box(n, M['steel'], -0.103, 0.103, 0.0, 0.0025, 0.1365, 0.1635, 0.0004, 1)
    for s in (-1, 1):
        box(n, M['steel'], -0.103, 0.103, 0.0025, 0.0095, 0.15 + s * 0.0135 - 0.0009, 0.15 + s * 0.0135 + 0.0009, 0.0003, 1)
        box(n, M['steel'], -0.103, 0.103, 0.008, 0.0098, 0.15 + s * 0.0135, 0.15 + s * 0.0185, 0.0004, 1)
    for x in (-0.085, 0.085):
        screw(n, x, 0.0025, 0.15, 0.0045, 0.4)
    # socket: body, raised seat, terminals behind barriers above and below
    box(n, M['black'], -0.064, 0.064, 0.009, 0.040, 0.058, 0.242, 0.003)
    box(n, M['black'], -0.058, 0.058, 0.040, 0.050, 0.092, 0.208, 0.002)
    for z0, z1 in ((0.063, 0.087), (0.213, 0.237)):
        z = (z0 + z1) / 2
        for i in range(6):
            x = -0.0605 + i * 0.0242
            box(n, M['black'], x - 0.0012, x + 0.0012, 0.040, 0.054, z0, z1, 0.0007, 1)
        for i in range(5):
            x = -0.0484 + i * 0.0242
            box(n, M['brass'], x - 0.0085, x + 0.0085, 0.040, 0.0435, z - 0.009, z + 0.009, 0.0006, 1)
            screw(n, x, 0.0435, z, 0.0052, 0.25 + i * 1.1 + z * 20)
    for x in (-0.0605, 0.0605):
        screw(n, x, 0.040, 0.15, 0.0033, 1.2)
    # entry box with two glands and their cables, earth stud with its wire
    box(n, M['plate'], -0.056, 0.056, 0.0, 0.040, 0.028, 0.055, 0.0025)
    for x, away in ((-0.030, -0.055), (0.030, 0.050)):
        cylinder(n, M['steel'], (x, -0.022, 0.028), (x, -0.022, 0.022), 0.0125, 6, 0.0008)
        cylinder(n, M['brass'], (x, -0.022, 0.023), (x, -0.022, 0.012), 0.0095, 18, 0.001)
        cylinder(n, M['black'], (x, -0.022, 0.013), (x, -0.022, 0.006), 0.0082, 16, 0.0015)
        tube(n, M['rubber'], [(x, -0.022, 0.010), (x, -0.024, -0.022), (x + away * 0.4, -0.022, -0.045),
                              (x + away, -0.012, -0.052)], 0.0058)
    for x in (-0.047, 0.047):
        screw(n, x, 0.040, 0.0415, 0.003, 0.8)
    hex_bolt(n, 0.083, 0.0, 0.066, 0.005)
    tube(n, M['yellow'], [(0.083, -0.007, 0.066), (0.088, -0.020, 0.052), (0.070, -0.026, 0.040), (0.055, -0.022, 0.040)], 0.0028, 8)


def build_module():
    """What can be pulled out: pins, housing with seams and vents, cover, lamp, button, handle."""
    n = 'relay_module'
    for x in (-0.036, -0.012, 0.012, 0.036):  # blades in the gap between socket and housing
        for z in (0.118, 0.182):
            box(n, M['brass'], x - 0.0045, x + 0.0045, 0.046, 0.059, z - 0.0008, z + 0.0008, 0.0002, 1)
    box(n, M['steel'], -0.056, 0.056, 0.055, 0.061, 0.095, 0.205, 0.0012)     # base flange
    box(n, M['paint'], -0.053, 0.053, 0.061, 0.126, 0.098, 0.202, 0.005, 3)   # housing
    box(n, M['dark'], -0.0505, 0.0505, 0.125, 0.128, 0.1005, 0.1995, 0.0)     # seam under the cover
    box(n, M['paint'], -0.052, 0.052, 0.128, 0.135, 0.099, 0.201, 0.0028)     # cover
    for x in (-0.044, 0.044):
        for z in (0.107, 0.193):
            screw(n, x, 0.135, z, 0.0035, x * 40 + z * 17)
    for s in (-1, 1):  # cooling ribs and dark slots on both sides
        for i in range(6):
            z = 0.116 + i * 0.012
            box(n, M['dark'], s * 0.0527 - 0.0006, s * 0.0527 + 0.0006, 0.073, 0.114, z, z + 0.0035, 0.0)
            box(n, M['paint'], s * 0.0545 - 0.0018, s * 0.0545 + 0.0018, 0.071, 0.116, z + 0.0042, z + 0.0068, 0.0008, 1)
    for i in range(5):  # slots on top
        x = -0.030 + i * 0.015
        box(n, M['dark'], x - 0.002, x + 0.002, 0.072, 0.112, 0.2012, 0.2026, 0.0)
    # inspection window frame with two coil windings behind a dark back
    box(n, M['dark'], -0.034, 0.012, 0.135, 0.1362, 0.135, 0.183, 0.0)
    for x in (-0.022, 0.0):
        cylinder(n, M['brass'], (x, -0.1385, 0.143), (x, -0.1385, 0.173), 0.0072, 16)
        for i in range(7):
            cylinder(n, M['brass'], (x, -0.1385, 0.146 + i * 0.004), (x, -0.1385, 0.148 + i * 0.004), 0.0082, 16)
        for z in (0.142, 0.174):
            cylinder(n, M['black'], (x, -0.1385, z - 0.0015), (x, -0.1385, z + 0.0015), 0.0095, 16, 0.0005)
    for x0, x1, z0, z1 in ((-0.037, 0.015, 0.183, 0.187), (-0.037, 0.015, 0.131, 0.135),
                           (-0.037, -0.034, 0.135, 0.183), (0.012, 0.015, 0.135, 0.183)):
        box(n, M['steel'], x0, x1, 0.135, 0.149, z0, z1, 0.0008, 1)
    # lamp, test button, blank riveted plate, yellow band
    cylinder(n, M['steel'], (0.030, -0.135, 0.176), (0.030, -0.139, 0.176), 0.0092, 20, 0.0008)
    cylinder(n, M['amber'], (0.030, -0.138, 0.176), (0.030, -0.146, 0.176), 0.0062, 20, 0.0022)
    cylinder(n, M['black'], (0.030, -0.135, 0.150), (0.030, -0.140, 0.150), 0.0088, 8, 0.0007)
    cylinder(n, M['red'], (0.030, -0.139, 0.150), (0.030, -0.147, 0.150), 0.0056, 18, 0.0012)
    box(n, M['steel'], -0.030, 0.030, 0.135, 0.1362, 0.108, 0.124, 0.0003, 1)
    for x in (-0.026, 0.026):
        cylinder(n, M['dark'], (x, -0.136, 0.116), (x, -0.1372, 0.116), 0.0017, 10, 0.0004)
    box(n, M['yellow'], -0.0522, 0.0522, 0.1345, 0.1354, 0.127, 0.129, 0.0)
    # pull handle above the cover
    for x in (-0.032, 0.032):
        cylinder(n, M['steel'], (x, -0.096, 0.201), (x, -0.096, 0.207), 0.0062, 6, 0.0006)
    tube(n, M['steel'], [(-0.032, -0.096, 0.204), (-0.032, -0.097, 0.224), (-0.020, -0.098, 0.232),
                         (0.020, -0.098, 0.232), (0.032, -0.097, 0.224), (0.032, -0.096, 0.204)], 0.0036, 10, 5)
    # spring clips that hold the module in its socket (they belong to the socket)
    for s in (-1, 1):
        tube('relay_base', M['steel'], [(s * 0.060, -0.043, 0.112), (s * 0.063, -0.062, 0.135), (s * 0.061, -0.095, 0.150),
                                        (s * 0.0575, -0.120, 0.150), (s * 0.0545, -0.128, 0.150)], 0.0018, 8, 5)
        cylinder('relay_base', M['steel'], (s * 0.055, -0.043, 0.112), (s * 0.065, -0.043, 0.112), 0.0035, 10, 0.0005)


def make_objects():
    """One object per node, one material slot per material; UVs by box projection in metres."""
    objects = []
    for node in ('relay_base', 'relay_module'):
        verts, faces, slots, index = [], [], [], []
        for (part_node, mat), meshes in PARTS.items():
            if part_node != node:
                continue
            for v, f in meshes:
                faces += [[i + len(verts) for i in face] for face in f]
                index += [len(slots)] * len(f)
                verts += v
            slots.append(mat)
        me = bpy.data.meshes.new(node)
        me.from_pydata(verts, [], faces)
        for mat in slots:
            me.materials.append(mat)
        me.polygons.foreach_set('material_index', index)
        me.polygons.foreach_set('use_smooth', [True] * len(faces))
        me.set_sharp_from_angle(angle=math.radians(38))
        uv = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            axis = max(range(3), key=lambda i: abs(poly.normal[i]))
            a, b = [i for i in range(3) if i != axis]
            for li in poly.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv = (co[a] * 4.0, co[b] * 4.0)
        ob = bpy.data.objects.new(node, me)
        bpy.context.scene.collection.objects.link(ob)
        objects.append(ob)
    return objects


# ---------------------------------------------------------------- preview
def look_at(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat('-Z', 'Y').to_euler()


def render():
    scene = bpy.context.scene
    target = Vector((0.0, -0.04, 0.122))
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    cam.data.lens = 85
    cam.location = target + Vector((0.50, -0.80, 0.27)).normalized() * 1.02
    look_at(cam, target)
    scene.collection.objects.link(cam)
    scene.camera = cam
    for name, at, power, size, colour in (('key', (-0.5, -0.6, 0.6), 9.0, 0.35, (1.0, 0.93, 0.84)),
                                          ('fill', (0.7, -0.45, 0.15), 3.0, 0.6, (0.72, 0.82, 1.0)),
                                          ('rim', (0.45, -0.1, 0.55), 5.0, 0.2, (0.85, 0.92, 1.0))):
        light = bpy.data.lights.new(name, 'AREA')
        light.energy, light.size, light.color = power, size, colour
        ob = bpy.data.objects.new(name, light)
        ob.location = at
        look_at(ob, target)
        scene.collection.objects.link(ob)
    # a wall behind the plate, only for the picture
    wall = bpy.data.meshes.new('wall')
    wall.from_pydata([(-1, 0.013, -0.8), (1, 0.013, -0.8), (1, 0.013, 1), (-1, 0.013, 1)], [], [[0, 1, 2, 3]])
    wall.materials.append(material('wall', 0x3a4144, 0.0, 0.85))
    scene.collection.objects.link(bpy.data.objects.new('wall', wall))
    world = bpy.data.worlds.new('world')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.22, 0.25, 0.28, 1.0)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.7
    scene.world = world
    scene.render.engine = 'CYCLES'  # CPU: the runner has no graphics card
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 128
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1200, 1500
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = PNG
    bpy.ops.render.render(write_still=True)


def build():
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M.update(
        paint=material('painted_housing', 0x7d8468, 0.15, 0.48, 'paint'),
        plate=material('painted_plate', 0x4b565a, 0.2, 0.55, 'paint'),
        steel=material('bare_steel', 0xa7abac, 1.0, 0.36, 'metal'),
        brass=material('brass', 0xb08d4a, 1.0, 0.34),
        black=material('black_insulator', 0x1d1f20, 0.0, 0.42),
        dark=material('shadow_gap', 0x0b0c0c, 0.0, 0.8),
        rubber=material('cable_rubber', 0x17191a, 0.0, 0.7),
        yellow=material('yellow_paint', 0xc29a22, 0.0, 0.5),
        red=material('red_button', 0x8e2a20, 0.0, 0.38),
        amber=material('amber_lamp', 0xe08a1e, 0.0, 0.2, glow=1.6),
    )
    build_base()
    build_module()
    for ob in make_objects():
        ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_image_format='JPEG', export_jpeg_quality=80)
    render()


# ---------------------------------------------------------------- inspection
def inspect():
    with open(GLB, 'rb') as f:
        data = f.read()
    magic, version, length = struct.unpack_from('<4sII', data, 0)
    assert magic == b'glTF' and version == 2 and length == len(data), 'not a complete glTF 2.0 binary'
    size, kind = struct.unpack_from('<I4s', data, 12)
    assert kind == b'JSON', 'first chunk is not JSON'
    doc = json.loads(data[20:20 + size])
    prims = [p for n in doc['nodes'] if 'mesh' in n for p in doc['meshes'][n['mesh']]['primitives']]
    in_file = sum(doc['accessors'][p['indices']]['count'] // 3 for p in prims)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    triangles, corners, materials = 0, [], set()
    for ob in meshes:
        ob.data.calc_loop_triangles()
        triangles += len(ob.data.loop_triangles)
        corners += [ob.matrix_world @ v.co for v in ob.data.vertices]
        materials.update(s.material.name for s in ob.material_slots if s.material)
    low = [min(c[i] for c in corners) for i in range(3)]
    high = [max(c[i] for c in corners) for i in range(3)]

    with open(PNG, 'rb') as f:
        head = f.read(24)
    assert head[:8] == b'\x89PNG\r\n\x1a\n', 'the preview is not a PNG'
    width, height = struct.unpack('>II', head[16:24])
    shades = bpy.data.images.load(PNG).pixels[:][0::4 * 97]
    spread = max(shades) - min(shades)

    report = {
        'blender_version': bpy.app.version_string,
        'glb_bytes': len(data),
        'triangles': triangles,
        'triangles_in_file': in_file,
        'materials': len(materials),
        'material_names': sorted(materials),
        'mesh_nodes': sorted(o.name for o in meshes),
        'draw_calls': len(prims),
        'textures': len(doc.get('images', [])),
        'dimensions_m': {'width': round(high[0] - low[0], 4), 'height': round(high[2] - low[2], 4),
                         'depth': round(high[1] - low[1], 4)},
        'preview': {'width': width, 'height': height, 'bytes': os.path.getsize(PNG)},
        'limits': {'triangles': MAX_TRIANGLES, 'glb_bytes': MAX_BYTES},
    }
    with open(REPORT, 'w') as f:
        json.dump(report, f, indent=2)
    print(json.dumps(report, indent=2))
    assert sorted(o.name for o in meshes) == ['relay_base', 'relay_module'], 'nodes are missing after import'
    assert triangles == in_file, 'the import has other triangles than the file'
    assert 0 < triangles <= MAX_TRIANGLES, 'triangle limit'
    assert len(data) <= MAX_BYTES, 'file size limit'
    assert spread > 0.2, 'the preview is nearly one colour'


{'build': build, 'inspect': inspect}[MODE]()
