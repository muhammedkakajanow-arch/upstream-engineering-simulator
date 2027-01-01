"""Cloth shared by cabin.py and rooms.py: Blender drops a sheet over what is under it; and the shapes of duvets,
pillows and curtains of the rooms, made from the measures the game notes (place/mesh.js, mark). ILLUSTRATIVE."""
import math

import bpy
import numpy as np
from mathutils import Vector


def apply_modifiers(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    old = o.data
    o.modifiers.clear()
    o.data = me
    bpy.data.meshes.remove(old)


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


def _sheet(nu, nv, at):
    """A grid: at(u, v) -> (point of the part, (along, across) in metres on the cloth)."""
    pts, uvs, faces = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            p, uv = at(i / nu, j / nv)
            pts.append(p)
            uvs.append(uv)
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            faces.append((a, a + nu + 1, a + nu + 2, a + 1))  # seen from +y when u runs to +x and v to +z
    return pts, uvs, faces


def _temp(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def _up(p):
    """Coordinates of the part (y up) to Blender (z up), for the simulation."""
    return Vector((p[0], -p[2], p[1]))


def _down(v):
    return (v[0], v[2], -v[1])


def _box(lo, hi):
    c = [_up(p) for p in ((lo[0], lo[1], lo[2]), (hi[0], lo[1], lo[2]), (hi[0], hi[1], lo[2]), (lo[0], hi[1], lo[2]),
                          (lo[0], lo[1], hi[2]), (hi[0], lo[1], hi[2]), (hi[0], hi[1], hi[2]), (lo[0], hi[1], hi[2]))]
    return _temp('under', c, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (3, 7, 6, 2), (0, 4, 7, 3), (1, 2, 6, 5)])


def _folds(u, v, seed):
    return (math.sin(u * 17.3 + seed + 2.2 * math.sin(v * 5.1 + seed)) * math.sin(v * 11.7 + seed * 2.0 + 1.6 * math.sin(u * 7.9))
            + 0.5 * math.sin(u * 31.0 + v * 23.0 + seed * 3.0))


def duvet(m):
    """A duvet dropped on the mattress. Points in the coordinates of the part; y: top of the mattress."""
    x0, x1, z0, z1, y = (m[k] for k in ('x0', 'x1', 'z0', 'z1', 'y'))
    hang, rough, turn, seed = m['hang'], m['rough'], m['turn'], m['seed']
    slept = rough > 1
    nu, nv = 46, 36
    thick = 0.028 if slept else 0.018
    gather = 0.05 if slept else 0.0

    def at(u, v):
        x = x0 + (x1 - x0) * u
        z = z0 + (z1 - z0 + hang) * v
        h = y + 0.018
        if slept:  # thrown about: low ridges that the fall keeps, one corner folded back
            h += 0.012 + 0.012 * _folds(u * 0.8, v * 0.6, seed)
            x += gather * math.sin(v * 7.0 + seed) * math.sin(u * math.pi)
            z += gather * 0.6 * math.sin(u * 9.0 + seed * 2)
            if turn:
                e = turn * max(0.0, min(1.0, (0.45 - u) / 0.45)) * max(0.0, min(1.0, (v - 0.35) / 0.55))
                x += e * 0.18 * (x1 - x0)
                z -= e * 0.17
                h += e * 0.14
        else:
            h += 0.002 * _folds(u * 2, v * 2, seed)
        return (x, h, z), ((x1 - x0) * u, (z1 - z0 + hang) * v)
    pts, uvs, faces = _sheet(nu, nv, at)
    o = _temp('duvet', [_up(p) for p in pts], faces)
    under = [_box((x0 - 0.12, y - 0.2, z0 - 0.02), (x1 + 0.03, y, z1 + 0.015))]
    if hang:
        under.append(_box((x0 - 0.12, y - 0.45, z1 - 0.1), (x1 + 0.03, y - 0.2, z1 + 0.0)))
    cloth(o, under, frames=36, stiff=10.0, bending=0.9)
    for u_ in under:
        bpy.data.objects.remove(u_)
    low = min(v.co.z for v in o.data.vertices)
    if not low > y - hang - 0.2:
        raise RuntimeError('the duvet did not come to rest: %.2f' % low)
    sm = o.modifiers.new('smooth', 'SMOOTH')
    sm.factor, sm.iterations = 0.6, 4
    s = o.modifiers.new('solid', 'SOLIDIFY')
    s.thickness, s.offset, s.use_even_offset = thick, 1.0, False
    d = o.modifiers.new('decimate', 'DECIMATE')
    d.ratio = 0.4
    t = o.modifiers.new('triangles', 'TRIANGULATE')
    t.quad_method = 'BEAUTY'
    apply_modifiers(o)
    me = o.data
    # the place in the weave goes by where a point lies, seen from above: good enough for cloth
    verts = [_down(v.co) for v in me.vertices]
    tris = [tuple(p.vertices) for p in me.polygons]
    uv = [(p[0], p[2] + (y - p[1])) for p in verts]
    bpy.data.objects.remove(o)
    return [(verts, uv, tris, None)]


def cushion(m):
    """A pillow or a soft seat: two puffed halves sewn together at the rim, with the creases of use."""
    (cx, cy, cz), w, h, d, seed = m['at'], m['w'], m['h'], m['d'], m['seed']
    nu, nv = 18, 14

    def at(u, v, s):
        a, b = u * 2 - 1, v * 2 - 1
        k = max(0.0, (1 - a ** 4) * (1 - b ** 4)) ** 0.45
        pinch = 1 - 0.11 * (a * a * b * b)
        crease = _folds(u * w * 1.6, v * d * 1.6, seed + s) * 0.007 * k
        dent = 0.16 * math.exp(-(a * a * 3.5 + b * b * 2.5)) if s > 0 else 0.0
        y = cy + s * (h / 2) * k * ((1.08 - dent) if s > 0 else 0.55) + crease
        return (cx + a * w * pinch / 2, y, cz + b * d * pinch / 2), (w * u, d * v)
    verts, uv, faces = _sheet(nu, nv, lambda u, v: at(u, v, 1.0))
    index = {}
    for j in range(nv + 1):
        for i in range(nu + 1):
            if i in (0, nu) or j in (0, nv):
                index[(i, j)] = j * (nu + 1) + i  # the seam: one point for both halves
            else:
                index[(i, j)] = len(verts)
                p, q = at(i / nu, j / nv, -1.0)
                verts.append(p)
                uv.append(q)
    tris = [t for f in faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]
    for j in range(nv):
        for i in range(nu):
            a, b, c, e = index[(i, j)], index[(i, j + 1)], index[(i + 1, j + 1)], index[(i + 1, j)]
            tris += [(a, c, b), (a, e, c)]  # the other way round: seen from below
    return [(verts, uv, tris, None)]


def curtain(m):
    """A curtain in deep folds that spread to the hem; both faces, each lit on its own side."""
    w, h, x, y, z, seed, waves, thin = (m[k] for k in ('w', 'h', 'x', 'y', 'z', 'seed', 'waves', 'thin'))
    nu, nv = max(48, int(waves) * 10), 14
    deep = min(0.05, 0.3 * w / max(1.0, waves)) * thin

    def at(u, v):
        down = v
        drift = 0.9 * math.sin(down * 2.1 + seed + u * 5.0)
        phase = u * waves * 2 * math.pi + seed + drift * down
        amp = deep * (0.35 + 0.75 * down ** 0.7) * (0.85 + 0.3 * math.sin(u * 11.0 + seed))
        pz = z + amp * math.sin(phase) + 0.25 * amp * math.sin(2 * phase + 1.3)
        px = x + (u - 0.5) * w * (1 - 0.04 * math.sin(down * math.pi) + 0.05 * down * math.sin(seed)) + 0.25 * amp * math.cos(phase)
        py = y + h * (1 - v) + (0.006 * math.sin(phase * 0.5 + seed) if v > 0.999 else 0.0)
        return (px, py, pz), (w * u * 1.35, h * v)
    pts, uvs, faces = _sheet(nu, nv, at)
    tris = [t for f in faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]
    # _sheet turns to -z here (v runs down): turn it to the front, and add the back just behind
    front = [(a, c, b) for a, b, c in tris]
    back = [(p[0], p[1], p[2] - 0.003) for p in pts]
    return [(pts, uvs, front, 'front'), (back, uvs, tris, 'back')]


SHAPES = {'duvet': duvet, 'cushion': cushion, 'curtain': curtain}


def turned_out(verts, tris):
    """True if the faces of a closed or upper sheet look away from its middle, measured on the upward side."""
    p = np.array(verts)
    t = np.array(tris)
    n = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    c = p[t].mean(axis=1) - p.mean(axis=0)
    return float((n * c).sum()) > 0


def made_of(mark):
    """The parts that take the place of what the mark notes, in game coordinates: [(points, places in the weave, triangles)]."""
    m = mark['m']
    R = np.array(m[:9], np.float64).reshape(3, 3)
    T = np.array(m[9:12], np.float64)
    out = []
    for verts, uv, tris, side in SHAPES[mark['kind']](mark):
        if side is None and not turned_out(verts, tris):
            tris = [(a, c, b) for a, b, c in tris]
        p = np.array(verts, np.float64) @ R.T + T
        if mark['mirrored']:
            tris = [(a, c, b) for a, b, c in tris]
        out.append((p.astype(np.float32), np.array(uv, np.float32), np.array(tris, np.int64)))
    return out
