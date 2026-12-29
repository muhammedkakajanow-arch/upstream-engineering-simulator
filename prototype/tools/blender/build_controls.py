"""Control stations that somebody operates by hand (ROADMAP 1h.4): start and stop, rate, a cover to open; the
control unit of a crane that one carries in front of the belly, and the cabinet it hangs in beside a hand radio.

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_controls.py [output_dir] [model ...]   # default public/assets3d/equipment

Output: <name>.glb and <name>.json (schema use.equipment/1, equip_info.py). A station stands beside its
machine and replaces nothing; it is shown whenever the viewer is near.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). A plausible local station; no maker's product, no real layout,
no statement about protection against explosion or about an emergency stop.
"""
import math
import os
import sys
from types import SimpleNamespace

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
OUT = os.path.abspath(_args[0]) if _args else os.path.normpath(os.path.join(HERE, '../../public/assets3d/equipment'))
ONLY = _args[1:]
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0], OUT]  # build_rig reads its output directory at import time

import bpy  # noqa: E402,F401
from mathutils import Matrix, Vector  # noqa: E402

from build_rig import CABINETS, HOUSE  # noqa: E402
from equip_solid import PI, X, Y, Z, Equip, bake, bar, block, bolts, dial, grip, member, pipe, pointer, side, slab, strip, torus, turn, wires, write  # noqa: E402

RED, GREEN, YELLOW, WHITE, GREY, DARK = 'Paint_Red', 'Button_Green', 'Paint_Yellow', 'Paint_White', 'Paint_Grey', 'Paint_Dark'
STEEL, RUBBER, GLASS, BLUE = 'Steel_Bare', 'Rubber', 'Glass', 'Paint_Blue'


def push_button(a, name, mat, c, r, mushroom=False):
    """A button on the panel that faces +X; it goes in by a few millimetres."""
    C = Vector(c)
    torus(a, STEEL, C + X * 0.004, X, r + 0.007, 0.005, 16, 4)
    with a.move(name, 'slide', -X, C, (0, 0.009)):
        if mushroom:
            bar(a, mat, C, C + X * 0.022, r * 0.55, seg=12)
            bar(a, mat, C + X * 0.02, C + X * 0.036, r, 0.008, 18)
        else:
            bar(a, mat, C, C + X * 0.018, r, 0.004, 16)


def pump_control():
    """Start, stop and rate of one mud pump, in a box at the edge of its low platform. Lamp, gauge and the stop
    button are always in sight and within reach; a flap that drops down covers the other three buttons."""
    a = Equip(origin=(-14.0, 0.0, 22.0), floor=0.0)
    x, z, y0, y1 = 3.43, 1.45, 1.50, 1.98  # front of the box, its middle, its lower and upper edge
    w, h, d = 0.36, y1 - y0, 0.13
    # --- post on the ground beside the platform, conduit from below
    bar(a, GREY, (x - 0.07, 0.0, z), (x - 0.07, 0.02, z), 0.11, 0.004, 12)
    bolts(a, (x - 0.07, 0.02, z), Y, 0.085, 4, 0.012)
    member(a, GREY, (x - 0.07, 0.02, z), (x - 0.07, y0 + 0.1, z), 0.07, 0.07, 0.006, up=X)
    pipe(a, STEEL, [(x - 0.05, 0.0, z + 0.11), (x - 0.05, y0 - 0.02, z + 0.11)], 0.014, 6, 0.0, 1)
    bar(a, STEEL, (x - 0.05, y0 - 0.05, z + 0.11), (x - 0.05, y0, z + 0.11), 0.022, seg=6)
    # --- box: shell with a rim, the panel sits a little inside, a small roof against rain
    block(a, GREY, (x - 0.02 - d / 2, (y0 + y1) / 2, z), (d, h, w), 0.012)
    for s in (-1, 1):
        block(a, GREY, (x - 0.008, (y0 + y1) / 2, z + s * (w / 2 - 0.006)), (0.03, h, 0.012), 0.003)
    for y in (y0 + 0.006, y1 - 0.006):
        block(a, GREY, (x - 0.008, y, z), (0.03, 0.012, w - 0.024), 0.003)
    block(a, GREY, (x - 0.045, y1 + 0.012, z), (0.21, 0.012, w + 0.05), 0.004)
    block(a, WHITE, (x - 0.017, (y0 + y1) / 2, z), (0.006, h - 0.03, w - 0.03), 0.002)
    P = x - 0.014
    # --- upper part: gauge of the rate, lamp, stop
    gp, ge = dial(a, (P + 0.02, y1 - 0.115, z + 0.075), X, 0.07, STEEL, WHITE, depth=0.02)
    with a.move('rate', 'needle', -X, gp, (0, 1.5 * PI)):
        pointer(a, RUBBER, gp, X, ge, 0.07)
    lamp = (P, y1 - 0.065, z - 0.09)
    with a.move('lamp', 'lamp', X, lamp, (0, 1)):
        bar(a, GREEN, lamp, Vector(lamp) + X * 0.016, 0.02, 0.006, 14)
    torus(a, STEEL, Vector(lamp) + X * 0.003, X, 0.024, 0.005, 14, 4)
    stop, row = y1 - 0.18, y0 + 0.095
    push_button(a, 'stop', RED, (P, stop, z - 0.09), 0.034, True)
    # --- lower part, behind the flap: start, slower, faster, with raised signs: a stroke, a point down, a point up
    push_button(a, 'start', GREEN, (P, row, z + 0.105), 0.026)
    push_button(a, 'slower', RUBBER, (P, row, z), 0.024)
    push_button(a, 'faster', RUBBER, (P, row, z - 0.105), 0.024)
    block(a, DARK, (P + 0.001, row + 0.055, z + 0.105), (0.004, 0.026, 0.006), 0)
    for k, s in ((0.0, 1), (-0.105, -1)): # the slab counts its second direction downwards
        slab(a, DARK, [(-0.012, -0.008 * s), (0.012, -0.008 * s), (0.0, 0.011 * s)], X, -0.001, 0.003, 0, u=Z, c=(P + 0.001, row + 0.055, z + k))
    # --- flap with its hinge below: a pull on the grip and it hangs out of the way
    fh, hinge = 0.2, Vector((x + 0.02, y0 + 0.004, z))
    bar(a, STEEL, hinge - Z * (w / 2 - 0.01), hinge + Z * (w / 2 - 0.01), 0.008, seg=8)
    with a.move('cover', 'tilt', -Z, hinge, (0, 2.75)):
        block(a, YELLOW, (x + 0.018, y0 + 0.004 + fh / 2, z), (0.012, fh, w + 0.008), 0.004)
        for s in (-1, 1):
            block(a, YELLOW, (x + 0.007, y0 + 0.008 + fh / 2, z + s * (w / 2 + 0.001)), (0.024, fh - 0.02, 0.006), 0.002)
        grip(a, STEEL, (x + 0.024, y0 + fh - 0.035, z), X, Z, 0.13, 0.008, 0.042)
    a.anchors = {'cover': (x + 0.06, y0 + fh - 0.035, z), 'start': (P + 0.04, row, z + 0.105), 'slower': (P + 0.04, row, z), 'faster': (P + 0.04, row, z - 0.105),
                 'stop': (P + 0.05, stop, z - 0.09), 'rate': (P + 0.03, y1 - 0.115, z + 0.075)}
    return a, {'az': PI / 2, 'el': 0.2, 'dist': 1.4}, {}, {}


def hand_radio(a, c, y=1.0):
    """The same small radio that the workers hold (src/people/tools.js), upright, its keys towards -Z * y."""
    C = Vector(c)
    block(a, DARK, C, (0.056, 0.125, 0.032), 0.006)
    block(a, GREY, C + Y * 0.025 - Z * 0.018 * y, (0.040, 0.045, 0.004), 0.001)
    bar(a, RUBBER, C + Vector((-0.017, 0.062, 0)), C + Vector((-0.017, 0.185, 0)), 0.0065, seg=8, r2=0.0045)
    bar(a, DARK, C + Vector((0.014, 0.062, 0)), C + Vector((0.014, 0.080, 0)), 0.007, seg=8)
    block(a, YELLOW, C + Vector((0.0, -0.016, -0.0175 * y)), (0.020, 0.010, 0.003), 0.0)


def crane_station():
    """Open cabinet at the rail of the upper deck: the control unit hangs on a hook by its strap, the radio stands
    in its charger. Somebody who stands in front of it looks to +Z, over the rail to the vessel."""
    a = Equip(origin=(-5.2, 14.0, 14.62), floor=0.0)
    w, y0, y1, zf, zb = 0.66, 0.86, 1.80, -0.15, 0.13
    for s in (-1, 1):  # two legs with foot plates
        member(a, GREY, (s * 0.25, 0.012, 0.05), (s * 0.25, y0 + 0.02, 0.05), 0.06, 0.06, 0.006, up=X)
        block(a, GREY, (s * 0.25, 0.006, 0.05), (0.14, 0.012, 0.14), 0.002)
        bolts(a, (s * 0.25, 0.012, 0.05), Y, 0.05, 4, 0.009)
    block(a, GREY, (0, (y0 + y1) / 2, zb - 0.006), (w, y1 - y0, 0.012), 0.003)
    for s in (-1, 1):
        block(a, GREY, (s * (w / 2 - 0.006), (y0 + y1) / 2, (zf + zb) / 2), (0.012, y1 - y0, zb - zf), 0.003)
    block(a, GREY, (0, y0 + 0.006, (zf + zb) / 2), (w, 0.012, zb - zf), 0.003)
    block(a, GREY, (0, y0 + 0.035, zf + 0.006), (w - 0.02, 0.05, 0.012), 0.003)  # lip in front
    side_roof = [(zf - 0.07, y1 - 0.012), (zb + 0.02, y1 + 0.05), (zb + 0.02, y1 + 0.062), (zf - 0.07, y1)]
    slab(a, GREY, [(-z, y) for z, y in side_roof][::-1], X, -w / 2 - 0.03, w / 2 + 0.03, 0.003, u=-Z)
    for s in (-1, 1):  # yellow edges, so that one finds it
        block(a, YELLOW, (s * (w / 2 - 0.006), (y0 + y1) / 2, zf - 0.004), (0.026, y1 - y0, 0.012), 0.003)
    block(a, YELLOW, (0, y1 - 0.03, zf - 0.004), (w - 0.026, 0.05, 0.012), 0.003)
    block(a, WHITE, (0, 1.70, zb - 0.014), (w - 0.06, 0.11, 0.004), 0.0)  # sign inside: a hook, drawn with bars
    arc = [(0.14 + 0.021 * math.cos(v), 1.682 + 0.021 * math.sin(v), zb - 0.018) for v in [PI / 2 - k * PI / 5 for k in range(8)]]
    pipe(a, DARK, [(0.14, 1.742, zb - 0.018), *arc], 0.005, 6, 0.0, 1)
    block(a, DARK, (-0.17, 1.690, zb - 0.018), (0.030, 0.060, 0.008), 0.0)
    block(a, DARK, (-0.179, 1.728, zb - 0.018), (0.006, 0.026, 0.008), 0.0)
    block(a, WHITE, (0, 1.32, zb - 0.014), (w - 0.06, 0.60, 0.004), 0.0)
    # --- hook for the strap, a rest behind the unit, charger of the radio with its lamp
    hook = Vector((0.14, 1.585, 0.0))
    pipe(a, STEEL, [(0.14, 1.60, zb - 0.01), (0.14, 1.60, 0.02), hook + Vector((0, -0.012, -0.012)), hook + Vector((0, 0.0, -0.045)), hook + Vector((0, 0.03, -0.055))], 0.009, 8, 0.02, 3)
    block(a, STEEL, (0.14, 1.60, zb - 0.014), (0.05, 0.07, 0.006), 0.0)
    block(a, RUBBER, (0.14, 1.215, 0.105), (0.16, 0.05, 0.03), 0.006)
    r = Vector((-0.17, 1.27, 0.035))
    block(a, DARK, r + Vector((0, -0.075, 0.01)), (0.09, 0.05, 0.075), 0.008)
    block(a, DARK, r + Vector((0, -0.03, 0.045)), (0.09, 0.08, 0.02), 0.006)
    block(a, GREY, r + Vector((0, -0.105, 0.05)), (0.13, 0.012, 0.13), 0.003)
    with a.move('lamp', 'lamp', -Z, tuple(r + Vector((0.032, -0.07, -0.03))), (0, 1)):
        bar(a, GREEN, r + Vector((0.032, -0.07, -0.026)), r + Vector((0.032, -0.07, -0.032)), 0.005, seg=8)
    with a.move('radio', 'static', Y, tuple(r), None):
        hand_radio(a, r)
    a.anchors = {'unit': (0.14, 1.24, -0.1), 'radio': tuple(r + Vector((0, 0.02, -0.04))), 'cabinet': (0, 1.86, zf)}
    return a, {'az': PI, 'el': 0.15, 'dist': 2.4}, {}, {}


LEVER_Z = 0.012


def crane_unit():
    """Box with three levers that hangs from a strap in front of the belly. Counted from its middle in the frame of
    the person who carries it: x to the left hand, y up, z away from the body."""
    a = Equip(origin=(0.0, 0.0, 0.0))
    w, h, d, top = 0.27, 0.08, 0.16, 0.04
    block(a, YELLOW, (0, -0.004, 0), (w, h - 0.008, d), 0.014, 2)
    block(a, DARK, (0, top - 0.002, 0), (w - 0.026, 0.006, d - 0.024), 0.002)
    block(a, RUBBER, (0, -h / 2 - 0.004, 0), (w - 0.06, 0.008, d - 0.05), 0.003)
    for s in (-1, 1):  # bars at both ends that the fingers close around
        pipe(a, RUBBER, [(s * (w / 2 - 0.01), 0.0, -0.062), (s * 0.172, 0.006, -0.05), (s * 0.172, 0.006, 0.05), (s * (w / 2 - 0.01), 0.0, 0.062)], 0.0115, 8, 0.02, 3)
        block(a, STEEL, (s * (w / 2 + 0.002), 0.012, -d / 2 + 0.02), (0.008, 0.024, 0.022), 0.002)
    pipe(a, STEEL, [(-w / 2 + 0.012, 0.03, d / 2 - 0.012), (-w / 2 + 0.012, 0.085, d / 2 + 0.004), (w / 2 - 0.012, 0.085, d / 2 + 0.004), (w / 2 - 0.012, 0.03, d / 2 - 0.012)], 0.006, 6, 0.02, 3)  # guard in front of the levers
    bar(a, RUBBER, (-w / 2 + 0.03, 0.0, d / 2 - 0.004), (-w / 2 + 0.03, 0.0, d / 2 + 0.012), 0.012, seg=10)
    bar(a, RUBBER, (-w / 2 + 0.03, -0.004, d / 2 + 0.008), (-w / 2 + 0.03, 0.105, d / 2 + 0.012), 0.006, seg=8, r2=0.004)  # aerial
    # --- levers: turning the crane to the sides, boom and hook to and fro
    for name, x, axis in (('slew', 0.094, Z), ('boom', -0.044, X), ('hoist', -0.102, X)):
        C = Vector((x, top + 0.004, LEVER_Z))
        turn(a, RUBBER, C, Y, [(0.021, -0.002), (0.021, 0.004), (0.010, 0.016), (0.0075, 0.018)], 14)
        for q in ((-1, 1) if name == 'slew' else ()):  # small arrows beside it
            slab(a, WHITE, [(0.0, -0.005), (0.009 * q, 0.0), (0.0, 0.005)][::q], Y, 0.0, 0.0012, 0, u=X, c=(x + q * 0.026, top + 0.001, LEVER_Z))
        for q in ((-1, 1) if name != 'slew' else ()):
            slab(a, WHITE, [(-0.005, 0.0), (0.005, 0.0), (0.0, -0.009 * q)][::-q], Y, 0.0, 0.0012, 0, u=X, c=(x, top + 0.001, LEVER_Z + q * 0.026))
        with a.move(name, 'lever', axis, tuple(C + Y * 0.006), (-0.38, 0.38)):
            bar(a, STEEL, C + Y * 0.006, C + Y * 0.046, 0.0042, seg=8)
            bar(a, DARK, C + Y * 0.036, C + Y * 0.062, 0.0095, 0.003, 12, r2=0.0115)
    # --- stop, slow and fast, lamp
    s = Vector((0.022, top + 0.001, -0.046))
    torus(a, YELLOW, s + Y * 0.002, Y, 0.024, 0.004, 16, 4)
    with a.move('stop', 'slide', -Y, tuple(s), (0, 0.006)):
        bar(a, RED, s, s + Y * 0.014, 0.010, seg=12)
        bar(a, RED, s + Y * 0.012, s + Y * 0.024, 0.019, 0.005, 18)
    k = Vector((-0.066, top + 0.001, -0.050))
    bar(a, STEEL, k, k + Y * 0.004, 0.017, seg=16)
    with a.move('speed', 'lever', Y, tuple(k), (0, 1.3)):
        bar(a, DARK, k + Y * 0.004, k + Y * 0.014, 0.013, 0.002, 14)
        block(a, WHITE, k + Vector((0, 0.0155, 0.004)), (0.005, 0.005, 0.020), 0.0)
    lamp = Vector((0.076, top + 0.001, -0.054))
    torus(a, STEEL, lamp + Y * 0.001, Y, 0.0075, 0.002, 12, 4)
    with a.move('lamp', 'lamp', Y, tuple(lamp), (0, 1)):
        bar(a, GREEN, lamp, lamp + Y * 0.006, 0.006, 0.002, 10)
    def worn(x, y, z):  # from the frame of the person (WORN in src/hands/carry.js) to that of the unit
        c, s, y, z = math.cos(-0.24), math.sin(-0.24), y - 1.09, z - 0.30
        return (x, y * c + z * s, z * c - y * s)
    # --- strap: over the shoulders of the person, or in a loop over the hook; the radio clipped to it
    def band(pts, out, wide=0.032):
        for p, q in zip(pts, pts[1:]):
            strip(a, DARK, p, q, out, wide, 0.004, edges=True)
    with a.move('strap_worn', 'static', Y, (0, 0.2, -0.12), None):
        for s in (-1, 1):
            band([(s * 0.137, 0.018, -0.060), *[worn(s * x, y, z) for x, y, z in ((0.128, 1.22, 0.205), (0.112, 1.36, 0.172))]], Vector((s * 0.25, 0.25, 1)))
    with a.move('strap_neck', 'static', Y, worn(0, 1.5, 0.0), None):  # close to the eyes of who wears it
        for s in (-1, 1):
            band([worn(s * x, y, z) for x, y, z in ((0.112, 1.36, 0.172), (0.100, 1.46, 0.118), (0.092, 1.525, 0.052))], Vector((s * 0.25, 0.25, 1)))
            band([worn(s * x, y, z) for x, y, z in ((0.092, 1.525, 0.052), (0.086, 1.555, -0.010), (0.060, 1.557, -0.060), (0.030, 1.547, -0.084), (0, 1.544, -0.090))], Vector((s * 0.6, 1.0, -0.3)))
    with a.move('strap_hung', 'static', Y, (0, 0.18, -0.03), None):
        for s in (-1, 1):
            band([(s * 0.137, 0.018, -0.060), (s * 0.120, 0.13, -0.045), (s * 0.060, 0.29, -0.015), (s * 0.018, 0.350, -0.004), (0, 0.354, 0.0)], Vector((s * 0.2, 0.1, 1)))
    with a.move('radio', 'static', Y, (0.120, 0.24, -0.052), None):
        hand_radio(a, (0.120, 0.225, -0.052), -1.0)
    a.anchors = {'slew': (0.094, 0.11, LEVER_Z), 'boom': (-0.044, 0.11, LEVER_Z), 'hoist': (-0.102, 0.11, LEVER_Z), 'stop': (0.022, 0.07, -0.046), 'speed': (-0.066, 0.06, -0.050)}
    return a, {'az': PI, 'el': 0.9, 'dist': 1.2, 'target': (0, 0.05, 0)}, {}, {}


