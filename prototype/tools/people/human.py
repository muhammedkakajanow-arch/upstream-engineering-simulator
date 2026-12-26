"""Reads the MakeHuman base mesh and its shape targets (CC0 1.0, see assets/LICENSES.md) and makes the
figure of one person from a few numbers. Units of the result: metres, y up, feet at 0, looking to +z."""
import gzip
import json
import os

import numpy as np

# the two bodies on which the overall is made
AVERAGE = {'man': dict(gender=1, age=0.62, muscle=0.55, weight=0.55), 'woman': dict(gender=0, age=0.62, muscle=0.5, weight=0.52, tall=1.7404)}


class Human:
    def __init__(self, data):
        self.data = data
        V, T, F, FT, G, names, cur = [], [], [], [], [], [], None
        with open(os.path.join(data, '3dobjs/base.obj')) as f:
            for line in f:
                if line.startswith('v '):
                    V.append([float(x) for x in line.split()[1:4]])
                elif line.startswith('vt '):
                    T.append([float(x) for x in line.split()[1:3]])
                elif line.startswith('g '):
                    cur = line[2:].strip()
                    if cur not in names:
                        names.append(cur)
                elif line.startswith('f '):
                    p = [q.split('/') for q in line.split()[1:]]
                    F.append([int(a[0]) - 1 for a in p])
                    FT.append([int(a[1]) - 1 if len(a) > 1 and a[1] else 0 for a in p])
                    G.append(names.index(cur))
        self.V, self.T, self.F, self.FT, self.G, self.names = np.array(V), np.array(T), np.array(F), np.array(FT), np.array(G), names
        self.body = np.unique(self.F[self.G == names.index('body')])
        self.cache = {}

    def group(self, *names):
        """(faces, uv faces) of the named groups of the base mesh."""
        m = np.isin(self.G, [self.names.index(n) for n in names])
        return self.F[m], self.FT[m]

    def target(self, name):
        if name not in self.cache:
            path = os.path.join(self.data, 'targets', name + '.target.gz')
            d = None
            if os.path.exists(path):
                d = np.zeros_like(self.V)
                with gzip.open(path, 'rt') as f:
                    for line in f:
                        if line[0] == '#' or not line.strip():
                            continue
                        a = line.split()
                        d[int(a[0])] = [float(x) for x in a[1:4]]
            self.cache[name] = d
        return self.cache[name]

    def shape(self, gender=1.0, age=0.5, muscle=0.5, weight=0.5, race=None, face=None, tall=None):
        """gender 0 woman .. 1 man, age 0.5 = about 25 years, 1 = about 70. face: { target: amount }. tall: height in metres."""
        def at(v, parts):
            for (a, na), (b, nb) in zip(parts, parts[1:]):
                if a <= v <= b:
                    t = (v - a) / (b - a)
                    return {k: w for k, w in ((na, 1 - t), (nb, t)) if w > 1e-6}
            return {parts[-1][1]: 1.0}
        g = at(gender, [(0, 'female'), (1, 'male')])
        a = at(age, [(0, 'baby'), (0.1875, 'child'), (0.5, 'young'), (1, 'old')])
        m = at(muscle, [(0, 'minmuscle'), (0.5, 'averagemuscle'), (1, 'maxmuscle')])
        w = at(weight, [(0, 'minweight'), (0.5, 'averageweight'), (1, 'maxweight')])
        P = self.V.copy()
        for gn, gw in g.items():
            for an, aw in a.items():
                for r, rw in (race or {'caucasian': 1}).items():
                    P += rw * gw * aw * self.target(f'macrodetails/{r}-{gn}-{an}')
                for mn, mw in m.items():
                    for wn, ww in w.items():
                        d = self.target(f'macrodetails/universal-{gn}-{an}-{mn}-{wn}')
                        if d is not None:
                            P += gw * aw * mw * ww * d
        for k, v in (face or {}).items():
            both = [k.replace('/~', '/l-'), k.replace('/~', '/r-')] if '/~' in k else [k]
            for name in both:
                d = self.target(name)
                if d is None:
                    raise SystemExit('no such target: ' + name)
                P += v * d
        P *= 0.1
        P[:, 1] -= P[self.body, 1].min()
        if tall:
            P *= tall / P[self.body, 1].max()
        return P

    def rig(self):
        with open(os.path.join(self.data, 'rigs/standard/rig.default.json')) as f:
            r = json.load(f)
        with open(os.path.join(self.data, 'rigs/standard/weights.default.json')) as f:
            w = json.load(f)
        return r.get('bones', r), w.get('weights', w)

    def joint(self, P, name):
        """Middle of the small cube that marks a joint."""
        f, _ = self.group(name)
        return P[np.unique(f)].mean(0)

    def layer(self, name):
        """Faces of the base mesh that belong to a named zone (lips, eyelids, scalp)."""
        with gzip.open(os.path.join(self.data, f'uv_layers/{name}.json.gz'), 'rt') as f:
            return np.array(sorted(int(k) for k in json.load(f)))


def triangles(F):
    return np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])


def normals(P, tris, weld=None):
    n = np.cross(P[tris[:, 1]] - P[tris[:, 0]], P[tris[:, 2]] - P[tris[:, 0]])
    t = tris if weld is None else weld[tris]
    out = np.zeros_like(P)
    for k in range(3):
        np.add.at(out, t[:, k], n)
    if weld is not None:
        out = out[weld]
    return out / (np.linalg.norm(out, axis=1, keepdims=True) + 1e-12)
