"""Diesel generator set in its container (ROADMAP 1h.7e). Counted like the land rig (build_rig.py).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_g.py [output_dir] [model ...]   # default public/assets3d/equipment

Output: genset, .glb and .json (schema use.equipment/1, equip_info.py); it stands at three places and replaces
far_genset1..3 of rig_main.glb. The roof with its shutters is a part of its own ('lid'): a lesson takes it off to look inside.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). A generic V engine, radiator, alternator and local panel with the right working
principle; no dimension is a specification, no manufacturer's product is reproduced, no third-party geometry is used.
"""
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
OUT = os.path.abspath(_args[0]) if _args else os.path.normpath(os.path.join(HERE, '../../public/assets3d/equipment'))
ONLY = _args[1:]
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0], OUT]  # build_rig reads its output directory at import time

import bpy  # noqa: E402,F401  (must precede mathutils)

from build_rig import GENSET as G  # noqa: E402
from hero_mesh import NX, PI, X, Y, Z, Hero, vec  # noqa: E402

BODY, FRAME, BLUE, RED, GREY, WHITE = 'Container_Yellow', 'Paint_Dark', 'Paint_Blue', 'Paint_Red', 'Paint_Grey', 'Paint_White'
YEL = BODY  # eight materials at most
STEEL, RUB = 'Steel_Bare', 'Rubber'
SHAFT = 1.12  # height of the crankshaft


def shell(h):
    """Floor, posts, back wall, the closed parts of the front wall; the big openings have a sill and a rail."""
    hx, hz, top = G['hx'], G['hz'], G['top']
    with h.on(tag='shell'):
        for s in (-1, 1):
            h.channel(FRAME, (-hx + 0.05, 0.1, s * (hz - 0.06)), (hx - 0.05, 0.1, s * (hz - 0.06)), 0.2, 0.09, 0.012)
            for q in (-1, 1):
                h.box(FRAME, (s * (hx - 0.05), top / 2 + 0.1, q * (hz - 0.05)), (0.14, top - 0.16, 0.14), 0.01)
        h.box(FRAME, (0, 0.205, 0), (2 * hx - 0.1, 0.02, 2 * hz - 0.1))
        # corrugated back wall
        n, z = 34, -(hz - 0.05)
        prof = []
        for k in range(n):
            x0, w = -hx + 0.12 + (2 * hx - 0.24) * k / n, (2 * hx - 0.24) / n
            prof += [(x0, z), (x0 + w * 0.35, z), (x0 + w * 0.5, z + 0.035), (x0 + w * 0.85, z + 0.035)]
        h.skin(BODY, [[(x, y, q) for x, q in prof + [(hx - 0.12, z - 0.012), (-hx + 0.12, z - 0.012)]] for y in (0.2, top - 0.06)], caps=False, smooth=20)
        # front wall: closed parts, sills and posts of the openings
        zf = hz - 0.03
        for x0, x1 in G['closed']:
            h.box(BODY, ((x0 + x1) / 2, (0.2 + top - 0.06) / 2, zf), (x1 - x0, top - 0.26, 0.05), 0.006)
        for x0, x1 in G['open']:
            h.box(BODY, ((x0 + x1) / 2, (0.2 + G['sill']) / 2, zf), (x1 - x0, G['sill'] - 0.2, 0.05), 0.006)
            for y in (G['sill'] + 0.35, G['sill'] + 0.7):
                h.rod(YEL, (x0 - 0.02, y, zf), (x1 + 0.02, y, zf), 0.021, 8)
            for x in (x0, x1):
                h.box(FRAME, (x, (G['sill'] + G['lintel']) / 2, zf), (0.07, G['lintel'] - G['sill'], 0.09), 0.006)
        # louvres in the closed part, for the air that goes to the engine
        for x in G['louvre']:
            h.box(FRAME, (x, 1.75, zf + 0.026), (1.3, 1.0, 0.008))
            for k in range(9):
                h.bar(GREY, (x - 0.62, 1.32 + 0.107 * k, zf + 0.045), (x + 0.62, 1.32 + 0.107 * k, zf + 0.045), 0.05, 0.010, up=(0, 1, 0.9))
        # door at the end with bars and handles
        for q in (-1, 1):
            h.box(GREY, (hx - 0.015, 1.52, q * 0.53), (0.045, 2.5, 1.02), 0.008)
            for z in (q * 0.24, q * 0.78):
                h.rod(STEEL, (hx + 0.03, 0.30, z), (hx + 0.03, 2.74, z), 0.016, 8)
                h.bar(STEEL, (hx + 0.045, 1.15, z), (hx + 0.045, 1.15, z + q * 0.20), 0.030, 0.010, up=X)
    with h.move('lid', 'slide', (0, top, 0), Y, [0.0, 3.0]), h.on(tag='lid'):
        h.box(BODY, (0, top + 0.12, 0), (2 * hx - 0.02, 0.05, 2 * hz - 0.02), 0.008)
        for k in range(10):
            h.box(BODY, (-hx + 0.7 + 1.2 * k, top + 0.155, 0), (0.10, 0.025, 2 * hz - 0.2), 0.004)
        for s in (-1, 1):
            h.box(FRAME, (0, top + 0.03, s * (hz - 0.05)), (2 * hx + 0.02, 0.16, 0.11), 0.008)
            h.box(FRAME, (s * (hx - 0.05), top + 0.03, 0), (0.11, 0.16, 2 * hz - 0.2), 0.008)
        for x0, x1 in G['open']:  # rolled up shutters
            h.lathe(GREY, (x0 + 0.03, G['lintel'] + 0.13, hz - 0.17), X, [(0.11, 0.0), (0.11, x1 - x0 - 0.06)], 14)
            h.box(FRAME, ((x0 + x1) / 2, G['lintel'] + 0.015, hz - 0.03), (x1 - x0, 0.05, 0.05), 0.004)
            h.box(BODY, ((x0 + x1) / 2, (G['lintel'] + top) / 2 + 0.0, hz - 0.03), (x1 - x0, top - G['lintel'] - 0.06, 0.045), 0.004)


