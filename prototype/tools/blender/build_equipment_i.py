"""Lifeboat with its davits, winch, straps and release levers at the edge of the lower deck of the production platform
(ROADMAP 1h.7f2). Counted like the platform it stands on (build_platform.py).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_i.py [output_dir] [model ...]   # default public/assets3d/equipment

Output: boat_station, .glb and .json (schema use.equipment/1, equip_info.py); it replaces one lifeboat of offshore_kit.glb
(kit_lifeboat in the scene code). Everything that belongs to the boat hangs on the move 'boat': the scene lets it down to
the water and sail away. The stair and the small platform beside the door are part of platform_main.glb.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). An enclosed boat on two falls with the right working principle; no dimension, no
number of seats and no strength is a specification, no manufacturer's product is reproduced.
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
import numpy as np  # noqa: E402

from hero_mesh import NX, NY, NZ, PI, X, Y, Z, Hero, vec  # noqa: E402

ORANGE, WHITE, YEL, DARK, GREY = 'Paint_Orange', 'Paint_White', 'Paint_Yellow', 'Paint_Dark', 'Paint_Grey'
STEEL, RUB, GLASS = 'Steel_Bare', 'Rubber', 'Glass'

BX, BY, BZ = 22.0, 2.9, 16.8  # below the middle of the keel; the simple boat of build_jackup.py stands there too
FALL = 2.7  # the falls: this far before and behind the middle
GUN = 1.15  # height of the edge between hull and roof
DOOR = (0.35, 1.15)  # along the boat, on the side of the platform
TAPE = (-3.05, -1.35, 1.52, 3.0)
# along the boat: x, half width, height of the keel, height of the roof over the edge
LINES = [(-4.0, 0.42, 0.72, 0.42), (-3.8, 0.70, 0.46, 0.62), (-3.4, 1.02, 0.26, 0.84), (-2.7, 1.28, 0.10, 1.06), (-1.8, 1.43, 0.03, 1.20), (-0.8, 1.50, 0.0, 1.27), (-0.1, 1.51, 0.0, 1.29), (0.35, 1.50, 0.0, 1.29), (1.15, 1.46, 0.02, 1.26),
         (1.9, 1.37, 0.07, 1.20), (2.7, 1.18, 0.16, 1.07), (3.3, 0.92, 0.30, 0.90), (3.75, 0.60, 0.52, 0.68), (4.05, 0.22, 0.80, 0.42)]


def at(x, k):
    return float(np.interp(x, [q[0] for q in LINES], [q[k] for q in LINES]))


def roof(x, u, out=0.0):
    """Point on the roof: u = 0 at the edge .. 1 in the middle; positive z is the side away from the platform."""
    w, hi = at(x, 1), at(x, 3)
    prof = [(1.0, 0.0), (0.985, 0.30), (0.93, 0.60), (0.80, 0.85), (0.56, 0.97), (0.0, 1.02)]
    f = u * (len(prof) - 1)
    i = min(int(f), len(prof) - 2)
    a, b = prof[i], prof[i + 1]
    return w * (a[0] + (b[0] - a[0]) * (f - i)) + out, GUN + 0.06 + (hi - 0.06) * (a[1] + (b[1] - a[1]) * (f - i))


def boat(h):
    h.move('boat', 'slide', (0, 0, 0), NY, [0.0, 1.0])
    with h.on('move_boat', tag='hull'):
        # --- hull: keel, two bends, edge
        prof = [(0.0, 0.0), (0.30, 0.03), (0.66, 0.24), (0.90, 0.56), (1.0, 1.0)]
        V, F, m = [], [], len(prof)
        for x, w, low, _ in LINES:
            for s in (-1, 1):
                V += [(x, low + (GUN - low) * v, s * w * u) for u, v in prof]
        for i in range(len(LINES) - 1):
            for s in (0, 1):
                a, b = (2 * i + s) * m, (2 * i + 2 + s) * m
                F += [[a + k, a + k + 1, b + k + 1, b + k] if s else [a + k, b + k, b + k + 1, a + k + 1] for k in range(m - 1)]
        n = 2 * m * (len(LINES) - 1)
        F += [[*range(m - 1, -1, -1), *range(m + 1, 2 * m)][::-1], [*range(n + m - 1, n - 1, -1), *range(n + m + 1, n + 2 * m)]]
        h.add(ORANGE, V, F, smooth=60)
        # --- roof, with a hole for the door and strips of light tape
        xs = sorted([q[0] for q in LINES] + [x + d for x in TAPE for d in (-0.03, 0.03)])
        V, F, W, m = [], [], [], 6
        for x in xs:
            for s in (-1, 1):
                for k in range(m):
                    z, y = roof(x, k / (m - 1))
                    V.append((x, y - (0.06 if k == 0 else 0.0), s * z))
        for i in range(len(xs) - 1):
            tape = any(abs((xs[i] + xs[i + 1]) / 2 - x) < 0.01 for x in TAPE)
            for s in (0, 1):
                a, b = (2 * i + s) * m, (2 * i + 2 + s) * m
                for k in range(m - 1):
                    if not s and DOOR[0] <= xs[i] < DOOR[1] and k < 3:
                        continue
                    (W if tape and k in (1, 2) else F).append([a + k, b + k, b + k + 1, a + k + 1] if s else [a + k, a + k + 1, b + k + 1, b + k])
        n = 2 * m * (len(xs) - 1)
        F += [[*range(m - 1, -1, -1), *range(m, 2 * m - 1)], [*range(n + m - 1, n - 1, -1), *range(n + m, n + 2 * m - 1)][::-1]]
        h.add(ORANGE, V, F, smooth=60, solid=False)
        h.add(WHITE, V, W, smooth=60, solid=False)
        # --- edge all around: a fender, and a line to hold on to from the water
        ends = [(LINES[0][0] - 0.02, 0.36), (LINES[0][0] - 0.02, -0.36)], [(LINES[-1][0] + 0.02, -0.14), (LINES[-1][0] + 0.02, 0.14)]
        side = [[vec((q[0], GUN + 0.03, s * (q[1] + 0.025))) for q in LINES[1:-1]] for s in (-1, 1)]
        h.sweep(RUB, [*(vec((x, GUN + 0.03, z)) for x, z in ends[0]), *side[0], *(vec((x, GUN + 0.03, z)) for x, z in ends[1]), *side[1][::-1], vec((ends[0][0][0], GUN + 0.03, 0.36))], 0.052, 6)
        for s in (-1, 1):
            for x0, x1 in zip([-3.3, -2.3, -1.3, -0.3, 1.25, 2.1], [-2.3, -1.3, -0.3, 0.30, 2.1, 3.0]):
                q = [(x0, 0.0), ((x0 + x1) / 2, -0.17), (x1, 0.0)]
                h.hose([(x, GUN - 0.07 + dy, s * (at(x, 1) * (0.985 if dy == 0 else 0.955) + 0.03)) for x, dy in q], 0.010, 5, 3, ends=False, mat=WHITE)
        # --- windows with frames
        for s in (-1, 1):
            for x, w in ((-2.15, 0.34), (-0.55, 0.40), (0.75, 0.40), (2.05, 0.34)):
                if s < 0 and x == 0.75:
                    continue
                z, y = roof(x, 0.30)
                with h.at((x, y, s * (z + 0.002)), X, vec((0, 0.985, -s * 0.17))):
                    h.box(DARK, (0, 0, s * 0.006), (w, 0.25, 0.020), 0.006)
                    h.box(GLASS, (0, 0, s * 0.018), (w - 0.06, 0.19, 0.006))
        # --- keel shoe, skates against the side of the platform
        h.bar(DARK, (-3.3, 0.18, 0), (3.2, 0.14, 0), 0.09, 0.12)
        for x in (-1.9, 2.0):
            z = -at(x, 1)
            h.tube(DARK, [(x, 0.32, z * 0.72), (x, 0.62, z * 0.96 - 0.05), (x, GUN + 0.02, z - 0.10), (x, GUN + 0.34, z * 0.985 - 0.06)], 0.035, 7, 0.08, 2, True)
        # --- frame of the door: sill, posts, rail above; one step
        for x in DOOR:
            h.tube(DARK, [(x, roof(x, k * 0.2)[1], -roof(x, k * 0.2)[0] - 0.006) for k in range(4)], 0.022, 6, 0.02, 1, True)
        h.box(DARK, (sum(DOOR) / 2, GUN + 0.075, -at(0.75, 1) + 0.05), (0.80, 0.05, 0.16), 0.008)
        for k, u in ((0, 0.62), (1, 0.02)):  # rails the door runs on
            a, b = (roof(x, u) for x in (-0.62, 1.2))
            h.rod(STEEL, (-0.62, a[1], -a[0] - 0.05), (1.2, b[1], -b[0] - 0.05), 0.013, 6)
            for x in (-0.60, 0.30, 1.18):
                q = roof(x, u)
                h.box(STEEL, (x, q[1], -q[0] - 0.022), (0.03, 0.05, 0.05))
        # --- place of the helmsman, higher than the roof
        y = GUN + at(-1.7, 3) - 0.12
        prof = [(-2.30, y), (-1.10, y), (-1.16, y + 0.34), (-1.30, y + 0.66), (-2.14, y + 0.66), (-2.30, y + 0.32)]
        h.cast(ORANGE, prof, -0.56, 0.56, 'z', 0.05, 2, 0.05, 2)
        h.box(DARK, (-1.205, y + 0.44, 0), (0.05, 0.24, 0.86), 0.004)
        h.box(GLASS, (-1.185, y + 0.44, 0), (0.05, 0.18, 0.78), 0.004)
        for s in (-1, 1):
            h.box(DARK, (-1.72, y + 0.44, s * 0.560), (0.66, 0.24, 0.022), 0.004)
            h.box(GLASS, (-1.72, y + 0.44, s * 0.570), (0.58, 0.18, 0.018), 0.004)
        h.lathe(STEEL, (-1.95, y + 0.66, 0.30), Y, [(0.03, 0.0), (0.03, 0.06), (0.05, 0.07), (0.05, 0.13), (0.02, 0.15)], 10)  # position light
        h.rod(DARK, (-1.95, y + 0.66, -0.34), (-1.95, y + 1.55, -0.36), 0.008, 5)  # antenna
        # --- rails to hold on to along the roof
        for s in (-1, 1):
            pts = [(x, GUN + at(x, 3) * 0.99 + 0.13, s * at(x, 1) * 0.50) for x in (-0.7, 0.4, 1.5, 2.3)]
            h.tube(YEL, pts, 0.014, 6, 0.05, 1, True)
            for p in pts:
                h.rod(YEL, (p[0], p[1] - 0.15, p[2]), p, 0.012, 5)
        for x in (-FALL, FALL):  # posts of the hooks, held by the keel
            y = GUN + at(x, 3) * 0.98
            h.box(GREY, (x, y + 0.02, 0), (0.44, 0.05, 0.34), 0.008)
            for s in (-1, 1):
                h.cast(GREY, [(x - 0.13, y + 0.03), (x + 0.13, y + 0.03), (x + 0.07, y + 0.24), (x - 0.07, y + 0.24)], s * 0.050 - 0.010, s * 0.050 + 0.010, 'z', 0.02, 2, 0.003)
            h.rod(STEEL, (x, y + 0.17, -0.075), (x, y + 0.17, 0.075), 0.020, 10)
        # --- engine side: exhaust, nozzle around the propeller
        h.tube(STEEL, [(-3.62, 0.86, 0.52), (-3.98, 0.86, 0.60), (-4.04, 0.78, 0.60)], 0.035, 8, 0.05, 2)
        h.lathe(DARK, (-4.16, 0.42, 0), X, [(0.26, -0.13), (0.29, -0.12), (0.30, 0.10), (0.27, 0.13), (0.25, 0.10), (0.245, -0.10)], 22, loop=True)
        h.bar(DARK, (-4.14, 0.69, 0), (-3.80, 0.92, 0), 0.05, 0.12)
        h.bar(DARK, (-4.14, 0.15, 0), (-3.35, 0.20, 0), 0.05, 0.06)
        h.rod(STEEL, (-3.6, 0.42, 0), (-4.05, 0.42, 0), 0.030, 8)
    with h.on('move_boat', tag='inside'):  # what one sees through the door: lining, floor, benches, belts
        a, b = -1.6, 2.5
        xs = [a, -0.8, -0.1, 0.35, 1.15, 1.9, b]
        for s in (-1, 1):
            V = [(x, roof(x, u)[1] - 0.03 * u, s * (roof(x, u)[0] - 0.045)) for x in xs for u in (0.0, 0.2, 0.4, 0.6, 0.8, 1.0)]
            V += [(x, 0.50, s * at(x, 1) * 0.72) for x in xs]
            n = len(xs)
            F = []
            for i in range(n - 1):
                for k in range(5):
                    if s < 0 and xs[i] == DOOR[0] and k < 3:
                        continue
                    q = [6 * i + k, 6 * i + 6 + k, 6 * i + 7 + k, 6 * i + 1 + k]
                    F.append(q if s < 0 else q[::-1])
                q = [6 * n + i, 6 * n + i + 1, 6 * i + 6, 6 * i]
                F.append(q if s < 0 else q[::-1])
            h.add(WHITE, V, F, solid=False)
        h.box(DARK, ((a + b) / 2, 0.47, 0), (b - a, 0.06, 1.9))
        for x, d in ((a, 1), (b, -1)):  # walls at both ends
            w, hi = at(x, 1), at(x, 3)
            q = [(x, 0.5, -w * 0.72), (x, GUN, -w), (x, GUN + hi * 0.6, -w * 0.93), (x, GUN + hi, -w * 0.5), (x, GUN + hi, w * 0.5), (x, GUN + hi * 0.6, w * 0.93), (x, GUN, w), (x, 0.5, w * 0.72)]
            h.add(WHITE, q, [list(range(8)) if d > 0 else list(range(8))[::-1]], solid=False)
        for s in (-1, 1):
            for x0, x1 in (((a, 0.28), (1.22, b)) if s < 0 else ((a, b),)):
                h.box(ORANGE, ((x0 + x1) / 2, 0.92, s * 0.98), (x1 - x0, 0.05, 0.44), 0.008)
                h.box(WHITE, ((x0 + x1) / 2, 0.70, s * 0.80), (x1 - x0, 0.40, 0.03))
                m = max(1, round((x1 - x0) / 0.6))
                for k in range(m):
                    x = x0 + (x1 - x0) * (k + 0.5) / m
                    h.box(ORANGE, (x, 1.22, s * 1.22), (0.42, 0.46, 0.05))
                    for dx in (-0.09, 0.09):
                        h.box(RUB, (x + dx, 1.22, s * 1.190), (0.035, 0.46, 0.012))
    # --- door: runs towards the stern outside the roof
    with h.move('hatch', 'slide', (0.75, GUN + 0.80, -1.30), X, [-0.88, 0.0], parent='boat'), h.on(tag='door'):
        us = [0.02, 0.2, 0.4, 0.62]
        A, B = ([(x, roof(0.5, u)[1], -roof(0.5, u)[0] - d) for u in us] for x, d in ((DOOR[0] - 0.03, 0.062), (DOOR[0] - 0.03, 0.034)))
        C, D = ([(x, roof(0.5, u)[1], -roof(0.5, u)[0] - d) for u in us] for x, d in ((DOOR[1] + 0.03, 0.062), (DOOR[1] + 0.03, 0.034)))
        h.skin(ORANGE, [A + B[::-1], C + D[::-1]], smooth=40)
        z, y = roof(0.5, 0.33)
        with h.at((0.75, y, -z - 0.066), X, vec((0, 0.985, 0.17))):
            h.box(DARK, (0, 0.10, -0.004), (0.40, 0.25, 0.014), 0.004)
            h.box(GLASS, (0, 0.10, -0.012), (0.34, 0.19, 0.006))
            h.tube(STEEL, [(0.26, -0.28, 0.0), (0.26, -0.28, -0.06), (0.26, -0.10, -0.06), (0.26, -0.10, 0.0)], 0.011, 6, 0.02, 2)
    for k, x in enumerate((-FALL, FALL)):  # hook: a claw that falls open around its pin
        y = GUN + at(x, 3) * 0.98 + 0.17
        with h.move(f'hook{k + 1}', 'lever', (x, y, 0), Z, [0.0, round(-1.9, 4)], parent='boat'), h.on(tag='hooks'):
            path = [(x - 0.055, y - 0.02, 0), (x - 0.085, y + 0.08, 0), (x - 0.045, y + 0.165, 0), (x + 0.035, y + 0.17, 0), (x + 0.070, y + 0.115, 0)]
            h.sweep(YEL, [vec(p) for p in path], [0.030, 0.030, 0.028, 0.024, 0.014], 8, True)
            h.disc(YEL, (x, y, 0), Z, 0.050, -0.032, 0.032, 14, 0.006)
    with h.move('propeller', 'spin', (-4.12, 0.42, 0), X, parent='boat'), h.on(tag='propeller'):
        h.lathe(STEEL, (-4.12, 0.42, 0), NX, [(0.045, -0.08), (0.05, 0.0), (0.045, 0.06), (0.01, 0.11)], 10)
        for k in range(4):
            a = PI / 2 * k
            e, f = vec((0, math.cos(a), math.sin(a))), vec((0, -math.sin(a), math.cos(a)))
            c = vec((-4.12, 0.42, 0))
            r = [[c + e * d + f * s * w + vec((1, 0, 0)) * s * tw for s in (-1, 1)] for d, w, tw in ((0.04, 0.035, 0.035), (0.13, 0.075, 0.030), (0.21, 0.07, 0.020), (0.235, 0.03, 0.010))]
            t = vec((0.006, 0, 0))
            h.skin(STEEL, [[p - t for p in q] + [p + t for p in q[::-1]] for q in r])
    with h.move('rudder', 'lever', (-4.42, 0.5, 0), Y, [-0.6, 0.6], parent='boat'), h.on(tag='rudder'):
        h.cast(DARK, [(-4.40, 0.16), (-4.66, 0.18), (-4.64, 0.70), (-4.40, 0.74)], -0.018, 0.018, 'z', 0.03, 2, 0.006)
        h.rod(STEEL, (-4.42, 0.12, 0), (-4.42, 1.02, 0), 0.018, 8)
    for name, p in (('boat', (0.4, GUN + 1.45, 0.0)), ('engine', (-3.9, 0.95, 0.35)), ('hatch', (0.75, GUN + 0.95, -1.40)), ('hooks', (FALL, GUN + 1.45, 0.0))):
        h.anchor(name, p)


def davits(h):
    tip = BZ + 0.10
    for k, s in enumerate((-1, 1)):
        x = BX + s * FALL
        with h.on(tag='davits'):
            h.box(DARK, (x, 0.012, 14.5), (0.62, 0.024, 0.62), 0.004)
            for a in (-1, 1):
                for b in (-1, 1):
                    h.nut(STEEL, (x + a * 0.25, 0.024, 14.5 + b * 0.25), Y, 0.022, 0.03)
            h.box(WHITE, (x, 2.95, 14.5), (0.30, 5.86, 0.32), 0.02, 1)
            for z, d in ((14.32, -1), (14.68, 1)):
                h.gusset(WHITE, (x, 0.024, z + d * 0.02), (0, 0, d * 0.16), (0, 0.36, 0), 0.02)
            # arm over the boat, higher where it bears on the column
            h.cast(WHITE, [(14.22, 5.40), (14.22, 5.98), (17.18, 5.92), (17.24, 5.74), (17.10, 5.60), (15.6, 5.46)], x - 0.13, x + 0.13, 'x', 0.04, 1, 0.015)
            h.bar(WHITE, (x, 3.95, 14.62), (x, 5.44, 15.72), 0.16, 0.16, X, 0.01)
            # cradle arm with a pad against the side of the boat
            h.bar(WHITE, (x, 2.62, 14.6), (x, 2.62, 15.36), 0.20, 0.22, Y, 0.01)
            h.bar(WHITE, (x, 1.95, 14.64), (x, 2.55, 15.20), 0.10, 0.10, X, 0.006)
            h.bar(WHITE, (x, 2.62, 15.32), (x, 3.42, 15.36), 0.16, 0.12, X, 0.01)
            h.box(RUB, (x, 3.42, 15.46), (0.26, 0.42, 0.12), 0.03, 2)
            # sheaves: over the hook, at the bend, at the foot; the wire from the winch
            for y, z in ((5.60, tip), (5.62, 14.86)):
                h.lathe(YEL, (x, y, z), X, [(0.05, -0.045), (0.17, -0.04), (0.13, 0.0), (0.17, 0.04), (0.05, 0.045)], 16)
                for q in (-1, 1):
                    h.box(DARK, (x + q * 0.070, y + 0.06, z), (0.018, 0.36, 0.14), 0.006)
                h.rod(STEEL, (x - 0.095, y, z), (x + 0.095, y, z), 0.026, 8)
            h.rod(STEEL, (x, 5.75, tip), (x, 5.75, 14.86), 0.010, 5)
            q = x - s * 0.30
            h.rod(STEEL, (x, 5.62, 14.71), (q, 0.92, 14.74), 0.010, 5)
            h.lathe(YEL, (q, 0.86, 14.62), Z, [(0.04, -0.03), (0.13, -0.03), (0.10, 0.0), (0.13, 0.03), (0.04, 0.03)], 16)
            h.box(DARK, (q, 0.52, 14.62), (0.08, 0.56, 0.10), 0.006)
            h.rod(STEEL, (q, 0.96, 14.62), (BX + s * 0.42, 1.05 + 0.20, 14.40), 0.010, 5)
        # --- lever that lets the strap go, on the front of the column
        with h.on(tag='release'):
            h.box(GREY, (x, 1.22, 14.315), (0.24, 0.42, 0.05), 0.008)
            h.box(DARK, (x, 1.22, 14.284), (0.18, 0.36, 0.012))
            for y in (1.07, 1.37):
                h.nut(STEEL, (x + 0.10, y, 14.29), NZ, 0.010, 0.012)
                h.nut(STEEL, (x - 0.10, y, 14.29), NZ, 0.010, 0.012)
            h.rod(STEEL, (x - 0.05, 1.42, 14.27), (x - 0.05, 5.36, 14.27), 0.007, 5)  # to the pin at the end of the arm
            for y in (2.0, 3.2, 4.6):
                h.box(STEEL, (x - 0.05, y, 14.30), (0.05, 0.03, 0.06))
        with h.move(f'gripe{2 - k}', 'lever', (x, 1.22, 14.25), X, [0.0, round(-2.25, 4)]), h.on(tag='release'):  # up: tied; thrown down: free
            h.disc(YEL, (x, 1.22, 14.25), X, 0.045, -0.035, 0.035, 14, 0.005)
            h.bar(YEL, (x, 1.22, 14.25), (x, 1.47, 14.205), 0.032, 0.014, Z)
            h.rod(RUB, (x, 1.44, 14.21), (x, 1.62, 14.178), 0.017, 10)
        # --- strap around the boat, and the same strap when it hangs down
        w = at(s * FALL, 1)
        path = [(5.66, tip + 0.28), (BY + GUN + at(s * FALL, 3) * 0.98, BZ + w * 0.62), (BY + GUN + at(s * FALL, 3) * 0.62, BZ + w * 0.955), (BY + GUN + 0.05, BZ + w + 0.085),
                (BY + 0.66, BZ + w * 0.93), (BY + 0.34, BZ + w * 0.68), (BY + at(s * FALL, 2) - 0.02, BZ + 0.05), (BY + 0.28, BZ - w * 0.62), (2.70, 15.40)]
        with h.move(f'strap{2 - k}', 'lever', (x, 2.70, 15.38), X, [0.0, 0.1]), h.on(tag='straps'):
            V = [(x + d, y, z) for y, z in path for d in (-0.04, 0.04)]
            V += [(x + d, y - 0.006, z - 0.006) for y, z in path for d in (-0.04, 0.04)]
            n = len(path)
            F = [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(n - 1)] + [[2 * n + 2 * i, 2 * n + 2 * i + 2, 2 * n + 2 * i + 3, 2 * n + 2 * i + 1] for i in range(n - 1)]
            h.add(YEL, V, F, solid=False)
            h.box(STEEL, (x, 5.64, tip + 0.27), (0.10, 0.07, 0.05), 0.006)
        with h.move(f'loose{2 - k}', 'lever', (x, 2.60, 15.38), X, [-1.0, 1.0]), h.on(tag='straps'):
            h.bar(YEL, (x, 2.60, 15.385), (x, -0.95, 15.385), 0.08, 0.008, Z)
            h.bar(YEL, (x + 0.012, 0.55, 15.396), (x + 0.012, -0.95, 15.396), 0.08, 0.008, Z)
            h.box(STEEL, (x + 0.006, 0.52, 15.392), (0.10, 0.07, 0.03), 0.006)
        h.anchor(f'gripe{2 - k}', (x, 1.72, 14.17))
    # --- block at the end of each fall: it goes down with the boat and stays behind
    for k, s in enumerate((-1, 1)):
        x, y = BX + s * FALL, BY + GUN + at(s * FALL, 3) * 0.98 + 0.17
        with h.move(f'fall{k + 1}', 'slide', (x, y, BZ), NY, [0.0, 1.0]), h.on(tag='blocks'):
            h.ringbar(STEEL, (x + 0.012, y + 0.055, BZ), X, 0.075, 0.016, 14, 6)
            h.box(YEL, (x + 0.012, y + 0.20, BZ), (0.10, 0.18, 0.17), 0.025, 2)
            h.nut(STEEL, (x + 0.012, y + 0.29, BZ), Y, 0.035, 0.05)
    h.anchor('ropes', (BX + FALL, 5.4, BZ))


def winch(h):
    y, z = 1.05, 14.40
    with h.on(tag='winch'):
        for q in (14.08, 14.72):
            h.channel(DARK, (21.12, 0.09, q), (22.88, 0.09, q), 0.18, 0.07, 0.012)
        for x in (21.2, 22.0, 22.8):
            h.box(DARK, (x, 0.10, z), (0.08, 0.14, 0.60))
        for x in (21.38, 22.62):  # bearings of the drum
            h.cast(GREY, [(z - 0.26, 0.18), (z + 0.26, 0.18), (z + 0.13, y + 0.10), (z - 0.13, y + 0.10)], x - 0.04, x + 0.04, 'x', 0.05, 2, 0.006)
            h.lathe(GREY, (x, y, z), X, [(0.09, -0.07), (0.12, -0.06), (0.12, 0.06), (0.09, 0.07)], 18)
        h.box(GREY, (22.78, y - 0.12, z), (0.26, 0.74, 0.50), 0.05, 2)  # gears
        h.bolts(STEEL, (22.915, y, z), X, 0.17, 8, 0.012, 0.012)
        h.small_motor(GREY, (22.62, 0.50, 14.40), NX, 0.15, 0.52, Y, 16, -1, foot=0.31)
        h.lathe(DARK, (22.915, y, z), X, [(0.19, 0.0), (0.21, 0.01), (0.21, 0.11), (0.17, 0.13)], 24)  # brake
        h.ringbar(YEL, (22.97, y, z), X, 0.213, 0.008, 24, 5)
        h.box(GREY, (21.62, 1.16, 13.93), (0.20, 0.26, 0.10), 0.012)  # button of the winch
        h.bar(GREY, (21.62, 0.18, 13.97), (21.62, 1.05, 13.97), 0.05, 0.05)
        h.disc(STEEL, (21.62, 1.19, 13.88), NZ, 0.040, 0.0, 0.006, 16)
        h.box(WHITE, (21.62, 1.085, 13.879), (0.10, 0.035, 0.003))
        h.tube(RUB, [(21.62, 1.03, 13.96), (21.70, 0.30, 14.02), (22.06, 0.28, 14.20), (22.30, 0.62, 14.24)], 0.012, 6, 0.06, 2)
    with h.move('drum', 'spin', (22.0, y, z), X), h.on(tag='winch'):
        h.lathe(YEL, (22.0, y, z), X, [(0.10, -0.58), (0.30, -0.58), (0.30, -0.55), (0.16, -0.55), (0.16, -0.02), (0.30, -0.02), (0.30, 0.02), (0.16, 0.02), (0.16, 0.55), (0.30, 0.55), (0.30, 0.58), (0.10, 0.58)], 20)
        for c in (-0.28, 0.28):  # the wire on it
            n = 5
            h.lathe(STEEL, (22.0 + c, y, z), X, [(0.205 + (0.014 if q % 2 else 0.0), -0.25 + 0.5 * q / (2 * n)) for q in range(2 * n + 1)], 16, caps=False)
        for a in range(3):
            e = vec((0, math.cos(2 * PI * a / 3), math.sin(2 * PI * a / 3)))
            h.nut(DARK, vec((21.42, y, z)) + e * 0.235, NX, 0.02, 0.012)
    with h.move('hoist', 'slide', (21.62, 1.19, 13.874), Z, [0.0, 0.009]), h.on(tag='winch'):
        h.disc(WHITE, (21.62, 1.19, 13.874), NZ, 0.028, -0.004, 0.018, 16, 0.004)
    # --- lever of the brake: its weight keeps the brake shut; it works only as long as somebody holds it up
    with h.move('brake', 'lever', (23.08, y, z), X, [0.0, round(0.62, 4)]), h.on(tag='brake'):
        h.disc(YEL, (23.08, y, z), X, 0.060, -0.035, 0.035, 16, 0.006)
        h.bar(YEL, (23.08, y, z), (23.08, y - 0.16, z - 0.62), 0.030, 0.050, X, 0.006)
        h.rod(RUB, (23.08, y - 0.150, z - 0.58), (23.08, y - 0.195, z - 0.76), 0.019, 10)
        h.box(DARK, (23.08, y - 0.112, z - 0.43), (0.13, 0.13, 0.15), 0.02, 2)
    h.anchor('brake', (23.08, 1.18, 13.66))
    h.anchor('winch', (22.0, 1.55, 14.3))
    h.anchor('hoist', (21.62, 1.36, 13.86))


def boat_station(out):
    h = Hero('boat_station', 'Lifeboat with davits, winch and straps', floor=0.0)
    davits(h)
    winch(h)
    with h.at((BX, BY, BZ)):
        boat(h)
    h.view = {'az': 0.6, 'el': 0.25, 'dist': 13.0, 'target': [BX, 3.4, BZ - 0.8]}
    x = [BX - FALL, BX + FALL]
    h.extra = {'boat': {'keel': [BX, BY, BZ], 'falls': [[v, 5.60, BZ + 0.10] for v in x], 'blocks': [[v + 0.012, round(BY + GUN + at(v - BX, 3) * 0.98 + 0.17 + 0.33, 3), BZ] for v in x], 'float': round(0.62, 3),
                        'door': [BX + sum(DOOR) / 2, BY + GUN + 0.1, BZ - 1.5], 'seats': [[round(BX + dx, 2), round(BY + 0.945, 3), round(BZ + s * 0.92, 2), s] for s, xs in ((1, (-1.3, -0.75, -0.2, 0.35, 0.9, 1.45, 2.0)), (-1, (-1.3, -0.75, -0.2))) for dx in xs]}}
    return h.finish(out, refine=0.10)


MODELS = {'boat_station': boat_station}

if __name__ == '__main__':
    for name, build in MODELS.items():
        if not ONLY or name in ONLY:
            build(OUT)
