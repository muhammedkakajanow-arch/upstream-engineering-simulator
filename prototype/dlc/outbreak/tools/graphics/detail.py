"""Surface pictures of the offshore material library, made here from noise: nothing is downloaded or bought.

Every class of surface gets three tileable pictures: a detail of the colour (around 1, multiplied with the colour
the game gives the surface, so that its identity stays), roughness with metalness, and a normal map.
"""
import numpy as np

SIZE = 512

# name: (metres one picture covers, roughness, metalness, height of the relief in mm, what it is)
CLASSES = {
    'painted_steel': (1.6, 0.46, 0.0, 0.25, 'painted industrial steel'),
    'weathered_steel': (2.0, 0.62, 0.25, 0.5, 'weathered structural metal'),
    'stainless': (1.0, 0.30, 1.0, 0.06, 'brushed stainless steel'),
    'galvanized': (0.8, 0.45, 0.85, 0.15, 'galvanized steel'),
    'deck_plate': (1.5, 0.55, 0.35, 0.8, 'industrial deck floor'),
    'vinyl': (2.0, 0.34, 0.0, 0.15, 'sheet flooring'),
    'painted_wall': (1.6, 0.58, 0.0, 0.2, 'painted wall panel'),
    'ceiling': (1.2, 0.80, 0.0, 0.3, 'ceiling panel'),
    'wood': (1.1, 0.45, 0.0, 0.15, 'wood veneer'),
    'fabric': (0.5, 0.92, 0.0, 0.6, 'woven cloth'),
    'tile': (0.9, 0.22, 0.0, 1.2, 'ceramic tile'),
    'card': (0.8, 0.90, 0.0, 0.2, 'cardboard and paper'),
    'plastic': (0.6, 0.42, 0.0, 0.03, 'plastic'),
    'rubber': (0.5, 0.82, 0.0, 0.5, 'rubber'),
    'leather': (0.6, 0.55, 0.0, 0.4, 'leather'),
}


def noise(rng, cells_u, cells_v=None, size=SIZE):
    """Smooth value noise that repeats at the edges."""
    cells_v = cells_v or cells_u
    grid = rng.random((cells_v, cells_u))

    def axis(cells):
        x = np.arange(size) * cells / size
        i = x.astype(int)
        f = x - i
        return i % cells, (i + 1) % cells, f * f * (3 - 2 * f)

    u0, u1, fu = axis(cells_u)
    v0, v1, fv = axis(cells_v)
    top = grid[v0][:, u0] * (1 - fu) + grid[v0][:, u1] * fu
    low = grid[v1][:, u0] * (1 - fu) + grid[v1][:, u1] * fu
    return top * (1 - fv)[:, None] + low * fv[:, None]


def fbm(rng, cells, octaves=5):
    total, weight = 0, 0
    for k in range(octaves):
        total = total + noise(rng, cells * 2 ** k) * 0.5 ** k
        weight += 0.5 ** k
    return total / weight