def radiator(h):
    xr = -G['hx'] + 0.16
    with h.on(tag='radiator'):
        h.box(FRAME, (xr + 0.10, 1.60, 0), (0.30, 2.34, 2.06), 0.012)  # frame around the core
        h.box(STEEL, (xr - 0.055, 1.60, 0), (0.03, 2.02, 1.78))
        for k in range(15):  # ribs, seen through the end of the container
            h.box(FRAME, (xr - 0.085, 0.68 + 0.132 * k, 0), (0.03, 0.022, 1.80))
        for z in (-0.9, -0.3, 0.3, 0.9):
            h.box(FRAME, (xr - 0.10, 1.60, z), (0.025, 2.06, 0.03))
        h.box(GREY, (xr + 0.10, 2.70, 0), (0.26, 0.16, 1.9), 0.03)  # upper tank with its cap
        h.disc(RED, (xr + 0.10, 2.78, 0.55), Y, 0.05, 0.0, 0.035, 12, 0.006)
        h.lathe(FRAME, (xr + 0.25, 1.60, 0), X, [(1.00, 0.0), (0.92, 0.10), (0.90, 0.26)], 26, caps=False)  # shroud of the fan
    fx = xr + 0.46
    with h.move('fan', 'spin', (fx, 1.60, 0), X), h.on(tag='fan'):
        h.disc(STEEL, (fx, 1.60, 0), X, 0.14, -0.05, 0.10, 16, 0.01)
        for k in range(8):
            a = 2 * PI * k / 8
            d, t = vec((0, math.cos(a), math.sin(a))), vec((0, -math.sin(a), math.cos(a)))
            c = vec((fx, 1.60, 0))
            ring = lambda r, w, lean: [tuple(c + d * r + t * (w * q) + vec((lean * q + e, 0, 0))) for q, e in ((-1, 0.0), (1, 0.0), (1, 0.014), (-1, 0.014))]  # noqa: E731
            h.skin(YEL, [ring(0.12, 0.05, 0.05), ring(0.50, 0.13, 0.07), ring(0.86, 0.15, 0.045)], smooth=40)
    with h.on(tag='guard'):
        for r in (0.30, 0.55, 0.80):
            h.ringbar(STEEL, (fx + 0.20, 1.60, 0), X, r, 0.007, 26, 5)
        for k in range(8):
            a = 2 * PI * k / 8
            h.rod(STEEL, (fx + 0.20, 1.60 + 0.12 * math.cos(a), 0.12 * math.sin(a)), (fx + 0.20, 1.60 + 0.92 * math.cos(a), 0.92 * math.sin(a)), 0.006, 5)
    return fx


