"""The light of the platform at night, worked out by Blender (Cycles) and kept in pictures for the realism edition.

What the game draws at night today is an estimate: one top-down map of where lamps shine, no shadow of anything
on anything, no light thrown back from the deck. Here Cycles follows the light of every lamp of the platform
(the lamp places of platform_layout.json), of the flare and of the night sky, with its shadows and with what
the steel, the decks and the rooms throw back, and stores what arrives on every surface of the platform model.

    python -I bake.py <public/assets3d> <out folder> <master folder> [size] [samples]

out/platform_main.glb   the platform model of the simulator, unchanged but for a second set of UV coordinates
                        (TEXCOORD_1) and, on every node that has them, extras.bake = which picture
out/bake_0.webp         light on the decks, rooms and machines; out/bake_1.webp light on the jacket and below
out/bake_*_mobile.webp  the same at half the size
master/bake_*.png       16-bit, at the full size: what was worked out, before it is made smaller
out/bake_report.json    sizes, lamps, samples, time

A picture holds sqrt(light / RANGE) per colour; the game takes the square again. ILLUSTRATIVE (Class C):
the lamp powers are chosen for the picture, not taken from a lamp, and nothing here is a lighting calculation
of a real installation. No AI service is called.
"""
import json
import math
import os
import struct
import sys
import time

import bpy
import bmesh  # noqa: E402  (after bpy)
from bpy_extras.bmesh_utils import bmesh_linked_uv_islands
import numpy as np
from mathutils import Matrix, Quaternion, Vector

ASSETS, OUT, MASTER = (os.path.abspath(a) for a in sys.argv[1:4])
SIZE = int(sys.argv[4]) if len(sys.argv) > 4 else 4096
SAMPLES = int(sys.argv[5]) if len(sys.argv) > 5 else 256
RANGE = 4.0
SKIP = ('Lamp', 'Site_Window', 'Glass_Clear')  # light and glass: drawn as they are
OWN = ('rooms__', 'leaf__')  # rooms and doors that the game hides and draws itself: they only cast shadows here
LOWER = ('jacket', 'piles', 'pipes_sea', 'landing', 'flare', 'helideck', 'bridge')  # the second picture
os.makedirs(OUT, exist_ok=True)
os.makedirs(MASTER, exist_ok=True)
start = time.time()
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # three.js (y up) -> Blender (z up)


def g(p):
    return Vector((p[0], -p[2], p[1]))


def read_glb(path):
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + n])
    off = 20 + n
    ln = struct.unpack('<I', b[off:off + 4])[0]
    return j, b[off + 8:off + 8 + ln]


TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def accessor(j, data, k):
    a = j['accessors'][k]
    v = j['bufferViews'][a['bufferView']]
    t, w = TYPES[a['componentType']], WIDTH[a['type']]
    stride = v.get('byteStride', 0)
    base = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    if stride and stride != np.dtype(t).itemsize * w:
        raw = np.frombuffer(data, dtype=np.uint8, count=stride * a['count'], offset=base).reshape(a['count'], stride)
        return raw[:, :np.dtype(t).itemsize * w].copy().view(t).reshape(a['count'], w), a
    return np.frombuffer(data, dtype=t, count=a['count'] * w, offset=base).reshape(a['count'], w).copy(), a


# --- the platform, as the simulator has it -----------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
MAIN = os.path.join(ASSETS, 'offshore', 'platform_main.glb')
bpy.ops.import_scene.gltf(filepath=MAIN, merge_vertices=False)
main = [o for o in bpy.data.objects if o.type == 'MESH']
for o in main:
    o['source'] = 'main'
gj, gbin = read_glb(MAIN)
known = {m['name'] for m in gj['meshes']}


