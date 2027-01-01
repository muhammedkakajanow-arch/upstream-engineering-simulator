"""Onshore production area beside the drilling site (ROADMAP 1i): three producing wells with different artificial lift,
their surface equipment, the field infrastructure, and the three downhole completions for the inspection view.

Run with Blender's Python (bpy 4.x/5.x wheel), headless, from prototype/:

    python -I tools/blender/build_production.py                 # all models, all three qualities
    python -I tools/blender/build_production.py high srp_unit   # one quality, some models

Qualities (the same geometry code, three levels of detail; MASTER is built first):
    master   assets/master/production/         not shipped; the source of truth, finest round parts, every fastener
    high     public/assets3d/production/high/  desktop and the tiers high and medium
    mobile   public/assets3d/production/mobile/ tiers low and minimal: fewer segments, no small fasteners

Models (.glb + .json, schema use.equipment/1, equip_info.py):
    srp_unit      beam pumping unit over well P-1 with its wellhead, stuffing box, polished rod; moving parts
    esp_surface   wellhead of well P-2 with the cable penetrator, vented junction box, drive cabinet, transformer
    jet_surface   wellhead of well P-3 and the power-fluid skid: vessel, filters, plunger pump, high-pressure line
    field         pad furniture: well pads, cellars, fences, flowlines, pipe supports, road crossing, gathering manifold,
                  field substation, cable trays, light poles, signs, drains
    srp_completion, esp_completion, jet_completion
                  the downhole assemblies for the inspection view; every component is a node of its own
                  ('move_<component>__<material>') whose axis and range give its way out in the exploded view

World coordinates (three.js metres, x east, y up, z south) of the onshore site; the drilling pad ends at x = -60.
The completions are at their own origin: y = 0 is the ground, the well goes down along -y.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). Generic arrangements of the three lift methods as described in general
petroleum production engineering literature; no manufacturer's product, drawing or rating is reproduced. Radial sizes
follow common nominal casing and tubing classes only to keep the proportions believable; lengths in the completions are
compressed (not to scale). No dimension here is a specification. Original geometry; no third-party models.
"""
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '../..'))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
QUALITIES = {  # name: (segment factor, small fasteners, AO rays, output directory)
    'master': (2.0, True, 64, os.path.join(ROOT, 'assets/master/production')),
    'high': (1.0, True, 40, os.path.join(ROOT, 'public/assets3d/production/high')),
    'mobile': (0.55, False, 20, os.path.join(ROOT, 'public/assets3d/production/mobile')),
}
WANT_Q = [a for a in _args if a in QUALITIES] or list(QUALITIES)
ONLY = [a for a in _args if a not in QUALITIES]
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0], QUALITIES['high'][3]]  # build_rig reads an output directory at import time

import bpy  # noqa: E402,F401  (must precede mathutils)

import build_rig as rig  # noqa: E402
import equip_info  # noqa: E402
from hero_mesh import NX, NY, NZ, PI, X, Y, Z, Hero, vec  # noqa: E402,F401

# materials of this area, beside the shared ones (names pick the surface pictures at runtime: Paint_ -> paint, ...)
rig.MATS.update({
    'Steel_Galv': (0xA3A8AA, 1.0, 0.58),  # hot-dip galvanized: trays, fences, light poles, gratings of the area
    'Steel_Stainless': (0xBFC3C5, 1.0, 0.26),  # pump shafts, valve balls and seats, nozzle, sensor housing
    'Steel_Mill': (0x55585B, 0.9, 0.5),  # casing, tubing and rods: carbon steel with mill scale
    'Steel_Oiled': (0x3E3A33, 0.75, 0.36),  # oily parts around the wellhead and the polished rod
    'Brass': (0xB98A3C, 0.85, 0.35),  # bushings, bearing sleeves
    'Copper': (0xB4683A, 0.9, 0.32),  # motor windings, cable conductors
    'Paint_Brown': (0x6B4A32, 0.2, 0.55),  # oil flowlines
    'Paint_HP': (0x2E6BA8, 0.2, 0.5),  # high-pressure power-fluid line (blue)
    'Epoxy': (0xC9B48A, 0.0, 0.6),  # cable insulation, rod guides, seals
})
YEL, RED, GREY, DARK, WHITE, BLUE, GREEN, STEELP = 'Paint_Yellow', 'Paint_Red', 'Paint_Grey', 'Paint_Dark', 'Paint_White', 'Paint_Blue', 'Paint_Green', 'Paint_Steel'
STEEL, CHROME, RUB, CONC, GALV, SS, MILL, OILED = 'Steel_Bare', 'Chrome', 'Rubber', 'Concrete', 'Steel_Galv', 'Steel_Stainless', 'Steel_Mill', 'Steel_Oiled'
BRASS, COPPER, BROWN, HP, EPOXY, GLASS, LAMP, GRATE = 'Brass', 'Copper', 'Paint_Brown', 'Paint_HP', 'Epoxy', 'Glass', 'Lamp', 'Grating'

# ---------------------------------------------------------------- layout of the area (shared with src/scene/production.js)
WELLS = {'srp': (-132.0, -10.0), 'esp': (-132.0, 8.0), 'jet': (-132.0, 26.0)}  # wellhead axes (x, z)
LANE_X, LANE_W = -114.0, 6.0  # service lane along z
MANIFOLD_X, MANIFOLD_Z = -100.0, (2.0, 14.0)  # header along z
INLETS = {'srp': 4.0, 'esp': 8.0, 'jet': 12.0}  # z where each flowline joins the header
PIPE_Y = 0.55  # centre of the flowlines above the ground
EXPORT = [(-100.0, PIPE_Y, 0.6), (-100.0, PIPE_Y, -22.0)]  # start of the gathering line; src/scene/production.js continues it
SUBSTATION = (-122.5, 35.0)
TRAY_X = -119.2  # cable route along the west side of the lane
PAD = (-147.0, -94.0, -22.0, 42.0)  # gravel pad x0, x1, z0, z1 (the terrain is flat there)

Q, SMALL = 1.0, True  # set per quality


def S(n):
    return max(4, int(round(n * Q)))


def nuts(h, mat, c, axis, R, n, r, hh, phase=0.0):
    if SMALL:
        h.bolts(mat, c, axis, R, n, r, hh, phase)


def flange(h, c, axis, r, R=None, nb=8, mat=STEEL, t=0.03):
    """Flanged joint on a pipe of radius r (both halves, studs and nuts)."""
    if SMALL:
        h.joint(mat, c, axis, r, R, t=t, nb=nb, seg=S(16))
    else:
        R = R or r * 1.9
        h.disc(mat, tuple(vec(c) - vec(axis) * t), axis, R, 0.0, 2 * t, S(16))


def pipe(h, mat, pts, r, seg=12, bend=None):
    h.tube(mat, pts, r, S(seg), bend=bend, n=max(2, S(3)))


def gate_valve(h, c, axis, r, stem=Y, mat=GREY, wheel=YEL, size=1.0):
    """Flanged gate valve on a pipe of radius r: body, bonnet, stem and handwheel. axis = pipe direction."""
    a, s = vec(axis) / max(1e-9, float((vec(axis) ** 2).sum()) ** 0.5), vec(stem)
    C = vec(c)
    L = r * 4.2 * size
    h.lathe(mat, tuple(C - a * L / 2), tuple(a), [(r * 1.9, 0), (r * 1.9, 0.03), (r * 1.35, 0.045), (r * 1.55, L * 0.35), (r * 1.55, L * 0.65), (r * 1.35, L - 0.045), (r * 1.9, L - 0.03), (r * 1.9, L)], S(16))
    nuts(h, STEEL, tuple(C - a * (L / 2 - 0.03)), tuple(-a), r * 1.55, 8, r * 0.17, r * 0.2)
    nuts(h, STEEL, tuple(C + a * (L / 2 - 0.03)), tuple(a), r * 1.55, 8, r * 0.17, r * 0.2)
    h.lathe(mat, tuple(C + s * r * 1.2), tuple(s), [(r * 1.25, 0), (r * 1.25, r * 0.9), (r * 1.45, r * 0.9), (r * 1.45, r * 1.15), (r * 0.9, r * 1.2), (r * 0.6, r * 2.6), (r * 0.45, r * 2.7)], S(14))
    h.rod(CHROME, tuple(C + s * r * 2.6), tuple(C + s * r * 3.9), r * 0.18, S(8))
    if wheel:
        h.handwheel(wheel, tuple(C + s * r * 3.7), tuple(s), r * 1.9, S(20), S(6))


def check_valve(h, c, axis, r, mat=GREY):
    a, C = vec(axis), vec(c)
    L = r * 4.6
    h.lathe(mat, tuple(C - a * L / 2), tuple(a), [(r * 1.9, 0), (r * 1.9, 0.03), (r * 1.4, 0.05), (r * 1.6, L * 0.5), (r * 1.4, L - 0.05), (r * 1.9, L - 0.03), (r * 1.9, L)], S(16))
    h.box(mat, tuple(C + vec(Y) * r * 1.45), (r * 1.8, r * 0.7, r * 1.8), r * 0.15)
    nuts(h, STEEL, tuple(C + vec(Y) * r * 1.8), Y, r * 0.6, 4, r * 0.14, r * 0.15, PI / 4)


def gauge(h, name, c, face, R=0.05, stem=0.09):
    h.gauge(name, c, face, R, stem)


def sign(h, c, facing, w=0.6, hgt=0.4, post=1.5, col=YEL):
    """Sign board on a post: blank colour field with a dark border (the words are drawn by the runtime)."""
    C, f = vec(c), vec(facing)
    side = vec((f[2], 0, -f[0]))
    h.rod(GALV, tuple(C), tuple(C + vec(Y) * (post + hgt * 0.5)), 0.03, S(8))
    top = C + vec(Y) * post
    with h.at(tuple(top + f * 0.04), tuple(side), Y):
        h.box(DARK, (0, 0, 0), (w + 0.04, hgt + 0.04, 0.012))
        h.box(col, (0, 0, 0.008), (w, hgt, 0.01))


# ---------------------------------------------------------------- wellheads (shared by the site and by the completions)
CAS_R, TUB_R = 0.0889, 0.0365  # outer radius of the production casing and of the tubing (common nominal classes)


def casing_head(h, y0=0.0, outlet=None, outlet_valve=True):
    """Casing head on the surface casing stub: flanged spool with two side outlets. outlet: direction of the one in use."""
    h.lathe(MILL, (0, y0 - 0.4, 0), Y, [(0.12, 0), (0.12, 0.42)], S(20))
    h.lathe(GREY, (0, y0 + 0.02, 0), Y, [(0.2, 0), (0.2, 0.05), (0.14, 0.07), (0.15, 0.26), (0.2, 0.28), (0.2, 0.33)], S(24))
    nuts(h, STEEL, (0, y0 + 0.33, 0), Y, 0.175, 12, 0.014, 0.018)
    for d in (X, NX):
        D = vec(d)
        h.rod(GREY, (0, y0 + 0.17, 0), tuple(vec((0, y0 + 0.17, 0)) + D * 0.3), 0.04, S(12))
        h.disc(GREY, tuple(vec((0, y0 + 0.17, 0)) + D * 0.3), d, 0.075, 0.0, 0.03, S(14))
        nuts(h, STEEL, tuple(vec((0, y0 + 0.17, 0)) + D * 0.33), d, 0.058, 6, 0.01, 0.012)
    if outlet is not None and outlet_valve:
        D = vec(outlet)
        gate_valve(h, tuple(vec((0, y0 + 0.17, 0)) + D * 0.46), outlet, 0.035)
    return y0 + 0.33


