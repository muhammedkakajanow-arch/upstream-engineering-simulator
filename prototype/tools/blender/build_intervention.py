"""Well intervention beside the production pad (ROADMAP 1j): a slickline spread and a coiled tubing spread, their
pressure-control equipment, the downhole tools, the CT pumping equipment and the staging area where the units wait.

Run with Blender's Python (bpy 4.x/5.x wheel), headless, from prototype/:

    python -I tools/blender/build_intervention.py                 # all models, all three qualities
    python -I tools/blender/build_intervention.py high sl_unit    # one quality, some models

Qualities (the same geometry code, three levels of detail; MASTER is built first and kept apart):
    master   assets/master/intervention/          not shipped; finest round parts, every fastener
    high     public/assets3d/intervention/high/   desktop and the tiers high and medium
    mobile   public/assets3d/intervention/mobile/ tiers low and minimal: fewer segments, no small fasteners

Models (.glb + .json, schema use.equipment/1). Every model is at its own origin and is placed by
src/scene/intervention.js; every component is a node 'move_<part>__<material>' whose slide (axis, range) is its way
out in the exploded view of the inspection (src/scene/inspectView.js). The same file serves the field and the
inspection.
    sl_unit      slickline unit on a truck: cab, control house and console, drum and wire, level wind,
                 measuring head, hydraulic drive                                  origin: rear of the truck, +x forward
    sl_pce       slickline pressure control above the wellhead: adapter, wireline valve, three lubricator
                 sections, tool catcher, stuffing box and sheave, hay pulley with load cell, gin pole; the toolstring
                 waits in the lubricator                                          origin: top of the tree, +x to the unit
    sl_tools     slickline toolstring: rope socket, stem, jar, knuckle joint and three bottom tools, one at a time
    ct_unit      coiled tubing reel trailer with tractor: reel and tubing, reel drive, swivel, level wind, depth
                 counter, control cab and console, power pack, accumulators, hose reels
    ct_injector  injector head with gooseneck, chains, traction skates, drive motors, load cells, support legs
    ct_pce       CT pressure control: adapter, flow cross, quad BOP (blind, shear, slip, pipe rams), riser, stripper
    ct_bha       CT downhole assembly: connector, check valves, disconnect, circulating sub, jetting nozzle or motor and mill
    ct_pump      pump truck: plunger pump, deck engine, suction and discharge with relief valve
    ct_fluids    fluid tank, filter skid, return tank and choke manifold
    int_staging  the staging area: barriers, racks, containers, hose and cable storage, injector stand, lights, signs

ENGINEERING STATUS: ILLUSTRATIVE (Class C). Generic arrangements as described in general well intervention
literature; no manufacturer's product, drawing, rating or dimension is reproduced. Sizes are chosen so that the units
look believable beside each other; no size is a specification. The order of the stacks is one common arrangement;
real stacks are chosen per job. Original geometry; no third-party models.
"""
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '../..'))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
QUALITIES = {  # name: (segment factor, small fasteners, AO rays, output directory)
    'master': (2.0, True, 64, os.path.join(ROOT, 'assets/master/intervention')),
    'high': (1.0, True, 40, os.path.join(ROOT, 'public/assets3d/intervention/high')),
    'mobile': (0.55, False, 20, os.path.join(ROOT, 'public/assets3d/intervention/mobile')),
}
WANT_Q = [a for a in _args if a in QUALITIES] or list(QUALITIES)
ONLY = [a for a in _args if a not in QUALITIES]
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0]]  # build_production parses nothing more at import time

import bpy  # noqa: E402,F401  (must precede mathutils)
import numpy as np  # noqa: E402

import build_production as bp  # noqa: E402  (shared helpers, materials and the layout of the production pad)
import equip_info  # noqa: E402
from hero_mesh import NX, NY, NZ, PI, X, Y, Z, Hero, vec  # noqa: E402,F401

bp.rig.MATS.update({
    'Paint_CT': (0x8E2A22, 0.25, 0.5),  # the coiled tubing spread: dark red
    'Paint_SL': (0x2F5E8C, 0.25, 0.5),  # the slickline unit: blue
    'Rubber_Seal': (0x1C1C1C, 0.0, 0.8),  # packers, ram seals, stripper elements
    'Carbide': (0x6E6E72, 0.6, 0.35),  # mill inserts, gauge ring
})
YEL, RED, GREY, DARK, WHITE, BLUE, GREEN, STEELP = bp.YEL, bp.RED, bp.GREY, bp.DARK, bp.WHITE, bp.BLUE, bp.GREEN, bp.STEELP
STEEL, CHROME, RUB, CONC, GALV, SS, MILL, OILED = bp.STEEL, bp.CHROME, bp.RUB, bp.CONC, bp.GALV, bp.SS, bp.MILL, bp.OILED
BRASS, COPPER, HP, GLASS, LAMP, GRATE, EPOXY = bp.BRASS, bp.COPPER, bp.HP, bp.GLASS, bp.LAMP, bp.GRATE, bp.EPOXY
ORANGE, CTR, SLB, SEAL, CARB, WIRE, PLATE, INTER, CWHITE = 'Paint_Orange', 'Paint_CT', 'Paint_SL', 'Rubber_Seal', 'Carbide', 'Wire', 'Floor_Plate', 'Interior', 'Container_White'
OUT, RAYS = QUALITIES['high'][3], 40
NOTE = 'illustrative (Class C): generic construction, no manufacturer data; sizes are not specifications'
TOOL_NOTE = 'lengths compressed, not to scale; illustrative (Class C)'


def S(n):
    return bp.S(n)


def nuts(h, mat, c, axis, R, n, r, hh, phase=0.0):
    bp.nuts(h, mat, c, axis, R, n, r, hh, phase)


def part(h, cid, axis=Y, d=0.0, pivot=(0, 0, 0)):
    """A component of the inspection: its own node; axis and d are its way out in the exploded view."""
    return h.move(cid, 'slide', pivot, axis, [0.0, round(d, 3)])


def piece(h, name, of, axis=Y, d=0.0, pivot=(0, 0, 0)):
    """A node that belongs to the component `of` but moves on its own (a turning wheel, a chain run, the far half of
    a pair of rams); d != 0 gives it its own way out in the exploded view."""
    h.extra.setdefault('follow', {})[name] = of
    return h.move(name, 'slide', pivot, axis, [0.0, round(d, 3)])


NEEDLES = {'sl_depth': 'console', 'sl_weight': 'console', 'sl_pressure': 'console', 'sl_lubricator_gauge': 'lubricator_lower',
           'ct_reel_pressure': 'reel_swivel', 'ct_weight': 'console', 'ct_circulating': 'console', 'ct_wellhead': 'console', 'ct_reel': 'console',
           'ct_accumulator': 'accumulators', 'ct_wellhead_pressure': 'flow_cross'}


def finish(h, rays=None, refine=0.16):
    """h.finish, with a 1 mm static marker at the origin when every piece of the model is a component of its own
    (the baker needs a static part)."""
    for needle, part_id in NEEDLES.items():  # the gauges belong to the part they are fitted on
        if needle in h.moves:
            h.extra.setdefault('follow', {})[needle] = part_id
    if not any(p.node == 'static' for p in h.prims):
        h.box(DARK, (0, 0, 0), (0.001, 0.001, 0.001))
    return h.finish(OUT, rays=rays or RAYS, refine=refine)


def unitv(v):
    v = vec(v)
    return v / max(1e-9, float(np.linalg.norm(v)))


# ---------------------------------------------------------------- tops of the trees of wells P-2 and P-3
def _tops():
    """Height of the face on which a stack is made up: P-2 (ESP) on its tree cap (the cap and its gauge stay under
    the adapter), P-3 (jet pump) on its lubricator connection. Measured with the functions of build_production.py."""
    h = Hero('tmp', 'tmp')
    y = bp.casing_head(h, 0.05, NZ)
    y = bp.tubing_head(h, y, 0.32, [(X, 'penetrator')])
    y = bp.valve_block(h, y, wheel_dir=Z)
    top, _ = bp.tree_tee(h, y, X)
    esp = bp.valve_block(h, top, wheel_dir=Z) + 0.2
    y = bp.casing_head(h, 0.05, X, outlet_valve=False)
    y = bp.tubing_head(h, y, 0.26)
    y = bp.valve_block(h, y, wheel_dir=Z)
    top, _ = bp.tree_tee(h, y, NX)
    jet = bp.valve_block(h, top, wheel_dir=Z) + 0.42
    return {'esp': round(float(esp), 3), 'jet': round(float(jet), 3)}


TOPS = _tops()
CT_STACK = 4.75  # height of ct_pce from the tree top to the top of the stripper, where the injector sits
LEG_SLEEVE, LEG_INNER = 1.6, 1.0  # support legs of the injector: fixed sleeve and the inner leg the runtime extends


# ---------------------------------------------------------------- vehicles
def wheel(h, c, r=0.5, w=0.3, dual=False, side=1):
    """A road wheel on an axle along z: tyre with shoulder grooves, steel rim, hub with nuts. side: +1 outer face +z."""
    x, y, z = c
    offs = (-w * 0.55, w * 0.55) if dual else (0.0,)
    for dz in offs:
        zc = z + dz * side
        h.lathe(RUB, (x, y, zc), Z, [(r * 0.64, -w / 2), (r * 0.9, -w / 2), (r * 0.97, -w * 0.42), (r, -w * 0.3), (r * 0.985, -w * 0.12), (r, 0.0), (r * 0.985, w * 0.12), (r, w * 0.3), (r * 0.97, w * 0.42), (r * 0.9, w / 2), (r * 0.64, w / 2)], S(24), caps=False)
        h.disc(STEEL if not dual else GREY, (x, y, zc), Z, r * 0.64, -w * 0.46, w * 0.46, S(18))
    face = z + (offs[-1] * side if dual else 0.0) + side * w * 0.47
    h.disc(GREY, (x, y, face), Z, r * 0.32, 0.0, side * 0.03, S(14))
    nuts(h, STEEL, (x, y, face + side * 0.03), (0, 0, side), r * 0.24, 8, 0.016, 0.02)


def axle(h, x, y, half, r=0.5, w=0.3, dual=False):
    h.rod(DARK, (x, y, -half + 0.2), (x, y, half - 0.2), 0.065, S(10))
    for s in (-1, 1):
        wheel(h, (x, y, s * half), r, w, dual, s)
        # mudguard over the wheel
        h.box(DARK, (x, y + r + 0.08, s * half), (r * 2.3, 0.03, w * (2.3 if dual else 1.3)), 0.01)


def rails(h, x0, x1, y, half=0.45, mat=DARK):
    """Chassis frame: two channels and cross members."""
    for s in (-1, 1):
        h.channel(mat, (x0, y, s * half), (x1, y, s * half), 0.26, 0.08, 0.008, Y)
    n = max(2, int((x1 - x0) / 1.2))
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        h.bar(mat, (x, y, -half), (x, y, half), 0.08, 0.16)


def cab(h, x0, x1, y0, hgt, half, col, beacon=True):
    """Forward-control truck cab on the chassis: body, windscreen, side windows, grille, bumper, lights, mirrors,
    steps and a sun visor. The front is at x1."""
    L = x1 - x0
    prof = [(x0, y0), (x1, y0), (x1, y0 + hgt * 0.42), (x1 - 0.12, y0 + hgt * 0.96), (x1 - 0.3, y0 + hgt), (x0, y0 + hgt)]
    h.cast(col, prof, -half, half, 'z', r=0.06, seg=S(3), b=0.02)
    # windscreen and side windows
    h.cast(GLASS, [(x1 - 0.035, y0 + hgt * 0.5), (x1 + 0.006, y0 + hgt * 0.5), (x1 - 0.1, y0 + hgt * 0.9), (x1 - 0.14, y0 + hgt * 0.9)], -half + 0.12, half - 0.12, 'z')
    for s in (-1, 1):
        h.box(GLASS, (x1 - L * 0.32, y0 + hgt * 0.7, s * (half + 0.004)), (L * 0.42, hgt * 0.34, 0.012))
        h.box(DARK, (x1 - L * 0.32, y0 + hgt * 0.52, s * (half + 0.01)), (0.24, 0.03, 0.03))  # door handle
        h.box(DARK, (x1 - L * 0.62, y0 + hgt * 0.35, s * (half + 0.005)), (0.02, hgt * 0.62, 0.01))  # door gap
        # mirror on an arm
        m = vec((x1 - 0.05, y0 + hgt * 0.78, s * (half + 0.28)))
        h.rod(DARK, (x1 - 0.1, y0 + hgt * 0.8, s * half), tuple(m), 0.015, S(6))
        h.box(DARK, tuple(m + vec((0, -0.12, 0))), (0.06, 0.38, 0.2), 0.02)
        h.box(GLASS, tuple(m + vec((-0.032, -0.12, 0))), (0.005, 0.32, 0.16))
        # steps into the cab
        for k, yy in enumerate((y0 - 0.28, y0 + 0.05)):
            h.box(PLATE, (x1 - L * 0.55, yy, s * (half - 0.08 + 0.05 * k)), (0.42, 0.03, 0.22))
        # headlights
        h.box(LAMP, (x1 + 0.01, y0 + 0.36, s * (half - 0.32)), (0.02, 0.14, 0.3), 0.01)
        h.box(ORANGE, (x1 + 0.01, y0 + 0.36, s * (half - 0.1)), (0.02, 0.1, 0.1), 0.01)
    h.box(DARK, (x1 + 0.01, y0 + hgt * 0.27, 0), (0.025, hgt * 0.22, half * 1.1), 0.01)  # grille
    for k in range(S(5)):
        h.box(GREY, (x1 + 0.03, y0 + hgt * (0.18 + 0.045 * k), 0), (0.01, 0.018, half * 1.05))
    h.box(GREY, (x1 + 0.1, y0 - 0.05, 0), (0.18, 0.26, half * 2.02), 0.03)  # bumper
    h.box(DARK, (x1 - 0.15, y0 + hgt * 0.93, 0), (0.24, 0.03, half * 1.9), 0.01)  # sun visor
    if beacon:
        for s in (-1, 1):
            h.lathe(ORANGE, (x0 + 0.5, y0 + hgt, s * (half - 0.35)), Y, [(0.07, 0), (0.07, 0.03), (0.05, 0.12), (0.0, 0.13)], S(10))
    h.box(DARK, (x0 - 0.03, y0 + hgt * 0.5, 0), (0.06, hgt * 0.9, half * 1.8))  # back wall, darker


def tank_cyl(h, c, axis, r, L, mat=GREY):
    """Saddle tank: fuel or air, round, with straps."""
    a = unitv(axis)
    C = vec(c)
    h.lathe(mat, tuple(C - a * L / 2), tuple(a), [(0.0, 0.0), (r * 0.8, 0.0), (r, r * 0.2), (r, L - r * 0.2), (r * 0.8, L), (0.0, L)], S(16))
    for k in (-1, 1):
        h.ringbar(DARK, tuple(C + a * k * L * 0.3), tuple(a), r + 0.006, 0.008, S(16), 4)


def handrail(h, pts, hgt=1.0, mat=YEL, posts=1.2):
    """Tube handrail with a knee rail along pts (x, y, z) at deck level."""
    for (ax, ay, az), (bx, by, bz) in zip(pts, pts[1:]):
        L = math.hypot(bx - ax, bz - az)
        n = max(1, int(L / posts))
        for i in range(n + 1):
            x, z = ax + (bx - ax) * i / n, az + (bz - az) * i / n
            h.rod(mat, (x, ay, z), (x, ay + hgt, z), 0.02, S(6))
        h.rod(mat, (ax, ay + hgt, az), (bx, by + hgt, bz), 0.02, S(6))
        h.rod(mat, (ax, ay + hgt * 0.5, az), (bx, by + hgt * 0.5, bz), 0.016, S(6))