def kit_instances(kit_file, manifest):
    """Everything that the simulator puts on the platform as copies: it casts shadows and throws light back here too."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=kit_file)
    parts = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    plan = json.load(open(manifest))
    made = 0
    for o in parts:
        kit = o.name.split('__')[0]
        if kit not in plan['kits']:
            continue
        for p in plan['kits'][kit]['instances']:
            m = Matrix.Translation(Vector(p[:3])) @ Quaternion((p[6], p[3], p[4], p[5])).to_matrix().to_4x4() @ Matrix.Scale(p[7], 4)
            c = bpy.data.objects.new(o.name + '_copy', o.data)
            c.matrix_world = C @ m @ C.inverted() @ o.matrix_world
            bpy.context.scene.collection.objects.link(c)
            made += 1
    for o in parts:
        bpy.data.objects.remove(o)
    return made


copies = 0
for kit_file, manifest in (('platform_kit.glb', 'platform_details.json'), ('offshore_kit.glb', 'platform_shared.json'), ('../models/detail_kit.glb', 'platform_fittings.json')):
    copies += kit_instances(os.path.join(ASSETS, 'offshore', kit_file), os.path.join(ASSETS, 'offshore', manifest))
added = os.path.join(OUT, 'structure.glb')  # the pipework that this edition adds, if it has been made
if os.path.exists(added):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=added)
    copies += len([o for o in bpy.data.objects if o not in before and o.type == 'MESH'])

# --- materials for the light: the colours of the model, no metal (metal throws no diffuse light back) --------------


def material(name, colour=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputMaterial')
    if name == 'bake_Lamp':
        e = t.nodes.new('ShaderNodeEmission')
        e.inputs['Color'].default_value = (1.0, 0.86, 0.62, 1)
        e.inputs['Strength'].default_value = 4.0
        t.links.new(e.outputs[0], out.inputs['Surface'])
        return m
    if name in ('bake_Site_Window', 'bake_Glass_Clear'):
        s = t.nodes.new('ShaderNodeBsdfTransparent')
        s.inputs['Color'].default_value = (0.75, 0.8, 0.82, 1)
        t.links.new(s.outputs[0], out.inputs['Surface'])
        return m
    p = t.nodes.new('ShaderNodeBsdfPrincipled')
    p.inputs['Metallic'].default_value = 0.0
    p.inputs['Roughness'].default_value = 0.7
    if colour is None:
        a = t.nodes.new('ShaderNodeVertexColor')
        a.layer_name = 'Color'
        t.links.new(a.outputs['Color'], p.inputs['Base Color'])
    else:
        p.inputs['Base Color'].default_value = (*colour, 1)
    surface = p.outputs[0]
    if name == 'bake_Grating':  # light goes through most of a grating
        mix, hole = t.nodes.new('ShaderNodeMixShader'), t.nodes.new('ShaderNodeBsdfTransparent')
        mix.inputs['Fac'].default_value = 0.45
        t.links.new(hole.outputs[0], mix.inputs[1])
        t.links.new(p.outputs[0], mix.inputs[2])
        surface = mix.outputs[0]
    t.links.new(surface, out.inputs['Surface'])
    return m


mats = {}
grey = material('bake_other', (0.32, 0.31, 0.29))
for o in bpy.data.objects:
    if o.type != 'MESH':
        continue
    for slot in o.material_slots:
        base = slot.material.name.split('.')[0] if slot.material else 'other'
        if o.get('source') != 'main':
            slot.material = grey
            continue
        if base not in mats:
            mats[base] = material('bake_' + base)
        slot.material = mats[base]
    if o.get('source') == 'main' and o.name.split('.')[0].startswith('static') and any(s in o.name for s in ('Lamp',)):
        o.visible_shadow = False  # the lamp glass does not shade its own lamp

bake = [o for o in main if not any(o.name.endswith('__' + s) for s in SKIP) and not o.name.startswith(OWN) and len(o.data.polygons)]
group = {o.name: (1 if o.name.split('__')[0] in LOWER else 0) for o in bake}

# --- second UV set: every surface its own place in one of two pictures, in proportion to its size ---------------


def edit(objs):
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')


def uvs(o):
    uv = np.empty(len(o.data.loops) * 2, np.float32)
    o.data.uv_layers['Bake'].data.foreach_get('uv', uv)
    return uv.reshape(-1, 2)


def unwrap(objs):
    bpy.context.scene.tool_settings.use_uv_select_sync = True
    for o in objs:
        uv = o.data.uv_layers.get('Bake') or o.data.uv_layers.new(name='Bake')
        o.data.uv_layers.active = uv
        edit([o])
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        if np.ptp(uvs(o)) < 1e-6:
            raise RuntimeError('no UV for ' + o.name)
    edit(objs)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    pack(objs)


def pack(objs):
    """Shelf packing of all islands of all objects into the unit square, one scale for all, a margin of some pixels."""
    islands = []  # (object, loop index array, uv min, size)
    meshes = []
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        layer = bm.loops.layers.uv['Bake']
        bm.faces.ensure_lookup_table()
        uv = uvs(o)
        for faces in bmesh_linked_uv_islands(bm, layer):
            loops = np.array([l.index for f in faces for l in f.loops], np.int64)
            p = uv[loops]
            lo, hi = p.min(axis=0), p.max(axis=0)
            islands.append((len(meshes), loops, lo, np.maximum(hi - lo, 1e-6)))
        meshes.append((o, uv))
        bm.free()
    area = sum(float(i[3][0] * i[3][1]) for i in islands)
    side = math.sqrt(area / 0.72)
    for _ in range(200):
        margin = side * 4.0 / SIZE
        x = y = row = 0.0
        place = []
        for k in sorted(range(len(islands)), key=lambda k: (-min(islands[k][3]), -max(islands[k][3]))):
            w, h = islands[k][3]
            turn = h > w
            if turn:
                w, h = h, w
            if x + w + margin > side:
                x, y, row = 0.0, y + row + margin, 0.0
            place.append((k, x + margin * 0.5, y + margin * 0.5, turn))
            x += w + margin
            row = max(row, h)
        if y + row + margin <= side:
            break
        side *= 1.02
    for k, px, py, turn in place:
        m, loops, lo, size = islands[k]
        p = meshes[m][1][loops] - lo
        if turn:
            p = np.stack([p[:, 1], size[0] - p[:, 0]], axis=1)
        meshes[m][1][loops] = (p + (px, py)) / side
    for o, uv in meshes:
        o.data.uv_layers['Bake'].data.foreach_set('uv', uv.ravel())
    print('packed', len(islands), 'islands of', len(objs), 'objects, filled', round(area / side / side, 2), flush=True)


for k in (0, 1):
    unwrap([o for o in bake if group[o.name] == k])

# --- lamps of the platform (model coordinates of three.js, as in platform_layout.json) ----------------------------
lay = json.load(open(os.path.join(ASSETS, 'offshore', 'platform_layout.json')))
WARM = (1.0, 0.82, 0.55)


def lamp(kind, at, power, colour=WARM, radius=0.12, aim=None, angle=None):
    d = bpy.data.lights.new('lamp', kind)
    d.energy, d.color, d.shadow_soft_size = power, colour, radius
    if kind == 'SPOT':
        d.spot_size, d.spot_blend = angle, 0.5
    o = bpy.data.objects.new('lamp', d)
    o.location = g(at)
    if aim is not None:
        o.rotation_euler = Vector(g(aim)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)


lamps = 0
for p in lay['lamps']:  # floodlights high up, aimed down and in
    lamp('SPOT', p, 9000, aim=[p[0] < 0 and 0.5 or -0.5, -1, -math.copysign(0.6, p[2])], angle=math.radians(95), radius=0.35)
    lamps += 1
REAL = [(0.5, 12.6, 5.2)]  # lamps that ../lighting.js lights in the game itself, with shadows that move
for key, power, drop in (('lowLamps', 260, 0.18), ('highLamps', 260, 0.18), ('wallLamps', 120, 0.0), ('roomLamps', 140, 0.12)):
    for p in lay[key]:
        if any(math.dist(p, r) < 1.0 for r in REAL):
            continue
        lamp('POINT', [p[0], p[1] - drop, p[2]], power, colour=(1.0, 0.74, 0.42) if key == 'wallLamps' else (1.0, 0.93, 0.82) if key == 'roomLamps' else WARM)
        lamps += 1
f = lay['flare']
lamp('POINT', [f[0] + 1.2, f[1] + 2.5, f[2]], 60000, colour=(1.0, 0.5, 0.16), radius=2.5)
world = bpy.data.worlds.new('night')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.010, 0.017, 0.032, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
bpy.context.scene.world = world

# --- bake ---------------------------------------------------------------------------------------------------------
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
sc.cycles.max_bounces = 4
sc.cycles.diffuse_bounces = 3
sc.cycles.glossy_bounces = 0
sc.cycles.transparent_max_bounces = 6
sc.render.bake.margin = 2
sc.render.bake.margin_type = 'EXTEND'
sc.render.bake.use_pass_direct = True
sc.render.bake.use_pass_indirect = True
sc.render.bake.use_pass_color = False


def denoise(image):
    """OIDN of the compositor over the baked picture: the noise of the samples, not the light, goes."""
    sc.use_nodes = True
    t = sc.node_tree
    t.nodes.clear()
    i, d, c = t.nodes.new('CompositorNodeImage'), t.nodes.new('CompositorNodeDenoise'), t.nodes.new('CompositorNodeComposite')
    i.image = image
    d.prefilter = 'NONE'
    t.links.new(i.outputs['Image'], d.inputs['Image'])
    t.links.new(d.outputs['Image'], c.inputs['Image'])
    sc.render.resolution_x = sc.render.resolution_y = image.size[0]
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.view_settings.view_transform = 'Standard'
    path = os.path.join(MASTER, image.name + '_denoised.exr')
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    out = bpy.data.images.load(path)
    w, h = out.size
    px = np.empty(w * h * 4, np.float32)
    out.pixels.foreach_get(px)
    bpy.data.images.remove(out)
    os.remove(path)
    return px.reshape(h, w, 4)[..., :3]


GAME = 2048  # the largest picture that the game reads


def shrink(rgb):
    n = rgb.shape[0] // 2
    return rgb[:n * 2, :n * 2].reshape(n, 2, n, 2, 3).mean(axis=(1, 3))


def save(name, rgb, path, kind, quality=92):
    n = rgb.shape[0]
    rgba = np.ones((n, rgb.shape[1], 4), dtype=np.float32)
    rgba[..., :3] = rgb
    image = bpy.data.images.new(name, rgb.shape[1], n, alpha=True, float_buffer=kind == 'PNG')
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw, image.file_format = path, kind
    if kind == 'PNG':
        sc.render.image_settings.color_depth = '16'
        image.save()
    else:
        image.save(quality=quality)
    bpy.data.images.remove(image)


report = {'class': 'C (illustrative)', 'size': SIZE, 'samples': SAMPLES, 'range': RANGE, 'lamps': lamps, 'occluders': copies, 'pictures': []}
for k in (0, 1):
    size = SIZE if k == 0 else SIZE // 2
    img = bpy.data.images.new('bake_%d' % k, size, size, float_buffer=True)
    for m in mats.values():
        t = m.node_tree
        n = t.nodes.get('bake target') or t.nodes.new('ShaderNodeTexImage')
        n.name, n.image = 'bake target', img
        t.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT')
    objs = [o for o in bake if group[o.name] == k]
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    t0 = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer='Bake', use_clear=True, margin=2, margin_type='EXTEND')
    light = denoise(img)
    light = np.clip(light, 0, None)
    save('bake_%d_master' % k, np.clip(light / RANGE, 0, 1), os.path.join(MASTER, 'bake_%d.png' % k), 'PNG')
    code = np.sqrt(np.clip(light / RANGE, 0, 1))
    while code.shape[0] > GAME:
        code = shrink(code)
    save('bake_%d' % k, code, os.path.join(OUT, 'bake_%d.webp' % k), 'WEBP')
    save('bake_%d_mobile' % k, shrink(code), os.path.join(OUT, 'bake_%d_mobile.webp' % k), 'WEBP', 88)
    report['pictures'].append({'atlas': k, 'objects': len(objs), 'size': size, 'seconds': round(time.time() - t0), 'mean': float(light.mean()), 'p99': float(np.percentile(light, 99)),
                               'bytes': os.path.getsize(os.path.join(OUT, 'bake_%d.webp' % k)), 'mobile_bytes': os.path.getsize(os.path.join(OUT, 'bake_%d_mobile.webp' % k))})
    print('baked', report['pictures'][-1], flush=True)

# --- the model again, with the second UV set: everything else of it as it was --------------------------------------
by_name = {o.name: o for o in bake}
chunks, views, accs = [], [], []


def put(arr, target=None):
    data = arr.tobytes()
    pad = (4 - len(data) % 4) % 4
    off = sum(len(c) for c in chunks)
    chunks.append(data + b'\0' * pad)
    v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target:
        v['target'] = target
    views.append(v)
    return len(views) - 1


def add_accessor(arr, like, target=None):
    a = {k: like[k] for k in ('componentType', 'type', 'normalized') if k in like}
    a.update({'bufferView': put(arr, target), 'count': int(arr.shape[0])})
    if a['type'] == 'VEC3' and a['componentType'] == 5126:
        a['min'], a['max'] = arr.min(axis=0).tolist(), arr.max(axis=0).tolist()
    accs.append(a)
    return len(accs) - 1


new = json.loads(json.dumps(gj))
mesh_node = {}
for ni, nd in enumerate(new['nodes']):
    if 'mesh' in nd:
        mesh_node[nd['mesh']] = ni
check = []
for mi, m in enumerate(new['meshes']):
    o = by_name.get(m['name']) or by_name.get(new['nodes'][mesh_node[mi]].get('name'))
    for pr in m['primitives']:
        attrs = {k: accessor(gj, gbin, v) for k, v in pr['attributes'].items()}
        idx, ia = accessor(gj, gbin, pr['indices'])
        if o is None or len(m['primitives']) > 1:  # glass and lamps: as they were
            for k, (arr, like) in attrs.items():
                pr['attributes'][k] = add_accessor(arr, like, 34962)
            pr['indices'] = add_accessor(idx.astype(np.uint32 if idx.max() > 65535 else np.uint16), {'componentType': 5125 if idx.max() > 65535 else 5123, 'type': 'SCALAR'}, 34963)
            continue
        me = o.data
        n = len(me.loops)
        corner = np.empty(n, np.int64)
        me.loops.foreach_get('vertex_index', corner)
        uv = np.empty(n * 2, np.float32)
        me.uv_layers['Bake'].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        uv[:, 1] = 1.0 - uv[:, 1]
        q = np.round(uv * 131072).astype(np.int64)
        key = corner * (1 << 40) + q[:, 0] * (1 << 20) + q[:, 1]
        uniq, first, inv = np.unique(key, return_index=True, return_inverse=True)
        vert = corner[first]
        for k, (arr, like) in attrs.items():
            pr['attributes'][k] = add_accessor(np.ascontiguousarray(arr[vert]), like, 34962)
        pr['attributes']['TEXCOORD_1'] = add_accessor(np.ascontiguousarray(uv[first]), {'componentType': 5126, 'type': 'VEC2'}, 34962)
        tri = inv.astype(np.uint32)
        pr['indices'] = add_accessor(tri if len(uniq) > 65535 else tri.astype(np.uint16), {'componentType': 5125 if len(uniq) > 65535 else 5123, 'type': 'SCALAR'}, 34963)
        nd = new['nodes'][mesh_node[mi]]
        nd.setdefault('extras', {})['bake'] = group[o.name]
        check.append((m['name'], int(idx.size // 3), int(tri.size // 3), int(len(uniq)), int(idx.max() + 1)))
new['accessors'], new['bufferViews'] = accs, views
body = b''.join(chunks)
new['buffers'] = [{'byteLength': len(body)}]
js = json.dumps(new, separators=(',', ':')).encode()
js += b' ' * ((4 - len(js) % 4) % 4)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(body)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(body), 0x004E4942) + body
open(os.path.join(OUT, 'platform_main.glb'), 'wb').write(glb)
lost = [c for c in check if c[1] != c[2]]
report.update({'model_bytes': len(glb), 'source_bytes': os.path.getsize(MAIN), 'meshes_with_light': len(check), 'triangles': sum(c[2] for c in check),
               'triangles_before': sum(c[1] for c in check), 'vertices': sum(c[3] for c in check), 'vertices_before': sum(c[4] for c in check), 'meshes_changed_triangles': lost, 'seconds': round(time.time() - start)})
json.dump(report, open(os.path.join(OUT, 'bake_report.json'), 'w'), indent=1)
print(json.dumps({k: v for k, v in report.items() if k != 'pictures'}))
