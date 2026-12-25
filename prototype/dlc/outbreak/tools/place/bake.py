"""Light of the rooms (ROADMAP D3.3): how much of each kind of lamp reaches every point, with shadows and
light thrown back by walls and furniture. An original, qualitative picture (Class C), no lighting calculation.

  node tools/place/export.mjs /tmp/place && python tools/place/bake.py /tmp/place assets     (from dlc/outbreak)
needs: numpy, pillow, embreex

Kinds: 0 lamps of the corridor and the lobby, 1 lamps of the rooms, 2 lamps with their own supply, 3 what comes
through an open door: in a room from the corridor, in the corridor from the rooms.
Writes place_light.webp (the four kinds as four grey pictures) and place_air.bin (grid of place/volume.js).
"""
import json, multiprocessing, sys, time, zlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
RAYS, LAMP, BOUNCES = int(sys.argv[3]) if len(sys.argv) > 3 else 96, 12, 6
D = json.load(open(src + '/place.json'))
rd = lambda f, t: np.fromfile(f'{src}/{f}.bin', t)
W, H, FY = D['width'], D['height'], D['floor']['y']
T_POS, T_NOR = rd('texel_pos', 'f4').reshape(-1, 3), rd('texel_nor', 'f4').reshape(-1, 3)
T_ROOM, T_ALB = rd('texel_room', 'i2'), rd('texel_albedo', 'f4')
POS, COL, TRI = rd('pos', 'f4').reshape(-1, 3), rd('col', 'f4').reshape(-1, 3), rd('tri', 'i4').reshape(-1, 3)
TRI_AT, TRI_ROOM = rd('tri_at', 'f4').reshape(-1, 3, 2), rd('tri_room', 'i2')
HALL = np.array([r['hall'] for r in D['rooms']])
ids = [r['id'] for r in D['rooms']]

def leaf(d, is_open):
    w, t, (x, z) = d['w'], 0.025, d['at']
    lo, hi = np.array([-t, 0.02, -w / 2]), np.array([t, 2.06, w / 2])
    if is_open:  # swung into the room, never into the corridor
        side = -1 if x < 20.7 else 1
        if d['side'] == 'x': lo, hi = np.array([-w / 2 - t, 0.02, 0]), np.array([-w / 2 + t, 2.06, w])
        else: lo, hi = (np.array([0, 0.02, -w / 2 - t]), np.array([w, 2.06, -w / 2 + t])) if side > 0 else (np.array([-w, 0.02, -w / 2 - t]), np.array([0, 2.06, -w / 2 + t]))
    elif d['side'] == 'x': lo, hi = lo[[2, 1, 0]], hi[[2, 1, 0]]
    c = np.array([[(hi if i >> k & 1 else lo)[k] for k in range(3)] for i in range(8)]) + [x, FY, z]
    f = [[0, 2, 3], [0, 3, 1], [4, 5, 7], [4, 7, 6], [0, 1, 5], [0, 5, 4], [2, 6, 7], [2, 7, 3], [0, 4, 6], [0, 6, 2], [1, 3, 7], [1, 7, 5]]
    return c.astype('f4'), np.array(f, 'i4')

def scene_of(is_open):
    import embreex.rtcore_scene as rs
    from embreex.mesh_construction import TriangleMesh
    v, f, n = [POS], [TRI], len(POS)
    for d in D['doors']:
        a, b = leaf(d, is_open and d['hall'])
        v.append(a); f.append(b + n); n += len(a)
    v, f = np.concatenate(v), np.concatenate(f)
    s = rs.EmbreeScene()
    TriangleMesh(s, v[f].astype('f4'))
    return s, len(f)

# ---- the points that carry light: those of the map, then the middle of every triangle without a place in it
tex = np.flatnonzero(T_ROOM >= 0)
loose = np.flatnonzero(TRI_AT[:, 0, 0] < 0)
tv = POS[TRI[loose]]
tn = np.cross(tv[:, 1] - tv[:, 0], tv[:, 2] - tv[:, 0])
tn /= np.linalg.norm(tn, axis=1, keepdims=True) + 1e-12
nor = T_NOR[tex] / (np.linalg.norm(T_NOR[tex], axis=1, keepdims=True) + 1e-9)
P = np.concatenate([T_POS[tex], tv.mean(1)]) ; N = np.concatenate([nor, tn]).astype('f4')
P = (P + N * 0.005).astype('f4')
flat = np.linalg.norm(N, axis=1) < 0.5
N[flat] = [0, 1, 0]  # a direction is needed everywhere, or the ray tracer crawls
ROOM = np.concatenate([T_ROOM[tex], TRI_ROOM[loose]])
ALB = np.clip(np.concatenate([T_ALB[tex], (COL[TRI[loose]].mean(1) ** 2 @ [0.3, 0.55, 0.15]) * 0.95]), 0, 0.85).astype('f4')
place = np.full(W * H, -1, 'i4'); place[tex] = np.arange(len(tex))
LOOSE = np.full(len(TRI), -1, 'i4'); LOOSE[loose] = len(tex) + np.arange(len(loose))
LEAF_ALB = 0.17
# the air
air, cells = [], []
for r, g in enumerate(D['grids']):
    for k in range(4):
        for j in range(g['nz']):
            for i in range(g['nx']):
                air.append([g['x0'] + i * g['dx'], g['y0'] + k * g['dy'], g['z0'] + j * g['dz']]); cells.append((r, g['at'] + i, g['row'] + j, k))
