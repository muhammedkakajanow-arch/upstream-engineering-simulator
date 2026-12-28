"""Test separator on the lower deck of the production platform (ROADMAP 1h.7d): a vessel that can be opened, with the
valves, gauges and meters that belong to it. Counted like the platform it stands on (build_platform.py).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_e.py [output_dir]   # default public/assets3d/equipment

Output: test_separator.glb and .json (schema use.equipment/1, equip_info.py); replaces far_test_separator of
platform_main.glb. The part `cover` is the front of the shell: a lesson takes it away. The liquids inside are drawn by
the app (src/scene/offshore/separatorLesson.js); it reads the shape of the inside from `flow` of the .json file.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). A generic vessel with the right working principle; no dimension is a
specification, no manufacturer's product is reproduced, no third-party geometry is used.
"""
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
OUT = os.path.abspath(_args[0]) if _args else os.path.normpath(os.path.join(HERE, '../../public/assets3d/equipment'))
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0], OUT]  # build_rig reads its output directory at import time

import bpy  # noqa: E402,F401  (must precede mathutils)

from hero_mesh import NX, NZ, PI, X, Y, Z, Hero, vec  # noqa: E402

WHITE, GREY, STEEL, RUB, RED = 'Paint_White', 'Paint_Grey', 'Steel_Bare', 'Rubber', 'Paint_Red'
OIL, GAS, WATER = 'Line_Oil', 'Paint_Yellow', 'Paint_Green'

# --- shared with the simple twin in build_platform.py: axis of the vessel, its ends, its radius
YC, ZC, R = 1.75, 7.0, 0.78
XA, XB, HEAD = -19.35, -24.55, 0.35  # cylinder from the inlet to the outlet end, depth of the round ends
WEIR = -22.90
FRONT = 5.80  # line of the valves in front of the vessel
LOW = 0.55  # height of the liquid lines
TOP = 3.05  # height of the gas line
WATER_AT, OIL_AT, GAS_AT = -22.30, -23.90, -23.40
WATER_VALVE, OIL_VALVE, GAS_VALVE = (-20.70, LOW, FRONT), (-25.00, LOW, FRONT), (-21.95, TOP, ZC)
INLET_VALVE, VENT_VALVE = (-18.25, 1.70, ZC), (-24.10, TOP, ZC)

RI = R - 0.022
CUT = math.radians(62)  # the opening reaches as far above and below the middle
OPEN = (XA - 0.2, XB + 0.2)
GLASS = {'border': -21.55, 'oil': -23.62}


