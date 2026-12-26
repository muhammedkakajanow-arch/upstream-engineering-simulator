"""Pictures for the figures: colour, relief and masks, painted by calculation from the place of every
picture point on the average person. No photograph and no scan is used.

colour (rgb)  skin, cloth, boots ... in a light neutral tone; the figure tints it
relief        normal map: folds of the simulated cloth, seams, weave, pores, brows, creases
masks  (rgb)  skin:  r hair of brows and scalp, g beard, b hollows under eyes and cheeks
              hands: g pads of a glove
              cloth: r reflecting band and lettering, g dirt and wear, b second colour (shoulders, pockets)
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

from extras import Marks, beard_weight, bell, hair_distance, ramp
from human import normals, triangles
from parts import CLOTH, JOINTS, PLACES, SIZE, SUIT, corner_uv


def raster(uv, attrs):
    """Fills triangles given in pixels (y up); returns (SIZE, SIZE, k) with the first row at the top, and what was hit."""
    out, hit = np.zeros((SIZE, SIZE, attrs.shape[2])), np.zeros((SIZE, SIZE), bool)
    lo, hi = np.floor(uv.min(1)).astype(int) - 1, np.ceil(uv.max(1)).astype(int) + 1
    for t, a, (x0, y0), (x1, y1) in zip(uv, attrs, np.clip(lo, 0, SIZE - 1), np.clip(hi, 0, SIZE - 1)):
        d = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
        if abs(d) < 1e-9:
            continue
        X, Y = np.arange(x0, x1 + 1) + 0.5, (np.arange(y0, y1 + 1) + 0.5)[:, None]
        l0 = ((t[1, 1] - t[2, 1]) * (X - t[2, 0]) + (t[2, 0] - t[1, 0]) * (Y - t[2, 1])) / d
        l1 = ((t[2, 1] - t[0, 1]) * (X - t[2, 0]) + (t[0, 0] - t[2, 0]) * (Y - t[2, 1])) / d
        l2 = 1 - l0 - l1
        m = (l0 >= -0.02) & (l1 >= -0.02) & (l2 >= -0.02)
        if m.any():
            yy, xx = np.nonzero(m)
            r = SIZE - 1 - (yy + y0)
            out[r, xx + x0] = l0[m][:, None] * a[0] + l1[m][:, None] * a[1] + l2[m][:, None] * a[2]
            hit[r, xx + x0] = True
    return out, hit


def spread(img, hit):
    """Continues the colours over the borders, so that small pictures of it do not bleed."""
    i = ndimage.distance_transform_edt(~hit, return_distances=False, return_indices=True)
    return img[tuple(i)]


class Noise:
    def __init__(self, seed):
        self.g = np.random.default_rng(seed).random((64, 64, 64))

    def __call__(self, p, scale, octaves=3):
        """Smooth noise 0..1 at points (n, 3) in metres; scale: size of a spot in metres (one number or three)."""
        out, amp, tot = 0, 1.0, 0
        for o in range(octaves):
            q = p / np.asarray(scale) * 2 ** o + o * 7.3
            i = np.floor(q).astype(int)
            f = q - i
            f = f * f * (3 - 2 * f)
            v = 0
            for dx in (0, 1):
                for dy in (0, 1):
                    for dz in (0, 1):
                        w = np.abs(1 - dx - f[..., 0]) * np.abs(1 - dy - f[..., 1]) * np.abs(1 - dz - f[..., 2])
                        v = v + w * self.g[(i[..., 0] + dx) % 64, (i[..., 1] + dy) % 64, (i[..., 2] + dz) % 64]
            out, tot, amp = out + v * amp, tot + amp, amp * 0.5
        return out / tot


def occlusion(P, tris, X, N, n=96, size=420, reach=None, seed=3):
    """Share of the open sky over points X with normals N: depth pictures from many directions."""
    rng = np.random.default_rng(seed)
    d = rng.normal(size=(n, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    lo, hi = P.min(0), P.max(0)
    mid, r = (lo + hi) / 2, np.linalg.norm(hi - lo) / 2 * 1.01
    seen, tot = np.zeros(len(X)), np.zeros(len(X))
    c = P[tris]
    # sample the surface densely instead of filling triangles
    area = np.linalg.norm(np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]), axis=1)
    k = rng.choice(len(tris), 900000, p=area / area.sum())
    u, v = rng.random((2, len(k)))
    f = u + v > 1
    u[f], v[f] = 1 - u[f], 1 - v[f]
    S = c[k, 0] + (c[k, 1] - c[k, 0]) * u[:, None] + (c[k, 2] - c[k, 0]) * v[:, None]
    for w in d:
        a = np.cross(w, [0.3, 0.9, 0.2])
        a /= np.linalg.norm(a)
        b = np.cross(w, a)
        px = lambda Q: (((Q - mid) @ a / r + 1) / 2 * (size - 1)).astype(int) * size + (((Q - mid) @ b / r + 1) / 2 * (size - 1)).astype(int)  # noqa: E731
        z = np.full(size * size, -9.0)
        np.maximum.at(z, px(S), (S - mid) @ w)
        z = ndimage.maximum_filter(z.reshape(size, size), 3).ravel()
        cos = N @ w
        m = cos > 0.05
        Q = X[m] + N[m] * 0.004
        h = (Q - mid) @ w
        free = z[px(Q)] < h + 0.010
        seen[m] += cos[m] * free
        tot[m] += cos[m]
    return seen / (tot + 1e-9)


def tangent_frame(q, uv, n):
    """As three.js builds it from the picture: directions in which u and v grow, both divided by the longer one."""
    e1, e2 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]
    d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    det = np.where(np.abs(det) < 1e-9, 1e-9, det)
    fn = np.cross(e1, e2)
    fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    a = np.cross(e2, fn) / ((np.cross(e2, fn) * e1).sum(1, keepdims=True) + 1e-15)  # gradient of the first corner weight
    b = np.cross(fn, e1) / ((np.cross(fn, e1) * e2).sum(1, keepdims=True) + 1e-15)
    gu, gv = a * d1[:, :1] + b * d2[:, :1], a * d1[:, 1:] + b * d2[:, 1:]
    s = np.maximum(np.linalg.norm(gu, axis=1), np.linalg.norm(gv, axis=1))[:, None] + 1e-12
    return gu / s, gv / s


def lettering(X, y, lines, wide, top, gap=0.012):
    """Words on the back, 0..1 at the points (sideways, up) in metres; every line is `wide` metres long at most."""
    out, at = np.zeros(len(X)), top
    font = ImageFont.truetype(FONT, 200)
    for text, size in lines:
        x0, y0, x1, y1 = font.getbbox(text)
        img = Image.new('L', (x1 - x0 + 8, y1 - y0 + 8))
        ImageDraw.Draw(img).text((4 - x0, 4 - y0), text, font=font, fill=255)
        a = ndimage.gaussian_filter(np.asarray(img, float) / 255, 9)
        k = min(wide / a.shape[1], size / a.shape[0])
        u, v = (-X / k) + a.shape[1] / 2, (at - y) / k  # seen from behind the left side of the person is on the left
        out = np.maximum(out, ndimage.map_coordinates(a, [v, u], order=1, mode='constant') * (u > 0) * (u < a.shape[1] - 1))
        at -= a.shape[0] * k + gap
    return out


# ---------------------------------------------------------------------------------------------- the pictures
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
SKIN = np.array([0.86, 0.68, 0.59])


def paint(fig, low, suit):
    """low: { part name: (points, triangles, uv triangles, smooth normals per corner) } of the nearest figure model."""
    P, J, noise = fig.P, fig.joints(fig.P), Noise(7)
    j = lambda n: J[JOINTS.index(n)]  # noqa: E731
    colour, mask, hit = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE), bool)
    bump = np.zeros((SIZE, SIZE))  # height in millimetres
    fine = np.zeros((SIZE, SIZE, 3))  # smooth normal of the full model
    parts = {p.name: p for p in fig.parts}

    # ---------------- skin
    head = parts['head']
    T = triangles(fig.hm.group('body')[0])
    N = normals(P, T)
    F = fig.hm.group('body')[0]
    vl, vd, vs = fig.lip, fig.lid, fig.ear
    skin_v = np.unique(np.r_[head.tris.ravel(), parts['hands'].tris.ravel()])
    ao = np.ones(len(P))
    solid = np.concatenate([T, np.concatenate([parts['eyes'].tris])])
    ao[skin_v] = occlusion(P, solid[np.unique(np.where(P[solid].mean(1)[:, 1] > 0.9)[0])], P[skin_v], N[skin_v])
    inner = np.zeros(len(P))
    inner[np.unique(F[fig.islands['mouth'][0][0]])] = 1
    inner[vl > 0.5] = 0
    for name in ('head', 'hands'):
        p = parts[name]
        a = np.concatenate([P, N, ao[:, None], vl[:, None], vd[:, None], vs[:, None], inner[:, None]], 1)[p.tris]
        one = P[p.tris].mean(1)[:, 0] > 0  # what both sides share is painted from the left one
        if name == 'head':
            one |= p.zone == 0
        img, h = raster(p.uv[one], a[one])
        X, n, o, li, ld, sc, inn = img[h][:, :3], img[h][:, 3:6], img[h][:, 6], img[h][:, 7], img[h][:, 8], img[h][:, 9], img[h][:, 10]
        c = np.tile(SKIN, (len(X), 1))
        spots = noise(X, 0.011, 3) - 0.5
        tiny = noise(X, 0.0016, 2) - 0.5
        c = c * (1 + 0.10 * spots[:, None] * [0.7, 1.1, 1.2] + 0.05 * tiny[:, None])
        M, B = np.zeros((len(X), 3)), 0.055 * tiny + 0.03 * (noise(X, 0.0032, 1) - 0.5)
        if name == 'head':
            e, marks = j('eyeL'), Marks(fig, P)
            ax = np.abs(X[:, 0])
            dx, dy = ax - e[0], X[:, 1] - e[1]
            front = ramp(0.0, 0.5, n[:, 2])
            mouth = marks.mouth
            my = X[:, 1] - mouth[1]
            nose_y = j('head')[1] * 0 + e[1] - 0.041
            ear = sc
            red = 0.75 * bell(ax - 0.040, 0.021) * bell(dy + 0.036, 0.018) * front + 0.8 * bell(ax, 0.016) * bell(X[:, 1] - nose_y - 0.006, 0.012) * ramp(e[2] + 0.012, e[2] + 0.026, X[:, 2]) + 0.6 * ear + 0.35 * bell(ax, 0.02) * bell(my + 0.032, 0.012) + 0.4 * bell(dx, 0.022) * bell(dy, 0.012)
            red = red * (0.75 + 0.8 * (noise(X, 0.007, 2)))
            c = c * (1 - red[:, None] * [0.03, 0.17, 0.17])
            c = c * (1 + 0.05 * (bell(dy - 0.05, 0.03) * front)[:, None] * [1, 1, 0.8])
            # lips
            u = np.clip(ax / 0.0265, 0, 1)
            tall = np.where(my > 0, 0.0072 * (1 - u ** 2.2) ** 0.8 + 0.0010 * (bell(ax - 0.006, 0.004) - bell(ax, 0.0028)), 0.0098 * (1 - u ** 2.6) ** 0.75)
            li = li * ramp(1.18, 0.82, np.abs(my) / (tall + 0.0008))
            L = 0.85 * ramp(0.2, 0.9, li)
            crease = noise(X, [0.0011, 0.02, 0.02], 1) - 0.5
            c = c * (1 - L[:, None]) + (np.array([0.72, 0.49, 0.43]) * (1 + 0.16 * crease[:, None] + 0.1 * spots[:, None])) * L[:, None]
            line = L * bell(X[:, 1] - mouth[1] - 0.0002, 0.0014)
            c = c * (1 - 0.55 * line[:, None])
            B = B * (1 - L) + 0.10 * L * crease
            # eyes: rims, lashes, a shade in the fold
            r = fig.eye_radius
            d = np.linalg.norm(X - np.stack([np.sign(X[:, 0]) * e[0], np.full(len(X), e[1]), np.full(len(X), e[2])], 1), axis=1)
            rim = ramp(r * 1.16, r * 1.03, d) * (X[:, 2] > e[2])
            c = c * (1 - rim[:, None] * [0.10, 0.28, 0.30])
            lash = ramp(r * 1.15, r * 1.10, d) * (X[:, 2] > e[2] + 0.4 * r) * np.where(X[:, 1] > e[1] - 0.001, 1.0, 0.45) * bell(dx, 0.018)
            c = c * (1 - 0.78 * (lash * ramp(r * 0.98, r * 1.06, d))[:, None])
            # brows: strokes of hair that rise outwards
            t = np.clip((dx + 0.017) / 0.046, 0, 1)
            arch = 0.0195 + 0.0055 * np.sin(np.pi * (0.12 + 0.72 * t)) - 0.0045 * t ** 2.2
            thick = 0.0068 * (1 - 0.60 * t ** 1.5) * ramp(-0.05, 0.12, t + 0.02)
            s = dy - arch
            along = (dx * 0.80 + s * np.where(s < 0, 0.6, -0.25))
            across = (s * 0.80 - dx * np.where(s < 0, 0.6, -0.25))
            hair = noise(np.stack([along, across, np.zeros(len(X))], 1) + 0.3, [0.0065, 0.00062, 1], 2)
            brow = ramp(1.2, 0.5, np.abs(s) / (thick + 1e-5)) * (dx > -0.019) * (dx < 0.031) * front * (0.35 + 0.65 * ramp(0.25, 0.60, hair))
            B += 0.16 * brow
            # hair of the head: up to an uneven line over the forehead
            edge = hair_distance(X, e) + 0.010 * (noise(X, 0.0045, 2) - 0.5)
            crown = noise(X, [0.0009, 0.0055, 0.0055], 2)
            crop = (1 - ear) * ramp(-0.003, 0.007, edge) * (0.62 + 0.55 * ramp(0.3, 0.7, crown))
            M[:, 0] = np.clip(np.maximum(brow, crop), 0, 1)
            # beard: chin, jaw, upper lip; not on lips and neck
            g = beard_weight(X, marks, li) * (1 - ear)
            dots = noise(X, 0.00115, 1)
            M[:, 1] = g * (0.45 + 0.75 * ramp(0.45, 0.75, dots))
            # hollows: under the eyes, in the corner of the eye, cheeks
            M[:, 2] = np.clip(0.95 * bell(dx - 0.001, 0.017) * bell(dy + 0.0125, 0.0075) + 0.8 * bell(dx + 0.013, 0.008) * bell(dy + 0.002, 0.009) + 0.5 * bell(dx, 0.022) * bell(dy - 0.010, 0.007) + 0.45 * bell(ax - 0.050, 0.014) * bell(my - 0.012, 0.020) + 0.55 * L, 0, 1) * (0.8 + 0.4 * noise(X, 0.006, 2))
            c = c * (1 - 0.13 * M[:, 2:3] * (1 - L[:, None]) * [0.8, 1.0, 0.75])
            # creases that the shape does not have: forehead, corners of the eyes
            f_ = bell(np.sin((dy - 0.034 + 0.002 * np.cos(ax * 60)) * 2 * np.pi / 0.0105), 0.28) * bell(ax, 0.040) * bell(dy - 0.047, 0.014) * front
            crow = bell(np.sin(np.arctan2(dy + 0.001, dx - 0.012) * 9), 0.30) * bell(np.hypot(dx - 0.027, dy + 0.001), 0.009) * (dx > 0.015)
            B -= 0.10 * f_ + 0.11 * crow
            c = c * (1 - 0.05 * (f_ + crow)[:, None])
            c = c * (1 - inn[:, None]) + np.array([0.20, 0.05, 0.05]) * inn[:, None] * 0.7
            M *= (1 - inn)[:, None]
        else:
            hand, tip = j('handL'), j('fing2L')
            ax = np.stack([np.abs(X[:, 0]), X[:, 1], X[:, 2]], 1)
            k = np.minimum(np.linalg.norm(ax - j('fingL'), axis=1), 9)
            red = 0.5 * bell(k, 0.035) + 0.5 * ramp(0.02, 0.05, np.linalg.norm(ax - j('fingL'), axis=1)) * ((ax - hand) @ (tip - hand) > 0)
            c = c * (1 - red[:, None] * [0.02, 0.10, 0.10])
            # pads of a glove: back of the hand, knuckles, finger tips
            ha = (tip - hand) / np.linalg.norm(tip - hand)
            down = (ax - hand) @ ha
            back = ramp(0.15, 0.55, np.sign(X[:, 0]) * n[:, 0] * 0.8 + n[:, 1] * 0.5)
            bars = np.maximum(ramp(0.45, 0.60, np.abs((down * 1000 / 13) % 2 - 1)) * ramp(0.030, 0.034, down) * ramp(0.080, 0.076, down), ramp(0.098, 0.102, down) * ramp(0.128, 0.124, down))
            M[:, 1] = back * bars
            M[:, 2] = 0.6 * ramp(0.05, 0.09, np.linalg.norm(ax - hand, axis=1))
        shade = 0.30 + 0.70 * ramp(0.05, 0.85, o)
        c = c * (shade[:, None] ** np.array([0.75, 1.05, 1.1]))
        colour[h], mask[h], bump[h], fine[h] = c, M, B, n
        hit |= h

    # ---------------- eyes and mouth
    x, y, s = PLACES['eye']
    Y, Xp = np.mgrid[0:SIZE, 0:SIZE]
    U, V = Xp + 0.5, SIZE - (Y + 0.5)
    r = np.hypot(U - x - s / 2, V - y - s / 2) / (s / 2)
    a = np.arctan2(V - y - s / 2, U - x - s / 2)
    m = r < 1.12
    q = np.stack([np.cos(a) * 0.5, np.sin(a) * 0.5, np.zeros_like(a)], -1)
    iris = 0.262
    vein = bell(noise(np.stack([a * 1.2, r * 0.9, 0 * a], -1), [0.55, 0.5, 1], 3) - 0.5, 0.018) * ramp(0.32, 0.8, r)
    white = np.array([0.90, 0.87, 0.84]) * (1 - 0.35 * ramp(0.35, 0.9, r)[..., None] * [0.3, 0.8, 0.85]) * (1 - 0.35 * vein[..., None] * [0.2, 1, 1])
    fibre = 0.55 + 0.75 * noise(q + 0.2 * r[..., None], [0.035, 0.035, 0.35], 2)
    ring = ramp(iris, iris * 0.86, r)
    ic = (0.75 * fibre * (0.55 + 0.45 * ring) * (1 + 0.35 * bell(r - iris * 0.52, 0.03)))[..., None] * [1, 1, 1]
    ic = ic * ramp(iris * 0.40, iris * 0.50, r)[..., None] + 0.012
    k = ramp(iris * 1.05, iris * 0.97, r)[..., None]
    colour[m] = (white * (1 - k) + ic * k)[m]
    mask[m] = 0
    mask[..., 0][m] = (k[..., 0] * ramp(iris * 0.40, iris * 0.50, r))[m]
    hit |= m
    x, y = PLACES['mouth'][:2]
    m = (np.abs(U - x - 60.5) < 6) & (np.abs(V - y - 58.5) < 6)
    colour[m], mask[m] = [0.80, 0.75, 0.64], 0
    hit |= m

    # ---------------- cloth
    p = parts['suit']
    qf = suit['fine']
    tf, piece = triangles(qf), np.tile(suit['fine_piece'], 2)
    left = (piece % 2 == 0) | (piece < 4)  # chest and back have a place for both halves
    Q, S = suit['end'], suit['start']
    n = normals(Q, tf)
    # hollow of a fold: how far a point lies under its surroundings
    lap = np.zeros_like(Q)
    cnt = np.zeros(len(Q))
    A = Q.copy()
    for _ in range(10):
        lap[:], cnt[:] = 0, 0
        for i in range(4):
            np.add.at(lap, qf[:, i], A[qf].mean(1))
            np.add.at(cnt, qf[:, i], 1)
        A = lap / cnt[:, None]
    deep = np.clip(((A - Q) * n).sum(1) / 0.004, -1, 1)
    uv = corner_uv(suit['fine_uv'] * CLOTH + np.array(SUIT)[suit['fine_piece'] // 2][:, None])
    img, h = raster(uv[left], np.concatenate([S, n, deep[:, None], np.zeros((len(Q), 1))], 1)[tf][left] + np.r_[np.zeros(7), 1] * piece[left][:, None, None])
    X, nn, dp, pc = img[h][:, :3], img[h][:, 3:6], img[h][:, 6], np.round(img[h][:, 7]).astype(int) // 2
    border = ndimage.distance_transform_edt(h)[h]
    ax, y_ = np.abs(X[:, 0]), X[:, 1]
    sh, el, wr = j('upperL'), j('foreL'), j('handL')
    q = X * [1, 1, 1]
    up = np.clip(((q - sh) @ (el - sh)) / ((el - sh) @ (el - sh)), 0, 1)
    lo = np.clip(((q - el) @ (wr - el)) / ((wr - el) @ (wr - el)), 0, 1.2)
    torso, arm, leg = pc < 2, pc == 2, pc > 2
    band = lambda v, m_, w: ramp(w / 2 + 0.0015, w / 2 - 0.0015, np.abs(v - m_))  # noqa: E731
    refl = np.zeros(len(X))
    refl = np.maximum(refl, arm * band(up * np.linalg.norm(el - sh), 0.17, 0.045))
    refl = np.maximum(refl, arm * band(lo * np.linalg.norm(wr - el), 0.11, 0.045))
    refl = np.maximum(refl, leg * np.maximum(band(y_, 0.40, 0.045), band(y_, 0.29, 0.045)))
    refl = np.maximum(refl, torso * np.maximum(band(y_, 1.15, 0.045), band(ax, 0.105, 0.040) * (y_ > 1.15) * (y_ < 1.47)))
    words = (pc == 1) * lettering(X[:, 0], y_, (('YAZ', 0.052), ('Energy', 0.044)), 0.150, 1.350)
    refl = np.maximum(refl, words)
    second = np.maximum(torso * ramp(1.372, 1.377, y_), arm * ramp(0.052, 0.049, up * np.linalg.norm(el - sh)))
    zip_ = (pc == 0) * (y_ > 1.0) * (y_ < 1.56)
    flap = zip_ * ramp(0.021, 0.019, ax)

    def box(cx, cy, w, h_):
        return np.minimum(ramp(-0.002, 0.002, w / 2 - np.abs(ax - cx)), ramp(-0.002, 0.002, h_ / 2 - np.abs(y_ - cy)))
    pocket = np.maximum((pc == 0) * box(0.090, 1.265, 0.105, 0.125), (pc == 4) * box(0.095, 0.875, 0.12, 0.14))
    cover = np.maximum((pc == 0) * box(0.090, 1.320, 0.112, 0.045), (pc == 4) * box(0.095, 0.935, 0.126, 0.045))
    knee = (pc == 3) * ramp(0.62, 0.60, y_) * ramp(0.41, 0.43, y_)
    grain = noise(X, 0.0022, 2) - 0.5
    B = 0.10 * grain + 1.1 * flap + 0.55 * pocket + 0.75 * cover + 0.35 * knee + 0.5 * refl
    ribs = bell(y_ - 1.045, 0.016) * torso + bell(y_ - 1.035, 0.012) * leg
    turn = np.arctan2(X[:, 0], X[:, 2] - 0.03)
    B += ribs * 1.0 * np.sin(turn * 60)
    # seams: along the edges of the pieces, but round the shoulder on a smooth line of their own
    hole = ((np.stack([ax, y_, X[:, 2]], 1) - sh) @ (el - sh)) / np.linalg.norm(el - sh)
    near = ramp(1.27, 1.31, y_) * (~leg)
    seam = (bell(border - 1.0, 1.4) + 0.7 * bell(border - 4.5, 0.8)) * (1 - near)
    seam += near * (bell(hole - 0.012, 0.0026) + 0.7 * bell(hole - 0.020, 0.0016)) * (ax > 0.1)
    B -= 0.35 * seam
    stitch = np.zeros(len(X))
    for v, w in ((np.abs(ax - 0.0165) + 9 * (1 - zip_), 0.0011), (np.abs(y_ - 1.374) + 9 * (~torso), 0.0012)):
        stitch = np.maximum(stitch, bell(v, w))
    B -= 0.25 * stitch
    wear = noise(X, 0.06, 4)
    dirt = np.clip(1.25 * ramp(0.45, 0.8, wear) * (0.30 + 0.9 * leg * ramp(0.75, 0.15, y_) + 0.8 * arm * ramp(0.5, 1.0, lo) + 0.6 * bell(y_ - 1.05, 0.13) * torso + 0.9 * knee * ramp(0.35, 0.6, wear)) + 0.5 * leg * ramp(0.20, 0.06, y_), 0, 1)
    c = 0.90 * (1 + 0.10 * grain + 0.07 * (noise(X, 0.02, 3) - 0.5)) * (1 - 0.34 * np.clip(dp, 0, 1) + 0.08 * np.clip(-dp, 0, 1)) * (1 - 0.35 * seam * 0.6) * (1 - 0.25 * stitch) * (1 - 0.22 * bell(y_ - 1.045, 0.02) * torso)
    edge = np.abs(np.gradient(np.zeros(2)))[0]  # noqa: F841 - kept simple: edges come from the relief
    c = np.repeat(c[:, None], 3, 1)
    grey = np.array([0.80, 0.81, 0.79]) * (1 - 0.10 * (np.sin((X[:, 0] + X[:, 1]) * 2200) > 0.6)[:, None]) * (1 - 0.25 * np.clip(dp, 0, 1))[:, None]
    c = c * (1 - refl[:, None]) + grey * refl[:, None]
    colour[h], mask[h], bump[h], fine[h] = c, np.stack([refl, dirt, second * (1 - refl)], 1), B, nn
    hit |= h

    # ---------------- boots, hair, gear
    x, y, w, hh = PLACES['boot']
    m = (U > x - 1) & (U < x + w + 1) & (V > y) & (V < y + hh)
    u, v = (U[m] - x) / w, (V[m] - y - 34) / (hh - 34)
    q = np.stack([u, v, 0 * u], 1)
    leather = 0.82 * (0.80 + 0.45 * (noise(q, 0.16, 4) - 0.3))
    lace = ramp(0.80, 0.83, u) * ramp(0.42, 0.46, v) * ramp(0.86, 0.84, v)
    zig = lace * ramp(0.55, 0.9, np.abs(np.sin(v * 46)))
    toe = ramp(0.30, 0.27, v)
    scuff = ramp(0.60, 0.80, noise(q, [0.10, 0.05, 1], 4)) * (0.35 + 0.65 * toe)
    c = leather * (1 - 0.30 * lace) * (1 + 0.55 * zig) * (1 + 0.45 * scuff) * (1 - 0.30 * bell(v - 0.285, 0.006)) * (1 - 0.25 * bell(v - 0.93, 0.008))
    B = 0.9 * zig + 0.35 * toe + 0.22 * (noise(q, 0.03, 3) - 0.5) - 0.5 * bell(v - 0.93, 0.01) + 0.6 * ramp(0.93, 0.95, v)
    sole = v < 0
    c = np.where(sole, 0.42 * (0.8 + 0.4 * noise(q, 0.05, 3)), c)
    B = np.where(sole, 0.8 * (np.sin(v * 160) > 0), B)
    colour[m] = c[:, None] * [1, 0.97, 0.93]
    mask[m] = np.stack([0 * c, np.clip(0.75 * noise(q, 0.12, 4) * (1.3 - v), 0, 1), 0 * c], 1)
    bump[m] = B
    hit |= m
    x, y, w, hh = PLACES['hair']
    m = (U > x - 1) & (U < x + w + 1) & (V > y - 1) & (V < y + hh + 1)
    u, v = (U[m] - x) / w, (V[m] - y) / hh
    wave = u + 0.012 * np.sin(v * 9 + u * 14)
    st = 0.6 * noise(np.stack([wave, v * 0.5, 0 * u], 1), [0.017, 0.35, 1], 2) + 0.4 * noise(np.stack([wave, v * 0.5, 0 * u], 1), [0.055, 0.6, 1], 2)
    colour[m] = (0.45 + 0.85 * st)[:, None] * [1, 1, 1]
    bump[m] = 2.2 * st
    mask[m] = 0
    hit |= m
    x, y, w, hh = PLACES['gear']
    m = (U > x - 1) & (U < x + w + 1) & (V > y - 1) & (V < y + hh + 1)
    q = np.stack([(U[m] - x) / w, (V[m] - y) / hh, 0 * U[m]], 1)
    scr = bell(noise(q, [0.30, 0.012, 1], 2) - 0.5, 0.01)
    colour[m] = (0.93 * (1 - 0.12 * noise(q, 0.2, 4)) * (1 - 0.16 * scr))[:, None] * [1, 1, 1]
    mask[m] = np.stack([0 * scr, np.clip(1.1 * ramp(0.5, 0.8, noise(q + 3, 0.18, 4)), 0, 1), 0 * scr], 1)
    hit |= m
    x, y, w, hh = PLACES['lens']
    m = (U > x - 4) & (U < x + w + 4) & (V > y - 4) & (V < y + hh + 4)
    colour[m], mask[m] = 0.03, 0
    hit |= m
    x, y, w, hh = PLACES['plain']
    m = (U > x - 1) & (U < x + w + 1) & (V > y - 1) & (V < y + hh + 1)
    u, v = (U[m] - x) / 50, (V[m] - y) / 50
    knit = np.abs(np.sin(u * np.pi * 7)) ** 0.7
    row = np.abs(np.sin(v * np.pi * 9 + 0.7 * np.abs(np.sin(u * np.pi * 7))))
    colour[m] = (0.62 + 0.30 * knit * (0.7 + 0.3 * row))[:, None] * [1, 1, 1]
    bump[m] = 1.6 * knit * (0.6 + 0.4 * row)
    mask[m] = 0
    hit |= m

    # ---------------- relief: normal of the full model against the nearest figure model, plus the bumps
    frame = np.zeros((SIZE, SIZE, 9))
    got = np.zeros((SIZE, SIZE), bool)
    for name, (Xl, tl, ul, Nl) in low.items():
        if name not in ('head', 'hands', 'suit'):
            continue
        keep = Xl[tl].mean(1)[:, 0] > 0  # the right side uses the picture of the left one
        if name == 'head':
            keep |= (ul.mean(1) > [512, 42]).all(1)
        if name == 'suit':
            keep = ~np.isin(parts[name].low_piece, [5, 7, 9])
        tl, ul, Nl = tl[keep], ul[keep], Nl[keep]
        gu, gv = tangent_frame(Xl[tl], ul, None)
        a = np.concatenate([Nl, np.repeat(gu[:, None], 3, 1), np.repeat(gv[:, None], 3, 1)], 2)
        img, h = raster(ul, a)
        frame[h], got = img[h], got | h
    nm = np.zeros((SIZE, SIZE, 3)) + [0, 0, 1.0]
    m = got & (np.abs(fine).sum(-1) > 0)
    Nl, gu, gv, nf = frame[m][:, :3], frame[m][:, 3:6], frame[m][:, 6:9], fine[m]
    Nl /= np.linalg.norm(Nl, axis=1, keepdims=True) + 1e-9
    nf /= np.linalg.norm(nf, axis=1, keepdims=True) + 1e-9
    gu -= Nl * (gu * Nl).sum(1, keepdims=True)
    gv -= Nl * (gv * Nl).sum(1, keepdims=True)
    z = np.clip((nf * Nl).sum(1), 0.25, 1)
    t = nf - Nl * (nf * Nl).sum(1, keepdims=True)
    a, b, d = (gu * gu).sum(1), (gu * gv).sum(1), (gv * gv).sum(1)
    e, f = (t * gu).sum(1), (t * gv).sum(1)
    det = np.maximum(a * d - b * b, 0.05)
    nm[m] = np.stack([np.clip((d * e - b * f) / det, -0.9, 0.9), np.clip((a * f - b * e) / det, -0.9, 0.9), z], 1)
    bb = spread(bump[..., None], hit)[..., 0]
    mm = np.full((SIZE, SIZE), 1.0)  # size of a picture point, mm
    Xr = np.arange(SIZE)
    mm[:, Xr >= 513] = 0.55
    mm[:, Xr < 513] = 2.27
    x, y, s = PLACES['hand']
    mm[SIZE - 505:SIZE - 338, 340:513] = 1.1
    gx = -ndimage.sobel(bb, 1) / 8 / mm
    gy = ndimage.sobel(bb, 0) / 8 / mm  # rows run downwards
    nm[..., 0] += gx
    nm[..., 1] += gy
    nm /= np.linalg.norm(nm, axis=-1, keepdims=True)
    colour, mask, nm = (spread(np.clip(i, lo_, 1), hit) for i, lo_ in ((colour, 0), (mask, 0), (nm, -1)))
    return colour, nm * 0.5 + 0.5, mask
