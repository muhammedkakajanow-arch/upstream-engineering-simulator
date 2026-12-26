"""Wellhead platform between the jack-up rig and the production platform (ROADMAP 1h.3).

    python -I build_wellhead.py <output_dir> [<models_dir>]
        # bpy pip wheel; ../../public/assets3d/offshore, and ../models beside it for the shared kit

Outputs (three.js metres in the coordinates of the jack-up rig: x towards its bow, y up, the axis of the drilled well is
the origin, y = 0 is the main deck of the rig and the lower deck of the production platform):
    wellhead_main.glb      jacket, two decks, nine well slots, stair to the rig
    wellhead_bridge.glb    bridge to the production platform and its landing; loaded later
    wellhead_details.json  placements of platform_kit.glb (christmas trees, shutdown valves)
    wellhead_fittings.json placements of the shared detail_kit.glb (rail posts, floodlights, ...)
    wellhead_layout.json   key points for the runtime

The rig stands beside this platform on its own legs and reaches over it with the cantilever: the drill string goes through
the open hatch of one slot. The other slots hold finished wells or are still empty. Their oil goes over the bridge.

ENGINEERING STATUS: every dimension, distance, clearance and slot is ILLUSTRATIVE (Class C), chosen to look plausible for a
small generic steel platform. Nothing is taken from a manufacturer, a rating, a standard or a photograph, and nothing here
may be used for engineering. Original geometry; no third-party models.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_platform as pf  # noqa: E402  (reads the directories first)
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

import build_rig as rig  # noqa: E402
import build_site as site  # noqa: E402
import site_mesh as sm  # noqa: E402
from build_jackup import B2, MODELS, OUT, PI, SEA, SEABED, Asset, box, plate, put, rect, wall, wall_lamp  # noqa: E402
from build_platform import ceiling_lamp, rail_x, rail_z  # noqa: E402
from build_rig import beam, cyl, flight, rail, rod  # noqa: E402
from site_mesh import bake, lathe, line, tube, write_glb  # noqa: E402

TOP, LOW = -5.0, -10.6  # weather deck and cellar deck
X0, X1, ZE = -16.0, 5.6, 11.2  # deck edges; the hull of the rig begins at x = 10
LEGX, LEGZ = (-12.5, 2.6), 7.5
LEVELS = (-15.5, -32.0, -50.0, -67.0)  # horizontal frames of the jacket
SLOTS = [(x, z) for x in (0.0, -3.0, -6.0) for z in (-3.0, 0.0, 3.0)]  # number 1 to 9
DRILLED = (0.0, 0.0)  # number 2: below the drill floor
TREES = [(0.0, 3.0), (-3.0, -3.0), (-3.0, 3.0), (-6.0, -3.0), (-6.0, 0.0)]  # finished wells; the others are still empty
HATCH = 1.15  # half width of a hatch
STAIR = (-12.7, -6.3, 5.5, 6.9)  # opening for the stair between the decks
BZ, BW = 9.9, 0.85  # bridge: its middle line and half width
BX0, BX1 = -43.0, X0  # from the edge of the production platform to the landing
LAND = (X0, -13.6, 8.8, 11.0)  # landing of the bridge above the weather deck
GANG = (4.4, 10.0, -10.2)  # stair to the rig: x at the foot, x at the hull, z

LAYOUT = pf.LAYOUT
LAYOUT.clear()
LAYOUT.update({'units': 'm', 'class': 'C (illustrative)', 'decks': [LOW, TOP], 'lamps': [], 'lowLamps': [], 'wallLamps': [], 'bridgeLamps': []})


def leg(x, s, y):
    """Centre of a jacket leg at height y; the legs spread towards the seabed."""
    t = max(0.0, (LOW - y) / (LOW - SEABED))
    mid = sum(LEGX) / 2
    return Vector((x + math.copysign(4.2, x - mid) * t, y, s * (LEGZ + 4.4 * t)))


def digit(a, n, x, y, z, h=0.5, col='white'):
    """A painted figure on a deck, read from the west side: seven strokes."""
    w = h * 0.5
    on = {1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd'}[n]
    P = {'a': ((h, -w / 2), (h, w / 2)), 'b': ((h, w / 2), (h / 2, w / 2)), 'c': ((h / 2, w / 2), (0, w / 2)), 'd': ((0, -w / 2), (0, w / 2)),
         'e': ((h / 2, -w / 2), (0, -w / 2)), 'f': ((h, -w / 2), (h / 2, -w / 2)), 'g': ((h / 2, -w / 2), (h / 2, w / 2))}
    for k in on:
        (u0, v0), (u1, v1) = P[k]
        line(a, col, (x + u0 - h / 2, y, z + v0), (x + u1 - h / 2, y, z + v1), 0.09, (0, 1, 0), 0.012)


def build_jacket(a):
    a.node = 'jacket'
    for x in LEGX:
        for s in (-1, 1):
            rod(a, 'jacket*', (x, TOP - 0.7, s * LEGZ), (x, LOW, s * LEGZ), 0.42, 16)
            rod(a, 'jacket*', (x, LOW, s * LEGZ), tuple(leg(x, s, SEABED - 3)), 0.6, 16)
            for y in LEVELS:
                rod(a, 'jacket*', tuple(leg(x, s, y + 0.8)), tuple(leg(x, s, y - 0.8)), 0.7, 16)
            for dx in (-3.4, 3.4):  # knees below the cellar deck
                rod(a, 'jacket*', tuple(leg(x, s, LOW - 4.2)), (x + dx, LOW - 0.8, s * LEGZ), 0.2, 10)
            rod(a, 'jacket*', tuple(leg(x, s, LOW - 4.2)), (x, LOW - 0.8, s * (ZE - 0.4)), 0.2, 10)
    for y in LEVELS:
        P = {(x, s): leg(x, s, y) for x in LEGX for s in (-1, 1)}
        for s in (-1, 1):
            rod(a, 'jacket*', tuple(P[LEGX[0], s]), tuple(P[LEGX[1], s]), 0.3, 12)
        for x in LEGX:
            rod(a, 'jacket*', tuple(P[x, -1]), tuple(P[x, 1]), 0.3, 12)
        for z in (-4.6, 4.6):  # guide frame of the conductors
            beam(a, 'jacket*', (P[LEGX[0], 1].x, y, z), (P[LEGX[1], 1].x, y, z), 0.26, 0.36)
        for x in (1.5, -1.5, -4.5, -7.5):
            beam(a, 'jacket*', (x, y, -4.6), (x, y, 4.6), 0.18, 0.28)
        for x, z in SLOTS:
            rod(a, 'jacket*', (x, y - 0.5, z), (x, y + 0.5, z), 0.66 if (x, z) == DRILLED else 0.54, 12)
    for k, (y1, y0) in enumerate(zip(LEVELS, LEVELS[1:])):
        for s in (-1, 1):
            rod(a, 'jacket*', tuple(leg(LEGX[0], s, y1)), tuple(leg(LEGX[1], s, y0)), 0.26, 12)
            rod(a, 'jacket*', tuple(leg(LEGX[1], s, y1)), tuple(leg(LEGX[0], s, y0)), 0.26, 12)
        for x in LEGX:
            s = 1 if k % 2 else -1
            rod(a, 'jacket*', tuple(leg(x, -s, y1)), tuple(leg(x, s, y0)), 0.26, 12)
            rod(a, 'jacket*', tuple(leg(x, s, y1)), tuple(leg(x, -s, y0)), 0.26, 12)
    a.node = 'piles'
    for x in LEGX:
        for s in (-1, 1):
            c = leg(x, s, SEABED)
            B2(a, 'jacket*', c.x - 2.4, c.x + 2.4, SEABED - 0.2, SEABED + 0.3, c.z - 2.4, c.z + 2.4)
            for dx, dz in ((1.5, 0.4), (0.4, 1.5)):
                px, pz = c.x + math.copysign(dx, x + 5), c.z + s * dz
                rod(a, 'jacket*', (px, SEABED - 0.5, pz), (px, SEABED + 8, pz), 0.6, 12)
                rod(a, 'dgrey*', (px, SEABED - 6, pz), (px, SEABED + 9, pz), 0.45, 12, caps=True)
                for y in (SEABED + 2.0, SEABED + 7.0):
                    beam(a, 'jacket*', (px, y, pz), tuple(leg(x, s, y)), 0.2, 1.1)
    a.node = 'conductors'
    for x, z in SLOTS:
        if (x, z) != DRILLED:  # the one below the drill floor belongs to the rig
            rod(a, 'dgrey*', (x, LOW - 0.1, z), (x, SEABED - 6, z), 0.34, 14)


def girders(a, y, h):
    lo, hi = y - 0.12 - h, y - 0.12
    for z in (-ZE + 0.2, -LEGZ, -1.5, 1.5, LEGZ, ZE - 0.2):
        for yy in (lo + 0.05, hi - 0.05):
            B2(a, 'frame*', X0, X1, yy - 0.05, yy + 0.05, z - 0.16, z + 0.16)
        B2(a, 'frame*', X0, X1, lo + 0.1, hi - 0.1, z - 0.04, z + 0.04)
    for x in (X0 + 0.2, LEGX[0], -9.0, -7.5, -4.5, -1.5, 1.5, LEGX[1], X1 - 0.2):
        cut = y == TOP and STAIR[0] < x < STAIR[1]  # the stair goes through between the beams
        for z0, z1 in (((-ZE, STAIR[2] - 0.05), (STAIR[3] + 0.05, ZE)) if cut else ((-ZE, ZE),)):
            B2(a, 'frame*', x - 0.12, x + 0.12, lo + 0.12, lo + 0.2, z0, z1)
            B2(a, 'frame*', x - 0.03, x + 0.03, lo + 0.2, hi, z0, z1)


def build_decks(a):
    a.node = 'decks'
    outline = rect(X0, X1, -ZE, ZE)
    d = HATCH
    open_ = rect(DRILLED[0] - d, DRILLED[0] + d, DRILLED[1] - d, DRILLED[1] + d)
    stair = rect(*STAIR)
    ring = [(0.62 * math.cos(2 * PI * k / 16), 0.62 * math.sin(2 * PI * k / 16)) for k in range(16)]
    plate(a, 'deckg*', outline, [open_, stair], TOP)
    plate(a, 'frame*', outline, [open_, stair], TOP - 0.12, 4.0, up=False)
    plate(a, 'Grating', outline, [ring], LOW)
    plate(a, 'frame*', outline, [ring], LOW - 0.12, 4.0, up=False)
    for y in (TOP, LOW):
        wall(a, 'yellow*', outline, [y - 0.12, y])
        girders(a, y, 0.7)
    wall(a, 'yellow*', open_, [TOP - 0.82, TOP + 0.1], out=False)
    wall(a, 'yellow*', stair, [TOP - 0.82, TOP], out=False)
    for z in STAIR[2:]:  # toe boards; none where the stair is entered
        B2(a, 'yellow*', STAIR[0], STAIR[1], TOP, TOP + 0.1, z - 0.01, z + 0.01)
    B2(a, 'yellow*', STAIR[0] - 0.01, STAIR[0] + 0.01, TOP, TOP + 0.1, *STAIR[2:])
    for x in (X0 + 0.25, -9.0, -1.0, X1 - 0.25):  # edge posts
        for z in (-ZE + 0.25, ZE - 0.25):
            B2(a, 'frame*', x - 0.11, x + 0.11, LOW, TOP - 0.82, z - 0.11, z + 0.11)
    for s in (-1, 1):
        for x0, x1 in ((LEGX[0], -5.0), (LEGX[1], -5.0)):
            rod(a, 'frame*', (x0, LOW + 0.3, s * LEGZ), (x1, TOP - 0.8, s * LEGZ), 0.14, 10)
    E = ZE - 0.08
    for y in (TOP, LOW):
        rail_x(a, X0 + 0.08, X1 - 0.08, y, -E)
        rail_x(a, X0 + 0.08, X1 - 0.08, y, E)
        rail_z(a, -E, E, y, X0 + 0.08)
        rail_z(a, -E, E, y, X1 - 0.08, [(GANG[2] - 0.75, GANG[2] + 0.75)] if y == TOP else [])
    # the open hatch: rail with a gate, painted border
    e = d + 0.25
    rail(a, (-e, TOP, -e), (e, TOP, -e))
    rail(a, (-e, TOP, e), (e, TOP, e))
    rail(a, (e, TOP, -e), (e, TOP, e))
    rig.gate(a, (-e, TOP, -e), (-e, TOP, 0.0))
    rig.gate(a, (-e, TOP, e), (-e, TOP, 0.0))
    for n, (x, z) in enumerate(SLOTS):
        if (x, z) != DRILLED:
            box(a, 'dgrey*', (x, TOP, z), (2 * d, 0.09, 2 * d), bevel=0.02)
            for sx in (-1, 1):
                for sz in (-1, 1):  # lifting eyes
                    rig.ring(a, 'steel', (x + sx * 0.85, TOP + 0.14, z + sz * 0.85), 0.07, 0.018, axis='x', seg=8)
            digit(a, n + 1, x, TOP + 0.09, z)
        for u0, v0, u1, v1 in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1)):
            b = d + (0.42 if (x, z) == DRILLED else 0.12)
            line(a, 'yellow', (x + u0 * b, TOP, z + v0 * b), (x + u1 * b, TOP, z + v1 * b), 0.08, (0, 1, 0), 0.012)
    digit(a, 2, -HATCH - 0.95, TOP, 0.0)
    # stair to the cellar deck, open side towards the west
    x0, x1, z0, z1 = STAIR
    zc = (z0 + z1) / 2
    flight(a, (x0 + 0.05, LOW, zc), (x1 - 0.02, TOP, zc), 1.1)
    rail(a, (x0 - 0.08, TOP, z0 - 0.08), (x1, TOP, z0 - 0.08))
    rail(a, (x0 - 0.08, TOP, z1 + 0.08), (x1, TOP, z1 + 0.08))
    rail(a, (x0 - 0.08, TOP, z0 - 0.08), (x0 - 0.08, TOP, z1 + 0.08))
    for x in (-13.2, -8.4, -3.0, 2.4):
        for z in (-8.4, 0.0, 8.4):
            ceiling_lamp(a, x, TOP - 0.84, z, 'lowLamps')


def build_gear(a):
    a.node = 'gear'
    y = LOW
    # the well that is being drilled: casing head with its outlets, the pipe goes on up to the rig
    lathe(a, 'dgrey', (0, y, 0), (0, 1, 0), [(0.6, -0.1), (0.6, 0.25), (0.92, 0.27), (0.92, 0.45), (0.64, 0.47), (0.64, 1.0), (0.86, 1.02), (0.86, 1.2), (0.54, 1.22)], 22)
    for s in (-1, 1):
        rod(a, 'red', (0, y + 0.74, s * 0.6), (0, y + 0.74, s * 1.1), 0.09, 10)
        box(a, 'red', (0, y + 0.58, s * 0.95), (0.3, 0.32, 0.26), bevel=0.02)
        site.handwheel(a, (0.32, y + 0.74, s * 0.95), (1, 0, 0), 0.15)
        rod(a, 'steel', (0.12, y + 0.74, s * 0.95), (0.32, y + 0.74, s * 0.95), 0.025, 6)
    for k in range(4):  # guides in the open hatch
        t = PI / 4 + PI / 2 * k
        beam(a, 'yellow*', (0.62 * math.cos(t), TOP - 0.3, 0.62 * math.sin(t)), (1.5 * math.cos(t), TOP - 0.3, 1.5 * math.sin(t)), 0.12, 0.2)
    rig.ring(a, 'yellow*', (0, TOP - 0.3, 0), 0.66, 0.07, axis='y', seg=20)
    # finished wells and the lines that collect their oil
    for x, z in TREES:
        put('xmas_tree', x, y, z)
        way = [(x, y + 1.5, z + 1.27), (x, y + 1.5, z + 1.5), (x, y + 3.3, z + 1.5), (-9.4, y + 3.3, z + 1.5)]
        tube(a, 'oilp*', way, 0.075, 10, 0.24)
        B2(a, 'dgrey', -7.72, -7.6, y + 3.38, TOP - 0.8, z + 1.44, z + 1.56)
    for x, z in SLOTS:
        if (x, z) not in TREES and (x, z) != DRILLED:  # empty slot: a blind cover on the pipe
            lathe(a, 'dgrey', (x, y, z), (0, 1, 0), [(0.36, -0.1), (0.36, 0.3), (0.52, 0.31), (0.52, 0.44), (0.03, 0.46)], 18)
            for k in range(8):
                rod(a, 'steel', (x + 0.44 * math.cos(k * PI / 4), y + 0.42, z + 0.44 * math.sin(k * PI / 4)), (x + 0.44 * math.cos(k * PI / 4), y + 0.5, z + 0.44 * math.sin(k * PI / 4)), 0.03, 6)
    tube(a, 'oilp*', [(-9.4, y + 3.3, -1.9), (-9.4, y + 3.3, 4.9), (-9.4, y + 1.2, 4.9), (-9.4, y + 1.2, 8.9), (-14.6, y + 1.2, 8.9), (-16.6, y + 1.2, 8.9), (-16.6, -0.72, 9.5), (BX0 + 0.4, -0.72, 9.5),
                          (BX0 - 5.5, -1.3, 9.5), (BX0 - 5.5, -0.8, 9.5)], 0.14, 12, 0.4)
    tube(a, 'teal*', [(BX0 - 4.0, -1.3, 10.3), (BX0 + 0.4, -0.72, 10.3), (-16.6, -0.72, 10.3), (-16.6, TOP + 0.4, 10.3), (-15.6, TOP + 0.4, 10.3), (-15.6, TOP + 0.4, 6.0)], 0.08, 10, 0.3)
    put('valve_esd', -12.6, y + 1.2, 8.9, 0.0, s=1.05)
    for x in (-10.6, -14.6):
        B2(a, 'dgrey*', x - 0.08, x + 0.08, y, y + 1.06, 8.65, 9.15)
    # panel that watches the wells, shelter, fire cabinets, raft
    a.node = 'gear'
    B2(a, 'lgrey*', -15.3, -14.6, TOP + 0.12, TOP + 2.1, -2.2, 1.4, 0.02)
    B2(a, 'dgrey', -15.25, -14.65, TOP, TOP + 0.12, -2.15, 1.35)
    for k in range(5):
        z = -1.8 + 0.7 * k
        B2(a, 'dark', -14.6, -14.58, TOP + 1.1, TOP + 1.9, z - 0.28, z + 0.28)
        for j in range(2):
            rod(a, 'white', (-14.59, TOP + 1.66, z - 0.13 + 0.26 * j), (-14.56, TOP + 1.66, z - 0.13 + 0.26 * j), 0.075, 10, caps=True)
        B2(a, 'red' if k == 2 else 'green', -14.59, -14.55, TOP + 1.24, TOP + 1.32, z - 0.05, z + 0.05)
    B2(a, 'white', -15.6, -12.4, TOP, TOP + 2.7, -10.7, -7.6 - 0.9, 0.04)
    B2(a, 'dgrey*', -15.8, -12.2, TOP + 2.7, TOP + 2.8, -10.8, -8.3)
    B2(a, 'blue*', -14.6, -13.7, TOP + 0.05, TOP + 2.1, -8.5, -8.45)
    B2(a, 'Site_Window', -13.4, -12.7, TOP + 1.2, TOP + 1.9, -8.5, -8.47)
    wall_lamp(a, (-14.15, TOP + 2.4, -8.44), (0, 0, 1))
    for x, z in ((-8.8, -10.6), (4.9, 6.2)):
        B2(a, 'red*', x - 0.42, x + 0.42, TOP + 0.35, TOP + 1.3, z - 0.2, z + 0.2, 0.02)
        for s in (-0.3, 0.3):
            beam(a, 'dgrey', (x + s, TOP, z), (x + s, TOP + 0.4, z), 0.06)
    for z in (-6.4, -5.2):
        cyl(a, 'white', (-15.2, TOP + 0.75, z), 0.36, 1.0, axis='z', seg=16)
        B2(a, 'dgrey', -15.5, -14.9, TOP, TOP + 0.42, z - 0.4, z + 0.4)
    for x, z in ((-3.0, -ZE + 0.2), (-3.0, ZE - 0.2), (X0 + 0.2, 3.0)):
        rig.ring(a, 'orange', (x, TOP + 0.75, z), 0.32, 0.07, axis='x' if abs(z) < 10 else 'z', seg=12)
    for x, z in ((X0 + 0.4, -ZE + 0.4), (X1 - 0.4, -ZE + 0.4), (X1 - 0.4, ZE - 0.4)):  # lamps that warn ships
        rod(a, 'galv', (x, TOP, z), (x, TOP + 1.9, z), 0.04, 6)
        B2(a, 'amber', x - 0.11, x + 0.11, TOP + 1.9, TOP + 2.15, z - 0.11, z + 0.11, 0.02)
        LAYOUT['lamps'].append([x, TOP + 2.05, z])
    for x, z in ((-9.2, -10.9), (-9.2, 7.6), (4.9, -5.6)):  # lamp posts
        rod(a, 'galv', (x, TOP, z), (x, TOP + 3.4, z), 0.05, 6)
        wall_lamp(a, (x, TOP + 3.4, z), (0, 0, 1 if z < 0 else -1))


def build_bridge(a):
    """Truss bridge to the production platform; shown when that platform is there."""
    a.node = 'bridge'
    z0, z1 = BZ - BW, BZ + BW
    lo, hi, n = -0.45, 2.5, 12
    step = (BX1 - BX0) / n
    B2(a, 'Grating', BX0 - 0.1, BX1, -0.05, 0.0, z0, z1)
    plate(a, 'Grating', rect(BX0 - 0.1, BX1, z0, z1), [], 0.0, 2.0)
    for z in (z0 - 0.09, z1 + 0.09):
        for y in (lo, hi):
            beam(a, 'yellow*', (BX0, y, z), (BX1, y, z), 0.14, 0.16)
        for k in range(n + 1):
            x = BX0 + k * step
            beam(a, 'yellow*', (x, lo, z), (x, hi, z), 0.09, 0.09)
            if k < n:
                up = k % 2 == 0
                beam(a, 'yellow*', (x, lo if up else hi, z), (x + step, hi if up else lo, z), 0.07, 0.07)
        for y in (0.55, 1.07):
            rod(a, 'galv', (BX0, y, z), (BX1, y, z), 0.026, 6)
        B2(a, 'galv', BX0, BX1, 0.0, 0.12, z - 0.012, z + 0.012)
    for k in range(n + 1):
        x = BX0 + k * step
        for y in (lo, hi):
            beam(a, 'yellow*', (x, y, z0 - 0.09), (x, y, z1 + 0.09), 0.08, 0.1)
        if k < n:
            beam(a, 'yellow*', (x, hi, z0 - 0.09 if k % 2 else z1 + 0.09), (x + step, hi, z1 + 0.09 if k % 2 else z0 - 0.09), 0.05, 0.05)
            beam(a, 'yellow*', (x, -0.75, BZ - 0.75), (x, -0.75, BZ + 0.75), 0.08, 0.08)
    for x in (BX0 + step * 1.5, BX0 + step * 6, BX0 + step * 10.5):
        B2(a, 'lgrey', x - 0.5, x + 0.5, hi - 0.12, hi - 0.06, BZ - 0.08, BZ + 0.08)
        B2(a, 'Lamp', x - 0.45, x + 0.45, hi - 0.15, hi - 0.12, BZ - 0.05, BZ + 0.05)
        LAYOUT['bridgeLamps'].append([round(x, 3), hi - 0.2, BZ])
    B2(a, 'dgrey*', BX0 - 0.35, BX0 + 0.5, -0.85, -0.55, z0 - 0.3, z1 + 0.3)  # seat on the edge of the other deck
    # landing above the weather deck and the stair down to it
    a.node = 'landing'
    x0, x1, za, zb = LAND
    plate(a, 'Grating', rect(x0, x1, za, zb), [], 0.0, 2.0)
    plate(a, 'frame*', rect(x0, x1, za, zb), [], -0.12, 4.0, up=False)
    wall(a, 'yellow*', rect(x0, x1, za, zb), [-0.12, 0.0])
    for x in (x0 + 0.12, x1 - 0.12):
        for z in (za + 0.12, zb - 0.12):
            B2(a, 'frame*', x - 0.12, x + 0.12, TOP, -0.12, z - 0.12, z + 0.12)
        rod(a, 'frame*', (x, TOP + 0.3, za + 0.12), (x, -0.4, zb - 0.12), 0.07, 8)
    for z in (za + 0.12, zb - 0.12):
        beam(a, 'frame*', (x0, -0.28, z), (x1, -0.28, z), 0.16, 0.3)
    rail(a, (x0 + 0.05, 0, za + 0.05), (x1, 0, za + 0.05))
    rail(a, (x0 + 0.05, 0, zb - 0.05), (x1, 0, zb - 0.05))
    flight(a, (-7.9, TOP, BZ), (x1, 0.0, BZ), 1.2)
    # stair from the weather deck to the main deck of the rig
    a.node = 'gangway'
    flight(a, (GANG[0], TOP, GANG[2]), (GANG[1] + 0.02, 0.0, GANG[2]), 1.2)
    for s in (-0.6, 0.6):
        beam(a, 'galv', (GANG[1] - 0.1, -0.2, GANG[2] + s), (GANG[1] + 0.35, 0.04, GANG[2] + s), 0.12, 0.1)
    B2(a, 'steel', GANG[1] - 0.05, GANG[1] + 0.6, 0.0, 0.03, GANG[2] - 0.6, GANG[2] + 0.6)


def main():
    rig.DETAILS.clear()
    rig._POSTS.clear()
    m = Asset(ground=False, seed=41)
    for fn in (build_jacket, build_decks, build_gear, build_bridge):
        fn(m)
    for p in m.prims:  # few quads: one node each
        if p.mat in ('Site_Window', 'Lamp') and p.node != 'bridge':
            p.node = 'static'
    rays = 6 if os.environ.get('QUICK') else 26
    out = bake(m, ao_dist=2.4, ao_strength=0.8, dust=0.0, top_dust=0.05, rays=rays)
    # the bridge with its landing comes later than the platform: a file of its own keeps the start short
    far = {k: v for k, v in out.items() if k[0] in ('bridge', 'landing')}
    here = {k: v for k, v in out.items() if k not in far}
    t_main = write_glb(os.path.join(OUT, 'wellhead_main.glb'), here)
    t_bridge = write_glb(os.path.join(OUT, 'wellhead_bridge.glb'), far)
    shared = json.load(open(os.path.join(MODELS, 'rig_details.json')))['kits']
    lent = json.load(open(os.path.join(OUT, 'platform_details.json')))['kits']
    head = {'schema': 'use.rig-details/1', 'units': 'm', 'class': 'C (illustrative)', 'source': 'prototype/tools/blender/build_wellhead.py',
            'placement': '[x, y, z, qx, qy, qz, qw, uniformScale] in three.js coordinates', 'lowest': -80}
    own, fit = {}, {}
    for n, inst in sorted(rig.DETAILS.items()):
        src, dst = (lent, own) if n in lent else (shared, fit)
        dst[n] = {**{q: src[n][q] for q in ('description', 'nominalPipeRadius', 'shadow', 'trianglesPerInstance')}, 'instances': inst}
    site.write_json('wellhead_details.json', {**head, 'kitFile': 'platform_kit.glb', 'kits': own})
    site.write_json('wellhead_fittings.json', {**head, 'kitFile': 'detail_kit.glb', 'kits': fit})
    drawn = lambda kits: sum(v['trianglesPerInstance'] * len(v['instances']) for v in kits.values())  # noqa: E731
    LAYOUT.update({
        'outline': [list(p) for p in rect(X0, X1, -ZE, ZE)], 'slots': [list(s) for s in SLOTS], 'drilled': SLOTS.index(DRILLED), 'trees': [list(t) for t in TREES],
        'legsAtSea': [[round(leg(x, s, SEA).x, 3), round(leg(x, s, SEA).z, 3)] for x in LEGX for s in (-1, 1)],
        'legsAtSeabed': [[round(leg(x, s, SEABED).x, 3), round(leg(x, s, SEABED).z, 3)] for x in LEGX for s in (-1, 1)],
        'bridge': {'x': [BX0, BX1], 'z': BZ, 'half': BW}, 'gangway': list(GANG),
        'triangles': {'wellhead_main': t_main, 'wellhead_bridge': t_bridge, 'kit_drawn': drawn(own), 'fittings_drawn': drawn(fit)},
    })
    for k in ('seaLevel', 'seabed', 'roomLamps', 'highLamps', 'deckLights', 'smoke'):
        LAYOUT.pop(k, None)
    site.write_json('wellhead_layout.json', LAYOUT)
    zones = {}
    for (n, _), t in m.tris.items():
        zones[n] = zones.get(n, 0) + t
    print(LAYOUT['triangles'], round(os.path.getsize(os.path.join(OUT, 'wellhead_main.glb')) / 1e6, 2), 'MB', len(out), 'meshes')
    print(dict(sorted(zones.items(), key=lambda v: -v[1])))
    print({n: (len(v['instances']), v['trianglesPerInstance']) for n, v in {**own, **fit}.items()})


if __name__ == '__main__':
    main()
