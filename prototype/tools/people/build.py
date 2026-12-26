"""Builds the people of the rigs: one mesh with three levels of detail, a shape of it for everybody in
src/people/looks.json, and three pictures.

    python build.py <data folder of MakeHuman / mpfb2> <folder with man.npz and woman.npz from drape.py> <out folder>

Out: people.bin (format: below, packed with zlib, read by src/people/model.js) and people_colour / _relief / _masks.webp.
Needs numpy, scipy, Pillow and meshoptimizer. Base mesh and shapes: MakeHuman, CC0 1.0 (assets/LICENSES.md)."""
import ctypes
import json
import os
import struct
import sys
import zlib

import numpy as np
from meshoptimizer import simplifier
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extras import Extras  # noqa: E402
from human import AVERAGE, Human, normals  # noqa: E402
from paint import paint  # noqa: E402
from parts import JOINTS, SIZE, Figure  # noqa: E402

# the Python package leaves out the argument types of this one
PTR = ctypes.c_void_p
SIMPLIFY = simplifier.lib.meshopt_simplifyWithAttributes
SIMPLIFY.argtypes = [PTR, PTR, ctypes.c_size_t, PTR, ctypes.c_size_t, ctypes.c_size_t, PTR, ctypes.c_size_t, PTR, ctypes.c_size_t, PTR, ctypes.c_size_t, ctypes.c_float, ctypes.c_uint, PTR]
SIMPLIFY.restype = ctypes.c_size_t

LOOKS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/people/looks.json')
# triangles of a part in the three levels; 0: left out from afar
LEVELS = {'head': (3400, 900, 220), 'eyes': (110, 0, 0), 'teeth': (90, 0, 0), 'hands': (1300, 420, 90), 'suit': (2500, 900, 300), 'boots': (520, 200, 64),
          'hair': (760, 260, 70), 'skirt': (430, 150, 60), 'bun': (112, 60, 0), 'tail': (90, 50, 24), 'beard': (420, 130, 0), 'helmet': (900, 260, 80), 'cap': (380, 160, 50),
          'beanie': (380, 160, 50), 'headset': (330, 120, 0), 'glasses': (270, 80, 0), 'vest': (700, 300, 100),
          'muffs': (300, 120, 44), 'strap': (150, 60, 0), 'shades': (150, 70, 24), 'shield': (220, 90, 30), 'lining': (90, 40, 0), 'shirt': (200, 80, 24), 'belt': (150, 70, 0), 'harness': (900, 380, 150),
          'radio': (90, 40, 0), 'meter': (18, 10, 0)}
KINDS = {'skin': 0, 'hand': 0, 'cloth': 1, 'boot': 2, 'hair': 3, 'beard': 3, 'gear': 2, 'cap': 1, 'eye': 4, 'teeth': 2, 'lens': 5}
SHARES = {'face': 18, 'worn': 6, 'body': 8}  # how many base shapes the figures are mixed from


def split(part, X):
    """Points of the part, one for every pair of place and picture place."""
    key = np.concatenate([part.tris.reshape(-1, 1), np.round(part.uv.reshape(-1, 2) * 8)], 1).astype(np.int64)
    u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return u[:, 0], part.uv.reshape(-1, 2)[first], inv.reshape(-1, 3).astype(np.uint32)


def reduce(tris, X, uv, n, count):
    if len(tris) <= count:
        return tris
    t, p = np.ascontiguousarray(tris, np.uint32), np.ascontiguousarray(X, np.float32)
    a, w = np.ascontiguousarray(np.concatenate([n, uv / SIZE], 1), np.float32), np.array([0.35, 0.35, 0.35, 0.6, 0.6], np.float32)
    out = np.zeros(t.size, np.uint32)
    k = SIMPLIFY(out.ctypes.data, t.ctypes.data, t.size, p.ctypes.data, len(p), 12, a.ctypes.data, 20, w.ctypes.data, 5, None, count * 3, 0.2, 0, None)
    return out[:k].reshape(-1, 3)