def panel(a):
    """What a sloping panel on the desk of the driller is made of: places on it and the controls that stand there.
    Counted from the top of the desk; whoever works there looks to +X."""
    x0, x1, h0, h1 = -0.175, 0.155, 0.034, 0.092
    k = (h1 - h0) / (x1 - x0)
    N, T = Vector((-k, 1, 0)).normalized(), Vector((1, k, 0)).normalized()  # out of the panel; up along it

    def on(x, z, up=0.0):
        return Vector((x, h0 + (x - x0) * k, z)) + N * up

    def plate(x, z, w, d, mat=DARK, t=0.003):
        block(a, mat, on(x, z, t / 2), (d, t, w), 0.0, xd=T, yd=N)

    def mark(outline, x, z, s=1.0):  # a white sign, drawn with u to the right hand and v up the panel
        slab(a, WHITE, [(-u * s, v * s) for u, v in outline][::-1], N, 0.003, 0.0042, 0, u=-Z, c=on(x, z))

    def case(half, plates):  # rounded front edge for the wrists, sides, sloping top; plates: [middle, depth, width]
        side(a, GREY, [(x0, 0.0), (x1, 0.0), (x1, h1), (x0, h0)], -half, half, 0.008, 2, 0.12)
        bar(a, RUBBER, (x0 - 0.004, h0 - 0.010, -half + 0.02), (x0 - 0.004, h0 - 0.010, half - 0.02), 0.017, 0.006, 10, True)
        for z, w, d in plates:
            plate(-0.012, z, w, d)
        for z in (-half + 0.03, half - 0.03):
            for x in (-0.13, 0.12):
                bolt_at = on(x, z)
                bar(a, STEEL, bolt_at, bolt_at + N * 0.003, 0.006, seg=6)

    def push(name, mat, x, z, r, mushroom=False):
        C = on(x, z, 0.003)
        bar(a, STEEL, C, C + N * 0.006, r + 0.010, 0.003, 18)
        with a.move(name, 'slide', -N, tuple(C), (0, 0.009)):
            if mushroom:
                bar(a, mat, C, C + N * 0.020, r * 0.55, seg=10)
                bar(a, mat, C + N * 0.018, C + N * 0.034, r, 0.008, 18)
            else:
                bar(a, mat, C, C + N * 0.017, r, 0.004, 16)

    def knob(name, x, z, r, rng, ticks):
        """Turning knob with a white stroke; ticks around it."""
        C = on(x, z, 0.003)
        for q in range(ticks):
            ang = rng[0] + (rng[1] - rng[0]) * q / (ticks - 1)
            d = Matrix.Rotation(ang, 3, -N) @ T
            strip(a, WHITE, C + d * (r + 0.008) + N * 0.001, C + d * (r + 0.017) + N * 0.001, N, 0.0035, 0.001)
        bar(a, STEEL, C, C + N * 0.004, r + 0.003, seg=18)
        with a.move(name, 'lever', -N, tuple(C), rng):
            with a.look(ang=25):
                bar(a, RUBBER, C + N * 0.004, C + N * 0.030, r, 0.004, 12)
            strip(a, WHITE, C + T * (r * 0.25) + N * 0.0315, C + T * (r * 0.86) + N * 0.0315, N, 0.004, 0.001)

    def switch(name, x, z, rng):
        """Turning switch: a round foot and a bar that shows where it stands."""
        C = on(x, z, 0.003)
        bar(a, STEEL, C, C + N * 0.005, 0.025, 0.002, 18)
        with a.move(name, 'lever', -N, tuple(C), rng):
            bar(a, DARK, C + N * 0.005, C + N * 0.012, 0.020, 0.002, 16)
            block(a, YELLOW, C + N * 0.022, (0.050, 0.022, 0.015), 0.003, xd=T, yd=N)
            strip(a, WHITE, C + T * 0.006 + N * 0.0336, C + T * 0.022 + N * 0.0336, N, 0.004, 0.001)

    def lamp_at(name, C, mat, r=0.010, n=N):
        C = Vector(C)
        bar(a, STEEL, C, C + n * 0.003, r + 0.004, 0.001, 14)
        with a.move(name, 'lamp', n, tuple(C), (0, 1)):
            bar(a, mat, C, C + n * 0.009, r, 0.003, 12)

    def boot(C, r):
        turn(a, RUBBER, C, N, [(r, 0.0), (r, 0.006), (r * 0.72, 0.012), (r * 0.78, 0.020), (r * 0.50, 0.028), (r * 0.55, 0.036), (0.012, 0.046)], 16)

    return SimpleNamespace(N=N, T=T, on=on, plate=plate, mark=mark, case=case, push=push, knob=knob, switch=switch, lamp_at=lamp_at, boot=boot)


def driller_desk():
    """Control panel on the desk of the driller's cabin. Left the mud pumps and the brake, in the middle two turning
    switches for slips and connection, right the lever of the drawworks and the top drive; beside it a small box with
    three lamps. Counted from the top of the desk; whoever works there looks to +X."""
    a = Equip(origin=(-4.0, 7.77, 4.57), floor=0.0)
    p = panel(a)
    N, T, on, plate, mark, push, knob, switch, lamp_at, boot = p.N, p.T, p.on, p.plate, p.mark, p.push, p.knob, p.switch, p.lamp_at, p.boot
    p.case(0.655, ((-0.425, 0.37, 0.262), (0.0, 0.39, 0.262), (0.425, 0.37, 0.262)))

    # --- one group for the pumps, one for the top drive: start, stop, a knob for the rate, a lamp
    turn_all = (-2.3, 2.3)
    for name, z0, dz in (('pumps', -0.425, 1), ('drive', 0.425, 1)):
        push(name + '_start', GREEN, -0.085, z0 - 0.125 * dz, 0.021)
        push(name + '_stop', RED, -0.080, z0 - 0.035 * dz, 0.026, True)
        knob(name + '_rate', -0.070, z0 + 0.095 * dz, 0.026, turn_all, 9)
        lamp_at(name + '_lamp', on(-0.030, z0 - 0.125 * dz, 0.003), GREEN)
    ring = [(0.020 * math.cos(q * PI / 8), 0.020 * math.sin(q * PI / 8)) for q in range(16)]
    mark(ring, 0.062, -0.525)
    slab(a, DARK, [(0.010, 0.010), (-0.012, 0.0), (0.010, -0.010)], N, 0.0042, 0.0050, 0, u=-Z, c=on(0.062, -0.525))
    mark([(-0.005, 0.022), (-0.005, -0.004), (-0.014, -0.004), (0.0, -0.022), (0.014, -0.004), (0.005, -0.004), (0.005, 0.022)], 0.062, 0.300)  # what turns the string
    for q in (-1, 1):
        mark([(q * 0.018, 0.016), (q * 0.026, 0.0), (q * 0.018, -0.016), (q * 0.014, -0.012), (q * 0.020, 0.0), (q * 0.014, 0.012)][::q], 0.062, 0.300)

    # --- the brake: a lever with a cross grip for the left hand; pushed away it holds
    B = on(0.020, -0.225, 0.0)
    block(a, DARK, on(0.012, -0.225, 0.0025), (0.20, 0.005, 0.10), 0.0, xd=T, yd=N)
    boot(B, 0.040)
    with a.move('brake', 'lever', -Z, tuple(B + Y * 0.012), (-0.40, 0.40)):
        bar(a, STEEL, B + Y * 0.030, B + Y * 0.158, 0.0085, seg=10)
        bar(a, RED, B + Y * 0.163 - Z * 0.062, B + Y * 0.163 + Z * 0.062, 0.0155, 0.005, 12, True)
        bar(a, STEEL, B + Y * 0.143, B + Y * 0.158, 0.014, 0.003, 10)
    # --- the lever of the drawworks for the right hand: pulled up, pushed down, five places
    L = on(0.020, 0.205, 0.0)
    block(a, DARK, on(0.012, 0.205, 0.0025), (0.20, 0.005, 0.10), 0.0, xd=T, yd=N)
    for q, s in ((-1, 1), (1, -1)):  # small arrows: towards the person up, away from him down
        mark([(-0.010, -0.007 * s), (0.010, -0.007 * s), (0.0, 0.010 * s)][::s], 0.012 + q * 0.082, 0.205)
    boot(L, 0.040)
    with a.move('lever', 'lever', Z, tuple(L + Y * 0.012), (-0.50, 0.50)):
        bar(a, STEEL, L + Y * 0.030, L + Y * 0.092, 0.0085, seg=10)
        turn(a, RUBBER, L + Y * 0.080, Y, [(0.012, 0.0), (0.0195, 0.006), (0.0175, 0.030), (0.0195, 0.052), (0.0175, 0.074), (0.0215, 0.098), (0.0205, 0.108), (0.010, 0.114)], 14)
        bar(a, YELLOW, L + Y * 0.190, L + Y * 0.199, 0.0125, 0.003, 12)
    # --- the slips and the connection, between both hands
    switch('slips', -0.080, -0.075, (-0.75, 0.75))
    switch('connection', -0.080, 0.075, (-0.75, 0.75))
    for z in (-0.075, 0.075):
        for q in (-1, 1):
            d = Matrix.Rotation(0.75 * q, 3, -N) @ T
            C = on(-0.080, z, 0.004)
            strip(a, WHITE, C + d * 0.031, C + d * 0.042, N, 0.0035, 0.001)
    for q in (-1, 1):  # two wedges around a pipe; two threads that meet
        mark([(q * 0.006, 0.020), (q * 0.022, 0.020), (q * 0.010, -0.020), (q * 0.006, -0.020)][::-q], 0.030, -0.075)
        mark([(-0.011, q * 0.024), (0.011, q * 0.024), (0.011, q * 0.008), (0.0, q * 0.003), (-0.011, q * 0.008)][::-q], 0.030, 0.075)

    # --- lamps beside the panel: slips set, block at its limit, relief valve open
    bx, bz, bw = 0.03, 0.965, 0.42
    block(a, GREY, (bx, 0.055, bz), (0.10, 0.11, bw), 0.008, 2)
    block(a, DARK, (bx - 0.0505, 0.062, bz), (0.003, 0.074, bw - 0.03), 0.0)
    for name, z, mat in (('lamp_slips', -0.13, YELLOW), ('lamp_limit', 0.0, RED), ('lamp_relief', 0.13, RED)):
        lamp_at(name, (bx - 0.052, 0.075, bz + z), mat, 0.014, -X)
    face = bx - 0.052

    def sign(outline, z):
        slab(a, WHITE, [(-u, v) for u, v in outline][::-1], -X, 0.0, 0.0012, 0, u=-Z, c=(face, 0.041, bz + z))
    for q in (-1, 1):
        sign([(q * 0.004, 0.011), (q * 0.013, 0.011), (q * 0.006, -0.011), (q * 0.004, -0.011)][::-q], -0.13)
    sign([(-0.013, 0.008), (-0.013, 0.012), (0.013, 0.012), (0.013, 0.008)], 0.0)
    sign([(-0.010, -0.010), (0.0, 0.004), (0.010, -0.010)][::-1], 0.0)
    sign([(-0.013, 0.010), (0.0, 0.0), (-0.013, -0.010)], 0.13)
    sign([(0.013, -0.010), (0.0, 0.0), (0.013, 0.010)], 0.13)

    a.anchors = {'pump': tuple(on(-0.080, -0.46, 0.04)), 'pump_rate': tuple(on(-0.070, -0.33, 0.04)), 'brake': tuple(B + Y * 0.19), 'lever': tuple(L + Y * 0.22),
                 'slips': tuple(on(-0.080, -0.075, 0.05)), 'connection': tuple(on(-0.080, 0.075, 0.05)), 'rotation': tuple(on(-0.080, 0.39, 0.04)), 'rotation_rate': tuple(on(-0.070, 0.52, 0.04)), 'lamps': (face, 0.13, bz)}
    return a, {'az': -PI / 2, 'el': 0.75, 'dist': 1.3}, {}, {}


