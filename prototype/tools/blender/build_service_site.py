"""The well service base of the onshore field (ROADMAP 1l): one fenced site beside the production road around the
service pad of the intervention units (1j) and the equipment yard of the crane (1k), with what a working service
location has around them.

Run with Blender's Python (bpy 4.x/5.x wheel), headless, from prototype/:

    python -I tools/blender/build_service_site.py                 # all models, all three qualities
    python -I tools/blender/build_service_site.py high ss_fluids  # one quality, some models

Qualities as in build_intervention.py: master (assets/master/servicesite/, not shipped), high, mobile
(public/assets3d/servicesite/<q>/). MASTER is built first and kept apart.

Models (.glb + .json, schema use.equipment/1), all with the world origin (they are placed where they stand):
    ss_civil    perimeter fence with the heavy gate, the main gate (sliding leaf, boom barrier, gatehouse) and the
                people's gate; kerbs, drainage channels and catch pits, cable trench covers, painted walkways, crossing,
                parking bays and the lifting zone; lighting masts; steel rig mats at wells P-2 and P-3
    ss_fluids   the bunded fluid area: workover fluid tanks, returns tank, mixing tank with hopper and agitators,
                transfer pumps, filter skid, manifold with valves and sampling points, the transfer line to the
                service pad on sleepers with its fill point and hose reel, sump, spill kit
    ss_support  site office, first aid and PPE container, shelter, generator with its fuel tank, distribution board,
                cable trays, air compressor, eyewash and safety shower, fire points, windsock, assembly point,
                the sign boards (the words are drawn by the runtime in the chosen language)
    ss_yard     tubing racks with joints, workshop shed with bench, cabinets, gas cylinder cage, cable drums and
                lifting gear; spare parts container; waste area with skips, covered drum store and bins

The layout numbers are those of src/scene/serviceSiteLayout.js; the JSON of ss_civil carries them ('plan') and
test/serviceSite.test.js compares the two.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). A generic arrangement as seen on land service locations; no company's
site plan, design rule, safety distance, tank capacity, rating or product is reproduced. No size is a specification.
Original geometry; no third-party models.
"""
import contextlib
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '../..'))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
QUALITIES = {  # name: (segment factor, small fasteners, AO rays, output directory)
    'master': (2.0, True, 64, os.path.join(ROOT, 'assets/master/servicesite')),
    'high': (1.0, True, 40, os.path.join(ROOT, 'public/assets3d/servicesite/high')),
    'mobile': (0.55, False, 20, os.path.join(ROOT, 'public/assets3d/servicesite/mobile')),
}
WANT_Q = [a for a in _args if a in QUALITIES] or list(QUALITIES)
ONLY = [a for a in _args if a not in QUALITIES]
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0]]

import bpy  # noqa: E402,F401
import numpy as np  # noqa: E402

import build_intervention as bi  # noqa: E402  (kit: jersey barriers, wheels, handrails, windows)
import build_production as bp  # noqa: E402  (kit: fence, signs, valves, flanges, sleepers, light poles)
from hero_mesh import NX, NY, NZ, PI, X, Y, Z, Hero, vec  # noqa: E402,F401

YEL, RED, GREY, DARK, WHITE, BLUE, GREEN, STEELP = bp.YEL, bp.RED, bp.GREY, bp.DARK, bp.WHITE, bp.BLUE, bp.GREEN, bp.STEELP
STEEL, CHROME, RUB, CONC, GALV, SS, OILED, GLASS, LAMP, GRATE = bp.STEEL, bp.CHROME, bp.RUB, bp.CONC, bp.GALV, bp.SS, bp.OILED, bp.GLASS, bp.LAMP, bp.GRATE
COPPER = bp.COPPER
BROWN, ORANGE, PLATE, INTER, WOOD, CWHITE, CBLUE = bp.BROWN, 'Paint_Orange', 'Floor_Plate', 'Interior', 'Wood', 'Container_White', 'Container_Blue'
S = bi.S


@contextlib.contextmanager
def part(h, name, axis=Y, d=0.0):
    """A named group of the scenery. All of it is still (one node, baked together); only the rig mats are a node of
    their own, which the runtime may leave out."""
    if name == 'mats':
        with bi.part(h, name, axis, d):
            yield
    else:
        yield

# ------------------------------------------------ layout: the same numbers as src/scene/serviceSiteLayout.js
FX = -117.8  # the east fence, beside the production road
BASE = (-178.0, FX, 45.0, 116.0)  # x0, x1, z0, z1
GATES = {'heavy': (52.0, 70.0), 'main': (77.5, 84.5), 'people': (85.6, 86.8)}  # openings in the east fence (z0, z1)
ROADS = {  # concrete surfaces drawn by the runtime (x0, x1, z0, z1)
    'inner': (-177.0, FX, 77.5, 84.5),
    'west': (-161.5, -156.5, 47.0, 115.0),
    'apron': (FX, -115.6, 77.5, 84.5),
}
SLABS = {  # concrete slabs of the working areas, drawn by the runtime
    'bund': (-176.5, -164.5, 47.5, 73.5),
    'workshop': (-155.5, -142.5, 86.5, 100.0),
    'parking': (-156.0, -142.0, 103.0, 115.0),
    'waste': (-177.0, -164.0, 104.0, 115.0),
    'office': (-154.6, -150.4, 52.8, 75.0),
}
BUND_WALL = 0.6  # height of the bund wall above the ground
STILE_Z = 60.0  # steps over the east wall of the bund
TANKS = {'fluidA': (-173.2, 51.5), 'fluidB': (-173.2, 56.0), 'returns': (-173.2, 69.5)}
TANK_R, TANK_H = 1.6, 5.0
MIX_AT = (-172.0, 62.75)  # mixing tank (long along z)
HEADER_X, HEADER_Y = -166.0, 0.75
PUMPS = [(-168.6, 51.5), (-168.6, 56.0)]
HOPPER_AT = (-168.6, 61.2)
FILTER_AT = (-168.6, 66.4)
TRANSFER_Z = 46.2  # the transfer line to the service pad, along the north fence
FILL_AT = (-147.6, 46.6)  # its fill point, at the north-west corner of the service pad
OFFICE = (-152.5, 56.0)  # long along z, door to the east
PPE = (-152.5, 63.5)
SHELTER = (-152.5, 68.6)
GENERATOR = (-152.5, 72.6)
BOARD = (-148.6, 70.2)
COMPRESSOR = (-148.6, 73.6)
EYEWASH = (-148.6, 63.0)
ASSEMBLY = (-152.5, 49.6)
WINDSOCK = (-148.3, 47.9)
GATEHOUSE = (-121.2, 88.7)
SHED = (-155.0, -143.0, 88.0, 96.0)  # workshop shed, open to the north
RACKS_Z = (88.5, 92.75, 97.0)  # tubing racks, joints along x
RACK_X = (-176.0, -165.0)
LIFT_ZONE = (-137.8, -119.4, 91.2, 110.6)  # painted line round the crane's working area
RIG_MATS = [(-147.0, -135.6, 5.2, 10.8), (-119.6, -100.2, 23.4, 27.2)]  # under the workover rig (P-2), the CT trailer (P-3)
LIGHTS = [(-121.0, 76.2, NZ), (-140.0, 76.2, Z), (-160.0, 76.0, Z), (-162.4, 101.6, X), (-163.2, 60.0, NX), (-141.6, 101.6, NX), (-176.6, 80.0, X)]
# sign boards: key, x, z of the post, facing (the side one reads), width, height, height of the centre, style
SIGNS = [
    ('base', -116.5, 74.6, X, 2.4, 1.2, 2.0, 'info'),
    ('emergency', -116.5, 51.0, X, 1.2, 0.8, 1.7, 'safe'),
    ('speed', -119.0, 85.2, X, 0.7, 0.7, 1.7, 'info'),
    ('ppe', -116.5, 87.6, X, 0.9, 0.9, 1.7, 'notice'),
    ('assembly', -150.0, 49.6, X, 1.0, 1.0, 1.9, 'safe'),
    ('firstAid', -150.9, 61.0, X, 0.8, 0.5, 1.9, 'safe'),
    ('fluids', -163.9, 63.0, X, 1.2, 0.8, 1.6, 'warn'),
    ('noSmoking', -163.9, 57.0, X, 0.7, 0.7, 1.6, 'warn'),
    ('lifting', -128.6, 90.8, NZ, 1.2, 0.8, 1.6, 'warn'),
    ('tubing', -170.5, 86.2, NZ, 1.1, 0.6, 1.6, 'info'),
    ('waste', -170.5, 103.4, NZ, 1.1, 0.7, 1.6, 'notice'),
    ('workshop', -149.0, 86.0, NZ, 1.1, 0.6, 2.2, 'info'),
    ('generator', -150.9, 74.9, X, 0.8, 0.6, 1.6, 'warn'),
]
SIGN_FACE = 0.06  # the words lie this far in front of the post line (the board's face is at 0.053)


def finish(h, out, rays, refine=0.16):
    return h.finish(out, rays=rays, refine=refine)


def unitv(v):
    v = vec(v)
    return v / max(1e-9, float(np.linalg.norm(v)))


def sign(h, key, x, z, facing, w, hh, cy, style):
    """Sign board on one or two galvanized posts; the runtime draws the words on its face (extra 'signs')."""
    f = unitv(facing)
    side = vec((f[2], 0.0, -f[0]))
    C = vec((x, 0.0, z))
    posts = [C] if w <= 1.0 else [C + side * w * 0.35, C - side * w * 0.35]
    for p in posts:
        h.rod(GALV, tuple(p + vec((0, -0.1, 0))), tuple(p + vec((0, cy + hh * 0.5, 0))), 0.035, S(8))
        h.box(CONC, tuple(p + vec((0, 0.05, 0))), (0.3, 0.14, 0.3), 0.02)
    col = {'info': WHITE, 'warn': RED, 'notice': BLUE, 'safe': GREEN}[style]
    with h.at(tuple(C + vec((0, cy, 0)) + f * 0.04), tuple(side), Y):
        h.box(DARK, (0, 0, 0), (w + 0.04, hh + 0.04, 0.012))
        h.box(col, (0, 0, 0.008), (w, hh, 0.01))
        for p in posts:  # clamps
            d = float(np.dot(p - C, side))
            for dy in (-hh * 0.3, hh * 0.3):
                h.box(STEEL, (d, dy, -0.02), (0.09, 0.04, 0.03))
    face = C + vec((0, cy, 0)) + f * SIGN_FACE
    h.extra.setdefault('signs', []).append({'key': key, 'pos': [round(float(v), 3) for v in face], 'n': [round(float(f[0]), 3), 0, round(float(f[2]), 3)],
                                             'w': w, 'h': hh, 'style': style})