def window_wall(h, c, w, hgt, facing, frame=DARK):
    """A pane in a wall: glass with a frame, facing the outward normal."""
    F = unitv(facing)
    side = vec((F[2], 0, -F[0]))
    C = vec(c)
    h.box(GLASS, tuple(C), tuple(abs(side) * w + vec((0, hgt, 0)) + abs(F) * 0.012))
    for s in (-1, 1):
        h.box(frame, tuple(C + side * s * w / 2 + F * 0.01), tuple(abs(side) * 0.04 + vec((0, hgt + 0.04, 0)) + abs(F) * 0.03))
        h.box(frame, tuple(C + vec((0, s * hgt / 2, 0)) + F * 0.01), tuple(abs(side) * (w + 0.04) + vec((0, 0.04, 0)) + abs(F) * 0.03))


def console(h, c, facing, w=1.2, gauges=('a', 'b', 'c'), screen=True, levers=4, prefix='sl'):
    """Operator console: desk, sloped instrument panel with dials and a display, levers."""
    F = unitv(facing)
    side = vec((F[2], 0, -F[0]))
    with h.at(c, tuple(side), Y):  # local x across the desk, local z = towards the operator
        h.box(GREY, (0, 0.4, 0), (w, 0.8, 0.5), 0.02)
        h.cast(DARK, [(-0.25, 0.8), (0.25, 0.8), (-0.05, 1.25), (-0.25, 1.25)], -w / 2, w / 2, 'x')
        n = len(gauges)
        for k, g in enumerate(gauges):
            x = -w / 2 + w * (k + 0.5) / (n + (1 if screen else 0))
            h.gauge(f'{prefix}_{g}', (x, 1.05, 0.04), unitv((0, 0.45, 1)), 0.07, 0.02)
        if screen:
            h.box(INTER, (w / 2 - w / (n + 1) / 2 - 0.02, 1.05, 0.03), (w / (n + 1) * 0.8, 0.2, 0.02))
        for k in range(levers):
            x = -w / 2 + 0.15 + (w - 0.3) * k / max(1, levers - 1)
            h.rod(CHROME, (x, 0.8, 0.2), (x, 1.0, 0.27), 0.01, S(6))
            h.lathe(RED if k == 0 else DARK, (x, 1.0, 0.27), Y, [(0.022, 0), (0.025, 0.03), (0.0, 0.05)], S(8))
        h.box(DARK, (0, 0.45, 0.7), (0.5, 0.08, 0.5), 0.02)  # seat
        h.box(DARK, (0, 0.75, 0.93), (0.5, 0.55, 0.08), 0.02)
        h.rod(STEEL, (0, 0.0, 0.7), (0, 0.42, 0.7), 0.03, S(8))


# ================================================================ SLICKLINE
SL_DRUM = (1.95, 2.12, 0.0)  # centre of the drum of the slickline unit
SL_R = (0.36, 0.56, 0.7)  # core, outer layer of wire, flange
SL_OUT = (0.02, 1.56, 0.0)  # where the wire leaves the measuring head towards the well


def sl_unit(out):
    h = Hero('sl_unit', 'Slickline unit on a truck: drum and wire, level wind, measuring head, control house', floor=0.0)
    deck = 1.16
    with part(h, 'chassis', NY, 0.5):
        rails(h, 0.25, 8.2, 0.86)
        axle(h, 7.15, 0.5, 1.0)
        for x in (2.05, 3.35):
            axle(h, x, 0.5, 0.92, dual=True)
        tank_cyl(h, (5.2, 0.72, 0.95), X, 0.28, 1.1, GREY)  # fuel tank
        tank_cyl(h, (4.3, 0.72, -0.9), X, 0.14, 0.8, DARK)  # air tank
        h.box(DARK, (0.12, 0.62, 0), (0.14, 0.18, 2.3), 0.02)  # rear bumper with the lights
        for s in (-1, 1):
            h.box(RED, (0.04, 0.66, s * 0.9), (0.02, 0.1, 0.28))
            h.box(RUB, (1.45, 0.4, s * 0.92), (0.02, 0.5, 0.5))  # mud flaps
        h.rod(DARK, (6.0, 1.2, -1.02), (6.0, 3.6, -1.02), 0.05, S(10))  # exhaust stack behind the cab
        h.lathe(CHROME, (6.0, 3.6, -1.02), Y, [(0.055, 0), (0.055, 0.02), (0.0, 0.05)], S(10))
    with part(h, 'cab', X, 1.0):
        cab(h, 6.25, 8.55, 1.0, 2.05, 1.2, SLB)
    with part(h, 'deck', NY, 0.25):
        h.box(PLATE, (3.05, deck - 0.03, 0), (6.1, 0.06, 2.44))
        h.bar(SLB, (0.0, deck - 0.12, 1.22), (6.1, deck - 0.12, 1.22), 0.04, 0.2)
        h.bar(SLB, (0.0, deck - 0.12, -1.22), (6.1, deck - 0.12, -1.22), 0.04, 0.2)
        handrail(h, [(3.45, deck, 1.18), (0.05, deck, 1.18), (0.05, deck, 0.4)], 1.0, YEL, 0.9)
        handrail(h, [(0.05, deck, -0.4), (0.05, deck, -1.18), (3.45, deck, -1.18)], 1.0, YEL, 0.9)
        for k in range(3):  # ladder at the rear corner
            h.box(PLATE, (-0.12, deck - 0.3 - 0.3 * k, 0.75), (0.2, 0.03, 0.5))
        h.rod(YEL, (-0.2, deck - 1.0, 0.5), (-0.2, deck + 0.9, 0.5), 0.02, S(6))
        h.rod(YEL, (-0.2, deck - 1.0, 1.0), (-0.2, deck + 0.9, 1.0), 0.02, S(6))
    with part(h, 'lockers', NY, 0.6):
        for s in (-1, 1):
            h.box(SLB, (4.9, deck - 0.42, s * 1.06), (2.2, 0.6, 0.34), 0.02)
            for k in range(2):
                h.box(SLB, (4.35 + 1.1 * k, deck - 0.42, s * 1.235), (1.02, 0.54, 0.02), 0.004)
                h.box(CHROME, (4.35 + 1.1 * k, deck - 0.3, s * 1.25), (0.16, 0.025, 0.02))
    with part(h, 'control_house', Y, 1.4):
        x0, x1, y0, y1 = 3.5, 6.1, deck, deck + 2.3
        h.box(WHITE, ((x0 + x1) / 2, y1 - 0.04, 0), (x1 - x0 + 0.08, 0.08, 2.5), 0.02)  # roof
        h.box(WHITE, (x1 - 0.04, (y0 + y1) / 2, 0), (0.08, y1 - y0, 2.44))  # front wall
        for s in (-1, 1):  # side walls with a window; the door on +z
            z = s * 1.2
            h.box(WHITE, ((x0 + x1) / 2, y0 + 0.5, z), (x1 - x0, 1.0, 0.06))
            h.box(WHITE, ((x0 + x1) / 2, y1 - 0.25, z), (x1 - x0, 0.5, 0.06))
            h.box(WHITE, (x0 + 0.25, y0 + 1.3, z), (0.5, 0.6, 0.06))
            h.box(WHITE, (x1 - 0.55, y0 + 1.3, z), (1.1, 0.6, 0.06))
            window_wall(h, (x0 + 0.95, y0 + 1.3, z + s * 0.01), 0.9, 0.6, (0, 0, s))
        h.box(WHITE, (x0 + 0.04, y0 + 0.45, 0), (0.08, 0.9, 2.44))  # rear wall: low, then the big window
        h.box(WHITE, (x0 + 0.04, y1 - 0.2, 0), (0.08, 0.4, 2.44))
        for s in (-1, 1):
            h.box(WHITE, (x0 + 0.04, y0 + 1.3, s * 1.05), (0.08, 1.0, 0.34))
        window_wall(h, (x0 + 0.02, y0 + 1.3, 0), 1.76, 1.0, NX)
        h.box(GREY, (x0 + 0.9, y1 + 0.18, 0), (0.9, 0.28, 0.7), 0.03)  # air conditioner on the roof
        h.box(WHITE, (x1 - 0.7, y0 + 1.2, 1.235), (0.02, 0.02, 0.02))
        h.lathe(ORANGE, (x1 - 0.3, y1, 0.9), Y, [(0.07, 0), (0.07, 0.03), (0.05, 0.12), (0.0, 0.13)], S(10))
    with part(h, 'console', Y, 0.7):
        console(h, (3.85, deck, 0.0), X, 1.5, ('depth', 'weight', 'pressure'), True, 4, 'sl')
        h.box(DARK, (5.6, deck + 0.45, -0.8), (0.5, 0.9, 0.6), 0.02)  # electrical cabinet of the unit
    cx, cy, cz = SL_DRUM
    r0, r1, rf = SL_R
    with part(h, 'drum_stand', NY, 0.35):
        for s in (-1, 1):
            z = s * 0.62
            h.cast(SLB, [(cx - 0.75, deck), (cx + 0.75, deck), (cx + 0.18, cy + 0.12), (cx - 0.18, cy + 0.12)], z - 0.025, z + 0.025, 'z', r=0.02, seg=2)
            h.lathe(STEEL, (cx, cy, z - s * 0.06), (0, 0, s), [(0.11, 0), (0.11, 0.14)], S(14))  # bearing
            nuts(h, STEEL, (cx, cy, z + s * 0.08), (0, 0, s), 0.08, 4, 0.012, 0.015, PI / 4)
    with part(h, 'drum', Y, 1.0, (cx, cy, cz)):
        h.rod(STEEL, (cx, cy, -0.6), (cx, cy, 0.6), 0.05, S(12))
        h.disc(STEEL, (cx, cy, 0), Z, r0, -0.48, 0.48, S(28))
        for s in (-1, 1):
            h.disc(SLB, (cx, cy, s * 0.5), Z, rf, -0.015, 0.015, S(36))
            for k in range(6):  # flange ribs
                a = k * PI / 3
                d = vec((math.cos(a), math.sin(a), 0))
                h.bar(SLB, tuple(vec((cx, cy, s * 0.52)) + d * 0.12), tuple(vec((cx, cy, s * 0.52)) + d * (rf - 0.04)), 0.02, 0.03, Z)
    with part(h, 'wire', Y, 1.0, (cx, cy, cz)):
        n = S(18)
        prof = []
        for i in range(n + 1):  # the wound layers: a slight ripple of the turns
            z = -0.47 + 0.94 * i / n
            prof.append((r1 - 0.004 * (i % 2), z))
        h.lathe(WIRE, (cx, cy, 0), Z, [(r0, -0.47)] + prof + [(r0, 0.47)], S(36))
    with piece(h, 'wire_run', 'wire', NX, 0.0):  # the running wire from the drum through the level wind and the head
        a = vec((cx - r1 * 0.55, cy - r1 * 0.83, 0.0))
        h.tube(WIRE, [tuple(a), (0.86, 1.66, 0.0), (0.38, 1.73, 0.0)], 0.003, 5)
        h.tube(WIRE, [(0.26, 1.68, 0.0), SL_OUT], 0.003, 5)
    with part(h, 'drum_drive', Z, 0.9):
        h.box(SLB, (cx, cy - 0.35, 0.78), (0.32, 0.9, 0.2), 0.03)  # chain case to the drum shaft
        h.lathe(GREY, (cx, cy - 0.75, 0.88), Z, [(0.11, 0), (0.11, 0.22), (0.08, 0.26), (0.05, 0.3)], S(14))  # hydraulic motor
        h.hose([(cx + 0.05, cy - 0.75, 1.15), (cx + 0.5, deck + 0.2, 1.1), (0.6, deck + 0.3, -0.5)], 0.016)
        h.hose([(cx - 0.05, cy - 0.75, 1.15), (cx + 0.3, deck + 0.1, 1.15), (0.5, deck + 0.3, -0.6)], 0.016)
    with part(h, 'drum_brake', NZ, 0.8):
        h.ringbar(STEEL, (cx, cy, -0.53), Z, rf + 0.01, 0.012, S(28), 4, 0.9 * PI, 2.6 * PI)
        h.bar(RED, (cx + 0.2, deck + 0.05, -0.62), (cx + 0.55, deck + 0.9, -0.62), 0.04, 0.03, Z)
        h.lathe(RED, (cx + 0.55, deck + 0.9, -0.62), Y, [(0.03, 0), (0.03, 0.12), (0.0, 0.14)], S(8))
    with part(h, 'level_wind', NX, 0.5):
        for s in (-1, 1):
            h.bar(SLB, (0.8, deck, s * 0.62), (0.8, 1.78, s * 0.62), 0.08, 0.05, X)
        h.rod(CHROME, (0.8, 1.62, -0.62), (0.8, 1.62, 0.62), 0.028, S(10))  # diamond screw
        for k in range(S(14)):
            z = -0.55 + 1.1 * k / max(1, S(14) - 1)
            h.ringbar(STEEL, (0.8, 1.62, z), Z, 0.03, 0.005, 8, 3)
        h.rod(STEEL, (0.8, 1.74, -0.62), (0.8, 1.74, 0.62), 0.018, S(8))  # guide bar
    with piece(h, 'lw_carriage', 'level_wind', NX, -0.5, (0.8, 1.68, 0.0)):
        h.box(GREY, (0.8, 1.68, 0.0), (0.14, 0.22, 0.16), 0.02)
        for dy in (-0.03, 0.03):
            h.rod(CHROME, (0.88, 1.68 + dy, -0.05), (0.88, 1.68 + dy, 0.05), 0.016, S(8))
    with part(h, 'measuring_head', NX, 1.0):
        h.bar(GREY, (0.3, deck, 0.0), (0.3, 1.5, 0.0), 0.06, 0.06, X)
        h.box(GREY, (0.3, 1.64, -0.08), (0.36, 0.3, 0.03), 0.01)  # side plate
        h.box(DARK, (0.3, 1.64, 0.1), (0.12, 0.12, 0.08), 0.01)  # encoder
        h.rod(DARK, (0.3, 1.64, 0.06), (0.3, 1.64, 0.14), 0.01, S(6))
        h.rod(STEEL, (0.42, 1.76, -0.06), (0.42, 1.76, 0.04), 0.03, S(10))  # pressure roller
        h.box(DARK, (0.52, 1.6, 0.1), (0.1, 0.06, 0.06), 0.01)  # line tension sensor on the head
    with piece(h, 'measuring_wheel', 'measuring_head', NX, 1.0, (0.3, 1.64, 0.0)):
        h.disc(SS, (0.3, 1.64, 0.0), Z, 0.08, -0.03, 0.03, S(20))
        h.ringbar(DARK, (0.3, 1.64, 0.0), Z, 0.08, 0.006, S(20), 4)
    with part(h, 'hydraulic_tank', NZ, 0.9):
        h.box(SLB, (0.6, deck + 0.38, -0.88), (0.7, 0.75, 0.42), 0.03)
        h.lathe(CHROME, (0.6, deck + 0.76, -0.88), Y, [(0.05, 0), (0.05, 0.05), (0.0, 0.06)], S(10))
        h.rod(GLASS, (0.96, deck + 0.2, -0.78), (0.96, deck + 0.55, -0.78), 0.015, S(8))
        for k in range(2):
            h.lathe(GREY, (0.3 + 0.15 * k, deck + 0.78, -0.7), Y, [(0.045, 0), (0.045, 0.18), (0.0, 0.2)], S(10))
    with part(h, 'hydraulic_pump', NY, 0.7):
        h.lathe(GREY, (5.85, 0.78, 0.0), X, [(0.12, 0), (0.12, 0.3), (0.08, 0.34)], S(14))  # PTO pump under the frame
        h.box(DARK, (6.2, 0.78, 0.0), (0.3, 0.2, 0.3), 0.02)
        h.hose([(5.85, 0.9, 0.08), (5.0, deck - 0.2, 0.3), (2.6, deck - 0.2, 0.9), (cx + 0.05, cy - 0.75, 1.1)], 0.018, ends=False)
        h.hose([(5.85, 0.9, -0.08), (4.0, deck - 0.2, -0.6), (0.7, deck - 0.2, -0.88)], 0.02, ends=False)
    h.anchor('wire_out', SL_OUT)
    h.anchor('drum', (cx, cy + rf + 0.2, 0))
    h.anchor('house', (4.8, 3.8, 0))
    h.extra = {'assembly': 'sl_unit', 'note': NOTE, 'wireOut': list(SL_OUT),
               'turn': {'drum': {'axis': [0, 0, 1], 'rate': 1.2}, 'wire': {'axis': [0, 0, 1], 'rate': 1.2}, 'measuring_wheel': {'axis': [0, 0, -1], 'rate': 1.2 * SL_R[1] / 0.08}},
               'shuttle': {'lw_carriage': {'axis': [0, 0, 1], 'amp': 0.45, 'period': 9.0}}, **h.extra}
    h.view = {'az': -2.4, 'el': 0.3, 'dist': 13.0, 'target': [3.6, 1.6, 0.0]}
    return finish(h)


