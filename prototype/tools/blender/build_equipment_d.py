"""Solids control behind the shaker (ROADMAP 1h.7b): the cones of desander and desilter on tank 1, the centrifuge on tank 3.

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_d.py [output_dir] [name ...]   # default public/assets3d/equipment

Outputs, each as <name>.glb and <name>.json (schema use.equipment/1, equip_info.py):
    hydrocyclones   replaces far_cones of rig_main.glb: two large and seven small cones over one trough, two feed pumps
    centrifuge      replaces far_centrifuge: bowl under its cover, belt drive, gear box, feed line, chute to the bin

What the app draws at the tips and in the chutes while the machines run is in src/scene/solidsFlow.js; it reads the
places from `flow` of the .json files.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). Generic machines with the right working principle; no dimension is a
specification, no manufacturer's product is reproduced, no third-party geometry is used.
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

from hero_mesh import NX, NY, NZ, PI, X, Y, Z, Hero, vec  # noqa: E402

BLUE, YEL, RED, GREY, WHITE = 'Paint_Blue', 'Paint_Yellow', 'Paint_Red', 'Paint_Grey', 'Paint_White'
STEEL, RUB, GRAT, LINE = 'Steel_Bare', 'Rubber', 'Grating', 'Line_Return'
DECK = 2.77

# --- the cones, shared with the simple twin in build_rig.py
ROW, TIP = 14.98, DECK + 1.56
LEVER = (3.62, 5.02)  # one for the tips of each bank
LARGE, SMALL = (3.60, 3.98), tuple(round(4.32 + 0.145 * k, 3) for k in range(7))
# --- the centrifuge: middle line, solids end, liquid end
AXIS_Y, AXIS_Z, X0, X1 = DECK + 1.76, 14.22, -21.46, -19.36
CHUTE_X, FEED_X = -21.10, -21.92


def open_chute(h, mat, p, q, w, side=0.16, t=0.012, floor_up=0.0):
    """Open trough from p to q: a floor of the width w and two sides."""
    P, Q = vec(p), vec(q)
    d = (Q - P) / (((Q - P) ** 2).sum() ** 0.5)
    across = vec((d[2], 0, -d[0]))
    across = across / ((across ** 2).sum() ** 0.5)
    up = vec((d[1] * across[2] - d[2] * across[1], d[2] * across[0] - d[0] * across[2], d[0] * across[1] - d[1] * across[0]))
    up = up if up[1] > 0 else -up
    h.bar(mat, P, Q, w, t, up=up)
    for s in (-1, 1):
        o = across * s * (w / 2 - t / 2) + up * (side / 2)
        h.bar(mat, P + o, Q + o, t, side, up=up)
        o2 = across * s * (w / 2) + up * side
        h.bar(mat, P + o2, Q + o2, 0.03, 0.02, up=up)
    return d, up


def feed_pump(h, x, z, cable):
    """Centrifugal pump with its motor, the axis along X, the outlet upwards. x: middle of the volute."""
    y = DECK + 0.36
    h.box(GREY, (x + 0.33, DECK + 0.05, z), (0.92, 0.1, 0.3), 0.008)
    for dx in (-0.06, 0.72):
        for s in (-1, 1):
            h.nut(STEEL, (x + dx, DECK + 0.1, z + s * 0.12), Y, 0.013, 0.012)
    vol = [(z + math.cos(math.radians(a)) * r, y + math.sin(math.radians(a)) * r) for a, r in ((180, 0.15), (215, 0.156), (250, 0.162), (285, 0.168), (320, 0.174), (355, 0.18), (30, 0.18), (60, 0.176))]
    h.cast(BLUE, vol + [(z - 0.04, y + 0.2), (z - 0.15, y + 0.2)], x - 0.055, x + 0.055, 'x', 0.012, 1, 0.014)
    h.lathe(BLUE, (x, y, z), NX, [(0.13, 0.05), (0.13, 0.07), (0.075, 0.08), (0.075, 0.13)], 14, caps=False)
    h.bolts(STEEL, (x - 0.07, y, z), NX, 0.112, 6, 0.012, 0.01)
    h.lathe(BLUE, (x, y, z), X, [(0.12, 0.05), (0.11, 0.075), (0.065, 0.085), (0.065, 0.22)], 14, caps='end')
    h.bar(BLUE, (x + 0.15, DECK + 0.1, z), (x + 0.15, y - 0.04, z), 0.1, 0.045)
    h.disc(STEEL, (x + 0.22, y, z), X, 0.02, 0, 0.06, 10)
    h.disc(YEL, (x + 0.235, y, z), X, 0.07, 0, 0.055, 12, 0.006)  # guard of the coupling
    h.small_motor(BLUE, (x + 0.3, y, z), X, 0.14, 0.46, box=1, foot=0.26, cable=cable)
    # suction out of the compartment below the deck
    h.joint(GREY, (x - 0.15, y, z), NX, 0.065, 0.115, 0.018, 4, 14, hub=0, plain=True)
    h.tube(LINE, [(x - 0.16, y, z), (x - 0.34, y, z), (x - 0.34, DECK - 0.02, z)], 0.062, 12, 0.11, 3)
    h.lathe(GREY, (x - 0.34, DECK, z), Y, [(0.11, 0), (0.11, 0.016), (0.066, 0.02)], 14, caps='start')
    return (x, y + 0.2, z - 0.095)


def cone(h, x, r, length, barrel, side):
    """One hydrocyclone with its tip at the height TIP: nozzle, cone, barrel with the inlet from behind, pipe out at the top."""
    y0, y1, y2 = TIP + 0.035, TIP + 0.035 + length, TIP + 0.035 + length + barrel
    c = (x, 0, ROW)
    small = r < 0.08
    n = 12 if small else 20
    h.lathe(RUB, c, Y, [(r * 0.24, TIP), (r * 0.34, TIP), (r * 0.36, y0 + 0.01), (r * 0.3, y0 + 0.02)], n, caps='start')
    h.lathe(WHITE if small else BLUE, c, Y, [(r * 0.33, y0 + 0.015), (r * 0.98, y1), (r * 1.0, y1 + 0.005), (r * 1.0, y2 - 0.01), (r * 0.94, y2)], n, caps='end')
    h.lathe(STEEL, c, Y, [(r * 1.02, y1 - 0.004), (r * 1.13, y1 + 0.002), (r * 1.13, y1 + 0.022), (r * 1.02, y1 + 0.028)], n, caps=False)
    if not small:
        for k in range(4):
            a = PI / 4 + PI / 2 * k
            h.nut(STEEL, (x + r * 1.13 * math.cos(a), y1 + 0.012, ROW + r * 1.13 * math.sin(a)), Y, 0.011, 0.03)
    # inlet: along the wall, not towards the middle: that makes the mud spin
    yi, ri = y2 - barrel * 0.45, r * (0.36 if small else 0.34)
    h.rod(BLUE, (x + side * (r - ri), yi, ROW), (x + side * (r - ri), yi, ROW + 0.24), ri, 8, caps=False)
    if not small:
        h.nut(RED, (x + side * (r - ri), yi + ri + 0.035, ROW + 0.17), Y, 0.024, 0.05)
    # what is clean leaves upwards and bends back to the collecting pipe
    ro = r * 0.42
    top = y2 + (0.09 if small else 0.14)
    h.tube(LINE, [(x, y2 - 0.005, ROW), (x, top, ROW), (x, top, ROW + 0.24)], ro, 8, ro * 2.2, 3)
    return yi, top


def hydrocyclones(out):
    h = Hero('hydrocyclones', 'Desander and desilter', floor=DECK)
    h.occ = [((-2.5, 0.3, 12.5), (8.5, DECK - 0.005, 15.5))]
    xa, xb, za, zb, top = 3.32, 5.36, 14.70, 15.34, DECK + 2.72
    with h.on(tag='frame'):
        for x in (xa, xb):
            for z in (za, zb):
                h.box(GREY, (x, (DECK + top) / 2, z), (0.07, top - DECK, 0.07), 0.006)
                h.box(GREY, (x, DECK + 0.008, z), (0.16, 0.016, 0.16))
                for s in (-1, 1):
                    h.nut(STEEL, (x + s * 0.055, DECK + 0.016, z + 0.055), Y, 0.012, 0.012)
            h.bar(GREY, (x, top - 0.035, za), (x, top - 0.035, zb), 0.06, 0.07)
            h.bar(GREY, (x, DECK + 1.08, za), (x, DECK + 1.08, zb), 0.05, 0.06)
            h.bar(GREY, (x, DECK + 1.1, zb), (x, DECK + 0.35, za), 0.04, 0.04)
        for z in (za, zb):
            h.bar(GREY, (xa, top - 0.035, z), (xb, top - 0.035, z), 0.06, 0.07)
        h.bar(GREY, (xa, DECK + 1.08, za), (xb, DECK + 1.08, za), 0.05, 0.06)
        h.bar(GREY, (xa, DECK + 1.08, zb), (xb, DECK + 1.08, zb), 0.05, 0.06)
        h.bar(GREY, (xa, DECK + 1.79, zb), (xb, DECK + 1.79, zb), 0.05, 0.05)
        for x in (xa + 0.3, xb - 0.3):
            h.eye(YEL, (x, top + 0.03, (za + zb) / 2 + 0.3), X, 0.05, 0.02)

    # --- trough below all tips; it falls a little to the east, where the chute leads over the rail
    ya, yb, half = DECK + 1.25, DECK + 1.17, 0.2
    with h.on(tag='trough'):
        x0, x1 = xa + 0.05, xb - 0.05
        for (z0, dz0, z1, dz1) in ((ROW - half, 0.15, ROW - 0.07, 0.0), (ROW - 0.07, 0.0, ROW + 0.07, 0.0), (ROW + 0.07, 0.0, ROW + half, 0.15)):
            a = [(x0, ya + dz0, z0), (x1, yb + dz0, z0), (x1, yb + dz1, z1), (x0, ya + dz1, z1)]
            h.skin(GREY, [a, [(x, y - 0.012, z) for x, y, z in a]])
        for z in (ROW - half, ROW + half):  # rims; the one behind is open at the chute
            h.bar(GREY, (x0, ya + 0.15, z), (x1 if z < ROW else 4.93, (yb if z < ROW else yb + 0.017) + 0.15, z), 0.03, 0.03)
        h.box(GREY, (x0, ya + 0.075, ROW), (0.012, 0.17, half * 2))
        h.box(GREY, (x1, yb + 0.075, ROW), (0.012, 0.17, half * 2))
    with h.on(tag='chute'):
        start, end = (5.12, yb + 0.03, ROW + 0.16), (5.32, 1.78, 17.22)
        open_chute(h, GREY, start, end, 0.36, 0.15)
        for x in (4.98, 5.44):  # two legs beside the ways on the ground
            h.rod(GREY, (x + 0.06, 0, 16.62), (x + 0.06, 2.42, 16.62), 0.028, 8)
            h.box(GREY, (x + 0.06, 0.01, 16.62), (0.18, 0.02, 0.18))
        h.bar(GREY, (5.0, 2.3, 16.62), (5.54, 2.3, 16.62), 0.045, 0.05)

    # --- desander
    with h.on(tag='desander'):
        for x, s in zip(LARGE, (-1, 1)):
            yi, yo = cone(h, x, 0.125, 0.6, 0.24, s)
        h.rod(BLUE, (3.42, yi, ROW + 0.27), (4.16, yi, ROW + 0.27), 0.075, 14)
        for x in (3.42, 4.16):
            h.disc(BLUE, (x, yi, ROW + 0.27), X, 0.1, -0.012, 0.012, 14)
        h.rod(LINE, (3.44, yo, ROW + 0.27), (4.12, yo, ROW + 0.27), 0.085, 14)
        h.disc(LINE, (4.12, yo, ROW + 0.27), X, 0.11, -0.012, 0.012, 14)
        h.tube(LINE, [(3.46, yo, ROW + 0.27), (3.2, yo, ROW + 0.27), (3.2, DECK - 0.02, ROW + 0.27)], 0.085, 14, 0.16, 3)
        h.lathe(GREY, (3.2, DECK, ROW + 0.27), Y, [(0.15, 0), (0.15, 0.016), (0.09, 0.02)], 14, caps='start')
        with h.on(tag='pumps'):
            px, py, pz = feed_pump(h, 3.72, 15.05, [(4.4, DECK + 0.4, 14.86), (4.42, DECK + 0.05, 14.84)])
            h.joint(GREY, (px, py + 0.012, pz), Y, 0.055, 0.1, 0.016, 4, 12, hub=0, plain=True)
            h.tube(BLUE, [(px, py + 0.02, pz), (px, DECK + 0.9, pz), (px, DECK + 0.98, ROW + 0.27), (px, yi, ROW + 0.27)], 0.055, 12, 0.09, 3)
    # --- desilter
    with h.on(tag='desilter'):
        for k, x in enumerate(SMALL):
            zi, zo = cone(h, x, 0.056, 0.42, 0.13, -1)
        h.rod(BLUE, (4.26, zi, ROW + 0.27), (5.27, zi, ROW + 0.27), 0.055, 12)
        for x in (4.26, 5.27):
            h.disc(BLUE, (x, zi, ROW + 0.27), X, 0.08, -0.01, 0.01, 12)
        h.rod(LINE, (4.28, zo + 0.07, ROW + 0.27), (5.24, zo + 0.07, ROW + 0.27), 0.065, 12)
        h.disc(LINE, (4.28, zo + 0.07, ROW + 0.27), X, 0.09, -0.01, 0.01, 12)
        h.tube(LINE, [(5.22, zo + 0.07, ROW + 0.27), (5.48, zo + 0.07, ROW + 0.27), (5.48, DECK - 0.02, ROW + 0.27)], 0.065, 12, 0.13, 3)
        h.lathe(GREY, (5.48, DECK, ROW + 0.27), Y, [(0.13, 0), (0.13, 0.016), (0.07, 0.02)], 14, caps='start')
        with h.on(tag='pumps'):
            px, py, pz = feed_pump(h, 4.86, 15.05, [(5.5, DECK + 0.4, 14.86), (5.52, DECK + 0.05, 14.84)])
            h.joint(GREY, (px, py + 0.012, pz), Y, 0.05, 0.095, 0.016, 4, 12, hub=0, plain=True)
            h.tube(BLUE, [(px, py + 0.02, pz), (px, DECK + 0.9, pz), (px, DECK + 0.98, ROW + 0.27), (px, zi, ROW + 0.27)], 0.05, 12, 0.09, 3)
    # --- collars around the tips: they set the opening, all of one bank together
    for n, xs, r in ((1, LARGE, 0.125), (2, SMALL, 0.056)):
        with h.on(tag='apex'), h.move(f'apex{n}', 'slide', (xs[0], TIP + 0.03, ROW), Y, [-0.02, 0.012]):
            for x in xs:
                h.lathe(RED, (x, TIP + 0.03, ROW), Y, [(r * 0.38, -0.014), (r * 0.56, -0.014), (r * 0.56, 0.014), (r * 0.38, 0.014)], 12 if r > 0.1 else 8, caps=False)
            zb, xr = ROW - r * 0.58, LEVER[n - 1] + (0.05 if n == 1 else -0.05)
            h.bar(STEEL, (xs[0] - r * 0.9, TIP + 0.03, zb), (xs[-1] + r * 0.9, TIP + 0.03, zb), 0.012, 0.014)
            h.bar(STEEL, (xr, TIP + 0.03, zb), (xr, TIP + 0.03, 14.735), 0.012, 0.014)  # over the rim of the trough to the lever
            h.bar(STEEL, (xr, TIP + 0.036, 14.735), (xr, DECK + 1.14, 14.735), 0.012, 0.008, up=Z)
        P = (LEVER[n - 1], DECK + 1.10, 14.655)
        with h.on(tag='lever'):
            h.box(GREY, (P[0], P[1], 14.675), (0.07, 0.09, 0.02), 0.004)
            h.disc(STEEL, (P[0] - 0.03, P[1], P[2]), X, 0.011, 0, 0.06, 8)
            for k in (-1, 0, 1):  # three places: narrow, middle, wide
                a = 0.38 * k
                h.bar(WHITE, (P[0] + 0.036, P[1] + 0.052 * math.cos(a), P[2] + 0.052 * math.sin(a)), (P[0] + 0.036, P[1] + 0.07 * math.cos(a), P[2] + 0.07 * math.sin(a)), 0.003, 0.004, up=X)
            h.box(GREY, (P[0] + 0.033, P[1] + 0.03, P[2]), (0.004, 0.1, 0.09), 0.002)
            with h.move(f'lever{n}', 'lever', P, X, [-0.38, 0.38]):
                h.disc(STEEL, (P[0] - 0.012, P[1], P[2]), X, 0.02, 0, 0.024, 10)
                h.rod(STEEL, P, (P[0], P[1] + 0.15, P[2]), 0.0085, 8)
                h.lathe(RED, (P[0], P[1] + 0.14, P[2]), Y, [(0.011, 0), (0.0175, 0.008), (0.016, 0.05), (0.018, 0.09), (0.011, 0.104)], 12, caps='end')
    # --- two gauges on the feed pipes; the panel in front has them once more
    for n, x, y, r in ((1, 4.09, yi, 0.075), (2, 4.215, zi, 0.055)):
        h.gauge(f'gauge{n}', (x if n == 1 else 5.3, y + r * 0.95, ROW + 0.27) if n == 1 else (4.33, y - r * 0.95, ROW + 0.27), NZ, 0.05, 0.04, stem_dir=Y if n == 1 else NY, dial=WHITE)
    h.anchors.update({'desander': [3.8, TIP + 0.95, ROW - 0.1], 'desander_tips': [3.8, TIP - 0.05, ROW - 0.12], 'desilter': [4.76, TIP + 0.72, ROW - 0.08],
                      'desilter_tips': [4.76, TIP - 0.05, ROW - 0.1], 'pump1': [3.95, DECK + 0.6, 14.95], 'pump2': [5.05, DECK + 0.6, 14.95], 'return': [3.2, DECK + 1.5, ROW + 0.27]})
    h.view = {'az': PI + 0.35, 'el': 0.22, 'dist': 3.6, 'target': [4.35, DECK + 1.55, ROW]}
    h.extra = {'flow': {'tips': [[[x, TIP, ROW] for x in LARGE], [[x, TIP, ROW] for x in SMALL]], 'radius': [0.03, 0.0135], 'trough': [[xa + 0.1, ya + 0.02, ROW], [5.12, yb + 0.03, ROW]],
                        'chute': [list(start), list(end)], 'fall': [5.33, 1.32, 17.32]}}
    return h.finish(out, refine=0.02)


def centrifuge(out):
    h = Hero('centrifuge', 'Decanting centrifuge', floor=DECK)
    h.occ = [((-26.0, 0.3, 12.5), (-15.0, DECK - 0.005, 15.5))]
    c = (0, AXIS_Y, AXIS_Z)
    base = AXIS_Y - 0.44
    with h.on(tag='stand'):
        for z in (AXIS_Z - 0.4, AXIS_Z + 0.4):
            h.ibeam(GREY, (X0 - 0.2, base - 0.08, z), (X1 + 0.72, base - 0.08, z), 0.16, 0.1, 0.012)
            for x in (X0 - 0.05, X1 + 0.55):
                h.box(GREY, (x, (DECK + base - 0.16) / 2, z), (0.09, base - 0.16 - DECK, 0.09), 0.006)
                h.box(GREY, (x, DECK + 0.01, z), (0.2, 0.02, 0.2))
                for i in (-1, 1):
                    h.nut(STEEL, (x + i * 0.07, DECK + 0.02, z + 0.07), Y, 0.014, 0.013)
            h.bar(GREY, (X0 - 0.05, DECK + 0.3, z), (X1 + 0.55, base - 0.2, z), 0.045, 0.045)
        for x in (X0 - 0.15, X0 + 0.62, X1 + 0.1, X1 + 0.66):
            h.bar(GREY, (x, base - 0.08, AXIS_Z - 0.4), (x, base - 0.08, AXIS_Z + 0.4), 0.08, 0.1)
        for x in (X0 + 0.02, X1 + 0.5):  # rubber feet between stand and machine
            for z in (AXIS_Z - 0.4, AXIS_Z + 0.4):
                h.disc(RUB, (x, base, z), Y, 0.055, 0, 0.04, 12)

    # --- base frame and casing: the lower half a box with a round bottom, the upper half a cover with hinges
    R, b0 = 0.31, base + 0.04
    with h.on(tag='casing'):
        h.box(BLUE, ((X0 + X1) / 2 + 0.28, b0 + 0.05, AXIS_Z), (X1 - X0 + 0.92, 0.1, 0.94), 0.012)
        half = [(-R - 0.07, 0.0), (-R - 0.07, -0.03), (-R, -0.03)] + [(-R * math.cos(t), -R * math.sin(t)) for t in (0.35, 0.75, 1.15, PI - 1.15, PI - 0.75, PI - 0.35)] + [(R, -0.03), (R + 0.07, -0.03), (R + 0.07, 0.0)]
        h.cast(BLUE, [(AXIS_Z + z, AXIS_Y + y) for z, y in half], X0, X1, 'x', 0, 1, 0.006)
        cover = [(-R - 0.07, 0.004), (-R - 0.07, 0.034), (-R, 0.034)] + [(-R * math.cos(t), 0.034 + R * math.sin(t)) for t in [PI * k / 14 for k in range(1, 14)]] + [(R, 0.034), (R + 0.07, 0.034), (R + 0.07, 0.004)]
        h.cast(WHITE, [(AXIS_Z + z, AXIS_Y + y) for z, y in cover], X0, X1, 'x', 0, 1, 0.01, smooth=40)
        for x in (X0 + 0.25, (X0 + X1) / 2, X1 - 0.25):
            for z, m in ((AXIS_Z - R - 0.045, STEEL), (AXIS_Z + R + 0.045, STEEL)):
                h.nut(m, (x, AXIS_Y + 0.034, z), Y, 0.017, 0.03, stud=0.03)
            h.lathe(WHITE, (x, AXIS_Y + 0.03, AXIS_Z), X, [(R + 0.004, -0.02), (R + 0.018, -0.014), (R + 0.018, 0.014), (R + 0.004, 0.02)], 28, caps=False, phase=0.0) if x == (X0 + X1) / 2 else None
        for x in (X0 + 0.5, X1 - 0.5):
            h.ringbar(STEEL, (x, AXIS_Y + R + 0.035, AXIS_Z), X, 0.05, 0.009, 6, 5, 0, PI, start=Z)
        for x, s in ((X0, -1), (X1, 1)):  # main bearings
            h.cast(BLUE, [(AXIS_Z - 0.24, b0 + 0.1), (AXIS_Z + 0.24, b0 + 0.1), (AXIS_Z + 0.15, AXIS_Y + 0.05), (AXIS_Z + 0.09, AXIS_Y + 0.15), (AXIS_Z - 0.09, AXIS_Y + 0.15), (AXIS_Z - 0.15, AXIS_Y + 0.05)],
                   x + (0.05 if s > 0 else -0.21), x + (0.21 if s > 0 else -0.05), 'x', 0.02, 1, 0.008)
            h.nut(STEEL, (x + s * 0.13, AXIS_Y + 0.15, AXIS_Z), Y, 0.012, 0.03)
    # --- what turns: the shaft with the belt pulley at one end, the gear box that turns with the bowl at the other
    with h.on(tag='drive'), h.move('bowl', 'spin', (X1 + 0.3, AXIS_Y, AXIS_Z), X):
        with h.at((0, AXIS_Y, AXIS_Z)):
            h.disc(STEEL, (X1, 0, 0), X, 0.05, 0.0, 0.26, 12)
            h.lathe(GREY, (X1 + 0.26, 0, 0), X, [(0.05, 0), (0.17, 0.0), (0.17, 0.016), (0.155, 0.024), (0.17, 0.032), (0.155, 0.04), (0.17, 0.048), (0.17, 0.062), (0.05, 0.062)], 24, caps='end')
            h.lathe(RED, (X1 + 0.33, 0, 0), X, [(0.06, 0), (0.15, 0.01), (0.155, 0.03), (0.155, 0.2), (0.14, 0.23), (0.05, 0.24), (0.035, 0.24), (0.035, 0.31)], 22, caps='end')
            h.bolts(STEEL, (X1 + 0.56, 0, 0), X, 0.115, 6, 0.013, 0.014)
            h.bar(WHITE, (X1 + 0.36, 0.156, 0), (X1 + 0.53, 0.156, 0), 0.03, 0.004)  # a stroke shows that it turns
            h.disc(STEEL, (X0, 0, 0), NX, 0.05, 0.0, 0.3, 12)
    # --- guard over drive and gear box: a frame with bars, so that the turning part can be seen
    gx0, gx1, gr = X1 + 0.235, X1 + 0.7, 0.235
    with h.on(tag='guard'):
        for x in (gx0, gx1):
            h.ringbar(YEL, (x, AXIS_Y, AXIS_Z), X, gr, 0.01, 22, 5)
        for k in range(16):
            t = 2 * PI * k / 16
            y, z = AXIS_Y + gr * math.sin(t), AXIS_Z + gr * math.cos(t)
            h.rod(YEL, (gx0, y, z), (gx1, y, z), 0.006, 5, caps=False)
        for k in range(4):
            t = PI * k / 4
            h.rod(YEL, (gx1, AXIS_Y + gr * math.sin(t), AXIS_Z + gr * math.cos(t)), (gx1, AXIS_Y - gr * math.sin(t), AXIS_Z - gr * math.cos(t)), 0.006, 5, caps=False)
        for s in (-1, 1):
            h.bar(YEL, (gx1, b0 + 0.09, AXIS_Z + s * 0.17), (gx1, AXIS_Y - 0.17, AXIS_Z + s * 0.17), 0.03, 0.02)
    # --- main motor behind the machine, belts under their own guard
    mz, my = AXIS_Z + 0.33, AXIS_Y - 0.12
    with h.on(tag='motor'):
        h.motor(BLUE, (X1 + 0.16, AXIS_Y + 0.62, AXIS_Z), NX, 0.17, 0.62, ribs=14, seg=16, box=-1, foot_drop=0.2, sleek=True, cowl=GREY, gland_pts=[[(X1 - 0.2, AXIS_Y + 0.62, AXIS_Z - 0.3), (X1 - 0.2, DECK + 0.6, AXIS_Z - 0.44), (X1 - 0.2, DECK + 0.02, AXIS_Z - 0.44)], None])
        h.box(BLUE, (X1 - 0.16, AXIS_Y + 0.395, AXIS_Z), (0.5, 0.05, 0.44), 0.006)  # motor plate on the cover frame
        for x in (X1 - 0.36, X1 + 0.04):
            for s in (-1, 1):
                h.bar(BLUE, (x, b0 + 0.1, AXIS_Z + s * 0.43), (x, AXIS_Y + 0.37, AXIS_Z + s * 0.2), 0.05, 0.05)
        belt = [(AXIS_Z - 0.2, AXIS_Y - 0.02), (AXIS_Z - 0.13, AXIS_Y - 0.17), (AXIS_Z + 0.13, AXIS_Y - 0.17), (AXIS_Z + 0.2, AXIS_Y - 0.02), (AXIS_Z + 0.13, AXIS_Y + 0.66), (AXIS_Z + 0.07, AXIS_Y + 0.74), (AXIS_Z - 0.07, AXIS_Y + 0.74), (AXIS_Z - 0.13, AXIS_Y + 0.66)]
        h.cast(YEL, belt, X1 + 0.175, X1 + 0.232, 'x', 0.03, 2, 0.006)
    # --- feed: pump on the deck, pipe with its valve, tube into the bowl at the solids end
    with h.on(tag='feed'):
        fy, fz = AXIS_Y, AXIS_Z
        h.tube(LINE, [(FEED_X, DECK - 0.02, fz), (FEED_X, fy, fz), (X0 - 0.2, fy, fz)], 0.04, 12, 0.12, 3)
        h.lathe(GREY, (FEED_X, DECK, fz), Y, [(0.1, 0), (0.1, 0.016), (0.045, 0.02)], 12, caps='start')
        vy = DECK + 1.12
        h.joint(GREY, (FEED_X, vy - 0.075, fz), Y, 0.04, 0.075, 0.014, 4, 12, hub=0, plain=True)
        h.joint(GREY, (FEED_X, vy + 0.075, fz), Y, 0.04, 0.075, 0.014, 4, 12, hub=0, plain=True)
        h.lathe(STEEL, (FEED_X, vy, fz), Y, [(0.045, -0.07), (0.062, -0.03), (0.062, 0.03), (0.045, 0.07)], 14, caps=False)
        h.disc(STEEL, (FEED_X, vy, fz), NZ, 0.02, 0.04, 0.1, 10)
        with h.move('feed_valve', 'lever', (FEED_X, vy, fz - 0.1), NZ, [0.0, round(PI / 2, 4)]):
            h.disc(STEEL, (FEED_X, vy, fz - 0.1), NZ, 0.026, -0.008, 0.02, 10)
            h.bar(STEEL, (FEED_X, vy, fz - 0.112), (FEED_X - 0.18, vy, fz - 0.112), 0.024, 0.008, up=Z)
            h.rod(RED, (FEED_X - 0.07, vy, fz - 0.112), (FEED_X - 0.24, vy, fz - 0.112), 0.014, 8)
    # --- what is clean runs back below the bowl
    with h.on(tag='return'):
        rx = X1 - 0.3
        h.box(BLUE, (rx, base - 0.02, AXIS_Z), (0.34, 0.16, 0.4), 0.01)
        h.tube(LINE, [(rx, base - 0.08, AXIS_Z), (rx, DECK - 0.02, AXIS_Z)], 0.085, 14)
        h.lathe(GREY, (rx, DECK, AXIS_Z), Y, [(0.15, 0), (0.15, 0.016), (0.09, 0.02)], 14, caps='start')
    # --- solids: hopper below the narrow end, chute over the mud gun line and through the opening of the rail to the bin
    with h.on(tag='chute'):
        hop = [[(CHUTE_X - 0.24, base + 0.06, AXIS_Z - 0.26), (CHUTE_X + 0.24, base + 0.06, AXIS_Z - 0.26), (CHUTE_X + 0.24, base + 0.06, AXIS_Z + 0.26), (CHUTE_X - 0.24, base + 0.06, AXIS_Z + 0.26)],
               [(CHUTE_X - 0.18, base - 0.2, AXIS_Z - 0.06), (CHUTE_X + 0.18, base - 0.2, AXIS_Z - 0.06), (CHUTE_X + 0.18, base - 0.2, AXIS_Z + 0.3), (CHUTE_X - 0.18, base - 0.2, AXIS_Z + 0.3)]]
        h.skin(BLUE, hop, caps=False)
        start, bend, end = (CHUTE_X, base - 0.28, AXIS_Z - 0.02), (CHUTE_X, DECK + 0.42, 15.78), (CHUTE_X, 1.72, 16.75)
        open_chute(h, GREY, start, bend, 0.42, 0.2)
        open_chute(h, GREY, bend, end, 0.42, 0.2)
        h.box(GREY, (CHUTE_X, base - 0.2, AXIS_Z - 0.05), (0.42, 0.2, 0.012))
        for s in (-1, 1):
            h.rod(GREY, (CHUTE_X + s * 0.26, 0, 16.12), (CHUTE_X + s * 0.26, 2.72, 16.12), 0.028, 8)
            h.box(GREY, (CHUTE_X + s * 0.26, 0.01, 16.12), (0.18, 0.02, 0.18))
        h.bar(GREY, (CHUTE_X - 0.26, 2.6, 16.12), (CHUTE_X + 0.26, 2.6, 16.12), 0.045, 0.05)
    h.anchors.update({'bowl': [(X0 + X1) / 2, AXIS_Y + 0.4, AXIS_Z], 'feed': [FEED_X, DECK + 1.3, AXIS_Z - 0.12], 'cake': [CHUTE_X, base - 0.1, AXIS_Z + 0.5], 'return': [rx, DECK + 0.6, AXIS_Z], 'gear': [X1 + 0.45, AXIS_Y + 0.3, AXIS_Z],
                      'bin': [CHUTE_X, 1.5, 17.1]})
    h.view = {'az': PI + 0.4, 'el': 0.24, 'dist': 4.6, 'target': [(X0 + X1) / 2 + 0.1, DECK + 1.25, AXIS_Z]}
    h.extra = {'flow': {'chute': [list(start), list(bend), list(end)], 'hopper': [CHUTE_X, base - 0.1, AXIS_Z + 0.1], 'fall': [CHUTE_X, 1.36, 16.98]}}
    return h.finish(out, refine=0.02)


BUILD = {'hydrocyclones': hydrocyclones, 'centrifuge': centrifuge}

if __name__ == '__main__':
    for name, fn in BUILD.items():
        if not ONLY or name in ONLY:
            fn(OUT)