def paint(h, mat, p, q, w=0.12, y=0.046):
    """A painted line on a surface from p to q (x, z)."""
    h.bar(mat, (p[0], y, p[1]), (q[0], y, q[1]), w, 0.006)


def dashed(h, mat, p, q, w=0.15, on=1.0, off=0.6, mat2=None):
    P, Q = vec((p[0], 0, p[1])), vec((q[0], 0, q[1]))
    L = float(np.linalg.norm(Q - P))
    d = (Q - P) / L
    t, k = 0.0, 0
    while t < L - 0.05:
        e = min(L, t + on)
        a, b = P + d * t, P + d * e
        paint(h, mat if (k % 2 == 0 or not mat2) else mat2, (a[0], a[2]), (b[0], b[2]), w)
        t, k = e + (off if not mat2 else 0.0), k + 1


def extinguisher(h, x, z, y0=0.0):
    h.lathe(RED, (x, y0, z), Y, [(0.0, 0), (0.09, 0), (0.095, 0.03), (0.095, 0.5), (0.07, 0.58), (0.025, 0.62), (0.0, 0.62)], S(12))
    h.box(DARK, (x, y0 + 0.66, z), (0.05, 0.08, 0.05))
    h.box(DARK, (x + 0.06, y0 + 0.68, z), (0.12, 0.02, 0.03))
    h.tube(DARK, [(x - 0.02, y0 + 0.64, z + 0.03), (x - 0.07, y0 + 0.5, z + 0.09), (x - 0.08, y0 + 0.3, z + 0.1)], 0.01, S(6))


def fire_point(h, x, z, facing):
    """Fire point: red board on two posts with two extinguishers on hooks and a fire blanket box."""
    f = unitv(facing)
    side = vec((f[2], 0.0, -f[0]))
    C = vec((x, 0.0, z))
    for s in (-1, 1):
        p = C + side * s * 0.55
        h.rod(GALV, tuple(p + vec((0, -0.1, 0))), tuple(p + vec((0, 1.9, 0))), 0.03, S(6))
    with h.at(tuple(C + vec((0, 1.15, 0)) + f * 0.04), tuple(side), Y):
        h.box(RED, (0, 0, 0), (1.2, 1.4, 0.02))
        h.box(WHITE, (0, 0.62, 0.012), (1.0, 0.12, 0.004))
        h.box(RED, (0.32, 0.2, 0.08), (0.28, 0.32, 0.12), 0.01)  # blanket box
        h.box(WHITE, (0.32, 0.2, 0.141), (0.2, 0.06, 0.003))
        h.box(GALV, (0.0, 0.62, 0.2), (1.2, 0.03, 0.5))  # canopy
    for s in (-1, 1):
        p = C + side * s * 0.3 + f * 0.16
        extinguisher(h, float(p[0]), float(p[2]), 0.42)
    h.box(CONC, (x, 0.04, z), (1.4, 0.08, 0.6), 0.02)


def bollard(h, x, z, hgt=1.1, r=0.08):
    h.lathe(YEL, (x, 0.0, z), Y, [(r, 0), (r, hgt), (r * 0.6, hgt + 0.04), (0.0, hgt + 0.05)], S(12))
    for y in (hgt * 0.55, hgt * 0.8):
        h.lathe(DARK, (x, y, z), Y, [(r + 0.003, 0), (r + 0.003, 0.08)], S(12), caps=False)


def handrail(h, pts, hgt=1.0, mat=YEL, posts=1.2):
    bi.handrail(h, pts, hgt, mat, posts)


def stairs(h, p0, p1, width, mat=GALV, rails=True):
    """Straight stair from p0 (foot, x y z) to p1 (head): stringers, grating treads, handrails both sides."""
    P0, P1 = vec(p0), vec(p1)
    run = P1 - P0
    flat = vec((run[0], 0.0, run[2]))
    L = float(np.linalg.norm(flat))
    a = flat / L
    side = vec((a[2], 0.0, -a[0]))
    n = max(2, int(round((P1[1] - P0[1]) / 0.2)))
    for s in (-1, 1):
        h.bar(mat, tuple(P0 + side * s * width / 2), tuple(P1 + side * s * width / 2), 0.02, 0.18, Y)
    for i in range(1, n + 1):
        c = P0 + run * (i / n) - a * (L / n) * 0.5
        with h.at(tuple(c), tuple(a), Y):
            h.box(GRATE, (0, -0.02, 0), (L / n + 0.02, 0.03, width - 0.04))
    if rails:
        for s in (-1, 1):
            q0, q1 = P0 + side * s * width / 2, P1 + side * s * width / 2
            for t in (0.0, 0.5, 1.0):
                q = q0 + (q1 - q0) * t
                h.rod(YEL, tuple(q), tuple(q + vec((0, 1.0, 0))), 0.02, S(6))
            h.rod(YEL, tuple(q0 + vec((0, 1.0, 0))), tuple(q1 + vec((0, 1.0, 0))), 0.022, S(6))
            h.rod(YEL, tuple(q0 + vec((0, 0.5, 0))), tuple(q1 + vec((0, 0.5, 0))), 0.016, S(6))


def base_plate(h, x, z, w=0.36, y=0.0):
    """Column base plate with four anchor bolts on a concrete plinth."""
    h.box(CONC, (x, y + 0.1, z), (w + 0.2, 0.2, w + 0.2), 0.02)
    h.box(STEELP, (x, y + 0.215, z), (w, 0.03, w))
    if bp.SMALL:
        for dx in (-1, 1):
            for dz in (-1, 1):
                h.nut(STEEL, (x + dx * w * 0.36, y + 0.23, z + dz * w * 0.36), Y, 0.018, 0.02, 0.0, 0.03)
    return y + 0.23


def cabin(h, c, L, W, H, facing, body=CWHITE, doors=(), windows=(), raised=0.3, ac=True):
    """Portable cabin on blocks: corrugated steel box, roof, door(s) with steps, windows, air conditioner.
    c: centre on the ground; L along the long axis (the facing side is a long side); doors/windows: offsets along it."""
    f = unitv(facing)
    along = vec((-f[2], 0.0, f[0]))
    C = vec(c)
    base = C + vec((0, raised, 0))
    # blocks
    for t in (-0.42, 0.0, 0.42):
        for s in (-1, 1):
            p = C + along * t * L + f * s * W * 0.38
            h.box(CONC, tuple(p + vec((0, raised / 2, 0))), (0.4, raised, 0.4))
    box_size = tuple(abs(along) * L + vec((0, H, 0)) + abs(f) * W)
    h.box(body, tuple(base + vec((0, H / 2, 0))), box_size, 0.03)
    h.box(DARK, tuple(base + vec((0, 0.05, 0))), tuple(abs(along) * (L + 0.04) + vec((0, 0.1, 0)) + abs(f) * (W + 0.04)))  # base frame
    h.box(body, tuple(base + vec((0, H + 0.06, 0))), tuple(abs(along) * (L + 0.12) + vec((0, 0.1, 0)) + abs(f) * (W + 0.12)), 0.02)  # roof
    # corrugations on both long sides
    n = S(int(L / 0.35))
    for i in range(n):
        t = -L / 2 + (i + 0.5) * L / n
        for s in (-1, 1):
            h.box(body, tuple(base + along * t + f * s * (W / 2 + 0.01) + vec((0, H / 2, 0))), tuple(abs(along) * 0.1 + vec((0, H - 0.2, 0)) + abs(f) * 0.02))
    for t in doors:
        d = base + along * t + f * (W / 2 + 0.02)
        h.box(GREY, tuple(d + vec((0, 1.0, 0))), tuple(abs(along) * 0.9 + vec((0, 2.0, 0)) + abs(f) * 0.03))
        h.box(DARK, tuple(d + along * 0.32 + vec((0, 1.0, 0)) + f * 0.03), tuple(abs(along) * 0.14 + vec((0, 0.03, 0)) + abs(f) * 0.04))
        # landing and steps
        lp = C + along * t + f * (W / 2 + 0.6)
        h.box(GRATE, tuple(lp + vec((0, raised - 0.02, 0))), tuple(abs(along) * 1.4 + vec((0, 0.04, 0)) + abs(f) * 1.1))
        for s in (-1, 1):
            for k in (0, 1):
                q = lp + along * s * 0.66 + f * (k - 0.5) * 1.0
                h.rod(GALV, tuple(q), tuple(q + vec((0, raised, 0))), 0.025, S(6))
        h.box(GRATE, tuple(C + along * t + f * (W / 2 + 1.3) + vec((0, raised * 0.5, 0))), tuple(abs(along) * 1.0 + vec((0, 0.04, 0)) + abs(f) * 0.3))
        for s in (-1, 1):
            q = C + along * (t + s * 0.66) + f * (W / 2 + 0.05)
            handrail(h, [tuple(q + vec((0, raised, 0))), tuple(q + f * 1.1 + vec((0, raised, 0)))], 1.0, YEL, 1.0)
    for t in windows:
        bi.window_wall(h, tuple(base + along * t + f * (W / 2 + 0.03) + vec((0, H * 0.58, 0))), 1.1, 0.9, tuple(f))
        h.box(GREY, tuple(base + along * t + f * (W / 2 + 0.06) + vec((0, H * 0.58 - 0.5, 0))), tuple(abs(along) * 1.2 + vec((0, 0.04, 0)) + abs(f) * 0.08))
    if ac:  # split air conditioner on the back wall
        a = base + along * (L * 0.3) - f * (W / 2 + 0.2) + vec((0, 0.5, 0))
        h.box(WHITE, tuple(a), tuple(abs(along) * 0.8 + vec((0, 0.55, 0)) + abs(f) * 0.32), 0.02)
        h.disc(DARK, tuple(a - f * 0.165), tuple(-f), 0.2, 0.0, 0.005, S(16))
        h.tube(GREY, [tuple(a + along * 0.42 + vec((0, 0.1, 0))), tuple(a + along * 0.5 + f * 0.15 + vec((0, 0.4, 0))), tuple(a + along * 0.5 + f * 0.2 + vec((0, 1.2, 0)))], 0.02, S(6))


