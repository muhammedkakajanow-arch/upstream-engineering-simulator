"""Working tools on the drill floor (ROADMAP 1f.2): iron roughneck, tongs, slips, air winch, mats.

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_c.py [output_dir]   # default public/assets3d/equipment

Output: drill_floor.glb and drill_floor.json (schema use.equipment/1, equip_info.py). The set stands on
the drill floor of rig_main.glb and replaces nothing; it is shown whenever the viewer is near.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). Generic tools with the right working principle; no dimension
is a specification, no manufacturer's product is reproduced, no third-party geometry is used.
"""
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
OUT = os.path.abspath(_args[0]) if _args else os.path.normpath(os.path.join(HERE, '../../public/assets3d/equipment'))
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0], OUT]

import bpy  # noqa: E402,F401  (must precede mathutils)

from hero_mesh import PI, Y, Z, Hero, vec  # noqa: E402

YEL, RED, GREY, DARK = 'Paint_Yellow', 'Paint_Red', 'Paint_Grey', 'Paint_Dark'
STEEL, RUB, WIRE, CHR = 'Steel_Bare', 'Rubber', 'Wire', 'Chrome'
FLOOR = 7.0


def sector(h, mat, r0, r1, a0, a1, y0, y1, n=16, b=0.01):
    """Part of a heavy ring around +Y between the angles a0 and a1, with chamfered rims."""
    rings = []
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        prof = [(r0, y0), (r1 - b, y0), (r1, y0 + b), (r1, y1 - b), (r1 - b, y1), (r0, y1)]
        rings.append([(r * math.cos(a), y, r * math.sin(a)) for r, y in prof])
    h.skin(mat, rings, True, True)


def jaw(h, mat, y, t, reach=0.0, R=0.36, gap=0.13):
    """Wrench body open towards the pipe (local +X): block with a throat, dies and pins."""
    a0 = math.asin(gap / 0.17)
    throat = [(0.17 * math.cos(a), 0.17 * math.sin(a)) for a in [a0 + (2 * PI - 2 * a0) * k / 14 for k in range(15)]]
    body = [(0.30, gap), (0.34, 0.27), (0.12, 0.40), (-0.30, 0.40), (-0.52, 0.27), (-0.52, -0.27), (-0.30, -0.40), (0.12, -0.40), (0.34, -0.27), (0.30, -gap)]
    h.cast(mat, [(x + reach, z) for x, z in body + throat[::-1]], y - t / 2, y + t / 2, 'y', 0, 1, 0.014, 1)
    for s in (-1, 1):
        h.disc(STEEL, (reach + 0.05, y, s * 0.29), Y, 0.055, -t / 2 - 0.02, t / 2 + 0.02, 16, 0.006)
        h.disc(STEEL, (reach - 0.36, y, s * 0.2), Y, 0.04, -t / 2 - 0.016, t / 2 + 0.016, 14, 0.005)
        h.box(DARK, (reach + 0.12, y, s * 0.165), (0.12, t * 0.72, 0.05), 0.006)  # die blocks
    h.box(DARK, (reach - 0.185, y, 0), (0.05, t * 0.72, 0.12), 0.006)


