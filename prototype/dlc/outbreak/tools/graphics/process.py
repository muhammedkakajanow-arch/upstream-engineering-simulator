"""Stages D, E and F: Blender builds the captured scene, gives it a material library, exports and checks GLB
packages and renders every view that the game photographed, with the same camera.

    blender -b --factory-startup --python-exit-code 1 -P process.py -- <capture folder> <out folder> <way>

SAMPLES (48), SCALE (1.0) and ONLY (view ids) make quick runs while working on the script.
Nothing is downloaded, no outside service is used; everything random has a fixed seed.
"""
import json
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import classify  # noqa: E402
import detail  # noqa: E402

CAPTURE, OUT, WAY = sys.argv[sys.argv.index('--') + 1:][:3]
SAMPLES = int(os.environ.get('SAMPLES', 48))
SCALE = float(os.environ.get('SCALE', 1.0))
ONLY = [x for x in os.environ.get('ONLY', '').split(',') if x]
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # three.js is y up, Blender z up


def load(way):
    with open(os.path.join(CAPTURE, way + '.json')) as f:
        return json.load(f)


def v3(p):
    """A point of three.js in Blender."""
    return Vector((p[0], -p[2], p[1]))


def srgb_to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 0), 1 / 2.4) - 0.055)


# ------------------------------------------------------------------ pictures
IMAGES = {}
TEXDIR = os.path.join(OUT, 'work', 'textures', WAY)


def image_from(name, rgb, data=False):
    """rgb: HxWx3 in 0..1 with row 0 at v = 0. Written as a file, so that .blend and GLB carry it."""
    if name in IMAGES:
        return IMAGES[name]
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    if data:
        img.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = os.path.join(TEXDIR, name.replace('/', '_') + '.png')
    img.file_format = 'PNG'
    img.save()
    img.pack()
    IMAGES[name] = img
    return img


def read_texture(file):
    img = bpy.data.images.load(os.path.join(CAPTURE, 'tex', file))
    img.colorspace_settings.name = 'Non-Color'  # the numbers as they are in the file
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)


