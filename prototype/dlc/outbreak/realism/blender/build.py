"""What Blender makes for the opt-in realism edition (dlc/outbreak/realism/index.js). Nothing is downloaded.

    python -I build.py <public/assets3d> <out folder> [<folder for comparison pictures>]     # bpy 4.5.3 wheel

    detail.webp        r grain of the paint, g rust, b dirt: one tileable picture from noise, fixed seed
    platform_kit.glb   the repeated machines of the platform with rounded edges and weighted normals
    detail_kit.glb     the same for the fittings that stand on it
    build_report.json  what was changed, triangles and bytes before and after

Names of parts and materials, node transforms (so the places of things) and outlines stay. ILLUSTRATIVE (Class C).
"""
import json
import math
import os
import struct
import sys

import bpy
import bmesh
import numpy as np
from mathutils import Vector

assets, out = sys.argv[-3:-1] if len(sys.argv) > 3 else sys.argv[-2:]
pictures = sys.argv[-1] if len(sys.argv) > 3 else None
os.makedirs(out, exist_ok=True)

# the file, and the lists that say how often each of its parts stands on the platform
KITS = {
    'platform_kit': ('offshore/platform_kit.glb', 'offshore/platform_details.json'),
    'detail_kit': ('models/detail_kit.glb', 'offshore/platform_fittings.json'),
}
# The far view of the platform has only about 17 thousand triangles to spare: the parts that are rounded are machines
# and drums that stand a few times only
ROUND = {'pump_skid', 'sea_pump', 'gen_set', 'drum', 'valve_butterfly'}
ROUND_M = 0.012  # width of a rounded edge


def noise(rng, cells_u, cells_v=None, size=512):
    """Smooth value noise that repeats at the edges."""
    cells_v = cells_v or cells_u
    grid = rng.random((cells_v, cells_u))

    def axis(cells):
        x = np.arange(size) * cells / size
        i = x.astype(int)
        f = x - i
        return i % cells, (i + 1) % cells, f * f * (3 - 2 * f)

    u0, u1, fu = axis(cells_u)
    v0, v1, fv = axis(cells_v)
    top = grid[v0][:, u0] * (1 - fu) + grid[v0][:, u1] * fu
    low = grid[v1][:, u0] * (1 - fu) + grid[v1][:, u1] * fu
    return top * (1 - fv)[:, None] + low * fv[:, None]


def fbm(rng, cells, octaves=5):
    return sum(noise(rng, cells * 2 ** k) * 0.5 ** k for k in range(octaves)) / sum(0.5 ** k for k in range(octaves))


def detail():
    rng = np.random.default_rng(20261230)
    skin = noise(rng, 150) * 0.6 + noise(rng, 256) * 0.4
    chips = np.clip((noise(rng, 40) * 0.6 + noise(rng, 130) * 0.4 - 0.76) * 9, 0, 1)
    grain = np.clip(0.5 + (skin - 0.5) * 0.9 - chips * 0.45, 0, 1)
    rust = np.clip((fbm(rng, 5) - 0.5) * 2.4 + (noise(rng, 90) - 0.5) * 0.35 + 0.42, 0, 1)
    dirt = np.clip((fbm(rng, 4) - 0.5) * 2.1 + 0.5, 0, 1)
    rgba = np.ones((512, 512, 4), dtype=np.float32)
    rgba[..., 0], rgba[..., 1], rgba[..., 2] = grain, rust, dirt
    image = bpy.data.images.new('detail', 512, 512, alpha=True)
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw, image.file_format = os.path.join(out, 'detail.webp'), 'WEBP'
    image.save(quality=82)


def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']