def tubing_head(h, y0, h1=0.28, ports=()):
    """Tubing head spool with the tubing hanger; ports: side penetrations [(direction, kind)]."""
    h.lathe(GREY, (0, y0, 0), Y, [(0.2, 0), (0.2, 0.05), (0.13, 0.07), (0.13, h1 - 0.07), (0.17, h1 - 0.05), (0.17, h1)], S(24))
    nuts(h, STEEL, (0, y0 + h1, 0), Y, 0.15, 8, 0.013, 0.016)
    for d, kind in ports:
        D = vec(d)
        p = vec((0, y0 + h1 * 0.5, 0))
        h.rod(GREY, tuple(p), tuple(p + D * 0.24), 0.03, S(10))
        if kind == 'penetrator':  # ESP power feed-through with its connector
            h.lathe(STEEL, tuple(p + D * 0.24), d, [(0.045, 0), (0.045, 0.08), (0.035, 0.1), (0.035, 0.2)], S(12), caps='end')
        else:
            h.disc(GREY, tuple(p + D * 0.24), d, 0.06, 0.0, 0.025, S(12))
    return y0 + h1


def valve_block(h, y0, r=0.032, wheel_dir=Z, name=None):
    """Master or swab valve of a tree: vertical flanged gate valve."""
    L = 0.3
    h.lathe(GREY, (0, y0, 0), Y, [(0.13, 0), (0.13, 0.035), (0.085, 0.05), (0.1, L * 0.5), (0.085, L - 0.05), (0.13, L - 0.035), (0.13, L)], S(18))
    nuts(h, STEEL, (0, y0, 0), NY, 0.105, 8, 0.011, 0.014)
    W = vec(wheel_dir)
    c = vec((0, y0 + L * 0.5, 0))
    h.lathe(GREY, tuple(c + W * 0.08), wheel_dir, [(0.055, 0), (0.055, 0.06), (0.07, 0.06), (0.07, 0.08), (0.03, 0.15)], S(12))
    h.rod(CHROME, tuple(c + W * 0.15), tuple(c + W * 0.27), 0.009, S(6))
    h.handwheel(YEL, tuple(c + W * 0.27), wheel_dir, 0.09, S(18), S(6))
    return y0 + L


def tree_tee(h, y0, out=X, r=0.032):
    """Flow tee (cross) of a tree with the wing outlet towards out."""
    L = 0.24
    h.box(GREY, (0, y0 + L / 2, 0), (0.2, L, 0.2), 0.02)
    D = vec(out)
    c = vec((0, y0 + L / 2, 0))
    h.rod(GREY, tuple(c + D * 0.1), tuple(c + D * 0.22), r * 1.1, S(12))
    h.disc(GREY, tuple(c + D * 0.22), out, 0.085, 0.0, 0.03, S(14))
    return y0 + L, tuple(c + D * 0.25)


def tree_cap(h, y0, gauge_name=None):
    h.lathe(GREY, (0, y0, 0), Y, [(0.11, 0), (0.11, 0.04), (0.07, 0.06), (0.07, 0.13), (0.045, 0.16), (0.045, 0.2)], S(16), caps='end')
    if gauge_name:
        gauge(h, gauge_name, (0, y0 + 0.2, 0), X, 0.05, 0.06)


def srp_wellhead(h):
    """Casing head, tubing head, pumping tee, rod blowout preventer, stuffing box. Returns the top of the stuffing box and the flow outlet."""
    y = casing_head(h, 0.05, X)
    y = tubing_head(h, y, 0.24)
    h.lathe(GREY, (0, y, 0), Y, [(0.11, 0), (0.11, 0.03), (0.06, 0.04), (0.06, 0.12)], S(16))  # threaded adapter
    y += 0.12
    top, outlet = tree_tee(h, y, X, 0.03)  # pumping tee
    y = top
    # rod blowout preventer: body with two rams worked by handles
    h.lathe(GREY, (0, y, 0), Y, [(0.075, 0), (0.075, 0.03), (0.06, 0.04), (0.06, 0.16), (0.075, 0.17), (0.075, 0.2)], S(16))
    for s in (-1, 1):
        c = vec((0, y + 0.1, 0))
        h.rod(GREY, tuple(c), tuple(c + vec(Z) * s * 0.17), 0.04, S(10))
        h.rod(CHROME, tuple(c + vec(Z) * s * 0.17), tuple(c + vec(Z) * s * 0.27), 0.008, S(6))
        h.bar(RED, tuple(c + vec(Z) * s * 0.27 + vec(Y) * -0.1), tuple(c + vec(Z) * s * 0.27 + vec(Y) * 0.1), 0.02, 0.02)
    y += 0.2
    # stuffing box: body, packing gland, lubricator cup
    h.lathe(GREY, (0, y, 0), Y, [(0.08, 0), (0.08, 0.04), (0.055, 0.05), (0.055, 0.22), (0.075, 0.23), (0.075, 0.3), (0.045, 0.32), (0.03, 0.34)], S(18))
    nuts(h, STEEL, (0, y + 0.3, 0), Y, 0.06, 2, 0.012, 0.03, PI / 2)
    h.lathe(OILED, (0.07, y + 0.18, 0), X, [(0.02, 0), (0.02, 0.06), (0.03, 0.07), (0.03, 0.12)], S(8), caps='end')
    return y + 0.34, outlet


def esp_wellhead(h, penetrator=X):
    """Casing head, tubing head with the power penetrator, master valve, flow tee, swab valve, cap."""
    y = casing_head(h, 0.05, NZ)
    y = tubing_head(h, y, 0.32, [(penetrator, 'penetrator')])
    y = valve_block(h, y, wheel_dir=Z)
    top, outlet = tree_tee(h, y, X)
    y = valve_block(h, top, wheel_dir=Z)
    tree_cap(h, y, 'esp_tubing_gauge')
    return outlet


def jet_wellhead(h):
    """Tree of the jet pump well: power fluid enters at the top tee (from -x, into the tubing), the mixture leaves through
    the casing outlet (+x, from the annulus). Returns (power inlet, production outlet)."""
    y = casing_head(h, 0.05, X, outlet_valve=False)
    out = vec((0, 0.22, 0)) + vec(X) * 0.33
    gate_valve(h, tuple(out + vec(X) * 0.13), X, 0.035)
    y = tubing_head(h, y, 0.26)
    y = valve_block(h, y, wheel_dir=Z)
    top, inlet = tree_tee(h, y, NX)
    y = valve_block(h, top, wheel_dir=Z)  # swab valve: the way for the pump when it is circulated out
    h.lathe(GREY, (0, y, 0), Y, [(0.11, 0), (0.11, 0.05), (0.075, 0.07), (0.075, 0.34), (0.06, 0.36), (0.06, 0.42)], S(16), caps='end')  # lubricator connection / catcher
    gauge(h, 'jet_tubing_gauge', (0.075, y + 0.2, 0), X, 0.05, 0.05)
    gauge(h, 'jet_casing_gauge', (0, 0.22, 0.2), Z, 0.05, 0.05)
    h.rod(GREY, (0, 0.22, 0.0), (0, 0.22, 0.2), 0.012, S(6))
    return inlet, tuple(out + vec(X) * 0.3)


def cellar(h, c, size=1.6, depth=0.5):
    """Concrete well pad with a shallow cellar around the wellhead and a grating cover over half of it."""
    x, z = c
    h.box(CONC, (x, -0.02, z), (3.6, 0.16, 3.6), 0.02)
    s = size / 2
    for a, b, w, d in ((x - s - 0.08, z, 0.16, size + 0.32), (x + s + 0.08, z, 0.16, size + 0.32), (x, z - s - 0.08, size, 0.16), (x, z + s + 0.08, size, 0.16)):
        h.box(CONC, (a, 0.08, b), (w, 0.2, d))


# ---------------------------------------------------------------- well P-1: beam pumping unit
SRP = {  # the linkage in the plane of the beam (local x towards the well, y up); the well is at x = 0
    'saddle': (-3.0, 5.2), 'front': 3.0, 'eq': (-2.8, -0.08), 'crank_at': (-6.35, 2.15), 'crank': 0.95, 'rod_mid': 3.1,
}
# pitman length: the rest pose (crank angle 0, pin towards the well) has the beam level
SRP['pitman'] = round(math.hypot(SRP['saddle'][0] + SRP['eq'][0] - SRP['crank_at'][0] - SRP['crank'], SRP['saddle'][1] + SRP['eq'][1] - SRP['crank_at'][1]), 4)
SRP['back'] = -SRP['eq'][0]


def srp_pose(theta):
    """Beam angle phi (rad, + = horsehead up) for crank angle theta; the same as beamPose() in src/learn/production.js."""
    sx, sy = SRP['saddle']
    ox, oy = SRP['crank_at']
    px, py = ox + SRP['crank'] * math.cos(theta), oy + SRP['crank'] * math.sin(theta)
    qx, qy = SRP['eq']
    phi = 0.0
    for _ in range(30):
        c, s = math.cos(phi), math.sin(phi)
        ex, ey = sx + qx * c - qy * s, sy + qx * s + qy * c
        f = math.hypot(ex - px, ey - py) - SRP['pitman']
        dex, dey = -qx * s - qy * c, qx * c - qy * s
        df = ((ex - px) * dex + (ey - py) * dey) / max(1e-9, math.hypot(ex - px, ey - py))
        phi -= f / df
    return phi


