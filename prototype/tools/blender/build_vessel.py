"""Platform supply vessel of the offshore environment (ROADMAP 1g.5).

    python -I build_vessel.py <output_dir> [<models_dir>]
        # bpy pip wheel; ../../public/assets3d/offshore, and ../models beside it for the shared kit

Outputs (metres, x towards the bow, y up, z to starboard; the origin is amidships on the water line. src/scene/offshore/
layout.js says where the vessel lies; the program moves it with the waves):
    vessel_main.glb       hull, cargo deck with cargo, forecastle, accommodation, bridge, mast; the loads that a crane
                          can take are nodes of their own (load_box, load_basket, load_tank), each at the origin
    vessel_fittings.json  placements of the shared detail_kit.glb (rail posts, floodlights, drums)
    vessel_layout.json    key points for the runtime

ENGINEERING STATUS: every dimension, position and colour is ILLUSTRATIVE (Class C), chosen to look plausible for a
generic supply vessel: accommodation and bridge forward, long open cargo deck aft. Nothing is taken from a ship, a
yard, a class rule or a photograph, and nothing here may be used for marine or lifting work. Original geometry; no
third-party models, names or liveries.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_jackup as ju  # noqa: E402  (reads the directories first)
import numpy as np  # noqa: E402

import build_rig as rig  # noqa: E402
import build_site as site  # noqa: E402
import site_mesh as sm  # noqa: E402
from build_jackup import B2, MODELS, OUT, PI, Asset, box, plate, put, wall_lamp  # noqa: E402
from build_rig import beam, cyl, rail, rod, sphere  # noqa: E402
from site_mesh import bake, lathe, line, loft, prism, quad, tube, write_glb  # noqa: E402

DECK = 2.8  # cargo deck above the water line
FORE = 5.7  # forecastle deck
KEEL = -5.0
STERN, BOW = -36.0, 38.6
HOUSE = 11.0  # the raised forward part begins here
BEAM = 8.0
TIERS = [(5.7, 8.5, 12.0, 29.6, 6.8), (8.5, 11.3, 12.4, 28.6, 6.6), (11.3, 14.1, 13.2, 27.2, 6.2)]  # y0, y1, x0, x1, half width
BRIDGE = (14.1, 17.0, 14.0, 25.4, 5.9)

for name, h in {'navy': 0x1D3947, 'boot': 0x7A2E24, 'shipdeck': 0x4E6157, 'teal': 0x1F6F73, 'offwhite': 0xD9DAD4}.items():
    sm.PAL[name], sm.PAL_LIN[name] = h, sm.lin(h)

LAYOUT = ju.LAYOUT
LAYOUT.clear()
LAYOUT.update({'units': 'm', 'class': 'C (illustrative)', 'length': BOW - STERN, 'beam': 2 * BEAM, 'deck': DECK, 'keel': KEEL,
               'lamps': [], 'lowLamps': [], 'wallLamps': [], 'deckLights': [], 'smoke': []})


# ================================================================== hull
def line_of(y):
    """Bow at height y: where it begins to narrow, where the stem is, how full it is."""
    if y < 0:
        return 13.0 + 1.5 * y, 34.0 + 0.45 * y, 1.75
    k = min(y / FORE, 1.25)
    return 13.0 + 11.5 * k ** 0.8, 34.0 + 3.7 * k, 1.75 + 0.55 * min(k, 1.0)


def below(y):
    """Width of the hull below the water line, as a share of the width at the water line."""
    return float(np.interp(-y, [0, 2.0, 3.8, 4.6, 5.0], [1.0, 0.99, 0.95, 0.86, 0.70]))


def lift(x):
    """How much of its depth the hull keeps: it rises towards the stern and gives room to the thrusters."""
    return 1.0 if x > -24 else 1.0 - 0.66 * ((-24 - x) / 12.0) ** 1.5


def point(c, y):
    """Point of the shell (starboard). Column c <= 0: x aft of the bow; 0..1: along the bow. y as if the hull had its full depth."""
    x0, x1, p = line_of(y)
    w = BEAM * (below(y) if y < 0 else 1.0)
    if c <= 0:
        x = 13.0 + c if c < 0 else x0
        w *= 1.0 - 0.045 * max(0.0, (-31.0 - x) / 5.0) ** 2
        return x, (y * lift(x) if y < 0 else y), w
    return x0 + (x1 - x0) * c, y, w * max(0.0, 1.0 - c ** p) ** 0.72


def side(x, y):
    """Half width of the shell at x and height y at or above the water line."""
    x0, x1, p = line_of(y)
    return BEAM if x <= x0 else BEAM * max(0.0, 1.0 - min(1.0, (x - x0) / (x1 - x0)) ** p) ** 0.72


AFT = [v - 13.0 for v in (-36.0, -34.5, -33, -31, -29, -26.5, -24, -20, -15, -10, -5, 0, 5, HOUSE)]
FWD = [0.0, 0.15, 0.3, 0.44, 0.56, 0.67, 0.76, 0.84, 0.9, 0.945, 0.975, 0.993, 1.0]


def build_hull(a):
    a.node = 'hull'
    a.smooth = 32
    cols = AFT + FWD

    def shell(col, cs, ys, extra=False):
        for s in (-1, 1):
            rows = [[(x, y, s * w) for x, y, w in (point(c, y) for y in ys)] for c in cs]
            if extra:  # flat bottom to the middle line
                rows = [[(r[0][0], r[0][1], 0.0)] + r for r in rows]
            loft(a, col, rows, caps=False, closed=False, orient=(0, -0.2 if extra else 0, s))

    shell('boot', cols, [-5.0, -4.8, -4.4, -3.6, -2.0, 0.0, 0.35], True)
    shell('navy*', cols, [0.35, 1.1, 1.9, DECK])
    fore = [AFT[-1]] + FWD
    shell('navy*', fore, [DECK, 3.7, 4.7, FORE])
    # transom
    for col, ys in (('boot', [-5.0, -4.8, -4.4, -3.6, -2.0, 0.0, 0.35]), ('navy*', [0.35, 1.1, 1.9, DECK])):
        pts = [point(AFT[0], y) for y in ys]
        loft(a, col, [[(x, y, w) for x, y, w in pts], [(x, y, -w) for x, y, w in pts]], caps=False, closed=False, orient=(-1, 0, 0))
    # bulwark of the forecastle, higher towards the stem, with its cap
    bw = [c for c in FWD if c >= 0.3]
    top = [FORE + 0.95 + 0.6 * max(0.0, (c - 0.45) / 0.55) for c in bw]
    for s in (-1, 1):
        out = [[(x, y, s * w) for x, y, w in (point(c, FORE), point(c, t))] for c, t in zip(bw, top)]
        loft(a, 'navy*', out, caps=False, closed=False, orient=(0, 0, s))
        loft(a, 'lgrey', [[(p[0] - 0.12 * c, p[1], p[2] - s * 0.1 * (1 - c)) for p in r] for r, c in zip(out, bw)], caps=False, closed=False, orient=(0, 0, -s))
        for r0, r1 in zip(out, out[1:]):
            rod(a, 'offwhite', r0[1], r1[1], 0.09, 6)
        rod(a, 'offwhite', (out[0][0][0], FORE, out[0][0][2]), out[0][1], 0.09, 6)
        for r in out[1:-2]:  # stays inside
            q = (r[0][0] - 0.25, FORE, r[0][2] - s * 0.55)
            beam(a, 'lgrey', q, (r[1][0] - 0.08, r[1][1] - 0.1, r[1][2] - s * 0.1), 0.07, 0.16)
    a.smooth = None
    # white band above the water line, fenders, draught marks without numbers
    for s in (-1, 1):
        for y, r, x1 in ((2.35, 0.17, 26.0), (1.25, 0.13, 20.0)):
            pts = [(xx, y, s * (side(xx, y) + 0.05)) for xx in [-35.4, -33, -28, -18, -8, 2, 10, 15, 18, 20] + ([22, 24, 26] if x1 > 20 else [])]
            for p, q in zip(pts, pts[1:]):
                rod(a, 'rubber', p, q, r, 6)
        for k, xx in enumerate(np.arange(-32, 12, 5.5)):  # upright fenders
            rod(a, 'rubber', (xx, 0.5, s * (side(xx, 1) + 0.1)), (xx, 2.6, s * (side(xx, 2) + 0.1)), 0.16, 6)
        for xx in (-30.0, 24.0):
            for k in range(6):
                y = -0.6 + 0.4 * k
                w = side(xx, max(y, 0)) + 0.03
                quad(a, 'white', [(xx - 0.16, y, s * w), (xx + 0.16, y, s * w), (xx + 0.16, y + 0.09, s * w), (xx - 0.16, y + 0.09, s * w)], (0, 0, s), 0.03)
        # anchor in its pocket
        ax, ay = 33.0, 4.2
        w = side(ax, ay)
        cyl(a, 'dark', (ax, ay, s * (w - 0.06)), 0.5, 0.3, axis='z', seg=16)
        beam(a, 'dgrey', (ax + 0.1, ay + 0.1, s * (w + 0.12)), (ax + 0.1, ay - 1.1, s * (w - 0.02)), 0.2, 0.2)
        for d in (-1, 1):
            beam(a, 'dgrey', (ax + 0.1, ay - 1.15, s * (w + 0.02)), (ax + 0.1 + d * 0.62, ay - 0.55, s * (w + 0.12)), 0.24, 0.12)
    # below the water: tunnel thrusters forward, two turning thrusters aft, skeg
    for x in (22.0, 25.0):
        for s in (-1, 1):
            zz = side(x, 0) * below(-2.7) - 0.35
            cyl(a, 'dark', (x, -2.7, s * (zz - 0.1)), 0.95, 1.2, axis='z', seg=20)
            cyl(a, 'lgrey', (x, -2.7, s * (zz + 0.42)), 1.02, 0.14, axis='z', seg=20, caps=False)
    B2(a, 'boot', -30.0, -20.0, KEEL, -3.4, -0.25, 0.25)
    for s in (-1, 1):
        x, z, y = -32.2, s * 3.9, -3.6
        cyl(a, 'dgrey', (x, -2.6, z), 0.55, 1.8, seg=14)
        lathe(a, 'dgrey', (x - 1.3, y, z), (1, 0, 0), [(0.05, 0), (0.4, 0.35), (0.48, 1.2), (0.3, 2.3), (0.05, 2.7)], 14)
        lathe(a, 'yellow', (x - 0.9, y, z), (1, 0, 0), [(1.32, 0), (1.45, 0.3), (1.55, 1.0), (1.4, 1.08), (1.3, 0.5), (1.27, 0.02), (1.32, 0)], 24, caps=False)
        for k in range(4):
            t = PI / 4 + k * PI / 2
            c, sn = math.cos(t), math.sin(t)
            quad(a, 'amber', [(x - 0.6, y + 0.35 * c - 0.2 * sn, z + 0.35 * sn + 0.2 * c), (x - 0.35, y + 0.35 * c + 0.25 * sn, z + 0.35 * sn - 0.25 * c),
                              (x - 0.25, y + 1.22 * c + 0.4 * sn, z + 1.22 * sn - 0.4 * c), (x - 0.7, y + 1.22 * c - 0.35 * sn, z + 1.22 * sn + 0.35 * c)], (-1, 0, 0), 0.0)
            quad(a, 'amber', [(x - 0.6, y + 0.35 * c - 0.2 * sn, z + 0.35 * sn + 0.2 * c), (x - 0.35, y + 0.35 * c + 0.25 * sn, z + 0.35 * sn - 0.25 * c),
                              (x - 0.25, y + 1.22 * c + 0.4 * sn, z + 1.22 * sn - 0.4 * c), (x - 0.7, y + 1.22 * c - 0.35 * sn, z + 1.22 * sn + 0.35 * c)], (1, 0, 0), 0.0)
        beam(a, 'yellow', (x - 0.2, y, z - 1.35), (x - 0.2, y, z + 1.35), 0.14, 0.3)


# ================================================================== cargo deck
def build_deck(a):
    a.node = 'deck'
    aft = [point(c, DECK)[0::2] for c in AFT]
    plate(a, 'shipdeck*', [(x, -w) for x, w in aft] + [(x, w) for x, w in reversed(aft)], [], DECK, 2.0)
    # wooden sheathing between the cargo rails
    for k in range(26):
        z = -6.25 + k * 0.5
        cut = [-34.4, *(-34.4 + 9.1 * i + (k * 3.7) % 9.1 for i in range(5)), 9.4 + 1.2]
        for x0, x1 in zip(cut, cut[1:]):
            if x1 - x0 > 0.3:
                a.vary(0.13)
                B2(a, 'dwood', x0 + 0.01, x1 - 0.01, DECK, DECK + 0.09, z - 0.243, z + 0.243)
    a.shade = 1.0
    for s in (-1, 1):
        # bulwark of plate with stays, cap rail
        z = s * (BEAM - 0.12)
        for x0, x1 in ((-33.6, -20.5), (-19.0, -6.0), (-4.5, HOUSE)):  # freeing ports between
            B2(a, 'navy*', x0, x1, DECK, DECK + 1.25, z - 0.05, z + 0.05)
        B2(a, 'navy*', -33.6, HOUSE, DECK + 0.45, DECK + 1.25, z - 0.05, z + 0.05)
        rod(a, 'offwhite', (-33.7, DECK + 1.3, z), (HOUSE, DECK + 1.3, z), 0.09, 8)
        for x in np.arange(-33.0, HOUSE, 2.0):
            prism(a, 'lgrey', [(s * (BEAM - 0.17), DECK), (s * (BEAM - 0.65), DECK), (s * (BEAM - 0.17), DECK + 1.2)], 'x', x - 0.04, x + 0.04)
        # cargo rail: heavy pipe on posts, keeps the cargo off the walkway along the side
        zr = s * 6.75
        for y in (0.75, 1.45, 2.1):
            tube(a, 'yellow', [(-34.2, DECK + y, zr), (HOUSE - 0.6, DECK + y, zr)], 0.11 if y > 2 else 0.08, 8)
        for x in np.arange(-34.2, HOUSE, 2.92):
            beam(a, 'yellow', (x, DECK, zr), (x, DECK + 2.1, zr), 0.2, 0.2)
        for x in (-31.0, -12.0, 6.0):  # bitts on the side deck
            for d in (-0.35, 0.35):
                cyl(a, 'dgrey', (x + d, DECK + 0.4, s * 7.35), 0.13, 0.8, seg=10)
            B2(a, 'dgrey', x - 0.6, x + 0.6, DECK, DECK + 0.08, s * 7.35 - 0.25, s * 7.35 + 0.25)
    # stern: roller and gate posts
    cyl(a, 'steel', (-35.7, DECK - 0.1, 0), 0.42, 9.6, axis='z', seg=18)
    for s in (-1, 1):
        B2(a, 'navy*', -36.0, -34.2, DECK, DECK + 1.6, s * 5.1 - 0.25, s * 5.1 + 0.25, 0.05)
        B2(a, 'navy*', -35.9, -33.6, DECK, DECK + 1.25, min(s * 5.3, s * 7.7), min(s * 5.3, s * 7.7) + 2.4, 0.03)
    for z in (-4.0, -2.0, 0.0, 2.0, 4.0):
        beam(a, 'yellow', (-34.6, DECK, z), (-34.6, DECK + 1.1, z), 0.1)
    for y in (0.55, 1.1):
        rod(a, 'yellow', (-34.6, DECK + y, -5.0), (-34.6, DECK + y, 5.0), 0.05, 6)
    # two winches and a tank connection in front of the house
    for s in (-1, 1):
        x, z = 9.4, s * 4.3
        B2(a, 'dgrey', x - 0.8, x + 0.8, DECK, DECK + 0.3, z - 0.9, z + 0.9)
        cyl(a, 'steel', (x, DECK + 0.95, z), 0.42, 1.1, axis='z', seg=16)
        for d in (-0.6, 0.6):
            cyl(a, 'blue', (x, DECK + 0.95, z + d), 0.68, 0.07, axis='z', seg=18)
        B2(a, 'blue', x - 0.5, x + 0.5, DECK + 0.3, DECK + 1.1, z + s * 0.68, z + s * 1.0) if s > 0 else B2(a, 'blue', x - 0.5, x + 0.5, DECK + 0.3, DECK + 1.1, z - 1.0, z - 0.68)
        for k in range(4):  # hose connections amidships
            xx = -3.4 + 0.55 * k
            tube(a, ('dgrey', 'blue', 'olive', 'dred')[k], [(xx, DECK, s * 7.3), (xx, DECK + 0.85, s * 7.3), (xx, DECK + 0.85, s * 7.75)], 0.09, 8)
            cyl(a, 'silver', (xx, DECK + 0.85, s * 7.8), 0.17, 0.08, axis='z', seg=12)


def build_cargo(a):
    """Cargo that stays on deck; the places of the three loads for the crane are left free (LOADS)."""
    a.node = 'cargo'
    y = DECK + 0.09
    site.container(a, -29.5, 4.6, 'lgrey*', y=y, L=6.06)
    site.container(a, -29.5, 1.6, 'teal*', y=y, door=-1, L=6.06)
    site.container(a, -22.6, 4.6, 'green*', y=y, L=6.06)
    # tank frames
    for x, z, col in ((-29.8, -4.4, 'white'), (-29.8, -1.6, 'lgrey')):
        tank(a, x, y, z, col)
    # bundles of pipe with timber
    for z0, n, r, col in ((-4.6, 8, 0.12, 'rust'), (-2.0, 6, 0.16, 'dgrey')):
        for x in (-24.4, -19.6, -14.8):
            B2(a, 'wood', x - 0.08, x + 0.08, y, y + 0.14, z0 - 1.2, z0 + 1.2)
            for s in (-1, 1):
                beam(a, 'yellow', (x, y, z0 + s * 1.22), (x, y + 1.0, z0 + s * 1.22), 0.09)
        for k in range(3):
            m = n - (k % 2)
            for i in range(m):
                a.vary(0.12)
                tube(a, col, [(-25.4, y + 0.14 + r + k * r * 1.76, z0 + (i - (m - 1) / 2) * 2.05 * r), (-13.9, y + 0.14 + r + k * r * 1.76, z0 + (i - (m - 1) / 2) * 2.05 * r)], r, 9)
        a.shade = 1.0
    # small cargo
    for x, z in ((-20.4, 1.2), (-18.9, 1.3), (6.2, 0.2), (6.3, 1.7)):
        put('pallet', x, y, z)
    for x, z in ((-20.4, 1.2), (6.2, 0.2)):
        for dx, dz in ((-0.31, -0.31), (0.31, -0.31), (-0.31, 0.31), (0.31, 0.31)):
            put('drum', x + dx, y + rig.PALLET_H, z + dz)
    put('crate', -18.9, y + rig.PALLET_H, 1.3, 0.1)
    put('crate', 6.3, y + rig.PALLET_H, 1.7, -0.15)
    for x, z in ((3.4, -4.4), (4.8, -4.4), (3.4, -3.0), (4.8, -3.0)):  # liquid containers
        ibc(a, x, y, z)
    site.container(a, 5.2, 4.7, 'orange*', y=y, L=3.0)


def ibc(a, x, y, z):
    B2(a, 'dwood', x - 0.6, x + 0.6, y, y + 0.16, z - 0.5, z + 0.5)
    B2(a, 'white', x - 0.55, x + 0.55, y + 0.18, y + 1.12, z - 0.46, z + 0.46, 0.05)
    for k in range(5):
        for s in (-1, 1):
            B2(a, 'galv', x - 0.52 + 0.26 * k - 0.015, x - 0.52 + 0.26 * k + 0.015, y + 0.15, y + 1.18, z + s * 0.485 - 0.015, z + s * 0.485 + 0.015)
    for yy in (0.4, 0.75, 1.17):
        for s in (-1, 1):
            B2(a, 'galv', x - 0.58, x + 0.58, y + yy - 0.015, y + yy + 0.015, z + s * 0.5 - 0.015, z + s * 0.5 + 0.015)


def tank(a, x, y, z, col, frame='blue'):
    """Round tank in a lifting frame, 3 m long."""
    for s in (-1, 1):
        for d in (-1, 1):
            beam(a, frame, (x + d * 1.45, y, z + s * 1.05), (x + d * 1.45, y + 2.35, z + s * 1.05), 0.13)
        for yy in (0.08, 2.3):
            beam(a, frame, (x - 1.5, y + yy, z + s * 1.05), (x + 1.5, y + yy, z + s * 1.05), 0.13)
        beam(a, frame, (x - 1.45, y + 0.1, z + s * 1.05), (x - 0.3, y + 1.1, z + s * 1.05), 0.08)
        beam(a, frame, (x + 1.45, y + 0.1, z + s * 1.05), (x + 0.3, y + 1.1, z + s * 1.05), 0.08)
    for d in (-1, 1):
        for yy in (0.08, 2.3):
            beam(a, frame, (x + d * 1.45, y + yy, z - 1.05), (x + d * 1.45, y + yy, z + 1.05), 0.13)
    a.smooth = 40
    lathe(a, col, (x - 1.32, y + 1.2, z), (1, 0, 0), [(0.02, 0), (0.6, 0.06), (0.86, 0.26), (0.92, 0.45), (0.92, 2.2), (0.86, 2.4), (0.6, 2.6), (0.02, 2.66)], 22)
    a.smooth = None
    cyl(a, 'steel', (x, y + 2.16, z), 0.3, 0.14, seg=14)
    for d in (-1, 1):
        lathe(a, 'dgrey', (x + d * 0.8 - 0.04, y + 1.2, z), (1, 0, 0), [(0.925, 0), (0.94, 0.01), (0.94, 0.07), (0.925, 0.08)], 22, caps=False)
    rod(a, 'steel', (x + 1.33, y + 0.55, z), (x + 1.46, y + 0.55, z), 0.09, 10, caps=True)


# ================================================================== accommodation, bridge, mast
def windows(a, x0, x1, z, y, step, s, w=0.42, h=0.36):
    for x in np.arange(x0, x1, step):
        cyl(a, 'grey', (x, y, z), h + 0.05, 0.05, axis='z', seg=14)
        cyl(a, 'Site_Window', (x, y, z + s * 0.012), h, 0.06, axis='z', seg=14)


def build_house(a):
    a.node = 'house'
    a.smooth = None
    # aft wall of the raised part, forecastle deck
    B2(a, 'offwhite', HOUSE - 0.05, HOUSE + 0.05, DECK, FORE, -BEAM, BEAM)
    out = [(HOUSE, BEAM)] + [point(c, FORE)[0::2] for c in FWD[:-1]]
    plate(a, 'shipdeck*', [(x, -w) for x, w in out] + [(point(1.0, FORE)[0], 0.0)] + [(x, w) for x, w in reversed(out)], [], FORE, 2.0)
    for k, (y0, y1, x0, x1, w) in enumerate(TIERS):
        r = 1.0
        prism(a, 'offwhite', [(x0, -w), (x1 - r, -w), (x1, -w + r), (x1, w - r), (x1 - r, w), (x0, w)], 'y', y0, y1)
        ov = 0.75 if k < 2 else 0.9
        prism(a, 'lgrey', [(x0 - ov, -w - ov), (x1 + 0.5, -w - ov), (x1 + ov, -w), (x1 + ov, w), (x1 + 0.5, w + ov), (x0 - ov, w + ov)], 'y', y1 - 0.12, y1)
        rail(a, (x0 - ov + 0.1, y1, -w - ov + 0.1), (x1 + 0.4, y1, -w - ov + 0.1))
        rail(a, (x0 - ov + 0.1, y1, w + ov - 0.1), (x1 + 0.4, y1, w + ov - 0.1))
        rail(a, (x0 - ov + 0.1, y1, -w - ov + 0.1), (x0 - ov + 0.1, y1, w + ov - 0.1))
        rail(a, (x1 + ov - 0.1, y1, -w), (x1 + ov - 0.1, y1, w))
        B2(a, 'teal*', x0 - 0.02, x1 - r, y1 - 0.75, y1 - 0.45, -w - 0.02, w + 0.02)
        for s in (-1, 1):
            windows(a, x0 + 1.6, x1 - 1.4, s * w, y0 + 1.5, 2.1, s)
            wall_lamp(a, (x0 + 0.6, y0 + 2.2, s * w), (0, 0, s))
        for z in np.arange(-w + 1.7, w - 1.2, 1.9):  # windows to the bow
            cyl(a, 'grey', (x1, y0 + 1.5, z), 0.41, 0.05, axis='x', seg=14)
            cyl(a, 'Site_Window', (x1 + 0.012, y0 + 1.5, z), 0.36, 0.06, axis='x', seg=14)
    # doors, ladders and lamps on the aft walls
    for y0, x, zz in ((DECK, HOUSE, (-5.6, 5.6)), (FORE, TIERS[0][2], (-4.4, 4.4)), (TIERS[1][0], TIERS[1][2], (3.4,)), (TIERS[2][0], TIERS[2][2], (-3.0,))):
        for z in zz:
            B2(a, 'grey', x - 0.07, x, y0 + 0.15, y0 + 2.25, z - 0.5, z + 0.5)
            B2(a, 'teal', x - 0.1, x - 0.06, y0 + 0.22, y0 + 2.18, z - 0.43, z + 0.43, 0.02)
            B2(a, 'silver', x - 0.15, x - 0.1, y0 + 1.1, y0 + 1.16, z + 0.2, z + 0.36)
            wall_lamp(a, (x - 0.02, y0 + 2.45, z), (-1, 0, 0))
    B2(a, 'dark', HOUSE - 0.08, HOUSE, DECK + 0.1, DECK + 2.5, -1.6, 1.6)  # store with a roller door
    for k in range(9):
        B2(a, 'dgrey', HOUSE - 0.11, HOUSE - 0.07, DECK + 0.14 + 0.26 * k, DECK + 0.36 + 0.26 * k, -1.55, 1.55)
    for (y0, y1, x, z) in ((DECK, FORE, HOUSE, 7.1), (FORE, TIERS[0][1], TIERS[0][2] - 0.75, 5.6), (TIERS[1][0], TIERS[1][1], TIERS[1][2] - 0.75, -5.2), (TIERS[2][0], TIERS[2][1], TIERS[2][2] - 0.9, 4.6)):
        site.ladder(a, (x - 0.16, y0, z), (x - 0.16, y1 + 0.9, z), (-1, 0, 0))
    # bridge: windows all around, leaning outwards, also to the cargo deck
    y0, y1, x0, x1, w = BRIDGE
    P = [(x0, -w), (x1 - 1.6, -w), (x1, -w + 2.4), (x1, w - 2.4), (x1 - 1.6, w), (x0, w)]
    prism(a, 'offwhite', P, 'y', y0, y0 + 1.0)
    big = lambda g: [(x0 - g, -w - g), (x1 - 1.6 + g * 0.6, -w - g), (x1 + g, -w + 2.4 - g * 0.6), (x1 + g, w - 2.4 + g * 0.6), (x1 - 1.6 + g * 0.6, w + g), (x0 - g, w + g)]  # noqa: E731
    lo, hi = big(-0.06), big(0.24)
    loft(a, 'Site_Window', [[(x, y0 + 1.0, z) for x, z in lo], [(x, y0 + 2.35, z) for x, z in hi]])
    prism(a, 'offwhite', big(0.42), 'y', y0 + 2.35, y1)
    prism(a, 'lgrey', big(0.5), 'y', y1, y1 + 0.08)
    A, C = big(-0.02), big(0.28)
    for i in range(6):
        p, q, pp, qq = A[i], A[(i + 1) % 6], C[i], C[(i + 1) % 6]
        n = max(1, round(math.dist(p, q) / 1.45))
        for k in range(n):
            t = k / n
            beam(a, 'offwhite', (p[0] + (q[0] - p[0]) * t, y0 + 0.95, p[1] + (q[1] - p[1]) * t), (pp[0] + (qq[0] - pp[0]) * t, y0 + 2.4, pp[1] + (qq[1] - pp[1]) * t), 0.13)
    # funnels
    for s in (-1, 1):
        x, z = 9.7, s * 6.4
        a.at(0, 0)
        prism(a, 'offwhite', [(x - 1.1, z - 0.8), (x + 1.4, z - 0.8), (x + 1.4, z + 0.8), (x - 1.1, z + 0.8)], 'y', DECK, 11.2, inset=0.08, edge=0.12)
        B2(a, 'teal*', x - 1.12, x + 1.42, 8.6, 9.7, z - 0.82, z + 0.82)
        for k in range(6):
            B2(a, 'dark', x - 1.14, x - 1.08, 5.4 + 0.3 * k, 5.6 + 0.3 * k, z - 0.55, z + 0.55)
        for dx in (-0.45, 0.45):
            tube(a, 'dark', [(x + dx, 11.0, z), (x + dx, 12.4, z), (x + dx - 0.7, 13.0, z)], 0.24, 12)
        LAYOUT['smoke'].append([x - 0.7, 13.2, z])
    # mast with aerials, turning radar bars are a node of their own
    top = y1 + 0.08
    for s in (-1, 1):
        beam(a, 'offwhite', (18.4, top, s * 1.1), (19.2, top + 7.6, s * 0.28), 0.24)
    beam(a, 'offwhite', (21.2, top, 0), (19.4, top + 7.4, 0), 0.24)
    for yy in (2.2, 4.4, 6.4):
        k = 1 - yy / 10
        B2(a, 'offwhite', 19.0 - 0.5 * k, 20.9 - 0.12 * yy + 0.3, top + yy - 0.05, top + yy + 0.05, -1.6 * k - 0.2, 1.6 * k + 0.2)
    beam(a, 'offwhite', (19.4, top + 5.6, -2.6), (19.4, top + 5.6, 2.6), 0.12)
    cyl(a, 'offwhite', (19.3, top + 8.8, 0), 0.09, 2.6, seg=8)
    for z in (-2.4, -1.4, 1.4, 2.4):
        rod(a, 'white', (19.4, top + 5.6, z), (19.4, top + 7.6 + 0.3 * abs(z), z), 0.022, 5)
    for x, z, r in ((16.0, 3.6, 0.75), (16.2, -3.6, 0.55), (23.6, 3.4, 0.42)):
        cyl(a, 'grey', (x, top + 0.4, z), r * 0.45, 0.8, seg=12)
        sphere(a, 'white', (x, top + 0.75 + r, z), r, 18)
    for s in (-1, 1):  # water monitors and searchlights
        cyl(a, 'red', (24.6, top + 0.45, s * 3.4), 0.14, 0.9, seg=10)
        tube(a, 'red', [(24.6, top + 0.9, s * 3.4), (24.9, top + 1.15, s * 3.4), (25.9, top + 1.5, s * 3.4)], 0.11, 10)
        cyl(a, 'dgrey', (17.0, top + 0.5, s * 5.6), 0.05, 1.0, seg=8)
    for s in (-1, 1):  # floodlights for the cargo deck
        for z in (2.2, 5.4):
            p = (BRIDGE[2] - 0.35, top + 0.35, s * z)
            box(a, 'dgrey', p, (0.3, 0.42, 0.62))
            quad(a, 'Lamp', [(p[0] - 0.15, p[1] - 0.16, p[2] - 0.26), (p[0] - 0.15, p[1] + 0.16, p[2] - 0.26), (p[0] - 0.15, p[1] + 0.16, p[2] + 0.26), (p[0] - 0.15, p[1] - 0.16, p[2] + 0.26)], (-1, 0, 0), 0.01)
            LAYOUT['lamps'].append([round(p[0] - 0.3, 3), round(p[1], 3), round(p[2], 3)])
    LAYOUT['mast'] = [19.3, round(top + 10.2, 3), 0]
    LAYOUT['sideLights'] = {'port': [22.6, y0 + 0.6, -w - 0.55], 'starboard': [22.6, y0 + 0.6, w + 0.55]}
    for s, col in ((-1, 'red'), (1, 'green')):
        B2(a, 'black', 22.0, 23.2, y0 + 0.35, y0 + 0.95, s * (w + 0.42) - 0.03, s * (w + 0.42) + 0.03)
        cyl(a, col, (22.6, y0 + 0.6, s * (w + 0.55)), 0.12, 0.25, seg=10)
    # rescue boat on its davit to starboard, life-raft canisters
    y, z = TIERS[0][1], 6.6
    a.smooth = 60
    ST2 = [(-2.7, 0.7, 0.0), (-1.5, 0.95, -0.12), (0.8, 0.95, -0.12), (2.1, 0.6, 0.12), (2.9, 0.1, 0.45)]
    loft(a, 'orange', [[(16.6 + x, y + 0.75 + lift, z + 0.9), (16.6 + x, y + 1.0 + lift * 0.4, z + 0.9 + w), (16.6 + x, y + 1.42 + lift * 0.3, z + 0.9 + w), (16.6 + x, y + 1.42 + lift * 0.3, z + 0.9 - w), (16.6 + x, y + 1.0 + lift * 0.4, z + 0.9 - w)] for x, w, lift in ST2])
    for s in (-1, 1):
        tube(a, 'dgrey', [(16.6 + x, y + 1.42 + lift * 0.3, z + 0.9 + s * w) for x, w, lift in ST2], 0.17, 8, bend=0.4)
    a.smooth = None
    B2(a, 'dgrey', 16.0, 16.8, y + 1.4, y + 2.0, z + 0.6, z + 1.2, 0.05)
    B2(a, 'black', 13.9, 14.3, y + 0.7, y + 1.7, z + 0.6, z + 1.2, 0.05)
    cyl(a, 'yellow', (17.4, y + 1.6, z - 0.45), 0.2, 3.2, seg=12)
    beam(a, 'yellow', (17.4, y + 3.1, z - 0.45), (16.6, y + 3.4, z + 1.0), 0.24)
    rod(a, 'dark', (16.6, y + 3.3, z + 0.95), (16.6, y + 1.9, z + 0.95), 0.02, 5)
    for x in (20.6, 22.0):
        for s in (-1, 1):
            cyl(a, 'white', (x, TIERS[0][1] + 0.75, s * 7.0), 0.34, 1.2, axis='x', seg=14)
            B2(a, 'dgrey', x - 0.45, x + 0.45, TIERS[0][1], TIERS[0][1] + 0.42, s * 7.0 - 0.3, s * 7.0 + 0.3)
    # foredeck: windlass, bitts, hatch
    for s in (-1, 1):
        cyl(a, 'dgrey', (32.0, FORE + 0.75, s * 1.6), 0.55, 0.9, axis='z', seg=16)
        for d in (-0.5, 0.5):
            cyl(a, 'olive', (32.0, FORE + 0.75, s * 1.6 + d), 0.8, 0.08, axis='z', seg=18)
        B2(a, 'dgrey', 31.3, 32.7, FORE, FORE + 0.3, s * 1.6 - 0.7, s * 1.6 + 0.7)
        for x in (30.6, 34.6):
            zz = s * (side(x, FORE) - 0.9)
            for d in (-0.3, 0.3):
                cyl(a, 'dgrey', (x + d, FORE + 0.4, zz), 0.14, 0.8, seg=10)
    B2(a, 'olive', 31.4, 32.6, FORE + 0.3, FORE + 1.3, -0.6, 0.6, 0.05)
    B2(a, 'grey', 34.2, 35.0, FORE, FORE + 0.5, -0.5, 0.5, 0.04)
    a.node = 'radar'  # turns; origin on its axis
    B2(a, 'white', -0.14, 0.14, -0.1, 0.12, -1.5, 1.5, 0.04)
    cyl(a, 'grey', (0, -0.25, 0), 0.2, 0.3, seg=12)
    LAYOUT['radars'] = [[20.7, round(top + 2.65, 3), 0], [20.2, round(top + 4.85, 3), 0]]


# ================================================================== loads for the crane
LOADS = {  # place on the cargo deck and size over all: ILLUSTRATIVE
    'load_box': {'at': (-7.4, 3.2), 'size': (3.0, 2.6, 2.44)},
    'load_basket': {'at': (-7.0, -3.4), 'size': (6.4, 1.35, 1.5)},
    'load_tank': {'at': (-0.2, 0.2), 'size': (3.05, 2.4, 2.25)},
}


def build_loads(a):
    a.node = 'load_box'
    site.container(a, 0, 0, 'blue*', y=0, L=3.0)
    a.node = 'load_tank'
    tank(a, 0, 0, 0, 'offwhite', 'orange')
    a.node = 'load_basket'
    L, W, H = 3.2, 0.75, 1.3
    B2(a, 'dgrey', -L, L, 0.1, 0.16, -W, W)
    for s in (-1, 1):
        for y in (0.08, H):
            beam(a, 'red', (-L, y, s * W), (L, y, s * W), 0.1)
        for x in np.linspace(-L, L, 7):
            beam(a, 'red', (x, 0, s * W), (x, H, s * W), 0.1)
        for y in (0.42, 0.72, 1.0):
            rod(a, 'red', (-L, y, s * W), (L, y, s * W), 0.02, 5)
    for x in (-L, L):
        for y in (0.08, H):
            beam(a, 'red', (x, y, -W), (x, y, W), 0.1)
        for y in (0.42, 0.72, 1.0):
            rod(a, 'red', (x, y, -W), (x, y, W), 0.02, 5)
    for k in range(3):
        for i in range(6 - k % 2):
            a.vary(0.15)
            tube(a, 'galv' if (i + k) % 3 else 'steel', [(-2.9 + 0.1 * (i % 3), 0.24 + 0.17 * k, -0.52 + 0.2 * i + 0.1 * (k % 2)), (2.8, 0.24 + 0.17 * k, -0.52 + 0.2 * i + 0.1 * (k % 2))], 0.085, 8)
    a.shade = 1.0


def main():
    rig.DETAILS.clear()
    rig._POSTS.clear()
    m = Asset(ground=False, seed=51)
    for fn in (build_hull, build_deck, build_cargo, build_house):
        fn(m)
    for p in m.prims:
        if p.mat in ('Site_Window', 'Lamp') and p.node != 'radar':
            p.node = 'glass'
    rays = 6 if os.environ.get('QUICK') else 26
    # what turns or is lifted is shaded on its own
    apart = Asset(ground=False)
    apart.prims = [p for p in m.prims if p.node == 'radar']
    m.prims = [p for p in m.prims if p.node != 'radar']
    out = bake(m, ao_dist=2.4, ao_strength=0.8, dust=0.0, top_dust=0.05, rays=rays)
    k = Asset(ground=False, seed=5)
    build_loads(k)
    for name in ('radar', *LOADS):
        sub = apart
        if name != 'radar':
            sub = Asset(ground=False)
            sub.prims = [p for p in k.prims if p.node == name]
        out.update(bake(sub, ao_dist=1.2, dust=0.0, top_dust=0.05, rays=rays))
    tris = write_glb(os.path.join(OUT, 'vessel_main.glb'), out)
    shared = json.load(open(os.path.join(MODELS, 'rig_details.json')))['kits']
    fit = {n: {**{q: shared[n][q] for q in ('description', 'nominalPipeRadius', 'shadow', 'trianglesPerInstance')}, 'instances': inst} for n, inst in sorted(rig.DETAILS.items())}
    site.write_json('vessel_fittings.json', {'schema': 'use.rig-details/1', 'units': 'm', 'class': 'C (illustrative)', 'source': 'prototype/tools/blender/build_vessel.py',
                                             'placement': '[x, y, z, qx, qy, qz, qw, uniformScale] in three.js coordinates', 'kitFile': 'detail_kit.glb', 'kits': fit})
    LAYOUT.update({
        'crewPivots': json.load(open(os.path.join(MODELS, 'site_layout.json')))['crewPivots'],
        'waterLine': [[round(x, 2), round(side(x, 0), 2)] for x in (-36.0, -20.0, 0.0, 13.0, 18.0, 22.0, 26.0, 30.0, 33.0)], 'loads': {n: {'at': [v['at'][0], round(DECK + 0.09, 3), v['at'][1]], 'size': list(v['size'])} for n, v in LOADS.items()},
        'triangles': {'vessel_main': tris, 'fittings_drawn': sum(v['trianglesPerInstance'] * len(v['instances']) for v in fit.values())},
    })
    site.write_json('vessel_layout.json', LAYOUT)
    print(LAYOUT['triangles'], round(os.path.getsize(os.path.join(OUT, 'vessel_main.glb')) / 1e6, 2), 'MB')
    zones = {}
    for (n, _), t in m.tris.items():
        zones[n] = zones.get(n, 0) + t
    print(dict(sorted(zones.items(), key=lambda v: -v[1])), len(out), 'meshes')
    print({n: (len(v['instances']), v['trianglesPerInstance']) for n, v in fit.items()})


if __name__ == '__main__':
    main()
