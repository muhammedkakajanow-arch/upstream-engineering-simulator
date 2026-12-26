"""The parts of a figure: head, eyes, hands, overall, boots, hair, beard, gear. Every part has one list of
faces for all people; its points follow from the shape of the person. Also: joints, weights, atlas places."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

from human import normals, triangles

SIZE = 1024
#           0       1        2        3       4
JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'eyeL', 'eyeR', 'lidL', 'lidR', 'browL', 'browR',
          'clavL', 'upperL', 'foreL', 'twistL', 'handL', 'thumbL', 'thumb2L', 'fingL', 'fing2L',
          'clavR', 'upperR', 'foreR', 'twistR', 'handR', 'thumbR', 'thumb2R', 'fingR', 'fing2R',
          'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR']
BONES = {
    'hips': ['root', 'pelvis.L', 'pelvis.R', 'spine05', 'spine04'], 'spine': ['spine03', 'spine02'], 'chest': ['spine01', 'breast.L', 'breast.R'],
    'neck': ['neck01', 'neck02', 'neck03'], 'jaw': ['jaw', 'special04', 'oris01', 'oris02', 'oris06.L', 'oris06.R', 'oris07.L', 'oris07.R', 'tongue00', 'tongue01', 'tongue02', 'tongue03', 'tongue04', 'tongue05.L', 'tongue05.R', 'tongue06.L', 'tongue06.R', 'tongue07.L', 'tongue07.R'],
}
for s in 'LR':
    f = lambda n: [f'finger{i}-{n}.{s}' for i in range(2, 6)]  # noqa: E731
    BONES.update({
        f'eye{s}': [f'eye.{s}'], f'lid{s}': [f'orbicularis03.{s}'], f'brow{s}': [f'oculi01.{s}'], f'clav{s}': [f'clavicle.{s}', f'shoulder01.{s}'],
        f'upper{s}': [f'upperarm01.{s}', f'upperarm02.{s}'], f'fore{s}': [f'lowerarm01.{s}'], f'twist{s}': [f'lowerarm02.{s}'],
        f'hand{s}': [f'wrist.{s}'] + [f'metacarpal{i}.{s}' for i in range(1, 5)], f'thumb{s}': [f'finger1-1.{s}'], f'thumb2{s}': [f'finger1-2.{s}', f'finger1-3.{s}'],
        f'fing{s}': f(1), f'fing2{s}': f(2) + f(3), f'thigh{s}': [f'upperleg01.{s}', f'upperleg02.{s}'], f'shin{s}': [f'lowerleg01.{s}', f'lowerleg02.{s}'],
        f'foot{s}': [f'foot.{s}'], f'toe{s}': [f'toe{i}-{j}.{s}' for i in range(1, 6) for j in range(1, 4)],
    })


def more_face(q):
    """Moves the flat head so that the face gets more of the picture than the back of the head. q: 0..1."""
    u = np.interp(q[..., 0], [0, 0.36, 0.50, 0.80, 0.90, 1], [0, 0.205, 0.33, 0.83, 0.935, 1])
    v = np.interp(q[..., 1], [0, 0.18, 0.34, 0.66, 0.82, 1], [0, 0.125, 0.25, 0.75, 0.875, 1])
    return np.stack([u, v], -1)


# where the pieces lie in the picture, pixels from the lower left corner
PLACES = {'head': (514, 44, 506 / 0.350), 'nose': (560, 2, 38 / 0.06), 'hand': (342, 340, 164 / 0.2), 'mouth': (444, 268, 64 / 0.16),
          'eye': (342, 240, 94), 'neck': (342, 152, 166, 84), 'boot': (2, 136, 200, 198), 'hair': (206, 82, 130, 252), 'gear': (342, 2, 166, 146), 'plain': (2, 2, 200, 130), 'lens': (212, 6, 24, 24)}
CLOTH = 440.0  # pixels per metre
SUIT = [(2, 1022 - 250), (2 + 218 + 4, 1022 - 250), (2 + 190 + 141 + 8, 768 - 264), (2, 768 - 430), (2 + 190 + 3, 768 - 430)]


class Part:
    """name, faces as (triangles, 3) point numbers, the same for the picture places uv (pixels)."""

    def __init__(self, name, tris, uv, points, weights, kind):
        self.name, self.tris, self.uv, self.points, self.weights, self.kind = name, tris, uv, points, weights, kind


def corner_uv(tris_quads_uv):
    return np.concatenate([tris_quads_uv[:, [0, 1, 2]], tris_quads_uv[:, [0, 2, 3]]])


class Figure:
    def __init__(self, hm, suit, average, woman=None):
        self.hm, self.suit, self.woman = hm, suit, woman
        bones, w = hm.rig()
        n = len(hm.V)
        self.W = np.zeros((n, len(JOINTS)))
        owner = {b: j for j, bs in BONES.items() for b in bs}
        for b in bones:
            j = owner.get(b, 'head')
            for i, x in w.get(b, []):
                self.W[i, JOINTS.index(j)] += x
        self.W /= self.W.sum(1, keepdims=True) + 1e-9
        self.P = hm.shape(**average)
        self.zones()
        self.parts = [self.head(), self.eyes(), self.teeth(), self.hands(), self.overall(), self.boots()]

    def zones(self):
        """Soft marks on the points of the base mesh: lips, eyelids, scalp; and the points of the ears."""
        F, P = self.hm.group('body')[0], self.P
        n = np.zeros(len(P))
        for k in range(4):
            np.add.at(n, F[:, k], 1)

        def soft(name, rounds):
            v = np.isin(np.arange(len(F)), self.hm.layer(name))[:, None].repeat(4, 1).astype(float)
            for _ in range(rounds):
                s = np.zeros(len(P))
                for k in range(4):
                    np.add.at(s, F[:, k], v.mean(1))
                s /= np.maximum(n, 1)
                v = s[F]
            return s
        self.lip, self.lid, self.scalp = soft('lips_solid', 1), soft('eyelids_solid', 1), soft('scalp_solid', 3)
        self.lip_points, self.scalp_points = np.where(self.lip > 0.99)[0], np.where(self.scalp > 0.5)[0]
        eye = self.hm.joint(P, 'joint-l-eye')
        # the ears are the two dense whirls in the flat picture of the head
        x, y, k = PLACES['head']
        c = (self.hm.T[self.hm.group('body')[1]].mean(1) - [0.65, 0.15]) * k + [x, y]
        whirl = np.minimum(np.hypot(c[:, 0] - 812, c[:, 1] - 734), np.hypot(c[:, 0] - 812, c[:, 1] - 322)) < 46
        whirl &= np.abs(P[F].mean(1)[:, 1] - eye[1]) < 0.09
        s = np.bincount(F.ravel(), np.repeat(whirl, 4), len(P)) / np.maximum(n, 1)
        self.ear, self.ear_points = s, np.where(s > 0.99)[0]
        from extras import hair_distance
        self.hairline = np.where(n > 0, hair_distance(P, eye), -1)
        self.ball_points = np.unique(self.hm.group('helper-l-eye')[0])

    def ball(self, P):
        """Front of the left eyeball."""
        q = P[self.ball_points]
        self.eye_radius = np.ptp(q[:, 1]) / 2
        return np.array([(q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2, q[:, 2].max()])

    # ------------------------------------------------------------------ the joints of a person
    def joints(self, P):
        j = lambda n: self.hm.joint(P, 'joint-' + n)  # noqa: E731
        mid = lambda s, k: np.mean([j(f'{s}-finger-{i}-{k}') for i in range(2, 6)], 0)  # noqa: E731
        at = {'hips': j('pelvis'), 'spine': j('spine-3'), 'chest': j('spine-1'), 'neck': j('neck'), 'head': j('head'), 'jaw': (j('l-eye') + j('r-eye')) / 2 + [0, -0.032, -0.072]}
        for S, s in (('L', 'l'), ('R', 'r')):
            el, ha = j(f'{s}-elbow'), j(f'{s}-hand')
            brow = P[6996] * ([1, 1, 1] if S == 'L' else [-1, 1, 1])
            at.update({f'eye{S}': j(f'{s}-eye'), f'lid{S}': j(f'{s}-eye'), f'brow{S}': brow, f'clav{S}': j(f'{s}-clavicle'), f'upper{S}': j(f'{s}-shoulder'), f'fore{S}': el, f'twist{S}': (el + ha) / 2,
                       f'hand{S}': ha, f'thumb{S}': j(f'{s}-finger-1-1'), f'thumb2{S}': j(f'{s}-finger-1-2'), f'fing{S}': mid(s, 1), f'fing2{S}': mid(s, 2),
                       f'thigh{S}': j(f'{s}-upper-leg'), f'shin{S}': j(f'{s}-knee'), f'foot{S}': j(f'{s}-ankle'), f'toe{S}': np.mean([j(f'{s}-toe-{i}-1') for i in range(1, 5)], 0)})
        return np.array([at[n] for n in JOINTS])

    # ------------------------------------------------------------------ parts of the base mesh
    def head(self):
        hm, P = self.hm, self.P
        F, FT = hm.group('body')
        e = np.concatenate([FT[:, [0, 1]], FT[:, [1, 2]], FT[:, [2, 3]]])
        _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(hm.T),) * 2))
        lab, uv, c = lab[FT[:, 0]], hm.T[FT], P[F].mean(1)
        self.islands = {}
        for i in np.unique(lab):
            m = lab == i
            lo, hi, q = uv[m].reshape(-1, 2).min(0), uv[m].reshape(-1, 2).max(0), c[m].mean(0)
            name = 'head' if lo[0] > 0.6 and hi[1] > 0.6 else 'mouth' if lo[0] > 0.7 and hi[1] < 0.2 else 'body' if m.sum() > 3000 else 'nose' if m.sum() < 400 else 'hand' if q[1] > 0.5 else 'foot'
            self.islands.setdefault(name, []).append((m, lo, hi, np.sign(q[0])))
        out = np.zeros_like(uv)
        keep = np.zeros(len(F), bool)
        zone = np.zeros(len(F), int)
        for k, name in enumerate(('head', 'nose', 'mouth')):
            for m, lo, hi, side in self.islands[name]:
                x, y, s = PLACES[name]
                u = uv[m] - lo
                if name == 'nose' and side < 0:
                    u[..., 0] = (hi - lo)[0] - u[..., 0]
                if name == 'head':
                    u = more_face(u / (hi - lo)) * (hi - lo)
                out[m] = u * s + [x, y]
                keep |= m
                zone[m] = k
        # neck: a band around it, down into the collar
        m = self.islands['body'][0][0] & (c[:, 1] > 1.43) & (np.abs(c[:, 0]) < 0.085)
        axis = np.array([0, 0, 0.035])
        x, y, w, h = PLACES['neck']
        q = P[F[m]]
        a = np.arctan2(np.abs(q[..., 0]), q[..., 2] - axis[2]) / np.pi  # both halves share the band
        out[m] = np.stack([x + a * w, y + np.clip((q[..., 1] - 1.41) / 0.15, 0, 1) * h], -1)
        keep |= m
        zone[m] = 3
        self.head_points = np.zeros(len(P), bool)
        self.head_points[np.unique(F[self.islands['head'][0][0]])] = True
        p = Part('head', triangles(F[keep]), corner_uv(out[keep]), lambda P, g=1: P, self.W, 'skin')
        p.zone = np.tile(zone[keep], 2)
        p.source = np.tile(np.where(keep)[0], 2)  # face number in the base mesh
        return p

    def eyes(self):
        F, FT = self.hm.group('helper-l-eye', 'helper-r-eye')
        P, uv = self.P, np.zeros(F.shape + (2,))
        c = P[F].mean(1)
        keep = np.zeros(len(F), bool)
        x, y, s = PLACES['eye']
        for side in (1, -1):
            m = np.sign(c[:, 0]) == side
            v = np.unique(F[m])
            mid, r = (P[v].max(0) + P[v].min(0)) / 2, np.ptp(P[v, 1]) / 2
            d = (P[F[m]] - mid) / r
            a = np.arccos(np.clip(d[..., 2] / np.linalg.norm(d, axis=-1), -1, 1)) / (0.62 * np.pi)  # angle from the front
            l = np.linalg.norm(d[..., :2], axis=-1, keepdims=True) + 1e-9
            uv[m] = [x + s / 2, y + s / 2] + d[..., :2] / l * np.clip(a, 0, 1)[..., None] * s / 2
            keep[np.where(m)[0]] = d[..., 2].mean(1) > -0.25
        return Part('eyes', triangles(F[keep]), corner_uv(uv[keep]), lambda P, g=1: P, self.W, 'eye')

    def teeth(self):
        F, _ = self.hm.group('helper-upper-teeth', 'helper-lower-teeth')
        uv = np.zeros(F.shape + (2,)) + [PLACES['mouth'][0] + 60, PLACES['mouth'][1] + 58]
        return Part('teeth', triangles(F), corner_uv(uv + self.P[F][..., [0, 2]] * 8), lambda P, g=1: P, self.W, 'teeth')

    def hands(self):
        hm, P = self.hm, self.P
        F, FT = hm.group('body')
        uv, out, keep = hm.T[FT], np.zeros(FT.shape + (2,)), np.zeros(len(F), bool)
        el, ha = hm.joint(P, 'joint-l-elbow'), hm.joint(P, 'joint-l-hand')
        d = (ha - el) / np.linalg.norm(ha - el)
        t = (P[F].mean(1) * [1, 1, 1] * np.stack([np.sign(P[F].mean(1)[:, 0]), np.ones(len(F)), np.ones(len(F))], 1) - ha) @ d
        for m, lo, hi, side in self.islands['hand']:
            x, y, s = PLACES['hand']
            u = uv[m] - lo
            if side < 0:
                u[..., 0] = (hi - lo)[0] - u[..., 0]
            out[m] = u * s + [x, y]
            keep |= m
        keep &= t > -0.045
        return Part('hands', triangles(F[keep]), corner_uv(out[keep]), lambda P, g=1: P, self.W, 'hand')

    # ------------------------------------------------------------------ clothes
    def overall(self):
        s = self.suit
        used, F = s['used'], s['faces']
        n0 = len(used)
        self.ball(self.P)
        nb = np.zeros(n0, int)
        for f in F:
            for a, b in zip(f, np.roll(f, -1)):
                nb[a] = b
        T = triangles(F)

        def frames(X):
            n = normals(X, T)
            t = X[nb] - X
            t -= n * (t * n).sum(1, keepdims=True)
            t /= np.linalg.norm(t, axis=1, keepdims=True)
            return np.stack([t, np.cross(n, t), n], 1)
        lay = lambda d, X: np.einsum('nij,nj->ni', frames(X), d['end'][:n0] - X)  # noqa: E731
        man = lay(s, self.P[used])
        local = lambda g: man  # noqa: E731
        if self.woman:
            other = lay(self.woman[0], self.woman[1][used])
            local = lambda g: g * man + (1 - g) * other  # noqa: E731
        legs = [np.isin(np.arange(n0), F[s['piece'] == 2 * k + b]) | np.isin(np.arange(n0), F[s['piece'] == 2 * (k + 1) + b]) for k in (3,) for b in (0, 1)]

        edge = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]), 1)
        end = s['end'][:n0]
        crotch = np.where((np.abs(end[:, 0]) < 0.006) & (end[:, 1] > 0.72) & (end[:, 1] < 0.86) & (np.abs(end[:, 2]) < 0.06))[0]
        around = [np.setdiff1d(np.unique(edge[(edge == k).any(1)]), [k]) for k in crotch]
        edge, times = np.unique(edge, axis=0, return_counts=True)
        collar = np.unique(edge[times == 1])
        collar = collar[end[collar, 1] > 1.4]

        def points(P, g=1.0):
            X = P[used] + np.einsum('nij,ni->nj', frames(P[used]), local(g))
            for b, side in enumerate('lr'):  # the trousers go over the boots
                c, lean, f, r = self.shaft(P, side)
                m = legs[b] & (X[:, 1] < 0.28)
                q = X[m] - c - lean * (X[m][:, 1:2] - c[1])
                a, z = q @ r, q @ f
                low = np.clip((0.13 - X[m][:, 1]) / 0.07, 0, 1)
                rx, rz = 0.066, 0.076 + 0.012 * low
                k = np.maximum(1, 1 / np.maximum(np.hypot(a / rx, z / rz), 0.05))
                k = 1 + (k - 1) * np.clip((0.28 - X[m][:, 1]) / 0.06, 0, 1)
                X[m] += r * (a * (k - 1))[:, None] + f * (z * (k - 1))[:, None]
            for _ in range(3):  # between the legs the frames flip easily: the points follow their neighbours
                X[crotch] = np.array([X[k].mean(0) for k in around])
            X[collar, 0] *= 0.93  # the collar stands close to the neck
            return X
        self.suit_points = points
        off = np.array(SUIT)[s['piece'] // 2]
        uv = s['uv'] * CLOTH + off[:, None]
        p = Part('suit', T, corner_uv(uv), self.suit_points, self.W[used], 'cloth')
        p.start = s['start'][:n0]
        p.piece = np.tile(s['piece'], 2)
        return p

    def shaft(self, P, s):
        """Shaft of a boot: middle, lean of the leg, forwards, sideways."""
        an, toe = self.hm.joint(P, f'joint-{s}-ankle'), self.hm.joint(P, f'joint-{s}-toe-2-1')
        f = (toe - an) * [1, 0, 1]
        f /= np.linalg.norm(f)
        shin = self.hm.joint(P, f'joint-{s}-knee') - an
        shin = shin / shin[1]
        c = np.array([an[0], 0.085, an[2]]) + f * 0.012
        return c, shin * [1, 0, 1], f, np.array([f[2], 0, -f[0]])

    def boots(self):
        """One tube from the shaft over the instep to the toe and a sole under it, for each foot."""
        rings, sides = 13, 12
        foot = {}
        for s in 'lr':
            F, _ = self.hm.group('body')
            m = [i for i in self.islands['foot'] if (i[3] > 0) == (s == 'l')][0][0]
            foot[s] = np.unique(F[m])

        def one(P, s):
            an, toe = self.hm.joint(P, f'joint-{s}-ankle'), self.hm.joint(P, f'joint-{s}-toe-2-1')
            f = toe - an
            f[1] = 0
            f /= np.linalg.norm(f)
            shin = self.hm.joint(P, f'joint-{s}-knee') - an
            shin = shin / shin[1]  # the shaft follows the leg
            side = np.array([f[2], 0, -f[0]])
            q = P[foot[s]] - [an[0], 0, an[2]]
            z, x = q @ f, q @ side
            back, front = z.min() - 0.012, z[q[:, 1] < 0.05].max() + 0.014
            L = front - back
            half = np.ptp(x[(z > 0.45 * L + back) & (q[:, 1] < 0.05)]) / 2 + 0.006
            mid = (x[(z > 0.4 * L + back)].max() + x[(z > 0.4 * L + back)].min()) / 2
            out = []
            # every ring from its heel or lower side to its instep or upper side: (part of the length, height), half width
            spec = [((0.10, 0.190), (0.48, 0.196), 0.050), ((0.09, 0.178), (0.49, 0.184), 0.054), ((0.085, 0.130), (0.48, 0.136), 0.048), ((0.055, 0.095), (0.515, 0.110), 0.044),
                    ((0.02, 0.060), (0.56, 0.094), 0.043), ((0.02, 0.028), (0.61, 0.083), 0.041), ((0.25, 0.026), (0.66, 0.077), 0.86 * half), ((0.45, 0.024), (0.72, 0.0735), 0.95 * half),
                    ((0.62, 0.024), (0.79, 0.072), 1.0 * half), ((0.76, 0.024), (0.86, 0.070), 0.97 * half), ((0.88, 0.025), (0.93, 0.063), 0.8 * half), ((0.96, 0.028), (0.975, 0.052), 0.5 * half), ((0.985, 0.036), (0.985, 0.040), 0.05 * half)]
            for (za, ya), (zb, yb), w in spec:
                shift = mid * min(1, max(0, ((za + zb) / 2 - 0.3) / 0.3))
                for k in range(sides):
                    t = 2 * np.pi * k / sides  # k = 0 at the heel, then below
                    sx, c = np.sin(t), (1 - np.cos(t)) / 2
                    c = 0.5 + np.sign(c - 0.5) * abs(2 * c - 1) ** 0.86 / 2
                    out.append([np.sign(sx) * abs(sx) ** 0.86 * w + shift, ya + (yb - ya) * c, back + L * (za + (zb - za) * c)])
            out = np.array(out)
            # sole: outline, upper and lower edge
            zs = np.linspace(0, 1, 9)
            wid = np.interp(zs, [0, 0.06, 0.15, 0.3, 0.45, 0.62, 0.75, 0.88, 0.96, 1], [0.35, 0.66, 0.78, 0.74, 0.76, 0.97, 1.03, 0.92, 0.66, 0.3]) * half
            line = [(x_ + mid * min(1, z_ * 2.2), back + z_ * L) for z_, x_ in zip(zs, wid)] + [(-x_ + mid * min(1, z_ * 2.2), back + z_ * L) for z_, x_ in zip(zs[::-1], wid[::-1])]
            sole = [[x_ * 1.03, 0.037, z_] for x_, z_ in line] + [[x_, 0.012 if 0.33 < (z_ - back) / L < 0.47 else 0.0, z_] for x_, z_ in line]
            X = np.r_[out, sole]
            up = np.maximum(X[:, 1:2] - 0.085, 0) * np.array([shin[0], 0, shin[2]])
            return X[:, :1] * side + X[:, 1:2] * [0, 1, 0] + X[:, 2:] * f + [an[0], 0, an[2]] + up
        n1 = rings * sides + 36
        F, uv = [], []
        x, y, w, h = PLACES['boot']
        for b in range(2):
            o = b * n1
            for r in range(rings - 1):
                for k in range(sides):
                    k2 = (k + 1) % sides
                    F.append([o + r * sides + k, o + r * sides + k2, o + (r + 1) * sides + k2, o + (r + 1) * sides + k])
                    uk, uk2 = (min(k, sides - k) / (sides / 2)), (min(k + 1, sides - k - 1) / (sides / 2))
                    v0, v1 = 1 - r / (rings - 1), 1 - (r + 1) / (rings - 1)
                    uv.append([[uk, v0], [uk2, v0], [uk2, v1], [uk, v1]])
            q = o + rings * sides
            for k in range(18):
                k2 = (k + 1) % 18
                F.append([q + k, q + k2, q + 18 + k2, q + 18 + k])
                uv.append([[k / 9 % 1, -0.02], [(k + 1) / 9 % 1 or 1, -0.02], [(k + 1) / 9 % 1 or 1, -0.12], [k / 9 % 1, -0.12]])
            for k in range(8):
                F.append([q + 18 + k, q + 18 + k + 1, q + 18 + 16 - k, q + 18 + 17 - k][::-1])
                uv.append([[0.1, -0.14], [0.2, -0.14], [0.2, -0.16], [0.1, -0.16]])
        F, uv = np.array(F), np.array(uv, float)
        uv = np.stack([x + uv[..., 0] * w, y + 34 + uv[..., 1] * (h - 34)], -1)
        points = lambda P, g=1: np.r_[one(P, 'l'), one(P, 'r')]  # noqa: E731
        X, J = points(self.P), self.joints(self.P)
        W = np.zeros((2 * n1, len(JOINTS)))
        for b, s in enumerate('LR'):
            I = slice(b * n1, (b + 1) * n1)
            an, toe = J[JOINTS.index('foot' + s)], J[JOINTS.index('toe' + s)]
            f = (toe - an) * [1, 0, 1]
            l = np.linalg.norm(f)
            z = (X[I] - an) @ (f / l)
            up = np.clip((X[I][:, 1] - 0.10) / 0.05, 0, 1)
            tw = np.clip((z - l + 0.03) / 0.05, 0, 1) * (1 - up)
            W[I, JOINTS.index('shin' + s)] = up
            W[I, JOINTS.index('toe' + s)] = tw
            W[I, JOINTS.index('foot' + s)] = 1 - up - tw
        p = Part('boots', triangles(F), corner_uv(uv), points, W, 'boot')
        q = X[p.tris]
        # the outer side of every face
        n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
        mid = np.where((np.arange(len(X)) < n1)[:, None], J[JOINTS.index('footL')] * [1, 0, 1], J[JOINTS.index('footR')] * [1, 0, 1])
        self.boot_check = (n * (q.mean(1) - mid[p.tris[:, 0]] - [0, 0.05, 0])).sum(1)
        return p