def srp_unit(out):
    wx, wz = WELLS['srp']
    h = Hero('srp_unit', 'Beam pumping unit (sucker rod pump) over well P-1', floor=0.0)
    with h.at((wx, 0, wz)):
        cellar(h, (0, 0))
        top, outlet = srp_wellhead(h)
        h.anchor('wellhead', (0.35, 1.2, 0))
        h.anchor('stuffing_box', (0.2, top, 0))
        sx, sy = SRP['saddle']
        A, C = SRP['front'], SRP['back']
        # foundation and base
        h.box(CONC, (-5.0, 0.2, 0), (7.6, 0.4, 2.6), 0.03)
        for z in (-0.6, 0.6):
            h.ibeam(STEELP, (-8.6, 0.55, z), (-1.4, 0.55, z), 0.3, 0.16)
        for x in (-8.4, -6.9, -5.0, -3.0, -1.6):
            h.bar(STEELP, (x, 0.55, -0.7), (x, 0.55, 0.7), 0.12, 0.26)
        # Samson post: two front legs and a rear brace to the saddle
        for z in (-0.55, 0.55):
            h.ibeam(STEELP, (-2.15, 0.7, z * 1.6), (sx + 0.15, sy - 0.25, z * 0.35), 0.2, 0.14, up=X)
            h.ibeam(STEELP, (-4.35, 0.7, z * 1.6), (sx - 0.15, sy - 0.25, z * 0.35), 0.2, 0.14, up=X)
        for k in range(6):  # ladder up the front leg
            t = (k + 1) / 7
            p = vec((-2.15, 0.7, 0.88)) + (vec((sx + 0.15, sy - 0.25, 0.19)) - vec((-2.15, 0.7, 0.88))) * t
            h.rod(GALV, tuple(p + vec((0.0, 0, 0.0))), tuple(p + vec((0.0, 0, 0.0)) + vec((0.0, 0.0, -0.4))), 0.012, S(6))
        h.box(STEELP, (sx, sy - 0.3, 0), (0.5, 0.14, 0.7))  # saddle bearing support
        # gearbox, brake, motor and belt guard
        ox, oy = SRP['crank_at']
        h.box(GREY, (ox, oy - 0.45, 0), (1.5, 1.0, 1.05), 0.06)
        h.box(GREY, (ox - 0.25, oy + 0.15, 0), (1.0, 0.5, 0.9), 0.08)
        h.lathe(GREY, (ox, oy, -0.56), Z, [(0.28, 0), (0.28, 0.06)], S(20))
        h.lathe(GREY, (ox, oy, 0.5), Z, [(0.28, 0), (0.28, 0.06)], S(20))
        h.box(GREY, (ox, oy - 1.05, 0), (1.7, 0.2, 1.2))
        h.lathe(DARK, (ox - 0.6, oy - 0.35, -0.6), NZ, [(0.35, 0), (0.35, 0.12)], S(24))  # brake drum
        h.bar(RED, (ox - 0.2, 0.9, -1.0), (ox + 0.6, 2.0, -1.0), 0.05, 0.05)  # brake lever
        h.motor(BLUE, (-8.0, 1.15, -0.2), Z, 0.28, 0.75, ribs=S(18), seg=S(22), foot_drop=0.38)
        h.box(GALV, (-7.3, 1.0, -0.78), (1.9, 0.9, 0.12), 0.02)  # belt guard
        h.box(GALV, (-7.3, 1.4, -0.72), (1.9, 0.12, 0.25))
        # guard fence around cranks and counterweights
        for (x0, z0), (x1, z1) in (((-8.9, -2.0), (-4.6, -2.0)), ((-8.9, 2.0), (-4.6, 2.0)), ((-8.9, -2.0), (-8.9, 2.0)), ((-4.6, -2.0), (-4.6, -1.1)), ((-4.6, 1.1), (-4.6, 2.0))):
            L = math.hypot(x1 - x0, z1 - z0)
            n = max(1, int(L / 1.2))
            for i in range(n + 1):
                x, z = x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n
                h.rod(YEL, (x, 0.0, z), (x, 1.2, z), 0.025, S(8))
            for y in (0.5, 1.15):
                h.rod(YEL, (x0, y, z0), (x1, y, z1), 0.02, S(6))
        # ---- moving parts; pivots give the runtime what it needs (src/scene/production.js)
        with h.move('crank', 'spin', (ox, oy, 0), Z):
            h.rod(STEEL, (ox, oy, -0.95), (ox, oy, 0.95), 0.1, S(14))
            for z in (-0.78, 0.78):
                h.bar(DARK, (ox, oy, z), (ox + SRP['crank'] + 0.12, oy, z), 0.1, 0.32)
                h.cast(RED, [(ox - 0.35, oy - 0.55), (ox - 1.35, oy - 0.42), (ox - 1.35, oy + 0.42), (ox - 0.35, oy + 0.55)], z - 0.08, z + 0.08, 'z', r=0.06, seg=S(2))  # counterweight
                h.rod(STEEL, (ox + SRP['crank'], oy, z), (ox + SRP['crank'], oy, z + (0.12 if z > 0 else -0.12)), 0.05, S(10))
        with h.move('beam', 'spin', (sx, sy, 0), Z):
            h.ibeam(STEELP, (sx - C - 0.15, sy + 0.2, 0), (sx + A - 0.45, sy + 0.2, 0), 0.42, 0.26)
            h.box(STEELP, (sx, sy + 0.0, 0), (0.55, 0.12, 0.45))
            h.box(STEELP, (sx - C, sy + 0.0, 0), (0.3, 0.2, 1.9), 0.02)  # equalizer
            h.rod(STEEL, (sx - C, sy - 0.08, -0.95), (sx - C, sy - 0.08, 0.95), 0.05, S(10))
            arc = [(sx + A * math.cos(a), sy + A * math.sin(a)) for a in [math.radians(v) for v in range(-24, 27, 4)]]
            inner = [(sx + (A - 0.5) * math.cos(a), sy + (A - 0.5) * math.sin(a)) for a in [math.radians(v) for v in range(26, -25, -4)]]
            h.cast(RED, arc + inner, -0.32, 0.32, 'z')  # horsehead
            for z in (-0.33, 0.33):
                h.cast(RED, [(sx + A - 0.55, sy + 0.3), (sx + A - 0.05, sy + 1.2), (sx + A - 0.05, sy - 1.2), (sx + A - 0.55, sy - 0.2)], z - 0.01, z + 0.01, 'z')
            h.box(GALV, (sx - 0.2, sy + 0.5, 0), (1.2, 0.04, 0.6))  # walkway over the saddle
        e = (sx - C, sy - 0.08)
        with h.move('pitman', 'spin', (e[0], e[1], 0), Z):
            for z in (-0.9, 0.9):
                h.ibeam(STEELP, (e[0], e[1], z), (ox + SRP['crank'], oy + 0.0, z), 0.16, 0.1, up=Z)
        with h.move('rod', 'slide', (0, SRP['rod_mid'], 0), Y, [-1.1, 1.1]):
            h.rod(CHROME, (0, top - 0.02 - 1.1, 0), (0, SRP['rod_mid'] + 0.55, 0), 0.016, S(10))  # polished rod
            h.box(GREY, (0, SRP['rod_mid'], 0), (0.12, 0.08, 0.5), 0.01)  # carrier bar
            h.lathe(STEEL, (0, SRP['rod_mid'] + 0.04, 0), Y, [(0.045, 0), (0.045, 0.12)], S(10))  # rod clamp
        with h.move('bridle', 'slide', (0, sy, 0), Y):  # two wire ropes, 1 m long at rest; scaled by the runtime
            for z in (-0.22, 0.22):
                h.rod(STEEL, (0, sy - 1.0, z), (0, sy, z), 0.011, S(6))
        h.anchor('horsehead', (sx + A + 0.2, sy + 0.9, 0))
        h.anchor('gearbox', (ox, oy + 0.6, 0.6))
        h.anchor('counterweight', (ox - 1.0, oy, 1.0))
        h.anchor('motor', (-8.0, 1.6, -0.2))
        h.anchor('samson', (sx, sy - 1.6, 0.6))
        h.extra = {'linkage': {k: (list(v) if isinstance(v, tuple) else v) for k, v in SRP.items()}, 'well': [wx, 0.0, wz], 'outlet': [float(v) for v in h.pt(outlet)]}
    h.view = {'az': -2.2, 'el': 0.28, 'dist': 16.0, 'target': [wx - 4.0, 2.6, wz]}
    return h.finish(OUT, rays=RAYS)


# ---------------------------------------------------------------- well P-2: electric submersible pump, surface
def cabinet(h, c, w, hgt, d, mat=GREY, doors=2, facing=Z, vents=True):
    """Outdoor electrical cabinet on a plinth: doors, handles, vent hoods, roof."""
    F = vec(facing)
    side = vec((F[2], 0, -F[0]))
    with h.at(c, tuple(side), Y):
        h.box(mat, (0, hgt / 2, 0), (w, hgt, d), 0.015)
        h.box(mat, (0, hgt + 0.03, 0), (w + 0.1, 0.05, d + 0.12), 0.01)
        for k in range(doors):
            x = -w / 2 + w * (k + 0.5) / doors
            h.box(mat, (x, hgt * 0.5, d / 2 + 0.008), (w / doors - 0.03, hgt - 0.1, 0.016), 0.004)
            h.bar(CHROME, (x + w / doors * 0.35, hgt * 0.45, d / 2 + 0.03), (x + w / doors * 0.35, hgt * 0.58, d / 2 + 0.03), 0.018, 0.018)
            if vents:
                for y in (0.18, hgt - 0.22):
                    h.box(mat, (x, y, d / 2 + 0.035), (w / doors * 0.6, 0.1, 0.05), 0.01)
    return F, side


def esp_surface(out):
    wx, wz = WELLS['esp']
    h = Hero('esp_surface', 'Electric submersible pump well P-2: wellhead, junction box, drive and transformer', floor=0.0)
    with h.at((wx, 0, wz)):
        cellar(h, (0, 0))
        outlet = esp_wellhead(h, penetrator=Z)
        h.anchor('wellhead', (0.3, 1.9, 0))
        gate_valve(h, (0.55, 1.4, 0), X, 0.035)  # wing valve
        h.lathe(GREY, (0.78, 1.4, 0), X, [(0.06, 0), (0.06, 0.12), (0.08, 0.14), (0.08, 0.28), (0.05, 0.3)], S(14))  # choke
        h.anchor('wing', (0.8, 1.6, 0))
        # cable from the penetrator down into the ground, protected by a steel conduit, to the junction box
        p = (0, 0.5, 0.24 + 0.2)
        h.tube(GALV, [p, (0, 0.5, 0.8), (0, 0.05, 1.1), (0, -0.2, 1.4)], 0.035, S(10), bend=0.25)
        # vented junction box on legs, at a distance from the wellhead
        jx, jz = 3.5, 3.8
        for dx in (-0.25, 0.25):
            h.bar(GALV, (jx + dx, 0.0, jz), (jx + dx, 1.0, jz), 0.06, 0.06)
        h.box(GREY, (jx, 1.3, jz), (0.75, 0.6, 0.35), 0.02)
        h.box(GREY, (jx, 1.65, jz), (0.85, 0.05, 0.45))
        for s in (-1, 1):
            h.box(GREY, (jx + s * 0.4, 1.35, jz), (0.04, 0.22, 0.2), 0.01)  # vents: gas that came up the cable escapes here
        h.tube(GALV, [(jx, 0.95, jz), (jx, -0.3, jz)], 0.035, S(10))
        h.anchor('junction_box', (jx, 1.8, jz))
        # drive cabinet (variable speed drive) and step-up transformer on a concrete plinth near the lane
        vx, vz = 10.0, 4.0
        h.box(CONC, (vx + 0.6, 0.12, vz), (4.6, 0.24, 2.0), 0.02)
        cabinet(h, (vx - 0.4, 0.24, vz), 2.0, 2.1, 0.8, WHITE, 3, NX)
        h.box(DARK, (vx - 0.82, 1.5, vz), (0.02, 0.32, 0.45))  # display and keys on the door
        h.box(GLASS, (vx - 0.835, 1.55, vz), (0.01, 0.16, 0.24))
        for k, col in enumerate((GREEN, RED, YEL)):
            h.lathe(col, (vx - 0.83, 1.3, vz - 0.12 + 0.12 * k), NX, [(0.02, 0), (0.02, 0.02)], S(8), caps='end')
        h.anchor('vsd', (vx - 0.4, 2.5, vz))
        # transformer: tank with cooling fins, bushings on the lid, oil conservator
        tx = vx + 1.9
        h.box(GREY, (tx, 0.95, vz), (1.1, 1.3, 1.0), 0.03)
        fins = S(8)
        for k in range(fins):
            z = vz - 0.42 + 0.84 * k / (fins - 1)
            for s in (-1, 1):
                h.box(GREY, (tx + s * 0.66, 0.95, z), (0.22, 1.1, 0.02))
        h.box(GREY, (tx, 1.62, vz), (1.16, 0.06, 1.06))
        for k in range(3):
            h.lathe(BRASS if not SMALL else 'Epoxy', (tx - 0.2, 1.65, vz - 0.25 + 0.25 * k), Y, [(0.04, 0), (0.035, 0.08), (0.04, 0.09), (0.03, 0.16), (0.035, 0.17), (0.02, 0.24)], S(10), caps='end')
            h.lathe(BRASS if not SMALL else 'Epoxy', (tx + 0.25, 1.65, vz - 0.2 + 0.2 * k), Y, [(0.03, 0), (0.025, 0.1), (0.02, 0.14)], S(8), caps='end')
        h.lathe(GREY, (tx, 2.0, vz - 0.5), Z, [(0.14, 0), (0.14, 1.0)], S(16))
        for z in (-0.35, 0.35):
            h.bar(GREY, (tx, 1.65, vz + z), (tx, 1.92, vz + z), 0.05, 0.05)
        h.anchor('transformer', (tx, 2.35, vz))
        # cable trays on stands: drive -> transformer -> junction box -> wellhead conduit
        path = [(vx - 1.5, 0.75, vz), (jx + 0.5, 0.75, vz), (jx + 0.5, 0.75, jz)]
        for (x0, _, z0), (x1, _, z1) in zip(path, path[1:]):
            L = math.hypot(x1 - x0, z1 - z0)
            d = ((x1 - x0) / L, (z1 - z0) / L)
            h.bar(GALV, (x0, 0.75, z0), (x1, 0.75, z1), 0.3, 0.02)
            for s in (-1, 1):
                h.bar(GALV, (x0 - d[1] * s * 0.15, 0.8, z0 + d[0] * s * 0.15), (x1 - d[1] * s * 0.15, 0.8, z1 + d[0] * s * 0.15), 0.02, 0.1)
            for i in range(int(L / 1.6) + 1):
                x, z = x0 + d[0] * min(L, i * 1.6), z0 + d[1] * min(L, i * 1.6)
                h.bar(GALV, (x, 0.0, z), (x, 0.74, z), 0.05, 0.05)
            h.rod(DARK, (x0, 0.8, z0), (x1, 0.8, z1), 0.022, S(8))
        h.tube(DARK, [(vx - 0.9, 0.9, vz), (vx - 1.5, 0.82, vz)], 0.022, S(8))
        h.tube(DARK, [(jx + 0.5, 0.8, jz), (jx + 0.3, 0.8, jz), (jx, 0.6, jz), (jx, 0.2, jz)], 0.022, S(8), bend=0.2)
        h.anchor('cable', ((jx + vx) / 2, 1.0, vz))
        h.extra = {'well': [wx, 0.0, wz], 'outlet': [float(v) for v in h.pt(outlet)]}
    h.view = {'az': -2.4, 'el': 0.3, 'dist': 14.0, 'target': [wx + 5.0, 1.2, wz + 2.5]}
    return h.finish(OUT, rays=RAYS)