def container(h, c, length, facing, mat, doors_end=1, hgt=2.59):
    """ISO-style steel container (20 ft or 10 ft) on the ground: corrugated sides, corner posts, doors at one end.
    facing: direction of the long axis; doors_end +1 or -1 along it."""
    a = unitv(facing)
    side = vec((a[2], 0.0, -a[0]))
    C = vec(c)
    W = 2.44
    h.box(mat, tuple(C + vec((0, hgt / 2, 0))), tuple(abs(a) * length + vec((0, hgt, 0)) + abs(side) * W), 0.02)
    n = S(int(length / 0.42))
    for i in range(n):
        t = -length / 2 + 0.2 + (i + 0.5) * (length - 0.4) / n
        for s in (-1, 1):
            h.box(mat, tuple(C + a * t + side * s * (W / 2 + 0.01) + vec((0, hgt / 2, 0))), tuple(abs(a) * 0.2 + vec((0, hgt - 0.24, 0)) + abs(side) * 0.025))
    for t in (-1, 1):
        for s in (-1, 1):
            h.box(DARK, tuple(C + a * t * (length / 2 - 0.08) + side * s * (W / 2 - 0.08) + vec((0, hgt / 2, 0))), (0.17, hgt + 0.01, 0.17))
    e = C + a * doors_end * (length / 2 + 0.01)
    h.box(DARK, tuple(e + vec((0, hgt / 2, 0))), tuple(abs(side) * 0.02 + vec((0, hgt - 0.2, 0)) + abs(a) * 0.02))
    for s in (-0.6, -0.2, 0.2, 0.6):
        h.rod(STEEL, tuple(e + side * s + vec((0, 0.2, 0)) + a * doors_end * 0.03), tuple(e + side * s + vec((0, hgt - 0.2, 0)) + a * doors_end * 0.03), 0.013, S(5))


# ================================================================ CIVIL WORKS, FENCE, GATES, LIGHTS, MARKINGS
def ss_civil(out, rays):
    h = Hero('ss_civil', 'Service base: fence and gates, kerbs, drainage, cable trenches, markings, lighting, rig mats', floor=0.0)
    h.extra = {}
    x0, x1, z0, z1 = BASE
    with part(h, 'fence', Y, 0.0):
        bp.fence(h, [(x1, z0), (x0, z0), (x0, z1), (x1, z1), (x1, GATES['people'][1])])
        bp.fence(h, [(x1, GATES['people'][0]), (x1, GATES['main'][1])])
        bp.fence(h, [(x1, GATES['main'][0]), (x1, GATES['heavy'][1])])
        bp.fence(h, [(x1, GATES['heavy'][0]), (x1, z0)])
        for g in ('heavy', 'main'):  # gate posts: square tube, concrete footing, reflective bands
            for zz in GATES[g]:
                h.box(CONC, (x1, 0.15, zz), (0.6, 0.3, 0.6), 0.02)
                h.box(GREY, (x1, 1.35, zz), (0.2, 2.7, 0.2), 0.01)
                for y in (0.6, 1.2):
                    h.box(RED, (x1, y, zz), (0.205, 0.12, 0.205))
        for zz in GATES['people']:
            h.box(GREY, (x1, 1.1, zz), (0.1, 2.2, 0.1))
        # people's gate leaf, open inwards
        z = GATES['people'][1]
        h.bar(GALV, (x1 - 0.05, 0.15, z - 0.05), (x1 - 1.1, 0.15, z - 0.05), 0.04)
        h.bar(GALV, (x1 - 0.05, 1.9, z - 0.05), (x1 - 1.1, 1.9, z - 0.05), 0.04)
        h.bar(GALV, (x1 - 1.1, 0.15, z - 0.05), (x1 - 1.1, 1.9, z - 0.05), 0.04)
        h.box(GALV, (x1 - 0.58, 1.02, z - 0.05), (1.0, 1.7, 0.005))
        # main gate: sliding leaf parked on its rail outside the fence, to the north (the people's gate is to the south)
        zg1 = GATES['main'][0] - 0.2
        zg0 = zg1 - 7.2
        h.bar(STEEL, (x1 + 0.35, 0.03, zg0 - 0.2), (x1 + 0.35, 0.03, zg1 + 0.5), 0.08, 0.06)
        for y in (0.25, 1.05, 1.95):
            h.bar(GREY, (x1 + 0.35, y, zg0), (x1 + 0.35, y, zg1), 0.06)
        n = S(int((zg1 - zg0) / 0.5))
        for i in range(n + 1):
            zz = zg0 + (zg1 - zg0) * i / n
            h.rod(GREY, (x1 + 0.35, 0.25, zz), (x1 + 0.35, 1.95, zz), 0.016, S(5))
        h.bar(GREY, (x1 + 0.35, 0.25, zg0), (x1 + 0.35, 1.95, zg1), 0.04)
        for zz in (zg0 + 0.6, zg1 - 0.6):
            h.disc(DARK, (x1 + 0.35, 0.13, zz), X, 0.1, -0.03, 0.03, S(12))
        for zz in (zg0 + 1.6, zg1 - 1.2):  # guide posts with rollers
            for dx in (0.2, 0.5):
                h.box(GREY, (x1 + dx, 1.2, zz), (0.1, 2.4, 0.1))
    with part(h, 'gatehouse', Y, 0.0):
        gx, gz = GATEHOUSE
        h.box(CONC, (gx, 0.08, gz), (3.0, 0.16, 3.0), 0.02)
        h.box(CWHITE, (gx, 1.46, gz), (2.4, 2.6, 2.4), 0.02)
        h.box(GREY, (gx, 2.82, gz), (2.9, 0.12, 2.9), 0.02)
        for f in (X, NZ):
            F = vec(f)
            bi.window_wall(h, tuple(vec((gx, 1.75, gz)) + F * 1.215), 1.5, 1.0, f)
        h.box(GREY, (gx - 0.5, 1.15, gz + 1.215), (0.85, 2.0, 0.03))  # door to the south
        h.box(WHITE, (gx - 0.6, 1.6, gz - 1.36), (0.5, 0.45, 0.3), 0.02)  # AC unit under the window
        # boom barrier across the inner road, raised
        bx, bz = x1 - 2.2, GATES['main'][0] - 0.6  # boom barrier post beside the gate, inside
        h.box(CONC, (bx, 0.1, bz), (0.7, 0.2, 0.7), 0.02)
        h.box(YEL, (bx, 0.65, bz), (0.42, 1.1, 0.36), 0.02)
        h.box(DARK, (bx, 1.0, bz + 0.2), (0.2, 0.2, 0.06))
        for k in range(S(8)):
            y = 1.25 + 0.55 * k
            h.box(RED if k % 2 == 0 else WHITE, (bx, y + 0.27, bz + 0.05), (0.08, 0.55, 0.1))
        h.box(YEL, (bx, 0.6, GATES['main'][1] + 0.5), (0.3, 1.2, 0.3), 0.02)  # rest post
        bollard(h, gx + 1.8, gz - 1.6)
        bollard(h, gx + 1.8, gz + 1.2)
    with part(h, 'kerbs', Y, 0.0):
        r = ROADS['inner']
        for zz, skip in ((r[2] - 0.15, ()), (r[3] + 0.15, ())):
            x = r[0] + 1.0
            while x < r[1] - 1.0:
                if not (ROADS['west'][0] - 0.5 < x < ROADS['west'][1] + 0.5) and not (zz > 80 and -156.6 < x < -142.0):
                    h.box(CONC, (x, 0.08, zz), (1.96, 0.16, 0.18), 0.02)
                x += 2.0
        r = ROADS['west']
        for xx in (r[0] - 0.15, r[1] + 0.15):
            z = r[2] + 1.0
            while z < r[3] - 1.0:
                if not (ROADS['inner'][2] - 0.5 < z < ROADS['inner'][3] + 0.5) and not (xx > -157 and 86 < z < 115):
                    h.box(CONC, (xx, 0.08, z), (0.18, 0.16, 1.96), 0.02)
                z += 2.0
    with part(h, 'drainage', Y, 0.0):  # channels with gratings along the inner road, catch pits at the low end
        for zz in (ROADS['inner'][2] - 0.6, ROADS['inner'][3] + 0.6):
            xa, xb = -175.0, -120.0
            h.box(CONC, (0.5 * (xa + xb), 0.02, zz), (xb - xa, 0.04, 0.5))
            n = S(int((xb - xa) / 1.0))
            for i in range(n):
                x = xa + (i + 0.5) * (xb - xa) / n
                h.box(GRATE, (x, 0.045, zz), ((xb - xa) / n - 0.04, 0.012, 0.32))
        for px, pz in ((-176.0, ROADS['inner'][2] - 0.6), (-176.0, ROADS['inner'][3] + 0.6), (-119.5, 46.5)):
            h.box(CONC, (px, 0.04, pz), (1.2, 0.08, 1.2), 0.02)
            h.box(GRATE, (px, 0.085, pz), (0.8, 0.012, 0.8))
            h.box(DARK, (px, 0.09, pz), (0.82, 0.006, 0.05))
    with part(h, 'trench', Y, 0.0):  # covered cable trench from the generator to the service pad and to the gate
        for (xa, za), (xb, zb) in (((-151.0, 75.6), (-119.2, 75.6)), ((-119.2, 75.6), (-119.2, 86.8))):
            L = math.hypot(xb - xa, zb - za)
            n = int(L / 1.0)
            for i in range(n):
                t = (i + 0.5) / n
                x, z = xa + (xb - xa) * t, za + (zb - za) * t
                size = (L / n - 0.03, 0.05, 0.7) if abs(zb - za) < 0.1 else (0.7, 0.05, L / n - 0.03)
                h.box(CONC if i % 5 else PLATE, (x, 0.025, z), size, 0.005)
    with part(h, 'markings', Y, 0.0):
        r = ROADS['inner']
        for zz in (r[2] + 0.25, r[3] - 0.25):  # edge lines
            paint(h, WHITE, (r[0] + 1.0, zz), (r[1] + 2.0, zz), 0.12)
        dashed(h, WHITE, (r[0] + 2.0, 0.5 * (r[2] + r[3])), (r[1] + 1.5, 0.5 * (r[2] + r[3])), 0.12, 3.0, 3.0)
        paint(h, WHITE, (FX - 1.2, r[2] + 0.2), (FX - 1.2, 0.5 * (r[2] + r[3]) - 0.1), 0.35)  # stop line at the gate
        for k in range(7):  # pedestrian crossing to the office
            x = -153.8 + 0.6 * k
            paint(h, WHITE, (x, r[2] + 0.4), (x, r[3] - 0.4), 0.3)
        # walkway from the people's gate along the yard and the workshop to the crossing: green with white edges
        for zz, mat, w in ((86.1, GREEN, 1.0), (85.55, WHITE, 0.08), (86.65, WHITE, 0.08)):
            paint(h, mat, (FX - 0.2, zz), (-142.4, zz), w, 0.044 if mat == GREEN else 0.047)
        # parking bays
        p = SLABS['parking']
        for k in range(5):
            x = p[0] + 1.0 + 3.0 * k
            paint(h, WHITE, (x, p[2] + 6.5), (x, p[3] - 0.6), 0.1)
        for k in range(4):
            x = p[0] + 2.5 + 3.0 * k
            h.box(CONC, (x, 0.1, p[3] - 1.5), (1.6, 0.12, 0.2), 0.03)
            h.box(YEL, (x, 0.165, p[3] - 1.5), (1.6, 0.01, 0.2))
        # the lifting zone round the crane: a red and white painted line, the crane's way in left open at the north
        lx0, lx1, lz0, lz1 = LIFT_ZONE
        dashed(h, RED, (lx0, lz0), (-132.6, lz0), 0.2, 0.8, 0.0, WHITE)
        dashed(h, RED, (-127.0, lz0), (lx1, lz0), 0.2, 0.8, 0.0, WHITE)
        dashed(h, RED, (lx1, lz0), (lx1, lz1), 0.2, 0.8, 0.0, WHITE)
        dashed(h, RED, (lx1, lz1), (lx0, lz1), 0.2, 0.8, 0.0, WHITE)
        dashed(h, RED, (lx0, lz1), (lx0, lz0), 0.2, 0.8, 0.0, WHITE)
        # assembly point
        ax, az = ASSEMBLY
        for (a, b) in (((ax - 2, az - 2), (ax + 2, az - 2)), ((ax + 2, az - 2), (ax + 2, az + 2)), ((ax + 2, az + 2), (ax - 2, az + 2)), ((ax - 2, az + 2), (ax - 2, az - 2))):
            paint(h, GREEN, a, b, 0.25)
        paint(h, GREEN, (ax - 1.2, az), (ax + 1.2, az), 0.3)
        paint(h, GREEN, (ax, az - 1.2), (ax, az + 1.2), 0.3)
        # keep-clear box in front of the heavy gate (emergency access)
        for zz in (GATES['heavy'][0] + 0.5, GATES['heavy'][1] - 0.5):
            paint(h, YEL, (FX - 0.6, zz), (FX - 4.0, zz), 0.15)
        for k in range(8):
            z = GATES['heavy'][0] + 1.5 + 2.0 * k
            paint(h, YEL, (FX - 0.6, z), (FX - 4.0, z + 1.8), 0.15)
    with part(h, 'lights', Y, 0.0):
        for x, z, f in LIGHTS:
            bp.light_pole(h, x, z, f)
    with part(h, 'mats', Y, 0.0):  # steel rig mats: plate with a welded edge frame, lifting lugs
        for (mx0, mx1, mz0, mz1) in RIG_MATS:
            n = max(1, int(round((mx1 - mx0) / 2.4)))
            w = (mx1 - mx0) / n
            for i in range(n):
                cx = mx0 + w * (i + 0.5)
                h.box(PLATE, (cx, 0.03, 0.5 * (mz0 + mz1)), (w - 0.06, 0.06, mz1 - mz0), 0.01)
                for s in (-1, 1):
                    h.box(OILED, (cx + s * (w / 2 - 0.08), 0.045, 0.5 * (mz0 + mz1)), (0.1, 0.07, mz1 - mz0 - 0.04))
                    h.eye(YEL, (cx, 0.06, 0.5 * (mz0 + mz1) + s * ((mz1 - mz0) / 2 - 0.15)), Z, 0.05, 0.02)
    h.extra['plan'] = {'fence': FX, 'base': list(BASE), 'gates': {k: list(v) for k, v in GATES.items()}, 'roads': {k: list(v) for k, v in ROADS.items()},
                       'slabs': {k: list(v) for k, v in SLABS.items()}, 'liftZone': list(LIFT_ZONE), 'rigMats': [list(m) for m in RIG_MATS]}
    h.view = {'az': 0.7, 'el': 0.6, 'dist': 90.0}
    return finish(h, out, rays)


