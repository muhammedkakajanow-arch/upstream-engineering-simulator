"""Things that are fastened to the clothes or the skin: straps, belt, radio, chin strap. They are laid once on
the average person; every point remembers its triangle, so it goes along with every other shape and movement."""
import numpy as np
from scipy.spatial import cKDTree

from human import normals
from parts import JOINTS, PLACES, Part


class Surface:
    """tris: triangles of a skin; points(P, g): its points for a person; P: the average person."""

    def __init__(self, tris, points, weights, P):
        self.tris, self.points, self.weights = tris, points, weights
        self.X = points(P, 1.0)
        self.N = normals(self.X, tris)
        k = np.array([[a, b, 1 - a - b] for a in np.linspace(0, 1, 8) for b in np.linspace(0, 1, 8) if a + b <= 1.0001])
        self.k = k
        self.tree = cKDTree(np.einsum('kj,njc->nkc', k, self.X[tris]).reshape(-1, 3))

    def bind(self, Q):
        """Nearest places of the points Q: (triangle, shares of its corners)."""
        i = self.tree.query(Q)[1]
        t = i // len(self.k)
        c = self.X[self.tris[t]]
        e1, e2, d = c[:, 1] - c[:, 0], c[:, 2] - c[:, 0], Q - c[:, 0]
        a, b, m, p, q = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1), (d * e1).sum(1), (d * e2).sum(1)
        det = a * m - b * b + 1e-15
        u, v = np.clip((m * p - b * q) / det, 0, 1), np.clip((a * q - b * p) / det, 0, 1)
        s = np.maximum(u + v, 1)
        u, v = u / s, v / s
        return t, np.stack([1 - u - v, u, v], 1)

    def at(self, place, X, N):
        t, k = place
        n = np.einsum('nk,nkc->nc', k, N[self.tris[t]])
        return np.einsum('nk,nkc->nc', k, X[self.tris[t]]), n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

    def weight(self, place):
        t, k = place
        return np.einsum('nk,nkc->nc', k, self.weights[self.tris[t]])


def dense(line, step=0.022, closed=False):
    line = np.asarray(line, float)
    if closed:
        line = np.r_[line, line[:1]]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    n = max(2, int(round(d[-1] / step)) + 1)
    t = np.linspace(0, d[-1], n)
    out = np.stack([np.interp(t, d, line[:, k]) for k in range(3)], 1)
    return out[:-1] if closed else out


def straps(name, skin, lines, width, high=0.007, low=-0.004, kind='gear', place='plain', step=0.022):
    """Bands of `width` metres along lines [(points, closed)] on a skin. Cross-section: edge, top, top, edge."""
    x, y, w, h = PLACES[place]
    F, U, binds, offs, count = [], [], [], [], 0
    for line, closed in lines:
        q = dense(line, step, closed)
        for _ in range(2):  # down to the skin, then even once more
            q, n = skin.at(skin.bind(q), skin.X, skin.N)
        d = (np.roll(q, -1, 0) - np.roll(q, 1, 0)) if closed else np.gradient(q, axis=0)
        s = np.cross(n, d)
        s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-12
        m = len(q)
        for k, o in ((-0.5, low), (-0.46, high), (0.46, high), (0.5, low)):
            binds.append(q + s * k * width)
            offs.append(np.full(m, o))
        for i in range(m if closed else m - 1):
            j = (i + 1) % m
            for r in range(3):
                a, b = count + r * m, count + (r + 1) * m
                F += [[a + i, b + j, b + i], [a + i, a + j, b + j]]
                u = lambda c, e: [x + 4 + (w - 8) * (0.2 + 0.2 * c), y + 4 + (h - 8) * ((e * 0.09) % 0.8)]  # noqa: E731
                U += [[u(r, i), u(r + 1, i + 1), u(r + 1, i)], [u(r, i), u(r, i + 1), u(r + 1, i + 1)]]
        count += 4 * m
    P0 = skin.bind(np.concatenate(binds))
    off = np.concatenate(offs)[:, None]

    def points(P, g, look):
        X = skin.points(P, g)
        q, n = skin.at(P0, X, normals(X, skin.tris))
        return q + n * off
    return Part(name, np.array(F), np.array(U, float), points, skin.weight(P0), kind)


def box(lo, hi, bevel=0.004):
    """Block with cut edges towards +z: quads with their own points, so that the edges stay sharp."""
    (x0, y0, z0), (x1, y1, z1), b = lo, hi, bevel
    back, ring, front = z0, z1 - b, z1
    a = [[x0, y0, back], [x1, y0, back], [x1, y1, back], [x0, y1, back]]
    c = [[x0, y0, ring], [x1, y0, ring], [x1, y1, ring], [x0, y1, ring]]
    d = [[x0 + b, y0 + b, front], [x1 - b, y0 + b, front], [x1 - b, y1 - b, front], [x0 + b, y1 - b, front]]
    q = [d]
    for i in range(4):
        j = (i + 1) % 4
        q += [[a[i], a[j], c[j], c[i]], [c[i], c[j], d[j], d[i]]]
    return q


def rod(p, q, r0, r1, sides=6):
    p, q = np.array(p, float), np.array(q, float)
    d = (q - p) / np.linalg.norm(q - p)
    a = np.cross(d, [0.13, 0.2, 0.97])
    a /= np.linalg.norm(a)
    b = np.cross(d, a)
    ring = lambda c, r: [c + (a * np.cos(t) + b * np.sin(t)) * r for t in np.arange(sides) * 2 * np.pi / sides]  # noqa: E731
    lo, hi = ring(p, r0), ring(q, r1)
    out = [[lo[i], lo[(i + 1) % sides], hi[(i + 1) % sides], hi[i]] for i in range(sides)]
    return out + [[hi[0], hi[k], hi[k + 1], hi[min(k + 2, sides - 1)]] for k in range(1, sides - 1, 2)]


def block(name, skin, place, quads, bone, lean=0.0, kind='gear', where='gear'):
    """Something stiff on the clothes; quads in metres: x to the left of the person, y up, z away from the body."""
    x, y, w, h = PLACES[where]
    Q = np.array(quads, float)
    n = len(Q)
    F = np.arange(n * 4).reshape(-1, 4)
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    c = Q.reshape(-1, 3)
    flat = np.stack([x + 8 + (w - 16) * ((c[:, 0] * 4 + 0.5) % 1), y + 8 + (h - 16) * ((c[:, 1] * 3 + c[:, 2] * 2 + 0.5) % 1)], 1)
    P0 = skin.bind(np.array([place], float))
    W = np.zeros((n * 4, len(JOINTS)))
    W[:, JOINTS.index(bone)] = 1

    def points(P, g, look):
        X = skin.points(P, g)
        q, k = skin.at(P0, X, normals(X, skin.tris))
        out = k[0] * [1, 0.35, 1]
        out /= np.linalg.norm(out)
        up = np.array([np.sin(lean), np.cos(lean), 0])
        up = up - out * (up @ out)
        up /= np.linalg.norm(up)
        return q[0] + c[:, :1] * np.cross(up, out) + c[:, 1:2] * up + c[:, 2:] * out
    return Part(name, T, flat[T], points, W, kind)