def pipe_panel():
    """Second panel on the desk, at the left hand of the driller (1h.7a): the elevator and its links, the iron roughneck
    with its travel, spinning and tightening, a gauge for the tightening and two lamps."""
    a = Equip(origin=(-4.0, 7.77, 3.70), floor=0.0)
    p = panel(a)
    N, T, on = p.N, p.T, p.on
    p.case(0.205, ((-0.059, 0.254, 0.262), (0.131, 0.114, 0.262)))
    LINKS, ELEVATOR, WRENCH = -0.060, 0.022, 0.125
    for name, z in (('links', LINKS), ('elevator', ELEVATOR), ('roughneck', WRENCH)):
        p.switch(name, -0.085, z, (-0.75, 0.75))
        for q in (-1, 1):
            d = Matrix.Rotation(0.75 * q, 3, -N) @ T
            C = on(-0.085, z, 0.004)
            strip(a, WHITE, C + d * 0.031, C + d * 0.042, N, 0.0035, 0.001)
    # signs: a hanging link that swings out; a ring with its door open; a jaw
    p.mark([(-0.004, 0.022), (0.004, 0.022), (0.004, -0.018), (-0.004, -0.018)][::-1], -0.020, LINKS - 0.008)
    p.mark([(-0.004, 0.022), (0.004, 0.022), (0.028, -0.012), (0.021, -0.016)][::-1], -0.020, LINKS - 0.008)
    ring = [(0.018 * math.cos(PI / 2 + 0.7 + q * (2 * PI - 1.4) / 12), 0.018 * math.sin(PI / 2 + 0.7 + q * (2 * PI - 1.4) / 12)) for q in range(13)]
    inner = [(u * 0.6, v * 0.6) for u, v in ring[::-1]]
    for k in range(12):
        p.mark([ring[k], ring[k + 1], inner[11 - k], inner[12 - k]], -0.020, ELEVATOR)
    p.mark([(-0.020, 0.016), (0.0, 0.016), (0.006, 0.006), (-0.004, 0.006), (-0.004, -0.006), (0.006, -0.006), (0.0, -0.016), (-0.020, -0.016)][::-1], -0.020, WRENCH + 0.007)
    # --- behind the switch of the roughneck: spin, tighten
    p.push('spin', GREEN, 0.040, WRENCH - 0.032, 0.018)
    p.push('tighten', YELLOW, 0.040, WRENCH + 0.038, 0.018)
    p.mark([(-0.016, -0.004), (0.004, -0.004), (0.004, -0.014), (0.018, 0.0), (0.004, 0.014), (0.004, 0.004), (-0.016, 0.004)], 0.088, WRENCH - 0.032)
    for s in (-1, 1):
        p.mark([(s * 0.016, 0.012), (s * 0.016, -0.012), (s * 0.002, 0.0)][::s], 0.088, WRENCH + 0.038)
    # --- gauge of the tightening; lamps: joint tight, stand in the elevator, roughneck at the pipe
    G = on(0.050, -0.128, 0.003)
    gp, ge = dial(a, tuple(G + N * 0.012), N, 0.040, STEEL, WHITE, depth=0.012)
    with a.move('torque', 'needle', -N, gp, (0, 1.5 * PI)):
        pointer(a, RUBBER, gp, N, ge, 0.040)
    p.lamp_at('lamp_tight', on(0.050, -0.058, 0.003), GREEN)
    p.lamp_at('lamp_stand', on(0.050, ELEVATOR, 0.003), GREEN)
    p.lamp_at('lamp_there', on(0.088, WRENCH + 0.003, 0.003), YELLOW)
    a.anchors = {'links': tuple(on(-0.085, LINKS, 0.05)), 'elevator': tuple(on(-0.085, ELEVATOR, 0.05)), 'roughneck': tuple(on(-0.085, WRENCH, 0.05)),
                 'spin': tuple(on(0.040, WRENCH - 0.032, 0.04)), 'tighten': tuple(on(0.040, WRENCH + 0.038, 0.04)), 'torque': tuple(on(0.050, -0.128, 0.05))}
    return a, {'az': -PI / 2, 'el': 0.75, 'dist': 1.05}, {}, {}


def board(a, c, n, w, h, flat=False, face=RUBBER):
    """Sloping panel for somebody who stands in front of it: c = its middle, n = out of it, w and h across and along
    it. Places on it are counted from the middle: u to the right hand, v upwards. flat: only a plate on something else. face: grey is easier to see
    in the shade than black."""
    C, N = Vector(c), Vector(n).normalized()
    T = (Y - N * Y.dot(N)).normalized()
    R = T.cross(N)

    def on(u, v, up=0.0):
        return C + R * u + T * v + N * up

    if not flat:
        block(a, GREY, on(0, 0, -0.045), (w, h, 0.09), 0.010, 2, 0.12, xd=R, yd=T)
        block(a, GREY, on(0, h / 2 + 0.012, 0.0), (w + 0.03, 0.010, 0.14), 0.0, xd=R, yd=T)  # small roof
    block(a, face, on(0, 0, 0.0015), (w - 0.03, h - 0.03, 0.003), 0.0, xd=R, yd=T)
    for s in (-1, 1):
        for q in (-1, 1):
            bar(a, STEEL, on(s * (w / 2 - 0.03), q * (h / 2 - 0.03), 0.003), on(s * (w / 2 - 0.03), q * (h / 2 - 0.03), 0.006), 0.006, seg=6)

    def mark(outline, u, v, s=1.0, mat=WHITE):
        area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(outline, outline[1:] + outline[:1]))
        slab(a, mat, [(x * s, y * s) for x, y in (outline if area > 0 else outline[::-1])], N, 0.0032, 0.0044 + (0.0008 if mat != WHITE else 0), 0, u=R, c=on(u, v))

    def push(name, mat, u, v, r, mushroom=False):
        P = on(u, v, 0.003)
        bar(a, STEEL, P, P + N * 0.006, r + 0.009, 0.003, 18)
        with a.move(name, 'slide', -N, tuple(P), (0, 0.009)):
            if mushroom:
                bar(a, mat, P, P + N * 0.020, r * 0.55, seg=10)
                bar(a, mat, P + N * 0.018, P + N * 0.034, r, 0.008, 18)
            else:
                bar(a, mat, P, P + N * 0.017, r, 0.004, 16)

    def lamp(name, mat, u, v, r=0.012, seg=12):
        P = on(u, v, 0.003)
        bar(a, STEEL, P, P + N * 0.003, r + 0.005, 0.001 if seg > 8 else 0.0, seg + 2)
        with a.move(name, 'lamp', N, tuple(P), (0, 1)):
            bar(a, mat, P, P + N * 0.010, r, 0.003 if seg > 8 else 0.0, seg)

    def gauge(name, u, v, r, band=None):
        gp, ge = dial(a, tuple(on(u, v, 0.016)), N, r, STEEL, WHITE, depth=0.014, up=T)
        if band:  # a yellow arc on the scale between two shares of it
            t = [-0.75 * PI + 1.5 * PI * (band[0] + (band[1] - band[0]) * k / 8) for k in range(9)]
            for p, q in zip(t, t[1:]):
                slab(a, YELLOW, [(math.sin(p) * r * 0.50, math.cos(p) * r * 0.50), (math.sin(q) * r * 0.50, math.cos(q) * r * 0.50), (math.sin(q) * r * 0.63, math.cos(q) * r * 0.63), (math.sin(p) * r * 0.63, math.cos(p) * r * 0.63)][::-1],
                     N, 0.0010, 0.0016, 0, u=R, c=on(u, v, 0.016))
        with a.move(name, 'needle', -N, gp, (0, 1.5 * PI)):
            pointer(a, RUBBER, gp, N, ge, r)

    def knob(name, u, v, r, rng, ticks, mat=RUBBER, line=WHITE):
        """Turning knob with a white stroke; ticks around it."""
        P = on(u, v, 0.003)
        for q in range(ticks):
            d = Matrix.Rotation(rng[0] + (rng[1] - rng[0]) * q / (ticks - 1), 3, -N) @ T
            strip(a, WHITE, P + d * (r + 0.008) + N * 0.001, P + d * (r + 0.019) + N * 0.001, N, 0.004, 0.001)
        bar(a, STEEL, P, P + N * 0.004, r + 0.003, seg=18)
        with a.move(name, 'lever', -N, tuple(P), rng):
            with a.look(ang=25):
                bar(a, mat, P + N * 0.004, P + N * 0.030, r, 0.004, 12)
            strip(a, line, P + T * (r * 0.25) + N * 0.0315, P + T * (r * 0.86) + N * 0.0315, N, 0.004, 0.001)

    return SimpleNamespace(N=N, T=T, R=R, on=on, mark=mark, push=push, lamp=lamp, gauge=gauge, knob=knob)


CONE = [(-0.012, 0.018), (0.012, 0.018), (0.012, 0.010), (0.003, -0.018), (-0.003, -0.018), (-0.012, 0.010)]
STROKE = [(-0.003, -0.010), (0.003, -0.010), (0.003, 0.010), (-0.003, 0.010)]
RING = [(0.010 * math.cos(q * PI / 8), 0.010 * math.sin(q * PI / 8)) for q in range(16)]
DROP = [(0.0, 0.013), (0.006, 0.002), (0.0075, -0.004), (0.005, -0.009), (0.0, -0.011), (-0.005, -0.009), (-0.0075, -0.004), (-0.006, 0.002)]


def start_stop_wash(b, n, u, v):
    """Three buttons in a row with their signs above: start (a stroke), stop (a ring), wash (a drop)."""
    b.push('start' + n, GREEN, u - 0.085, v, 0.021)
    b.push('stop' + n, RED, u, v, 0.026, True)
    b.push('wash' + n, BLUE, u + 0.085, v, 0.021)
    b.mark(STROKE, u - 0.085, v + 0.042)
    b.mark(RING, u, v + 0.047)
    b.mark([(x * 0.6, y * 0.6) for x, y in RING], u, v + 0.047, mat=RUBBER)
    b.mark(DROP, u + 0.085, v + 0.042)


def cone_panel():
    """In front of the cones on tank 1, below eye level: on the right hand the desander, on the left hand the desilter."""
    a = Equip(origin=(4.32, 2.77, 14.52), floor=0.0)
    b = board(a, (0.0, 0.955, 0.0), (0, 0.72, -0.69), 0.62, 0.25)
    for n, u, cones in (('1', 0.155, 1), ('2', -0.155, 3)):
        start_stop_wash(b, n, u, -0.065)
        b.gauge('head' + n, u + 0.030, 0.066, 0.040)
        b.lamp('lamp' + n, GREEN, u - 0.085, 0.030)
        for k in range(cones):
            b.mark(CONE, u - 0.085 + (k - (cones - 1) / 2) * 0.020, 0.080, 1.0 if cones == 1 else 0.62)
    b.mark([(-0.0015, -0.10), (0.0015, -0.10), (0.0015, 0.10), (-0.0015, 0.10)], 0.0, -0.012)
    b.lamp('lamp_plug', YELLOW, 0.0, 0.100, 0.010)
    # two arms to the frame behind, a conduit down to the deck
    for s in (-1, 1):
        member(a, GREY, (s * 0.2, 0.93, 0.05), (s * 0.2, 1.06, 0.17), 0.04, 0.04)
    pipe(a, STEEL, [(0.05, 0.90, 0.03), (0.05, 0.80, 0.06), (0.05, 0.0, 0.10)], 0.014, 6, 0.04, 2)
    bar(a, STEEL, (0.05, 0.0, 0.10), (0.05, 0.012, 0.10), 0.035, seg=8)
    a.anchors = {**{k + n: tuple(b.on(u + du, dv, 0.05)) for n, u in (('1', 0.155), ('2', -0.155)) for k, du, dv in (('start', -0.085, -0.065), ('stop', 0.0, -0.065), ('wash', 0.085, -0.065), ('head', 0.030, 0.066))}}
    return a, {'az': PI, 'el': 0.6, 'dist': 1.1}, {}, {}


def bowl_panel():
    """In front of the centrifuge on tank 3: start, stop and wash, the speed of the bowl and the load of its screw."""
    a = Equip(origin=(-20.40, 2.77, 13.62), floor=0.0)
    b = board(a, (0.0, 1.0, 0.0), (0, 0.72, -0.69), 0.40, 0.29)
    start_stop_wash(b, '', 0.0, -0.085)
    b.gauge('speed', -0.095, 0.070, 0.044)
    b.gauge('load', 0.095, 0.070, 0.044)
    turn_sign = [(0.016 * math.cos(q * PI / 9 + 0.6), 0.016 * math.sin(q * PI / 9 + 0.6)) for q in range(15)]
    for p0, p1 in zip(turn_sign, turn_sign[1:]):  # an arc with a point: it turns
        b.mark([p0, p1, (p1[0] * 0.75, p1[1] * 0.75), (p0[0] * 0.75, p0[1] * 0.75)], -0.095, 0.004, 0.75)
    b.mark([(0.021, -0.004), (0.007, -0.004), (0.014, 0.010)], -0.095, 0.005, 0.75)
    b.mark([(-0.014, -0.009), (0.014, -0.009), (0.009, 0.004), (0.004, 0.004), (0.004, 0.010), (-0.004, 0.010), (-0.004, 0.004), (-0.009, 0.004)], 0.095, 0.005, 0.8)  # a weight
    b.lamp('lamp_bowl', GREEN, 0.0, 0.110)
    b.lamp('lamp_feed', GREEN, 0.0, 0.070)
    b.lamp('lamp_fault', RED, 0.0, 0.030)
    for s in (-1, 1):
        member(a, GREY, (s * 0.12, 0.98, 0.05), (s * 0.12, 1.20, 0.20), 0.04, 0.04)
    pipe(a, STEEL, [(0.05, 0.93, 0.03), (0.05, 0.80, 0.08), (0.05, 0.0, 0.14)], 0.014, 6, 0.04, 2)
    bar(a, STEEL, (0.05, 0.0, 0.14), (0.05, 0.012, 0.14), 0.035, seg=8)
    a.anchors = {'start': tuple(b.on(-0.085, -0.085, 0.05)), 'stop': tuple(b.on(0, -0.085, 0.05)), 'wash': tuple(b.on(0.085, -0.085, 0.05)), 'speed': tuple(b.on(-0.095, 0.07, 0.05)), 'load': tuple(b.on(0.095, 0.07, 0.05))}
    return a, {'az': PI, 'el': 0.6, 'dist': 1.05}, {}, {}


def line_sign(b, points, u, v, w=0.003, s=1.0):
    """A white line on a board through points (u, v), counted from (u, v)."""
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        k = w / 2 / math.hypot(x1 - x0, y1 - y0)
        dx, dy = -(y1 - y0) * k, (x1 - x0) * k
        b.mark([(x0 + dx, y0 + dy), (x0 - dx, y0 - dy), (x1 - dx, y1 - dy), (x1 + dx, y1 + dy)], u, v, s)


def pit_panel():
    """At the rail of the middle tank, for whoever watches the tanks: level and agitator of each tank, one column per
    tank in the order in which they stand there; on the right hand the pump that draws from them."""
    a = Equip(origin=(-4.55, 2.77, 15.22), floor=0.0)
    b = board(a, (0.0, 0.985, 0.0), (0, 0.72, -0.69), 0.68, 0.34)
    HIGH, LAMP, ON, OFF = 0.082, 0.018, -0.034, -0.112
    columns = [('1', -0.245), ('2', -0.095), ('3', 0.055)]
    for n, u in columns:
        b.gauge('level' + n, u, HIGH, 0.044)
        b.lamp('lamp' + n, GREEN, u, LAMP, 0.010)
        b.push('start' + n, GREEN, u, ON, 0.021)
        b.push('stop' + n, RED, u, OFF, 0.025, True)
        for k in range(int(n)):  # one, two, three bars: the number of the tank
            b.mark([(-0.003, -0.008), (0.003, -0.008), (0.003, 0.008), (-0.003, 0.008)], u + (k - (int(n) - 1) / 2) * 0.012, HIGH + 0.064)
        # blades on a shaft: the agitator
        line_sign(b, [(0, 0.016), (0, -0.010)], u + 0.052, LAMP - 0.004)
        line_sign(b, [(-0.014, -0.014), (0, -0.007), (0.014, -0.014)], u + 0.052, LAMP - 0.004, 0.0045)
    b.mark([(-0.0015, -0.145), (0.0015, -0.145), (0.0015, 0.145), (-0.0015, 0.145)], 0.147, -0.005)
    u = 0.232
    b.gauge('flow', u, HIGH, 0.044)
    b.lamp('lamp_pump', GREEN, u, LAMP, 0.010)
    b.lamp('lamp_air', YELLOW, u + 0.060, LAMP, 0.010)
    b.push('pump_start', GREEN, u, ON, 0.021)
    b.push('pump_stop', RED, u, OFF, 0.025, True)
    ring = [(0.017 * math.cos(q * PI / 9), 0.017 * math.sin(q * PI / 9)) for q in range(19)]
    line_sign(b, ring, u - 0.052, LAMP - 0.002)  # a wheel with a point: the pump
    b.mark([(-0.009, 0.010), (-0.009, -0.010), (0.013, 0.0)], u - 0.052, LAMP - 0.002)
    for v, sign in ((ON, STROKE), (OFF, RING)):
        b.mark(sign, -0.318, v)
        if sign is RING:
            b.mark([(x * 0.6, y * 0.6) for x, y in RING], -0.318, v, mat=RUBBER)
    # two arms to the rail behind, a conduit down to the deck beside the line of the mud guns
    for s in (-1, 1):
        member(a, GREY, (s * 0.24, 0.96, 0.05), (s * 0.24, 1.04, 0.18), 0.04, 0.04)
        block(a, GREY, (s * 0.24, 1.07, 0.20), (0.05, 0.062, 0.062), 0.006)
    pipe(a, STEEL, [(0.05, 0.92, 0.03), (0.05, 0.82, 0.11), (0.05, 0.0, 0.12)], 0.014, 6, 0.04, 2)
    bar(a, STEEL, (0.05, 0.0, 0.12), (0.05, 0.012, 0.12), 0.035, seg=8)
    a.anchors = {**{k + n: tuple(b.on(u, v, 0.05)) for n, u in columns for k, v in (('level', HIGH), ('start', ON), ('stop', OFF))}, 'flow': tuple(b.on(u, HIGH, 0.05)), 'pump': tuple(b.on(u, ON, 0.05))}
    return a, {'az': PI, 'el': 0.6, 'dist': 1.15}, {}, {}