# ================================================================ FLUID AREA
def vtank(h, x, z, band):
    r, H = TANK_R, TANK_H
    h.lathe(CONC, (x, 0.0, z), Y, [(0.0, 0.0), (r + 0.3, 0.0), (r + 0.3, 0.2), (0.0, 0.2)], S(24))
    y0 = 0.2
    h.lathe(GREY, (x, y0, z), Y, [(0.0, 0.0), (r, 0.0), (r, H), (r * 0.18, H + 0.38), (0.0, H + 0.4)], S(32))
    for k in range(1, 4):
        h.ringbar(STEELP, (x, y0 + H * k / 4, z), Y, r + 0.003, 0.006, S(32), 4)
    h.lathe(band, (x, y0 + H * 0.62, z), Y, [(r + 0.006, 0.0), (r + 0.006, 0.55)], S(32), caps=False)
    # caged ladder on the east side and a guard rail round the roof edge
    lx = x + r + 0.2
    for s in (-1, 1):
        h.rod(YEL, (lx, y0, z + s * 0.22), (lx, y0 + H + 1.0, z + s * 0.22), 0.022, S(6))
        h.bar(YEL, (x + r, y0 + 1.0, z + s * 0.22), (lx, y0 + 1.0, z + s * 0.22), 0.04, 0.02)
        h.bar(YEL, (x + r, y0 + H - 0.5, z + s * 0.22), (lx, y0 + H - 0.5, z + s * 0.22), 0.04, 0.02)
    for k in range(int((H + 0.8) / 0.3)):
        h.rod(YEL, (lx, y0 + 0.3 + 0.3 * k, z - 0.22), (lx, y0 + 0.3 + 0.3 * k, z + 0.22), 0.012, S(4))
    for k in range(int((H - 2.2) / 0.75) + 1):
        h.ringbar(YEL, (lx + 0.35, y0 + 2.4 + 0.75 * k, z), Y, 0.38, 0.012, S(14), 4, -PI * 0.7, PI * 0.7, X)
    for k in range(4):
        a = -PI / 2 + PI * k / 3
        h.rod(YEL, (lx + 0.35 + 0.38 * math.cos(a), y0 + 2.4, z + 0.38 * math.sin(a)), (lx + 0.35 + 0.38 * math.cos(a), y0 + H + 1.0, z + 0.38 * math.sin(a)), 0.012, S(4))
    for k in range(S(12)):
        a = -PI * 0.35 + PI * 0.7 * k / (S(12) - 1)
        p = (x + (r - 0.12) * math.cos(a), y0 + H + 0.02, z + (r - 0.12) * math.sin(a))
        h.rod(YEL, p, (p[0], p[1] + 1.0, p[2]), 0.018, S(5))
    h.ringbar(YEL, (x, y0 + H + 1.0, z), Y, r - 0.12, 0.02, S(24), 5, -PI * 0.35, PI * 0.35, X)
    h.ringbar(YEL, (x, y0 + H + 0.5, z), Y, r - 0.12, 0.016, S(24), 5, -PI * 0.35, PI * 0.35, X)
    # roof hatch and vent
    h.lathe(GREY, (x + 0.6, y0 + H + 0.2, z + 0.3), Y, [(0.0, 0), (0.3, 0), (0.3, 0.12), (0.0, 0.14)], S(14))
    h.tube(GREY, [(x - 0.4, y0 + H + 0.3, z - 0.2), (x - 0.4, y0 + H + 0.8, z - 0.2), (x - 0.6, y0 + H + 0.9, z - 0.2), (x - 0.75, y0 + H + 0.7, z - 0.2)], 0.05, S(8))
    # manway on the west side
    h.rod(GREY, (x - r + 0.05, y0 + 0.75, z), (x - r - 0.2, y0 + 0.75, z), 0.3, S(18))
    h.disc(GREY, (x - r - 0.2, y0 + 0.75, z), NX, 0.38, 0.0, 0.04, S(18))
    bp.nuts(h, STEEL, (x - r - 0.24, y0 + 0.75, z), NX, 0.34, 12, 0.014, 0.016)
    # level gauge: float board on the south side
    h.bar(GALV, (x + 0.3, y0 + 0.3, z + r + 0.08), (x + 0.3, y0 + H - 0.1, z + r + 0.08), 0.12, 0.02, X)
    h.box(ORANGE, (x + 0.3, y0 + H * 0.58, z + r + 0.1), (0.1, 0.06, 0.03))
    # outlet with its valve to the east, inlet at the top
    h.rod(GREY, (x + r - 0.05, y0 + 0.45, z + 0.6), (x + r + 0.6, y0 + 0.45, z + 0.6), 0.055, S(12))
    bp.gate_valve(h, (x + r + 0.45, y0 + 0.45, z + 0.6), X, 0.055)
    h.tube(GREY, [(x + r * 0.7, y0 + H + 0.05, z - 0.7), (x + r * 0.7, y0 + H + 0.4, z - 0.7), (x + r + 0.5, y0 + H + 0.4, z - 0.7), (x + r + 0.5, 1.2, z - 0.7),
                  (HEADER_X, 1.2, z - 0.7), (HEADER_X, HEADER_Y, z - 0.7)], 0.045, S(10), bend=0.18)
    # sampling point on the outlet
    h.rod(SS, (x + r + 0.2, y0 + 0.45, z + 0.6), (x + r + 0.2, y0 + 0.2, z + 0.6), 0.01, S(6))
    h.box(RED, (x + r + 0.2, y0 + 0.24, z + 0.6), (0.04, 0.04, 0.08))


def pump_skid(h, x, z):
    """Centrifugal transfer pump on a base frame: suction at the end towards the tanks (-x), discharge up, motor to +x."""
    h.box(CONC, (x, 0.2, z), (2.6, 0.16, 1.1), 0.02)
    for s in (-1, 1):
        h.channel(GREY, (x - 1.2, 0.35, z + s * 0.4), (x + 1.2, 0.35, z + s * 0.4), 0.14, 0.06, 0.008, Y)
    h.box(GREY, (x, 0.43, z), (2.4, 0.02, 0.9))
    h.small_motor(BLUE, (x + 0.1, 0.72, z), X, 0.24, 0.9, Y, S(18))
    h.box(YEL, (x - 0.15, 0.72, z), (0.36, 0.3, 0.34), 0.02)  # coupling guard
    h.lathe(GREY, (x - 0.35, 0.72, z), NX, [(0.1, 0), (0.24, 0.05), (0.3, 0.2), (0.3, 0.34), (0.2, 0.4), (0.08, 0.5)], S(18))
    h.box(GREY, (x - 0.6, 0.55, z), (0.3, 0.24, 0.3))
    h.rod(GREY, (x - 0.85, 0.72, z), (x - 1.35, 0.72, z), 0.06, S(10))  # suction
    h.rod(GREY, (x - 0.6, 1.0, z), (x - 0.6, 1.35, z), 0.045, S(10))  # discharge
    bp.check_valve(h, (x - 0.6, 1.35, z), Y, 0.045)
    bp.gauge(h, f'pg_{int(abs(z) * 10)}', (x - 0.6, 1.62, z + 0.12), Z, 0.05, 0.08)