def scratches(rng, count, length, size=SIZE):
    """Thin straight lines, wrapped at the edges."""
    out = np.zeros((size, size))
    for _ in range(count):
        x, y, a = rng.random() * size, rng.random() * size, rng.random() * np.pi
        t = np.arange(rng.integers(length // 4, length))
        fade = np.sin(np.pi * (t + 0.5) / len(t))
        out[(y + t * np.sin(a)).astype(int) % size, (x + t * np.cos(a)).astype(int) % size] = fade * (0.3 + 0.7 * rng.random())
    return out


def build(name):
    """-> (colour detail HxWx3, roughness HxW, metalness HxW, normal HxWx3), rows from v = 0, all 0..1 but the detail."""
    metres, rough, metal, relief, _ = CLASSES[name]
    rng = np.random.default_rng(sum(map(ord, name)) * 7919)
    big, mid, fine = fbm(rng, 3), fbm(rng, 12), noise(rng, 256)
    colour = 1.0 + (big - 0.5) * 0.14 + (mid - 0.5) * 0.08 + (fine - 0.5) * 0.04
    r = rough + (mid - 0.5) * 0.22 + (fine - 0.5) * 0.06
    m = np.full_like(big, metal)
    height = noise(rng, 180) * 0.5 + mid * 0.5
    warm = np.zeros_like(big)  # where dirt turns the colour towards brown

    if name in ('painted_steel', 'painted_wall'):
        worn = name == 'painted_steel'
        lines = scratches(rng, 90 if worn else 25, 80)
        chips = np.clip((noise(rng, 40) * 0.6 + noise(rng, 130) * 0.4 - (0.79 if worn else 0.86)) * 14, 0, 1) * np.clip((big - 0.45) * 6, 0, 1)
        grime = np.clip((fbm(rng, 5) - 0.55) * 3, 0, 1)
        colour += lines * 0.10 - chips * 0.45 - grime * (0.14 if worn else 0.08)
        warm = np.maximum(chips, grime * 0.5)
        r += grime * 0.18 + chips * 0.15 - lines * 0.12
        height = height * 0.5 - chips * 1.0 - lines * 0.3
    elif name == 'weathered_steel':
        rust = np.clip((fbm(rng, 6) - 0.52) * 4.5, 0, 1)
        runs = np.clip((noise(rng, 90, 3) * noise(rng, 30, 2) - 0.36) * 3, 0, 1)
        colour -= rust * 0.22 + runs * 0.16 + scratches(rng, 50, 90) * -0.08
        warm = np.clip(rust + runs * 0.7, 0, 1)
        r += rust * 0.22
        m = m * (1 - rust * 0.8)
        height += rust * 0.6
    elif name in ('stainless', 'galvanized'):
        if name == 'stainless':
            brush = noise(rng, 4, 400)
            colour += (brush - 0.5) * 0.16
            r += (brush - 0.5) * 0.14 + scratches(rng, 60, 70) * 0.15
            height = brush
        else:
            spangle = noise(rng, 48) * 0.6 + noise(rng, 20) * 0.4
            colour += (spangle - 0.5) * 0.28 - np.clip((fbm(rng, 6) - 0.58) * 3, 0, 1) * 0.15
            r += (spangle - 0.5) * 0.2
    elif name == 'deck_plate':
        grit = noise(rng, 300)
        worn = np.clip((fbm(rng, 4) - 0.55) * 3.5, 0, 1)
        oil = np.clip((fbm(rng, 3) - 0.6) * 4, 0, 1)
        colour += (grit - 0.5) * 0.22 + worn * 0.12 - oil * 0.25
        r += worn * -0.12 - oil * 0.3
        warm = oil * 0.4
        height = grit * 0.7 + mid * 0.3
    elif name == 'vinyl':
        fleck = noise(rng, 340)
        path = np.clip((fbm(rng, 3) - 0.5) * 3, 0, 1)
        colour += np.where(fleck > 0.72, 0.08, 0) - np.where(fleck < 0.24, 0.07, 0) - path * 0.05
        r += path * 0.2
        height = fleck * 0.2
    elif name == 'ceiling':
        u = (np.arange(SIZE) / SIZE * 96) % 1 - 0.5
        holes = np.clip((0.2 - np.hypot(u[None, :], u[:, None])) * 12, 0, 1)
        colour -= holes * 0.3
        height = 1 - holes
    elif name == 'wood':
        bend = fbm(rng, 2)
        v = np.arange(SIZE)[:, None] / SIZE
        vein = 0.5 + 0.5 * np.sin((v * 13 + bend * 1.6) * 2 * np.pi)
        grain = noise(rng, 8, 180)
        colour += (grain - 0.5) * 0.28 + vein ** 3 * 0.18 - 0.06 - scratches(rng, 30, 60) * -0.08
        r += (grain - 0.5) * 0.16
        height = grain
    elif name == 'fabric':
        t = np.arange(SIZE) / SIZE * 110
        weave = np.where((np.floor(t)[None, :] + np.floor(t)[:, None]) % 2 == 0, np.sin((t % 1) * np.pi)[None, :], np.sin((t % 1) * np.pi)[:, None])
        colour += (weave - 0.64) * 0.22
        height = weave
    elif name == 'tile':
        t = (np.arange(SIZE) / SIZE * 6) % 1
        edge = np.minimum(t, 1 - t) * 150
        inside = np.clip((np.minimum(edge[None, :], edge[:, None]) - 1.5) / 1.5, 0, 1)
        colour = colour * inside + 0.55 * (1 - inside)
        r = r * inside + 0.85 * (1 - inside)
        height = inside
    elif name == 'card':
        colour += (noise(rng, 60, 160) - 0.5) * 0.16
    elif name == 'rubber':
        t = (np.arange(SIZE) / SIZE * 16) % 1 - 0.5
        studs = np.clip((0.33 - np.hypot(t[None, :], t[:, None])) * 10, 0, 1)
        colour += studs * 0.10 - 0.05
        r -= studs * 0.15
        height = studs
    elif name == 'leather':
        creases = np.abs(noise(rng, 44) - 0.5) + np.abs(noise(rng, 90) - 0.5) * 0.5
        colour += (creases - 0.2) * 0.35
        height = np.clip(creases * 3, 0, 1)
    elif name == 'plastic':
        colour = 1 + (colour - 1) * 0.4

    tint = np.stack([colour * (1 + warm * 0.10), colour * (1 - warm * 0.12), colour * (1 - warm * 0.30)], axis=-1)
    # the normal from the relief; texels per metre decide how steep it is
    step = metres / SIZE * 1000
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * relief / (2 * step)
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * relief / (2 * step)
    n = np.stack([-dx, -dy, np.ones_like(dx)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return np.clip(tint, 0, 1.6), np.clip(r, 0.05, 1), np.clip(m, 0, 1), n * 0.5 + 0.5