def shaker_panel():
    """Beside the shaker, on the side where the deck can be seen: vibrators, feed, angle; next to it a rack with two new screens."""
    a = Equip(origin=(-0.80, 2.77, 14.32), floor=0.0)
    b = board(a, (0.0, 0.985, 0.0), (-0.69, 0.72, 0), 0.44, 0.31)
    b.push('start', GREEN, -0.135, -0.090, 0.021)
    b.push('stop', RED, -0.050, -0.090, 0.026, True)
    b.mark(STROKE, -0.135, -0.048)
    b.mark(RING, -0.050, -0.043)
    b.mark([(x * 0.6, y * 0.6) for x, y in RING], -0.050, -0.043, mat=RUBBER)
    b.gauge('shake', -0.105, 0.075, 0.046)
    b.lamp('lamp_run', GREEN, -0.020, 0.100)
    b.lamp('lamp_over', RED, -0.020, 0.045)
    b.knob('feed', 0.110, 0.078, 0.026, (-1.2, 1.2), 5)
    b.knob('angle', 0.110, -0.072, 0.026, (-0.8, 0.8), 3)
    line_sign(b, [(-0.020, 0), (-0.012, 0.010), (-0.004, -0.010), (0.004, 0.010), (0.012, -0.010), (0.020, 0)], -0.105, 0.009)  # it shakes
    line_sign(b, [(-0.014, 0.014), (-0.014, -0.012), (0.014, -0.012), (0.014, 0.014)], 0.176, 0.078)  # a trough with an arrow into it
    b.mark([(-0.007, 0.004), (0.0, -0.007), (0.007, 0.004)], 0.176, 0.078)
    line_sign(b, [(0, 0.018), (0, 0.004)], 0.176, 0.078)
    line_sign(b, [(-0.018, -0.010), (0.016, 0.006)], 0.176, -0.072, 0.0045)  # a deck whose end goes up and down
    for s in (-1, 1):
        b.mark([(-0.006, 0), (0.006, 0), (0.0, 0.009 * s)], 0.186, -0.072 + (0.013 if s > 0 else -0.010))
    # a post on the deck
    bar(a, GREY, (0.05, 0.0, 0.0), (0.05, 0.93, 0.0), 0.030, seg=10)
    block(a, GREY, (0.05, 0.006, 0.0), (0.18, 0.012, 0.18), 0.003)
    # --- rack with two spare screens on edge, their handles towards the panel: the fine one in front
    zc, low, L, H = -1.05, 0.46, 1.46, 0.51
    for z in (zc - 0.60, zc + 0.60):
        for x in (-0.035, 0.165):
            bar(a, GREY, (x, 0.0, z), (x, low + 0.34, z), 0.018, seg=6)
        block(a, GREY, (0.065, low - 0.02, z), (0.236, 0.036, 0.036), 0.003)
        block(a, GREY, (0.065, 0.006, z), (0.30, 0.012, 0.07), 0.002)
        for x in (-0.035, 0.065, 0.165):
            bar(a, GREY, (x, low, z), (x, low + 0.20, z), 0.012, seg=6)
    for x in (-0.035, 0.165):
        block(a, GREY, (x, 0.16, zc), (0.03, 0.03, 1.20), 0.003)
    for name, x, n, w in (('fine', 0.015, 104, 0.0030), ('coarse', 0.115, 40, 0.0075)):
        with a.move('screen_' + name, 'slide', Y, (x, low, zc), (0, 0.36)):
            for y in (0.0125, H - 0.0125):
                block(a, STEEL, (x, low + y, zc), (0.036, 0.025, L), 0.0)
            for s in (-1, 0, 1):
                block(a, STEEL, (x, low + H / 2, zc + s * (L / 2 - 0.0125)), (0.034, H - 0.05, 0.025), 0.0)
            with a.look(tint=0.45):
                block(a, STEEL, (x, low + H / 2, zc), (0.006, H - 0.05, L - 0.05), 0.0)
            for q in (-1, 1):  # the cloth, seen from both sides
                N = Vector((q, 0, 0))
                with a.look(tint=1.3):
                    wires(a, STEEL, [(Vector((x + q * 0.007, low + 0.025, zc - 0.70 + 1.40 * (i + 0.5) / n)), Vector((x + q * 0.007, low + H - 0.025, zc - 0.70 + 1.40 * (i + 0.5) / n))) for i in range(n)], N, w)
                    m = round(n / 3)
                    wires(a, STEEL, [(Vector((x + q * 0.0075, low + 0.03 + 0.45 * (i + 0.5) / m, zc - 0.705)), Vector((x + q * 0.0075, low + 0.03 + 0.45 * (i + 0.5) / m, zc + 0.705))) for i in range(m)], N, w)
            # a bow handle on the upper edge
            G = Vector((x, low + H, zc + 0.42))
            pipe(a, RED if name == 'fine' else YELLOW, [G - Z * 0.075, G - Z * 0.075 + Y * 0.055, G + Z * 0.075 + Y * 0.055, G + Z * 0.075], 0.010, 8, 0.02, 2)
    a.anchors = {'start': tuple(b.on(-0.135, -0.090, 0.05)), 'stop': tuple(b.on(-0.050, -0.090, 0.05)), 'feed': tuple(b.on(0.110, 0.078, 0.05)), 'angle': tuple(b.on(0.110, -0.072, 0.05)), 'shake': tuple(b.on(-0.105, 0.075, 0.05)),
                 'screens': (0.065, low + H + 0.12, zc + 0.42)}
    return a, {'az': -PI / 2, 'el': 0.55, 'dist': 2.4}, {}, {}


def hopper_panel():
    """At the left front leg of the mixing hopper: how the jet pulls, its pump, the vibrator of the cone."""
    a = Equip(origin=(-27.985, 0.0, 14.225), floor=0.0)
    b = board(a, (0.0, 1.345, 0.0), (0, 0.36, 0.933), 0.36, 0.31)
    b.gauge('draught', -0.080, 0.045, 0.064)
    b.lamp('lamp_run', GREEN, 0.085, 0.020)
    b.push('start', GREEN, 0.045, -0.070, 0.021)
    b.push('stop', RED, 0.125, -0.070, 0.026, True)
    b.mark(STROKE, 0.045, -0.028)
    b.mark(RING, 0.125, -0.023)
    b.mark([(x * 0.6, y * 0.6) for x, y in RING], 0.125, -0.023, mat=RUBBER)
    b.push('shake', YELLOW, -0.120, -0.092, 0.021)
    b.lamp('lamp_shake', YELLOW, -0.045, -0.105)
    line_sign(b, [(-0.020, 0), (-0.012, 0.010), (-0.004, -0.010), (0.004, 0.010), (0.012, -0.010), (0.020, 0)], -0.052, -0.070)  # it shakes
    line_sign(b, [(-0.022, 0.018), (-0.005, -0.004), (-0.005, -0.018)], 0.085, 0.085)  # a cone with an arrow into it: what the gauge and the pump are for
    line_sign(b, [(0.022, 0.018), (0.005, -0.004), (0.005, -0.018)], 0.085, 0.085)
    b.mark([(-0.007, 0.012), (0.0, -0.001), (0.007, 0.012)], 0.085, 0.085)
    # an arm at the leg, a cable down along it
    member(a, GREY, (0.025, 0.98, -0.175), (0.010, 1.30, -0.055), 0.05, 0.03, 0.004, up=X)
    block(a, GREY, (0.012, 1.30, -0.055), (0.12, 0.14, 0.012), 0.002)
    pipe(a, STEEL, [(-0.040, 0.0, -0.085), (-0.040, 0.95, -0.160), (-0.030, 1.23, -0.075)], 0.010, 6, 0.04, 2)
    a.anchors = {'draught': tuple(b.on(-0.080, 0.045, 0.06)), 'start': tuple(b.on(0.045, -0.070, 0.05)), 'stop': tuple(b.on(0.125, -0.070, 0.05)), 'shake': tuple(b.on(-0.120, -0.092, 0.05)), 'lamps': tuple(b.on(0.085, 0.020, 0.05))}
    return a, {'az': 0.0, 'el': 0.45, 'dist': 1.6}, {}, {}


def choke_panel():
    """On the drill floor in front of the driller's cabin: pressure before the chokes, place of the remote choke, narrower, wider."""
    a = Equip(origin=(-3.02, 7.0, 6.0), floor=0.0)
    b = board(a, (0.0, 0.985, 0.0), (0.69, 0.72, 0), 0.46, 0.34)
    b.gauge('before', -0.105, 0.060, 0.080, (0.44, 0.64))
    b.gauge('position', 0.110, 0.078, 0.052)
    b.lamp('lamp_end', RED, -0.012, 0.128)
    LOW = -0.105
    b.push('narrower', GREEN, 0.060, LOW, 0.022)
    b.push('wider', GREEN, 0.160, LOW, 0.022)
    TIP = [(-0.007, 0.007), (-0.007, -0.007), (0.007, 0.0)]
    for u, s in ((0.060, 1), (0.160, -1)):  # points that go together and points that go apart
        for q in (-1, 1):
            b.mark([(x * -q * s, y) for x, y in TIP], u + q * 0.012, LOW + 0.044)
    # a choke seen from the side: a cone in a pipe, over the gauge of its place
    line_sign(b, [(-0.026, 0.012), (0.026, 0.012)], 0.110, 0.004)
    line_sign(b, [(-0.026, -0.012), (0.026, -0.012)], 0.110, 0.004)
    b.mark([(-0.020, 0.006), (-0.020, -0.006), (0.004, 0.0)], 0.110, 0.004)
    # what the big gauge belongs to: the block before the chokes with its three lines
    for q in (-1, 0, 1):
        line_sign(b, [(-0.012, q * 0.012), (0.026, q * 0.012)], -0.105, -0.080)
    b.mark([(-0.022, -0.017), (-0.012, -0.017), (-0.012, 0.017), (-0.022, 0.017)], -0.105, -0.080)
    # post, foot and the hoses that lead below the floor
    bar(a, GREY, (-0.05, 0.0, 0.0), (-0.05, 0.93, 0.0), 0.032, seg=10)
    block(a, GREY, (-0.05, 0.006, 0.0), (0.22, 0.012, 0.26), 0.003)
    for z in (-0.05, 0.05):
        pipe(a, RUBBER, [(-0.05, 0.90, z * 0.6), (-0.10, 0.70, z), (-0.10, 0.0, z)], 0.011, 7, 0.08, 3)
    a.anchors = {'before': tuple(b.on(-0.105, 0.060, 0.06)), 'position': tuple(b.on(0.110, 0.078, 0.06)), 'narrower': tuple(b.on(0.060, LOW, 0.05)), 'wider': tuple(b.on(0.160, LOW, 0.05))}
    return a, {'az': PI / 2, 'el': 0.55, 'dist': 2.2}, {}, {}


def separator_panel():
    """On the lower deck of the production platform, beside the test separator (counted like the platform): lamps of the
    protection, the three valves of the separator on automatic or by hand, valve and choke of the well, inlet valve,
    measurement, reset, and the button that stops everything."""
    a = Equip(origin=(-18.95, 0.0, 5.05), floor=0.0)
    b = board(a, (0.0, 1.02, 0.0), (0, 0.72, -0.69), 0.96, 0.50)
    LAMPS, MID, LOW = 0.185, 0.045, -0.145
    for name, u, mat in (('lamp_pressure', -0.40, RED), ('lamp_level', -0.31, RED), ('lamp_oil', -0.22, RED), ('lamp_water', -0.13, RED), ('lamp_stop', 0.40, RED), ('lamp_ready', 0.27, GREEN), ('lamp_test', 0.14, GREEN)):
        b.lamp(name, mat, u, LAMPS, 0.013)
    # what the lamps mean: a gauge, a level at the top, a drop of oil and a drop of water at the bottom
    b.mark([(x * 0.9, y * 0.9) for x, y in RING], -0.40, LAMPS - 0.032)
    b.mark([(-0.010, -0.002), (0.010, -0.002), (0.010, 0.001), (-0.010, 0.001)], -0.31, LAMPS - 0.026)
    b.mark([(-0.010, -0.012), (0.010, -0.012), (0.010, -0.009), (-0.010, -0.009)], -0.31, LAMPS - 0.028)
    b.mark(DROP, -0.22, LAMPS - 0.032, 0.9, YELLOW)
    b.mark(DROP, -0.13, LAMPS - 0.032, 0.9, BLUE)
    # valves: automatic, shut, half, open
    for name, u, mat in (('gas', -0.36, YELLOW), ('oil', -0.22, STEEL), ('water', -0.08, BLUE)):
        b.knob(name, u, MID, 0.030, (-PI / 3, PI / 3), 4)
        b.mark([(-0.030, -0.004), (0.030, -0.004), (0.030, 0.004), (-0.030, 0.004)], u, MID - 0.062, mat=mat)
    b.gauge('position', 0.10, MID, 0.056)
    b.push('test', GREEN, 0.23, MID, 0.021)
    b.mark([(-0.006, -0.012), (0.010, 0.0), (-0.006, 0.012)], 0.23, MID + 0.045)
    b.push('reset', BLUE, 0.33, MID, 0.021)
    b.mark([(math.cos(t) * r, math.sin(t) * r) for r, ts in ((0.012, [0.4 + 0.5 * k for k in range(11)]), (0.007, [5.4 - 0.5 * k for k in range(11)])) for t in ts], 0.33, MID + 0.045)
    # two pairs of buttons: open (a stroke) and shut (a ring); the well on the left hand, the way into the vessel beside it
    for n, u in (('well', -0.36), ('inlet', -0.14)):
        b.push(n + '_open', GREEN, u - 0.045, LOW, 0.021)
        b.push(n + '_shut', RED, u + 0.045, LOW, 0.021)
        b.mark(STROKE, u - 0.045, LOW + 0.040)
        b.mark(RING, u + 0.045, LOW + 0.040, 0.8)
        b.mark([(x * 0.48, y * 0.48) for x, y in RING], u + 0.045, LOW + 0.040, mat=RUBBER)
    line_sign(b, [(0.0, -0.016), (0.0, 0.016)], -0.36, LOW + 0.045)
    line_sign(b, [(-0.010, 0.006), (0.010, 0.006)], -0.36, LOW + 0.045)
    b.mark([(-0.018, -0.008), (0.018, -0.008), (0.018, 0.008), (-0.018, 0.008)], -0.14, LOW + 0.045)
    TIP = [(-0.007, 0.007), (-0.007, -0.007), (0.007, 0.0)]
    for name, u, s in (('narrower', 0.055, 1), ('wider', 0.145, -1)):
        b.push(name, GREEN, u, LOW, 0.021)
        for q in (-1, 1):
            b.mark([(x * -q * s, y) for x, y in TIP], u + q * 0.012, LOW + 0.042)
    b.mark([(-0.075, -0.075), (0.075, -0.075), (0.075, 0.075), (-0.075, 0.075)], 0.36, LOW + 0.010, mat=YELLOW)
    b.push('stop', RED, 0.36, LOW + 0.010, 0.042, True)
    for x in (-0.36, 0.36):
        bar(a, GREY, (x, 0.0, 0.05), (x, 0.95, 0.05), 0.030, seg=10)
        block(a, GREY, (x, 0.006, 0.05), (0.20, 0.012, 0.22), 0.003)
    block(a, GREY, (0.0, 0.42, 0.05), (0.72, 0.04, 0.04), 0.003)
    for x in (-0.06, 0.0, 0.06):
        pipe(a, RUBBER, [(x, 0.93, 0.05), (x, 0.70, 0.11), (x, 0.0, 0.11)], 0.012, 7, 0.08, 3)
    a.anchors = {n: tuple(b.on(u, v, 0.05)) for n, u, v in (('well', -0.36, LOW), ('choke', 0.10, LOW), ('inlet', -0.14, LOW), ('gas', -0.36, MID), ('oil', -0.22, MID), ('water', -0.08, MID), ('test', 0.23, MID), ('reset', 0.33, MID), ('stop', 0.36, LOW + 0.010), ('lamps', -0.27, LAMPS))}
    return a, {'az': PI, 'el': 0.55, 'dist': 2.4}, {}, {}


