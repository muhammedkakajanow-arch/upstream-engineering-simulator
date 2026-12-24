"""Rock pictures for the geological block, the bit view and the cores (ROADMAP 1f.4).

Twelve seamless pictures, made from code only: no photograph, no third-party texture. Every rock has
its own structure (grains, pebbles, laminae, cross-beds, nodules, vugs, crystals), not one pattern in
different colours. Picture x runs along the bedding, picture y goes down the section.

  python -I tools/build_rocks.py public/assets3d/geology     (needs numpy, scipy, Pillow)

writes rocks_color.jpg and rocks_height.jpg: atlas of 4 x 3 tiles in the order of ROCKS.
ILLUSTRATIVE (Class C): typical look of the rock type, not a picture of a real sample. Deterministic.
"""
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

ROCKS = ['alluvium', 'claystone', 'conglomerate', 'greyshale', 'dunesand', 'redmud', 'limestone', 'dolomite', 'anhydrite', 'reservoir', 'blackshale', 'basement']
N, OUT, COLS, ROWS = 1024, 512, 4, 3
V, U = np.meshgrid((np.arange(N) + 0.5) / N, (np.arange(N) + 0.5) / N, indexing='ij')
FX, FY = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255


def noise(rs, beta=1.0, lo=1, hi=400, ax=1.0, ay=1.0):
    """Seamless noise, mean 0, deviation 1. A small ax or a large ay gives bands along the bedding."""
    f = np.hypot(FX / ax, FY / ay)
    amp = np.where((f >= lo) & (f <= hi), 1 / np.maximum(f, 1e-6) ** beta, 0)
    n = np.real(np.fft.ifft2(np.fft.fft2(rs.standard_normal((N, N))) * amp))
    return (n - n.mean()) / n.std()


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) == 2 else t
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def flat(c):
    return np.ones((N, N, 3)) * c


def cells(rs, n, sx=1.0, sy=1.0, warp=0.0, jitter=1.0):
    """Seamless cells: distance to the nearest and second point, index of the cell, points."""
    k = int(round(n ** 0.5))
    gx, gy = np.meshgrid(np.arange(k), np.arange(k))
    p = np.stack([(gx + 0.5 + (rs.random((k, k)) - 0.5) * jitter) / k, (gy + 0.5 + (rs.random((k, k)) - 0.5) * jitter) / k], -1).reshape(-1, 2)
    m = len(p)
    q = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]) * [sx, sy]
    u, v = U, V
    if warp:
        u, v = U + warp * noise(rs, 1.7, 3, 26), V + warp * noise(rs, 1.7, 3, 26)
    d, i = cKDTree(q).query(np.stack([u * sx, v * sy], -1).reshape(-1, 2), k=2)
    return d[:, 0].reshape(N, N) * k, d[:, 1].reshape(N, N) * k, (i[:, 0] % m).reshape(N, N), m


def grains(rs, n, amount=1.0):
    """Sand grains: tone per grain and relief."""
    d1, d2, i, m = cells(rs, n)
    tone = rs.standard_normal(m)[i]
    edge = step(0.02, 0.22, d2 - d1)
    return tone * amount, edge


def splits(rs, count, length, thick, wave=0.004):
    """Thin openings along the bedding, 0 .. 1."""
    out = np.zeros((N, N))
    w = noise(rs, 1.6, 1, 16, 1, 0.4) * wave
    for _ in range(count):
        x, y, l, t = rs.random(), rs.random(), length * (0.4 + rs.random()), thick * (0.5 + rs.random())
        dx = np.abs((U - x + 0.5) % 1 - 0.5) / l
        dy = np.abs((V + w - y + 0.5) % 1 - 0.5) / t
        out = np.maximum(out, np.clip(1 - dy, 0, 1) * step(1, 0.7, dx))
    return out


def joints(rs, n, width, warp=0.012, sx=1.0, sy=1.0):
    d1, d2, i, m = cells(rs, n, sx, sy, warp)
    return 1 - step(0, width, d2 - d1), rs.random(m)[i]


# ---------------------------------------------------------------------------------------- rocks
def alluvium(rs):
    t, e = grains(rs, 26000, 1)
    big = noise(rs, 1.4, 1, 14, 1, 2.4)
    c = mix(rgb('a98a62'), rgb('c9b088'), step(-1.2, 1.4, big))
    c = c * (1 + 0.10 * t[..., None]) * (0.72 + 0.28 * e[..., None])
    h = 0.35 + 0.08 * big + 0.14 * e
    stones(rs, c, h, 210, 0.008, 0.026, ['8f8172', 'b7a990', '7a6a5b', 'c8bda9', '9a7a5e'], lens=True)
    return c, h