air, cells = np.array(air, 'f4'), np.array(cells)

# ---- lamps: rectangles under the ceiling that shine down, small ones on the wall
def lamps():
    L = []
    for kind, name in enumerate(['hall', 'rooms', 'emergency']):
        for l in D['lamps'][name]:
            x, z = l[0], l[1]
            deck = l[3] if len(l) > 3 else None  # rooms above one another: the lamp names its room
            room = next(i for i, r in enumerate(D['rooms']) if (r['id'] == deck if deck else r['x'][0] <= x <= r['x'][1] and r['z'][0] <= z <= r['z'][1]))
            TOP = D['rooms'][room]['top']
            if kind < 2: L.append((kind, room, np.array([x, TOP - 0.05, z]), np.array([0.09, 0, 0]), np.array([0, 0, 0.68]), np.array([0, -1, 0]), l[2] if len(l) > 2 else 1.0))
            else:
                n = {'x-': [1, 0, 0], 'x+': [-1, 0, 0], 'z-': [0, 0, 1], 'z+': [0, 0, -1]}[l[2]]; n = np.array(n, float)
                L.append((kind, room, np.array([x, TOP - 0.18, z]) + n * 0.14, np.array([0.1, 0, 0]) if n[2] else np.array([0, 0, 0.1]), np.array([0, 0.03, 0]), n * 0.6 + [0, -0.8, 0], 1.6))
    return L

def lamp_light(scene, p, n, rooms, is_open, rng, sphere):
    """direct light: [points, 3 kinds] and, for the air (n is None), also its direction"""
    out = np.zeros((len(p), 3), 'f4'); vec = np.zeros((len(p), 3, 3), 'f4')
    for kind, room, c, a, b, ln, gain in lamps():
        near = (rooms == room) | (HALL[rooms] & HALL[room])
        if is_open: near = near | (HALL[rooms] != HALL[room])
        near &= np.linalg.norm(p - c, axis=1) < (16 if HALL[room] else 9)
        k = np.flatnonzero(near)
        if not len(k): continue
        area = 4 * np.linalg.norm(a) * np.linalg.norm(b)
        for s in range(LAMP):
            u = (rng.random(len(k)) * 2 - 1)[:, None]; v = (((s + rng.random(len(k))) / LAMP) * 2 - 1)[:, None]
            q = c + a * u + b * v
            d = q - p[k]; dist = np.linalg.norm(d, axis=1); d /= dist[:, None]
            cl = np.clip(-(d @ ln), 0, None)
            geo = gain * area * cl / np.maximum(dist, 0.12) ** 2 / LAMP
            if n is not None: geo = geo * np.clip((d * n[k]).sum(1), 0, None) / np.pi
            else: geo = geo / (4 * np.pi)
            hit = np.flatnonzero(geo > 1e-6)
            if not len(hit): continue
            t = scene.run(p[k][hit].astype('f4'), (d[hit]).astype('f4'), query='DISTANCE')
            free = t > dist[hit] - 0.03
            e = np.where(free, geo[hit], 0).astype('f4')
            np.add.at(out[:, kind], k[hit], e)
            if n is None: vec[k[hit], kind] += e[:, None] * d[hit].astype('f4')
    return out, vec

def frame(n):
    a = np.where(np.abs(n[:, 1:2]) > 0.9, [[1.0, 0, 0]], [[0, 1.0, 0]])
    x = np.cross(a, n); x /= np.linalg.norm(x, axis=1, keepdims=True)
    return x, np.cross(n, x)