def iron_roughneck(h):
    """Pedestal, folding arm and the wrench head, parked a little back from the pipe."""
    base = (-1.86, FLOOR, -2.0)
    d = vec((-base[0], 0, -base[2]))
    d = d / math.sqrt(float(d.dot(d)))
    with h.at(base, tuple(d), Y), h.on(tag='roughneck'):
        # pedestal with anchor bolts and slew bearing
        h.box(DARK, (0, 0.02, 0), (0.86, 0.04, 0.86), 0.006)
        for sx in (-1, 1):
            for sz in (-1, 1):
                h.nut(STEEL, (sx * 0.36, 0.04, sz * 0.36), Y, 0.03, 0.03, stud=0.04)
        h.box(RED, (0, 0.80, 0), (0.36, 1.52, 0.36), 0.02, 2)
        for s in (-1, 1):
            h.gusset(RED, (s * 0.18, 0.04, 0), (0, 0.34, 0), (s * 0.2, 0, 0), 0.02)
            h.gusset(RED, (0, 0.04, s * 0.18), (0, 0.34, 0), (0, 0, s * 0.2), 0.02)
        h.disc(STEEL, (0, 1.56, 0), Y, 0.24, 0, 0.05, 28, 0.006)
        h.bolts(STEEL, (0, 1.61, 0), Y, 0.2, 12, 0.014, 0.014)
        h.box(RED, (0, 1.78, 0), (0.42, 0.34, 0.46), 0.02, 2)
        h.eye(RED, (0, 1.95, 0), Z, 0.06, 0.025)
        # folding arm: two pairs of parallel links and the lift cylinder
        for s in (-1, 1):
            for y0, y1 in ((1.86, 1.62), (1.70, 1.46)):
                h.bar(RED, (0.12, y0, s * 0.27), (0.92, y1, s * 0.27), 0.03, 0.09, b=0.006)
            for x, y in ((0.12, 1.86), (0.12, 1.70), (0.92, 1.62), (0.92, 1.46)):
                h.disc(STEEL, (x, y, s * 0.27), (0, 0, s), 0.045, -0.03, 0.035, 14, 0.005)
        h.rod(DARK, (0.1, 1.2, 0), (0.5, 1.44, 0), 0.052, 16, 0.008)
        h.rod(CHR, (0.5, 1.44, 0), (0.86, 1.655 - 0.15, 0), 0.028, 14)
        h.disc(STEEL, (0.18, 1.2, 0), Z, 0.05, -0.09, 0.09, 14, 0.006)
        # carriage frame with four guide columns
        cx = 1.32
        for sz in (-1, 1):
            h.box(RED, (cx - 0.42, 1.18, sz * 0.27), (0.09, 1.36, 0.11), 0.012)
            h.rod(CHR, (cx - 0.31, 0.62, sz * 0.20), (cx - 0.31, 1.78, sz * 0.20), 0.026, 14)
        for y in (0.56, 1.84):
            h.box(RED, (cx - 0.36, y, 0), (0.26, 0.09, 0.72), 0.012)
        h.box(RED, (cx - 0.42, 1.2, 0), (0.05, 1.1, 0.44), 0.006)
        # lower (backup) wrench, upper (torque) wrench, spinner with four rollers
        jaw(h, RED, 0.80, 0.20, cx + 0.12)
        jaw(h, RED, 1.13, 0.20, cx + 0.12)
        for s in (-1, 1):  # torque cylinders between the wrenches
            h.rod(DARK, (cx - 0.2, 0.965, s * 0.46), (cx + 0.12, 0.965, s * 0.46), 0.05, 16, 0.008)
            h.rod(CHR, (cx + 0.12, 0.965, s * 0.46), (cx + 0.34, 0.965, s * 0.46), 0.024, 12)
            h.box(RED, (cx - 0.24, 0.94, s * 0.45), (0.1, 0.36, 0.1), 0.01)
            h.box(RED, (cx + 0.34, 1.02, s * 0.45), (0.08, 0.32, 0.09), 0.01)
        sy = 1.56
        h.cast(DARK, [(cx - 0.3, -0.34), (cx + 0.2, -0.34), (cx + 0.3, -0.24), (cx + 0.3, -0.12), (cx - 0.08, -0.12), (cx - 0.08, 0.12), (cx + 0.3, 0.12), (cx + 0.3, 0.24), (cx + 0.2, 0.34), (cx - 0.3, 0.34)], sy - 0.05, sy + 0.05, 'y', 0, 1, 0.01, 1)
        for sx in (-0.02, 0.24):
            for s in (-1, 1):
                h.lathe(STEEL, (cx + sx, sy + 0.05, s * 0.205), Y, [(0.075, 0), (0.075, 0.03), (0.066, 0.04), (0.066, 0.2), (0.075, 0.21), (0.075, 0.24)], 18)
                h.disc(DARK, (cx + sx, sy + 0.29, s * 0.205), Y, 0.06, 0, 0.14, 16, 0.01)
        # hydraulic hoses
        for k in range(5):
            z = -0.12 + 0.06 * k
            h.hose([(-0.16, 1.5 - 0.05 * k, z), (-0.42, 1.55, z * 1.4), (-0.44, 2.05 + 0.03 * k, z * 1.3), (0.1, 2.22 + 0.03 * k, z), (0.62, 2.02 + 0.02 * k, z), (cx - 0.44, 1.92, z)], 0.016, 7, 4)
        # side console: three gauges, valve bank, name plate
        h.box(GREY, (0.36, 0.98, 0.40), (0.42, 0.52, 0.2), 0.016)
        h.bar(DARK, (0.36, 0.98, 0.18), (0.36, 0.98, 0.32), 0.08, 0.2)
        for k in range(3):
            h.disc(STEEL, (0.23 + 0.13 * k, 1.14, 0.5), Z, 0.052, 0, 0.022, 18, 0.005)
            h.disc(GREY, (0.23 + 0.13 * k, 1.14, 0.5), Z, 0.043, 0.02, 0.026, 18)
            h.box(RED, (0.23 + 0.13 * k, 1.155, 0.528), (0.006, 0.045, 0.004))
        for k in range(5):
            x = 0.2 + 0.08 * k
            h.box(DARK, (x, 0.93, 0.515), (0.05, 0.07, 0.03), 0.004)
            h.rod(STEEL, (x, 0.95, 0.53), (x, 1.03, 0.585), 0.007, 6)
            h.disc(DARK, (x, 1.035, 0.589), Y, 0.015, -0.012, 0.014, 8)
        h.plate_label((0.36, 0.79, 0.5), Z, 0.2, 0.08)
        h.anchor('roughneck', (cx, 2.35, 0))
    # hoses over the floor to the edge, with a cable ramp
    for k in range(3):
        o = 0.06 * k
        h.hose([(-1.9 - o, 7.2, -2.2), (-2.05 - o, 7.036, -2.5 - o), (-1.6 - o, 7.032, -3.7), (-1.9 - o, 7.032, -5.0), (-1.75 - o, 7.036, -6.3)], 0.02, 6, 4, ends=False)