# ---------------------------------------------------------------- slickline pressure control
SHEAVE_R, PULLEY_R = 0.2, 0.18
PULLEY = (2 * SHEAVE_R + PULLEY_R, -1.1)  # centre of the hay pulley in the plane of the wire (x, y)
LUB = [(0.85, 2.85), (2.85, 4.85), (4.85, 6.85)]  # the three lubricator sections (y from, to)
TOP_SHEAVE = (SHEAVE_R, 8.2)


def quick_union(h, y, r, mat=GREY, lugs=True):
    """Quick union between two sections: collar with an O-ring face and hammer lugs."""
    h.lathe(mat, (0, y - 0.07, 0), Y, [(r * 1.55, 0), (r * 1.55, 0.14)], S(20))
    h.ringbar(SEAL, (0, y, 0), Y, r * 1.56, 0.006, S(20), 4)
    if lugs and bp.SMALL:
        for k in range(3):
            a = k * 2 * PI / 3
            h.box(mat, (math.cos(a) * r * 1.75, y, math.sin(a) * r * 1.75), (0.05, 0.1, 0.05), 0.01)


def sl_pce(out):
    h = Hero('sl_pce', 'Slickline pressure control on the wellhead: wireline valve, lubricator, stuffing box', floor=None)
    r = 0.065
    with part(h, 'wellhead_adapter', Y, 0.0):
        h.lathe(GREY, (0, 0, 0), Y, [(0.15, 0), (0.15, 0.05), (0.09, 0.07), (0.08, 0.24), (0.1, 0.24), (0.1, 0.3)], S(20), caps='end')
        nuts(h, STEEL, (0, 0.05, 0), Y, 0.125, 8, 0.013, 0.016)
    with part(h, 'wireline_valve', Y, 0.4):
        h.box(RED, (0, 0.57, 0), (0.42, 0.42, 0.24), 0.03)  # body with the two ram cavities
        for s in (-1, 1):
            h.lathe(RED, (s * 0.21, 0.57, 0), (s, 0, 0), [(0.08, 0), (0.08, 0.12), (0.05, 0.14), (0.02, 0.3)], S(14))  # bonnets
            h.rod(CHROME, (s * 0.35, 0.57, 0), (s * 0.5, 0.57, 0), 0.012, S(6))
            h.handwheel(YEL, (s * 0.5, 0.57, 0), (s, 0, 0), 0.1, S(16), S(5))
        h.lathe(GREY, (0.0, 0.57, 0.12), Z, [(0.02, 0), (0.02, 0.1), (0.03, 0.12)], S(8))  # equalizing valve
        h.handwheel(DARK, (0.0, 0.57, 0.24), Z, 0.04, S(10), S(4))
        h.lathe(GREY, (0, 0.36, 0), Y, [(0.1, 0), (0.1, 0.0)], 4)
    for k, (y0, y1) in enumerate(LUB):
        with part(h, ('lubricator_lower', 'lubricator_middle', 'lubricator_upper')[k], Y, 0.8 + 0.5 * k):
            h.lathe(GREY, (0, y0, 0), Y, [(r + 0.006, 0.0), (r + 0.006, 0.0), (r, 0.08), (r, y1 - y0 - 0.08), (r + 0.006, y1 - y0)], S(18), caps=False)
            h.lathe(GREY, (0, y0, 0), Y, [(r - 0.012, y1 - y0), (r - 0.012, 0.0)], S(14), caps=False)  # bore
            quick_union(h, y0 + 0.02, r)
            h.ringbar(STEEL, (0, (y0 + y1) / 2, 0), Y, r + 0.004, 0.004, S(16), 3)  # band with the section's mark
    with part(h, 'bleed_valve', (0.7, 0.7, 0), 0.5):
        h.rod(GREY, (0, 1.15, r), (0, 1.15, r + 0.1), 0.015, S(8))
        h.lathe(GREY, (0, 1.15, r + 0.1), Z, [(0.03, 0), (0.03, 0.08)], S(10))
        h.rod(CHROME, (0, 1.15, r + 0.18), (0, 1.15, r + 0.26), 0.006, S(6))
        h.lathe(RED, (0, 1.15, r + 0.26), Z, [(0.025, 0), (0.025, 0.02)], S(8))
        h.gauge('sl_lubricator_gauge', (0, 1.3, r + 0.13), Z, 0.05, 0.08)
    with part(h, 'tool_catcher', Y, 2.3):
        h.lathe(GREY, (0, 6.85, 0), Y, [(r * 1.5, 0), (r * 1.5, 0.12), (0.075, 0.14), (0.075, 0.44), (r * 1.2, 0.5)], S(18))
        h.bar(RED, (0.08, 7.1, 0), (0.28, 7.2, 0), 0.025, 0.02, Z)  # release lever of the latch
        h.lathe(GREY, (0.075, 7.05, 0), X, [(0.03, 0), (0.03, 0.06)], S(8))
    with part(h, 'stuffing_box', Y, 2.7):
        h.lathe(GREY, (0, 7.35, 0), Y, [(r * 1.5, 0), (r * 1.5, 0.12), (0.055, 0.14), (0.055, 0.42), (0.07, 0.44), (0.07, 0.52), (0.03, 0.6)], S(18))
        h.lathe(BRASS, (0, 7.6, 0), Y, [(0.06, 0), (0.06, 0.08)], S(14))  # packing nut
        h.lathe(GREY, (0.055, 7.7, 0), X, [(0.015, 0), (0.015, 0.08), (0.025, 0.1)], S(8))  # grease / hydraulic packing port
        h.bar(GREY, (0.0, 7.93, 0.03), (SHEAVE_R, TOP_SHEAVE[1], 0.03), 0.03, 0.02, Z)  # sheave bracket
        h.bar(GREY, (0.0, 7.93, -0.03), (SHEAVE_R, TOP_SHEAVE[1], -0.03), 0.03, 0.02, Z)
    with part(h, 'top_sheave', Y, 3.0, (TOP_SHEAVE[0], TOP_SHEAVE[1], 0)):
        sheave(h, (TOP_SHEAVE[0], TOP_SHEAVE[1], 0), SHEAVE_R)
    px, py = PULLEY
    with part(h, 'hay_pulley', X, 0.6, (px, py, 0)):
        sheave(h, (px, py, 0), PULLEY_R)
    with piece(h, 'pulley_frame', 'hay_pulley', X, 0.6):
        for s in (-1, 1):
            h.bar(YEL, (px, py, s * 0.035), (px + PULLEY_R + 0.12, py, s * 0.035), 0.05, 0.015, Z)
        h.rod(STEEL, (px + PULLEY_R + 0.12, py, -0.05), (px + PULLEY_R + 0.12, py, 0.05), 0.015, S(8))
    with part(h, 'load_cell', X, 0.9):
        c = vec((px + PULLEY_R + 0.3, py, 0))
        h.lathe(GREY, tuple(c - vec(X) * 0.12), X, [(0.045, 0), (0.045, 0.24)], S(14))
        h.box(DARK, tuple(c + vec((0, 0.05, 0))), (0.08, 0.04, 0.05), 0.01)
        h.hose([tuple(c + vec((0.05, 0.05, 0))), tuple(c + vec((0.4, -0.2, 0.2))), tuple(c + vec((0.9, -0.55 - py * 0.0, 0.3)))], 0.008, ends=False)
    with part(h, 'anchor_chain', NX, 0.3):
        a, b = vec((px + PULLEY_R + 0.42, py, 0)), vec((0.12, -1.75, 0))
        n = S(9)
        for i in range(n):
            q = a + (b - a) * (i + 0.5) / n
            h.ringbar(STEEL, tuple(q), Z if i % 2 else unitv(b - a), 0.03, 0.007, 8, 3)
        h.lathe(YEL, (0, -1.75, 0), Y, [(0.13, 0), (0.13, 0.08)], S(16))  # clamp on the tree body
    with part(h, 'gin_pole', NX, 0.8):
        gx = -0.45
        h.bar(YEL, (0.0, 0.16, 0), (gx, 0.16, 0), 0.08, 0.06, Y)  # base bracket on the adapter clamp
        h.lathe(YEL, (0, 0.13, 0), Y, [(0.11, 0), (0.11, 0.06)], S(16))
        h.lathe(YEL, (gx, 0.0, 0), Y, [(0.07, 0), (0.07, 0.3), (0.06, 0.32), (0.06, 10.4), (0.05, 10.45)], S(14))
        h.rod(YEL, (gx, 10.35, 0), (gx + 0.35, 10.35, 0), 0.03, S(8))  # top arm with the block
        h.disc(STEEL, (gx + 0.35, 10.2, 0), Z, 0.09, -0.02, 0.02, S(14))
        h.rod(STEEL, (gx + 0.35, 10.11, 0), (gx + 0.35, 7.05, 0), 0.006, 5)  # line to the lifting clamp
        h.lathe(GREY, (gx, 1.2, 0.08), Z, [(0.1, 0), (0.1, 0.18)], S(14))  # hand winch
        h.handwheel(RED, (gx, 1.2, 0.3), Z, 0.08, S(12), S(4))
    with part(h, 'lifting_clamp', Y, 2.4):
        h.lathe(YEL, (0, 6.9, 0), Y, [(0.09, 0), (0.09, 0.12)], S(16))
        h.ringbar(YEL, (-0.1, 7.0, 0), Z, 0.03, 0.01, 8, 4)
    with part(h, 'toolstring', NY, 0.0):
        mini_toolstring(h, 6.6)
    with part(h, 'wire', Y, 0.0):
        tx, ty = TOP_SHEAVE
        h.ringbar(WIRE, (tx, ty, 0), Z, SHEAVE_R, 0.0028, S(16), 3, 0.0, PI, start=X)
        h.rod(WIRE, (2 * SHEAVE_R, py, 0), (2 * SHEAVE_R, ty, 0), 0.0028, 4)
        h.rod(WIRE, (0, ty, 0), (0, 6.6, 0), 0.0028, 4)
        h.ringbar(WIRE, (px, py, 0), Z, PULLEY_R, 0.0028, S(12), 3, PI, 1.5 * PI, start=X)
    h.anchor('wire_in', (px, py - PULLEY_R, 0))
    h.anchor('top', (0, 8.5, 0))
    h.anchor('valve', (0, 1.0, 0))
    h.extra = {'assembly': 'sl_pce', 'note': NOTE, 'wireIn': [px, round(py - PULLEY_R, 3), 0.0], 'height': 8.4,
               'turn': {'top_sheave': {'axis': [0, 0, -1], 'rate': 2.0}, 'hay_pulley': {'axis': [0, 0, 1], 'rate': 2.0 * SHEAVE_R / PULLEY_R}},
               'shuttle': {'toolstring': {'axis': [0, -1, 0], 'amp': 0.6, 'period': 10.0}}, **h.extra}
    h.view = {'az': 0.6, 'el': 0.15, 'dist': 12.0, 'target': [0.0, 4.0, 0.0]}
    return finish(h)


def sheave(h, c, R):
    """Wire sheave: grooved rim, web with holes, hub, pin and side cheeks of the block."""
    C = vec(c)
    h.lathe(STEEL, tuple(C - vec(Z) * 0.025), Z, [(R * 0.25, 0), (R, 0), (R + 0.02, 0.004), (R - 0.004, 0.025), (R + 0.02, 0.046), (R, 0.05), (R * 0.25, 0.05)], S(28))
    h.rod(CHROME, tuple(C - vec(Z) * 0.05), tuple(C + vec(Z) * 0.05), 0.02, S(8))
    for s in (-1, 1):
        h.disc(YEL, tuple(C + vec(Z) * s * 0.045), Z, R * 0.45, -0.008, 0.008, S(14))


def mini_toolstring(h, top):
    """The toolstring as it waits in the lubricator (seen in the section): rope socket, stem, jar, knuckle, tool."""
    y = top
    for L, r, mat in ((0.3, 0.02, STEEL), (1.6, 0.019, GREY), (0.9, 0.02, STEEL), (0.25, 0.02, GREY), (0.45, 0.024, STEEL)):
        h.lathe(mat, (0, y - L, 0), Y, [(r * 0.7, 0), (r, 0.03), (r, L - 0.06), (r * 0.7, L - 0.04), (r * 0.7, L)], S(12))
        y -= L


# ---------------------------------------------------------------- slickline toolstring (inspection)
TR = 0.019  # radius of the toolstring body (model); the tubing around it is a reference only


def body(h, mat, y0, y1, r, neck=True, pin=True, bore=0.0):
    """A tool body from y0 (top) down to y1: fishing neck profile at the top, threaded pin at the bottom; hollow when
    bore > 0 so the section shows the inside."""
    L = y0 - y1
    prof = []
    if neck:
        prof += [(r * 0.55, 0.0), (r * 0.72, 0.01), (r * 0.72, 0.06), (r * 0.6, 0.07), (r * 0.6, 0.1), (r, 0.13)]
    else:
        prof += [(r * 0.8, 0.0), (r, 0.02)]
    prof += [(r, L - (0.07 if pin else 0.0))]
    if pin:
        prof += [(r * 0.72, L - 0.06)] + [(r * (0.6 if i % 2 else 0.66), L - 0.055 + 0.055 * i / S(6)) for i in range(1, S(6) + 1)]
    pts = [(rr, -t) for rr, t in prof]
    if bore > 0:
        pts += [(bore, -L), (bore, 0.0)]
        h.lathe(mat, (0, y0, 0), Y, pts, S(20), caps=False, loop=True)
    else:
        h.lathe(mat, (0, y0, 0), Y, [(0.0, 0.0)] + pts + [(0.0, -L)], S(20))


def well_tube(h, y0, y1, r=0.038):
    """A length of production tubing around the tool: the reference the outer tools must pass through."""
    h.lathe(MILL, (0, y1, 0), Y, [(r + 0.006, 0.0), (r + 0.006, y0 - y1), (r, y0 - y1), (r, 0.0)], S(28), caps=False, loop=True)