def ss_fluids(out, rays):
    h = Hero('ss_fluids', 'Service base: bunded fluid area with tanks, mixing, pumps, filters, manifold and transfer line', floor=0.0)
    h.extra = {}
    bx0, bx1, bz0, bz1 = SLABS['bund']
    with part(h, 'bund', Y, 0.0):
        h.box(CONC, (0.5 * (bx0 + bx1), 0.06, 0.5 * (bz0 + bz1)), (bx1 - bx0, 0.12, bz1 - bz0), 0.02)  # slab, to a fall
        t = 0.25
        for (p, q) in (((bx0, bz0), (bx1, bz0)), ((bx1, bz0), (bx1, bz1)), ((bx1, bz1), (bx0, bz1)), ((bx0, bz1), (bx0, bz0))):
            if p[0] == q[0] == bx1:  # the east wall, open for the stile
                for za, zb in ((bz0, STILE_Z - 0.6), (STILE_Z + 0.6, bz1)):
                    h.box(CONC, (bx1 - t / 2, BUND_WALL / 2, 0.5 * (za + zb)), (t, BUND_WALL, zb - za), 0.02)
                continue
            c = (0.5 * (p[0] + q[0]), BUND_WALL / 2, 0.5 * (p[1] + q[1]))
            size = (abs(q[0] - p[0]) + t, BUND_WALL, t) if p[1] == q[1] else (t, BUND_WALL, abs(q[1] - p[1]) + t)
            h.box(CONC, c, size, 0.02)
        h.box(CONC, (bx1 - t / 2, BUND_WALL * 0.25, STILE_Z), (t, BUND_WALL * 0.5, 1.2), 0.02)  # sill of the stile
        stairs(h, (bx1 + 1.0, 0.0, STILE_Z), (bx1 - 0.0, BUND_WALL, STILE_Z), 1.0)
        h.box(GRATE, (bx1 - 0.2, BUND_WALL, STILE_Z), (0.7, 0.04, 1.0))
        stairs(h, (bx1 - 0.55, BUND_WALL, STILE_Z), (bx1 - 1.4, 0.12, STILE_Z), 1.0)
        # sump with a grating in the south-east corner
        h.box(DARK, (bx1 - 1.0, 0.125, bz1 - 1.0), (0.9, 0.01, 0.9))
        h.box(GRATE, (bx1 - 1.0, 0.13, bz1 - 1.0), (0.8, 0.012, 0.8))
        h.tube(GREY, [(bx1 - 1.0, 0.13, bz1 - 0.6), (bx1 - 1.0, 0.9, bz1 - 0.55), (bx1 + 0.3, 0.9, bz1 - 0.55), (bx1 + 0.3, 0.2, bz1 - 0.55)], 0.04, S(8))
        bp.gate_valve(h, (bx1 + 0.3, 0.45, bz1 - 0.55), Y, 0.04)  # drain valve, kept shut
    with part(h, 'tanks', Y, 0.0):
        vtank(h, *TANKS['fluidA'], BLUE)
        vtank(h, *TANKS['fluidB'], BLUE)
        vtank(h, *TANKS['returns'], BROWN)
    with part(h, 'mixing', Y, 0.0):
        mx, mz = MIX_AT
        L = 6.0
        h.box(GREY, (mx, 0.22, mz), (2.6, 0.2, L + 0.2))  # skid
        for k in range(4):
            h.box(GREY, (mx, 0.22, mz - L / 2 + 0.2 + k * (L - 0.4) / 3), (2.6, 0.24, 0.16))
        h.box(GREY, (mx, 1.42, mz), (2.4, 2.2, L), 0.04)
        for k in range(S(8)):
            z = mz - L / 2 + 0.4 + k * (L - 0.8) / (S(8) - 1)
            for s in (-1, 1):
                h.box(GREY, (mx + s * 1.215, 1.42, z), (0.03, 2.1, 0.1))  # stiffeners
        h.box(GRATE, (mx, 2.56, mz), (2.6, 0.04, L))
        handrail(h, [(mx - 1.28, 2.58, mz - L / 2), (mx - 1.28, 2.58, mz + L / 2), (mx + 1.28, 2.58, mz + L / 2), (mx + 1.28, 2.58, mz - L / 2)], 1.0, YEL, 1.5)
        for k in (-1, 1):  # agitators: motor and gearbox on the roof
            z = mz + k * 1.4
            h.box(GREY, (mx, 2.68, z), (0.6, 0.2, 0.6))
            h.small_motor(BLUE, (mx, 2.8, z), Y, 0.2, 0.7, X, S(16))
        stairs(h, (mx + 2.6, 0.12, mz + 2.2), (mx + 1.3, 2.56, mz + 2.2), 0.8)
        # mixing hopper on its stand with the jet tee, feeding the tank
        hx, hz = HOPPER_AT
        for dx in (-0.45, 0.45):
            for dz in (-0.45, 0.45):
                h.rod(GALV, (hx + dx, 0.12, hz + dz), (hx + dx * 0.6, 1.2, hz + dz * 0.6), 0.03, S(6))
        h.lathe(GREY, (hx, 0.9, hz), Y, [(0.08, 0), (0.55, 0.5), (0.55, 0.75), (0.5, 0.75)], S(16), caps=False)
        h.box(GALV, (hx, 1.66, hz), (1.1, 0.03, 0.6))  # sack table
        h.rod(GREY, (hx, 0.9, hz), (hx, 0.55, hz), 0.05, S(10))
        h.rod(GREY, (hx - 0.6, 0.55, hz), (hx + 0.5, 0.55, hz), 0.06, S(10))
        h.tube(GREY, [(hx - 0.6, 0.55, hz), (mx + 1.5, 0.55, hz), (mx + 1.5, 2.2, hz), (mx + 1.22, 2.2, hz)], 0.06, S(10), bend=0.2)
        bp.gate_valve(h, (hx + 0.35, 0.55, hz), X, 0.06)
    with part(h, 'pumps', Y, 0.0):
        for (px, pz) in PUMPS:
            pump_skid(h, px, pz)
            # suction from the tank outlet, discharge to the header
            h.tube(GREY, [(TANKS['fluidA'][0] + TANK_R + 0.6, 0.65, pz + 0.6), (px - 1.7, 0.65, pz + 0.6), (px - 1.7, 0.72, pz), (px - 1.35, 0.72, pz)], 0.055, S(10), bend=0.2)
            h.tube(GREY, [(px - 0.6, 1.55, pz), (px - 0.6, 1.8, pz), (HEADER_X, 1.8, pz), (HEADER_X, HEADER_Y + 0.1, pz)], 0.045, S(10), bend=0.15)
    with part(h, 'filters', Y, 0.0):
        fx, fz = FILTER_AT
        h.box(GREY, (fx, 0.2, fz), (2.0, 0.16, 1.6))
        for dz in (-0.4, 0.4):
            h.lathe(SS, (fx, 0.3, fz + dz), Y, [(0.0, 0), (0.24, 0), (0.26, 0.1), (0.26, 1.15), (0.3, 1.15), (0.3, 1.22), (0.1, 1.32), (0.0, 1.34)], S(18))
            bp.nuts(h, STEEL, (fx, 1.5, fz + dz), Y, 0.28, 8, 0.012, 0.014)
            bp.gauge(h, f'dp_{int((dz + 1) * 10)}', (fx + 0.32, 1.2, fz + dz), X, 0.045, 0.06)
        h.rod(GREY, (fx - 0.2, 0.7, fz - 0.7), (fx - 0.2, 0.7, fz + 0.7), 0.05, S(10))
        h.rod(GREY, (fx + 0.2, 0.9, fz - 0.7), (fx + 0.2, 0.9, fz + 0.7), 0.05, S(10))
        h.tube(GREY, [(fx + 0.2, 0.9, fz - 0.7), (fx + 0.2, 0.9, fz - 1.1), (HEADER_X, 0.9, fz - 1.1), (HEADER_X, HEADER_Y, fz - 1.1)], 0.05, S(10), bend=0.15)
        h.tube(GREY, [(fx - 0.2, 0.7, fz + 0.7), (fx - 0.2, 0.7, fz + 1.0), (HEADER_X, 0.7, fz + 1.0), (HEADER_X, HEADER_Y, fz + 1.0)], 0.05, S(10), bend=0.15)
        h.tube(GREY, [(TANKS['returns'][0] + TANK_R + 0.6, 0.65, TANKS['returns'][1] + 0.6), (HEADER_X, 0.65, TANKS['returns'][1] + 0.6), (HEADER_X, HEADER_Y, TANKS['returns'][1] - 0.2)], 0.055, S(10), bend=0.2)
    with part(h, 'manifold', Y, 0.0):
        za, zb = bz0 + 1.5, bz1 - 2.0
        h.rod(GREY, (HEADER_X, HEADER_Y, za), (HEADER_X, HEADER_Y, zb), 0.075, S(12))
        z = za
        while z <= zb:
            h.bar(GALV, (HEADER_X, 0.12, z), (HEADER_X, HEADER_Y - 0.075, z), 0.08, 0.08)
            h.box(GALV, (HEADER_X, HEADER_Y - 0.085, z), (0.3, 0.02, 0.12))
            z += 3.0
        for zz in (PUMPS[0][1], PUMPS[1][1], FILTER_AT[1] - 1.1, FILTER_AT[1] + 1.0, TANKS['returns'][1] - 0.2, MIX_AT[1]):
            bp.gate_valve(h, (HEADER_X + 0.0, HEADER_Y, zz + 0.45), Z, 0.075, Y, GREY, YEL, 0.8)
        bp.gauge(h, 'pg_header', (HEADER_X, HEADER_Y + 0.35, za + 1.0), X, 0.06, 0.1)
        # sampling points with a drip tray
        for zz in (za + 2.0, zb - 1.0):
            h.rod(SS, (HEADER_X, HEADER_Y, zz), (HEADER_X + 0.35, HEADER_Y - 0.15, zz), 0.012, S(6))
            h.box(RED, (HEADER_X + 0.38, HEADER_Y - 0.15, zz), (0.05, 0.05, 0.1))
            h.box(SS, (HEADER_X + 0.38, 0.2, zz), (0.35, 0.06, 0.35))
        # the transfer line: up over the wall, along the north fence on sleepers, to the fill point at the pad
        fx, fz = FILL_AT
        pts = [(HEADER_X, HEADER_Y, za), (HEADER_X, HEADER_Y, bz0 - 0.5), (HEADER_X + 0.4, HEADER_Y, TRANSFER_Z), (fx - 0.6, HEADER_Y, TRANSFER_Z), (fx, HEADER_Y, TRANSFER_Z)]
        h.tube(GREY, pts, 0.06, S(10), bend=0.3)
        x = HEADER_X + 2.0
        while x < fx - 1.0:
            if not (ROADS['west'][0] - 0.3 < x < ROADS['west'][1] + 0.3):
                bp.sleeper(h, x, TRANSFER_Z, HEADER_Y, 0.06, Z)
            x += 3.0
        for xx in (HEADER_X + 6.0, -150.0):
            bp.flange(h, (xx, HEADER_Y, TRANSFER_Z), X, 0.06)
        # fill point: valve, quick coupling, a stand and the hose on its reel
        h.rod(GREY, (fx, HEADER_Y, TRANSFER_Z), (fx, 1.05, TRANSFER_Z), 0.06, S(10))
        bp.gate_valve(h, (fx, 0.95, TRANSFER_Z), Y, 0.06)
        h.rod(GREY, (fx, 1.2, TRANSFER_Z), (fx, 1.2, fz + 0.3), 0.06, S(10))
        h.lathe(STEEL, (fx, 1.2, fz + 0.3), Z, [(0.08, 0), (0.08, 0.12), (0.06, 0.16)], S(12))
        h.box(GALV, (fx, 0.55, fz + 0.2), (0.12, 1.1, 0.12))
        rx, rz = fx + 1.4, fz
        for s in (-1, 1):
            h.bar(GALV, (rx, 0.0, rz + s * 0.45), (rx, 0.9, rz + s * 0.45), 0.08, 0.06, X)
        h.lathe(RUB, (rx, 0.85, rz), Z, [(0.25, -0.38), (0.55, -0.38), (0.55, 0.38), (0.25, 0.38)], S(20))
        for s in (-1, 1):
            h.disc(RED, (rx, 0.85, rz + s * 0.4), Z, 0.7, -0.02, 0.02, S(20))
        h.hose([(rx - 0.4, 0.5, rz + 0.3), (fx + 0.3, 0.4, fz + 0.5), (fx, 1.0, fz + 0.5), (fx, 1.2, fz + 0.45)], 0.04, S(8))
    with part(h, 'spill', Y, 0.0):  # spill kit bin and absorbent pads at the stile
        sx, sz = bx1 + 1.2, STILE_Z - 2.0
        h.box(YEL, (sx, 0.45, sz), (0.8, 0.9, 0.7), 0.04)
        h.box(YEL, (sx, 0.93, sz), (0.86, 0.06, 0.76), 0.02)
        h.box(DARK, (sx + 0.41, 0.5, sz), (0.01, 0.3, 0.5))
        for dz in (-0.25, 0.25):
            bi.wheel(h, (sx - 0.35, 0.08, sz + dz), 0.08, 0.05, False, 1)
        fire_point(h, bx1 + 1.2, STILE_Z + 3.0, X)
    h.extra['fluids'] = {'tanks': {k: list(v) for k, v in TANKS.items()}, 'tankR': TANK_R, 'tankH': TANK_H, 'mix': list(MIX_AT), 'header': [HEADER_X, HEADER_Y],
                         'fill': list(FILL_AT), 'bundWall': BUND_WALL, 'stile': STILE_Z}
    h.view = {'az': 0.9, 'el': 0.45, 'dist': 34.0}
    return finish(h, out, rays)


