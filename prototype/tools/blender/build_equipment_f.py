"""Export pump and metering skid on the lower deck of the production platform (ROADMAP 1h.7d3). Counted like the platform
they stand on (build_platform.py).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_f.py [output_dir] [model ...]   # default public/assets3d/equipment

Output: export_pump and meter_skid, .glb and .json (schema use.equipment/1, equip_info.py); they replace far_export_pump_* and
far_meter_skid of platform_main.glb. The wheels of the pump have level stems, so that somebody beside the pump can turn them.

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

from build_equipment_b import ball_valve, gate_valve  # noqa: E402
from build_equipment_e import control_valve, shut_valve  # noqa: E402
from hero_mesh import NX, NY, PI, X, Y, Z, Hero, vec  # noqa: E402

BLUE, YEL, RED, GREY, WHITE = 'Paint_Blue', 'Paint_Yellow', 'Paint_Red', 'Paint_Grey', 'Paint_White'
STEEL, RUB, OIL, GRAT = 'Steel_Bare', 'Rubber', 'Line_Oil', 'Grating'

# --- pump, shared with the simple twin in build_platform.py: middle line of the first one, distance to the next
PUMP_Z, STEP = -6.2, -2.7
SHAFT = 0.75  # height of the shaft and of the suction line
HIGH = 1.55  # height of the outlet line
CASING, MOTOR = -1.15, 0.12  # middle of the casing; where the motor begins
SUCTION, STRAINER, CHECK, OUTLET, RISE = -2.42, -1.90, -1.66, -2.22, -2.76
HEADER_IN, HEADER_OUT = -2.95, -3.60
RS, RO, RB = 0.11, 0.085, 0.04
# --- metering, shared too
FIRST, SECOND, CROSS = -11.2, -12.6, -11.9  # z of the two lines and of the way from one to the other
LEVEL, RL = 1.0, 0.10
ENDS = (-5.4, -14.2)  # headers: where the oil comes in, where it goes on
VALVE_IN, METER, VALVE_OUT, CROSS_VALVE = -6.35, -9.0, -13.25, -10.0
CROSS_X = (-12.1, -7.35)


def swing_check(h, c, r):
    """Swing check valve in a line along X; outside an arm with a weight goes up with the flap (move `check`)."""
    x, y, z = c
    h.lathe(GREY, c, X, [(r * 1.1, -0.19), (r * 1.3, -0.16), (r * 1.75, -0.08), (r * 1.85, 0.0), (r * 1.7, 0.08), (r * 1.25, 0.16), (r * 1.1, 0.19)], 18, caps=False)
    h.disc(GREY, c, Y, r * 1.15, r * 1.5, r * 1.5 + 0.055, 14, 0.006)
    h.bolts(STEEL, (x, y + r * 1.5 + 0.055, z), Y, r * 0.95, 6, 0.008, 0.012)
    top = (x + 0.05, y + r * 0.95, z)
    h.rod(GREY, vec(top) + vec((0, 0, r * 0.9)), vec(top) + vec((0, 0, r * 2.0)), 0.026, 10)
    pivot = vec(top) + vec((0, 0, r * 2.0))
    with h.move('check', 'lever', tuple(pivot), Z, [0.0, -0.95]):
        a = math.radians(208)  # hangs down against the stream; the flap lifts it
        d = vec((math.cos(a), math.sin(a), 0))
        h.disc(STEEL, pivot, Z, 0.022, 0.0, 0.034, 10)
        h.bar(STEEL, pivot + vec((0, 0, 0.018)), pivot + d * 0.20 + vec((0, 0, 0.018)), 0.022, 0.010, up=Z)
        h.disc(YEL, pivot + d * 0.17 + vec((0, 0, 0.018)), Z, 0.045, -0.022, 0.030, 14, 0.006)


def export_pump(out):
    h = Hero('export_pump', 'Centrifugal pump with motor, valves and gauges', floor=0.0)
    z0 = PUMP_Z
    with h.at((0, 0, z0)):
        # --- skid with drip edge
        with h.on(tag='skid'):
            for s in (-1, 1):
                h.channel(GREY, (-2.10, 0.09, s * 0.58), (1.72, 0.09, s * 0.58), 0.18, 0.08, 0.012)
            for x in (-2.06, -0.5, 0.75, 1.68):
                h.box(GREY, (x, 0.09, 0), (0.08, 0.16, 1.12))
            h.box(GRAT, (-0.19, 0.175, 0), (3.78, 0.012, 1.12))
            h.box(GREY, (-0.9, 0.24, 0), (1.10, 0.12, 0.44), 0.01)
            h.box(GREY, (0.80, 0.24, 0), (1.05, 0.12, 0.66), 0.01)
            for x in (-1.85, 1.45):
                for s in (-1, 1):
                    h.nut(STEEL, (x, 0.18, s * 0.58), Y, 0.018, 0.02)
        # --- inlet: valve, strainer
        h.tube(OIL, [(HEADER_IN + 0.14, SHAFT, 0), (SUCTION - 0.23, SHAFT, 0)], RS, 16)
        with h.at((SUCTION, SHAFT, 0), X, Z):
            gate_valve(h, 'suction', RS, 0.50, 0.17, wcol=RED, L=0.46, is_open=False)
        h.joint(OIL, (SUCTION - 0.245, SHAFT, 0), X, RS, RS * 1.75, 0.022, 8, 16, hub=0, plain=True)
        h.joint(OIL, (SUCTION + 0.245, SHAFT, 0), X, RS, RS * 1.75, 0.022, 8, 16, hub=0, plain=True)
        with h.on(tag='strainer'):
            x = STRAINER
            h.lathe(BLUE, (x, SHAFT, 0), Y, [(0.05, -0.31), (0.12, -0.28), (0.165, -0.20), (0.165, 0.25), (0.215, 0.255), (0.215, 0.285)], 20, caps='start')
            h.lathe(BLUE, (x, SHAFT, 0), Y, [(0.215, 0.29), (0.215, 0.315), (0.12, 0.335), (0.03, 0.34)], 20, caps='end')
            h.bolts(STEEL, (x, SHAFT + 0.317, 0), Y, 0.19, 10, 0.010, 0.014)
            h.eye(BLUE, (x, SHAFT + 0.335, 0), Z, 0.035, 0.014, seg=6)
            h.rod(STEEL, (x, SHAFT - 0.31, 0), (x, SHAFT - 0.36, 0), 0.02, 8)
            h.tube(BLUE, [(x - 0.2, SHAFT, 0), (x + 0.2, SHAFT, 0)], RS * 1.02, 16)
            h.tube(OIL, [(x + 0.2, SHAFT, 0), (-1.60, SHAFT, 0)], RS, 16)
            h.bar(GREY, (x, 0.18, 0), (x, SHAFT - 0.33, 0), 0.05, 0.05)
        # --- pump: casing with its outlet on top, bearing housing, coupling below a guard
        with h.on(tag='casing'):
            h.joint(BLUE, (-1.565, SHAFT, 0), X, RS, RS * 1.8, 0.022, 8, 16, hub=0, plain=True)
            h.lathe(BLUE, (CASING, SHAFT, 0), X, [(RS * 1.02, -0.40), (RS * 1.15, -0.30), (0.19, -0.22), (0.29, -0.155), (0.335, -0.09), (0.35, 0.0), (0.335, 0.09), (0.30, 0.135), (0.30, 0.17), (0.15, 0.185)], 30, caps=False, smooth=60)
            h.lathe(GREY, (CASING, SHAFT, 0), X, [(0.27, 0.165), (0.27, 0.20), (0.12, 0.215), (0.095, 0.30), (0.12, 0.34)], 24, caps=False)
            h.bolts(STEEL, (CASING + 0.20, SHAFT, 0), X, 0.235, 12, 0.011, 0.016)
            for s in (-1, 1):  # feet on the plinth, at the height of the shaft
                h.box(BLUE, (CASING, 0.42, s * 0.20), (0.14, 0.24, 0.07), 0.008)
                h.box(BLUE, (CASING, 0.315, s * 0.22), (0.20, 0.03, 0.14), 0.004)
            h.lathe(BLUE, (CASING, SHAFT, 0), Y, [(RO * 1.7, 0.27), (RO * 1.25, 0.35), (RO * 1.15, 0.43)], 18, caps=False)
            h.joint(BLUE, (CASING, SHAFT + 0.455, 0), Y, RO, RO * 1.8, 0.020, 8, 16, hub=0, plain=True)
        with h.on(tag='bearing'):
            bx = CASING + 0.34
            h.lathe(GREY, (bx, SHAFT, 0), X, [(0.12, 0), (0.145, 0.02), (0.145, 0.09), (0.115, 0.11), (0.115, 0.30), (0.145, 0.32), (0.145, 0.40), (0.09, 0.42), (0.06, 0.425)], 22, caps='end')
            h.bolts(STEEL, (bx + 0.42, SHAFT, 0), X, 0.10, 6, 0.008, 0.010)
            h.box(GREY, (bx + 0.21, 0.46, 0), (0.09, 0.34, 0.16), 0.008)
            h.lathe(YEL, (bx + 0.21, SHAFT + 0.11, 0), Y, [(0.03, 0), (0.03, 0.03), (0.012, 0.035), (0.012, 0.05)], 10, caps='end')  # filler cap
            h.disc(WHITE, (bx + 0.21, SHAFT - 0.01, 0.112), Z, 0.03, 0.0, 0.012, 14)  # sight glass
            h.disc(OIL, (bx + 0.21, SHAFT - 0.014, 0.113), Z, 0.02, 0.0, 0.013, 12)
            # feelers for warmth and shaking, their cables run to the post
            for dx, up in ((0.05, 0.145), (0.36, 0.145)):
                p = vec((bx + dx, SHAFT + up * 0.72, up * 0.72))
                h.disc(STEEL, p, (0, 1, 1), 0.016, 0.0, 0.045, 8)
                h.tube(RUB, [tuple(p + vec((0, 0.03, 0.03))), tuple(p + vec((0.02, 0.05, 0.10))), (bx + dx + 0.05, 0.50, 0.34), (bx + dx + 0.05, 0.22, 0.42), (0.0, 0.22, 0.52)], 0.007, 5, 0.05, 2)
        with h.move('shaft', 'spin', (CASING + 0.75, SHAFT, 0), X), h.on(tag='shaft'):
            h.rod(STEEL, (CASING + 0.70, SHAFT, 0), (MOTOR + 0.02, SHAFT, 0), 0.036, 12)
            for x0, x1 in ((-0.26, -0.17), (-0.13, -0.04)):  # both halves of the coupling
                h.disc(RED, (0, SHAFT, 0), X, 0.10, x0, x1, 16, 0.008)
                h.bolts(STEEL, (x0, SHAFT, 0), NX, 0.075, 5, 0.012, 0.014)
            h.bar(WHITE, (-0.262, SHAFT + 0.03, 0), (-0.262, SHAFT + 0.095, 0), 0.018, 0.006, up=X)
        with h.on(tag='guard'):  # a cage: one sees that the shaft turns
            for x in (-0.33, -0.15, 0.03):
                h.ringbar(YEL, (x, SHAFT, 0), X, 0.17, 0.009, 14, 5, math.radians(-115), math.radians(115), start=Y)
                for s in (-1, 1):
                    h.bar(YEL, (x, SHAFT - 0.07, s * 0.155), (x, 0.30, s * 0.155), 0.016, 0.008)
            for k in range(7):
                a = math.radians(-105 + 35 * k)
                y, z = SHAFT + 0.17 * math.cos(a), 0.17 * math.sin(a)
                h.rod(YEL, (-0.33, y, z), (0.03, y, z), 0.005, 5)
        # --- motor
        with h.on(tag='motor'):
            h.motor(BLUE, (MOTOR, SHAFT, 0), X, 0.32, 1.32, ribs=20, seg=22, box=1, foot_drop=SHAFT - 0.30)
        # --- outlet: up, over the check valve and the outlet valve to the header
        with h.on(tag='outlet'):
            h.tube(OIL, [(CASING, SHAFT + 0.475, 0), (CASING, HIGH, 0), (RISE, HIGH, 0), (RISE, 2.35, 0), (HEADER_OUT + 0.12, 2.35, 0)], RO, 16, 0.17, 4)
            swing_check(h, (CHECK, HIGH, 0), RO)
            for x in (CHECK - 0.205, CHECK + 0.205, OUTLET - 0.245):
                h.joint(OIL, (x, HIGH, 0), X, RO, RO * 1.8, 0.018, 8, 16, hub=0, plain=True)
            h.bar(GREY, (-1.98, 0.18, -0.30), (-1.98, HIGH - RO - 0.02, -0.30), 0.05, 0.05)  # support beside the strainer
            h.bar(GREY, (-1.98, HIGH - RO - 0.03, -0.32), (-1.98, HIGH - RO - 0.03, 0.10), 0.05, 0.05)
        with h.at((OUTLET, HIGH, 0), X, Z):
            gate_valve(h, 'outlet', RO, 0.46, 0.16, wcol=RED, L=0.46, is_open=False)
        # --- small way back with the valve that opens by itself
        with h.on(tag='back'):
            h.tube(OIL, [(CASING, 1.36, -0.06), (CASING, 1.36, -0.40), (-2.71, 1.36, -0.40), (-2.71, SHAFT, -0.40), (-2.71, SHAFT, -0.09)], RB, 10, 0.09, 3)
            control_valve(h, 'back', (-1.74, 1.36, -0.40), X, RB, OIL)
        # --- vent on top of the casing, down into a funnel
        with h.on(tag='vent'):
            a = math.radians(42)
            p = vec((CASING, SHAFT + 0.345 * math.cos(a), 0.345 * math.sin(a)))
            h.disc(STEEL, p, (0, math.cos(a), math.sin(a)), 0.034, -0.01, 0.03, 10)
            h.tube(STEEL, [tuple(p), (CASING, 1.13, 0.34), (CASING, 1.13, 0.46), (CASING, 0.62, 0.46)], 0.017, 8, 0.05, 3)
            h.lathe(STEEL, (CASING, 0.46, 0.46), Y, [(0.022, 0.0), (0.028, 0.02), (0.075, 0.09), (0.080, 0.09), (0.032, 0.012), (0.026, -0.01)], 14, caps=False)
            h.tube(STEEL, [(CASING, 0.47, 0.46), (CASING, 0.17, 0.46)], 0.022, 8)
        with h.at((CASING, 0.93, 0.46), NY, Z):
            ball_valve(h, 'vent', 0.024, 0.17, is_open=False)
        # --- gauges in front of and behind the pump
        h.gauge('in', (-1.64, SHAFT + RS - 0.004, 0), Z, 0.075, 0.24, dial=WHITE, up=Y)
        h.gauge('press', (-1.36, HIGH + RO - 0.004, 0), Z, 0.075, 0.09, dial=WHITE, up=Y)
        for n, p in (('suction', (SUCTION, SHAFT + 0.24, 0.42)), ('strainer', (STRAINER, SHAFT + 0.40, 0)), ('casing', (CASING, SHAFT + 0.10, 0.38)), ('vent', (CASING + 0.02, 1.16, 0.50)), ('motor', (0.85, SHAFT + 0.42, 0.1)),
                     ('back', (-1.74, 1.86, -0.40)), ('check', (CHECK, HIGH + 0.22, 0.05)), ('outlet', (OUTLET, HIGH + 0.22, 0.42)), ('bearing', (CASING + 0.55, SHAFT + 0.20, 0))):
            h.anchor(n, p)
    h.view = {'az': 0.0, 'el': 0.35, 'dist': 5.2, 'target': [-0.9, 1.0, z0]}
    w = lambda *q: [[round(x, 3), round(y, 3), round(z0 + z, 3)] for x, y, z in q]  # noqa: E731
    h.extra = {'flow': {'in': w((HEADER_IN, SHAFT, 0), (CASING - 0.3, SHAFT, 0)), 'out': w((CASING, SHAFT + 0.4, 0), (CASING, HIGH, 0), (RISE, HIGH, 0), (RISE, 2.35, 0), (HEADER_OUT, 2.35, 0)),
                        'back': w((CASING, 1.36, -0.06), (CASING, 1.36, -0.40), (-2.71, 1.36, -0.40), (-2.71, SHAFT, -0.40), (-2.71, SHAFT, 0)), 'vent': w((CASING, 1.13, 0.40), (CASING, 1.13, 0.46), (CASING, 0.50, 0.46)),
                        'shaft': [SHAFT, z0], 'casing': [CASING, 0.33]}}
    return h.finish(out, refine=0.10)


def oil_meter(h, name, c, face):
    """Meter in a line along X: a body with flanges, on a neck its head with a gauge."""
    x, y, z = c
    h.lathe(BLUE, c, X, [(RL * 1.05, -0.30), (RL * 1.05, -0.22), (RL * 1.7, -0.17), (RL * 1.7, 0.17), (RL * 1.05, 0.22), (RL * 1.05, 0.30)], 20, caps=False)
    for s in (-1, 1):
        h.joint(OIL, (x + s * 0.325, y, z), X, RL, RL * 1.8, 0.022, 8, 16, hub=0, plain=True)
    h.disc(BLUE, (x, y, z), Y, 0.045, RL * 1.6, RL * 1.6 + 0.14, 12)
    b = y + RL * 1.6 + 0.14
    h.box(BLUE, (x, b + 0.085, z), (0.24, 0.17, 0.15), 0.012)
    h.box(GREY, (x, b + 0.175, z), (0.26, 0.012, 0.17), 0.003)
    for s in (-1, 1):
        h.gland((x + s * 0.12, b + 0.05, z), (s, 0, 0), 0.014)
    h.gauge(name, (x, b + 0.18, z), face, 0.10, 0.02, dial=WHITE)
    h.anchor(name + '_head', (x, b + 0.45, z))


def meter_skid(out):
    h = Hero('meter_skid', 'Two oil meters with the way from one to the other', floor=0.0)
    xi, xo = ENDS
    with h.on(tag='skid'):
        for z in (-13.0, -10.8):
            h.channel(YEL, (xi + 0.35, 0.08, z), (xo - 0.35, 0.08, z), 0.16, 0.08, 0.012)
        for k in range(6):
            x = xi + 0.3 + (xo - xi - 0.6) * k / 5
            h.box(YEL, (x, 0.08, -11.9), (0.08, 0.14, 2.14))
        for x in (-7.0, -8.35, -10.9, -12.6):
            for z in (FIRST, SECOND):
                h.bar(GREY, (x, 0.0, z), (x, LEVEL - RL - 0.01, z), 0.07, 0.07)
                h.box(GREY, (x, 0.17, z), (0.18, 0.016, 0.18))
                h.ringbar(STEEL, (x, LEVEL, z), X, RL + 0.012, 0.010, 14, 5, math.radians(-95), math.radians(95), start=Y)
    for z in (FIRST, SECOND):
        h.tube(OIL, [(xi - 0.16, LEVEL, z), (METER + 0.32, LEVEL, z)], RL, 16)
        h.tube(OIL, [(METER - 0.32, LEVEL, z), (xo + 0.16, LEVEL, z)], RL, 16)
    # the way from behind the first meter to the front of the second one
    a, b = CROSS_X
    h.tube(OIL, [(a, LEVEL, FIRST - RL * 0.8), (a, LEVEL, CROSS), (b, LEVEL, CROSS), (b, LEVEL, SECOND + RL * 0.8)], RL * 0.9, 16, 0.2, 4)
    for x, z in ((a, FIRST - RL * 0.95), (b, SECOND + RL * 0.95)):
        h.lathe(OIL, (x, LEVEL, z), Z, [(RL * 1.25, -0.02), (RL * 1.25, 0.02)], 14, caps=False)
    for x in (-8.4, -11.3):
        h.bar(GREY, (x, 0.0, CROSS), (x, LEVEL - RL, CROSS), 0.07, 0.07)
        h.box(GREY, (x, 0.17, CROSS), (0.18, 0.016, 0.18))
    for n, x, z in (('first_in', VALVE_IN, FIRST), ('first_out', VALVE_OUT, FIRST), ('second_in', VALVE_IN, SECOND), ('second_out', VALVE_OUT, SECOND), ('cross', CROSS_VALVE, CROSS)):
        shut_valve(h, n, (x, LEVEL, z), X, RL, OIL, 0.30)
        h.anchor(n, (x, LEVEL + 0.45, z))
    oil_meter(h, 'read1', (METER, LEVEL, FIRST), Z)
    oil_meter(h, 'read2', (METER, LEVEL, SECOND), Z)
    h.tube(STEEL, [(METER + 0.13, 1.35, FIRST), (METER + 0.32, 1.35, FIRST), (METER + 0.32, 0.2, FIRST), (METER + 0.32, 0.2, -10.9), (-9.6, 0.2, -10.7)], 0.012, 6, 0.06, 2)
    h.tube(STEEL, [(METER + 0.13, 1.35, SECOND), (METER + 0.36, 1.35, SECOND), (METER + 0.36, 0.2, SECOND), (METER + 0.36, 0.2, -10.88), (-9.6, 0.2, -10.68)], 0.012, 6, 0.06, 2)
    h.anchor('meters', (METER, 1.75, (FIRST + SECOND) / 2))
    h.view = {'az': 0.0, 'el': 0.5, 'dist': 8.0, 'target': [-9.8, 0.9, -11.9]}
    L = LEVEL
    h.extra = {'flow': {'first': [[xi, L, FIRST], [a, L, FIRST]], 'first_end': [[a, L, FIRST], [xo, L, FIRST]], 'second_begin': [[xi, L, SECOND], [b, L, SECOND]], 'second': [[b, L, SECOND], [xo, L, SECOND]], 'cross': [[a, L, FIRST], [a, L, CROSS], [b, L, CROSS], [b, L, SECOND]]}}
    return h.finish(out, refine=0.14)


MODELS = {'export_pump': export_pump, 'meter_skid': meter_skid}

if __name__ == '__main__':
    for name, build in MODELS.items():
        if not ONLY or name in ONLY:
            build(OUT)
