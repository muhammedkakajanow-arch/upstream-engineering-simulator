"""Mixing hopper with its table, pump and tools at the west end of the mud tanks (ROADMAP 1h.7g).

Run with Blender's Python (bpy 4.x/5.x), headless:

    python -I tools/blender/build_equipment_k.py [output_dir] [model ...]   # default public/assets3d/equipment

Output: .glb and .json (schema use.equipment/1, equip_info.py) for
    mixing_hopper   counted like the site; replaces far_hopper of rig_main.glb. The panel with buttons and gauge at its
                    left leg is a model of its own (build_controls.py, hopper_panel)

ENGINEERING STATUS: ILLUSTRATIVE (Class C). A generic hopper over a jet with the right working principle; no dimension
is a specification, no manufacturer's product is reproduced. The sacks carry no weight and no brand.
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

from build_equipment_b import ball_valve  # noqa: E402
from hero_mesh import NX, PI, X, Y, Z, Hero, vec  # noqa: E402

GREY, BLUE, RED, DARK = 'Paint_Grey', 'Paint_Blue', 'Paint_Red', 'Paint_Dark'
STEEL, RUB, GRAT, PAPER = 'Steel_Bare', 'Rubber', 'Grating', 'Interior'
HX, HZ, YV = -27.6, 13.6, 0.42  # middle of the hopper, height of the pipe below it
TABLE = 1.26
SACK = {'barite': (-26.83, DARK), 'clay': (-26.46, BLUE)}  # where the next sack of each powder lies, and its stripe
SACK_Z = 13.89


def sack(h, stripe, seg=3):
    """A full paper sack, lying: local z is its length, its mouth towards -z; the middle is the origin."""
    n, m, V, F = 10, 8 if seg > 2 else 6, [], []
    for i in range(n + 1):
        u = -1 + 2 * i / n
        w, t = 0.168 * (1 - 0.10 * abs(u) ** 6), 0.074 * max(0.14, (1 - abs(u) ** 3.2) ** 0.5)
        for k in range(2 * m):
            a = PI * k / m
            c, s = math.cos(a), math.sin(a)
            lump = 1 + 0.05 * math.sin(4.1 * u + 2.0 * a) + 0.03 * math.sin(9 * u - a)
            V.append((w * math.copysign(abs(c) ** 0.62, c), t * math.copysign(abs(s) ** 0.8, s) * lump + (0.004 if s > 0 else 0), 0.27 * u))
    for i in range(n):
        for k in range(2 * m):
            q = (k + 1) % (2 * m)
            F.append([2 * m * i + k, 2 * m * i + q, 2 * m * (i + 1) + q, 2 * m * (i + 1) + k])
    F += [list(range(2 * m))[::-1], [2 * m * n + k for k in range(2 * m)]]
    h.add(PAPER, V, F, smooth=60)
    # sewn ends and a stripe that tells the powder
    for s in (-1, 1):
        h.box(PAPER, (0, 0, s * 0.278), (0.29, 0.008, 0.03))
    for u0, u1 in ((0.30, 0.52),):
        ring = [[(x * 1.012, y * 1.03 + 0.0005, 0.27 * u) for x, y, _ in V[2 * m * i:2 * m * (i + 1)]] for i, u in ((6, u0), (7, u0 + 0.14), (8, u1))]
        for q, u in zip(ring, (0.2, 0.4, 0.6)):
            for j, p in enumerate(q):
                q[j] = (p[0], p[1], 0.27 * u)
        h.skin(stripe, ring, caps=False, smooth=60)


def mixing_hopper(out):
    h = Hero('mixing_hopper', 'Mixing hopper with sack table and pump', floor=0.0)
    hx, hz, yv = HX, HZ, YV
    with h.on(tag='hopper'):
        # cone with a collar for the grate, its inside goes on below the grate
        prof = [(0.1, 0.66), (0.15, 0.70), (0.55, 1.14), (0.555, 1.38), (0.575, 1.38), (0.575, 1.41), (0.54, 1.41), (0.54, 1.142), (0.14, 0.702), (0.092, 0.66)]
        h.lathe(GREY, (hx, 0, hz), Y, prof, 28, caps=False)
        # grate of real bars: what lies in the cone is seen through it
        for k in range(-3, 4):
            u = 0.145 * k
            w = math.sqrt(0.533 ** 2 - u * u)
            h.bar(STEEL, (hx + u, 1.176, hz - w), (hx + u, 1.176, hz + w), 0.010, 0.022)
            h.bar(STEEL, (hx - w, 1.172, hz + u), (hx + w, 1.172, hz + u), 0.010, 0.014)
        h.disc(RUB, (hx, 0.6455, hz), Y, 0.078, 0, 0.001, 16)  # the hole at the bottom, the plate of the gate slides over it
        for a in range(6):  # lugs the grate lies on
            c, s = math.cos(PI * a / 3), math.sin(PI * a / 3)
            h.box(GREY, (hx + 0.52 * c, 1.158, hz + 0.52 * s), (0.045, 0.02, 0.045))
        h.lathe(GREY, (hx, 0, hz), Y, [(0.17, 0.645), (0.17, 0.66), (0.15, 0.665), (0.15, 0.668), (0.1, 0.67)], 18, caps=False)
        h.bolts(STEEL, (hx, 0.66, hz), Y, 0.158, 6, 0.012, 0.01, 0.3)
        # legs and frame
        front, back = 0.54, -0.62
        for i in (-1, 1):
            for z0, z1 in ((front, 0.43), (back, -0.48)):
                h.bar(GREY, (hx + i * 0.36, 0.006, hz + z0), (hx + i * 0.36, 1.10, hz + z1), 0.05, 0.05, up=X)
                h.box(GREY, (hx + i * 0.36, 0.008, hz + z0), (0.14, 0.016, 0.12))
                h.bar(GREY, (hx + i * 0.36, 1.08, hz + z1), (hx + i * 0.30, 1.13, hz + z1 * 0.93), 0.06, 0.012, up=X)
            h.bar(GREY, (hx + i * 0.36, 0.90, hz - 0.50), (hx + i * 0.36, 0.90, hz + 0.45), 0.05, 0.05)
        for z in (-0.503, 0.452):
            h.bar(GREY, (hx - 0.36, 0.90, hz + z), (hx + 0.36, 0.90, hz + z), 0.05, 0.05)
        h.anchor('cone', (hx, 1.62, hz))
    # --- slide gate between cone and jet, its plate and the lever that moves it
    with h.on(tag='gate'):
        h.box(GREY, (hx - 0.03, 0.622, hz), (0.46, 0.046, 0.30), 0.006)
        with h.move('gate_plate', 'slide', (hx - 0.26, 0.622, hz), X, [0.0, -0.147]):
            h.box(STEEL, (hx - 0.265, 0.622, hz), (0.05, 0.012, 0.24))
            h.box(STEEL, (hx, 0.6485, hz), (0.158, 0.003, 0.17))
            h.bar(STEEL, (hx - 0.28, 0.622, hz), (hx - 0.28, 0.622, hz + 0.53), 0.03, 0.012)
            h.bar(STEEL, (hx - 0.28, 0.622, hz + 0.53), (hx + 0.073, 0.622, hz + 0.53), 0.026, 0.012, up=Z)
            h.disc(STEEL, (hx + 0.073, 0.622, hz + 0.53), Z, 0.016, -0.012, 0.03, 10)
        px, py, pz, long, a0 = hx, 0.752, hz + 0.56, 0.35, 0.6
        h.box(GREY, (px, 0.80, pz - 0.045), (0.12, 0.22, 0.03), 0.004)
        h.disc(STEEL, (px, py, pz), Z, 0.02, -0.03, 0.035, 12)
        # sector with three notches
        arc = [(px + 0.21 * math.sin(t), py + 0.21 * math.cos(t)) for t in [math.radians(-48 + 96 * k / 10) for k in range(11)]]
        inner = [(px + 0.155 * math.sin(t), py + 0.155 * math.cos(t)) for t in [math.radians(48 - 96 * k / 10) for k in range(11)]]
        h.cast(STEEL, (arc + inner)[::-1], pz - 0.022, pz - 0.014, 'z')
        for s in (-1, 1):
            h.bar(STEEL, (px + s * 0.03, py + 0.09, pz - 0.028), (px + s * 0.10, py + 0.165, pz - 0.018), 0.02, 0.008, up=Z)
        for t in (-a0, 0.0, a0):  # the three places, in white
            e = vec((math.sin(t), math.cos(t), 0))
            h.bar(PAPER, vec((px, py, pz - 0.0125)) + e * 0.165, vec((px, py, pz - 0.0125)) + e * 0.204, 0.012, 0.003, up=Z)
        # pictures beside the ends: nothing falls, a lot falls
        for s in (-1, 1):
            c = vec((px + s * 0.185, py + 0.215, pz - 0.018))
            h.box(PAPER, c, (0.052, 0.052, 0.006))
            if s < 0:
                h.box(RUB, c + vec((0, 0, 0.004)), (0.036, 0.009, 0.004))
            else:
                for d in (-0.011, 0.011):
                    h.box(RUB, c + vec((d, 0, 0.004)), (0.008, 0.036, 0.004))
        with h.move('gate', 'lever', (px, py, pz), Z, [0.0, -2 * a0]):
            e = vec((-math.sin(a0), math.cos(a0), 0))
            h.bar(RED, vec((px, py, pz + 0.008)) - e * 0.135, vec((px, py, pz + 0.008)) + e * (long - 0.10), 0.032, 0.012, up=Z)
            h.disc(RED, (px, py, pz + 0.002), Z, 0.028, 0, 0.014, 12)
            h.sweep(RED, [vec((px, py, pz + 0.008)) + e * (long - 0.11), vec((px, py, pz + 0.012)) + e * (long + 0.06)], 0.0165, 10, True)
        g = vec((px, py, pz)) + e * long
        h.anchor('gate', tuple(g + vec((0, 0.12, 0.02))))
    # --- jet: nozzle, mixing body, the pipe that widens again, back into the tank
    with h.on(tag='throat'):
        h.box(GREY, (hx, yv, hz), (0.26, 0.2, 0.2), 0.02)
        h.lathe(GREY, (hx, 0, hz), Y, [(0.09, yv + 0.09), (0.09, 0.57), (0.15, 0.575), (0.15, 0.60)], 16, caps=False)
        h.lathe(GREY, (hx, yv, hz), NX, [(0.09, 0.12), (0.075, 0.2), (0.075, 0.27)], 14, caps=False)
        h.joint(GREY, (hx - 0.29, yv, hz), X, 0.065, 0.13, 0.02, 4, 14, hub=0, plain=True)
        h.lathe(GREY, (hx, yv, hz), X, [(0.085, 0.12), (0.055, 0.17), (0.055, 0.24), (0.085, 0.62), (0.085, 0.66)], 16, caps=False)
        h.joint(GREY, (hx + 0.68, yv, hz), X, 0.08, 0.145, 0.022, 6, 14, hub=0, plain=True)
        h.rod(GREY, (hx + 0.7, yv, hz), (-26.05, yv, hz), 0.08, 14, caps=False)
        h.lathe(GREY, (-26.1, yv, hz), NX, [(0.16, 0), (0.16, 0.014)], 16, caps='end')
        h.bar(GREY, (-26.65, 0, hz), (-26.65, yv - 0.08, hz), 0.05, 0.05)
        h.anchor('throat', (hx + 0.3, yv + 0.12, hz + 0.1))
    # --- vibrator on the cone
    with h.on(tag='shaker'):
        d = vec((-0.94, 0, 0.342))
        c = vec((hx, 1.075, hz)) + d * 0.50
        with h.move('shaker', 'slide', tuple(c), tuple(d), [0.0, 0.004]):
            h.box(GREY, tuple(c), (0.13, 0.12, 0.03))
            t = vec((0.342, 0, 0.94))
            h.lathe(BLUE, tuple(c + d * 0.062), tuple(t), [(0.035, -0.095), (0.048, -0.085), (0.048, 0.085), (0.035, 0.095)], 14, caps=True)
            h.box(BLUE, tuple(c + d * 0.03), (0.10, 0.08, 0.05))
        h.hose([tuple(c + d * 0.062 + t * 0.095), tuple(c + d * 0.05 + t * 0.20), (hx - 0.385, 1.22, hz + 0.53)], 0.009, 6, 3, ends=False)
        h.anchor('shaker', tuple(c + d * 0.12 + vec((0, 0.10, 0))))
    # --- table with sacks: the next one of each powder in front, spare ones behind
    with h.on(tag='sack_table'):
        x0, x1, z0, z1, yt = -27.0, -26.28, 13.1, 14.16, TABLE  # the foot of the tank's ladder has to stay free
        h.box(GREY, ((x0 + x1) / 2, yt, (z0 + z1) / 2), (x1 - x0, 0.03, z1 - z0), 0.004)
        for x in (x0 + 0.03, x1 - 0.03):
            for z in (z0 + 0.03, z1 - 0.03):
                h.bar(GREY, (x, 0, z), (x, yt - 0.01, z), 0.045, 0.045)
            h.bar(GREY, (x, yt - 0.045, z0 + 0.02), (x, yt - 0.045, z1 - 0.02), 0.02, 0.07)
        for z in (z0 + 0.02, z1 - 0.02):
            h.bar(GREY, (x0, yt - 0.045, z), (x1, yt - 0.045, z), 0.02, 0.07)
        h.bar(GREY, (x1 - 0.03, 0.3, z0 + 0.03), (x1 - 0.03, 0.3, z1 - 0.03), 0.035, 0.035)
        for (x, stripe), yaw in zip(SACK.values(), (0.03, -0.04)):
            for k in range(2):
                with h.at((x + 0.01 * (1 - 2 * k), yt + 0.088 + 0.142 * k, 13.365), (math.cos(yaw), 0, math.sin(yaw)), Y):
                    sack(h, stripe, 2)
    for (name, (x, stripe)) in SACK.items():
        with h.on(tag='sack_' + name), h.move('sack_' + name, 'slide', (x, TABLE + 0.088, SACK_Z), Y, [0.0, 0.1]):
            with h.at((x, TABLE + 0.088, SACK_Z)):
                sack(h, stripe)
        h.anchor('sack_' + name, (x, TABLE + 0.32, SACK_Z))
    h.anchor('sacks', (-26.64, TABLE + 0.42, 13.62))
    # --- water: comes out of the ground, a valve, a bend over the rim
    with h.on(tag='water'):
        wx, wz = -28.33, 14.20
        h.tube(BLUE, [(wx, 0.0, wz), (wx, 1.56, wz), (hx - 0.36, 1.56, hz + 0.22), (hx - 0.33, 1.32, hz + 0.20)], 0.021, 9, 0.09, 4)
        h.lathe(GREY, (wx, 0, wz), Y, [(0.05, 0.0), (0.05, 0.015), (0.024, 0.02)], 10, caps=False)
        h.bar(GREY, (wx, 0.88, wz - 0.01), (hx - 0.36, 0.90, hz + 0.45), 0.03, 0.012)
        with h.at((wx, 1.10, wz), (0, -1, 0), Z):  # shut: across the pipe, to the right; open: down along it
            ball_valve(h, 'water', 0.022, 0.19)
        h.anchor('water', (wx, 1.30, wz + 0.08))
    # --- mask and goggles on a hook at the edge of the table
    mx, my, mz = -26.64, 1.085, 14.20
    h.sweep(STEEL, [vec((mx, my + 0.07, mz - 0.03)), vec((mx, my + 0.055, mz + 0.045)), vec((mx, my + 0.09, mz + 0.055))], 0.005, 6, True)
    with h.on(tag='mask'), h.move('mask', 'slide', (mx, my, mz), Y, [0.0, 0.05]):
        with h.at((mx, my, mz)):
            # goggles above, half mask with two filters below, straps over the hook
            h.sweep(RUB, [vec((-0.075, 0.0, 0.03)), vec((-0.055, 0.045, 0.045)), vec((0, 0.068, 0.05)), vec((0.055, 0.045, 0.045)), vec((0.075, 0.0, 0.03))], 0.006, 6)
            h.cast(RUB, [(-0.082, -0.02), (-0.066, -0.048), (-0.02, -0.044), (0, -0.026), (0.02, -0.044), (0.066, -0.048), (0.082, -0.02), (0.076, 0.022), (-0.076, 0.022)], 0.012, 0.045, 'z', 0.012, 2)
            h.cast(PAPER, [(-0.066, -0.016), (-0.054, -0.036), (-0.018, -0.032), (0, -0.014), (0.018, -0.032), (0.054, -0.036), (0.066, -0.016), (0.062, 0.012), (-0.062, 0.012)], 0.045, 0.049, 'z')
            h.lathe(PAPER, (0, -0.10, 0.0), Z, [(0.058, 0.012), (0.056, 0.032), (0.040, 0.058), (0.016, 0.070)], 14, caps='end')
            for s in (-1, 1):
                h.lathe(DARK, (s * 0.048, -0.112, 0.036), (s * 0.55, -0.12, 0.83), [(0.030, 0.0), (0.034, 0.006), (0.034, 0.022), (0.028, 0.026)], 12, caps='end')
                h.sweep(RUB, [vec((s * 0.055, -0.09, 0.02)), vec((s * 0.085, -0.04, 0.012)), vec((s * 0.05, 0.05, 0.04)), vec((0, 0.074, 0.05))], 0.004, 5)
    h.anchor('mask', (mx, my + 0.18, mz + 0.05))
    # --- sample: a tap at the tank, a shelf with a cup below it
    with h.on(tag='sample'):
        sx, sy, sz = -26.36, 1.30, 15.06  # beside the ladder of the tank, not in it
        h.rod(GREY, (-26.08, sy, sz), (sx + 0.02, sy, sz), 0.016, 8, caps=False)
        h.lathe(GREY, (-26.1, sy, sz), NX, [(0.045, 0), (0.045, 0.01)], 10, caps='end')
        h.nut(STEEL, (sx + 0.10, sy, sz), X, 0.026, 0.05)
        h.bar(RED, (sx + 0.10, sy + 0.03, sz - 0.03), (sx + 0.10, sy + 0.035, sz + 0.035), 0.014, 0.008)
        h.tube(GREY, [(sx + 0.03, sy, sz), (sx, sy, sz), (sx, sy - 0.05, sz)], 0.016, 8, 0.02, 3)
        h.box(GREY, (sx + 0.10, 1.03, sz), (0.32, 0.012, 0.15), 0.002)
        h.bar(GREY, (-26.10, 0.90, sz), (sx + 0.06, 1.025, sz), 0.02, 0.012)
        with h.move('cup', 'slide', (sx, 1.036, sz), Y, [0.0, 0.05]):
            h.lathe(STEEL, (sx, 1.036, sz), Y, [(0.040, 0.0), (0.046, 0.115), (0.043, 0.115), (0.037, 0.006)], 16, caps='start')
            h.disc(STEEL, (sx, 1.042, sz), Y, 0.037, 0, 0.002, 12)
            h.sweep(STEEL, [vec((sx - 0.043, 1.135, sz)), vec((sx - 0.082, 1.130, sz)), vec((sx - 0.082, 1.060, sz)), vec((sx - 0.041, 1.055, sz))], 0.0055, 6)
        h.anchor('cup', (sx, 1.48, sz))
    # --- pump: from the tank, through the nozzle, back into the tank
    with h.on(tag='pump'):
        py, pz, vx = 0.46, 13.29, -26.62
        h.box(GREY, (-27.0, 0.12, pz), (0.98, 0.24, 0.34), 0.01)
        for x in (-27.4, -26.62):
            for s in (-1, 1):
                h.nut(STEEL, (x, 0.24, pz + s * 0.14), Y, 0.015, 0.014)
        vol = [(pz + math.cos(math.radians(a)) * r, py + math.sin(math.radians(a)) * r) for a, r in ((180, 0.17), (215, 0.176), (250, 0.182), (285, 0.188), (320, 0.194), (355, 0.2), (30, 0.2), (60, 0.195))]
        h.cast(BLUE, vol + [(pz - 0.06, 0.66), (pz - 0.17, 0.66)], vx - 0.06, vx + 0.06, 'x', 0.012, 1, 0.016)
        h.lathe(BLUE, (vx, py, pz), X, [(0.15, 0.055), (0.15, 0.075), (0.085, 0.085), (0.085, 0.13)], 16, caps=False)
        h.bolts(STEEL, (vx + 0.075, py, pz), X, 0.13, 4, 0.015, 0.012)
        h.lathe(BLUE, (vx, py, pz), NX, [(0.14, 0.055), (0.13, 0.08), (0.075, 0.09), (0.075, 0.25)], 14, caps='end')
        h.bar(BLUE, (vx - 0.16, 0.24, pz), (vx - 0.16, py - 0.05, pz), 0.12, 0.05)
        with h.move('shaft', 'spin', (vx - 0.27, py, pz), X):
            h.disc(STEEL, (vx - 0.25, py, pz), NX, 0.022, 0, 0.06, 8)
            h.nut(STEEL, (vx - 0.27, py, pz), NX, 0.055, 0.03)
        h.small_motor(BLUE, (vx - 0.31, py, pz), NX, 0.16, 0.48, box=1, foot=0.215, cable=[(-27.5, 0.62, 13.05), (-28.0, 0.62, 13.02), (-28.0, 0.62, 14.05)])
        h.joint(GREY, (vx + 0.16, py, pz), X, 0.08, 0.14, 0.02, 4, 14, hub=0, plain=True)
        h.rod(GREY, (vx + 0.17, py, pz), (-26.08, py, pz), 0.08, 14, caps=False)
        h.lathe(GREY, (-26.1, py, pz), NX, [(0.15, 0), (0.15, 0.014)], 16, caps='end')
        zq = pz - 0.115
        h.joint(GREY, (vx, 0.675, zq), Y, 0.06, 0.105, 0.016, 4, 12, hub=0, plain=True)
        h.tube(GREY, [(vx, 0.68, zq), (vx, 0.79, zq), (hx - 0.55, 0.79, zq), (hx - 0.55, yv, hz), (hx - 0.28, yv, hz)], 0.056, 10, 0.10, 2)
        h.anchor('pump', (vx - 0.4, 0.80, pz))
    h.view = {'az': -0.55, 'el': 0.42, 'dist': 3.6, 'target': [-27.2, 0.95, 13.7]}
    return h.finish(out, refine=0)


MODELS = {'mixing_hopper': mixing_hopper}

if __name__ == '__main__':
    for name, build in MODELS.items():
        if not ONLY or name in ONLY:
            build(OUT)