def shell(h, mat, r, a0, a1, x0, x1, n, inward=False):
    """Part of the cylinder wall between two angles; 0 points to the front (-z), PI/2 upwards."""
    prof = [(YC + r * math.sin(a0 + (a1 - a0) * k / n), ZC - r * math.cos(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
    xs = [x0 + (x1 - x0) * k / 6 for k in range(7)]
    verts = [(x, y, z) for x in xs for y, z in prof]
    m = n + 1
    faces = []
    for i in range(6):
        for k in range(n):
            f = [i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k]
            faces.append(f)
    # which way do they look? turned by hand, for the shape is open
    P = [vec(verts[j]) for j in faces[0]]
    nrm = _cross(P[1] - P[0], P[2] - P[0])
    out = P[0] - vec((P[0][0], YC, ZC))
    if (float(nrm @ out) < 0) != inward:
        faces = [f[::-1] for f in faces]
    uv = [[(verts[j][0], r * math.atan2(verts[j][1] - YC, ZC - verts[j][2])) for j in f] for f in faces]
    h.add(mat, verts, faces, uv, 60, solid=False)


def _cross(a, b):
    return vec((a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]))


def control_valve(h, name, c, along, r, line):
    """Control valve with a diaphragm on top; the stem with its red mark goes up when it opens (move `name`)."""
    x, y, z = c
    h.lathe(GREY, c, along, [(r * 1.05, -0.15), (r * 1.35, -0.11), (r * 1.75, -0.05), (r * 1.85, 0.0), (r * 1.75, 0.05), (r * 1.35, 0.11), (r * 1.05, 0.15)], 16, caps=False)
    for s in (-1, 1):
        h.joint(line, vec(c) + vec(along) * s * 0.185, along, r, r * 1.85, 0.018, 6, 14, hub=0, plain=True)
    h.disc(GREY, c, Y, r * 1.15, r * 1.2, r * 1.2 + 0.07, 14, 0.006)
    b = r * 1.2 + 0.07
    h.bolts(STEEL, (x, y + b, z), Y, r * 0.95, 6, 0.008, 0.014)
    for s in (-1, 1):
        o = vec(along) * s * 0.055
        h.bar(GREY, vec((x, y + b, z)) + o, vec((x, y + b + 0.17, z)) + o, 0.022, 0.014)
    h.lathe(RED, (x, y + b + 0.17, z), Y, [(0.045, 0.0), (0.075, 0.012), (0.145, 0.045), (0.155, 0.055), (0.155, 0.068), (0.145, 0.078), (0.09, 0.12), (0.035, 0.135)], 22, caps='end')
    h.bolts(STEEL, (x, y + b + 0.17 + 0.068, z), Y, 0.15, 10, 0.006, 0.008)
    h.rod(STEEL, (x, y + b + 0.30, z), (x, y + b + 0.34, z), 0.012, 6)
    # the scale beside the stem
    face = vec((0, 0, -1)) if abs(along[2]) < 0.5 else vec((-1, 0, 0))
    q = vec((x, y + b + 0.085, z)) + face * 0.024 + vec(along) * 0.03
    h.bar(WHITE, q - vec((0, 0.045, 0)), q + vec((0, 0.045, 0)), 0.022, 0.003, up=face)
    for k in range(5):
        p = q + vec((0, -0.035 + 0.0175 * k, 0)) + face * 0.002
        h.bar(RUB, p - vec(along) * 0.008, p + vec(along) * 0.008, 0.002, 0.0015, up=face)
    with h.move(name, 'slide', (x, y + b + 0.05, z), Y, [0.0, 0.07]):
        h.rod(STEEL, (x, y + b - 0.02, z), (x, y + b + 0.10, z), 0.009, 7)
        p = vec((x, y + b + 0.05, z)) + face * 0.022
        h.disc(STEEL, (x, y + b + 0.05, z), Y, 0.02, -0.008, 0.008, 8)
        h.bar(RED, p - vec(along) * 0.022, p + vec(along) * 0.022, 0.010, 0.006, up=face)


def shut_valve(h, name, c, along, r, line, can):
    """On-off valve: a ball in a round body, a spring in a long can that closes it, a yellow mark on top (move `name`): along the line it is open."""
    x, y, z = c
    h.lathe(STEEL, c, along, [(r * 1.1, -0.16), (r * 1.7, -0.10), (r * 1.85, -0.04), (r * 1.85, 0.04), (r * 1.7, 0.10), (r * 1.1, 0.16)], 18, caps=False)
    for s in (-1, 1):
        h.joint(line, vec(c) + vec(along) * s * 0.19, along, r, r * 1.75, 0.02, 8, 16, hub=0, plain=True)
    h.disc(STEEL, c, Y, 0.04, r * 1.7, r * 1.7 + 0.09, 10)
    b = y + r * 1.7 + 0.09
    side = vec((0, 0, 1)) if abs(along[2]) < 0.5 else vec((1, 0, 0))
    C = vec((x, b + 0.07, z))
    h.box(GREY, tuple(C), (0.13, 0.14, 0.13), 0.008)
    h.lathe(GREY, tuple(C + side * 0.065), tuple(side), [(0.06, 0), (0.062, 0.02), (0.075, 0.025), (0.075, can), (0.055, can + 0.03)], 16, caps='end')
    h.lathe(GREY, tuple(C - side * 0.065), tuple(-side), [(0.05, 0), (0.058, 0.02), (0.058, 0.17), (0.04, 0.19)], 14, caps='end')
    h.disc(STEEL, (x, b + 0.14, z), Y, 0.035, 0, 0.012, 10)
    top = (x, b + 0.152, z)
    with h.move(name, 'lever', top, Y, [0.0, round(PI / 2, 4)]):
        h.disc(STEEL, top, Y, 0.022, 0, 0.022, 8)
        a = side  # closed: across the line
        h.bar(GAS, vec(top) + vec((0, 0.027, 0)) - a * 0.085, vec(top) + vec((0, 0.027, 0)) + a * 0.085, 0.034, 0.010)


def meter(h, name, c, along, r, line, face):
    """Flow meter in the line with a round dial."""
    x, y, z = c
    h.lathe(GREY, c, along, [(r * 1.02, -0.12), (r * 1.5, -0.10), (r * 1.5, 0.10), (r * 1.02, 0.12)], 16, caps=False)
    for s in (-1, 1):
        h.joint(line, vec(c) + vec(along) * s * 0.145, along, r, r * 1.8, 0.016, 6, 14, hub=0, plain=True)
    h.gauge(name, (x, y + r * 1.45, z), face, 0.085, 0.05, dial=WHITE)


def level_glass(h, x):
    """Column beside the wall in which the liquid stands as high as inside. The app draws what stands in it."""
    z, y0, y1 = 6.10, 1.10, 2.40
    for y, a in ((y0 - 0.03, -CUT - 0.16), (y1 + 0.03, CUT + 0.16)):
        yy, zz = YC + R * math.sin(a), ZC - R * math.cos(a)
        h.tube(GREY, [(x, yy, zz + 0.02), (x, yy, (zz + z) / 2 + 0.05), (x, y, (zz + z) / 2 - 0.05), (x, y, z)], 0.02, 8, 0.05, 2)
        h.box(STEEL, (x, y, z), (0.07, 0.06, 0.07), 0.006)
    h.box(GREY, (x, (y0 + y1) / 2, z + 0.028), (0.10, y1 - y0, 0.012), 0.002)
    for s in (-1, 1):
        h.box(STEEL, (x + s * 0.04, (y0 + y1) / 2, z + 0.004), (0.016, y1 - y0, 0.04), 0.002)
    for k in range(11):
        y = YC - RI + 2 * RI * (0.1 + 0.08 * k)
        if y0 + 0.02 < y < y1 - 0.02:
            h.box(WHITE, (x + (0.078 if k % 5 else 0.085), y, z - 0.004), (0.03 if k % 5 else 0.045, 0.006, 0.006))


def test_separator(out):
    h = Hero('test_separator', 'Test separator that can be opened', floor=0.0)
    h.occ = [((-27.0, 6.9, 0.0), (-15.0, 7.0, 14.0))]
    up, dn = CUT, -CUT
    # --- shell: outside white, inside grey; the front of it is a part of its own
    with h.on(tag='shell'):
        shell(h, WHITE, R, up, 2 * PI + dn, XA, XB, 26)
        shell(h, GREY, RI, up, 2 * PI + dn, XA, XB, 26, inward=True)
        for x0, x1 in ((XA, OPEN[0]), (OPEN[1], XB)):
            shell(h, WHITE, R, dn, up, x0, x1, 12)
            shell(h, GREY, RI, dn, up, x0, x1, 12, inward=True)
        for a in (up, dn):  # the cut edges
            y, z = YC + (R - 0.013) * math.sin(a), ZC - (R - 0.013) * math.cos(a)
            h.bar(RED, (OPEN[0], y, z), (OPEN[1], y, z), 0.016, 0.014, up=(0, math.sin(a), -math.cos(a)))
        for x in OPEN:
            h.ringbar(RED, (x, YC, ZC), X, R - 0.016, 0.009, 14, 5, math.radians(-62), math.radians(62), start=NZ)
        for s, x in ((1, XA), (-1, XB)):  # round ends
            e = [(math.cos(t) * R, math.sin(t) * HEAD) for t in [PI / 2 * k / 6 for k in range(7)]]
            h.lathe(WHITE, (x, YC, ZC), (s, 0, 0), e, 30, caps=False, smooth=70)
            i = [(math.cos(t) * RI, math.sin(t) * (HEAD - 0.022)) for t in [PI / 2 * k / 5 for k in range(6)]]
            _inside(h, GREY, (x, YC, ZC), s, i, 24)
            h.ringbar(GREY, (x, YC, ZC), X, RI, 0.010, 26, 4)  # weld inside
            h.lathe(WHITE, (x, YC, ZC), X, [(R + 0.002, -0.02), (R + 0.007, -0.012), (R + 0.007, 0.012), (R + 0.002, 0.02)], 30, caps=False)  # weld
    with h.on(tag='cover'), h.move('cover', 'static', ((XA + XB) / 2, YC, ZC - R), Y, None):
        shell(h, WHITE, R, dn, up, OPEN[0], OPEN[1], 14)
    # --- saddles
    for x in (-20.35, -23.05):
        h.cast(GREY, [(ZC - 0.62, 0.02), (ZC + 0.62, 0.02), (ZC + 0.62, 0.4), (ZC + 0.7, YC - 0.42)] + [(ZC + math.cos(t) * (R + 0.004), YC + math.sin(t) * (R + 0.004)) for t in [-0.5 - (PI - 1.0) * k / 8 for k in range(9)]] + [(ZC - 0.7, YC - 0.42), (ZC - 0.62, 0.4)], x - 0.05, x + 0.05, 'x', 0, 1, 0.004)
        h.box(GREY, (x, 0.012, ZC), (0.32, 0.024, 1.4))
        for z in (ZC - 0.6, ZC + 0.6):
            for s in (-1, 1):
                h.nut(STEEL, (x + s * 0.11, 0.024, z), Y, 0.018, 0.02)
    # --- inside: plate against the stream, weir, mist catcher, crosses over the outlets
    with h.on(tag='inside'):
        h.lathe(STEEL, (-19.86, 1.70, ZC), X, [(0.30, 0.10), (0.24, 0.03), (0.12, 0.004), (0.001, 0.0), (0.001, -0.012), (0.12, -0.008), (0.245, 0.018), (0.308, 0.092)], 16, caps=False, loop=True)
        for s in (-1, 1):
            h.bar(STEEL, (-19.86, 1.70 + s * 0.2, ZC + 0.1), (-19.45, 1.70 + s * 0.2, ZC + 0.1), 0.03, 0.008)
        top = YC - RI + 2 * RI * 0.55
        zz = [ZC + math.sqrt(max(0.0, RI * RI - (y - YC) ** 2)) for y in (top,)][0]
        h.cast(STEEL, [(2 * ZC - zz, top), (zz, top)] + [(ZC + math.cos(t) * (RI - 0.001), YC + math.sin(t) * (RI - 0.001)) for t in [math.asin((top - YC) / RI) - (PI + 2 * math.asin((top - YC) / RI)) * k / 14 for k in range(1, 14)]], WEIR - 0.008, WEIR + 0.008, 'x')
        h.box(STEEL, (GAS_AT, 2.30, ZC), (0.72, 0.012, 0.86))
        for k in range(13):
            h.bar(STEEL, (GAS_AT - 0.33 + 0.055 * k, 2.30, ZC - 0.42), (GAS_AT - 0.33 + 0.055 * k, 2.30, ZC + 0.42), 0.006, 0.12, up=(0.35, 1, 0))
        h.box(STEEL, (GAS_AT, 2.37, ZC), (0.72, 0.008, 0.80))
        for x in (WATER_AT, OIL_AT):
            for a in (0, PI / 2):
                d = vec((math.cos(a), 0, math.sin(a))) * 0.09
                h.bar(STEEL, vec((x, YC - RI + 0.05, ZC)) - d, vec((x, YC - RI + 0.05, ZC)) + d, 0.006, 0.08)
    # --- inlet with its shutdown valve
    r = 0.13
    h.tube(OIL, [(-18.95, 1.70, ZC), (-18.45, 1.70, ZC)], r, 16)
    h.lathe(WHITE, (-19.02, 1.70, ZC), X, [(0.2, -0.01), (0.17, 0.03), (0.135, 0.05)], 18, caps=False)
    shut_valve(h, 'inlet', INLET_VALVE, X, r, OIL, 0.42)
    # --- liquid outlets: down, to the front, along the row of valves, through the deck
    for x, mat, valve, m, end, name in ((WATER_AT, WATER, WATER_VALVE, -21.50, -20.12, 'water'), (OIL_AT, OIL, OIL_VALVE, -24.42, -25.48, 'oil')):
        r = 0.055
        h.lathe(WHITE, (x, YC - R + 0.01, ZC), (0, -1, 0), [(0.095, 0), (0.075, 0.03), (0.058, 0.05)], 14, caps=False)
        h.tube(mat, [(x, YC - R, ZC), (x, LOW, ZC), (x, LOW, FRONT), (end, LOW, FRONT), (end, -0.02, FRONT)], r, 12, 0.13, 3)
        h.lathe(GREY, (end, 0.0, FRONT), Y, [(0.11, 0), (0.11, 0.014), (0.06, 0.018)], 14, caps='start')
        meter(h, 'flow_' + name, (m, LOW, FRONT), X, r, mat, NZ)
        control_valve(h, name, valve, X, r, mat)
        for q in ((m + valve[0]) / 2, valve[0] + (0.34 if name == 'water' else -0.30)):  # supports
            h.bar(GREY, (q, 0.0, FRONT), (q, LOW - r, FRONT), 0.05, 0.05)
            h.box(GREY, (q, 0.008, FRONT), (0.14, 0.016, 0.14))
    # --- gas: up out of the mist catcher, over the vessel through meter and valve, then as before; branch with the valve that lets the pressure go
    r = 0.08
    h.lathe(WHITE, (GAS_AT, YC + R - 0.01, ZC), Y, [(0.13, 0), (0.105, 0.035), (0.083, 0.06)], 16, caps=False)
    h.tube(GAS, [(GAS_AT, YC + R, ZC), (GAS_AT, TOP, ZC), (-21.2, TOP, ZC), (-21.2, 5.4, ZC), (-21.2, 5.4, 4.2), (GAS_AT, 5.4, 4.2), (GAS_AT, 6.9, 4.2)], r, 14, 0.24, 4)
    meter(h, 'flow_gas', (-22.78, TOP, ZC), X, r, GAS, NZ)
    control_valve(h, 'gas', GAS_VALVE, X, r, GAS)
    h.tube(GAS, [(GAS_AT + 0.22, TOP, ZC), (-24.62, TOP, ZC), (-24.62, 6.9, ZC)], 0.06, 12, 0.18, 3)
    shut_valve(h, 'vent', VENT_VALVE, X, 0.06, GAS, 0.24)
    # --- relief valve and gauge on top
    x = -20.15
    h.joint(WHITE, (x, YC + R + 0.09, ZC), Y, 0.055, 0.105, 0.018, 6, 14, hub=0.05)
    h.lathe(STEEL, (x, YC + R + 0.12, ZC), Y, [(0.055, 0), (0.085, 0.04), (0.085, 0.13), (0.055, 0.17), (0.05, 0.2), (0.05, 0.42), (0.03, 0.45), (0.022, 0.5)], 14, caps='end')
    h.tube(GAS, [(x + 0.05, YC + R + 0.21, ZC), (-19.72, YC + R + 0.21, ZC), (-19.72, 6.9, ZC)], 0.06, 12, 0.16, 3)
    h.gauge('pressure', (-20.75, YC + R - 0.005, ZC), NZ, 0.14, 0.10, dial=WHITE, band=(0.4, 0.6))
    for name in GLASS:
        level_glass(h, GLASS[name])
    # --- manhole at the free end, plate with a name
    h.blind(WHITE, (XB - HEAD + 0.03, YC, ZC), NX, 0.18, 0.27, 0.02, 12, 20)
    mid = lambda c, dy: [c[0], c[1] + dy, c[2]]  # noqa: E731
    h.anchors.update({
        'vessel': [-21.9, 2.62, 6.75], 'inlet': mid(INLET_VALVE, 0.42), 'weir': [WEIR, 1.86, 6.5], 'gas_space': [-21.4, 2.25, 6.5], 'gas_valve': mid(GAS_VALVE, 0.46), 'oil_valve': mid(OIL_VALVE, 0.42), 'water_valve': mid(WATER_VALVE, 0.42),
        'glass': [GLASS['border'], 2.42, 6.05], 'oil_glass': [GLASS['oil'], 2.42, 6.05], 'gauge': [-20.95, 2.75, 6.8], 'meters': [-21.5, 0.86, 5.72], 'relief': [x, 3.0, 6.9], 'vent': mid(VENT_VALVE, 0.40),
    })
    h.view = {'az': PI, 'el': 0.2, 'dist': 7.0, 'target': [-21.9, 1.85, 6.6]}
    h.extra = {'flow': {'axis': [YC, ZC], 'radius': round(RI, 3), 'ends': [XA + 0.12, XB - 0.12], 'open': list(OPEN), 'weir': [WEIR, round(top, 3)], 'inlet': [-19.45, 1.70, ZC], 'plate': [-19.86, 1.70, ZC], 'glass': GLASS, 'glassAt': [6.092, 1.10, 2.40],
                        'gas': [[GAS_AT, YC + R, ZC], [GAS_AT, TOP, ZC], [-21.2, TOP, ZC], [-21.2, 5.4, ZC]], 'vent': [[GAS_AT, TOP, ZC], [-24.62, TOP, ZC], [-24.62, 6.0, ZC]],
                        'oil': [[OIL_AT, YC - R, ZC], [OIL_AT, LOW, ZC], [OIL_AT, LOW, FRONT], [-25.48, LOW, FRONT], [-25.48, 0.0, FRONT]], 'water': [[WATER_AT, YC - R, ZC], [WATER_AT, LOW, ZC], [WATER_AT, LOW, FRONT], [-20.12, LOW, FRONT], [-20.12, 0.0, FRONT]],
                        'feed': [[-17.4, 3.6, ZC + 0.2], [-17.4, 1.70, ZC], [-19.1, 1.70, ZC]]}}
    return h.finish(out, refine=0.12)


def _inside(h, mat, c, s, prof, seg):
    """Inner face of a round end: the faces look into the vessel."""
    verts, m = [], seg
    for r, t in prof:
        verts += [(c[0] + s * t, c[1] + max(r, 1e-4) * math.cos(2 * PI * k / seg), c[2] + max(r, 1e-4) * math.sin(2 * PI * k / seg)) for k in range(seg)]
    faces = []
    for i in range(len(prof) - 1):
        for k in range(seg):
            f = [i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k]
            P = [vec(verts[j]) for j in f]
            if float(_cross(P[1] - P[0], P[2] - P[0]) @ (vec(c) - P[0])) < 0:
                f = f[::-1]
            faces.append(f)
    h.add(mat, verts, faces, None, 70, solid=False)


if __name__ == '__main__':
    test_separator(OUT)