def pump_post():
    """Beside each export pump of the production platform (counted like the platform): start and stop, warmth of the bearing,
    shaking, lamps for running, warning and the protection."""
    a = Equip(origin=(0.45, 0.0, -5.34), floor=0.0)
    b = board(a, (0.0, 1.06, 0.0), (0, 0.72, 0.69), 0.44, 0.36)
    TOP, MID, LOW = 0.075, -0.035, -0.115
    b.gauge('heat', -0.105, TOP, 0.058, (0.71, 0.96))
    b.gauge('shake', 0.105, TOP, 0.058, (0.5, 0.96))
    # a thermometer; a line that shakes
    b.mark([(-0.0025, 0.0), (0.0025, 0.0), (0.0025, 0.022), (-0.0025, 0.022)], 0.0, TOP + 0.022)
    b.mark([(x * 0.55, y * 0.55) for x, y in RING], 0.0, TOP + 0.019)
    for k in range(4):
        b.mark([(-0.0015, -0.004 - 0.008 * (k in (1, 2))), (0.0015, -0.004 - 0.008 * (k in (1, 2))), (0.0015, 0.004 + 0.008 * (k in (1, 2))), (-0.0015, 0.004 + 0.008 * (k in (1, 2)))], -0.0105 + 0.007 * k, TOP - 0.030)
    for name, u, mat in (('lamp_run', -0.09, GREEN), ('lamp_warn', 0.0, YELLOW), ('lamp_trip', 0.09, RED)):
        b.lamp(name, mat, u, MID, 0.012)
    b.push('start', GREEN, -0.09, LOW, 0.022)
    b.push('stop', RED, 0.09, LOW, 0.028, True)
    b.mark(STROKE, -0.09 - 0.045, LOW)
    b.mark(RING, 0.09 + 0.052, LOW, 0.8)
    b.mark([(x * 0.48, y * 0.48) for x, y in RING], 0.09 + 0.052, LOW, mat=RUBBER)
    bar(a, GREY, (0.0, 0.0, -0.05), (0.0, 0.98, -0.05), 0.036, seg=12)
    block(a, GREY, (0.0, 0.006, -0.05), (0.24, 0.012, 0.24), 0.003)
    pipe(a, RUBBER, [(0.07, 0.96, -0.05), (0.07, 0.72, -0.12), (0.07, 0.16, -0.12), (0.07, 0.12, -0.34)], 0.011, 7, 0.08, 3)
    a.anchors = {n: tuple(b.on(u, v, 0.05)) for n, u, v in (('heat', -0.105, TOP), ('shake', 0.105, TOP), ('start', -0.09, LOW), ('stop', 0.09, LOW), ('lamps', 0.0, MID))}
    return a, {'az': 0.0, 'el': 0.5, 'dist': 1.6}, {}, {}


def meter_panel():
    """In front of the oil meters (counted like the platform): both readings, the pressure where the pipeline begins, and the
    switch that sends the oil through one meter, the other, or both in turn."""
    a = Equip(origin=(-9.60, 0.0, -10.36), floor=0.0)
    b = board(a, (0.0, 1.04, 0.0), (0, 0.72, 0.69), 0.84, 0.36)
    TOP, LOW = 0.045, -0.095
    for name, u in (('meter1', -0.31), ('meter2', -0.14), ('line', 0.05)):
        b.gauge(name, u, TOP, 0.066)
    b.lamp('lamp_first', GREEN, -0.31, LOW, 0.013)
    b.lamp('lamp_second', GREEN, -0.14, LOW, 0.013)
    b.lamp('lamp_differ', YELLOW, -0.225, LOW, 0.013)
    one = lambda u, v, s=1.0: b.mark(STROKE, u, v, s)  # noqa: E731
    one(-0.31, LOW - 0.036)
    one(-0.146, LOW - 0.036)
    one(-0.134, LOW - 0.036)
    b.mark([(-0.012, -0.0095), (0.012, 0.0065), (0.012, 0.0095), (-0.012, -0.0065)], -0.225, LOW - 0.036)  # not equal
    b.mark([(-0.010, 0.003), (0.010, 0.003), (0.010, 0.006), (-0.010, 0.006)], -0.225, LOW - 0.036)
    b.mark([(-0.010, -0.006), (0.010, -0.006), (0.010, -0.003), (-0.010, -0.003)], -0.225, LOW - 0.036)
    line_sign(b, [(-0.028, 0.0), (0.028, 0.0)], 0.05, LOW + 0.010)
    line_sign(b, [(0.014, 0.010), (0.028, 0.0), (0.014, -0.010)], 0.05, LOW + 0.010)
    u, v = 0.28, 0.0
    b.knob('selector', u, v, 0.036, (-PI / 3, PI / 3), 3)
    one(u - 0.074, v + 0.040)
    one(u + 0.068, v + 0.040)
    one(u + 0.080, v + 0.040)
    one(u - 0.018, v + 0.078)  # one meter after the other
    one(u + 0.012, v + 0.078)
    one(u + 0.024, v + 0.078)
    line_sign(b, [(-0.010, 0.0), (0.004, 0.0)], u, v + 0.078)
    for x in (-0.32, 0.32):
        bar(a, GREY, (x, 0.0, -0.05), (x, 0.97, -0.05), 0.030, seg=10)
        block(a, GREY, (x, 0.006, -0.05), (0.20, 0.012, 0.22), 0.003)
    block(a, GREY, (0.0, 0.42, -0.05), (0.64, 0.04, 0.04), 0.003)
    for x in (-0.03, 0.03):
        pipe(a, RUBBER, [(x, 0.95, -0.05), (x, 0.72, -0.11), (x, 0.16, -0.11), (x, 0.14, -0.36)], 0.011, 7, 0.08, 3)
    a.anchors = {n: tuple(b.on(p, q, 0.05)) for n, p, q in (('meter1', -0.31, TOP), ('meter2', -0.14, TOP), ('line', 0.05, TOP), ('selector', u, v), ('lamps', -0.225, LOW))}
    return a, {'az': 0.0, 'el': 0.5, 'dist': 2.0}, {}, {}


FLASH = [(0.004, 0.016), (-0.008, -0.002), (-0.001, -0.002), (-0.004, -0.016), (0.008, 0.002), (0.001, 0.002)]


def compressor_panel():
    """In front of the first gas compressor of the production platform (counted like the platform): the alarm lamps in a row, the
    first of them with a mark; flow, pressures, warmth, shaking and oil; oil pump, motor, valves, line back, second fan, and the
    two buttons of the protection."""
    a = Equip(origin=(-14.65, 7.0, -8.90), floor=7.0)
    b = board(a, (0.0, 1.05, 0.0), (0, 0.72, -0.69), 1.28, 0.64)
    TILE, DIAL, LAMP, LOW = 0.262, 0.098, -0.062, -0.150
    SIGN = LOW - 0.082
    # alarm lamps: a level at the top, a thermometer, a drop, a shaft in its bearing, a wave, a stop
    U = [-0.50 + 0.20 * k for k in range(6)]
    for name, u in zip(('level', 'hot', 'oil', 'bearing', 'flow', 'stopped'), U):
        slab(a, GREY, [(-0.085, -0.034), (0.085, -0.034), (0.085, 0.034), (-0.085, 0.034)], b.N, 0.0031, 0.0037, 0, u=b.R, c=b.on(u, TILE))
        b.lamp('lamp_' + name, RED if name == 'stopped' else YELLOW, u - 0.030, TILE, 0.021)
        b.lamp('first_' + name, WHITE, u + 0.070, TILE + 0.020, 0.007, 8)
    S = [u + 0.026 for u in U]
    line_sign(b, [(-0.016, 0.014), (-0.016, -0.016), (0.016, -0.016), (0.016, 0.014)], S[0], TILE)
    b.mark([(-0.013, -0.013), (0.013, -0.013), (0.013, 0.006), (-0.013, 0.006)], S[0], TILE, mat=BLUE)
    b.mark([(-0.003, -0.008), (0.003, -0.008), (0.003, 0.018), (-0.003, 0.018)], S[1], TILE)
    b.mark([(x * 0.6, y * 0.6 - 0.012) for x, y in RING], S[1], TILE)
    b.mark(DROP, S[2], TILE, 1.4)
    line_sign(b, [(0.017 * math.cos(q * PI / 6), 0.017 * math.sin(q * PI / 6)) for q in range(13)], S[3], TILE)
    b.mark([(x * 0.8, y * 0.8) for x, y in RING], S[3], TILE)
    line_sign(b, [(-0.018 + 0.004 * k, 0.010 * math.sin(k * 1.4)) for k in range(10)], S[4], TILE)
    b.mark([(0.016 * math.cos(PI / 8 + q * PI / 4), 0.016 * math.sin(PI / 8 + q * PI / 4)) for q in range(8)], S[5], TILE, mat=RED)
    # gauges: flow, inlet, outlet, gas behind the cooler, bearing, vibration, oil; yellow where an alarm begins
    for name, u, r, band in (('flow', -0.515, 0.068, (0.0, 0.387)), ('in', -0.345, 0.052, None), ('out', -0.215, 0.052, None), ('gas', -0.045, 0.052, (0.583, 1.0)), ('heat', 0.125, 0.052, (0.625, 1.0)), ('shake', 0.295, 0.052, (0.5, 1.0)), ('oil', 0.465, 0.052, (0.0, 0.5))):
        b.gauge(name, u, DIAL, r, band)
    TIP = [(-0.007, 0.007), (-0.007, -0.007), (0.007, 0.0)]
    G = DIAL - 0.082
    b.mark([(-0.022, -0.0016), (0.008, -0.0016), (0.008, 0.0016), (-0.022, 0.0016)], -0.515, G - 0.014)
    b.mark(TIP, -0.500, G - 0.014)
    for u, s in ((-0.345, -1), (-0.215, 1)):  # towards the machine, away from it
        b.mark([(-0.011, -0.011), (0.011, -0.011), (0.011, 0.011), (-0.011, 0.011)], u - s * 0.008, G)
        b.mark(TIP, u + s * 0.016 if s > 0 else u - 0.016, G)
    for k in range(4):  # the fins of the cooler
        b.mark([(-0.0014, -0.010), (0.0014, -0.010), (0.0014, 0.010), (-0.0014, 0.010)], -0.057 + 0.008 * k, G)
    b.mark([(-0.003, -0.002), (0.003, -0.002), (0.003, 0.014), (-0.003, 0.014)], 0.125, G)
    b.mark([(x * 0.6, y * 0.6 - 0.006) for x, y in RING], 0.125, G)
    line_sign(b, [(-0.018 + 0.006 * k, 0.009 * (-1) ** k) for k in range(7)], 0.295, G)
    b.mark(DROP, 0.465, G, 1.0)
    # below: lamp, switch or button, and what it is for
    at = {'pump': -0.555, 'start': -0.425, 'stop': -0.325, 'inlet': -0.185, 'back': -0.040, 'outlet': 0.105, 'fan': 0.245, 'ack': 0.400, 'reset': 0.530}
    for name, lamp, mat in (('pump', 'lamp_oil_run', GREEN), ('start', 'lamp_run', GREEN), ('inlet', 'lamp_inlet', GREEN), ('outlet', 'lamp_outlet', GREEN), ('fan', 'lamp_fan', GREEN), ('reset', 'lamp_reset', RED)):
        b.lamp(lamp, mat, at[name], LAMP, 0.011)
    for name in ('pump', 'inlet', 'outlet', 'fan'):
        b.knob(name, at[name], LOW, 0.030, (-PI / 4, PI / 4), 2)
    b.knob('back', at['back'], LOW, 0.032, (-PI / 3, PI / 3), 4)
    b.push('start', GREEN, at['start'], LOW, 0.024)
    b.push('stop', RED, at['stop'], LOW, 0.030, True)
    b.push('ack', GREY, at['ack'], LOW, 0.024)
    b.push('reset', BLUE, at['reset'], LOW, 0.024)
    b.mark(DROP, at['pump'], SIGN, 1.3)
    b.mark(STROKE, at['start'], SIGN)
    b.mark(RING, at['stop'], SIGN, 0.9)
    b.mark([(x * 0.48, y * 0.48) for x, y in RING], at['stop'], SIGN, 0.9, mat=RUBBER)
    for name, s in (('inlet', -1), ('outlet', 1)):  # a machine and an arrow into it or out of it
        b.mark([(-0.010, -0.012), (0.010, -0.012), (0.010, 0.012), (-0.010, 0.012)], at[name] - s * 0.014, SIGN)
        b.mark(TIP, at[name] + (0.018 if s > 0 else -0.014), SIGN)
    b.mark([(-0.010, -0.012), (0.010, -0.012), (0.010, 0.004), (-0.010, 0.004)], at['back'], SIGN)  # around the machine, back to its inlet
    line_sign(b, [(0.016, -0.004), (0.026, -0.004), (0.026, 0.016), (-0.026, 0.016), (-0.026, -0.002)], at['back'], SIGN)
    b.mark([(-0.007, 0.006), (0.0, -0.006), (0.007, 0.006)], at['back'] - 0.026, SIGN - 0.006)
    for k in range(4):  # blades
        t = PI * k / 2 + 0.3
        b.mark([(0.0, 0.0), (0.017 * math.cos(t), 0.017 * math.sin(t)), (0.017 * math.cos(t + 0.8), 0.017 * math.sin(t + 0.8))], at['fan'], SIGN)
    b.mark([(0.019 * math.cos(t), 0.010 * math.sin(t)) for t in [q * PI / 8 for q in range(16)]], at['ack'], SIGN)  # an eye
    b.mark([(x * 0.55, y * 0.55) for x, y in RING], at['ack'], SIGN, mat=RUBBER)
    b.mark([(math.cos(t) * r, math.sin(t) * r) for r, ts in ((0.015, [0.4 + 0.5 * k for k in range(11)]), (0.009, [5.4 - 0.5 * k for k in range(11)])) for t in ts], at['reset'], SIGN)
    for x in (-0.48, 0.48):
        bar(a, GREY, (x, 0.0, 0.05), (x, 0.95, 0.05), 0.032, seg=10)
        block(a, GREY, (x, 0.006, 0.05), (0.20, 0.012, 0.22), 0.003)
    block(a, GREY, (0.0, 0.42, 0.05), (0.96, 0.04, 0.04), 0.003)
    for x in (-0.09, -0.03, 0.03, 0.09):  # cables to the skid, below a ramp
        pipe(a, RUBBER, [(x, 0.94, 0.05), (x, 0.70, 0.11), (x, 0.03, 0.11), (x, 0.03, 0.30)], 0.012, 7, 0.08, 3)
    block(a, YELLOW, (0.0, 0.020, 0.68), (0.34, 0.040, 0.96), 0.016)
    a.anchors = {n: tuple(b.on(u, v, 0.05)) for n, u, v in (('flow', -0.515, DIAL), ('in', -0.345, DIAL), ('out', -0.215, DIAL), ('gas', -0.045, DIAL), ('heat', 0.125, DIAL), ('shake', 0.295, DIAL), ('oil', 0.465, DIAL), ('tiles', 0.0, TILE), *((k, u, LOW) for k, u in at.items() if k != 'back'), ('back_knob', at['back'], LOW))}
    return a, {'az': PI, 'el': 0.55, 'dist': 2.6}, {}, {}


BOW = [[(-0.016, 0.010), (-0.016, -0.010), (0.0, 0.0)], [(0.016, -0.010), (0.016, 0.010), (0.0, 0.0)]]  # sign of a valve