# ---------------------------------------------------------------- well P-3: hydraulic jet pump, surface
def jet_surface(out):
    wx, wz = WELLS['jet']
    h = Hero('jet_surface', 'Hydraulic jet pump well P-3: wellhead and power-fluid skid', floor=0.0)
    with h.at((wx, 0, wz)):
        cellar(h, (0, 0))
        inlet, outlet = jet_wellhead(h)
        h.anchor('wellhead', (0.3, 1.9, 0))
        # skid frame beside the well, drip tray, skid edges
        k0, k1, kz = -10.5, -3.0, 0.0
        h.box(CONC, ((k0 + k1) / 2, 0.08, kz), (k1 - k0 + 0.6, 0.16, 3.0), 0.02)
        for z in (-1.15, 1.15):
            h.ibeam(STEELP, (k0, 0.3, kz + z), (k1, 0.3, kz + z), 0.24, 0.12)
        for x in (k0, (k0 + k1) / 2, k1):
            h.bar(STEELP, (x, 0.3, kz - 1.15), (x, 0.3, kz + 1.15), 0.12, 0.24)
        h.box(GRATE, ((k0 + k1) / 2, 0.43, kz), (k1 - k0, 0.03, 2.3))
        # vessel: power-fluid tank with a separating section; saddles, manway, level glass, relief valve
        vx0, vx1, vy, vr = k0 + 0.3, k0 + 3.8, 1.35, 0.6
        h.lathe(GREEN, (vx0, vy, kz), X, [(0.0, -0.22), (vr * 0.6, -0.17), (vr * 0.92, -0.06), (vr, 0.0), (vr, vx1 - vx0), (vr * 0.92, vx1 - vx0 + 0.06), (vr * 0.6, vx1 - vx0 + 0.17), (0.0, vx1 - vx0 + 0.22)], S(28))
        for x in (vx0 + 0.6, vx1 - 0.6):
            h.cast(GREEN, [(kz - 0.5, 0.45), (kz + 0.5, 0.45), (kz + 0.45, vy - 0.35), (kz - 0.45, vy - 0.35)], x - 0.06, x + 0.06, 'x')
        h.lathe(GREEN, ((vx0 + vx1) / 2, vy + vr - 0.05, kz), Y, [(0.2, 0), (0.2, 0.18), (0.26, 0.18), (0.26, 0.22)], S(18), caps='end')
        nuts(h, STEEL, ((vx0 + vx1) / 2, vy + vr + 0.17, kz), Y, 0.23, 12, 0.012, 0.015)
        h.rod(GLASS, (vx1 + 0.3, vy - 0.4, kz + 0.2), (vx1 + 0.3, vy + 0.4, kz + 0.2), 0.02, S(8))
        h.bar(STEEL, (vx1 + 0.3, vy - 0.45, kz + 0.24), (vx1 + 0.3, vy + 0.45, kz + 0.24), 0.05, 0.02)
        h.lathe(RED, (vx0 + 0.5, vy + vr, kz), Y, [(0.05, 0), (0.05, 0.2), (0.08, 0.22), (0.06, 0.38)], S(10), caps='end')
        h.anchor('vessel', ((vx0 + vx1) / 2, vy + vr + 0.5, kz))
        # two cartridge filters on the suction side (one working, one standby)
        fx = vx1 + 1.0
        for z in (-0.5, 0.5):
            h.lathe(GREY, (fx, 0.5, kz + z), Y, [(0.18, 0), (0.18, 0.9), (0.22, 0.92), (0.22, 0.98), (0.12, 1.05)], S(18), caps='end')
            nuts(h, STEEL, (fx, 1.42, kz + z), Y, 0.2, 8, 0.012, 0.014)
            gauge(h, 'filter_dp_' + ('a' if z < 0 else 'b'), (fx + 0.18, 1.2, kz + z), X, 0.04, 0.05)
        pipe(h, GREEN, [(vx1 + 0.22, vy - 0.5, kz), (fx - 0.3, vy - 0.5, kz), (fx - 0.3, 0.75, kz), (fx, 0.75, kz - 0.5)], 0.045, bend=0.15)
        h.anchor('filters', (fx, 1.7, kz))
        # plunger pump (triplex) driven by an electric motor through a guarded coupling
        px = fx + 1.2
        h.box(GREY, (px + 0.45, 0.95, kz), (0.9, 0.7, 0.9), 0.05)  # power end (crankcase)
        h.box(GREY, (px + 1.2, 0.9, kz), (0.5, 0.5, 0.95), 0.03)  # fluid end
        for k in range(3):
            z = kz - 0.3 + 0.3 * k
            h.rod(CHROME, (px + 0.9, 0.9, z), (px + 0.98, 0.9, z), 0.04, S(10))
            h.lathe(GREY, (px + 1.2, 1.15, z), Y, [(0.07, 0), (0.07, 0.12), (0.05, 0.14)], S(10), caps='end')
        pipe(h, GREY, [(fx, 0.75, kz + 0.5), (px + 1.2, 0.55, kz + 0.5), (px + 1.2, 0.6, kz)], 0.045, bend=0.12)  # suction manifold
        h.lathe(GREY, (px + 1.2, 1.35, kz - 0.5), Y, [(0.12, 0), (0.16, 0.1), (0.16, 0.25), (0.1, 0.35), (0.04, 0.42)], S(16), caps='end')  # pulsation dampener
        h.motor(BLUE, (px - 0.2, 0.95, kz), NX, 0.3, 1.0, ribs=S(18), seg=S(22), foot_drop=0.5)
        h.box(YEL, (px - 0.08, 0.95, kz), (0.26, 0.4, 0.4), 0.03)  # coupling guard
        h.anchor('pump', (px + 0.8, 1.6, kz))
        h.anchor('motor', (px - 0.7, 1.5, kz))
        # discharge: relief valve, gauge, flow meter, control valve, blue high-pressure line to the tubing inlet
        hp0 = vec((px + 1.2, 1.15, kz - 0.6))
        h.lathe(RED, tuple(hp0 + vec((0, 0.1, 0))), Y, [(0.04, 0), (0.04, 0.12), (0.06, 0.13), (0.05, 0.28)], S(10), caps='end')
        gauge(h, 'pf_discharge_gauge', tuple(hp0 + vec((0.2, 0, -0.05))), X, 0.05, 0.08)
        way = [tuple(hp0), (px + 1.6, 1.15, kz - 0.6), (px + 1.6, 1.15, kz - 1.0), (-1.2, 1.15, kz - 1.0), (-1.2, 1.15, 0.0), tuple(vec(inlet) + vec((-0.25, 0, 0))), inlet]
        pipe(h, HP, way, 0.03, bend=0.15)
        fm = vec((px + 1.6 + 0.9, 1.15, kz - 1.0))
        h.lathe(GREY, tuple(fm - vec(X) * 0.2), X, [(0.06, 0), (0.06, 0.4)], S(12))  # flow meter body
        h.box(DARK, tuple(fm + vec(Y) * 0.15), (0.16, 0.14, 0.12), 0.01)
        h.anchor('flowmeter', tuple(fm + vec(Y) * 0.35))
        cv = vec((-1.2, 1.15, -0.55))
        h.lathe(GREY, tuple(cv - vec(Z) * 0.15), Z, [(0.06, 0), (0.06, 0.3)], S(12))
        h.lathe(GREY, tuple(cv + vec(Y) * 0.05), Y, [(0.02, 0), (0.02, 0.2), (0.14, 0.24), (0.14, 0.32), (0.05, 0.38)], S(14), caps='end')  # actuator
        h.anchor('control_valve', tuple(cv + vec(Y) * 0.5))
        for x in (-1.2, px + 1.6):  # line supports
            h.bar(GALV, (x, 0.0, kz - 1.0), (x, 1.1, kz - 1.0), 0.06, 0.06)
        # returns: the casing outlet goes to the vessel, the surplus leaves the vessel to the flowline (+x)
        pipe(h, BROWN, [outlet, (0.9, 0.22 + 0.0, 0.0), (0.9, 0.6, 0.0), (0.9, 0.6, 1.0), (vx0 - 0.3, 0.6, 1.0), (vx0 - 0.3, vy, 0.0), (vx0 - 0.2, vy, 0.0)], 0.045, bend=0.2)
        pipe(h, BROWN, [(vx0 + 1.5, vy + vr - 0.05, kz), (vx0 + 1.5, vy + vr + 0.35, kz), (vx0 + 1.5, vy + vr + 0.35, 1.3), (2.0, vy + vr + 0.35, 1.3), (2.0, PIPE_Y, 1.3), (2.6, PIPE_Y, 1.3)], 0.045, bend=0.2)
        for x in (vx0 - 0.3, -2.2, 0.9, 2.0):
            h.bar(GALV, (x, 0.0, 1.0 if x < 0 else 1.3), (x, 0.55, 1.0 if x < 0 else 1.3), 0.06, 0.06)
        cabinet(h, (k1 - 0.5, 0.45, kz + 1.0), 0.8, 1.4, 0.4, GREY, 1, Z)  # skid panel: motor starter and the readings
        h.anchor('skid_panel', (k1 - 0.5, 2.1, kz + 1.0))
        h.extra = {'well': [wx, 0.0, wz], 'outlet': [float(v) for v in h.pt((2.6, PIPE_Y, 1.3))]}
    h.view = {'az': -2.6, 'el': 0.32, 'dist': 14.0, 'target': [wx - 3.0, 1.2, wz]}
    return h.finish(OUT, rays=RAYS)


# ---------------------------------------------------------------- pad, flowlines, manifold, power, furniture
def sleeper(h, x, z, y=PIPE_Y, r=0.06, across=Z):
    """Concrete sleeper with a steel saddle and U-bolt under a pipe."""
    A = vec(across)
    h.box(CONC, (x, 0.08, z), (0.35 + abs(A[0]) * 0.5, 0.22, 0.35 + abs(A[2]) * 0.5), 0.02)
    h.bar(GALV, (x, 0.2, z), (x, y - r, z), 0.08, 0.08)
    if SMALL:
        h.ringbar(GALV, (x, y, z), tuple(vec(X) if abs(A[2]) > 0.5 else vec(Z)), r + 0.012, 0.008, S(10), 4, 0.0, PI)