def claystone(rs):
    big, fine = noise(rs, 1.5, 1, 20, 1.6, 1), noise(rs, 0.7, 30, 400)
    c = mix(rgb('6f6c5d'), rgb('918b78'), step(-1.6, 1.6, big + 0.25 * fine))
    j1, tone = joints(rs, 64, 0.035, 0.012)
    j2, tone2 = joints(rs, 520, 0.05, 0.005)
    c = c * (0.9 + 0.2 * tone[..., None]) * (0.96 + 0.08 * tone2[..., None])
    c = c * (1 - 0.55 * j1[..., None]) * (1 - 0.28 * j2[..., None])
    h = 0.62 + 0.10 * tone + 0.05 * tone2 + 0.03 * fine - 0.4 * j1 - 0.16 * j2
    return c, h


def stones(rs, c, h, count, r0, r1, palette, lens=False, gap=0.002):
    """Rounded pebbles, the large ones first, none on top of another."""
    done = np.zeros((0, 3))
    cols = [rgb(p) for p in palette]
    tex = noise(rs, 1.0, 6, 200)
    band = noise(rs, 1.2, 4, 60, 0.3, 2.2)
    radii = np.sort(r0 * (r1 / r0) ** (rs.random(count) ** 1.7))[::-1]
    for r in radii:
        for _ in range(60):
            x, y = rs.random(2)
            if lens and abs((y + 0.03 * np.sin(6.283 * x) - 0.36 + 0.5) % 1 - 0.5) > 0.07 + 0.35 * (rs.random() ** 6):
                continue
            if len(done):
                dx, dy = np.abs(done[:, 0] - x), np.abs(done[:, 1] - y)
                if np.any(np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy) * 1.35) < (done[:, 2] + r) * 0.93 + gap):
                    continue
            break
        else:
            continue
        done = np.vstack([done, [x, y, r]])
        a, el = (rs.random() - 0.5) * 0.7, 0.62 + 0.3 * rs.random()
        R = int(np.ceil(r * N * 1.25)) + 2
        ix, iy = int(x * N), int(y * N)
        gx, gy = np.meshgrid(np.arange(-R, R + 1), np.arange(-R, R + 1))
        X, Y = gx / N / r, gy / N / r
        P, Q = X * np.cos(a) + Y * np.sin(a), (-X * np.sin(a) + Y * np.cos(a)) / el
        ang = np.arctan2(Q, P)
        ph = rs.random(3) * 6.283
        rim = 1 + 0.07 * np.sin(2 * ang + ph[0]) + 0.05 * np.sin(3 * ang + ph[1]) + 0.03 * np.sin(5 * ang + ph[2])
        rho = np.abs(P) ** 2.3 + np.abs(Q) ** 2.3
        rho = rho ** (1 / 2.3) / rim
        m = step(1.0, 0.93, rho)
        yy, xx = (iy + gy) % N, (ix + gx) % N
        col = cols[rs.integers(len(cols))] * (0.86 + 0.28 * rs.random())
        striped = rs.random() < 0.3
        body = col * (1 + 0.09 * tex[yy, xx][..., None]) * (1 + (0.14 * band[yy, xx][..., None] if striped else 0))
        dome = np.sqrt(np.clip(1 - rho ** 2.6, 0, 1))
        ring = np.exp(-((rho - 1.03) / 0.07) ** 2)
        c[yy, xx] = mix(c[yy, xx] * (1 - 0.45 * ring[..., None]), body * (0.82 + 0.2 * dome[..., None]), m)
        h[yy, xx] = h[yy, xx] * (1 - 0.3 * ring) * (1 - m) + m * (0.5 + 0.45 * dome)


def conglomerate(rs):
    t, e = grains(rs, 14000)
    c = mix(rgb('8a6f55'), rgb('a88c6d'), step(-1.5, 1.5, noise(rs, 1.2, 2, 30))) * (1 + 0.13 * t[..., None]) * (0.68 + 0.32 * e[..., None])
    h = 0.22 + 0.14 * e
    stones(rs, c, h, 900, 0.009, 0.085, ['cfc8bb', '98958f', '95695a', '625f5c', 'b59f82', '80867f', 'a98f82', 'dcd5c8', '6f6156', 'a39b8d'])
    return c, h