def engine(h, x0, x1, fx):
    """V engine: block, two rows of heads with covers, manifolds, turbochargers, filters, exhaust through the roof."""
    n, L = 6, x1 - x0
    with h.on(tag='engine'):
        # frame, sump, block with sloping sides
        for s in (-1, 1):
            h.ibeam(FRAME, (x0 - 0.5, 0.33, s * 0.46), (3.0, 0.33, s * 0.46), 0.24, 0.13)
        for x in (x0 - 0.42, x0 + 0.5, x1 - 0.2, 1.0, 2.9):
            h.box(FRAME, (x, 0.33, 0), (0.10, 0.18, 0.86))
        h.cast(BLUE, [(-0.26, 0.50), (0.26, 0.50), (0.34, 0.72), (-0.34, 0.72)], x0 + 0.05, x1 - 0.05, 'x', 0.03, 2, 0.01)
        h.cast(BLUE, [(-0.42, 0.72), (0.42, 0.72), (0.44, 1.18), (0.62, 1.46), (0.34, 1.66), (0.12, 1.50), (-0.12, 1.50), (-0.34, 1.66), (-0.62, 1.46), (-0.44, 1.18)], x0, x1, 'x', 0.02, 1, 0.012)
        for k in range(n):  # doors of the crankcase
            x = x0 + L * (k + 0.5) / n
            for s in (-1, 1):
                h.box(BLUE, (x, 0.95, s * 0.437), (L / n * 0.70, 0.26, 0.03), 0.008)
                for dx in (-1, 1):
                    h.nut(STEEL, (x + dx * L / n * 0.28, 0.95, s * 0.452), (0, 0, s), 0.014, 0.014)
        for s in (-1, 1):  # heads and covers stand across the V
            out, along = (0, math.cos(math.radians(40)), s * math.sin(math.radians(40))), (0, -math.sin(math.radians(40)), s * math.cos(math.radians(40)))
            for k in range(n):
                c = vec((x0 + L * (k + 0.5) / n, 1.56, s * 0.48))
                with h.at(tuple(c), X, out):
                    h.box(BLUE, (0, 0.10, 0), (L / n * 0.86, 0.20, 0.34), 0.012)
                    h.box(GREY, (0, 0.26, 0), (L / n * 0.76, 0.13, 0.27), 0.03, 2)
                    for dx in (-1, 1):
                        h.nut(STEEL, (dx * L / n * 0.24, 0.325, 0), Y, 0.016, 0.022)
                    if s > 0:  # fuel line from cylinder to cylinder
                        h.tube(STEEL, [(-L / n * 0.40, 0.12, 0.185), (L / n * 0.40, 0.12, 0.185)], 0.010, 6)
            # exhaust manifold on the outside, inlet between the rows
            p = vec((0, 1.50, s * 0.76))
            for k in range(n):
                x = x0 + L * (k + 0.5) / n
                h.tube(STEEL, [(x, 1.52, s * 0.62), (x, 1.50, s * 0.70), (x + 0.10, 1.50, s * 0.76)], 0.045, 8, 0.05, 2)
            h.tube(STEEL, [(x0 + 0.12, p[1], p[2]), (x1 + 0.12, p[1], p[2])], 0.075, 12, caps=True)
        h.tube(GREY, [(x0 + 0.2, 1.72, 0), (x1 + 0.05, 1.72, 0)], 0.15, 14, caps=True)
        for k in range(n):
            x = x0 + L * (k + 0.5) / n
            for s in (-1, 1):
                h.tube(GREY, [(x, 1.74, s * 0.08), (x, 1.80, s * 0.26)], 0.06, 8)
        # front end: pulleys, belts to the fan, water pump
        h.box(BLUE, (x0 - 0.07, 1.10, 0), (0.14, 0.74, 0.70), 0.02)
        h.lathe(BLUE, (x0 - 0.10, 0.92, 0.30), NX, [(0.13, 0.0), (0.13, 0.08), (0.08, 0.12)], 14, caps='end')
        h.tube(RUB, [(x0 - 0.16, 0.92, 0.30), (x0 - 0.16, 0.66, 0.62), (fx + 0.28, 0.66, 0.74), (-G['hx'] + 0.40, 0.66, 0.74)], 0.055, 10, 0.12, 3)
        h.tube(RUB, [(x0 + 0.08, 1.98, 0.20), (x0 - 0.12, 2.30, 0.42), (fx + 0.30, 2.62, 0.62), (-G['hx'] + 0.40, 2.62, 0.62)], 0.055, 10, 0.12, 3)
        # turbochargers at the rear, air filters above them, exhaust through the roof
        for s in (-1, 1):
            t = vec((x1 + 0.10, 1.74, s * 0.50))
            h.lathe(STEEL, tuple(t), X, [(0.10, -0.16), (0.19, -0.13), (0.21, -0.05), (0.13, 0.0), (0.12, 0.05), (0.20, 0.09), (0.19, 0.17), (0.09, 0.19)], 20)
            h.tube(STEEL, [(x1 + 0.02, 1.50, s * 0.76), (x1 + 0.02, 1.66, s * 0.62)], 0.07, 10)
            h.tube(GREY, [(x1 + 0.27, 1.74, s * 0.50), (x1 + 0.40, 1.74, s * 0.50), (x1 + 0.40, 2.12, s * 0.50)], 0.075, 12, 0.08, 3)
            h.lathe(YEL, (x1 + 0.40, 2.12, s * 0.50), Y, [(0.17, 0.0), (0.18, 0.02), (0.18, 0.32), (0.16, 0.35), (0.05, 0.36)], 18)
            for y in (2.20, 2.27, 2.34):
                h.ringbar(FRAME, (x1 + 0.40, y, s * 0.50), Y, 0.18, 0.006, 18, 4)
        sx, sz = G['stack']
        h.tube(STEEL, [(x1 - 0.02, 1.86, 0.50), (x1 - 0.02, 2.20, 0.50), (sx, 2.42, sz), (sx, 2.95, sz)], 0.085, 12, 0.10, 3)
        h.tube(STEEL, [(x1 - 0.02, 1.86, -0.50), (x1 - 0.02, 2.36, -0.42), (x1 - 0.10, 2.52, 0.10), (sx, 2.60, sz)], 0.075, 12, 0.10, 3)
        h.lathe(STEEL, (sx, 2.75, sz), Y, [(0.09, 0.0), (0.16, 0.08), (0.16, 1.32), (0.12, 1.42), (0.12, 1.52)], 16, caps=False)
        h.lathe(FRAME, (sx, 3.02, sz), Y, [(0.24, 0.0), (0.24, 0.03), (0.17, 0.12)], 16, caps=False)
        h.disc(FRAME, (sx, 4.33, sz), Y, 0.19, 0.0, 0.04, 14, 0.006)
    with h.on(tag='filters'):  # fuel filters on the side to which one looks, with their line from the tank
        for k in range(2):
            x = x0 + 0.42 + 0.24 * k
            h.lathe(WHITE, (x, 0.98, 0.62), Y, [(0.05, 0.0), (0.075, 0.02), (0.075, 0.25), (0.055, 0.27)], 14)
            h.lathe(STEEL, (x, 1.25, 0.62), Y, [(0.06, 0.0), (0.06, 0.05)], 12)
        h.box(STEEL, (x0 + 0.54, 1.32, 0.60), (0.44, 0.05, 0.12), 0.006)
        h.bar(STEEL, (x0 + 0.54, 1.30, 0.55), (x0 + 0.54, 1.30, 0.42), 0.05, 0.05)
        h.tube(RUB, [(x0 + 0.33, 1.32, 0.66), (x0 + 0.20, 1.32, 0.72), (x0 + 0.20, 0.30, 0.80), (x0 - 0.40, 0.26, 0.86)], 0.016, 7, 0.06, 2)
    with h.move('belt', 'spin', (x0 - 0.20, SHAFT - 0.16, 0), X), h.on(tag='engine'):
        h.lathe(STEEL, (x0 - 0.14, SHAFT - 0.16, 0), NX, [(0.20, 0.0), (0.16, 0.03), (0.20, 0.06), (0.16, 0.09), (0.20, 0.12), (0.06, 0.13)], 18, caps='end')
        h.bar(WHITE, (x0 - 0.272, SHAFT - 0.10, 0), (x0 - 0.272, SHAFT + 0.0, 0), 0.02, 0.006, up=X)
    for s in (-1, 1):  # belts between the pulley and the hub of the fan
        h.bar(RUB, (x0 - 0.20, SHAFT - 0.16, s * 0.18), (x0 - 0.20, 1.60, s * 0.12), 0.012, 0.09, up=X)
    h.rod(STEEL, (fx + 0.10, 1.60, 0), (x0 - 0.05, 1.60, 0), 0.045, 10)


