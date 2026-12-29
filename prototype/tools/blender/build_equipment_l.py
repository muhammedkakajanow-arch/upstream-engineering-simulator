"""Gas compressor with its scrubber fittings, and the fans of the gas coolers, on the production platform (ROADMAP 1h.7h).
Counted like the platform they stand on (build_platform.py).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_l.py [output_dir] [model ...]   # default public/assets3d/equipment

Output: .glb and .json (schema use.equipment/1, equip_info.py) for
    compressor    replaces far_compressor_1 and _2 of platform_main.glb; the vessel of the scrubber stays there
    cooler_fans   the two fans of one cooler; replaces far_fans_1 .. _3
The panel in front of the first compressor is a model of its own (build_controls.py, compressor_panel).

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

from build_equipment_b import ball_valve  # noqa: E402
from build_equipment_e import control_valve, shut_valve  # noqa: E402
from build_equipment_f import swing_check  # noqa: E402
from hero_mesh import NX, NY, NZ, PI, X, Y, Z, Hero, vec  # noqa: E402

BLUE, YEL, RED, GREY, WHITE = 'Paint_Blue', 'Paint_Yellow', 'Paint_Red', 'Paint_Grey', 'Paint_White'
STEEL, RUB, GAS, WATER = 'Steel_Bare', 'Rubber', 'Paint_Yellow', 'Paint_Green'

# --- shared with the simple twin in build_platform.py (far_compressor): counted from the middle of the skid on its deck
AT = (-17.0, 7.0, -6.0)
LOW_SHAFT, SHAFT = 1.08, 1.40  # height of the motor shaft; of the fast shaft of the compressor
MOTOR, CASE = -1.30, (1.25, 3.60)  # where the motor begins; both ends of the casing
RC, RS, RO, RB = 0.62, 0.13, 0.12, 0.08  # casing, pipes: in, out, back
IN, OUTLET = 1.80, 3.10  # x of the two nozzles
INLET_Y, RUN = 3.30, 2.82  # height of the inlet valve; of the outlet pipe on its way to the riser
CHECK, OUT_VALVE, RISE = -0.72, -1.34, -2.0  # z along the outlet pipe
SCRUB, RV = 5.60, 0.60  # scrubber
BACK_X, BACK_Z, BACK_Y, BACK_VALVE, POST = 4.40, -1.30, 2.25, 5.02, 4.64
DRAIN = (5.98, 1.02, -1.28)
GLASS = (5.08, 1.05, 1.95, -0.66)  # level column: x, foot, top, z
# --- fans, shared as well: middle of the first cooler, height, distance of both fans from it
COOLER, FAN_Y, FAN_Z = (-12.4, 14.0, -8.0), 4.36, 2.0


def guard(h, x0, x1, y, r, foot, n=3):
    """A cage over a turning shaft: one sees that it turns."""
    for k in range(n):
        x = x0 + (x1 - x0) * k / (n - 1)
        h.ringbar(YEL, (x, y, 0), X, r, 0.011, 16, 5, math.radians(-115), math.radians(115), start=Y)
        for s in (-1, 1):
            h.bar(YEL, (x, y - r * 0.42, s * r * 0.91), (x, foot, s * r * 0.91), 0.020, 0.010)
    for k in range(9):
        a = math.radians(-108 + 27 * k)
        p = (y + r * math.cos(a), r * math.sin(a))
        h.rod(YEL, (x0, p[0], p[1]), (x1, p[0], p[1]), 0.006, 5)


def compressor(out):
    h = Hero('compressor', 'Motor-driven gas compressor with its oil and the drains of its scrubber', floor=AT[1])
    ax, ay, az = AT
    h.occ = [((ax + SCRUB - 0.42, ay + 0.6, az - 0.42), (ax + SCRUB + 0.42, ay + 4.2, az + 0.42))]
    with h.at(AT):
        # --- skid
        with h.on(tag='skid'):
            for s in (-1, 1):
                h.channel(YEL, (-4.0, 0.14, s * 1.66), (4.0, 0.14, s * 1.66), 0.28, 0.10, 0.014)
            for x in (-3.95, -1.25, 1.25, 3.95):
                h.box(YEL, (x, 0.14, 0), (0.10, 0.25, 3.24))
            h.box(GREY, (0, 0.275, 0), (7.9, 0.016, 3.24))
            for x in (-3.4, 0.0, 3.4):
                for s in (-1, 1):
                    h.box(YEL, (x, 0.02, s * 1.78), (0.24, 0.03, 0.16))
                    h.nut(STEEL, (x, 0.035, s * 1.80), Y, 0.024, 0.03)
            h.box(GREY, (-2.55, 0.33, 0), (2.10, 0.10, 1.36), 0.012)  # plinths
            h.box(GREY, (0.05, 0.36, 0), (1.06, 0.16, 1.10), 0.012)
            for x in (1.56, 3.28):
                h.box(GREY, (x, 0.34, 0), (0.42, 0.12, 1.36), 0.012)
        # --- motor, slow shaft, gear box, fast shaft
        with h.on(tag='motor'):
            h.motor(BLUE, (MOTOR, LOW_SHAFT, 0), NX, 0.70, 2.50, ribs=26, seg=30, box=1, foot_drop=LOW_SHAFT - 0.38, cowl=GREY)
        with h.move('shaft', 'spin', (-0.9, LOW_SHAFT, 0), X), h.on(tag='shaft'):
            h.rod(STEEL, (MOTOR - 0.02, LOW_SHAFT, 0), (-0.48, LOW_SHAFT, 0), 0.060, 14)
            for x0, x1 in ((-1.13, -0.98), (-0.92, -0.77)):
                h.disc(RED, (0, LOW_SHAFT, 0), X, 0.165, x0, x1, 20, 0.010)
            h.bolts(STEEL, (-1.13, LOW_SHAFT, 0), NX, 0.125, 8, 0.016, 0.020)
            h.bar(WHITE, (-1.055, LOW_SHAFT + 0.05, 0), (-1.055, LOW_SHAFT + 0.168, 0), 0.030, 0.155, up=X)
        with h.on(tag='guard'):
            guard(h, -1.22, -0.58, LOW_SHAFT, 0.25, 0.28)
        with h.on(tag='gear'):
            for lo, hi, w in ((0.44, 1.235, 0.50), ):
                h.cast(GREY, [(-w, lo), (w, lo), (w, hi), (-w, hi)], -0.44, 0.56, 'x', r=0.03, seg=2)
            top = [(-0.50, 1.265), (0.50, 1.265), (0.50, 1.36), (0.30, 1.72), (0.12, 1.79), (-0.12, 1.79), (-0.30, 1.72), (-0.50, 1.36)]
            h.cast(GREY, top, -0.44, 0.56, 'x', r=0.05, seg=2, b=0.02)
            h.box(GREY, (0.06, 1.25, 0), (1.12, 0.05, 1.12), 0.006)  # where both halves meet
            for x in (-0.36, -0.08, 0.20, 0.48):
                for s in (-1, 1):
                    h.nut(STEEL, (x, 1.275, s * 0.53), Y, 0.020, 0.024)
            for x in (-0.30, 0.42):  # ribs below
                for s in (-1, 1):
                    h.gusset(GREY, (x, 0.45, s * 0.50), (0, 0.55, 0), (0, 0, s * 0.12), 0.024)
            h.lathe(GREY, (-0.44, LOW_SHAFT, 0), NX, [(0.20, 0), (0.20, 0.03), (0.13, 0.05), (0.13, 0.08), (0.075, 0.085)], 20, caps=False)
            h.lathe(GREY, (0.56, SHAFT, 0), X, [(0.16, 0), (0.16, 0.03), (0.105, 0.05), (0.105, 0.08), (0.055, 0.085)], 18, caps=False)
            h.disc(GREY, (0.02, 1.0, -0.50), NZ, 0.17, 0, 0.018, 20)  # cover for a look inside
            h.bolts(STEEL, (0.02, 1.0, -0.518), NZ, 0.14, 8, 0.011, 0.012)
            h.lathe(YEL, (0.28, 1.74, 0.0), Y, [(0.030, 0), (0.030, 0.06), (0.055, 0.065), (0.055, 0.11), (0.03, 0.125)], 12, caps='end')  # breather
            for s in (-1, 1):
                h.eye(GREY, (0.06 + s * 0.30, 1.77, 0), X, 0.05, 0.022, seg=6)
        with h.move('fast', 'spin', (0.9, SHAFT, 0), X), h.on(tag='shaft'):
            h.rod(STEEL, (0.60, SHAFT, 0), (1.02, SHAFT, 0), 0.042, 12)
            for x0, x1 in ((0.69, 0.78), (0.82, 0.91)):
                h.disc(RED, (0, SHAFT, 0), X, 0.105, x0, x1, 18, 0.006)
            h.bar(WHITE, (0.80, SHAFT + 0.03, 0), (0.80, SHAFT + 0.108, 0), 0.024, 0.10, up=X)
        with h.on(tag='guard'):
            guard(h, 0.665, 0.935, SHAFT, 0.18, 1.10, 2)
            h.box(YEL, (0.80, 1.09, 0), (0.30, 0.02, 0.36), 0.003)
            h.bar(YEL, (0.80, 0.28, 0), (0.80, 1.08, 0), 0.07, 0.07)
        # --- casing: a barrel with a heavy cover at each end, bearings outside of them
        a, b = CASE
        with h.on(tag='casing'):
            L = b - a
            h.lathe(BLUE, (a, SHAFT, 0), X, [(0.34, 0.0), (0.60, 0.01), (0.70, 0.03), (0.70, 0.15), (RC, 0.16), (RC, L - 0.16), (0.70, L - 0.15), (0.70, L - 0.03), (0.60, L - 0.01), (0.34, L)], 28, smooth=40)
            for x in (a + 0.44, a + 1.02, b - 0.36):
                h.lathe(BLUE, (x, SHAFT, 0), X, [(RC - 0.004, -0.045), (RC + 0.028, -0.030), (RC + 0.028, 0.030), (RC - 0.004, 0.045)], 28, caps=False, smooth=40)
            for x, d in ((a + 0.03, NX), (b - 0.03, X)):
                h.bolts(STEEL, (x, SHAFT, 0), d, 0.635, 14, 0.026, 0.045)
            for x in (1.56, 3.28):  # feet at the height of the shaft
                for s in (-1, 1):
                    h.box(BLUE, (x, SHAFT - 0.05, s * 0.66), (0.26, 0.07, 0.24), 0.008)
                    h.cast(GREY, [(s * 0.58, 0.40), (s * 0.72, 0.40), (s * 0.72, SHAFT - 0.085), (s * 0.58, SHAFT - 0.085)], x - 0.11, x + 0.11, 'x')
                    h.box(GREY, (x, 0.41, s * 0.65), (0.30, 0.025, 0.24))
                    h.nut(STEEL, (x, SHAFT - 0.015, s * 0.71), Y, 0.024, 0.028)
            for x in (IN, OUTLET):
                h.lathe(BLUE, (x, SHAFT, 0), Y, [(RS * 1.75, RC - 0.05), (RS * 1.35, RC + 0.06), (RS * 1.22, RC + 0.30)], 22, caps=False)
            h.plate_label((2.45, SHAFT + 0.10, -RC - 0.004), NZ, 0.20, 0.12)
            h.tube(STEEL, [(b + 0.02, SHAFT + 0.25, -0.18), (b + 0.10, SHAFT + 0.25, -0.18), (b + 0.10, 2.24, -0.18), (IN, 2.24, -0.30), (IN, 2.24, -0.14)], 0.024, 8, 0.09, 3)  # from the thrust side back to the inlet
        with h.on(tag='bearing'):
            h.lathe(GREY, (a, SHAFT, 0), NX, [(0.27, 0), (0.27, 0.03), (0.22, 0.05), (0.22, 0.17), (0.12, 0.19), (0.055, 0.195)], 24, caps=False)
            h.lathe(GREY, (b, SHAFT, 0), X, [(0.30, 0), (0.30, 0.03), (0.25, 0.05), (0.25, 0.22), (0.20, 0.26), (0.05, 0.27)], 24, caps='end')
            h.bolts(STEEL, (b + 0.03, SHAFT, 0), X, 0.275, 10, 0.012, 0.014)
            for x in (a - 0.11, b + 0.13):  # feelers for warmth and shaking, their cables run to the panel
                for t in (-0.6, 0.6):
                    d = vec((0, math.cos(t), math.sin(t)))
                    p = vec((x, SHAFT, 0)) + d * 0.22
                    h.disc(STEEL, p, d, 0.018, 0.0, 0.055, 8)
                    q = p + d * 0.055
                    if t < 0:
                        h.tube(RUB, [tuple(q), tuple(q + d * 0.06), (x, SHAFT + 0.18, -0.42), (x, 0.90, -0.78), (x, 0.31, -0.88), (x, 0.31, -1.40), (2.62 if x < 2 else 2.70, 0.31, -1.56)], 0.009, 5, 0.09, 2)
        # --- oil: tank, pump with its small motor, two filters, the pipes to the bearings
        with h.on(tag='oil'):
            z = -1.28
            h.box(BLUE, (-0.42, 0.55, z), (1.62, 0.50, 0.52), 0.025, 2)
            h.box(GREY, (-0.42, 0.808, z), (1.66, 0.014, 0.56), 0.004)
            h.lathe(GREY, (0.20, 0.815, z - 0.12), Y, [(0.05, 0), (0.05, 0.05), (0.065, 0.055), (0.065, 0.085)], 12, caps='end')
            h.box(STEEL, (0.02, 0.56, z - 0.268), (0.05, 0.30, 0.016), 0.003)  # oil level in the tank
            h.box('Line_Oil', (0.02, 0.51, z - 0.277), (0.022, 0.18, 0.006))
            h.small_motor(BLUE, (-0.80, 1.00, z), NX, 0.13, 0.40, box=1, foot=0.185)
            h.lathe(BLUE, (-0.52, 1.00, z), X, [(0.07, -0.05), (0.11, -0.03), (0.11, 0.07), (0.07, 0.09)], 16)
            h.box(BLUE, (-0.50, 0.87, z), (0.10, 0.12, 0.16), 0.004)
            h.tube(STEEL, [(-0.50, 0.90, z), (-0.50, 0.81, z)], 0.035, 8)
            h.tube(STEEL, [(-0.50, 1.10, z), (-0.50, 1.30, z), (-0.20, 1.30, z)], 0.028, 8, 0.07, 3)
            for x in (-0.13, 0.17):
                h.lathe(BLUE, (x, 0.815, z + 0.04), Y, [(0.05, 0), (0.095, 0.03), (0.095, 0.40), (0.115, 0.405), (0.115, 0.44), (0.06, 0.46), (0.02, 0.465)], 18, caps='end')
                h.bolts(STEEL, (x, 1.255, z + 0.04), Y, 0.095, 6, 0.008, 0.010)
            h.tube(STEEL, [(-0.20, 1.30, z), (0.17, 1.30, z), (0.17, 1.20, z)], 0.028, 8, 0.05, 2)
            h.tube(STEEL, [(0.26, 1.00, z + 0.04), (0.44, 1.00, z + 0.04), (0.44, 1.00, -0.86), (3.73, 1.00, -0.86), (3.73, SHAFT - 0.20, -0.20)], 0.030, 8, 0.09, 3)
            for x, y, zz in ((1.13, SHAFT - 0.16, -0.16), (0.30, 1.02, -0.50)):
                h.tube(STEEL, [(x, 1.00, -0.86), (x, 1.00, -0.60), (x, y, zz)], 0.020, 7, 0.06, 2)
            for x in (1.40, 2.45, 3.50):
                h.bar(GREY, (x, 0.28, -0.86), (x, 0.965, -0.86), 0.035, 0.035)
        with h.move('pump', 'spin', (-0.66, 1.00, z), X), h.on(tag='oil'):
            h.rod(STEEL, (-0.80, 1.00, z), (-0.56, 1.00, z), 0.016, 8)
            h.disc(RED, (0, 1.00, z), X, 0.042, -0.72, -0.62, 6)
        h.gauge('oil_local', (0.44, 1.02, -1.10), NZ, 0.062, 0.08, dial=WHITE)
        # --- the way in: down from the scrubber, over the inlet valve
        with h.on(tag='pipe_in'):
            h.joint(GAS, (IN, SHAFT + RC + 0.335, 0), Y, RS, RS * 1.75, 0.026, 8, 18, hub=0, plain=True)
            h.tube(GAS, [(IN, SHAFT + RC + 0.36, 0), (IN, INLET_Y - 0.19, 0)], RS, 18)
            h.tube(GAS, [(IN, INLET_Y + 0.19, 0), (IN, 3.92, 0)], RS, 18)
        with h.at((IN, INLET_Y, 0), Y, NZ):
            shut_valve(h, 'inlet', (0, 0, 0), X, RS, GAS, 0.42)
        # --- the way out: check valve, outlet valve, up to the coolers
        with h.on(tag='pipe_out'):
            h.joint(GAS, (OUTLET, SHAFT + RC + 0.335, 0), Y, RO, RO * 1.8, 0.026, 8, 18, hub=0, plain=True)
            h.tube(GAS, [(OUTLET, SHAFT + RC + 0.36, 0), (OUTLET, RUN, 0), (OUTLET, RUN, CHECK + 0.17)], RO, 18, 0.24, 4)
            h.tube(GAS, [(OUTLET, RUN, CHECK - 0.17), (OUTLET, RUN, OUT_VALVE + 0.17)], RO, 18)
            h.tube(GAS, [(OUTLET, RUN, OUT_VALVE - 0.17), (OUTLET, RUN, RISE), (OUTLET, 4.62, RISE)], RO, 18, 0.24, 4)
            for q in (CHECK + 0.205, CHECK - 0.205):
                h.joint(GAS, (OUTLET, RUN, q), Z, RO, RO * 1.8, 0.022, 8, 18, hub=0, plain=True)
            h.bar(GREY, (OUTLET + 0.28, 0.28, RISE + 0.40), (OUTLET + 0.28, RUN - RO - 0.05, RISE + 0.40), 0.07, 0.07)  # support
            h.bar(GREY, (OUTLET + 0.315, RUN - RO - 0.03, RISE + 0.40), (OUTLET - 0.12, RUN - RO - 0.03, RISE + 0.40), 0.07, 0.05)
        with h.at((OUTLET, RUN, CHECK), Z, Y):
            swing_check(h, (0, 0, 0), RO)
        with h.at((OUTLET, RUN, OUT_VALVE), NZ, NX):
            shut_valve(h, 'outlet', (0, 0, 0), X, RO, GAS, 0.40)
        h.gauge('press_in', (IN + RS * 0.99, 2.62, 0), NZ, 0.085, 0.10, dial=WHITE, stem_dir=X)
        h.gauge('press_out', (OUTLET + RO * 0.99, 2.56, 0), NZ, 0.085, 0.10, dial=WHITE, stem_dir=X)
        # --- line back: cool gas from the coolers in front of the scrubber once more
        with h.on(tag='pipe_back'):
            h.tube(GAS, [(BACK_X, 3.62, BACK_Z), (BACK_X, BACK_Y, BACK_Z), (BACK_VALVE - 0.17, BACK_Y, BACK_Z)], RB, 14, 0.17, 4)
            h.tube(GAS, [(BACK_VALVE + 0.17, BACK_Y, BACK_Z), (SCRUB, BACK_Y, BACK_Z), (SCRUB, BACK_Y, -RV + 0.02)], RB, 14, 0.17, 4)
            h.joint(GAS, (SCRUB, BACK_Y, -RV - 0.13), Z, RB, RB * 1.85, 0.02, 8, 16, hub=0, plain=True)
            h.bar(GREY, (POST, 0.0, BACK_Z), (POST, BACK_Y - RB - 0.01, BACK_Z), 0.07, 0.07)
            h.box(GREY, (POST, 0.008, BACK_Z), (0.20, 0.016, 0.20))
            h.ringbar(STEEL, (POST, BACK_Y, BACK_Z), X, RB + 0.012, 0.009, 14, 5, math.radians(-95), math.radians(95), start=Y)
        control_valve(h, 'back', (BACK_VALVE, BACK_Y, BACK_Z), X, RB, GAS)
        # --- scrubber: column with a float beside the vessel, a drain that works by itself and one for the hand
        gx, y0, y1, gz = GLASS
        with h.on(tag='level'):
            d = vec((SCRUB - gx, 0, -gz)) / math.hypot(SCRUB - gx, gz)
            for y in (y0 - 0.05, y1 + 0.05):
                p = vec((SCRUB, y, 0)) - d * (RV - 0.02)
                h.tube(GREY, [tuple(p), (gx, y, gz)], 0.026, 8)
                h.disc(STEEL, p, tuple(-d), 0.06, 0.0, 0.022, 12)
            h.rod(STEEL, (gx, y0 - 0.14, gz), (gx, y1 + 0.14, gz), 0.034, 12, 0.006)
            w = (gx - 0.012, (y0 + y1) / 2, gz - 0.048)
            h.box(WHITE, w, (0.10, y1 - y0 + 0.06, 0.012), 0.002)
            for k in range(11):
                y = y0 + (y1 - y0) * k / 10
                h.box(RUB, (gx - 0.044, y, gz - 0.055), (0.030 if k % 5 else 0.042, 0.007, 0.003))
            h.box(YEL, (gx + 0.024, y0 + 0.85 * (y1 - y0), gz - 0.055), (0.014, 0.30 * (y1 - y0), 0.003))  # too much
        with h.move('level', 'slide', (gx, y0, gz - 0.058), Y, [0.0, round(y1 - y0, 3)]):
            h.box(RED, (gx + 0.002, y0, gz - 0.060), (0.036, 0.055, 0.016), 0.004)
        dx, dy, dz = DRAIN
        with h.on(tag='drain'):
            r = 0.030
            h.tube(WATER, [(SCRUB, 0.42, -0.50), (SCRUB, 0.42, -0.92)], r, 10)
            h.tube(WATER, [(SCRUB, 0.42, -0.92), (dx, 0.42, -0.92), (dx, 1.36, -0.92), (dx, 1.36, dz), (dx, dy + 0.08, dz)], r, 10, 0.09, 3)
            h.tube(WATER, [(dx, dy - 0.08, dz), (dx, 0.40, dz)], r, 10)
            h.tube(WATER, [(SCRUB, 0.42, -0.92), (5.40, 0.42, -0.92)], r, 10)
            h.tube(WATER, [(5.06, 0.42, -0.92), (4.86, 0.42, -0.92), (4.86, 0.09, -0.92), (4.86, 0.09, dz), (dx - 0.14, 0.09, dz)], r, 10, 0.08, 3)
            h.lathe(WATER, (SCRUB, 0.42, -0.92), X, [(r * 1.35, -0.07), (r * 1.35, 0.07)], 10)
            # open funnel over the drain in the deck: one sees what runs out
            h.lathe(STEEL, (dx, 0.0, dz), Y, [(0.150, 0.0), (0.155, 0.16), (0.150, 0.20), (0.138, 0.20), (0.132, 0.06), (0.03, 0.05)], 18, caps='end')
        control_valve(h, 'auto', (5.23, 0.42, -0.92), X, r, WATER)
        with h.at((dx, dy, dz), NY, NZ):
            ball_valve(h, 'drain', r, 0.20, is_open=False)
        for n, p in (('scrubber', (SCRUB, 2.9, -0.62)), ('level', (gx, y1 + 0.24, gz)), ('inlet', (IN, INLET_Y + 0.30, -0.20)), ('motor', (-2.3, 1.95, 0)), ('gear', (0.06, 2.0, 0)), ('casing', (2.45, 2.18, 0)), ('oil', (-0.45, 1.42, -1.28)),
                     ('back', (BACK_VALVE, BACK_Y + 0.55, BACK_Z)), ('check', (OUTLET, RUN + 0.36, CHECK)), ('outlet', (OUTLET, RUN + 0.36, OUT_VALVE)), ('drain', (dx, dy + 0.20, dz - 0.12)), ('auto', (5.23, 0.90, -0.92))):
            h.anchor(n, p)
    h.view = {'az': PI, 'el': 0.32, 'dist': 9.6, 'target': [ax + 1.0, ay + 1.6, az]}
    w = lambda *q: [[round(ax + x, 3), round(ay + y, 3), round(az + z, 3)] for x, y, z in q]  # noqa: E731
    h.extra = {'flow': {'in': w((SCRUB, 4.55, 0), (SCRUB, 5.0, 0), (IN, 5.0, 0), (IN, 2.1, 0)), 'out': w((OUTLET, 2.1, 0), (OUTLET, RUN, 0), (OUTLET, RUN, RISE), (OUTLET, 6.6, RISE)),
                        'back': w((BACK_X, 6.3, BACK_Z), (BACK_X, BACK_Y, BACK_Z), (SCRUB, BACK_Y, BACK_Z), (SCRUB, BACK_Y, -RV)), 'drain': w((dx, 0.40, dz), (dx, 0.08, dz))}}
    return h.finish(out, refine=0.06)


def cooler_fans(out):
    h = Hero('cooler_fans', 'Two fans on top of a cooler', floor=None)
    x, y, z = COOLER
    h.occ = [((x - 2.0, y + 3.0, z - 4.0), (x + 2.0, y + 4.1, z + 4.0))]
    for name, s in (('fan_a', -1), ('fan_b', 1)):
        with h.at((x, y + FAN_Y, z + s * FAN_Z)):
            h.lathe(GREY, (0, 0, 0), Y, [(0.17, -0.25), (0.17, -0.16), (0.10, -0.14), (0.10, -0.105)], 16, caps=False)  # bearing on the bar below
            h.bar(GREY, (-1.52, -0.20, 0), (1.52, -0.20, 0), 0.10, 0.07)
            for r in (0.42, 0.80, 1.18):  # guard above the blades
                h.ringbar(STEEL, (0, 0.245, 0), Y, r, 0.007, 32, 4)
            for k in range(3):
                d = (1.56 * math.cos(PI * k / 3 + 0.3), 1.56 * math.sin(PI * k / 3 + 0.3))
                h.rod(STEEL, (-d[0], 0.232, -d[1]), (d[0], 0.232, d[1]), 0.009, 5)
            with h.move(name, 'spin', (0, 0, 0), Y):
                h.lathe(GREY, (0, 0, 0), Y, [(0.20, -0.10), (0.24, -0.06), (0.24, 0.10), (0.16, 0.17), (0.05, 0.19)], 20)
                for k in range(6):
                    with h.at((0, 0, 0), (math.cos(PI * k / 3), 0, math.sin(PI * k / 3)), Y):
                        ring = []
                        for r, wide, tilt in ((0.22, 0.13, 0.62), (0.55, 0.20, 0.42), (1.00, 0.19, 0.28), (1.46, 0.14, 0.20)):
                            c, q = math.cos(tilt), math.sin(tilt)
                            ring.append([(r, v * c - u * q, u * c + v * q) for u, v in ((-wide, -0.006), (-wide * 0.2, -0.022), (wide, -0.006), (wide, 0.006), (-wide * 0.2, 0.016), (-wide, 0.006))])
                        h.skin(WHITE if k == 0 else STEEL, ring, smooth=60)
            h.anchor(name, (0, 0.3, 0))
    h.view = {'az': 0.6, 'el': 0.6, 'dist': 9.0, 'target': [x, y + 4.3, z]}
    return h.finish(out, refine=0.4)


MODELS = {'compressor': compressor, 'cooler_fans': cooler_fans}

if __name__ == '__main__':
    for name, build in MODELS.items():
        if not ONLY or name in ONLY:
            build(OUT)