def sl_tools(out):
    h = Hero('sl_tools', 'Slickline toolstring with three bottom tools, one at a time', floor=None)
    with part(h, 'well_tubing', X, 0.0):
        well_tube(h, 0.5, -4.2)
    with part(h, 'wire', Y, 0.4):
        h.rod(WIRE, (0, 0.5, 0), (0, -0.05, 0), 0.0025, 5)
    with part(h, 'rope_socket', Y, 0.3):
        body(h, STEEL, -0.1, -0.3, TR, neck=False, bore=0.004)
        h.lathe(CHROME, (0, -0.2, 0), Y, [(0.009, 0), (0.009, 0.05)], S(10))  # spring and disc that hold the knot
        for k in range(S(5)):
            h.ringbar(STEEL, (0, -0.19 + 0.012 * k, 0), Y, 0.007, 0.0015, 8, 3)
    with part(h, 'stem', Y, 0.15):
        body(h, GREY, -0.4, -1.0, TR, neck=False)
        body(h, GREY, -1.0, -1.7, TR)
    with part(h, 'jar_housing', NY, 0.1):
        y0, y1 = -1.7, -2.5
        h.lathe(STEEL, (0, y1, 0), Y, [(TR, 0.0), (TR, 0.8), (TR * 0.78, 0.8), (TR * 0.78, 0.0)], S(20), caps=False, loop=True)
        for s in (-1, 1):  # the long windows through which the sliding mandrel shows
            h.box(DARK, (s * (TR - 0.001), -2.1, 0), (0.004, 0.5, 0.012))
    with part(h, 'jar_mandrel', Y, 0.25):
        h.lathe(CHROME, (0, -2.35, 0), Y, [(0.0, 0.0), (TR * 0.7, 0.0), (TR * 0.7, 0.62), (TR * 0.9, 0.64), (TR * 0.9, 0.7), (0.0, 0.7)], S(16))
    with part(h, 'knuckle_joint', NY, 0.25):
        body(h, GREY, -2.6, -2.64, TR, neck=False, pin=False)
        h.lathe(CHROME, (0, -2.66, 0), Y, [(0.0, -0.025), (TR * 0.85, -0.015), (TR * 0.95, 0.0), (TR * 0.85, 0.015), (0.0, 0.025)], S(16))  # ball
        h.lathe(GREY, (0, -2.78, 0), Y, [(TR * 0.6, 0.0), (TR, 0.02), (TR, 0.1), (TR * 0.9, 0.12)], S(18))
    # three bottom tools in the same place; the view shows the one of the chosen run
    with part(h, 'gauge_cutter', NY, 0.45):
        h.lathe(STEEL, (0, -3.2, 0), Y, [(0.0, 0.0), (0.0305, 0.0), (0.0315, 0.02), (0.031, 0.05), (0.026, 0.07), (TR, 0.12), (TR, 0.3), (0.0, 0.3)], S(24))
        for k in range(S(6)):  # flutes that let the fluid pass
            a = k * 2 * PI / max(1, S(6))
            h.box(DARK, (math.cos(a) * 0.029, -3.17, math.sin(a) * 0.029), (0.008, 0.05, 0.008))
        h.ringbar(CARB, (0, -3.2, 0), Y, 0.031, 0.0025, S(24), 3)  # the cutting edge
    with part(h, 'pulling_tool', NY, 0.45):
        h.lathe(STEEL, (0, -3.32, 0), Y, [(TR * 0.9, 0.0), (TR * 1.15, 0.02), (TR * 1.15, 0.2), (TR, 0.22), (TR, 0.44), (0.0, 0.44)], S(20))
        h.lathe(DARK, (0, -3.32, 0), Y, [(TR * 0.55, 0.0), (TR * 0.55, 0.2)], S(14), caps=False)  # skirt bore
        for k in range(3):  # the dogs that latch under the fishing neck
            a = k * 2 * PI / 3
            h.box(CHROME, (math.cos(a) * TR * 0.72, -3.26, math.sin(a) * TR * 0.72), (0.008, 0.06, 0.014))
        h.rod(BRASS, (-TR, -2.95, 0), (TR, -2.95, 0), 0.0025, 5)  # shear pin
    with part(h, 'running_tool', NY, 0.45):
        body(h, STEEL, -2.78, -3.25, TR, neck=False, pin=False)
        h.rod(BRASS, (-TR, -3.0, 0), (TR, -3.0, 0), 0.0025, 5)
        h.lathe(GREY, (0, -3.4, 0), Y, [(0.0, 0.0), (TR * 0.5, 0.0), (TR * 0.5, 0.15)], S(12))  # core into the lock
    with part(h, 'lock_mandrel', NY, 0.75):
        y0 = -3.25
        h.lathe(GREY, (0, y0 - 0.55, 0), Y, [(TR * 0.8, 0.0), (TR * 1.05, 0.03), (TR * 1.05, 0.5), (TR * 0.75, 0.52), (TR * 0.75, 0.55)], S(20), caps=False, loop=False)
        for k in range(3):  # locking keys
            a = k * 2 * PI / 3 + 0.5
            h.box(CHROME, (math.cos(a) * TR * 1.1, y0 - 0.12, math.sin(a) * TR * 1.1), (0.006, 0.08, 0.012))
        h.lathe(SEAL, (0, y0 - 0.38, 0), Y, [(TR * 1.1, 0.0), (TR * 1.15, 0.06), (TR * 1.1, 0.12)], S(18))  # packing
        h.lathe(GREY, (0, y0 - 0.55, 0), Y, [(0.0, 0.0), (TR * 0.8, 0.0)], S(12))
    for name, of, y, d in (('neck_rope', 'fishing_necks', 0.0, 0.3), ('neck_stem', 'fishing_necks', -0.3, 0.15), ('neck_knuckle', 'fishing_necks', -2.5, -0.25),
                           ('neck_gauge', 'fishing_necks', -2.78, -0.45), ('neck_pulling', 'fishing_necks', -2.78, -0.45)):
        with (part(h, 'fishing_necks', Y, d) if name == 'neck_rope' else piece(h, name, of, Y, d)):
            h.lathe(BRASS, (0, y - 0.1, 0), Y, [(TR * 0.74, 0.0), (TR * 0.74, 0.04), (TR * 0.62, 0.06), (TR * 0.62, 0.1), (TR * 0.58, 0.1)], S(16))
    h.extra = {'assembly': 'sl_tools', 'note': TOOL_NOTE,
               'variants': {'gauge': ['gauge_cutter', 'neck_gauge'], 'pull': ['pulling_tool', 'neck_pulling'], 'run': ['running_tool', 'lock_mandrel']},
               'shuttle': {m: {'axis': [0, 1, 0], 'amp': 0.08, 'period': 3.0, 'profile': 'jar'} for m in ('wire', 'rope_socket', 'stem', 'jar_mandrel', 'fishing_necks', 'neck_stem')}, **h.extra}
    h.view = {'az': 0.3, 'el': 0.15, 'dist': 4.0, 'target': [0.0, -1.8, 0.0]}
    return finish(h)


# ================================================================ COILED TUBING
REEL = (3.2, 2.72, 0.0)  # centre of the reel on the trailer
REEL_R = (1.0, 1.42, 1.6, 0.95)  # core, outer wrap, flange, half width between the flanges
CT_R = 0.019  # radius of the coiled tubing (model)
LW_X, LW_Y = 1.35, REEL[1] + REEL_R[1] + 0.01  # level wind: where the tubing passes
CT_OUT = (1.15, LW_Y, 0.0)


def ct_unit(out):
    h = Hero('ct_unit', 'Coiled tubing unit: reel trailer with control cab and power pack, tractor', floor=0.0)
    deck, gdeck = 1.32, 1.62
    cx, cy, _ = REEL
    rc, rw, rf, hw = REEL_R
    with part(h, 'trailer', NY, 0.5):
        for s in (-1, 1):
            h.ibeam(DARK, (0.1, 1.17, s * 1.2), (8.5, 1.17, s * 1.2), 0.3, 0.14)
            h.ibeam(DARK, (8.5, 1.17, s * 0.5), (12.6, 1.47, s * 0.5), 0.3, 0.14)
            h.bar(DARK, (8.5, 1.17, s * 1.2), (8.9, 1.47, s * 0.5), 0.2, 0.2)
        for x in (0.15, 5.6, 6.6, 7.6, 8.5):
            h.bar(DARK, (x, 1.17, -1.2), (x, 1.17, 1.2), 0.12, 0.22)
        for x in (9.6, 10.8, 12.0):
            h.bar(DARK, (x, 1.47, -0.5), (x, 1.47, 0.5), 0.12, 0.22)
        h.box(PLATE, (7.05, deck - 0.01, 0), (2.9, 0.04, 2.5))
        h.box(PLATE, (10.6, gdeck - 0.01, 0), (4.0, 0.04, 2.5))
        for x in (1.2, 2.45, 3.7):
            axle(h, x, 0.5, 1.0, dual=True)
        for s in (-1, 1):  # landing legs: the outer tubes and their crank
            h.bar(GREY, (10.9, 0.95, s * 0.55), (10.9, 1.45, s * 0.55), 0.12, 0.12)
            h.box(RED, (0.06, 0.9, s * 1.0), (0.02, 0.12, 0.3))
        h.rod(GREY, (10.9, 1.2, -0.55), (10.9, 1.2, 0.55), 0.025, S(6))
        h.box(GREY, (10.9, 1.2, 0.68), (0.06, 0.2, 0.04))
        h.box(DARK, (0.08, 0.85, 0), (0.12, 0.18, 2.4), 0.02)
        handrail(h, [(5.6, deck, 1.2), (8.4, deck, 1.2)], 1.0, YEL, 1.0)
        for k in range(4):  # steps up to the cab
            h.box(PLATE, (8.55 + 0.02 * k, 0.5 + 0.3 * k, 1.3), (0.4, 0.03, 0.3))
    with piece(h, 'landing_feet', 'trailer', NY, 0.5, (10.9, 0.66, 0)):  # inner tubes and feet, raised; lowered by the runtime when the tractor is away
        for s in (-1, 1):
            h.bar(GREY, (10.9, 0.68, s * 0.55), (10.9, 1.05, s * 0.55), 0.09, 0.09)
            h.box(GREY, (10.9, 0.66, s * 0.55), (0.3, 0.04, 0.3))
    with part(h, 'tractor', X, 1.2):
        rails(h, 11.0, 17.4, 0.86, 0.45)
        for x in (12.2, 13.5):
            axle(h, x, 0.5, 0.92, dual=True)
        axle(h, 16.6, 0.5, 1.0)
        h.box(DARK, (12.85, 1.18, 0), (1.2, 0.12, 1.4), 0.03)  # fifth wheel
        cab(h, 15.2, 17.65, 1.05, 2.2, 1.22, CTR)
        tank_cyl(h, (14.5, 0.78, 1.0), X, 0.3, 1.2, GREY)
        tank_cyl(h, (14.5, 0.78, -1.0), X, 0.3, 1.2, GREY)
        for s in (-1, 1):
            h.rod(CHROME, (15.05, 1.2, s * 1.05), (15.05, 4.1, s * 1.05), 0.065, S(10))
    with part(h, 'reel_stands', NY, 0.6):
        for s in (-1, 1):
            z = s * (hw + 0.2)
            h.cast(CTR, [(cx - 1.35, deck), (cx + 1.35, deck), (cx + 0.22, cy + 0.18), (cx - 0.22, cy + 0.18)], z - 0.03, z + 0.03, 'z', r=0.03, seg=2)
            h.lathe(STEEL, (cx, cy, z + s * 0.03), (0, 0, s), [(0.16, 0), (0.16, 0.14)], S(16))  # bearing
            nuts(h, STEEL, (cx, cy, z + s * 0.17), (0, 0, s), 0.12, 4, 0.016, 0.02, PI / 4)
    with part(h, 'reel', Y, 1.6, (cx, cy, 0)):
        h.rod(STEEL, (cx, cy, -(hw + 0.45)), (cx, cy, hw + 0.45), 0.09, S(14))
        h.disc(GREY, (cx, cy, 0), Z, rc, -hw, hw, S(36))
        for s in (-1, 1):
            h.disc(CTR, (cx, cy, s * (hw + 0.02)), Z, rf, -0.02, 0.02, S(48))
            for k in range(8):
                a = k * PI / 4 + 0.2
                d = vec((math.cos(a), math.sin(a), 0))
                h.bar(CTR, tuple(vec((cx, cy, s * (hw + 0.07))) + d * 0.15), tuple(vec((cx, cy, s * (hw + 0.07))) + d * (rf - 0.05)), 0.05, 0.07, Z)
        h.tube(STEEL, [(cx, cy, -(hw - 0.05)), (cx, cy - rc + 0.05, -(hw - 0.05))], 0.03, S(8))  # inner plumbing to the core
    with part(h, 'coiled_tubing', Y, 1.6, (cx, cy, 0)):
        n = S(40)
        prof = [(rc, -hw + 0.01)]
        for i in range(n + 1):
            z = -hw + 0.02 + (2 * hw - 0.04) * i / n
            prof.append((rw - CT_R * 0.6 * (1 - math.cos(2 * PI * i / 2)) if i % 2 else rw, z))
        prof.append((rc, hw - 0.01))
        h.lathe(OILED, (cx, cy, 0), Z, prof, S(56))
    with piece(h, 'ct_span', 'coiled_tubing', Y, 1.6):
        h.rod(OILED, (cx, cy + rw - CT_R, 0), CT_OUT, CT_R, S(10))
    with part(h, 'reel_drive', Z, 1.0):
        h.cast(CTR, [(cx - 0.3, cy - 0.5), (cx + 0.3, cy - 0.5), (cx + 0.55, deck + 0.35), (cx + 0.05, deck + 0.35)], hw + 0.22, hw + 0.36, 'z', r=0.05, seg=2)  # chain case
        h.lathe(GREY, (cx + 0.3, deck + 0.42, hw + 0.36), Z, [(0.14, 0), (0.14, 0.26), (0.1, 0.3), (0.06, 0.36)], S(16))  # hydraulic motor
        h.hose([(cx + 0.3, deck + 0.5, hw + 0.72), (cx + 1.6, deck + 0.3, hw + 0.6), (6.1, deck + 0.4, 0.9)], 0.02)
    with piece(h, 'drive_sprocket', 'reel_drive', Z, 1.0, (cx, cy, 0)):
        h.disc(STEEL, (cx, cy, hw + 0.29), Z, 0.42, -0.015, 0.015, S(32))
        for k in range(S(24)):
            a = k * 2 * PI / max(1, S(24))
            h.box(STEEL, (cx + math.cos(a) * 0.44, cy + math.sin(a) * 0.44, hw + 0.29), (0.03, 0.03, 0.03))
    with part(h, 'reel_brake', Z, 0.6):
        for s in (-1, 1):
            h.box(RED, (cx + 1.25, cy - 0.85, hw + 0.02 + s * 0.06), (0.22, 0.16, 0.05), 0.01)
        h.rod(GREY, (cx + 1.25, cy - 0.95, hw + 0.1), (cx + 1.3, deck + 0.05, hw + 0.2), 0.03, S(8))
    with part(h, 'reel_swivel', NZ, 0.9):
        z0 = -(hw + 0.45)
        h.lathe(STEEL, (cx, cy, z0), NZ, [(0.11, 0), (0.11, 0.12), (0.08, 0.14), (0.08, 0.24)], S(16))
        nuts(h, STEEL, (cx, cy, z0 - 0.12), NZ, 0.095, 6, 0.012, 0.015)
        bp.pipe(h, STEEL, [(cx, cy, z0 - 0.24), (cx, cy, z0 - 0.32), (cx, deck + 0.35, z0 - 0.32), (cx, deck + 0.35, z0 - 0.5)], 0.045, bend=0.12)
        h.lathe(GREY, (cx, cy - 0.7, z0 - 0.32), Y, [(0.07, -0.1), (0.07, 0.1)], S(12))  # plug valve on the inlet
        h.bar(RED, (cx, cy - 0.7, z0 - 0.32), (cx + 0.3, cy - 0.7, z0 - 0.32), 0.03, 0.02)
        h.gauge('ct_reel_pressure', (cx + 0.08, cy - 0.35, z0 - 0.32), X, 0.05, 0.08)
        h.lathe(GREY, (cx, deck + 0.35, z0 - 0.5), NZ, [(0.07, 0), (0.07, 0.1), (0.05, 0.12)], S(12))  # hammer union
    with part(h, 'level_wind', NX, 0.8):
        for s in (-1, 1):
            h.bar(CTR, (LW_X, deck, s * (hw + 0.3)), (LW_X, LW_Y + 0.55, s * (hw + 0.3)), 0.12, 0.1, X)
        h.bar(CTR, (LW_X, LW_Y + 0.55, -(hw + 0.3)), (LW_X, LW_Y + 0.55, hw + 0.3), 0.1, 0.12)
        h.rod(CHROME, (LW_X, LW_Y + 0.3, -(hw + 0.25)), (LW_X, LW_Y + 0.3, hw + 0.25), 0.045, S(12))  # diamond screw
        for k in range(S(18)):
            z = -hw + 2 * hw * k / max(1, S(18) - 1)
            h.ringbar(STEEL, (LW_X, LW_Y + 0.3, z), Z, 0.045, 0.007, 8, 3)
        h.rod(STEEL, (LW_X - 0.18, LW_Y + 0.3, -(hw + 0.25)), (LW_X - 0.18, LW_Y + 0.3, hw + 0.25), 0.03, S(8))
    with piece(h, 'lw_carriage', 'level_wind', NX, -0.8, (LW_X, LW_Y, 0)):
        h.box(CTR, (LW_X - 0.08, LW_Y + 0.22, 0), (0.36, 0.26, 0.3), 0.03)
        for dy in (-1, 1):
            h.rod(CHROME, (LW_X, LW_Y + dy * (CT_R + 0.035), -0.12), (LW_X, LW_Y + dy * (CT_R + 0.035), 0.12), 0.035, S(10))
        h.box(GREY, (LW_X + 0.15, LW_Y - 0.12, 0), (0.12, 0.14, 0.2), 0.02)  # inhibitor spray box
    with part(h, 'depth_counter', NX, 1.2, (LW_X - 0.25, LW_Y, 0)):
        h.box(DARK, (LW_X - 0.3, LW_Y + 0.08, 0.1), (0.2, 0.16, 0.14), 0.01)  # encoder and mechanical counter
        h.disc(SS, (LW_X - 0.25, LW_Y + CT_R + 0.06, 0), Z, 0.06, -0.02, 0.02, S(16))
        h.disc(SS, (LW_X - 0.25, LW_Y - CT_R - 0.06, 0), Z, 0.06, -0.02, 0.02, S(16))
    with part(h, 'power_pack', Y, 1.4):
        x0, x1, zw, top = 6.2, 8.35, 1.1, deck + 1.8
        h.box(CTR, ((x0 + x1) / 2, top, 0), (x1 - x0 + 0.1, 0.06, 2 * zw + 0.1), 0.02)
        for s in (-1, 1):
            h.box(CTR, ((x0 + x1) / 2, (deck + top) / 2, s * zw), (x1 - x0, top - deck, 0.04))
            for k in range(S(7)):  # louvres
                h.box(DARK, ((x0 + x1) / 2, deck + 0.35 + 0.16 * k, s * (zw + 0.025)), (x1 - x0 - 0.5, 0.05, 0.03))
        h.box(CTR, (x0, (deck + top) / 2, 0), (0.04, top - deck, 2 * zw))
        h.box(DARK, (x1, (deck + top) / 2, 0), (0.05, top - deck - 0.1, 2 * zw - 0.1))  # radiator grille
        h.rod(DARK, (x1 - 0.4, top, 0.6), (x1 - 0.4, top + 1.2, 0.6), 0.07, S(10))
        h.lathe(GREY, (x1 - 0.4, top + 1.2, 0.6), Y, [(0.09, 0), (0.09, 0.02), (0.0, 0.05)], S(10))
    with part(h, 'engine_pumps', Y, 0.7):
        h.box(GREY, (7.2, deck + 0.55, 0), (1.3, 0.8, 0.8), 0.04)  # engine block
        h.box(DARK, (7.2, deck + 1.05, 0), (1.2, 0.2, 0.6), 0.03)
        h.lathe(DARK, (6.5, deck + 0.55, 0), NX, [(0.35, 0), (0.35, 0.12)], S(18))  # flywheel housing
        for k, z in enumerate((-0.32, 0.0, 0.32)):  # hydraulic pumps on the drive
            h.lathe(GREY, (6.4, deck + 0.5 + 0.1 * (k % 2), z), NX, [(0.1, 0), (0.1, 0.18), (0.07, 0.22)], S(12))
    with part(h, 'hydraulic_tank', NZ, 0.6):
        h.box(CTR, (5.85, deck + 0.55, 0), (0.45, 1.1, 2.1), 0.03)
        h.lathe(CHROME, (5.85, deck + 1.1, 0.6), Y, [(0.05, 0), (0.05, 0.05), (0.0, 0.06)], S(10))
        h.rod(GLASS, (5.61, deck + 0.3, -0.7), (5.61, deck + 0.8, -0.7), 0.015, S(8))
    with part(h, 'control_cab', Y, 1.5):
        x0, x1, y0, y1 = 8.8, 11.3, gdeck, gdeck + 2.35
        h.box(WHITE, ((x0 + x1) / 2, y1, 0), (x1 - x0 + 0.1, 0.08, 2.5), 0.02)
        h.box(WHITE, (x1, (y0 + y1) / 2, 0), (0.06, y1 - y0, 2.44))
        h.box(WHITE, (x0, y0 + 0.5, 0), (0.06, 1.0, 2.44))
        h.box(WHITE, (x0, y1 - 0.18, 0), (0.06, 0.36, 2.44))
        window_wall(h, (x0 - 0.01, y0 + 1.4, 0), 2.2, 0.9, NX)
        for s in (-1, 1):
            z = s * 1.22
            h.box(WHITE, ((x0 + x1) / 2, y0 + 0.5, z), (x1 - x0, 1.0, 0.06))
            h.box(WHITE, ((x0 + x1) / 2, y1 - 0.2, z), (x1 - x0, 0.4, 0.06))
            h.box(WHITE, (x1 - 0.3, y0 + 1.4, z), (0.6, 0.9, 0.06))
            window_wall(h, (x0 + 0.85, y0 + 1.4, z + s * 0.01), 1.6, 0.9, (0, 0, s))
        h.box(GREY, (x0 + 1.5, y1 + 0.18, 0), (0.9, 0.28, 0.7), 0.03)
        handrail(h, [(x0 - 0.1, y0, 1.35), (x1, y0, 1.35)], 1.0, YEL, 1.0)
    with part(h, 'console', Y, 0.8):
        console(h, (9.15, gdeck, 0.0), X, 1.8, ('weight', 'circulating', 'wellhead', 'reel'), True, 6, 'ct')
    with part(h, 'accumulators', NZ, 0.8):
        h.box(GREY, (12.0, gdeck + 0.05, -0.75), (1.1, 0.1, 0.6))
        for k in range(4):
            x = 11.6 + 0.26 * k
            h.lathe(RED, (x, gdeck + 0.1, -0.75), Y, [(0.0, 0), (0.1, 0.02), (0.11, 0.12), (0.11, 0.85), (0.08, 0.95), (0.03, 1.0)], S(14))
        h.box(GREY, (12.0, gdeck + 1.2, -0.75), (1.0, 0.06, 0.08))
        h.gauge('ct_accumulator', (12.5, gdeck + 1.3, -0.45), Z, 0.05, 0.05)
    with part(h, 'hose_reels', Z, 0.8):
        for k, z in enumerate((0.35, 0.95)):
            c = (12.0, gdeck + 0.6, z)
            h.disc(YEL, c, Z, 0.5, -0.24, -0.22, S(24))
            h.disc(YEL, c, Z, 0.5, 0.22, 0.24, S(24))
            h.lathe(RUB, c, Z, [(0.18, -0.22), (0.38, -0.22), (0.38, 0.22), (0.18, 0.22)], S(24))
            for s in (-1, 1):
                h.bar(GREY, (12.0, gdeck, z + s * 0.26), (12.0, gdeck + 0.62, z + s * 0.26), 0.08, 0.04, X)
    h.anchor('ct_out', CT_OUT)
    h.anchor('fluid_in', (cx, deck + 0.35, -(hw + 0.45) - 0.62))
    h.anchor('reel', (cx, cy + rf + 0.3, 0))
    h.anchor('cab', (10.0, 4.3, 0))
    h.extra = {'assembly': 'ct_unit', 'note': NOTE, 'ctOut': list(CT_OUT), 'fluidIn': [cx, round(deck + 0.35, 3), round(-(hw + 0.45) - 0.62, 3)],
               'turn': {'reel': {'axis': [0, 0, 1], 'rate': 0.18}, 'coiled_tubing': {'axis': [0, 0, 1], 'rate': 0.18}, 'drive_sprocket': {'axis': [0, 0, 1], 'rate': 0.18}},
               'shuttle': {'lw_carriage': {'axis': [0, 0, 1], 'amp': hw - 0.1, 'period': 14.0}, 'depth_counter': {'axis': [0, 0, 1], 'amp': hw - 0.1, 'period': 14.0}}, **h.extra}
    h.view = {'az': -2.3, 'el': 0.25, 'dist': 20.0, 'target': [7.0, 2.0, 0.0]}
    return finish(h)