def alternator(h, x0):
    with h.on(tag='coupling'):
        h.lathe(BLUE, (x0 - 0.42, SHAFT, 0), X, [(0.42, 0.0), (0.44, 0.02), (0.44, 0.12)], 24, caps=False)
        for x in (x0 - 0.30, x0 - 0.02):
            h.ringbar(YEL, (x, SHAFT, 0), X, 0.40, 0.012, 24, 5)
        for k in range(12):
            a = 2 * PI * k / 12
            h.rod(YEL, (x0 - 0.30, SHAFT + 0.40 * math.cos(a), 0.40 * math.sin(a)), (x0 - 0.02, SHAFT + 0.40 * math.cos(a), 0.40 * math.sin(a)), 0.006, 5)
    with h.move('shaft', 'spin', (x0 - 0.16, SHAFT, 0), X), h.on(tag='coupling'):
        h.rod(STEEL, (x0 - 0.32, SHAFT, 0), (x0 + 0.01, SHAFT, 0), 0.07, 12)
        h.disc(RED, (x0 - 0.16, SHAFT, 0), X, 0.28, -0.05, 0.05, 20, 0.01)
        h.bolts(STEEL, (x0 - 0.21, SHAFT, 0), NX, 0.22, 8, 0.016, 0.02)
        h.bar(WHITE, (x0 - 0.16, SHAFT + 0.283, 0), (x0 - 0.16, SHAFT + 0.290, 0), 0.05, 0.10, up=X)
    with h.on(tag='alternator'):
        L = 1.70
        h.lathe(BLUE, (x0, SHAFT, 0), X, [(0.20, 0.0), (0.50, 0.03), (0.58, 0.06), (0.58, 0.20), (0.55, 0.22)], 28, caps='start')
        n, prof = 28, []
        for k in range(n):
            a = 2 * PI * k / n
            for w, r in ((-0.6, 0.545), (0.6, 0.545), (0.75, 0.575), (1.25, 0.575)):
                prof.append((math.cos(a + PI / n * w) * r, math.sin(a + PI / n * w) * r))
        h.skin(BLUE, [[(x, SHAFT + v, u) for u, v in prof] for x in (x0 + 0.22, x0 + L - 0.30)], caps=False, smooth=20)
        h.lathe(BLUE, (x0, SHAFT, 0), X, [(0.55, L - 0.30), (0.58, L - 0.28), (0.58, L - 0.06), (0.48, L), (0.20, L + 0.01)], 28, caps='end')
        for k in range(10):  # slots for the cooling air at the rear end
            a = 2 * PI * k / 10
            h.box(FRAME, (x0 + L + 0.002, SHAFT + 0.34 * math.cos(a), 0.34 * math.sin(a)), (0.012, 0.10, 0.10))
        for s in (-1, 1):
            h.box(BLUE, (x0 + L / 2, 0.52, s * 0.42), (L - 0.5, 0.14, 0.16), 0.01)
            for x in (x0 + 0.45, x0 + L - 0.45):
                h.nut(STEEL, (x, 0.59, s * 0.42), Y, 0.026, 0.03)
        h.box(GREY, (x0 + L / 2, SHAFT + 0.68, 0.10), (0.95, 0.34, 0.62), 0.02)  # terminal box, cables along the wall
        h.box(GREY, (x0 + L / 2, SHAFT + 0.86, 0.10), (0.99, 0.02, 0.66), 0.004)
        for k in range(4):
            z = -0.14 + 0.16 * k
            h.tube(RUB, [(x0 + L / 2 + 0.47, SHAFT + 0.68, z), (x0 + L / 2 + 0.72, SHAFT + 0.62, z), (x0 + L / 2 + 0.86, 0.60, z * 0.6 - 0.5), (x0 + L / 2 + 1.0, 0.27, -0.72 - 0.06 * k), (4.9, 0.27, -0.72 - 0.06 * k)], 0.028, 7, 0.16, 3)
        h.eye(BLUE, (x0 + 0.30, SHAFT + 0.60, 0), X, 0.05, 0.03, seg=6)