def well_panel():
    """Cabinet at the west end of the well bay (counted like the platform). In the middle the part of the first well: lamps,
    gauges, a line with its valves up to the two headers, switches, the red button. Left and right a gauge for each of the others."""
    a = Equip(origin=(-20.2, 0.0, 0.0), floor=0.0)
    F, W = 0.40, 4.0
    block(a, GREY, (0.0, 1.135, 0.0), (2 * F, 2.03, W), 0.014, 2, 0.4)
    block(a, RUBBER, (0.0, 0.06, 0.0), (2 * F - 0.10, 0.12, W - 0.10))
    block(a, GREY, (0.05, 2.165, 0.0), (2 * F + 0.16, 0.03, W + 0.06), 0.004)  # roof
    for z in (-1.36, -0.72, 0.72, 1.36):  # doors below, seams beside the panel
        block(a, RUBBER, (F + 0.001, 1.13, z), (0.004, 1.96, 0.008))
    for z in (-1.10, 1.10):
        for k in range(5):  # slots for air
            block(a, RUBBER, (F + 0.001, 0.34 + 0.035 * k, z), (0.004, 0.010, 0.30))
    for z in (-0.78, 0.66):
        grip(a, STEEL, (F, 0.62, z), X, Y, 0.16)
    side(a, GREY, [(F - 0.02, 1.02), (F + 0.21, 1.05), (F + 0.05, 1.69), (F - 0.02, 1.72)], -0.655, 0.655, 0.0)  # what carries the board
    b = board(a, (F + 0.14, 1.38, 0.0), (0.97, 0.243, 0), 1.34, 0.72, face=RUBBER)
    TILE, DIAL, LINE, LAMP, LOW = 0.290, 0.145, -0.040, -0.110, -0.185
    # lamps: pressure high and low, oil, cold, stopped by the button
    U = [-0.48 + 0.21 * k for k in range(5)]
    for name, u in zip(('high', 'low', 'oil', 'cold', 'stopped'), U):
        slab(a, GREY, [(-0.085, -0.034), (0.085, -0.034), (0.085, 0.034), (-0.085, 0.034)], b.N, 0.0031, 0.0037, 0, u=b.R, c=b.on(u, TILE))
        b.lamp('lamp_' + name, RED if name == 'stopped' else YELLOW, u - 0.036, TILE, 0.021)
        s = u + 0.034
        if name in ('high', 'low'):  # an arrow against a line
            q = 1 if name == 'high' else -1
            b.mark([(-0.018, q * 0.019 - 0.0018), (0.018, q * 0.019 - 0.0018), (0.018, q * 0.019 + 0.0018), (-0.018, q * 0.019 + 0.0018)], s, TILE)
            b.mark([(-0.010, 0.0), (0.010, 0.0), (0.0, q * 0.014)], s, TILE)
            b.mark([(-0.003, -q * 0.018), (0.003, -q * 0.018), (0.003, 0.0), (-0.003, 0.0)], s, TILE)
        elif name == 'oil':
            b.mark(DROP, s, TILE, 1.5)
        elif name == 'cold':  # a star of frost
            for k in range(3):
                d = (math.cos(PI * k / 3), math.sin(PI * k / 3))
                line_sign(b, [(-0.020 * d[0], -0.020 * d[1]), (0.020 * d[0], 0.020 * d[1])], s, TILE)
        else:
            b.mark([(0.019 * math.cos(PI / 8 + q * PI / 4), 0.019 * math.sin(PI / 8 + q * PI / 4)) for q in range(8)], s, TILE, mat=RED)
    # gauges: control oil, before and behind the choke, warmth; yellow where a lamp comes on
    G = [-0.465, -0.155, 0.155, 0.465]
    for name, u, band in zip(('oil', 'before', 'after', 'warm'), G, ((0.0, 0.6), None, (0.5, 1.0), (0.0, 0.45))):
        b.gauge(name, u, DIAL, 0.082, band)
        v = DIAL - 0.092
        if name == 'oil':
            b.mark(DROP, u + 0.105, v + 0.02, 1.4)
        elif name == 'warm':
            b.mark([(-0.003, -0.002), (0.003, -0.002), (0.003, 0.018), (-0.003, 0.018)], u + 0.105, v + 0.02)
            b.mark([(x * 0.7, y * 0.7 - 0.006) for x, y in RING], u + 0.105, v + 0.02)
        else:  # the narrow place, and the side that is measured
            q = -1 if name == 'before' else 1
            for w in (-1, 1):
                b.mark([(-0.022, w * 0.012), (-0.006, w * 0.004), (0.006, w * 0.004), (0.022, w * 0.012), (0.022, w * 0.015), (-0.022, w * 0.015)], u + 0.112, v + 0.02)
            b.mark([(x * 0.40, y * 0.40) for x, y in RING], u + 0.112 + q * 0.016, v + 0.02, mat=YELLOW)
    # the way of the oil as a line: up from the depth, through three valves and the choke, to the large or to the small header
    at = {'pump': -0.590, 'deep': -0.455, 'master': -0.335, 'wing': -0.215, 'main': 0.035, 'test': 0.155, 'inject': 0.290, 'reset': 0.420, 'stop': 0.565}
    u0, u1 = at['deep'] - 0.035, at['test'] + 0.050

    def run(points):
        line_sign(b, points, 0.0, 0.0, 0.004)
    run([(u0, LINE - 0.030), (u0, LINE), (u1, LINE)])
    b.mark(DROP, at['pump'], LINE, 1.6)
    for n in ('deep', 'master', 'wing'):
        for part in BOW:
            b.mark(part, at[n], LINE, 1.25)
    c = -0.090  # choke
    for w in (-1, 1):
        b.mark([(-0.020, w * 0.016), (-0.004, w * 0.004), (0.004, w * 0.004), (0.020, w * 0.016)], c, LINE)
    for n, s in (('main', 1.5), ('test', 0.95)):
        run([(at[n], LINE), (at[n], LINE + 0.022)])
        b.mark([(x * s, y * s) for x, y in RING], at[n], LINE + 0.022)
        b.mark([(x * s * 0.62, y * s * 0.62) for x, y in RING], at[n], LINE + 0.022, mat=RUBBER)
    b.mark(DROP, at['inject'] - 0.012, LINE, 1.3)
    b.mark([(-0.003, -0.012), (0.003, -0.012), (0.003, 0.012), (-0.003, 0.012)], at['inject'] + 0.018, LINE)
    b.mark([(-0.012, -0.003), (0.012, -0.003), (0.012, 0.003), (-0.012, 0.003)], at['inject'] + 0.018, LINE)
    b.mark([(math.cos(t) * r, math.sin(t) * r) for r, ts in ((0.017, [0.4 + 0.5 * k for k in range(11)]), (0.010, [5.4 - 0.5 * k for k in range(11)])) for t in ts], at['reset'], LINE)
    b.mark(RING, at['stop'], LINE, 1.1)
    b.mark([(x * 0.48, y * 0.48) for x, y in RING], at['stop'], LINE, 1.1, mat=RUBBER)
    for n in ('pump', 'deep', 'master', 'wing', 'main', 'test', 'inject'):
        b.lamp('lamp_' + ('run' if n == 'pump' else n), GREEN, at[n], LAMP, 0.011)
        b.knob(n, at[n], LOW, 0.032, (-PI / 4, PI / 4), 2)
    b.lamp('lamp_reset', RED, at['reset'], LAMP, 0.011)
    b.push('reset', BLUE, at['reset'], LOW, 0.026)
    b.push('stop', RED, at['stop'], LOW + 0.004, 0.038, True)
    b.lamp('lamp_ready', GREEN, 0.575, TILE, 0.015)
    # hand pump below the board, for the day when there is no power
    block(a, GREY, (F + 0.05, 0.82, 0.0), (0.10, 0.07, 0.34), 0.006)
    bar(a, STEEL, (F + 0.06, 0.84, 0.10), (F + 0.06, 0.93, 0.10), 0.022, 0.003, 12)
    bar(a, STEEL, (F + 0.06, 0.915, 0.10), (F + 0.10, 0.86, -0.24), 0.009, seg=7)
    bar(a, RED, (F + 0.085, 0.877, -0.14), (F + 0.10, 0.86, -0.25), 0.014, 0.003, 10)
    # the other wells: a gauge and a lamp each
    for z in (1.66, 1.02, -0.90, -1.28, -1.66):
        block(a, RUBBER, (F + 0.002, 1.45, z), (0.006, 0.42, 0.30), 0.0)
        gp, ge = dial(a, (F + 0.020, 1.52, z), X, 0.072, STEEL, WHITE, depth=0.016)
        with a.look(ang=25):
            pointer(a, RUBBER, gp, X, ge, 0.072)
        bar(a, STEEL, (F + 0.005, 1.345, z), (F + 0.009, 1.345, z), 0.017, seg=12)
        bar(a, GREEN, (F + 0.005, 1.345, z), (F + 0.016, 1.345, z), 0.012, 0.002, 10)
    for k in range(6):  # thin pipes up to the wells
        z = -1.65 + 0.66 * k
        bar(a, STEEL, (0.0, 2.17, z), (0.0, 2.21, z), 0.034, 0.005, 8)
    a.anchors = {n: tuple(b.on(u, v, 0.05)) for n, u, v in (*((k, u, DIAL) for k, u in zip(('oil', 'before', 'after', 'warm'), G)), ('lamps', 0.0, TILE), *((k, u, LOW) for k, u in at.items()))}
    return a, {'az': PI / 2, 'el': 0.18, 'dist': 2.9}, {}, {}


