"""Prepare CC0 PBR texture sets for Prototype 0.4 (runs with plain Python + Pillow).

Input:  a folder of Poly Haven 1k JPG sets, one sub-folder per asset id, each
        containing diff.jpg, nor.jpg (OpenGL normal) and arm.jpg (AO/rough/metal).
        Download from https://polyhaven.com (CC0) - see prototype/assets/LICENSES.md.
Output: prototype/assets/textures/<set>_{diff,nor,arm}.jpg; tools/pack_textures.py makes the
        files of the app from them

Tinted sets (paint, container) get a greyscale "detail" map normalised around
~0.9 so the runtime can multiply it by each material's paint colour.

    python tools/prepare_textures.py <polyhaven_src_dir> assets/textures
"""
import os
import sys

from PIL import Image, ImageOps, ImageStat

SRC, DST = sys.argv[1], sys.argv[2]
os.makedirs(DST, exist_ok=True)

# output set -> (poly haven id, mode)
SETS = {
    'paint': ('blue_metal_plate', 'detail'),
    'container': ('painted_metal_shutter', 'detail'),
    'floor': ('metal_plate', 'grey'),
    'grating': ('metal_grate_rusty', 'grey'),
    'ground': ('gravelly_sand', 'muted'),
    'pad': ('gravel_floor', 'muted'),
    'concrete': ('concrete_floor_worn_001', 'colour'),
}


def detail(img, target=0.9):
    g = ImageOps.grayscale(img)
    g = ImageOps.autocontrast(g, cutoff=1)
    mean = ImageStat.Stat(g).mean[0] / 255
    # compress contrast to +-~20% around the target brightness
    return g.point(lambda v: max(0, min(255, int(255 * (target + (v / 255 - mean) * 0.45)))))


for name, (pid, mode) in SETS.items():
    d = Image.open(os.path.join(SRC, pid, 'diff.jpg')).convert('RGB')
    if mode == 'detail':
        out = detail(d).convert('RGB')
    elif mode == 'grey':
        g = ImageOps.grayscale(d).convert('RGB')
        out = Image.blend(d, g, 0.85)
        gain = min(2.2, 0.5 / max(0.05, ImageStat.Stat(ImageOps.grayscale(out)).mean[0] / 255))
        out = out.point(lambda v: min(255, int(v * gain)))
    elif mode == 'muted':
        out = Image.blend(d, ImageOps.grayscale(d).convert('RGB'), 0.4)
    else:
        out = d
    out.save(os.path.join(DST, f'{name}_diff.jpg'), quality=85)
    for m in ('nor', 'arm'):
        Image.open(os.path.join(SRC, pid, f'{m}.jpg')).convert('RGB').save(os.path.join(DST, f'{name}_{m}.jpg'), quality=88)
    print(name, '<-', pid)