# ---------------------------------------------------------------- injector head and gooseneck
GN_R = 1.8  # radius of the gooseneck arch
INJ_TOP = 2.8
CH = {'c': 0.25, 'R': 0.2, 'y0': 0.65, 'y1': 2.35, 'n': 54}  # chain loops: centre offset, sprocket radius, shafts, blocks
GN_EXIT = 0.5  # the arch ends this far (rad) past its top, towards the reel


def chain_loop(h, s):
    """Gripper blocks of one chain (s = -1: chain A on -x, +1: chain B on +x) in four nodes: inner run (moves down
    into the well), bottom arc, outer run, top arc. Returns (names, pitch)."""
    c, R, y0, y1, n = CH['c'] * s, CH['R'], CH['y0'], CH['y1'], CH['n']
    L = y1 - y0
    per = 2 * L + 2 * PI * R
    p = per / n
    groups = {'in': [], 'bot': [], 'out': [], 'top': []}
    for i in range(n):
        u = i * p
        if u < L:
            pos, nrm, g = (c - s * R, y1 - u), (-s, 0), 'in'
        elif u < L + PI * R:
            a = (u - L) / R  # 0..pi around the bottom sprocket from the inner side
            ang = -a if s < 0 else PI + a
            pos, nrm, g = (c + R * math.cos(ang), y0 + R * math.sin(ang)), (math.cos(ang), math.sin(ang)), 'bot'
        elif u < 2 * L + PI * R:
            pos, nrm, g = (c + s * R, y0 + (u - L - PI * R)), (s, 0), 'out'
        else:
            a = (u - 2 * L - PI * R) / R
            ang = PI - a if s < 0 else a
            pos, nrm, g = (c + R * math.cos(ang), y1 + R * math.sin(ang)), (math.cos(ang), math.sin(ang)), 'top'
        groups[g].append((pos, nrm))
    tag = 'a' if s < 0 else 'b'
    names = {'in': 'chains' if s < 0 else 'chain_b_in', 'bot': f'chain_{tag}_bot', 'out': f'chain_{tag}_out', 'top': f'chain_{tag}_top'}
    for g, blocks in groups.items():
        pivot = (c, y0, 0) if g == 'bot' else (c, y1, 0) if g == 'top' else (c - s * R if g == 'in' else c + s * R, (y0 + y1) / 2, 0)
        ctx = part(h, names[g], (s, 0, 0), 0.6, pivot) if names[g] == 'chains' else piece(h, names[g], 'chains', (s, 0, 0), 0.6, pivot)
        with ctx:
            for (x, y), (nx, ny) in blocks:
                N = vec((nx, ny, 0))
                with h.at((x, y, 0), tuple(N), Z):
                    h.box(GREY, (0.0, 0.0, 0.0), (0.05, 0.2, p * 0.86), 0.006)
                    h.box(DARK, (0.027, 0.0, 0.0), (0.006, 0.05, p * 0.8))  # groove of the gripping face
                    if bp.SMALL:
                        h.rod(STEEL, (-0.03, -0.12, 0.0), (-0.03, 0.12, 0.0), 0.011, 6)
    return names, p


