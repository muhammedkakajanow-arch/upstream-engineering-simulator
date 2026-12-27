"""Close-up equipment models, part A: mud pump, shale shaker, BOP stack, cut-open BOP, BOP control
unit (ROADMAP 1e.4).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_a.py [output_dir] [model ...]
    # default output: public/assets3d/equipment, default models: all

Every model is written as <name>.glb and <name>.json (schema use.equipment/1, equip_info.py). It stands exactly
where build_rig.py puts the simple version of the machine (node group 'far_...'), which the app
hides while the close-up model is shown. The simple models define the walking grid, so a close-up
model stays inside the footprint of its simple version at the height of a person.

Moving parts: nodes 'move_<name>__<Material>', pivot = node origin, value 0 = the pose in the file.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). Generic machines that show the working principle and
the usual parts of their type. No manufacturer's design, no real dimension, rating or setting.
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

import bpy  # noqa: E402,F401
from mathutils import Vector  # noqa: E402

from equip_solid import (PI, X, Y, Z, Equip, bake, bar, block, bolt, bolts, circle, coil, cover, dial, disc, flange, frame, grip,  # noqa: E402
                         handwheel, hose, hull, lattice, loft, lug, member, pipe, pointer, rib, side, slab, sleeve, strip, torus, turn, wires, write)
from build_controls import board, line_sign  # noqa: E402

BLUE, GREY, RED, YELLOW, WHITE, STEEL, CHROME, RUBBER = 'Paint_Blue', 'Paint_Grey', 'Paint_Red', 'Paint_Yellow', 'Paint_White', 'Steel_Bare', 'Chrome', 'Rubber'
PLATE, GRATE, GREEN = 'Floor_Plate', 'Grating', 'Button_Green'


# -------------------------------------------------------------- shared fittings
def ibeam(a, mat, p, q, h, w, t=0.022):
    """Rolled section from p to q, p and q on the bottom centre line."""
    P, Q = Vector(p), Vector(q)
    for y in (t / 2, h - t / 2):
        member(a, mat, P + Y * y, Q + Y * y, w, t, 0.004)
    member(a, mat, P + Y * h / 2, Q + Y * h / 2, t * 0.8, h - t, 0)


def gate_valve(a, c, axis, stem, r, L, body=GREY, trim=RED, wheel=None, n=8, ends=(True, True), node=None, spokes=4):
    """Flanged gate valve, length L along 'axis'. Returns the centre of the handwheel."""
    C, d, s = Vector(c), Vector(axis).normalized(), Vector(stem).normalized()
    o = d.cross(s)
    block(a, body, C + s * r * 0.15, (r * 2.7, r * 3.1, r * 2.7), r * 0.32, 1, 0, d, s)
    bar(a, body, C - d * (L / 2 - 0.01), C + d * (L / 2 - 0.01), r * 1.3)
    t = r * 0.34
    for k, e in zip((-1, 1), ends):
        if e:
            bar(a, body, C + d * k * (L / 2 - t), C + d * k * L / 2, r * 1.9, 0.006)
            bolts(a, C + d * k * (L / 2 - t), d * -k, r * 1.55, n, r * 0.16)
    bar(a, body, C + s * r * 1.5, C + s * r * 2.3, r * 1.15)
    bar(a, body, C + s * r * 2.0, C + s * r * 2.75, r * 1.75, 0.006, both=True)
    bolts(a, C + s * r * 2.75, s, r * 1.45, 6, r * 0.17)
    for k in (-1, 1):
        member(a, trim, C + s * r * 2.7 + o * k * r * 0.75, C + s * r * 4.7 + o * k * r * 0.45, r * 0.5, r * 0.22, 0.003, up=o)
    bar(a, trim, C + s * r * 4.55, C + s * r * 5.1, r * 0.62, 0.004)
    bar(a, STEEL, C + s * r * 2.6, C + s * r * 6.5, r * 0.2, seg=8)
    W = C + s * r * 5.9
    if wheel:
        handwheel(a, trim, W, s, wheel, wheel * 0.085, spokes, 24 if wheel > 0.16 else 16, wheel * 0.18, r * 0.34)
    return W


def union(a, mat, c, axis, r, L=0.09):
    """Hammer union: nut with three lugs."""
    C, d = Vector(c), Vector(axis).normalized()
    bar(a, mat, C - d * L / 2, C + d * L / 2, r * 1.65, 0.006)
    bar(a, mat, C - d * L, C + d * L, r * 1.25, 0.004)
    for p in circle(C, d, r * 2.0, 3, 0.4):
        block(a, mat, p, (L * 0.62, r * 0.9, r * 0.75), 0.004, 1, 0, d, p - C)


def lever(a, mat, c, stem, along, L, w=0.035, t=0.012, grip_mat=None):
    """Flat hand lever on a stem at c."""
    C, s, u = Vector(c), Vector(stem).normalized(), Vector(along).normalized()
    bar(a, mat, C - s * 0.004, C + s * 0.026, w * 0.95, 0.003)
    k = 0.03
    pts = [C + s * 0.012, C + u * L * 0.2 + s * 0.012, C + u * L * 0.32 + s * (0.012 + k), C + u * L + s * (0.012 + k)]
    for p, q in zip(pts, pts[1:]):
        member(a, mat, p - (q - p).normalized() * 0.004, q + (q - p).normalized() * 0.004, w, t, 0.003, up=s)
    bar(a, grip_mat or mat, pts[-1] - u * L * 0.34, pts[-1] + u * 0.01, w * 0.5, 0.006)


def plate_blank(a, c, n, w=0.16, h=0.09, up=None):
    """Name plate without text."""
    u, v = frame(n, up)
    block(a, STEEL, Vector(c) + Vector(n) * 0.002, (w, h, 0.006), 0, xd=u, yd=v)


# =================================================================== 1. mud pump
def mud_pump():
    """Horizontal triplex pump on a skid; crank side west, fluid end east, belt drive south."""
    a = Equip(origin=(-14.0, 0.0, 22.0), floor=0.0)
    zs = (-0.65, 0.0, 0.65)
    AY = 1.25  # height of the rods

    # --- skid
    for s in (-1, 1):
        ibeam(a, GREY, (-3.5, 0, s * 1.25), (3.5, 0, s * 1.25), 0.35, 0.24)
        for x in (-2.55, -0.9, 0.55, 2.2):
            rib(a, GREY, (x, 0.03, s * 1.262), (x, 0.03, s * 1.36), (x, 0.32, s * 1.262))
    for x in (-3.3, -1.7, 0.0, 1.7, 3.3):
        member(a, GREY, (x, 0.18, -1.24), (x, 0.18, 1.24), 0.14, 0.3, 0)
    for s in (-1, 1):  # lifting pipes
        for z in (-0.95, 0.95):
            bar(a, GREY, (s * 3.28, 0.2, z), (s * 3.52, 0.2, z), 0.075, 0.006)
    block(a, PLATE, (0, 0.37, 0), (7.0, 0.04, 2.7), 0.006, 1, 1.0)

    # --- power end: welded frame with the hood over the bull gear
    hc, hr = (-0.3, 1.68), 1.02
    arc = [(hc[0] + hr * math.cos(math.radians(t)), hc[1] + hr * math.sin(math.radians(t))) for t in range(22, 166, 11)]
    outline = [(-1.6, 0.4), (1.0, 0.4), (1.0, 1.93), (0.7, 1.95)] + arc + [(-1.6, 1.42)]
    side(a, BLUE, outline, -1.0, 1.0, 0.035, 2, 1.0)
    for s in (-1, 1):  # foot flange with anchor bolts, split flange, stiffeners
        block(a, BLUE, (0.1, 0.415, s * 1.05), (3.5, 0.05, 0.16), 0.008)
        for x in (-1.5, -0.6, 0.25, 0.85, 1.4):
            bolt(a, (x, 0.44, s * 1.085), Y, 0.024, 0.03)
        member(a, BLUE, (-1.53, 1.604, s * 1.035), (0.97, 1.604, s * 1.035), 0.1, 0.068, 0.008)
        for k in range(7):
            bolt(a, (-1.4 + 0.366 * k, 1.638, s * 1.06), Y, 0.017, 0.018)
        for x in ((-1.5, -1.12, 0.3, 0.97) if s > 0 else (-1.12, -0.5, 0.52, 0.97)):
            rib(a, BLUE, (x, 1.57, s * 0.99), (x, 1.57, s * 1.085), (x, 0.44, s * 0.99), 0.022)
            block(a, BLUE, (x, 1.0, s * 1.015), (0.022, 1.14, 0.05), 0.003)
    for z in (-0.5, 0.5):  # welded bands on the hood
        for t0, t1 in zip(range(22, 160, 11), range(33, 171, 11)):
            p, q = ((hc[0] + (hr + 0.006) * math.cos(math.radians(t)), hc[1] + (hr + 0.006) * math.sin(math.radians(t)), z) for t in (t0, t1))
            member(a, BLUE, p, q, 0.07, 0.03, 0, up=Vector((p[0] - hc[0], p[1] - hc[1], 0)))
    t = math.radians(52)
    n = Vector((math.cos(t), math.sin(t), 0))
    P = Vector((*hc, 0)) + n * hr * 0.985
    cover(a, BLUE, P, n, 0.74, 0.46, 0.036, (4, 3), 0.014, 0.05, True, None, 0.035, 0.04)
    n = Vector((-0.55, 0.32, 0)).normalized()
    cover(a, BLUE, (-1.44, 1.69, 0), n, 1.3, 0.42, 0.02, (5, 2), 0.013, 0.05, True)
    cover(a, BLUE, (-1.6, 0.92, 0), -X, 1.3, 0.62, 0.02, (4, 3), 0.013, 0.05, True)
    bolt(a, (-1.6, 0.48, 0.55), -X, 0.03, 0.03)  # drain plug
    bar(a, STEEL, (-1.59, 0.98, 0.82), (-1.625, 0.98, 0.82), 0.04)  # oil level glass
    for x in (-0.95, 0.35):
        for s in (-1, 1):
            y = hc[1] + math.sqrt(hr ** 2 - (x - hc[0]) ** 2)
            lug(a, BLUE, (x, y + 0.07, s * 0.86), Z, Y, 0.06, 0.03, 0.5, 0.14)
    bar(a, STEEL, (-0.3, 2.68, 0.0), (-0.3, 2.78, 0.0), 0.035)  # breather
    turn(a, STEEL, (-0.3, 2.77, 0.0), Y, [(0.05, 0), (0.085, 0.01), (0.085, 0.05), (0.04, 0.085)], 10)
    # crosshead covers: three on top, one on each side
    for z in zs:
        cover(a, BLUE, (0.85, 1.935, z), Y, 0.5, 0.25, 0.016, (2, 2), 0.013, 0.03, True, X, 0.024, 0.02)
    for s in (-1, 1):
        cover(a, BLUE, (0.72, 1.12, s * 1.0), Z * s, 0.36, 0.66, 0.022, (2, 4), 0.013, 0.05, True)
        cover(a, BLUE, (-0.02 if s < 0 else 0.12, 1.86, s * 1.0), Z * s, 0.62, 0.34, 0.018, (3, 2), 0.012, 0.05)
    plate_blank(a, (0.72, 1.76, 1.0), Z, 0.2, 0.11)
    # bearing housings, seen from the north
    for x, y, r, k, d in ((0.02, AY, 0.34, 8, 0.1), (-0.8, 1.3, 0.2, 6, 0.08)):
        bar(a, BLUE, (x, y, -0.98), (x, y, -1.0 - d * 0.5), r, 0)
        bar(a, BLUE, (x, y, -1.0 - d * 0.5), (x, y, -1.0 - d), r * 0.86, 0.008)
        bolts(a, (x, y, -1.0 - d), -Z, r * 0.72, k, 0.015)
        bar(a, BLUE, (x, y, -1.0 - d), (x, y, -1.03 - d), r * 0.45, 0.008)
    bar(a, BLUE, (-0.72, 1.3, 0.98), (-0.72, 1.3, 1.08), 0.2, 0.01)  # pinion bearing, drive side
    bar(a, STEEL, (-0.72, 1.3, 1.07), (-0.72, 1.3, 1.42), 0.055, 0.004)
    # steps on the frame
    for y in (0.75, 1.15):
        pipe(a, STEEL, [(-1.56, y, -0.99), (-1.56, y, -1.12), (-1.24, y, -1.12), (-1.24, y, -0.99)], 0.013, None, 0.04, 2)
    # lubrication: pump, two filters, pipework
    block(a, GREY, (-0.75, 0.43, -1.21), (0.95, 0.05, 0.26), 0.008)
    bar(a, GREY, (-1.18, 0.58, -1.21), (-0.88, 0.58, -1.21), 0.095, 0.012)
    bar(a, GREY, (-1.23, 0.58, -1.21), (-1.17, 0.58, -1.21), 0.075, 0.01)
    for p in circle((-1.03, 0.58, -1.21), X, 0.1, 6, 0.2):
        member(a, GREY, p - X * 0.12, p + X * 0.12, 0.008, 0.026, 0, up=p - Vector((-1.03, 0.58, -1.21)))
    block(a, STEEL, (-0.79, 0.57, -1.21), (0.14, 0.15, 0.13), 0.012)
    for x in (-0.52, -0.34):
        bar(a, GREY, (x, 0.45, -1.21), (x, 0.8, -1.21), 0.068, 0.012)
        bar(a, GREY, (x, 0.8, -1.21), (x, 0.84, -1.21), 0.082, 0.006)
    pipe(a, STEEL, [(-0.72, 0.6, -1.21), (-0.52, 0.6, -1.21)], 0.014)
    pipe(a, STEEL, [(-0.52, 0.82, -1.21), (-0.34, 0.82, -1.21)], 0.014)
    pipe(a, STEEL, [(-0.34, 0.82, -1.16), (-0.34, 0.92, -1.06), (-0.34, 1.68, -1.06), (0.3, 1.72, -1.05), (0.98, 1.72, -1.05), (0.98, 1.92, -0.9)], 0.012, None, 0.06, 2)
    pipe(a, STEEL, [(-0.79, 0.52, -1.26), (-0.79, 0.52, -1.32), (-1.45, 0.52, -1.32), (-1.45, 0.52, -0.99)], 0.018, None, 0.06, 2)

    # --- rod chamber: open at the top so that rods and liners can be seen
    block(a, BLUE, (1.43, 0.53, 0), (0.88, 0.05, 2.0), 0.006, 1, 0.45)
    for s in (-1, 1):
        block(a, BLUE, (1.43, 0.73, s * 0.985), (0.9, 0.45, 0.035), 0.006, 1, 0.3)
        block(a, BLUE, (1.43, 0.965, s * 0.985), (0.9, 0.03, 0.08), 0.005)
        for x0, x1 in ((0.99, 1.26), (1.86, 1.6)):
            rib(a, BLUE, (x0, 0.97, s * 0.985), (x1, 0.97, s * 0.985), (x0, 1.5, s * 0.985), 0.03)
        bar(a, BLUE, (0.98, 1.68, s * 0.9), (1.86, 1.68, s * 0.9), 0.05)
        for x in (1.02, 1.8):
            bar(a, STEEL, (x, 1.68, s * 0.9), (x + 0.045, 1.68, s * 0.9), 0.078, seg=6)
    for z in (-0.325, 0.325):
        block(a, BLUE, (1.43, 0.72, z), (0.84, 0.36, 0.02), 0.003)
    block(a, BLUE, (1.875, 1.15, 0), (0.07, 1.3, 2.06), 0.012, 1, 0.7)
    for i, z in enumerate(zs, 1):
        # wiper box of the extension rod
        bar(a, BLUE, (0.98, AY, z), (1.03, AY, z), 0.15)
        bar(a, STEEL, (1.02, AY, z), (1.07, AY, z), 0.085, 0.006)
        # liner with retaining flange
        sleeve(a, STEEL, (1.5, AY, z), (1.86, AY, z), 0.13, 0.165)
        sleeve(a, STEEL, (1.7, AY, z), (1.75, AY, z), 0.16, 0.235, 0)
        bar(a, GREY, (1.85, AY, z), (1.755, AY, z), 0.245, 0.008)
        bolts(a, (1.7, AY, z), -X, 0.2, 6, 0.018)
        with a.move(f'rod{i}', 'slide', X, (1.27, AY, z), (-0.16, 0.16)):
            # polished extension rod, clamp, piston rod and piston in one material
            bar(a, CHROME, (0.72, AY, z), (1.27, AY, z), 0.055, seg=16)
            bar(a, CHROME, (1.225, AY, z), (1.315, AY, z), 0.098, seg=16)  # clamp
            for s in (-1, 1):
                block(a, CHROME, (1.27, AY + s * 0.098, z), (0.085, 0.035, 0.07), 0.005)
                bolt(a, (1.27, AY + s * 0.115, z), Y * s, 0.015, 0.018, CHROME)
            bar(a, CHROME, (1.3, AY, z), (1.72, AY, z), 0.036, seg=14)
            bar(a, CHROME, (1.68, AY, z), (1.7, AY, z), 0.06, seg=6)
            bar(a, CHROME, (1.7, AY, z), (1.78, AY, z), 0.127, 0.012)
    # rod washing line
    pipe(a, STEEL, [(1.38, 0.55, 0.9), (1.38, 1.62, 0.9), (1.38, 1.62, -0.75)], 0.014, None, 0.06, 2)
    for z in zs:
        pipe(a, STEEL, [(1.38, 1.62, z), (1.38, 1.52, z), (1.44, 1.46, z)], 0.011, None, 0.03, 1)

    # --- fluid end: three forged modules
    body = [(1.91, 0.88), (2.73, 0.88), (2.73, 0.99), (2.8, 1.05), (2.8, 1.45), (2.73, 1.51), (2.73, 1.82), (2.36, 1.82), (2.32, 1.72), (1.91, 1.72)]
    for z in zs:
        side(a, GREY, body, z - 0.275, z + 0.275, 0.026, 2)
        # cylinder-head cover with studs and plug
        bar(a, STEEL, (2.79, AY, z), (2.862, AY, z), 0.235, 0.01, 24)
        bolts(a, (2.862, AY, z), X, 0.194, 8, 0.026, 0.036)
        bar(a, STEEL, (2.86, AY, z), (2.9, AY, z), 0.125, 0.008, 18)
        bolt(a, (2.9, AY, z), X, 0.05, 0.035)
        # valve cover on top
        bar(a, STEEL, (2.14, 1.71, z), (2.14, 1.775, z), 0.185, 0.008, 18)
        bolts(a, (2.14, 1.775, z), Y, 0.152, 6, 0.023, 0.026)
        bar(a, STEEL, (2.14, 1.77, z), (2.14, 1.81, z), 0.095, 0.008)
        bolt(a, (2.14, 1.81, z), Y, 0.04, 0.03)
        # outlet neck
        bar(a, GREY, (2.55, 1.81, z), (2.55, 1.9, z), 0.165, 0.008)
        bolts(a, (2.55, 1.9, z), Y, 0.135, 6, 0.019)
        bar(a, GREY, (2.55, 1.89, z), (2.55, 2.3, z), 0.095)
        # inlet neck
        bar(a, GREY, (2.4, 0.62, z), (2.4, 0.84, z), 0.13)
        bar(a, GREY, (2.4, 0.835, z), (2.4, 0.885, z), 0.19, seg=20)
        for s in (-1, 1):  # nuts of the bolts that hold the module to the frame
            for y in (0.8, 1.62):
                bolt(a, (1.84, y, z + s * 0.24), -X, 0.032, 0.035)
    plate_blank(a, (2.735, 1.63, 0.0), X, 0.14, 0.08)

    # --- suction side
    sx, sy = 2.4, 0.62
    WHEEL_X = 3.4  # hand wheels end here, just short of the low platform (3.55)
    bar(a, GREY, (sx, sy, -0.86), (sx, sy, 1.18), 0.17, seg=20)
    bar(a, GREY, (sx, sy, 1.15), (sx, sy, 1.219), 0.255, 0.008, both=True)
    bolts(a, (sx, sy, 1.219), Z, 0.22, 8, 0.02)
    for z in (-0.32, 0.36):  # saddles
        block(a, GREY, (sx, 0.42, z), (0.3, 0.1, 0.1), 0.008)
    flange(a, GREY, (sx, sy, -0.86), Z, 0.17, 0.03, 8, 20, 0.262)
    turn(a, RUBBER, (sx, sy, -1.115), Z, [(0.2, 0.0), (0.2, 0.022), (0.168, 0.042), (0.208, 0.07), (0.208, 0.09), (0.17, 0.112), (0.208, 0.134), (0.208, 0.154),
                                          (0.168, 0.182), (0.2, 0.202), (0.2, 0.222)], 20)
    vz = -1.2
    for z0, z1 in ((-1.15, -1.115), (-1.285, -1.25)):
        bar(a, GREY, (sx, sy, z0), (sx, sy, z1), 0.262, 0.006)
    bar(a, GREY, (sx, sy, vz - 0.045), (sx, sy, vz + 0.045), 0.215, 0.008)
    for p in circle((sx, sy, vz), Z, 0.236, 6, PI / 6):
        bar(a, STEEL, p - Z * 0.115, p + Z * 0.115, 0.012, seg=4)
        for s in (-1, 1):
            bolt(a, p + Z * s * 0.085, Z * s, 0.02, 0.02)
    bar(a, GREY, (sx, sy, -1.44), (sx, sy, -1.28), 0.168)
    # long neck with a gear box: the wheel is within reach of someone on the low platform (1h.4)
    gy = 1.6
    bar(a, GREY, (sx, sy + 0.2, vz), (sx, gy - 0.09, vz), 0.045, 0, 10)
    block(a, GREY, (sx + 0.03, gy, vz), (0.22, 0.18, 0.2), 0.02)
    bar(a, STEEL, (sx + 0.13, gy, vz), (WHEEL_X - 0.02, gy, vz), 0.016, seg=8)
    bar(a, GREY, (sx + 0.13, gy, vz), (sx + 0.2, gy, vz), 0.034, seg=10)
    SW = Vector((WHEEL_X, gy, vz))
    with a.move('suction_valve', 'wheel', X, SW, (-2 * PI, 0)):
        handwheel(a, RED, SW, X, 0.17, 0.015, 3, 14, 0.03, 0.03)

    # --- discharge side
    mx, my = 2.55, 2.32
    bar(a, GREY, (mx, my, -0.76), (mx, my, 0.62), 0.115)
    for z in zs[:2]:
        bar(a, GREY, (mx, my, z - 0.16), (mx, my, z + 0.16), 0.148, 0.02)
    flange(a, GREY, (mx, my, -0.72), Z, 0.115, 0.036, 8, 16, 0.215, 0.019)
    dv = Vector((mx, my, -0.965))
    W = gate_valve(a, dv, Z, X, 0.1, 0.42, ends=(True, False))
    bar(a, STEEL, W, (WHEEL_X, my, W.z), 0.018, seg=8)
    W = Vector((WHEEL_X, my, W.z))
    with a.move('discharge_valve', 'wheel', X, W, (-2 * PI, 0)):
        handwheel(a, RED, W, X, 0.2, 0.017, 4, 20, 0.035, 0.036)
    # strainer cross
    cz = 0.75
    block(a, GREY, (mx, my, cz), (0.31, 0.31, 0.3), 0.03, 2)
    bar(a, GREY, (mx, my, 0.555), (mx, my, 0.602), 0.215, 0.006)
    bolts(a, (mx, my, 0.555), -Z, 0.178, 6, 0.019)
    bar(a, STEEL, (mx + 0.15, my, cz), (mx + 0.2, my, cz), 0.145, 0.008)  # strainer cover
    bolts(a, (mx + 0.2, my, cz), X, 0.116, 6, 0.018)
    grip(a, STEEL, (mx + 0.2, my, cz), X, Z, 0.09, 0.009, 0.05)
    # pulsation dampener
    for y0, y1 in ((2.47, 2.515), (2.52, 2.565)):
        bar(a, GREY if y0 < 2.5 else RED, (mx, y0, cz), (mx, y1, cz), 0.165, 0.006, 18)
    bolts(a, (mx, 2.565, cz), Y, 0.134, 6, 0.019)
    turn(a, RED, (mx, 2.56, cz), Y, [(0.1, 0), (0.1, 0.05), (0.2, 0.095), (0.32, 0.175), (0.395, 0.3), (0.415, 0.42), (0.395, 0.54), (0.36, 0.62), (0.3, 0.7), (0.262, 0.735), (0.262, 0.76)], 24)
    torus(a, RED, (mx, 2.98, cz), Y, 0.412, 0.011, 24, 3)
    bar(a, RED, (mx, 3.31, cz), (mx, 3.365, cz), 0.25, 0.01)
    bolts(a, (mx, 3.365, cz), Y, 0.205, 10, 0.02, 0.024, stud=True)
    bar(a, STEEL, (mx, 3.36, cz), (mx, 3.44, cz), 0.03, seg=6)
    bar(a, STEEL, (mx, 3.43, cz), (mx, 3.48, cz), 0.016, seg=8)
    for d in (X, Z):
        pipe(a, RED, [Vector((mx, 3.36, cz)) - d * 0.125, Vector((mx, 3.56, cz)) - d * 0.125, Vector((mx, 3.56, cz)) + d * 0.125, Vector((mx, 3.36, cz)) + d * 0.125], 0.013, None, 0.07, 2)
    # relief valve and its return line into the suction manifold
    rz = 1.075
    bar(a, GREY, (mx, my, 0.895), (mx, my, 0.935), 0.14, 0.005)
    bolts(a, (mx, my, 0.935), Z, 0.115, 6, 0.016)
    bar(a, RED, (mx, my, 0.93), (mx, my, 1.0), 0.075)
    bolt(a, (mx, my + 0.02, 1.16), Z, 0.045, 0.02)
    block(a, RED, (mx, my + 0.02, rz), (0.17, 0.2, 0.17), 0.016, 2)
    bar(a, RED, (mx, my + 0.11, rz), (mx, my + 0.3, rz), 0.066, 0.01)
    for y in (0.15, 0.18, 0.21):
        disc(a, RED, (mx, my + y, rz), Y, 0.084, 0.012, 0)
    bar(a, STEEL, (mx, my + 0.29, rz), (mx, my + 0.34, rz), 0.03, seg=6)
    pipe(a, GREY, [(mx, my - 0.06, rz), (mx, 1.02, rz), (sx, 0.86, rz), (sx, 0.66, rz)], 0.045, None, 0.12, 3)
    union(a, STEEL, (mx, 1.98, rz), Y, 0.045, 0.06)
    block(a, GREY, (mx, 1.35, 1.0), (0.05, 0.05, 0.16), 0.005)
    disc(a, STEEL, (mx, 1.35, rz), Y, 0.058, 0.022, 0)
    # reset of the relief valve: an arm on its stem and a rod with a cross handle at hand height
    with a.move('relief_reset', 'slide', Y, (WHEEL_X, 1.81, rz), (0, 0.07)):  # stands high after the valve has opened; pulled down it is reset
        block(a, STEEL, ((mx + WHEEL_X) / 2, my + 0.42, rz), (WHEEL_X - mx + 0.05, 0.034, 0.018), 0.003)
        bar(a, STEEL, (WHEEL_X, my + 0.42, rz), (WHEEL_X, 1.81, rz), 0.009, seg=6)
        bar(a, STEEL, (WHEEL_X, 1.81, rz - 0.07), (WHEEL_X, 1.81, rz + 0.07), 0.013, 0.004, 8)
    # bleed valve and its drain
    bz = 0.325
    bar(a, GREY, (mx + 0.1, my, bz), (mx + 0.15, my, bz), 0.05, 0.005)
    dx, by = WHEEL_X - 0.08, 1.7
    pipe(a, GREY, [(mx + 0.14, my, bz), (dx, my, bz), (dx, 0.68, bz), (dx - 0.1, 0.6, bz + 0.06), (dx - 0.18, 0.5, bz + 0.08)], 0.024, None, 0.07, 3)
    bv = Vector((dx, by, bz))
    turn(a, STEEL, bv, Y, [(0.034, -0.085), (0.034, -0.05), (0.052, -0.036), (0.058, 0), (0.052, 0.036), (0.034, 0.05), (0.034, 0.085)], 12)
    bar(a, STEEL, bv + X * 0.045, bv + X * 0.085, 0.019, seg=8)
    with a.move('bleed_valve', 'lever', X, bv + X * 0.085, (0, PI / 2)):  # across the pipe: shut, along the pipe: open
        lever(a, RED, bv + X * 0.085, X, Z, 0.24, 0.028, 0.01)
    block(a, GREY, ((2.76 + dx) / 2, 1.2, bz), (dx - 2.74, 0.03, 0.03), 0.003)
    # gauge
    gz = -0.33
    bar(a, STEEL, (mx, my + 0.1, gz), (mx, my + 0.16, gz), 0.045, seg=6)
    bar(a, STEEL, (mx, my + 0.15, gz), (mx, my + 0.42, gz), 0.018, seg=8)
    block(a, STEEL, (mx, my + 0.27, gz), (0.055, 0.075, 0.055), 0.006)
    bar(a, STEEL, (mx, my + 0.42, gz), (mx + 0.07, my + 0.42, gz), 0.03)
    gp, ge = dial(a, (mx + 0.09, my + 0.42, gz), X, 0.105, STEEL)
    with a.move('needle', 'needle', -X, gp, (0, 1.5 * PI)):
        pointer(a, RUBBER, gp, X, ge, 0.105)
    # drip pan under the fluid end
    for z in (-1.3, 1.3):
        block(a, GREY, (2.2, 0.425, z), (2.3, 0.07, 0.015), 0.003)
    for x in (1.92, 3.35):
        block(a, GREY, (x, 0.425, 0), (0.015, 0.07, 2.6), 0.003)

    # --- main motor with cooling ribs, terminal box and blower
    mc = Vector((-2.55, 1.35, 0))
    turn(a, GREY, mc, Z, [(0.5, -0.92), (0.56, -0.86), (0.56, -0.74), (0.52, -0.73), (0.52, 0.63), (0.56, 0.64), (0.56, 0.74), (0.5, 0.82), (0.15, 0.88)])
    for p in circle(mc, Z, 0.55, 24, PI / 24):
        e = (p - mc).normalized()
        if e.y > 0.8:
            continue  # terminal box and blower stand here
        member(a, GREY, p - Z * 0.72, p + Z * 0.62, 0.016, 0.085, 0, up=e)
    for r in (0.2, 0.38):
        torus(a, GREY, mc - Z * 0.92, Z, r, 0.014, 18, 3)
    for s in (-1, 1):  # feet on slide rails
        block(a, GREY, (-2.55 + s * 0.42, 0.84, -0.05), (0.26, 0.16, 1.3), 0.012)
        rib(a, GREY, (-2.55 + s * 0.54, 0.76, 0.35), (-2.55 + s * 0.62, 0.76, 0.35), (-2.55 + s * 0.54, 1.1, 0.35), 0.02)
        block(a, GREY, (-2.55 + s * 0.42, 0.74, -0.05), (0.34, 0.045, 1.45), 0)
    for z in (-0.6, -0.05, 0.5):
        block(a, GREY, (-2.55, 0.555, z), (1.16, 0.33, 0.1), 0)
    for s in (-1, 1):
        block(a, GREY, (-2.55 + s * 0.53, 0.555, -0.05), (0.05, 0.33, 1.4), 0, 1, 0.5)
    lug(a, GREY, (-2.55, 1.98, 0.02), X, Y, 0.055, 0.028, 0.5, 0.1)
    block(a, GREY, (-2.55, 2.1, -0.45), (0.5, 0.36, 0.5), 0.014)
    block(a, GREY, (-2.55, 1.9, -0.45), (0.4, 0.12, 0.4), 0.006)
    cover(a, GREY, (-2.55, 2.28, -0.45), Y, 0.54, 0.54, 0.018, (3, 3), 0.011, 0.03, False, None, 0.03)
    for z, k in ((-0.45, 0.038), (-0.33, 0.026)):  # cable glands, west side
        bar(a, STEEL, (-2.8, 2.1, z), (-2.835, 2.1, z), k, seg=6)
        bar(a, RUBBER, (-2.83, 2.1, z), (-2.87, 2.1, z), k * 0.75)
    plate_blank(a, (-2.295, 2.12, -0.45), X, 0.18, 0.1)
    block(a, GREY, (-2.52, 1.95, 0.4), (0.46, 0.18, 0.42), 0.01)
    bar(a, GREY, (-2.68, 2.2, 0.4), (-2.38, 2.2, 0.4), 0.215, 0.012, 20)
    sleeve(a, GREY, (-2.39, 2.2, 0.4), (-2.35, 2.2, 0.4), 0.105, 0.15)
    for k in range(-2, 3):
        strip(a, GREY, (-2.36, 2.2 + 0.045 * k, 0.29), (-2.36, 2.2 + 0.045 * k, 0.51), X, 0.007, 0.007)
    bar(a, GREY, (-2.94, 2.2, 0.4), (-2.67, 2.2, 0.4), 0.105, 0.014)
    bar(a, GREY, (-3.0, 2.2, 0.4), (-2.92, 2.2, 0.4), 0.115, 0.018)
    for p in circle((-2.8, 2.2, 0.4), X, 0.112, 8):
        member(a, GREY, p - X * 0.1, p + X * 0.1, 0.007, 0.024, 0, up=p - Vector((-2.8, 2.2, 0.4)))
    pipe(a, RUBBER, [(-2.83, 2.1, -0.33), (-2.95, 2.1, -0.28), (-2.95, 2.13, 0.2), (-2.86, 2.13, 0.32)], 0.014, None, 0.08, 2)

    # --- belt drive behind an expanded-metal guard
    c1, c2, r1, r2 = (-2.55, 1.35), (-0.72, 1.3), 0.3, 0.54
    bar(a, STEEL, (c1[0], c1[1], 0.85), (c1[0], c1[1], 1.41), 0.06, 0.004)
    bar(a, GREY, (*c1, 1.18), (*c1, 1.4), r1, seg=16)  # behind the mesh of the guard
    loop = hull(c1, r1 + 0.012, c2, r2 + 0.012, 9)
    for k in range(3):
        z = 1.22 + 0.07 * k
        rings = []
        for i, (px, py) in enumerate(loop):
            (qx, qy), (ox, oy) = loop[i - 1], loop[(i + 1) % len(loop)]
            nx, ny = oy - qy, qx - ox
            m = math.hypot(nx, ny)
            nx, ny = nx / m * 0.018, ny / m * 0.018
            rings.append([(px, py, z - 0.02), (px, py, z + 0.02), (px + nx, py + ny, z + 0.028), (px + nx, py + ny, z - 0.028)])
        loft(a, RUBBER, rings + [rings[0]], caps=False)
    with a.move('sheave', 'spin', Z, (*c2, 1.29), None):
        sleeve(a, STEEL, (*c2, 1.18), (*c2, 1.4), r2 - 0.075, r2, 0, 20)
        bar(a, STEEL, (*c2, 1.17), (*c2, 1.41), 0.115, 0.008)
        bolts(a, (*c2, 1.41), Z, 0.085, 5, 0.014)
        for p in circle((*c2, 1.29), Z, r2 - 0.06, 5):
            member(a, STEEL, (*c2, 1.29), p, 0.13, 0.05, 0.01, up=Z)
    g = hull(c1, 0.6, c2, 0.65, 14)
    gi = hull(c1, 0.55, c2, 0.6, 14)
    band = []
    for (px, py), (qx, qy) in zip(g, g[1:] + g[:1]):
        mx_, my_ = (px + qx) / 2, (py + qy) / 2
        member(a, YELLOW, (px, py, 1.275), (qx, qy, 1.275), 0.33, 0.012, 0, up=Vector((mx_ + 1.6, my_ - 1.33, 0)))
        strip(a, YELLOW, (px * 0.985 - 0.024, py * 0.985 + 0.02, 1.441), (qx * 0.985 - 0.024, qy * 0.985 + 0.02, 1.441), Z, 0.06, 0.014)
        band.append((mx_, my_))
    lattice(a, YELLOW, gi, lambda u, v: Vector((u, v, 1.437)), Z, 0.09, 0.012, 0.006, 0.6)
    for x, y0, y1 in ((-2.75, 0.79, 1.92), (-2.15, 0.79, 1.93), (-0.95, 0.71, 1.92), (-0.42, 0.79, 1.8)):  # stiffening bars
        member(a, YELLOW, (x, y0, 1.444), (x, y1, 1.444), 0.045, 0.014, 0.002, up=Z)
    cover(a, YELLOW, (-1.55, 1.35, 1.443), Z, 0.98, 0.46, 0.012, (3, 2), 0.01, 0.03, False, None, 0.028)
    for x in (-2.55, -1.62, -0.72):
        member(a, YELLOW, (x, 0.39, 1.29), (x, 0.72, 1.29), 0.2, 0.05, 0.004, up=X)
        block(a, YELLOW, (x, 0.4, 1.29), (0.16, 0.02, 0.24), 0.004)

    a.anchors = {
        'power_end': (-0.3, 2.86, 0.0), 'belt_guard': (-1.55, 2.02, 1.4), 'motors': (-2.55, 2.55, -0.05), 'crossheads': (0.85, 2.05, 0.0),
        'liners': (1.68, 1.5, 0.65), 'suction_valve': (3.46, 1.6, -1.2), 'suction_manifold': (2.62, 0.66, 0.33), 'valve_covers': (2.14, 1.95, 0.0),
        'discharge_manifold': (2.55, 2.5, 0.1), 'discharge_valve': (3.46, 2.32, -0.965), 'relief_valve': (2.55, 2.72, 1.075), 'bleed_valve': (3.46, 1.7, 0.42),
        'dampener': (2.55, 3.64, 0.75), 'gauge': (2.68, 2.9, -0.33),
    }
    return a, {'az': 0.85, 'el': 0.32, 'dist': 7.6}, {}, {}


# =================================================================== 2. shale shaker
def shale_shaker():
    """Linear-motion shaker on tank 1: feeder north, cuttings leave over the south end."""
    a = Equip(origin=(0.5, 2.77, 14.1), floor=0.0)
    b = math.radians(7)
    O, d, n = Vector((0, 1.10, 0.25)), Vector((0, math.sin(b), math.cos(b))), Vector((0, math.cos(b), -math.sin(b)))

    def T(x, h, l):
        """Point of the basket: x across, h above the screens, l along the flow."""
        return O + X * x + n * h + d * l

    # --- skid with sump; the cleaned fluid falls through into the tank
    for s in (-1, 1):
        ibeam(a, GREY, (s * 0.86, 0, -1.2), (s * 0.86, 0, 1.5), 0.16, 0.12)
        block(a, GREY, (s * 0.86, 0.34, 0.33), (0.03, 0.38, 2.2), 0.004, 1, 0.45)
        member(a, GREY, (s * 0.875, 0.525, -0.78), (s * 0.875, 0.525, 1.44), 0.09, 0.03, 0.004)
        for z in (-0.72, -0.2, 0.34, 0.88, 1.38):
            rib(a, GREY, (s * 0.874, 0.52, z), (s * 0.94, 0.52, z), (s * 0.874, 0.17, z), 0.02)
    for z in (-1.12, 1.42):
        ibeam(a, GREY, (-0.86, 0.0, z), (0.86, 0.0, z), 0.16, 0.12)
    for z in (-0.77, 1.42):
        block(a, GREY, (0, 0.34, z), (1.7, 0.38, 0.03), 0.004, 1, 0.45)
    for s in (-1, 1):  # sloping sump plates
        member(a, GREY, (s * 0.85, 0.5, 0.33), (s * 0.25, 0.12, 0.33), 2.16, 0.012, 0, cut=0.5)
    block(a, RUBBER, (0, 0.06, 0.33), (0.6, 0.04, 2.1), 0, 1, 0.5)
    for x, z in ((-0.985, 0.62), (0.985, 0.95)):  # steps for looking onto the screens
        for k in range(4):  # bar grating
            block(a, STEEL, (x - 0.093 + 0.062 * k, 0.27, z), (0.007, 0.035, 0.56), 0)
        for k in range(15):
            block(a, STEEL, (x, 0.272, z - 0.273 + 0.039 * k), (0.186, 0.031, 0.007), 0)
        for k in (-1, 1):
            member(a, GREY, (x * 0.89, 0.25, z + k * 0.26), (x * 1.09, 0.25, z + k * 0.26), 0.02, 0.05, 0)
            member(a, GREY, (x * 0.89, 0.06, z + k * 0.26), (x * 1.07, 0.24, z + k * 0.26), 0.02, 0.03, 0)

    # --- feeder box with inlet, inspection lids and gate
    slab(a, GREY, [(-1.44, -1.02), (-1.16, -0.56), (-0.92, -0.56), (-0.86, -0.64), (-0.86, -2.3), (-1.44, -2.3)], X, -0.9, 0.9, 0.014, 1, 0.6, u=Z)
    for y in (1.2, 1.95):
        member(a, GREY, (-0.926, y, -1.445), (0.926, y, -1.445), 0.05, 0.07, 0.004)
        for s in (-1, 1):
            member(a, GREY, (s * 0.905, y, -1.44), (s * 0.905, y, -0.835), 0.05, 0.066, 0.004)
    for x in (-0.55, 0.55):
        member(a, GREY, (x, 1.03, -1.442), (x, 2.28, -1.442), 0.05, 0.04, 0.004, up=Z)
    for s in (-1, 1):
        member(a, GREY, (s * 0.902, 0.68, -1.12), (s * 0.902, 2.28, -1.12), 0.05, 0.04, 0.004, up=X)
        for z in (-1.12, -0.95):
            member(a, GREY, (s * 0.8, 0.1, z), (s * 0.8, 0.66, z), 0.08, 0.08, 0.006)
        cover(a, GREY, (s * 0.45, 2.3, -1.15), Y, 0.86, 0.54, 0.014, (3, 2), 0.011, 0.03, True, Z)
        for k in (-1, 1):  # hinges of the lids
            bar(a, STEEL, (s * 0.45 + k * 0.28 - 0.05, 2.316, -1.43), (s * 0.45 + k * 0.28 + 0.05, 2.316, -1.43), 0.014)
    bar(a, GREY, (0, 2.03, -1.43), (0, 2.03, -1.49), 0.175, seg=20)
    bar(a, GREY, (0, 2.03, -1.5), (0, 2.03, -1.462), 0.25, 0.006)
    bolts(a, (0, 2.03, -1.462), Z, 0.215, 8, 0.018)
    cover(a, GREY, (0.9, 0.98, -1.16), X, 0.3, 0.3, 0.016, (2, 2), 0.013, 0.04, True)
    # opening over the screens, guides, spout
    block(a, RUBBER, (0, 1.5, -0.862), (1.44, 0.28, 0.02), 0)
    for s in (-1, 1):
        member(a, GREY, (s * 0.76, 1.3, -0.845), (s * 0.76, 1.868, -0.845), 0.05, 0.05, 0.004, up=Z)
        block(a, GREY, (s * 0.752, 1.38, -0.78), (0.016, 0.2, 0.17), 0)
    member(a, GREY, (0, 1.345, -0.87), (0, 1.28, -0.69), 1.5, 0.014, 0, up=Y)
    member(a, GREY, (-0.78, 1.9, -0.85), (0.78, 1.9, -0.85), 0.06, 0.05, 0.004)
    with a.move('feed_gate', 'slide', Y, (0, 1.5, -0.835), (0, 0.17)):
        block(a, YELLOW, (0, 1.5, -0.835), (1.46, 0.29, 0.016), 0)
        member(a, YELLOW, (-0.72, 1.638, -0.82), (0.72, 1.638, -0.82), 0.035, 0.03, 0.004)
        for x in (-0.36, 0.36):
            member(a, YELLOW, (x, 1.4, -0.822), (x, 1.63, -0.822), 0.04, 0.014, 0, up=Z)
            pipe(a, YELLOW, [(x - 0.07, 1.64, -0.815), (x - 0.07, 1.64, -0.76), (x + 0.07, 1.64, -0.76), (x + 0.07, 1.64, -0.815)], 0.011, None, 0.02, 1)

    # --- cradle on a rear pivot and two jacks
    hc = -0.42
    with a.move('tilt', 'tilt', -X, T(0, hc, -0.9), (0, 0.07)):
        for s in (-1, 1):
            member(a, STEEL, T(s * 0.9, hc, -0.98), T(s * 0.9, hc, 1.1), 0.07, 0.09, 0.008)
            for l in (-0.72, 0.72):
                P, Q = T(s * 0.9, hc + 0.045, l), T(s * 0.9, -0.14, l)
                bar(a, STEEL, P, P + n * 0.014, 0.075)
                coil(a, STEEL, P + n * 0.014, Q, 0.052, 0.0125, 4, 10, 5)
        for l in (-0.9, 0.98):
            bar(a, STEEL, T(-0.88, hc, l), T(0.88, hc, l), 0.04)
        for s in (-1, 1):  # screws of the jacks
            J = T(s * 0.9, hc - 0.03, 0.98)
            bar(a, STEEL, (J.x, 0.36, J.z), tuple(J), 0.022)
    for s in (-1, 1):  # pivot bearings, screw jacks, angle scales
        P = T(s * 0.965, hc, -0.9)
        block(a, GREY, (s * 0.965, P.y - 0.02, P.z), (0.05, 0.1, 0.13), 0.01)
        block(a, GREY, (s * 0.92, P.y - 0.075, P.z), (0.14, 0.03, 0.2), 0.006)
        bolt(a, P + X * s * 0.025, X * s, 0.03, 0.02)
        J = T(s * 0.9, hc - 0.045, 0.98)
        block(a, GREY, (s * 0.92, 0.34, J.z), (0.1, 0.36, 0.1), 0.01)
        bar(a, STEEL, (s * 0.92, 0.54, J.z), (s * 0.92, 0.575, J.z), 0.05, seg=6)
        bar(a, STEEL, (s * 0.96, 0.4, J.z), (s * 1.02, 0.4, J.z), 0.014)
        handwheel(a, RED, (s * 1.02, 0.4, J.z), X * s, 0.085, 0.009, 3, 16, 0.0, 0.018)
        block(a, STEEL, (s * 0.955, 0.8, J.z + 0.12), (0.006, 0.3, 0.07), 0)
        member(a, GREY, (s * 0.95, 0.5, J.z + 0.12), (s * 0.95, 0.68, J.z + 0.12), 0.05, 0.012, 0, up=X)
        for k in range(6):
            strip(a, RUBBER, (s * 0.959, 0.69 + 0.044 * k, J.z + 0.09), (s * 0.959, 0.69 + 0.044 * k, J.z + 0.12), X, 0.006, 0.001)

    # --- basket: moves as one piece
    with a.move('deck', 'shake', n * math.cos(math.radians(45)) + d * math.sin(math.radians(45)), T(0, 0, 0.05), (-0.004, 0.004), parent='tilt'):
        plate = [(-1.08, 0.22), (1.08, 0.22), (1.2, 0.1), (1.2, -0.14), (1.1, -0.24), (0.5, -0.27), (0.38, -0.56), (-0.2, -0.56), (-0.34, -0.31), (-1.0, -0.31), (-1.08, -0.23)]
        for s in (-1, 1):
            slab(a, BLUE, plate, X, s * 0.78 - 0.011, s * 0.78 + 0.011, 0.004, 1, 0.5, u=d, c=O)
            top = [(-1.0, 0.31), (-0.34, 0.31), (-0.2, 0.56), (0.38, 0.56), (0.5, 0.27), (1.1, 0.24)]
            for (l0, h0), (l1, h1) in zip(top, top[1:]):  # rolled edges
                member(a, BLUE, T(s * 0.795, h0, l0), T(s * 0.795, h1, l1), 0.065, 0.02, 0.003, up=n)
            member(a, BLUE, T(s * 0.795, -0.215, -1.07), T(s * 0.795, -0.215, 1.07), 0.065, 0.02, 0.003, up=n)
            for l, h in ((-0.92, 0.3), (-0.5, 0.3), (-0.2, 0.54), (0.38, 0.54), (0.62, 0.26), (0.98, 0.23)):  # stiffening ribs
                member(a, BLUE, T(s * 0.805, -0.21, l), T(s * 0.805, h, l), 0.018, 0.042, 0, up=X)
            for l in (-0.72, 0.72):  # spring brackets
                block(a, BLUE, T(s * 0.875, -0.13, l), (0.17, 0.02, 0.17), 0.007, 1, 0, X, n)
                for k in (-1, 1):
                    rib(a, BLUE, T(s * 0.79, -0.12, l + k * 0.065), T(s * 0.94, -0.12, l + k * 0.065), T(s * 0.79, 0.06, l + k * 0.065), 0.014)
                bolt(a, T(s * 0.9, -0.12, l), n, 0.024, 0.022)
            for l in (-0.05, 0.23):  # flanges of the cross beam
                bar(a, BLUE, T(s * 0.785, 0.42, l), T(s * 0.815, 0.42, l), 0.105, seg=18)
                bolts(a, T(s * 0.815, 0.42, l), X * s, 0.08, 6, 0.013)
            for l in (-0.85, -0.42, 0.42, 0.85):
                bolt(a, T(s * 0.791, -0.1, l), X * s, 0.02, 0.016)
            # draw bars and tension wedges that hook the screens
            member(a, STEEL, T(s * 0.735, 0.05, -1.0), T(s * 0.735, 0.05, 1.12), 0.05, 0.014, 0, up=n)
            for k in range(4):
                for q in (-0.13, 0.13):
                    block(a, GREY, T(s * 0.75, 0.08, -0.76 + 0.53 * k + q), (0.05, 0.05, 0.09), 0.006, 1, 0, X, n)
        for l in (-0.05, 0.23):  # cross beam that carries the motors
            bar(a, BLUE, T(-0.78, 0.42, l), T(0.78, 0.42, l), 0.075)
        block(a, BLUE, T(0, 0.51, 0.09), (1.2, 0.025, 0.56), 0.007, 1, 0, X, n)
        for x in (-0.5, -0.17, 0.17, 0.5):
            rib(a, BLUE, T(x, 0.5, 0.09), T(x, 0.5, 0.35), T(x, 0.36, 0.09), 0.016)
            rib(a, BLUE, T(x, 0.5, 0.09), T(x, 0.5, -0.17), T(x, 0.36, 0.09), 0.016)
        for l in (-0.055, 0.235):  # two vibrator motors
            c = T(0, 0.655, l)
            bar(a, GREY, c - X * 0.25, c + X * 0.25, 0.102, seg=18)
            for s in (-1, 1):
                bar(a, GREY, c + X * s * 0.24, c + X * s * 0.4, 0.122, 0.016, 20)
                bolts(a, c + X * s * 0.4, X * s, 0.095, 4, 0.011)
                block(a, GREY, c + X * s * 0.2 - n * 0.115, (0.08, 0.03, 0.27), 0.007, 1, 0, X, n)
                for k in (-1, 1):
                    bolt(a, c + X * s * 0.2 - n * 0.1 + d * k * 0.115, n, 0.015, 0.018)
            for p in circle(c, X, 0.105, 8, PI / 8):
                member(a, GREY, p - X * 0.14, p + X * 0.14, 0.008, 0.026, 0, up=p - c)
            block(a, GREY, c + n * 0.125, (0.15, 0.075, 0.13), 0.009, 1, 0, X, n)
        for s in (-1, 1):
            lug(a, BLUE, T(s * 0.55, 0.585, 0.09), X, n, 0.045, 0.024, 0.5, 0.07)
        for k in range(5):  # frames of the panels, below the wedges
            member(a, STEEL, T(-0.75, 0.0, -1.03 + 0.53 * k), T(0.75, 0.0, -1.03 + 0.53 * k), 0.035, 0.03, 0.003, up=n)
        for l in (-0.95, -0.48, 0.05, 0.58, 1.05):  # screen bed
            bar(a, BLUE, T(-0.78, -0.12, l), T(0.78, -0.12, l), 0.032)
        for x in (-0.37, 0.0, 0.37):
            member(a, BLUE, T(x, -0.055, -1.05), T(x, -0.055, 1.12), 0.012, 0.09, 0, up=n)
        block(a, BLUE, T(0, 0.0, -1.065), (1.55, 0.4, 0.014), 0, 1, 0.5, X, n)
        # discharge lip over the catch hopper of the cuttings chute
        member(a, STEEL, T(0, 0.006, 1.12), Vector((0, 1.245, 1.61)), 1.52, 0.012, 0, up=n)
        for s in (-1, 1):
            rib(a, STEEL, T(s * 0.755, 0.0, 1.19), Vector((s * 0.755, 1.25, 1.59)), T(s * 0.755, 0.1, 1.19), 0.01)
    # panels of woven wire cloth, folded into waves: the wires along the flow follow the waves, the wires across
    # are straight, so they disappear below the crests and lie open in the valleys like in a real cloth
    with a.move('screens', 'static', n, T(0, 0, 0.05), None, parent='deck'):
        for k in range(4):
            l0, l1 = -1.02 + 0.53 * k, -0.505 + 0.53 * k
            with a.look(tint=0.45):
                block(a, STEEL, T(0, -0.008, (l0 + l1) / 2), (1.46, 0.006, l1 - l0), 0, xd=X, yd=n)
            along = []
            for i in range(128):
                x, t = -0.7239 + 0.0114 * i, PI / 2 * i
                e = X * -math.cos(t) * 0.55 + n
                along.append((T(x, 0.004 + 0.005 * math.sin(t), l0), T(x, 0.004 + 0.005 * math.sin(t), l1), e))
            with a.look(tint=1.3):
                wires(a, STEEL, along, n, 0.0062)
                wires(a, STEEL, [(T(-0.73, 0.003, l0 + 0.0117 * (i + 0.5)), T(0.73, 0.003, l0 + 0.0117 * (i + 0.5))) for i in range(44)], n, 0.0055)

    # --- control box, cables
    block(a, GREY, (1.215, 1.31, 0.2), (0.26, 0.44, 0.34), 0.012)
    block(a, GREY, (1.215, 1.31, 0.375), (0.22, 0.38, 0.018), 0.007)
    block(a, GREY, (1.215, 1.545, 0.21), (0.31, 0.018, 0.4), 0.004)
    for x, y, m in ((1.16, 1.4, RED), (1.27, 1.4, GREY), (1.215, 1.28, STEEL)):
        bar(a, STEEL, (x, y, 0.382), (x, y, 0.392), 0.027)
        bar(a, m, (x, y, 0.39), (x, y, 0.41), 0.019)
    bar(a, STEEL, (1.31, 1.2, 0.38), (1.31, 1.2, 0.4), 0.014)
    member(a, GREY, (1.2, 0.0, 0.2), (1.2, 1.1, 0.2), 0.07, 0.07, 0.006)
    block(a, GREY, (1.17, 0.012, 0.2), (0.18, 0.024, 0.2), 0.006)
    member(a, GREY, (0.92, 0.45, 0.2), (1.2, 0.45, 0.2), 0.05, 0.05, 0.004)
    bar(a, STEEL, (1.34, 1.23, 0.2), (1.365, 1.23, 0.2), 0.036, seg=6)
    for l, z in ((-0.055, 0.12), (0.235, 0.27)):
        c = T(0.075, 0.78, l)
        hose(a, [(1.1, 1.42, z), (0.98, 1.5, z), (0.9, 2.0, z), (0.35, 2.02, z * 0.7 + c.z * 0.3), (0.14, c.y, c.z), tuple(c)], 0.013, 14, 6)
    plate_blank(a, (0.905, 1.62, -1.28), X, 0.18, 0.1)

    a.anchors = {
        'feeder': (0.0, 2.45, -1.15), 'gate': (0.0, 1.8, -0.72), 'screens': T(0, 0.12, 0.75), 'basket': T(0.84, 0.35, 0.7), 'motors': T(0, 0.9, 0.09),
        'springs': T(0.98, -0.1, 0.72), 'angle': (1.03, 0.62, 1.3), 'discharge': (0.0, 1.4, 1.55), 'control_box': (1.215, 1.68, 0.25),
    }
    return a, {'az': 0.75, 'el': 0.5, 'dist': 4.6}, {}, {'deck': 'basket', 'screens': 'basket', 'tilt': 'basket'}


# =================================================================== 3. BOP stack
def ram_bonnet(a, s, y, bolts_z=(-0.3, 0.3)):
    """One bonnet of the ram preventer with its operating cylinder; s = side (x)."""
    e = X * s
    block(a, RED, (s * 0.655, y, 0), (0.1, 0.37, 0.8), 0.022, 2)
    for z in bolts_z:
        for k in (-1, 1):
            bolt(a, (s * 0.705, y + k * 0.125, z), e, 0.036, 0.04)
    turn(a, RED, (s * 0.7, y, 0), e, [(0.2, 0.0), (0.2, 0.05), (0.165, 0.09), (0.165, 0.15)])
    bar(a, RED, (s * 0.84, y, 0), (s * 0.885, y, 0), 0.185, 0.008)
    bar(a, RED, (s * 0.88, y, 0), (s * 1.2, y, 0), 0.135)
    bar(a, RED, (s * 1.19, y, 0), (s * 1.245, y, 0), 0.185, 0.008)
    for p in circle((0, y, 0), X, 0.162, 6, PI / 6):
        bar(a, STEEL, p + e * 0.88, p + e * 1.19, 0.012, seg=5)
        bolt(a, p + e * 1.245, e, 0.02, 0.022)
    # locking screw
    bar(a, RED, (s * 1.24, y, 0), (s * 1.3, y, 0), 0.075)
    bar(a, STEEL, (s * 1.29, y, 0), (s * 1.44, y, 0), 0.034)
    block(a, STEEL, (s * 1.47, y, 0), (0.07, 0.05, 0.05), 0.0)
    for x in (0.93, 1.13):  # hydraulic connections
        bar(a, STEEL, (s * x, y + 0.12, 0), (s * x, y + 0.165, 0), 0.026, seg=6)


def flange_joint(a, y, r=0.42, t=0.075, n=12, mat=RED, br=0.03):
    """Flange pair of the stack with studs and nuts on both sides; y = joint."""
    for s in (-1, 1):
        bar(a, mat, (0, y + s * 0.006, 0), (0, y + s * (0.006 + t), 0), r, 0.01)
        for p in circle((0, y + s * (0.006 + t), 0), Y, r * 0.84, n, PI / n):
            bolt(a, p, Y * s, br, br * 1.1)
    bar(a, STEEL, (0, y - 0.008, 0), (0, y + 0.008, 0), r * 0.7, seg=20)


def bop_stack():
    """Surface preventer stack on the wellhead: spool with kill and choke outlets, two rams, annular."""
    a = Equip(floor=0.0)
    # --- cellar: concrete frame, dark pit, grating
    for x0, x1, z0, z1 in ((-1.7, 1.7, -1.7, -1.45), (-1.7, 1.7, 1.45, 1.7), (-1.7, -1.45, -1.45, 1.45), (1.45, 1.7, -1.45, 1.45)):
        block(a, 'Concrete', ((x0 + x1) / 2, 0.08, (z0 + z1) / 2), (x1 - x0, 0.16, z1 - z0), 0.012, 1, 0.6)
    block(a, RUBBER, (0, 0.012, 0), (2.92, 0.02, 2.92), 0, 1, 0.5)
    for s in (-1, 1):
        block(a, GRATE, (s * 1.0, 0.12, 0), (0.88, 0.035, 2.88), 0, 1, 0.5)
        block(a, GRATE, (0, 0.12, s * 1.0), (1.1, 0.035, 0.88), 0, 1, 0.5)
        member(a, GREY, (s * 0.55, 0.09, -1.45), (s * 0.55, 0.09, 1.45), 0.05, 0.08, 0)
        member(a, GREY, (-0.55, 0.09, s * 0.55), (0.55, 0.09, s * 0.55), 0.05, 0.08, 0)
    # --- wellhead
    turn(a, GREY, (0, 0.02, 0), Y, [(0.27, 0), (0.27, 0.1), (0.4, 0.1), (0.4, 0.135), (0.3, 0.14), (0.3, 0.38), (0.27, 0.42), (0.27, 0.5)])
    for p in circle((0, 0.15, 0), Y, 1.0, 8, PI / 8):
        e = p - Vector((0, 0.15, 0))
        rib(a, GREY, Vector((0, 0.15, 0)) + e * 0.29, Vector((0, 0.15, 0)) + e * 0.39, Vector((0, 0.33, 0)) + e * 0.29, 0.02)
    F1, F2, F3, F4, F5 = 0.6, 1.14, 2.02, 2.98, 4.28
    flange_joint(a, F1, 0.42, 0.07, 12, GREY, 0.027)
    turn(a, GREY, (0, F1 + 0.07, 0), Y, [(0.27, 0), (0.27, 0.05), (0.31, 0.09), (0.31, 0.31), (0.27, 0.35), (0.27, 0.4)])
    flange_joint(a, F2, 0.42, 0.07, 12, GREY, 0.027)
    y = 0.87  # side outlets of the casing spool
    for s in (-1, 1):
        flange(a, GREY, (s * 0.36, y, 0), X, 0.05, 0.025, 6, None, 0.105, 0.013)
        bar(a, GREY, (s * 0.28, y, 0), (s * 0.34, y, 0), 0.07)
        W = gate_valve(a, (s * 0.555, y, 0), X, Z, 0.05, 0.32, GREY, RED, 0.105, 6, ends=(False, True) if s > 0 else (True, False), spokes=3)
        if s > 0:
            bar(a, STEEL, (0.715, y, 0), (0.75, y, 0), 0.1)
            bar(a, STEEL, (0.75, y, 0), (0.79, y, 0), 0.026, seg=6)
            bar(a, STEEL, (0.77, y, 0), (0.77, y + 0.13, 0), 0.012)
            dial(a, (0.77, y + 0.18, 0.035), Z, 0.055, ticks=7)
        else:
            bar(a, GREY, (-0.715, y, 0), (-0.75, y, 0), 0.105)
            bolts(a, (-0.75, y, 0), -X, 0.08, 6, 0.013)
    # --- drilling spool with kill (north) and choke (south) outlets
    turn(a, RED, (0, F2 + 0.07, 0), Y, [(0.27, 0), (0.27, 0.11), (0.32, 0.17), (0.32, 0.6), (0.27, 0.66), (0.27, 0.74)])
    flange_joint(a, F3)
    r, y = 0.07, 1.6
    for s in (-1, 1):
        e = Z * s
        bar(a, RED, (0, y, s * 0.24), (0, y, s * 0.36), 0.125)
        flange(a, RED, (0, y, s * 0.395), Z, r, 0.035, 8, None, 0.145, 0.016)
        gate_valve(a, (0, y, s * 0.6), Z, X * -s if s < 0 else X, r, 0.34, RED, GREY, 0.15, 8, ends=(True, True), spokes=3)
        if s < 0:
            gate_valve(a, (0, y, -0.95), Z, X, r, 0.34, RED, GREY, 0.15, 8, ends=(True, True), spokes=3)
            bar(a, STEEL, (0, y, -1.1), (0, y, -1.44), r)
            union(a, STEEL, (0, y, -1.36), Z, r, 0.09)
        else:  # hydraulic valve: cylinder instead of a handwheel
            c = Vector((0, y, 0.95))
            block(a, RED, c + X * 0.01, (r * 2.7, r * 2.7, r * 3.1), 0.022, 1, 0, Z, Y)
            for k in (-1, 1):
                bar(a, RED, c + Z * k * 0.05, c + Z * k * 0.165, r * 1.3)
                bar(a, RED, c + Z * k * 0.145, c + Z * k * 0.17, 0.133, 0.005)
                bolts(a, c + Z * k * 0.145, Z * -k, 0.108, 8, 0.012)
            bar(a, RED, c + X * 0.1, c + X * 0.2, 0.08)
            bar(a, RED, c + X * 0.16, c + X * 0.2, 0.12)
            bolts(a, c + X * 0.2, X, 0.1, 6, 0.012)
            bar(a, GREY, c + X * 0.2, c + X * 0.46, 0.085)
            bar(a, GREY, c + X * 0.45, c + X * 0.485, 0.105)
            bar(a, STEEL, c + X * 0.48, c + X * 0.56, 0.02)
            for x in (0.24, 0.42):
                bar(a, STEEL, c + X * x + Y * 0.08, c + X * x + Y * 0.115, 0.02, seg=6)
            bar(a, RED, (0, y, 1.1), (0, y, 1.42), r)
            bar(a, GREY, (0, y, 1.385), (0, y, 1.42), 0.133, 0.005)
            bolts(a, (0, y, 1.385), -Z, 0.108, 8, 0.012)
    # --- double ram preventer: pipe rams above, blind rams below
    yb, yp = 2.29, 2.71
    turn(a, RED, (0, F3 + 0.07, 0), Y, [(0.34, 0), (0.34, 0.83)])
    for y in (yb, yp):
        block(a, RED, (0, y, 0), (1.22, 0.36, 0.7), 0.075, 2)
        for s in (-1, 1):
            ram_bonnet(a, s, y)
    block(a, RED, (0, 2.5, 0), (0.86, 0.72, 0.78), 0.05, 2)
    for s in (-1, 1):
        for y in (2.33, 2.67):  # blinded body outlets
            bar(a, RED, (0, y, s * 0.38), (0, y, s * 0.43), 0.12, 0.006)
            bolts(a, (0, y, s * 0.43), Z * s, 0.09, 6, 0.017)
            bar(a, RED, (0, y, s * 0.42), (0, y, s * 0.45), 0.05)
        # hinges of the bonnets
        for z in (-0.43, 0.43):
            if z * s > 0:
                continue
            bar(a, STEEL, (s * 0.655, 2.12, z), (s * 0.655, 2.88, z), 0.026)
            for y in (2.2, 2.38, 2.62, 2.8):
                block(a, RED, (s * 0.6, y, z), (0.2, 0.06, 0.08), 0)
    flange_joint(a, F4)
    # --- annular preventer
    turn(a, RED, (0, F4 + 0.075, 0), Y, [(0.33, 0), (0.33, 0.06), (0.5, 0.1), (0.68, 0.13), (0.74, 0.18), (0.74, 0.58), (0.7, 0.62)], 32)
    bar(a, RED, (0, 3.62, 0), (0, 3.735, 0), 0.82, 0.014, 32)
    bar(a, RED, (0, 3.745, 0), (0, 3.86, 0), 0.82, 0.014, 32)
    bar(a, RED, (0, 3.73, 0), (0, 3.75, 0), 0.79, 0, 32)
    turn(a, RED, (0, 3.85, 0), Y, [(0.68, 0), (0.67, 0.05), (0.6, 0.13), (0.49, 0.2), (0.38, 0.25), (0.34, 0.3), (0.34, 0.36)], 32)
    for p in circle((0, 3.86, 0), Y, 0.755, 16, 0):
        bolt(a, p, Y, 0.036, 0.045)
        bar(a, STEEL, p + Y * 0.04, p + Y * 0.075, 0.02, seg=5)
    for p in circle((0, 3.16, 0), Y, 1.0, 8, PI / 8):
        e = p - Vector((0, 3.16, 0))
        rib(a, RED, Vector((0, 3.62, 0)) + e * 0.73, Vector((0, 3.62, 0)) + e * 0.81, Vector((0, 3.3, 0)) + e * 0.73, 0.03)
    for y in (3.32, 3.52):  # opening and closing ports
        bar(a, RED, (0.5, y, -0.5), (0.565, y, -0.565), 0.06)
        bar(a, STEEL, (0.56, y, -0.56), (0.6, y, -0.6), 0.034, seg=6)
    flange_joint(a, F5, 0.42, 0.07, 8, RED, 0.03)
    # --- bell nipple with the outlet to the flowline
    turn(a, GREY, (0, F5 + 0.07, 0), Y, [(0.28, 0), (0.28, 2.02), (0.36, 2.2), (0.36, 2.26)])
    torus(a, GREY, (0, 6.6, 0), Y, 0.36, 0.014, 24, 4)
    for y in (4.9, 6.3):
        disc(a, GREY, (0, y, 0), Y, 0.295, 0.05, 0)
    bar(a, GREY, (0, 5.8, 0.2), (0, 5.8, 0.36), 0.18)
    sleeve(a, GREY, (0, 5.8, 0.325), (0, 5.8, 0.24), 0.17, 0.25)
    for s in (-1, 1):
        rib(a, GREY, (s * 0.0 + 0.012 * s, 5.63, 0.28), (s * 0.012, 5.63, 0.36), (s * 0.012, 5.4, 0.27), 0.02)
    bar(a, GREY, (-0.24, 6.05, 0), (-0.4, 6.05, 0), 0.055)  # fill-up connection
    union(a, STEEL, (-0.42, 6.05, 0), X, 0.05, 0.07)
    bar(a, STEEL, (-0.48, 6.05, 0), (-0.52, 6.05, 0), 0.055)
    # --- guy lines with turnbuckles to the substructure
    for sx in (-1, 1):
        for sz in (-1, 1):
            q = Vector((sx, 0, sz)).normalized()
            P, Q = Vector((0, 3.8, 0)) + q * 0.86, Vector((sx * 3.49, 4.75, sz * 3.84))
            lug(a, RED, P, q.cross(Y), q, 0.05, 0.028, 0.5, 0.1)
            u = (Q - P).normalized()
            m0, m1 = P.lerp(Q, 0.2), P.lerp(Q, 0.2) + u * 0.42
            bar(a, STEEL, P + u * 0.02, m0, 0.011, seg=5)
            bar(a, STEEL, m1, Q, 0.009, seg=5)
            o = u.cross(Y).normalized()
            for k in (-1, 1):
                member(a, YELLOW, m0 + u * 0.04 + o * k * 0.028, m1 - u * 0.04 + o * k * 0.028, 0.012, 0.024, 0)
            for m, k in ((m0, 1), (m1, -1)):
                bar(a, YELLOW, m + u * k * 0.01, m + u * k * 0.06, 0.036, seg=8)
                bar(a, STEEL, m + u * k * 0.05, m + u * k * 0.15, 0.013, seg=6)
            block(a, YELLOW, Q + Vector((sx * 0.01, 0, 0)), (0.02, 0.16, 0.12), 0)
            bar(a, STEEL, Q - u * 0.06 - o * 0.03, Q - u * 0.06 + o * 0.03, 0.02, seg=6)
    # --- control hoses, brought together at a connection plate on the side of the control unit
    px = 1.52
    block(a, GREY, (px, 0.52, -1.12), (0.03, 0.5, 0.62), 0.007)
    for z in (-1.38, -0.86):
        member(a, GREY, (px, 0.1, z), (px, 0.5, z), 0.05, 0.05, 0.004)
        block(a, GREY, (px, 0.17, z), (0.14, 0.02, 0.12), 0)
    ends = []
    for x in (0.93, 1.13):
        ends += [(x, yp + 0.165, 0.0), (x, yb + 0.165, 0.0)]
    ends += [(-0.93, yp + 0.165, 0.0), (-1.13, yp + 0.165, 0.0), (0.6, 3.32, -0.6), (0.6, 3.52, -0.6)]
    for i, p in enumerate(ends):
        z = -1.34 + 0.146 * (i % 4)
        yy = 0.64 if i < 4 else 0.42
        P = Vector(p)
        if P.x < 0:  # from the far bonnets around the north side
            k = 0.055 * (i % 2)
            pts = [P, P + Y * 0.08, P + Vector((0.06, 0.13, -0.18)), Vector((-0.52, 2.93, -0.62 - k)), Vector((0.2, 2.74, -0.8 - k)), Vector((0.86, 1.95, -1.02 - k))]
        elif P.z < -0.1:
            pts = [P, P + Vector((0.09, 0, -0.09)), P + Vector((0.2, -0.14, -0.18)), Vector((0.98, 2.3, -0.96 - 0.06 * (i % 2)))]
        else:
            pts = [P, P + Y * 0.07, P + Vector((0.05, 0.12, -0.12)), P + Vector((0.1, -0.12, -0.34)), Vector((P.x + 0.1, 1.55, -0.72))]
        pts += [Vector((1.2, yy + 0.2, z * 0.94 - 0.05)), Vector((px - 0.13, yy, z)), Vector((px - 0.015, yy, z))]
        hose(a, pts, 0.021, 13, 5)
        bar(a, STEEL, (px + 0.01, yy, z), (px + 0.06, yy, z), 0.03, seg=6)
        bar(a, STEEL, (px + 0.05, yy, z), (px + 0.13, yy, z), 0.018)
    plate_blank(a, (0, 3.42, 0.742), Z, 0.26, 0.13)
    a.anchors = {
        'annular': (0.0, 3.55, 0.95), 'pipe_rams': (0.0, yp + 0.06, 0.62), 'blind_rams': (0.0, yb - 0.06, 0.62), 'kill_line': (0.0, 1.82, -0.95), 'choke_line': (0.0, 1.84, 0.95),
        'wellhead': (0.0, 0.6, 0.62), 'bell_nipple': (0.0, 5.25, 0.42), 'hoses': (1.3, 1.45, -1.05),
    }
    return a, {'az': 0.9, 'el': 0.1, 'dist': 7.0}, {}, {}


# =================================================================== 4. BOP cut open (own stage)
def half_turn(a, mat, prof, y0=0.0, seg=16, cut='Interior', c=(0, 0), gap=0.0):
    """Ring sector behind the plane z = 0: outline [(radius, height)] turned by half a circle, cut faces in 'cut'."""
    with a.look(ang=50):
        rings = []
        for k in range(seg + 1):
            t = PI * k / seg
            rings.append([(c[0] + r * math.cos(t), y0 + h, -r * math.sin(t)) for r, h in prof])
        bm = loft(a, mat, rings, closed=True, caps=False)
    for s in (1, -1):
        face(a, cut, [(c[0] + s * r, y0 + h) for r, h in prof])
    return bm


def face(a, mat, pts, z=0.0):
    """Flat cut face in the plane z, seen from the south."""
    bm = a.bm('static', mat)
    v = [bm.verts.new((x, -z, y)) for x, y in pts]  # Blender coordinates
    f = bm.faces.new(v)
    f.normal_update()
    if f.normal.y > 0:
        f.normal_flip()
    return bm


def plan(a, mat, outline, y0, y1, r=0.0, top=None):
    """Plan view outline [(x, z)] extruded between two heights."""
    slab(a, mat, [(x, -z) for x, z in outline], Y, y0, y1, r, 1, 0, u=X)


def bop_cut():
    """Annular preventer above two ram cavities, cut by the plane z = 0; the front half is taken away."""
    a = Equip()
    R, DP = 0.42, 0.16  # bore and pipe
    L, D = 1.12, 0.62  # half length and depth of the ram body
    H = 0.22  # half height of a ram cavity
    yp, yb = -0.42, -1.52  # pipe rams above, blind rams below

    def arc(r, t0, t1, n=10):
        return [(r * math.sin(math.radians(t0 + (t1 - t0) * k / n)), -r * math.cos(math.radians(t0 + (t1 - t0) * k / n))) for k in range(n + 1)]

    # --- ram body: solid levels between the cavities, wall behind them
    levels = [(-2.14, yb - H), (yb + H, yp - H), (yp + H, 0.2)]
    for y0, y1 in levels:
        for s in (-1, 1):
            o = [(s * x, z) for x, z in arc(R, 0, 90) + [(L, 0.0), (L, -D), (0.0, -D)]]
            slab_plan(a, RED, o, y0, y1)
            face(a, 'Interior', [(s * R, y0), (s * L, y0), (s * L, y1), (s * R, y1)], 0.002)
    for y in (yp, yb):
        block(a, RED, (0, y, -D + 0.06), (2 * L, 2 * H + 0.02, 0.12), 0)
        for s in (-1, 1):  # floor and roof of the cavity are part of the levels; bonnet with cylinder
            half_box(a, s, y, L, H)
    # outside of the body: rounded edges, seen past the cut
    block(a, RED, (0, -0.97, -D - 0.03), (2 * L + 0.04, 2.3, 0.1), 0.03, 2)

    # --- flanges below and above the ram body
    half_turn(a, RED, [(R, -2.5), (0.86, -2.5), (0.88, -2.48), (0.88, -2.34), (0.86, -2.32), (0.6, -2.32), (0.6, -2.13), (R, -2.13)])
    half_turn(a, RED, [(R, 0.19), (0.62, 0.19), (0.62, 0.34), (0.9, 0.34), (0.92, 0.36), (0.92, 0.49), (0.9, 0.51), (R, 0.51)])
    for t in range(20, 180, 28):
        e = Vector((math.cos(math.radians(t)), 0, -math.sin(math.radians(t))))
        bolt(a, e * 0.76 + Y * 0.34, -Y, 0.045, 0.05)
        bolt(a, e * 0.75 + Y * -2.32, Y, 0.045, 0.05)

    # --- annular preventer: housing, head, piston, packing element
    base = 0.52
    half_turn(a, RED, [(R, base + 0.004), (0.9, base + 0.004), (0.92, base + 0.02), (0.92, base + 0.15), (1.2, base + 0.2), (1.24, base + 0.26), (1.24, 1.92), (1.06, 1.92), (1.06, base + 0.32), (0.55, base + 0.32),
                       (0.55, 1.12), (R, 1.12)], seg=20)
    half_turn(a, RED, [(R, 1.98), (0.5, 1.84), (1.055, 1.84), (1.055, 1.925), (1.3, 1.925), (1.3, 2.07), (1.1, 2.12), (0.75, 2.26), (0.62, 2.3), (0.62, 2.36), (0.86, 2.36), (0.88, 2.38), (0.88, 2.48), (0.86, 2.5), (R, 2.5)], seg=20)
    for t in range(9, 180, 18):
        e = Vector((math.cos(math.radians(t)), 0, -math.sin(math.radians(t))))
        bolt(a, e * 1.2 + Y * 2.07, Y, 0.05, 0.06)
    with a.move('annular_piston', 'slide', Y, (0, 1.0, 0), (0.277, 0)):
        half_turn(a, BLUE, [(0.56, base + 0.34), (1.05, base + 0.34), (1.05, base + 0.52), (1.02, base + 0.54), (1.02, 1.55), (0.965, 1.55), (0.605, 1.2), (0.56, 1.18)], seg=20, cut=BLUE)
    for y in (0.98, 1.74):  # hydraulic connections below and above the piston
        bar(a, STEEL, (1.2, y, -0.1), (1.32, y, -0.1), 0.05, seg=6)
        bar(a, STEEL, (1.3, y, -0.1), (1.46, y, -0.1), 0.028)
    n = 6
    for k in range(n):  # rubber segments, 30 degrees each
        t0, t1 = 180 / n * k, 180 / n * (k + 1)
        tm = math.radians((t0 + t1) / 2)
        ax = Vector((-math.cos(tm), 0, math.sin(tm)))
        with a.move(f'annular_{k + 1}', 'slide', ax, (-ax.x * 0.7, 1.5, -ax.z * 0.7), (0.285, 0)):
            prof = [(0.45, 1.26), (0.48, 1.2), (0.58, 1.2), (0.95, 1.56), (0.95, 1.7), (0.9, 1.8), (0.5, 1.8), (0.45, 1.74)]
            rings = []
            m = 4
            for i in range(m + 1):
                t = math.radians(t0 + 0.4 + (t1 - t0 - 0.8) * i / m)
                rings.append([(r * math.cos(t), h, -r * math.sin(t)) for r, h in prof])
            loft(a, RUBBER, rings)

    # --- rams
    for name, y, blind in (('pipe', yp, False), ('blind', yb, True)):
        for s, side_ in ((-1, 'l'), (1, 'r')):
            with a.move(f'ram_{name}_{side_}', 'slide', X * -s, (s * 0.8, y, 0), (0.48, 0)):
                ram(a, s, y, 0.48, H, DP, blind)

    with a.move('pipe', 'static', Y, (0, 0, 0), None):
        bar(a, STEEL, (0, -2.5, 0), (0, 2.5, 0), DP, seg=28)
        for y in (-2.5, 2.5):
            sleeve(a, STEEL, (0, y - 0.003, 0), (0, y + 0.003, 0), 0.1, DP - 0.004, 0, 24)

    a.anchors = {'annular': (0.75, 1.62, 0.1), 'annular_piston': (0.86, 1.1, 0.1), 'pipe_rams': (0.85, yp + 0.02, 0.1), 'blind_rams': (0.85, yb + 0.02, 0.1), 'bore': (0.0, -2.35, 0.2), 'pipe': (0.0, 0.35, 0.2)}
    shaded = {f'annular_{k + 1}': 'packing' for k in range(n)}
    return a, {'az': 0.0, 'el': 0.12, 'dist': 7.4}, {'annular': ['annular_piston'] + [f'annular_{k + 1}' for k in range(n)]}, shaded


def slab_plan(a, mat, outline, y0, y1):
    slab(a, mat, [(x, -z) for x, z in outline], Y, y0, y1, 0, 1, 0, u=X)


def half_box(a, s, y, L, H):
    """Bonnet and operating cylinder of one ram, cut at z = 0; s = side."""
    x0, x1, x2 = L, L + 0.16, L + 0.86
    rc, rr = 0.27, 0.075  # cylinder bore, rod
    # bonnet: plate with the hole of the rod
    for k in (-1, 1):
        half_ring = [(x0, rr), (x1, rr), (x1, H + 0.17), (x0, H + 0.17)]
        face(a, 'Interior', [(s * x, y + k * r) for x, r in half_ring], 0.002)
    block(a, RED, (s * (x0 + x1) / 2, y, -0.32), (x1 - x0 + 0.004, 2 * H + 0.34, 0.6), 0.02)
    # cylinder sleeve and end cover: half turned about the x axis
    def half(prof, mat, cut):
        rings = []
        for i in range(13):
            t = PI * i / 12
            rings.append([(s * x, y + r * math.cos(t), -r * math.sin(t)) for x, r in prof])
        loft(a, mat, rings, closed=True, caps=False)
        for k in (1, -1):
            face(a, cut, [(s * x, y + k * r) for x, r in prof], 0.002)
    half([(x1, rc), (x2, rc), (x2, rc + 0.06), (x1 + 0.05, rc + 0.06), (x1 + 0.05, rc + 0.1), (x1, rc + 0.1)], RED, 'Interior')
    half([(x2 - 0.05, 0.05), (x2 + 0.09, 0.05), (x2 + 0.09, rc + 0.08), (x2 + 0.07, rc + 0.1), (x2, rc + 0.1), (x2, rc), (x2 - 0.05, rc)], RED, 'Interior')
    bar(a, STEEL, (s * (x2 + 0.02), y, 0), (s * (x2 + 0.3), y, 0), 0.05)
    block(a, STEEL, (s * (x2 + 0.33), y, 0), (0.09, 0.075, 0.075), 0)
    for t in (25, 65, 115, 155):
        bolt(a, (s * (x2 + 0.09), y + 0.32 * math.cos(math.radians(t)), -0.32 * math.sin(math.radians(t))), X * s, 0.03, 0.035)
    for x in (x1 + 0.12, x2 - 0.1):  # hydraulic connections in front of and behind the piston
        bar(a, STEEL, (s * x, y + rc + 0.03, -0.09), (s * x, y + rc + 0.13, -0.09), 0.045, seg=6)
        bar(a, STEEL, (s * x, y + rc + 0.1, -0.09), (s * x, y + rc + 0.24, -0.09), 0.026)
    for k in (-1, 1):
        for z in (-0.18, -0.45):
            bolt(a, (s * x1, y + k * (H + 0.1), z), X * s, 0.04, 0.045)


def ram(a, s, y, opening, H, DP, blind):
    """One ram with its rubber seals, rod and piston, drawn in the open position ('opening' from the centre)."""
    h, w, back = H - 0.012, 0.40, 0.6  # half height, depth, length of the ram block
    f = 5  # points on a quarter of the pipe recess

    def front(off):
        """Front line of the ram in plan, shifted back by 'off'."""
        if blind:
            return [(off, 0.0), (off, -w)]
        r = DP + off
        return [(r * math.cos(math.radians(90 * i / f)), -r * math.sin(math.radians(90 * i / f))) for i in range(f + 1)] + [(off, -DP - off), (off, -w)] if off > 0 else \
            [(r * math.cos(math.radians(90 * i / f)), -r * math.sin(math.radians(90 * i / f))) for i in range(f + 1)] + [(0.0, -w)]

    def solid(mat, line, x_back, y0, y1):
        o = line + [(x_back, -w), (x_back, 0.0)]
        slab_plan(a, mat, [(s * (x + opening), z) for x, z in o], y + y0, y + y1)

    g = 0.1  # half height of the front packer
    solid(YELLOW, front(0.012), back, g, h - 0.06)
    solid(YELLOW, front(0.012), back, -h, -g)
    solid(YELLOW, front(0.1), back, -g - 0.001, g + 0.001)
    solid(YELLOW, front(0.12), back - 0.08, h - 0.061, h)
    # front packer and top seal (rubber)
    band = front(0.0)
    inner = front(0.105)
    slab_plan(a, RUBBER, [(s * (x + opening), z) for x, z in band + inner[::-1]], y - g, y + g)
    slab_plan(a, RUBBER, [(s * (x + opening), z) for x, z in front(0.012) + front(0.125)[::-1]], y + h - 0.06, y + h + 0.012)
    block(a, RUBBER, (s * (opening + back - 0.04), y + h - 0.024, -w / 2), (0.08, 0.072, w), 0)
    x0 = opening + back
    bar(a, STEEL, (s * (x0 - 0.01), y, 0), (s * 1.93, y, 0), 0.07)
    bar(a, STEEL, (s * (x0 - 0.01), y, 0), (s * (x0 + 0.03), y, 0), 0.13)
    bar(a, STEEL, (s * 1.80, y, 0), (s * 1.92, y, 0), 0.262, 0.012)
    for x in (1.83, 1.88):
        bar(a, RUBBER, (s * x, y, 0), (s * (x + 0.02), y, 0), 0.268)


# =================================================================== 5. BOP control unit
def accumulator():
    """Control unit of the preventers: bottle racks, fluid tank, pumps, valve panel on one skid."""
    a = Equip(origin=(12.0, 0.0, -10.0), floor=0.0)
    # --- skid
    for z in (-0.77, 0.77):
        ibeam(a, RED, (-2.1, 0, z), (2.1, 0, z), 0.28, 0.16)
        for x in (-1.3, 0.0, 1.3):
            rib(a, RED, (x, 0.03, z * 1.01), (x, 0.03, z * 1.095), (x, 0.25, z * 1.01), 0.016)
    for x in (-2.02, -0.7, 0.7, 2.02):
        member(a, RED, (x, 0.15, -0.77), (x, 0.15, 0.77), 0.12, 0.24, 0)
    for s in (-1, 1):
        for z in (-0.5, 0.5):
            bar(a, RED, (s * 2.0, 0.15, z), (s * 2.12, 0.15, z), 0.055)
    block(a, PLATE, (0, 0.292, 0), (4.2, 0.03, 1.7), 0, 1, 0.6)
    top = 0.307

    # --- bottle racks: two rows of eight, valves and header below
    for z in (-0.62, -0.23):
        for i in range(8):
            x = -1.68 + 0.48 * i
            turn(a, RED, (x, top, z), Y, [(0.11, 0.205), (0.17, 0.27), (0.17, 1.16), (0.135, 1.265), (0.055, 1.31), (0.055, 1.35)], 16)
            bar(a, STEEL, (x, top + 1.34, z), (x, top + 1.39, z), 0.032, seg=6)
            bar(a, STEEL, (x, top + 0.09, z), (x, top + 0.21, z), 0.02, seg=6)
            block(a, STEEL, (x, top + 0.155, z), (0.06, 0.05, 0.05), 0)
            member(a, YELLOW, (x, top + 0.158, z + 0.03), (x, top + 0.158, z + 0.11), 0.018, 0.008, 0)
        bar(a, GREY, (-1.85, top + 0.075, z), (1.85, top + 0.075, z), 0.032)
        for y in (0.62, 1.38):  # clamp bars
            for k in (-1, 1):
                member(a, GREY, (-1.92, top + y, z + k * 0.178), (1.92, top + y, z + k * 0.178), 0.012, 0.05, 0, up=Y)
            for i in range(9):
                x = -1.92 + 0.48 * i
                member(a, GREY, (x, top + y, z - 0.18), (x, top + y, z + 0.18), 0.012, 0.05, 0, up=Y)
    for x in (-1.94, 0.0, 1.94):
        for z in (-0.82, -0.03):
            member(a, GREY, (x, 0.3, z), (x, 1.83, z), 0.06, 0.06, 0.006)
        member(a, GREY, (x, 1.8, -0.82), (x, 1.8, -0.03), 0.06, 0.06, 0.006)
    for z in (-0.82, -0.03):
        member(a, GREY, (-1.97, 1.815, z), (1.97, 1.815, z), 0.05, 0.05, 0.006)
    for s in (-1, 1):
        member(a, GREY, (s * 1.94, 0.35, -0.8), (s * 1.94, 1.76, -0.05), 0.03, 0.03, 0)
        lug(a, GREY, (s * 1.94, 1.9, -0.42), X, Y, 0.05, 0.026, 0.5, 0.08, 8)

    # --- fluid tank with level glass, filler, drain
    tx, tz = 0.95, 0.42
    block(a, GREY, (tx, top + 0.29, tz), (1.9, 0.5, 0.62), 0.014, 1, 0.5)
    for x in (tx - 0.8, tx + 0.8):
        block(a, GREY, (x, top + 0.02, tz), (0.08, 0.05, 0.6), 0)
    for x in (tx - 0.32, tx + 0.32):
        member(a, GREY, (x, top + 0.05, tz + 0.312), (x, top + 0.53, tz + 0.312), 0.04, 0.02, 0, up=Z)
    cover(a, GREY, (tx + 0.64, top + 0.3, tz + 0.31), Z, 0.42, 0.34, 0.014, (3, 3), 0.011, 0.04)
    bar(a, STEEL, (tx - 0.6, top + 0.1, tz + 0.33), (tx - 0.6, top + 0.48, tz + 0.33), 0.012)
    for y in (0.1, 0.48):
        block(a, STEEL, (tx - 0.6, top + y, tz + 0.32), (0.04, 0.04, 0.04), 0)
    bar(a, STEEL, (tx + 0.8, top + 0.53, tz - 0.12), (tx + 0.8, top + 0.6, tz - 0.12), 0.05)

    # --- the board above the tank (ROADMAP 1h.7c), worked by somebody who stands in front of it. From the left hand to the
    #     right: the switches of both pumps, the levers of the annular preventer, the pipe rams and the blind rams, each to the
    #     left for open and to the right for close, the last one under a cover; at the end the valve of the bottles
    py, F, N = top + 0.54, tz + 0.24, Z  # over the front edge of the tank, an arm away from who stands before it
    pivot, step = py + 0.34, 0.27
    for x in (tx - 0.84, tx + 0.84):
        member(a, GREY, (x, top + 0.5, F - 0.12), (x, py + 1.0, F - 0.12), 0.05, 0.05, 0.006)
    b = board(a, (tx, py + 0.523, F), N, 1.78, 0.96)
    vp = pivot - (py + 0.523)  # height of the pivots, counted from the middle of the board
    levers = [('annular', -0.24), ('pipe', -0.24 + step), ('blind', -0.24 + 2 * step)]
    # the way of the fluid: from the pumps past the gauge of the store to the levers, from the right hand the bottles
    line_sign(b, [(-0.49, vp + 0.19), (-0.49, vp + 0.135), (0.73, vp + 0.135)], 0, 0, 0.006)
    for n, u in levers:
        line_sign(b, [(u, vp + 0.135), (u, vp - 0.03)], 0, 0, 0.006)
        for s in (-1, 1):
            line_sign(b, [(u, vp - 0.03), (u + s * 0.055, vp - 0.085)], 0, 0, 0.004)
    for u in (-0.56, -0.42):
        line_sign(b, [(u, vp + 0.05), (u, vp + 0.10), (-0.49, vp + 0.135)], 0, 0, 0.004)
    for n, u in levers:
        P = b.on(u, vp)
        bar(a, STEEL, P, P + N * 0.045, 0.036, 0.004, 12)
        for s in (-1, 0, 1):  # three places
            d = Vector((math.sin(0.5 * s), math.cos(0.5 * s), 0))
            strip(a, WHITE, P + d * 0.215 + N * 0.0042, P + d * (0.235 if s else 0.228) + N * 0.0042, N, 0.008, 0.001)
        with a.move('lever_' + n, 'lever', -N, tuple(P), (-0.5, 0.5)):
            bar(a, STEEL, P + N * 0.045, P + N * 0.072, 0.024, 0.003, 10)
            member(a, STEEL, P + N * 0.060 - Y * 0.012, P + N * 0.060 + Y * 0.10, 0.022, 0.012, 0, up=N)
            bar(a, YELLOW if n == 'blind' else RED, P + N * 0.060 + Y * 0.092, P + N * 0.060 + Y * 0.205, 0.0165, 0.005, 12, True)
        b.lamp(f'lamp_{n}_open', GREEN, u - 0.055, vp - 0.115, 0.015)
        b.lamp(f'lamp_{n}_shut', RED, u + 0.055, vp - 0.115, 0.015)
    # signs below the lamps, seen from above: a ring around pipe; two blocks with a hollow each around pipe; two flat blocks
    ring = [(math.cos(q * PI / 10), math.sin(q * PI / 10)) for q in range(20)]
    vs = vp - 0.185
    (ua, up_, ub) = (u for _, u in levers)
    b.mark([(x * 0.030, y * 0.030) for x, y in ring], ua, vs)
    b.mark([(x * 0.0155, y * 0.0155) for x, y in ring], ua, vs, mat=RUBBER)
    b.mark([(x * 0.0085, y * 0.0085) for x, y in ring], ua, vs)
    for s in (-1, 1):
        hollow = [(s * 0.015 * math.cos(q * PI / 6), 0.015 * math.sin(q * PI / 6)) for q in range(-3, 4)]
        b.mark([(s * 0.002, -0.020), (s * 0.045, -0.020), (s * 0.045, 0.020), (s * 0.002, 0.020), *[(x + s * 0.002, y) for x, y in hollow][::-1]], up_, vs)
        b.mark([(s * 0.002, -0.020), (s * 0.045, -0.020), (s * 0.045, 0.020), (s * 0.002, 0.020)], ub, vs)
    b.mark([(x * 0.0085, y * 0.0085) for x, y in ring], up_, vs)
    # cover over the lever of the blind rams: a hood of sheet with a wide window. It hangs on two arms by the
    # upper edge of its front, so it turns up and over without touching the board; one lifts it by its grip
    hw, hh, hd = 0.128, 0.335, 0.125
    H = b.on(ub, vp + 0.268, hd + 0.006)
    for s in (-1, 1):
        member(a, STEEL, H + X * s * (hw + 0.012) - N * (hd + 0.004), H + X * s * (hw + 0.012) + N * 0.010, 0.006, 0.026, 0, up=Y)
        bar(a, STEEL, H + X * s * (hw - 0.03), H + X * s * (hw + 0.018), 0.008, seg=8)
    with a.move('cover', 'tilt', -X, tuple(H), (0, 2.9)):
        for s in (-1, 1):
            block(a, YELLOW, H + X * s * hw - Y * hh / 2 - N * hd / 2, (0.008, hh, hd), 0.002)
            block(a, YELLOW, H + X * s * (hw - 0.014) - Y * hh / 2, (0.036, hh, 0.008), 0.002)
        for y in (-0.018, -hh + 0.024):
            block(a, YELLOW, H + Y * y, (2 * hw - 0.05, 0.044, 0.008), 0.002)
        block(a, YELLOW, H - Y * 0.002 - N * hd / 2, (2 * hw, 0.008, hd), 0.002)
        for k in (-0.045, 0.0, 0.045):
            bar(a, YELLOW, H + X * k - Y * 0.03, H + X * k - Y * (hh - 0.03), 0.004, seg=5)
        grip(a, STEEL, tuple(H - Y * (hh - 0.024) + N * 0.004), N, X, 0.12, 0.008, 0.042)
    # gauges in the height of the eyes: the store (large), the annular preventer, the rams
    vg = 0.325
    b.gauge('store', -0.49, vg - 0.02, 0.095)
    b.gauge('on_annular', ua, vg, 0.068)
    b.gauge('on_rams', up_, vg, 0.068)
    tri = [(-0.062, -0.050), (0.062, -0.050), (0.0, 0.060)]  # careful with the lever below
    b.mark(tri, ub, vg - 0.01, mat=YELLOW)
    slab(a, RUBBER, [(-0.006, -0.012), (0.006, -0.012), (0.008, 0.030), (-0.008, 0.030)], N, 0.0052, 0.0060, 0, u=X, c=tuple(b.on(ub, vg - 0.01)))
    slab(a, RUBBER, [(-0.007, -0.036), (0.007, -0.036), (0.007, -0.022), (-0.007, -0.022)], N, 0.0052, 0.0060, 0, u=X, c=tuple(b.on(ub, vg - 0.01)))
    # switches of the pumps: a bar across a round plate; to the left off, to the right automatic
    for n, u in (('electric', -0.56), ('air', -0.42)):
        P = b.on(u, vp, 0.003)
        for s, mark in ((-1, [(0.6 * x * 0.010, 0.6 * y * 0.010) for x, y in ring]), (1, [(-0.007, -0.008), (0.007, -0.008), (0.0, 0.010)])):
            b.mark(mark, u + s * 0.036, vp + 0.050)
        bar(a, STEEL, P, P + N * 0.006, 0.036, 0.002, 16)
        with a.move(n, 'lever', -N, tuple(P), (-0.6, 0.6)):
            bar(a, RUBBER, P + N * 0.006, P + N * 0.026, 0.020, 0.003, 12)
            member(a, WHITE, P + N * 0.034 - Y * 0.040, P + N * 0.034 + Y * 0.040, 0.018, 0.022, 0.003, up=N)
            strip(a, RUBBER, P + N * 0.0456 + Y * 0.012, P + N * 0.0456 + Y * 0.036, N, 0.005, 0.001)
    b.lamp('lamp_run', GREEN, -0.56, vp - 0.115, 0.015)
    b.lamp('lamp_air', GREEN, -0.42, vp - 0.115, 0.015)
    line_sign(b, [(0.006, 0.016), (-0.006, 0.002), (0.006, -0.002), (-0.006, -0.016)], -0.56, vs, 0.004, 1.3)  # a spark; three waves of air
    for k in (-0.012, 0.0, 0.012):
        line_sign(b, [(-0.018, k - 0.004), (-0.006, k + 0.004), (0.006, k - 0.004), (0.018, k + 0.004)], -0.42, vs, 0.0035)
    # valve of the bottles on their line: its lever lies along the line when it is open
    V = b.on(0.60, vp, 0.055)
    bar(a, STEEL, V - X * 0.13, V + X * 0.24, 0.017, seg=8)
    for x in (-0.13, 0.24):
        bar(a, STEEL, V + X * x, V + X * x - N * 0.06, 0.017, seg=8)
        bar(a, STEEL, V + X * x - N * 0.052, V + X * x - N * 0.044, 0.030, seg=6)
    block(a, STEEL, V, (0.075, 0.062, 0.062), 0.008)
    bar(a, STEEL, V + N * 0.03, V + N * 0.048, 0.014, seg=8)
    with a.move('bank', 'lever', -N, tuple(V + N * 0.048), (0, PI / 2)):
        member(a, RED, V + N * 0.054 - Y * 0.018, V + N * 0.054 + Y * 0.10, 0.026, 0.008, 0, up=N)
        bar(a, RED, V + N * 0.054 + Y * 0.08, V + N * 0.054 + Y * 0.19, 0.0145, 0.005, 10, True)
    for k in (-0.045, 0.0, 0.045):  # three bottles
        b.mark([(-0.012, -0.030), (0.012, -0.030), (0.012, 0.014), (0.005, 0.024), (0.005, 0.032), (-0.005, 0.032), (-0.005, 0.024), (-0.012, 0.014)], 0.62 + k, vp - 0.115)
    # two lines from each lever down behind the board to the hose connections
    for i in range(6):
        x = tx + levers[i // 2][1] + (-0.03 if i % 2 == 0 else 0.03)
        pipe(a, STEEL, [(x, pivot, F - 0.085), (x, pivot, F - 0.14), (x, py + 0.02, F - 0.14), (x, py + 0.02, tz - 0.34)], 0.013, None, 0.04, 1)

    # --- electric pump: motor, coupling guard, crank case with three plungers
    mx, mz = -1.62, 0.42
    block(a, GREY, (-1.18, top + 0.05, mz), (1.55, 0.1, 0.42), 0.01)
    c = Vector((mx, top + 0.33, mz))
    turn(a, GREY, c, X, [(0.13, -0.32), (0.185, -0.3), (0.185, -0.2), (0.17, -0.19), (0.17, 0.2), (0.185, 0.21), (0.185, 0.26), (0.08, 0.29)], 20)
    for p in circle(c, X, 0.178, 10, PI / 10):
        member(a, GREY, p - X * 0.18, p + X * 0.2, 0.008, 0.032, 0, up=p - c)
    block(a, GREY, c + Vector((0.0, 0.205, 0)), (0.18, 0.1, 0.15), 0.01)
    for x in (-0.14, 0.14):
        block(a, GREY, (mx + x, top + 0.14, mz), (0.07, 0.1, 0.34), 0)
    turn(a, YELLOW, (mx + 0.28, c.y, mz), X, [(0.12, 0), (0.12, 0.22)], 16)
    ex = mx + 0.72
    block(a, RED, (ex, top + 0.3, mz), (0.42, 0.42, 0.34), 0.03, 2)
    cover(a, RED, (ex, top + 0.3, mz + 0.17), Z, 0.3, 0.28, 0.014, (2, 3), 0.011, 0.04)
    for i in (-1, 0, 1):
        bar(a, STEEL, (ex + i * 0.125, top + 0.5, mz), (ex + i * 0.125, top + 0.62, mz), 0.03)
        bar(a, STEEL, (ex + i * 0.125, top + 0.57, mz), (ex + i * 0.125, top + 0.6, mz), 0.05, seg=6)
    block(a, STEEL, (ex, top + 0.68, mz), (0.42, 0.13, 0.15), 0.014)
    pipe(a, STEEL, [(ex + 0.2, top + 0.68, mz), (ex + 0.32, top + 0.68, mz), (ex + 0.32, top + 0.68, 0.1), (ex + 0.32, top + 0.075, 0.1), (ex + 0.32, top + 0.075, -0.23)], 0.022, None, 0.08, 3)
    pipe(a, GREY, [(ex - 0.12, top + 0.66, mz + 0.05), (ex - 0.12, top + 0.66, mz + 0.24), (ex + 0.3, top + 0.12, mz + 0.24), (tx - 0.94, top + 0.12, mz + 0.24)], 0.028, None, 0.08, 3)
    # --- air driven pump beside the tank
    ax, az = -0.36, 0.42
    bar(a, GREY, (ax, top, az), (ax, top + 0.05, az), 0.13)
    bar(a, STEEL, (ax, top + 0.05, az), (ax, top + 0.42, az), 0.05)
    block(a, STEEL, (ax, top + 0.2, az), (0.14, 0.12, 0.12), 0.012)
    turn(a, RED, (ax, top + 0.42, az), Y, [(0.09, 0), (0.15, 0.02), (0.15, 0.3), (0.12, 0.34), (0.05, 0.36)], 18)
    for p in circle((ax, top + 0.44, az), Y, 0.162, 6):
        bar(a, STEEL, p, p + Y * 0.27, 0.009, seg=5)
    hose(a, [(ax, top + 0.79, az), (ax, top + 0.9, az), (ax - 0.12, top + 0.88, az - 0.14), (ax - 0.16, top + 0.5, az - 0.26), (ax - 0.16, top + 0.1, az - 0.3)], 0.016, 12, 6)
    pipe(a, STEEL, [(ax + 0.06, top + 0.2, az), (ax + 0.18, top + 0.2, az), (ax + 0.18, top + 0.075, az - 0.2), (ax + 0.18, top + 0.075, -0.62)], 0.018, None, 0.06, 2)

    # --- hose connections towards the preventers, south-west side
    block(a, GREY, (-2.03, top + 0.32, 0.42), (0.03, 0.36, 0.62), 0.007)
    for i in range(8):
        y, z = top + 0.24 + 0.16 * (i // 4), 0.2 + 0.146 * (i % 4)
        bar(a, STEEL, (-2.02, y, z), (-2.09, y, z), 0.03, seg=6)
        bar(a, STEEL, (-2.08, y, z), (-2.13, y, z), 0.019)
    at = lambda u, v, up=0.08: tuple(b.on(u, v, up))  # noqa: E731
    a.anchors = {'bottles': (0.0, 2.05, -0.42), 'panel': (tx, py + 1.12, tz), 'pumps': (-1.25, 1.2, 0.42), 'tank': (tx + 0.5, 0.75, 0.78),
                 'store': at(-0.49, vg - 0.02), 'on_annular': at(ua, vg), 'on_rams': at(up_, vg), 'electric': at(-0.56, vp), 'air': at(-0.42, vp), 'bank': at(0.60, vp + 0.05, 0.14), 'lamps': at(up_, vp - 0.115),
                 'lever_annular': at(ua, vp + 0.15, 0.12), 'lever_pipe': at(up_, vp + 0.15, 0.12), 'lever_blind': at(ub, vp + 0.15, 0.12), 'cover': at(ub, vp - 0.02, 0.18)}
    return a, {'az': -0.45, 'el': 0.28, 'dist': 5.4}, {}, {}


MODELS = {
    'mud_pump': (mud_pump, 'Horizontal triplex mud pump with belt drive'),
    'shale_shaker': (shale_shaker, 'Linear-motion shale shaker with feeder box'),
    'bop_stack': (bop_stack, 'Blowout preventer stack on the wellhead'),
    'bop_cut': (bop_cut, 'Preventers cut open: annular, pipe rams, blind rams'),
    'accumulator': (accumulator, 'Control unit of the preventers with accumulator bottles'),
}


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, (build, title) in MODELS.items():
        if ONLY and name not in ONLY:
            continue
        model, view, groups, shaded = build()  # groups: moves driven together; shaded: moves that darken each other
        write(model, bake(model, groups=shaded), os.path.join(OUT, name), title, view, groups)
