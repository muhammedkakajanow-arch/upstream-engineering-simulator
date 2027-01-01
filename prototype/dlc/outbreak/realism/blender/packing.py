"""What bake.py (the platform) and cabin.py (the cabin) share: a place for every surface in the picture of its
light, Cycles' baking of it, the removal of its noise, and the writing of the pictures. No AI service is called."""
import math
import os
import time

import bpy
import bmesh  # noqa: E402  (after bpy)
from bpy_extras.bmesh_utils import bmesh_linked_uv_islands
import numpy as np

RANGE = 4.0  # a picture holds sqrt(light / RANGE)


def uvs(o):
    uv = np.empty(len(o.data.loops) * 2, np.float32)
    o.data.uv_layers['Bake'].data.foreach_get('uv', uv)
    return uv.reshape(-1, 2)


def pack(objs, size_px, gap=4.0, least=0.0):
    """Shelf packing of all islands of all objects into the unit square, one scale for all, a margin of some pixels.
    least: no island is narrower than this many pixels, or a thin edge would catch no light and stay black."""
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
        margin, small = side * gap / size_px, side * least / size_px
        x = y = row = 0.0
        place = []
        for k in sorted(range(len(islands)), key=lambda k: (-min(islands[k][3]), -max(islands[k][3]))):
            w, h = np.maximum(islands[k][3], small)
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
        wide = np.maximum(size, side * least / size_px)
        p = (meshes[m][1][loops] - lo) * (wide / size)
        if turn:
            p = np.stack([p[:, 1], wide[0] - p[:, 0]], axis=1)
        meshes[m][1][loops] = (p + (px, py)) / side
    for o, uv in meshes:
        o.data.uv_layers['Bake'].data.foreach_set('uv', uv.ravel())
    print('packed', len(islands), 'islands of', len(objs), 'objects, filled', round(area / side / side, 2), flush=True)


def denoise(image, folder):
    """OIDN of the compositor over the baked picture: the noise of the samples, not the light, goes."""
    sc = bpy.context.scene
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
    path = os.path.join(folder, image.name + '_denoised.exr')
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    out = bpy.data.images.load(path)
    w, h = out.size
    px = np.empty(w * h * 4, np.float32)
    out.pixels.foreach_get(px)
    bpy.data.images.remove(out)
    os.remove(path)
    return px.reshape(h, w, 4)[..., :3]


def unwrap_all(o, size_px):
    """The second UV set ('Bake') of one mesh: the islands of smart_project, packed into the square."""
    uv = o.data.uv_layers.get('Bake') or o.data.uv_layers.new(name='Bake')
    o.data.uv_layers.active = uv
    bpy.context.scene.tool_settings.use_uv_select_sync = True
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    if np.ptp(uvs(o)) < 1e-6:
        raise RuntimeError('no UV for ' + o.name)
    pack([o], size_px)


def save_picture(name, rgb, path, kind, quality=92):
    h, w = rgb.shape[:2]
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = rgb
    image = bpy.data.images.new(name, w, h, alpha=True, float_buffer=kind == 'PNG')
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw, image.file_format = path, kind
    if kind == 'PNG':
        bpy.context.scene.render.image_settings.color_depth = '16'
        image.save()
    else:
        image.save(quality=quality)
    bpy.data.images.remove(image)


def halve(rgb):
    n, m = rgb.shape[0] // 2, rgb.shape[1] // 2
    return rgb[:n * 2, :m * 2].reshape(n, 2, m, 2, 3).mean(axis=(1, 3))


def bake_two(o, scene, size, samples, out, master, lit, dark_only, both, mats):
    """The light of one object twice: with its lamps (lit + both) and without power (dark_only + both, the glow of
    lamps and screens off). Writes <name>_lit / <name>_dark, returns what was worked out."""
    scene.render.engine = 'CYCLES'
    c = scene.cycles
    c.device, c.samples, c.use_denoising = 'CPU', samples, False
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.sample_clamp_indirect = 6, 4, 0, 6.0
    b = scene.render.bake
    b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = True, True, False
    img = bpy.data.images.new(o.name + '_light', size, size, float_buffer=True)
    for m in o.data.materials:
        t = m.node_tree
        n = t.nodes.get('bake target') or t.nodes.new('ShaderNodeTexImage')
        n.name, n.image = 'bake target', img
        t.nodes.active = n
    o.data.uv_layers['UVMap'].active_render = True
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    glow = {name: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value for name, m in mats.items()}
    report = {'size': size, 'samples': samples, 'range': RANGE, 'pictures': {}}
    for key, on in (('lit', lit + both), ('dark', dark_only + both)):
        for light in lit + dark_only + both:
            light.hide_render = light not in on
        for name, m in mats.items():
            m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = glow[name] if key == 'lit' else 0.0
        t0 = time.time()
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer='Bake', use_clear=True, margin=4, margin_type='EXTEND')
        light = np.clip(denoise(img, master), 0, None)
        save_picture(key + '_master', np.clip(light / RANGE, 0, 1), os.path.join(master, '%s_%s.png' % (o.name, key)), 'PNG')
        save_picture(key, np.sqrt(np.clip(light / RANGE, 0, 1)), os.path.join(out, '%s_%s.webp' % (o.name, key)), 'WEBP', 94)
        save_picture(key + '_half', np.sqrt(np.clip(halve(light) / RANGE, 0, 1)), os.path.join(out, '%s_%s_mobile.webp' % (o.name, key)), 'WEBP', 90)
        report['pictures'][key] = {'seconds': round(time.time() - t0), 'mean': float(light.mean()), 'p99': float(np.percentile(light, 99)),
                                   'bytes': os.path.getsize(os.path.join(out, '%s_%s.webp' % (o.name, key)))}
        print('baked', key, report['pictures'][key], flush=True)
    for name, m in mats.items():
        m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = glow[name]
    scene.use_nodes = False  # the compositor of denoise() must not take over the previews
    return report