def ct_injector(out):
    h = Hero('ct_injector', 'Coiled tubing injector head with gooseneck and support legs', floor=None)
    c, R, y0, y1 = CH['c'], CH['R'], CH['y0'], CH['y1']
    with part(h, 'base_frame', NY, 0.6):
        for s in (-1, 1):
            h.bar(YEL, (-0.9, 0.08, s * 0.8), (0.9, 0.08, s * 0.8), 0.1, 0.16)
            h.bar(YEL, (s * 0.9, 0.08, -0.8), (s * 0.9, 0.08, 0.8), 0.1, 0.16)
        h.bar(YEL, (-0.9, 0.08, 0), (0.9, 0.08, 0), 0.08, 0.14)
        h.lathe(GREY, (0, -0.02, 0), Y, [(0.17, 0), (0.17, 0.05), (0.09, 0.07), (0.09, 0.2)], S(18))  # connection to the stripper
        for sx in (-1, 1):
            for sz in (-1, 1):
                h.ringbar(YEL, (sx * 0.9, 0.22, sz * 0.8), (sz, 0, 0), 0.05, 0.015, 10, 4)
    with part(h, 'support_legs', NY, 0.6):
        for sx in (-1, 1):
            for sz in (-1, 1):
                h.lathe(YEL, (sx * 0.85, -LEG_SLEEVE, sz * 0.75), Y, [(0.07, 0), (0.07, LEG_SLEEVE)], S(12))
                h.rod(YEL, (sx * 0.85, -0.2, sz * 0.75), (sx * 0.9, 0.0, sz * 0.8), 0.04, S(8))
                h.rod(STEEL, (sx * 0.85 + 0.07, -LEG_SLEEVE + 0.2, sz * 0.75), (sx * 0.85 + 0.12, -LEG_SLEEVE + 0.2, sz * 0.75), 0.02, S(6))  # pin
    with piece(h, 'leg_inner', 'support_legs', NY, 0.6, (0.0, -LEG_SLEEVE, 0.0)):
        for sx in (-1, 1):
            for sz in (-1, 1):
                h.lathe(GALV, (sx * 0.85, -LEG_SLEEVE - LEG_INNER, sz * 0.75), Y, [(0.052, 0), (0.052, LEG_INNER + 0.2)], S(10))
                h.box(YEL, (sx * 0.85, -LEG_SLEEVE - LEG_INNER, sz * 0.75), (0.3, 0.03, 0.3))
    with part(h, 'load_cells', NY, 0.3):
        for s in (-1, 1):
            h.lathe(SS, (s * 0.55, 0.16, 0), Y, [(0.07, 0), (0.07, 0.1)], S(14))
            h.box(DARK, (s * 0.55 + 0.08, 0.21, 0), (0.04, 0.04, 0.04))
        h.hose([(0.63, 0.22, 0.0), (0.9, 0.0, 0.3), (1.3, -1.0, 0.6)], 0.008, ends=False)
    with part(h, 'side_frames', Z, 0.8):
        side_plate(h, 0.34)
    with piece(h, 'side_frame_b', 'side_frames', NZ, 0.8):
        side_plate(h, -0.34)
        h.box(YEL, (0, INJ_TOP, 0), (1.55, 0.06, 0.74), 0.01)  # top plate
        h.box(YEL, (0, 0.26, 0), (1.55, 0.06, 0.74), 0.01)
        h.lathe(GREY, (0, INJ_TOP, 0), Y, [(0.06, 0), (0.06, 0.12), (0.03, 0.14)], S(12))  # tubing guide
    for s in (-1, 1):
        tag = 'a' if s < 0 else 'b'
        for k, yy in enumerate((y1, y0)):
            name = 'sprockets' if (s < 0 and k == 0) else f'sprocket_{tag}_{("top", "bot")[k]}'
            ctx = part(h, name, (s, 0, 0), 0.6, (s * c, yy, 0)) if name == 'sprockets' else piece(h, name, 'sprockets', (s, 0, 0), 0.6, (s * c, yy, 0))
            with ctx:
                h.disc(STEEL, (s * c, yy, 0), Z, R - 0.035, -0.09, 0.09, S(20))
                for j in range(S(10)):
                    a = j * 2 * PI / max(1, S(10))
                    h.box(STEEL, (s * c + math.cos(a) * (R - 0.03), yy + math.sin(a) * (R - 0.03), 0), (0.03, 0.03, 0.16))
                h.rod(CHROME, (s * c, yy, -0.4), (s * c, yy, 0.4), 0.045, S(10))
    names = {}
    for s in (-1, 1):
        nm, pitch = chain_loop(h, s)
        names[s] = nm
    with part(h, 'traction_system', (1, 0, 0), 0.0):
        for s in (-1, 1):
            h.box(GREY, (s * (c - R + 0.065), (y0 + y1) / 2, 0), (0.03, y1 - y0 - 0.2, 0.16), 0.005)  # skate behind the inner run
            h.box(YEL, (s * c, (y0 + y1) / 2, 0), (0.05, y1 - y0 - 0.5, 0.12))  # spine between the sprockets
            for yy in (1.05, 1.5, 1.95):
                h.lathe(GREY, (s * c, yy, 0), (-s, 0, 0), [(0.035, 0), (0.035, 0.11), (0.02, 0.12)], S(10))
                h.rod(CHROME, (s * (c - 0.1), yy, 0), (s * (c - R + 0.075), yy, 0), 0.014, S(6))  # piston rod on the skate
    with part(h, 'drive_motors', Z, 1.1):
        for s in (-1, 1):
            h.lathe(GREY, (s * c, y1, 0.36), Z, [(0.16, 0), (0.16, 0.16), (0.12, 0.18)], S(18))  # planetary gearbox
            h.lathe(BLUE, (s * c, y1, 0.54), Z, [(0.1, 0), (0.1, 0.24), (0.07, 0.27), (0.04, 0.3)], S(14))  # hydraulic motor
            nuts(h, STEEL, (s * c, y1, 0.53), Z, 0.13, 8, 0.01, 0.012)
            h.lathe(RED, (s * c, y1 - 0.24, 0.36), Z, [(0.05, 0), (0.05, 0.1)], S(10))  # brake
    with part(h, 'hydraulic_hoses', Z, 1.1):
        for s in (-1, 1):
            for dz in (-0.03, 0.03):
                h.hose([(s * c + 0.06, y1 - 0.05, 0.84 + dz), (s * 0.3 + 0.6, 1.6, 0.9 + dz), (1.2, 0.0, 0.7 + dz), (1.6, -1.2, 0.5 + dz)], 0.016, ends=False)
    with part(h, 'depth_encoder', NZ, 0.8):
        h.box(DARK, (c, y0, -0.46), (0.12, 0.12, 0.1), 0.01)
        h.rod(DARK, (c, y0 - 0.05, -0.5), (c + 0.4, -0.2, -0.5), 0.008, 5)
    yt = INJ_TOP + 0.12
    with part(h, 'gooseneck', Y, 1.0):
        for s in (-1, 1):
            h.ringbar(GREY, (GN_R, yt, s * 0.09), Z, GN_R - 0.07, 0.025, S(40), 4, PI / 2 - GN_EXIT, PI, start=X)
            h.ringbar(GREY, (GN_R, yt, s * 0.09), Z, GN_R - 0.2, 0.02, S(40), 4, PI / 2 - GN_EXIT + 0.05, PI - 0.05, start=X)
            for k in range(S(12)):
                a = PI / 2 - GN_EXIT + 0.05 + (GN_EXIT + PI / 2 - 0.1) * k / max(1, S(12) - 1)
                h.rod(GREY, (GN_R + math.cos(a) * (GN_R - 0.07), yt + math.sin(a) * (GN_R - 0.07), s * 0.09), (GN_R + math.cos(a) * (GN_R - 0.2), yt + math.sin(a) * (GN_R - 0.2), s * 0.09), 0.012, 5)
        for k in range(S(16)):  # rollers under the tubing
            a = PI / 2 - GN_EXIT + 0.04 + (GN_EXIT + PI / 2 - 0.08) * k / max(1, S(16) - 1)
            p = vec((GN_R + math.cos(a) * (GN_R - CT_R - 0.03), yt + math.sin(a) * (GN_R - CT_R - 0.03), 0))
            h.rod(STEEL, tuple(p - vec(Z) * 0.08), tuple(p + vec(Z) * 0.08), 0.03, S(8))
        for s in (-1, 1):  # brace from the arch down to the top plate
            h.bar(GREY, (0.5, INJ_TOP + 0.03, s * 0.2), (GN_R - 0.6, yt + GN_R * 0.7, s * 0.09), 0.05, 0.05)
            h.bar(GREY, (-0.1, INJ_TOP + 0.03, s * 0.2), (0.02, yt + 0.3, s * 0.09), 0.05, 0.05)
    with part(h, 'coiled_tubing', Y, 0.0):
        h.ringbar(OILED, (GN_R, yt, 0), Z, GN_R, CT_R, S(48), S(10), PI / 2 - GN_EXIT, PI, start=X)
        h.rod(OILED, (0, yt, 0), (0, -0.6, 0), CT_R, S(10))
    a = PI / 2 - GN_EXIT
    exit_pt = [round(GN_R + GN_R * math.cos(a), 3), round(yt + GN_R * math.sin(a), 3), 0.0]
    exit_dir = [round(math.sin(a), 4), round(-math.cos(a), 4), 0.0]
    h.anchor('ct_in', tuple(exit_pt))
    h.anchor('top', (GN_R, yt + GN_R + 0.2, 0))
    h.anchor('chains', (0, 1.5, 0.5))
    v, R0 = 0.12, CH['R']
    conv = {}
    for s in (-1, 1):
        nm = names[s]
        conv[nm['in']] = {'axis': [0, -1, 0], 'speed': v, 'pitch': round(pitch, 5)}
        conv[nm['out']] = {'axis': [0, 1, 0], 'speed': v, 'pitch': round(pitch, 5)}
    turn = {}
    for s in (-1, 1):
        nm, tag = names[s], 'a' if s < 0 else 'b'
        ax = [0, 0, -1] if s < 0 else [0, 0, 1]
        for g in ('top', 'bot'):
            turn[nm[g]] = {'axis': ax, 'rate': round(v / R0, 4), 'wrap': round(pitch / R0, 5)}
        for g in ('top', 'bot'):
            turn['sprockets' if (s < 0 and g == 'top') else f'sprocket_{tag}_{g}'] = {'axis': ax, 'rate': round(v / R0, 4)}
    h.extra = {'assembly': 'ct_injector', 'note': NOTE, 'ctIn': exit_pt, 'ctDir': exit_dir, 'legs': [LEG_SLEEVE, LEG_INNER],
               'conveyor': conv, 'turn': turn, 'reverse': 8.0, **h.extra}
    h.view = {'az': 0.7, 'el': 0.2, 'dist': 9.0, 'target': [0.6, 2.0, 0.0]}
    return finish(h)


def side_plate(h, z):
    """One side frame of the injector: plate with lightening holes shown as dark recesses, stiffeners and lifting eyes."""
    h.box(YEL, (0, 1.53, z), (1.55, 2.55, 0.03), 0.01)
    s = 1 if z > 0 else -1
    for x, y in ((-0.45, 1.05), (0.45, 1.05), (-0.45, 2.0), (0.45, 2.0)):
        h.disc(DARK, (x, y, z + s * 0.016), Z, 0.14, 0.0, 0.004 * s, S(14))
    for x in (-0.75, 0.75):
        h.bar(YEL, (x, 0.26, z + s * 0.03), (x, INJ_TOP, z + s * 0.03), 0.06, 0.06)
    h.ringbar(YEL, (0.0, INJ_TOP + 0.1, z), Z, 0.06, 0.018, 10, 4)


# ---------------------------------------------------------------- CT pressure control
RAMS = [('pipe_rams', 1.1), ('slip_rams', 1.37), ('shear_rams', 1.63), ('blind_rams', 1.9)]  # bottom to top: one common order


def ram_block(h, kind, y, s):
    """The ram of one side inside the body, retracted (the bore is open): its face towards the axis shows its kind."""
    x0, x1 = s * 0.065, s * 0.2
    h.box(STEEL, ((x0 + x1) / 2, y, 0), (abs(x1 - x0), 0.13, 0.2), 0.006)
    fx = x0 - s * 0.006
    if kind == 'pipe_rams':
        h.box(SEAL, (fx, y, 0), (0.012, 0.11, 0.18))
        h.disc(DARK, (fx - s * 0.004, y, 0), (s, 0, 0), CT_R + 0.004, 0.0, 0.004, S(12))  # the half-bore that seals round the tubing
    elif kind == 'slip_rams':
        for k in range(S(5)):
            h.box(DARK, (fx, y - 0.04 + 0.02 * k, 0), (0.014, 0.008, 0.06))  # teeth of the slip inserts
    elif kind == 'shear_rams':
        h.cast(CHROME, [(x0, y - 0.05 * s), (x0 - s * 0.03, y - 0.02 * s), (x0, y + 0.01 * s)], -0.09, 0.09, 'z')  # blade
    else:
        h.box(SEAL, (fx, y, 0), (0.012, 0.11, 0.19))


def ct_pce(out):
    h = Hero('ct_pce', 'Coiled tubing pressure control: flow cross, quad BOP, riser and stripper', floor=None)
    with part(h, 'wellhead_adapter', Y, 0.0):
        h.lathe(GREY, (0, 0, 0), Y, [(0.2, 0), (0.2, 0.06), (0.11, 0.08), (0.11, 0.24), (0.2, 0.24), (0.2, 0.3)], S(22), caps='end')
        nuts(h, STEEL, (0, 0.06, 0), Y, 0.165, 8, 0.016, 0.02)
        nuts(h, STEEL, (0, 0.3, 0), Y, 0.165, 8, 0.016, 0.02)
    with part(h, 'flow_cross', (0, 0, 1), 0.45):
        h.box(GREY, (0, 0.575, 0), (0.28, 0.5, 0.28), 0.03)
        for s in (-1, 1):
            h.blind(GREY, (s * 0.2, 0.575, 0), (s, 0, 0), 0.06, nb=6, seg=S(14))
        bp.pipe(h, GREY, [(0, 0.575, 0.14), (0, 0.575, 0.3)], 0.05)
        bp.gate_valve(h, (0, 0.575, 0.45), Z, 0.05)
        h.lathe(GREY, (0, 0.575, 0.66), Z, [(0.075, 0), (0.075, 0.1), (0.05, 0.12), (0.05, 0.19)], S(12))  # union of the return line
        bp.check_valve(h, (0, 0.575, -0.34), NZ, 0.04)
        h.lathe(GREY, (0, 0.575, -0.5), NZ, [(0.065, 0), (0.065, 0.1), (0.045, 0.12), (0.045, 0.18)], S(12))  # kill line inlet
        bp.pipe(h, GREY, [(0, 0.575, -0.14), (0, 0.575, -0.24)], 0.04)
        h.gauge('ct_wellhead_pressure', (0.16, 0.8, 0.0), X, 0.06, 0.08)
    with part(h, 'bop_body', NZ, 0.0):
        h.lathe(GREY, (0, 0.85, 0), Y, [(0.2, 0), (0.2, 0.08), (0.14, 0.1)], S(22), caps='end')
        h.lathe(GREY, (0, 2.05, 0), Y, [(0.14, 0), (0.2, 0.02), (0.2, 0.1)], S(22), caps='end')
        nuts(h, STEEL, (0, 0.93, 0), Y, 0.165, 8, 0.016, 0.02)
        nuts(h, STEEL, (0, 2.15, 0), Y, 0.165, 8, 0.016, 0.02)
        h.box(RED, (-0.16, 1.5, 0), (0.12, 1.1, 0.38), 0.02)  # body: two side walls, front and back plates; the bore stays open
        h.box(RED, (0.16, 1.5, 0), (0.12, 1.1, 0.38), 0.02)
        h.box(RED, (0, 1.5, 0.15), (0.2, 1.1, 0.08), 0.01)
        h.box(RED, (0, 1.5, -0.15), (0.2, 1.1, 0.08), 0.01)
        for _, y in RAMS:  # ram cavities seen from outside: parting lines
            h.box(DARK, (0, y + 0.08, 0.195), (0.42, 0.01, 0.01))
            h.lathe(GREY, (0.12, y, 0.19), Z, [(0.018, 0), (0.018, 0.08)], S(8))  # equalizing valve of each ram
            h.handwheel(DARK, (0.12, y, 0.29), Z, 0.03, S(8), S(3))
        h.lathe(GREY, (0, 1.5, -0.19), NZ, [(0.06, 0), (0.06, 0.1), (0.1, 0.1), (0.1, 0.14)], S(14))  # kill port between slip and shear rams
        h.blind(GREY, (0, 1.5, -0.33), NZ, 0.06, nb=6, seg=S(12))
    for name, y in RAMS:
        for s in (-1, 1):
            ctx = part(h, name, (s, 0, 0), 0.55) if s < 0 else piece(h, name + '_b', name, (s, 0, 0), 0.55)
            with ctx:
                h.lathe(GREY, (s * 0.22, y, 0), (s, 0, 0), [(0.12, 0), (0.12, 0.04), (0.1, 0.05), (0.1, 0.34), (0.08, 0.36), (0.06, 0.4)], S(18))  # bonnet and cylinder
                nuts(h, STEEL, (s * 0.26, y, 0), (s, 0, 0), 0.105, 6, 0.012, 0.015)
                h.rod(CHROME, (s * 0.62, y, 0), (s * 0.72, y, 0), 0.015, S(6))  # manual lock screw
                h.rod(YEL, (s * 0.62, y + 0.06, 0), (s * 0.67, y + 0.06, 0), 0.008, 5)  # position indicator
                ram_block(h, name, y, s)
    with part(h, 'riser', Y, 1.0):
        h.lathe(GREY, (0, 2.15, 0), Y, [(0.18, 0), (0.18, 0.06), (0.09, 0.09), (0.09, 1.71), (0.18, 1.74), (0.18, 1.8)], S(20), caps=False)
        h.lathe(GREY, (0, 2.15, 0), Y, [(0.055, 1.8), (0.055, 0.0)], S(14), caps=False)
    with part(h, 'stripper_body', Y, 1.5):
        h.lathe(GREY, (0, 3.95, 0), Y, [(0.18, 0), (0.18, 0.06), (0.14, 0.08), (0.14, 0.55)], S(20), caps=False)
        h.lathe(GREY, (0, 3.95, 0), Y, [(0.08, 0.55), (0.08, 0.0)], S(14), caps=False)
        for s in (-1, 1):  # side doors, bolted, that open to change the elements without pulling the tubing
            h.box(GREY, (0, 4.27, s * 0.145), (0.18, 0.26, 0.03), 0.01)
            for dx in (-0.07, 0.07):
                for dy in (-0.1, 0.1):
                    h.box(STEEL, (dx, 4.27 + dy, s * 0.165), (0.02, 0.02, 0.02))
    with part(h, 'stripper_piston', Y, 1.9):
        h.lathe(YEL, (0, 4.5, 0), Y, [(0.16, 0), (0.16, 0.2), (0.07, 0.22), (0.05, 0.25)], S(20))  # hydraulic housing that squeezes the elements
        for s in (-1, 1):
            h.lathe(GREY, (s * 0.16, 4.6, 0), (s, 0, 0), [(0.018, 0), (0.018, 0.06)], S(8))
    with part(h, 'packer_elements', (0, 0, 1), 0.5):
        h.lathe(SEAL, (0, 4.15, 0), Y, [(CT_R + 0.002, 0), (0.075, 0.0), (0.075, 0.2), (CT_R + 0.002, 0.2)], S(20), caps=False, loop=True)
        h.lathe(BRASS, (0, 4.38, 0), Y, [(CT_R + 0.002, 0), (0.07, 0.0), (0.07, 0.08), (CT_R + 0.002, 0.08)], S(16), caps=False, loop=True)  # bushing
        h.lathe(BRASS, (0, 4.05, 0), Y, [(CT_R + 0.002, 0), (0.07, 0.0), (0.07, 0.08), (CT_R + 0.002, 0.08)], S(16), caps=False, loop=True)
    with part(h, 'coiled_tubing', Y, 0.0):
        h.rod(OILED, (0, 4.8, 0), (0, -0.6, 0), CT_R, S(10))
    with part(h, 'control_hoses', NX, 0.8):
        for k, (_, y) in enumerate(RAMS):
            for s in (-1, 1):
                h.hose([(s * 0.5, y + 0.1, 0.06), (s * 0.6, y - 0.15, 0.22 + 0.02 * k), (s * 0.3, 0.45, 0.42 + 0.025 * k), (-0.2, -0.05, 0.5 + 0.03 * k)], 0.011, ends=False)
        h.hose([(0.16, 4.6, 0.05), (0.45, 3.6, 0.3), (0.3, 0.6, 0.62), (-0.2, -0.05, 0.72)], 0.012, ends=False)
        h.box(DARK, (-0.2, -0.02, 0.6), (0.5, 0.06, 0.4), 0.02)  # the bundle goes on to the accumulator of the unit
    h.anchor('return_out', (0, 0.575, 0.85))
    h.anchor('kill_in', (0, 0.575, -0.68))
    h.anchor('top', (0, CT_STACK, 0))
    h.anchor('bop', (0, 1.5, 0.3))
    h.extra = {'assembly': 'ct_pce', 'note': NOTE, 'height': CT_STACK, 'returnOut': [0.0, 0.575, 0.85], 'rams': [n for n, _ in RAMS], **h.extra}
    h.view = {'az': 0.6, 'el': 0.15, 'dist': 7.0, 'target': [0.0, 2.3, 0.0]}
    return finish(h)


