"""Fixed production platform of the offshore environment (ROADMAP 1g.4).

    python -I build_platform.py <output_dir> [<models_dir>]
        # bpy pip wheel; ../../public/assets3d/offshore, and ../models beside it for the shared kit

Outputs (metres, x along the platform towards the quarters, y up, z across; the origin is the middle of the lower deck.
src/scene/offshore/layout.js says where the platform stands in the sea):
    platform_main.glb      jacket, decks, process equipment, rooms, quarters; vertex colours with baked shading
    platform_kit.glb       repeated parts at the origin (christmas tree, compressor, air cooler, ...)
    platform_details.json  placements of platform_kit.glb
    platform_shared.json   placements of parts of offshore_kit.glb (crane, lifeboat)
    platform_fittings.json placements of the shared detail_kit.glb (rail posts, valves, floodlights, ...)
    platform_layout.json   key points for the runtime

The way of the product is meant to be read: well bay and manifold on the lower deck, separators and compressors on the
main deck, coolers and gas treatment on the upper deck, flare at one end; behind a fire wall power, control room and
quarters at the other end.

ENGINEERING STATUS: every dimension, position, pipe route and colour is ILLUSTRATIVE (Class C), chosen to look plausible
for a generic steel platform. Nothing is taken from a manufacturer, a rating, a standard or a photograph, and nothing
here may be used for engineering. Original geometry; no third-party models.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_jackup as ju  # noqa: E402  (reads the directories first)
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

import build_rig as rig  # noqa: E402
import build_site as site  # noqa: E402
import site_mesh as sm  # noqa: E402
from build_jackup import B2, MODELS, OUT, PI, SEA, SEABED, Asset, box, helideck, plate, put, rect, wall, wall_lamp  # noqa: E402
from build_rig import beam, cyl, flight, rail, rod, sphere  # noqa: E402
from site_mesh import bake, lathe, line, prism, quad, tube, write_glb  # noqa: E402

D1, D2, D3 = 0.0, 7.0, 14.0  # lower, main and upper deck
X0, X1, ZE = -27.0, 27.0, 15.0  # deck edges
LEGX, LEGZ = (-18.0, -6.0, 6.0, 18.0), 9.0
TOP = -15.5  # top of the jacket
LEVELS = (-17.0, -33.0, -50.0, -67.5)  # horizontal frames
QX, QZ, QH, QN = 14.5, 13.0, 3.1, 4  # quarters: near wall, half width, storey, storeys
ROOF = D2 + QH * QN
BRIDGE = (0.0, 1.8)  # z along the edge at the quarters
WALLX = 4.0  # fire wall between process and utilities
WELLS = [(x, s * 1.7) for x in (-15.0, -12.0, -9.0) for s in (1, -1)]
CRANES = [(1.5, 12.4, PI, 0.12), (1.5, -12.4, PI, 0.34)]  # x, z, slewing angle, lift: ILLUSTRATIVE rest position
CRANE_Y = 22.3
BOAT = -17.6  # boat landing
LANDING = (-16.1, -12.1, 3.9, 11.1)  # where the crane puts a load down: x and z

for name, h in {'jacket': 0xC98F1C, 'frame': 0xBDC2BF, 'deckg': 0x53665C, 'clad': 0xB9BEC1, 'oilp': 0x66492F, 'gasp': 0xC09A35, 'teal': 0x1F6F73}.items():
    sm.PAL[name], sm.PAL_LIN[name] = h, sm.lin(h)

LAYOUT = ju.LAYOUT
LAYOUT.clear()
LAYOUT.update({'units': 'm', 'class': 'C (illustrative)', 'decks': [D1, D2, D3], 'seaLevel': SEA, 'seabed': SEABED, 'lamps': [], 'lowLamps': [], 'highLamps': [],
               'roomLamps': [], 'wallLamps': [], 'deckLights': [], 'smoke': []})


# ================================================================== helpers
def leg(x, s, y):
    """Centre of a jacket leg at height y; the legs spread towards the seabed."""
    t = (TOP - y) / (TOP - SEABED)
    return Vector((x * (1 + 0.36 * t), y, s * (LEGZ + 7.5 * t)))


def rail_x(a, x0, x1, y, z, gaps=()):
    """Rail along x at z with openings [(from, to), ...]."""
    u = x0
    for g0, g1 in sorted(gaps):
        if g0 - u > 0.3:
            rail(a, (u, y, z), (g0, y, z))
        u = g1
    if x1 - u > 0.3:
        rail(a, (u, y, z), (x1, y, z))


def rail_z(a, z0, z1, y, x, gaps=()):
    u = z0
    for g0, g1 in sorted(gaps):
        if g0 - u > 0.3:
            rail(a, (x, y, u), (x, y, g0))
        u = g1
    if z1 - u > 0.3:
        rail(a, (x, y, u), (x, y, z1))


def stairs(a, xa, xb, z, side, ys, decks):
    """Stair tower outside the deck edge z; landings alternate between xa and xb, 'decks': the landings that open to a deck."""
    d = 1 if xb > xa else -1
    lane = (z + side * 0.72, z + side * 1.92)
    zo = z + side * 2.5
    for i, y in enumerate(ys):
        p, q = (xa - d * 1.5, xa) if i % 2 == 0 else (xb, xb + d * 1.5)
        far = p if i % 2 == 0 else q
        near = q if i % 2 == 0 else p
        B2(a, 'Grating', min(p, q), max(p, q), y - 0.06, y, min(z, zo), max(z, zo))
        rail(a, (min(p, q), y, zo - side * 0.05), (max(p, q), y, zo - side * 0.05))
        rail(a, (far, y, z), (far, y, zo - side * 0.05))
        if i not in decks:
            rail(a, (min(p, q), y, z + side * 0.05), (max(p, q), y, z + side * 0.05))
        if i in (0, len(ys) - 1):  # one lane without a flight
            c = lane[i % 2 if i else 1]
            rail(a, (near, y, c - 0.55), (near, y, c + 0.55))
        for zz in (z, zo):
            beam(a, 'frame*', (min(p, q), y - 0.14, zz), (max(p, q), y - 0.14, zz), 0.12, 0.2)
        if i + 1 < len(ys):
            s, e = (xa, xb) if i % 2 == 0 else (xb, xa)
            flight(a, (s, y, lane[i % 2]), (e, ys[i + 1], lane[i % 2]), 0.95)
    for x in (xa - d * 1.5, xb + d * 1.5):
        for zz in (z + side * 0.04, zo):
            beam(a, 'frame*', (x, ys[0], zz), (x, ys[-1], zz), 0.16)


def heads(r, L, n=5):
    """Profile of a closed vessel along its axis: domed ends."""
    k = 0.5 * r
    e = [(r * math.sin(t), k * (1 - math.cos(t))) for t in (PI / 2 * i / n for i in range(n + 1))]
    return [(max(p, 0.01), q) for p, q in e] + [(p, L - q) for p, q in reversed(e[1:])] + [(0.01, L)]


def far_separator(a):
    """Test separator and its panel from afar; build_equipment_e.py and build_controls.py have the same machine in detail and give the places."""
    keep, a.node = a.node, 'far_test_separator'
    y, z = 1.75, 7.0
    vessel_h(a, -24.9, -19.0, y, z, 0.78, 'white', D1, 20, (), 0, -1)
    rod(a, 'oilp*', (-17.9, 1.7, z), (-19.2, 1.7, z), 0.13, 12)
    for x in (-21.55, -23.62):  # level glasses
        beam(a, 'dgrey', (x, 1.1, 6.12), (x, 2.4, 6.12), 0.09, 0.05)
        for q in (1.08, 2.42):
            beam(a, 'steel', (x, q, 6.12), (x, q, 6.62), 0.04)
    for col, x, end, valve, meter in (('green*', -22.3, -20.12, -20.7, -21.5), ('oilp*', -23.9, -25.48, -25.0, -24.42)):
        tube(a, col, [(x, 0.98, z), (x, 0.55, z), (x, 0.55, 5.8), (end, 0.55, 5.8), (end, 0.0, 5.8)], 0.055, 8, 0.13)
        control(a, (valve, 0.55, 5.8), 0.055)
        dial(a, (meter, 0.55, 5.8), 0.055)
    tube(a, 'gasp*', [(-23.4, 2.5, z), (-23.4, 3.05, z), (-21.2, 3.05, z), (-21.2, 5.4, z), (-21.2, 5.4, 4.2), (-23.4, 5.4, 4.2), (-23.4, 6.9, 4.2)], 0.08, 10, 0.24)
    control(a, (-21.95, 3.05, z), 0.08)
    dial(a, (-22.78, 3.05, z), 0.08)
    tube(a, 'gasp*', [(-23.2, 3.05, z), (-24.62, 3.05, z), (-24.62, 6.9, z)], 0.06, 8, 0.18)
    tube(a, 'gasp*', [(-20.15, 2.74, z), (-19.72, 2.74, z), (-19.72, 6.9, z)], 0.06, 8, 0.16)
    rod(a, 'steel', (-20.15, 2.5, z), (-20.15, 3.1, z), 0.07, 10)
    rod(a, 'steel', (-20.75, 2.5, z), (-20.75, 2.7, z), 0.02, 6)
    rod(a, 'white', (-20.75, 2.77, 6.95), (-20.75, 2.77, 7.02), 0.14, 14, caps=True)
    for x, q, r, l in ((-18.25, 1.7, 0.13, 0.42), (-24.1, 3.05, 0.06, 0.24)):  # on-off valves
        rod(a, 'steel', (x - 0.2, q, z), (x + 0.2, q, z), r * 1.7, 12, caps=True)
        rod(a, 'dgrey', (x, q + r * 1.8 + 0.12, z - 0.2), (x, q + r * 1.8 + 0.12, z + 0.1 + l), 0.075, 10, caps=True)
    a.node = 'far_separator_panel'
    prism(a, 'dgrey', [(4.86, 1.18), (5.20, 0.83), (5.28, 0.90), (4.94, 1.25)][::-1], 'x', -19.43, -18.47)
    for x in (-19.31, -18.59):
        rod(a, 'dgrey', (x, 0.0, 5.1), (x, 0.95, 5.1), 0.03, 8)
    a.node = keep


def far_export(a):
    """Export pumps with their posts, and the oil meters with their panel, from afar; build_equipment_f.py and build_controls.py have the same machines in detail and give the places."""
    keep = a.node
    for k in range(3):
        z = -6.2 - 2.7 * k
        a.node = f'far_export_pump_{k + 1}'
        B2(a, 'dgrey', -2.12, 1.74, 0, 0.18, z - 0.6, z + 0.6)
        tube(a, 'oilp*', [(-2.8, 0.75, z), (-1.5, 0.75, z)], 0.11, 10)
        B2(a, 'dgrey', -2.6, -2.24, 0.57, 0.93, z - 0.3, z + 0.2, 0.03)
        rod(a, 'steel', (-2.42, 0.75, z + 0.2), (-2.42, 0.75, z + 0.48), 0.03, 6)
        lathe(a, 'red', (-2.42, 0.75, z + 0.49), (0, 0, 1), [(0.15, 0), (0.18, 0.01), (0.15, 0.02)], 14, caps=False)
        rod(a, 'blue', (-1.9, 0.45, z), (-1.9, 1.07, z), 0.18, 12, caps=True)
        lathe(a, 'blue', (-1.55, 0.75, z), (1, 0, 0), [(0.18, 0), (0.18, 0.1), (0.34, 0.3), (0.35, 0.42), (0.3, 0.58), (0.13, 0.62)], 14)
        rod(a, 'dgrey', (-0.95, 0.75, z), (-0.4, 0.75, z), 0.13, 10, caps=True)
        rod(a, 'steel', (-0.4, 0.75, z), (0.14, 0.75, z), 0.05, 6)
        rod(a, 'red', (-0.26, 0.75, z), (-0.04, 0.75, z), 0.1, 10, caps=True)
        rod(a, 'blue', (0.12, 0.75, z), (1.44, 0.75, z), 0.32, 14, caps=True)
        for x in (-1.15, 0.8):
            B2(a, 'dgrey', x - 0.4, x + 0.4, 0.18, 0.5, z - 0.22, z + 0.22)
        tube(a, 'oilp*', [(-1.15, 1.1, z), (-1.15, 1.55, z), (-2.76, 1.55, z), (-2.76, 2.35, z), (-3.48, 2.35, z)], 0.085, 10, 0.17)
        rod(a, 'dgrey', (-1.83, 1.55, z), (-1.49, 1.55, z), 0.15, 12, caps=True)
        B2(a, 'dgrey', -2.35, -2.09, 1.41, 1.69, z - 0.24, z + 0.16, 0.03)
        rod(a, 'steel', (-2.22, 1.55, z + 0.16), (-2.22, 1.55, z + 0.44), 0.024, 6)
        lathe(a, 'red', (-2.22, 1.55, z + 0.45), (0, 0, 1), [(0.14, 0), (0.17, 0.01), (0.14, 0.02)], 14, caps=False)
        tube(a, 'oilp*', [(-1.15, 1.36, z - 0.05), (-1.15, 1.36, z - 0.4), (-2.71, 1.36, z - 0.4), (-2.71, 0.75, z - 0.4), (-2.71, 0.75, z - 0.09)], 0.04, 6, 0.09)
        rod(a, 'red', (-1.74, 1.65, z - 0.4), (-1.74, 1.73, z - 0.4), 0.14, 12, caps=True)
        a.node = f'far_pump_post_{k + 1}'
        prism(a, 'dgrey', [(z + 0.62, 1.12), (z + 0.70, 1.19), (z + 0.98, 0.93), (z + 0.90, 0.86)], 'x', 0.23, 0.67)
        rod(a, 'dgrey', (0.45, 0.0, z + 0.81), (0.45, 1.0, z + 0.81), 0.036, 8)
    a.node = 'far_meter_skid'
    y = 1.0
    for z in (-11.2, -12.6):
        tube(a, 'oilp*', [(-14.36, y, z), (-5.24, y, z)], 0.1, 10)
        for x in (-6.35, -13.25):
            far_on_off(a, x, y, z)
        rod(a, 'blue', (-9.3, y, z), (-8.7, y, z), 0.17, 12, caps=True)
        rod(a, 'blue', (-9.0, y + 0.1, z), (-9.0, y + 0.3, z), 0.045, 8)
        B2(a, 'blue', -9.12, -8.88, y + 0.3, y + 0.48, z - 0.08, z + 0.08)
        rod(a, 'white', (-9.0, y + 0.6, z - 0.03), (-9.0, y + 0.6, z + 0.03), 0.1, 12, caps=True)
        for x in (-7.0, -8.35, -10.9, -12.6):
            B2(a, 'dgrey', x - 0.035, x + 0.035, 0.0, 0.9, z - 0.035, z + 0.035)
    tube(a, 'oilp*', [(-12.1, y, -11.28), (-12.1, y, -11.9), (-7.35, y, -11.9), (-7.35, y, -12.52)], 0.09, 10, 0.2)
    far_on_off(a, -10.0, y, -11.9)
    for z in (-13.0, -10.8):
        B2(a, 'yellow', -13.85, -5.75, 0, 0.16, z - 0.04, z + 0.04)
    for k in range(6):
        x = -5.7 - 1.64 * k
        B2(a, 'yellow', x - 0.04, x + 0.04, 0.01, 0.15, -13.0, -10.8)
    a.node = 'far_meter_panel'
    prism(a, 'dgrey', [(-10.55, 1.10), (-10.48, 1.17), (-10.20, 0.91), (-10.27, 0.84)], 'x', -10.02, -9.18)
    for x in (-9.92, -9.28):
        rod(a, 'dgrey', (x, 0.0, -10.41), (x, 0.95, -10.41), 0.03, 8)
    a.node = keep


def far_compressor(a, k, x0):
    """Gas compressor with the pipes, valves and drains around it, from afar; build_equipment_l.py has the same machine in detail and gives the places."""
    keep, a.node, y, z = a.node, f'far_compressor_{k}', D2, -6.0
    B = lambda col, x1, x2, y1, y2, z1, z2, r=0.0: B2(a, col, x0 + x1, x0 + x2, y + y1, y + y2, z + z1, z + z2, r)  # noqa: E731
    P = lambda *q: [(x0 + u, y + v, z + w) for u, v, w in q]  # noqa: E731
    for s in (-1, 1):
        B('yellow', -4.0, 4.0, 0.0, 0.28, s * 1.66 - 0.05, s * 1.66 + 0.05)
    for u in (-3.95, 3.95):
        B('yellow', u - 0.05, u + 0.05, 0.0, 0.28, -1.62, 1.62)
    B('grey', -3.95, 3.95, 0.24, 0.283, -1.62, 1.62)
    motor(a, x0 - 3.8, x0 - 1.3, y + 1.08, z, 0.70)
    B('dgrey', -3.5, -1.6, 0.28, 0.6, -0.6, 0.6)
    lathe(a, 'yellow', (x0 - 1.22, y + 1.08, z), (1, 0, 0), [(0.25, 0), (0.25, 0.64)], 12, caps=False)
    B('dgrey', -0.44, 0.56, 0.28, 1.26, -0.5, 0.5)
    B('dgrey', -0.42, 0.54, 1.26, 1.76, -0.36, 0.36, 0.08)
    lathe(a, 'yellow', (x0 + 0.66, y + 1.4, z), (1, 0, 0), [(0.18, 0), (0.18, 0.28)], 10, caps=False)
    a.smooth = 40
    lathe(a, 'blue', (x0 + 1.25, y + 1.4, z), (1, 0, 0), [(0.34, 0), (0.70, 0.03), (0.70, 0.15), (0.62, 0.16), (0.62, 2.19), (0.70, 2.20), (0.70, 2.32), (0.34, 2.35)], 20)
    a.smooth = None
    rod(a, 'dgrey', *P((1.03, 1.4, 0), (1.26, 1.4, 0)), 0.22, 9, caps=True)
    rod(a, 'dgrey', *P((3.58, 1.4, 0), (3.86, 1.4, 0)), 0.25, 9, caps=True)
    for u in (1.56, 3.28):
        B('dgrey', u - 0.2, u + 0.2, 0.28, 0.4, -0.68, 0.68)
        for s in (-1, 1):
            B('dgrey', u - 0.11, u + 0.11, 0.4, 1.38, s * 0.65 - 0.07, s * 0.65 + 0.07)
    # oil
    B('blue', -1.23, 0.39, 0.3, 0.8, -1.54, -1.02, 0.02)
    rod(a, 'blue', *P((-1.2, 1.0, -1.28), (-0.8, 1.0, -1.28)), 0.13, 9, caps=True)
    rod(a, 'blue', *P((-0.57, 1.0, -1.28), (-0.43, 1.0, -1.28)), 0.11, 9, caps=True)
    for u in (-0.13, 0.17):
        rod(a, 'blue', *P((u, 0.8, -1.24), (u, 1.27, -1.24)), 0.1, 9, caps=True)
    tube(a, 'steel', P((0.26, 1.0, -1.24), (0.44, 1.0, -1.24), (0.44, 1.0, -0.86), (3.73, 1.0, -0.86), (3.73, 1.2, -0.2)), 0.03, 5)
    # pipes with their valves
    for u, r in ((1.8, 0.13), (3.1, 0.12)):
        rod(a, 'blue', *P((u, 1.95, 0), (u, 2.34, 0)), r * 1.3, 10)
        rod(a, 'gasp', *P((u, 2.34, 0), (u, 2.40, 0)), r * 1.8, 9, caps=True)
    tube(a, 'gasp*', P((1.8, 2.38, 0), (1.8, 3.92, 0)), 0.13, 10)
    rod(a, 'steel', *P((1.8, 3.12, 0), (1.8, 3.48, 0)), 0.23, 9, caps=True)
    rod(a, 'dgrey', *P((1.45, 3.3, -0.38), (2.3 - 0.08, 3.3, -0.38)), 0.07, 9, caps=True)
    tube(a, 'gasp*', P((3.1, 2.38, 0), (3.1, 2.82, 0), (3.1, 2.82, -2.0), (3.1, 4.62, -2.0)), 0.12, 10, 0.24)
    rod(a, 'dgrey', *P((3.1, 2.82, -0.53), (3.1, 2.82, -0.91)), 0.21, 9, caps=True)
    rod(a, 'steel', *P((3.1, 2.82, -1.16), (3.1, 2.82, -1.52)), 0.21, 9, caps=True)
    rod(a, 'dgrey', *P((2.74, 2.60, -1.34), (2.74, 3.25, -1.34)), 0.07, 9, caps=True)
    beam(a, 'dgrey', *P((3.38, 0.28, -1.6), (3.38, 2.65, -1.6)), 0.07)
    tube(a, 'gasp*', P((4.4, 3.62, -1.3), (4.4, 2.25, -1.3), (5.6, 2.25, -1.3), (5.6, 2.25, -0.58)), 0.08, 8, 0.17)
    rod(a, 'dgrey', *P((4.84, 2.25, -1.3), (5.2, 2.25, -1.3)), 0.14, 9, caps=True)
    rod(a, 'steel', *P((5.02, 2.3, -1.3), (5.02, 2.6, -1.3)), 0.03, 5)
    rod(a, 'red', *P((5.02, 2.6, -1.3), (5.02, 2.69, -1.3)), 0.15, 9, caps=True)
    beam(a, 'dgrey', *P((4.64, 0.0, -1.3), (4.64, 2.17, -1.3)), 0.07)
    # level column and drains of the scrubber
    B('white', 5.02, 5.12, 1.02, 1.98, -0.72, -0.66)
    rod(a, 'steel', *P((5.08, 0.91, -0.62), (5.08, 2.09, -0.62)), 0.034, 6, caps=True)
    tube(a, 'green*', P((5.6, 0.42, -0.5), (5.6, 0.42, -0.92), (5.98, 0.42, -0.92), (5.98, 1.36, -0.92), (5.98, 1.36, -1.28), (5.98, 0.40, -1.28)), 0.03, 5)
    tube(a, 'green*', P((5.6, 0.42, -0.92), (4.86, 0.42, -0.92), (4.86, 0.09, -0.92), (4.86, 0.09, -1.28), (5.84, 0.09, -1.28)), 0.03, 5)
    rod(a, 'red', *P((5.23, 0.74, -0.92), (5.23, 0.80, -0.92)), 0.14, 9, caps=True)
    rod(a, 'steel', *P((5.98, 0.0, -1.28), (5.98, 0.2, -1.28)), 0.15, 9, caps=True)
    a.node = keep


def far_compressor_panel(a):
    keep, a.node = a.node, 'far_compressor_panel'
    prism(a, 'dgrey', [(-9.10, D2 + 0.86), (-8.66, D2 + 1.29), (-8.62, D2 + 1.24), (-9.06, D2 + 0.81)], 'x', -15.29, -14.01)
    for x in (-15.13, -14.17):
        rod(a, 'dgrey', (x, D2, -8.85), (x, D2 + 0.99, -8.85), 0.032, 8)
    a.node = keep


def far_fans(a, k, x):
    """The two fans of a gas cooler, standing still; build_equipment_l.py has those that turn."""
    keep, a.node = a.node, f'far_fans_{k}'
    y = D3
    for z in (-10.0, -6.0):
        for q in range(6):
            t = 2 * PI * q / 6
            p = [(x + r * math.cos(t + d), y + h, z + r * math.sin(t + d)) for r, d, h in ((0.2, 0.0, 4.34), (1.46, -0.09, 4.32), (1.46, 0.12, 4.40), (0.2, 0.6, 4.42))]
            quad(a, 'silver', p, (0, 1, 0), 0.0)
            quad(a, 'silver', p, (0, -1, 0), 0.0)
        cyl(a, 'dgrey', (x, y + 4.38, z), 0.24, 0.3, seg=12)
    a.node = keep


def far_on_off(a, x, y, z):
    rod(a, 'steel', (x - 0.16, y, z), (x + 0.16, y, z), 0.18, 12, caps=True)
    rod(a, 'dgrey', (x, y + 0.33, z - 0.25), (x, y + 0.33, z + 0.4), 0.07, 10, caps=True)


def control(a, c, r):
    x, y, z = c
    rod(a, 'dgrey', (x - 0.13, y, z), (x + 0.13, y, z), r * 1.7, 10, caps=True)
    rod(a, 'steel', (x, y + r, z), (x, y + r + 0.28, z), 0.03, 6)
    rod(a, 'red', (x, y + r * 1.2 + 0.25, z), (x, y + r * 1.2 + 0.34, z), 0.14, 14, caps=True)


def dial(a, c, r):
    x, y, z = c
    rod(a, 'dgrey', (x - 0.11, y, z), (x + 0.11, y, z), r * 1.5, 10, caps=True)
    rod(a, 'white', (x, y + r + 0.16, z - 0.03), (x, y + r + 0.16, z + 0.03), 0.085, 12, caps=True)


def hung_tray(a, x0, x1, y, z, w=0.3):
    """Long cable tray below a deck: side rails, rungs and the cables as one bundle (much lighter than the tray of the detail kit)."""
    for s in (-1, 1):
        B2(a, 'galv', x0, x1, y - 0.03, y + 0.09, z + s * w - 0.012, z + s * w + 0.012)
    n = round((x1 - x0) / 0.6)
    for k in range(n + 1):
        x = x0 + 0.02 + (x1 - x0 - 0.04) * k / n
        B2(a, 'galv', x - 0.025, x + 0.025, y - 0.03, y - 0.01, z - w, z + w)
    for q, r in ((-0.17, 0.05), (-0.03, 0.035), (0.09, 0.045)):
        B2(a, 'black', x0, x1, y - 0.01, y - 0.01 + 2 * r, z + q - r, z + q + r, 0.012)


def vessel_h(a, x0, x1, y, z, r, col, base, seg=22, nozzles=(0.25, 0.5, 0.78), gauge=1, manway=1):
    """Horizontal vessel on two saddles, with nozzles, a level glass and a manway at the end x1 (manway=-1: at x0)."""
    L = x1 - x0
    a.smooth = 40
    lathe(a, col, (x0, y, z), (1, 0, 0), heads(r, L), seg)
    a.smooth = None
    for f in (0.2, 0.8):
        x = x0 + L * f
        prism(a, 'dgrey*', [(z - r * 0.9, base), (z + r * 0.9, base), (z + r * 0.86, y - r * 0.42), (z + r * 0.5, y - r * 0.84), (z - r * 0.5, y - r * 0.84), (z - r * 0.86, y - r * 0.42)], 'x', x - 0.14, x + 0.14)
        B2(a, 'dgrey', x - 0.3, x + 0.3, base, base + 0.05, z - r, z + r)
    n = max(2, round(L / 1.9))
    for k in range(1, n):
        x = x0 + r * 0.5 + (L - r) * k / n
        lathe(a, 'steel', (x - 0.03, y, z), (1, 0, 0), [(r + 0.001, 0), (r + 0.018, 0.01), (r + 0.018, 0.05), (r + 0.001, 0.06)], seg, caps=False)
    for f in nozzles:
        x = x0 + L * f
        rod(a, col, (x, y + r * 0.9, z), (x, y + r + 0.28, z), 0.11, 12)
        site.flange(a, (x, y + r + 0.3, z), (0, 1, 0), 0.11, 0.035, 'steel', 6)
    e, k = (x1 if manway > 0 else x0), manway
    rod(a, col, (e - k * (r * 0.5 - 0.38 * r), y, z), (e + k * 0.12, y, z), 0.3, 16)
    site.flange(a, (e + k * 0.14, y, z), (k, 0, 0), 0.24, 0.04, 'steel', 10, 16)
    if gauge:
        zz = z + gauge * (r + 0.16)
        x = x0 + L * 0.62
        for yy in (y - r * 0.45, y + r * 0.45):
            rod(a, 'steel', (x, yy, z + gauge * r * 0.8), (x, yy, zz), 0.025, 6)
        beam(a, 'dgrey', (x, y - r * 0.55, zz), (x, y + r * 0.55, zz), 0.09, 0.07)
        beam(a, 'Site_Window', (x, y - r * 0.42, zz + gauge * 0.03), (x, y + r * 0.42, zz + gauge * 0.03), 0.045, 0.03)


def vessel_v(a, x, z, y, h, r, col, seg=20, deck=None, ladder=1):
    """Upright vessel on a skirt; deck: height of a ring platform above y, reached by a ladder."""
    a.smooth = 40
    lathe(a, col, (x, y + 0.55, z), (0, 1, 0), heads(r, h - 0.55), seg)
    a.smooth = None
    lathe(a, 'dgrey', (x, y, z), (0, 1, 0), [(r * 1.12, 0), (r * 1.12, 0.06), (r * 0.98, 0.07), (r * 0.98, 0.95)], seg, caps=False)
    for k in range(1, max(2, round(h / 2.2))):
        yy = y + 0.9 + (h - 1.4) * k / max(2, round(h / 2.2))
        lathe(a, 'steel', (x, yy, z), (0, 1, 0), [(r + 0.001, 0), (r + 0.018, 0.01), (r + 0.018, 0.05), (r + 0.001, 0.06)], seg, caps=False)
    rod(a, col, (x, y + h - 0.05, z), (x, y + h + 0.22, z), 0.12, 12)
    site.flange(a, (x, y + h + 0.24, z), (0, 1, 0), 0.12, 0.035, 'steel', 6)
    if deck:
        n, R, yy = 12, r + 0.95, y + deck
        pts = [(x + R * math.cos(2 * PI * (k + 0.5) / n), z + R * math.sin(2 * PI * (k + 0.5) / n)) for k in range(n)]
        plate(a, 'Grating', pts, [[(x + r * math.cos(2 * PI * k / n), z + r * math.sin(2 * PI * k / n)) for k in range(n)]], yy, 4.0)
        plate(a, 'dgrey', pts, [], yy - 0.05, 6.0, up=False)
        gap = 2 if ladder > 0 else 8
        for k in range(n):
            if k != gap:
                p, q = pts[k], pts[(k + 1) % n]
                rail(a, (p[0], yy, p[1]), (q[0], yy, q[1]))
        p, q = pts[gap], pts[(gap + 1) % n]
        m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        out = Vector((m[0] - x, 0, m[1] - z)).normalized()
        site.ladder(a, (m[0] + out.x * 0.1, y, m[1] + out.z * 0.1), (m[0] + out.x * 0.1, yy + 1.0, m[1] + out.z * 0.1), tuple(out), landing=yy)


def esd(x, y, z, yaw=0.0, s=1.0):
    put('valve_esd', x, y, z, yaw, s=s)


def ceiling_lamp(a, x, y, z, kind):
    B2(a, 'lgrey', x - 0.7, x + 0.7, y - 0.1, y, z - 0.1, z + 0.1)
    B2(a, 'Lamp', x - 0.64, x + 0.64, y - 0.13, y - 0.1, z - 0.07, z + 0.07)
    LAYOUT[kind].append([x, round(y - 0.2, 3), z])


def wall_with(a, mat, axis, at, lo, hi, y0, y1, holes=(), t=0.07):
    """Wall along 'axis' at the other coordinate 'at'; holes [(from, to, low, high)] are left open."""
    def part(u0, u1, v0, v1):
        if u1 - u0 > 1e-3 and v1 - v0 > 1e-3:
            if axis == 'x':
                B2(a, mat, u0, u1, v0, v1, at - t, at + t)
            else:
                B2(a, mat, at - t, at + t, v0, v1, u0, u1)
    u = lo
    for h0, h1, v0, v1 in sorted(holes):
        part(u, h0, y0, y1)
        part(h0, h1, y0, v0)
        part(h0, h1, v1, y1)
        u = h1
    part(u, hi, y0, y1)


# ================================================================== substructure
def build_jacket(a):
    a.node = 'jacket'
    for x in LEGX:
        for s in (-1, 1):
            rod(a, 'jacket*', tuple(leg(x, s, TOP)), tuple(leg(x, s, SEABED - 3)), 0.72, 18)
            for y in LEVELS:
                rod(a, 'jacket*', tuple(leg(x, s, y + 0.9)), tuple(leg(x, s, y - 0.9)), 0.84, 18)
            rod(a, 'jacket*', tuple(leg(x, s, SEABED)), tuple(leg(x, s, SEABED - 8)), 0.55, 10, node='piles')  # the pile inside the leg
    for k, y in enumerate(LEVELS):
        P = {(x, s): leg(x, s, y) for x in LEGX for s in (-1, 1)}
        for s in (-1, 1):
            for p, q in zip(LEGX, LEGX[1:]):
                rod(a, 'jacket*', tuple(P[p, s]), tuple(P[q, s]), 0.36, 12)
        for x in LEGX:
            rod(a, 'jacket*', tuple(P[x, -1]), tuple(P[x, 1]), 0.36, 12)
        for i, (p, q) in enumerate(zip(LEGX, LEGX[1:])):
            if i != 0 or k == 3:  # the first bay is kept free for the wells
                s = 1 if (i + k) % 2 else -1
                rod(a, 'jacket*', tuple(P[p, -s]), tuple(P[q, s]), 0.25, 10)
        # guide frame of the conductors
        for z in (-3.0, 3.0):
            beam(a, 'jacket*', (P[-18.0, 1].x + 0.3, y, z), (P[-6.0, 1].x - 0.3, y, z), 0.3, 0.4)
        for x in (-16.5, -13.5, -10.5, -7.6):
            beam(a, 'jacket*', (x, y, -3.0), (x, y, 3.0), 0.2, 0.3)
        for x, z in WELLS:
            rod(a, 'jacket*', (x, y - 0.5, z), (x, y + 0.5, z), 0.56, 12)
            beam(a, 'jacket*', (x, y, z + 0.5 * np.sign(z)), (x, y, 3.0 * np.sign(z)), 0.18, 0.25)
    for k, (y1, y0) in enumerate(zip(LEVELS, LEVELS[1:])):
        for s in (-1, 1):
            for i, (p, q) in enumerate(zip(LEGX, LEGX[1:])):
                if i != 1:
                    if (i // 2 + k) % 2:
                        p, q = q, p
                    rod(a, 'jacket*', tuple(leg(p, s, y1)), tuple(leg(q, s, y0)), 0.34, 12)
                else:
                    rod(a, 'jacket*', tuple(leg(p, s, y1)), tuple(leg(q, s, y0)), 0.3, 12)
                    rod(a, 'jacket*', tuple(leg(q, s, y1)), tuple(leg(p, s, y0)), 0.3, 12)
        for x in LEGX:
            if abs(x) > 10:
                rod(a, 'jacket*', tuple(leg(x, -1, y1)), tuple(leg(x, 1, y0)), 0.32, 12)
                rod(a, 'jacket*', tuple(leg(x, 1, y1)), tuple(leg(x, -1, y0)), 0.32, 12)
            else:
                s = 1 if k % 2 else -1
                rod(a, 'jacket*', tuple(leg(x, -s, y1)), tuple(leg(x, s, y0)), 0.3, 12)
    # skirt piles in sleeves at the corners, mats on the seabed
    for x in (LEGX[0], LEGX[-1]):
        for s in (-1, 1):
            for dx, dz in ((2.2, 0.3), (0.3, 2.2)):
                c = leg(x, s, SEABED)
                px, pz = c.x + math.copysign(dx, x), c.z + s * dz
                rod(a, 'jacket*', (px, SEABED - 0.6, pz), (px, SEABED + 12, pz), 0.78, 14, node='piles')
                rod(a, 'dgrey*', (px, SEABED - 8, pz), (px, SEABED + 13.2, pz), 0.6, 14, node='piles', caps=True)
                for y in (SEABED + 2.4, SEABED + 10.5):
                    l = leg(x, s, y)
                    beam(a, 'jacket*', (px, y, pz), tuple(l), 0.24, 1.5, node='piles')
            c = leg(x, s, SEABED)
            B2(a, 'jacket*', c.x - 3.2, c.x + 3.2, SEABED - 0.2, SEABED + 0.35, c.z - 3.2, c.z + 3.2, node='piles')
    # conductors, risers, sea water caissons
    a.node = 'pipes_sea'
    for x, z in WELLS:
        rod(a, 'dgrey*', (x, D1 - 0.2, z), (x, SEABED - 8, z), 0.34, 14)
    for col, r, dz, top in (('oilp*', 0.2, 0.0, (-16.4, 1.3, -12.0)), ('gasp*', 0.17, 0.75, (-15.4, 6.0, -11.0))):
        way = [top, (top[0], -4.0, top[2])]
        for y in (-10.0, -17.0, -33.0, -50.0, -65.0):
            p = leg(-18.0, -1, y)
            way.append((p.x + 1.5, y, p.z + 0.4 + dz))
        p = leg(-18.0, -1, SEABED)
        way += [(p.x + 1.5, SEABED + 1.1, p.z + 0.4 + dz), (p.x - 8.0, SEABED + 0.5, p.z + dz * 1.6), (p.x - 40.0, SEABED + 0.35, p.z - 6 + dz * 3)]
        tube(a, col, way, r, 12, 1.4, n=4)
        for y in LEVELS[:-1]:
            q = leg(-18.0, -1, y)
            beam(a, 'jacket*', tuple(q), (q.x + 1.5, y, q.z + 0.4 + dz), 0.2, 0.4)
            rod(a, 'jacket*', (q.x + 1.5, y - 0.3, q.z + 0.4 + dz), (q.x + 1.5, y + 0.3, q.z + 0.4 + dz), r + 0.09, 12)
    for x, z, low in ((11.0, 6.2, -38.0), (13.0, 6.2, -31.0)):
        rod(a, 'jacket*', (x, D1 - 0.4, z), (x, low, z), 0.42, 14, caps=True)
        for y in (-17.0,):
            beam(a, 'jacket*', (x, y, z), tuple(leg(x, 1, y) * 1.0)[:1] + (y, leg(x, 1, y).z), 0.2, 0.3)
    # anodes against corrosion
    for k, (y1, y0) in enumerate(zip(LEVELS, LEVELS[1:])):
        for x in LEGX:
            for s in (-1, 1):
                for f in (0.3, 0.7):
                    p = leg(x, s, y1 + (y0 - y1) * f)
                    put('anode', p.x, p.y, p.z + s * 0.86, 0.0, PI / 2)
    for y in LEVELS[1:]:
        for s in (-1, 1):
            for x in (-12, -9, 9, 12):
                p = leg(x, s, y)
                put('anode', p.x, y + 0.5, p.z)


def build_landing(a):
    """Boat landing at the water and the stair up to the lower deck."""
    a.node = 'landing'
    B2(a, 'Grating', -6.5, 7.0, BOAT - 0.08, BOAT, -15.4, -12.4)
    B2(a, 'Grating', 7.0, 8.5, BOAT - 0.08, BOAT, -15.0, -12.4)
    for z in (-15.3, -13.9, -12.5):
        beam(a, 'jacket*', (-6.6, BOAT - 0.26, z), (8.5, BOAT - 0.26, z), 0.26, 0.34)
    for x in (-6.4, -2.0, 2.4, 6.8):
        beam(a, 'jacket*', (x, BOAT - 0.3, -15.4), (x, BOAT - 0.3, -10.0), 0.26, 0.34)
    for x, l in ((-6.4, -6.0), (6.8, 6.0)):  # stays down to the legs
        beam(a, 'jacket*', (x, BOAT - 0.4, -15.0), tuple(leg(l, -1, -24.0)), 0.3)
    for x in np.arange(-6.2, 6.3, 1.55):  # fenders
        rod(a, 'jacket*', (x, SEA - 1.6, -15.75), (x, BOAT + 0.5, -15.75), 0.2, 10, caps=True)
        beam(a, 'rubber', (x, SEA - 1.2, -15.98), (x, BOAT + 0.3, -15.98), 0.16, 0.14, up=(0, 0, 1))
    for y in (SEA - 1.0, BOAT - 0.5):
        rod(a, 'jacket*', (-6.6, y, -15.6), (6.6, y, -15.6), 0.18, 10, caps=True)
    rail_x(a, -6.45, 8.45, BOAT, -12.45)
    rail_z(a, -15.35, -12.45, BOAT, -6.45)
    rail_z(a, -15.35, -12.45, BOAT, 8.45, [(-15.4, -14.9)])
    for x in (-3.1, 3.1):  # swing ropes for stepping over
        beam(a, 'jacket*', (x, -8.5, -9.6), (x, -8.5, -16.4), 0.2)
        rod(a, 'fabric', (x, -8.5, -16.2), (x, BOAT + 0.4, -16.2), 0.022, 5)
        sphere(a, 'fabric', (x, BOAT + 1.6, -16.2), 0.07, 8)
    stairs(a, 8.5, 13.1, -15.0, -1, [BOAT, BOAT * 0.75, BOAT * 0.5, BOAT * 0.25, D1], (0, 4))
    for x in (7.0, 14.6):
        for y in (BOAT * 0.75, BOAT * 0.5, BOAT * 0.25):
            beam(a, 'frame*', (x, y - 0.1, -15.0), (x, y + 3.4, -9.4 if x < 10 else -11.0), 0.16)
        beam(a, 'frame*', (x, D1 - 0.5, -15.0), (x, D1 - 0.5, -9.0), 0.2, 0.3)


# ================================================================== decks
GAP_A, GAP_B, GAP_C = (-25.0, -23.5), (13.2, 14.7), (7.0, 8.5)  # where the stairs meet the decks


def girders(a, y, x0=X0, x1=X1, h=0.8):
    lo, hi = y - 0.12 - h, y - 0.12
    for z in (-ZE + 0.2, -LEGZ, 0.0, LEGZ, ZE - 0.2):
        for yy in (lo + 0.05, hi - 0.05):
            B2(a, 'frame*', x0, x1, yy - 0.05, yy + 0.05, z - 0.2, z + 0.2)
        B2(a, 'frame*', x0, x1, lo + 0.1, hi - 0.1, z - 0.05, z + 0.05)
    for x in (X0 + 0.2, -22.5, -18.0, -12.0, -6.0, 0.0, 6.0, 12.0, 18.0, 22.5, X1 - 0.2):
        if x0 <= x <= x1:
            B2(a, 'frame*', x - 0.16, x + 0.16, lo + 0.18, lo + 0.26, -ZE, ZE)
            B2(a, 'frame*', x - 0.04, x + 0.04, lo + 0.26, hi, -ZE, ZE)


def build_decks(a):
    a.node = 'decks'
    full = rect(X0, X1, -ZE, ZE)
    plate(a, 'Floor_Plate', rect(X0, WALLX, -ZE, ZE), [], D1)
    plate(a, 'deckg*', rect(WALLX, X1, -ZE, ZE), [], D1)
    plate(a, 'Grating', rect(X0, WALLX, -ZE, ZE), [], D2)
    plate(a, 'deckg*', rect(WALLX, X1, -ZE, ZE), [], D2)
    upper = [(X0, -ZE), (X1, -ZE), (X1, -QZ), (QX, -QZ), (QX, QZ), (X1, QZ), (X1, ZE), (X0, ZE)]
    plate(a, 'deckg*', upper, [], D3)
    for y, poly in ((D1, full), (D2, full), (D3, upper)):
        plate(a, 'frame*', poly, [], y - 0.12, 4.0, up=False)
        wall(a, 'yellow*', poly, [y - 0.12, y])
        girders(a, y, x1=X1 if y < D3 else QX)
    # columns: from the jacket through all decks
    for x in LEGX:
        for s in (-1, 1):
            z = s * LEGZ
            cyl(a, 'jacket*', (x, TOP + 0.6, z), 0.72, 1.2, seg=18, r2=0.55)
            rod(a, 'jacket*' if x else 'frame*', (x, TOP + 1.1, z), (x, D1 - 0.9, z), 0.55, 18)
            top = D3 - 0.9 if x < QX else D2 - 0.9
            for y0, y1 in ((D1, D2 - 0.9), (D2, D3 - 0.9)):
                if y1 <= top:
                    rod(a, 'frame*', (x, y0, z), (x, y1, z), 0.5, 18)
                    cyl(a, 'yellow*', (x, y0 + 0.55, z), 0.515, 1.1, seg=18, caps=False)
            # knees below the lower deck
            for dx in (-5.6, 5.6):
                rod(a, 'jacket*', (x, TOP + 3.0, z), (x + dx, D1 - 0.9, z), 0.26, 10)
            rod(a, 'jacket*', (x, TOP + 5.0, z), (x, D1 - 0.9, s * (ZE - 0.3)), 0.24, 10)
            rod(a, 'jacket*', (x, TOP + 4.0, z), (x, D1 - 0.9, 0.3 * s), 0.24, 10)
    for y0, y1 in ((D1, D2 - 0.9), (D2, D3 - 0.9)):  # edge posts and braces
        for x in (X0 + 0.25, -12.0, 0.0, 12.0, X1 - 0.25):
            for z in (-ZE + 0.25, ZE - 0.25):
                B2(a, 'frame*', x - 0.14, x + 0.14, y0, y1, z - 0.14, z + 0.14)
        for x in ((X0 + 0.25,) if y0 == D2 else (X0 + 0.25, X1 - 0.25)):
            for z in (-5.0, 5.0):
                B2(a, 'frame*', x - 0.14, x + 0.14, y0, y1, z - 0.14, z + 0.14)
        for p, q in ((-18.0, -6.0),) + (((6.0, 18.0),) if y0 == D1 else ()):
            for s in ((1,) if p > 0 else (-1, 1)):  # on the other side of this bay stands the switch room
                m = (p + q) / 2
                for e in (p, q):
                    rod(a, 'frame*', (e, y0 + 0.4, s * LEGZ), (m, y1, s * LEGZ), 0.17, 10)
    # rails; the stairs and the flare boom interrupt them
    E = ZE - 0.08
    rail_x(a, X0 + 0.08, X1 - 0.08, D1, -E, [GAP_A, GAP_C])
    rail_x(a, X0 + 0.08, X1 - 0.08, D1, E, [GAP_B])
    rail_x(a, X0 + 0.08, X1 - 0.08, D2, -E, [GAP_A])
    rail_x(a, X0 + 0.08, X1 - 0.08, D2, E, [GAP_B])
    rail_x(a, X0 + 0.08, X1 - 0.08, D3, -E, [GAP_A])
    rail_x(a, X0 + 0.08, X1 - 0.08, D3, E, [GAP_B])
    for y in (D1, D2, D3):
        rail_z(a, -E, E, y, X0 + 0.08, [(-1.3, 1.3)] if y == D3 else [])
    rail_z(a, -E, E, D1, X1 - 0.08, [BRIDGE])
    # the piece of rail where the bridge to the wellhead platform arrives (1h.3); the program opens it when the bridge is there
    rail(a, (X1 - 0.08, D1, BRIDGE[0]), (X1 - 0.08, D1, BRIDGE[1]), posts=False, node='bridge_gate')
    for y in (D2, D3):
        for s in (-1, 1):
            rail_z(a, min(s * QZ, s * E), max(s * QZ, s * E), y, X1 - 0.08)
    for s in (-1, 1):
        rail(a, (X0 + 0.1, D3, s * 1.3), (X0 + 1.5, D3, s * 1.3))
    rail(a, (X0 + 1.5, D3, -1.3), (X0 + 1.5, D3, 1.3))
    # fire wall with openings for the lanes
    for y in (D1, D2):
        wall_with(a, 'cream', 'z', WALLX, -ZE + 1.7, ZE - 1.7, y, y + 6.05, [(-1.1, 1.1, y, y + 2.4), (6.9 if y else 10.0, 8.4 if y else 11.4, y, y + 2.4)])
        for z in np.arange(-ZE + 1.7, ZE - 1.6, 3.4):
            for s in (-1, 1):
                if not -1.3 < z < 1.3:
                    B2(a, 'dgrey*', WALLX + s * 0.07 - 0.05, WALLX + s * 0.07 + 0.05, y + 2.4, y + 6.05, z - 0.08, z + 0.08)
    # painted lanes
    for y, xs in ((D1, (X0 + 1.6, X1 - 1.6)), (D3, (X0 + 1.9, QX - 0.8))):
        for z in (-13.55, 13.55):
            line(a, 'yellow', (xs[0], y, z), (xs[1], y, z), 0.12, (0, 1, 0), 0.012)
    for z in (-1.15, 1.15):
        line(a, 'yellow', (WALLX + 0.4, D1, z), (X1 - 2.0, D1, z), 0.12, (0, 1, 0), 0.012)
    # stairs between the decks
    stairs(a, -23.5, -19.1, -ZE, -1, [D1, 3.5, D2, 10.5, D3], (0, 2, 4))
    stairs(a, 13.2, 8.8, ZE, 1, [D1, 3.5, D2, 10.5, D3], (0, 2, 4))
    # lamps under the decks
    for y, kind in ((D2, 'lowLamps'), (D3, 'highLamps')):
        for x in (-24.0, -16.0, -8.5, 0.5, 6.6 if y == D2 else 5.2, 19.6, 24.8):
            for z in (-13.0, -3.4, 5.0, 12.4):
                if x > 14 and y == D3:
                    continue
                if x > 6 and y == D2 and z < -4:  # the switch room has its own
                    continue
                ceiling_lamp(a, x, y - 0.94, z, kind)
    for z in (-13.9, 13.9):  # trays below the decks
        hung_tray(a, -26.0, 26.0, D2 - 1.35, z)
        hung_tray(a, -26.0, 13.0, D3 - 1.35, z)


# ================================================================== lower deck
def build_wells(a):
    a.node = 'wells'
    for x, z in WELLS:
        put('xmas_tree', x, D1, z, 0.0 if z > 0 else PI)
    for z in (-2.95, 2.95):  # border of the well bay
        line(a, 'yellow', (-17.0, D1, z), (-7.0, D1, z), 0.14, (0, 1, 0), 0.012)
    for x in (-17.0, -7.0):
        line(a, 'yellow', (x, D1, -2.95), (x, D1, 2.95), 0.14, (0, 1, 0), 0.012)
    # flow lines to the manifold: every well can go to either header
    k = 0
    for i, x in enumerate((-15.0, -12.0, -9.0)):
        for s in (1, -1):
            lane = s * (3.35 + 0.42 * i)
            zb = s * (0.9 + 1.35 * i)
            tube(a, 'oilp*', [(x, 1.5, s * 2.95), (x, 1.5, lane), (x, 0.42, lane), (-5.6, 0.42, lane), (-5.6, 1.3, lane), (-5.6, 1.3, zb), (-5.0, 1.3, zb), (-1.9, 1.3, zb)] if abs(lane - zb) > 0.3
                 else [(x, 1.5, s * 2.95), (x, 1.5, lane), (x, 0.42, lane), (-5.6, 0.42, lane), (-5.6, 1.3, lane), (-1.9, 1.3, zb)], 0.085, 10, 0.26)
            esd(-4.4, 1.3, zb, 0.0, 0.62)
            esd(-2.6, 1.3, zb, 0.0, 0.55)
            for xs in np.arange(x + 1.2, -6.0, 2.6):
                B2(a, 'dgrey', xs - 0.05, xs + 0.05, D1, 0.35, lane - 0.12, lane + 0.12)
            k += 1
    tube(a, 'oilp*', [(-3.4, 1.3, -4.3), (-3.4, 1.3, 5.2), (-3.4, 11.6, 5.2)], 0.18, 14, 0.5)
    tube(a, 'oilp*', [(-1.9, 1.3, -4.3), (-1.9, 1.3, 5.9), (-1.9, 4.6, 5.9), (-1.9, 4.6, 7.0), (-17.4, 4.6, 7.0), (-17.4, 1.7, 7.0), (-18.1, 1.7, 7.0)], 0.13, 12, 0.45)
    for x, r in ((-3.4, 0.18), (-1.9, 0.13)):
        site.flange(a, (x, 1.3, -4.34), (0, 0, 1), r, 0.05, 'steel', 8)
    for z in (-4.0, 0.0, 4.0):
        B2(a, 'yellow*', -5.3, -1.4, 0.0, 0.16, z - 0.1, z + 0.1)
        for x in (-3.4, -1.9):
            B2(a, 'dgrey*', x - 0.07, x + 0.07, 0.16, 1.12, z - 0.07, z + 0.07)
    for x in (-5.3, -1.4):
        B2(a, 'yellow*', x - 0.1, x + 0.1, 0.0, 0.16, -4.1, 4.1)
    # control panel of the wells
    B2(a, 'lgrey*', -20.6, -19.8, 0.12, 2.15, -2.0, 2.0, 0.02)
    B2(a, 'dgrey', -20.55, -19.85, 0.0, 0.12, -1.95, 1.95)
    for k in range(6):
        z = -1.65 + 0.66 * k
        B2(a, 'dark', -19.8, -19.78, 1.15, 1.95, z - 0.27, z + 0.27)
        for j in range(2):
            rod(a, 'white', (-19.79, 1.72, z - 0.13 + 0.26 * j), (-19.76, 1.72, z - 0.13 + 0.26 * j), 0.075, 10, caps=True)
        B2(a, ('red', 'green')[k % 2], -19.79, -19.75, 1.28, 1.36, z - 0.05, z + 0.05)
        rod(a, 'steel', (-20.2, 2.15, z), (-20.2, 5.7, z), 0.018, 5)
    a.node = 'lower'
    # test separator, treatment of the produced water, closed drain
    far_separator(a)
    tube(a, 'gasp*', [(-23.4, 6.9, 4.2), (-23.4, 11.2, 4.2)], 0.08, 10)
    for j, (y, z) in enumerate(((1.0, 6.4), (1.0, 7.5), (1.9, 6.95))):
        vessel_h(a, -14.6, -10.6, y, z, 0.3, 'green', D1, 14, (), 0)
        tube(a, 'green*', [(-15.3, y, z), (-14.6, y, z)], 0.07, 8)
        tube(a, 'green*', [(-10.6, y, z), (-10.0, y, z)], 0.07, 8)
    for x in (-15.3, -10.0):
        tube(a, 'green*', [(x, 0.55, 7.5), (x, 1.0, 7.5), (x, 1.9, 6.95), (x, 1.0, 6.4)], 0.09, 8, 0.12)
    tube(a, 'green*', [(-15.3, 0.55, 7.5), (-15.3, 0.14, 7.9), (-15.3, 0.14, 12.3), (-25.6, 0.14, 12.3), (-25.6, -3.0, 12.3)], 0.1, 10, 0.3)
    vessel_h(a, -25.0, -21.0, 1.05, -5.6, 0.6, 'dgrey', D1, 16, (0.4,), 0)
    # flotation tank of the water treatment, with a walkway on its roof
    B2(a, 'grey*', -25.0, -19.3, 0.2, 2.7, 8.9, 11.5, 0.03)
    for x in np.arange(-24.6, -19.4, 0.92):
        B2(a, 'dgrey*', x - 0.05, x + 0.05, 0.2, 2.62, 11.5, 11.58)
        B2(a, 'dgrey*', x - 0.05, x + 0.05, 0.2, 2.62, 8.82, 8.9)
    for x in (-24.4, -22.2, -20.0):
        B2(a, 'dgrey', x - 0.12, x + 0.12, 0.0, 0.2, 8.9, 11.5)
        cyl(a, 'grey', (x + 0.2, 2.76, 10.2), 0.35, 0.14, seg=16)
    tube(a, 'green*', [(-22.2, 1.0, 7.8), (-22.2, 1.0, 8.9)], 0.09, 10)
    # sea water: lift pumps, filters, header to the coolers and the fire water
    for x in (-5.0, -2.2):
        put('sea_pump', x, D1, 11.6)
        tube(a, 'teal*', [(x, 1.05, 11.1), (x, 1.05, 10.3), (x, 4.95, 10.3)], 0.13, 12, 0.35)
        rig.place('valve_butterfly', (x, 2.5, 10.3), (0, 1, 0), (0, 0, -1), r=0.15)
    tube(a, 'teal*', [(-5.6, 4.95, 10.3), (3.6, 4.95, 10.3)], 0.17, 14)
    for x in (0.4, 2.3):
        vessel_v(a, x, 12.0, D1, 2.7, 0.55, 'teal', 18)
        tube(a, 'teal*', [(x, 2.95, 12.0), (x, 3.7, 12.0), (x, 3.7, 10.3), (x, 4.95, 10.3)], 0.1, 10, 0.3)
    tube(a, 'teal*', [(3.6, 4.95, 10.3), (4.5, 4.95, 10.3), (11.0, 4.95, 10.3), (11.0, 4.95, 7.2), (11.0, 0.05, 7.2)], 0.15, 12, 0.4)
    # pipes below the main deck
    for z, col, r in ((3.75, 'gasp*', 0.09), (4.15, 'oilp*', 0.12), (4.6, 'lblue', 0.06), (4.95, 'green*', 0.1)):
        tube(a, col, [(-25.6, 6.4, z), (-25.6, 5.0 + r, z), (3.95, 5.0 + r, z)], r, 10, 0.3)
    for x in np.arange(-24.2, 3.4, 4.6):
        B2(a, 'frame*', x - 0.07, x + 0.07, 4.86, 5.0, 3.5, 5.2)
        for z in (3.55, 5.15):
            B2(a, 'frame*', x - 0.04, x + 0.04, 5.0, 6.08, z - 0.04, z + 0.04)
    # export pumps with their headers
    far_export(a)
    tube(a, 'oilp*', [(-2.95, 0.75, -5.4), (-2.95, 0.75, -12.4)], 0.19, 14)
    tube(a, 'oilp*', [(-2.95, 0.75, -5.4), (-2.95, 0.75, -5.0), (-5.0, 0.75, -5.0), (-5.0, 5.5, -5.0), (-13.2, 5.5, -5.0), (-13.2, 5.5, -1.2), (-13.2, 7.95, -1.2), (-14.3, 7.95, -1.2)], 0.15, 12, 0.45)
    tube(a, 'oilp*', [(-3.6, 2.35, -5.9), (-3.6, 2.35, -12.6), (-5.4, 1.0, -12.9)], 0.16, 14, 0.5)
    # metering: two lines between two headers (far_export)
    for x in (-14.2, -5.4):
        tube(a, 'oilp*', [(x, 1.0, -13.2), (x, 1.0, -10.8)], 0.17, 14)
        for z in (-13.22, -10.78):
            site.flange(a, (x, 1.0, z), (0, 0, 1), 0.17, 0.04, 'steel', 8)
    # pig launcher of the export line
    lathe(a, 'oilp', (-25.2, 1.3, -12.0), (1, 0, 0), [(0.3, 0.0), (0.4, 0.05), (0.4, 0.2), (0.31, 0.22), (0.31, 3.2), (0.2, 3.9), (0.2, 8.8)], 18)
    rod(a, 'steel', (-25.35, 1.3, -12.0), (-25.2, 1.3, -12.0), 0.36, 18, caps=True)
    site.handwheel(a, (-25.5, 1.3, -12.0), (1, 0, 0), 0.24)
    for x in (-24.4, -22.6, -19.6):
        B2(a, 'dgrey*', x - 0.08, x + 0.08, D1, 1.06, -12.3, -11.7)
    esd(-19.0, 1.3, -12.0, 0.0, 1.05)
    tube(a, 'oilp*', [(-14.2, 1.0, -12.0), (-15.0, 1.0, -12.0), (-15.0, 2.0, -12.0), (-17.6, 2.0, -12.0), (-17.6, 1.3, -12.0)], 0.13, 12, 0.35)


def far_safety(a):
    """Fire pump, and the water over the export pumps with its valve and the detectors, from afar; build_equipment_h.py has the same in detail and gives the places."""
    a.node = 'far_fire_pump'
    B2(a, 'dred*', 7.6, 12.6, 0.0, 0.22, 3.6, 5.4)
    B2(a, 'grey', 7.98, 9.02, 0.22, 0.47, 4.22, 4.78)
    cyl(a, 'red', (8.5, 0.85, 4.5), 0.38, 0.56, axis='x', seg=18)
    rod(a, 'red', (8.0, 0.8, 4.5), (8.0, 0.8, 5.0), 0.16, 12, caps=True)
    rod(a, 'red', (8.5, 1.1, 4.5), (8.5, 1.28, 4.5), 0.17, 12, caps=True)
    cyl(a, 'yellow', (9.36, 0.85, 4.5), 0.2, 0.6, axis='x', seg=14)
    B2(a, 'red*', 9.8, 11.98, 0.6, 1.24, 4.2, 4.8, 0.05)
    B2(a, 'dgrey', 10.02, 11.92, 0.34, 0.6, 4.28, 4.72)
    B2(a, 'dgrey', 10.05, 11.9, 1.24, 1.46, 4.36, 4.64, 0.03)
    B2(a, 'dgrey', 10.2, 11.7, 0.25, 0.99, 4.92, 5.28, 0.03)
    rod(a, 'dgrey', (12.36, 0.4, 4.5), (12.36, 1.16, 4.5), 0.14, 14, caps=True)
    rod(a, 'yellow', (12.0, 1.32, 4.3), (12.0, 1.32, 4.03), 0.14, 14, caps=True)
    a.node = 'far_deluge'
    tube(a, 'red*', [(3.1, 5.5, 2.4), (3.1, 1.0, 2.4), (2.0, 1.0, 2.4), (2.0, 5.35, 2.4), (2.0, 5.35, -11.95)], 0.075, 10, 0.16)
    rod(a, 'red', (2.4, 1.0, 2.4), (2.7, 1.0, 2.4), 0.15, 12, caps=True)
    rod(a, 'dgrey', (2.55, 1.14, 2.4), (2.55, 1.38, 2.4), 0.12, 12, caps=True)
    rod(a, 'yellow', (2.55, 1.0, 2.17), (2.55, 1.32, 2.17), 0.016, 6)
    for x in (2.94, 2.13):
        rod(a, 'dgrey', (x, 0.0, 2.4), (x, 0.92, 2.4), 0.03, 6)
    for z in (-6.2, -8.9, -11.6):
        rod(a, 'red', (2.0, 5.2, z), (-2.45, 5.2, z), 0.04, 8)
        rod(a, 'dgrey', (1.7, 0.18, z + 0.42), (1.7, 1.46, z + 0.42), 0.02, 6)
        B2(a, 'dgrey', 1.63, 1.77, 1.4, 1.6, z + 0.36, z + 0.48)
    for z in (-4.8, -8.2, -11.6):
        rod(a, 'red', (3.75, 3.46, z), (3.62, 3.38, z), 0.06, 10, caps=True)
        rod(a, 'dgrey', (3.93, 3.58, z), (3.72, 3.52, z), 0.018, 6)
    B2(a, 'dgrey', 3.85, 3.93, 2.78, 3.12, -3.27, -2.93)
    lathe(a, 'red', (3.84, 2.86, -3.1), (-1, 0, 0), [(0.05, 0.0), (0.06, 0.1), (0.14, 0.23)], 12, caps=False)
    rod(a, 'red', (3.8, 3.06, -3.1), (3.8, 3.18, -3.1), 0.042, 8, caps=True)
    a.node = 'lower'


BOARD_Y = 3.6  # floor beside the door of a lifeboat; build_equipment_i.py counts on it


def boarding(a, s):
    """Steep stair and small platform from which people get into a lifeboat (1h.7f2); open towards the door of the boat."""
    y, zo, w = BOARD_Y, s * 15.2, 0.95
    if s > 0:  # beside the place where the crew gathers
        x0, x1, zi, door = 21.0, 24.45, 14.2, (22.3, 23.2)
        flight(a, (23.95, D1, 11.2), (23.95, y, zi), w)
        rail(a, (x0, y, zi), (23.95 - w / 2, y, zi))
        rail(a, (x0, y, zi), (x0, y, zo))
    else:
        x0, x1, zi, door = 21.6, 24.4, -13.25, (22.0, 23.0)
        flight(a, (18.6, D1, -13.74), (x0, y, -13.74), w)
        rail(a, (x0, y, zi), (x1, y, zi))
        rail(a, (x0, y, -13.74 - w / 2), (x0, y, zo))
    B2(a, 'Grating', x0, x1, y - 0.05, y, min(zi, zo), max(zi, zo))
    rail(a, (x1, y, zi), (x1, y, zo))
    rail(a, (x0, y, zo), (door[0], y, zo))
    rail(a, (door[1], y, zo), (x1, y, zo))
    for z in (zi, zo):
        beam(a, 'frame*', (x0, y - 0.13, z), (x1, y - 0.13, z), 0.10, 0.16)
    for x in (x0 + 0.05, x1 - 0.05):
        beam(a, 'frame*', (x, y - 0.13, zi), (x, y - 0.13, zo), 0.10, 0.16)
        beam(a, 'frame*', (x, D1, s * 14.74), (x, y - 0.21, s * 14.74), 0.10)
        beam(a, 'frame*', (x, 2.5, s * 14.74), (x, y - 0.21, s * 15.14), 0.07)


def build_utility(a):
    a.node = 'rooms'
    # switch room; its open door is a part of its own ('leaf'), which gives way to the one that moves (src/scene/doorways.js, 1h.5)
    x0, x1, z0, z1, h = 7.0, 17.2, -13.4, -4.6, 3.5
    door = (8.0, 9.2, D1, D1 + 2.2)
    for ax, at, lo, hi, holes in (('x', z1, x0, x1, [door]), ('x', z0, x0, x1, []), ('z', x0, z0, z1, []), ('z', x1, z0, z1, [])):
        wall_with(a, 'white', ax, at, lo, hi, D1, D1 + h, holes)
    B2(a, 'lgrey*', x0 - 0.15, x1 + 0.15, h, h + 0.1, z0 - 0.15, z1 + 0.15)
    a.node = 'leaf'
    B2(a, 'blue*', 9.25, 10.4, D1 + 0.05, D1 + 2.15, z1 + 0.09, z1 + 0.14)
    a.node = 'rooms'
    B2(a, 'dgrey', x0 + 0.08, x1 - 0.08, D1 + 0.01, D1 + 0.03, z0 + 0.08, z1 - 0.08)
    for z, face in ((-12.9, 1), (-9.35, -1), (-8.5, 1)):
        n = 9
        for k in range(n):
            x = 8.2 + 0.92 * k
            B2(a, 'lgrey', x, x + 0.9, D1 + 0.12, D1 + 2.2, z - 0.4, z + 0.4)
            zz = z + face * 0.4
            B2(a, 'grey', x + 0.05, x + 0.85, D1 + 0.2, D1 + 2.12, min(zz, zz + face * 0.02), max(zz, zz + face * 0.02))
            B2(a, 'dark', x + 0.2, x + 0.7, D1 + 1.55, D1 + 1.85, min(zz, zz + face * 0.035), max(zz, zz + face * 0.035))
            for j, col in enumerate(('green', 'red', 'amber')):
                if (k + j) % 3 != 2:
                    B2(a, col, x + 0.24 + 0.16 * j, x + 0.3 + 0.16 * j, D1 + 1.4, D1 + 1.46, min(zz, zz + face * 0.04), max(zz, zz + face * 0.04))
            rod(a, 'steel', (x + 0.75, D1 + 1.0, zz + face * 0.05), (x + 0.75, D1 + 1.25, zz + face * 0.05), 0.015, 5)
        B2(a, 'dgrey', 8.2, 8.2 + 0.92 * n, D1 + 0.02, D1 + 0.12, z - 0.36, z + 0.36)
    rig.tray_run((8.0, D1 + 2.75, -11.1), (16.6, D1 + 2.75, -11.1), stands=False)
    for x in (9.6, 14.2):
        for z in (-11.0, -6.4):
            ceiling_lamp(a, x, h, z, 'roomLamps')
    for x in (8.6, 14.0):
        wall_lamp(a, (x, D1 + 2.7, z1 + 0.07), (0, 0, 1))
    # fire water pump, in red like its lines
    far_safety(a)
    tube(a, 'red*', [(8.5, 1.2, 4.5), (8.5, 2.6, 4.5), (8.5, 2.6, 2.4), (8.5, 5.6, 2.4), (-25.6, 5.6, 2.4), (-25.6, 6.4, 2.4)], 0.12, 12, 0.4)
    tube(a, 'red*', [(11.0, 0.05, 6.2), (11.0, 0.8, 6.2), (8.3, 0.8, 6.2), (8.0, 0.8, 5.0)], 0.13, 12, 0.35)
    tube(a, 'dgrey', [(12.0, 1.6, 4.5), (12.0, 4.4, 4.5), (12.0, 4.4, 14.6), (12.0, 4.4, 15.6)], 0.1, 10, 0.4)
    for x, z in ((-24.0, 2.4), (-8.0, 2.4), (5.4, 2.4)):  # hose cabinets below the ring main
        tube(a, 'red', [(x, 5.6, z), (x, 1.2, z)], 0.05, 8)
        B2(a, 'red*', x - 0.4, x + 0.4, 0.4, 1.4, z - 0.2, z + 0.2, 0.02)
    # instrument air, fresh water, stores
    for x in (17.6, 19.2):
        vessel_v(a, x, 11.4, D1, 3.0, 0.55, 'lblue', 18)
    B2(a, 'lblue*', 14.0, 16.4, 0.1, 1.9, 10.6, 12.4, 0.04)
    for k in range(4):
        B2(a, 'dark', 14.2 + 0.52 * k, 14.6 + 0.52 * k, 0.5, 1.5, 12.4, 12.42)
    tube(a, 'lblue', [(16.4, 1.2, 11.4), (17.05, 1.2, 11.4)], 0.05, 8)
    tube(a, 'lblue', [(19.2, 3.25, 11.4), (19.2, 5.3, 11.4), (3.0, 5.3, 11.4), (-25.0, 5.3, 11.4)], 0.05, 8, 0.2)
    for x in (20.4, 24.0):
        lathe(a, 'white', (x, D1, -10.6), (0, 1, 0), [(1.45, 0), (1.45, 3.4), (1.3, 3.5), (0.05, 3.75)], 26)
        for y in (0.9, 1.9, 2.9):
            lathe(a, 'lgrey', (x, y, -10.6), (0, 1, 0), [(1.455, 0), (1.49, 0.03), (1.455, 0.06)], 26, caps=False)
        site.ladder(a, (x, D1, -9.05), (x, 3.7, -9.05), (0, 0, 1))
    tube(a, 'teal*', [(20.4, 0.5, -8.6), (24.0, 0.5, -8.6)], 0.07, 8)
    site.container(a, 14.6, -2.6, 'teal*', y=D1, L=6.06)
    site.container(a, 22.4, -4.6, 'orange*', y=D1, L=6.06)
    site.container(a, 16.0, 4.6, 'lgrey*', y=D1, door=-1, L=6.06)
    # place where the crew gathers, next to the boats
    for s in (-1, 1):
        q = [(20.6, D1, s * 13.1), (23.4, D1, s * 13.1), (23.4, D1, s * 9.0 if s > 0 else -12.6), (20.6, D1, s * 9.0 if s > 0 else -12.6)]
        quad(a, 'green', q, (0, 1, 0), 0.01)
        put_shared('lifeboat', 22.0, D1, s * 16.8, 0.0 if s > 0 else PI)
        boarding(a, s)
        for x in (25.3, 26.2):
            cyl(a, 'white', (x, 0.85, s * 12.2), 0.42, 1.4, axis='z', seg=16)
            B2(a, 'dgrey', x - 0.3, x + 0.3, 0, 0.45, s * 12.2 - 0.5, s * 12.2 + 0.5)
    for y in (D1, D2):
        for x, z in ((-26.8, 8.0), (-26.8, -8.0), (-10.0, 14.8), (-10.0, -14.8), (17.8, 14.8), (17.8, -14.8)):
            rig.ring(a, 'orange', (x, y + 0.75, z), 0.32, 0.07, axis='x' if abs(z) < 10 else 'z', seg=12)


SHARED = {}


def put_shared(kit, x, y, z, yaw=0.0, lift=0.0):
    SHARED.setdefault(kit, []).append(ju.rig_place((x, y, z), yaw, lift))


# ================================================================== main deck
def build_main(a):
    y = D2
    a.node = 'main'
    # first and second separator
    vessel_h(a, -21.6, -10.2, y + 2.05, 7.0, 1.22, 'clad', y, 26, (0.12, 0.45, 0.62, 0.86), -1)
    vessel_h(a, -20.6, -11.4, y + 1.85, 2.7, 1.05, 'clad', y, 24, (0.12, 0.5, 0.84), 1)
    for x in (-19.0, -14.0):  # gate valves on the outlets below
        tube(a, 'oilp*', [(x, y + 0.95, 7.0), (x, y + 0.45, 7.0), (x, y + 0.45, 5.1)], 0.1, 10, 0.25)
        rig.place('valve_gate', (x, y + 0.45, 5.5), (0, 0, 1), r=0.1)
    tube(a, 'oilp*', [(-14.0, y + 0.45, 5.1), (-14.0, y + 0.45, 4.4), (-20.9, y + 0.45, 4.4), (-22.0, y + 1.85, 3.6), (-22.0, y + 1.85, 2.7), (-20.6, y + 1.85, 2.7)], 0.1, 10, 0.3)
    # the water: down, over the test separator, past the leg to the header of the water treatment
    tube(a, 'green*', [(-19.0, y + 0.45, 5.1), (-19.0, y + 0.45, 4.7), (-23.0, y + 0.45, 4.7), (-23.0, y - 1.2, 4.7), (-23.0, y - 1.2, 8.0), (-23.0, 1.45, 8.0), (-10.0, 1.45, 8.0), (-10.0, 1.0, 7.5)], 0.09, 10, 0.3)
    # access platform beside the first separator
    B2(a, 'Grating', -20.8, -11.0, y + 2.0, y + 2.06, 8.42, 9.3 + 0.4)
    rail_x(a, -20.8, -12.1, y + 2.06, 9.66)
    rail_z(a, 8.42, 9.66, y + 2.06, -20.8)
    for x in (-20.6, -16.0, -11.2):
        for z in (8.55, 9.55):
            B2(a, 'frame*', x - 0.05, x + 0.05, y, y + 2.0, z - 0.05, z + 0.05)
    flight(a, (-8.6, y, 10.2), (-11.0, y + 2.06, 10.2), 0.9)
    B2(a, 'Grating', -12.1, -11.0, y + 2.0, y + 2.06, 9.66, 10.7)
    rail(a, (-12.1, y + 2.06, 9.66), (-12.1, y + 2.06, 10.7))
    rail(a, (-12.1, y + 2.06, 10.7), (-11.0, y + 2.06, 10.7))
    rail(a, (-11.0, y + 2.06, 8.42), (-11.0, y + 2.06, 9.66))
    # overhead pipes, hung below the upper deck
    top = y + 4.7
    lines = [(3.9, 'gasp*', 0.12), (4.35, 'oilp*', 0.13), (4.8, 'green*', 0.1), (5.2, 'oilp*', 0.18), (5.65, 'gasp*', 0.15), (6.05, 'red*', 0.09)]
    for z, col, r in lines:
        tube(a, col, [(-25.6, y + 6.4, z), (-25.6, top + r, z), (3.95, top + r, z)], r, 12, 0.4)
    for x in np.arange(-24.0, 3.5, 4.4):
        B2(a, 'frame*', x - 0.09, x + 0.09, top - 0.2, top, 3.6, 6.35)
        for z in (3.65, 6.3):
            B2(a, 'frame*', x - 0.05, x + 0.05, top, y + 6.1, z - 0.05, z + 0.05)
    for z, col, r, x, to in ((5.2, 'oilp*', 0.16, -20.2, (7.0, 3.6)), (5.65, 'gasp*', 0.12, -16.5, (7.0, 3.6)), (3.9, 'gasp*', 0.1, -16.0, (2.7, 3.2)), (3.9, 'gasp*', 0.12, -12.9, (2.7, 3.2)),
                             (5.65, 'gasp*', 0.12, -11.8, (7.0, 3.6))):
        tube(a, col, [(x, top + 0.2, z), (x, top + 0.75, z), (x, top + 0.75, to[0]), (x, y + to[1], to[0])], r, 10, 0.3)
    # heat exchangers
    for yy in (y + 0.95, y + 2.15):
        vessel_h(a, -20.4, -14.4, yy, -1.2, 0.42, 'lblue', y if yy < y + 1.5 else yy - 0.78, 18, (0.2, 0.8), 0)
        for x in (-19.7, -15.0):
            site.flange(a, (x, yy, -1.2), (1, 0, 0), 0.24, 0.05, 'steel', 12, 18, 2.05)
    # gas compressors with their scrubbers
    far_compressor_panel(a)
    for k, x in enumerate((-17.0, -4.6)):
        far_compressor(a, k + 1, x)
        vessel_v(a, x + 5.6, -6.0, y, 4.2, 0.6, 'clad', 18)
        tube(a, 'gasp*', [(x + 5.6, y + 4.4, -6.0), (x + 5.6, y + 5.0, -6.0), (x + 1.8, y + 5.0, -6.0), (x + 1.8, y + 3.9, -6.0)], 0.13, 12, 0.35)
        tube(a, 'gasp*', [(x + 5.6, y + 4.82, 3.9), (x + 5.6, y + 5.45, 3.9), (x + 5.6, y + 5.45, -4.7), (x + 5.6, y + 2.4, -4.7), (x + 5.6, y + 2.4, -5.42)], 0.12, 12, 0.35)  # from the separators
        # to the coolers, and a part of the cool gas down again
        xx = x + 3.1
        tube(a, 'gasp*', [(xx, y + 4.6, -8.0), (xx, D3 + 2.0, -8.0) if k == 0 else (xx, D3 - 1.2, -8.0)], 0.12, 12)
        tube(a, 'gasp*', [(x + 4.4, D3 + 4.35, -3.9), (x + 4.4, D3 + 4.35, -3.5), (x + 4.4, y + 5.9, -3.5), (x + 4.4, y + 5.9, -7.3), (x + 4.4, y + 3.6, -7.3)], 0.08, 10, 0.2)
        rod(a, 'dgrey', (x + 4.4, D3 - 0.02, -3.5), (x + 4.4, D3 + 0.12, -3.5), 0.13, 12)
    tube(a, 'gasp*', [(-1.5, D3 - 1.2, -8.0), (-1.5, D3 - 1.2, -11.0), (-15.4, D3 - 1.2, -11.0), (-15.4, 6.0, -11.0)], 0.14, 12, 0.4)
    # booster pumps, chemicals
    for z in (6.6, 3.6):
        put('pump_skid', 0.6, y, z)
        tube(a, 'oilp*', [(-2.4, y + 0.75, z), (-1.15, y + 0.75, z)], 0.12, 12)
        rig.place('valve_gate', (-1.75, y + 0.75, z), (1, 0, 0), r=0.12)
        tube(a, 'oilp*', [(-0.6, y + 1.5, z), (-0.6, top + 0.1, z), (-0.6, top + 0.1, 5.2 if z > 5 else 4.35)], 0.09, 10, 0.25)
    tube(a, 'oilp*', [(-2.4, y + 0.75, 7.1), (-2.4, y + 0.75, 2.7), (-10.3, y + 0.75, 2.7), (-11.4, y + 1.2, 2.7)], 0.14, 12, 0.35)
    for x in (-3.6, -2.2, -0.8):
        B2(a, 'white', x - 0.5, x + 0.5, y + 0.2, y + 1.25, 11.2, 12.3, 0.05)
        for zz in (11.17, 12.33):
            for k in range(4):
                B2(a, 'galv', x - 0.52 + 0.33 * k, x - 0.48 + 0.33 * k, y + 0.15, y + 1.3, zz - 0.02, zz + 0.02)
        B2(a, 'dwood', x - 0.55, x + 0.55, y, y + 0.15, 11.15, 12.35)
    # fuel gas and glycol skid at the edge
    for z in (-12.2, -10.9):
        vessel_v(a, -23.6, z, y, 2.9, 0.42, 'clad', 16)
    B2(a, 'yellow*', -24.4, -19.6, y, y + 0.16, -13.0, -10.1)
    vessel_h(a, -22.7, -19.8, y + 1.0, -11.6, 0.45, 'white', y + 0.16, 16, (0.3, 0.7), 0)
    tube(a, 'gasp*', [(-23.6, y + 3.1, -12.2), (-23.6, y + 3.6, -12.2), (-23.6, y + 3.6, -10.9), (-23.6, y + 3.1, -10.9)], 0.06, 8, 0.15)
    # lifting beam above the compressors with its hoist
    beam(a, 'yellow*', (-21.6, y + 5.55, -6.0), (2.6, y + 5.55, -6.0), 0.2, 0.36)
    B2(a, 'red', -9.6, -8.9, y + 4.85, y + 5.3, -6.25, -5.75, 0.03)
    rod(a, 'dark', (-9.25, y + 4.85, -6.0), (-9.25, y + 3.4, -6.0), 0.02, 5)
    B2(a, 'yellow', -9.35, -9.15, y + 3.1, y + 3.4, -6.08, -5.92, 0.02)
    # tool cabinets and lube oil drums at the fire wall
    for k, col in enumerate(('red', 'red', 'lgrey', 'lblue')):
        B2(a, col, 3.2, 3.85, y + 0.08, y + 1.95, -12.6 + 1.0 * k, -11.65 + 1.0 * k, 0.02)
        B2(a, 'dgrey', 3.17, 3.2, y + 0.9, y + 1.05, -12.2 + 1.0 * k, -12.05 + 1.0 * k)
    put('pallet', 2.6, y, 12.2)
    for dx, dz in ((-0.31, -0.31), (0.31, -0.31), (-0.31, 0.31), (0.31, 0.31)):
        put('drum', 2.6 + dx, y + rig.PALLET_H, 12.2 + dz)
    # local panels
    for x, z in ((-23.8, -4.0), (-8.2, -2.4), (-7.0, 1.0)):
        B2(a, 'lgrey*', x - 0.35, x + 0.35, y + 0.5, y + 1.9, z - 0.18, z + 0.18, 0.02)
        for s in (-0.28, 0.28):
            B2(a, 'dgrey', x + s - 0.03, x + s + 0.03, y, y + 0.5, z - 0.03, z + 0.03)
        B2(a, 'Site_Window', x - 0.25, x + 0.25, y + 1.3, y + 1.7, z + 0.18, z + 0.2)
    # control room; its door is open
    a.node = 'rooms'
    x0, x1, z0, z1, h = 6.9, 13.2, -13.4, -4.4, 3.4
    wall_with(a, 'white', 'x', z1, x0, x1, y, y + h, [(7.4, 8.6, y, y + 2.2), (9.6, 12.6, y + 1.05, y + 2.35)])
    wall_with(a, 'white', 'x', z0, x0, x1, y, y + h, [(8.0, 12.2, y + 1.05, y + 2.35)])
    wall_with(a, 'white', 'z', x0, z0, z1, y, y + h, [(-8.0, -5.4, y + 1.05, y + 2.35)])
    wall_with(a, 'white', 'z', x1, z0, z1, y, y + h)
    B2(a, 'Glass_Clear', 9.6, 12.6, y + 1.05, y + 2.35, z1 - 0.02, z1 + 0.02)
    B2(a, 'Glass_Clear', 8.0, 12.2, y + 1.05, y + 2.35, z0 - 0.02, z0 + 0.02)
    B2(a, 'Glass_Clear', x0 - 0.02, x0 + 0.02, y + 1.05, y + 2.35, -8.0, -5.4)
    B2(a, 'lgrey*', x0 - 0.15, x1 + 0.15, y + h, y + h + 0.1, z0 - 0.15, z1 + 0.15)
    a.node = 'leaf'
    B2(a, 'teal*', 8.65, 9.5, y + 0.05, y + 2.15, z1 + 0.09, z1 + 0.13)
    a.node = 'rooms'
    B2(a, 'grey', x0 + 0.08, x1 - 0.08, y + 0.01, y + 0.03, z0 + 0.08, z1 - 0.08)
    for zz, n in ((-9.0, 3), (-11.4, 3)):  # two rows of desks towards the screens on the wall
        B2(a, 'dwood', 8.6, 12.6, y + 0.72, y + 0.78, zz - 0.42, zz + 0.42)
        for x in (8.7, 10.6, 12.5):
            B2(a, 'dgrey', x - 0.04, x + 0.04, y, y + 0.72, zz - 0.38, zz + 0.38)
        for k in range(n):
            x = 9.3 + 1.3 * k
            for d in (-0.3, 0.3):
                B2(a, 'black', x + d - 0.27, x + d + 0.27, y + 0.92, y + 1.27, zz - 0.2, zz - 0.17)
                B2(a, ('lblue', 'teal', 'green')[(k + int(d > 0)) % 3], x + d - 0.24, x + d + 0.24, y + 0.95, y + 1.24, zz - 0.17, zz - 0.165)
                rod(a, 'black', (x + d, y + 0.78, zz - 0.19), (x + d, y + 0.95, zz - 0.19), 0.025, 6)
            B2(a, 'black', x - 0.25, x + 0.25, y + 0.78, y + 0.8, zz + 0.05, zz + 0.22)
            cyl(a, 'dark', (x, y + 0.47, zz + 0.85), 0.24, 0.08, seg=14)  # stool
            rod(a, 'steel', (x, y, zz + 0.85), (x, y + 0.45, zz + 0.85), 0.03, 6)
            B2(a, 'dark', x - 0.22, x + 0.22, y + 0.55, y + 1.05, zz + 1.05, zz + 1.1, 0.02)
    B2(a, 'black', x1 - 0.14, x1 - 0.08, y + 1.0, y + 2.5, -12.6, -6.2)
    for k in range(4):
        z = -12.45 + 1.58 * k
        B2(a, ('teal', 'lblue', 'dgrey', 'teal')[k], x1 - 0.16, x1 - 0.14, y + 1.1, y + 2.4, z, z + 1.45)
        for j in range(4):
            B2(a, ('white', 'amber', 'green', 'red')[(j + k) % 4], x1 - 0.17, x1 - 0.16, y + 1.25 + 0.28 * j, y + 1.33 + 0.28 * j, z + 0.15, z + 0.4 + 0.22 * ((j * 2 + k) % 4))
    for x in (8.6, 11.6):
        for z in (-6.2, -10.4):
            ceiling_lamp(a, x, y + h, z, 'roomLamps')
    wall_lamp(a, (8.0, y + 2.7, z1 + 0.07), (0, 0, 1))
    # power: two generator sets below their intakes and stacks
    a.node = 'main'
    for z in (3.4, 7.4):
        put('gen_set', 9.7, y, z)


# ================================================================== upper deck, flare
def build_upper(a):
    y = D3
    a.node = 'upper'
    vessel_v(a, -21.2, -8.2, y, 9.8, 0.78, 'clad', 22, 7.4)
    vessel_v(a, -17.6, -11.2, y, 5.6, 0.45, 'clad', 18)
    tube(a, 'gasp*', [(-21.2, y + 10.05, -8.2), (-21.2, y + 10.7, -8.2), (-19.6, y + 10.7, -8.2), (-19.6, y + 1.0, -8.2), (-19.6, y + 1.0, -5.0)], 0.12, 12, 0.4)
    tube(a, 'gasp*', [(-13.9, y + 2.0, -8.0), (-13.9, y + 4.3, -8.0), (-13.9, y + 4.3, -4.4)], 0.12, 12, 0.35)
    for k, x in enumerate((-12.4, -8.2, -4.0)):
        put('cooler_bay', x, y, -8.0)
        far_fans(a, k + 1, x)
    tube(a, 'gasp*', [(-14.4, y + 4.35, -3.9), (-0.2, y + 4.35, -3.9)], 0.14, 12)
    tube(a, 'gasp*', [(-14.4, y + 4.35, -3.9), (-15.8, y + 4.35, -3.9), (-15.8, y + 1.0, -3.9), (-20.4, y + 1.0, -5.0)], 0.12, 12, 0.4)
    # flare drum and boom
    vessel_h(a, -24.6, -18.4, y + 1.45, 6.2, 0.95, 'white', y, 22, (0.3, 0.75))
    o, d = Vector((X0 - 0.3, y + 0.5, 0.0)), Vector((-0.8, 0.6, 0.0))
    s, u = Vector((0, 0, 1)), Vector((0.6, 0.8, 0.0))
    L, n = 33.0, 17
    def P(k, i):
        w = 1.15 * (1 - 0.5 * k / n)
        return tuple(o + d * (L * k / n) + (s * w if i == 0 else s * -w if i == 1 else u * w * 1.7))
    a.node = 'flare'
    for i in range(3):
        rod(a, 'mast', P(0, i), P(n, i), 0.11, 10)
    for k in range(n + 1):
        for i in range(3):
            rod(a, 'mast', P(k, i), P(k, (i + 1) % 3), 0.05, 6)
            if k < n:
                rod(a, 'mast', P(k, i), P(k + 1, (i + 1) % 3), 0.05, 6)
    for dz, r in ((-0.35, 0.16), (0.1, 0.1), (0.36, 0.04)):
        e = o + s * dz + u * 0.28
        rod(a, 'clad', tuple(e), tuple(e + d * (L + 0.8)), r, 12)
    tube(a, 'clad', [(-22.7, y + 2.7, 6.2), (-22.7, y + 3.4, 6.2), (-22.7, y + 3.4, 2.4), (-25.0, y + 0.9, 0.6), tuple(o + s * -0.35 + u * 0.28 + d * 0.3)], 0.15, 12, 0.6)
    tip = o + s * -0.35 + u * 0.28 + d * (L + 0.8)
    lathe(a, 'dark', tuple(tip), tuple(d), [(0.17, 0), (0.3, 0.2), (0.34, 0.9), (0.26, 0.95)], 16)
    LAYOUT['flare'] = [round(v, 3) for v in tip + d * 0.95]
    LAYOUT['flareWay'] = [round(v, 3) for v in d]
    for z in (-1.15, 1.15):  # stays of the boom
        rod(a, 'dark', (X0 + 2.6, y + 8.0, z * 0.6), tuple(o + d * 20 + s * z * 0.6 + u * 0.9), 0.04, 6)
        beam(a, 'frame*', (X0 + 2.6, y, z * 1.6), (X0 + 2.6, y + 8.0, z * 0.6), 0.3)
        rod(a, 'dark', (X0 + 2.6, y + 8.0, z * 0.6), (X0 + 9.0, y + 0.1, z * 1.6), 0.04, 6)
    beam(a, 'frame*', (X0 + 2.6, y + 7.9, -0.8), (X0 + 2.6, y + 7.9, 0.8), 0.3)
    a.node = 'upper'
    # gas drying: a second column with its heater
    vessel_v(a, -24.6, -11.6, y, 6.4, 0.5, 'clad', 18)
    vessel_h(a, -25.6, -21.8, y + 1.25, -4.6, 0.6, 'clad', y, 18, (0.3, 0.7), 1)
    cyl(a, 'steel', (-22.6, y + 3.6, -4.6), 0.2, 3.6, seg=14)
    tube(a, 'gasp*', [(-24.6, y + 6.6, -11.6), (-24.6, y + 7.2, -11.6), (-22.4, y + 7.2, -11.6), (-22.4, y + 3.4, -11.6), (-22.4, y + 3.4, -9.0)], 0.08, 10, 0.3)
    tube(a, 'steel', [(-24.4, y + 2.1, -4.6), (-24.4, y + 2.9, -4.6), (-24.4, y + 2.9, -8.2), (-22.0, y + 2.9, -8.2)], 0.07, 10, 0.25)
    # pipe rack across the deck, high enough to walk below it
    for z, col, r in ((-3.1, 'gasp*', 0.12), (-2.7, 'lblue', 0.07), (-2.4, 'red*', 0.08), (-2.0, 'oilp*', 0.11)):
        tube(a, col, [(-21.5, y, z), (-21.5, y + 2.7 + r, z), (4.4, y + 2.7 + r, z), (4.4, y, z)], r, 10, 0.35)
    for x in np.arange(-21.0, 4.5, 5.0):
        B2(a, 'frame*', x - 0.08, x + 0.08, y + 2.54, y + 2.7, -3.4, -1.7)
        for z in (-3.32, -1.78):
            B2(a, 'frame*', x - 0.07, x + 0.07, y, y + 2.54, z - 0.07, z + 0.07)
    tube(a, 'red*', [(-14.0, y + 2.78, -2.4), (-14.0, y + 1.1, -2.4)], 0.05, 8)
    B2(a, 'red*', -14.4, -13.6, y + 0.4, y + 1.3, -2.6, -2.2, 0.02)
    # scaffold tubes and boards in a rack
    for x in (-21.6, -18.4):
        for z in (0.2, 2.0):
            B2(a, 'yellow', x - 0.05, x + 0.05, y, y + 1.3, z - 0.05, z + 0.05)
        for yy in (0.25, 0.8):
            B2(a, 'yellow', x - 0.05, x + 0.05, y + yy - 0.05, y + yy, 0.2, 2.0)
    for k in range(7):
        rod(a, 'galv', (-22.6, y + 0.29, 0.4 + 0.22 * k), (-17.4, y + 0.29, 0.4 + 0.22 * k), 0.035, 6)
    B2(a, 'wood', -22.2, -17.8, y + 0.8, y + 1.0, 0.35, 1.8)
    # laydown area
    site.container(a, -8.6, 9.0, 'green*', y=y, L=6.06)
    site.container(a, -8.6, 5.6, 'lgrey*', y=y, door=-1, L=6.06)
    for x in (-3.4, -2.0):
        for z in (4.6, 6.0):
            B2(a, 'lblue' if x < -3 else 'white', x - 0.5, x + 0.5, y + 0.18, y + 1.2, z - 0.5, z + 0.5, 0.05)
            for k in (-0.5, 0.0, 0.5):
                B2(a, 'galv', x + k - 0.02, x + k + 0.02, y + 0.15, y + 1.25, z - 0.53, z - 0.49)
                B2(a, 'galv', x + k - 0.02, x + k + 0.02, y + 0.15, y + 1.25, z + 0.49, z + 0.53)
            B2(a, 'dwood', x - 0.55, x + 0.55, y, y + 0.16, z - 0.55, z + 0.55)
    for x, z in ((-4.7, 10.6), (-3.2, 10.6), (-4.6, 4.6)):
        put('pallet', x, y, z)
    for dx, dz in ((-0.31, -0.31), (0.31, -0.31), (-0.31, 0.31), (0.31, 0.31)):
        put('drum', -4.7 + dx, y + rig.PALLET_H, 10.6 + dz)
    put('crate', -3.2, y + rig.PALLET_H, 10.6, 0.1)
    put('crate', -4.6, y + rig.PALLET_H, 4.6, -0.2)
    for q in ((-16.4, 3.5, -16.2, 11.6), (-0.9, 3.5, -0.7, 11.6), (-16.4, 3.5, -0.7, 3.7), (-16.4, 11.4, -0.7, 11.6)):  # border of the laydown area
        quad(a, 'yellow', [(q[0], y, q[1]), (q[2], y, q[1]), (q[2], y, q[3]), (q[0], y, q[3])], (0, 1, 0), 0.012)
    x0, x1, z0, z1 = LANDING  # place kept free for the crane: corners and timber to put a load on
    for x, sx in ((x0, 1), (x1, -1)):
        for z, sz in ((z0, 1), (z1, -1)):
            quad(a, 'white', [(x, y, z), (x + sx * 1.1, y, z), (x + sx * 1.1, y, z + sz * 0.14), (x, y, z + sz * 0.14)], (0, 1, 0), 0.012)
            quad(a, 'white', [(x, y, z), (x + sx * 0.14, y, z), (x + sx * 0.14, y, z + sz * 1.1), (x, y, z + sz * 1.1)], (0, 1, 0), 0.013)
    for z in (6.5, 8.5):
        B2(a, 'wood', -15.6, -12.6, y, y + 0.12, z - 0.09, z + 0.09)
    for z in (1.6, -0.6):  # gas bottles in racks
        B2(a, 'yellow*', 3.6, 6.0, y, y + 0.1, z - 0.4, z + 0.4)
        for k in range(8):
            cyl(a, 'dgrey' if k % 4 else 'black', (3.75 + 0.3 * k, y + 0.85, z), 0.12, 1.45, seg=10)
        for yy in (0.6, 1.3):
            for zz in (z - 0.16, z + 0.16):
                beam(a, 'yellow', (3.55, y + yy, zz), (6.05, y + yy, zz), 0.04)
    # intakes and stacks of the generators
    for z in (3.4, 7.4):
        B2(a, 'lgrey*', 6.6, 9.4, y + 0.9, y + 3.5, z - 1.3, z + 1.3, 0.04)
        for k in range(7):
            B2(a, 'dark', 6.5, 6.6, y + 1.15 + 0.32 * k, y + 1.35 + 0.32 * k, z - 1.15, z + 1.15)
        for x in (6.8, 9.2):
            for zz in (z - 1.1, z + 1.1):
                B2(a, 'dgrey', x - 0.07, x + 0.07, y, y + 0.9, zz - 0.07, zz + 0.07)
        B2(a, 'lgrey*', 7.5, 8.7, y, y + 0.9, z - 0.6, z + 0.6)
        tube(a, 'steel', [(11.7, y, z), (11.7, y + 7.2, z)], 0.42, 18)
        for yy in (1.6, 3.6, 5.6):
            lathe(a, 'dgrey', (11.7, y + yy, z), (0, 1, 0), [(0.43, 0), (0.47, 0.02), (0.47, 0.1), (0.43, 0.12)], 18, caps=False)
        cyl(a, 'dark', (11.7, y + 7.25, z), 0.46, 0.5, seg=18, caps=False)
        LAYOUT['smoke'].append([11.7, y + 7.8, z])
    for x in (8.2, 11.4):  # air conditioning of the control room
        B2(a, 'lgrey*', x - 1.2, x + 1.2, y, y + 1.5, -10.8, -7.6, 0.03)
        for z in (-10.0, -8.4):
            cyl(a, 'dark', (x, y + 1.54, z), 0.6, 0.1, seg=18)
    B2(a, 'white', 5.4, 13.6, y, y + 0.9, -6.2, -5.4, 0.03)
    # cranes: pedestals here, house and boom are shared parts
    for x, z, yaw, lift in CRANES:
        cyl(a, 'white', (x, y + 4.0, z), 1.3, 8.0, seg=24)
        cyl(a, 'white', (x, y + 0.4, z), 1.8, 0.8, seg=24, r2=1.3)
        cyl(a, 'dgrey', (x, CRANE_Y - 0.15, z), 1.75, 0.3, seg=24)
        site.ladder(a, (x + 1.42, y, z), (x + 1.42, CRANE_Y - 0.5, z), (1, 0, 0))
        cyl(a, 'frame*', (x, D2 + 3.05, z), 1.3, 6.1, seg=24)  # goes down to the main deck
        put_shared('crane_house', x, CRANE_Y, z, yaw)
        c, sn = math.cos(yaw), math.sin(yaw)
        put_shared('crane_boom', x + c * ju.BOOM_FOOT[0], CRANE_Y + ju.BOOM_FOOT[1], z - sn * ju.BOOM_FOOT[0], yaw, lift)
        r = ju.BOOM_FOOT[0] + ju.BOOM_L * math.cos(lift)  # rest position; the program moves crane, ropes and hook
        put_shared('crane_hook', x + c * r, CRANE_Y + ju.BOOM_FOOT[1] + ju.BOOM_L * math.sin(lift) - 5.0, z - sn * r, yaw)
    a.node = 'upper'
    # floodlights on poles
    for x, z in ((-25.6, 13.9), (-25.6, -13.9), (-15.6, 13.9), (5.6, 13.9), (5.6, -13.9), (-15.6, -13.9)):
        cyl(a, 'galv', (x, y + 3.3, z), 0.09, 6.6, seg=10)
        for k in (-0.3, 0.3):
            rig.flood((x + k, y + 6.8, z), (x + (5 if x < 0 else -5), y, z * 0.4))
        LAYOUT['lamps'].append([x, y + 6.8, z])


# ================================================================== quarters
def deck_posts(a, top, y):
    """Two platforms beside the helideck, one metre below it, for the crew: nothing stands higher than the deck but their rails on the
    far side. Each has its own stair from the roof top (1h.7f3)."""
    for x0, z0, z1, foot, sx, w in ((16.30, -0.90, 4.60, 6.50, 16.90, 1.0), (17.20, -6.40, -3.60, -8.30, 17.78, 0.9)):
        X, zs = 18.36, (z1 if foot > 0 else z0)
        B2(a, 'Grating', x0, X, y - 0.05, y, z0, z1)
        for x in (x0 + 0.06, X - 0.06):
            beam(a, 'frame*', (x, y - 0.14, z0), (x, y - 0.14, z1), 0.10, 0.18)
            for z in (z0 + 0.12, z1 - 0.12):
                beam(a, 'frame*', (x, top, z), (x, y - 0.20, z), 0.10)
        for z in (z0 + 0.06, z1 - 0.06):
            beam(a, 'frame*', (x0, y - 0.14, z), (X, y - 0.14, z), 0.08, 0.14)
        rail_z(a, z0, z1, y, x0 + 0.03)
        rail(a, (X - 0.03, y, z0), (X - 0.03, y, z1), 0.92)
        rail(a, (x0 + 0.03, y, z0 if foot > 0 else z1), (X - 0.03, y, z0 if foot > 0 else z1), 0.92 if foot < 0 else 1.07)
        flight(a, (sx, top, foot), (sx, y, zs), w)
        if X - (sx + w / 2) > 0.3:
            rail(a, (sx + w / 2, y, zs), (X - 0.03, y, zs))


def build_quarters(a):
    a.node = 'quarters'
    y0, top = D2, ROOF
    B2(a, 'white', QX, X1, y0, top, -QZ, QZ, 0.06)
    for k in range(1, QN + 1):
        B2(a, 'lgrey', QX - 0.1, X1 + 0.1, y0 + k * QH - 0.12, y0 + k * QH, -QZ - 0.1, QZ + 0.1)
    for s in (-1, 1):
        B2(a, 'teal*', QX - 0.03, X1 + 0.03, top - 0.95, top - 0.35, s * QZ - 0.03, s * QZ + 0.03)
    for x in (QX, X1):
        B2(a, 'teal*', x - 0.03, x + 0.03, top - 0.95, top - 0.35, -QZ, QZ)
    for k in range(QN):
        y = y0 + k * QH + 1.3
        for s in (-1, 1):
            for x in np.arange(QX + 1.5, X1 - 0.8, 2.1):
                if k == 2 and s < 0 and x < 17.5 or k == 0 and abs(x - 18.2) < 1.1:
                    continue
                B2(a, 'grey', x - 0.5, x + 0.5, y - 0.08, y + 0.88, s * QZ - 0.05, s * QZ + 0.05)
                B2(a, 'Site_Window', x - 0.42, x + 0.42, y, y + 0.8, s * QZ - 0.07, s * QZ + 0.07)
        for z in np.arange(-QZ + 1.8, QZ - 1, 2.35):
            for x, t in ((QX, -1), (X1, 1)):
                if x == QX and (k in (0, 1) or abs(z) < 1.4):
                    continue
                B2(a, 'grey', x - 0.05, x + 0.05, y - 0.08, y + 0.88, z - 0.5, z + 0.5)
                B2(a, 'Site_Window', x - 0.07, x + 0.07, y, y + 0.8, z - 0.42, z + 0.42)
    for x, y, z, n in ((QX, D2, 0.0, -1), (QX, D3, 0.0, -1)):  # doors
        B2(a, 'teal*', x - 0.05, x + 0.02, y + 0.05, y + 2.1, z - 0.5, z + 0.5, 0.01)
        B2(a, 'Site_Window', x - 0.06, x - 0.04, y + 1.3, y + 1.8, z - 0.2, z + 0.2)
        wall_lamp(a, (x - 0.02, y + 2.5, z), (-1, 0, 0))
    for s in (-1, 1):
        B2(a, 'teal*', 17.7, 18.7, D2 + 0.05, D2 + 2.1, s * QZ - 0.05, s * QZ + 0.05, 0.01)
        wall_lamp(a, (18.2, D2 + 2.5, s * (QZ + 0.02)), (0, 0, s))
        wall_lamp(a, (24.4, D3 + 2.4, s * (QZ + 0.02)), (0, 0, s))
    # stair to the roof on the narrow side
    flight(a, (16.0, D3, -13.85), (21.8, top, -13.85), 1.0)
    B2(a, 'Grating', 21.8, 23.3, top - 0.06, top, -14.4, -QZ)
    rail(a, (21.8, top, -14.35), (23.25, top, -14.35))
    rail(a, (23.25, top, -14.35), (23.25, top, -QZ - 0.05))
    for x in (21.9, 23.2):
        beam(a, 'frame*', (x, top - 0.1, -14.3), (x, top - 1.6, -QZ), 0.12)
    # roof
    E = QZ - 0.1
    rail_x(a, QX + 0.1, X1 - 0.1, top, -E, [(21.8, 23.3)])
    rail_x(a, QX + 0.1, X1 - 0.1, top, E)
    rail_z(a, -E, E, top, QX + 0.1)
    rail_z(a, -E, E, top, X1 - 0.1)
    for x, z in ((17.0, 10.6), (20.4, 11.3)):
        B2(a, 'lgrey*', x - 0.9, x + 0.9, top, top + 1.2, z - 0.8, z + 0.8, 0.03)
        cyl(a, 'dark', (x, top + 1.24, z), 0.6, 0.1, seg=18)
    cyl(a, 'galv', (15.6, top + 5.5, 9.4), 0.14, 11.0, seg=10)
    for yy, w in ((4.0, 1.7), (6.6, 1.3), (8.8, 0.9)):
        beam(a, 'galv', (15.6, top + yy, 9.4 - w), (15.6, top + yy, 9.4 + w), 0.07)
        for s in (-1, 1):
            rod(a, 'white', (15.6, top + yy, 9.4 + s * w), (15.6, top + yy + 1.5, 9.4 + s * w), 0.025, 5)
    LAYOUT['mastLight'] = [15.6, top + 11.1, 9.4]
    sphere(a, 'white', (15.9, top + 1.5, -9.6), 0.85, 18)
    cyl(a, 'grey', (15.9, top + 0.35, -9.6), 0.4, 0.7, seg=12)
    # helideck over the free end
    cx, y, R = 28.45, top + 2.5, 10.6
    O = helideck(a, cx, y, R, rails=False)
    deck_posts(a, top, y - 1.0)
    LAYOUT['helideck'] = [cx, y, R]
    rod(a, 'white', (O[3][0] + 1.0, y - 0.4, 8.2), (O[3][0] + 1.0, y + 3.2, 8.2), 0.045, 6)
    LAYOUT['windsock'] = [O[3][0] + 1.0, y + 3.1, 8.2]
    for z in (-6.5, 0, 6.5):
        for x in (19.2, 31.3):
            beam(a, 'mast', (x, y - 0.6, z - 2.6), (x, y - 0.6, z + 2.6), 0.3, 0.5)
        beam(a, 'mast', (18.9, y - 0.6, z), (37.0, y - 0.6, z), 0.3, 0.5)
        beam(a, 'mast', (X1, D3 - 1.0, z), (34.4, y - 0.9, z), 0.34)
        beam(a, 'mast', (X1, top - 1.2, z), (31.2, y - 0.9, z), 0.26)
        for x in (19.2, 26.4):
            beam(a, 'mast', (x, top, z), (x, y - 0.6, z), 0.3)
    beam(a, 'mast', (31.4, 17.8, -6.5), (31.4, 17.8, 6.5), 0.2)
    flight(a, (15.75, top, -2.0), (O[3][0] + 0.05, y, -2.0), 1.1)


# ================================================================== kit
KIT = {
    'xmas_tree': 'wellhead with christmas tree; origin = deck level on the well axis, wing outlet towards +Z',
    'valve_esd': 'ball valve with a spring actuator for a pipe along X; origin = pipe axis, for a pipe radius of about 0.13 m',
    'pump_skid': 'centrifugal pump with motor on a skid along X; origin = deck level, suction end towards -X',
    'sea_pump': 'vertical sea water lift pump: motor on its discharge head; origin = deck level, outlet towards -Z',
    'gen_set': 'enclosed generator set along X; origin = deck level',
    'cooler_bay': 'air cooler with two fans on legs, 4 m by 8 m (Z); origin = deck level',
    'anode': 'anode on two stubs along X; origin = middle',
}


def kit_tree(a):
    a.node = 'xmas_tree'
    lathe(a, 'dgrey', (0, 0, 0), (0, 1, 0), [(0.36, -0.2), (0.36, 0.3), (0.5, 0.31), (0.5, 0.42), (0.34, 0.43), (0.34, 0.62), (0.46, 0.63), (0.46, 0.75), (0.24, 0.76)], 18)
    B2(a, 'red', -0.24, 0.24, 0.8, 1.22, -0.24, 0.24, 0.03)  # master valves
    B2(a, 'red', -0.22, 0.22, 1.28, 1.74, -0.22, 0.22, 0.03)  # cross with the wing valves
    B2(a, 'red', -0.2, 0.2, 1.84, 2.2, -0.2, 0.2, 0.03)  # swab valve
    for y in (0.78, 1.25, 1.78, 2.24):
        site.flange(a, (0, y, 0), (0, 1, 0), 0.15, 0.035, 'steel', 8, 14)
    lathe(a, 'dgrey', (0, 2.27, 0), (0, 1, 0), [(0.13, 0), (0.13, 0.22), (0.05, 0.28), (0.05, 0.4)], 12)
    site.gauge(a, (0, 2.6, 0), (0, 0, 1), 0.1)
    for y in (1.02, 2.02):
        rod(a, 'steel', (0.22, y, 0), (0.62, y, 0), 0.035, 6)
        site.handwheel(a, (0.6, y, 0), (1, 0, 0), 0.19)
    # wing with choke towards +Z, kill side towards -Z
    rod(a, 'red', (0, 1.5, 0.2), (0, 1.5, 1.25), 0.095, 12)
    B2(a, 'red', -0.18, 0.18, 1.32, 1.68, 0.36, 0.68, 0.03)
    lathe(a, 'lgrey', (0, 1.68, 0.52), (0, 1, 0), [(0.08, 0), (0.08, 0.14), (0.2, 0.15), (0.2, 0.52), (0.14, 0.58), (0.04, 0.6)], 14)  # actuator
    site.choke_valve(a, (0, 1.5, 0.98), (0, 0, 1), (0, 1, 0), 0.075)
    site.flange(a, (0, 1.5, 1.25), (0, 0, 1), 0.095, 0.035, 'steel', 8)
    rod(a, 'red', (0, 1.5, -0.2), (0, 1.5, -0.7), 0.075, 10)
    B2(a, 'red', -0.14, 0.14, 1.36, 1.64, -0.52, -0.26, 0.02)
    site.handwheel(a, (0, 1.84, -0.39), (0, 1, 0), 0.15)
    rod(a, 'steel', (0, 1.6, -0.39), (0, 1.84, -0.39), 0.025, 6)
    site.flange(a, (0, 1.5, -0.72), (0, 0, 1), 0.075, 0.03, 'steel', 6)


def kit_valve(a):
    a.node = 'valve_esd'
    for s in (-1, 1):
        site.flange(a, (s * 0.34, 0, 0), (1, 0, 0), 0.14, 0.035, 'steel', 8, 14)
    lathe(a, 'grey', (-0.31, 0, 0), (1, 0, 0), [(0.15, 0), (0.24, 0.1), (0.26, 0.31), (0.24, 0.52), (0.15, 0.62)], 16)
    rod(a, 'dgrey', (0, 0.2, 0), (0, 0.44, 0), 0.07, 10)
    B2(a, 'dgrey', -0.13, 0.13, 0.42, 0.66, -0.13, 0.13, 0.02)
    lathe(a, 'yellow', (0, 0.54, 0.13), (0, 0, 1), [(0.13, 0), (0.17, 0.02), (0.17, 0.52), (0.12, 0.58), (0.03, 0.6)], 14)
    lathe(a, 'yellow', (0, 0.54, -0.13), (0, 0, -1), [(0.11, 0), (0.13, 0.02), (0.13, 0.26), (0.03, 0.3)], 14)
    B2(a, 'red', -0.05, 0.05, 0.66, 0.76, -0.05, 0.05)


def motor(a, x0, x1, y, z, r, col='blue'):
    lathe(a, col, (x0, y, z), (1, 0, 0), [(r * 0.5, 0), (r * 0.96, 0.05), (r * 0.96, x1 - x0 - 0.22), (r * 1.02, x1 - x0 - 0.2), (r * 1.02, x1 - x0 - 0.02), (r * 0.5, x1 - x0)], 20)
    for k in range(12):
        t = 2 * PI * k / 12
        beam(a, col, (x0 + 0.12, y + r * math.sin(t), z + r * math.cos(t)), (x1 - 0.28, y + r * math.sin(t), z + r * math.cos(t)), 0.03, 0.08, up=(0, math.sin(t), math.cos(t)))
    B2(a, col, (x0 + x1) / 2 - 0.2, (x0 + x1) / 2 + 0.2, y + r * 0.8, y + r * 1.35, z - 0.18, z + 0.18, 0.02)


def kit_pump(a):
    a.node = 'pump_skid'
    B2(a, 'dgrey', -2.1, 2.2, 0, 0.2, -0.62, 0.62, 0.02)
    lathe(a, 'grey', (-1.55, 0.75, 0), (1, 0, 0), [(0.2, 0), (0.24, 0.05), (0.46, 0.12), (0.5, 0.3), (0.46, 0.52), (0.26, 0.6), (0.2, 0.95)], 20)
    site.flange(a, (-1.72, 0.75, 0), (1, 0, 0), 0.15, 0.04, 'steel', 8, 14)
    rod(a, 'grey', (-1.72, 0.75, 0), (-1.5, 0.75, 0), 0.15, 14)
    rod(a, 'grey', (-1.2, 1.1, 0), (-1.2, 1.46, 0), 0.12, 14)
    site.flange(a, (-1.2, 1.48, 0), (0, 1, 0), 0.12, 0.035, 'steel', 8, 14)
    B2(a, 'dgrey', -1.45, -0.7, 0.2, 0.4, -0.3, 0.3)
    B2(a, 'yellow', -0.62, 0.02, 0.45, 1.05, -0.24, 0.24, 0.06)
    motor(a, 0.05, 1.95, 0.8, 0, 0.42)
    for x in (0.4, 1.55):
        B2(a, 'dgrey', x - 0.12, x + 0.12, 0.2, 0.5, -0.4, 0.4)
    site.gauge(a, (-1.55, 1.2, 0.2), (0, 0, 1), 0.12)


def kit_sea_pump(a):
    a.node = 'sea_pump'
    lathe(a, 'dgrey', (0, -0.6, 0), (0, 1, 0), [(0.36, 0), (0.36, 0.6), (0.6, 0.61), (0.6, 0.69), (0.34, 0.7)], 18)
    for k in range(8):
        t = 2 * PI * k / 8
        rod(a, 'steel', (0.5 * math.cos(t), 0.09, 0.5 * math.sin(t)), (0.5 * math.cos(t), 0.14, 0.5 * math.sin(t)), 0.03, 6, caps=True)
    lathe(a, 'teal', (0, 0.1, 0), (0, 1, 0), [(0.33, 0), (0.33, 0.7), (0.28, 0.8), (0.28, 1.35), (0.45, 1.36), (0.45, 1.42)], 18)
    rod(a, 'teal', (0, 1.05, -0.2), (0, 1.05, -0.5), 0.15, 14)
    site.flange(a, (0, 1.05, -0.5), (0, 0, 1), 0.15, 0.04, 'steel', 8, 14)
    lathe(a, 'blue', (0, 1.52, 0), (0, 1, 0), [(0.42, 0), (0.42, 0.06), (0.36, 0.08), (0.36, 1.1), (0.42, 1.12), (0.42, 1.3), (0.3, 1.38), (0.05, 1.42)], 18)
    for k in range(10):
        t = 2 * PI * k / 10
        beam(a, 'blue', (0.38 * math.cos(t), 1.64, 0.38 * math.sin(t)), (0.38 * math.cos(t), 2.58, 0.38 * math.sin(t)), 0.03, 0.05)
    B2(a, 'blue', 0.34, 0.6, 1.9, 2.3, -0.16, 0.16, 0.02)


def kit_gen(a):
    a.node = 'gen_set'
    B2(a, 'dgrey', -3.0, 3.0, 0, 0.25, -1.3, 1.3)
    B2(a, 'white', -3.0, 3.0, 0.25, 3.0, -1.25, 1.25, 0.05)
    B2(a, 'teal', -3.02, 3.02, 2.45, 2.7, -1.27, 1.27)
    for s in (-1, 1):
        for x in (-2.2, -0.9, 0.4, 1.7):
            B2(a, 'lgrey', x - 0.55, x + 0.55, 0.4, 2.35, s * 1.25 - 0.02, s * 1.25 + 0.02)
            B2(a, 'dark', x + 0.38, x + 0.45, 1.3, 1.5, s * 1.25 - 0.05, s * 1.25 + 0.05)
            for k in range(5 if x in (-0.9, 1.7) else 0):
                B2(a, 'dark', x - 0.4, x + 0.3, 1.5 + 0.13 * k, 1.57 + 0.13 * k, s * 1.25 - 0.035, s * 1.25 + 0.035)
    B2(a, 'dark', -3.04, -3.0, 0.7, 2.2, -0.9, 0.9)
    B2(a, 'lgrey', -2.3, -1.0, 3.0, 6.95, -0.6, 0.6)  # air duct
    cyl(a, 'steel', (2.0, 4.95, 0), 0.42, 4.0, seg=16, caps=False)
    lathe(a, 'dgrey', (2.0, 3.0, 0), (0, 1, 0), [(0.6, 0), (0.6, 0.15), (0.43, 0.3)], 16)


def kit_cooler(a):
    a.node = 'cooler_bay'
    for x in (-1.85, 1.85):
        for z in (-3.7, 0.0, 3.7):
            B2(a, 'frame', x - 0.09, x + 0.09, 0, 3.0, z - 0.09, z + 0.09)
        for z in (-3.7, 0.0):
            rod(a, 'frame', (x, 0.4, z), (x, 2.9, z + 3.7), 0.04, 6)
    # tubes below, the box above them, on top the two rings in which the fans turn: they draw the air past the tubes
    B2(a, 'dark', -1.93, 1.93, 3.24, 3.28, -3.85, 3.85)
    for k in range(13):
        x = -1.8 + 0.3 * k
        rod(a, 'silver', (x, 3.16, -3.84), (x, 3.16, 3.84), 0.05, 6)
    for x in (-2.0, 2.0):
        B2(a, 'lgrey', x - 0.05, x + 0.05, 3.0, 4.1, -4.0, 4.0)
    B2(a, 'lgrey', -2.0, 2.0, 4.04, 4.1, -4.0, 4.0)
    for z in (-4.0, 4.0):
        B2(a, 'grey', -1.95, 1.95, 3.0, 3.52, z - 0.16, z + 0.16, 0.02)  # header boxes
        B2(a, 'lgrey', -2.0, 2.0, 3.52, 4.04, z - 0.03, z + 0.03)
        for x in (-1.2, 1.2):
            rod(a, 'grey', (x, 3.52, z), (x, 4.3, z), 0.1, 10)
    for z in (-2.0, 2.0):
        lathe(a, 'dark', (0, 4.104, z), (0, 1, 0), [(1.55, 0), (0.01, 0.002)], 28, caps=False)
        lathe(a, 'yellow', (0, 4.1, z), (0, 1, 0), [(1.66, 0), (1.60, 0.02), (1.60, 0.47), (1.52, 0.47), (1.52, 0.004)], 28, caps=False)
        cyl(a, 'blue', (0, 2.1, z), 0.24, 0.7, seg=14)
        rod(a, 'grey', (0, 2.45, z), (0, 3.2, z), 0.05, 8)
        beam(a, 'frame', (-1.85, 2.4, z), (1.85, 2.4, z), 0.1, 0.14)


def kit_anode(a):
    a.node = 'anode'
    B2(a, 'silver', -0.9, 0.9, -0.1, 0.1, -0.1, 0.1)
    for x in (-0.7, 0.7):
        B2(a, 'dgrey', x - 0.03, x + 0.03, -0.45, 0, -0.03, 0.03)


def main():
    rig.DETAILS.clear()
    rig._POSTS.clear()
    m = Asset(ground=False, seed=33)
    for fn in (build_jacket, build_landing, build_decks, build_wells, build_utility, build_main, build_upper, build_quarters):
        fn(m)
    for p in m.prims:  # few quads: one node each
        if p.mat in ('Site_Window', 'Lamp', 'Glass_Clear'):
            p.node = 'static'
    rays = 6 if os.environ.get('QUICK') else 26
    main_out = bake(m, ao_dist=2.4, ao_strength=0.8, dust=0.0, top_dust=0.05, rays=rays)
    k = Asset(ground=False, seed=5)
    for fn in (kit_tree, kit_valve, kit_pump, kit_sea_pump, kit_gen, kit_cooler, kit_anode):
        fn(k)
    kit_out, tris = {}, {}
    for name in KIT:
        sub = Asset(ground=False)
        sub.prims = [p for p in k.prims if p.node == name]
        kit_out.update(bake(sub, ao_dist=1.2, dust=0.0, top_dust=0.05, rays=rays))
        tris[name] = sum(sub.tris.values())
    t_main = write_glb(os.path.join(OUT, 'platform_main.glb'), main_out)
    t_kit = write_glb(os.path.join(OUT, 'platform_kit.glb'), kit_out)
    shared = json.load(open(os.path.join(MODELS, 'rig_details.json')))['kits']
    rigkit = json.load(open(os.path.join(OUT, 'jackup_details.json')))['kits']
    head = {'schema': 'use.rig-details/1', 'units': 'm', 'class': 'C (illustrative)', 'source': 'prototype/tools/blender/build_platform.py',
            'placement': '[x, y, z, qx, qy, qz, qw, uniformScale] in three.js coordinates', 'lowest': -80}
    own, fit = {}, {}
    for n, inst in sorted(rig.DETAILS.items()):
        if n in KIT:
            own[n] = {'description': KIT[n], 'nominalPipeRadius': None, 'shadow': n != 'anode', 'trianglesPerInstance': tris[n], 'instances': inst}
        else:
            fit[n] = {**{q: shared[n][q] for q in ('description', 'nominalPipeRadius', 'shadow', 'trianglesPerInstance')}, 'instances': inst}
    missing = set(KIT) - set(own)
    if missing:
        raise SystemExit(f'kit parts without a place: {sorted(missing)}')
    lent = {n: {**{q: rigkit[n][q] for q in ('description', 'nominalPipeRadius', 'shadow', 'trianglesPerInstance')}, 'instances': inst} for n, inst in sorted(SHARED.items())}
    site.write_json('platform_details.json', {**head, 'kitFile': 'platform_kit.glb', 'kits': own})
    site.write_json('platform_shared.json', {**head, 'kitFile': 'offshore_kit.glb', 'kits': lent})
    site.write_json('platform_fittings.json', {**head, 'kitFile': 'detail_kit.glb', 'kits': fit})
    drawn = lambda kits: sum(v['trianglesPerInstance'] * len(v['instances']) for v in kits.values())  # noqa: E731
    LAYOUT.update({
        'crewPivots': json.load(open(os.path.join(MODELS, 'site_layout.json')))['crewPivots'],
        'outline': [list(p) for p in rect(X0, X1, -ZE, ZE)], 'boatLanding': BOAT, 'roof': ROOF,
        'legs': [[x, s * LEGZ] for x in LEGX for s in (-1, 1)], 'legsAtSea': [[round(leg(x, s, SEA).x, 3), round(leg(x, s, SEA).z, 3)] for x in LEGX for s in (-1, 1)],
        'legsAtSeabed': [[round(leg(x, s, SEABED).x, 3), round(leg(x, s, SEABED).z, 3)] for x in LEGX for s in (-1, 1)], 'jacketTop': TOP, 'wells': [list(w) for w in WELLS],
        'cranes': [{'pedestal': [x, CRANE_Y, z], 'yaw': round(yaw, 4), 'lift': lift, 'foot': list(ju.BOOM_FOOT), 'boom': ju.BOOM_L} for x, z, yaw, lift in CRANES],
        'landing': list(LANDING),
        'triangles': {'platform_main': t_main, 'platform_kit': t_kit, 'kit_drawn': drawn(own), 'shared_drawn': drawn(lent), 'fittings_drawn': drawn(fit)},
    })
    site.write_json('platform_layout.json', LAYOUT)
    print(LAYOUT['triangles'], {f: round(os.path.getsize(os.path.join(OUT, f)) / 1e6, 2) for f in ('platform_main.glb', 'platform_kit.glb')})
    zones = {}
    for (n, _), t in m.tris.items():
        zones[n] = zones.get(n, 0) + t
    print(dict(sorted(zones.items(), key=lambda v: -v[1])), len(main_out), 'meshes')
    print({n: (len(v['instances']), v['trianglesPerInstance']) for n, v in {**own, **lent, **fit}.items()})


if __name__ == '__main__':
    main()
