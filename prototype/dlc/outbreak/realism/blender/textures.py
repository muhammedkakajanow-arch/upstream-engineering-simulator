"""The surfaces of the cabin: colour and relief pictures made here from noise (no photo, no download), one
material for every kind of thing. Each material carries 'tile' (metres that one picture covers). ILLUSTRATIVE."""
import os

import bpy
import numpy as np

RNG = np.random.default_rng(11)


def noise(n, beta, sx=1.0, sy=1.0, seed=None):
    """Seamless noise of n x n, mean 0, spread 1: bigger beta is smoother; sx, sy stretch along u and v."""
    r = np.random.default_rng(seed) if seed is not None else RNG
    f = np.fft.fft2(r.standard_normal((n, n)))
    ky, kx = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n, indexing='ij')
    k = np.sqrt((kx * sx) ** 2 + (ky * sy) ** 2)
    k[0, 0] = 1
    f *= k ** (-beta)
    f[0, 0] = 0
    a = np.real(np.fft.ifft2(f))
    return (a - a.mean()) / (a.std() + 1e-9)


def srgb(hexcode):
    return np.array([(hexcode >> s) & 255 for s in (16, 8, 0)], np.float32) / 255.0


def linear(c):
    c = np.asarray(c, np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def normal_of(height, strength):
    """height in picture points of relief; OpenGL convention, row 0 at the bottom (as Blender keeps pictures)."""
    du = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * strength
    dv = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5 * strength
    v = np.dstack([-du, -dv, np.ones_like(height)])
    v /= np.linalg.norm(v, axis=2, keepdims=True)
    return v * 0.5 + 0.5


def picture(folder, name, rgb, data=False):
    n, m = rgb.shape[:2]
    rgba = np.ones((n, m, 4), np.float32)
    rgba[..., :3] = np.clip(rgb, 0, 1)
    img = bpy.data.images.new(name, m, n, alpha=True)
    if data:
        img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw, img.file_format = os.path.join(folder, name + '.png'), 'PNG'
    img.save()
    img.pack()
    return img


def wood(folder, name, light, dark, seed):
    n = 1024
    v = np.linspace(0, 1, n, endpoint=False)[:, None] * np.ones((1, n))
    warp = noise(n, 2.2, sx=6, sy=1, seed=seed) * 0.018 + noise(n, 1.6, sx=10, sy=1, seed=seed + 1) * 0.004
    rings = (0.5 + 0.5 * np.sin(2 * np.pi * (11 * (v + warp) + 1.3 * np.sin(2 * np.pi * 3 * (v + warp))))) ** 3
    fibre = noise(n, 0.9, sx=22, sy=1, seed=seed + 2)
    pores = np.clip(noise(n, 0.3, sx=14, sy=1, seed=seed + 3) - 1.5, 0, 1)
    cloud = noise(n, 2.0, seed=seed + 4)
    t = np.clip(0.42 * rings + 0.11 * fibre + 0.10 * cloud + 0.16, 0, 1)[..., None]
    c = srgb(light) * (1 - t) + srgb(dark) * t
    c *= 1 - 0.35 * pores[..., None]
    h = -0.6 * pores + 0.10 * fibre - 0.15 * rings
    return picture(folder, name, c), picture(folder, name + '_n', normal_of(h, 1.4), True)


def weave(folder, name, threads, seed, contrast=0.16, relief=2.2):
    """Cloth: warp and weft, over and under; grey, the material gives the colour."""
    n = 512
    p = n / threads
    y, x = np.mgrid[0:n, 0:n].astype(np.float64)
    wob_x = noise(n, 1.6, seed=seed) * 0.35
    wob_y = noise(n, 1.6, seed=seed + 1) * 0.35
    i, j = (x / p + wob_x), (y / p + wob_y)
    over = (np.floor(i) + np.floor(j)) % 2
    warp = np.sin(np.pi * (i % 1.0)) ** 0.6 * (0.75 + 0.25 * np.sin(np.pi * (j % 1.0)))
    weft = np.sin(np.pi * (j % 1.0)) ** 0.6 * (0.75 + 0.25 * np.sin(np.pi * (i % 1.0)))
    h = np.where(over > 0, warp, weft)
    slub = noise(n, 1.1, sx=12, sy=1, seed=seed + 2) + noise(n, 1.1, sx=1, sy=12, seed=seed + 3)
    g = 0.86 + contrast * (h - 0.6) + 0.035 * slub + 0.03 * noise(n, 2.2, seed=seed + 4)
    return picture(folder, name, np.repeat(g[..., None], 3, axis=2)), picture(folder, name + '_n', normal_of(h + 0.15 * slub, relief), True)


def plaster(folder, name, seed):
    n = 1024
    h = noise(n, 0.8, seed=seed) * 0.35 + noise(n, 1.8, seed=seed + 1) * 0.4
    g = 0.93 + 0.018 * noise(n, 2.4, seed=seed + 2) + 0.008 * noise(n, 1.0, seed=seed + 3)
    streak = np.clip(noise(n, 2.0, sx=1, sy=9, seed=seed + 4) - 1.2, 0, 2)
    c = np.repeat(g[..., None], 3, axis=2) - streak[..., None] * np.array([0.02, 0.028, 0.04])
    return picture(folder, name, c), picture(folder, name + '_n', normal_of(h, 0.55), True)


def lino(folder, name, seed):
    n = 1024
    speck = noise(n, 0.25, seed=seed)
    cloud = noise(n, 1.9, seed=seed + 1)
    g = 0.84 + 0.045 * cloud + 0.11 * np.clip(speck - 1.4, 0, 1) - 0.16 * np.clip(-speck - 1.5, 0, 1)
    scuff = np.clip(noise(n, 1.4, sx=7, sy=1, seed=seed + 2) - 1.9, 0, 1) + np.clip(noise(n, 1.4, sx=1, sy=7, seed=seed + 3) - 2.1, 0, 1)
    g = g - 0.14 * scuff
    return picture(folder, name, np.repeat(g[..., None], 3, axis=2)), picture(folder, name + '_n', normal_of(noise(n, 1.0, seed=seed + 4) * 0.3 - scuff, 0.7), True)


def carpet(folder, name, seed):
    n = 1024
    y, x = np.mgrid[0:n, 0:n] / n
    y = y * 1.49  # the rug is 1.52 x 1.02: the same scale both ways
    d = np.abs(((x * 6) % 1) - 0.5) + np.abs(((y * 6) % 1) - 0.5)
    motif = (np.abs(d - 0.34) < 0.06).astype(float) + (d < 0.09)
    edge = np.minimum(np.minimum(x, 1 - x), np.minimum(y / 1.49 * 1.02, (1.02 - y / 1.49 * 1.02)))
    band = ((edge > 0.045) & (edge < 0.085)).astype(float) + ((edge > 0.10) & (edge < 0.11))
    fibre = noise(n, 0.35, seed=seed)
    wear = np.clip(noise(n, 2.2, seed=seed + 1) - 0.6, 0, 2)
    c = np.ones((n, n, 3)) * srgb(0x6b2f27)
    c = np.where(motif[..., None] > 0, srgb(0xb79c6f), c)
    c = np.where(band[..., None] > 0, srgb(0x2f3f4a), c)
    c = c * (1 + 0.10 * fibre)[..., None] * (1 - 0.10 * wear)[..., None] + wear[..., None] * 0.035
    return picture(folder, name, c), picture(folder, name + '_n', normal_of(fibre + noise(n, 1.2, seed=seed + 2), 1.1), True)


def smudge(folder, name, seed, beta=1.8, relief=0.3):
    n = 512
    g = 0.94 + 0.03 * noise(n, beta, seed=seed) + 0.012 * noise(n, 0.6, seed=seed + 1)
    return picture(folder, name, np.repeat(g[..., None], 3, axis=2)), picture(folder, name + '_n', normal_of(noise(n, 1.1, seed=seed + 2), relief), True)


def material(name, color=0xffffff, rough=0.6, metal=0.0, maps=None, tile=1.0, strength=1.0, glow=None, grain=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    col = tuple(linear(srgb(color))) + (1.0,)
    b.inputs['Base Color'].default_value = col
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if maps:
        c = t.nodes.new('ShaderNodeTexImage')
        c.image = maps[0]
        mix = t.nodes.new('ShaderNodeMix')
        mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        t.links.new(c.outputs['Color'], mix.inputs['A'])
        mix.inputs['B'].default_value = col
        t.links.new(mix.outputs['Result'], b.inputs['Base Color'])
        nt = t.nodes.new('ShaderNodeTexImage')
        nt.image = maps[1]
        nm = t.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = strength
        t.links.new(nt.outputs['Color'], nm.inputs['Color'])
        t.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    if glow:
        b.inputs['Emission Color'].default_value = tuple(linear(srgb(glow[0]))) + (1.0,)
        b.inputs['Emission Strength'].default_value = glow[1]
    else:
        b.inputs['Emission Strength'].default_value = 0.0
    m.use_backface_culling = False
    m['tile'] = float(tile)
    m['grain'] = grain
    return m


def make_materials(folder):
    os.makedirs(folder, exist_ok=True)
    oak = wood(folder, 'oak', 0xb27a47, 0x6b3f1f, 21)
    pine = wood(folder, 'pine', 0xd6ad76, 0x9a6b3c, 41)
    cotton = weave(folder, 'cotton', 96, 61, contrast=0.09, relief=1.2)
    canvas = weave(folder, 'canvas', 64, 71, contrast=0.20, relief=2.2)
    wool = weave(folder, 'wool', 40, 81, contrast=0.26, relief=2.6)
    paint = plaster(folder, 'paint', 91)
    vinyl = lino(folder, 'lino', 101)
    rug = carpet(folder, 'rug', 111)
    worn = smudge(folder, 'worn', 121)
    skin = smudge(folder, 'leather', 131, beta=0.9, relief=1.2)
    M = {
        'oak': material('oak', rough=0.42, maps=oak, tile=0.9, grain=True),
        'pine': material('pine', rough=0.55, maps=pine, tile=0.9, grain=True),
        'vinyl': material('vinyl', 0x8f7a5e, rough=0.38, maps=vinyl, tile=1.6),
        'wall': material('wall', 0xd8d0ba, rough=0.62, maps=paint, tile=1.8),
        'ceiling': material('ceiling', 0xd5d4ca, rough=0.75, maps=paint, tile=1.4),
        'trim': material('trim', 0x9a9a8e, rough=0.45, metal=0.3),
        'frame': material('frame', 0xb8bab2, rough=0.4, maps=worn, tile=0.6),
        'foot': material('foot', 0x4a3d30, rough=0.65),
        'steel': material('steel', 0xaeb2b4, rough=0.3, metal=1.0, maps=worn, tile=0.5),
        'brass': material('brass', 0xb8934e, rough=0.32, metal=1.0, maps=worn, tile=0.4),
        'enamel': material('enamel', 0xd9d8cf, rough=0.28, maps=worn, tile=1.2),
        'mirror': material('mirror', 0xc9ced0, rough=0.06, metal=1.0),
        'sheet': material('sheet', 0xd9d4c4, rough=0.85, maps=cotton, tile=0.14, strength=0.7),
        'cotton': material('cotton', 0xe6e2d6, rough=0.82, maps=cotton, tile=0.14, strength=0.7),
        'wool': material('wool', 0x8a5433, rough=0.92, maps=wool, tile=0.16),
        'curtain': material('curtain', 0x8d6436, rough=0.9, maps=canvas, tile=0.16),
        'linen': material('linen', 0xc9bfa6, rough=0.88, maps=canvas, tile=0.15),
        'navy': material('navy', 0x2e4257, rough=0.9, maps=canvas, tile=0.13),
        'orange': material('orange', 0xc4622a, rough=0.82, maps=canvas, tile=0.13),
        'rust': material('rust', 0x80402f, rough=0.85, maps=canvas, tile=0.14),
        'rug': material('rug', rough=0.97, maps=rug, tile=1.52),
        'rug_edge': material('rug_edge', 0x9c8b6e, rough=0.97, maps=canvas, tile=0.12),
        'webbing': material('webbing', 0x1d2226, rough=0.75, maps=canvas, tile=0.07),
        'leather': material('leather', 0x4a3524, rough=0.5, maps=skin, tile=0.25),
        'boot': material('boot', 0x5a3f28, rough=0.55, maps=skin, tile=0.25),
        'rubber': material('rubber', 0x1c1d1e, rough=0.8),
        'plastic': material('plastic', 0x2f7a55, rough=0.45, maps=worn, tile=0.5),
        'graphite': material('graphite', 0x34393c, rough=0.4),
        'bottle': material('bottle', 0x9dbcc2, rough=0.12, metal=0.15),
        'paper': material('paper', 0xd8d2bd, rough=0.9, maps=worn, tile=0.3),
        'red': material('red', 0x8e2f27, rough=0.35),
        'green': material('green', 0x3c5c48, rough=0.35),
        'tan': material('tan', 0xa1805a, rough=0.9, maps=canvas, tile=0.1),
        'bulb': material('bulb', 0xfff1d6, rough=0.5, glow=(0xffc27a, 3.0)),
        'screen': material('screen', 0x10161c, rough=0.15, glow=(0x5d86a8, 0.5)),
        'night': material('night', 0x070b12, rough=0.08, glow=(0x23344f, 0.25)),
    }
    return M
