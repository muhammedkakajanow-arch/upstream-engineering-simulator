"""Control stations that somebody operates by hand (ROADMAP 1h.4): start and stop, rate, a cover to open.

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_controls.py [output_dir] [model ...]   # default public/assets3d/equipment

Output: <name>.glb and <name>.json (schema use.equipment/1, equip_info.py). A station stands beside its
machine and replaces nothing; it is shown whenever the viewer is near.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). A plausible local station; no maker's product, no real layout,
no statement about protection against explosion or about an emergency stop.
"""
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

from equip_solid import PI, X, Y, Z, Equip, bake, bar, block, bolts, dial, grip, member, pipe, pointer, slab, torus, write  # noqa: E402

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


MODELS = {'pump_control': (pump_control, 'Local control station of a mud pump')}


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, (build, title) in MODELS.items():
        if ONLY and name not in ONLY:
            continue
        model, view, groups, shaded = build()
        write(model, bake(model, groups=shaded), os.path.join(OUT, name), title, view, groups)