def shale(rs, dark, light, silt, crack, laminae=1.0):
    fine = noise(rs, 0.55, 12, 480, 0.05, 1)
    band = noise(rs, 1.1, 2, 60, 0.03, 1)
    c = mix(rgb(dark), rgb(light), step(-2.0, 2.0, band + 0.55 * fine * laminae))
    s = step(1.15, 1.7, band) * step(-0.6, 0.6, noise(rs, 1, 2, 12, 1, 0.3))
    c = mix(c, rgb(silt), 0.65 * s)
    k = np.maximum(splits(rs, crack, 0.16, 0.0032), 0.7 * splits(rs, crack * 2, 0.07, 0.0018))
    chip, tone = joints(rs, 260, 0.05, 0.01, 1, 5.0)
    c = c * (0.93 + 0.14 * tone[..., None]) * (1 - 0.75 * k[..., None]) * (1 - 0.16 * chip[..., None])
    h = 0.6 + 0.09 * band + 0.10 * fine + 0.12 * tone - 0.45 * k - 0.10 * chip
    return c, h


def greyshale(rs):
    return shale(rs, '4f565a', '7b8285', 'a29e92', 70)


def blackshale(rs):
    c, h = shale(rs, '17181b', '34343a', '4b4740', 95, 1.3)
    p = step(3.1, 3.5, noise(rs, 0.25, 60, 420) + 0.5 * noise(rs, 0.9, 3, 40, 0.05, 1))
    return mix(c, rgb('c2a357'), 0.85 * p), h + 0.1 * p


def dunesand(rs):
    """Large cross-beds: sets with inclined, curved laminae, cut off at the top."""
    wob = 0.012 * np.sin(6.2832 * (U + 0.2)) + 0.007 * np.sin(12.566 * U + 1.3)
    y = (V + wob) % 1
    edges = [0.0, 0.29, 0.52, 0.83, 1.0]
    c, h = np.zeros((N, N, 3)), np.zeros((N, N))
    t, e = grains(rs, 60000)
    long = noise(rs, 1.3, 1, 12, 1, 1)
    for k in range(4):
        a, b = edges[k], edges[k + 1]
        m = (y >= a) & (y < b)
        f = np.clip((b - y) / (b - a), 0, 1)                    # 0 at the base of the set
        lean = (b - a) * (0.35 * f + 2.3 * f ** 0.55)           # steep above, flat at the base
        q = (U + (1 if k % 2 == 0 else 1) * lean + 0.004 * long) % 1
        row = rs.standard_normal(N)
        n = [15, 11, 17, 12][k]
        per = (q * n) % 1
        lam = step(0.0, 0.16, per) * step(1.0, 0.72, per)
        strip = np.convolve(np.tile(row, 3), np.ones(7) / 7, 'same')[N:2 * N][(q * N).astype(int) % N]
        base = mix(rgb('a06c4c'), rgb('cf9f78'), np.clip(0.22 + 0.62 * lam + 0.22 * strip, 0, 1))
        c[m] = base[m]
        h[m] = (0.42 + 0.22 * lam + 0.06 * strip)[m]
        cut = np.exp(-((y - a) / 0.006) ** 2) + np.exp(-((y - b) / 0.006) ** 2)
        c *= (1 - 0.32 * cut)[..., None]
        h -= 0.2 * cut
    c = c * (1 + 0.075 * t[..., None]) * (0.86 + 0.14 * e[..., None])
    return c, h + 0.07 * e


def redmud(rs):
    big, fine = noise(rs, 1.4, 1, 20, 0.5, 1), noise(rs, 0.6, 30, 420)
    c = mix(rgb('65382f'), rgb('8d5445'), step(-1.7, 1.7, big + 0.3 * fine))
    j, tone = joints(rs, 380, 0.06, 0.006, 1, 1.5)
    c = c * (0.92 + 0.16 * tone[..., None]) * (1 - 0.42 * j[..., None])
    h = 0.6 + 0.10 * tone + 0.03 * fine - 0.26 * j
    w = 0.10 * noise(rs, 1.0, 6, 60)
    for _ in range(34):                                       # bleached spots
        x, y, r = rs.random(), rs.random(), 0.006 + 0.03 * rs.random() ** 2.5
        d = np.hypot((U - x + 0.5) % 1 - 0.5, ((V - y + 0.5) % 1 - 0.5) * 1.25) / r + w
        c = mix(c, rgb('a9b093') * (1 + 0.05 * fine[..., None]), 0.9 * step(1.05, 0.8, d))
        c = mix(c, rgb('4a3a30'), 0.8 * step(0.22, 0.1, d))
    bed = step(1.5, 2.1, noise(rs, 1.1, 2, 26, 0.04, 1))
    return mix(c, rgb('a9b093'), 0.55 * bed), h