def flowline(h, pts, r=0.05, mat=BROWN, step=4.0, gap=None):
    """Pipe on sleepers through pts (all at PIPE_Y), with flanged joints at the ends."""
    pipe(h, mat, pts, r, bend=0.5)
    for (x0, y0, z0), (x1, y1, z1) in zip(pts, pts[1:]):
        if abs(y0 - PIPE_Y) > 0.05 or abs(y1 - PIPE_Y) > 0.05:
            continue
        L = math.hypot(x1 - x0, z1 - z0)
        n = int(L / step)
        for i in range(1, n):
            x, z = x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n
            if gap and gap[0] < x < gap[1]:
                continue
            sleeper(h, x, z, PIPE_Y, r, Z if abs(x1 - x0) > abs(z1 - z0) else X)


def fence(h, pts, hgt=1.8, gate=None):
    """Post-and-wire fence: galvanized posts with bracing rails, four strained wires and a barbed top wire."""
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, z1 - z0)
        n = max(1, int(L / 3.0))
        for i in range(n + 1):
            x, z = x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n
            h.rod(GALV, (x, -0.1, z), (x, hgt, z), 0.03, S(8))
        for y in (0.15, hgt - 0.05):
            h.rod(GALV, (x0, y, z0), (x1, y, z1), 0.02, S(6))
        for k in range(4):
            y = 0.45 + (hgt - 0.65) * k / 3
            h.rod(GALV, (x0, y, z0), (x1, y, z1), 0.004, 4)
        h.rod(STEEL, (x0, hgt + 0.08, z0), (x1, hgt + 0.08, z1), 0.005, 4)


def light_pole(h, x, z, facing):
    h.box(CONC, (x, 0.1, z), (0.5, 0.3, 0.5), 0.02)
    h.lathe(GALV, (x, 0.25, z), Y, [(0.09, 0), (0.07, 7.5), (0.05, 8.0)], S(12), caps='end')
    F = vec(facing)
    tip = vec((x, 7.9, z)) + F * 0.9
    h.rod(GALV, (x, 7.9, z), tuple(tip), 0.03, S(6))
    h.box(DARK, tuple(tip + vec((0, -0.05, 0))), (0.45, 0.12, 0.3), 0.02)
    h.box(LAMP, tuple(tip + vec((0, -0.115, 0))), (0.38, 0.01, 0.24))


