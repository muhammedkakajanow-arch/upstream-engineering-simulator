"""The light of the rooms, worked out by Blender (Cycles): every ceiling lamp and lamp with its own supply, with
the shadows of walls and furniture and the light they throw back. The rooms are the game's own (tools/
rooms_export.mjs); nothing of their shape changes. All rooms of one place share one picture, once with the lamps
on and once without power.

    python -I rooms.py <folder of rooms_export> <out folder> <master folder> [size] [samples]

out/rooms_<level>.bin          for every room: the second UV set of its points (and the points split for it)
out/rooms_<level>_lit.webp     light with the lamps on:  sqrt(light / RANGE)
out/rooms_<level>_dark.webp    light without power (the lamps with their own supply)
out/rooms_report.json

ILLUSTRATIVE (Class C): lamp powers chosen for the picture. No AI service is called.
"""
import json
import math
import os
import struct
import sys
import time

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cloth import made_of  # noqa: E402
from packing import RANGE, denoise, halve, pack, save_picture, uvs  # noqa: E402

SRC, OUT, MASTER = (os.path.abspath(a) for a in sys.argv[1:4])
SIZE = int(sys.argv[4]) if len(sys.argv) > 4 else 1536
SAMPLES = int(sys.argv[5]) if len(sys.argv) > 5 else 128
OWN = {'incident': ('cabin3',)}  # rooms that cabin.py has built again: not lit here
SOFT = {'duvet': 0, 'cushion': 0, 'curtain': 0}  # how many have been built again
os.makedirs(OUT, exist_ok=True)
os.makedirs(MASTER, exist_ok=True)


def g(p):
    """Game coordinates (y up) to Blender (z up)."""
    return Vector((p[0], -p[2], p[1]))