# ---------------------------------------------------------------- CT downhole assembly (inspection)
BR = 0.027  # radius of the BHA bodies (model)


def hollow(h, mat, y0, y1, r, bore, top_r=None):
    """A sub with a bore, from y0 (top) down to y1, threads shown as a step at both ends."""
    L = y0 - y1
    t = top_r or r * 0.85
    h.lathe(mat, (0, y1, 0), Y, [(t, 0.0), (r, 0.02), (r, L - 0.02), (t, L), (bore, L), (bore, 0.0)], S(22), caps=False, loop=True)


def ct_bha(out):
    h = Hero('ct_bha', 'Coiled tubing downhole assembly: connector, check valves, disconnect, circulating sub, nozzle or motor and mill', floor=None)
    with part(h, 'well_tubing', X, 0.0):
        well_tube(h, 0.5, -2.3)
    with part(h, 'coiled_tubing', Y, 0.4):
        h.lathe(OILED, (0, -0.1, 0), Y, [(CT_R, 0.0), (CT_R, 0.6), (CT_R - 0.003, 0.6), (CT_R - 0.003, 0.0)], S(18), caps=False, loop=True)
    with part(h, 'ct_connector', Y, 0.25):
        hollow(h, STEEL, 0.0, -0.26, BR, CT_R + 0.001)
        for k in range(S(6)):  # set screws into the tubing
            a = k * 2 * PI / max(1, S(6))
            h.rod(DARK, (math.cos(a) * BR, -0.06, math.sin(a) * BR), (math.cos(a) * (BR - 0.004), -0.06, math.sin(a) * (BR - 0.004)), 0.004, 5)
        for k in range(S(5)):  # the slips inside, gripping the tubing (seen in the section)
            h.ringbar(CHROME, (0, -0.1 - 0.015 * k, 0), Y, CT_R + 0.002, 0.0025, S(16), 3)
    with part(h, 'check_valves', Y, 0.05):
        hollow(h, GREY, -0.26, -0.58, BR, 0.012)
        for y in (-0.36, -0.48):  # two flappers on their seats
            h.lathe(BRASS, (0, y, 0), Y, [(0.012, 0.0), (0.018, 0.0), (0.018, 0.006), (0.012, 0.006)], S(14), caps=False, loop=True)
            h.disc(STEEL, (0.0, y - 0.004, 0), Y, 0.013, -0.003, 0.0, S(14))
    with part(h, 'hydraulic_disconnect', NY, 0.15):
        hollow(h, STEEL, -0.58, -0.82, BR, 0.013)
        h.lathe(BRASS, (0, -0.7, 0), Y, [(0.008, 0.0), (0.013, 0.0), (0.013, 0.02), (0.008, 0.02)], S(14), caps=False, loop=True)  # ball seat
        for k in range(S(8)):  # collet fingers
            a = k * 2 * PI / max(1, S(8))
            h.box(CHROME, (math.cos(a) * 0.017, -0.77, math.sin(a) * 0.017), (0.004, 0.06, 0.006))
    with part(h, 'circulating_sub', NY, 0.3):
        hollow(h, GREY, -0.82, -1.0, BR, 0.013)
        for k in range(4):  # side ports, shut by the inner sleeve until it is shifted
            a = k * PI / 2
            h.disc(DARK, (math.cos(a) * BR, -0.92, math.sin(a) * BR), (math.cos(a), 0, math.sin(a)), 0.006, -0.002, 0.001, S(10))
        h.lathe(CHROME, (0, -0.96, 0), Y, [(0.013, 0.0), (0.016, 0.0), (0.016, 0.09), (0.013, 0.09)], S(14), caps=False, loop=True)
    with part(h, 'jetting_nozzle', NY, 0.5):
        h.lathe(STEEL, (0, -1.2, 0), Y, [(0.0, 0.0), (0.012, 0.0), (BR * 0.9, 0.04), (BR, 0.08), (BR, 0.2), (0.012, 0.2), (0.012, 0.04), (0.0, 0.03)], S(22))
        for k in range(S(6)):  # forward and side jets
            a = k * 2 * PI / max(1, S(6))
            d = vec((math.cos(a), -0.6, math.sin(a)))
            h.disc(DARK, tuple(vec((0, -1.14, 0)) + unitv((math.cos(a), 0, math.sin(a))) * BR * 0.98), tuple(unitv(d)), 0.004, -0.002, 0.001, S(8))
        h.disc(DARK, (0, -1.2, 0), NY, 0.005, -0.001, 0.002, S(8))
    with part(h, 'motor_power_section', NY, 0.5):
        h.lathe(GREY, (0, -1.7, 0), Y, [(BR * 0.85, 0.0), (BR, 0.02), (BR, 0.68), (BR * 0.85, 0.7), (0.02, 0.7), (0.02, 0.0)], S(22), caps=False, loop=True)
        h.lathe(SEAL, (0, -1.68, 0), Y, [(0.02, 0.0), (0.02, 0.64), (0.014, 0.64), (0.014, 0.0)], S(16), caps=False, loop=True)  # elastomer stator lining
    with piece(h, 'motor_rotor', 'motor_power_section', NY, 0.5, (0, -1.35, 0)):
        n = S(40)
        pts = [(0.005 * math.cos(6 * PI * i / n), -1.02 - 0.64 * i / n, 0.005 * math.sin(6 * PI * i / n)) for i in range(n + 1)]
        h.tube(CHROME, pts, 0.009, S(8))
    with part(h, 'motor_bearing_section', NY, 0.7):
        hollow(h, STEEL, -1.7, -1.98, BR, 0.01)
    with part(h, 'mill', NY, 0.9, (0, -2.05, 0)):
        h.lathe(STEEL, (0, -2.1, 0), Y, [(0.0, 0.0), (BR * 1.15, 0.0), (BR * 1.2, 0.03), (BR * 0.9, 0.1), (BR * 0.8, 0.12), (0.0, 0.12)], S(24))
        for k in range(S(8)):  # carbide inserts on the face
            a = k * 2 * PI / max(1, S(8))
            h.box(CARB, (math.cos(a) * BR * 0.7, -2.1, math.sin(a) * BR * 0.7), (0.008, 0.006, 0.008))
    h.extra = {'assembly': 'ct_bha', 'note': TOOL_NOTE,
               'variants': {'jet': ['jetting_nozzle'], 'mill': ['motor_power_section', 'motor_rotor', 'motor_bearing_section', 'mill']},
               'turn': {'mill': {'axis': [0, 1, 0], 'rate': 3.0}, 'motor_rotor': {'axis': [0, 1, 0], 'rate': 3.0}},
               'flow': {'pumped': [[0.0, 0.45, 0.0], [0.0, -0.9, 0.0], [0.0, -1.12, 0.0], [0.02, -1.16, 0.0]],
                        'returns': [[0.03, -1.22, 0.0], [0.033, -1.0, 0.0], [0.033, 0.45, 0.0]]},
               'variantFlow': {'mill': {'pumped': [[0.0, 0.45, 0.0], [0.0, -0.95, 0.0], [0.017, -1.05, 0.0], [0.017, -1.65, 0.0], [0.0, -1.75, 0.0], [0.0, -2.1, 0.0]],
                                        'returns': [[0.034, -2.12, 0.0], [0.034, -1.0, 0.0], [0.034, 0.45, 0.0]]}}, **h.extra}
    h.view = {'az': 0.3, 'el': 0.15, 'dist': 3.0, 'target': [0.0, -1.0, 0.0]}
    return finish(h)


# ---------------------------------------------------------------- pump truck and fluid equipment (field only)
def ct_pump(out):
    h = Hero('ct_pump', 'Pump truck for the coiled tubing job: plunger pump, deck engine, relief valve', floor=0.0)
    deck = 1.16
    rails(h, 0.25, 8.6, 0.86)
    axle(h, 7.55, 0.5, 1.0)
    for x in (2.05, 3.35):
        axle(h, x, 0.5, 0.92, dual=True)
    cab(h, 6.65, 8.95, 1.0, 2.05, 1.2, CTR)
    h.box(PLATE, (3.25, deck - 0.03, 0), (6.5, 0.06, 2.44))
    tank_cyl(h, (5.0, 0.72, 1.0), X, 0.28, 1.2, GREY)
    # plunger pump: power end, stay rods and plungers, fluid end with its valve covers
    h.box(GREY, (1.75, deck + 0.5, 0), (1.0, 0.95, 1.3), 0.04)
    h.lathe(GREY, (1.75, deck + 0.55, -0.7), NZ, [(0.18, 0), (0.18, 0.12)], S(16))  # crankshaft cover
    for z in (-0.35, 0.0, 0.35):
        h.rod(CHROME, (0.95, deck + 0.45, z), (1.25, deck + 0.45, z), 0.045, S(12))
    for z in (-0.5, 0.5):
        for y in (0.2, 0.75):
            h.rod(STEEL, (0.95, deck + y, z), (1.25, deck + y, z), 0.02, S(6))
    h.box(STEEL, (0.7, deck + 0.45, 0), (0.5, 0.6, 1.2), 0.03)
    for z in (-0.35, 0.0, 0.35):
        h.lathe(STEEL, (0.7, deck + 0.75, z), Y, [(0.08, 0), (0.08, 0.1), (0.06, 0.12)], S(12))
        h.lathe(STEEL, (0.45, deck + 0.45, z), NX, [(0.08, 0), (0.08, 0.08), (0.06, 0.1)], S(12))
    # suction manifold to the inlet union at the left side
    bp.pipe(h, GREY, [(0.7, deck + 0.08, 0.55), (0.7, deck + 0.08, -1.0), (0.7, 0.9, -1.25), (0.7, 0.9, -1.4)], 0.06, bend=0.15)
    h.lathe(GREY, (0.7, 0.9, -1.4), NZ, [(0.09, 0), (0.09, 0.08), (0.065, 0.1)], S(12))
    # discharge: dampener, relief valve, transducer and gauge, plug valve, union at the rear
    bp.pipe(h, STEEL, [(0.7, deck + 0.75, 0.0), (0.7, deck + 1.05, 0.0), (0.2, deck + 1.05, 0.0), (0.2, 0.75, 0.0), (-0.2, 0.75, 0.0)], 0.035, bend=0.1)
    h.lathe(STEEL, (0.7, deck + 1.05, 0.0), Y, [(0.13, 0.0), (0.14, 0.1), (0.1, 0.22), (0.04, 0.26)], S(16))
    h.lathe(RED, (0.45, deck + 1.05, 0.0), Y, [(0.04, 0), (0.04, 0.14), (0.06, 0.16), (0.05, 0.3)], S(10))
    h.gauge('ct_pump_discharge', (0.3, deck + 1.18, 0.05), X, 0.06, 0.08)
    h.lathe(GREY, (0.2, 1.3, 0.0), X, [(0.06, -0.08), (0.06, 0.08)], S(12))
    h.bar(RED, (0.2, 1.3, 0.0), (0.2, 1.3, 0.3), 0.03, 0.02)
    h.lathe(GREY, (-0.2, 0.75, 0.0), NX, [(0.065, 0), (0.065, 0.08), (0.045, 0.1)], S(12))
    # deck engine driving the pump through a transmission and a shaft
    h.box(CTR, (4.4, deck + 0.8, 0), (2.6, 1.6, 2.0), 0.04)
    for k in range(S(6)):
        h.box(DARK, (4.4, deck + 0.35 + 0.2 * k, 1.02), (2.2, 0.06, 0.03))
        h.box(DARK, (4.4, deck + 0.35 + 0.2 * k, -1.02), (2.2, 0.06, 0.03))
    h.box(DARK, (5.72, deck + 0.8, 0), (0.05, 1.4, 1.8))
    h.box(GREY, (2.75, deck + 0.5, 0), (0.55, 0.7, 0.8), 0.03)
    h.rod(STEEL, (2.25, deck + 0.5, 0), (2.5, deck + 0.5, 0), 0.06, S(10))
    h.rod(DARK, (3.5, deck + 1.6, 0.7), (3.5, deck + 2.7, 0.7), 0.07, S(10))
    cabinet(h, (3.0, deck, 1.05), 0.7, 1.2, 0.3, GREY, 1, Z)
    handrail(h, [(0.1, deck, 1.2), (2.3, deck, 1.2)], 1.0, YEL, 1.1)
    h.anchor('suction_in', (0.7, 0.9, -1.5))
    h.anchor('discharge_out', (-0.3, 0.75, 0.0))
    h.anchor('pump', (1.2, 2.8, 0))
    h.extra = {'suctionIn': [0.7, 0.9, -1.5], 'dischargeOut': [-0.3, 0.75, 0.0]}
    h.view = {'az': -2.4, 'el': 0.3, 'dist': 12.0, 'target': [3.0, 1.4, 0.0]}
    return finish(h)


def cabinet(h, c, w, hgt, d, mat, doors, facing):
    return bp.cabinet(h, c, w, hgt, d, mat, doors, facing)


