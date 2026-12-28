"""Close-up models of the hoisting, standpipe, tank and choke equipment (ROADMAP 1e.4).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_b.py [output_dir] [name ...]   # default public/assets3d/equipment

Outputs, each as <name>.glb and <name>.json (schema use.equipment/1, equip_info.py):
    drawworks           stands where 'drawworks' of rig_main.glb stands
    top_drive           same origin and heights as models/top_drive.glb (moved up and down by the app)
    crown_block         replaces far_crown (the platform rail stays in rig_main.glb)
    standpipe_manifold  around the discharge line at the foot of the standpipe, replaces far_standpipe
    tank_fittings       replaces far_agitators, far_hopper and far_tank_valves
    choke_manifold      replaces far_choke of site_main.glb

Nodes: static__<Material> and move_<name>__<Material>; the origin of a moving node is its pivot and
it has no rotation at rest. A handwheel or lever at 0 is drawn in its rest position.

ENGINEERING STATUS: ILLUSTRATIVE (Class C). Generic machines with the right working principle; no
dimension is a specification, no manufacturer's product is reproduced, no third-party geometry is used.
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

import bpy  # noqa: E402,F401  (must precede mathutils)
import numpy as np  # noqa: E402

from hero_mesh import NX, NY, NZ, PI, X, Y, Z, Hero, arc, unit, vec  # noqa: E402

BLUE, YEL, RED, GREY, DARK = 'Paint_Blue', 'Paint_Yellow', 'Paint_Red', 'Paint_Grey', 'Paint_Dark'
STEEL, RUB, GRAT, PLATE, WIRE, CHR = 'Steel_Bare', 'Rubber', 'Grating', 'Floor_Plate', 'Wire', 'Chrome'
FLOOR = 7.0
CROWN = 47.0
# reeving (ILLUSTRATIVE): groove radius of all sheaves, sheave planes of block and crown, large fast-line sheave
GROOVE = 0.56
BLOCK_Z = [-0.4, -0.2, 0.0, 0.2, 0.4]
CROWN_Z = [-0.5, -0.3, -0.1, 0.1, 0.3]
SHEAVE_Y = 6.55  # axis of the block sheaves above the saver sub (rig_layout.json topDrive.sheaveY)
CROWN_AXIS = CROWN + 0.75
FAST = {'x': -0.335, 'z': 0.62, 'r': 0.895}


def rib_panel(h, x0, x1, y0, y1, z, w=0.05, t=0.05, frame_mat=YEL, fill=GRAT, mid=1, uvs=3.0):
    """Guard panel in the local x-y plane: welded frame with perforated plate."""
    for y in (y0 + w / 2, y1 - w / 2):
        h.box(frame_mat, ((x0 + x1) / 2, y, z), (x1 - x0, w, t), 0.006)
    xs = [x0 + w / 2 + (x1 - x0 - w) * k / (mid + 1) for k in range(mid + 2)]
    for x in xs:
        h.box(frame_mat, (x, (y0 + y1) / 2, z), (w, y1 - y0 - 2 * w + 0.01, t * 0.96), 0.006)
    with h.on(uvs=uvs):
        h.box(fill, ((x0 + x1) / 2, (y0 + y1) / 2, z), (x1 - x0 - w, y1 - y0 - w, 0.01))


# ================================================================ drawworks
def drawworks(out):
    h = Hero('drawworks', 'Drawworks', floor=FLOOR)
    dx, dy = 0.2, 1.1  # drum axis in the local frame
    CAL = (-24, 158)  # brake calipers on each disc, degrees
    ZD, ZF = 1.13, 1.36  # planes of the discs and of the side frames
    with h.at((-4.7, FLOOR, 0.0)):
        with h.on(tag='skid'):
            for x in (-1.2, 1.2):
                h.ibeam(BLUE, (x, 0.17, -2.3), (x, 0.17, 2.3), 0.34, 0.2, 0.024)
                s = 1 if x > 0 else -1
                for z in (-2.2, -1.4, 0.0, 1.4, 2.2):
                    h.box(BLUE, (x + s * 0.052, 0.17, z), (0.086, 0.29, 0.014))
                for z in (-2.12, 2.12):
                    h.eye(BLUE, (x, 0.34, z), X, 0.055, 0.03, seg=6)
            for z in (-2.2, 2.2):
                h.ibeam(BLUE, (-1.19, 0.16, z), (1.19, 0.16, z), 0.28, 0.16, 0.02)
            with h.on(uvs=1.0):
                h.box(PLATE, (0, 0.348, 0), (2.36, 0.014, 4.4))
            for s in (-1, 1):  # outriggers under the motors
                for x in (-0.52, 0.02):
                    h.box(BLUE, (x, 0.22, s * 2.51), (0.1, 0.24, 0.42), 0.006)
                h.box(BLUE, (-0.25, 0.35, s * 2.36), (0.74, 0.024, 0.78), 0.004)
                for z in (2.1, 2.6):
                    h.box(BLUE, (-0.25, 0.46, s * z), (0.56, 0.2, 0.02))
                for x in (-0.5, 0.0):
                    h.box(BLUE, (x, 0.46, s * 2.35), (0.02, 0.2, 0.62))
                h.box(BLUE, (-0.25, 0.568, s * 2.35), (0.74, 0.02, 0.68), 0.004)

        # --- drum with rope, discs and shaft
        h.anchor('drum', (dx, dy + 0.55, -0.3))
        with h.move('drum', 'spin', (dx, dy, 0), Z), h.on(tag='drum'):
            C = (dx, dy, 0)
            h.disc(STEEL, C, Z, 0.105, -1.5, 1.5, 12, 0.012)
            w, r0, coil = 0.92, 0.42, 0.074
            prof = []
            z = -w + 0.004
            while z < w - 0.004:  # second rope layer up to the point where the fast line leaves
                R = 0.478 if z < 0.29 else r0
                prof += [(R - 0.015, z), (R + 0.008, min(z + coil / 2, w - 0.002))]
                z += coil
            prof += [(0.40, w)]
            h.lathe(WIRE, C, Z, prof, 24, caps=False, smooth=24)
            for s in (-1, 1):
                d = (0, 0, s)
                h.lathe(STEEL, C, d, [(0.38, 0.905), (0.785, 0.925), (0.785, 0.972), (0.775, 0.98), (0.42, 0.985), (0.42, 1.1)], 26, caps=False)
                h.lathe(STEEL, C, d, [(0.41, 1.095), (0.82, 1.095), (0.82, 1.118), (0.77, 1.13), (0.82, 1.142), (0.82, 1.165), (0.41, 1.165)], 26, caps=False)
                h.lathe(STEEL, C, d, [(0.43, 1.16), (0.43, 1.18), (0.2, 1.2), (0.17, 1.33)], 18, caps=False)

        # --- side frames with main bearings
        with h.on(tag='frames'):
            for s in (-1, 1):
                with h.at((0, 0, s * ZF)):
                    h.cast(BLUE, [(-0.62, 0.355), (1.12, 0.355), (0.98, 0.7), (0.66, 1.42), (0.5, 1.62), (-0.1, 1.62), (-0.42, 1.3)], -0.02, 0.02, 'z', 0.12, 2, 0.006, 1)
                    h.box(BLUE, (0.25, 0.372, 0), (1.84, 0.03, 0.12), 0.004)
                    h.cast(BLUE, [(1.12, 0.37), (0.98, 0.7), (0.66, 1.42), (0.48, 1.62), (0.46, 1.58), (0.62, 1.4), (0.94, 0.68), (1.07, 0.37)], -0.055, 0.055, 'z')
                    h.lathe(BLUE, (dx, dy, 0), (0, 0, -s), [(0.24, 0), (0.24, 0.04), (0.1, 0.05)], 20, caps=False)

        # --- disc brakes: two sliding calipers per disc
        def caliper_frame(s, a):
            t = math.radians(a)
            e = vec((math.cos(t), math.sin(t), 0))
            return h.at((dx, dy, s * ZD), e, (-e[1], e[0], 0))  # local x radial, y tangential, z along the drum
        with h.on(tag='brakes'):
            for s in (-1, 1):
                for a in CAL:
                    with caliper_frame(s, a):
                        U = [(0.62, s * 0.115), (0.62, s * 0.062), (0.835, s * 0.062), (0.835, -s * 0.062), (0.62, -s * 0.062), (0.62, -s * 0.105), (0.925, -s * 0.105), (0.925, s * 0.115)]
                        h.cast(YEL, U, -0.17, 0.17, 'y', [0.03, 0.004, 0.02, 0.02, 0.004, 0.03, 0.03, 0.03], 1, 0.005)
                        for y in (-0.085, 0.085):  # brake pots
                            h.lathe(YEL, (0.71, y, s * 0.115), (0, 0, s), [(0.068, 0), (0.068, 0.03), (0.055, 0.042), (0, 0.042)], 10, caps=False)
                            h.nut(STEEL, (0.71, y, s * 0.157), (0, 0, s), 0.02, 0.018)
                        for y in (-0.12, 0.12):
                            h.nut(STEEL, (0.925, y, 0), X, 0.024, 0.018)
                        h.box(BLUE, (0.87, 0, s * 0.17), (0.09, 0.26, 0.11), 0.006)  # carrier on the side frame
        with h.move('brake', 'slide', (dx, dy, 0), NZ, [0.012, 0.0]), h.on(tag='brakes'):
            for s in (-1, 1):
                for a in CAL:
                    with caliper_frame(s, a):
                        h.box(RUB, (0.725, 0, 0.055), (0.19, 0.3, 0.013))
                        h.box(RUB, (0.725, 0, 0.0655), (0.2, 0.32, 0.008))
        h.anchor('brake', (dx + 0.92, dy - 0.15, ZD))

        # --- gearboxes with split line, covers, bearing caps; motors
        for s in (-1, 1):
            o = vec((0, 0, s))
            with h.at((0, 0, s * 1.67)), h.on(tag='gearbox'):
                body = [(-1.08, 0.41), (0.98, 0.41), (0.98, 1.18), (0.72, 1.62), (-0.15, 1.76), (-0.86, 1.62), (-1.08, 1.22)]
                h.cast(BLUE, body, -0.24, 0.24, 'z', [0.05, 0.05, 0.16, 0.2, 0.2, 0.2, 0.16], 2, 0.035, 2)
                h.box(BLUE, (-0.05, 0.385, 0), (2.2, 0.045, 0.56))
                h.box(BLUE, (-0.05, 1.1, 0), (2.17, 0.05, 0.56), 0.008)  # split flange
                for x in (-0.98, -0.74, 0.62, 0.9):
                    h.nut(STEEL, (x, 1.125, s * 0.257), Y, 0.019, 0.02)
                for x in (-1.11, 1.01):
                    for z in (-0.16, 0.0, 0.16):
                        h.nut(STEEL, (x, 1.125, z), Y, 0.019, 0.02)
                h.lathe(BLUE, (dx, dy, 0), o, [(0.27, 0.235), (0.27, 0.278), (0.262, 0.285), (0.12, 0.29), (0.1, 0.31), (0.0, 0.31)], 18, caps=False)
                h.bolts(STEEL, vec((dx, dy, 0)) + o * 0.285, o, 0.215, 8, 0.018, 0.016)
                h.lathe(BLUE, (-0.25, 1.0, 0), o, [(0.40, 0.235), (0.40, 0.268), (0.2, 0.27)], 22, caps=False)
                h.bolts(STEEL, vec((-0.25, 1.0, 0)) + o * 0.268, o, 0.385, 6, 0.018, 0.014)
                h.lathe(BLUE, (-0.76, 0.85, 0), o, [(0.17, 0.235), (0.17, 0.262), (0.16, 0.27), (0, 0.28)], 16, caps=False)
                h.bolts(STEEL, vec((-0.76, 0.85, 0)) + o * 0.268, o, 0.135, 6, 0.014, 0.012)
                for x in (0.62, 0.84):  # cast ribs
                    h.gusset(BLUE, (x, 1.07, s * 0.238), (0, -0.6, 0), (0, 0, s * 0.045), 0.02)
                with h.at((0.285, 1.703, 0), (0.87, -0.14, 0), (0.16, 1, 0)):  # inspection cover
                    h.box(BLUE, (0, 0.0, 0), (0.42, 0.03, 0.34), 0.006)
                    for i in (-1, 1):
                        for j in (-1, 1):
                            h.nut(STEEL, (i * 0.18, 0.015, j * 0.14), Y, 0.014, 0.012)
                    h.ringbar(STEEL, (0, 0.015, 0), Z, 0.05, 0.008, 6, 5, 0.0, PI, start=X)
                h.rod(STEEL, (-0.5, 1.68, 0.08), (-0.5, 1.78, 0.08), 0.02, 7)  # breather
                h.disc(STEEL, (-0.5, 1.78, 0.08), Y, 0.042, 0, 0.05, 10, 0.008)
                h.lathe(STEEL, (0.8, 0.72, s * 0.24), o, [(0.045, 0), (0.042, 0.016), (0.03, 0.016), (0, 0.008)], 10, caps=False)  # oil sight glass
                h.nut(STEEL, (0.98, 0.52, -0.1), X, 0.028, 0.03)
                h.plate_label((0.41, 0.72, s * 0.241), o, 0.2, 0.12)
                for x in (-0.86, 0.66):
                    h.eye(BLUE, (x, 1.60, -s * 0.12), Z, 0.045, 0.025, seg=6)
            with h.on(tag='motors'):
                cab = [[(-4.7 + 0.42, FLOOR + 1.0, s * (2.12 + k * 0.2)), (-4.7 + 0.38, FLOOR + 0.62, s * (2.1 + 0.1 * k)), (-4.7 + 0.3, FLOOR + 0.42, s * (1.98 + 0.05 * k))] for k in (0, 1)]
                h.motor(GREY, (-0.25, 1.0, s * 1.94), (0, 0, s), 0.375, 0.87, ribs=20, seg=22, box=-s, cowl=GREY, foot_drop=0.42, gland_pts=cab)
        h.anchor('gearbox', (0.45, 1.95, 1.67))
        h.anchor('motors', (-0.25, 1.62, -2.35))

        # --- guards: rear hood of perforated plate, hinged front guard
        with h.on(tag='guards'):
            C = (dx, dy)
            a0, a1 = 70, 206
            for z in (-1.265, 0.0, 1.265):
                h.cast(YEL, arc(*C, 1.0, a0, a1, 10) + arc(*C, 0.955, a0, a1, 10)[::-1], z - 0.03, z + 0.03, 'z')
            for a in (a0, 116, 161, a1):
                t = math.radians(a)
                e = vec((math.cos(t), math.sin(t), 0))
                q = vec((dx, dy, 0)) + e * 0.985
                h.bar(YEL, q + vec((0, 0, -1.28)), q + vec((0, 0, 1.28)), 0.05, 0.032, up=e, b=0.005)
            with h.on(uvs=3.0):
                h.cast(GRAT, arc(*C, 0.976, a0, a1, 10) + arc(*C, 0.968, a0, a1, 10)[::-1], -1.26, 1.26, 'z')
            with h.at((1.13, 0, 0), Z, Y):
                rib_panel(h, -1.27, 1.27, 0.37, 0.92, 0.0, mid=2)
                h.ringbar(STEEL, (0.0, 0.86, -0.028), X, 0.05, 0.009, 6, 5, 0, PI, start=NZ)
            h.anchor('guard', (dx - 0.35, dy + 1.0, -0.6))

        # --- crown saver sensor on the front edge of the hood, trip arm above the rope
        with h.on(tag='crown_saver'):
            t = math.radians(70)
            q = vec((dx + 0.985 * math.cos(t), dy + 0.985 * math.sin(t), -0.62))
            h.box(YEL, q + vec((0.03, 0.06, 0)), (0.02, 0.18, 0.2), 0.004)
            h.box(GREY, q + vec((0.1, 0.07, 0)), (0.11, 0.16, 0.16), 0.012)
            h.box(GREY, q + vec((0.162, 0.07, 0)), (0.014, 0.17, 0.17), 0.004)
            for i in (-1, 1):
                for j in (-1, 1):
                    h.nut(STEEL, q + vec((0.169, 0.07 + i * 0.066, j * 0.066)), X, 0.009, 0.008)
            h.rod(STEEL, q + vec((0.1, 0.0, 0)), q + vec((0.1, -0.05, 0)), 0.018, 7)
            h.rod(STEEL, q + vec((0.1, -0.04, 0)), q + vec((-0.02, -0.30, 0)), 0.009, 6)
            h.disc(RUB, q + vec((-0.02, -0.31, -0.02)), Z, 0.03, 0, 0.04, 9, 0.004)
            h.gland(q + vec((0.1, 0.07, -0.08)), NZ, 0.016, cable=[q + vec((0.1, 0.06, -0.3)), q + vec((0.02, 0.05, -0.62)), (0.5, 1.63, -1.36)], cr=0.009)

        # --- brake hydraulics: a manifold block on each side frame, hoses to the calipers
        with h.on(tag='hoses'):
            for s in (-1, 1):
                m = vec((0.76, 1.42, s * 1.36))
                h.box(STEEL, m, (0.12, 0.14, 0.1), 0.006)
                h.nut(STEEL, m + vec((0.06, 0.03, 0)), X, 0.018, 0.02)
                for a in CAL:
                    t = math.radians(a)
                    e, f = vec((math.cos(t), math.sin(t), 0)), vec((-math.sin(t), math.cos(t), 0))
                    zp = s * (ZD + 0.175)
                    p = vec((dx, dy, 0)) + e * 0.71 + f * (0.085 if a < 0 else -0.085) + vec((0, 0, zp))
                    if a < 0:
                        path = [p, p + e * 0.13 + f * 0.05, vec((1.13, 1.12, zp)), m + vec((0.1, -0.2, 0)), m + vec((0.02, -0.07, 0))]
                    else:
                        path = [p, p + vec((-0.02, 0.2, 0)), vec((-0.2, 1.74, zp)), vec((0.3, 1.78, zp)), m + vec((-0.08, 0.2, 0)), m + vec((-0.02, 0.07, 0))]
                    h.hose(path, 0.012, 5, 3)
            for z in (-1.36, 1.36):  # supply pipe along the front of the skid
                h.tube(STEEL, [(0.82, 1.45, z), (0.9, 1.45, z), (1.19, 0.75, z), (1.19, 0.38, z)], 0.011, 5, 0.06, 2)
            h.tube(STEEL, [(-1.1, 0.6, -1.5), (-1.16, 0.6, -1.5), (-1.16, 0.6, 1.5), (-1.1, 0.6, 1.5)], 0.014, 6, 0.05, 2)  # lubrication line
            h.lathe(YEL, (-1.12, 0.52, -0.4), NY, [(0.02, -0.1), (0.055, -0.08), (0.055, 0.12), (0, 0.14)], 12, caps='start')

    # --- fast line: tangent to the rope layer, up to the fast sheave of the crown
    with h.on(tag='line'):
        h.rod(WIRE, (-4.5 + 0.485, FLOOR + dy, 0.31), (FAST['x'] - FAST['r'], CROWN_AXIS, FAST['z']), 0.022, 6, caps=False)
    h.anchor('line', (-3.92, 9.45, 0.31))
    h.view = {'az': 1.25, 'el': 0.42, 'dist': 6.6}
    h.extra = {'note': 'bounds without the fast line, which runs up to the crown'}
    return h.finish(out, skip_bounds=(WIRE,), refine=0.02)


# ================================================================ top drive and traveling block
def sheave(h, mat, c, r, seg=26, bore=0.1):
    """Rope sheave turning about Z: r = groove radius."""
    h.lathe(mat, c, Z, [(bore, -0.03), (r - 0.015, -0.03), (r + 0.06, -0.046), (r + 0.002, 0), (r + 0.06, 0.046), (r - 0.015, 0.03), (bore, 0.03)], seg, loop=True)


def top_drive(out):
    h = Hero('top_drive', 'Top drive and traveling block')
    # ---------------------------------------------- main shaft, valve and saver sub (turning)
    with h.move('quill', 'spin', (0, 0, 0), Y), h.on(tag='quill'):
        h.lathe(STEEL, (0, 0, 0), Y, [(0.05, 0.0), (0.082, 0.0), (0.09, 0.012), (0.09, 0.2), (0.078, 0.225), (0.078, 0.262), (0.1, 0.285), (0.1, 0.56), (0.08, 0.59), (0.08, 0.64),
                                      (0.092, 0.66), (0.092, 0.86), (0.08, 0.88), (0.08, 1.2)], 20, caps='start')
        for k in range(2):  # valve crank sockets
            d = (math.cos(0.6 + PI * k), 0, math.sin(0.6 + PI * k))
            h.lathe(STEEL, vec((0, 0.42, 0)) + vec(d) * 0.094, d, [(0.034, 0), (0.034, 0.014), (0.02, 0.016), (0.02, 0.004), (0, 0.004)], 10, caps=False)
    h.anchor('quill', (0.12, 0.45, 0))

    # ---------------------------------------------- gearbox and main bearing housing
    gb = [(-0.56, -0.46), (0.28, -0.52), (0.56, -0.28), (0.56, 0.28), (0.28, 0.52), (-0.56, 0.46)]
    fl = [(-0.6, -0.5), (0.3, -0.565), (0.605, -0.3), (0.605, 0.3), (0.3, 0.565), (-0.6, 0.5)]
    with h.on(tag='gearbox'):
        h.cast(RED, gb, 1.56, 2.2, 'y', [0.08, 0.2, 0.2, 0.2, 0.2, 0.08], 3, 0.035, 2)
        h.cast(RED, fl, 1.86, 1.915, 'y', [0.08, 0.2, 0.2, 0.2, 0.2, 0.08], 3, 0.006, 1)
        for x, z in ((-0.5, 0.485), (-0.3, 0.498), (-0.1, 0.515), (0.12, 0.532), (0.31, 0.53), (0.47, 0.4), (0.565, 0.23), (0.578, 0.0)):
            for k in ((-1, 1) if z else (1,)):
                h.nut(STEEL, (x, 1.915, z * k), Y, 0.017, 0.018)
        h.lathe(RED, (0, 0, 0), Y, [(0.2, 1.3), (0.27, 1.32), (0.27, 1.4), (0.36, 1.42), (0.36, 1.46), (0.3, 1.47), (0.33, 1.57)], 24, caps='start')
        h.bolts(STEEL, (0, 1.42, 0), NY, 0.32, 12, 0.017, 0.018)
        for a in (40, 90, 140, 220, 270, 320):  # ribs between housing and gearbox
            t = math.radians(a)
            e = vec((math.cos(t), 0, math.sin(t)))
            h.gusset(RED, e * 0.29 + vec((0, 1.565, 0)), e * 0.18, (0, -0.1, 0), 0.02)
        h.plate_label((0.562, 1.72, 0.12), X, 0.18, 0.1)
        h.lathe(STEEL, (0.558, 1.70, -0.14), X, [(0.04, 0), (0.036, 0.014), (0.026, 0.014), (0, 0.006)], 10, caps=False)
        h.nut(STEEL, (0.12, 1.62, 0.505), (0.2, 0, 1), 0.026, 0.03)
        # trunnions for the bail
        for s in (-1, 1):
            h.lathe(RED, (0, 2.0, 0), (s, 0, 0), [(0.15, 0.5), (0.15, 0.585), (0.13, 0.6)], 18, caps='end')
            h.lathe(STEEL, (0, 2.0, 0), (s, 0, 0), [(0.075, 0.55), (0.075, 0.715), (0.065, 0.725)], 14, caps='end')
            h.box(STEEL, (s * 0.722, 2.0, 0), (0.014, 0.19, 0.05))
            for y in (-0.075, 0.075):
                h.nut(STEEL, (s * 0.729, 2.0 + y, 0), (s, 0, 0), 0.014, 0.012)

    # ---------------------------------------------- hollow-shaft motor, washpipe and gooseneck
    with h.on(tag='motor'):
        R, n = 0.455, 28
        prof = []
        for k in range(n):
            a = 2 * PI * k / n
            for w, r in ((-0.9, 0.88), (-0.25, 1.0), (0.25, 1.0), (0.9, 0.88)):
                prof.append((math.cos(a + w * PI / n) * R * r, math.sin(a + w * PI / n) * R * r))
        h.skin(GREY, [[(u, y, v) for u, v in prof] for y in (2.36, 3.14)], caps=False, smooth=20)
        h.lathe(GREY, (0, 0, 0), Y, [(0.4, 2.18), (0.5, 2.19), (0.5, 2.24), (0.47, 2.25), (0.47, 2.37), (0.39, 2.37)], 26, caps=False)
        h.lathe(GREY, (0, 0, 0), Y, [(0.39, 3.13), (0.47, 3.13), (0.47, 3.28), (0.44, 3.32), (0.27, 3.36), (0.25, 3.42), (0, 3.42)], 26, caps=False)
        h.bolts(STEEL, (0, 2.24, 0), Y, 0.485, 10, 0.016, 0.018, 0.3)
        h.bolts(STEEL, (0, 3.32, 0), Y, 0.37, 8, 0.016, 0.02, 0.2)
        for a in (25, 205):
            t = math.radians(a)
            h.eye(GREY, (0.36 * math.cos(t), 3.325, 0.36 * math.sin(t)), (-math.sin(t), 0, math.cos(t)), 0.05, 0.03, seg=6)
        h.anchor('motor', (0.32, 3.45, 0.3))
    with h.on(tag='gooseneck'):
        h.lathe(STEEL, (0, 0, 0), Y, [(0.095, 3.42), (0.095, 3.47), (0.055, 3.48), (0.055, 3.6), (0.095, 3.61), (0.095, 3.66)], 16, caps=False)  # washpipe
        for k in range(3):  # open bonnet around the washpipe
            t = PI / 2 + 2 * PI * k / 3
            e = vec((math.cos(t), 0, math.sin(t)))
            h.bar(RED, e * 0.19 + vec((0, 3.41, 0)), e * 0.16 + vec((0, 3.7, 0)), 0.07, 0.045, up=e, b=0.006)
        h.lathe(RED, (0, 0, 0), Y, [(0.1, 3.67), (0.2, 3.67), (0.2, 3.715), (0.13, 3.73), (0.105, 3.8)], 20, caps='start')
        h.bolts(STEEL, (0, 3.715, 0), Y, 0.165, 6, 0.014, 0.016)
        h.tube(RED, [(0, 3.78, 0), (0, 4.02, 0), (0, 4.02, -0.75), (0, 3.36, -0.75)], 0.078, 14, 0.3, 6)
        h.lathe(STEEL, (0, 0, -0.75), Y, [(0.07, 3.2), (0.1, 3.2), (0.1, 3.3), (0.128, 3.31), (0.128, 3.39), (0.1, 3.4), (0.078, 3.45)], 16, caps='start')  # union to the rotary hose
        for k in range(3):
            t = 2 * PI * k / 3 + 0.5
            e = vec((math.cos(t), 0, math.sin(t)))
            h.bar(STEEL, vec((0, 3.35, -0.75)) + e * 0.11, vec((0, 3.35, -0.75)) + e * 0.185, 0.045, 0.06, b=0.006)
        t = -unit((0.8, 4.5, 0.6))  # end of the rotary hose: sleeve and first piece, in the direction of the hose drawn by the app
        e = vec((0, 3.21, -0.75))
        h.lathe(STEEL, e, t, [(0.095, 0), (0.095, 0.05), (0.088, 0.06), (0.088, 0.24), (0.08, 0.26)], 14, caps=False)
        h.rod(RUB, e + t * 0.24, e + t * 0.68, 0.079, 12, caps=False)
        h.lathe(RED, (0, 4.02, -0.36), Y, [(0.05, 0.06), (0.05, 0.13), (0.068, 0.14), (0.068, 0.17), (0.055, 0.18)], 12, caps='end')  # plug on top of the bend
        h.anchor('gooseneck', (0, 4.2, -0.5))

    # ---------------------------------------------- cooling blower with duct
    with h.on(tag='blower'):
        cx, cy, z0, z1 = 0.05, 3.0, 0.56, 0.76
        sp = [(cx + math.cos(math.radians(a)) * r, cy + math.sin(math.radians(a)) * r) for a, r in ((-20, 0.27), (15, 0.262), (50, 0.252), (85, 0.243), (120, 0.234), (155, 0.226), (180, 0.22))]
        h.cast(GREY, sp + [(cx - 0.22, 2.62), (cx + 0.02, 2.62), (cx + 0.05, 2.78)], z0, z1, 'z', 0.012, 1, 0.012)
        for z in (z0 + 0.006, z1 - 0.006):
            h.cast(GREY, [(cx - 0.25, 2.7), (cx + 0.05, 2.7), (cx + 0.05, 2.66), (cx - 0.25, 2.66)], z - 0.012, z + 0.012, 'z')
        h.skin(GREY, [[(cx - 0.21, 2.64, z0 + 0.01), (cx + 0.01, 2.64, z0 + 0.01), (cx + 0.01, 2.64, z1 - 0.01), (cx - 0.21, 2.64, z1 - 0.01)],
                      [(cx - 0.21, 2.5, z0 - 0.02), (cx + 0.01, 2.5, z0 - 0.02), (cx + 0.01, 2.42, z1 - 0.02), (cx - 0.21, 2.42, z1 - 0.02)],
                      [(cx - 0.21, 2.5, 0.38), (cx + 0.01, 2.5, 0.38), (cx + 0.01, 2.36, 0.38), (cx - 0.21, 2.36, 0.38)]])
        h.lathe(GREY, (cx, cy, z1), Z, [(0.17, -0.01), (0.17, 0.02), (0.15, 0.03)], 18, caps=False)
        with h.on(uvs=4.0):
            h.disc(GRAT, (cx, cy, z1), Z, 0.155, 0, 0.018, 18)
        h.motor(GREY, (cx, cy, z1 + 0.02), Z, 0.105, 0.23, ribs=12, seg=14, feet=False, box=0, sleek=True)
        for y in (2.86, 3.2):
            h.bar(RED, (0.05, y, 0.4), (0.05, y, z0 + 0.01), 0.1, 0.04, b=0.005)

    # ---------------------------------------------- terminal box, cables, hydraulic manifold
    with h.on(tag='electric'):
        with h.at((0.42, 2.86, -0.27), unit((0.55, 0, 0.84)), Y):
            h.box(GREY, (0, 0, -0.1), (0.3, 0.44, 0.22), 0.012)
            h.box(GREY, (0, 0, -0.222), (0.32, 0.46, 0.022), 0.006)
            for i in (-1, 1):
                for j in (-1, 0, 1):
                    h.nut(STEEL, (i * 0.14, j * 0.19, -0.233), NZ, 0.011, 0.01)
            for k in (-1, 0, 1):
                h.gland((k * 0.09, -0.22, -0.1), NY, 0.026)
        c = [vec((0.42, 2.86, -0.27)) + unit((0.55, 0, 0.84)) * k * 0.09 + vec((0.084, -0.27, -0.055)) for k in (-1, 0, 1)]
        for k in range(3):
            h.hose([c[k], c[k] + vec((0.0, -0.18, -0.02)), (0.3, 2.42 - 0.03 * k, -0.62 + 0.02 * k), (-0.3, 2.4 - 0.035 * k, -0.62 + 0.02 * k), (-0.78, 2.62 - 0.05 * k, -0.5 - 0.04 * k)], 0.02, 6, 3, ends=False)
        h.box(DARK, (-0.72, 2.58, -0.58), (0.16, 0.34, 0.03), 0.004)  # bulkhead plate with connectors
        for k in range(3):
            h.lathe(STEEL, (-0.78, 2.62 - 0.05 * k + 0.0, -0.5 - 0.04 * k), X, [(0.03, -0.03), (0.034, 0), (0.034, 0.05), (0.024, 0.06)], 8)

    # ---------------------------------------------- bail between trunnions and block
    with h.on(tag='bail'):
        for s in (-1, 1):
            h.lathe(YEL, (s * 0.665, 2.0, 0), X, [(0.08, -0.045), (0.125, -0.045), (0.14, -0.03), (0.14, 0.03), (0.125, 0.045), (0.08, 0.045)], 18, loop=True)
            h.lathe(YEL, (s * 0.2, 4.5, 0), X, [(0.075, -0.045), (0.125, -0.045), (0.14, -0.03), (0.14, 0.03), (0.125, 0.045), (0.075, 0.045)], 18, loop=True)
            P = [(s * 0.665, 2.1, 0), (s * 0.665, 3.5, 0), (s * 0.24, 4.2, 0), (s * 0.2, 4.4, 0)]
            h.tube(YEL, P, 0.052, 12, 0.5, 5)
    # ---------------------------------------------- traveling block
    with h.on(tag='block'):
        SY = SHEAVE_Y
        for s in (-1, 1):  # clevis
            h.cast(YEL, [(-0.15, 4.42), (-0.1, 4.34), (0.1, 4.34), (0.15, 4.42), (0.19, 4.9), (-0.19, 4.9)], s * 0.1 - 0.045 if s < 0 else 0.055, s * 0.1 + 0.045 if s > 0 else -0.055, 'x', [0.05, 0.05, 0.05, 0.05, 0, 0], 2, 0.008, 1)
        h.disc(STEEL, (0, 4.5, 0), X, 0.074, -0.31, 0.31, 14, 0.008)
        for s in (-1, 1):
            h.lathe(STEEL, (s * 0.255, 4.5, 0), (s, 0, 0), [(0.1, 0), (0.1, 0.035), (0.08, 0.04)], 6, caps='end', smooth=20)
        body = [(-0.24, 4.76), (0.24, 4.76), (0.42, 5.02), (0.42, 5.62), (0.3, 5.8), (-0.3, 5.8), (-0.42, 5.62), (-0.42, 5.02)]
        h.cast(YEL, body, -0.46, 0.46, 'z', 0.06, 2, 0.03, 2)
        plate = [(-0.3, 4.9), (0.3, 4.9), (0.46, 5.2), (0.44, 6.2), (0.36, 6.75), (0.2, 7.0), (-0.2, 7.0), (-0.36, 6.75), (-0.44, 6.2), (-0.46, 5.2)]
        for s in (-1, 1):
            h.cast(YEL, plate, s * 0.515 - 0.02, s * 0.515 + 0.02, 'z', 0.1, 2, 0.006, 1)
            h.lathe(YEL, (0, SY, s * 0.53), (0, 0, s), [(0.21, 0), (0.21, 0.04), (0.2, 0.05), (0.12, 0.05)], 20, caps=False)
            h.lathe(STEEL, (0, SY, s * 0.53), (0, 0, s), [(0.12, 0.03), (0.12, 0.075), (0.105, 0.085), (0.03, 0.085), (0.02, 0.075), (0, 0.075)], 16, caps=False)
            h.bolts(STEEL, (0, SY, s * 0.58), (0, 0, s), 0.165, 6, 0.017, 0.015)
            for x, y in ((-0.34, 5.15), (0.34, 5.15), (-0.34, 5.5), (0.34, 5.5), (0.0, 5.04)):
                h.nut(STEEL, (x, y, s * 0.535), (0, 0, s), 0.026, 0.022)
            h.eye(YEL, (0, 6.99, s * 0.515), Z, 0.05, 0.036, seg=6)
            h.plate_label((0, 5.72, s * 0.536), (0, 0, s), 0.22, 0.12)
        h.disc(STEEL, (0, SY, 0), Z, 0.098, -0.5, 0.5, 14)
        for x, y in ((-0.33, 6.86), (0.33, 6.86)):  # spacers between the side plates
            h.rod(YEL, (x * 0.6, y + 0.02, -0.5), (x * 0.6, y + 0.02, 0.5), 0.028, 8, caps=False)
        for s in (-1, 1):  # rope guards at the lower half of the sheaves
            a = (196, 246) if s < 0 else (294, 344)
            h.cast(YEL, arc(0, SY, 0.668, *a, 5) + arc(0, SY, 0.65, *a, 5)[::-1], -0.5, 0.5, 'z')
            for zz in (-0.485, 0.485):
                t = math.radians(sum(a) / 2)
                h.bar(YEL, (math.cos(t) * 0.4, SY + math.sin(t) * 0.4, zz), (math.cos(t) * 0.66, SY + math.sin(t) * 0.66, zz), 0.03, 0.09, up=(-math.sin(t), math.cos(t), 0))
        h.anchor('block', (0.0, 7.18, 0.0))
    with h.move('sheaves', 'spin', (0, SHEAVE_Y, 0), Z), h.on(tag='sheaves'):
        for z in BLOCK_Z:
            sheave(h, STEEL, (0, SHEAVE_Y, z), GROOVE, 28)

    # ---------------------------------------------- guide dolly on the mast rails
    with h.on(tag='dolly'):
        for s in (-1, 1):
            h.channel(DARK, (-0.76, 0.98, s * 0.27), (-0.76, 3.56, s * 0.27), 0.16, 0.08 * s, 0.014 if s > 0 else 0.014, up=X)
        for y in (1.02, 1.62, 2.24, 2.9, 3.5):
            h.box(DARK, (-0.76, y, 0), (0.1, 0.1, 0.56), 0.006)
        for s in (-1, 1):
            for y in (1.7, 2.08):
                h.bar(DARK, (-0.52, y, s * 0.27), (-0.74, y, s * 0.27), 0.05, 0.14, b=0.006)
            h.bar(DARK, (-0.4, 3.22, s * 0.2), (-0.74, 3.22, s * 0.26), 0.05, 0.12, b=0.006)
            for y in (1.2, 3.3):
                # bracket around the rail (rail x -1.09..-0.91, z 0.33..0.51), front and side rollers
                h.box(DARK, (-0.8, y, s * 0.42), (0.03, 0.34, 0.36), 0.005)
                h.box(DARK, (-0.95, y, s * 0.625), (0.3, 0.34, 0.022), 0.005)
                h.box(DARK, (-1.082 - 0.018, y, s * 0.575), (0.02, 0.34, 0.12), 0.004)
                for t in (-0.1, 0.1):
                    h.disc(STEEL, (-0.856, y + t, s * 0.42), Z, 0.052, -0.06, 0.06, 12, 0.006)
                    h.bar(DARK, (-0.856, y + t, s * 0.35), (-0.79, y + t, s * 0.35), 0.014, 0.05)
                    h.bar(DARK, (-0.856, y + t, s * 0.49), (-0.79, y + t, s * 0.49), 0.014, 0.05)
                h.disc(STEEL, (-1.0, y, s * 0.562), X, 0.05, -0.06, 0.06, 12, 0.006)
                h.nut(STEEL, (-1.0, y, s * 0.636), (0, 0, s), 0.022, 0.018)
                for yy in (-0.13, 0.13):
                    h.nut(STEEL, (-0.785, y + yy, s * 0.52), X, 0.015, 0.014)
        h.anchor('dolly', (-0.72, 3.7, 0.42))

    # ---------------------------------------------- pipe handler: rotating head, torque frame, back-up clamp
    with h.on(tag='handler'):
        h.lathe(YEL, (0, 0, 0), Y, [(0.09, 0.98), (0.2, 0.985), (0.21, 1.0), (0.21, 1.05), (0.26, 1.06), (0.26, 1.12), (0.25, 1.13), (0.25, 1.17), (0.26, 1.18), (0.26, 1.24), (0.25, 1.25), (0.25, 1.29), (0.2, 1.31)], 24, caps='start')
        h.cast(YEL, [(-0.15, -0.36), (0.15, -0.36), (0.2, -0.24), (0.2, 0.24), (0.15, 0.36), (-0.15, 0.36), (-0.2, 0.24), (-0.2, -0.24)], 1.075, 1.225, 'y', 0.03, 1, 0.012)
        for s in (-1, 1):  # ears that carry the links
            h.lathe(YEL, (0, 1.14, 0), (0, 0, s), [(0.062, 0.33), (0.055, 0.4), (0.055, 0.485), (0.078, 0.5), (0.078, 0.525), (0.07, 0.535)], 14, caps='end')
            h.bar(YEL, (-0.18, 1.15, s * 0.17), (-0.34, 1.15, s * 0.17), 0.09, 0.13, b=0.006)
            h.bar(YEL, (-0.33, 1.23, s * 0.17), (-0.33, -0.1, s * 0.17), 0.09, 0.09, up=X, b=0.008)  # torque frame legs
        for y in (0.78, 0.32):
            h.bar(YEL, (-0.33, y, -0.14), (-0.33, y, 0.14), 0.07, 0.05, up=X)
        jaw = [(-0.4, -0.25), (0.1, -0.25), (0.17, -0.18)] + [(0.105 * math.cos(math.radians(a)), 0.105 * math.sin(math.radians(a))) for a in (-52, -90, -130, 180, 130, 90, 52)] + [(0.17, 0.18), (0.1, 0.25), (-0.4, 0.25)]
        h.cast(YEL, jaw, -0.4, -0.1, 'y', [0.03, 0.03, 0.01] + [0] * 7 + [0.01, 0.03, 0.03], 1, 0.01)
        for s in (-1, 1):
            h.lathe(YEL, (0, -0.25, s * 0.25), (0, 0, s), [(0.1, 0), (0.1, 0.09), (0.085, 0.105), (0, 0.105)], 16, caps=False)
            h.bolts(STEEL, (0, -0.25, s * 0.355), (0, 0, s), 0.065, 4, 0.013, 0.012, PI / 4)
            h.box(STEEL, (0, -0.25, s * 0.083), (0.09, 0.2, 0.03))  # grip dies
            h.nut(STEEL, (-0.17, -0.18, s * 0.25), (0, 0, s), 0.022, 0.03)
            h.hose([(-0.17, -0.18, s * 0.275), (-0.18, -0.1, s * 0.31), (-0.27, 0.1, s * 0.25), (-0.27, 0.6, s * 0.245), (-0.24, 0.95, s * 0.26), (-0.17, 1.07, s * 0.19)], 0.013, 6, 3)
            h.hose([(-0.24, 1.14, s * 0.1), (-0.36, 1.2, s * 0.09), (-0.52, 1.42, s * 0.11), (-0.7, 1.6, s * 0.13)], 0.014, 6, 3)
        h.box(STEEL, (-0.7, 1.72, 0), (0.09, 0.2, 0.34), 0.008)  # hydraulic valve block on the dolly
        for z in (-0.1, 0.0, 0.1):
            h.box(GREY, (-0.63, 1.74, z), (0.06, 0.07, 0.06), 0.006)

    # ---------------------------------------------- links that carry the elevator and swing out
    LZ, EY = 0.44, -0.74
    with h.move('links', 'tilt', (0, 1.14, 0), Z, [0.0, 0.6]), h.on(tag='links'):
        for s in (-1, 1):
            z = s * LZ
            h.tube(STEEL, [(0, 0.88, z), (0, EY + 0.22, z)], 0.036, 10)
            for y, ye, k in ((1.075, 0.86, 1), (EY - 0.0, EY + 0.24, -1)):
                h.ringbar(STEEL, (0, y, z), Z, 0.095, 0.034, 9, 7, math.radians(-35), math.radians(215), start=(1, 0, 0) if k > 0 else (-1, 0, 0)) if k > 0 else \
                    h.ringbar(STEEL, (0, y, z), Z, 0.095, 0.034, 9, 7, math.radians(145), math.radians(395), start=X)
                for q in (-1, 1):
                    a = math.radians(35)
                    h.sweep(STEEL, [vec((q * 0.095 * math.cos(a), y - k * 0.095 * math.sin(a), z)), vec((q * 0.045, y - k * 0.13, z)), vec((0, y + (ye - y) * 0.95, z))], [0.034, 0.034, 0.036], 7)
    # elevator: body with two ears in the links and a door towards the racking board (1h.7a). It hangs upright
    # however far the links swing out; the door opens to let the pipe in.
    def ring(mat, prof, a0, a1, n):
        h.skin(mat, [[(r * math.cos(a), EY + y, r * math.sin(a)) for r, y in prof] for a in [a0 + (a1 - a0) * k / n for k in range(n + 1)]], True, True)

    door, body, seat = 1.22, [(0.075, 0.15), (0.075, -0.13), (0.185, -0.13), (0.205, -0.11), (0.205, 0.12), (0.18, 0.15)], [(0.068, 0.155), (0.068, 0.1), (0.1, 0.155)]
    with h.move('elevator', 'tilt', (0, EY, 0), Z, [-0.6, 0.0], parent='links'), h.on(tag='elevator'):
        ring(YEL, body, door + 0.02, 2 * PI - door - 0.02, 14)
        ring(STEEL, seat, door + 0.02, 2 * PI - door - 0.02, 12)
        for s in (-1, 1):
            h.box(YEL, (-0.03, EY, s * 0.235), (0.15, 0.16, 0.12), 0.012)
            h.lathe(YEL, (0, EY, 0), (0, 0, s), [(0.056, 0.28), (0.05, 0.36), (0.05, 0.485), (0.075, 0.5), (0.075, 0.525), (0.066, 0.535)], 12, caps='end')
        hx, hz = 0.095, -0.215  # hinge of the door
        h.disc(STEEL, (hx, EY, hz), Y, 0.024, -0.13, 0.13, 10, 0.005)
        for y in (-0.09, 0.09):
            h.box(YEL, (hx - 0.035, EY + y, hz), (0.08, 0.05, 0.05), 0.006)
        h.box(YEL, (0.075, EY, 0.215), (0.07, 0.13, 0.05), 0.008)  # keeper of the latch
    with h.move('elev_door', 'lever', (hx, EY, hz), Y, [0.0, 1.9], parent='elevator'), h.on(tag='elevator'):
        ring(YEL, body, -door, door, 10)
        ring(STEEL, seat, -door, door, 8)
        h.box(YEL, (hx + 0.012, EY, hz + 0.01), (0.06, 0.10, 0.05), 0.006)
        h.box(YEL, (0.115, EY, 0.205), (0.08, 0.12, 0.07), 0.01)  # latch with its handle
        h.sweep(YEL, [vec((0.15, EY + 0.03, 0.2)), vec((0.235, EY + 0.03, 0.18)), vec((0.265, EY + 0.03, 0.07))], 0.013, 6, True)
    h.anchor('links', (0.0, 0.3, LZ + 0.06))
    h.anchor('elevators', (0.2, EY + 0.2, 0.0))

    # ---------------------------------------------- service loop bracket and umbilicals
    with h.on(tag='service_loop'):
        h.bar(DARK, (-0.76, 3.44, 0.3), (-0.62, 3.44, 0.86), 0.08, 0.1, b=0.006)
        h.bar(DARK, (-0.76, 3.1, 0.3), (-0.65, 3.4, 0.74), 0.05, 0.05)
        h.cast(DARK, [(-0.66 + 0.17 * math.cos(math.radians(a)), 3.42 + 0.17 * math.sin(math.radians(a))) for a in range(0, 181, 30)] + [(-0.66 + 0.15 * math.cos(math.radians(a)), 3.42 + 0.15 * math.sin(math.radians(a))) for a in range(180, -1, -30)], 0.7, 0.96, 'z')
        for k in range(3):  # cables over the saddle: motor side and dolly side
            z = 0.755 + 0.075 * k
            h.sweep(RUB, [vec((-0.4 + 0.03 * k, 2.3, 0.62)), vec((-0.42, 2.7, z - 0.05)), vec((-0.462, 3.2, z)), vec((-0.475, 3.45, z)), vec((-0.54, 3.58, z)), vec((-0.66, 3.625, z)), vec((-0.78, 3.58, z)), vec((-0.848, 3.45, z)),
                          vec((-0.86, 3.0, z)), vec((-0.86, 2.2, z - 0.02)), vec((-0.86, 1.95, z - 0.06)), vec((-0.84, 1.82, z - 0.2)), vec((-0.78, 1.78, 0.42))], 0.03, 7)
        h.box(DARK, (-0.72, 1.8, 0.42), (0.12, 0.26, 0.2), 0.008)
        h.box(GREY, (-0.42, 2.2, 0.56), (0.26, 0.2, 0.12), 0.01)
    h.view = {'az': 1.3, 'el': 0.08, 'dist': 11.0}  # through the open front of the mast
    h.extra = {'note': 'origin = tip of the saver sub, all positions are relative to it; the app moves the whole model up and down'}
    return h.finish(out, refine=0.04)


# ================================================================ crown block
def crown_block(out):
    h = Hero('crown_block', 'Crown block')
    C, AY = CROWN, CROWN_AXIS
    with h.on(tag='frame'):
        for s in (-1, 1):
            h.ibeam(YEL, (-1.22, C - 0.25, s * 1.08), (1.22, C - 0.25, s * 1.08), 0.46, 0.22, 0.028)
            h.ibeam(YEL, (s * 1.1, C - 0.25, -0.98), (s * 1.1, C - 0.25, 0.98), 0.44, 0.2, 0.026)
            for x in (-0.55, 0.55):
                h.box(YEL, (x, C - 0.25, s * (1.08 + 0.06)), (0.016, 0.4, 0.09))
        for z in (-0.66, 0.46, 0.79):  # beams under the bearings
            h.ibeam(YEL, (-1.18, C + 0.14, z), (1.18, C + 0.14, z), 0.32, 0.18, 0.024)
        for x in (-1.5, 1.5):  # brackets under the platform
            for z in (-1.08, 0.0, 1.08):
                s = 1 if x > 0 else -1
                h.bar(YEL, (s * 1.12, C + 0.01, z), (s * 1.8, C + 0.01, z), 0.07, 0.07)
                h.bar(YEL, (s * 1.15, C - 0.4, z), (s * 1.72, C - 0.02, z), 0.05, 0.05)
        for z in (-1.8, 1.8):
            s = 1 if z > 0 else -1
            for x in (-0.95, 0.95):
                h.bar(YEL, (x, C + 0.01, s * 1.1), (x, C + 0.01, s * 1.8), 0.07, 0.07)
                h.bar(YEL, (x, C - 0.4, s * 1.18), (x, C - 0.02, s * 1.72), 0.05, 0.05)
    with h.on(tag='platform'):
        W, E, N, S = -1.32, 0.8, -1.0, 0.98  # opening for the sheaves
        for x0, x1, z0, z1 in ((-1.8, 1.8, -1.8, N), (-1.8, 1.8, S, 1.8), (E, 1.8, N, S), (-1.8, W, -0.12, S)):
            h.box(GRAT, ((x0 + x1) / 2, C + 0.075, (z0 + z1) / 2), (x1 - x0 - 0.01, 0.05, z1 - z0 - 0.01))
        for p, q in (((W, N), (E, N)), ((E, N), (E, S)), ((E, S), (W, S)), ((W, S), (W, -0.12)), ((W, -0.12), (-1.8, -0.12)), ((-1.8, N), (W, N))):
            h.bar(YEL, (p[0], C + 0.13, p[1]), (q[0], C + 0.13, q[1]), 0.012, 0.16)
        h.anchor('platform', (1.3, C + 0.35, 1.3))

    def pillow(x, z, t):
        with h.at((x, 0, z)):
            h.cast(RED, [(-0.27, C + 0.30), (0.27, C + 0.30), (0.27, C + 0.37), (0.17, C + 0.42), (0.17, AY), (0.1, AY + 0.15), (-0.1, AY + 0.15), (-0.17, AY), (-0.17, C + 0.42), (-0.27, C + 0.37)],
                   -t, t, 'z', [0.01, 0.01, 0.02, 0.04, 0.08, 0.08, 0.08, 0.08, 0.04, 0.02], 1, 0.008)
            for s in (-1, 1):
                h.nut(STEEL, (s * 0.22, C + 0.375, 0), Y, 0.026, 0.028, stud=0.02)
    with h.on(tag='bearings'):
        pillow(0, -0.66, 0.05)
        pillow(0, 0.41, 0.035)
        pillow(FAST['x'], 0.525, 0.03)
        pillow(FAST['x'], 0.79, 0.045)
        for x, z0, z1 in ((0, -0.73, 0.455), (FAST['x'], 0.49, 0.85)):
            h.disc(STEEL, (x, AY, 0), Z, 0.085, z0, z1, 14, 0.008)
        for x, z, s in ((0, -0.71, -1), (FAST['x'], 0.835, 1)):
            h.lathe(RED, (x, AY, z), (0, 0, s), [(0.13, 0), (0.13, 0.025), (0.12, 0.032), (0, 0.032)], 14, caps=False)
            h.bolts(STEEL, (x, AY, z + s * 0.032), (0, 0, s), 0.095, 4, 0.014, 0.012, PI / 4)
        # grease lines from a manifold at the platform to the two shafts
        h.box(STEEL, (0.72, C + 0.42, -0.9), (0.05, 0.12, 0.2), 0.006)
        h.bar(YEL, (0.72, C + 0.1, -0.9), (0.72, C + 0.36, -0.9), 0.04, 0.04)
        h.tube(STEEL, [(0.7, C + 0.42, -0.94), (0.4, C + 0.42, -0.94), (0.0, C + 0.6, -0.86), (0.0, AY, -0.76)], 0.009, 5, 0.06, 1)
        h.tube(STEEL, [(0.74, C + 0.45, -0.85), (0.74, C + 0.45, 0.92), (FAST['x'], C + 0.5, 0.92), (FAST['x'], AY, 0.88)], 0.009, 5, 0.06, 1)
    with h.move('sheaves', 'spin', (0, AY, 0), Z), h.on(tag='sheaves'):
        for z in CROWN_Z:
            sheave(h, STEEL, (0, AY, z), GROOVE, 28, 0.085)
    with h.move('fast_sheave', 'spin', (FAST['x'], AY, FAST['z']), Z), h.on(tag='sheaves'):
        sheave(h, STEEL, (FAST['x'], AY, FAST['z']), FAST['r'], 30, 0.085)
        for k in range(6):  # ribs on the web
            t = 2 * PI * k / 6
            e = vec((math.cos(t), math.sin(t), 0))
            h.bar(STEEL, vec((FAST['x'], AY, FAST['z'] + 0.034)) + e * 0.12, vec((FAST['x'], AY, FAST['z'] + 0.034)) + e * 0.86, 0.05, 0.012, up=Z)
    h.anchor('sheaves', (0, AY + 0.82, -0.1))
    with h.on(tag='guards'):  # line guards over the sheaves
        for cx, r, zs, a in ((0, 0.71, (-0.6, 0.35), (12, 168)), (FAST['x'], 1.035, (0.56, 0.71), (28, 152))):
            for z in zs:
                h.cast(YEL, arc(cx, AY, r + 0.045, *a, 8) + arc(cx, AY, r, *a, 8)[::-1], z - 0.006, z + 0.006, 'z')
            for k in range(4):
                t = math.radians(a[0] + (a[1] - a[0]) * (k + 0.05) / 3.1)
                e = vec((math.cos(t), math.sin(t), 0))
                q = vec((cx, AY, 0)) + e * (r + 0.022)
                h.rod(YEL, q + vec((0, 0, zs[0])), q + vec((0, 0, zs[1])), 0.014, 6, caps=False)
        for z in (-0.6, 0.35):
            for s in (-1, 1):
                t = math.radians(12)
                h.bar(YEL, (s * 0.73 * math.cos(t), AY + 0.73 * math.sin(t), z), (s * 0.73, C + 0.3, z + (-0.04 if z < 0 else 0.09)), 0.012, 0.05, up=X)
    with h.on(tag='a_frame'):
        for s in (-1, 1):
            h.bar(YEL, (-1.42, C + 0.1, s * 1.02), (-0.25, C + 2.95, s * 0.3), 0.13, 0.13, up=Z, b=0.008)
            h.box(YEL, (-1.42, C + 0.115, s * 1.02), (0.32, 0.03, 0.26))
            for i in (-1, 1):
                h.nut(STEEL, (-1.42 + i * 0.12, C + 0.13, s * 1.12), Y, 0.02, 0.02)
        h.bar(YEL, (-0.94, C + 1.27, -0.7), (-0.94, C + 1.27, 0.7), 0.09, 0.09, b=0.006)
        h.box(YEL, (-0.25, C + 3.0, 0), (0.22, 0.2, 0.86), 0.012)
        h.eye(YEL, (-0.25, C + 2.9, 0), X, 0.07, 0.03, up=NY, seg=6)
        h.disc(STEEL, (-0.25, C + 3.1, 0), Y, 0.03, 0, 0.2, 8)
        h.disc(RED, (-0.25, C + 3.3, 0), Y, 0.075, 0, 0.05, 12, 0.008)
        h.lathe(RED, (-0.25, C + 3.35, 0), Y, [(0.06, 0), (0.06, 0.09), (0.045, 0.125), (0, 0.14)], 12, caps=False)
    h.view = {'az': 0.75, 'el': 0.35, 'dist': 8.5}
    # rope runs between crown (world) and block (relative to the saver sub), one line on each side of a block sheave
    runs = [[[GROOVE, SHEAVE_Y, BLOCK_Z[4]], [GROOVE, AY, FAST['z']]]]
    for k in range(4, -1, -1):
        runs.append([[-GROOVE, SHEAVE_Y, BLOCK_Z[k]], [-GROOVE, AY, CROWN_Z[k]]])
        if k:
            runs.append([[GROOVE, SHEAVE_Y, BLOCK_Z[k - 1]], [GROOVE, AY, CROWN_Z[k]]])
    h.extra = {'reeving': {'about': 'rope runs, each [point on the block relative to the saver sub, point on the crown in world coordinates]; illustrative', 'runs': runs}}
    return h.finish(out, refine=0.03)


# ================================================================ valves
TURNS = round(8 * PI, 4)  # handwheel: four turns between closed and open (illustrative)


def gate_valve(h, name, r, out, wheel, body=GREY, wcol=RED, L=0.46, seg=14, rim=(20, 6), spokes=4, is_open=True, nb=6, fine=True, reach=0.0):
    """Gate valve without its end flanges. Local +X = pipe, +Y = stem; out = height of the wheel.

    reach: the wheel stands so far to the side (local -Z) on a shaft, driven through a pair of bevel gears in a case."""
    k = r / 0.07
    h.cast(body, [(-0.11 * k, -0.2 * k), (0.11 * k, -0.2 * k), (0.11 * k, 0.13 * k), (-0.11 * k, 0.13 * k)], -0.1 * k, 0.1 * k, 'z', 0.045 * k, 2, 0.014 * k, 1)
    for s in (-1, 1):
        h.lathe(body, (0, 0, 0), (s, 0, 0), [(r * 1.42, 0.1 * k), (r * 1.3, 0.13 * k), (r * 1.3, L / 2 - 0.05), (r * 1.55, L / 2 - 0.028)] if fine else [(r * 1.36, 0.1 * k), (r * 1.36, L / 2 - 0.02)], seg, caps=False)
    y = 0.125 * k
    h.lathe(body, (0, y, 0), Y, [(0.1 * k, 0), (0.1 * k, 0.036 * k), (0.062 * k, 0.042 * k), (0.052 * k, 0.12 * k), (0.066 * k, 0.125 * k), (0.066 * k, 0.17 * k), (0.03 * k, 0.185 * k)] if fine else
            [(0.1 * k, 0), (0.1 * k, 0.036 * k), (0.056 * k, 0.042 * k), (0.052 * k, 0.12 * k), (0.066 * k, 0.127 * k), (0.06 * k, 0.18 * k)], seg, caps='end')
    h.bolts(STEEL, (0, y + 0.037 * k, 0), Y, 0.081 * k, nb, 0.0125 * k, 0.015 * k)
    h.rod(STEEL, (0, y + 0.17 * k, 0), (0, out - wheel * 0.25, 0), 0.017 * k, 8 if fine else 6, caps=False)
    if fine:
        h.nut(STEEL, (0, -0.2 * k, 0), NY, 0.024 * k, 0.02 * k)
    if reach:
        h.box(body, (0, out, 0), (0.13, 0.13, 0.13), 0.014)
        h.lathe(body, (0, out, -0.065), NZ, [(0.05, 0), (0.046, 0.05), (0.03, 0.056)], 12, caps='end')
        h.rod(STEEL, (0, out, -0.11), (0, out, -reach + wheel * 0.1), 0.014, 8)
        with h.move(name, 'wheel', (0, out, -reach), NZ, [0.0, TURNS]):
            h.handwheel(wcol, (0, out, -reach), NZ, wheel, *rim, spokes=spokes, hub=wcol, phase=0.7 * ord(name[-1]))
        h.anchor(name, (0, out, -reach - 0.06))
        return
    with h.move(name, 'wheel', (0, out, 0), Y, [-TURNS, 0.0] if is_open else [0.0, TURNS]):
        h.handwheel(wcol, (0, out, 0), Y, wheel, *rim, spokes=spokes, hub=wcol, phase=0.7 * ord(name[-1]))
    h.anchor(name, (0, out + 0.06, 0))


def butterfly(h, name, r, body=GREY, nb=8, seg=24, lever=0.42, is_open=True, blind=False, R=None, reach=0.0):
    """Lug butterfly valve between two flanges. Local +X = pipe, +Y = stem.

    The lever stands along the pipe when the valve is open; at 0 it is drawn in its rest position.
    reach: so much higher stands the lever, on a rod inside a tube, for somebody on a deck above the valve."""
    R = R or r * 1.62
    w, t = r * 0.24, r * 0.2
    prof = [(r * 1.02, -w - t - r * 0.1), (R, -w - t), (R, -w), (R * 0.93, -w + 0.002), (R * 0.93, w - 0.002), (R, w), (R, w + t)]
    h.lathe(body, (0, 0, 0), X, prof if blind else prof + [(r * 1.02, w + t + r * 0.1)], seg, caps='end' if blind else False)
    for s in (-1, 1):
        h.bolts(STEEL, (s * (w + t), 0, 0), (s, 0, 0), (r + R) / 2 + r * 0.04, nb, r * 0.095, r * 0.09, PI / nb)
    y0 = R * 0.97
    h.lathe(body, (0, 0, 0), Y, [(r * 0.22, y0 - 0.02), (r * 0.2, y0 + r * 0.42), (r * 0.42, y0 + r * 0.46), (r * 0.42, y0 + r * 0.55)], 8, caps='end')
    top = y0 + r * 0.55
    n, sect = 4, []  # notched sector plate
    for k in range(n):
        for q, rr in ((0.0, 0.98), (0.55, 0.98), (0.56, 0.84), (0.99, 0.84)):
            a = math.radians(-14 + (118 / n) * (k + q))
            sect.append((math.cos(a) * r * rr, -math.sin(a) * r * rr))
    foot, top = top, top + reach
    h.cast(body, sect + [(-r * 0.3, -r * 0.3), (-r * 0.3, r * 0.3), (r * 0.2, r * 0.3)], top, top + 0.008, 'y')
    if reach:
        h.lathe(body, (0, 0, 0), Y, [(0.034, foot + 0.16), (0.026, foot + 0.17), (0.026, top - 0.03), (0.055, top - 0.025), (0.055, top)], 8, caps='end')
    q = round(PI / 2, 4)
    with h.move(name, 'lever', (0, top, 0), Y, [q, 0.0] if is_open else [0.0, -q]):
        if reach:
            h.lathe(RED, (0, 0, 0), Y, [(0.03, foot), (0.03, foot + 0.09), (0.014, foot + 0.1), (0.014, foot + 0.2)], 6, caps=False)
        with h.at((0, top + 0.008, 0), X if is_open else NZ, Y):
            h.disc(RED, (0, 0, 0), Y, r * 0.17, 0, r * 0.2, 6, smooth=20, caps='end')
            h.sweep(RED, [vec((-r * 0.12, r * 0.12, 0)), vec((r * 0.7, r * 0.12, 0)), vec((r * 1.0, r * 0.3, 0)), vec((lever, r * 0.42, 0))], [r * 0.1, r * 0.1, r * 0.085, r * 0.12], 6, True)
            h.sweep(RED, [vec((r * 0.75, r * 0.02, 0)), vec((r * 1.2, r * 0.2, 0)), vec((lever - r * 0.2, r * 0.17, 0))], r * 0.035, 4)
    h.anchor(name, (0, top + r * 0.5 + 0.08, 0))


def ball_valve(h, name, r, lever=0.2, is_open=False, body=STEEL):
    """Small ball valve: local +X = pipe, +Y = stem."""
    k = r / 0.03
    h.lathe(body, (0, 0, 0), X, [(r * 1.5, -0.085 * k), (r * 1.6, -0.08 * k), (r * 1.6, -0.045 * k), (r * 1.9, -0.035 * k), (r * 1.9, 0.035 * k), (r * 1.6, 0.045 * k), (r * 1.6, 0.08 * k), (r * 1.5, 0.085 * k)], 12, smooth=40)
    h.lathe(body, (0, 0, 0), Y, [(0.026 * k, 0.04 * k), (0.026 * k, 0.07 * k), (0.012 * k, 0.075 * k), (0.012 * k, 0.1 * k)], 10, caps='end')
    with h.move(name, 'lever', (0, 0.095 * k, 0), Y, [round(PI / 2, 4), 0.0] if is_open else [0.0, round(-PI / 2, 4)]):
        with h.at((0, 0.095 * k, 0), X if is_open else NZ, Y):
            h.bar(RED, (-0.02 * k, 0, 0), (0.05 * k, 0, 0), 0.034 * k, 0.008 * k)
            h.bar(RED, (0.045 * k, 0, 0), (0.075 * k, 0.025 * k, 0), 0.03 * k, 0.008 * k)
            h.bar(RED, (0.07 * k, 0.024 * k, 0), (lever, 0.026 * k, 0), 0.026 * k, 0.008 * k)
            h.box(RED, (lever * 0.72, 0.026 * k, 0), (lever * 0.5, 0.02 * k, 0.034 * k), 0.004 * k)
            h.nut(RED, (0, 0.004 * k, 0), Y, 0.015 * k, 0.012 * k)
    h.anchor(name, (0, 0.2 * k, 0))


def ubolt(h, c, r, seat, axis=X):
    """U-bolt over a pipe through c (radius r); seat = height of the saddle below c."""
    d = unit(np.cross(axis, Y))
    C = vec(c)
    P = [C + d * (r + 0.008) + vec((0, -seat, 0))] + [C + d * (r + 0.008) * math.cos(t) + vec((0, (r + 0.008) * math.sin(t), 0)) for t in [PI * k / 8 for k in range(9)]] + [C - d * (r + 0.008) + vec((0, -seat, 0))]
    h.sweep(STEEL, P, 0.0075, 5)
    for s in (-1, 1):
        h.nut(STEEL, C + d * s * (r + 0.008) + vec((0, -seat + 0.012, 0)), Y, 0.014, 0.014)


# ================================================================ standpipe manifold
def standpipe_manifold(out):
    h = Hero('standpipe_manifold', 'Standpipe manifold', floor=FLOOR)
    R, y, z = 0.1, 7.6, -4.0
    xa, xc, xb, L = -4.95, -4.13, -3.42, 0.56
    # the pipe itself (line_discharge, radius 0.1) stays in rig_main.glb: occluders stand in for it
    h.occ = [((-6.8, y - 0.09, z - 0.09), (-2.95, y + 0.09, z + 0.09)), ((-3.04, y, -4.0), (-2.86, y + 3, -2.86))]
    for name, x in (('sp_valve_a', xa), ('sp_valve_b', xb)):
        with h.at((x, y, z)), h.on(tag='valves'):
            gate_valve(h, name, R, 0.66, 0.2, L=L, seg=18, rim=(24, 7), spokes=5, nb=8)
            h.plate_label((0, -0.02, -0.1435), NZ, 0.12, 0.07)
            h.gland((-0.12, 0.21, 0.06), NX, 0.014)
    with h.on(tag='flanges'):
        for x in (xa - L / 2, xa + L / 2, xb - L / 2, xb + L / 2):
            h.joint(GREY, (x, y, z), X, R, 0.19, 0.036, 8, 20)
        h.joint(GREY, (-5.95, y, z), X, R, 0.19, 0.036, 8, 20)
    # cross block with gauge, pressure sensor and bleed line
    with h.on(tag='block'):
        h.box(GREY, (xc, y, z), (0.34, 0.34, 0.34), 0.03, 2)
        for s in (-1, 1):
            h.lathe(GREY, (xc, y, z), (s, 0, 0), [(0.155, 0.165), (0.15, 0.185), (0.105, 0.225)], 18, caps=False)
        for s, d in ((1, Y), (1, Z)):
            h.lathe(GREY, (xc, y, z), d, [(0.12, 0.165), (0.12, 0.2), (0.112, 0.207), (0.05, 0.207)], 18, caps=False)
            h.bolts(STEEL, vec((xc, y, z)) + vec(d) * 0.205, d, 0.09, 6, 0.016, 0.018)
        h.blind(GREY, (xc, y - 0.165, z), NY, 0.06, 0.12, 0.018, 6, 16)
        h.plate_label((xc, y, z - 0.171), NZ, 0.16, 0.09)
    with h.on(tag='instruments'):
        h.lathe(STEEL, (xc, y + 0.2, z), Y, [(0.05, 0), (0.05, 0.03), (0.032, 0.04), (0.032, 0.1)], 12, caps=False)
        h.box(STEEL, (xc, y + 0.34, z), (0.12, 0.1, 0.1), 0.01)
        h.gauge('needle', (xc, y + 0.39, z), NZ, R=0.11, stem=0.05)
        h.nut(STEEL, (xc + 0.06, y + 0.34, z), X, 0.026, 0.03)
        h.lathe(STEEL, (xc + 0.09, y + 0.34, z), X, [(0.02, 0), (0.034, 0.01), (0.034, 0.1), (0.028, 0.11), (0.028, 0.15), (0.014, 0.16)], 14, caps='end')
        h.hose([(xc + 0.24, y + 0.34, z), (xc + 0.33, y + 0.31, z + 0.03), (xc + 0.36, y + 0.1, z + 0.16), (xc + 0.34, 7.2, z + 0.2), (xc + 0.3, 7.06, z + 0.3), (xc + 0.2, 7.02, -2.95)], 0.008, 5, 3, ends=False)
    with h.on(tag='bleed'):
        zb = z + 0.5
        h.lathe(STEEL, (xc, y, z + 0.2), Z, [(0.05, 0), (0.05, 0.03), (0.03, 0.045)], 12, caps=False)
        h.rod(STEEL, (xc, y, z + 0.23), (xc, y, zb), 0.03, 10, caps=False)
        with h.at((xc, y, zb), Z, Y):
            ball_valve(h, 'sp_bleed', 0.032, 0.24)
        h.tube(STEEL, [(xc, y, zb), (xc, y, zb + 0.22), (xc, 7.16, zb + 0.22)], 0.03, 10, 0.07, 4)
        h.lathe(DARK, (xc, 7.0, zb + 0.22), Y, [(0.0, 0.03), (0.16, 0.03), (0.175, 0.14), (0.185, 0.14), (0.17, 0.0)], 20, caps='end')  # drip pan
    # base frame and supports
    with h.on(tag='supports'):
        for zz in (z - 0.15, z + 0.15):
            h.channel(DARK, (-5.6, 7.05, zz), (-3.05, 7.05, zz), 0.1, 0.05 if zz > z else -0.05, 0.01)
        for x in (-5.55, xc, -3.1):
            h.box(DARK, (x, 7.05, z), (0.09, 0.09, 0.3))
        for x in (-5.55, -3.12):
            h.box(DARK, (x, 7.27, z), (0.09, 0.36, 0.09), 0.006)
            h.box(DARK, (x, y - 0.135, z), (0.12, 0.05, 0.3), 0.006)
            for s in (-1, 1):
                h.gusset(DARK, (x, 7.1, z + s * 0.045), (0, 0.2, 0), (0, 0, s * 0.09), 0.012)
        ubolt(h, (-5.55, y, z), R, 0.11)
        h.lathe(DARK, (xc, 7.09, z), Y, [(0.11, 0), (0.11, 0.02), (0.05, 0.025), (0.05, 0.3), (0.1, 0.31)], 14, caps=False)
        for x in (xa, xb):
            h.box(DARK, (x, 7.05, z), (0.2, 0.09, 0.28))
            h.rod(STEEL, (x, 7.09, z), (x, y - 0.3, z), 0.028, 10, caps=False)
            h.disc(STEEL, (x, 7.17, z), Y, 0.045, 0, 0.04, 6, smooth=20)
    h.anchor('standpipe', (-2.95, 8.55, -2.8))
    h.anchor('needle', (xc, y + 0.72, z))
    h.anchor('sensor', (xc + 0.2, y + 0.42, z))
    h.view = {'az': 3.49, 'el': 0.45, 'dist': 3.6}
    return h.finish(out, refine=0.06)


# ================================================================ mud tanks
DECK = 2.77


def tank_fittings(out):
    h = Hero('tank_fittings', 'Mud tank fittings', floor=0.0)
    tanks = {1: 3.0, 2: -8.75, 3: -20.5}
    # the same places in build_rig.py, for the simple twins and the pipes
    VALVE_Z, EQUAL_Z, REACH = 15.72, 13.35, 2.93

    def tube_clamp(x, z, wall):
        """Holds the tube of a valve rod at the edge of the deck."""
        s = 1 if z > wall else -1
        h.box(GREY, (x, DECK - 0.09, (z + wall) / 2), (0.09, 0.012, abs(z - wall) + 0.05))
        h.disc(GREY, (x, DECK - 0.09, z), Y, 0.045, -0.03, 0.03, 8)
        h.box(GREY, (x, DECK - 0.12, wall + s * 0.006), (0.09, 0.08, 0.012))

    h.occ = [((cx - 5.55, 0.3, 12.5), (cx + 5.55, DECK - 0.005, 15.5)) for cx in tanks.values()]

    def agitator(name, x):
        with h.at((x, DECK, 14.0)), h.on(tag='agitators'):
            h.box(GREY, (0, 0.01, 0), (0.62, 0.02, 0.62))
            for i in (-1, 1):
                for j in (-1, 1):
                    h.box(GREY, (i * 0.2, 0.15, j * 0.17), (0.05, 0.27, 0.05))
            h.box(GREY, (0, 0.29, 0), (0.52, 0.024, 0.44))
            h.cast(GREY, [(-0.24, 0.3), (0.25, 0.3), (0.25, 0.6), (0.14, 0.655), (-0.14, 0.655), (-0.24, 0.58)], -0.185, 0.185, 'z', 0.05, 2, 0.022, 1)
            h.lathe(GREY, (0, 0, 0), Y, [(0.14, 0.65), (0.14, 0.673)], 16, caps='end')
            h.bolts(STEEL, (0, 0.673, 0), Y, 0.112, 4, 0.013, 0.012)
            h.lathe(GREY, (0.02, 0.47, 0), Z, [(0.115, 0.18), (0.115, 0.203)], 14, caps='end')
            h.bolts(STEEL, (0.02, 0.47, 0.202), Z, 0.09, 4, 0.012, 0.011)
            h.lathe(GREY, (0.24, 0.47, 0), X, [(0.14, 0), (0.185, 0.035), (0.185, 0.07)], 16, caps='end')
            h.lathe(STEEL, (-0.17, 0.62, 0.1), Y, [(0.014, 0), (0.014, 0.07), (0.026, 0.07), (0.026, 0.1)], 6, caps='end')
            h.box(STEEL, (-0.14, 0.37, 0.187), (0.1, 0.06, 0.006))
            h.small_motor(BLUE, (0.31, 0.47, 0), X, 0.175, 0.52, box=-1, cable=[(x + 0.57, DECK + 0.36, 13.74), (x + 0.6, 2.95, 13.76)])
            with h.move(name, 'spin', (0, 0.15, 0), Y):
                h.lathe(STEEL, (0, 0, 0), Y, [(0.038, -0.03), (0.038, 0.1), (0.092, 0.13), (0.092, 0.18), (0.055, 0.185), (0.055, 0.235), (0.038, 0.24), (0.038, 0.29)], 8, caps=False)
                for k in range(3):
                    t = 2 * PI / 3 * k + 0.4
                    h.nut(STEEL, (0.074 * math.cos(t), 0.181, 0.074 * math.sin(t)), Y, 0.013, 0.016)
                h.disc(STEEL, (0, 0, 0), Y, 0.042, 0.672, 0.71, 10, caps='end')
                h.box(STEEL, (0.0, 0.72, 0), (0.05, 0.02, 0.014))
        h.anchors[name] = [round(x, 3), round(DECK + 0.95, 3), 14.0]
    for name, x in (('agitator1', 5.75), ('agitator2a', -11.5), ('agitator2b', -6.0), ('agitator3a', -23.25), ('agitator3b', -17.75)):
        agitator(name, x)

    with h.on(tag='suction'):
        # Every valve is worked from the deck: its lever stands above the rail, on a rod inside a tube (1h.7b2).
        for n, x in ((2, -5.75), (3, -17.5)):  # in the present suction lines (radius 0.18)
            with h.at((x, 0.62, VALVE_Z), NZ, Y):
                butterfly(h, f'tank{n}_suction', 0.18, lever=0.31, reach=REACH)
            tube_clamp(x, VALVE_Z, 15.56)
            for d in (0.42,):
                h.bar(GREY, (x, 0.0, 16.6 + d), (x, 0.4, 16.6 + d), 0.07, 0.07)
                h.box(GREY, (x, 0.01, 16.6 + d), (0.26, 0.02, 0.2))
                h.cast(GREY, [(x + 0.2 * math.cos(math.radians(a)), 0.62 + 0.2 * math.sin(math.radians(a))) for a in (205, 230, 255, 285, 310, 335)] + [(x + 0.08, 0.38), (x - 0.08, 0.38)], 16.6 + d - 0.04, 16.6 + d + 0.04, 'z')
        # tank 1 is the settling tank under the shaker: outlet with a valve, closed by a blind flange
        h.box(GREY, (-1.6, 0.62, 15.51), (0.72, 0.62, 0.02))
        h.disc(GREY, (-1.6, 0.62, 15.5), Z, 0.18, 0, VALVE_Z - 15.57, 20)
        with h.at((-1.6, 0.62, VALVE_Z), NZ, Y):
            butterfly(h, 'tank1_suction', 0.18, lever=0.31, is_open=False, blind=True, reach=REACH)
        tube_clamp(-1.6, VALVE_Z, 15.56)
    with h.on(tag='equalizers'):
        for name, x in (('equalizer12', -2.875), ('equalizer23', -14.625)):
            with h.at((x, 1.0, EQUAL_Z), NX, Y):
                butterfly(h, name, 0.12, nb=4, seg=18, lever=0.29, reach=REACH - 0.25)
            tube_clamp(x, EQUAL_Z, 13.62)
            for s in (-1, 1):  # reinforcing rings on the tank walls
                h.lathe(GREY, (x + s * 0.27, 1.0, EQUAL_Z), (-s, 0, 0), [(0.2, 0.0), (0.2, 0.014)], 18, caps='end')

    # --- level gauges on the north side of the decks
    with h.on(tag='level'):
        for n, x in ((1, 7.55), (2, -9.55), (3, -21.3)):
            with h.at((x, DECK, 12.74)):
                h.box(GREY, (0, 0.008, 0.02), (0.3, 0.016, 0.2))
                h.channel(GREY, (-0.09, 0.016, -0.02), (-0.09, 1.32, -0.02), 0.05, 0.03, 0.006, up=X)
                h.box('Interior', (-0.09, 0.78, 0.018), (0.12, 1.02, 0.012))
                for k in range(9):
                    w = 0.05 if k % 4 else 0.085
                    y0 = 0.33 + 0.1125 * k
                    h.add(RUB, [(-0.032 - w, y0, 0.026), (-0.032, y0, 0.026), (-0.032, y0 + 0.012, 0.026), (-0.032 - w, y0 + 0.012, 0.026)], [[0, 1, 2, 3]], solid=False)
                for yy in (0.1, 1.3):  # rod guides
                    h.box(GREY, (-0.02, yy, 0.02), (0.1, 0.03, 0.04))
                    h.disc(STEEL, (0.05, yy, 0.02), Y, 0.027, -0.022, 0.022, 9)
                h.disc(STEEL, (0.05, 0, 0.02), Y, 0.045, 0.014, 0.034, 10, caps='end')
                with h.move(f'level{n}', 'slide', (0.05, 0.78, 0.02), Y, [-0.42, 0.42]):
                    h.rod(RED, (0.05, -0.3, 0.02), (0.05, 1.76, 0.02), 0.01, 6, caps=False)
                    h.disc(RED, (0.05, 0.75, 0.02), Y, 0.024, 0, 0.06, 9)
                    h.skin(RED, [[(0.04, 0.755, w), (0.04, 0.805, w), (-0.055, 0.78, w)] for w in (0.031, 0.036)])
                    h.disc(RED, (0.05, 1.74, 0.02), Y, 0.02, 0, 0.05, 8)
                h.anchor(f'level{n}', (0, 1.55, 0))

    # --- ladder hatches flush on the decks
    with h.on(tag='hatches', uvs=2.0):
        for x, z in ((3.95, 13.15), (-13.3, 14.8), (-25.0, 13.1)):
            with h.at((x, DECK, z)):
                for s in (-1, 1):
                    h.box(YEL, (s * 0.36, 0.014, 0), (0.05, 0.028, 0.77))
                    h.box(YEL, (0, 0.014, s * 0.36), (0.67, 0.028, 0.05))
                    h.box(GRAT, (s * 0.165, 0.02, 0), (0.32, 0.024, 0.66))
                    h.ringbar(STEEL, (s * 0.05, 0.03, 0), X, 0.05, 0.007, 5, 4, 0, PI, start=Z)

    # --- mud guns: swivel, deck collar and aiming handle on the present gun line (z 15.25, y 3.0)
    with h.on(tag='mud_guns'):
        for x in (-10.15, -7.35, -21.9, -19.1):
            with h.at((x, DECK, 15.25)):
                h.lathe(GREY, (0, 0, 0), Y, [(0.11, 0), (0.11, 0.018), (0.052, 0.022), (0.052, 0.06)], 12, caps='end')
                h.lathe(STEEL, (0, 0, 0), Y, [(0.045, 0.09), (0.066, 0.095), (0.066, 0.14), (0.045, 0.145)], 8, caps=False, smooth=20)
                h.disc(GREY, (0, 0.23, 0), X, 0.06, -0.085, 0.085, 10)
                h.lathe(STEEL, (0, 0, 0), Y, [(0.052, 0.27), (0.052, 0.31), (0.018, 0.33), (0.016, 0.56)], 8, caps=False)
                h.sweep(RED, [vec((-0.17, 0.55, 0)), vec((0.17, 0.55, 0))], 0.015, 7, True)
    h.anchor('mud_gun', (-7.35, DECK + 0.72, 15.25))
    h.anchor('deck', (-8.75, DECK + 0.25, 13.3))

    # --- mixing hopper, sack table, venturi and charge pump at the west end of tank 3
    hx, hz, yv = -27.6, 13.6, 0.82
    with h.on(tag='hopper'):
        prof = [(0.1, 1.08), (0.15, 1.12), (0.55, 1.56), (0.555, 1.8), (0.575, 1.8), (0.575, 1.83), (0.54, 1.83), (0.54, 1.57)]
        h.lathe(GREY, (hx, 0, hz), Y, prof, 24, caps=False)
        with h.on(uvs=2.0):
            h.disc(GRAT, (hx, 1.6, hz), Y, 0.535, 0, 0.02, 24)
        h.lathe(GREY, (hx, 0, hz), Y, [(0.17, 1.0), (0.17, 1.03), (0.15, 1.035), (0.15, 1.07), (0.17, 1.075), (0.17, 1.1)], 16)
        h.bolts(STEEL, (hx, 1.10, hz), Y, 0.15, 4, 0.014, 0.012, 0.3)
        h.sweep(RED, [vec((hx - 0.15, 1.055, hz + 0.05)), vec((hx - 0.24, 1.055, hz + 0.1)), vec((hx - 0.38, 1.1, hz + 0.2))], 0.014, 6, True)  # handle of the slide gate
        for i in (-1, 1):
            for j in (-1, 1):
                h.bar(GREY, (hx + i * 0.36, 0.006, hz + j * 0.54), (hx + i * 0.36, 1.5, hz + j * 0.40), 0.05, 0.05, up=X)
                h.box(GREY, (hx + i * 0.36, 0.008, hz + j * 0.54), (0.14, 0.016, 0.12))
            h.bar(GREY, (hx + i * 0.36, 1.3, hz - 0.42), (hx + i * 0.36, 1.3, hz + 0.42), 0.05, 0.05)
            h.bar(GREY, (hx - 0.36, 1.3, hz + i * 0.42), (hx + 0.36, 1.3, hz + i * 0.42), 0.05, 0.05)
        # venturi: nozzle flange, mixing body, diffuser, pipe to the tank
        h.box(GREY, (hx, yv, hz), (0.26, 0.2, 0.2), 0.02)
        h.lathe(GREY, (hx, 0, hz), Y, [(0.09, yv + 0.09), (0.09, 0.97), (0.17, 0.975), (0.17, 1.0)], 16, caps=False)
        h.lathe(GREY, (hx, yv, hz), NX, [(0.09, 0.12), (0.075, 0.2), (0.075, 0.27)], 14, caps=False)
        h.joint(GREY, (hx - 0.29, yv, hz), X, 0.065, 0.13, 0.02, 4, 14, hub=0, plain=True)
        h.lathe(GREY, (hx, yv, hz), X, [(0.085, 0.12), (0.055, 0.17), (0.055, 0.24), (0.085, 0.62), (0.085, 0.66)], 16, caps=False)
        h.joint(GREY, (hx + 0.68, yv, hz), X, 0.08, 0.145, 0.022, 6, 14, hub=0, plain=True)
        h.rod(GREY, (hx + 0.7, yv, hz), (-26.05, yv, hz), 0.08, 14, caps=False)
        h.lathe(GREY, (-26.1, yv, hz), NX, [(0.16, 0), (0.16, 0.014)], 16, caps='end')
        h.bar(GREY, (-26.65, 0, hz), (-26.65, yv - 0.08, hz), 0.05, 0.05)
        h.anchor('hopper', (hx, 2.0, hz))
    with h.on(tag='sack_table'):
        x0, x1, z0, z1, yt = -27.0, -26.34, 13.1, 14.1, 1.12
        h.box(GREY, ((x0 + x1) / 2, yt, (z0 + z1) / 2), (x1 - x0, 0.03, z1 - z0), 0.004)
        for x in (x0 + 0.03, x1 - 0.03):
            for z in (z0 + 0.03, z1 - 0.03):
                h.bar(GREY, (x, 0, z), (x, yt - 0.01, z), 0.045, 0.045)
            h.bar(GREY, (x, 0.3, z0 + 0.03), (x, 0.3, z1 - 0.03), 0.035, 0.035) if x > -26.6 else None
        h.bar(GREY, (x0, yt - 0.045, z0 + 0.02), (x1, yt - 0.045, z0 + 0.02), 0.02, 0.07)
        h.bar(GREY, (x0, yt - 0.045, z1 - 0.02), (x1, yt - 0.045, z1 - 0.02), 0.02, 0.07)
        for k, (cx, cz, yaw) in enumerate(((-26.67, 13.42, 0.05), (-26.66, 13.82, -0.06))):
            with h.at((cx, yt + 0.075 + (0.115 if k == 2 else 0), cz), (math.cos(yaw), 0, math.sin(yaw)), Y):
                h.cast('Interior', [(-0.27, -0.17), (0.27, -0.17), (0.27, 0.17), (-0.27, 0.17)], -0.06, 0.06, 'y', 0.1, 2, 0.045, 1, smooth=60)
    with h.on(tag='pump'):
        py, pz, vx = 0.46, 13.29, -26.62
        h.box(GREY, (-27.0, 0.12, pz), (0.98, 0.24, 0.34), 0.01)
        for x in (-27.4, -26.62):
            for s in (-1, 1):
                h.nut(STEEL, (x, 0.24, pz + s * 0.14), Y, 0.015, 0.014)
        # volute with tangential outlet
        vol = [(pz + math.cos(math.radians(a)) * r, py + math.sin(math.radians(a)) * r) for a, r in ((180, 0.17), (215, 0.176), (250, 0.182), (285, 0.188), (320, 0.194), (355, 0.2), (30, 0.2), (60, 0.195))]
        h.cast(BLUE, vol + [(pz - 0.06, 0.66), (pz - 0.17, 0.66)], vx - 0.06, vx + 0.06, 'x', 0.012, 1, 0.016)
        h.lathe(BLUE, (vx, py, pz), X, [(0.15, 0.055), (0.15, 0.075), (0.085, 0.085), (0.085, 0.13)], 16, caps=False)
        h.bolts(STEEL, (vx + 0.075, py, pz), X, 0.13, 4, 0.015, 0.012)
        h.lathe(BLUE, (vx, py, pz), NX, [(0.14, 0.055), (0.13, 0.08), (0.075, 0.09), (0.075, 0.25)], 14, caps='end')
        h.bar(BLUE, (vx - 0.16, 0.24, pz), (vx - 0.16, py - 0.05, pz), 0.12, 0.05)
        h.disc(STEEL, (vx - 0.25, py, pz), NX, 0.022, 0, 0.06, 10)
        h.disc(STEEL, (vx - 0.27, py, pz), NX, 0.055, 0, 0.03, 12, 0.004)
        h.small_motor(BLUE, (vx - 0.31, py, pz), NX, 0.16, 0.48, box=1, foot=0.215, cable=[(-27.15, 0.3, 13.62), (-27.1, 0.03, 13.72), (-25.8, 0.012, 13.95)])
        # suction from the tank, discharge to the nozzle of the venturi
        h.joint(GREY, (vx + 0.16, py, pz), X, 0.08, 0.14, 0.02, 4, 14, hub=0, plain=True)
        h.rod(GREY, (vx + 0.17, py, pz), (-26.08, py, pz), 0.08, 14, caps=False)
        h.lathe(GREY, (-26.1, py, pz), NX, [(0.15, 0), (0.15, 0.014)], 16, caps='end')
        zq = pz - 0.115
        h.joint(GREY, (vx, 0.675, zq), Y, 0.06, 0.105, 0.016, 4, 12, hub=0, plain=True)
        h.tube(GREY, [(vx, 0.68, zq), (vx, yv + 0.02, zq), (-28.14, yv + 0.02, zq), (-28.14, yv, hz), (hx - 0.28, yv, hz)], 0.058, 10, 0.11, 2)
        h.anchor('charge_pump', (vx - 0.3, 0.95, pz - 0.1))
    h.view = {'az': 0.35, 'el': 0.42, 'dist': 26.0}
    h.extra = {'views': {'hopper': {'az': -1.0, 'el': 0.4, 'dist': 4.2, 'target': [-27.3, 0.9, 13.6]},  # the row is long: cameras for its parts
                         'agitators': {'az': 0.4, 'el': 0.45, 'dist': 3.2, 'target': [-5.8, 3.15, 14.0]},
                         'suction': {'az': 0.8, 'el': 0.5, 'dist': 2.8, 'target': [-5.75, 0.75, 16.5]},
                         'equalizer': {'az': 3.3, 'el': 0.15, 'dist': 2.6, 'target': [-2.875, 1.1, 13.0]},
                         'level': {'az': 0.3, 'el': 0.2, 'dist': 2.4, 'target': [-9.55, 3.5, 12.75]}}}
    return h.finish(out, refine=0)


# ================================================================ choke manifold
SEGMENTS = {1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg'}


def valve_tag(h, n, c, right, up):
    """Plate on a valve: its number, and beside it a pointer (move flag_<n>) that lies along the pipe when the valve is
    open and across it when it is shut. right, up: as seen by whoever reads it; the pipe runs from left to right."""
    with h.at(c, right, up):
        h.box(DARK, (0, 0, -0.008), (0.196, 0.092, 0.012), 0.002)
        h.box('Interior', (-0.049, 0, 0), (0.080, 0.080, 0.006))
        a, b, t = 0.015, 0.027, 0.0075  # half width, height of a half, stroke
        bars = {'a': ((-a, b), (a, b)), 'g': ((-a, 0), (a, 0)), 'd': ((-a, -b), (a, -b)), 'f': ((-a, 0), (-a, b)), 'b': ((a, 0), (a, b)), 'e': ((-a, -b), (-a, 0)), 'c': ((a, -b), (a, 0))}
        for k in SEGMENTS[n]:
            (x0, y0), (x1, y1) = bars[k] if n > 1 else ((0, bars[k][0][1]), (0, bars[k][1][1]))
            h.box(RUB, (-0.049 + (x0 + x1) / 2, (y0 + y1) / 2, 0.0036), (abs(x1 - x0) + t, abs(y1 - y0) + t, 0.0014))
        h.disc(RUB, (0.049, 0, 0), Z, 0.041, -0.002, 0.003, 18, caps='end')
        with h.move(f'flag_{n}', 'lever', (0.049, 0, 0), Z, [0.0, round(-PI / 2, 4)]):
            h.box(YEL, (0.049, 0, 0.0048), (0.016, 0.068, 0.0036))


def choke_manifold(out):
    h = Hero('choke_manifold', 'Choke manifold', floor=0.0)
    R, FR, y = 0.07, 0.133, 1.1
    ZA, ZB, ZC = 4.62, 5.78, 5.2
    x0, off = 9.6, 0.28  # header; offset of the choke outlets towards the middle

    def joint(x, z, d=X, yy=y, r=R):
        h.joint(GREY, (x, yy, z), d, r, r * 1.9, 0.03, 8, 14, hub=0, plain=True)

    def valve(name, x, z, stem, out_=0.45, wheel=0.15):
        with h.at((x, y, z), X, stem), h.on(tag='valves'):
            gate_valve(h, name, R, out_, wheel, RED, DARK, L=0.46, seg=12, rim=(16, 5), spokes=3, is_open=False, nb=4, fine=False)

    # --- inlet header: three blocks with target flanges
    with h.on(tag='header'):
        for z in (ZA, ZC, ZB):
            h.box(RED, (x0, y, z), (0.26, 0.27, 0.26), 0.018)
        h.rod(RED, (x0, y, ZA), (x0, y, ZB), 0.09, 14, caps=False)
        for z in (ZA, ZB):
            h.blind(RED, (x0 - 0.13, y, z), NX, R, FR, 0.026, 8, 14)
        h.blind(RED, (x0, y, ZB + 0.13), Z, R, FR, 0.026, 8, 14)
        h.gauge('needle1', (x0, y + 0.135, ZC), NZ, R=0.1, stem=0.13, band=(0.44, 0.64))

    # --- the two choke legs and the straight middle line
    order = iter(range(1, 9))
    for z, s, kind in ((ZA, -1, 'hand'), (ZB, 1, 'remote')):
        o = (0, 0, s)
        zi = z - s * off
        with h.on(tag='pipes'):
            h.half_joint(GREY, (x0 + 0.13, y, z), X, R, FR)
            h.rod(RED, (x0 + 0.16, y, z), (x0 + 0.22, y, z), R * 1.36, 12, caps=False)
            h.half_joint(GREY, (11.6, y, zi), X, R, FR)
            h.rod(GREY, (10.7, y, z), (11.3, y, z), R, 12, caps=False)
            h.rod(GREY, (12.1, y, zi), (12.95, y, zi), R, 12, caps=False)
            for x in (10.25, 10.71):
                joint(x, z)
            joint(12.12, zi)
        valve(f'valve_{next(order)}', 10.02, z, o)
        valve(f'valve_{next(order)}', 10.48, z, o)
        valve(f'valve_{next(order)}', 11.89, zi, o, 0.56)
        with h.at((11.5, y, z), X, o), h.on(tag='chokes'):
            # body: flow enters from the side, turns past the stem tip and leaves along the axis into a target block
            h.lathe(YEL, (0, 0, 0), Y, [(0.1, -0.18), (0.128, -0.15), (0.128, 0.13), (0.115, 0.15), (0.09, 0.15)], 20, caps=False)
            h.lathe(YEL, (0, 0, 0), NX, [(0.1, 0.09), (0.092, 0.18), (0.07, 0.23)], 14, caps=False)
            h.box(RED, (0, -off, 0), (0.2, 0.2, 0.22), 0.015)
            h.rod(RED, (0.13, -off, 0), (0.19, -off, 0), R * 1.36, 12, caps=False)
            # bonnet nut with hammer lugs
            h.lathe(YEL, (0, 0, 0), Y, [(0.1, 0.15), (0.115, 0.155), (0.115, 0.225), (0.1, 0.235), (0.05, 0.235)], 18, caps=False)
            for k in range(4):
                t = PI / 2 * k + 0.4
                e = vec((math.cos(t), 0, math.sin(t)))
                h.bar(YEL, e * 0.1 + vec((0, 0.19, 0)), e * 0.165 + vec((0, 0.19, 0)), 0.05, 0.055)
            if kind == 'hand':
                h.lathe(STEEL, (0, 0, 0), Y, [(0.046, 0.23), (0.046, 0.3), (0.038, 0.305), (0.038, 0.32), (0.044, 0.325), (0.044, 0.34), (0.038, 0.345), (0.038, 0.36), (0.044, 0.365), (0.044, 0.38), (0.03, 0.39), (0.018, 0.4), (0.018, 0.5)], 12, caps=False)
                h.bar(STEEL, (0.05, 0.24, 0), (0.05, 0.4, 0), 0.03, 0.006, up=X)  # position scale
                h.bar(STEEL, (0.035, 0.24, 0), (0.05, 0.25, 0), 0.03, 0.02, up=X)
                with h.move('choke_hand', 'wheel', (0, 0.53, 0), Y, [0.0, TURNS]):
                    h.handwheel(YEL, (0, 0.53, 0), Y, 0.17, 20, 6, 4, hub=YEL)
                    h.rod(YEL, (0.155, 0.535, 0.05), (0.155, 0.6, 0.05), 0.011, 7)
                h.anchor('choke_hand', (0, 0.68, 0))
            else:
                h.lathe(YEL, (0, 0, 0), Y, [(0.06, 0.23), (0.06, 0.27), (0.1, 0.275), (0.1, 0.3), (0.082, 0.305), (0.082, 0.5), (0.1, 0.505), (0.1, 0.53), (0.09, 0.54), (0.04, 0.54), (0.036, 0.6), (0, 0.6)], 18, caps=False)
                h.bolts(STEEL, (0, 0.53, 0), Y, 0.083, 6, 0.012, 0.014)
                h.box(DARK, (-0.0, 0.4, 0.115), (0.09, 0.14, 0.07), 0.008)  # position transmitter
                for yy in (0.33, 0.47):  # hydraulic ports and hoses
                    h.nut(STEEL, (0.08, yy, 0), X, 0.022, 0.03)
        if kind == 'remote':
            for k, zz in enumerate((ZB + 0.33, ZB + 0.47)):
                h.tag = 'chokes'
                h.hose([(11.615, y, zz), (11.72, y + 0.02, zz), (11.8, y - 0.2, zz + 0.02), (11.86, 0.62, zz - 0.04), (11.98 + 0.05 * k, 0.33, 6.16 - 0.05 * k), (12.3, 0.29, 6.1 - 0.05 * k), (13.2, 0.29, 6.08 - 0.05 * k)], 0.013, 5, 3)
            h.anchor('remote_choke', (11.5, y + 0.32, ZB + 0.3))
        else:
            h.anchor('hand_choke', (11.5, y + 0.25, ZA))
    with h.on(tag='pipes'):
        h.half_joint(GREY, (x0 + 0.13, y, ZC), X, R, FR)
        h.rod(RED, (x0 + 0.16, y, ZC), (x0 + 0.22, y, ZC), R * 1.36, 12, caps=False)
        for x in (10.25, 10.71):
            joint(x, ZC)
        h.rod(GREY, (10.7, y, ZC), (12.95, y, ZC), R, 12, caps=False)
    # the wheels of the middle line are brought to the edge, above those of the first line: nobody can reach over it
    for n, x in ((7, 10.02), (8, 10.48)):
        with h.at((x, y, ZC), X, Y), h.on(tag='valves'):
            gate_valve(h, f'valve_{n}', R, 0.47, 0.13, RED, DARK, L=0.46, seg=12, rim=(16, 5), spokes=3, is_open=False, nb=4, fine=False, reach=1.05)
    with h.on(tag='skid'):
        h.box(DARK, (10.25, 0.915, 4.36), (0.05, 1.33, 0.05))
        h.box(DARK, (10.25, 0.257, 4.36), (0.13, 0.014, 0.13))
        h.box(DARK, (10.25, y + 0.47, 4.36), (0.56, 0.05, 0.03))
        for x in (10.02, 10.48):
            h.disc(DARK, (x, y + 0.47, 4.36), Z, 0.034, -0.025, 0.025, 12)
    # numbers and pointers, turned towards whoever stands at the wheel
    lie = 0.75  # how far a plate leans towards the reader
    for n, x, z, s in ((1, 10.02, ZA, 1), (2, 10.48, ZA, 1), (3, 11.89, ZA + off, 1), (4, 10.02, ZB, -1), (5, 10.48, ZB, -1), (6, 11.89, ZB - off, -1)):
        h.box(DARK, (x, y + 0.115, z), (0.03, 0.09, 0.03))
        valve_tag(h, n, (x, y + 0.175, z), (-s, 0, 0), (0, math.sin(lie), s * math.cos(lie)))
    for n, x in ((7, 10.02), (8, 10.48)):
        h.box(DARK, (x, y + 0.55, ZC), (0.03, 0.05, 0.03))
        valve_tag(h, n, (x, y + 0.60, ZC - 0.02), NX, (0, math.sin(1.0), math.cos(1.0)))
    h.anchor('valves', (10.25, y + 0.62, ZA - 0.1))

    # --- buffer chamber across the outlets
    with h.on(tag='buffer'):
        bx = 13.1
        h.lathe(RED, (bx, y, ZC), Z, [(0.09, -1.0), (0.09, -0.96), (0.15, -0.95), (0.195, -0.9), (0.215, -0.82), (0.215, 0.82), (0.195, 0.9), (0.15, 0.95), (0.09, 0.96), (0.09, 1.0)], 24, caps=False)
        h.blind(RED, (bx, y, ZC - 1.0), NZ, R, FR, 0.026, 8, 14)
        for z in (ZA + off, ZC, ZB - off):
            h.lathe(RED, (12.86, y, z), X, [(R * 1.02, -0.02), (0.1, 0.0), (0.105, 0.06)], 12, caps=False)
        for z in (4.5, 5.9):
            h.cast(DARK, arc(bx, y, 0.222, 200, 340, 6) + [(bx + 0.21, 0.78), (bx - 0.21, 0.78)], z - 0.04, z + 0.04, 'z')
            h.box(DARK, (bx, 0.52, z), (0.09, 0.56, 0.09))
            h.box(DARK, (bx, 0.265, z), (0.26, 0.02, 0.18))
        h.gauge('needle2', (bx, y + 0.2, 4.72), NZ, R=0.1, stem=0.13)
        h.anchor('buffer', (bx, y + 0.35, 5.6))
        h.anchor('gauges', (x0, y + 0.55, ZC))
        # outlet towards the flare: over the walkway, down into the present gas line (x 13.6, y 0.35)
        rf = 0.06
        h.tube(GREY, [(bx + 0.18, y, 5.35), (13.52, y, 5.35), (13.52, y, 7.45), (13.52, 4.05, 7.45), (13.6, 4.05, 9.5), (13.6, 0.36, 9.5)], rf, 12, 0.2, 3)
        h.joint(GREY, (13.52, y, 5.83), Z, rf, rf * 1.85, 0.026, 8, 14, hub=0, plain=True)
        h.joint(GREY, (13.52, y, 6.24), Z, rf, rf * 1.85, 0.026, 8, 14, hub=0, plain=True)
        h.lathe(GREY, (13.6, 0.35, 9.5), Y, [(0.1, 0.04), (0.085, 0.12), (0.062, 0.16)], 12, caps=False)
    with h.at((13.52, y, 6.035), Z, X), h.on(tag='valves'):
        gate_valve(h, 'valve_9', 0.06, 0.4, 0.13, RED, DARK, L=0.41, seg=12, rim=(16, 5), spokes=3, is_open=False, nb=4, fine=False)
    h.box(DARK, (13.52, y + 0.115, 6.035), (0.03, 0.09, 0.03))
    valve_tag(h, 9, (13.52, y + 0.175, 6.035), NZ, (-math.cos(lie), math.sin(lie), 0))

    # --- skid, walkway plate and supports
    with h.on(tag='skid'):
        for z in (4.18, 6.22):
            h.ibeam(DARK, (9.5, 0.11, z), (13.5, 0.11, z), 0.22, 0.16, 0.018)
            for x in (9.5, 13.5):
                h.disc(DARK, (x, 0.12, z), X, 0.06, -0.07, 0.07, 12, 0.006)
            for x in (10.5, 12.5):
                h.box(DARK, (x, 0.11, z + (-0.05 if z < 5 else 0.05)), (0.014, 0.18, 0.06))
        for x in (9.58, 13.42):
            h.ibeam(DARK, (x, 0.1, 4.26), (x, 0.1, 6.14), 0.2, 0.12, 0.018)
        with h.on(uvs=1.0):
            h.box(PLATE, (11.5, 0.228, 5.2), (3.86, 0.044, 1.92))
        for x in (9.6, 11.0, 12.45):
            for z in (4.42, 5.98):
                h.box(DARK, (x, 0.58, z), (0.08, 0.66, 0.08))
                h.box(DARK, (x, 0.257, z), (0.18, 0.014, 0.18))
            h.box(DARK, (x, 0.95, 5.2), (0.09, 0.09, 1.72))
        for x in (11.0, 12.45):
            for z in (ZA, ZC, ZB) if x < 11.2 else (ZA + off, ZC, ZB - off):
                h.box(DARK, (x, 1.01, z), (0.08, 0.05, 0.14))
    h.view = {'az': 3.69, 'el': 0.42, 'dist': 5.6, 'target': [11.5, 0.9, 5.2]}
    return h.finish(out, refine=0.015)


BUILD = {'drawworks': drawworks, 'top_drive': top_drive, 'crown_block': crown_block, 'standpipe_manifold': standpipe_manifold,
         'tank_fittings': tank_fittings, 'choke_manifold': choke_manifold}

if __name__ == '__main__':
    for name, fn in BUILD.items():
        if not ONLY or name in ONLY:
            fn(OUT)