def face_of(look):
    """The face of a person on top of what all share: a lower and wider skull, open eyes, narrower lips."""
    g, black = look['shape']['gender'], look['race'].get('african', 0)
    face = {'hands/~hand-fingers-distance-decr': 0.9, 'head/head-scale-vert-decr': 0.25 + 0.45 * g, 'head/head-scale-horiz-incr': 0.12 + 0.22 * g, 'eyes/~eye-height2-incr': 0.35, 'eyes/~eye-height1-incr': 0.2, 'eyes/~eye-height3-incr': 0.2,
            'mouth/mouth-lowerlip-volume-decr': 0.6 * (1 - black), 'mouth/mouth-upperlip-volume-decr': 0.5 * (1 - black), 'mouth/mouth-lowerlip-height-decr': 0.35 * g * (1 - black), 'mouth/mouth-upperlip-height-decr': 0.25 * g * (1 - black)}
    for k, v in look['face'].items():
        face[k] = face.get(k, 0) + v
    return face


def main(data, cloth, out):
    hm = Human(data)
    looks = json.load(open(LOOKS))
    man, woman = (np.load(os.path.join(cloth, n + '.npz')) for n in ('man', 'woman'))
    fig = Figure(hm, man, AVERAGE['man'], (woman, hm.shape(**AVERAGE['woman'])))
    extra = Extras(fig)
    parts = fig.parts + extra.parts
    shapes = [hm.shape(race=p['race'], face=face_of(p), **p['shape']) for p in looks]
    at = lambda p, P, look: p.points(P, look['shape']['gender'], look) if p in extra.parts else p.points(P, look['shape']['gender'])  # noqa: E731
    middle = {'shape': {'gender': 1.0}, 'hair': {'style': 'short'}, 'beard': {'style': 'short'}, 'gear': []}

    pos, uvs, weights, weld, kinds, scalp, index, ranges, low = [], [], [], [], [], [], [[], [], []], [], {}
    base = 0
    for p in parts:
        src, uv, tris = split(p, None)
        X = np.mean([at(p, P, l) for P, l in zip(shapes, looks)], 0)
        N = normals(X, p.tris)
        lod = []
        t = tris
        for level, count in enumerate(LEVELS[p.name]):
            t = reduce(tris if level == 0 else lod[0], X[src], uv, N[src], count) if count else np.zeros((0, 3), np.uint32)
            lod.append(t)
        used = np.unique(np.concatenate([l.ravel() for l in lod]))
        to = np.full(len(src), -1)
        to[used] = np.arange(len(used))
        s = src[used]
        first = {}
        w = np.array([first.setdefault(v, i) for i, v in enumerate(s)])
        pos.append([at(p, P, l)[s] for P, l in zip(shapes, looks)])
        uvs.append(uv[used])
        weights.append(p.weights[s])
        weld.append(w + base)
        kinds.append(np.full(len(s), KINDS[p.kind]))
        scalp.append(np.clip(fig.hairline[s] / 0.006 + 0.5, 0, 1) * (1 - fig.ear[s]) if p.name == 'head' else np.zeros(len(s)))
        row = [p.name, base, len(s)]
        for level in range(3):
            row += [sum(len(i) for i in index[level]) * 3, len(lod[level]) * 3]
            index[level].append(to[lod[level]] + base)
        ranges.append(row)
        # for the relief: the nearest model of the average person
        Y = at(p, fig.P, middle)[s]
        L = to[lod[0]]
        n = normals(Y, L, w)
        low[p.name] = (Y, L, uv[used][L], n[L])
        if p.name == 'suit':
            piece = np.zeros(len(p.points(fig.P)), int)
            for k in np.unique(p.piece):
                piece[p.tris[p.piece == k]] = k
            c = Y[L].mean(1)
            p.low_piece = np.where((piece[s][L].min(1) >= 4) & (c[:, 0] < 0), 5, 0)
        base += len(s)
        print(f'{p.name:8s} {len(s):5d} points  ' + ' '.join(str(len(l)) for l in lod))
    names = [r[0] for r in ranges]
    X = np.concatenate([np.array(q) for q in pos], 1)  # people, points, 3
    mean = X.mean(0)
    zone_of = {'hands': 'body', 'suit': 'body', 'boots': 'body', 'vest': 'body', 'head': 'face', 'eyes': 'face', 'teeth': 'face', 'hair': 'face', 'beard': 'face', 'strap': 'face', 'belt': 'body', 'harness': 'body', 'radio': 'body', 'meter': 'body', 'lining': 'body', 'shirt': 'body'}
    zones = np.concatenate([np.full(r[2], zone_of.get(r[0], 'worn')) for r in ranges])
    bases, mix = {}, {}
    err = np.zeros(X.shape[:2])
    for zone in SHARES:
        m = zones == zone
        D = (X[:, m] - mean[m]).reshape(len(X), -1)
        U, S, V = np.linalg.svd(D, full_matrices=False)
        k = SHARES[zone]
        scale = np.abs(V[:k]).max(1)
        B = np.round(V[:k] / scale[:, None] * 127).astype(np.int8)
        M = np.linalg.lstsq(B.T.astype(float), D.T, rcond=None)[0].T
        bases[zone], mix[zone] = B, M
        err[:, m] = np.linalg.norm((M @ B - D).reshape(len(X), -1, 3), axis=2)
    print('error mm:', {z: '%.2f, max %.1f' % (err[:, zones == z].mean() * 1e3, err[:, zones == z].max() * 1e3) for z in SHARES})
    for r in ranges:
        e = err[:, r[1]:r[1] + r[2]]
        if e.max() > 0.006:
            print('   ', r[0], 'max %.1f mm' % (e.max() * 1e3), 'person', looks[e.max(1).argmax()]['id'], 'mean', '%.2f' % (e.mean() * 1e3))
    W = np.concatenate(weights)
    order = np.argsort(-W, axis=1)[:, :4]
    top = np.take_along_axis(W, order, 1)
    top /= top.sum(1, keepdims=True)
    q = np.round(top * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    order[q == 0] = 0
    joints = np.array([fig.joints(P) for P in shapes])
    balls = np.array([fig.ball(P) for P in shapes])

    colour, relief, masks = paint(fig, low, man)
    os.makedirs(out, exist_ok=True)
    for name, img, quality in (('colour', colour, 88), ('relief', relief, 86), ('masks', masks, 74)):
        f = os.path.join(out, f'people_{name}.webp')
        Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, quality=quality, method=6)
        print(name, os.path.getsize(f))

    lo, hi = mean.min(0), mean.max(0)
    sections = {
        'mean': np.round((mean - lo) / (hi - lo) * 65535).astype('<u2'), 'uv': np.round(np.stack([np.concatenate(uvs)[:, 0] / SIZE, 1 - np.concatenate(uvs)[:, 1] / SIZE], 1).clip(0, 1) * 65535).astype('<u2'),
        'weld': np.concatenate(weld).astype('<u2'), 'bones': order.astype('u1'), 'weights': q.astype('u1'), 'kind': np.concatenate(kinds).astype('u1'), 'scalp': np.round(np.concatenate(scalp) * 255).astype('u1'),
        **bases, 'index0': np.concatenate(index[0]).astype('<u2'), 'index1': np.concatenate(index[1]).astype('<u2'), 'index2': np.concatenate(index[2]).astype('<u2'),
        'joints': np.round(joints * 10000).astype('<i2'),
    }
    head = {'points': len(mean), 'low': lo.round(5).tolist(), 'size': (hi - lo).round(5).tolist(), 'parts': ranges, 'bones': JOINTS, 'zones': {n: zone_of.get(n, 'worn') for n in names},
            'people': [{'id': l['id'], 'mix': {z: [float('%.4g' % v) for v in mix[z][i]] for z in SHARES}, 'ball': balls[i].round(4).tolist()} for i, l in enumerate(looks)], 'sections': {}}
    blob = b''
    for k, a in sections.items():
        blob += b'\0' * (-len(blob) % 4)
        head['sections'][k] = [len(blob), a.size, a.dtype.str[1:]]
        blob += a.tobytes()
    text = json.dumps(head, separators=(',', ':')).encode()
    text += b' ' * (-(len(text) + 8) % 4)
    with open(os.path.join(out, 'people.bin'), 'wb') as f:
        f.write(zlib.compress(b'USEP' + struct.pack('<I', len(text)) + text + blob, 9))
    print('people.bin', 8 + len(text) + len(blob), {k: a.nbytes for k, a in sections.items()}, 'points', len(mean))


if __name__ == '__main__':
    main(*sys.argv[1:4])
