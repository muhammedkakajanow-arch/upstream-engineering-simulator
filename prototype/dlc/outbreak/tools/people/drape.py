"""Overall for the figures: the ease and the folds of the cloth are simulated in Blender (bpy 5) on an
average man and an average woman, and the pattern is laid out flat. build.py puts the result on every figure.

    python drape.py <data folder of MakeHuman / mpfb2> <out.npz> man|woman        about one minute each
"""
import os
import sys

import bpy
import bmesh  # noqa: I001 - comes with bpy
import numpy as np
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from human import Human  # noqa: E402

AVERAGE = {'man': dict(gender=1, age=0.62, muscle=0.55, weight=0.55), 'woman': dict(gender=0, age=0.62, muscle=0.5, weight=0.52, tall=1.7404)}
BELT, HEM = 1.045, 0.125  # heights on the average figure, m


def ease(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def slack(x, y):
    """Distance of the cloth from the body before the simulation: wide legs, narrow cuffs, a standing collar."""
    x = abs(x)
    leg = ease(1.0, 0.8, y) if x < 0.4 else 0
    o = 0.011 + 0.016 * leg * ease(0.9, 0.45, y) + 0.008 * leg
    if x > 0.2 and y > 0.95:
        o = 0.013 + 0.006 * ease(0.25, 0.35, x) - 0.009 * ease(0.44, 0.5, x)
    if x > 0.46:
        o = 0.013 - 0.009 * ease(0.46, 0.5, x)
    if y > 1.44 and x < 0.13:
        o = 0.009 + 0.007 * ease(1.47, 1.55, y)
    return o


def main(data, out, who):
    hm = Human(data)
    P = hm.shape(**AVERAGE[who])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.gravity = (0, -9.81, 0)

    def obj(name, verts, faces):
        me = bpy.data.meshes.new(name)
        me.from_pydata(np.asarray(verts).tolist(), [], np.asarray(faces).tolist())
        me.update()
        o = bpy.data.objects.new(name, me)
        scene.collection.objects.link(o)
        return o

    tf, _ = hm.group('helper-tights')
    tf = tf[hm.shape(**AVERAGE['man'])[tf].mean(1)[:, 1] > HEM]  # the same faces for both
    used = np.unique(tf)
    back = np.full(len(P), -1)
    back[used] = np.arange(len(used))
    F, X = back[tf], P[used]

    # ---- pattern: 0 chest, 1 back, 2 arm, 3 leg front, 4 leg back; the right limbs use the left pieces mirrored
    _, weights = hm.rig()
    arm_w = np.zeros(len(P))
    for b in ('upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist'):
        for s in 'LR':
            for i, w in weights[f'{b}.{s}']:
                arm_w[i] += w
    c = X[F].mean(1)
    isarm = arm_w[tf].mean(1) > 0.5
    side = np.where(c[:, 0] > 0, 1, -1)
    sh, el, wr = (hm.joint(P, f'joint-l-{n}') for n in ('shoulder', 'elbow', 'hand'))
    hip, kn, an = (hm.joint(P, f'joint-l-{n}') for n in ('upper-leg', 'knee', 'ankle'))
    piece = np.zeros(len(F), int)
    for i in range(len(F)):
        x, y, z = c[i]
        if isarm[i]:
            piece[i] = 2
        elif y > BELT:
            piece[i] = 0 if z > 0.035 else 1
        else:
            a, b = (hip, kn) if y > kn[1] else (kn, an)
            t = np.clip((a[1] - y) / (a[1] - b[1]), -0.6, 1)
            piece[i] = 3 if z > (a + (b - a) * t)[2] - 0.005 else 4
    # the seam of the sleeve runs along its lower side
    under = np.zeros(len(F))
    for i in np.where(isarm)[0]:
        p = c[i] * [side[i], 1, 1]
        a, b = (sh, el) if p[0] < el[0] else (el, wr)
        d = (b - a) / np.linalg.norm(b - a)
        r = p - a
        r = r - d * (r @ d)
        up = np.array([0, 1, 0]) - d * d[1]
        up /= np.linalg.norm(up)
        under[i] = np.arctan2(r @ np.cross(d, up), -(r @ up))  # 0 = below
    left = (piece < 2) | (side > 0)
    pat = obj('pattern', X, F[left])
    lp, lu = piece[left], under[left]
    bm = bmesh.new()
    bm.from_mesh(pat.data)
    bm.faces.ensure_lookup_table()
    for e in bm.edges:
        if len(e.link_faces) == 2:
            i, j = (f.index for f in e.link_faces)
            e.seam = bool(lp[i] != lp[j] or (lp[i] == 2 and lu[i] * lu[j] < 0 and abs(lu[i]) < 1.5 and abs(lu[j]) < 1.5))
    bm.to_mesh(pat.data)
    bm.free()
    pat.data.uv_layers.new(name='uv')
    bpy.context.view_layer.objects.active = pat
    pat.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')
    uvl = np.array([d.uv for d in pat.data.uv_layers['uv'].data]).reshape(-1, 4, 2)
    fl = F[left]
    for k in range(5):  # upright, in metres
        m = lp == k
        u, q = uvl[m].reshape(-1, 2), X[fl[m]].reshape(-1, 3)
        h = q[:, 1] if k != 2 else -((q - sh) @ (wr - sh)) / np.linalg.norm(wr - sh)
        g = np.linalg.lstsq(np.c_[u, np.ones(len(u))], h, rcond=None)[0][:2]
        g /= np.linalg.norm(g)
        u = u @ np.array([[g[1], -g[0]], [g[0], g[1]]]).T
        a2 = lambda t: 0.5 * np.abs(np.cross(np.c_[t[:, 1] - t[:, 0], np.zeros(len(t))], np.c_[t[:, 2] - t[:, 0], np.zeros(len(t))])[:, 2]).sum()  # noqa: E731
        t3 = X[fl[m]]
        a3 = 0.5 * np.linalg.norm(np.cross(t3[:, 1] - t3[:, 0], t3[:, 2] - t3[:, 0]), axis=1).sum()
        u = u.reshape(-1, 4, 2) * np.sqrt(a3 / a2(u.reshape(-1, 4, 2)))
        u -= u.reshape(-1, 2).min(0)
        uvl[m] = u
        print('piece', k, m.sum(), 'size', u.reshape(-1, 2).max(0).round(3))
    uv = np.zeros((len(F), 4, 2))
    uv[left] = uvl
    twin = cKDTree(X).query(X * [-1, 1, 1])[1]
    where = {tuple(sorted(f)): i for i, f in zip(np.where(left)[0], fl)}
    for i in np.where(~left)[0]:
        m = twin[F[i]]
        j = where[tuple(sorted(m))]
        uv[i] = [uv[j][list(F[j]).index(v)] for v in m]
    np.testing.assert_equal(len(np.unique(twin)), len(twin))

    # ---- simulation: the cloth is a little larger than its pattern and sinks
    body = obj('body', P, hm.group('body')[0])
    body.modifiers.new('c', 'COLLISION')
    body.collision.thickness_outer = 0.004
    body.collision.cloth_friction = 8
    suit = obj('suit', X, F)
    layer = suit.data.uv_layers.new(name='uv')
    layer.data.foreach_set('uv', uv.ravel())
    ids = suit.data.attributes.new('piece', 'INT', 'FACE')
    ids.data.foreach_set('value', piece * 2 + (side < 0))
    bm = bmesh.new()
    bm.from_mesh(suit.data)
    bm.normal_update()
    for v in bm.verts:
        n = v.normal.copy()
        n.y *= 0.4
        v.co += n.normalized() * slack(v.co.x, v.co.y)
    bm.to_mesh(suit.data)
    bm.free()
    sub = suit.modifiers.new('s', 'SUBSURF')
    sub.levels = 2
    sub.subdivision_type = 'SIMPLE'
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = suit
    suit.select_set(True)
    bpy.ops.object.modifier_apply(modifier='s')
    co = np.array([v.co for v in suit.data.vertices])
    bm = bmesh.new()
    bm.from_mesh(suit.data)
    rim = sorted({v.index for e in bm.edges if e.is_boundary for v in e.verts})
    bm.free()
    d, _ = cKDTree(co[rim]).query(co)
    h, ax = co[:, 1], np.abs(co[:, 0])
    w = np.clip(1.25 - d / np.where(h > 1.4, 0.03, 0.024), 0, 1) * (h > 0.4)  # the trouser legs hang freely
    w = np.maximum(w, np.where((ax < 0.24) & (h > 0.9) & (h < 1.2), 0.55 * np.exp(-(((h - BELT) / 0.012) ** 2)), 0))
    vg = suit.vertex_groups.new(name='pin')
    for i in np.where(w > 0.01)[0]:
        vg.add([int(i)], float(w[i]), 'REPLACE')
    cm = suit.modifiers.new('cloth', 'CLOTH')
    st, cs, frames = cm.settings, cm.collision_settings, 34
    st.quality, st.mass, st.air_damping = 5, 0.4, 2
    st.tension_stiffness, st.compression_stiffness, st.shear_stiffness, st.bending_stiffness = 18, 12, 6, 4
    st.tension_damping, st.compression_damping, st.shear_damping, st.bending_damping = 8, 8, 8, 0.6
    st.vertex_group_mass, st.pin_stiffness, st.shrink_min = 'pin', 1.0, -0.055
    cs.use_collision, cs.collision_quality, cs.distance_min, cs.use_self_collision = True, 3, 0.004, False
    scene.frame_end = cm.point_cache.frame_end = frames
    for f in range(1, frames + 1):
        scene.frame_set(f)
    ev = suit.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    Q = np.array([v.co for v in me.vertices])
    fine = np.array([list(p.vertices) for p in me.polygons])
    fuv = np.array([l.uv for l in me.uv_layers['uv'].data]).reshape(-1, 4, 2)
    fid = np.array([a.value for a in me.attributes['piece'].data])
    np.savez_compressed(out, used=used, faces=F, uv=uv, piece=piece * 2 + (side < 0), start=co, end=Q, fine=fine, fine_uv=fuv, fine_piece=fid)
    print('moved', np.linalg.norm(Q - co, axis=1).mean().round(4), 'm on average;', len(Q), 'points;', 'coarse kept first:', bool(np.abs(co[:len(X)] - X).max() < 0.04))


if __name__ == '__main__':
    main(*sys.argv[1:4])