def limestone(rs):
    big, fine = noise(rs, 1.6, 1, 26), noise(rs, 0.5, 40, 460)
    c = mix(rgb('a7a291'), rgb('d2ccb9'), step(-1.8, 1.8, big + 0.22 * fine))
    h = 0.68 + 0.05 * big + 0.025 * fine
    w = 0.09 * noise(rs, 1.1, 5, 80)
    for _ in range(95):                                       # shells and stem discs
        x, y, r, a = rs.random(), rs.random(), 0.006 + 0.026 * rs.random() ** 2, rs.random() * 6.283
        X, Y = ((U - x + 0.5) % 1 - 0.5) / r, ((V - y + 0.5) % 1 - 0.5) / r
        if rs.random() < 0.62:
            P, Q = X * np.cos(a) + Y * np.sin(a), -X * np.sin(a) + Y * np.cos(a)
            d = np.abs(np.hypot(P, Q * 1.5) - 1 + w * 0.5)
            m = step(0.16, 0.05, d) * step(-0.15, 0.1, Q)
            c, h = mix(c, rgb('f0ebdd'), 0.85 * m), h + 0.12 * m
            c = c * (1 - 0.32 * (step(0.30, 0.16, d) * step(-0.15, 0.1, Q) * (1 - m))[..., None])
        else:
            d = np.hypot(X, Y) * 1.6
            m = step(1.0, 0.9, d)
            c = mix(c, rgb('e8e2d2'), 0.8 * m)
            c = mix(c, rgb('6f6a5e'), 0.8 * step(0.26, 0.18, d))
            c = c * (1 - 0.35 * (step(1.22, 1.05, d) * (1 - m))[..., None])
            h = h + 0.09 * m
    for y0 in (0.23, 0.71):                                   # stylolites: toothed seams of insoluble clay
        k = np.zeros(N)
        for f in range(3, 90):
            k += rs.standard_normal() / f ** 0.62 * np.sin(6.2832 * f * (np.arange(N) / N) + rs.random() * 6.283)
        line = y0 + 0.0065 * k
        d = np.abs((V - line[None, :] + 0.5) % 1 - 0.5)
        m = step(0.0045, 0.0015, d)
        c, h = mix(c, rgb('4d4436'), 0.85 * m), h - 0.3 * m
    vein = np.abs(noise(rs, 2.6, 1, 30, 1.6, 0.8) + 0.25)
    m = step(0.020, 0.006, vein)
    return mix(c, rgb('f6f3ea'), 0.75 * m), h + 0.04 * m


def dolomite(rs):
    t, e = grains(rs, 40000)
    big = noise(rs, 1.4, 1, 24)
    lam = noise(rs, 1.0, 5, 90, 0.10, 1)
    c = mix(rgb('a98f76'), rgb('d3bda2'), step(-1.8, 1.8, 0.7 * big + 0.7 * lam))
    c = c * (1 + 0.10 * t[..., None]) * (0.8 + 0.2 * e[..., None])
    spark = step(1.9, 2.4, t)
    c = mix(c, rgb('fbf4e6'), 0.55 * spark)
    h = 0.6 + 0.05 * lam + 0.12 * e
    v = noise(rs, 0.9, 7, 70, 0.75, 1) + 0.55 * noise(rs, 0.9, 1, 6)
    hole, rim = step(1.72, 1.95, v), step(1.45, 1.72, v)
    c = mix(c, rgb('f1e7d6'), 0.7 * rim)
    c = mix(c, rgb('3a2f27'), 0.92 * hole)
    return c, h + 0.08 * rim - 0.75 * hole


def anhydrite(rs):
    d1, d2, i, m = cells(rs, 100, 1.0, 1.7, 0.007, 0.9)
    edge = 1 - step(0.02, 0.17, d2 - d1)
    tone = rs.random(m)[i]
    cloud, fib = noise(rs, 1.2, 4, 70), noise(rs, 0.7, 30, 400, 1, 1)
    c = mix(rgb('c3ccd4'), rgb('f1f3f2'), np.clip(0.25 + 0.55 * tone + 0.13 * cloud + 0.05 * fib, 0, 1))
    c = mix(c, rgb('6d655a'), 0.88 * edge * (0.75 + 0.25 * step(-1, 1, cloud)))
    h = 0.38 + 0.5 * np.sqrt(np.clip(step(0.0, 0.6, d2 - d1), 0, 1)) + 0.02 * fib
    return c, h