def gather(args):
    """what the rays from a slice of points meet: index of a point of light, -1 nothing, -2 the leaf of a door"""
    lo, hi, is_open, kind = args
    scene, _ = scene_of(is_open)
    rng = np.random.default_rng(lo + 7 * is_open)
    p = (P if kind == 'face' else air)[lo:hi]
    hits = np.empty((len(p), RAYS), 'i4'); back = np.zeros(len(p)); dirs = np.empty((len(p), RAYS, 3), 'f4') if kind == 'air' else None
    if kind == 'face': n = N[lo:hi]; x, y = frame(n)
    turn = rng.random(len(p))
    for r in range(RAYS):
        u1 = (r + rng.random(len(p))) / RAYS; phi = 2 * np.pi * ((r * 0.61803398875 + turn) % 1)
        if kind == 'face':
            s = np.sqrt(u1); d = x * (s * np.cos(phi))[:, None] + y * (s * np.sin(phi))[:, None] + n * np.sqrt(1 - u1)[:, None]
        else:
            c = 1 - 2 * u1; s = np.sqrt(1 - c * c); d = np.stack([s * np.cos(phi), c, s * np.sin(phi)], 1); dirs[:, r] = d
        d = d.astype('f4')
        o = scene.run(p, d, output=True)
        t = o['primID']; ok = (t >= 0) & (t < len(TRI)); h = np.where(t >= len(TRI), -2, -1)
        k = t[ok]
        at = TRI_AT[k]; u, v = o['u'][ok][:, None], o['v'][ok][:, None]
        q = at[:, 0] * (1 - u - v) + at[:, 1] * u + at[:, 2] * v
        i = LOOSE[k].copy(); on = i < 0
        i[on] = place[np.clip(q[on, 1].astype(int), 0, H - 1) * W + np.clip(q[on, 0].astype(int), 0, W - 1)]
        h[ok] = i
        hits[:, r] = h
        g = o['Ng'][ok]
        back[ok] += (g * d[ok]).sum(1) > 0  # met a face from behind
    return hits, back / RAYS, dirs

def direct(args):
    lo, hi, is_open, kind = args
    scene, _ = scene_of(is_open)
    rng = np.random.default_rng(lo + 11)
    if kind == 'face': return lamp_light(scene, P[lo:hi], N[lo:hi], ROOM[lo:hi], is_open, rng, False)
    return lamp_light(scene, air[lo:hi], None, cells[lo:hi, 0], is_open, rng, True)

def spread(n, k): e = np.linspace(0, n, k + 1).astype(int); return list(zip(e[:-1], e[1:]))

def solve(is_open, pool):
    parts = spread(len(P), 12); t = time.time()
    say = lambda w: print('  ', w, round(time.time() - t, 1), flush=True)
    dl = np.concatenate([r[0] for r in pool.map(direct, [(a, b, is_open, 'face') for a, b in parts])])
    say('direct')
    got = list(pool.map(gather, [(a, b, is_open, 'face') for a, b in parts]))
    hits = np.concatenate([g[0] for g in got]); back = np.concatenate([g[1] for g in got])
    say('rays')
    E = dl.copy()
    def light(E, h):
        B = np.concatenate([E * ALB[:, None], np.zeros((2, 3), 'f4')])  # the last two: leaf of a door, nothing
        mean = E.mean(0) * LEAF_ALB
        B[-2] = mean
        o = np.zeros((len(h), 3), 'f4')
        for a, b in spread(len(h), 24): o[a:b] = B[h[a:b]].mean(1)
        return o
    bad = back > 0.3
    for _ in range(BOUNCES): E[bad] = 0; E = dl + light(E, hits)
    say('bounces')
    ag, ad = [np.concatenate(z) for z in zip(*[(g[0], g[2]) for g in pool.map(gather, [(a, b, is_open, 'air') for a, b in spread(len(air), 4)])])]
    B = np.concatenate([E * ALB[:, None], np.zeros((2, 3), 'f4')]); B[-2] = E.mean(0) * LEAF_ALB
    L = B[ag]  # points, rays, kinds
    a0, av = [np.concatenate(z) for z in zip(*pool.map(direct, [(a, b, is_open, 'air') for a, b in spread(len(air), 4)]))]
    return dict(face=E, bad=bad, air=L.mean(1) + a0, dir=np.einsum('prk,prx->pkx', L, ad) / RAYS + av, inside=np.array([g for q in [r[1] for r in pool.map(gather, [(a, b, is_open, 'air') for a, b in spread(len(air), 4)])] for g in q]) > 0.3 if not is_open else None, dl=dl)

def smooth(img, ok, times=1):
    """evens out the grain inside the faces: only neighbours that belong to the same face take part"""
    for _ in range(times):
        s, w = img * ok[..., None] * 2, ok * 2.0
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
            same = np.roll(FACE, d, ax) == FACE
            k = np.roll(ok, d, ax) * same
            s = s + np.roll(img, d, ax) * k[..., None]; w = w + k
        img = np.where(ok[..., None], s / np.maximum(w, 1e-6)[..., None], img)
    return img