def ct_fluids(out):
    h = Hero('ct_fluids', 'Fluid tank, filter skid, return tank and choke manifold of the coiled tubing job', floor=0.0)
    # fluid tank: steel box with ribs, a walkway and a ladder, outlet valve at the low end
    x0, x1, zc, H = -5.5, 2.5, 2.5, 2.6
    h.box(GREY, ((x0 + x1) / 2, H / 2 + 0.15, zc), (x1 - x0, H, 2.4), 0.04)
    h.box(DARK, ((x0 + x1) / 2, 0.08, zc), (x1 - x0 + 0.2, 0.16, 2.2))
    for k in range(int((x1 - x0) / 0.8) + 1):
        x = x0 + 0.8 * k
        for s in (-1, 1):
            h.bar(GREY, (x, 0.2, zc + s * 1.22), (x, H + 0.1, zc + s * 1.22), 0.08, 0.04, Z)
    handrail(h, [(x0, H + 0.15, zc - 1.1), (x1, H + 0.15, zc - 1.1)], 1.0, YEL, 1.3)
    for k in range(S(8)):
        h.box(YEL, (x1 + 0.25, 0.3 + k * 0.33, zc), (0.05, 0.03, 0.5))
    for s in (-1, 1):
        h.rod(YEL, (x1 + 0.25, 0.0, zc + s * 0.25), (x1 + 0.25, H + 1.0, zc + s * 0.25), 0.025, S(6))
    for x in (x0 + 1.5, x1 - 1.5):
        h.lathe(GREY, (x, H + 0.15, zc), Y, [(0.3, 0), (0.3, 0.1), (0.0, 0.12)], S(16))
    bp.gate_valve(h, (x0 - 0.35, 0.45, zc), X, 0.06)
    bp.pipe(h, GREY, [(x0, 0.45, zc), (x0 - 0.15, 0.45, zc)], 0.06)
    # filter skid: two pots, butterfly valves, differential gauge
    fx, fz = -6.8, 0.5
    h.box(GREY, (fx, 0.08, fz), (1.4, 0.16, 1.3), 0.02)
    for dz in (-0.35, 0.35):
        h.lathe(BLUE, (fx, 0.16, fz + dz), Y, [(0.2, 0), (0.2, 0.9), (0.23, 0.92), (0.23, 0.98), (0.1, 1.05)], S(18), caps='end')
        nuts(h, STEEL, (fx, 1.13, fz + dz), Y, 0.21, 8, 0.012, 0.014)
    bp.pipe(h, GREY, [(fx + 0.3, 0.45, fz - 0.6), (fx + 0.3, 0.45, fz + 0.6)], 0.06)
    bp.pipe(h, GREY, [(fx - 0.3, 0.45, fz - 0.6), (fx - 0.3, 0.45, fz + 0.6)], 0.06)
    for dz in (-0.35, 0.35):
        bp.pipe(h, GREY, [(fx + 0.3, 0.45, fz + dz), (fx + 0.18, 0.45, fz + dz)], 0.05)
        bp.pipe(h, GREY, [(fx - 0.3, 0.45, fz + dz), (fx - 0.18, 0.45, fz + dz)], 0.05)
    h.gauge('ct_filter_dp', (fx, 1.35, fz), X, 0.05, 0.1)
    h.hose([(x0 - 0.55, 0.45, zc), (x0 - 1.0, 0.1, zc - 0.5), (fx + 0.3, 0.1, fz + 1.0), (fx + 0.3, 0.45, fz + 0.6)], 0.06)
    bp.pipe(h, GREY, [(fx - 0.3, 0.45, fz - 0.6), (fx - 0.3, 0.45, fz - 0.8), (fx - 0.8, 0.45, fz - 0.8)], 0.06, bend=0.1)
    h.lathe(GREY, (fx - 0.8, 0.45, fz - 0.8), NX, [(0.09, 0), (0.09, 0.08), (0.065, 0.1)], S(12))
    # return tank: open top, with a gooseneck inlet over the wall
    rx0, rx1, rz, RH = -3.0, 3.0, -2.7, 1.8
    h.box(GREY, ((rx0 + rx1) / 2, 0.1, rz), (rx1 - rx0, 0.2, 2.4), 0.02)
    for s in (-1, 1):
        h.box(GREY, ((rx0 + rx1) / 2, RH / 2 + 0.1, rz + s * 1.18), (rx1 - rx0, RH, 0.05))
        h.box(GREY, (rx0 if s < 0 else rx1, RH / 2 + 0.1, rz), (0.05, RH, 2.4))
    h.box('Line_Oil', ((rx0 + rx1) / 2, RH * 0.55, rz), (rx1 - rx0 - 0.1, 0.02, 2.3))  # the fluid in it
    handrail(h, [(rx0, RH + 0.1, rz - 1.18), (rx1, RH + 0.1, rz - 1.18)], 0.9, YEL, 1.5)
    # choke manifold: inlet union, two chokes with gate valves, gauge, line into the return tank
    cx, cz = -5.0, -3.0
    h.box(GREY, (cx, 0.08, cz), (1.6, 0.16, 1.0), 0.02)
    bp.pipe(h, STEEL, [(cx - 0.9, 0.5, cz), (cx - 0.5, 0.5, cz), (cx - 0.5, 0.5, cz + 0.3), (cx + 0.6, 0.5, cz + 0.3)], 0.045, bend=0.1)
    bp.pipe(h, STEEL, [(cx - 0.5, 0.5, cz), (cx - 0.5, 0.5, cz - 0.3), (cx + 0.6, 0.5, cz - 0.3), (cx + 0.6, 0.5, cz + 0.3)], 0.045, bend=0.1)
    for dz in (-0.3, 0.3):
        bp.gate_valve(h, (cx - 0.15, 0.5, cz + dz), X, 0.045)
        h.lathe(GREY, (cx + 0.25, 0.5, cz + dz), Y, [(0.07, -0.1), (0.07, 0.1), (0.04, 0.2), (0.02, 0.3)], S(12))  # adjustable choke
        h.handwheel(RED, (cx + 0.25, 0.85, cz + dz), Y, 0.08, S(12), S(4))
    h.gauge('ct_return_pressure', (cx - 0.6, 0.8, cz), X, 0.06, 0.2)
    bp.pipe(h, STEEL, [(cx + 0.6, 0.5, cz), (rx0 - 0.3, 0.5, cz), (rx0 - 0.3, RH + 0.4, cz), (rx0 + 0.6, RH + 0.4, cz), (rx0 + 0.6, RH - 0.1, cz)], 0.045, bend=0.15)
    h.lathe(GREY, (cx - 0.9, 0.5, cz), NX, [(0.07, 0), (0.07, 0.08), (0.05, 0.1)], S(12))
    h.anchor('filtered_out', (fx - 0.92, 0.45, fz - 0.8))
    h.anchor('return_in', (cx - 1.0, 0.5, cz))
    h.anchor('tank', ((x0 + x1) / 2, H + 0.9, zc))
    h.anchor('return_tank', (0.0, RH + 0.8, rz))
    h.extra = {'filteredOut': [fx - 0.92, 0.45, fz - 0.8], 'returnIn': [cx - 1.0, 0.5, cz]}
    h.view = {'az': -0.8, 'el': 0.45, 'dist': 16.0, 'target': [-2.0, 1.0, 0.0]}
    return finish(h)


# ---------------------------------------------------------------- staging area (world coordinates)
SERVICE_PAD = (-146.0, -119.0, 48.0, 74.0)  # x0, x1, z0, z1; the road runs along its east side
BAYS = {'sl_unit': (-141.0, 51.5), 'ct_unit': (-144.5, 57.2), 'ct_pump': (-141.0, 62.6)}  # rear of each unit (x, z), facing +x
FLUIDS_AT = (-136.0, 68.6)
STAND = (-124.0, 63.0)  # injector stand; the CT stack skid beside it
STACK_SKID = (-120.8, 63.0)
STAND_H = 1.5  # top of the stand beams; the injector base rests at 1.62


def jersey(h, x, z, along):
    """Concrete barrier block, 2 m long."""
    a = unitv(along)
    with h.at((x, 0, z), tuple(a), Y):
        h.cast(CONC, [(-0.3, 0.0), (0.3, 0.0), (0.12, 0.3), (0.08, 0.8), (-0.08, 0.8), (-0.12, 0.3)], -0.98, 0.98, 'x')


def int_staging(out):
    h = Hero('int_staging', 'Well intervention staging area: barriers, racks, containers, stands, storage, lights', floor=0.0)
    x0, x1, z0, z1 = SERVICE_PAD
    for k in range(int((z1 - z0) / 2.0)):  # barriers along the west and south sides, and the north side but the gap
        jersey(h, x0 + 0.4, z0 + 1.0 + 2.0 * k, Z)
    for k in range(int((x1 - x0) / 2.0)):
        jersey(h, x0 + 1.0 + 2.0 * k, z1 - 0.4, X)
        if x0 + 1.0 + 2.0 * k < -127.0:
            jersey(h, x0 + 1.0 + 2.0 * k, z0 + 0.4, X)
    for name, (bx, bz) in BAYS.items():  # wheel stops at the rear of each bay
        for s in (-1, 1):
            h.box(CONC, (bx - 0.55, 0.08, bz + s * 0.85), (0.25, 0.16, 0.9), 0.02)
    # lubricator rack with sections and the gin pole
    rx, rz = -126.5, 50.2
    for x in (rx - 3.0, rx, rx + 3.0):
        h.bar(GALV, (x, 0.0, rz - 0.6), (x, 1.3, rz - 0.6), 0.08, 0.08)
        h.bar(GALV, (x, 0.0, rz + 0.6), (x, 1.3, rz + 0.6), 0.08, 0.08)
        for y in (0.6, 1.2):
            h.bar(GALV, (x, y, rz - 0.6), (x, y, rz + 0.6), 0.06, 0.06)
    for k, (y, z) in enumerate(((0.72, -0.35), (0.72, 0.0), (0.72, 0.35), (1.32, -0.2), (1.32, 0.2))):
        h.lathe(GREY, (rx - 3.2, y, rz + z), X, [(0.065, 0), (0.065, 2.0 if k < 4 else 6.2)], S(14))
        h.lathe(GREY, (rx - 3.2, y, rz + z), X, [(0.1, 0), (0.1, 0.14)], S(14))
        if k == 4:
            h.lathe(YEL, (rx - 3.2, y + 0.18, rz + z), X, [(0.06, 0), (0.06, 6.4)], S(12))  # gin pole lying on top
    for k, x in enumerate((rx - 0.6, rx + 1.6)):
        h.lathe(GREY, (x, 0.72, rz + 0.35 - 0.7 * k), X, [(0.065, 0), (0.065, 2.0)], S(14))
    # tool container (tools and the toolstrings)
    cx, cz = -123.2, 54.5
    h.box(CWHITE, (cx, 1.3, cz), (6.06, 2.59, 2.44), 0.03)
    for k in range(S(20)):
        x = cx - 2.9 + 5.8 * k / max(1, S(20) - 1)
        for s in (-1, 1):
            h.box(CWHITE, (x, 1.3, cz + s * 1.23), (0.08, 2.4, 0.03))
    h.box(DARK, (cx + 3.04, 1.3, cz), (0.03, 2.4, 2.3))
    for s in (-1, 1):
        h.rod(CHROME, (cx + 3.07, 0.2, cz + s * 0.35), (cx + 3.07, 2.4, cz + s * 0.35), 0.015, S(6))
    # injector stand and the skid of the CT stack
    sx, sz = STAND
    for ax in (-0.85, 0.85):
        for az in (-0.75, 0.75):
            h.bar(YEL, (sx + ax, 0.0, sz + az), (sx + ax, STAND_H, sz + az), 0.12, 0.12)
    for az in (-0.75, 0.75):
        h.bar(YEL, (sx - 0.95, STAND_H - 0.06, sz + az), (sx + 0.95, STAND_H - 0.06, sz + az), 0.12, 0.12)
    for ax in (-0.85, 0.85):
        h.bar(YEL, (sx + ax, STAND_H - 0.06, sz - 0.85), (sx + ax, STAND_H - 0.06, sz + 0.85), 0.12, 0.12)
    kx, kz = STACK_SKID
    h.box(YEL, (kx, 0.1, kz), (1.4, 0.2, 1.4), 0.02)
    for ax in (-0.6, 0.6):
        h.bar(YEL, (kx + ax, 0.2, kz - 0.6), (kx + ax, 1.8, kz - 0.6), 0.08, 0.08)
        h.bar(YEL, (kx + ax, 0.2, kz + 0.6), (kx + ax, 1.8, kz + 0.6), 0.08, 0.08)
    # hose reels, a cable drum and the treating iron rack
    for k, z in enumerate((66.6, 68.2)):
        c = (-122.3, 0.85, z)
        for s in (-1, 1):
            h.bar(GALV, (-122.3, 0.0, z + s * 0.4), (-122.3, 0.9, z + s * 0.4), 0.08, 0.06, X)
            h.disc(GALV, (c[0], c[1], z + s * 0.35), Z, 0.75, -0.02, 0.02, S(24))
        h.lathe(RUB if k == 0 else 'Paint_HP', c, Z, [(0.25, -0.33), (0.6, -0.33), (0.6, 0.33), (0.25, 0.33)], S(24))
    h.disc('Wood', (-125.8, 0.9, 67.4), Z, 0.9, -0.5, -0.45, S(24))
    h.disc('Wood', (-125.8, 0.9, 67.4), Z, 0.9, 0.45, 0.5, S(24))
    h.lathe(DARK, (-125.8, 0.9, 67.4), Z, [(0.3, -0.45), (0.7, -0.45), (0.7, 0.45), (0.3, 0.45)], S(24))
    tx, tz = -124.5, 71.2
    for x in (tx - 2.5, tx, tx + 2.5):
        h.bar(GALV, (x, 0.0, tz - 0.5), (x, 0.9, tz - 0.5), 0.07, 0.07)
        h.bar(GALV, (x, 0.0, tz + 0.5), (x, 0.9, tz + 0.5), 0.07, 0.07)
        h.bar(GALV, (x, 0.9, tz - 0.55), (x, 0.9, tz + 0.55), 0.06, 0.06)
    for k in range(4):
        h.lathe(STEEL, (tx - 2.7, 1.0, tz - 0.36 + 0.24 * k), X, [(0.05, 0), (0.05, 5.4)], S(12))
    for k in range(3):  # swivel joints
        x = tx - 1.8 + 1.4 * k
        bp.pipe(h, STEEL, [(x, 1.15, tz - 0.6), (x, 1.15, tz - 0.9), (x + 0.3, 1.15, tz - 0.9)], 0.045, bend=0.1)
    # safety: extinguishers and a first-aid box at the entry, windsock, signs (words by the runtime), lights
    for k in range(2):
        h.rod(RED, (-119.9 - 0.6 * k, 0.0, 49.2), (-119.9 - 0.6 * k, 1.0, 49.2), 0.03, S(6))
        h.lathe(RED, (-119.9 - 0.6 * k, 0.3, 49.35), Y, [(0.09, 0), (0.09, 0.55), (0.04, 0.62), (0.02, 0.7)], S(12))
    h.box(GREEN, (-121.4, 1.2, 49.2), (0.5, 0.4, 0.2), 0.02)
    h.rod(GALV, (-145.2, 0.0, 73.0), (-145.2, 6.0, 73.0), 0.04, S(8))
    h.lathe(ORANGE, (-145.2, 5.9, 73.0), X, [(0.2, 0), (0.08, 1.0)], S(12), caps=False)
    bp.sign(h, (-118.6, 0.0, 47.6), X, 1.1, 0.7, 1.4)
    bp.sign(h, (-118.6, 0.0, 50.4), X, 0.8, 0.8, 1.4, RED)
    bp.light_pole(h, -131.0, 48.9, Z)
    bp.light_pole(h, -131.0, 73.1, NZ)
    h.anchor('area', (-132.0, 3.0, 61.0))
    h.anchor('storage', (-123.2, 3.2, 54.5))
    h.extra = {'pad': list(SERVICE_PAD), 'bays': {k: list(v) for k, v in BAYS.items()}, 'fluids': list(FLUIDS_AT), 'stand': [STAND[0], STAND_H + 0.12, STAND[1]], 'stackSkid': [STACK_SKID[0], 0.2, STACK_SKID[1]],
               'tops': TOPS, 'ctStack': CT_STACK, 'legs': [LEG_SLEEVE, LEG_INNER],
               'lamps': [[-131.0, 7.78, 48.9 + 0.9], [-131.0, 7.78, 73.1 - 0.9]]}
    h.view = {'az': -0.6, 'el': 0.55, 'dist': 40.0, 'target': [-132.0, 0.0, 61.0]}
    return h.finish(OUT, rays=max(12, RAYS // 2), refine=0.4)


MODELS = {'int_staging': int_staging, 'sl_unit': sl_unit, 'sl_pce': sl_pce, 'sl_tools': sl_tools, 'ct_unit': ct_unit, 'ct_injector': ct_injector,
          'ct_pce': ct_pce, 'ct_bha': ct_bha, 'ct_pump': ct_pump, 'ct_fluids': ct_fluids}
equip_info.PLACES.update({name: [(None, [])] for name in MODELS})  # placed by src/scene/intervention.js

if __name__ == '__main__':
    for qname in WANT_Q:
        q, small, RAYS, OUT = QUALITIES[qname]
        bp.Q, bp.SMALL = q, small
        print(f'--- {qname} -> {OUT}   tree tops {TOPS}')
        for name, build in MODELS.items():
            if not ONLY or name in ONLY:
                build(OUT)
