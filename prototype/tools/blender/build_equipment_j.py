"""Helicopter and the gear of the helideck of the production platform (ROADMAP 1h.7f3).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_j.py [output_dir] [model ...]   # default public/assets3d/equipment

Output: .glb and .json (schema use.equipment/1, equip_info.py) for
    helicopter     counted from the foot of its mast, wheels on y = 0, nose along +x;
                   the scene lets the whole model fly
    helideck_gear  counted like the platform (build_platform.py): two foam monitors with their pipe and valve, the red
                   lights at the edge, a box for rescue tools, and something that lies about on the deck

ENGINEERING STATUS: ILLUSTRATIVE (Class C). A made-up helicopter with the usual arrangement; no dimension, rating or
strength is a specification, no manufacturer's type is reproduced.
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

from hero_mesh import NX, NY, NZ, PI, X, Y, Z, Hero, unit, vec  # noqa: E402

ORANGE, WHITE, YEL, DARK, GREY, RED, BLUE = 'Paint_Orange', 'Paint_White', 'Paint_Yellow', 'Paint_Dark', 'Paint_Grey', 'Paint_Red', 'Paint_Blue'
STEEL, RUB, GLASS = 'Steel_Bare', 'Rubber', 'Glass'

# ------------------------------------------------------------------ helicopter
# along the body: x, half width, height of the belly, of the widest place, of the roof
LINES = [(4.42, 0.03, 1.05, 1.08, 1.11), (4.34, 0.24, 0.90, 1.07, 1.26), (4.12, 0.46, 0.75, 1.07, 1.44), (3.80, 0.68, 0.62, 1.08, 1.66), (3.30, 0.90, 0.51, 1.12, 1.99), (2.80, 1.02, 0.46, 1.16, 2.30), (2.20, 1.08, 0.45, 1.20, 2.49),
         (1.45, 1.10, 0.45, 1.20, 2.55), (0.15, 1.10, 0.45, 1.20, 2.56), (-1.10, 1.09, 0.45, 1.20, 2.55), (-1.90, 1.02, 0.55, 1.25, 2.52), (-2.60, 0.80, 0.82, 1.42, 2.44), (-3.20, 0.58, 1.10, 1.58, 2.33), (-3.90, 0.43, 1.33, 1.70, 2.22),
         (-5.00, 0.32, 1.53, 1.80, 2.13), (-6.30, 0.23, 1.70, 1.88, 2.06), (-7.20, 0.15, 1.80, 1.92, 2.03), (-7.34, 0.03, 1.89, 1.93, 1.97)]
COWL = [(1.86, 0.10, 2.44, 2.50, 2.56), (1.66, 0.44, 2.40, 2.54, 2.80), (1.30, 0.64, 2.38, 2.60, 3.00), (0.60, 0.74, 2.38, 2.64, 3.12), (-0.90, 0.74, 2.38, 2.64, 3.14), (-1.90, 0.66, 2.34, 2.60, 3.04), (-2.80, 0.44, 2.28, 2.48, 2.78), (-3.50, 0.20, 2.14, 2.28, 2.42), (-3.75, 0.04, 2.14, 2.20, 2.26)]


def dense(lines, keep=(1.45, -1.10)):
    """The same lines with a station more in every step, on a smooth curve that never swings past its points."""
    q = np.array(lines, float)
    d = np.diff(q, axis=0) / np.diff(q[:, 0])[:, None]
    m = np.vstack([d[:1], np.where(d[1:] * d[:-1] > 0, 2 * d[1:] * d[:-1] / np.where(d[1:] + d[:-1] == 0, 1, d[1:] + d[:-1]), 0), d[-1:]])
    out = [tuple(q[0])]
    for i in range(len(q) - 1):
        if not (q[i, 0] <= keep[0] and q[i + 1, 0] >= keep[1]):
            w = q[i + 1, 0] - q[i, 0]
            mid = (q[i] + q[i + 1]) / 2 + (m[i] - m[i + 1]) * w / 8
            out.append(((q[i, 0] + q[i + 1, 0]) / 2, *mid[1:]))
        out.append(tuple(q[i + 1]))
    return out


LINES, COWL = dense(LINES), dense(COWL, (0.6, -0.9))
ROWS = [-90, -74, -58, -42, -27, -17, 0, 18, 36, 52, 66, 78, 90]  # degrees around the body, from the belly to the roof
DOOR, DOOR_A = (0.15, 1.45), (-42, 52)
BLADES, ROTOR, MAST = 4, 6.4, 3.52
WHEEL = (-1.35, 0.32, 1.40)


def skin_at(lines, x, a, side, out=0.0):
    """Point on the body at x, a degrees up (0 = widest place), side 1: right hand of the pilot (+z)."""
    xs = [-q[0] for q in lines]
    w, lo, mid, hi = (float(np.interp(-x, xs, [q[k] for q in lines])) for k in (1, 2, 3, 4))
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    e = 0.80
    z = w * abs(c) ** e
    y = mid + ((hi - mid) if s > 0 else (mid - lo)) * math.copysign(abs(s) ** e, s)
    return vec((x, y + out * s, side * (z + out * c)))


def sheet(h, mat, lines, xs, rows, side, out=0.0, skip=None, inward=False, slant=0.0, smooth=60):
    """Part of the body as a sheet: xs along it, rows of angles; slant moves the upper rows aft."""
    n, V = len(rows), []
    for x in xs:
        for k, a in enumerate(rows):
            V.append(skin_at(lines, x - slant * k / max(1, n - 1), a, side, out))
    F = []
    for i in range(len(xs) - 1):
        for k in range(n - 1):
            if skip and skip(xs[i], xs[i + 1], rows[k], rows[k + 1]):
                continue
            f = [n * i + k, n * i + k + 1, n * i + n + k + 1, n * i + n + k]
            p, q, r = (V[f[j]] for j in (0, 1, 2))
            nrm = np.cross(q - p, r - p)
            if np.linalg.norm(nrm) < 1e-9:
                nrm = np.cross(V[f[2]] - p, V[f[3]] - p)
            m = math.radians((rows[k] + rows[k + 1]) / 2)
            if (np.dot(nrm, (0, math.sin(m), side * math.cos(m))) < 0) != inward:
                f = f[::-1]
            F.append(f)
    h.add(mat, V, F, solid=False, smooth=smooth)


def pane(h, xs, rows, side, slant=0.0):
    """Window: a dark frame and the glass on it."""
    def grid(a, b, step):
        n = max(1, math.ceil(abs(b - a) / step - 1e-6))
        return [a + (b - a) * k / n for k in range(n + 1)]
    sheet(h, DARK, LINES, grid(*xs, 0.18), grid(*rows, 9), side, 0.008, slant=slant)
    d, e = 0.035, 2.4
    sheet(h, GLASS, LINES, grid(xs[0] - d, xs[1] + d, 0.18), grid(rows[0] + e, rows[1] - e, 9), side, 0.018, slant=slant)


def helicopter(out):
    h = Hero('helicopter', 'Helicopter', floor=0.0)
    in_door = lambda x0, x1, a0, a1: DOOR[0] - 1e-6 <= min(x0, x1) and max(x0, x1) <= DOOR[1] + 1e-6 and DOOR_A[0] <= a0 and a1 <= DOOR_A[1]  # noqa: E731
    with h.on(tag='shell'):
        xs = [q[0] for q in LINES]
        for s in (-1, 1):
            for mat, rows in ((ORANGE, ROWS[:5]), (DARK, ROWS[4:6]), (WHITE, ROWS[5:])):
                sheet(h, mat, LINES, xs, rows, s, skip=in_door)
            sheet(h, WHITE, COWL, [q[0] for q in COWL], [-70, -35, 0, 25, 50, 70, 90], s)
            # windows: in front, beside the pilots, in the cabin
            pane(h, (3.98, 3.12), (18, 86), s, 0.10)
            pane(h, (2.92, 2.18), (8, 48), s, 0.16)
            pane(h, (1.98, 1.68), (8, 46), s, 0.04)
            for x in (-0.12, -0.88):
                pane(h, (x, x - 0.55), (8, 46), s)
            pane(h, (3.78, 3.45), (-40, -20), s)  # looks down past the feet
            for a in DOOR_A:  # rails the door runs on
                p, q = skin_at(LINES, 1.42, a + (4 if a > 0 else -4), s, 0.012), skin_at(LINES, -1.15, a + (4 if a > 0 else -4), s, 0.012)
                h.rod(STEEL, p, q, 0.012, 6)
            # step, wheel in its housing, lamp
            h.bar(DARK, (0.28, 0.36, s * 1.16), (1.32, 0.36, s * 1.16), 0.13, 0.03, Y, 0.006)
            for x in (0.45, 1.15):
                h.rod(DARK, (x, 0.37, s * 1.14), (x, 0.56, s * 0.90), 0.016, 6)
            prof = [(0.03, -0.98), (0.16, -0.88), (0.25, -0.62), (0.29, -0.2), (0.28, 0.35), (0.20, 0.75), (0.03, 1.02)]
            h.lathe(WHITE, (WHEEL[0], 0.80, s * 1.12), X, prof, 18)
            h.bar(STEEL, (WHEEL[0], 0.78, s * 1.24), (WHEEL[0], WHEEL[1], s * 1.28), 0.06, 0.09, X, 0.01)
            wheel(h, (WHEEL[0], WHEEL[1], s * WHEEL[2]), 0.32, 0.17)
            h.disc(RED, (WHEEL[0] + 0.55, 0.84, s * 1.40), (0, 0, s), 0.035, -0.02, 0.03, 12, 0.012)
            # engine: intake and exhaust
            h.lathe(DARK, (1.50, 2.72, s * 0.36), X, [(0.02, -0.02), (0.15, 0.0), (0.18, 0.06), (0.19, 0.13), (0.215, 0.13), (0.23, 0.02), (0.22, -0.16)], 20)
            h.tube(STEEL, [(-1.35, 2.78, s * 0.52), (-1.95, 2.82, s * 0.66), (-2.35, 2.86, s * 0.82)], 0.145, 16, 0.22, 3)
            h.disc(DARK, (-2.22, 2.845, s * 0.765), unit((-0.4, 0.04, s * 0.16)), 0.125, 0.0, 0.01, 16)
        for x, a, d in ((3.35, 0.10, 0.06), (0.95, 0.42, 0.05), (-0.8, 0.42, 0.05)):  # small lamps and antennas under the belly
            h.bar(DARK, (x, 0.52, 0), (x - 0.10, 0.52 - a * 0.55 - 0.05, 0), 0.02, d * 2, X)
        h.lathe(GLASS, (3.55, 0.50, 0.0), unit((0.5, -1, 0)), [(0.02, 0.06), (0.07, 0.045), (0.09, 0.0), (0.09, -0.08)], 14)
        for z in (-0.20, 0.20):  # pitot tubes
            h.tube(STEEL, [(4.18, 0.98, z), (4.36, 0.80, z), (4.62, 0.80, z)], 0.012, 6, 0.04, 2, True)
        for s in (-1, 1):  # wipers
            p, q = skin_at(LINES, 3.66, 58, s, 0.024), skin_at(LINES, 3.40, 24, s, 0.024)
            h.rod(DARK, p, q, 0.008, 5)
        # --- nose wheel
        h.bar(STEEL, (2.92, 0.62, 0), (2.92, 0.24, 0), 0.07, 0.07, X, 0.01)
        h.bar(STEEL, (3.10, 0.60, 0), (2.94, 0.34, 0), 0.03, 0.04, X)
        h.rod(STEEL, (2.92, 0.24, -0.20), (2.92, 0.24, 0.20), 0.028, 8)
        for s in (-1, 1):
            wheel(h, (2.92, 0.24, s * 0.15), 0.24, 0.12)
        # --- tail: fin, small wings with end plates
        h.cast(WHITE, [(-5.95, 1.96), (-6.55, 2.06), (-7.18, 3.62), (-7.62, 3.70), (-7.70, 3.58), (-7.34, 2.00), (-7.20, 1.86)], -0.075, 0.075, 'z', 0.06, 2, 0.045, 2)
        h.cast(ORANGE, [(-6.99, 3.13), (-7.20, 3.655), (-7.62, 3.735), (-7.735, 3.58), (-7.632, 3.13)], -0.079, 0.079, 'z', 0.03, 2, 0.045, 2)
        h.cast(WHITE, [(-5.72, -1.45), (-5.62, -0.1), (-5.62, 0.1), (-5.72, 1.45), (-6.18, 1.45), (-6.24, 0.1), (-6.24, -0.1), (-6.18, -1.45)], 1.90, 1.97, 'y', 0.02, 1, 0.025, 1)
        for s in (-1, 1):
            h.cast(ORANGE, [(-5.62, 1.72), (-5.78, 2.34), (-6.22, 2.36), (-6.28, 1.72)], s * 1.45 - 0.022, s * 1.45 + 0.022, 'z', 0.05, 2, 0.012)
        h.bar(DARK, (-6.75, 1.78, 0), (-7.30, 1.52, 0), 0.05, 0.04, Y, 0.01)  # skid under the tail
        h.lathe(DARK, (-7.20, 3.28, 0.075), Z, [(0.13, 0.0), (0.12, 0.10), (0.07, 0.14)], 14)
        h.lathe(DARK, (0, 3.08, 0), Y, [(0.34, 0.0), (0.30, 0.10), (0.16, 0.16), (0.13, 0.20)], 20)
        h.rod(DARK, (-2.45, 2.70, 0.0), (-2.75, 3.12, 0.0), 0.012, 5)
        h.lathe(STEEL, (-1.55, 3.06, 0.0), Y, [(0.07, 0.0), (0.075, 0.05), (0.05, 0.06)], 12)  # foot of the beacon
    with h.on(tag='cabin'):
        a, b = 1.92, -1.05
        rows = [-60, -42, -20, 0, 18, 36, 52, 70, 90]
        for s in (-1, 1):
            sheet(h, GREY, LINES, [a, DOOR[1], 0.8, DOOR[0], -0.5, b], rows, s, -0.055, skip=in_door, inward=True)
        h.box(DARK, ((a + b) / 2, 0.60, 0), (a - b, 0.05, 1.84))
        for x, d in ((a, -1), (b, 1)):
            q = [skin_at(LINES, x, r, s, -0.055) for s, rr in ((1, rows), (-1, rows[::-1][1:])) for r in rr]
            h.add(GREY, q, [list(range(len(q))) if d < 0 else list(range(len(q)))[::-1]], solid=False)
        for z in (-0.62, 0.0, 0.62):
            h.box(DARK, (-0.48, 1.02, z), (0.46, 0.09, 0.48), 0.02, 1)
            h.box(DARK, (-0.76, 1.42, z), (0.10, 0.78, 0.46), 0.03, 1)
            h.box(DARK, (-0.55, 0.80, z), (0.34, 0.36, 0.06))
            for dz in (-0.10, 0.10):
                h.box(YEL, (-0.700, 1.42, z + dz), (0.012, 0.74, 0.045))
        for s in (-1, 1):  # frame of the door
            for x in DOOR:
                h.tube(DARK, [skin_at(LINES, x, r, s, 0.008) for r in (-42, -27, -8, 18, 36, 52)], 0.018, 6, 0.03, 1, True)
            for r in DOOR_A:
                h.rod(DARK, skin_at(LINES, DOOR[0], r, s, 0.004), skin_at(LINES, DOOR[1], r, s, 0.004), 0.016, 6)
    for name, s in (('door_l', -1), ('door_r', 1)):
        with h.move(name, 'slide', (0.80, 1.40, s * 1.15), X, [0.0, -1.34]), h.on(tag=name):
            xs, rows = [DOOR[1] + 0.03, 0.8, DOOR[0] - 0.03], [-43, -27, -17, 0, 18, 36, 53]
            for mat, rr in ((ORANGE, rows[:2]), (DARK, rows[1:3]), (WHITE, rows[2:])):
                sheet(h, mat, LINES, xs, rr, s, 0.045)
            sheet(h, GREY, LINES, xs, rows, s, 0.022, inward=True)
            for x in (xs[0], xs[-1]):  # its edges
                A, B = ([skin_at(LINES, x, r, s, o) for r in rows] for o in (0.022, 0.045))
                n = len(rows)
                F = [[k, k + 1, n + k + 1, n + k] for k in range(n - 1)]
                want = 1 if x > 0.8 else -1
                p = np.cross(A[1] - A[0], B[0] - A[0])
                h.add(WHITE, A + B, F if p[0] * want > 0 else [f[::-1] for f in F], solid=False)
            sheet(h, DARK, LINES, [1.24, 0.36], [7, 16, 26, 36, 45], s, 0.053)
            sheet(h, GLASS, LINES, [1.205, 0.395], [9.4, 18, 26, 34, 42.6], s, 0.062)
            p = skin_at(LINES, 0.30, -6, s, 0.10)
            h.box(STEEL, p, (0.20, 0.035, 0.025), 0.006)
            for x in (0.22, 0.38):
                h.box(STEEL, (x, p[1], p[2] - s * 0.022), (0.02, 0.03, 0.05))
    # --- rotor on its mast: blades hang a little when it stands
    with h.move('rotor', 'spin', (0, MAST, 0), Y), h.on(tag='rotor'):
        h.lathe(STEEL, (0, MAST, 0), Y, [(0.075, -0.42), (0.075, -0.16), (0.16, -0.14), (0.17, -0.02), (0.13, 0.06), (0.10, 0.13), (0.03, 0.17)], 16)
        h.lathe(DARK, (0, MAST - 0.30, 0), Y, [(0.20, -0.02), (0.23, 0.0), (0.23, 0.05), (0.20, 0.07)], 18)
        for k in range(BLADES):
            t = 2 * PI * k / BLADES + 0.3
            e, f = vec((math.cos(t), 0, math.sin(t))), vec((-math.sin(t), 0, math.cos(t)))
            blade(h, vec((0, MAST - 0.02, 0)), e, f, vec(Y), 0.16, ROTOR, 0.40, 0.045, 0.30)
            h.rod(STEEL, vec((0, MAST - 0.26, 0)) + e * 0.21 + f * 0.03, vec((0, MAST - 0.05, 0)) + e * 0.42 + f * 0.15, 0.014, 6)
    with h.move('tail_rotor', 'spin', (-7.20, 3.28, 0.26), Z), h.on(tag='tailrotor'):
        h.lathe(STEEL, (-7.20, 3.28, 0.26), Z, [(0.03, -0.06), (0.09, -0.04), (0.09, 0.04), (0.03, 0.08)], 14)
        for k in range(4):
            t = PI / 2 * k + 0.4
            blade(h, vec((-7.20, 3.28, 0.26)), vec((math.cos(t), math.sin(t), 0)), vec((-math.sin(t), math.cos(t), 0)), vec(Z), 0.05, 1.12, 0.17, 0.022, 0.0, n=3)
    with h.move('lamp_beacon', 'lamp', (-1.55, 3.12, 0), Y, [0.0, 1.0]), h.on(tag='beacon'):
        h.lathe(RED, (-1.55, 3.12, 0), Y, [(0.055, 0.0), (0.055, 0.06), (0.04, 0.10), (0.01, 0.115)], 14)
        h.lathe(RED, (-0.2, 0.46, 0), NY, [(0.055, 0.0), (0.05, 0.05), (0.01, 0.085)], 12)
    with h.move('chocks', 'slide', (WHEEL[0], 0, 0), Y, [0.0, 1.0]), h.on(tag='chocks'):
        for s in (-1, 1):
            for d in (-1, 1):
                x = WHEEL[0] + d * 0.27
                h.cast(YEL, [(x - d * 0.10, 0.0), (x + d * 0.16, 0.0), (x + d * 0.10, 0.10), (x - d * 0.02, 0.17), (x - d * 0.06, 0.15)], s * WHEEL[2] - 0.15, s * WHEEL[2] + 0.15, 'z', 0.01, 1, 0.008)
            z = s * (WHEEL[2] + 0.18)
            h.hose([(WHEEL[0] - 0.33, 0.07, z), (WHEEL[0], 0.012, z + s * 0.05), (WHEEL[0] + 0.33, 0.07, z)], 0.010, 5, 3, ends=False, mat=RED)
    for name, p in (('rotor', (0.0, MAST + 0.45, 0.0)), ('tail', (-7.2, 3.9, 0.0)), ('door_l', (0.8, 2.0, -1.25)), ('door_r', (0.8, 2.0, 1.25)), ('wheels', (WHEEL[0], 0.75, 1.7)), ('nose', (4.0, 2.05, 0.0)), ('beacon', (-1.55, 3.45, 0.0))):
        h.anchor(name, p)
    h.view = {'az': 0.7, 'el': 0.25, 'dist': 15.0, 'target': [-1.2, 1.7, 0]}
    h.extra = {'heli': {'rotor': [0, MAST, 0], 'radius': ROTOR, 'door': [0.8, 0.63, 1.1], 'nose': 4.42, 'tail': -7.7}}
    return h.finish(out, refine=0.18)


def wheel(h, c, r, w):
    h.lathe(DARK, c, Z, [(r * 0.55, -w * 0.3), (r * 0.60, -w / 2), (r * 0.88, -w / 2), (r, -w * 0.30), (r, w * 0.30), (r * 0.88, w / 2), (r * 0.60, w / 2), (r * 0.55, w * 0.3)], 20, caps=False)
    h.lathe(WHITE, c, Z, [(0.02, -w * 0.40), (r * 0.56, -w * 0.34), (r * 0.56, w * 0.34), (0.02, w * 0.40)], 14)


def blade(h, c, e, f, up, r0, r1, chord, thick, droop, n=6):
    """A blade along e with its width along f; it hangs down by droop at the end when nothing turns."""
    prof = [(-0.70, 0.0), (-0.30, 0.42), (0.10, 0.50), (0.24, 0.26), (0.30, 0.0), (0.24, -0.20), (0.0, -0.32), (-0.30, -0.26)]  # share of the width, of the thickness

    def ring(r, k=1.0, t=1.0):
        q = c + e * r - up * droop * (r / r1) ** 2
        return [q + f * chord * k * a + up * thick * t * b for a, b in prof]
    inner = r0 + (r1 - r0) * 0.13
    h.skin(GREY, [ring(r0, 0.30, 1.2), ring(inner * 0.72, 0.34, 1.1), ring(inner, 1.0)], smooth=40)
    rs = [inner + (r1 * 0.94 - inner) * k / n for k in range(n + 1)]
    h.skin(DARK, [ring(r) for r in rs], smooth=40)
    h.skin(YEL, [ring(r1 * 0.94), ring(r1)], smooth=40)


# ------------------------------------------------------------------ gear of the helideck
DECK_Y, POST_Y = 21.9, 20.9  # the deck, and the platform beside it on which the crew stands (build_platform.py)
CX, RIM = 28.45, 10.6
MON = ((18.05, 2.75), (18.05, -4.60))  # x, z of the monitors


def helideck_gear(out):
    h = Hero('helideck_gear', 'Foam monitors, red lights and rescue box of the helideck', floor=POST_Y)
    y = POST_Y
    with h.on(tag='pipe'):
        # pipe along the edge: up through the grating, to both monitors, with the valve between them at the height of a hand
        X0, LOW, HIGH = 18.24, y + 0.13, y + 0.88
        h.tube(RED, [(X0, y - 1.5, 2.20), (X0, LOW, 2.20), (X0, LOW, 2.0), (X0, HIGH, 2.0), (X0, HIGH, 1.78)], 0.048, 12, 0.09, 3)
        h.tube(RED, [(X0, HIGH, 1.42), (X0, HIGH, 1.22), (X0, LOW, 1.22), (X0, LOW, MON[1][1]), (MON[1][0], LOW, MON[1][1])], 0.048, 12, 0.09, 3)
        h.tube(RED, [(X0, LOW, 1.22), (X0 - 0.10, LOW, 1.32), (X0 - 0.10, LOW, MON[0][1]), (MON[0][0], LOW, MON[0][1])], 0.048, 12, 0.09, 3)
        h.lathe(DARK, (X0, HIGH, 1.60), Z, [(0.05, -0.20), (0.085, -0.20), (0.085, -0.17), (0.06, -0.16), (0.075, -0.08), (0.08, 0.0), (0.075, 0.08), (0.06, 0.16), (0.085, 0.17), (0.085, 0.20), (0.05, 0.20)], 16)
        h.lathe(STEEL, (X0, HIGH, 1.60), NX, [(0.035, 0.06), (0.035, 0.115), (0.022, 0.125)], 12)
        for z in (2.0, 1.22, -0.8, -3.75):
            h.bar(DARK, (X0, y, z), (X0, LOW, z), 0.04, 0.05)
    with h.move('foam', 'lever', (X0 - 0.13, HIGH, 1.60), X, [0.0, round(PI / 2, 4)]), h.on(tag='pipe'):  # straight up: shut; along the pipe: open
        h.disc(YEL, (X0 - 0.13, HIGH, 1.60), X, 0.040, -0.012, 0.012, 14, 0.004)
        h.bar(YEL, (X0 - 0.13, HIGH, 1.60), (X0 - 0.13, HIGH + 0.18, 1.60), 0.034, 0.012, X)
        h.rod(RUB, (X0 - 0.13, HIGH + 0.15, 1.60), (X0 - 0.13, HIGH + 0.31, 1.60), 0.016, 10)
    for k, (mx, mz) in enumerate(MON):
        with h.on(tag='monitor'):
            h.lathe(RED, (mx, y, mz), Y, [(0.15, 0.0), (0.15, 0.02), (0.055, 0.03), (0.055, 0.86), (0.085, 0.87), (0.085, 0.91), (0.05, 0.92)], 16)
            h.bolts(STEEL, (mx, y + 0.02, mz), Y, 0.12, 6, 0.010, 0.012)
        with h.move(f'aim{k + 1}', 'lever', (mx, y + 0.92, mz), Y, [-0.7, 0.7]), h.on(tag='monitor'):
            t = y + 0.92
            h.lathe(DARK, (mx, t, mz), Y, [(0.085, 0.0), (0.085, 0.10), (0.055, 0.12)], 16)
            h.tube(RED, [(mx, t + 0.05, mz), (mx, t + 0.20, mz), (mx - 0.10, t + 0.30, mz), (mx + 0.05, t + 0.42, mz), (mx + 0.40, t + 0.50, mz)], 0.050, 12, 0.10, 3)
            d = unit((0.35, 0.08, 0))
            q = vec((mx + 0.40, t + 0.50, mz))
            h.lathe(YEL, q, d, [(0.055, -0.02), (0.066, 0.0), (0.066, 0.10), (0.050, 0.14), (0.044, 0.42), (0.078, 0.62), (0.072, 0.63), (0.036, 0.44)], 18)
            h.tube(DARK, [(mx - 0.02, t + 0.36, mz), (mx - 0.42, t + 0.24, mz)], 0.014, 7, 0.02, 1, True)
            h.rod(DARK, (mx - 0.42, t + 0.24, mz - 0.17), (mx - 0.42, t + 0.24, mz + 0.17), 0.015, 8)
        h.anchor(f'monitor{k + 1}', (mx, y + 1.75, mz))
    # --- red lights at the edge of the deck: they mean "do not land"
    lights = [(18.86, 3.55), (18.86, -3.70), (CX + 9.72, 3.55), (CX + 9.72, -3.55)]
    with h.on(tag='lights'):
        for x, z in lights:
            h.lathe(DARK, (x, DECK_Y, z), Y, [(0.10, 0.0), (0.10, 0.02), (0.05, 0.03), (0.05, 0.06), (0.085, 0.07), (0.085, 0.10)], 14)
            h.lathe(STEEL, (x, DECK_Y + 0.212, z), Y, [(0.02, 0.0), (0.085, 0.0), (0.075, 0.03), (0.01, 0.035)], 14)
    with h.move('lamp_red', 'lamp', (lights[0][0], DECK_Y + 0.10, lights[0][1]), Y, [0.0, 1.0]), h.on(tag='lights'):
        for x, z in lights:
            h.lathe(RED, (x, DECK_Y + 0.10, z), Y, [(0.078, 0.0), (0.082, 0.02), (0.082, 0.10), (0.074, 0.12)], 16)
    # --- box with rescue tools at the wall side, extinguisher beside it
    with h.on(tag='rescue'):
        h.box(YEL, (16.42, y + 0.36, 0.75), (0.36, 0.68, 1.10), 0.02, 2)
        h.box(YEL, (16.44, y + 0.715, 0.75), (0.42, 0.04, 1.16), 0.012)
        h.box(DARK, (16.42, y + 0.02, 0.75), (0.30, 0.04, 1.0))
        for z in (0.45, 1.05):
            h.box(STEEL, (16.61, y + 0.60, z), (0.02, 0.10, 0.05), 0.004)
        cross = [(-0.03, -0.09), (0.03, -0.09), (0.03, -0.03), (0.09, -0.03), (0.09, 0.03), (0.03, 0.03), (0.03, 0.09), (-0.03, 0.09), (-0.03, 0.03), (-0.09, 0.03), (-0.09, -0.03), (-0.03, -0.03)]
        h.cast(WHITE, [(0.75 + a, y + 0.38 + b) for a, b in cross], 16.598, 16.605, 'x')
        h.lathe(RED, (16.42, y, -0.10), Y, [(0.09, 0.0), (0.10, 0.02), (0.10, 0.52), (0.07, 0.60), (0.03, 0.62), (0.03, 0.68)], 16)
        h.hose([(16.42, y + 0.66, -0.10), (16.54, y + 0.62, -0.12), (16.55, y + 0.25, -0.12)], 0.013, 6, 3, ends=False)
    # --- what must not lie here: a crumpled sheet over a small crate
    lx, lz = 24.2, 4.9
    with h.move('loose', 'slide', (lx, DECK_Y, lz), Y, [0.0, 1.0]), h.on(tag='loose'):
        h.box(ORANGE, (lx, DECK_Y + 0.13, lz), (0.52, 0.26, 0.38), 0.012)
        n, V, F = 9, [], []
        for i in range(n):
            for k in range(n):
                u, v = -0.95 + 1.9 * i / (n - 1), -0.72 + 1.44 * k / (n - 1)
                over = max(0.0, 1 - max(abs(u) / 0.42, abs(v) / 0.34)) ** 0.35 if max(abs(u) / 0.42, abs(v) / 0.34) < 1 else 0.0
                wave = 0.055 * (1 + math.sin(u * 7.1 + v * 3.3) * math.cos(v * 8.7 - u * 2.0)) + 0.02 * math.sin(u * 17 + v * 11)
                V.append((lx + u + 0.05 * math.sin(v * 5), DECK_Y + 0.02 + max(0.0, wave) + 0.27 * over, lz + v + 0.05 * math.sin(u * 6)))
        for i in range(n - 1):
            for k in range(n - 1):
                F.append([n * i + k, n * i + k + 1, n * i + n + k + 1, n * i + n + k])
        h.add(BLUE, V, F, solid=False, smooth=35)
        h.add(BLUE, [(a, b - 0.012, c) for a, b, c in V], [f[::-1] for f in F], solid=False, smooth=35)
    for name, p in (('foam', (X0 - 0.13, HIGH + 0.36, 1.60)), ('light', (18.86, DECK_Y + 0.42, 3.55)), ('loose', (lx, DECK_Y + 0.75, lz)), ('rescue', (16.45, y + 0.95, 0.75))):
        h.anchor(name, p)
    h.view = {'az': -PI / 2, 'el': 0.35, 'dist': 6.0, 'target': [18.0, y + 0.9, 0.6]}
    return h.finish(out, refine=0.12)


MODELS = {'helicopter': helicopter, 'helideck_gear': helideck_gear}

if __name__ == '__main__':
    for name, build in MODELS.items():
        if not ONLY or name in ONLY:
            build(OUT)