def resample(a, h, w):
    return a[(np.arange(h) * a.shape[0]) // h][:, (np.arange(w) * a.shape[1]) // w]


DETAILS = {}


def details(cls):
    if cls not in DETAILS:
        DETAILS[cls] = detail.build(cls)
    return DETAILS[cls]


def class_pictures(cls):
    colour, rough, metal, normal = details(cls)
    orm = np.stack([np.ones_like(rough), rough, metal], axis=-1)
    # the colour picture stores half of the factor, so that it can also brighten; vertex colours carry the other half
    return (image_from(cls + '_colour', linear_to_srgb(colour / 1.6)), image_from(cls + '_orm', orm, data=True), image_from(cls + '_normal', normal, data=True))


def combined_pictures(cls, src, textures):
    """The game's own surface pictures with the library's detail baked in, so that the surface keeps its identity."""
    base = read_texture(textures[src['map']]['file'])
    h, w = base.shape[:2]
    colour, rough, metal, normal = details(cls)
    mixed = srgb_to_linear(base[..., :3]) * resample(colour, h, w) / 1.6
    key = cls + '_' + textures[src['map']]['file'][:8]
    col = image_from(key + '_colour', linear_to_srgb(mixed))
    r, m = resample(rough, h, w), resample(metal, h, w)
    if src['roughnessMap']:
        arm = resample(read_texture(textures[src['roughnessMap']]['file']), h, w)
        r = np.clip(arm[..., 1] * src['roughness'] + (r - detail.CLASSES[cls][1]), 0.05, 1)
        m = np.clip(arm[..., 2] * src['metalness'], 0, 1)
    orm = image_from(key + '_orm', np.stack([np.ones_like(r), r, m], axis=-1), data=True)
    nor = image_from(cls + '_normal', normal, data=True)
    if src['normalMap']:
        a = resample(read_texture(textures[src['normalMap']]['file']), h, w)[..., :3] * 2 - 1
        b = resample(normal, h, w) * 2 - 1
        n = np.stack([a[..., 0] * src['normalScale'] + b[..., 0], a[..., 1] * src['normalScale'] + b[..., 1], np.maximum(a[..., 2], 0.05) * b[..., 2]], axis=-1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        nor = image_from(key + '_normal', n * 0.5 + 0.5, data=True)
    return col, orm, nor


# ------------------------------------------------------------------ materials
MATERIALS = {}


def new_material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']


def pbr_material(key, name, cls, pictures, one_sided):
    """Exportable part: colour picture x vertex colour, roughness and metalness picture, normal map."""
    key = f'{key}|{one_sided}'
    if key in MATERIALS:
        return MATERIALS[key]
    m, nodes, links, p = new_material(name)
    colour, orm, normal = pictures
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = colour
    attr = nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Color'
    mix = nodes.new('ShaderNodeMix')
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    links.new(tex.outputs['Color'], mix.inputs['A'])
    links.new(attr.outputs['Color'], mix.inputs['B'])
    links.new(mix.outputs['Result'], p.inputs['Base Color'])
    pic = nodes.new('ShaderNodeTexImage')
    pic.image = orm
    sep = nodes.new('ShaderNodeSeparateColor')
    links.new(pic.outputs['Color'], sep.inputs['Color'])
    links.new(sep.outputs['Green'], p.inputs['Roughness'])
    links.new(sep.outputs['Blue'], p.inputs['Metallic'])
    nt = nodes.new('ShaderNodeTexImage')
    nt.image = normal
    nm = nodes.new('ShaderNodeNormalMap')
    links.new(nt.outputs['Color'], nm.inputs['Color'])
    links.new(nm.outputs['Normal'], p.inputs['Normal'])
    m['surface_class'] = cls
    m.use_backface_culling = one_sided
    MATERIALS[key] = m
    return m


def plain_material(key, name, src, textures, glass=False):
    """Glass, water and everything that shines by itself."""
    if key in MATERIALS:
        return MATERIALS[key]
    m, nodes, links, p = new_material(name)
    m.use_backface_culling = src['side'] == 0
    colour = src['color']
    if glass:
        p.inputs['Base Color'].default_value = (*colour, 1)
        p.inputs['Roughness'].default_value = max(0.03, src['roughness'])
        p.inputs['Alpha'].default_value = src['opacity'] if src['transparent'] else 1
        p.inputs['Metallic'].default_value = src['metalness']
    else:
        top = max(1.0, max(colour))
        p.inputs['Base Color'].default_value = (0, 0, 0, 1)
        p.inputs['Roughness'].default_value = 0.6
        tint = [c / top for c in colour]
        if name.startswith(('Lamp', 'Site_Window')):  # surfaces of the platform that glow at night
            tint = [1.0, 0.78, 0.48]
            top = 3.0 if name.startswith('Lamp') else 1.3
        p.inputs['Emission Strength'].default_value = top
        p.inputs['Emission Color'].default_value = (*tint, 1)
        if src['map'] and src['map'] in textures:
            tex = nodes.new('ShaderNodeTexImage')
            t = textures[src['map']]
            tex.image = image_from('picture_' + t['file'][:8], read_texture(t['file'])[..., :3])
            links.new(tex.outputs['Color'], p.inputs['Emission Color'])
    MATERIALS[key] = m
    return m


def material_for(data, mat_id, layer=None):
    """-> (material, detail tile in metres or None for UVs of the source, colour factor, source uv transform)"""
    src, textures = data['materials'][mat_id], data['textures']
    name = src['name']
    if layer is None and name in classify.SHINES:
        return plain_material('shine|' + mat_id, name, src, textures), None, None, src
    if name in classify.GLASS or name == 'Outbreak_Puddle':
        if name == 'Outbreak_Puddle':
            src = dict(src, color=[0.006, 0.008, 0.009], roughness=0.04, opacity=0.65, transparent=True)
        return plain_material('glass|' + name, name, src, textures, glass=True), None, None, None
    cls = classify.surface_class(name, layer)
    one_sided = src['side'] == 0
    mapped = layer is None and src['map'] in textures
    if mapped:
        key = 'map|' + cls + '|' + textures[src['map']]['file']
        return pbr_material(key, f'{name}__{cls}', cls, combined_pictures(cls, src, textures), one_sided), None, src['color'], src
    factor = None if layer is not None else src['color']
    m = pbr_material('class|' + cls, 'offshore_' + cls, cls, class_pictures(cls), one_sided)
    return m, detail.CLASSES[cls][0], factor, None


# ------------------------------------------------------------------ geometry
DTYPES = {'Float32Array': np.float32, 'Uint32Array': np.uint32, 'Uint16Array': np.uint16}
MESHES = {}


def read_geometry(geo):
    with open(os.path.join(CAPTURE, 'geo', geo['id'] + '.bin'), 'rb') as f:
        raw = f.read()
    out, at = {}, 0
    for name, kind, length in geo['head']:
        t = DTYPES[kind]
        out[name] = np.frombuffer(raw, t, length, at)
        at += length * t().itemsize
    return out


def part_twins(pos, faces):
    """A sheet that is to be seen from both sides is two triangles in one place. A path tracer shades each with the
    other and both turn black, so each is moved 0.7 mm to the side it looks to."""
    corners = np.round(pos[faces].astype(np.float64), 4)
    order = np.lexsort((corners[..., 2], corners[..., 1], corners[..., 0]), axis=1)
    keys = np.take_along_axis(corners, order[..., None], axis=1).reshape(len(faces), 9)
    _, inverse, count = np.unique(keys, axis=0, return_inverse=True, return_counts=True)
    twin = count[inverse.ravel()] > 1
    if not twin.any():
        return pos
    f = faces[twin]
    normal = np.cross(pos[f[:, 1]] - pos[f[:, 0]], pos[f[:, 2]] - pos[f[:, 0]])
    normal /= np.maximum(np.linalg.norm(normal, axis=1), 1e-9)[:, None]
    move = np.zeros_like(pos)
    for k in range(3):
        np.add.at(move, f[:, k], normal)
    move /= np.maximum(np.linalg.norm(move, axis=1), 1e-9)[:, None]
    return (pos + move * 0.0007).astype(np.float32)


def build_mesh(data, obj):
    geo = obj['geometry']
    key = (geo['id'], tuple(obj['materials']))
    if key in MESHES:
        return MESHES[key]
    g = read_geometry(geo)
    pos = g['pos'].reshape(-1, 3)
    faces = g['index'].reshape(-1, 3)
    n, nf = len(pos), len(faces)
    pos = part_twins(pos, faces)
    me = bpy.data.meshes.new(obj['name'])
    me.vertices.add(n)
    me.vertices.foreach_set('co', pos.ravel())
    me.loops.add(nf * 3)
    me.loops.foreach_set('vertex_index', faces.ravel().astype(np.int32))
    me.polygons.add(nf)
    me.polygons.foreach_set('loop_start', np.arange(0, nf * 3, 3, dtype=np.int32))
    me.update(calc_edges=True)
    base = g['col'].reshape(-1, 3) if 'col' in g else np.ones((n, 3), np.float32)
    layer = g.get('layer')
    face_layer = layer[faces[:, 0]].astype(int) if layer is not None else None
    loops = faces.ravel()
    normal = np.cross(pos[faces[:, 1]] - pos[faces[:, 0]], pos[faces[:, 2]] - pos[faces[:, 0]])
    axis = np.argmax(np.abs(normal), axis=1)  # for UVs made here: the side a face looks to
    other = np.array([[2, 1], [0, 2], [0, 1]])[axis]
    colour = np.ones((nf * 3, 4), np.float32)
    uv = np.zeros((nf * 3, 2), np.float32)
    index = np.zeros(nf, np.int32)
    slots = []
    keys = [(int(p), int(q)) for p, q in zip(g['part'], face_layer if face_layer is not None else np.full(nf, -1))]
    for k in sorted(set(keys)):
        sel = np.array([x == k for x in keys])
        part, lay = k
        mat, tile, factor, src = material_for(data, obj['materials'][min(part, len(obj['materials']) - 1)], None if lay < 0 else lay)
        index[sel] = len(slots)
        slots.append(mat)
        lsel = np.repeat(sel, 3)
        verts = loops[lsel]
        c = base[verts].copy()
        if factor is not None:
            c *= np.array(factor, np.float32)
        if 'surface_class' in mat:
            c *= 1.6  # the colour pictures store a factor divided by 1.6
        colour[lsel, :3] = c
        if tile is None and 'uv' in g:
            st = g['uv'].reshape(-1, 2)[verts]
            if src and src.get('map') in data['textures']:
                t = data['textures'][src['map']]
                st = st * np.array(t['repeat'], np.float32) + np.array(t['offset'], np.float32)
        elif lay >= 0 and 'uv' in g:
            st = g['uv'].reshape(-1, 2)[verts]  # the rooms count their own tiles, in metres of the layer
        else:
            ax = np.repeat(other[sel], 3, axis=0)
            st = np.take_along_axis(pos[verts], ax, axis=1) / (tile or 1.0)
        # places in a picture that fall together (drapes, sheets) give a normal map no direction: a black surface
        tri = st.reshape(-1, 3, 2)
        e1, e2 = tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]
        flat = np.repeat(np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) < 1e-7, 3)
        if flat.any():
            ax = np.repeat(other[sel], 3, axis=0)
            st = np.where(flat[:, None], np.take_along_axis(pos[verts], ax, axis=1) / (tile or 1.0), st)
        uv[lsel] = st
    for m in slots:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', index)
    col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    col.data.foreach_set('color', colour.ravel())
    me.color_attributes.active_color = col
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.ravel())
    me.polygons.foreach_set('use_smooth', np.ones(nf, bool))
    nor = g['nor'].reshape(-1, 3).astype(np.float64)
    length = np.linalg.norm(nor, axis=1)
    nor[length < 0.5] = (0, 1, 0)
    nor /= np.linalg.norm(nor, axis=1)[:, None]
    me.normals_split_custom_set_from_vertices(nor.tolist())
    MESHES[key] = (me, int(np.sum(length < 0.5)))
    return MESHES[key]


