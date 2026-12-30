"""The surface picture of the opt-in realism edition (dlc/outbreak/realism/index.js). Nothing is downloaded.

    python -I build.py <out folder>     # bpy 4.5.3 wheel

    detail.webp        r grain of the paint, g rust, b dirt: one tileable picture from noise, fixed seed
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


report = {'blender': bpy.app.version_string}
detail()
report['detail_bytes'] = os.path.getsize(os.path.join(out, 'detail.webp'))
json.dump(report, open(os.path.join(out, 'build_report.json'), 'w'), indent=1)
print(json.dumps(report, indent=1))
