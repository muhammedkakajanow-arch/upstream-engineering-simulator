"""Hair, beards and what people wear on the head or over the overall. Hair is a shell over the scalp that
thins out to nothing at its edge; the painted hair of the skin picture goes on from there."""
import numpy as np

from human import normals, triangles
from parts import JOINTS, PLACES, Part, corner_uv
from sewn import Surface, block, box, rod, straps


def ramp(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bell(x, w):
    return np.exp(-((x / w) ** 2))


def fold(a):
    """0..1..0 without a jump."""
    return np.abs((a + 1) % 2 - 1)


class Marks:
    """Places of a face that hair and glasses go by."""

    def __init__(self, fig, P):
        hm = fig.hm
        self.eye = hm.joint(P, 'joint-l-eye')
        self.mouth = P[fig.lip_points].mean(0)
        q = P[fig.scalp_points]
        self.lo, self.hi = q.min(0), q.max(0)
        self.c = (self.lo + self.hi) / 2
        self.half = (self.hi - self.lo) / 2
        ear = P[fig.ear_points]
        self.ear = ear.mean(0) * [1, 1, 1]
        self.eyeball = fig.ball(P)


def beard_weight(X, m, li=0.0):
    """Where a beard grows: chin, jaw, upper lip."""
    ax, my = np.abs(X[:, 0]), X[:, 1] - m.mouth[1]
    top = m.mouth[1] + 0.0215 - 0.004 * bell(ax, 0.006) + 0.022 * ramp(0.035, 0.066, ax) - 0.010 * bell(ax - 0.030, 0.010)
    g = ramp(top + 0.005, top - 0.006, X[:, 1]) * ramp(-0.078, -0.060, my) * ramp(m.eye[2] - 0.085, m.eye[2] - 0.065, X[:, 2]) * (1 - ramp(0.05, 0.4, li))
    return g * (1 - 0.55 * bell(ax - 0.020, 0.006) * bell(my + 0.012, 0.007))


def hair_distance(X, eye):
    """Metres inside the line of the hair (below 0: skin). For the average head."""
    ax, y, z = np.abs(X[:, 0]), X[:, 1] - eye[1], X[:, 2] - eye[2]
    front = y - (0.060 + 0.007 * bell(ax - 0.038, 0.013) - 0.10 * np.maximum(ax - 0.052, 0))
    low = np.interp(z, [-0.150, -0.118, -0.108, -0.094, -0.072, -0.060], [-0.088, -0.070, -0.030, 0.014, 0.010, -0.018])
    side = np.minimum(-(z + 0.052) + 0.25 * np.maximum(y - 0.02, 0), (y - low) * 0.85)
    side = np.where(ax < 0.045, np.where(z < -0.10, y - low, -1), side)
    k = 0.006
    return k * np.log(np.exp(np.clip(front / k, -40, 40)) + np.exp(np.clip(side / k, -40, 40)))


COVERS = ('helmet', 'cap', 'beanie')


class Extras:
    def __init__(self, fig):
        self.fig = fig
        hm, P = fig.hm, fig.P
        self.F = hm.group('body')[0]
        self.T = triangles(self.F)
        self.marks = Marks(fig, P)
        self.rng = np.random.default_rng(11)
        self.parts = [self.shell(), self.skirt(), self.bun(), self.tail(), self.beard(), *self.hats(), self.headset(), self.glasses(), self.vest(),
                      self.muffs(), self.strap(), self.shades(), self.shield(), self.lining(), self.shirt(), *self.worn()]

    def on_head(self, n, share=None):
        W = np.zeros((n, len(JOINTS)))
        W[:, JOINTS.index('head')] = 1
        return W

    # ------------------------------------------------------------------ hair
    def thickness(self, style, d, s, seed):
        """Metres above the scalp; d: place from the middle of the head, 1 at its sides."""
        up, front, side = d[:, 1], d[:, 2], d[:, 0]
        top, back = ramp(-0.1, 0.75, up) * (1.12 - 0.42 * side ** 2), ramp(0.2, -0.7, front)
        lump = seed[:, 0]
        t = {
            'short': 0.0040 + 0.013 * top + 0.003 * back + 0.006 * top * ramp(0.1, 0.8, front) + 0.004 * lump * top,
            'side': 0.006 + 0.015 * top * (1 - 0.6 * bell(side - 0.42, 0.12)) * (1 + 0.35 * np.clip(-side, -0.5, 1)) + 0.004 * back + 0.007 * top * ramp(0.3, 0.9, front) + 0.003 * lump,
            'curly': 0.013 + 0.017 * top + 0.006 * back + 0.012 * lump,
            'tied': 0.0060 + 0.004 * top + 0.0015 * lump,
            'bob': 0.010 + 0.010 * top * (1 - 0.6 * bell(side - 0.1, 0.10)) + 0.010 * back + 0.002 * lump,
        }.get(style, 0.0030 + 0.0 * top)
        return t * ramp(-0.002, {'short': 0.030, 'side': 0.024, 'curly': 0.020}.get(style, 0.014), s) - 0.003 * (1 - ramp(-0.004, 0.003, s))

    def shell(self):
        fig, F = self.fig, self.F
        s = fig.hairline
        head = fig.islands['head'][0][0]
        keep = head & (s[F].max(1) > -0.002) & ~np.isin(F, fig.ear_points).any(1)
        f = F[keep]
        I = np.unique(f)
        at = np.full(len(fig.P), -1)
        at[I] = np.arange(len(I))
        T = self.T
        q = fig.P[I]
        seed = sum(np.sin(q @ np.array(k) + o) for k, o in (((210, 60, 90), 1), ((-120, 190, 130), 2), ((70, -160, 230), 3), ((260, 210, -180), 4)))[:, None] / 2.2

        def points(P, g, look):
            m = Marks(fig, P)
            hair = look.get('hair', {}).get('style', 'crop')
            d = (P[I] - m.c) / m.half
            t = self.thickness(hair, d, s[I], seed)
            if any(k in COVERS for k in look.get('gear', [])):
                t = np.where(d[:, 1] > -0.1, np.minimum(t, 0.002), np.minimum(t, 0.007))
            X = P[I] + normals(P, T)[I] * t[:, None]
            if hair == 'short':
                X[:, 2] += 0.004 * ramp(0.2, 0.9, d[:, 1]) * ramp(0, 0.03, s[I]) * ramp(0, 0.8, d[:, 2])
            return X
        d = (fig.P[f] - self.marks.c) / self.marks.half
        axis = np.array([0, -0.35, -0.94])
        u1 = np.array([0, 0.94, -0.35])
        a = np.arctan2(d[..., 0], d @ u1) / (np.pi / 3)
        a = np.where(np.abs(a - a.mean(1, keepdims=True)) > 2, a.mean(1, keepdims=True), a)
        v = np.arccos(np.clip(d @ axis / (np.linalg.norm(d, axis=-1) + 1e-9), -1, 1)) / np.pi
        p = Part('hair', triangles(at[f]), corner_uv(self.swatch(fold(a), v)), points, self.on_head(len(I)), 'hair')
        W = fig.W[I]
        p.weights = W
        return p

    def swatch(self, u, v):
        x, y, w, h = PLACES['hair']
        return np.stack([x + 2 + np.clip(u, 0, 1) * (w - 4), y + 2 + np.clip(v, 0, 1) * (h - 4)], -1)

    def grid(self, name, rows, cols, points, uv, kind, weights=None, wrap=False, turn=False):
        """A sheet of rows x cols points; points(P, g, look) gives them row by row."""
        F, U = [], []
        n = cols if wrap else cols - 1
        for r in range(rows - 1):
            for k in range(n):
                k2 = (k + 1) % cols
                F.append([r * cols + k, r * cols + k2, (r + 1) * cols + k2, (r + 1) * cols + k])
                U.append([uv(r, k), uv(r, k + 1), uv(r + 1, k + 1), uv(r + 1, k)])
        tris, tuv = triangles(np.array(F)), corner_uv(np.array(U, float))
        if turn:
            tris, tuv = tris[:, ::-1], tuv[:, ::-1]
        return Part(name, tris, tuv, points, self.on_head(rows * cols) if weights is None else weights, kind)

    def skirt(self):
        """Hair that hangs to the jaw, around the back and the sides."""
        rows, cols = 7, 21
        k = np.arange(cols)
        lump = np.array([0.5 + 0.28 * np.sin(k * 1.3 + r * 0.5) + 0.22 * np.sin(k * 2.9 - r * 0.7) for r in range(rows)])
        a = np.linspace(-1, 1, cols) * np.radians(128)  # 0 = back

        def points(P, g, look):
            m = Marks(self.fig, P)
            out = []
            top, low = m.eye[1] + 0.078, m.mouth[1] - 0.016
            for r in range(rows):
                t = r / (rows - 1)
                y = top + (low - top) * t
                wide = np.interp(t, [0, 0.25, 0.6, 0.85, 1], [0.92, 1.09, 1.15, 1.10, 1.00])
                deep = np.interp(t, [0, 0.25, 0.6, 0.85, 1], [0.94, 1.05, 1.0, 0.88, 0.78])
                rx, rz = m.half[0] * wide + 0.010, m.half[2] * deep + 0.010
                w = 1 + 0.035 * (lump[r] - 0.5) * (t > 0)
                b = a * (1.02 - 0.13 * np.sin(np.pi * t) - 0.10 * t)
                z = m.c[2] - np.cos(b) * rz * w
                out.append(np.stack([np.sin(b) * rx * w, np.full(cols, y) + 0.006 * (lump[r] - 0.5) * (t == 1), z], 1))
            out = np.concatenate(out)
            return np.r_[out, (out - [0, 0, m.c[2]]) * [0.955, 1, 0.955] + [0, 0, m.c[2]]]
        p = self.grid('skirt', rows, cols, points, lambda r, k: self.swatch(fold(k * 0.42), 0.95 - 0.8 * r / (rows - 1)), 'hair')
        n, last = rows * cols, (rows - 1) * cols
        edge = [[r * cols + k_ + q for q in ((0, cols, n + cols, n) if k_ else (cols, 0, n, n + cols))] for r in range(rows - 1) for k_ in (0, cols - 1)]
        edge += [[last + q + 1, last + q, n + last + q, n + last + q + 1] for q in range(cols - 1)]
        rim = triangles(np.array(edge))
        flat = np.tile(self.swatch(np.array([0.2, 0.3, 0.3]), np.array([0.2, 0.2, 0.3])), (len(rim), 1, 1))
        p.tris, p.uv = np.r_[p.tris, p.tris[:, ::-1] + n, rim], np.r_[p.uv, p.uv[:, ::-1], flat]
        p.weights = self.on_head(2 * n)
        return p

    def bun(self):
        rows, cols = 7, 10

        def points(P, g, look):
            m = Marks(self.fig, P)
            c = np.array([0, m.c[1] - 0.008, m.lo[2] - 0.016])
            out = []
            for r in range(rows):
                b = np.pi * (0.04 + 0.92 * r / (rows - 1))
                for k in range(cols):
                    q = 2 * np.pi * k / cols
                    rad = 0.036 * (1 + 0.07 * np.sin(3 * q + r))
                    out.append(c + [np.sin(b) * np.sin(q) * rad, np.sin(b) * np.cos(q) * rad, np.cos(b) * 0.026])
            return np.array(out)
        return self.grid('bun', rows, cols, points, lambda r, k: self.swatch(fold(r * 0.8 + k * 0.15), k / cols), 'hair', wrap=True)

    def tail(self):
        rows, cols = 7, 8
        W = self.on_head(rows * cols)
        for r in range(rows):
            t = r / (rows - 1)
            W[r * cols:(r + 1) * cols] = 0
            W[r * cols:(r + 1) * cols, JOINTS.index('head')] = 1 - 0.55 * t
            W[r * cols:(r + 1) * cols, JOINTS.index('neck')] = 0.55 * t

        def points(P, g, look):
            m = Marks(self.fig, P)
            start = np.array([0, m.c[1] - 0.004, m.lo[2] - 0.004])
            out = []
            for r in range(rows):
                t = r / (rows - 1)
                c = start + [0.006 * np.sin(t * 5), -0.185 * t ** 1.25, -0.045 * np.sin(np.pi * min(1, t * 1.25) * 0.75)]
                rad = np.interp(t, [0, 0.10, 0.4, 0.8, 1], [0.011, 0.021, 0.024, 0.017, 0.003])
                for k in range(cols):
                    q = 2 * np.pi * k / cols
                    out.append(c + [np.sin(q) * rad * 1.15, np.cos(q) * rad * 0.45 * (1 - t), np.cos(q) * rad * 0.85])
            return np.array(out)
        p = self.grid('tail', rows, cols, points, lambda r, k: self.swatch(fold(k * 0.5), 1 - r / (rows - 1)), 'hair', weights=W, wrap=True)
        return p

    def beard(self):
        fig, F = self.fig, self.F
        m0 = self.marks
        w = beard_weight(fig.P, m0, fig.lip)
        w[~fig.head_points] = 0
        w[fig.lip > 0.45] = 0
        n = np.bincount(F.ravel(), minlength=len(w)) + 1e-9
        for _ in range(2):
            w = np.bincount(F.ravel(), np.repeat(w[F].mean(1), 4), len(w)) / n
        w[~fig.head_points] = 0
        keep = fig.islands['head'][0][0] & (w[F].max(1) > 0.16) & (fig.lip[F].min(1) < 0.6)
        f = F[keep]
        I = np.unique(f)
        at = np.full(len(fig.P), -1)
        at[I] = np.arange(len(I))
        seed = np.sin(I * 78.233) * 43758.5453 % 1 * 2 - 1

        def points(P, g, look):
            m = Marks(fig, P)
            style = look.get('beard', {}).get('style', 'stubble')
            my, ax = fig.P[I][:, 1] - m0.mouth[1], np.abs(fig.P[I][:, 0])
            chin = ramp(-0.005, -0.045, my) * ramp(0.062, 0.02, ax)
            over = bell(my - 0.0125 + 0.10 * np.maximum(ax - 0.012, 0), 0.0085) * ramp(0.036, 0.026, ax) * (1 - ramp(0.25, 0.5, fig.lip[I]))
            b = ramp(0.18, 0.80, w[I])
            tuft = b * ramp(0.052, 0.032, ax)
            grown = {'full': (0.007 + 0.017 * chin) * b, 'short': (0.0035 + 0.0045 * chin) * b, 'goatee': (0.004 + 0.012 * chin) * tuft}.get(style, 0 * b)
            t = grown + 0.0012 * seed * (grown > 0.003) - 0.0025 * (1 - ramp(0.10, 0.30, tuft if style == 'goatee' else b if grown.any() else 0 * b))
            t = np.maximum(t, 0.0075 * over - 0.0025 * (1 - ramp(0.15, 0.40, over)))
            X = P[I] + normals(P, self.T)[I] * t[:, None]
            X[:, 1] -= 0.45 * np.maximum(t, 0) * chin
            return X
        q = fig.P[f]
        a = np.arctan2(q[..., 0], q[..., 2] - m0.eye[2] + 0.06) / (np.pi / 5)
        v = (q[..., 1] - m0.mouth[1] + 0.08) / 0.13
        return Part('beard', triangles(at[f]), corner_uv(self.swatch(fold(a), 0.95 - v * 0.7)), points, fig.W[I], 'beard')

    # ------------------------------------------------------------------ on the head
    def dome(self, name, uv, kind, gap, lift, edge, brim, peak, rows=8, cols=22, ribs=0.0, roll=0.0):
        """A hat: rings from the top to the edge, then outwards for the brim and back under it."""
        prof = [(np.sin(t * np.pi / 2) ** 0.92, np.cos(t * np.pi / 2) ** 0.80) for t in np.linspace(0.02, 1, rows)]

        def points(P, g, look):
            m = Marks(self.fig, P)
            rx, rz = m.half[0] + gap, m.half[2] + gap
            y0, top = m.eye[1] + edge, m.hi[1] + lift
            out = []
            a = 2 * np.pi * np.arange(cols) / cols  # 0 = front
            sx, cz = np.sin(a), np.cos(a)
            low = y0 - 0.012 * (cz < 0) * np.abs(cz)
            for s_, h in prof:
                rib = ribs * (bell(np.abs(sx) - 0.0, 0.10) + bell(np.abs(sx) - 0.42, 0.09)) * ramp(0.98, 0.7, s_)
                out.append(np.stack([sx * rx * s_, low + (top - low) * h + rib, cz * rz * s_ + m.c[2]], 1))
            front = np.clip(cz, 0, 1) ** 1.3
            if roll:
                for w_, dy in ((roll, 0.026), (roll * 1.3, 0.008), (roll * 0.3, -0.008)):
                    out.append(np.stack([sx * (rx + w_), low + dy, cz * (rz + w_) + m.c[2]], 1))
            else:
                b = brim + (peak - brim) * front
                for k, dy in ((1.0, -0.004), (1.0, -0.008), (0.0, -0.007)):
                    drop = -0.10 * (b - brim)
                    out.append(np.stack([sx * (rx + b * k), low + dy + drop * k, cz * (rz + b * k) + m.c[2]], 1))
            return np.concatenate(out)
        rows_ = rows + 3
        return self.grid(name, rows_, cols, points, lambda r, k: uv(r / (rows_ - 1), k / cols), kind, wrap=True, turn=True)

    def hats(self):
        x, y, w, h = PLACES['gear']
        gear = lambda t, k: [x + 3 + fold(k * 4) * (w - 6), y + 3 + (1 - t) * (h - 6)]  # noqa: E731
        px, py, pw, ph = PLACES['plain']
        knit = lambda t, k: [px + 3 + fold(k * 4) * (pw - 6), py + 3 + (1 - t) * (ph - 6)]  # noqa: E731
        return [self.hard_hat(gear),
                self.dome('cap', gear, 'cap', 0.009, 0.016, 0.050, 0.0008, 0.066),
                self.dome('beanie', knit, 'cap', 0.010, 0.020, 0.040, 0, 0, roll=0.007)]

    def hard_hat(self, uv):
        """Shell with three ridges along the crown, a brim all around that is longer in front, a rolled edge."""
        rows, cols = 11, 32
        a = 2 * np.pi * np.arange(cols) / cols + 0.0  # 0 = front
        sx, cz = np.sin(a), np.cos(a)
        level = np.r_[0.0, 0.16, 0.32, 0.47, 0.61, 0.73, 0.83, 0.91, 0.965, 0.99, 1.0]

        def shell(P):
            m = Marks(self.fig, P)
            rx, rz = m.half[0] + 0.024, m.half[2] + 0.026
            tilt = 0.10  # lower behind than in front
            y0, top = m.eye[1] + 0.050, m.hi[1] + 0.036

            def at(s, sx, cz):
                h = (1 - s ** 2.5) ** (1 / 1.9)
                z = cz * rz * s
                return np.stack([sx * rx * s, y0 + tilt * z + (top - y0) * h, z + m.c[2]], -1)
            return at, rx, rz, y0, tilt, m

        def points(P, g, look):
            at, rx, rz, y0, tilt, m = shell(P)
            out = [at(s, sx, cz) for s in level]
            b = 0.013 + 0.040 * np.clip(cz, 0, 1) ** 2.2 + 0.006 * np.clip(-cz, 0, 1)
            for k, dy in ((0.55, -0.0015), (1.0, -0.006), (1.02, -0.0095), (0.9, -0.0100), (0.0, -0.0065)):
                z = cz * (rz + b * k)
                out.append(np.stack([sx * (rx + b * k), y0 + tilt * z + dy - 0.10 * b * k * np.clip(cz, 0, 1), z + m.c[2]], 1))
            # ridges: thin bands that rise out of the crown
            for x0, w in ((0.0, 0.016), (0.040, 0.010), (-0.040, 0.010)):
                t = np.linspace(-0.80, 0.86, 12)
                for u, lift in ((-0.62, -0.002), (-0.40, 0.0055), (0.40, 0.0055), (0.62, -0.002)):
                    x = (x0 + u * w) / rx
                    s = np.minimum(np.hypot(x, t), 0.97)
                    q = at(s, x / np.maximum(s, 1e-6), t / np.maximum(s, 1e-6))
                    q[:, 1] += lift * np.minimum(1, (0.90 - np.abs(t)) / 0.12)
                    out.append(q)
            return np.concatenate(out)
        n = rows + 5
        p = self.grid('helmet', n, cols, points, lambda r, k: uv(r / (n - 1), k / cols), 'gear', wrap=True, turn=True)
        F, U, o = [], [], n * cols
        for _ in range(3):
            for r in range(3):
                for i in range(11):
                    F.append([o + r * 12 + i, o + (r + 1) * 12 + i, o + (r + 1) * 12 + i + 1, o + r * 12 + i + 1][::-1])
                    U.append([uv(0.2 + 0.05 * r, i / 48), uv(0.25 + 0.05 * r, i / 48), uv(0.25 + 0.05 * r, (i + 1) / 48), uv(0.2 + 0.05 * r, (i + 1) / 48)][::-1])
            o += 48
        p.tris, p.uv = np.r_[p.tris, triangles(np.array(F))], np.r_[p.uv, corner_uv(np.array(U, float))]
        p.weights = self.on_head(o)
        return p

    def tube(self, line, r, sides=6):
        """Points around a line of points; r: one radius or one for every point."""
        line = np.asarray(line, float)
        d = np.gradient(line, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        up = np.array([0.13, 0.2, 0.97])
        out = []
        for c, t, s in zip(line, d, np.broadcast_to(r, len(line))):
            a = np.cross(t, up)
            a /= np.linalg.norm(a)
            b = np.cross(t, a)
            for k in range(sides):
                q = 2 * np.pi * k / sides
                out.append(c + (a * np.cos(q) + b * np.sin(q)) * s)
        return np.array(out)

    def bundle(self, name, pieces, kind):
        """Several tubes as one part; pieces(P) -> [(line, radius, sides)]."""
        x, y, w, h = PLACES['gear']
        F, o = [], 0
        for line, r, sides in pieces(self.fig.P):
            n = len(line)
            for i in range(n - 1):
                for k in range(sides):
                    k2 = (k + 1) % sides
                    F.append([o + i * sides + k, o + i * sides + k2, o + (i + 1) * sides + k2, o + (i + 1) * sides + k])
            for e, turn in ((0, 1), (n - 1, -1)):  # ends
                b = o + e * sides
                for k in range(1, sides - 1, 2):
                    F.append([b, b + k, b + k + 1, b + min(k + 2, sides - 1)][::-1 if turn > 0 else 1])
            o += n * sides
        F = np.array(F)
        points = lambda P, g, look: np.concatenate([self.tube(*p) for p in pieces(P)])  # noqa: E731
        X = points(self.fig.P, 1, {})
        T = triangles(F)
        flat = np.stack([x + 6 + fold(X[:, 0] * 5 + X[:, 2] * 3) * (w - 12), y + 6 + fold(X[:, 1] * 5 + X[:, 2] * 2) * (h - 12)], -1)
        # faces look outwards
        return Part(name, T, flat[T], points, self.on_head(len(X)), kind)

    def headset(self):
        def pieces(P):
            m = Marks(self.fig, P)
            w, y, z = m.half[0] + 0.006, m.eye[1] - 0.012, m.ear[2] + 0.004
            top = m.hi[1] + 0.016
            a = np.linspace(-0.5, 0.5, 11) * np.pi
            band = [[np.sin(t) * (w + 0.012), y + 0.025 + (top - y - 0.025) * max(0, np.cos(t)) ** 0.72, z] for t in a]
            cups = [([[s * (w - 0.004), y, z], [s * (w + 0.004), y, z], [s * (w + 0.020), y, z], [s * (w + 0.027), y, z]], 0.034, 12) for s in (1, -1)]
            boom = [[w + 0.018, y - 0.02, z + 0.02], [w + 0.014, m.mouth[1] + 0.02, z + 0.055], [w - 0.012, m.mouth[1] - 0.004, m.mouth[2] - 0.004], [0.034, m.mouth[1] - 0.010, m.mouth[2] + 0.016]]
            return [(band, 0.0065, 6), *cups, (boom, 0.0028, 5), ([boom[-1], [0.022, m.mouth[1] - 0.011, m.mouth[2] + 0.022]], 0.0065, 6)]
        return self.bundle('headset', pieces, 'gear')

    def glasses(self):
        def pieces(P):
            m = Marks(self.fig, P)
            e, z = m.eye, m.eyeball[2] + 0.0125
            out = []
            for s in (1, -1):
                a = np.linspace(0, 2 * np.pi, 13)
                sx, sy = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.62, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.7
                out.append((np.stack([s * (e[0] + 0.001 + sx * 0.0245), e[1] - 0.003 + sy * 0.0165, z - 0.10 * np.maximum(0, sx * 0.0245)], 1), 0.0017, 4))
                x0 = e[0] + 0.0255
                out.append((np.array([[s * x0, e[1] + 0.005, z - 0.003], [s * (x0 + 0.009), e[1] + 0.006, z - 0.012], [s * (m.half[0] + 0.004), e[1] + 0.005, m.ear[2] + 0.02], [s * (m.half[0] + 0.004), e[1] - 0.006, m.ear[2] - 0.004]]), 0.0018, 4))
            b = e[0] - 0.0235
            out.append((np.array([[-b, e[1] + 0.002, z], [-b * 0.4, e[1] + 0.005, z + 0.002], [b * 0.4, e[1] + 0.005, z + 0.002], [b, e[1] + 0.002, z]]), 0.0016, 4))
            return out
        return self.bundle('glasses', pieces, 'gear')

    # ------------------------------------------------------------------ over the overall
    def vest(self):
        fig = self.fig
        suit = [p for p in fig.parts if p.name == 'suit'][0]
        X = suit.points(fig.P, 1.0)
        def inside(Q):
            """Metres inside the outline of the vest."""
            ax, y, z = np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]
            arm = 0.185 - 0.055 * ramp(1.12, 1.30, y) - ax
            neck = np.where(z > 0.03, 1.50 - 0.9 * np.maximum(0, 0.115 - ax), 1.535 - 0.35 * np.maximum(0, 0.10 - ax)) - y
            return np.minimum(np.minimum(arm, neck), y - 1.00)
        f = inside(X)
        keep = (suit.piece < 4) & (f[suit.tris].max(1) > -0.004)
        T = suit.tris[keep]
        I = np.unique(T)
        at = np.full(len(X), -1)
        at[I] = np.arange(len(I))

        def points(P, g, look):
            Y = suit.points(P, g)
            return Y[I] + normals(Y, suit.tris)[I] * (0.014 * ramp(0.0, 0.012, f[I]) - 0.004 * (1 - ramp(-0.004, 0.004, f[I])))[:, None]
        p = Part('vest', at[T], suit.uv[keep], points, suit.weights[I], 'cloth')
        return p

    # ------------------------------------------------------------------ for work on a rig
    def muffs(self):
        """Ear defenders whose arms hold on to the hard hat."""
        def pieces(P):
            m = Marks(self.fig, P)
            w, y, z = m.half[0] + 0.004, m.ear[1] + 0.001, m.ear[2] + 0.002
            out = []
            for s in (1, -1):
                line = [[s * (w + d), y, z] for d in (-0.008, 0.002, 0.0021, 0.022, 0.031, 0.034)]
                out.append((line, np.array([0.036, 0.038, 0.034, 0.037, 0.031, 0.017]), 12))
                out.append(([[s * (w + 0.026), y + 0.010, z], [s * (w + 0.036), y + 0.045, z + 0.002], [s * (w + 0.030), m.eye[1] + 0.066, z + 0.004]], 0.0045, 6))
            return out
        return self.bundle('muffs', pieces, 'gear')

    def strap(self):
        """Chin strap: from the hard hat along the cheeks and under the chin."""
        fig, m = self.fig, self.marks
        skin = Surface(self.T[np.isin(self.T, np.where(fig.head_points)[0]).all(1)], lambda P, g: P, fig.W, fig.P)
        e, z = m.eye, m.ear[2]
        right = [[0.078, e[1] + 0.058, z + 0.030], [0.074, e[1] + 0.012, z + 0.027], [0.070, e[1] - 0.035, z + 0.026], [0.060, m.mouth[1] - 0.022, z + 0.030], [0.036, m.mouth[1] - 0.052, z + 0.052], [0.0, m.mouth[1] - 0.066, z + 0.066]]
        line = right + [[-a, b, c] for a, b, c in right[-2::-1]]
        return straps('strap', skin, [(line, False)], 0.013, 0.0026, -0.002)

    def shades(self):
        """Safety glasses with one curved pane."""
        rows, cols = 4, 17

        def points(P, g, look):
            m = Marks(self.fig, P)
            e, front = m.eye, m.eyeball[2] + 0.021
            t = np.linspace(-1, 1, cols)
            half = m.half[0] + 0.001
            x = half * np.sin(t * 1.30) / np.sin(1.30)
            z = front - (front - m.ear[2] - 0.050) * (1 - np.cos(t * 1.30)) / (1 - np.cos(1.30))
            nose, out = bell(x, 0.0125), []
            for k in np.linspace(1, -1, rows):
                y = e[1] + 0.001 + np.where(k > 0, 0.0165 * k, 0.0195 * k) * (1 - 0.30 * np.abs(t) ** 3)
                y = y + (0.0185 * nose if k < -0.9 else 0.004 * nose if k < 0 else 0)
                out.append(np.stack([x, y, z + 0.0025 * (1 - k * k) + 0.002 * nose], 1))
            return np.concatenate(out)
        x, y, w, h = PLACES['plain']
        p = self.grid('shades', rows, cols, points, lambda r, k: [x + 10 + k, y + 10 + r], 'lens', turn=True)

        def arms(P):
            m = Marks(self.fig, P)
            w, y = m.half[0] + 0.002, m.eye[1] + 0.012
            return [(np.array([[s * w, y - 0.004, m.ear[2] + 0.052], [s * (w + 0.002), y, m.ear[2] + 0.024], [s * (w + 0.001), y - 0.010, m.ear[2] - 0.004]]), 0.0030, 5) for s in (1, -1)]
        q = self.bundle('arms', arms, 'gear')
        one, two, n = p.points, q.points, rows * cols
        p.points = lambda P, g, look: np.r_[one(P, g, look), two(P, g, look)]
        p.tris, p.uv = np.r_[p.tris, q.tris + n], np.r_[p.uv, q.uv * 0 + [x + 12, y + 12]]
        p.weights = self.on_head(len(p.points(self.fig.P, 1, {})))
        return p

    def shield(self):
        """The mask of a welder, folded down: a bent plate with a dark window."""
        rows, cols = 6, 11
        t = np.linspace(-1, 1, cols)

        def points(P, g, look):
            m = Marks(self.fig, P)
            out = []
            for k in np.linspace(0, 1, rows):
                y = m.eye[1] + 0.075 - k * (m.eye[1] + 0.075 - m.mouth[1] + 0.085)
                wide = m.half[0] + 0.026 - 0.022 * k ** 2
                ahead = m.eyeball[2] + 0.052 + 0.012 * np.sin(np.pi * k) - 0.016 * k ** 3
                out.append(np.stack([wide * np.sin(t * 1.5) / np.sin(1.5), np.full(cols, y), ahead - (ahead - m.ear[2] - 0.022) * (1 - np.cos(t * 1.5)) / (1 - np.cos(1.5))], 1))
            out = np.concatenate(out)
            c = np.array([0, m.eye[1], m.ear[2]])
            glass = np.array([[x, m.eye[1] + dy, m.eyeball[2] + 0.0665 - 1.4 * x * x] for dy in (0.027, -0.023) for x in (-0.052, 0, 0.052)])
            return np.r_[out, (out - c) * [0.97, 1, 0.97] + c, glass]
        x, y, w, h = PLACES['gear']
        p = self.grid('shield', rows, cols, points, lambda r, k: [x + 10 + k * 9, y + 10 + r * 14], 'gear', turn=True)
        n = rows * cols
        g = np.array([[2 * n + 1, 2 * n, 2 * n + 3], [2 * n + 1, 2 * n + 3, 2 * n + 4], [2 * n + 2, 2 * n + 1, 2 * n + 4], [2 * n + 2, 2 * n + 4, 2 * n + 5]])
        p.tris = np.r_[p.tris, p.tris[:, ::-1] + n, g]
        p.uv = np.r_[p.uv, p.uv[:, ::-1], np.full((4, 3, 2), 1.0) * [PLACES['lens'][0] + 4, PLACES['lens'][1] + 4]]
        p.weights = self.on_head(2 * n + 6)
        return p

    def suit(self):
        s = [p for p in self.fig.parts if p.name == 'suit'][0]
        return s, Surface(s.tris, s.points, s.weights, self.fig.P)

    def lining(self):
        """The inner side of the collar, seen from in front."""
        s, _ = self.suit()
        X = s.points(self.fig.P, 1.0)
        c = X[s.tris].mean(1)
        keep = (c[:, 1] > 1.50) & (np.abs(c[:, 0]) < 0.095)
        T = s.tris[keep]
        I = np.unique(T)
        at = np.full(len(X), -1)
        at[I] = np.arange(len(I))

        def points(P, g, look):
            Y = s.points(P, g)
            return Y[I] - normals(Y, s.tris)[I] * 0.0025
        return Part('lining', at[T][:, ::-1], s.uv[keep][:, ::-1], points, s.weights[I], 'cloth')

    def shirt(self):
        """What shows of the shirt in the collar."""
        P, F = self.fig.P, self.F
        c = P[F].mean(1)
        keep = (np.abs(c[:, 0]) < 0.115) & (c[:, 1] > np.where(c[:, 2] > 0.02, 1.40, 1.485)) & (c[:, 1] < 1.475 + 0.028 * ramp(0.05, -0.03, c[:, 2])) & (c[:, 2] > -0.12) & (np.abs(c[:, 0]) < np.where(c[:, 2] > 0.02, 0.07, 0.075))
        f = F[keep]
        I = np.unique(f)
        at = np.full(len(P), -1)
        at[I] = np.arange(len(I))
        x, y, w, h = PLACES['plain']
        uv = np.stack([x + 10 + (w - 20) * np.clip(P[f][..., 0] * 3 + 0.5, 0, 1), y + 10 + (h - 20) * np.clip((P[f][..., 1] - 1.35) * 5, 0, 1)], -1)
        return Part('shirt', triangles(at[f]), corner_uv(uv), lambda P, g, look: P[I] + normals(P, self.T)[I] * 0.0045, self.fig.W[I], 'cap')

    def belt(self):
        """A stiff belt with a buckle: the tight hull around the waist of the overall, never inside its folds."""
        s, _ = self.suit()
        X = s.points(self.fig.P, 1.0)
        arms = [i for i, j in enumerate(JOINTS) if any(k in j.lower() for k in ('arm', 'hand', 'finger', 'thumb', 'shoulder', 'clav'))]
        near = (np.abs(X[:, 1] - 1.045) < 0.034) & (s.weights[:, arms].sum(1) < 0.05) & (np.abs(X[:, 0]) < 0.25)
        n = 28
        a = 2 * np.pi * np.arange(n) / n
        d = np.stack([np.sin(a), np.cos(a)], 1)
        turn = np.cos(a[:, None] - a[None])
        W = np.zeros((n * 4 + 8, len(JOINTS)))
        rest = s.weights[near].mean(0)
        W[:] = rest / rest.sum()
        F, U = [], []
        x, y, w, h = PLACES['plain']
        for r in range(3):
            for i in range(n):
                j = (i + 1) % n
                F.append([r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i])
                u = lambda c, e: [x + 4 + (w - 8) * (0.2 + 0.2 * c), y + 4 + (h - 8) * ((e * 0.13) % 0.8)]  # noqa: E731
                U.append([u(r, i), u(r, i + 1), u(r + 1, i + 1), u(r + 1, i)])
        o = n * 4
        F += [[o, o + 1, o + 2, o + 3], [o + 4, o + 5, o + 6, o + 7]]
        U += [[[x + 60, y + 60]] * 4] * 2

        def points(P, g, look):
            Y = s.points(P, g)[near]
            c = (Y.max(0) + Y.min(0)) / 2
            reach = ((Y - c)[:, [0, 2]] @ d.T).max(0)
            far = np.where(turn > 0.2, reach[None] / np.maximum(turn, 0.2), 9).min(1)
            y0, out = Y[:, 1].mean(), []
            for dy, e in ((-0.024, -0.004), (-0.021, 0.006), (0.021, 0.006), (0.024, -0.004)):
                q = d * (far + e)[:, None]
                out.append(np.stack([c[0] + q[:, 0], np.full(n, y0 + dy), c[2] + q[:, 1]], 1))
            z = c[2] + far[0] + 0.0105
            for hx, hy, dz in ((0.030, 0.027, 0), (0.019, 0.015, 0.0015)):
                out.append(np.array([[-hx, y0 - hy, z + dz], [hx, y0 - hy, z + dz], [hx, y0 + hy, z + dz], [-hx, y0 + hy, z + dz]]) + [c[0], 0, 0])
            return np.concatenate(out)
        return Part('belt', triangles(np.array(F)), corner_uv(np.array(U, float)), points, W, 'gear')

    def worn(self):
        """Belt, harness, radio, gas detector: on the overall of whoever wears it."""
        _, skin = self.suit()
        q = [[0.0, 1.300, 0.12], [0.085, 1.325, 0.10], [0.115, 1.42, 0.07], [0.105, 1.49, 0.0], [0.085, 1.45, -0.09], [0.040, 1.36, -0.12], [0.0, 1.31, -0.13]]
        w = lambda s: [[s * 0.085, 1.325, 0.10], [s * 0.095, 1.20, 0.13], [s * 0.105, 1.06, 0.13]]  # noqa: E731
        up = lambda s: [[s * 0.085, 1.325, 0.10], [s * 0.112, 1.41, 0.08], [s * 0.112, 1.49, 0.0], [s * 0.088, 1.44, -0.10], [s * 0.040, 1.36, -0.13], [-s * 0.040, 1.24, -0.13], [-s * 0.095, 1.08, -0.12]]  # noqa: E731
        thigh = lambda s: [[s * 0.13, 1.00, 0.10], [s * 0.10, 0.90, 0.13], [s * 0.045, 0.835, 0.09], [s * 0.030, 0.82, -0.02], [s * 0.06, 0.85, -0.12], [s * 0.13, 0.90, -0.13], [s * 0.20, 0.965, -0.05], [s * 0.19, 1.00, 0.04]]  # noqa: E731
        both = lambda f: [(f(1), False), (f(-1), False)]  # noqa: E731
        harness = straps('harness', skin, both(up) + both(w) + [([[0.09, 1.300, 0.12], [0, 1.297, 0.15], [-0.09, 1.300, 0.12]], False), (thigh(1), True), (thigh(-1), True)], 0.044, 0.010, step=0.034)
        belt = self.belt()
        radio = block('radio', skin, [0.098, 1.300, 0.14], [*box((-0.029, -0.062, -0.012), (0.029, 0.048, 0.030), 0.005), *box((-0.023, -0.008, 0.028), (0.023, 0.030, 0.0325), 0.002), *rod((0.017, 0.046, 0.008), (0.017, 0.150, 0.008), 0.0062, 0.0042),
                      *rod((-0.012, 0.046, 0.008), (-0.012, 0.060, 0.008), 0.0075, 0.0075, 8)], 'chest', 0.06)
        meter = block('meter', skin, [-0.100, 1.318, 0.14], [*box((-0.029, -0.044, -0.010), (0.029, 0.044, 0.022), 0.007)], 'chest', -0.05)
        return [belt, harness, radio, meter]