def matrix_of(flat):
    return TO_BLENDER @ Matrix([[flat[c * 4 + r] for c in range(4)] for r in range(4)])


def build_scene(data):
    """-> {uuid: [objects]}, {uuid: entry}; still meshes also get what the manifests need."""
    boat = {o['parent'] for o in data['objects'] if any(data['materials'][m]['name'] == 'Outbreak_BoatLamp' for m in o['materials'])}
    seen = set()
    for view in data['views']:
        seen.update(view['visible'])
    built, entries, bad_normals = {}, {}, 0
    for obj in data['objects']:
        names = [data['materials'][m]['name'] for m in obj['materials']]
        entry = dict(obj, material_names=names, dynamic=classify.dynamic(obj, names, boat), visible_somewhere=obj['uuid'] in seen)
        entries[obj['uuid']] = entry
        if set(names) & classify.NOT_BUILT:
            entry['not_built'] = 'a soft effect of the game; real shadows take its place'
            continue
        if not entry['visible_somewhere'] and not obj['name'].startswith('room_'):
            entry['not_built'] = 'not drawn in any captured view (hidden by the game, or a variant for another state)'
            continue
        me, bad = build_mesh(data, obj)
        bad_normals += bad
        matrices = obj.get('instances') or [obj['matrix']]
        made = []
        for i, m in enumerate(matrices):
            ob = bpy.data.objects.new(obj['name'] if len(matrices) == 1 else f"{obj['name']}.{i:03d}", me)
            ob.matrix_world = matrix_of(m)
            ob['source_path'] = '/'.join(obj['path'])
            bpy.context.scene.collection.objects.link(ob)
            made.append(ob)
        built[obj['uuid']] = made
    return built, entries, bad_normals