def genset(out):
    h = Hero('genset', 'Diesel engine with generator in its container', floor=0.21)
    z0 = G['z'][0]
    with h.at((G['x'], 0, z0)):
        shell(h)
        fx = radiator(h)
        ex0, ex1, ax = G['engine'][0], G['engine'][1], G['alternator']
        engine(h, ex0, ex1, fx)
        alternator(h, ax)
        with h.on(tag='panel'):  # local panel beside the alternator, with the lamps that also stand in the switch house
            px = ax + 2.05
            h.box(GREY, (px, 1.36, 0.62), (0.52, 0.70, 0.24), 0.012)
            h.box(RUB, (px, 1.40, 0.743), (0.44, 0.52, 0.004))
            for s in (-1, 1):
                h.bar(FRAME, (px + s * 0.20, 0.21, 0.62), (px + s * 0.20, 1.02, 0.62), 0.05, 0.05)
            h.disc(RED, (px, 1.22, 0.743), Z, 0.045, 0.0, 0.045, 16, 0.008)
            h.disc(STEEL, (px, 1.22, 0.743), Z, 0.058, 0.0, 0.010, 16)
        h.gauge('heat', (px - 0.11, 1.52, 0.745), Z, 0.075, 0.0, dial=WHITE)
        h.gauge('speed', (px + 0.11, 1.52, 0.745), Z, 0.075, 0.0, dial=WHITE)
        for name, u, mat in (('lamp_run', -0.14, WHITE), ('lamp_trip', 0.14, RED)):
            h.disc(STEEL, (px + u, 1.35, 0.744), Z, 0.026, 0.0, 0.006, 12)
            with h.move(name, 'lamp', (px + u, 1.35, 0.75), Z, [0.0, 1.0]):
                h.disc(mat, (px + u, 1.35, 0.748), Z, 0.019, 0.0, 0.014, 12, 0.003)
        with h.on(tag='stores'):  # batteries for starting, day tank
            for k in range(2):
                h.box(RUB, (ex0 + 0.30 + 0.42 * k, 0.34, 0.90), (0.36, 0.26, 0.20), 0.01)
                for dx in (-0.12, 0.12):
                    h.disc(RED if dx < 0 else STEEL, (ex0 + 0.30 + 0.42 * k + dx, 0.47, 0.90), Y, 0.016, 0.0, 0.03, 8)
            h.box(FRAME, (4.9, 0.95, -0.55), (1.2, 1.3, 0.9), 0.02)
            h.disc(YEL, (4.6, 1.60, -0.55), Y, 0.06, 0.0, 0.05, 12, 0.008)
            h.disc(WHITE, (5.1, 1.05, -0.09), Z, 0.05, 0.0, 0.012, 14)
        for n, p in (('engine', (ex0 + 1.4, 2.15, 0.45)), ('radiator', (fx, 2.35, 0.75)), ('generator', (ax + 0.85, 2.10, 0.45)), ('filter', (ex0 + 0.54, 1.30, 0.75)), ('panel', (px, 1.80, 0.75)), ('heat', (px - 0.11, 1.52, 0.80))):
            h.anchor(n, p)
    h.view = {'az': 0.0, 'el': 0.85, 'dist': 9.0, 'target': [G['x'] - 1.2, 1.2, z0]}
    return h.finish(out, refine=0.16)


MODELS = {'genset': genset}

if __name__ == '__main__':
    for name, build in MODELS.items():
        if not ONLY or name in ONLY:
            build(OUT)