# ================================================================ SUPPORT AND PERSONNEL
def ss_support(out, rays):
    h = Hero('ss_support', 'Service base: office, first aid and PPE, shelter, generator, power distribution, compressor, safety', floor=0.0)
    h.extra = {}
    with part(h, 'office', Y, 0.0):
        ox, oz = OFFICE
        cabin(h, (ox, 0.0, oz), 6.0, 2.6, 2.6, X, CWHITE, doors=(0.6,), windows=(-1.8, 2.0))
        h.plate_label((ox + 1.33, 2.3, oz - 1.0), X, 0.8, 0.25)
    with part(h, 'ppe', Y, 0.0):
        px, pz = PPE
        container(h, (px, 0.0, pz), 6.06, Z, CBLUE, doors_end=1)
        # side door and first aid cabinet on the east face
        h.box(DARK, (px + 1.23, 1.05, pz - 1.0), (0.03, 2.0, 0.9))
        h.box(WHITE, (px + 1.26, 1.5, pz + 0.8), (0.06, 0.5, 0.5), 0.01)
        h.box(GREEN, (px + 1.295, 1.5, pz + 0.8), (0.006, 0.36, 0.1))
        h.box(GREEN, (px + 1.295, 1.5, pz + 0.8), (0.006, 0.1, 0.36))
        h.box(GALV, (px + 1.6, 0.1, pz - 1.0), (0.7, 0.2, 1.0))  # step
        # stretcher on the wall
        h.box(ORANGE, (px + 1.27, 1.2, pz + 2.0), (0.05, 1.9, 0.5), 0.02)
    with part(h, 'eyewash', Y, 0.0):
        ex, ez = EYEWASH
        h.box(CONC, (ex, 0.05, ez), (1.2, 0.1, 1.2), 0.02)
        h.rod(GREEN, (ex, 0.1, ez), (ex, 2.3, ez), 0.04, S(8))
        h.tube(GREEN, [(ex, 2.3, ez), (ex, 2.35, ez), (ex - 0.45, 2.35, ez)], 0.03, S(8))
        h.lathe(GREEN, (ex - 0.45, 2.2, ez), Y, [(0.0, 0), (0.18, 0.0), (0.06, 0.14), (0.03, 0.15)], S(14), caps=False)
        h.rod(SS, (ex - 0.2, 2.3, ez), (ex - 0.2, 1.5, ez), 0.008, S(4))
        h.box(GREEN, (ex - 0.2, 1.45, ez), (0.15, 0.03, 0.03))
        h.rod(GREEN, (ex, 1.0, ez), (ex - 0.3, 1.0, ez), 0.025, S(6))
        h.lathe(GREEN, (ex - 0.4, 0.95, ez), Y, [(0.03, 0), (0.18, 0.05), (0.2, 0.08), (0.17, 0.08)], S(14), caps=False)
        h.box(GREEN, (ex + 0.1, 1.9, ez), (0.02, 0.4, 0.4))
        h.box(WHITE, (ex + 0.112, 1.9, ez), (0.004, 0.3, 0.3))
    with part(h, 'shelter', Y, 0.0):
        sx, sz = SHELTER
        h.box(CONC, (sx, 0.06, sz), (2.8, 0.12, 3.2), 0.02)
        for dx in (-1.2, 1.2):
            for dz in (-1.4, 1.4):
                h.box(GALV, (sx + dx, 1.2, sz + dz), (0.08, 2.4 + (0.2 if dx > 0 else 0.0), 0.08))
        h.cast(GALV, [(sx - 1.5, 2.38), (sx + 1.5, 2.62), (sx + 1.5, 2.66), (sx - 1.5, 2.42)], sz - 1.7, sz + 1.7, 'z')
        for k in range(S(10)):
            z = sz - 1.6 + 3.2 * k / (S(10) - 1)
            h.cast(GALV, [(sx - 1.5, 2.42), (sx + 1.5, 2.66), (sx + 1.5, 2.69), (sx - 1.5, 2.45)], z - 0.03, z + 0.03, 'z')
        h.box(GALV, (sx - 1.24, 1.3, sz), (0.02, 1.6, 2.8))  # back screen (west)
        h.box(WOOD, (sx - 0.8, 0.45, sz), (0.4, 0.05, 2.6))  # bench
        for dz in (-1.1, 1.1):
            h.box(GALV, (sx - 0.8, 0.22, sz + dz), (0.35, 0.44, 0.05))
        h.lathe(BLUE, (sx - 0.9, 0.12, sz + 1.5), Y, [(0.0, 0), (0.16, 0), (0.16, 0.9), (0.0, 0.92)], S(12))  # water cooler
    with part(h, 'generator', Y, 0.0):
        gx, gz = GENERATOR
        h.box(CONC, (gx, 0.1, gz), (2.8, 0.2, 4.6), 0.02)
        h.box(GREY, (gx, 0.32, gz), (2.3, 0.24, 4.1))  # base frame (fuel tank inside)
        h.box(YEL, (gx, 1.55, gz), (2.2, 2.2, 4.0), 0.03)
        for s in (-1, 1):
            for k in range(3):
                h.box(DARK, (gx + s * 1.105, 1.6, gz - 1.3 + 1.3 * k), (0.02, 1.5, 0.9))  # doors
                h.box(YEL, (gx + s * 1.115, 1.6, gz - 1.3 + 1.3 * k), (0.015, 1.3, 0.8))
            for k in range(S(8)):
                h.box(DARK, (gx + s * 1.12, 2.35 - 0.1 * (k % 4) - (0.9 if k >= 4 else 0), gz - 1.7), (0.01, 0.03, 0.5))
        h.box(DARK, (gx, 1.6, gz + 2.01), (1.8, 1.7, 0.02))  # radiator grille
        for k in range(S(12)):
            h.box(GREY, (gx, 0.85 + 0.13 * k, gz + 2.02), (1.75, 0.03, 0.01))
        h.rod(GREY, (gx + 0.4, 2.65, gz - 1.0), (gx + 0.4, 3.5, gz - 1.0), 0.09, S(10))
        h.box(DARK, (gx + 0.4, 3.52, gz - 0.97), (0.22, 0.02, 0.24))  # rain cap
        h.box(RED, (gx + 1.12, 1.9, gz + 1.5), (0.02, 0.14, 0.14))  # emergency stop
        # earth rod and cable entry
        h.rod(COPPER, (gx + 1.4, 0.0, gz + 1.9), (gx + 1.4, 0.3, gz + 1.9), 0.012, S(6))
    with part(h, 'board', Y, 0.0):
        bx, bz = BOARD
        h.box(CONC, (bx, 0.05, bz), (1.0, 0.1, 2.2), 0.02)
        for dz in (-0.9, 0.9):
            h.box(GALV, (bx - 0.25, 1.2, bz + dz), (0.08, 2.4, 0.08))
        h.box(GALV, (bx - 0.05, 2.45, bz), (0.8, 0.04, 2.3))  # canopy
        h.box(GREY, (bx - 0.15, 1.25, bz), (0.4, 1.8, 1.7), 0.02)
        h.box(GREY, (bx + 0.06, 1.25, bz - 0.43), (0.02, 1.7, 0.82))
        h.box(GREY, (bx + 0.06, 1.25, bz + 0.43), (0.02, 1.7, 0.82))
        for dz in (-0.05, 0.05):
            h.box(DARK, (bx + 0.08, 1.25, bz + dz), (0.03, 0.2, 0.03))
        h.box(YEL, (bx + 0.075, 1.8, bz + 0.43), (0.005, 0.16, 0.18))  # warning label
        h.box(RED, (bx + 0.09, 1.4, bz - 0.43), (0.04, 0.1, 0.1))
        # cable trays on posts: generator -> board -> office, and the trench to the pad
        tray = [(GENERATOR[0] + 1.2, 2.5, GENERATOR[1] - 0.5), (bx - 0.3, 2.5, GENERATOR[1] - 0.5), (bx - 0.3, 2.5, bz)]
        tray2 = [(bx - 0.3, 2.5, bz), (bx - 0.3, 2.5, OFFICE[1] + 1.5), (OFFICE[0] + 1.35, 2.5, OFFICE[1] + 1.5)]
        for pts in (tray, tray2):
            for (a, b) in zip(pts, pts[1:]):
                h.channel(GALV, a, b, 0.08, 0.3, 0.004, NY)
        for p in ((bx - 0.3, GENERATOR[1] - 0.5), (bx - 0.3, 66.0), (bx - 0.3, 62.0), (bx - 0.3, OFFICE[1] + 1.5), (-150.2, OFFICE[1] + 1.5)):
            h.box(GALV, (p[0], 1.25, p[1]), (0.08, 2.5, 0.08))
            h.box(GALV, (p[0], 2.44, p[1]), (0.1, 0.04, 0.4))
        h.tube(DARK, [(bx - 0.15, 0.35, bz + 0.5), (bx - 0.4, 0.1, bz + 0.6), (bx - 0.4, -0.2, bz + 0.6)], 0.03, S(6))
    with part(h, 'compressor', Y, 0.0):
        cx, cz = COMPRESSOR
        h.box(CONC, (cx, 0.05, cz), (1.6, 0.1, 2.4), 0.02)
        h.box(GREY, (cx, 0.15, cz), (1.3, 0.1, 2.1))
        h.lathe(RED, (cx, 0.62, cz - 1.0), Z, [(0.0, 0), (0.3, 0.02), (0.36, 0.15), (0.36, 1.2), (0.3, 1.33), (0.0, 1.35)], S(18))  # air receiver
        h.box(BLUE, (cx, 0.75, cz + 0.55), (1.0, 1.1, 0.9), 0.03)
        for k in range(S(6)):
            h.box(DARK, (cx + 0.51, 0.55 + 0.1 * k, cz + 0.55), (0.01, 0.04, 0.7))
        bp.gauge(h, 'pg_air', (cx + 0.32, 1.05, cz - 0.6), X, 0.05, 0.08)
        h.rod(SS, (cx, 0.98, cz - 0.6), (cx, 1.25, cz - 0.6), 0.03, S(6))  # relief valve
        h.hose([(cx + 0.38, 0.6, cz - 0.3), (cx + 0.6, 0.2, cz - 0.1), (cx + 0.9, 0.1, cz + 0.6), (cx + 0.6, 0.4, cz + 1.0)], 0.018, S(6))
    with part(h, 'safety', Y, 0.0):
        fire_point(h, OFFICE[0] + 2.0, OFFICE[1] + 3.0, X)
        fire_point(h, -143.0, 88.2, NZ)  # at the workshop
        fire_point(h, GATEHOUSE[0] - 2.2, GATEHOUSE[1] - 0.2, X)
        fire_point(h, -163.0, 96.0, X)  # at the tubing racks
        fire_point(h, -151.0, 76.3, Z)  # at the generator
        # windsock on a hinged mast
        wx, wz = WINDSOCK
        h.box(CONC, (wx, 0.2, wz), (0.6, 0.4, 0.6), 0.02)
        h.lathe(GALV, (wx, 0.3, wz), Y, [(0.06, 0), (0.05, 6.8), (0.04, 7.0)], S(10))
        h.ringbar(GALV, (wx + 0.4, 6.8, wz), X, 0.2, 0.012, S(14), 4)
        for k in range(5):  # the sock, in bands
            a, b = 0.4 + 0.3 * k, 0.4 + 0.3 * (k + 1)
            h.lathe(ORANGE if k % 2 == 0 else WHITE, (wx + a, 6.72 - 0.04 * k, wz + 0.1 * k), tuple(unitv((1.0, -0.12, 0.33))), [(0.2 - 0.025 * k, 0.0), (0.2 - 0.025 * (k + 1), 0.32)], S(14), caps=False)
        h.rod(RED, (wx, 7.0, wz), (wx, 7.15, wz), 0.05, S(8))
        # assembly point post
        bollard(h, ASSEMBLY[0] - 2.2, ASSEMBLY[1] - 2.2, 0.9)
        bollard(h, ASSEMBLY[0] - 2.2, ASSEMBLY[1] + 2.2, 0.9)
    with part(h, 'signs', Y, 0.0):
        for (key, x, z, f, w, hh, cy, style) in SIGNS:
            sign(h, key, x, z, f, w, hh, cy, style)
    h.view = {'az': 1.2, 'el': 0.45, 'dist': 34.0}
    return finish(h, out, rays)