def tongs(h, at, yaw, top):
    """Manual rotary tongs, parked: jaws, long lever, hanger and suspension line."""
    x = (math.cos(yaw), 0, math.sin(yaw))
    with h.at(at, x, Y), h.on(tag='tongs'):
        sector(h, DARK, 0.115, 0.2, 0.55, 2.95, -0.075, 0.075, 10)
        sector(h, DARK, 0.115, 0.2, 2.85, 5.6, -0.062, 0.062, 11)
        sector(h, STEEL, 0.095, 0.116, 0.75, 1.9, -0.05, 0.05, 5, 0.004)
        sector(h, STEEL, 0.095, 0.116, 4.2, 5.4, -0.05, 0.05, 5, 0.004)
        for a in (1.3, 2.9, 4.4):
            h.disc(STEEL, (0.165 * math.cos(a), 0, 0.165 * math.sin(a)), Y, 0.034, -0.095, 0.095, 12, 0.005)
        h.cast(DARK, [(-0.12, -0.07), (-0.95, -0.045), (-1.22, -0.05), (-1.22, 0.05), (-0.95, 0.045), (-0.12, 0.07)], -0.035, 0.035, 'y', 0, 1, 0.008, 1)
        h.ringbar(STEEL, (-1.25, 0, 0), Y, 0.05, 0.012, 14, 6)
        h.ringbar(DARK, (-0.1, 0.19, 0), Z, 0.12, 0.014, 16, 6, 0.0, PI)
        h.rod(WIRE, (-0.1, 0.31, 0), (-0.1, top - at[1], 0), 0.008, 5)
        h.hose([(-1.28, 0, 0), (-1.45, -0.3, 0.1), (-1.6, -0.85, 0.3), (-1.75, 7.03 - at[1], 0.55)], 0.009, 5, 3, ends=False, mat=WIRE)