def switchboard():
    """Cabinets in the switch house: two generators, between them the busbar with the synchroscope, the third generator
    (locked for repair), lights and cabins, the drives of the mud pumps, of the top drive and of the drawworks."""
    a = Equip(origin=(-29.0, HOUSE['floor'], 0.0), floor=0.0)
    z0, z1, H = HOUSE['boards'], HOUSE['front'], 2.08
    at = {n: x + 29.0 for n, x, w in CABINETS}
    GAUGE, KNOB, LOW, LAMP = 1.62, 1.29, 1.06, 1.82  # heights above the floor
    for n, x, w in CABINETS:
        x += 29.0
        block(a, GREY, (x, H / 2 + 0.05, (z0 + z1) / 2 - 0.01), (w - 0.006, H - 0.10, z1 - z0 - 0.02), 0.008, 1, 0.3)
        block(a, DARK, (x, 0.05, (z0 + z1) / 2 - 0.02), (w - 0.006, 0.10, z1 - z0 - 0.06), 0.0)
        doors = 1 if w <= 0.92 else 2
        dw = (w - 0.02) / doors
        for k in range(doors):  # doors with hinges, a handle and slots for the air
            u = x - w / 2 + 0.01 + dw * (k + 0.5)
            block(a, WHITE, (u, 1.42, z1 - 0.008), (dw - 0.012, 1.24, 0.024), 0.007)
            block(a, WHITE, (u, 0.45, z1 - 0.008), (dw - 0.012, 0.64, 0.024), 0.007)
            for q in range(6):
                block(a, DARK, (u, 0.26 + 0.045 * q, z1 + 0.005), (dw * 0.55, 0.018, 0.006), 0.0)
            s = -1 if k else 1
            block(a, STEEL, (u + s * (dw / 2 - 0.045), 0.70, z1 + 0.010), (0.022, 0.11, 0.012), 0.003)
            for y in (0.22, 0.68, 0.90, 1.94):
                bar(a, STEEL, (u - s * (dw / 2 - 0.006), y - 0.03, z1 + 0.008), (u - s * (dw / 2 - 0.006), y + 0.03, z1 + 0.008), 0.008, seg=6)
        b0 = board(a, (x, 0.60, z1 + 0.005), Z, 0.01, 0.01, True)
        tri = [(-0.042, -0.026), (0.042, -0.026), (0.0, 0.047)]
        b0.mark(tri, 0.0, 0.0, mat=YELLOW)
        b0.mark(FLASH, 0.0, -0.004, 1.1, mat=RUBBER)
    f = z1 + 0.005

    def plate(n, w, y0=0.96, y1=1.93):
        c = (y0 + y1) / 2
        b = board(a, (at[n], c, f), Z, w, y1 - y0, True)
        return b, lambda y: y - c

    # --- one cabinet for each generator, both alike
    for n in ('A', 'B'):
        b, v = plate(n, 0.70)
        _n = '_' + n.lower()
        for name, u, mat in (('lamp_run', -0.24, GREEN), ('lamp_on', -0.08, GREEN), ('lamp_warn', 0.08, YELLOW), ('lamp_trip', 0.24, RED)):
            b.lamp(name + _n, mat, u, v(LAMP), 0.014)
        b.gauge('load' + _n, -0.17, v(GAUGE), 0.092, (0.80, 0.97))
        b.gauge('heat' + _n, 0.17, v(GAUGE), 0.092, (0.70, 0.84))
        b.mark(FLASH, -0.17, v(GAUGE) - 0.122, 0.9)
        b.mark([(-0.0025, -0.012), (0.0025, -0.012), (0.0025, 0.012), (-0.0025, 0.012)], 0.17, v(GAUGE) - 0.122)
        b.mark([(math.cos(t) * 0.006, math.sin(t) * 0.006) for t in [q * PI / 5 for q in range(10)]], 0.17, v(GAUGE) - 0.134)
        b.knob('knob' + _n, -0.17, v(KNOB), 0.036, (-0.7 * PI, 0.7 * PI), 7, GREY, RUBBER)
        b.knob('switch' + _n, 0.17, v(KNOB), 0.048, (-PI / 4, PI / 4), 2, GREY, RUBBER)
        for s, u in ((-1, -0.040), (1, 0.040)):  # slower and faster: a small and a large triangle
            b.mark([(-0.007 * (1.4 if s > 0 else 0.8), -0.006), (0.007 * (1.4 if s > 0 else 0.8), -0.006), (0.0, 0.010 * (1.3 if s > 0 else 0.8))], -0.17 + u * 1.5, v(KNOB) - 0.052)
        b.mark(RING, 0.17 - 0.050, v(KNOB) + 0.062, 0.8)
        b.mark([(x * 0.38, y * 0.38) for x, y in RING], 0.17 - 0.050, v(KNOB) + 0.062, mat=RUBBER)
        b.mark(STROKE, 0.17 + 0.050, v(KNOB) + 0.062)
        b.push('start' + _n, GREEN, -0.215, v(LOW), 0.024)
        b.push('stop' + _n, RED, -0.115, v(LOW), 0.024)
        b.mark(STROKE, -0.215, v(LOW) + 0.046)
        b.mark(RING, -0.115, v(LOW) + 0.046, 0.8)
        b.mark([(x * 0.48, y * 0.48) for x, y in RING], -0.115, v(LOW) + 0.046, mat=RUBBER)
        for k in range(1 if n == 'A' else 2):  # its number as strokes
            b.mark([(-0.005, -0.022), (0.005, -0.022), (0.005, 0.022), (-0.005, 0.022)], 0.17 + 0.026 * k, v(LOW), mat=YELLOW)
    # --- busbar: synchroscope with a needle that goes all the way round, frequency, leakage
    b, v = plate('S', 0.70)
    P, r = b.on(0.0, v(1.60), 0.018), 0.145
    gp, ge = dial(a, tuple(P), Z, r, STEEL, WHITE, ticks=12, sweep=2 * PI * 11 / 12, depth=0.016, up=Y)
    t = [math.radians(-26 + 52 * k / 8) for k in range(9)]  # where the switch may close
    for p, q in zip(t, t[1:]):
        slab(a, GREEN, [(math.sin(p) * r * 0.56, math.cos(p) * r * 0.56), (math.sin(q) * r * 0.56, math.cos(q) * r * 0.56), (math.sin(q) * r * 0.70, math.cos(q) * r * 0.70), (math.sin(p) * r * 0.70, math.cos(p) * r * 0.70)][::-1],
             Z, 0.0010, 0.0018, 0, u=X, c=tuple(P))
    for s in (-1, 1):  # arrows: too fast to the right, too slow to the left
        c, m = math.radians(118) * s, []
        for q in (-0.10, 0.10):
            m.append((math.sin(c + q) * r * 0.62, math.cos(c + q) * r * 0.62))
        tip = (math.sin(c + 0.20 * s) * r * 0.62, math.cos(c + 0.20 * s) * r * 0.62)
        base = m[0] if s > 0 else m[1]
        d = Vector((tip[0] - base[0], tip[1] - base[1]))
        nrm = Vector((-d.y, d.x)).normalized() * 0.010
        poly = [(base[0] + nrm.x, base[1] + nrm.y), (base[0] - nrm.x, base[1] - nrm.y), tip]
        area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(poly, poly[1:] + poly[:1]))
        slab(a, RUBBER, poly if area > 0 else poly[::-1], Z, 0.0010, 0.0018, 0, u=X, c=tuple(P))
    with a.move('scope', 'needle', -Z, gp, (0, 2 * PI)):  # rest: at the top
        bar(a, RUBBER, Vector(gp), Vector(gp) + Z * 0.008, 0.014, seg=12)
        slab(a, RED, [(-0.007, -0.030), (0.007, -0.030), (0.0032, r * 0.80), (-0.0032, r * 0.80)], Z, 0.003, 0.006, 0, u=X, c=tuple(gp))
    b.lamp('lamp_step', GREEN, 0.0, v(LAMP) + 0.02, 0.014)
    b.lamp('lamp_live', WHITE, -0.26, v(LAMP), 0.014)
    b.lamp('lamp_leak', RED, 0.26, v(LAMP), 0.014)
    b.gauge('freq', -0.18, v(1.24), 0.092, (0.33, 0.68))
    b.gauge('leak', 0.18, v(1.24), 0.092, (0.5, 0.96))
    wave = [(0.034 * (k / 8 - 0.5), 0.009 * math.sin(2 * PI * k / 8)) for k in range(9)]
    line_sign(b, wave, -0.18, v(1.24) - 0.126, 0.004)
    line_sign(b, [(0.0, 0.016), (0.0, -0.002)], 0.18, v(1.24) - 0.126)
    for k in range(3):
        line_sign(b, [(-0.016 + 0.005 * k, -0.002 - 0.006 * k), (0.016 - 0.005 * k, -0.002 - 0.006 * k)], 0.18, v(1.24) - 0.126)
    # --- the third generator is under repair: lock, tag
    b, v = plate('C', 0.70)
    for u in (-0.17, 0.17):
        dial(a, tuple(b.on(u, v(GAUGE), 0.016)), Z, 0.092, STEEL, WHITE, depth=0.014, up=Y)
        strip(a, RUBBER, b.on(u, v(GAUGE), 0.021), b.on(u - 0.045, v(GAUGE) - 0.045, 0.021), Z, 0.005, 0.002)
    bar(a, RUBBER, b.on(0.0, v(KNOB), 0.004), b.on(0.0, v(KNOB), 0.034), 0.048, 0.004, 12)
    strip(a, WHITE, b.on(-0.012, v(KNOB) + 0.012, 0.0355), b.on(-0.030, v(KNOB) + 0.030, 0.0355), Z, 0.005, 0.001)
    block(a, YELLOW, tuple(b.on(0.0, v(KNOB) - 0.062, 0.022)), (0.052, 0.044, 0.024), 0.004)
    pipe(a, STEEL, [tuple(b.on(-0.016, v(KNOB) - 0.045, 0.022)), tuple(b.on(-0.016, v(KNOB) - 0.012, 0.022)), tuple(b.on(0.016, v(KNOB) - 0.012, 0.022)), tuple(b.on(0.016, v(KNOB) - 0.045, 0.022))], 0.005, 6, 0.012, 2)
    block(a, RED, tuple(b.on(0.0, v(LOW) + 0.02, 0.012)), (0.085, 0.13, 0.002), 0.0)
    block(a, WHITE, tuple(b.on(0.0, v(LOW) + 0.0, 0.0135)), (0.070, 0.060, 0.001), 0.0)
    # --- lights and cabins
    b, v = plate('L', 0.70)
    b.lamp('lamp_lights', GREEN, 0.0, v(LAMP), 0.014)
    b.knob('lights', 0.0, v(KNOB), 0.048, (-PI / 4, PI / 4), 2, GREY, RUBBER)
    b.mark([(math.cos(q * PI / 8) * 0.020, math.sin(q * PI / 8) * 0.020) for q in range(16)], 0.0, v(1.50))
    for k in range(8):
        d = (math.cos(k * PI / 4), math.sin(k * PI / 4))
        line_sign(b, [(d[0] * 0.027, d[1] * 0.027), (d[0] * 0.040, d[1] * 0.040)], 0.0, v(1.50), 0.004)
    for k in range(4):  # small switches of the single lines, all closed
        u = -0.21 + 0.14 * k
        block(a, DARK, tuple(b.on(u, v(LOW), 0.010)), (0.060, 0.090, 0.020), 0.003)
        block(a, WHITE, tuple(b.on(u, v(LOW) + 0.016, 0.026)), (0.018, 0.034, 0.014), 0.002)
    # --- drives: a gauge for the speed of the motors, one for the warmth of the electronics
    b, v = plate('P', 1.10)
    b.gauge('mud', -0.36, v(GAUGE), 0.092)
    b.gauge('drive', 0.0, v(GAUGE), 0.092, (0.70, 0.84))
    b.lamp('lamp_hold', YELLOW, 0.27, v(GAUGE) + 0.03, 0.014)
    b.lamp('lamp_hot', RED, 0.40, v(GAUGE) + 0.03, 0.014)
    b.knob('pumps', -0.36, v(KNOB), 0.048, (-PI / 3, PI / 3), 4, GREY, RUBBER)
    for k in range(4):  # a wedge that grows
        x0, h = -0.05 + 0.028 * k, 0.010 + 0.010 * k
        b.mark([(x0, -0.02), (x0 + 0.020, -0.02), (x0 + 0.020, -0.02 + h), (x0, -0.02 + h)], -0.20, v(KNOB))
    block(a, DARK, tuple(b.on(0.32, v(KNOB) - 0.02, 0.006)), (0.34, 0.24, 0.012), 0.004)  # screen of the drive
    for k, w in enumerate((0.20, 0.26, 0.12, 0.23)):
        block(a, WHITE, tuple(b.on(0.18 + w / 2, v(KNOB) + 0.065 - 0.036 * k, 0.0125)), (w, 0.010, 0.001), 0.0)
    for k in range(4):
        block(a, GREY, tuple(b.on(0.22 + 0.066 * k, v(KNOB) - 0.105, 0.014)), (0.036, 0.018, 0.006), 0.0)
    b, v = plate('T', 0.80)
    b.lamp('lamp_top', GREEN, 0.0, v(LAMP), 0.014)
    b.knob('top', 0.0, v(KNOB), 0.048, (-PI / 4, PI / 4), 2, GREY, RUBBER)
    b.mark([(math.cos(q * PI / 8) * 0.034, math.sin(q * PI / 8) * 0.034) for q in range(16)], 0.0, v(1.52))
    b.mark([(math.cos(q * PI / 8) * 0.024, math.sin(q * PI / 8) * 0.024) for q in range(16)], 0.0, v(1.52), mat=RUBBER)
    b.mark([(-0.006, -0.050), (0.006, -0.050), (0.006, 0.010), (-0.006, 0.010)], 0.0, v(1.52))
    b, v = plate('W', 0.80)
    gauge0 = b.on(0.0, v(GAUGE), 0.016)
    dial(a, tuple(gauge0), Z, 0.092, STEEL, WHITE, depth=0.014, up=Y)
    strip(a, RUBBER, b.on(0.0, v(GAUGE), 0.021), b.on(-0.045, v(GAUGE) - 0.045, 0.021), Z, 0.005, 0.002)
    bar(a, GREEN, b.on(0.0, v(LAMP), 0.003), b.on(0.0, v(LAMP), 0.012), 0.014, 0.003, 12)
    # --- tray with cables above the cabinets, lamps below the ceiling: the usual ones and two that live on batteries
    top = HOUSE['top'] - HOUSE['floor']
    x0, x1 = at['A'] - 0.4, at['X'] + 0.75
    for z in (4.08, 4.42):
        block(a, STEEL, ((x0 + x1) / 2, 2.27, z), (x1 - x0, 0.06, 0.006), 0.0)
    for k in range(22):
        x = x0 + (x1 - x0) * (k + 0.5) / 22
        block(a, STEEL, (x, 2.245, 4.25), (0.03, 0.006, 0.34), 0.0)
    for k in range(6):
        z = 4.12 + 0.052 * k
        pipe(a, RUBBER, [(x0 + 0.1 + 0.02 * k, 2.27, z), (x1 - 0.1, 2.27, z)], 0.019, 6)
    for n, x, w in CABINETS[:-1]:
        for k in range(3):
            pipe(a, RUBBER, [(x + 29.0 - 0.1 + 0.1 * k, 2.27, 4.25), (x + 29.0 - 0.1 + 0.1 * k, H - 0.02, 4.25)], 0.017, 6)
    for x in (-33.8, -30.2, -26.6):
        block(a, WHITE, (x + 29.0, top - 0.02, 5.4), (1.30, 0.04, 0.24), 0.004)
    with a.move('lamp_light', 'lamp', -Y, (-1.2, top - 0.05, 5.4), (0, 1)):
        for x in (-33.8, -30.2, -26.6):
            block(a, WHITE, (x + 29.0, top - 0.048, 5.4), (1.20, 0.016, 0.16), 0.004)
    for x in (-32.0, -25.2):
        block(a, DARK, (x + 29.0, top - 0.04, 4.9), (0.30, 0.08, 0.12), 0.006)
    with a.move('lamp_battery', 'lamp', -Y, (-3.0, top - 0.1, 4.9), (0, 1)):
        for x in (-32.0, -25.2):
            block(a, YELLOW, (x + 29.0, top - 0.088, 4.9), (0.24, 0.016, 0.08), 0.003)
    A = {'scope': (at['S'], 1.60, f + 0.08), 'bar': (at['S'], 2.20, f - 0.05), 'freq': (at['S'] - 0.18, 1.24, f + 0.06), 'leak': (at['S'] + 0.18, 1.24, f + 0.06), 'lights': (at['L'], KNOB, f + 0.08),
         'drives': (at['P'] - 0.36, KNOB, f + 0.08), 'pumps': (at['P'] - 0.36, KNOB, f + 0.08), 'top': (at['T'], KNOB, f + 0.08), 'drive': (at['P'], GAUGE, f + 0.06), 'battery': (-3.0, top - 0.14, 4.95)}
    for n in ('A', 'B'):
        _n = '_' + n.lower()
        A.update({'governor' + _n: (at[n] - 0.17, KNOB, f + 0.06), 'switch' + _n: (at[n] + 0.17, KNOB, f + 0.08), 'load' + _n: (at[n] - 0.17, GAUGE, f + 0.05), 'heat' + _n: (at[n] + 0.17, GAUGE, f + 0.05), 'start' + _n: (at[n] - 0.17, LOW, f + 0.05)})
    a.anchors = A
    return a, {'az': 0.0, 'el': 0.12, 'dist': 6.0}, {}, {}


CLOUD = [(-0.016, -0.007), (0.015, -0.007), (0.019, -0.001), (0.014, 0.005), (0.008, 0.005), (0.003, 0.011), (-0.005, 0.010), (-0.009, 0.004), (-0.016, 0.004), (-0.020, -0.002)]
FIRE = [(-0.004, -0.013), (0.005, -0.013), (0.011, -0.006), (0.010, 0.001), (0.006, 0.005), (0.004, 0.000), (0.001, 0.015), (-0.006, 0.005), (-0.010, -0.002), (-0.009, -0.008)]
HORN = [(-0.016, -0.005), (-0.008, -0.005), (0.006, -0.013), (0.006, 0.013), (-0.008, 0.005), (-0.016, 0.005)]


def safety_panel():
    """On the wall of the control room of the production platform (counted like the platform): lamps of the detectors around the
    export pumps, pressure in their pipes, fire water, warmth; buttons for the buzzer, the siren, the shutdown and the reset,
    switches of the relief valve and of the water."""
    a = Equip(origin=(7.035, 7.0, -10.45), floor=7.0)
    b = board(a, (0.0, 1.42, 0.0), (1, 0, 0), 1.30, 0.80)
    GAS, FLAME, DIAL, LAMPS, LOW = 0.285, 0.165, 0.215, -0.055, -0.175
    for k in range(3):  # one column per place of the detectors: strokes, a lamp for gas, a lamp for fire
        u = -0.42 + 0.15 * k
        b.lamp(f'lamp_gas{k + 1}', YELLOW, u, GAS, 0.018)
        b.lamp(f'lamp_flame{k + 1}', RED, u, FLAME, 0.018)
        for q in range(k + 1):
            b.mark(STROKE, u + 0.013 * (q - k / 2), 0.088)
        b.mark([(-0.058, 0.001), (0.058, 0.001), (0.058, -0.001), (-0.058, -0.001)], u, 0.225, mat=GREY)
    b.mark(CLOUD, -0.555, GAS, 1.4)
    b.mark(FIRE, -0.555, FLAME, 1.5)
    for name, u in (('pressure', 0.06), ('ring', 0.27), ('heat', 0.48)):
        b.gauge(name, u, DIAL, 0.080, (0.58, 0.96) if name == 'heat' else None)
    # pressure: a pipe; fire water: a drop; warmth: a thermometer
    for v in (-0.006, 0.006):
        b.mark([(-0.024, -0.0016), (0.024, -0.0016), (0.024, 0.0016), (-0.024, 0.0016)], 0.06, 0.098 + v)
    b.mark(DROP, 0.27, 0.098, 1.2, BLUE)
    b.mark([(-0.003, 0.0), (0.003, 0.0), (0.003, 0.024), (-0.003, 0.024)], 0.48, 0.092)
    b.mark([(x * 0.6, y * 0.6) for x, y in RING], 0.48, 0.088)
    b.lamp('lamp_pump', GREEN, 0.375, 0.098, 0.013)
    # below: lamp, button or switch, and what it is for
    at = {'quiet': -0.545, 'siren': -0.375, 'stop': -0.165, 'vent': 0.055, 'water': 0.265, 'reset': 0.505}
    for name, lamp, mat in (('quiet', 'lamp_buzzer', YELLOW), ('siren', 'lamp_siren', RED), ('stop', 'lamp_stop', RED), ('vent', 'lamp_vent', YELLOW), ('water', 'lamp_water', BLUE), ('reset', 'lamp_reset', RED)):
        b.lamp(lamp, mat, at[name], LAMPS, 0.013)
    b.push('quiet', GREY, at['quiet'], LOW, 0.024)
    b.push('siren', YELLOW, at['siren'], LOW, 0.024)
    b.mark([(-0.075, -0.075), (0.075, -0.075), (0.075, 0.075), (-0.075, 0.075)], at['stop'], LOW, mat=YELLOW)
    b.push('stop', RED, at['stop'], LOW, 0.042, True)
    b.push('reset', BLUE, at['reset'], LOW, 0.024)
    for name in ('vent', 'water'):
        b.knob(name, at[name], LOW, 0.034, (-PI / 4, PI / 4), 2)
    SIGN = LOW - 0.112
    b.mark(HORN, at['quiet'], SIGN, 1.1)
    line_sign(b, [(-0.022, -0.020), (0.022, 0.020)], at['quiet'], SIGN)
    b.mark(HORN, at['siren'] - 0.006, SIGN, 1.1)
    for r in (0.018, 0.026):
        line_sign(b, [(math.cos(t) * r, math.sin(t) * r) for t in (-0.6, -0.2, 0.2, 0.6)], at['siren'], SIGN)
    b.mark(FIRE, at['vent'], SIGN + 0.012, 0.9)  # to the flare
    line_sign(b, [(0.0, -0.026), (0.0, 0.0)], at['vent'], SIGN)
    line_sign(b, [(-0.008, -0.026), (0.008, -0.026)], at['vent'], SIGN)
    for x in (-0.016, 0.0, 0.016):  # water falls from a nozzle
        b.mark(DROP, at['water'] + x, SIGN - 0.004 - 0.008 * (x == 0.0), 0.62, BLUE)
    line_sign(b, [(-0.020, 0.018), (0.020, 0.018)], at['water'], SIGN)
    b.mark([(math.cos(t) * r, math.sin(t) * r) for r, ts in ((0.015, [0.4 + 0.5 * k for k in range(11)]), (0.009, [5.4 - 0.5 * k for k in range(11)])) for t in ts], at['reset'], SIGN)
    for z in (-0.24, 0.0, 0.24):  # cables up the wall
        pipe(a, RUBBER, [(-0.045, 1.80, z), (-0.045, 3.38, z)], 0.014, 7)
    for y in (2.3, 3.0):
        block(a, GREY, (-0.045, y, 0.0), (0.03, 0.03, 0.62), 0.002)
    a.anchors = {n: tuple(b.on(u, v, 0.05)) for n, u, v in (('lamps', -0.27, GAS), ('flames', -0.27, FLAME), ('pressure', 0.06, DIAL), ('ring', 0.27, DIAL), ('heat', 0.48, DIAL), *((k, u, LOW) for k, u in at.items()))}
    return a, {'az': PI / 2, 'el': 0.15, 'dist': 2.2}, {}, {}