def bevel_equipment(built, entries):
    """Real bevels and weighted normals on small still equipment, where a few triangles go a long way."""
    done = set()
    for uuid, obs in built.items():
        e = entries[uuid]
        if e['dynamic'] or not e['name'].startswith(classify.BEVELLED):
            continue
        for ob in obs:
            mod = ob.modifiers.new('bevel', 'BEVEL')
            mod.width, mod.segments, mod.limit_method, mod.angle_limit = 0.006, 1, 'ANGLE', math.radians(50)
            mod.use_clamp_overlap, mod.harden_normals = True, False
        me = obs[0].data
        if me.name in done:
            continue
        done.add(me.name)
    return len(done)


# ------------------------------------------------------------------ export
def select(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:
        ob.hide_set(False)
        ob.select_set(True)


def evaluated_triangles(ob, deps):
    ev = ob.evaluated_get(deps)
    me = ev.to_mesh()
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    ev.to_mesh_clear()
    return n


def bounds(objects):
    pts = [ob.matrix_world @ Vector(c) for ob in objects for c in ob.bound_box]
    return [min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)]


def export_packages(packages):
    """packages: {path: [objects]} -> what each file must hold, for the check."""
    deps = bpy.context.evaluated_depsgraph_get()
    expected = {}
    for path, objects in packages.items():
        if not objects:
            continue
        file = os.path.join(OUT, 'GLB', path + '.glb')
        os.makedirs(os.path.dirname(file), exist_ok=True)
        select(objects)
        bpy.ops.export_scene.gltf(filepath=file, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                                  export_image_format='JPEG', export_jpeg_quality=82, export_extras=True, export_cameras=False, export_lights=False)
        low, high = bounds(objects)
        expected[path] = {'objects': len(objects), 'triangles': sum(evaluated_triangles(ob, deps) for ob in objects),
                          'min': low, 'max': high, 'materials': sorted({s.material.name for ob in objects for s in ob.material_slots})}
    return expected


def check_packages(expected):
    """Every file is imported into an empty scene and compared with what went into it."""
    results = {}
    for path, want in expected.items():
        file = os.path.join(OUT, 'GLB', path + '.glb')
        problems = []
        bpy.ops.wm.read_factory_settings(use_empty=True)
        try:
            bpy.ops.import_scene.gltf(filepath=file)
        except Exception as e:  # noqa: BLE001
            results[path] = {'ok': False, 'problems': ['import failed: ' + str(e)[:300]]}
            continue
        meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
        tris, uvless, colourless, nonfinite = 0, 0, 0, 0
        seen = {}
        for ob in meshes:
            me = ob.data
            if me.name not in seen:
                me.calc_loop_triangles()
                co = np.empty(len(me.vertices) * 3, np.float32)
                me.vertices.foreach_get('co', co)
                seen[me.name] = (len(me.loop_triangles), not me.uv_layers, not me.color_attributes, not np.isfinite(co).all(), len(me.vertices))
            t, u, c, f, _ = seen[me.name]
            tris, uvless, colourless, nonfinite = tris + t, uvless + u, colourless + c, nonfinite + f
        mats = {s.material.name for ob in meshes for s in ob.material_slots if s.material}
        images = [i for i in bpy.data.images if i.type == 'IMAGE']
        broken = [i.name for i in images if not (i.size[0] and i.size[1])]
        low, high = bounds(meshes) if meshes else ([0] * 3, [0] * 3)
        drift = max(abs(a - b) for a, b in zip(low + high, want['min'] + want['max']))
        if len(meshes) < want['objects']:
            problems.append(f"objects: {len(meshes)} of {want['objects']}")
        if abs(tris - want['triangles']) > 0.001 * want['triangles'] + 2:
            problems.append(f"triangles: {tris}, expected {want['triangles']}")
        if drift > 0.05:
            problems.append(f'bounds differ by {drift:.3f} m (scale or transforms)')
        if len(mats) < len(want['materials']):
            problems.append(f"materials: {len(mats)} of {len(want['materials'])}")
        if broken:
            problems.append('images without data: ' + ', '.join(broken[:5]))
        if uvless or nonfinite:
            problems.append(f'meshes without UV: {uvless}, with broken numbers: {nonfinite}')
        results[path] = {
            'ok': not problems, 'problems': problems, 'bytes': os.path.getsize(file), 'objects': len(meshes), 'meshes': len(seen), 'triangles': tris,
            'vertices': sum(v[4] for v in seen.values()), 'materials': len(mats), 'textures': len(images), 'meshes_without_vertex_colour': colourless,
            'size_m': [round(high[i] - low[i], 2) for i in (0, 2, 1)], 'largest_texture': max((max(i.size) for i in images), default=0),
        }
        print('checked', path, 'ok' if not problems else problems)
    return results