def slips(h, at):
    """Rotary slips laid aside: three hinged segments with handles."""
    with h.at(at), h.on(tag='slips'):
        for k in range(3):
            a0 = k * 2 * PI / 3 + 0.06
            a1 = (k + 1) * 2 * PI / 3 - 0.06
            rings = []
            for r0, r1, y in ((0.08, 0.125, 0.0), (0.08, 0.19, 0.26), (0.08, 0.205, 0.28), (0.08, 0.205, 0.33)):
                o = [(r1 * math.cos(a), y, r1 * math.sin(a)) for a in [a0 + (a1 - a0) * i / 5 for i in range(6)]]
                i_ = [(r0 * math.cos(a), y, r0 * math.sin(a)) for a in [a1 - (a1 - a0) * i / 5 for i in range(6)]]
                rings.append(o + i_)
            h.skin(STEEL, rings, True, True)
            m = (a0 + a1) / 2
            u = (math.cos(m), 0, math.sin(m))
            p = vec(u) * 0.17
            h.tube(RED, [tuple(p + vec((0, 0.32, 0))), tuple(p + vec((0, 0.52, 0)) + vec(u) * 0.05), tuple(vec(u) * 0.36 + vec((0, 0.56, 0)))], 0.013, 8, 0.05, 3, caps=True)
        h.anchor('slips', (0, 0.62, 0))


def winch(h, at, yaw, top):
    """Air winch (tugger) on its stand, line up to a sheave in the mast."""
    with h.at(at, (math.cos(yaw), 0, math.sin(yaw)), Y), h.on(tag='winch'):
        h.box(DARK, (0, 0.03, 0), (0.7, 0.06, 0.95), 0.006)
        for s in (-1, 1):
            h.box(YEL, (0, 0.24, s * 0.36), (0.5, 0.4, 0.05), 0.01)
            h.disc(YEL, (0, 0.55, s * 0.36), Z, 0.30, -0.02, 0.02, 28, 0.006)
            h.bolts(STEEL, (0, 0.55, s * 0.382), (0, 0, s), 0.22, 8, 0.014, 0.014)
        h.lathe(DARK, (0, 0.55, -0.34), Z, [(0.13, 0), (0.13, 0.68)], 24)
        for k in range(15):  # rope lay on the drum
            h.ringbar(WIRE, (0, 0.55, -0.31 + 0.0435 * k), Z, 0.165, 0.022, 22, 5)
        h.lathe(YEL, (0, 0.55, 0.38), Z, [(0.2, 0), (0.2, 0.14), (0.17, 0.18), (0.17, 0.34), (0.1, 0.38)], 24)
        for k in range(5):
            a = k * 2 * PI / 5
            h.rod(DARK, (0.175 * math.cos(a), 0.55 + 0.175 * math.sin(a), 0.58), (0.175 * math.cos(a), 0.55 + 0.175 * math.sin(a), 0.72), 0.045, 10, 0.006)
        h.tube(STEEL, [(0.05, 0.85, 0.5), (0.05, 1.02, 0.5), (0.2, 1.02, 0.5)], 0.02, 8, 0.04, 3, caps=True)
        h.rod(RED, (0.0, 0.8, 0.44), (-0.22, 1.1, 0.44), 0.012, 8)
        h.rod(YEL, (-0.25, 0.7, -0.4), (0.25, 0.92, -0.4), 0.016, 8)
        h.hose([(0.2, 1.02, 0.5), (0.45, 0.98, 0.52), (0.55, 0.4, 0.6), (0.52, 0.07, 0.8), (0.42, 0.036, 1.6)], 0.022, 7, 4)
        h.rod(WIRE, (0.17, 0.6, 0.0), (0.02, top - at[1], 0.35), 0.008, 5)
        # guard over the drum
        for z in (-0.3, 0.0, 0.3):
            h.ringbar(YEL, (0, 0.55, z), Z, 0.34, 0.012, 14, 6, 0.4, 2.3)
        h.anchor('winch', (0, 1.25, 0))