def material(name, rgb=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.85
    if rgb:
        b.inputs['Base Color'].default_value = (*rgb, 1.0)
    else:
        a = t.nodes.new('ShaderNodeAttribute')
        a.attribute_name = 'tone'
        t.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m


def game_arrays(room, data):
    def array(key, kind):
        at, n = room['at'][key]
        return np.frombuffer(data, kind, n, at)
    return array('pos', '<f4').reshape(-1, 3), array('nor', '<f4').reshape(-1, 3), array('col', '<f4').reshape(-1, 3), array('layer', 'u1'), array('index', '<u4').reshape(-1, 3)


def soft(room, data):
    """Duvets, cushions and curtains of a room built again. Returns which faces of the game fall away and the new parts."""
    pos, nor, col, layer, index = game_arrays(room, data)
    gone = np.zeros(len(index), bool)
    added = {'pos': [], 'col': [], 'layer': [], 'tile': [], 'tris': [], 'of': []}
    n = len(pos)
    for mark in room['marks']:
        if mark['kind'] not in SOFT or (mark['kind'] == 'cushion' and mark['layer'] != 'cloth'):
            continue
        first = index[:, 0]
        gone |= (first >= mark['from']) & (first < mark['to'])
        tone = np.clip(np.array(mark['color'], np.float64), 0, 1)
        if mark['kind'] == 'curtain':
            tone = tone * 0.92
        for p, uv, tris in made_of(mark):
            added['pos'].append(p)
            added['col'].append(np.tile(np.sqrt(tone).astype(np.float32), (len(p), 1)))
            added['layer'].append(np.full(len(p), layer[mark['from']], np.uint8))
            added['tile'].append(uv / 0.5)  # the cloth of the game repeats every half metre
            added['of'].append(np.full(len(p), mark['from'], np.int64))
            added['tris'].append(tris + n)
            n += len(p)
        SOFT[mark['kind']] += 1
    new = {k: (np.concatenate(v) if v else None) for k, v in added.items()}
    return gone, new


def room_object(room, data, mat, gone, new):
    pos, nor, col, layer, index = game_arrays(room, data)
    faces = index[~gone].astype(np.int64)
    if new['pos'] is not None:
        pos = np.concatenate([pos, new['pos']])
        col = np.concatenate([col, new['col']])
        faces = np.concatenate([faces, new['tris']])
    me = bpy.data.meshes.new(room['id'])
    me.from_pydata([tuple(g(p)) for p in pos], [], [tuple(int(k) for k in f) for f in faces])
    if len(me.polygons) != len(faces):
        raise RuntimeError(room['id'] + ': faces got lost')
    smooth = np.ones(len(faces), bool)
    smooth[:int((~gone).sum())] = False
    me.polygons.foreach_set('use_smooth', smooth)
    # the game's own points keep the directions the game gave them; the new ones are smooth
    normals = np.array([v.vector for v in me.vertex_normals], np.float32)
    own = nor.astype(np.float32)
    normals[:len(own)] = np.stack([own[:, 0], -own[:, 2], own[:, 1]], axis=1)
    me.normals_split_custom_set_from_vertices([tuple(v) for v in normals])
    tone = me.color_attributes.new('tone', 'FLOAT_COLOR', 'POINT')
    rgba = np.ones((len(pos), 4), np.float32)
    rgba[:, :3] = col ** 2  # the game keeps the square root of the colour
    tone.data.foreach_set('color', rgba.ravel())
    me.materials.append(mat)
    o = bpy.data.objects.new(room['id'], me)
    bpy.context.scene.collection.objects.link(o)
    added = None
    if new['pos'] is not None:
        start = len(nor)
        got = normals[start:]
        added = {'pos': new['pos'].astype('<f4'),
                 'nor': np.clip(np.round(np.stack([got[:, 0], got[:, 2], -got[:, 1], np.zeros(len(got))], axis=1) * 127), -127, 127).astype('i1'),
                 'tone': np.round(np.clip(np.concatenate([new['col'], np.ones((len(got), 1))], axis=1), 0, 1) * 255).astype('u1'),
                 'info': np.stack([new['layer'], np.zeros(len(got), np.uint8), np.zeros(len(got), np.uint8), np.zeros(len(got), np.uint8)], axis=1).astype('u1'),
                 'tile': new['tile'].astype('<f4'), 'of': new['of']}
    return o, added


def unwrap(o):
    uv = o.data.uv_layers.new(name='Bake')
    o.data.uv_layers.active = uv
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    if np.ptp(uvs(o)) < 1e-6:
        raise RuntimeError('no UV for ' + o.name)


def area(name, at, aim, w, h, power, colour):
    d = bpy.data.lights.new(name, 'AREA')
    d.shape, d.size, d.size_y, d.energy, d.color = 'RECTANGLE', w, h, power, colour
    o = bpy.data.objects.new(name, d)
    o.location = g(at)
    o.rotation_euler = (g(aim) - g(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def lamps(level):
    rooms = {r['id']: r for r in level['rooms']}

    def room_of(l):
        if len(l) > 3 and isinstance(l[3], str):
            return rooms[l[3]]
        return next(r for r in level['rooms'] if r['y'] == level['rooms'][0]['y'] and r['x'][0] - 0.01 <= l[0] <= r['x'][1] + 0.01 and r['z'][0] - 0.01 <= l[1] <= r['z'][1] + 0.01)
    lit, own = [], []
    for kind, power, colour in (('hall', 30.0, (1.0, 0.94, 0.86)), ('rooms', 40.0, (1.0, 0.88, 0.72))):
        for l in level['lamps'][kind]:
            r = room_of(l)
            top = r['y'] + r['height']
            strength = l[2] / 1.7 if kind == 'rooms' and len(l) > 2 else 1.0
            lit.append(area(kind, (l[0], top - 0.065, l[1]), (l[0], r['y'], l[1]), 0.22, 1.36, power * strength, colour))
            lit.append(area(kind + '_up', (l[0], top - 0.12, l[1]), (l[0], top, l[1]), 0.3, 1.3, 1.2 * strength, colour))
    for l in level['lamps']['emergency']:
        r = room_of(l)
        side = l[2]
        s = 1.0 if side[1] == '-' else -1.0
        x = l[0] + (s * 0.16 if side[0] == 'x' else 0.0)
        z = l[1] + (s * 0.19 if side[0] == 'z' else 0.0)
        d = bpy.data.lights.new('own', 'POINT')
        d.energy, d.color, d.shadow_soft_size = 7.0, (1.0, 0.5, 0.2), 0.05
        o = bpy.data.objects.new('own', d)
        o.location = g((x, r['y'] + r['height'] - 0.2, z))
        bpy.context.scene.collection.objects.link(o)
        own.append(o)
    return lit, own


def leaves(level, mat):
    """Shut doors in the openings, so that a room is lit by its own lamps; they only cast shadows."""
    for r in level['rooms']:
        for n, d in enumerate(r['doors']):
            along = 'x' if d['side'][0] == 'z' else 'z'
            fixed = {'x-': r['x'][0], 'x+': r['x'][1], 'z-': r['z'][0], 'z+': r['z'][1]}[d['side']]
            fixed += 0.045 if d['side'][1] == '-' else -0.045
            a, b, y0, y1 = d['from'], d['to'], r['y'], r['y'] + 2.1
            c = [(a, y0, fixed), (b, y0, fixed), (b, y1, fixed), (a, y1, fixed)] if along == 'x' else [(fixed, y0, a), (fixed, y0, b), (fixed, y1, b), (fixed, y1, a)]
            me = bpy.data.meshes.new('leaf')
            me.from_pydata([tuple(g(p)) for p in c], [], [(0, 1, 2, 3)])
            me.materials.append(mat)
            o = bpy.data.objects.new('leaf_%s_%d' % (r['id'], n), me)
            bpy.context.scene.collection.objects.link(o)


def mapping(o, room, count, gone):
    """Points of the game -> points with a place in the picture: the first `points` stay where they are (what can be
    taken away is found by them), those that need a second place follow."""
    me = o.data
    n = len(me.loops)
    corner = np.empty(n, np.int64)
    me.loops.foreach_get('vertex_index', corner)
    uv = uvs(o).copy()
    uv[:, 1] = 1.0 - uv[:, 1]
    q = np.clip(np.round(uv * 65535), 0, 65535).astype(np.int64)
    first = np.zeros((count, 2), np.int64)
    given = np.zeros(count, bool)
    extra, src, seen = [], [], {}
    index = np.empty(n, np.uint32)
    for i in range(n):
        v, a, b = int(corner[i]), int(q[i, 0]), int(q[i, 1])
        if not given[v]:
            given[v], first[v] = True, (a, b)
            seen[(v, a, b)] = v
        k = seen.get((v, a, b))
        if k is None:
            k = seen[(v, a, b)] = count + len(src)
            src.append(v)
            extra.append((a, b))
        index[i] = k
    all_uv = np.concatenate([first, np.array(extra, np.int64).reshape(-1, 2)]).astype('<u2')
    # the faces of the game stay where they were in the list (what is taken away is found by them): those that fell away are empty
    index = index.astype('<u4').reshape(-1, 3)
    kept = int((~gone).sum())
    full = np.zeros((len(gone), 3), '<u4')
    full[~gone] = index[:kept]
    return np.array(src, '<u4'), all_uv, np.concatenate([full, index[kept:]]).ravel()


def filled(light, holes, steps):
    """Gives every shut-in point the mean light of its lit neighbours, some steps inwards."""
    light, holes = light.copy(), holes.copy()
    for _ in range(steps):
        total, count = np.zeros_like(light), np.zeros(holes.shape, np.float32)
        for axis, way in ((0, 1), (0, -1), (1, 1), (1, -1)):
            ok = ~np.roll(holes, way, axis)
            total += np.roll(light, way, axis) * ok[..., None]
            count += ok
        take = holes & (count > 0)
        light[take] = total[take] / count[take][:, None]
        holes &= ~take
    return light


def padded(a):
    raw = a.tobytes()
    return raw + b'\0' * (-len(raw) % 4)


report = {'class': 'C (illustrative)', 'size': SIZE, 'samples': SAMPLES, 'range': RANGE, 'places': {}}
for name in ('incident', 'below'):
    t0 = time.time()
    level = json.load(open(os.path.join(SRC, name + '.json')))
    data = open(os.path.join(SRC, name + '.bin'), 'rb').read()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    surface, shut = material('surface'), material('shut', (0.16, 0.18, 0.19))
    rooms = [r for r in level['rooms'] if r['id'] not in OWN.get(name, ())]
    parts = [soft(r, data) for r in rooms]  # cloth falls in an empty scene, before the rooms stand in it
    made = [room_object(r, data, surface, *p) for r, p in zip(rooms, parts)]
    objects = [o for o, _ in made]
    for o in objects:
        unwrap(o)
    pack(objects, SIZE, gap=2.0, least=2.0)
    leaves(level, shut)
    lit, own = lamps(level)

    scene = bpy.context.scene
    world = bpy.data.worlds.new('night')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.010, 0.017, 0.032, 1)
    scene.world = world
    scene.render.engine = 'CYCLES'
    c = scene.cycles
    c.device, c.samples, c.use_denoising = 'CPU', SAMPLES, False
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.sample_clamp_indirect = 6, 4, 0, 6.0
    b = scene.render.bake
    b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = True, True, False
    img = bpy.data.images.new('light', SIZE, SIZE, float_buffer=True)
    for m in (surface,):
        n = m.node_tree.nodes.new('ShaderNodeTexImage')
        n.image = img
        m.node_tree.nodes.active = n
    pictures = {}
    for key, on in (('lit', lit + own), ('dark', own)):
        for light in lit + own:
            light.hide_render = light not in on
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        t = time.time()
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer='Bake', use_clear=True, margin=2, margin_type='EXTEND')
        light = np.clip(denoise(img, MASTER), 0, None)
        if key == 'lit':  # where trim sits in a wall, points are shut in and stay black; they would shade the edge beside them
            shut_in = light.sum(axis=2) < 0.004
        light = filled(light, shut_in, 4)
        scene.use_nodes = False
        stem = 'rooms_%s_%s' % (name, key)
        save_picture(stem + '_master', np.clip(light / RANGE, 0, 1), os.path.join(MASTER, stem + '.png'), 'PNG')
        # kept without loss: loss shows as coloured blotches in dim corners. Without power there is little to see: half the size
        full, half = (light, halve(light)) if key == 'lit' else (halve(light), halve(halve(light)))
        save_picture(stem, np.sqrt(np.clip(full / RANGE, 0, 1)), os.path.join(OUT, stem + '.webp'), 'WEBP', 100)
        save_picture(stem + '_half', np.sqrt(np.clip(half / RANGE, 0, 1)), os.path.join(OUT, stem + '_mobile.webp'), 'WEBP', 100)
        pictures[key] = {'seconds': round(time.time() - t), 'mean': float(light.mean()), 'bytes': os.path.getsize(os.path.join(OUT, stem + '.webp'))}
        print(name, key, pictures[key], flush=True)

    head, body = [], []
    offset = 0
    for o, r, (_, added), (gone, _n) in zip(objects, rooms, made, parts):
        count = len(o.data.vertices)
        src, uv, index = mapping(o, r, count, gone)
        at = {}
        if count + src.size < 65536:
            src, index = src.astype('<u2'), index.astype('<u2')
        more = []
        if added is not None:
            # the new points belong to this room, as the game numbers it
            more = [(k, added[k]) for k in ('pos', 'nor', 'tone', 'info', 'tile')]
            more[3][1][:, 1] = r['space']
        for k, a in [('src', src), ('uv', uv), ('index', index), *more]:
            raw = padded(a)
            at[k] = [offset, int(a.size)]
            body.append(raw)
            offset += len(raw)
        pos = np.frombuffer(data, '<f4', r['at']['pos'][1], r['at']['pos'][0])
        head.append({'id': r['id'], 'wide': int(src.dtype.itemsize), 'points': r['points'], 'added': count - r['points'], 'triangles': r['triangles'], 'faces': int(index.size) // 3, 'total': count + int(src.size), 'sum': round(float(np.abs(pos.astype(np.float64)).sum()), 1), 'at': at})
    text = json.dumps({'rooms': head}, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    blob = struct.pack('<I', len(text)) + text + b''.join(body)
    open(os.path.join(OUT, 'rooms_%s.bin' % name), 'wb').write(blob)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(MASTER, 'rooms_%s.blend' % name), compress=True)
    report['soft'] = dict(SOFT)
    report['places'][name] = {'rooms': len(rooms), 'triangles': sum(r['triangles'] for r in rooms), 'points': sum(h['points'] for h in head),
                              'points_with_light': sum(h['total'] for h in head), 'mapping_bytes': len(blob), 'pictures': pictures, 'seconds': round(time.time() - t0)}
json.dump(report, open(os.path.join(OUT, 'rooms_report.json'), 'w'), indent=1)
print(json.dumps(report), flush=True)