def field(out):
    h = Hero('field', 'Production pad: well sites, flowlines, gathering manifold, power and furniture', floor=0.0)
    x0, x1, z0, z1 = PAD
    # lane kerbs and the turning area are painted on the gravel by the runtime; here: concrete kerb stones at the lane
    for s in (-1, 1):
        x = LANE_X + s * (LANE_W / 2 + 0.15)
        for zz in range(int(z0 + 6), int(z1 - 1), 2):
            if s < 0 and abs(zz - SUBSTATION[1]) < 3:
                continue
            h.box(CONC, (x, 0.06, zz + 0.5), (0.2, 0.14, 1.9), 0.02)
    # perimeter fence with the gate at the lane
    gate = (LANE_X - LANE_W / 2 - 0.6, LANE_X + LANE_W / 2 + 0.6)
    fence(h, [(gate[0], z1), (x0, z1), (x0, z0), (x1, z0), (x1, z1), (gate[1], z1)])
    for x in gate:
        h.rod(YEL, (x, 0.0, z1), (x, 2.2, z1), 0.06, S(10))
    sign(h, (gate[1] + 1.2, 0.0, z1 + 0.3), Z, 1.0, 0.7, 1.4)  # site sign at the gate (words by the runtime)
    sign(h, (gate[0] - 1.2, 0.0, z1 + 0.3), Z, 0.7, 0.7, 1.4, RED)  # safety sign: no unauthorised entry, H2S/PPE board
    h.anchor('gate', (LANE_X, 2.5, z1))
    # well site barriers (crash posts) and signs with the well numbers
    for k, (key, (wx, wz)) in enumerate(WELLS.items()):
        for dz in (-3.0, -1.0, 1.0, 3.0):
            h.rod(YEL, (wx + 4.0, 0.0, wz + dz), (wx + 4.0, 1.1, wz + dz), 0.07, S(10))
        sign(h, (wx + 4.3, 0.0, wz + 4.0), X, 0.6, 0.45, 1.3)
    # flowlines from each wellhead to the header; they cross the lane under it, in a sleeve with marker posts
    cross0, cross1 = LANE_X - LANE_W / 2 - 1.0, LANE_X + LANE_W / 2 + 1.0
    starts = {'srp': (WELLS['srp'][0] + 0.55, WELLS['srp'][1]), 'esp': (WELLS['esp'][0] + 1.1, WELLS['esp'][1]), 'jet': (WELLS['jet'][0] + 2.6, WELLS['jet'][1] + 1.3)}
    for key, (sx, sz) in starts.items():
        wz = WELLS[key][1]
        lz = sz
        zin = INLETS[key]
        y_start = {'srp': 1.06, 'esp': 1.4, 'jet': PIPE_Y}[key]
        pts = [(sx, y_start, sz)]
        if y_start > PIPE_Y:
            pts += [(sx + 0.45, y_start, sz), (sx + 0.45, PIPE_Y, sz)]
        # local isolation valve and a pressure gauge on each line beside its well
        vxp = WELLS[key][0] + 3.0
        pts += [(cross0, PIPE_Y, lz), (cross0 + 0.6, -0.9, lz), (cross1 - 0.6, -0.9, lz), (cross1, PIPE_Y, lz), (MANIFOLD_X - 3.0, PIPE_Y, lz), (MANIFOLD_X - 2.0, PIPE_Y, zin), (MANIFOLD_X - 0.75, PIPE_Y, zin)]
        flowline(h, pts, gap=(cross0 - 0.5, cross1 + 0.5))
        gate_valve(h, (vxp, PIPE_Y, lz), X, 0.05)
        gauge(h, 'line_gauge_' + key, (vxp + 0.6, PIPE_Y + 0.05, lz), Z, 0.05, 0.08)
        h.anchor('flowline_' + key, (vxp + 3.0, PIPE_Y + 0.6, lz))
        for x in (cross0 - 0.3, cross1 + 0.3):  # marker posts of the buried crossing
            h.rod(YEL, (x, 0.0, lz + 0.4), (x, 1.2, lz + 0.4), 0.04, S(8))
            h.box(RED, (x, 1.1, lz + 0.4), (0.02, 0.15, 0.2))
        h.box(CONC, ((cross0 + cross1) / 2, -0.02, lz), (cross1 - cross0 - 0.8, 0.06, 0.9))  # slab over the sleeve
    # gathering manifold on a skid: per inlet a check valve, an isolation valve and a gauge; header, outlet valve
    mz0, mz1 = MANIFOLD_Z
    h.box(CONC, (MANIFOLD_X - 0.3, 0.1, (mz0 + mz1) / 2), (2.6, 0.2, mz1 - mz0 + 2.6), 0.02)
    for x in (MANIFOLD_X - 1.3, MANIFOLD_X + 0.7):
        h.ibeam(STEELP, (x, 0.32, mz0 - 1.0), (x, 0.32, mz1 + 1.0), 0.2, 0.12)
    h.box(GRATE, (MANIFOLD_X - 0.3, 0.44, (mz0 + mz1) / 2), (2.2, 0.03, mz1 - mz0 + 2.0))
    pipe(h, BROWN, [(MANIFOLD_X, PIPE_Y + 0.35, mz1 + 0.6), (MANIFOLD_X, PIPE_Y + 0.35, mz0 - 0.2), (MANIFOLD_X, PIPE_Y, mz0 - 0.9), (MANIFOLD_X, PIPE_Y, EXPORT[1][2])], 0.08, bend=0.3)
    h.blind(GREY, (MANIFOLD_X, PIPE_Y + 0.35, mz1 + 0.6), Z, 0.08, nb=8, seg=S(16))
    for key, z in INLETS.items():
        check_valve(h, (MANIFOLD_X - 0.55, PIPE_Y, z), X, 0.05)
        pipe(h, BROWN, [(MANIFOLD_X - 0.75, PIPE_Y, z), (MANIFOLD_X - 0.35, PIPE_Y, z), (MANIFOLD_X - 0.1, PIPE_Y + 0.35, z), (MANIFOLD_X, PIPE_Y + 0.35, z)], 0.05, bend=0.1)
        gate_valve(h, (MANIFOLD_X - 0.2, PIPE_Y + 0.15, z + 0.0), (0.5, 0.5, 0), 0.045, Z, size=0.8)
        for s in (-1, 1):
            h.bar(GALV, (MANIFOLD_X - 0.55, 0.44, z + s * 0.15), (MANIFOLD_X - 0.55, PIPE_Y - 0.06, z + s * 0.15), 0.05, 0.05)
    gauge(h, 'header_gauge', (MANIFOLD_X, PIPE_Y + 0.43, (mz0 + mz1) / 2), X, 0.06, 0.12)
    gate_valve(h, (MANIFOLD_X, PIPE_Y, mz0 - 3.0), Z, 0.08, X, size=0.9)  # outlet isolation valve
    h.lathe(GREY, (MANIFOLD_X + 0.35, PIPE_Y, mz0 - 5.0), Y, [(0.05, 0), (0.05, 0.6), (0.18, 0.7), (0.18, 0.95), (0.06, 1.0)], S(16), caps='end')  # shutdown valve actuator
    pipe(h, GREY, [(MANIFOLD_X, PIPE_Y, mz0 - 5.0), (MANIFOLD_X + 0.35, PIPE_Y, mz0 - 5.0)], 0.03)
    h.anchor('manifold', (MANIFOLD_X, 1.8, (mz0 + mz1) / 2))
    h.anchor('export', (MANIFOLD_X, 1.4, mz0 - 8.0))
    for z in range(int(mz0 - 7), int(EXPORT[1][2]) + 1, -4):
        sleeper(h, MANIFOLD_X, z, PIPE_Y, 0.08, X)
    sign(h, (MANIFOLD_X + 1.6, 0.0, mz1 + 1.6), X, 0.7, 0.5, 1.3)
    # drain: open channel along the north edge of the well sites, sump with grating beside the manifold
    h.box(CONC, (MANIFOLD_X - 2.6, -0.02, mz0 - 1.5), (1.2, 0.1, 1.2), 0.02)
    h.box(GRATE, (MANIFOLD_X - 2.6, 0.04, mz0 - 1.5), (0.9, 0.02, 0.9))
    h.anchor('sump', (MANIFOLD_X - 2.6, 0.8, mz0 - 1.5))
    for key, (wx, wz) in WELLS.items():  # drain pipe from each cellar to the channel
        h.box(CONC, (wx - 0.3, -0.03, wz - 2.6), (0.4, 0.08, 1.6))
    # field substation: transformer in a fenced enclosure with the low-voltage switchboard
    sx, sz = SUBSTATION
    h.box(CONC, (sx, 0.1, sz), (5.0, 0.2, 3.6), 0.02)
    cabinet(h, (sx - 0.9, 0.2, sz - 0.2), 2.2, 2.0, 0.9, GREY, 3, X)
    h.box(GREY, (sx + 1.3, 1.0, sz - 0.2), (1.2, 1.6, 1.2), 0.03)
    for k in range(S(6)):
        h.box(GREY, (sx + 1.3, 1.0, sz - 0.78 + 1.16 * k / max(1, S(6) - 1)), (1.5, 1.3, 0.02))
    fence(h, [(sx - 2.6, sz - 1.9), (sx - 2.6, sz + 1.9), (sx + 2.6, sz + 1.9), (sx + 2.6, sz - 1.9), (sx + 0.6, sz - 1.9)], 2.0)
    h.anchor('substation', (sx, 2.8, sz))
    sign(h, (sx + 2.7, 0.0, sz - 2.1), X, 0.5, 0.5, 1.4, RED)
    # overhead line comes in at a terminal pole; cable down the pole to the transformer
    h.lathe('Wood', (sx + 4.0, 0.0, sz + 3.2), Y, [(0.16, 0), (0.13, 10.0)], S(12), caps='end')
    h.bar('Wood', (sx + 4.0, 9.6, sz + 2.0), (sx + 4.0, 9.6, sz + 4.4), 0.12, 0.12)
    h.tube(GALV, [(sx + 3.88, 9.4, sz + 3.2), (sx + 3.88, 0.4, sz + 3.2), (sx + 1.9, 0.4, sz + 0.5)], 0.04, S(8), bend=0.3)
    # cable route: trays on stands along the west side of the lane, branches to the wells
    route = [(sx - 1.0, 0.8, sz - 1.9), (TRAY_X, 0.8, sz - 1.9), (TRAY_X, 0.8, WELLS['srp'][1] - 4.0)]
    branches = {'srp': (-125.0, WELLS['srp'][1] - 4.0), 'esp': (WELLS['esp'][0] + 10.0 - 1.5, WELLS['esp'][1] + 4.0), 'jet': (WELLS['jet'][0] - 3.5, WELLS['jet'][1] + 3.5)}  # north of the skid, clear of the cellar
    legs = [route] + [[(TRAY_X, 0.8, bz), (bx, 0.8, bz)] for bx, bz in branches.values()]
    for path in legs:
        for (ax, _, az), (bx, _, bz) in zip(path, path[1:]):
            L = math.hypot(bx - ax, bz - az)
            if L < 0.1:
                continue
            d = ((bx - ax) / L, (bz - az) / L)
            h.bar(GALV, (ax, 0.8, az), (bx, 0.8, bz), 0.3, 0.02)
            for s in (-1, 1):
                h.bar(GALV, (ax - d[1] * s * 0.15, 0.85, az + d[0] * s * 0.15), (bx - d[1] * s * 0.15, 0.85, bz + d[0] * s * 0.15), 0.02, 0.1)
            for i in range(int(L / 2.0) + 1):
                x, z = ax + d[0] * min(L, i * 2.0), az + d[1] * min(L, i * 2.0)
                h.bar(GALV, (x, 0.0, z), (x, 0.79, z), 0.05, 0.05)
            for k in range(2):
                h.rod(DARK, (ax - d[1] * (k - 0.5) * 0.12, 0.84, az + d[0] * (k - 0.5) * 0.12), (bx - d[1] * (k - 0.5) * 0.12, 0.84, bz + d[0] * (k - 0.5) * 0.12), 0.018, S(6))
    h.anchor('cables', (TRAY_X, 1.4, 14.0))
    # local control panel of the beam pump (motor starter and controller) at the end of its branch
    bx, bz = branches['srp']
    cabinet(h, (bx - 0.6, 0.0, bz), 0.8, 1.6, 0.45, GREY, 1, X)
    h.box(CONC, (bx - 0.6, 0.02, bz), (1.2, 0.08, 0.9))
    h.tube(DARK, [(bx - 0.6, 0.1, bz + 0.25), (bx - 0.6, -0.3, bz + 0.4)], 0.03, S(8))
    h.anchor('srp_panel', (bx - 0.6, 2.1, bz))
    # light poles
    for x, z, f in ((-121.0, -18.0, X), (-121.0, 17.0, NX), (-106.0, -4.0, NX), (-106.0, 28.0, X)):
        light_pole(h, x, z, f)
    h.extra = {'pad': list(PAD), 'lane': [LANE_X, LANE_W], 'export': [list(p) for p in EXPORT], 'substation': list(SUBSTATION), 'wells': {k: [v[0], 0.0, v[1]] for k, v in WELLS.items()},
               'lamps': [[float(v) for v in (x + f[0] * 0.9, 7.78, z + f[2] * 0.9)] for x, z, f in ((-121.0, -18.0, X), (-121.0, 17.0, NX), (-106.0, -4.0, NX), (-106.0, 28.0, X))]}
    h.view = {'az': -0.6, 'el': 0.55, 'dist': 70.0, 'target': [-120.0, 0.0, 6.0]}
    return h.finish(OUT, rays=max(12, RAYS // 2), refine=0.4)


# ---------------------------------------------------------------- downhole completions (inspection view)
# Each component: h.move(<id>, 'slide', pivot, axis, [0, d]) — the axis and d are its way out in the exploded view.
# y is the depth axis, compressed: 0 = ground. Radii are real-looking, lengths are not.
COMPLETION_NOTE = 'lengths compressed, not to scale; illustrative (Class C)'


def annulus(h, mat, y0, y1, r0, r1, seg=28):
    """Hollow cylinder (pipe wall) from y0 up to y1, outer radius r1, inner r0."""
    h.lathe(mat, (0, y0, 0), Y, [(r1, 0), (r1, y1 - y0), (r0, y1 - y0), (r0, 0)], S(seg), caps=False, loop=True)


def casing_string(h, y0, y1, perf=None):
    annulus(h, MILL, y0, y1, CAS_R - 0.0092, CAS_R, 36)
    for y in [y1 - 0.9 - 1.6 * k for k in range(int((y1 - y0) / 1.6))]:  # collars
        annulus(h, MILL, y - 0.09, y + 0.09, CAS_R - 0.004, CAS_R + 0.011, 36)
    if perf:
        a, b = perf
        n = S(4)
        for k in range(int((b - a) / 0.09)):
            for j in range(n):
                t = 2 * PI * (j / n + k * 0.17)
                d = vec((math.cos(t), 0, math.sin(t)))
                c = vec((0, a + 0.09 * k + 0.04, 0)) + d * (CAS_R + 0.002)
                h.lathe(DARK, tuple(c), tuple(d), [(0.011, 0), (0.011, 0.006)], 6, caps='end')  # perforation entry (cement and formation not drawn)


def tubing_string(h, y0, y1, collars=True):
    annulus(h, MILL, y0, y1, TUB_R - 0.0055, TUB_R, 24)
    if collars:
        for y in [y1 - 0.7 - 1.3 * k for k in range(int((y1 - y0 - 0.5) / 1.3))]:
            if y > y0 + 0.15:
                annulus(h, MILL, y - 0.055, y + 0.055, TUB_R - 0.002, TUB_R + 0.008, 24)


def ground_ring(h):
    """Static reference: a thin ring at ground level around the well (the soil itself is not drawn)."""
    annulus(h, CONC, -0.03, 0.0, 0.22, 0.42, 40)


def comp(h, cid, axis=(0, 1, 0), d=0.0, pivot=(0, 0, 0)):
    return h.move(cid, 'slide', pivot, axis, [0.0, round(d, 3)])


def srp_completion(out):
    h = Hero('srp_completion', 'Sucker rod pump completion of well P-1 (insert rod pump)')
    ground_ring(h)
    with comp(h, 'wellhead', Y, 0.5):
        top, _ = srp_wellhead(h)
    with comp(h, 'polished_rod', Y, 0.9):
        h.rod(CHROME, (0, top - 0.3, 0), (0, top + 1.0, 0), 0.016, S(12))
        h.box(GREY, (0, top + 0.7, 0), (0.12, 0.08, 0.5), 0.01)
        h.lathe(STEEL, (0, top + 0.74, 0), Y, [(0.045, 0), (0.045, 0.12)], S(12))
    with comp(h, 'stuffing_box', Y, 0.7):  # drawn as part of the wellhead above; here only the packing rings, for the section
        for k in range(4):
            annulus(h, EPOXY, top - 0.29 + 0.045 * k, top - 0.255 + 0.045 * k, 0.0165, 0.052, 18)
    with comp(h, 'casing', X, 0.45):
        casing_string(h, -6.6, 0.05, perf=(-6.3, -5.5))
    with comp(h, 'tubing', NX, 0.3):
        tubing_string(h, -3.55, 0.5)
    rod_top, rod_bot = top - 0.3, -3.45
    with comp(h, 'rod_string', Y, 0.35):
        h.rod(MILL, (0, rod_bot, 0), (0, rod_top, 0), 0.011, S(10))
    cpl = [rod_top - 0.55 - 0.75 * k for k in range(int((rod_top - rod_bot - 0.3) / 0.75))]
    with comp(h, 'rod_couplings', Y, 0.35):
        for y in cpl:
            h.lathe(STEEL, (0, y - 0.05, 0), Y, [(0.016, 0), (0.023, 0.012), (0.023, 0.088), (0.016, 0.1)], S(12))
            if SMALL:
                for s in (-1, 1):  # wrench flats of the rod pins
                    h.box(MILL, (0, y + s * 0.075, 0), (0.026, 0.03, 0.026))
    with comp(h, 'rod_guides', Y, 0.35):
        for y in [(a + b) / 2 for a, b in zip(cpl, cpl[1:])]:
            n = 5
            h.lathe(EPOXY, (0, y - 0.09, 0), Y, [(0.012, 0), (0.016, 0.02), (0.016, 0.16), (0.012, 0.18)], S(10))
            for j in range(n):  # moulded vanes that centre the rod in the tubing
                t = 2 * PI * j / n
                d = vec((math.cos(t), 0, math.sin(t)))
                h.bar(EPOXY, tuple(vec((0, y - 0.07, 0)) + d * 0.02), tuple(vec((0, y + 0.07, 0)) + d * 0.02), 0.008, 0.022, up=tuple(d))
    with comp(h, 'tubing_anchor', NX, 0.2):
        y = -2.2
        h.lathe(GREY, (0, y - 0.2, 0), Y, [(TUB_R, 0), (0.05, 0.04), (0.05, 0.36), (TUB_R, 0.4)], S(20), caps=False, loop=False)
        for j in range(3):
            t = 2 * PI * j / 3
            d = vec((math.cos(t), 0, math.sin(t)))
            h.box(STEEL, tuple(vec((0, y, 0)) + d * 0.068), (0.03, 0.12, 0.03))  # slips against the casing
    with comp(h, 'seating_nipple', NX, 0.2):
        annulus(h, GREY, -3.62, -3.5, TUB_R - 0.007, TUB_R + 0.006, 24)
    # insert pump hanging on the rods: hold-down on top, barrel, plunger inside, valves
    with comp(h, 'hold_down', Y, 0.2):
        annulus(h, RUB, -3.6, -3.52, 0.02, TUB_R - 0.0065, 16)  # seating cups
        annulus(h, STEEL, -3.66, -3.5, 0.016, 0.024, 16)
    with comp(h, 'pump_barrel', Z, 0.22):
        annulus(h, CHROME, -5.0, -3.66, 0.0215, 0.027, 24)
        annulus(h, STEEL, -5.08, -5.0, 0.012, 0.027, 20)
    with comp(h, 'valve_rod', Y, 0.08):
        h.rod(STEEL, (0, -3.9, 0), (0, rod_bot + 0.02, 0), 0.0095, S(8))
    with comp(h, 'plunger', Y, 0.12):
        annulus(h, CHROME, -4.55, -3.9, 0.012, 0.021, 20)
        for k in range(S(5)):
            annulus(h, STEEL, -4.0 - 0.1 * k, -3.99 - 0.1 * k, 0.012, 0.0212, 20)  # grooves of the metal plunger
    with comp(h, 'travelling_valve', Y, 0.12):
        y = -4.62
        annulus(h, STEEL, y, y + 0.07, 0.009, 0.019, 16)  # cage
        h.lathe(SS, (0, y + 0.028, 0), Y, [(0.0, -0.011), (0.008, -0.008), (0.011, 0), (0.008, 0.008), (0.0, 0.011)], S(12))  # ball
        annulus(h, SS, y - 0.01, y + 0.012, 0.006, 0.012, 16)  # seat
    with comp(h, 'standing_valve', Y, 0.05):
        y = -5.2
        annulus(h, STEEL, y, y + 0.12, 0.011, 0.024, 16)
        h.lathe(SS, (0, y + 0.06, 0), Y, [(0.0, -0.014), (0.01, -0.01), (0.014, 0), (0.01, 0.01), (0.0, 0.014)], S(12))
        annulus(h, SS, y + 0.02, y + 0.044, 0.008, 0.015, 16)
    with comp(h, 'gas_anchor', NZ, 0.2):
        annulus(h, MILL, -6.1, -5.25, TUB_R - 0.005, TUB_R, 20)
        for k in range(S(6)):
            t = 2 * PI * k / max(1, S(6))
            d = vec((math.cos(t), 0, math.sin(t)))
            for y in (-5.45, -5.6):
                h.lathe(DARK, tuple(vec((0, y, 0)) + d * TUB_R), tuple(d), [(0.007, 0), (0.007, 0.004)], 6, caps='end')
    h.extra = {'assembly': 'srp', 'note': COMPLETION_NOTE, 'stroke': [-0.35, 0.35], 'strokeMoves': ['polished_rod', 'rod_string', 'rod_couplings', 'rod_guides', 'valve_rod', 'plunger', 'travelling_valve'],
               'valves': {'travelling_valve': [-4.62 + 0.028, 0.012], 'standing_valve': [-5.2 + 0.06, 0.012]},
               'flow': {'produced': [[0.0, -6.0, 0.06], [0.0, -5.3, 0.0], [0.0, -5.1, 0.0], [0.0, -4.7, 0.0], [0.0, -3.9, 0.0], [0.0, -3.4, 0.016], [0.0, 0.6, 0.016], [0.0, 0.62, 0.0], [0.4, 0.62, 0.0]]}}
    h.view = {'az': 0.2, 'el': 0.15, 'dist': 4.0, 'target': [0.0, -3.0, 0.0]}
    return h.finish(OUT, rays=RAYS)


def esp_stage(h, y, L, r_house, r_shaft, imp=True):
    """One pump stage: stationary diffuser (outer) and rotating impeller (keyed to the shaft) of a mixed-flow design."""
    ri = r_house - 0.002
    if not imp:
        annulus(h, GREY, y, y + L, ri - 0.004, ri, 24)  # diffuser skirt fits the housing
        h.lathe(GREY, (0, y, 0), Y, [(ri - 0.004, L * 0.0), (ri - 0.004, L * 0.12), (r_shaft + 0.007, L * 0.35), (r_shaft + 0.007, L * 0.5), (r_shaft + 0.004, L * 0.5), (r_shaft + 0.004, L * 0.3), (ri - 0.008, L * 0.02)], S(24), caps=False, loop=True)  # bowl
        n = 7
        for j in range(n):  # return vanes guide the flow inwards to the next impeller eye
            t = 2 * PI * j / n
            pts = []
            for k in range(4):
                s = k / 3
                a = t + s * 0.55
                rr = ri - 0.006 - s * (ri - r_shaft - 0.016)
                pts.append((math.cos(a) * rr, y + L * (0.1 + 0.32 * s), math.sin(a) * rr))
            for p, q in zip(pts, pts[1:]):
                h.bar(GREY, p, q, 0.003, 0.012, up=Y)
    else:
        h.lathe(BRASS, (0, y + L * 0.5, 0), Y, [(r_shaft + 0.0008, 0), (r_shaft + 0.004, 0), (r_shaft + 0.004, L * 0.46), (r_shaft + 0.0008, L * 0.46)], S(16), caps=False, loop=True)  # hub
        h.lathe(STEELP if False else 'Paint_Grey', (0, y + L * 0.5, 0), Y, [(r_shaft + 0.004, 0.0), (ri - 0.008, L * 0.08), (ri - 0.008, L * 0.12), (r_shaft + 0.004, L * 0.05)], S(24), caps=False, loop=True)  # lower shroud
        h.lathe('Paint_Grey', (0, y + L * 0.5, 0), Y, [(r_shaft + 0.012, L * 0.4), (ri - 0.01, L * 0.22), (ri - 0.01, L * 0.26), (r_shaft + 0.012, L * 0.44)], S(24), caps=False, loop=True)  # upper shroud, eye in the middle
        n = 6
        for j in range(n):
            t = 2 * PI * j / n
            pts = []
            for k in range(4):
                s = k / 3
                a = t - s * 0.9
                rr = r_shaft + 0.008 + s * (ri - r_shaft - 0.02)
                pts.append((math.cos(a) * rr, y + L * (0.5 + 0.38 - 0.24 * s), math.sin(a) * rr))
            for p, q in zip(pts, pts[1:]):
                h.bar('Paint_Grey', p, q, 0.0025, 0.014, up=Y)


def esp_completion(out):
    h = Hero('esp_completion', 'Electric submersible pump completion of well P-2')
    ground_ring(h)
    R_P, R_M, R_S = 0.0508, 0.0572, 0.0095  # pump and seal housing, motor housing (outer radius), pump shaft
    with comp(h, 'wellhead', Y, 0.5):
        esp_wellhead(h, penetrator=Z)
    with comp(h, 'casing', X, 0.5):
        casing_string(h, -7.6, 0.05, perf=(-7.5, -6.9))
    with comp(h, 'tubing', Y, 0.25):
        tubing_string(h, -1.2, 0.55)
    with comp(h, 'check_valve', Y, 0.22):
        annulus(h, GREY, -1.34, -1.2, 0.018, TUB_R + 0.004, 24)
        h.lathe(SS, (0, -1.29, 0), Y, [(0.0, -0.02), (0.02, 0.0), (0.0, 0.01)], S(16))  # poppet
    with comp(h, 'drain_valve', Y, 0.2):
        annulus(h, GREY, -1.46, -1.34, 0.02, TUB_R + 0.004, 24)
        h.rod(BRASS, (TUB_R - 0.004, -1.4, 0), (TUB_R + 0.012, -1.4, 0), 0.006, S(6))  # shear pin plug
    # pump: discharge head, housing, shaft, stages
    y_dh, y_p0, y_p1 = -1.58, -3.05, -1.58
    with comp(h, 'discharge_head', Y, 0.18):
        h.lathe(GREY, (0, y_dh, 0), Y, [(R_P, 0), (R_P, 0.08), (TUB_R + 0.006, 0.1), (TUB_R + 0.006, 0.12), (0.02, 0.12), (0.02, 0.0)], S(24), caps=False, loop=True)
        nuts(h, STEEL, (0, y_dh + 0.02, 0), NY, R_P - 0.012, 6, 0.005, 0.006)
    with comp(h, 'pump_housing', X, 0.28):
        annulus(h, BLUE, y_p0, y_p1, R_P - 0.006, R_P, 32)
        for y in (y_p0, y_p1 - 0.03):
            annulus(h, BLUE, y, y + 0.03, R_P - 0.004, R_P + 0.008, 32)
    with comp(h, 'pump_shaft', Y, 0.05):
        h.rod(SS, (0, y_p0 - 0.06, 0), (0, y_p1 + 0.03, 0), R_S, S(12))
    n_st = 12
    L = (y_p1 - y_p0 - 0.1) / n_st
    with comp(h, 'diffusers', Z, 0.18):
        for k in range(n_st):
            esp_stage(h, y_p0 + 0.05 + k * L, L, R_P - 0.006, R_S, imp=False)
    with h.move('impellers', 'spin', (0, 0, 0), Y):
        for k in range(n_st):
            esp_stage(h, y_p0 + 0.05 + k * L, L, R_P - 0.006, R_S, imp=True)
    # a single stage set apart beside the pump, twice the size, for the close look (shown in the exploded view)
    with h.at((0.32, -2.2, 0)):
        with comp(h, 'stage_diffuser', Y, 0.0):
            esp_stage(h, -0.1, 0.1, R_P * 2 - 0.012, R_S * 2, imp=False)
        with h.move('stage_impeller', 'spin', (0, 0, 0), Y):
            esp_stage(h, 0.08, 0.1, R_P * 2 - 0.012, R_S * 2, imp=True)
            h.rod(SS, (0, 0.06, 0), (0, 0.2, 0), R_S * 2, S(12))
    # intake and gas separator
    y_gs = (-3.6, -3.1)
    with comp(h, 'gas_separator', Y, -0.12):
        annulus(h, GREY, y_gs[0], y_gs[1], R_P - 0.005, R_P, 28)
        h.rod(SS, (0, y_gs[0], 0), (0, y_gs[1], 0), R_S, S(10))
        for k in range(3):  # inducer and separation rotor blades
            y = y_gs[0] + 0.12 + 0.1 * k
            for j in range(4):
                t = 2 * PI * j / 4 + k * 0.4
                d = vec((math.cos(t), 0, math.sin(t)))
                h.bar(STEEL, tuple(vec((0, y, 0)) + d * (R_S + 0.002)), tuple(vec((0, y + 0.05, 0)) + d * (R_P - 0.008)), 0.003, 0.04, up=tuple(d))
        for j in range(4):  # gas vent ports at the top: gas goes out to the annulus
            t = 2 * PI * (j + 0.5) / 4
            d = vec((math.cos(t), 0, math.sin(t)))
            h.box(DARK, tuple(vec((0, y_gs[1] - 0.07, 0)) + d * R_P), (0.018, 0.04, 0.018))
    y_in = (-3.85, -3.6)
    with comp(h, 'intake', Y, -0.2):
        annulus(h, GREY, y_in[0], y_in[1], R_P - 0.006, R_P, 28)
        for k in range(S(8)):  # intake screen slots
            t = 2 * PI * k / max(1, S(8))
            d = vec((math.cos(t), 0, math.sin(t)))
            h.box(DARK, tuple(vec((0, (y_in[0] + y_in[1]) / 2, 0)) + d * (R_P + 0.0005)), (0.012, 0.12, 0.012))
        h.rod(SS, (0, y_in[0], 0), (0, y_in[1], 0), R_S, S(10))
    # protector (seal section): labyrinth / bag chambers, mechanical seals, thrust bearing at the bottom
    y_pr = (-4.75, -3.85)
    with comp(h, 'protector', X, -0.25):
        annulus(h, BLUE, y_pr[0], y_pr[1], R_P - 0.006, R_P, 32)
        for y in (y_pr[0] + 0.3, y_pr[0] + 0.6):
            annulus(h, BLUE, y - 0.02, y + 0.02, R_P - 0.002, R_P + 0.005, 32)
    with comp(h, 'seal_bags', Z, -0.18):
        for k in range(2):  # elastomer bags that let the motor oil expand and keep well fluid out
            a = y_pr[0] + 0.33 + 0.3 * k
            h.lathe(RUB, (0, a, 0), Y, [(R_S + 0.006, 0), (R_P - 0.012, 0.04), (R_P - 0.012, 0.2), (R_S + 0.006, 0.24)], S(20), caps=False, loop=True)
    with comp(h, 'mechanical_seals', Y, -0.1):
        for y in (y_pr[1] - 0.05, y_pr[0] + 0.32, y_pr[0] + 0.62):
            annulus(h, SS, y - 0.012, y + 0.012, R_S + 0.0005, R_S + 0.012, 18)
            annulus(h, 'Epoxy', y - 0.02, y - 0.012, R_S + 0.0005, R_S + 0.01, 18)
            if SMALL:
                h.lathe(STEEL, (0, y + 0.012, 0), Y, [(R_S + 0.006, 0), (R_S + 0.006, 0.018)], S(10), caps=False)  # spring
    with comp(h, 'thrust_bearing', Y, -0.1):
        y = y_pr[0] + 0.12
        annulus(h, BRASS, y - 0.03, y - 0.015, R_S + 0.0005, R_P - 0.01, 24)  # runner on the shaft
        annulus(h, STEEL, y - 0.015, y + 0.005, R_S + 0.004, R_P - 0.009, 24)  # pads
        annulus(h, BRASS, y + 0.005, y + 0.02, R_S + 0.004, R_P - 0.01, 24)
    with comp(h, 'seal_shaft', Y, -0.15):
        h.rod(SS, (0, y_pr[0] - 0.03, 0), (0, y_pr[1], 0), R_S, S(10))
    with comp(h, 'shaft_couplings', Y, -0.15):
        for y in (y_gs[1], y_in[1], y_pr[1], y_pr[0]):
            annulus(h, STEEL, y - 0.03, y + 0.03, R_S + 0.0002, R_S + 0.007, 14)
    # motor: pothead (cable plug), stator housing, rotor sections with bearings, windings, base
    y_m = (-6.25, -4.75)
    with comp(h, 'motor_housing', X, -0.4):
        annulus(h, BLUE, y_m[0], y_m[1], R_M - 0.007, R_M, 32)
        h.lathe(BLUE, (0, y_m[1], 0), Y, [(R_M, 0), (R_P, 0.05)], S(32), caps=False)
    with comp(h, 'pothead', Z, 0.2):
        h.box(GREY, (0, y_m[1] - 0.06, R_M + 0.004), (0.05, 0.1, 0.018), 0.004)
    with comp(h, 'stator', Z, -0.3):
        for k in range(4):
            a = y_m[0] + 0.08 + k * 0.35
            annulus(h, COPPER, a, a + 0.3, R_S + 0.012, R_M - 0.008, 28)  # stator laminations with the windings
    with comp(h, 'rotor', Y, -0.3):
        for k in range(4):
            a = y_m[0] + 0.09 + k * 0.35
            annulus(h, STEEL, a, a + 0.28, R_S + 0.001, R_S + 0.0105, 20)
            annulus(h, BRASS, a + 0.285, a + 0.325, R_S + 0.001, R_S + 0.0115, 16)  # intermediate bearing
    with comp(h, 'motor_shaft', Y, -0.32):
        h.rod(SS, (0, y_m[0] + 0.03, 0), (0, y_m[1] + 0.02, 0), R_S, S(10))
    with comp(h, 'sensor', Y, -0.5):  # downhole gauge: intake pressure, temperatures, vibration
        h.lathe(SS, (0, -6.7, 0), Y, [(0.0, 0), (0.035, 0.03), (0.042, 0.06), (0.042, 0.4), (R_M, 0.43), (R_M, 0.45)], S(24), caps='end')
    # power cable: round above the pump, flat (motor lead extension) beside pump and protector; clamps and guards
    cx = TUB_R + 0.016
    with comp(h, 'power_cable', Z, 0.35):
        h.tube(RUB, [(0, 0.55, 0.24 + 0.2), (0, 0.55, cx + 0.02), (0, 0.2, cx), (0, -1.5, cx), (0, -1.6, R_P + 0.008)], 0.013, S(10), bend=0.05)
        h.bar(RUB, (0, -1.6, R_P + 0.008), (0, y_m[1] - 0.06, R_P + 0.008), 0.03, 0.012, up=Z)
        h.bar(RUB, (0, y_m[1] - 0.06, R_P + 0.008), (0, y_m[1] - 0.06, R_M + 0.004), 0.03, 0.012, up=Y)
    with comp(h, 'cable_clamps', Z, 0.42):
        for y in [0.2 - 0.36 * k for k in range(4)] + [-1.75 - 0.35 * k for k in range(8)]:
            r = TUB_R if y > -1.5 else R_P
            h.ringbar(STEEL, (0, y, 0), Y, r + 0.016, 0.004, S(20), 4)
    with comp(h, 'cable_guards', Z, 0.5):
        h.bar(STEEL, (0, y_p0 + 0.05, R_P + 0.02), (0, y_p1 - 0.05, R_P + 0.02), 0.045, 0.004, up=Z)
    h.extra = {'assembly': 'esp', 'note': COMPLETION_NOTE, 'spin': ['impellers', 'stage_impeller', 'pump_shaft', 'motor_shaft', 'rotor', 'seal_shaft', 'gas_separator', 'shaft_couplings'], 'solo': ['stage_diffuser', 'stage_impeller'],
               'flow': {'produced': [[0.0, -7.2, 0.07], [0.0, -6.5, 0.068], [0.0, -4.2, 0.065], [0.0, -3.72, 0.06], [0.0, -3.72, 0.02], [0.0, -3.3, 0.03], [0.0, -1.6, 0.03], [0.0, -1.2, 0.0], [0.0, 1.4, 0.0], [0.5, 1.4, 0.0]],
                        'gas': [[0.0, -3.2, 0.03], [0.0, -3.17, 0.06], [0.0, -2.0, 0.07], [0.0, 0.2, 0.07]]}}
    h.view = {'az': 0.3, 'el': 0.15, 'dist': 4.2, 'target': [0.0, -3.5, 0.0]}
    return h.finish(OUT, rays=RAYS)


def jet_completion(out):
    """Free (circulated) jet pump in a cavity above a packer, conventional circulation: power fluid down the tubing,
    mixture of power fluid and produced fluid up the tubing-casing annulus."""
    h = Hero('jet_completion', 'Hydraulic jet pump completion of well P-3 (free pump, casing return)')
    ground_ring(h)
    y_bha = (-4.3, -3.3)  # bottom-hole assembly (cavity)
    with comp(h, 'wellhead', Y, 0.5):
        jet_wellhead(h)
    with comp(h, 'casing', X, 0.5):
        casing_string(h, -6.4, 0.05, perf=(-6.2, -5.4))
    with comp(h, 'tubing', Y, 0.3):
        tubing_string(h, y_bha[1], 0.55)
    with comp(h, 'cavity', NX, 0.3):  # housing that receives the pump; ports to the annulus at the discharge level
        annulus(h, GREY, y_bha[0], y_bha[1], TUB_R - 0.004, TUB_R + 0.012, 28)
        for j in range(S(4)):
            t = 2 * PI * (j + 0.5) / max(1, S(4))
            d = vec((math.cos(t), 0, math.sin(t)))
            h.box(DARK, tuple(vec((0, -4.0, 0)) + d * (TUB_R + 0.012)), (0.02, 0.05, 0.02))
        for y in (-3.52, -4.18):  # seal bores
            annulus(h, SS, y - 0.03, y + 0.03, TUB_R - 0.006, TUB_R - 0.003, 24)
    with comp(h, 'packer', NZ, 0.3):
        y = -4.7
        annulus(h, GREY, y - 0.25, y + 0.25, TUB_R - 0.004, TUB_R + 0.01, 28)
        annulus(h, RUB, y - 0.1, y + 0.1, TUB_R + 0.01, CAS_R - 0.0095, 28)  # elements sealing against the casing
        for j in range(4):
            t = 2 * PI * j / 4
            d = vec((math.cos(t), 0, math.sin(t)))
            for s in (-1, 1):
                h.box(STEEL, tuple(vec((0, y + s * 0.17, 0)) + d * (CAS_R - 0.018)), (0.02, 0.07, 0.02))  # slips
    with comp(h, 'tail_pipe', Y, -0.3):
        tubing_string(h, -5.6, -4.95, collars=False)
    with comp(h, 'standing_valve', Y, -0.2):
        y = -4.4
        annulus(h, STEEL, y - 0.08, y + 0.08, 0.014, TUB_R - 0.007, 20)
        h.lathe(SS, (0, y, 0), Y, [(0.0, -0.016), (0.012, -0.011), (0.016, 0), (0.012, 0.011), (0.0, 0.016)], S(12))
    # the pump itself (insert): fishing neck, upper seals, nozzle, suction chamber, throat, diffuser, lower seals
    r_in = TUB_R - 0.008
    with comp(h, 'fishing_neck', Y, 0.35):
        h.lathe(STEEL, (0, -3.42, 0), Y, [(0.018, 0), (0.018, 0.08), (0.024, 0.09), (0.024, 0.11), (0.012, 0.12), (0.012, 0.0)], S(16), caps=False, loop=True)
    with comp(h, 'pump_body', Z, 0.2):
        annulus(h, GREY, -4.25, -3.42, r_in - 0.007, r_in, 24)
        for y in (-3.52, -4.18):
            annulus(h, RUB, y - 0.025, y + 0.025, r_in, TUB_R - 0.0062, 20)  # chevron seals against the seal bores
        for j in range(4):  # discharge ports of the body, in line with the ports of the cavity
            t = 2 * PI * (j + 0.5) / 4
            d = vec((math.cos(t), 0, math.sin(t)))
            h.box(DARK, tuple(vec((0, -4.0, 0)) + d * r_in), (0.016, 0.045, 0.016))
        for s in (-1, 1):  # production passages from the standing valve up to the suction chamber, in the wall
            h.bar(GREY, (s * 0.018, -4.24, 0.0), (s * 0.018, -3.78, 0.0), 0.006, 0.006)
    with comp(h, 'nozzle', Y, 0.22):
        h.lathe(SS, (0, -3.72, 0), Y, [(0.004, 0), (0.016, 0.1), (0.02, 0.2), (0.02, 0.26), (0.008, 0.26), (0.006, 0.18), (0.0025, 0.0)], S(20), caps=False, loop=True)
    with comp(h, 'throat', Y, 0.05):
        h.lathe(SS, (0, -3.95, 0), Y, [(0.0065, 0), (0.0065, 0.15), (0.009, 0.17), (0.016, 0.17), (0.016, 0.0)], S(20), caps=False, loop=True)
    with comp(h, 'diffuser', Y, -0.12):
        h.lathe(SS, (0, -4.15, 0), Y, [(0.016, 0), (0.0068, 0.2), (0.016, 0.2), (0.022, 0.0)], S(20), caps=False, loop=True)
    h.extra = {'assembly': 'jet', 'note': COMPLETION_NOTE,
               'flow': {'power': [[-0.4, 1.33, 0.0], [0.0, 1.33, 0.0], [0.0, 0.5, 0.0], [0.0, -3.4, 0.0], [0.0, -3.72, 0.0]],
                        'produced': [[0.0, -6.0, 0.06], [0.0, -5.5, 0.0], [0.0, -4.4, 0.0], [0.018, -4.24, 0.0], [0.018, -3.8, 0.0], [0.008, -3.76, 0.0], [0.0, -3.82, 0.0]],
                        'mixed': [[0.0, -3.82, 0.0], [0.0, -3.95, 0.0], [0.0, -4.15, 0.0], [0.012, -4.02, 0.0], [0.045, -4.0, 0.0], [0.06, -3.6, 0.0], [0.06, 0.2, 0.0], [0.33, 0.22, 0.0], [0.7, 0.22, 0.0]]},
               'zones': {'nozzle': [-3.72, -3.46], 'suction': [-3.82, -3.72], 'throat': [-3.95, -3.82], 'diffuser': [-4.15, -3.95]}}
    h.view = {'az': 0.3, 'el': 0.15, 'dist': 3.6, 'target': [0.0, -3.0, 0.0]}
    return h.finish(OUT, rays=RAYS)


MODELS = {'srp_unit': srp_unit, 'esp_surface': esp_surface, 'jet_surface': jet_surface, 'field': field,
          'srp_completion': srp_completion, 'esp_completion': esp_completion, 'jet_completion': jet_completion}
equip_info.PLACES.update({name: [(None, [])] for name in MODELS})  # placed by src/scene/production.js, not by equipment.js

if __name__ == '__main__':
    for qname in WANT_Q:
        Q, SMALL, RAYS, OUT = QUALITIES[qname]
        print(f'--- {qname} -> {OUT}')
        for name, build in MODELS.items():
            if not ONLY or name in ONLY:
                build(OUT)