def triangles(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def rounded(o):
    """Rounds the edges of one part; its transform, size and materials stay."""
    me = o.data
    before = [Vector(c) for c in o.bound_box]
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005 / max(o.matrix_world.to_scale()))  # a GLB splits every hard edge
    bm.to_mesh(me)
    bm.free()
    if me.has_custom_normals:
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
        o.select_set(False)
    for p in me.polygons:
        p.use_smooth = True
    scale = max(o.matrix_world.to_scale())  # the part is stored in whole numbers, its node says how large one is
    size = sorted(d * scale for d in o.dimensions / scale if d > 0)
    bevel = o.modifiers.new('round', 'BEVEL')
    bevel.width = min(ROUND_M, 0.12 * max(size[0] if size else ROUND_M, 0.02)) / scale
    bevel.segments, bevel.limit_method, bevel.angle_limit, bevel.use_clamp_overlap = 1, 'ANGLE', math.radians(40), True
    weights = o.modifiers.new('weights', 'WEIGHTED_NORMAL')
    weights.keep_sharp = False
    bpy.context.view_layer.objects.active = o
    for m in [m.name for m in o.modifiers]:
        bpy.ops.object.modifier_apply(modifier=m)
    o.data.update()
    bpy.context.view_layer.update()
    moved = max((Vector(c) - b).length for c, b in zip(o.bound_box, before)) * scale
    if moved > 0.03:
        raise RuntimeError(f'{o.name}: the outline moved by {moved:.3f} m')


def quantize(path):
    """Normals and colours as bytes (KHR_mesh_quantization, which three.js reads): a third of the size of floats."""
    data = open(path, 'rb').read()
    n = struct.unpack('<I', data[12:16])[0]
    doc = json.loads(data[20:20 + n])
    binary = data[28 + n:]
    views, acc = doc['bufferViews'], doc['accessors']
    kind = {a: name for m in doc['meshes'] for p in m['primitives'] for name, a in p['attributes'].items()}
    chunks, offset = {}, 0
    for i, a in enumerate(acc):
        view = views[a['bufferView']]
        width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        dtype = {5121: '<u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        item = np.dtype(dtype).itemsize * width
        stride = view.get('byteStride', item)
        start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
        raw = b''.join(binary[start + k * stride:start + k * stride + item] for k in range(a['count']))
        values = np.frombuffer(raw, dtype).reshape(a['count'], width)
        name = kind.get(i, '')
        step = None
        if name == 'NORMAL':
            packed = np.zeros((a['count'], 4), np.int8)
            packed[:, :3] = np.round(np.clip(values, -1, 1) * 127)
            raw, step, a['componentType'], a['normalized'] = packed.tobytes(), 4, 5120, True
        elif name.startswith('COLOR'):
            top = {5121: 255, 5123: 65535, 5126: 1}[a['componentType']]
            packed = np.full((a['count'], 4), 255, np.uint8)
            packed[:, :width] = np.round(np.clip(values / top, 0, 1) * 255)
            raw, step, a['componentType'], a['normalized'], a['type'] = packed.tobytes(), 4, 5121, True, 'VEC4'
        elif width > 1:
            step = item
        a.pop('byteOffset', None)
        target = view.get('target')
        a['bufferView'] = len(chunks)
        chunks[len(chunks)] = (raw, step, target)
    assert not doc.get('images'), 'the kits carry no pictures of their own'
    body, doc['bufferViews'] = b'', []
    for raw, step, target in chunks.values():
        v = {'buffer': 0, 'byteOffset': len(body), 'byteLength': len(raw)}
        if step and target == 34962:
            v['byteStride'] = step
        if target:
            v['target'] = target
        doc['bufferViews'].append(v)
        body += raw + b'\0' * (-len(raw) % 4)
    doc['buffers'] = [{'byteLength': len(body)}]
    for key in ('extensionsUsed', 'extensionsRequired'):
        doc[key] = sorted(set(doc.get(key, [])) | {'KHR_mesh_quantization'})
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(body)) + struct.pack('<II', len(text), 0x4E4F534A) + text + struct.pack('<II', len(body), 0x004E4942) + body)


def names(objects):
    return sorted((o.name, tuple(sorted(m.name for m in o.data.materials))) for o in objects)