# ------------------------------------------------------------------ preview only: wear, soft edges, light
def weathering():
    """Effects that only a path tracer has: rounded edges, paint worn off on them, uneven grime. Not part of the GLB."""
    # rounded edges and wear only on solid steel: on thin sheets, cloth and grating the rounding turns surfaces black
    wear = {'painted_steel': (0.55, 0.010), 'weathered_steel': (0.4, 0.010)}
    grime = {'painted_steel': 0.22, 'weathered_steel': 0.28, 'deck_plate': 0.3, 'galvanized': 0.16, 'painted_wall': 0.1, 'vinyl': 0.08, 'ceiling': 0.06, 'tile': 0.06, 'fabric': 0.08}
    for m in bpy.data.materials:
        cls = m.get('surface_class')
        if not cls:
            continue
        nodes, links = m.node_tree.nodes, m.node_tree.links
        p = nodes['Principled BSDF']
        normal = p.inputs['Normal'].links[0].from_socket
        base = p.inputs['Base Color'].links[0].from_socket
        strength, radius = wear.get(cls, (0.0, 0.0))
        geo = nodes.new('ShaderNodeNewGeometry')

        def math_node(op, a, b=None):
            n = nodes.new('ShaderNodeMath')
            n.operation = op
            for i, v in enumerate((a, b)):
                if v is None:
                    continue
                if isinstance(v, (int, float)):
                    n.inputs[i].default_value = v
                else:
                    links.new(v, n.inputs[i])
            return n.outputs[0]

        def noise_node(scale, detail_=4):
            n = nodes.new('ShaderNodeTexNoise')
            n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, detail_
            links.new(geo.outputs['Position'], n.inputs['Vector'])
            return n.outputs['Fac']

        def mix_colour(fac, a, b):
            n = nodes.new('ShaderNodeMix')
            n.data_type = 'RGBA'
            links.new(fac, n.inputs['Factor'])
            links.new(a, n.inputs['A'])
            if isinstance(b, tuple):
                n.inputs['B'].default_value = b
            else:
                links.new(b, n.inputs['B'])
            return n.outputs['Result']

        if radius:
            bevel = nodes.new('ShaderNodeBevel')
            bevel.samples, bevel.inputs['Radius'].default_value = 4, radius
            links.new(normal, bevel.inputs['Normal'])
            links.new(bevel.outputs['Normal'], p.inputs['Normal'])
        colour = base
        if strength:
            edge = nodes.new('ShaderNodeBevel')
            edge.samples, edge.inputs['Radius'].default_value = 4, radius * 1.4
            dot = nodes.new('ShaderNodeVectorMath')
            dot.operation = 'DOT_PRODUCT'
            links.new(edge.outputs['Normal'], dot.inputs[0])
            links.new(geo.outputs['True Normal'], dot.inputs[1])
            sharp = math_node('MULTIPLY', math_node('SUBTRACT', 1.0, dot.outputs['Value']), 9.0)
            patchy = math_node('GREATER_THAN', noise_node(14, 6), 0.53)
            worn = math_node('MINIMUM', math_node('MULTIPLY', math_node('MULTIPLY', sharp, patchy), strength * 2), strength)
            colour = mix_colour(worn, colour, (0.22, 0.20, 0.18, 1))
        amount = grime.get(cls, 0.0)
        if amount:
            cloud = math_node('MULTIPLY', math_node('MAXIMUM', math_node('SUBTRACT', noise_node(0.9, 8), 0.5), 0.0), amount * 7)
            cloud = math_node('MINIMUM', cloud, amount * 2)
            dirty = nodes.new('ShaderNodeMix')
            dirty.data_type, dirty.blend_type = 'RGBA', 'MULTIPLY'
            dirty.inputs['Factor'].default_value = 1.0
            links.new(colour, dirty.inputs['A'])
            dirty.inputs['B'].default_value = (0.55, 0.47, 0.38, 1)
            colour = mix_colour(cloud, colour, dirty.outputs['Result'])
        links.new(colour, p.inputs['Base Color'])


def cull_back_faces():
    """The game does not draw the back of a one-sided surface; rooms are seen through it. Shadows still fall."""
    for m in bpy.data.materials:
        if not (m.use_nodes and m.use_backface_culling):
            continue
        nodes, links = m.node_tree.nodes, m.node_tree.links
        out = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
        shader = out.inputs['Surface'].links[0].from_socket
        geo, ray, both = nodes.new('ShaderNodeNewGeometry'), nodes.new('ShaderNodeLightPath'), nodes.new('ShaderNodeMath')
        both.operation = 'MULTIPLY'
        links.new(geo.outputs['Backfacing'], both.inputs[0])
        links.new(ray.outputs['Is Camera Ray'], both.inputs[1])
        clear, mix = nodes.new('ShaderNodeBsdfTransparent'), nodes.new('ShaderNodeMixShader')
        links.new(both.outputs[0], mix.inputs['Fac'])
        links.new(shader, mix.inputs[1])
        links.new(clear.outputs[0], mix.inputs[2])
        links.new(mix.outputs[0], out.inputs['Surface'])


def add_light(name, kind, at, colour, power, size=0.1, aim=None, collection=None, **more):
    light = bpy.data.lights.new(name, kind)
    light.color, light.energy = colour, power
    if kind == 'AREA':
        light.shape = 'RECTANGLE'
        light.size, light.size_y = more.get('sizes', (size, size))
    elif kind == 'SPOT':
        light.spot_size, light.spot_blend, light.shadow_soft_size = math.radians(110), 0.7, size
    elif kind != 'SUN':
        light.shadow_soft_size = size
    ob = bpy.data.objects.new(name, light)
    ob.location = at
    if aim is not None:
        ob.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
    (collection or bpy.context.scene.collection).objects.link(ob)
    return ob