if __name__ == '__main__':
    t0 = time.time()
    with ProcessPoolExecutor(3, mp_context=multiprocessing.get_context('spawn')) as pool:  # the ray tracer does not survive a fork
        shut = solve(False, pool); print('doors shut', round(time.time() - t0, 1), 's', flush=True)
        wide = solve(True, pool); print('doors open', round(time.time() - t0, 1), 's', flush=True)
    hall = HALL[ROOM]
    spill = np.where(hall, wide['face'][:, 1] - shut['face'][:, 1], wide['face'][:, 0] - shut['face'][:, 0])
    E = np.concatenate([shut['face'], np.maximum(spill, 0)[:, None]], 1)
    n = len(tex)
    img = np.zeros((H, W, 4), 'f4'); ok = np.zeros((H, W), bool)
    img.reshape(-1, 4)[tex] = E[:n]; ok.reshape(-1)[tex] = ~shut['bad'][:n]
    # which face a point belongs to, from its normal and room: enough to keep two faces apart, they never touch in the map
    FACE = np.where(T_ROOM >= 0, 1, 0).reshape(H, W)
    img = smooth(img, ok, 2)
    for _ in range(12):  # points under furniture and the rim around every face take the light next to them
        if ok.all(): break
        s, w = np.zeros_like(img), np.zeros((H, W), 'f4')
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
            k = np.roll(ok, d, ax).astype('f4'); s += np.roll(img, d, ax) * k[..., None]; w += k
        new = ~ok & (w > 0)
        img[new] = s[new] / w[new][:, None]; ok |= new
    scale = [float(np.percentile(E[:n, k][E[:n, k] > 0], 99.7)) for k in range(4)]
    q = np.sqrt(np.clip(img / scale, 0, 1))
    tiles = np.block([[q[..., 0], q[..., 1]], [q[..., 2], q[..., 3]]])
    Image.fromarray((tiles * 255 + 0.5).astype('u1'), 'L').save(out + '/place_light.webp', quality=82, method=6)
    # the air
    ha = HALL[cells[:, 0]]
    dA = np.where(ha, wide['air'][:, 1] - shut['air'][:, 1], wide['air'][:, 0] - shut['air'][:, 0]); dV = np.where(ha[:, None], wide['dir'][:, 1] - shut['dir'][:, 1], wide['dir'][:, 0] - shut['dir'][:, 0])
    A = np.concatenate([shut['air'], np.maximum(dA, 0)[:, None]], 1); V = np.concatenate([shut['dir'], dV[:, None]], 1)
    w, h = max(g['at'] + g['nx'] for g in D['grids']), max(g['row'] + g['nz'] for g in D['grids'])
    vol = np.zeros((16, h, w, 4), 'f4'); fine = np.zeros((4, h, w), bool)
    r, x, z, y = cells.T
    ratio = np.clip(2 * V / np.maximum(A, 1e-6)[..., None], -1, 1)
    vol[y, z, x] = A; fine[y, z, x] = ~shut['inside']
    for c in range(3): vol[4 * (c + 1) + y, z, x] = ratio[..., c]
    room_at = np.full((h, w), -1); room_at[z, x] = r
    for _ in range(8):
        s, k = np.zeros_like(vol), np.zeros((4, h, w), 'f4')
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1), (2, 1), (2, -1)):
            m = np.roll(fine, d, ax).astype('f4')
            if ax == 0: m[0 if d > 0 else -1] = 0
            else: m *= np.roll(room_at, d, ax - 1) == room_at
            k += m
            for c in range(4): s[4 * c:4 * c + 4] += np.roll(vol[4 * c:4 * c + 4], d, ax) * m[..., None]
        new = ~fine & (k > 0) & (room_at >= 0)
        for c in range(4): vol[4 * c:4 * c + 4][new] = s[4 * c:4 * c + 4][new] / k[new][:, None]
        fine |= new
    sa = [float(np.percentile(A[~shut["inside"], k], 99)) for k in range(4)]
    b = np.zeros_like(vol, 'u1'); b[:4] = np.sqrt(np.clip(vol[:4] / sa, 0, 1)) * 255 + 0.5; b[4:] = (vol[4:] * 0.5 + 0.5) * 255 + 0.5
    head = json.dumps({'print': D['print'], 'map': [W, H], 'scale': [round(v, 5) for v in scale], 'air': [round(v, 5) for v in sa], 'size': [w, h, 16]}).encode()
    head += b' ' * (-(len(head) + 4) % 4)
    open(out + '/place_air.bin', 'wb').write(zlib.compress(len(head).to_bytes(4, 'little') + head + b.tobytes(), 9))
    import os
    print(head.decode(), 'files', os.path.getsize(out + '/place_light.webp'), os.path.getsize(out + '/place_air.bin'), 'points', len(P), 'under furniture', int(shut['bad'][:n].sum()), round(time.time() - t0, 1), 's')
