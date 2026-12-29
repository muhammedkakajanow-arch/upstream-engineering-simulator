"""Christmas tree and production manifold of the platform (ROADMAP 1h.7i). Counted like the platform (build_platform.py).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_m.py [output_dir] [model ...]   # default public/assets3d/equipment

Output: .glb and .json (schema use.equipment/1, equip_info.py) for
    well_tree      the first well, at all six places; the trees on the other side of the well bay are turned round. Replaces
                   one xmas_tree of platform_kit.glb each (kit_tree_1 .. _6, src/scene/offshore/platform.js)
    well_manifold  the twelve valves between the flow lines and the two headers; replaces those valve_esd of the kit
                   (kit_manifold). Pipes and headers stay in platform_main.glb.
The panel of the wells is a model of its own (build_controls.py, well_panel).

ENGINEERING STATUS: ILLUSTRATIVE (Class C). Generic valves with the right working principle; no dimension is a specification,
no manufacturer's product is reproduced, no third-party geometry is used.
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

RED, GREY, DARK, WHITE, YEL, GREEN, BLUE = 'Paint_Red', 'Paint_Grey', 'Paint_Dark', 'Paint_White', 'Paint_Yellow', 'Paint_Green', 'Paint_Blue'
STEEL, RUB, OIL = 'Steel_Bare', 'Rubber', 'Line_Oil'

# --- shared with build_platform.py: the first well, and the way of its flow line to the manifold
AT = (-15.0, 0.0, 1.7)
WING_Y, END = 1.50, 1.25  # height of the wing; where the flow line of the platform begins, from the axis of the well
LOW, UP, TEE = 1.30, 1.95, -5.0  # the two ways of a branch at the manifold, and where they part
MAIN_X, TEST_X = -3.4, -1.9  # headers
VALVE_MAIN, VALVE_TEST = -4.2, -2.75
ROWS = [s * (0.9 + 1.35 * i) for i in range(3) for s in (1, -1)]  # z of the branches, first well first


def bonnet(h, c, d, r=0.115, n=8):
    """Round cover where the stem of a gate valve leaves the block. c: on the face of the block, d: away from it."""
    p = vec(c)
    h.disc(RED, c, d, r, 0.0, 0.045, 20, 0.006)
    h.bolts(STEEL, tuple(p + vec(d) * 0.045), d, r * 0.80, n, 0.013, 0.020)
    h.lathe(RED, tuple(p + vec(d) * 0.045), d, [(r * 0.55, 0), (r * 0.50, 0.05), (r * 0.34, 0.06), (r * 0.34, 0.085)], 14, caps='end')


def by_hand(h, c, d, reach, R):
    """Gate valve with a handwheel. c: on the face of the block."""
    bonnet(h, c, d, 0.105)
    p = vec(c) + vec(d) * reach
    h.rod(STEEL, tuple(vec(c) + vec(d) * 0.12), tuple(p), 0.018, 8)
    h.handwheel(YEL, tuple(p), d, R, 20, 6, 4)


def by_oil(h, name, c, d, face, tube_to):
    """Gate valve that oil holds open against a spring. A red mark beside a white scale shows where it stands (move `name`)."""
    p, d, face = vec(c), vec(d), vec(face)
    at = lambda q: tuple(p + d * q)  # noqa: E731
    bonnet(h, c, tuple(d), 0.115)
    for s in (-1, 1):  # frame between the cover and the can with the spring
        o = vec((d[1] * face[2] - d[2] * face[1], d[2] * face[0] - d[0] * face[2], d[0] * face[1] - d[1] * face[0])) * s * 0.055
        h.bar(GREY, tuple(p + o + d * 0.045), tuple(p + o + d * 0.24), 0.026, 0.016, up=tuple(face))
    h.rod(STEEL, at(0.10), at(0.25), 0.014, 8)
    h.lathe(GREY, at(0.23), tuple(d), [(0.07, 0.0), (0.118, 0.008), (0.118, 0.040), (0.102, 0.046), (0.102, 0.330), (0.118, 0.336), (0.118, 0.365), (0.080, 0.395), (0.030, 0.405)], 22, caps='end', smooth=40)
    h.bolts(STEEL, at(0.23 + 0.365), tuple(d), 0.106, 8, 0.008, 0.012)
    q = p + face * 0.106
    h.bar(WHITE, tuple(q + d * 0.30), tuple(q + d * 0.53), 0.044, 0.004, up=tuple(face))
    for k in range(6):
        w = q + d * (0.345 + 0.028 * k) + face * 0.0025
        side = vec((d[1] * face[2] - d[2] * face[1], d[2] * face[0] - d[0] * face[2], d[0] * face[1] - d[1] * face[0]))
        h.bar(RUB, tuple(w + side * 0.004), tuple(w + side * (0.020 if k in (0, 5) else 0.014)), 0.004, 0.0015, up=tuple(face))
    with h.move(name, 'slide', tuple(q + d * 0.345), tuple(d), [0.0, 0.14]):  # shut .. open
        h.bar(RED, tuple(q + d * 0.345 - side * 0.018 + face * 0.007), tuple(q + d * 0.345 + side * 0.002 + face * 0.007), 0.024, 0.010, up=tuple(face))
    e = p + d * 0.60 + face * 0.0
    h.nut(STEEL, tuple(e + d * 0.030), tuple(d), 0.020, 0.024)
    h.tube(STEEL, [tuple(e + d * 0.05), tuple(e + d * 0.10), *tube_to], 0.0075, 6, 0.05, 3)


def well_tree(out):
    h = Hero('well_tree', 'Wellhead with its Christmas tree', floor=0.0)
    with h.at(AT):
        # --- wellhead: two spools on the pipes of the well
        with h.on(tag='head'):
            h.lathe(DARK, (0, 0, 0), Y, [(0.44, 0.0), (0.44, 0.03), (0.33, 0.04), (0.33, 0.10)], 26, caps='end')
            h.lathe(DARK, (0, 0, 0), Y, [(0.30, 0.03), (0.30, 0.20), (0.36, 0.23), (0.36, 0.29)], 24, caps=False, smooth=35)
            h.joint(DARK, (0, 0.335, 0), Y, 0.30, 0.46, 0.055, 14, 26, hub=0, plain=True)
            h.lathe(DARK, (0, 0, 0), Y, [(0.35, 0.38), (0.31, 0.42), (0.31, 0.58), (0.35, 0.62)], 24, caps=False, smooth=35)
            h.joint(DARK, (0, 0.665, 0), Y, 0.26, 0.42, 0.050, 12, 24, hub=0, plain=True)
            h.lathe(RED, (0, 0, 0), Y, [(0.30, 0.71), (0.24, 0.745), (0.24, 0.80)], 24, caps=False)
            for y, s in ((0.50, -1), (0.16, 1)):  # outlets between the pipes, shut off by small valves
                h.rod(DARK, (s * 0.29, y, 0), (s * 0.40, y, 0), 0.045, 12)
                h.box(DARK, (s * 0.455, y, 0), (0.11, 0.12, 0.12), 0.012)
                h.rod(STEEL, (s * 0.455, y, 0.06), (s * 0.455, y, 0.13), 0.010, 6)
                h.handwheel(YEL, (s * 0.455, y, 0.135), Z, 0.065, 14, 5, 3)
                h.blind(DARK, (s * 0.535, y, 0), (s, 0, 0), 0.04, 0.075, 0.018, 6, 12)
            for k in range(8):  # screws that hold the hanger of the tubing
                t = 2 * PI * k / 8 + 0.2
                d = (math.cos(t), 0, math.sin(t))
                h.nut(STEEL, (0.31 * d[0], 0.56, 0.31 * d[2]), d, 0.014, 0.05)
        # --- the block: valve for the hand below, the one that works with oil above it, the cross, and one on top
        with h.on(tag='block'):
            h.cast(RED, [(-0.23, -0.23), (0.23, -0.23), (0.23, 0.23), (-0.23, 0.23)], 0.80, 1.72, 'y', r=0.035, seg=2, b=0.012)
            h.joint(RED, (0, 1.755, 0), Y, 0.10, 0.19, 0.032, 8, 18, hub=0, plain=True)
            h.cast(RED, [(-0.185, -0.185), (0.185, -0.185), (0.185, 0.185), (-0.185, 0.185)], 1.79, 2.13, 'y', r=0.03, seg=2, b=0.012)
            h.joint(RED, (0, 2.165, 0), Y, 0.09, 0.17, 0.030, 8, 18, hub=0, plain=True)
            h.lathe(DARK, (0, 2.20, 0), Y, [(0.12, 0), (0.12, 0.10), (0.145, 0.105), (0.145, 0.15), (0.05, 0.19), (0.028, 0.20), (0.028, 0.26)], 18, caps='end', smooth=40)
            by_hand(h, (0.23, 0.94, 0), X, 0.36, 0.15)
            by_hand(h, (0.185, 1.96, 0), X, 0.34, 0.14)
        BOX = (-0.50, 1.02, -0.30)
        with h.on(tag='oil'):
            by_oil(h, 'master', (-0.23, 1.20, 0), NX, Z, [(-0.93, 1.02, -0.02), (-0.93, 1.02, -0.30), (BOX[0] - 0.06, 1.02, -0.30)])
        # --- side towards the pumps of the kill line: valve and a closed flange
        with h.on(tag='kill'):
            h.box(RED, (0, WING_Y, -0.36), (0.24, 0.26, 0.24), 0.02, 2)
            by_hand(h, (0, WING_Y + 0.13, -0.36), Y, 0.28, 0.11)
            h.rod(RED, (0, WING_Y, -0.48), (0, WING_Y, -0.62), 0.072, 14)
            h.blind(RED, (0, WING_Y, -0.655), NZ, 0.07, 0.135, 0.028, 8, 16)
        # --- wing: valve, spool, choke, end of the tree
        with h.on(tag='wing'):
            h.box(RED, (0, WING_Y, 0.375), (0.27, 0.30, 0.27), 0.022, 2)
            by_oil(h, 'wing', (0, WING_Y + 0.15, 0.375), Y, NX, [(-0.10, 2.36, 0.375), (-0.36, 2.36, 0.30), (-0.50, 2.20, 0.0), (BOX[0], 1.20, -0.30), (BOX[0], BOX[1] + 0.13, BOX[2])])
            h.joint(RED, (0, WING_Y, 0.545), Z, 0.085, 0.155, 0.028, 8, 18, hub=0, plain=True)
            h.rod(RED, (0, WING_Y, 0.575), (0, WING_Y, 0.765), 0.095, 16)
            h.joint(RED, (0, WING_Y, 0.795), Z, 0.085, 0.155, 0.028, 8, 18, hub=0, plain=True)
        with h.on(tag='choke'):
            cz = 0.945
            h.lathe(RED, (0, WING_Y, cz), X, [(0.10, -0.17), (0.125, -0.15), (0.125, 0.15), (0.10, 0.17)], 20, smooth=40)
            h.rod(RED, (0, WING_Y, 0.825), (0, WING_Y, cz), 0.10, 16)
            h.rod(RED, (0, WING_Y, cz), (0, WING_Y, 1.075), 0.10, 16)
            h.disc(DARK, (-0.17, WING_Y, cz), NX, 0.10, 0.0, 0.03, 18, 0.005)
            h.bolts(STEEL, (-0.20, WING_Y, cz), NX, 0.080, 6, 0.010, 0.014)
            h.disc(RED, (0.17, WING_Y, cz), X, 0.115, 0.0, 0.035, 18, 0.005)
            h.bolts(STEEL, (0.205, WING_Y, cz), X, 0.092, 6, 0.011, 0.015)
            h.lathe(DARK, (0.205, WING_Y, cz), X, [(0.060, 0), (0.060, 0.03), (0.040, 0.04), (0.040, 0.05)], 16, caps='end')
            for s in (-1, 1):
                h.bar(DARK, (0.23, WING_Y + s * 0.052, cz), (0.395, WING_Y + s * 0.052, cz), 0.020, 0.012, up=Z)
            h.disc(DARK, (0.395, WING_Y, cz), X, 0.066, 0.0, 0.022, 16, 0.004)
            h.bar(WHITE, (0.262, WING_Y + 0.066, cz + 0.004), (0.386, WING_Y + 0.066, cz + 0.004), 0.030, 0.004, up=Y)  # scale of the choke
            for k in range(5):
                x = 0.276 + 0.024 * k
                h.bar(RUB, (x, WING_Y + 0.0685, cz + 0.004), (x, WING_Y + 0.0685, cz + 0.004 + (0.013 if k % 4 else 0.016)), 0.0035, 0.0015, up=Y)
        with h.move('choke_mark', 'slide', (0.276, WING_Y, cz), X, [0.0, 0.096]), h.on(tag='choke'):
            h.rod(STEEL, (0.24, WING_Y, cz), (0.31, WING_Y, cz), 0.015, 8)
            h.bar(RED, (0.276, WING_Y, cz - 0.004), (0.276, WING_Y + 0.074, cz - 0.004), 0.014, 0.014, up=Z)
        with h.move('choke', 'wheel', (0.445, WING_Y, cz), X, [0.0, round(3 * PI, 4)]), h.on(tag='choke'):
            h.rod(STEEL, (0.405, WING_Y, cz), (0.465, WING_Y, cz), 0.016, 8)
            h.handwheel(YEL, (0.460, WING_Y, cz), X, 0.155, 24, 7, 4, w=0.10)
            h.rod(YEL, (0.462, WING_Y + 0.155, cz), (0.525, WING_Y + 0.155, cz), 0.012, 8, 0.003)  # knob: one sees it go round
        with h.on(tag='line'):
            h.joint(RED, (0, WING_Y, 1.105), Z, 0.085, 0.155, 0.028, 8, 18, hub=0, plain=True)
            h.rod(RED, (0, WING_Y, 1.135), (0, WING_Y, END + 0.02), 0.088, 16)
        # --- what is measured: pressure on both sides of the choke, warmth, and two switches that watch the line
        h.gauge('before', (-0.23, 1.60, 0.15), NX, 0.075, 0.09, dial=WHITE, stem_dir=NX, up=Y)
        h.gauge('warm', (-0.095, WING_Y, 0.67), NX, 0.060, 0.09, dial=WHITE, stem_dir=NX, up=Y)
        h.gauge('after', (0.0, WING_Y + 0.088, 1.20), NX, 0.075, 0.10, dial=WHITE, stem_dir=Y, up=Y)
        with h.on(tag='pilots'):
            for z, m in ((1.155, RED), (1.245, BLUE)):  # below the line, one for high and one for low pressure
                h.rod(STEEL, (0, WING_Y - 0.085, z), (0, WING_Y - 0.14, z), 0.010, 6)
                h.lathe(STEEL, (0, WING_Y - 0.13, z), NY, [(0.020, 0), (0.028, 0.01), (0.028, 0.10), (0.018, 0.12)], 12, caps='end')
                h.disc(m, (0, WING_Y - 0.25, z), NY, 0.024, 0.0, 0.03, 10)
                h.tube(STEEL, [(-0.026, WING_Y - 0.19, z), (-0.10, WING_Y - 0.19, z), (-0.36, WING_Y - 0.30, z), (-0.40, 1.08, 0.10), (BOX[0] + 0.02 * (1 if m == RED else -1), 1.08, BOX[2] + 0.09)], 0.006, 5, 0.05, 2)
        # --- inhibitor: a thin pipe up from the deck, a shut-off cock, a check valve, into the spool before the choke
        with h.on(tag='inject'):
            ix, iz = 0.34, 0.68
            h.tube(STEEL, [(ix, 0.0, iz), (ix, 1.26, iz)], 0.012, 8)
            h.box(STEEL, (ix, 1.30, iz), (0.045, 0.075, 0.045), 0.005)
            h.bar(BLUE, (ix, 1.30, iz + 0.030), (ix, 1.385, iz + 0.034), 0.018, 0.005, up=Z)
            h.tube(STEEL, [(ix, 1.335, iz), (ix, WING_Y, iz), (0.24, WING_Y, iz)], 0.012, 8, 0.05, 3)
            h.lathe(STEEL, (0.10, WING_Y, iz), X, [(0.022, 0), (0.022, 0.02), (0.032, 0.03), (0.032, 0.10), (0.022, 0.11), (0.022, 0.14)], 12)
            h.disc(STEEL, (ix, 0.0, iz), Y, 0.05, 0.0, 0.012, 12)
            h.bar(GREY, (ix, 0.85, iz), (0.10, 0.85, 0.27), 0.020, 0.012)
        # --- box where the thin pipes from the panel part to the valves, and the one that goes down into the well
        with h.on(tag='box'):
            h.bar(GREY, (BOX[0], 0.0, BOX[2]), (BOX[0], BOX[1] - 0.10, BOX[2]), 0.05, 0.05)
            h.box(GREY, (BOX[0], 0.008, BOX[2]), (0.15, 0.016, 0.15))
            h.box(STEEL, BOX, (0.12, 0.24, 0.16), 0.008)
            h.box(GREY, (BOX[0], BOX[1], BOX[2] + 0.083), (0.10, 0.20, 0.008), 0.002)
            for k in (-1, 0, 1):
                h.tube(STEEL, [(BOX[0] + 0.03 * k, 0.0, BOX[2] - 0.05), (BOX[0] + 0.03 * k, 0.92, BOX[2] - 0.05)], 0.0075, 6)
            h.tube(STEEL, [(BOX[0] + 0.04, 0.92, BOX[2]), (BOX[0] + 0.04, 0.64, BOX[2]), (-0.33, 0.60, -0.15), (-0.27, 0.60, -0.12)], 0.0075, 6, 0.06, 3)
            h.nut(STEEL, (-0.262, 0.60, -0.118), (-0.91, 0, -0.41), 0.018, 0.045)
        for n, p in (('deep', (0, 0.12, 0.42)), ('master', (-0.55, 1.36, 0)), ('wing', (0, 2.32, 0.375)), ('choke', (0.50, 1.72, 0.945)), ('hand', (0.55, 0.94, 0)), ('swab', (0.55, 1.96, 0)), ('before', (-0.34, 1.72, 0.15)), ('after', (0.0, 1.86, 1.20)),
                     ('warm', (-0.22, 1.60, 0.67)), ('inject', (ix, 1.36, iz)), ('line', (0, 1.24, 1.20)), ('box', (BOX[0], 1.18, BOX[2]))):
            h.anchor(n, p)
    x, y, z = AT
    h.view = {'az': 0.75, 'el': 0.22, 'dist': 3.9, 'target': [x, y + 1.25, z + 0.35]}
    return h.finish(out, refine=0.06)


def way_valve(h, name, c, r, opened):
    """On-off valve on a pipe along X with its spring in a long can; the yellow mark on top lies along the pipe when it is open.
    name: the valve moves; without one it stands still, opened or not."""
    near, n = bool(name), 16 if name else 10  # the ones that stand still are seen from further away
    with h.at(c):
        h.lathe(STEEL, (0, 0, 0), X, [(r * 1.1, -0.17), (r * 1.7, -0.10), (r * 1.85, -0.04), (r * 1.85, 0.04), (r * 1.7, 0.10), (r * 1.1, 0.17)], n, caps=False)
        for s in (-1, 1):
            if near:
                h.joint(OIL, (s * 0.20, 0, 0), X, r, r * 1.75, 0.020, 8, 16, hub=0, plain=True)
            else:
                h.disc(OIL, (s * 0.20, 0, 0), X, r * 1.75, -0.022, 0.022, 12)
                for q in range(4):  # bolts
                    t = PI / 4 + q * PI / 2
                    h.disc(STEEL, (s * 0.20, r * 1.45 * math.cos(t), r * 1.45 * math.sin(t)), X, 0.011, -0.042, 0.042, 6)
        b = r * 1.7 + 0.08
        h.disc(STEEL, (0, 0, 0), Y, 0.036, r * 1.6, b, 10 if near else 7)
        h.box(GREY, (0, b + 0.065, 0), (0.12, 0.13, 0.12), 0.008)
        h.lathe(YEL, (0, b + 0.065, 0.06), Z, [(0.055, 0), (0.060, 0.02), (0.074, 0.025), (0.074, 0.34), (0.055, 0.37)], n, caps='end', smooth=40)
        h.lathe(YEL, (0, b + 0.065, -0.06), NZ, [(0.048, 0), (0.056, 0.02), (0.056, 0.15), (0.040, 0.17)], n - 2, caps='end', smooth=40)
        h.tube(STEEL, [(0.02, b + 0.065, -0.23), (0.02, b + 0.065, -0.27), (0.13, b + 0.065, -0.27), (0.13, -0.10, -0.27)], 0.0075, 5 if near else 4, 0.04, 2 if near else 1)
        h.disc(STEEL, (0, b + 0.13, 0), Y, 0.034, 0, 0.012, 10 if near else 7)
        top = (0, b + 0.142, 0)

        def mark(d):
            h.disc(STEEL, top, Y, 0.020, 0, 0.020, 8)
            h.bar(YEL, tuple(vec(top) + vec((0, 0.025, 0)) - vec(d) * 0.080), tuple(vec(top) + vec((0, 0.025, 0)) + vec(d) * 0.080), 0.032, 0.010)
        if name:
            with h.move(name, 'lever', top, Y, [0.0, round(PI / 2, 4)]):
                mark(Z)
            h.anchor(name, (0, b + 0.34, 0))
        else:
            mark(X if opened else Z)


def well_manifold(out):
    h = Hero('well_manifold', 'Valves between the flow lines and the two headers of the production manifold', floor=0.0)
    for x, r in ((MAIN_X, 0.18), (TEST_X, 0.13)):  # the headers stand in the way of the light
        h.occ.append(((x - r, 1.3 - r, -4.3), (x + r, 1.3 + r, 5.2)))
    for k, z in enumerate(ROWS):
        way_valve(h, 'main' if k == 0 else None, (VALVE_MAIN, LOW, z), 0.085, True)
        way_valve(h, 'test' if k == 0 else None, (VALVE_TEST, UP, z), 0.070, False)
        for x, r, hy in ((MAIN_X, 0.18, 0), (TEST_X, 0.13, 1)):  # seams where a branch joins a header
            if hy:
                h.lathe(OIL, (x, LOW + r - 0.02, z), Y, [(0.105, 0.0), (0.082, 0.05), (0.075, 0.06)], 14, caps=False)
            else:
                h.lathe(OIL, (x - r + 0.02, LOW, z), NX, [(0.125, 0.0), (0.098, 0.05), (0.090, 0.06)], 14, caps=False)
    with h.on(tag='foot'):  # shelf along the branches for the thin pipes to the valves
        h.channel(GREY, (-4.07, 1.06, -4.0), (-4.07, 1.06, 4.0), 0.10, 0.05, 0.006)
        for z in (-4.0, -1.6, 1.6, 4.0):
            h.bar(GREY, (-4.07, 0.0, z), (-4.07, 1.02, z), 0.05, 0.05)
    h.anchor('line', (TEE + 0.3, LOW + 0.25, ROWS[0]))
    h.anchor('main_header', (MAIN_X, LOW + 0.3, 4.2))
    h.anchor('test_header', (TEST_X, LOW + 0.3, 4.2))
    lane, zb, x0 = 3.35, ROWS[0], -6.3
    h.extra = {'flow': {
        'well': [[AT[0], 0.05, AT[2]], [AT[0], WING_Y, AT[2]], [AT[0], WING_Y, lane], [AT[0], 0.42, lane], [x0, 0.42, lane], [x0, LOW, lane], [x0, LOW, zb], [TEE, LOW, zb]],
        'main': [[TEE, LOW, zb], [MAIN_X, LOW, zb], [MAIN_X, LOW, 5.2], [MAIN_X, 6.6, 5.2]],
        'test': [[TEE, LOW, zb], [TEE, UP, zb], [TEST_X, UP, zb], [TEST_X, LOW, zb], [TEST_X, LOW, 5.9], [TEST_X, 4.6, 5.9]],
    }}
    h.view = {'az': -0.9, 'el': 0.42, 'dist': 6.4, 'target': [-3.6, 1.4, 0.9]}
    return h.finish(out, refine=0.25)


MODELS = {'well_tree': well_tree, 'well_manifold': well_manifold}

if __name__ == '__main__':
    for name, build in MODELS.items():
        if not ONLY or name in ONLY:
            build(OUT)