def photograph(source, made, kit_names, target):
    """Original (left) and rounded (right) part under the same lamp, one picture per part."""
    for kit in kit_names:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        sides = []
        for path in (source, made):
            have = set(scene.objects)
            bpy.ops.import_scene.gltf(filepath=path)
            new = [o for o in scene.objects if o not in have]
            for o in new:
                if o.type == 'MESH' and not o.name.startswith(kit + '__'):
                    o.hide_render = True
            sides.append([o for o in new if o.type == 'MESH' and not o.hide_render])
        bpy.context.view_layer.update()
        corners = [o.matrix_world @ Vector(c) for o in sides[0] for c in o.bound_box]
        low, high = Vector(map(min, zip(*corners))), Vector(map(max, zip(*corners)))
        size, middle = max(high - low), (high + low) / 2
        for side, parts in enumerate(sides):
            for o in parts:
                o.location.x += (side - 0.5) * size * 1.25
        cam = bpy.data.cameras.new('cam')
        cam.lens = 70
        eye = bpy.data.objects.new('cam', cam)
        scene.collection.objects.link(eye)
        way = Vector((0.45, -1, 0.5)).normalized()
        eye.location = middle + way * size * 5.6
        eye.rotation_euler = (-way).to_track_quat('-Z', 'Y').to_euler()
        scene.camera = eye
        for turn, power in (((0.8, 0.3, 0.6), 4.0), ((1.2, -0.5, -1.9), 1.2)):
            sun = bpy.data.lights.new('sun', 'SUN')
            sun.energy, sun.angle = power, 0.05
            o = bpy.data.objects.new('sun', sun)
            o.rotation_euler = turn
            scene.collection.objects.link(o)
        world = bpy.data.worlds.new('w')
        world.use_nodes = True
        world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.12, 0.14, 0.17, 1)
        scene.world = world
        scene.render.engine = 'CYCLES'
        scene.cycles.samples, scene.cycles.seed = 24, 1
        scene.render.resolution_x, scene.render.resolution_y = 1200, 700
        scene.render.filepath = os.path.join(target, f'part_{kit}.png')
        bpy.ops.render.render(write_still=True)


report = {'blender': bpy.app.version_string, 'kits': {}}
detail()
report['detail_bytes'] = os.path.getsize(os.path.join(out, 'detail.webp'))
for name, (model, places) in KITS.items():
    used = {k: len(v['instances']) for k, v in json.load(open(os.path.join(assets, places)))['kits'].items() if v['instances']}
    source, made = os.path.join(assets, model), os.path.join(out, name + '.glb')
    objects = load(source)
    original = names(objects)
    parts, before, after = {}, 0, 0
    for o in objects:
        kit = o.name.split('__')[0]
        n = used.get(kit, 0)
        was = triangles(o)
        if n and kit in ROUND:
            rounded(o)
            parts.setdefault(kit, {'instances': n, 'triangles_before': 0, 'triangles_after': 0})
            parts[kit]['triangles_before'] += was
            parts[kit]['triangles_after'] += triangles(o)
        before += was * n
        after += triangles(o) * n
    bpy.ops.export_scene.gltf(filepath=made, export_format='GLB', export_yup=True, export_apply=False, export_texcoords=True, export_normals=True,
                              export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_animations=False)
    quantize(made)
    again = load(made)
    if names(again) != original:
        raise RuntimeError(f'{name}: names or materials changed: {set(original) ^ set(names(again))}')
    report['kits'][name] = {'parts': parts, 'placed_triangles_before': before, 'placed_triangles_after': after,
                            'bytes_before': os.path.getsize(source), 'bytes_after': os.path.getsize(made), 'reimported_meshes': len(again)}
    if pictures:
        os.makedirs(pictures, exist_ok=True)
        photograph(source, made, sorted(parts), pictures)
added = sum(k['placed_triangles_after'] - k['placed_triangles_before'] for k in report['kits'].values())
report['added_placed_triangles'] = added
if added > 16_000:
    raise RuntimeError(f'rounded parts add {added} triangles')
json.dump(report, open(os.path.join(out, 'build_report.json'), 'w'), indent=1)
print(json.dumps(report, indent=1))