def reservoir(rs):
    t, e = grains(rs, 90000)
    lam = noise(rs, 0.8, 8, 130, 0.02, 1)
    big = noise(rs, 1.4, 1, 16)
    c = mix(rgb('b9a677'), rgb('e3d6ad'), step(-1.9, 1.9, 0.9 * lam + 0.5 * big))
    c = c * (1 + 0.11 * t[..., None]) * (0.78 + 0.22 * e[..., None])
    h = 0.5 + 0.07 * lam + 0.10 * e
    for y0, a, n in ((0.18, 0.011, 7), (0.62, 0.014, 5)):     # rippled bed with thin clay drapes
        for k in range(3):
            x = (U * n + 0.11 * k) % 1
            saw = np.where(x < 0.7, 0.5 - 0.5 * np.cos(np.pi * x / 0.7), 0.5 + 0.5 * np.cos(np.pi * (x - 0.7) / 0.3))
            d = np.abs(V - (y0 + 0.017 * k - a * saw))
            q = step(0.0034, 0.001, d)
            c, h = mix(c, rgb('6e6048'), 0.7 * q), h - 0.14 * q
    pore = step(2.0, 2.5, noise(rs, 0.2, 110, 430))
    return c * (1 - 0.5 * pore[..., None]), h - 0.35 * pore


def basement(rs):
    d1, d2, i, m = cells(rs, 2600, warp=0.006)
    kind = rs.random(m)[i]
    tone = rs.standard_normal(m)[i]
    c = flat(rgb('c09a8c'))                                   # feldspar
    c = np.where((kind > 0.40)[..., None], rgb('a3a5a8'), c)  # quartz
    c = np.where((kind > 0.66)[..., None], rgb('ded8cd'), c)  # light feldspar
    c = c * (1 + 0.09 * tone[..., None]) * (1 + 0.04 * noise(rs, 0.8, 30, 400)[..., None])
    e1, e2, j, mm = cells(rs, 5200, 1.0, 1.0, 0.007)
    mica = (rs.random(mm)[j] > 0.83).astype(float)
    mica = gaussian_filter(mica, 0.8, mode='wrap') * step(-1.2, 0.4, noise(rs, 1.1, 2, 20))
    c = mix(c, rgb('201f21'), 0.94 * np.clip(mica, 0, 1))
    seam = 1 - step(0.0, 0.10, d2 - d1)
    c = c * (1 - 0.2 * seam[..., None])
    h = 0.66 + 0.05 * tone - 0.10 * seam - 0.12 * mica
    fr = step(0.02, 0.004, np.abs(noise(rs, 2.0, 1, 40) - 0.35))
    return c * (1 - 0.65 * fr[..., None]), h - 0.4 * fr


def main(out):
    os.makedirs(out, exist_ok=True)
    C, H = Image.new('RGB', (OUT * COLS, OUT * ROWS)), Image.new('L', (OUT * COLS, OUT * ROWS))
    for k, name in enumerate(ROCKS):
        c, h = globals()[name](np.random.default_rng(1000 + k))
        h = np.clip(h, 0, 1)
        # soft light from above gives the relief some depth even without a shader
        g = np.roll(gaussian_filter(h, 1.4, mode='wrap'), -2, 0) - np.roll(gaussian_filter(h, 1.4, mode='wrap'), 2, 0)
        c = np.clip(c * (1 + 0.55 * np.clip(g * 3, -0.45, 0.45))[..., None], 0, 1)
        at = (OUT * (k % COLS), OUT * (k // COLS))
        C.paste(Image.fromarray((c * 255 + 0.5).astype(np.uint8)).resize((OUT, OUT), Image.LANCZOS), at)
        H.paste(Image.fromarray((h * 255 + 0.5).astype(np.uint8)).resize((OUT, OUT), Image.LANCZOS), at)
        print(name, [round(float(v), 2) for v in c.reshape(-1, 3).mean(0)], round(float(h.mean()), 2))
    C.save(os.path.join(out, 'rocks_color.jpg'), quality=84, optimize=True, subsampling=0)
    H.save(os.path.join(out, 'rocks_height.jpg'), quality=80, optimize=True)


if __name__ == '__main__':
    main(sys.argv[1])