# ================================================================ YARD: TUBING, WORKSHOP, WASTE
def ss_yard(out, rays):
    h = Hero('ss_yard', 'Service base: tubing racks, workshop, spare parts, waste area', floor=0.0)
    h.extra = {}
    with part(h, 'racks', Y, 0.0):
        rx0, rx1 = RACK_X
        for rz in RACKS_Z:
            for tx in (rx0 + 1.0, 0.5 * (rx0 + rx1), rx1 - 1.0):  # trestles: two I-section legs, a beam, end stops
                for s in (-1, 1):
                    h.box(CONC, (tx, 0.08, rz + s * 1.3), (0.4, 0.16, 0.4), 0.02)
                    h.ibeam(STEELP, (tx, 0.16, rz + s * 1.3), (tx, 0.75, rz + s * 1.3), 0.15, 0.15, 0.01, X)
                    h.box(YEL, (tx, 0.95, rz + s * 1.35), (0.1, 0.45, 0.1))
                h.ibeam(STEELP, (tx, 0.75, rz - 1.45), (tx, 0.75, rz + 1.45), 0.2, 0.15, 0.01, X)
            # joints: three layers with timber spacers, thread protectors at both ends
            n = 12 if bp.SMALL else 8
            for layer in range(3 if bp.SMALL else 2):
                y = 0.85 + 0.094 + layer * 0.2
                if layer:
                    for tx in (rx0 + 1.0, 0.5 * (rx0 + rx1), rx1 - 1.0):
                        h.box(WOOD, (tx, y - 0.13, rz), (0.1, 0.06, 2.6))
                for k in range(n - layer):
                    z = rz - 1.1 + (2.2 / (n - 1)) * (k + 0.5 * layer)
                    h.lathe(STEELP if layer % 2 == 0 else OILED, (rx0 + 0.3, y, z), X, [(0.05, 0), (0.0445, 0), (0.0445, 9.5), (0.05, 9.5)], S(10))
                    for xx in (rx0 + 0.25, rx0 + 9.85):
                        h.disc(BLUE if k % 3 else ORANGE, (xx, y, z), X, 0.058, -0.06, 0.06, S(10))
        h.box(YEL, (rx1 + 0.8, 0.5, RACKS_Z[1]), (0.3, 1.0, 0.3), 0.02)
    with part(h, 'shed', Y, 0.0):
        sx0, sx1, sz0, sz1 = SHED
        front, back = 5.0, 4.4
        cols = [sx0 + (sx1 - sx0) * k / 3 for k in range(4)]
        for x in cols:
            for z, top in ((sz0, front), (sz1, back)):
                y0 = base_plate(h, x, z)
                h.ibeam(STEELP, (x, y0, z), (x, top, z), 0.25, 0.15, 0.012, Z)
            h.ibeam(STEELP, (x, front + 0.1, sz0 - 0.3), (x, back + 0.1, sz1 + 0.3), 0.25, 0.12, 0.01, Y)  # rafters
            h.gusset(STEELP, (x, front - 0.05, sz0 + 0.1), (0.0, -0.45, 0.0), (0.0, 0.0, 0.5), 0.012)
        for k in range(S(6)):  # purlins
            t = k / (S(6) - 1)
            z, y = sz0 - 0.3 + (sz1 - sz0 + 0.6) * t, front + 0.25 + (back - front) * t
            h.channel(GALV, (sx0 - 0.3, y, z), (sx1 + 0.3, y, z), 0.15, 0.06, 0.004, Y)
        # roof sheeting, ribbed
        h.cast(GALV, [(sz0 - 0.4, front + 0.34), (sz1 + 0.4, back + 0.34), (sz1 + 0.4, back + 0.37), (sz0 - 0.4, front + 0.37)], sx0 - 0.4, sx1 + 0.4, 'x')
        for k in range(S(24)):
            x = sx0 - 0.3 + (sx1 - sx0 + 0.6) * k / (S(24) - 1)
            h.cast(GALV, [(sz0 - 0.4, front + 0.37), (sz1 + 0.4, back + 0.37), (sz1 + 0.4, back + 0.41), (sz0 - 0.4, front + 0.41)], x - 0.02, x + 0.02, 'x')
        h.bar(GALV, (sx0 - 0.4, front + 0.3, sz0 - 0.45), (sx1 + 0.4, front + 0.3, sz0 - 0.45), 0.12, 0.15)  # gutter
        h.rod(GALV, (sx1 + 0.35, front + 0.25, sz0 - 0.45), (sx1 + 0.35, 0.1, sz0 - 0.45), 0.05, S(8))
        # back and side walls: sheeting on girts
        for y in (1.2, 2.6, 3.8):
            h.channel(GALV, (sx0, y, sz1 + 0.1), (sx1, y, sz1 + 0.1), 0.12, 0.05, 0.004, Z)
        h.box(GALV, (0.5 * (sx0 + sx1), 2.4, sz1 + 0.16), (sx1 - sx0, 4.0, 0.02))
        for k in range(S(30)):
            x = sx0 + (sx1 - sx0) * (k + 0.5) / S(30)
            h.box(GALV, (x, 2.4, sz1 + 0.18), (0.06, 4.0, 0.03))
        for x in (sx0, sx1):
            h.box(GALV, (x + (0.1 if x == sx0 else -0.1) * -1, 2.6, 0.5 * (sz0 + sz1) + 1.0), (0.02, 3.6, (sz1 - sz0) - 2.0))
            h.bar(STEELP, (x, 0.3, sz0), (x, front - 0.3, sz0 + (sz1 - sz0) * 0.5), 0.08, 0.02, X)  # bracing
            h.bar(STEELP, (x, front - 0.3, sz0), (x, 0.3, sz0 + (sz1 - sz0) * 0.5), 0.08, 0.02, X)
        # inside: workbench with vice, cabinets, shelving, drill, cylinders in a cage, cable drums, lifting gear
        bz = sz1 - 0.6
        h.box(WOOD, (sx0 + 3.0, 0.9, bz), (3.6, 0.06, 0.8))
        for dx in (-1.6, 1.6):
            h.box(GREY, (sx0 + 3.0 + dx, 0.45, bz), (0.08, 0.9, 0.7))
        h.box(GREY, (sx0 + 3.0, 0.2, bz), (3.4, 0.03, 0.7))
        h.box(BLUE, (sx0 + 1.8, 1.02, bz - 0.2), (0.2, 0.16, 0.22), 0.01)  # vice
        h.rod(CHROME, (sx0 + 1.8, 1.02, bz - 0.32), (sx0 + 1.8, 1.02, bz - 0.5), 0.012, S(5))
        h.box(GREY, (sx0 + 3.0, 1.6, bz + 0.3), (3.4, 1.2, 0.03))  # tool board
        for k in range(S(8)):
            h.box(DARK, (sx0 + 1.6 + 0.4 * k, 1.6, bz + 0.27), (0.05, 0.3, 0.03))
        for k in range(3):
            h.box(RED, (sx0 + 5.6 + 0.9 * k, 0.95, bz), (0.8, 1.9, 0.6), 0.02)
            h.box(DARK, (sx0 + 5.6 + 0.9 * k, 0.95, bz - 0.305), (0.01, 1.7, 0.02))
        for k in range(2):  # parts shelving
            x = sx1 - 1.0 - 2.1 * k
            for s in (-1, 1):
                for dz in (-0.3, 0.3):
                    h.box(GALV, (x + s * 0.95, 1.1, bz + dz), (0.04, 2.2, 0.04))
            for y in (0.2, 0.8, 1.4, 2.0):
                h.box(GALV, (x, y, bz), (1.95, 0.03, 0.66))
                for j in range(3):
                    h.box((BLUE, GREY, ORANGE)[(j + k) % 3], (x - 0.6 + 0.6 * j, y + 0.13, bz), (0.45, 0.22, 0.4), 0.01)
        # pedestal drill
        dx_, dz_ = sx0 + 1.0, sz0 + 3.0
        h.box(GREY, (dx_, 0.05, dz_), (0.5, 0.1, 0.6))
        h.rod(GREY, (dx_, 0.1, dz_ + 0.15), (dx_, 1.7, dz_ + 0.15), 0.05, S(8))
        h.box(GREY, (dx_, 1.5, dz_ - 0.05), (0.3, 0.3, 0.55), 0.02)
        h.box(GREY, (dx_, 0.9, dz_ - 0.1), (0.35, 0.04, 0.35))
        # gas cylinder cage
        cx, cz = sx1 - 0.9, sz0 + 1.2
        for ddx in (-0.6, 0.6):
            for ddz in (-0.45, 0.45):
                h.box(GALV, (cx + ddx, 0.9, cz + ddz), (0.05, 1.8, 0.05))
        for y in (0.3, 1.2, 1.75):
            for ddz in (-0.45, 0.45):
                h.rod(GALV, (cx - 0.6, y, cz + ddz), (cx + 0.6, y, cz + ddz), 0.012, S(4))
        for k in range(4):
            col = (DARK, BLUE, RED, BROWN)[k]
            h.lathe(col, (cx - 0.42 + 0.28 * k, 0.0, cz), Y, [(0.0, 0), (0.11, 0), (0.115, 0.05), (0.115, 1.25), (0.06, 1.4), (0.03, 1.42), (0.0, 1.43)], S(12))
            h.lathe(GREY, (cx - 0.42 + 0.28 * k, 1.42, cz), Y, [(0.02, 0), (0.04, 0.02), (0.04, 0.12)], S(8))
        # cable drums and a lifting gear rack at the open front
        for k, (x, z) in enumerate(((sx0 + 6.0, sz0 + 2.5), (sx0 + 7.6, sz0 + 2.3))):
            for s in (-1, 1):
                h.disc(WOOD, (x, 0.6, z + s * 0.35), Z, 0.6, -0.03, 0.03, S(20))
            h.lathe(DARK if k == 0 else RED, (x, 0.6, z), Z, [(0.2, -0.33), (0.5, -0.33), (0.5, 0.33), (0.2, 0.33)], S(20))
        lx, lz = sx0 + 9.6, sz0 + 3.5
        for s in (-1, 1):
            h.box(YEL, (lx + s * 0.8, 1.0, lz), (0.08, 2.0, 0.08))
        h.rod(YEL, (lx - 0.8, 1.9, lz), (lx + 0.8, 1.9, lz), 0.03, S(6))
        for k in range(5):  # slings and shackles hung on the rail
            x = lx - 0.6 + 0.3 * k
            h.tube((GREEN, YEL, BLUE, RED, GREY)[k], [(x, 1.9, lz), (x - 0.05, 1.2, lz + 0.03), (x + 0.05, 0.9, lz)], 0.02, S(6))
            h.ringbar(STEEL, (x, 0.85, lz), Z, 0.05, 0.012, S(8), 4)
    with part(h, 'parts', Y, 0.0):  # spare parts container behind the shed and a basket on the apron
        container(h, (-149.0, 0.0, 98.3), 6.06, X, CWHITE, doors_end=1)
        x, z = -145.2, 86.9
        for s in (-1, 1):
            h.bar(YEL, (x - 1.0, 0.06, z + s * 0.5), (x + 1.0, 0.06, z + s * 0.5), 0.06, 0.12)
            h.bar(YEL, (x - 1.0, 0.8, z + s * 0.5), (x + 1.0, 0.8, z + s * 0.5), 0.05)
        for k in range(4):
            for s in (-1, 1):
                h.bar(YEL, (x - 1.0 + 0.66 * k, 0.06, z + s * 0.5), (x - 1.0 + 0.66 * k, 0.8, z + s * 0.5), 0.04)
        h.box(PLATE, (x, 0.1, z), (2.0, 0.03, 1.0))
        h.box(GREY, (x - 0.3, 0.35, z), (0.9, 0.45, 0.6), 0.02)
    with part(h, 'waste', Y, 0.0):
        wx0, wx1, wz0, wz1 = SLABS['waste']
        for (p, q) in (((wx0, wz0), (wx0, wz1)), ((wx0, wz1), (wx1, wz1)), ((wx1, wz1), (wx1, wz0))):  # kerb, open to the north
            c = (0.5 * (p[0] + q[0]), 0.1, 0.5 * (p[1] + q[1]))
            h.box(CONC, c, (abs(q[0] - p[0]) + 0.2, 0.2, abs(q[1] - p[1]) + 0.2), 0.02)
        for k, col in enumerate((ORANGE, BLUE, GREEN)):  # open skips: general, scrap metal, oily waste
            x, z = wx0 + 2.2 + 3.6 * k, wz1 - 2.2
            with h.at((x, 0.1, z), Z, Y):
                h.cast(col, [(-1.5, 0.0), (1.5, 0.0), (1.95, 1.3), (-1.95, 1.3)], -0.9, 0.9, 'z', 0.0, 1, 0.02)
                h.cast(DARK, [(-1.4, 0.12), (1.4, 0.12), (1.82, 1.32), (-1.82, 1.32)], -0.82, 0.82, 'z')
                for s in (-1, 1):
                    h.eye(DARK, (s * 1.7, 1.0, 0.0), (s, 0, 0), 0.08, 0.025)
        # covered drum store: bunded steel tray, drums on pallets, a roof on four posts
        dx, dz = wx1 - 3.0, wz0 + 3.5
        h.box(GREY, (dx, 0.15, dz), (4.0, 0.3, 2.6), 0.02)
        h.box(DARK, (dx, 0.29, dz), (3.8, 0.01, 2.4))
        for i in range(4):
            for j in range(2):
                col = (BLUE, RED, BLUE, DARK)[(i + j) % 4]
                h.lathe(col, (dx - 1.35 + 0.9 * i, 0.32, dz - 0.5 + 1.0 * j), Y, [(0.0, 0), (0.29, 0), (0.29, 0.88), (0.0, 0.88)], S(14))
                for yy in (0.3, 0.6):
                    h.ringbar(col, (dx - 1.35 + 0.9 * i, 0.32 + yy, dz - 0.5 + 1.0 * j), Y, 0.3, 0.012, S(14), 4)
        for ddx in (-2.1, 2.1):
            for ddz in (-1.4, 1.4):
                h.box(GALV, (dx + ddx, 1.3, dz + ddz), (0.08, 2.6, 0.08))
        h.box(GALV, (dx, 2.65, dz), (4.6, 0.06, 3.2))
        # segregation bins
        for k, col in enumerate((GREEN, BLUE, YEL, RED)):
            x, z = wx0 + 1.2 + 1.0 * k, wz0 + 1.4
            h.box(col, (x, 0.55, z), (0.6, 1.0, 0.75), 0.03)
            h.box(col, (x, 1.08, z - 0.02), (0.64, 0.05, 0.8), 0.02)
            for s in (-1, 1):
                bi.wheel(h, (x + s * 0.2, 0.1, z + 0.38), 0.1, 0.05, False, 1)
        # a small oily water tank on a skid
        tx, tz = wx0 + 7.2, wz0 + 2.0
        h.box(GREY, (tx, 0.18, tz), (3.0, 0.16, 1.4))
        h.lathe(BROWN, (tx - 1.3, 0.95, tz), X, [(0.0, 0), (0.55, 0.05), (0.6, 0.2), (0.6, 2.4), (0.55, 2.55), (0.0, 2.6)], S(18))
        for xx in (tx - 0.8, tx + 0.8):
            h.box(GREY, (xx, 0.5, tz), (0.2, 0.5, 1.1))
    h.view = {'az': 0.6, 'el': 0.5, 'dist': 40.0}
    return finish(h, out, rays)


MODELS = {'ss_civil': ss_civil, 'ss_fluids': ss_fluids, 'ss_support': ss_support, 'ss_yard': ss_yard}
bi.equip_info.PLACES.update({name: [(None, [])] for name in MODELS})  # placed by src/scene/serviceSite.js

if __name__ == '__main__':
    for qname in WANT_Q:
        q, small, rays, out = QUALITIES[qname]
        bp.Q, bp.SMALL = q, small
        print(f'--- {qname} -> {out}')
        for name, build in MODELS.items():
            if not ONLY or name in ONLY:
                build(out, rays)
