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

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
OUT = os.path.abspath(_args[0]) if _args else os.path.normpath(os.path.join(HERE, '../../public/assets3d/equipment'))
ONLY = _args[1:]
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0], OUT]  # build_rig reads its output directory at import time

import bpy  # noqa: E402,F401
from mathutils import Vector  # noqa: E402

from equip_solid import PI, X, Y, Z, Equip, bake, bar, block, bolts, dial, grip, member, pipe, pointer, slab, strip, torus, turn, write  # noqa: E402

RED, GREEN, YELLOW, WHITE, GREY, DARK = 'Paint_Red', 'Button_Green', 'Paint_Yellow', 'Paint_White', 'Paint_Grey', 'Paint_Dark'
STEEL, RUBBER, GLASS = 'Steel_Bare', 'Rubber', 'Glass'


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


MODELS = {
    'pump_control': (pump_control, 'Local control station of a mud pump'),
    'crane_station': (crane_station, 'Cabinet for the control unit of a crane and a radio'),
    'crane_unit': (crane_unit, 'Control unit of a crane, carried on a strap'),
}


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, (build, title) in MODELS.items():
        if ONLY and name not in ONLY:
            continue
        model, view, groups, shaded = build()
        write(model, bake(model, groups=shaded, cull=name == 'pump_control'), os.path.join(OUT, name), title, view, groups)