def islands(ob):
    """The separate boxes of a mesh of lamps: (middle, size) in the world."""
    me = ob.data
    parent = list(range(len(me.vertices)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for poly in me.polygons:
        a = find(poly.vertices[0])
        for v in poly.vertices[1:]:
            parent[find(v)] = a
    groups = {}
    for v in me.vertices:
        groups.setdefault(find(v.index), []).append(ob.matrix_world @ v.co)
    out = []
    for pts in groups.values():
        low = Vector([min(p[i] for p in pts) for i in range(3)])
        high = Vector([max(p[i] for p in pts) for i in range(3)])
        out.append(((low + high) / 2, high - low))
    return out


def lamps_of_rooms(view, built, lights):
    for lamp in view['lamps']:
        colour = lamp['colour']
        top = max(colour)
        for ob in built.get(lamp['uuid'], []):
            me = ob.data
            strength = min(top, 2.6) / 2.6
            if top < 0.1:
                continue
            tint = [c / top for c in colour]
            for middle, size in islands(ob):
                amber = tint[2] < 0.5
                add_light('lamp', 'AREA', middle - Vector((0, 0, size.z / 2 + 0.012)), tint, (6 if amber else 34) * strength, aim=(0, 0, -1),
                          sizes=(max(size.x, 0.05), max(size.y, 0.05)), collection=lights)
            del me


def fill_of_dark_rooms(data, view, built, lights):
    """Chapter 2, chapter 3 and Survival have rooms without power: the game keeps them readable with light baked into their points, which a path
    tracer has not got. A weak, cool light under each ceiling takes its place, so the rooms stay dark but can be seen."""
    visible, origin = set(view['visible']), data['origin']
    drawn = {o['name'][5:] for o in data['objects'] if o['name'].startswith('room_') and o['uuid'] in visible}
    for room in data['rooms']:
        if room['id'] in drawn:
            (x0, _, z0), (x1, y1, z1) = room['min'], room['max']
            at = v3(((x0 + x1) / 2 + origin[0], y1 - 0.2, (z0 + z1) / 2 + origin[2]))
            add_light('fill', 'AREA', at, (0.72, 0.82, 1.0), (0.8 if data['way'] == 'below' else 0.6) * (x1 - x0) * (z1 - z0), aim=(0, 0, -1),
                      sizes=((x1 - x0) * 0.6, (z1 - z0) * 0.6), collection=lights)


def lamps_of_platform(data, lights):
    """The floodlights and wall lamps of the platform, where its own layout puts them."""
    layout, origin = data['layout'], data['origin']

    def at(p, drop=0.15):
        return v3((p[0] + origin[0], p[1] - drop, p[2] + origin[2]))

    for p in layout['lamps']:
        add_light('flood', 'SPOT', at(p, 0.4), (1.0, 0.86, 0.62), 6500, 0.35, aim=v3((0.5 if p[0] < 0 else -0.5, -1, -math.copysign(0.6, p[2]))), collection=lights)
    for key, power, colour in (('lowLamps', 190, (1.0, 0.8, 0.55)), ('highLamps', 190, (1.0, 0.8, 0.55)), ('wallLamps', 150, (1.0, 0.72, 0.42)), ('roomLamps', 60, (1.0, 0.9, 0.75))):
        for p in layout.get(key, []):
            add_light(key, 'POINT', at(p), colour, power, 0.12, collection=lights)


def lamps_of_the_jetty(data, lights):
    """The boat landing has no lamp in the layout; a weak one for the pictures, so that it can be read at all."""
    origin = data['origin']
    for x in (2.0, -9.0):
        add_light('jetty', 'POINT', v3((x + origin[0], data['layout']['boatLanding'] + 3.0, -15.5 + origin[2])), (1.0, 0.82, 0.55), 90, 0.15, collection=lights)


def outside_world(data, lights):
    world = bpy.context.scene.world
    nodes, links = world.node_tree.nodes, world.node_tree.links
    nodes.clear()
    out, bg = nodes.new('ShaderNodeOutputWorld'), nodes.new('ShaderNodeBackground')
    coord, sep, ramp = nodes.new('ShaderNodeTexCoord'), nodes.new('ShaderNodeSeparateXYZ'), nodes.new('ShaderNodeValToRGB')
    links.new(coord.outputs['Generated'], sep.inputs[0])
    links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    stops = ramp.color_ramp.elements
    stops[0].position, stops[1].position = 0.0, 0.55
    stops[0].color = (0.010, 0.018, 0.036, 1)
    stops[1].color = (0.0010, 0.0022, 0.0070, 1)
    links.new(ramp.outputs['Color'], bg.inputs['Color'])
    links.new(bg.outputs['Background'], out.inputs['Surface'])
    bg.inputs['Strength'].default_value = 1.0
    add_light('moon', 'SUN', (0, 0, 40), (0.46, 0.6, 1.0), 0.85, aim=(-0.35, 0.45, -0.8), collection=lights)
    # the sea is an effect of the running game: a stand-in for the pictures only, never exported
    if 'sea_stand_in' not in bpy.data.objects:
        me = bpy.data.meshes.new('sea_stand_in')
        z = data['layout']['seaLevel']
        me.from_pydata([(-900, -900, z), (900, -900, z), (900, 900, z), (-900, 900, z)], [], [[0, 1, 2, 3]])
        m, nodes, links, p = new_material('sea_stand_in')
        p.inputs['Base Color'].default_value = (0.004, 0.012, 0.022, 1)
        p.inputs['Roughness'].default_value = 0.16
        geo, noise, bump = nodes.new('ShaderNodeNewGeometry'), nodes.new('ShaderNodeTexNoise'), nodes.new('ShaderNodeBump')
        noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 0.16, 5
        links.new(geo.outputs['Position'], noise.inputs['Vector'])
        links.new(noise.outputs['Fac'], bump.inputs['Height'])
        bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 1.0, 1.4
        links.new(bump.outputs['Normal'], p.inputs['Normal'])
        me.materials.append(m)
        bpy.context.scene.collection.objects.link(bpy.data.objects.new('sea_stand_in', me))


def inside_world():
    world = bpy.context.scene.world
    nodes, links = world.node_tree.nodes, world.node_tree.links
    nodes.clear()
    out, bg = nodes.new('ShaderNodeOutputWorld'), nodes.new('ShaderNodeBackground')
    bg.inputs['Color'].default_value = (0.01, 0.012, 0.016, 1)
    links.new(bg.outputs['Background'], out.inputs['Surface'])


def setup_render():
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    c = scene.cycles
    c.device, c.samples, c.use_denoising, c.use_adaptive_sampling, c.adaptive_threshold = 'CPU', SAMPLES, True, True, 0.02
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = 6, 3, 3, 12
    c.sample_clamp_indirect, c.use_light_tree = 6.0, True
    scene.render.use_persistent_data = False
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    if not scene.world:
        scene.world = bpy.data.worlds.new('world')
    scene.world.use_nodes = True
    # a soft bloom around what shines
    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()
    layers, glare, out = tree.nodes.new('CompositorNodeRLayers'), tree.nodes.new('CompositorNodeGlare'), tree.nodes.new('CompositorNodeComposite')
    glare.glare_type, glare.quality = 'FOG_GLOW', 'HIGH'
    if 'Threshold' in glare.inputs:
        glare.inputs['Threshold'].default_value = 1.6
        glare.inputs['Strength'].default_value = 0.35
    else:
        glare.threshold, glare.mix = 1.6, -0.65
    tree.links.new(layers.outputs['Image'], glare.inputs['Image'])
    tree.links.new(glare.outputs['Image'], out.inputs['Image'])


def render_views(data, built, entries):
    scene = bpy.context.scene
    cam = bpy.data.objects.new('view_camera', bpy.data.cameras.new('view_camera'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    results = []
    for view in data['views']:
        if ONLY and view['id'] not in ONLY:
            continue
        started = time.time()
        visible = set(view['visible'])
        for uuid, obs in built.items():
            hide = uuid not in visible
            for ob in obs:
                ob.hide_render = hide
        lights = bpy.data.collections.new('lights_' + view['id'])
        scene.collection.children.link(lights)
        shot = view['camera']
        q = shot['quaternion']
        cam.matrix_world = TO_BLENDER @ Matrix.Translation(shot['position']) @ Quaternion((q[3], q[0], q[1], q[2])).to_matrix().to_4x4()
        cam.data.sensor_fit, cam.data.angle = 'VERTICAL', math.radians(shot['fov'])
        cam.data.clip_start, cam.data.clip_end = 0.05, 2000
        width, height = data['size']
        scene.render.resolution_x, scene.render.resolution_y = int(width * SCALE), int(height * SCALE)
        inside = view['zone'] == 'quarters'
        lamps_of_rooms(view, built, lights)
        sea = bpy.data.objects.get('sea_stand_in')
        unpowered = data['way'] == 'below' and view['id'] != 'platform_overview' or data['way'] != 'investigation' and view['id'].startswith('room_')
        if unpowered:
            fill_of_dark_rooms(data, view, built, lights)
            if data['way'] == 'below' and not inside:  # under the deck, where the chapter goes outside
                add_light('fill', 'POINT', cam.matrix_world.translation + Vector((0, 0, 1.5)), (0.72, 0.82, 1.0), 220, 0.4, collection=lights)
        if inside:
            inside_world()
            scene.view_settings.exposure = 1.15
        else:
            outside_world(data, lights)
            lamps_of_platform(data, lights)
            lamps_of_the_jetty(data, lights)
            scene.view_settings.exposure = 0.85
            sea = bpy.data.objects.get('sea_stand_in')
        if view['id'].startswith(('room_control', 'room_switchroom')):
            scene.view_settings.exposure = 1.15
        if unpowered:
            scene.view_settings.exposure += 0.5
        if sea:
            sea.hide_render = inside
        file = os.path.join(OUT, 'work', 'renders', view['name'] + '.png')
        scene.render.filepath = file
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(file)
        px = np.empty(img.size[0] * img.size[1] * 4, np.float32)
        img.pixels.foreach_get(px)
        bpy.data.images.remove(img)
        lum = px[0::4] * 0.2126 + px[1::4] * 0.7152 + px[2::4] * 0.0722
        results.append({'name': view['name'], 'id': view['id'], 'group': view['group'], 'way': data['way'], 'file': view['name'] + '.png',
                        'seconds': round(time.time() - started, 1), 'mean_luminance': round(float(lum.mean()) * 255, 1), 'contrast': round(float(lum.std()) * 255, 1),
                        'lights': len(lights.objects), 'meshes_drawn': len(visible & set(built))})
        print('rendered', view['name'], results[-1]['seconds'], 's, luminance', results[-1]['mean_luminance'], flush=True)
        for ob in list(lights.objects):
            light = ob.data
            bpy.data.objects.remove(ob)
            bpy.data.lights.remove(light)
        bpy.data.collections.remove(lights)
    return results


# ------------------------------------------------------------------ the whole course
def counts(entries, built, deps):
    meshes = {ob.data.name: ob.data for obs in built.values() for ob in obs}
    return {
        'source_meshes': len(entries), 'objects_built': sum(len(v) for v in built.values()), 'unique_meshes': len(meshes),
        'vertices': sum(len(o.data.vertices) for obs in built.values() for o in obs),
        'triangles': sum(len(o.data.polygons) for obs in built.values() for o in obs),
        'materials': len({s.material.name for obs in built.values() for o in obs for s in o.material_slots}),
        'textures': len({n.image.name for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image}),
    }


def main():
    started = time.time()
    data = load(WAY)
    os.makedirs(TEXDIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    built, entries, bad_normals = build_scene(data)
    bpy.context.view_layer.update()
    bevelled = bevel_equipment(built, entries)
    deps = bpy.context.evaluated_depsgraph_get()

    still = {u: obs for u, obs in built.items() if not entries[u]['dynamic'] and entries[u]['visible_somewhere']}
    for u, obs in built.items():  # rooms no view looked into still belong to the place
        if u not in still and not entries[u]['dynamic'] and entries[u]['name'].startswith('room_'):
            still[u] = obs
    packages = {}
    other = None
    if WAY != 'investigation' and os.path.exists(os.path.join(CAPTURE, 'investigation.json')):
        other = {o['geometry']['id'] for o in load('investigation')['objects']}
    everything = [o for obs in still.values() for o in obs]
    if WAY == 'investigation':
        packages['complete_environment/outbreak_platform_complete'] = everything
        for u, obs in still.items():
            for zone in classify.zones(entries[u], WAY):
                packages.setdefault(zone, []).extend(obs)
    else:
        differs = [o for u, obs in still.items() if other is None or entries[u]['geometry']['id'] not in other for o in obs]
        if WAY == 'below':
            packages['complete_environment/outbreak_below_complete'] = everything
            for u, obs in still.items():
                if entries[u]['name'].startswith('room_'):
                    packages['interiors/below_' + entries[u]['name'][5:]] = obs
        if differs:
            packages[f'chapter_variants/{WAY}_only'] = differs
    boat = [o for u, obs in built.items() if entries[u]['dynamic'] == 'the vessel moves' for o in obs]
    machinery = [o for u, obs in built.items() if entries[u]['dynamic'] == 'animated machinery of the platform' and not entries[u]['name'].startswith('crew') for o in obs]
    if WAY == 'investigation':
        packages['exterior/supply_vessel'] = boat
        packages['industrial_equipment/cranes_and_moving_machinery'] = machinery
    expected = export_packages(packages)

    manifest = []
    for u, e in entries.items():
        obs = built.get(u, [])
        manifest.append({
            'name': e['name'], 'path': '/'.join(e['path']), 'materials': e['material_names'], 'instances': len(obs),
            'vertices': e['geometry']['vertices'], 'triangles': e['geometry']['triangles'], 'geometry': e['geometry']['id'],
            'blender_materials': sorted({x.material.name for x in obs[0].material_slots}) if obs else [],
            'textures': sorted({n.image.name for x in obs[0].material_slots for n in x.material.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image}) if obs else [],
            'built': bool(obs), 'not_built': e.get('not_built'), 'dynamic': e['dynamic'], 'packages': sorted(k for k, s in packages.items() if obs and obs[0] in s), 'exported': any(o in s for s in packages.values() for o in obs[:1]),
        })
    totals = counts(entries, built, deps)
    weathering()
    setup_render()
    cull_back_faces()
    renders = render_views(data, built, entries)

    # the processed project: everything built, what the game moves in a collection of its own
    moving = bpy.data.collections.new('moved_by_the_game')
    bpy.context.scene.collection.children.link(moving)
    for u, obs in built.items():
        for ob in obs:
            ob.hide_render = False
            if entries[u]['dynamic']:
                bpy.context.scene.collection.objects.unlink(ob)
                moving.objects.link(ob)
    blend = None
    if WAY in ('investigation', 'below'):
        name = 'outbreak_enhanced.blend' if WAY == 'investigation' else 'outbreak_below_enhanced.blend'
        blend = os.path.join(OUT, 'BLENDER_PROJECT', name)
        os.makedirs(os.path.dirname(blend), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)

    validation = check_packages(expected)
    report = {
        'way': WAY, 'chapter': data['chapter'], 'mode': data['mode'], 'place': data['pack'], 'blender': bpy.app.version_string,
        'samples': SAMPLES, 'resolution': [int(data['size'][0] * SCALE), int(data['size'][1] * SCALE)], 'seconds': round(time.time() - started),
        'totals': totals, 'bevelled_meshes': bevelled, 'normals_repaired': bad_normals, 'renders': renders, 'glb': validation,
        'rooms': [r['id'] for r in data['rooms']], 'meshes': manifest, 'blend': os.path.basename(blend) if blend else None,
        'skipped_by_capture': [{k: s[k] for k in ('path', 'why')} for s in data['skipped']], 'unreadable_textures': data['unreadable'],
        'page_errors': data['errors'], 'source_materials': sorted({m['name'] for m in data['materials'].values()}),
    }
    report['classes'] = sorted(DETAILS)
    os.makedirs(os.path.join(OUT, 'work', 'reports'), exist_ok=True)
    with open(os.path.join(OUT, 'work', 'reports', WAY + '.json'), 'w') as f:
        json.dump(report, f, indent=1)
    bad = [p for p, r in validation.items() if not r['ok']]
    print('totals', totals, 'glb', len(validation), 'bad', bad)


main()