def fire_pump_panel():
    """At the skid of the fire pump (counted like the platform): start, stop, pressure of the fire water, lamps for running and
    for a start that the pressure has asked for."""
    a = Equip(origin=(9.45, 0.0, 3.46), floor=0.0)
    b = board(a, (0.0, 1.16, 0.0), (0, 0.45, -0.89), 0.56, 0.46)
    b.gauge('ring', -0.13, 0.080, 0.088)
    b.mark(DROP, -0.13, -0.045, 1.1, BLUE)
    for name, u, mat in (('lamp_run', 0.06, GREEN), ('lamp_call', 0.18, YELLOW)):
        b.lamp(name, mat, u, 0.125, 0.015)
    b.mark([(-0.006, -0.012), (0.010, 0.0), (-0.006, 0.012)], 0.06, 0.082)
    b.mark(DROP, 0.174, 0.082, 0.8, BLUE)  # less pressure: the pump is called
    line_sign(b, [(0.012, 0.012), (0.012, -0.012)], 0.18, 0.082)
    line_sign(b, [(0.006, -0.005), (0.012, -0.012), (0.018, -0.005)], 0.18, 0.082)
    b.push('start', GREEN, 0.0, -0.115, 0.026)
    b.push('stop', RED, 0.16, -0.115, 0.034, True)
    b.mark(STROKE, 0.0, -0.062)
    b.mark(RING, 0.16, -0.056, 0.8)
    b.mark([(x * 0.48, y * 0.48) for x, y in RING], 0.16, -0.056, mat=RUBBER)
    for x in (-0.2, 0.2):
        bar(a, GREY, (x, 0.0, 0.06), (x, 1.10, 0.06), 0.028, seg=10)
        block(a, GREY, (x, 0.006, 0.06), (0.16, 0.012, 0.18), 0.003)
    for x in (-0.04, 0.04):
        pipe(a, RUBBER, [(x, 1.02, 0.07), (x, 0.70, 0.12), (x, 0.26, 0.12), (x, 0.24, 0.40)], 0.012, 7, 0.08, 3)
    a.anchors = {n: tuple(b.on(u, v, 0.05)) for n, u, v in (('ring', -0.13, 0.08), ('start', 0.0, -0.115), ('stop', 0.16, -0.115), ('lamps', 0.12, 0.125))}
    return a, {'az': PI, 'el': 0.4, 'dist': 1.8}, {}, {}


def muster_board():
    """Beside the place where people gather for the lifeboat (counted like the platform): nine tags on rods, white side forward
    until somebody is there, then green; buttons for the drill alarm, for counting heads and for calling names; a switch
    with the three reports and the radio for them."""
    a = Equip(origin=(20.35, 0.0, 14.30), floor=0.0)
    b = board(a, (0.0, 1.42, 0.0), (0, 0.10, -1), 1.12, 0.70, face=GREY)
    man = [(0.012 * math.cos(k * PI / 4), 0.030 + 0.012 * math.sin(k * PI / 4)) for k in range(8)]
    coat = [(-0.017, -0.026), (0.017, -0.026), (0.021, 0.004), (0.013, 0.014), (-0.013, 0.014), (-0.021, 0.004)]

    def person(u, v, s=1.0):
        b.mark(man, u, v, s)
        b.mark(coat, u, v, s)

    # --- tags: they turn over on their rods
    OUT_, W, H = 0.056, 0.150, 0.092
    for r in range(3):
        v = 0.215 - 0.122 * r
        bar(a, STEEL, b.on(-0.535, v, OUT_), b.on(0.005, v, OUT_), 0.004, seg=6)
        for u in (-0.535, 0.005):
            bar(a, STEEL, b.on(u, v, 0.0), b.on(u, v, OUT_ + 0.008), 0.006, seg=6)
        for c in range(3):
            u = -0.435 + 0.170 * c
            C = b.on(u, v, OUT_)
            with a.move(f'tag{3 * r + c}', 'lever', b.R, tuple(C), (0, PI)):
                block(a, WHITE, C, (W, H, 0.010), 0.002, xd=b.R, yd=b.T)
                block(a, GREEN, C - b.N * 0.006, (W - 0.008, H - 0.008, 0.004), 0.0, xd=b.R, yd=b.T)
                for f, d in ((1, 0.0058), (-1, 0.0088)):  # strokes instead of a name, on both sides
                    for q, l in ((0.018, 0.105), (-0.012, 0.070)):
                        block(a, RUBBER, C + b.N * f * d + b.R * ((l - 0.105) / 2) + b.T * q * f, (l, 0.011, 0.002), 0.0, xd=b.R, yd=b.T)
    # --- report: everybody, somebody is missing, one too many
    RU, RV = 0.250, 0.135
    b.knob('report', RU, RV, 0.034, (-PI / 3, PI / 3), 3)
    for q, (du, dv) in enumerate(((-0.108, 0.050), (0.0, 0.106), (0.108, 0.050))):
        if q == 0:
            for d in (-0.028, 0.0, 0.028):
                person(RU + du + d, RV + dv - (0.004 if d else 0.0), 0.72)
        else:
            person(RU + du - 0.014, RV + dv, 0.72)
            for w, h in ((0.022, 0.006), (0.006, 0.022))[:q]:
                b.mark([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], RU + du + 0.020, RV + dv)
    # --- buttons with their signs
    LOW = -0.235
    for name, u, mat in (('sound', 0.110, YELLOW), ('count', 0.260, GREY), ('call', 0.410, GREY)):
        b.push(name, mat, u, LOW, 0.026)
    b.mark(HORN, 0.104, LOW + 0.066, 1.2)
    for r in (0.019, 0.027):
        line_sign(b, [(math.cos(t) * r, math.sin(t) * r) for t in (-0.6, -0.2, 0.2, 0.6)], 0.110, LOW + 0.066)
    for q in range(4):  # a tally: four strokes and one across
        line_sign(b, [(-0.018 + 0.012 * q, -0.015), (-0.018 + 0.012 * q, 0.015)], 0.260, LOW + 0.066)
    line_sign(b, [(-0.027, -0.010), (0.027, 0.010)], 0.260, LOW + 0.066)
    person(0.392, LOW + 0.064, 0.85)
    for r in (0.014, 0.022):
        line_sign(b, [(math.cos(t) * r, math.sin(t) * r) for t in (-0.6, -0.2, 0.2, 0.6)], 0.408, LOW + 0.089)
    # --- radio in its holder, beacon on top, two posts
    R_ = b.on(0.462, 0.150, 0.035)
    hand_radio(a, R_)
    block(a, STEEL, R_ - b.T * 0.050 - b.N * 0.004, (0.070, 0.040, 0.050), 0.004, xd=b.R, yd=b.T)
    T_ = Vector((0.0, 1.80, 0.02))
    bar(a, GREY, T_, T_ + Y * 0.03, 0.050, 0.004, 16)
    with a.move('lamp_siren', 'lamp', Y, tuple(T_), (0, 1)):
        bar(a, RED, T_ + Y * 0.03, T_ + Y * 0.115, 0.038, 0.012, 14)
    for x in (-0.40, 0.40):
        bar(a, GREY, (x, 0.0, 0.10), (x, 1.70, 0.10), 0.028, seg=10)
        block(a, GREY, (x, 0.006, 0.10), (0.16, 0.012, 0.16), 0.003)
        block(a, GREY, (x, 1.42, 0.075), (0.06, 0.30, 0.03), 0.003)
    pipe(a, RUBBER, [(0.22, 1.10, 0.05), (0.22, 0.90, 0.10), (0.38, 0.80, 0.12), (0.38, 0.02, 0.12)], 0.010, 6, 0.06, 2)
    a.anchors = {n: tuple(b.on(u, v, 0.07)) for n, u, v in (('board', -0.265, 0.215), ('sound', 0.110, LOW), ('count', 0.260, LOW), ('call', 0.410, LOW), ('report', RU, RV), ('radio', 0.462, 0.250))}
    return a, {'az': PI, 'el': 0.2, 'dist': 2.0}, {}, {}


def deck_panel():
    """At the post beside the helideck (counted like the platform), for the person who runs it: a switch for what is told about the
    wind, the red lights, two buttons of the radio (not clear, clear), and one button for each job of the deck crew and the crane.
    On a real deck most of this is said and shown by hand; here every word has a button."""
    a = Equip(origin=(17.80, 20.9, 0.15), floor=20.9)
    b = board(a, (0.0, 1.03, 0.0), (-0.72, 0.69, 0), 0.98, 0.54, face=GREY)
    HIGH, LOW, SIGN = 0.115, -0.150, 0.072
    man = [(0.012 * math.cos(k * PI / 4), 0.030 + 0.012 * math.sin(k * PI / 4)) for k in range(8)]
    coat = [(-0.017, -0.026), (0.017, -0.026), (0.021, 0.004), (0.013, 0.014), (-0.013, 0.014), (-0.021, 0.004)]

    def person(u, v, s=0.8):
        b.mark(man, u, v, s)
        b.mark(coat, u, v, s)

    def arrow(u, v, d, l=0.034, w=0.007):
        """Arrow from the middle outwards; d: its direction."""
        x, y = d
        b.mark([(x * -l - y * w / 2, y * -l + x * w / 2), (x * -l + y * w / 2, y * -l - x * w / 2), (x * l * 0.3 + y * w / 2, y * l * 0.3 - x * w / 2), (x * l * 0.3 - y * w / 2, y * l * 0.3 + x * w / 2)], u, v)
        b.mark([(x * l * 0.2 - y * 0.013, y * l * 0.2 + x * 0.013), (x * l * 0.2 + y * 0.013, y * l * 0.2 - x * 0.013), (x * l, y * l)], u, v)

    def cross(u, v, r=0.016, mat=WHITE):
        for s in (-1, 1):
            b.mark([(-r - 0.004, s * -r + 0.004 * s), (-r + 0.004, s * -r - 0.004 * s), (r + 0.004, s * r - 0.004 * s), (r - 0.004, s * r + 0.004 * s)][::s], u, v, mat=mat)

    # --- what is told about the wind: to the left, away over the sea, to the right
    WU = -0.335
    b.knob('wind', WU, HIGH - 0.022, 0.036, (-PI / 3, PI / 3), 3)
    for (du, dv), d in zip(((-0.098, 0.018), (0.0, 0.098), (0.098, 0.018)), ((-1, 0), (0, 1), (1, 0))):
        arrow(WU + du, HIGH - 0.022 + dv, d, 0.026)
    # --- red lights of the deck
    RU = -0.100
    b.knob('red', RU, HIGH - 0.022, 0.032, (-PI / 4, PI / 4), 2)
    b.lamp('lamp_red', RED, RU + 0.052, HIGH + 0.058, 0.014)
    b.mark(RING, RU - 0.045, HIGH + 0.058, 0.8, mat=RUBBER)
    # --- radio: not clear, clear
    for name, u, mat in (('no', 0.110, RED), ('clear', 0.290, GREEN)):
        b.push(name, mat, u, HIGH - 0.030, 0.032)
    cross(0.110, HIGH + 0.050)
    b.mark([(-0.021, 0.001), (-0.014, 0.007), (-0.006, -0.004), (0.017, 0.022), (0.023, 0.016), (-0.005, -0.017)], 0.290, HIGH + 0.050)
    b.mark([(-0.10, -0.002), (0.29, -0.002), (0.29, 0.002), (-0.10, 0.002)], 0.105, -0.010, mat=RUBBER)
    # --- crane, deck, crew; wheels, people out, people in
    at = {'crane': -0.390, 'sweep': -0.240, 'posts': -0.090, 'chocks': 0.090, 'out': 0.240, 'in': 0.390}
    for name, u in at.items():
        b.push(name, YELLOW if name in ('crane', 'sweep', 'posts') else WHITE, u, LOW, 0.026)
    y = LOW + SIGN
    for r in range(1):  # a hook that hangs still
        line_sign(b, [(0.0, 0.030), (0.0, 0.010), (0.012, 0.002), (0.010, -0.012), (-0.002, -0.016), (-0.012, -0.008)], at['crane'] - 0.012, y)
        line_sign(b, [(0.0, -0.014), (0.0, 0.018)], at['crane'] + 0.020, y, 0.006)
        line_sign(b, [(0.012, -0.014), (0.012, 0.018)], at['crane'] + 0.020, y, 0.006)
    b.mark([(-0.022, -0.014), (0.022, -0.014), (0.022, 0.012), (-0.022, 0.012)], at['sweep'] - 0.016, y, 0.8)  # something that goes away
    arrow(at['sweep'] + 0.022, y, (1, 0), 0.018, 0.005)
    person(at['posts'] - 0.014, y - 0.006)
    b.mark(DROP, at['posts'] + 0.020, y + 0.004, 1.2)
    for r in (0.019,):  # a wheel between two wedges
        line_sign(b, [(math.cos(PI * q / 8) * r, math.sin(PI * q / 8) * r + 0.006) for q in range(17)], at['chocks'], y)
    for s in (-1, 1):
        b.mark([(s * 0.018, -0.014), (s * 0.038, -0.014), (s * 0.034, 0.002)], at['chocks'], y)
    person(at['out'] - 0.018, y - 0.006)
    arrow(at['out'] + 0.018, y, (0, -1), 0.020, 0.006)
    person(at['in'] - 0.018, y - 0.006)
    arrow(at['in'] + 0.018, y, (0, 1), 0.020, 0.006)
    # --- post, radio in its holder
    for z in (-0.32, 0.32):
        bar(a, GREY, (0.06, 0.0, z), (0.06, 0.98, z), 0.028, seg=10)
        block(a, GREY, (0.06, 0.006, z), (0.16, 0.012, 0.16), 0.003)
    R_ = Vector((0.02, 1.06, 0.56))
    hand_radio(a, R_)
    block(a, STEEL, R_ - Y * 0.05, (0.05, 0.04, 0.07), 0.004)
    bar(a, STEEL, (0.02, 1.0, 0.47), (0.02, 1.0, 0.56), 0.008, seg=6)
    pipe(a, RUBBER, [(0.02, 0.92, 0.10), (0.07, 0.60, 0.16), (0.07, 0.10, 0.16), (0.30, 0.04, 0.16)], 0.010, 6, 0.06, 2)
    a.anchors = {n: tuple(b.on(u, v, 0.06)) for n, u, v in (('wind', WU, HIGH), ('red', RU, HIGH), ('no', 0.110, HIGH), ('clear', 0.290, HIGH), ('radio', 0.200, HIGH + 0.06), *((k, u, LOW) for k, u in at.items()))}
    return a, {'az': -PI / 2, 'el': 0.75, 'dist': 1.6}, {}, {}


MODELS = {
    'switchboard': (switchboard, 'Cabinets with the switchgear and the drives'),
    'pump_control': (pump_control, 'Local control station of a mud pump'),
    'crane_station': (crane_station, 'Cabinet for the control unit of a crane and a radio'),
    'crane_unit': (crane_unit, 'Control unit of a crane, carried on a strap'),
    'driller_desk': (driller_desk, 'Control panel on the desk of the driller'),
    'pipe_panel': (pipe_panel, 'Panel for the elevator and the iron roughneck'),
    'cone_panel': (cone_panel, 'Panel of the desander and the desilter'),
    'bowl_panel': (bowl_panel, 'Panel of the centrifuge'),
    'hopper_panel': (hopper_panel, 'Panel of the mixing hopper'),
    'choke_panel': (choke_panel, 'Panel of the remote choke on the drill floor'),
    'pit_panel': (pit_panel, 'Panel of the mud tanks'),
    'shaker_panel': (shaker_panel, 'Panel of the shaker and rack with new screens'),
    'separator_panel': (separator_panel, 'Panel of the test separator'),
    'pump_post': (pump_post, 'Post beside an export pump: start, stop, warmth, shaking'),
    'meter_panel': (meter_panel, 'Panel of the oil meters'),
    'compressor_panel': (compressor_panel, 'Panel of the gas compressor'),
    'well_panel': (well_panel, 'Panel of the wells'),
    'safety_panel': (safety_panel, 'Panel for alarm, shutdown and fire water in the control room'),
    'fire_pump_panel': (fire_pump_panel, 'Panel of the fire pump'),
    'muster_board': (muster_board, 'Board with the tags of the muster area, radio and buttons'),
    'deck_panel': (deck_panel, 'Panel at the helideck'),
}


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, (build, title) in MODELS.items():
        if ONLY and name not in ONLY:
            continue
        model, view, groups, shaded = build()
        write(model, bake(model, groups=shaded, cull=name == 'pump_control'), os.path.join(OUT, name), title, view, groups)