def mats(h):
    """Anti-slip mats around the rotary table: bevelled tiles with round studs in rows."""
    with h.on(tag='mats'):
        t = 0.62
        for i in range(-2, 3):
            for j in range(-2, 3):
                if abs(i) < 2 and abs(j) < 2:
                    continue
                c = (i * t, FLOOR + 0.012, j * t)
                h.box(YEL, c, (t - 0.012, 0.024, t - 0.012), 0.006)
                for k in range(5):
                    z = c[2] - t / 2 + t * (k + 0.5) / 5
                    h.box(RUB, (c[0], FLOOR + 0.027, z), (t - 0.07, 0.008, 0.045), 0.003)


def small_things(h):
    with h.on(tag='tools'):
        # bucket with thread compound and brush
        with h.at((1.55, FLOOR, 2.45)):
            h.lathe(GREY, (0, 0, 0), Y, [(0.115, 0), (0.15, 0.3), (0.158, 0.3), (0.158, 0.31), (0.142, 0.31), (0.11, 0.02)], 22)
            h.disc(DARK, (0, 0.2, 0), Y, 0.135, 0, 0.01, 20)
            h.ringbar(STEEL, (0, 0.3, 0), (0.35, 0, 1), 0.155, 0.005, 16, 5, 0.0, PI)
            h.rod(YEL, (0.03, 0.18, 0.02), (0.14, 0.5, 0.05), 0.012, 8)
        # crossover subs and the safety valve in a rack
        with h.at((-0.55, FLOOR, 4.75)):
            h.box(DARK, (0, 0.04, 0), (1.5, 0.08, 0.5), 0.008)
            for s in (-1, 1):
                h.rod(YEL, (s * 0.7, 0.08, -0.2), (s * 0.7, 0.78, -0.2), 0.024, 8)
                h.rod(YEL, (s * 0.7, 0.08, 0.2), (s * 0.7, 0.78, 0.2), 0.024, 8)
                h.rod(YEL, (s * 0.7, 0.78, -0.2), (s * 0.7, 0.78, 0.2), 0.024, 8)
            for zz in (-0.2, 0.2):
                h.rod(YEL, (-0.7, 0.6, zz), (0.7, 0.6, zz), 0.02, 8)
            for k, (r, L) in enumerate(((0.085, 0.72), (0.1, 0.62), (0.075, 0.86), (0.09, 0.7))):
                x = -0.5 + 0.32 * k
                h.lathe(STEEL if k % 2 else DARK, (x, 0.08, 0), Y, [(r * 0.62, 0), (r * 0.72, 0.09), (r, 0.1), (r, L * 0.62), (r * 0.86, L * 0.68), (r * 0.86, L), (r * 0.5, L), (r * 0.5, L - 0.08)], 22)
            h.lathe(RED, (-0.5 + 0.32 * 3, 0.3, 0), Y, [(0.12, 0), (0.125, 0.01), (0.125, 0.18), (0.12, 0.19)], 22)
            h.rod(STEEL, (0.46, 0.4, 0.1), (0.46, 0.4, 0.22), 0.02, 8)
            h.rod(STEEL, (0.3, 0.4, 0.22), (0.62, 0.4, 0.22), 0.012, 8)
            h.anchor('subs', (0, 1.05, 0))
        # pipe elevator laid down
        with h.at((2.1, FLOOR + 0.1, 2.05)):
            sector(h, YEL, 0.11, 0.24, 0.12, 2 * PI - 0.12, -0.1, 0.1, 24, 0.016)
            for s in (-1, 1):
                h.lathe(YEL, (0, 0, s * 0.2), (0, 0, s), [(0.05, 0), (0.05, 0.12), (0.075, 0.13), (0.075, 0.16)], 14)
            h.tube(STEEL, [(0.23, 0, -0.06), (0.4, 0, -0.06), (0.4, 0, 0.06), (0.23, 0, 0.06)], 0.014, 7, 0.03, 3)
        # wash-down hose, coiled
        with h.at((3.6, FLOOR + 0.03, 4.9)):
            for k in range(4):
                h.ringbar(RUB, (0.02 * k, 0.045 * (k // 2), 0.015 * k), Y, 0.34 - 0.05 * (k % 2), 0.024, 26, 6)
            h.hose([(0.34, 0.0, 0), (0.6, 0, -0.35), (0.3, 0, -0.9), (-0.7, 0, -1.2), (-1.3, 0, -1.5)], 0.024, 7, 4, ends=False)
            h.lathe(STEEL, (-1.3, 0.0, -1.5), (-0.8, 0, -0.5), [(0.026, 0), (0.026, 0.1), (0.014, 0.24)], 10)
        # fire extinguisher bracket posts and lifting chain bucket are props elsewhere
    with h.on(tag='legs'):
        # shoes of the four mast legs: base plate, stiffeners, anchor bolts, pin with keeper plate
        for sx in (-1, 1):
            for sz in (-1, 1):
                c = (sx * 2.72, FLOOR, sz * 2.72)
                h.box(GREY, (c[0], FLOOR + 0.02, c[2]), (1.3, 0.04, 1.3), 0.008)
                for i in (-1, 1):
                    for j in (-1, 1):
                        h.nut(STEEL, (c[0] + i * 0.57, FLOOR + 0.04, c[2] + j * 0.57), Y, 0.034, 0.034, stud=0.05)
                    h.gusset(GREY, (c[0] + i * 0.47, FLOOR + 0.04, c[2]), (0, 0.3, 0), (i * 0.16, 0, 0), 0.025)
                    h.gusset(GREY, (c[0], FLOOR + 0.04, c[2] + i * 0.47), (0, 0.3, 0), (0, 0, i * 0.16), 0.025)
                for i in (-1, 1):
                    h.box(DARK, (c[0] + i * 0.35, FLOOR + 0.62, c[2]), (0.045, 0.5, 0.34), 0.008)
                h.rod(STEEL, (c[0] - 0.45, FLOOR + 0.70, c[2]), (c[0] + 0.45, FLOOR + 0.70, c[2]), 0.07, 18, 0.01)
                for i in (-1, 1):
                    h.bolts(STEEL, (c[0] + i * 0.373, FLOOR + 0.70, c[2]), (i, 0, 0), 0.125, 6, 0.014, 0.014)


def drill_floor(out):
    h = Hero('drill_floor', 'Tools on the drill floor', floor=FLOOR)
    mats(h)
    iron_roughneck(h)
    tongs(h, (-2.3, 8.15, 0.95), 2.2, 19.0)
    tongs(h, (2.35, 8.2, 1.15), 0.75, 19.0)
    slips(h, (0.35, FLOOR + 0.03, 1.62))
    winch(h, (2.2, FLOOR, 4.35), -PI / 2, 21.0)
    small_things(h)
    h.view = {'az': 0.9, 'el': 0.32, 'dist': 6.2, 'target': [-0.6, 8.0, -0.6]}
    h.extra = {'note': 'bounds without the lines that run up into the mast; replaces nothing'}
    return h.finish(out, rays=40, skip_bounds=(WIRE,), refine=0.09)


if __name__ == '__main__':
    drill_floor(OUT)
