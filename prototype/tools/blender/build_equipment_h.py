"""Fire pump, and the water over the export pumps with its valve, detectors and siren, on the lower deck of the production
platform (ROADMAP 1h.7f). Counted like the platform they stand on (build_platform.py).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_h.py [output_dir] [model ...]   # default public/assets3d/equipment

Output: fire_pump and deluge, .glb and .json (schema use.equipment/1, equip_info.py); they replace far_fire_pump and
far_deluge of platform_main.glb.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). Generic machines with the right working principle; number and place of nozzles and
detectors are no design, no dimension is a specification, no manufacturer's product is reproduced.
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

RED, DARK, GREY, YEL, WHITE = 'Paint_Red', 'Paint_Dark', 'Paint_Grey', 'Paint_Yellow', 'Paint_White'
STEEL, RUB = 'Steel_Bare', 'Rubber'

# --- fire pump, shared with the simple twin in build_platform.py
SKID = (7.6, 12.6, 3.6, 5.4)  # x0, x1, z0, z1
SHAFT, PZ = 0.85, 4.5
# --- water over the pumps, shared too
RING_Y, RING_Z = 5.6, 2.4  # the ring main below the deck
RISER, VALVE, MAIN = 3.1, 2.55, 2.0  # x: down from the ring, the valve, up again
VALVE_Y, HIGH, LOW = 1.0, 5.35, 5.2
ROWS = (-6.2, -8.9, -11.6)  # z of the pumps
NOZZLES = (1.0, -0.7, -2.3)
FLAMES = (-4.8, -8.2, -11.6)  # z of the fire detectors on the fire wall
WALL = 3.93  # face of the fire wall


def fire_pump(out):
    h = Hero('fire_pump', 'Fire pump with its diesel engine', floor=0.0)
    x0, x1, z0, z1 = SKID
    with h.on(tag='skid'):
        for z in (z0 + 0.05, z1 - 0.05):
            h.channel(DARK, (x0, 0.11, z), (x1, 0.11, z), 0.22, 0.09, 0.014)
        for x in (x0 + 0.05, 9.1, 9.75, 11.1, x1 - 0.05):
            h.box(DARK, (x, 0.11, PZ), (0.10, 0.20, z1 - z0 - 0.1))
        h.box(DARK, ((x0 + x1) / 2, 0.21, PZ), (x1 - x0 - 0.02, 0.012, z1 - z0 - 0.12))
        for x in (x0 + 0.35, x1 - 0.35):
            for z in (z0 + 0.05, z1 - 0.05):
                h.nut(STEEL, (x, 0.22, z), Y, 0.022, 0.024)
        h.box(GREY, (8.5, 0.34, PZ), (1.05, 0.26, 0.56), 0.012)
    # --- pump: casing split along the shaft, inlet on the side, outlet on top
    with h.on(tag='pump'):
        h.lathe(RED, (8.5, SHAFT, PZ), X, [(0.11, -0.62), (0.15, -0.60), (0.16, -0.44), (0.27, -0.40), (0.29, -0.22), (0.38, -0.15), (0.41, 0.0), (0.38, 0.15), (0.24, 0.22), (0.20, 0.34), (0.15, 0.36), (0.14, 0.44), (0.09, 0.46)], 30, caps=True, smooth=60)
        for s in (-1, 1):  # flanges where both halves meet
            h.box(RED, (8.46, SHAFT, PZ + s * 0.41), (0.72, 0.075, 0.10), 0.008)
            for k in range(5):
                h.nut(STEEL, (8.18 + 0.14 * k, SHAFT + 0.038, PZ + s * 0.42), Y, 0.015, 0.018)
        for x in (8.12, 8.86):
            h.box(RED, (x, 0.54, PZ), (0.10, 0.28, 0.40), 0.01)
        h.lathe(RED, (8.5, SHAFT, PZ), Y, [(0.19, 0.28), (0.135, 0.36), (0.13, 0.39)], 18, caps=False)
        h.joint(RED, (8.5, 1.262, PZ), Y, 0.12, 0.21, 0.024, 8, 18, hub=0, plain=True)
        h.lathe(RED, (8.0, SHAFT - 0.05, PZ), Z, [(0.20, 0.10), (0.16, 0.26), (0.145, 0.36), (0.14, 0.45)], 18, caps=False)
        h.joint(RED, (8.0, 0.80, PZ + 0.47), Z, 0.13, 0.22, 0.024, 8, 18, hub=0, plain=True)
        h.eye(RED, (8.5, SHAFT + 0.42, PZ + 0.16), Z, 0.04, 0.02, seg=6)
        h.tube(STEEL, [(8.30, SHAFT + 0.36, PZ - 0.12), (8.30, 1.36, PZ - 0.16), (8.30, 1.36, PZ - 0.30)], 0.014, 8, 0.04, 2)  # vent
        h.rod(YEL, (8.27, 1.375, PZ - 0.27), (8.40, 1.375, PZ - 0.27), 0.010, 6)
    h.gauge('press', (8.72, SHAFT + 0.30, PZ - 0.10), NZ, 0.085, 0.20, dial=WHITE)
    # --- coupling below a cage: one sees that it turns
    with h.move('shaft', 'spin', (9.35, SHAFT, PZ), X), h.on(tag='shaft'):
        h.rod(STEEL, (8.94, SHAFT, PZ), (9.80, SHAFT, PZ), 0.04, 12)
        for a, b in ((9.22, 9.33), (9.38, 9.49)):
            h.disc(YEL, (0, SHAFT, PZ), X, 0.13, a, b, 18, 0.008)
            h.bolts(STEEL, (a, SHAFT, PZ), NX, 0.095, 6, 0.013, 0.016)
        h.bar(WHITE, (9.215, SHAFT + 0.03, PZ), (9.215, SHAFT + 0.12, PZ), 0.024, 0.006, up=X)
    with h.on(tag='guard'):
        for x in (9.08, 9.36, 9.64):
            h.ringbar(YEL, (x, SHAFT, PZ), X, 0.21, 0.010, 16, 5, math.radians(-115), math.radians(115), start=Y)
            for s in (-1, 1):
                h.bar(YEL, (x, SHAFT - 0.09, PZ + s * 0.19), (x, 0.22, PZ + s * 0.19), 0.018, 0.008)
        for k in range(8):
            a = math.radians(-105 + 30 * k)
            h.rod(YEL, (9.08, SHAFT + 0.21 * math.cos(a), PZ + 0.21 * math.sin(a)), (9.64, SHAFT + 0.21 * math.cos(a), PZ + 0.21 * math.sin(a)), 0.005, 5)
    # --- diesel engine: flywheel housing, sump, block, heads in one row, filters, turbocharger, cooler
    n, a0, a1 = 6, 10.02, 11.92
    L = a1 - a0
    with h.on(tag='engine'):
        h.lathe(RED, (9.80, SHAFT, PZ), X, [(0.16, 0.0), (0.38, 0.02), (0.40, 0.05), (0.40, 0.20), (0.34, 0.23)], 26, caps=True)
        with h.at((0, 0, PZ)):
            h.cast(DARK, [(-0.19, 0.36), (0.19, 0.36), (0.25, 0.60), (-0.25, 0.60)], a0 + 0.04, a1 - 0.04, 'x', 0.03, 2, 0.01)
            h.cast(RED, [(-0.30, 0.60), (0.30, 0.60), (0.31, 0.95), (0.22, 1.22), (-0.22, 1.22), (-0.31, 0.95)], a0, a1, 'x', 0.02, 1, 0.012)
            for k in range(n):
                x = a0 + L * (k + 0.5) / n
                for s in (-1, 1):
                    h.box(RED, (x, 0.79, s * 0.312), (L / n * 0.70, 0.24, 0.024), 0.008)
                h.box(RED, (x, 1.29, 0), (L / n * 0.90, 0.15, 0.40), 0.012)
                h.box(DARK, (x, 1.41, 0), (L / n * 0.80, 0.11, 0.28), 0.03, 2)
                for dx in (-1, 1):
                    h.nut(STEEL, (x + dx * L / n * 0.26, 1.465, 0), Y, 0.014, 0.02)
                h.tube(STEEL, [(x, 1.29, 0.20), (x, 1.27, 0.30), (x + 0.07, 1.25, 0.36)], 0.040, 8, 0.05, 2)  # exhaust, away from the operator
                h.tube(STEEL, [(x, 1.30, -0.20), (x, 1.18, -0.30), (10.25 + 0.05 * k, 1.02, -0.345)], 0.007, 5, 0.04, 2)  # fuel to each cylinder
            h.tube(STEEL, [(a0 + 0.16, 1.25, 0.37), (a1 + 0.05, 1.25, 0.37), (12.0, 1.25, 0.24)], 0.060, 12, 0.08, 3)
            h.lathe(STEEL, (12.0, 1.32, 0.0), Z, [(0.08, -0.20), (0.15, -0.17), (0.17, -0.09), (0.09, -0.04), (0.09, 0.04), (0.15, 0.08), (0.16, 0.16), (0.08, 0.24)], 20)
            h.tube(STEEL, [(12.0, 1.40, 0.12), (12.0, 1.50, 0.02), (12.0, 1.62, 0.0)], 0.085, 12, 0.05, 2)
            h.lathe(YEL, (12.0, 1.32, -0.20), NZ, [(0.09, 0.0), (0.14, 0.02), (0.14, 0.24), (0.11, 0.27)], 18)  # air filter
            h.box(DARK, (10.42, 1.02, -0.36), (0.46, 0.16, 0.10), 0.012)  # injection pump
            for k in range(2):
                h.lathe(WHITE, (10.92 + 0.17 * k, 0.80, -0.40), Y, [(0.05, 0.0), (0.062, 0.02), (0.062, 0.22), (0.045, 0.24)], 14)
            h.box(STEEL, (11.0, 1.055, -0.38), (0.36, 0.05, 0.11), 0.006)
            h.lathe(STEEL, (11.45, 0.82, -0.40), X, [(0.055, -0.20), (0.075, -0.18), (0.075, 0.10), (0.045, 0.14), (0.035, 0.24)], 14)  # starter
            # front end: pulleys, belt, cooler that the fire water runs through
            h.box(RED, (a1 + 0.05, 0.86, 0), (0.10, 0.60, 0.46), 0.02)
            h.lathe(STEEL, (a1 + 0.10, 0.74, 0), X, [(0.13, 0.0), (0.10, 0.03), (0.13, 0.06), (0.04, 0.07)], 18, caps='end')
            h.lathe(STEEL, (a1 + 0.10, 1.05, -0.16), X, [(0.07, 0.0), (0.05, 0.03), (0.07, 0.06), (0.02, 0.07)], 14, caps='end')
            for s in (-1, 1):
                h.bar(RUB, (a1 + 0.13, 0.74 + 0.04 * s, -0.115 * s), (a1 + 0.13, 1.05 + 0.025 * s, -0.16 - 0.062 * s), 0.010, 0.03, up=X)
            h.lathe(GREY, (12.36, 0.40, 0.0), Y, [(0.10, 0.0), (0.14, 0.03), (0.14, 0.72), (0.10, 0.76)], 18)
            for y in (0.46, 1.08):
                h.ringbar(STEEL, (12.36, y, 0), Y, 0.145, 0.010, 18, 5)
            h.rod(GREY, (12.36, 0.22, 0), (12.36, 0.42, 0), 0.05, 10)
            h.tube(RUB, [(a1 + 0.04, 1.10, 0.14), (12.16, 1.10, 0.16), (12.26, 1.02, 0.06)], 0.034, 8, 0.05, 2)
            h.tube(RUB, [(a1 + 0.04, 0.62, 0.16), (12.16, 0.56, 0.16), (12.26, 0.52, 0.06)], 0.034, 8, 0.05, 2)
            for x in (a0 + 0.25, a1 - 0.25):
                for s in (-1, 1):
                    h.box(DARK, (x, 0.41, s * 0.32), (0.14, 0.40, 0.12), 0.008)
                    h.nut(STEEL, (x, 0.61, s * 0.34), Y, 0.02, 0.024)
    with h.on(tag='stores'):  # two sets of batteries, the tank for the fuel
        for k in range(2):
            h.box(RUB, (10.55 + 0.46 * k, 0.36, 3.90), (0.38, 0.26, 0.20), 0.01)
            for dx in (-0.12, 0.12):
                h.disc(RED if dx < 0 else STEEL, (10.55 + 0.46 * k + dx, 0.49, 3.90), Y, 0.016, 0.0, 0.03, 8)
        h.box(DARK, (10.95, 0.62, 5.10), (1.50, 0.74, 0.36), 0.03, 2)
        h.disc(YEL, (10.40, 0.99, 5.10), Y, 0.05, 0.0, 0.05, 12, 0.008)
        h.tube(RUB, [(10.30, 0.42, 4.92), (10.16, 0.34, 4.80), (10.16, 0.34, 4.10), (10.80, 0.60, 4.08), (10.92, 0.78, 4.10)], 0.012, 7, 0.06, 2)
        h.tube(RUB, [(10.74, 0.48, 3.92), (11.30, 0.42, 3.94), (11.62, 0.70, 4.08)], 0.012, 6, 0.06, 2)
        h.tube(RUB, [(9.45, 0.24, 3.80), (9.90, 0.24, 3.80), (10.05, 0.50, 4.08), (10.20, 0.98, 4.12)], 0.012, 6, 0.06, 2)
    for name, p in (('pump', (8.5, 1.05, PZ - 0.40)), ('engine', (11.0, 1.55, PZ - 0.1)), ('coupling', (9.36, 1.12, PZ)), ('batteries', (10.78, 0.56, 3.88))):
        h.anchor(name, p)
    h.view = {'az': PI, 'el': 0.4, 'dist': 5.4, 'target': [10.1, 0.9, PZ]}
    h.extra = {'flow': {'in': [[8.0, 0.8, 5.0], [8.0, 0.8, 4.6]], 'out': [[8.5, 1.2, PZ], [8.5, 2.6, PZ], [8.5, 2.6, RING_Z], [8.5, RING_Y, RING_Z]], 'shaft': [SHAFT, PZ]}}
    return h.finish(out, refine=0.12)


def nozzle(h, x, y, z):
    """Open nozzle below a pipe: body, frame, small plate that spreads the water."""
    h.nut(RED, (x, y - 0.045, z), NY, 0.026, 0.03)
    h.lathe(STEEL, (x, y - 0.075, z), NY, [(0.018, 0.0), (0.020, 0.03), (0.012, 0.045)], 8, caps='end')
    for s in (-1, 1):
        h.bar(STEEL, (x + s * 0.016, y - 0.09, z), (x + s * 0.016, y - 0.17, z), 0.008, 0.006)
    h.disc(STEEL, (x, y - 0.17, z), NY, 0.036, 0.0, 0.006, 10)


def deluge(out):
    h = Hero('deluge', 'Water over the export pumps, valve, detectors and siren', floor=0.0)
    with h.on(tag='pipes'):
        h.tube(RED, [(RISER, RING_Y - 0.10, RING_Z), (RISER, VALVE_Y, RING_Z), (VALVE + 0.27, VALVE_Y, RING_Z)], 0.075, 14, 0.16, 4)
        h.tube(RED, [(VALVE - 0.27, VALVE_Y, RING_Z), (MAIN, VALVE_Y, RING_Z), (MAIN, HIGH, RING_Z), (MAIN, HIGH, ROWS[-1] - 0.35)], 0.075, 14, 0.16, 4, caps=True)
        h.joint(RED, (RISER, RING_Y - 0.26, RING_Z), Y, 0.075, 0.13, 0.018, 8, 16, hub=0, plain=True)
        h.joint(RED, (MAIN, 1.42, RING_Z), Y, 0.075, 0.13, 0.018, 8, 16, hub=0, plain=True)
        for z in ROWS:
            h.tube(RED, [(MAIN, LOW, z), (NOZZLES[-1] - 0.15, LOW, z)], 0.040, 10, caps=True)
            h.tube(RED, [(MAIN, HIGH, z), (MAIN, LOW, z)], 0.052, 10, caps=True)
            for x in NOZZLES:
                nozzle(h, x, LOW, z)
            for x in (0.2, -1.5):  # hangers below the deck
                h.rod(STEEL, (x, LOW, z), (x, 6.05, z), 0.008, 6)
                h.ringbar(STEEL, (x, LOW, z), X, 0.046, 0.006, 12, 4)
        for z in (0.0, -3.4, -7.5, -10.2):
            h.rod(STEEL, (MAIN, HIGH, z), (MAIN, 6.05, z), 0.010, 6)
            h.ringbar(STEEL, (MAIN, HIGH, z), Z, 0.081, 0.007, 14, 4)
        # stand of the valve
        for x in (RISER - 0.16, MAIN + 0.13):
            h.bar(GREY, (x, 0.0, RING_Z), (x, VALVE_Y - 0.08, RING_Z), 0.05, 0.05)
            h.box(GREY, (x, 0.006, RING_Z), (0.16, 0.012, 0.16), 0.002)
            h.ringbar(STEEL, (x, VALVE_Y, RING_Z), X, 0.082, 0.007, 14, 4)
    with h.on(tag='valve'):  # opened by the panel, or by hand with the lever
        for s in (-1, 1):
            h.joint(RED, (VALVE + s * 0.255, VALVE_Y, RING_Z), X, 0.075, 0.135, 0.018, 8, 16, hub=0, plain=True)
        h.lathe(RED, (VALVE, VALVE_Y, RING_Z), X, [(0.085, -0.23), (0.10, -0.18), (0.15, -0.10), (0.165, 0.0), (0.15, 0.10), (0.10, 0.18), (0.085, 0.23)], 22, caps=False, smooth=60)
        h.ringbar(YEL, (VALVE, VALVE_Y, RING_Z), X, 0.166, 0.012, 22, 5)
        h.lathe(GREY, (VALVE, VALVE_Y + 0.14, RING_Z), Y, [(0.07, 0.0), (0.07, 0.06), (0.13, 0.08), (0.13, 0.20), (0.11, 0.23), (0.04, 0.24)], 20)  # drive on top
        h.bolts(STEEL, (VALVE, VALVE_Y + 0.36, RING_Z), Y, 0.085, 6, 0.010, 0.012)
        h.box(GREY, (VALVE - 0.20, VALVE_Y + 0.28, RING_Z), (0.12, 0.14, 0.12), 0.01)
        h.tube(STEEL, [(VALVE - 0.13, VALVE_Y + 0.28, RING_Z), (VALVE - 0.08, VALVE_Y + 0.28, RING_Z)], 0.012, 6)
        h.tube(RUB, [(VALVE - 0.26, VALVE_Y + 0.28, RING_Z), (MAIN + 0.10, VALVE_Y + 0.32, RING_Z + 0.02), (MAIN + 0.10, 5.2, RING_Z + 0.02)], 0.010, 6, 0.06, 2)
        h.lathe(RED, (VALVE, VALVE_Y, RING_Z), NZ, [(0.05, 0.12), (0.05, 0.19), (0.032, 0.20), (0.032, 0.215)], 14, caps='end')
        for a in (0, 90):  # both ends of its way
            e = vec((math.sin(math.radians(a)), math.cos(math.radians(a)), 0))
            h.bar(STEEL, vec((VALVE, VALVE_Y, RING_Z - 0.19)) + e * 0.05, vec((VALVE, VALVE_Y, RING_Z - 0.19)) + e * 0.085, 0.012, 0.012, up=Z)
    with h.move('valve', 'lever', (VALVE, VALVE_Y, RING_Z - 0.225), NZ, [0.0, round(PI / 2, 4)]):
        with h.at((VALVE, VALVE_Y, RING_Z - 0.225)):  # up: shut; towards the riser: open
            h.disc(YEL, (0, 0, 0), NZ, 0.036, -0.012, 0.014, 14, 0.004)
            h.bar(YEL, (0, 0, 0), (0, 0.17, 0), 0.030, 0.012, up=Z)
            h.rod(RUB, (0, 0.15, 0), (0, 0.33, 0), 0.016, 10)
    h.gauge('press', (RISER, 1.62, RING_Z - 0.070), NZ, 0.075, 0.09, dial=WHITE)
    with h.on(tag='heads'):
        for k, z in enumerate(ROWS):  # for gas: on a post at the end of each pump
            x = 1.70
            h.box(GREY, (x, 0.19, z + 0.42), (0.10, 0.02, 0.10), 0.002)
            h.rod(GREY, (x, 0.18, z + 0.42), (x, 1.46, z + 0.42), 0.020, 8)
            h.box(GREY, (x, 1.52, z + 0.42), (0.13, 0.16, 0.11), 0.010)
            h.lathe(STEEL, (x, 1.44, z + 0.42), NY, [(0.030, 0.0), (0.036, 0.02), (0.036, 0.09), (0.026, 0.10)], 12, caps='end')
            h.lathe(YEL, (x, 1.44, z + 0.42), NY, [(0.040, 0.022), (0.040, 0.040)], 12)
            h.tube(RUB, [(x + 0.04, 1.44, z + 0.42), (x + 0.05, 1.30, z + 0.42), (x + 0.02, 0.30, z + 0.42)], 0.008, 5, 0.04, 2)
        for z in FLAMES:  # for fire: high on the fire wall, they look at the pumps
            c = vec((WALL - 0.24, 3.42, z))
            h.box(GREY, (WALL - 0.012, 3.55, z), (0.024, 0.20, 0.14), 0.003)
            h.tube(GREY, [(WALL, 3.58, z), (WALL - 0.20, 3.58, z), (WALL - 0.22, 3.47, z)], 0.016, 7, 0.05, 2)
            d = vec((-0.86, -0.51, 0.0))
            h.lathe(RED, c - d * 0.07, d, [(0.04, 0.0), (0.062, 0.015), (0.062, 0.13), (0.050, 0.14), (0.050, 0.125)], 16, caps='start')
            h.disc(STEEL, c + d * 0.05, d, 0.048, 0.0, 0.006, 14)
            h.disc(RUB, c + d * 0.05, d, 0.022, 0.006, 0.012, 10)
            h.tube(RUB, [tuple(c - d * 0.07), tuple(c - d * 0.12 + vec((0, 0.02, 0.03))), (WALL - 0.02, 3.30, z + 0.05), (WALL - 0.02, 2.50, z + 0.05)], 0.008, 5, 0.04, 2)
    for k, z in enumerate(ROWS):
        with h.move(f'lamp_gas{k + 1}', 'lamp', (1.70, 1.62, z + 0.42), Y, [0.0, 1.0]):
            h.lathe(YEL, (1.70, 1.60, z + 0.42), Y, [(0.030, 0.0), (0.030, 0.030), (0.016, 0.044)], 12, caps='end')
    for k, z in enumerate(FLAMES):
        with h.move(f'lamp_flame{k + 1}', 'lamp', (WALL - 0.24, 3.52, z), Y, [0.0, 1.0]):
            h.lathe(RED, (WALL - 0.215, 3.485, z), Y, [(0.022, 0.0), (0.022, 0.022), (0.012, 0.032)], 10, caps='end')
    # siren and beacon at the way through the fire wall
    with h.on(tag='siren'):
        z = -3.10
        h.box(GREY, (WALL - 0.04, 2.95, z), (0.08, 0.34, 0.34), 0.008)
        h.lathe(RED, (WALL - 0.08, 2.86, z), NX, [(0.045, 0.0), (0.045, 0.06), (0.060, 0.10), (0.115, 0.20), (0.140, 0.23), (0.134, 0.225), (0.05, 0.12), (0.02, 0.10)], 20, caps=False)
        h.disc(STEEL, (WALL - 0.13, 3.06, z), Y, 0.060, 0.0, 0.018, 16)
        for a in range(4):
            q = vec((math.cos(a * PI / 2) * 0.052, 0, math.sin(a * PI / 2) * 0.052))
            h.rod(STEEL, vec((WALL - 0.13, 3.07, z)) + q, vec((WALL - 0.13, 3.20, z)) + q, 0.004, 5)
        h.ringbar(STEEL, (WALL - 0.13, 3.20, z), Y, 0.052, 0.004, 14, 4)
    with h.move('lamp_beacon', 'lamp', (WALL - 0.13, 3.12, z), Y, [0.0, 1.0]):
        h.lathe(RED, (WALL - 0.13, 3.078, z), Y, [(0.042, 0.0), (0.042, 0.080), (0.022, 0.105)], 16, caps='end')
    for name, p in (('gas', (1.70, 1.72, ROWS[0] + 0.42)), ('flame', (WALL - 0.26, 3.62, FLAMES[0])), ('siren', (WALL - 0.20, 3.28, z)), ('nozzles', (NOZZLES[1], LOW - 0.12, ROWS[0])), ('valve', (VALVE, VALVE_Y + 0.44, RING_Z - 0.16))):
        h.anchor(name, p)
    h.view = {'az': PI, 'el': 0.25, 'dist': 3.4, 'target': [VALVE, 1.1, RING_Z]}
    h.extra = {'flow': {'ring': [[8.5, RING_Y, RING_Z], [RISER, RING_Y, RING_Z]], 'down': [[RISER, RING_Y, RING_Z], [RISER, VALVE_Y, RING_Z], [VALVE, VALVE_Y, RING_Z], [MAIN, VALVE_Y, RING_Z], [MAIN, HIGH, RING_Z], [MAIN, HIGH, ROWS[-1]]],
                        'rows': [[[MAIN, LOW, z], [NOZZLES[-1], LOW, z]] for z in ROWS], 'nozzles': [[x, LOW - 0.17, z] for z in ROWS for x in NOZZLES]}}
    return h.finish(out, refine=0.14)


MODELS = {'fire_pump': fire_pump, 'deluge': deluge}

if __name__ == '__main__':
    for name, build in MODELS.items():
        if not ONLY or name in ONLY:
            build(OUT)
