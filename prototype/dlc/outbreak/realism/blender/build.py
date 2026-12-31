"""The surface picture of the opt-in realism edition (dlc/outbreak/realism/index.js). Nothing is downloaded.

    python -I build.py <out folder>     # bpy 4.5.3 wheel

    detail.webp        r grain of the paint, g rust, b dirt: one tileable picture from noise, fixed seed
    steel_n.webp       painted steel, baked from a height field: rg slope of the surface, b roughness
    steel_a.webp       r wear of the paint (from the CC0 photograph assets/textures/paint_diff.jpg), g chips, b grime
    master/            the same two at twice the size, lossless (artifact only)
    build_report.json  its size

ILLUSTRATIVE (Class C). The machines are made by machines.py, the pipework by structure.py.
"""
import json
import os
import sys

import bpy
import numpy as np

out = sys.argv[-1]
os.makedirs(out, exist_ok=True)
SIZE = 1024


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
    return sum(noise(rng, cells * 2 ** k) * 0.5 ** k for k in range(octaves)) / sum(0.5 ** k for k in range(octaves))


def detail():
    rng = np.random.default_rng(20261230)
    skin = noise(rng, 150) * 0.6 + noise(rng, 256) * 0.4
    chips = np.clip((noise(rng, 40) * 0.6 + noise(rng, 130) * 0.4 - 0.76) * 9, 0, 1)
    grain = np.clip(0.5 + (skin - 0.5) * 0.9 - chips * 0.45, 0, 1)
    rust = np.clip((fbm(rng, 5) - 0.5) * 2.4 + (noise(rng, 90) - 0.5) * 0.35 + 0.42, 0, 1)
    dirt = np.clip((fbm(rng, 4) - 0.5) * 2.1 + 0.5, 0, 1)
    rgba = np.ones((SIZE, SIZE, 4), dtype=np.float32)
    rgba[..., 0], rgba[..., 1], rgba[..., 2] = grain, rust, dirt
    image = bpy.data.images.new('detail', SIZE, SIZE, alpha=True)
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw, image.file_format = os.path.join(out, 'detail.webp'), 'WEBP'
    image.save(quality=82)


PHOTO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..', 'assets', 'textures', 'paint_diff.jpg')


def save(name, rgb, path, lossless=False):
    n = rgb.shape[0]
    rgba = np.ones((n, n, 4), dtype=np.float32)
    rgba[..., :3] = rgb
    image = bpy.data.images.new(name, n, n, alpha=True)
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw, image.file_format = path, 'PNG' if lossless else 'WEBP'
    image.save(quality=100 if lossless else 90)
    bpy.data.images.remove(image)


def photo(n):
    """The wear of a real painted plate, as brightness around its mean, repeating at the edges."""
    image = bpy.data.images.load(os.path.abspath(PHOTO))
    image.scale(n, n)
    px = np.empty(n * n * 4, dtype=np.float32)
    image.pixels.foreach_get(px)
    v = px.reshape(n, n, 4)[..., :3].mean(axis=2)
    v = (v - v.mean()) / max(v.std(), 1e-4)
    return np.clip(0.5 + v * 0.17, 0, 1)


def steel(n):
    """Painted steel: the orange peel of sprayed paint, pits of the casting under it, scratches, chips with a step
    down to the metal. Heights in millimetres over a square of 1.2 m; the slopes are baked into a picture."""
    rng = np.random.default_rng(20261231)
    mm = 1200 / n
    k = n // 1024
    peel = (noise(rng, 190, size=n) - 0.5) * 0.09 + (noise(rng, 420, size=n) - 0.5) * 0.04
    pits = -np.clip(noise(rng, 300, size=n) - 0.74, 0, 1) * 1.1
    swell = (fbm_at(rng, 9, n) - 0.5) * 1.2
    chips = np.clip((noise(rng, 34, size=n) * 0.55 + noise(rng, 120, size=n) * 0.3 + noise(rng, 330, size=n) * 0.15 - 0.73) * 16, 0, 1)
    scratch = np.zeros((n, n), dtype=np.float32)
    for _ in range(520):
        x, y = rng.random(2) * n
        a, length = rng.random() * np.pi, (8 + rng.random() ** 3 * 150) * k
        t = np.arange(length)
        xs, ys = ((x + np.cos(a) * t) % n).astype(int), ((y + np.sin(a) * t) % n).astype(int)
        scratch[ys, xs] = np.maximum(scratch[ys, xs], np.sin(np.pi * t / length) * (0.35 + 0.65 * rng.random()))
    height = peel + pits + swell - chips * 0.35 - scratch * 0.12
    sx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * mm)
    sy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * mm)
    grime = np.clip((fbm_at(rng, 6, n) - 0.5) * 2.6 + (noise(rng, 60, size=n) - 0.5) * 0.4 + 0.45, 0, 1)
    wear = photo(n)
    rough = np.clip(0.5 + (noise(rng, 14, size=n) - 0.5) * 0.5 + (0.5 - wear) * 0.35 + scratch * 0.3 + grime * 0.2 - 0.1, 0, 1)
    normal = np.dstack([np.clip(0.5 - sx * 2.2, 0, 1), np.clip(0.5 - sy * 2.2, 0, 1), rough])
    colour = np.dstack([np.clip(wear + scratch * 0.18, 0, 1), chips, grime])
    return normal.astype(np.float32), colour.astype(np.float32)


def fbm_at(rng, cells, n, octaves=5):
    return sum(noise(rng, cells * 2 ** k, size=n) * 0.5 ** k for k in range(octaves)) / sum(0.5 ** k for k in range(octaves))


report = {'blender': bpy.app.version_string}
detail()
os.makedirs(os.path.join(out, 'master'), exist_ok=True)
for size, folder, lossless, ext in ((2048, os.path.join(out, 'master'), True, 'png'), (1024, out, False, 'webp')):
    for name, rgb in zip(('steel_n', 'steel_a'), steel(size)):
        save(name, rgb, os.path.join(folder, f'{name}.{ext}'), lossless)
        report[f'{name}_{size}_bytes'] = os.path.getsize(os.path.join(folder, f'{name}.{ext}'))
report['detail_bytes'] = os.path.getsize(os.path.join(out, 'detail.webp'))
json.dump(report, open(os.path.join(out, 'build_report.json'), 'w'), indent=1)
print(json.dumps(report, indent=1))
