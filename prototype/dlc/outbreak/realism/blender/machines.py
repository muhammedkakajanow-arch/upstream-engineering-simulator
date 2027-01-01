"""The machines of the platform of OUTBREAK, built again in detail.

    python -I machines.py <public/assets3d> <out folder> <master folder> [<preview folder>]

Each part keeps the name, the origin, the size and the direction of the one it stands in for, so that the game puts
it where the old one stood. Parts that are not rebuilt are copied over unchanged.

    out/platform_kit.glb, out/detail_kit.glb              'high' level
    out/platform_kit_mobile.glb, out/detail_kit_mobile.glb  same shapes, few sides, no bolts
    master/machines_master.glb and .blend                  round and bevelled, kept whole
    preview/machine_*.png                                  the old part beside the new one, rendered by Blender

Believable construction for fiction, ILLUSTRATIVE (Class C): no manufacturer, no rating, no engineering design.
"""
import json
import math
import os
import random
import sys

import bpy  # first: it brings mathutils
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from glbq import quantize  # noqa: E402
from lib import PAL, Build, G, export, frame, triangles  # noqa: E402

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
NX, NY, NZ = (-1, 0, 0), (0, -1, 0), (0, 0, -1)
V = Vector
P = PAL
TAU = 2 * math.pi


def plate(b, c, size, colour=None, screws=True, way=Z):
    """A small blank plate with four screws."""
    b.box(c, size, colour or P['bright'], 'Chrome', bevel=0.002)
    if screws and not b.lean:
        c, w = V(c), V(way)
        _, u, v = frame(way)
        for s in (-1, 1):
            for t in (-1, 1):
                b.bolt(c + u * s * 0.032 + v * t * 0.02 + w * 0.004, way, 0.005)


def anchors(b, points, y):
    """Holding-down bolts with their square washers."""
    for x, z in points:
        b.box((x, y + 0.006, z), (0.09, 0.012, 0.09), P['dgrey'])
        b.bolt((x, y + 0.012, z), Y, 0.024)


def lug(b, c, axis, R=0.055):
    b.ring(c, axis, R, R * 0.28, P['dgrey'])


def motor(b, x0, x1, y, r, colour, feet_y):
    """An electric motor along x, drive end at x0: finned frame, end shields, fan cowl, terminal box, feet."""
    body0, body1 = x0 + 0.16, x1 - 0.34
    b.cylinder((body0, y, 0), X, r * 0.86, body1 - body0, colour)
    fins = 40 if b.m else 12 if b.lean else 30
    for k in range(fins):
        t = TAU * (k + 0.5) / fins
        if abs(math.atan2(math.sin(t - math.pi / 2), math.cos(t - math.pi / 2))) < 0.42:  # the terminal box sits on top
            continue
        b.box(((body0 + body1) / 2, y + math.sin(t) * r * 0.93, math.cos(t) * r * 0.93), (body1 - body0 - 0.06, r * 0.19, 0.014 if b.m else 0.018),
              colour, bevel=0.003, turn=(X, math.pi / 2 - t))  # in Blender the axis along x stays x
    for x, s in ((body0, -1), (body1, 1)):  # end shields with their tie bolts
        b.lathe((x, y, 0), (s, 0, 0), [(r * 0.98, -0.02), (r, 0.015), (r * 0.9, 0.05), (r * 0.55, 0.09), (r * 0.3, 0.1)], colour)
        b.bolt_circle((x + s * 0.05, y, 0), (s, 0, 0), r * 0.82, 8, 0.018)
    # drive end: bearing cap and shaft
    b.cylinder((x0 + 0.02, y, 0), X, r * 0.27, 0.05, P['dgrey'])
    b.bolt_circle((x0 + 0.02, y, 0), NX, r * 0.21, 6, 0.011)
    b.cylinder((x0 - 0.16, y, 0), X, r * 0.13, 0.2, P['steel'], 'Chrome')
    # fan cowl with its slotted end
    b.lathe((body1 + 0.08, y, 0), X, [(r * 0.99, 0), (r * 1.04, 0.015), (r * 1.04, 0.2), (r * 0.9, 0.245), (r * 0.84, 0.245)], colour)
    b.disc((body1 + 0.3, y, 0), X, r * 0.84, P['black'])
    if not b.lean:
        for k in range(-5, 6):
            h = k * r * 0.14
            w = math.sqrt(max(0.0, (r * 0.82) ** 2 - h * h))
            b.box((body1 + 0.326, y + h, 0), (0.008, r * 0.05, 2 * w), colour, bevel=0.002)
        b.cylinder((body1 + 0.325, y, 0), X, r * 0.16, 0.012, colour)
    # terminal box, cable glands and the cable down to the deck
    bx = (body0 + body1) / 2 - 0.08
    b.box((bx, y + r * 1.06, 0), (0.36, r * 0.34, 0.3), colour, bevel=0.02)
    b.box((bx, y + r * 1.25, 0), (0.4, 0.035, 0.34), colour, bevel=0.008)
    for dx in (-1, 1):
        for dz in (-1, 1):
            b.bolt((bx + dx * 0.17, y + r * 1.27, dz * 0.14), Y, 0.012)
    for dx in (-0.08, 0.08):
        b.cylinder((bx + dx, y + r * 1.02, -0.15), NZ, 0.034, 0.06, P['bright'], 'Chrome')
        b.path([(bx + dx, y + r * 1.02, -0.2), (bx + dx, y + r * 0.95, -r - 0.09), (bx + dx, y * 0.45, -r - 0.12), (bx + dx, feet_y - 0.02, -r - 0.09)], 0.021, P['black'], 'Rubber')
    lug(b, (bx + 0.3, y + r * 1.02, 0), Z)
    plate(b, ((body0 + body1) / 2 + 0.16, y + 0.03, r * 1.02), (0.2, 0.1, 0.006))
    # feet with their bolts
    for x in (body0 + 0.1, body1 - 0.1):
        b.box((x, (feet_y + y - r * 0.7) / 2, 0), (0.12, y - r * 0.7 - feet_y, r * 1.1), colour, bevel=0.012)
        for s in (-1, 1):
            b.box((x, feet_y + 0.022, s * r * 0.78), (0.16, 0.044, 0.15), colour, bevel=0.008)
            b.bolt((x, feet_y + 0.044, s * r * 0.82), Y, 0.022)


def channel(b, a, c, h, w, colour):
    """A rolled channel from a to c (along x or z)."""
    a, c = V(a), V(c)
    mid, L = (a + c) / 2, (c - a).length
    along_x = abs(c.x - a.x) > abs(c.z - a.z)
    size = (lambda s, t: (L, s, t)) if along_x else (lambda s, t: (t, s, L))
    off = V((0, 0, 1)) if along_x else V((1, 0, 0))
    b.box(mid - off * (w * 0.4), size(h, w * 0.18), colour, bevel=0.003)
    for s in (-1, 1):
        b.box(mid + V((0, s * (h / 2 - 0.009), 0)), size(0.018, w), colour, bevel=0.003)


def near(b):
    """Seen from an arm's length in the benchmark bay: round parts stay round on the good tiers as well."""
    if not (b.m or b.lean):
        b.sides = 36


def pump_skid(b):
    """Centrifugal pump and motor on a skid along x; suction towards -x, discharge up."""
    near(b)
    frame_c = P['dgrey']
    b.box((0.05, 0.025, 0), (4.36, 0.05, 1.34), P['concrete'], bevel=0.02)  # grout under the skid
    for z in (-0.55, 0.55):
        channel(b, (-2.1, 0.135, z), (2.2, 0.135, z), 0.17, 0.11, frame_c)
    for x in (-2.04, -1.2, -0.3, 0.55, 1.35, 2.14):
        channel(b, (x, 0.135, -0.5), (x, 0.135, 0.5), 0.15, 0.09, frame_c)
    b.box((0.05, 0.222, 0), (4.25, 0.008, 0.98), P['steel'], bevel=0.002)  # drip plate
    anchors(b, [(x, z) for x in (-1.9, -0.4, 0.6, 2.0) for z in (-0.6, 0.6)], 0.05)
    for x in (-1.95, 2.05):
        for z in (-0.62, 0.62):
            lug(b, (x, 0.17, z), Z, 0.045)
    casing = P['grey']
    # volute: a ring whose cross section grows towards the discharge
    b.volute((-1.2, 0.75, 0), 0.33, 0.11, 0.185, casing)
    b.cylinder((-1.36, 0.75, 0), X, 0.36, 0.32, casing)
    for x, way in ((-1.36, NX), (-1.04, X)):
        b.lathe((x, 0.75, 0), way, [(0.36, 0), (0.37, 0.012), (0.3, 0.035), (0.19, 0.06)], casing)
        b.bolt_circle((x + way[0] * 0.02, 0.75, 0), way, 0.33, 12, 0.019)
    for s in (-1, 1):  # casing feet
        b.box((-1.2, 0.36, s * 0.27), (0.3, 0.28, 0.07), casing, bevel=0.012)
        b.box((-1.2, 0.24, s * 0.33), (0.38, 0.035, 0.16), casing)
        b.bolt((-1.3, 0.258, s * 0.36), Y, 0.02)
        b.bolt((-1.1, 0.258, s * 0.36), Y, 0.02)
    # suction nozzle and flange
    b.lathe((-1.36, 0.75, 0), NX, [(0.2, 0), (0.15, 0.14), (0.15, 0.33)], casing)
    b.flange((-1.72, 0.75, 0), X, 0.15, casing, pair=False)
    # discharge nozzle
    b.lathe((-1.2, 1.1, 0), Y, [(0.16, 0), (0.12, 0.13), (0.12, 0.34)], casing)
    b.flange((-1.2, 1.445, 0), Y, 0.12, casing, pair=False)
    # bearing housing with cooling ribs, sight glass, breather and drain
    b.cylinder((-1.02, 0.75, 0), X, 0.19, 0.34, casing)
    for k in range(7):
        b.cylinder((-0.99 + k * 0.042, 0.75, 0), X, 0.215, 0.014, casing)
    b.cylinder((-0.68, 0.75, 0), X, 0.23, 0.05, casing)
    b.bolt_circle((-0.63, 0.75, 0), X, 0.19, 6, 0.014)
    b.cylinder((-0.85, 0.75, 0.2), Z, 0.05, 0.04, P['bright'], 'Chrome')
    b.disc((-0.85, 0.75, 0.243), Z, 0.032, P['glass'], 'Chrome')
    b.rod((-0.92, 0.94, 0), (-0.92, 1.02, 0), 0.022, P['bright'], 'Chrome')
    b.cylinder((-0.92, 1.02, 0), Y, 0.045, 0.04, P['black'])
    b.box((-0.88, 0.45, 0), (0.22, 0.42, 0.14), casing, bevel=0.015)
    b.path([(-0.85, 0.56, 0.08), (-0.85, 0.5, 0.3), (-0.85, 0.24, 0.42)], 0.014, P['bright'], 'Chrome')
    b.path([(-1.2, 0.4, 0.3), (-1.2, 0.3, 0.44), (-0.4, 0.26, 0.5), (0.2, 0.25, 0.5)], 0.022, P['steel'], 'Chrome')  # casing drain
    # seal support line and its little pot
    b.path([(-1.02, 0.94, 0.08), (-1.02, 1.12, 0.2), (-0.86, 1.12, 0.36), (-0.86, 0.92, 0.36)], 0.011, P['bright'], 'Chrome')
    b.cylinder((-0.86, 0.62, 0.36), Y, 0.075, 0.3, P['bright'], 'Chrome')
    b.rod((-0.86, 0.23, 0.36), (-0.86, 0.62, 0.36), 0.018, P['dgrey'])
    # coupling guard: a yellow hood with slots, open under the shaft
    seg = 28 if b.m else 6 if b.lean else 20
    for k in range(seg):
        t = math.pi * (k + 0.5) / seg
        b.box((-0.3, 0.8 + math.sin(t) * 0.22, math.cos(t) * 0.22), (0.62, 0.012, 0.22 * math.pi / seg * 1.06), P['yellow'], bevel=0.002, turn=(X, math.pi / 2 - t))
    for s in (-1, 1):
        b.box((-0.3, 0.63, s * 0.222), (0.62, 0.34, 0.012), P['yellow'], bevel=0.002)
        b.box((-0.3, 0.45, s * 0.25), (0.62, 0.014, 0.06), P['yellow'])
        for x in (-0.55, -0.05):
            b.bolt((x, 0.458, s * 0.26), Y, 0.013)
            b.box((x, 0.34, s * 0.25), (0.05, 0.22, 0.012), P['yellow'])
        if not b.lean:
            for k in range(9):
                b.box((-0.52 + k * 0.055, 0.68, s * 0.229), (0.018, 0.17, 0.006), P['black'], bevel=0.001)
    b.cylinder((-0.62, 0.75, 0), X, 0.1, 0.08, P['steel'], 'Chrome')
    b.cylinder((-0.06, 0.8, 0), X, 0.11, 0.09, P['steel'], 'Chrome')
    motor(b, 0.05, 1.98, 0.8, 0.42, P['blue'], 0.3)
    for x in (0.31, 1.54):
        b.box((x, 0.262, 0), (0.24, 0.075, 0.9), frame_c, bevel=0.008)
    b.gauge((-1.58, 1.2, 0.22), Z, 0.085)
    b.path([(-1.58, 0.9, 0.1), (-1.58, 1.2, 0.14)], 0.013, P['bright'], 'Chrome')
    b.gauge((-1.08, 1.34, 0.24), Z, 0.07)
    b.path([(-1.2, 1.3, 0.1), (-1.08, 1.34, 0.17)], 0.012, P['bright'], 'Chrome')
    # local start and stop station
    b.rod((1.9, 0.22, 0.52), (1.9, 1.0, 0.52), 0.025, P['dgrey'])
    b.box((1.9, 1.12, 0.52), (0.2, 0.3, 0.11), P['yellow'], bevel=0.015)
    for dy, colour in ((0.07, P['green']), (-0.07, P['red'])):
        b.cylinder((1.9, 1.12 + dy, 0.575), Z, 0.036, 0.028, colour)


def sea_pump(b):
    """A vertical lift pump: motor on its discharge head, outlet towards -z."""
    head = P['teal']
    b.cylinder((0, -0.6, 0), Y, 0.34, 0.66, P['dgrey'])
    for y in (-0.45, -0.1):
        b.cylinder((0, y, 0), Y, 0.375, 0.04, P['dgrey'])
    b.cylinder((0, 0.0, 0), Y, 0.59, 0.07, P['dgrey'])  # sole plate
    b.cylinder((0, 0.07, 0), Y, 0.5, 0.05, head)
    b.bolt_circle((0, 0.07, 0), Y, 0.545, 12, 0.024)
    b.bolt_circle((0, 0.12, 0), Y, 0.43, 12, 0.02)
    b.lathe((0, 0.12, 0), Y, [(0.4, 0), (0.31, 0.12), (0.31, 0.7), (0.34, 0.78), (0.27, 0.86), (0.25, 1.24), (0.3, 1.3)], head)
    for k in range(4):  # windows towards the seal
        t = TAU * k / 4 + math.pi / 4
        b.box((math.cos(t) * 0.255, 1.12, math.sin(t) * 0.255), (0.03, 0.2, 0.14), P['black'], bevel=0.006, turn=(Y, -t))
    for y in (1.28, 1.42):
        b.cylinder((0, y, 0), Y, 0.45, 0.045, head)
    b.bolt_circle((0, 1.465, 0), Y, 0.4, 10, 0.018)
    b.cylinder((0, 1.05, -0.2), NZ, 0.165, 0.3, head)
    b.flange((0, 1.05, -0.52), Z, 0.15, head, pair=False)
    b.gauge((0.22, 1.2, -0.3), X, 0.075)
    b.path([(0.1, 1.15, -0.3), (0.22, 1.2, -0.3)], 0.012, P['bright'], 'Chrome')
    # motor, standing
    b.lathe((0, 1.465, 0), Y, [(0.4, 0), (0.42, 0.04), (0.42, 0.09), (0.33, 0.14)], P['blue'])
    b.cylinder((0, 1.56, 0), Y, 0.34, 1.0, P['blue'])
    fins = 36 if b.m else 10 if b.lean else 28
    for k in range(fins):
        t = TAU * (k + 0.5) / fins
        if math.cos(t) > 0.82:  # the terminal box
            continue
        b.box((math.cos(t) * 0.37, 2.08, math.sin(t) * 0.37), (0.075, 0.9, 0.014), P['blue'], bevel=0.003, turn=(Y, -t))
    b.lathe((0, 2.56, 0), Y, [(0.36, 0), (0.42, 0.03), (0.43, 0.24), (0.38, 0.31), (0.33, 0.32)], P['blue'])
    b.disc((0, 2.88, 0), Y, 0.33, P['black'])
    for k in range(-4, 5):
        h = k * 0.07
        b.box((h, 2.9, 0), (0.022, 0.01, 2 * math.sqrt(max(0, 0.32 ** 2 - h * h))), P['blue'], bevel=0.002)
    b.cylinder((0, 2.9, 0), Y, 0.06, 0.04, P['blue'])
    b.box((0.46, 2.1, 0), (0.22, 0.38, 0.3), P['blue'], bevel=0.02)
    b.box((0.585, 2.1, 0), (0.035, 0.42, 0.34), P['blue'], bevel=0.008)
    for dy in (-0.18, 0.18):
        for dz in (-0.14, 0.14):
            b.bolt((0.6, 2.1 + dy, dz), X, 0.012)
    b.cylinder((0.46, 1.9, 0.06), NY, 0.032, 0.06, P['bright'], 'Chrome')
    b.path([(0.46, 1.84, 0.06), (0.5, 1.5, 0.1), (0.5, 0.6, 0.2), (0.46, 0.1, 0.26)], 0.022, P['black'], 'Rubber')
    for t in (math.pi / 2, -math.pi / 2):
        lug(b, (math.cos(t) * 0.45, 2.6, math.sin(t) * 0.45), X, 0.05)
    plate(b, (0.0, 2.0, 0.405), (0.16, 0.1, 0.006))


def fire_pump(b):
    """A diesel-driven fire pump set on its skid, along x: the pump at -x, the radiator at +x. Where the old one stood."""
    red, dred, casing = P['red'], P['dred'], P['red']
    for z in (-0.72, 0.72):
        channel(b, (-2.45, 0.1, z), (2.45, 0.1, z), 0.2, 0.12, dred)
    for x in (-2.4, -1.8, -1.2, -0.6, 0.0, 0.6, 1.2, 1.8, 2.4):
        channel(b, (x, 0.1, -0.66), (x, 0.1, 0.66), 0.18, 0.09, dred)
    b.box((0, 0.205, 0), (4.9, 0.012, 1.58), P['steel'], 'Chrome', bevel=0.003)  # deck plate
    b.box((0, 0.215, 0.86), (4.9, 0.03, 0.04), dred, bevel=0.004)  # drip lip along the edge
    b.box((0, 0.215, -0.86), (4.9, 0.03, 0.04), dred, bevel=0.004)
    anchors(b, [(x, z) for x in (-2.3, -0.8, 0.8, 2.3) for z in (-0.82, 0.82)], 0.215)
    for x in (-2.4, 2.4):
        for z in (-0.84, 0.84):
            lug(b, (x, 0.19, z), Y, 0.05)
    # the pump: split casing on its own stand; its discharge stands under the fire main of the platform (x -1.6)
    cy, px = 0.72, -1.6
    for s in (-1, 1):
        b.box((px, 0.36, s * 0.27), (0.5, 0.3, 0.09), P['dgrey'], bevel=0.012)
    b.box((px, 0.235, 0), (0.62, 0.04, 0.78), P['dgrey'], bevel=0.008)
    b.volute((px, cy, 0), 0.26, 0.09, 0.15, casing)
    b.cylinder((px - 0.17, cy, 0), X, 0.28, 0.3, casing)
    for x, way in ((px - 0.17, NX), (px + 0.13, X)):
        b.lathe((x, cy, 0), way, [(0.28, 0), (0.295, 0.012), (0.24, 0.035), (0.15, 0.055)], casing)
        b.bolt_circle((x + way[0] * 0.02, cy, 0), way, 0.25, 12, 0.016)
    b.lathe((px - 0.17, cy, 0), NX, [(0.18, 0), (0.14, 0.12), (0.14, 0.3)], casing)  # suction
    b.flange((px - 0.51, cy, 0), X, 0.14, casing, pair=False)
    b.lathe((px, cy + 0.26, 0), Y, [(0.15, 0), (0.12, 0.08), (0.12, 0.2)], casing)  # discharge, up to the pipe
    b.flange((px, cy + 0.46, 0), Y, 0.16, casing, pair=False)
    b.gauge((px + 0.22, cy + 0.4, 0.2), Z, 0.06)
    b.path([(px + 0.05, cy + 0.33, 0.1), (px + 0.2, cy + 0.38, 0.2)], 0.011, P['bright'], 'Chrome')
    b.cylinder((px + 0.3, cy, 0), X, 0.15, 0.3, casing)  # bearing housing, ribbed
    for k in range(6):
        b.cylinder((px + 0.32 + k * 0.045, cy, 0), X, 0.175, 0.014, casing)
    b.cylinder((px + 0.62, cy, 0), X, 0.18, 0.05, casing)
    b.cylinder((px + 0.45, cy, 0.15), Z, 0.04, 0.035, P['bright'], 'Chrome')  # oil sight glass
    b.rod((px + 0.38, cy + 0.15, 0), (px + 0.38, cy + 0.25, 0), 0.02, P['bright'], 'Chrome')
    b.path([(px, cy - 0.26, 0.05), (px, 0.3, 0.2), (px + 0.35, 0.27, 0.32)], 0.014, P['steel'], 'Chrome')  # casing drain
    # coupling guard: a yellow hood, open under the shaft
    seg = 28 if b.m else 6 if b.lean else 12
    for k in range(seg):
        t = math.pi * (k + 0.5) / seg
        b.box((-0.62, cy + 0.02 + math.sin(t) * 0.2, math.cos(t) * 0.2), (0.6, 0.012, 0.2 * math.pi / seg * 1.06), P['yellow'], bevel=0.002, turn=(X, math.pi / 2 - t))
    for s in (-1, 1):
        b.box((-0.62, cy - 0.16, s * 0.2), (0.6, 0.32, 0.012), P['yellow'], bevel=0.002)
        b.box((-0.62, 0.3, s * 0.23), (0.6, 0.014, 0.06), P['yellow'])
    b.cylinder((-0.98, cy, 0), X, 0.05, 0.3, P['steel'], 'Chrome')  # shaft
    # the engine: block on a sump, head, six covers, exhaust on one side, air on the other
    b.box((0.2, 0.36, 0), (1.9, 0.24, 0.62), P['dark'], bevel=0.02)  # sump
    b.box((0.2, 0.7, 0), (1.95, 0.5, 0.76), red, bevel=0.025)  # block
    for s in (-1, 1):
        b.box((0.2, 0.78, s * 0.385), (1.5, 0.2, 0.012), dred, bevel=0.003)  # inspection panel
        for x in (-0.4, 0.8):
            b.bolt((x, 0.86, s * 0.39), Z if s > 0 else NZ, 0.014)
    b.box((0.2, 1.05, 0), (1.95, 0.16, 0.7), dred, bevel=0.02)  # head
    for k in range(6):
        x = -0.55 + k * 0.33
        b.box((x + 0.4, 1.19, 0), (0.27, 0.1, 0.32), P['black'], bevel=0.015)
        b.bolt((x + 0.4 - 0.08, 1.245, 0.1), Y, 0.015)
        b.bolt((x + 0.4 + 0.08, 1.245, -0.1), Y, 0.015)
    b.lathe((-0.3, 0.85, 0), X, [(0.3, 0), (0.32, 0.03), (0.3, 0.1), (0.22, 0.22), (0.14, 0.26)], red)  # flywheel housing
    b.cylinder((-0.3, 0.85, 0), X, 0.12, 0.02, P['steel'], 'Chrome')
    # exhaust manifold with its heat shield, turbocharger, pipe and rain cap
    b.path([(-0.5, 1.02, -0.42), (1.6, 1.02, -0.42)], 0.055, P['dgrey'], 'Chrome')
    for k in range(6):
        b.rod((-0.3 + k * 0.33, 0.96, -0.36), (-0.3 + k * 0.33, 1.02, -0.42), 0.03, P['dgrey'], 'Chrome')
    b.box((0.55, 1.0, -0.47), (2.0, 0.09, 0.012), P['bright'], 'Chrome', bevel=0.002)  # heat shield
    b.lathe((1.65, 1.02, -0.42), X, [(0.1, 0), (0.13, 0.05), (0.13, 0.14), (0.08, 0.2)], P['steel'], 'Chrome')  # turbine
    b.lathe((1.85, 1.02, -0.42), X, [(0.12, 0), (0.16, 0.06), (0.16, 0.14), (0.08, 0.2)], P['dgrey'])  # compressor
    b.path([(1.65, 1.1, -0.42), (1.65, 1.42, -0.42), (1.65, 1.6, -0.42)], 0.05, P['dgrey'], 'Chrome')
    b.disc((1.65, 1.63, -0.42), Y, 0.075, P['dgrey'], 'Chrome')
    b.flange((1.65, 1.4, -0.42), Y, 0.06, P['dgrey'], pair=False)
    # inlet manifold, air filter and hoses on the other side
    b.box((0.55, 0.95, 0.44), (1.9, 0.07, 0.09), P['steel'], 'Chrome', bevel=0.012)
    b.cylinder((1.95, 0.95, 0.5), Y, 0.09, 0.36, P['dgrey'])
    b.disc((1.95, 1.31, 0.5), Y, 0.09, P['steel'], 'Chrome')
    b.path([(1.95, 0.95, 0.5), (1.85, 0.93, 0.44), (1.3, 0.95, 0.44)], 0.04, P['black'], 'Rubber')
    # belt drive and the radiator with its fan
    b.cylinder((1.2, 0.85, 0), X, 0.14, 0.14, P['dgrey'], 'Chrome')
    b.cylinder((1.33, 0.85, 0), X, 0.11, 0.3, P['dgrey'], 'Chrome')
    b.cylinder((1.33, 0.85, 0.34), X, 0.07, 0.07, P['dgrey'], 'Chrome')  # alternator pulley
    b.cylinder((1.55, 0.85, 0), X, 0.015, 0.02, P['steel'], 'Chrome')
    b.box((2.3, 0.7, 0), (0.3, 0.9, 0.86), P['black'], bevel=0.01)  # core
    if b.m:
        for k in range(14):
            b.box((2.3, 0.3 + k * 0.057, 0), (0.31, 0.012, 0.87), P['dgrey'], bevel=0.001)
    for s in (-1, 1):
        b.box((2.3, 0.7, s * 0.445), (0.34, 0.92, 0.03), red, bevel=0.005)
    b.box((2.3, 1.2, 0), (0.34, 0.12, 0.92), red, bevel=0.012)  # header tanks
    b.box((2.3, 0.2, 0), (0.34, 0.08, 0.92), red, bevel=0.012)
    b.cylinder((2.3, 1.26, 0.2), Y, 0.04, 0.05, P['bright'], 'Chrome')  # filler cap
    fan = 6 if b.lean else 12 if not b.m else 16
    b.ring((1.98, 0.85, 0), X, 0.44, 0.012, P['black'])  # fan guard
    for k in range(fan):
        t = TAU * k / fan
        b.rod((1.98, 0.85, 0), (1.98, 0.85 + math.sin(t) * 0.44, math.cos(t) * 0.44), 0.006, P['black'])
    b.cylinder((1.98, 0.85, 0), X, 0.05, 0.05, P['black'])
    b.path([(2.15, 1.18, -0.2), (1.6, 1.25, -0.24), (0.9, 1.15, -0.3)], 0.035, P['black'], 'Rubber')  # hoses
    b.path([(2.15, 0.3, 0.2), (1.6, 0.35, 0.3), (0.9, 0.52, 0.37)], 0.035, P['black'], 'Rubber')
    for x in (0.9, 2.15):  # hose clamps
        b.ring((x, 1.17 if x > 2 else 1.15, -0.2 if x > 2 else -0.3), X, 0.042, 0.006, P['bright'], 'Chrome')
    # controller, batteries and start buttons
    b.rod((1.05, 0.22, 0.78), (1.05, 0.9, 0.78), 0.025, P['dgrey'])
    b.box((1.05, 1.02, 0.78), (0.3, 0.36, 0.14), P['dgrey'], bevel=0.012)
    b.box((1.05, 1.02, 0.856), (0.26, 0.32, 0.006), P['black'])
    for dx in (-0.06, 0.06):
        b.gauge((1.05 + dx, 1.1, 0.862), Z, 0.05)
    for dx, c in ((-0.06, P['green']), (0.06, P['red'])):
        b.cylinder((1.05 + dx, 0.93, 0.86), Z, 0.026, 0.022, c)
    b.box((1.7, 0.31, -0.7), (0.45, 0.18, 0.24), P['dark'], bevel=0.01)  # battery box
    for dz in (-0.08, 0.08):
        b.cylinder((1.62, 0.41, -0.7 + dz), Y, 0.025, 0.035, P['bright'], 'Chrome')
        b.cylinder((1.78, 0.41, -0.7 + dz), Y, 0.025, 0.035, P['bright'], 'Chrome')
    b.path([(1.62, 0.43, -0.62), (1.4, 0.5, -0.5), (1.0, 0.56, -0.38)], 0.012, P['red'], 'Rubber')
    plate(b, (0.2, 0.7, 0.389), (0.3, 0.1, 0.006), way=Z)  # data plate
    # fuel supply and return
    b.path([(0.4, 0.3, 0.3), (0.4, 0.26, 0.6), (-0.2, 0.26, 0.62), (-0.6, 0.27, 0.6)], 0.016, P['steel'], 'Chrome')
    b.cylinder((-0.6, 0.27, 0.6), X, 0.03, 0.08, P['bright'], 'Chrome')


FAR = {'fire_pump': (fire_pump, (10.1, 0.0, 4.5))}  # parts put in the platform as they are: the middle of the skid, on the floor


def valve_gate(b):
    """Gate valve along x with a rising stem and a handwheel on top; for pipes of 0.1 m radius."""
    near(b)
    body = P['grey']
    b.lathe((-0.17, 0, 0), X, [(0.115, 0), (0.13, 0.06), (0.158, 0.13), (0.165, 0.17), (0.158, 0.21), (0.13, 0.28), (0.115, 0.34)], body)
    for s in (-1, 1):
        b.cylinder((s * 0.2 - 0.022, 0, 0), X, 0.19, 0.044, body)
        b.bolt_circle((s * 0.178, 0, 0), (-s, 0, 0), 0.158, 8, 0.016)
        b.bolt_circle((s * 0.222, 0, 0), (s, 0, 0), 0.158, 8, 0.016)
    b.box((0, 0.13, 0), (0.17, 0.07, 0.2), body, bevel=0.02)
    b.cylinder((0, 0.155, 0), Y, 0.125, 0.038, body)
    b.cylinder((0, 0.195, 0), Y, 0.122, 0.034, body)
    b.bolt_circle((0, 0.229, 0), Y, 0.103, 8, 0.013)
    b.lathe((0, 0.229, 0), Y, [(0.085, 0), (0.075, 0.09), (0.055, 0.13)], body)
    b.cylinder((0, 0.355, 0), Y, 0.048, 0.04, P['bright'], 'Chrome')  # gland
    for s in (-1, 1):
        b.bolt((s * 0.06, 0.372, 0), Y, 0.012)
        b.path([(0, 0.33, s * 0.075), (0, 0.43, s * 0.07), (0, 0.585, s * 0.035)], 0.017, P['red'])  # yoke arms
    b.cylinder((0, 0.57, 0), Y, 0.052, 0.055, P['red'])
    b.rod((0, 0.36, 0), (0, 0.775, 0), 0.016, P['bright'], 'Chrome')
    if not b.lean:
        for k in range(14):
            b.ring((0, 0.4 + k * 0.012 if k < 13 else 0.75, 0), Y, 0.017, 0.0032, P['bright'], 'Chrome', steps=10)
    b.handwheel((0, 0.64, 0), Y, 0.175, P['red'])
    plate(b, (0, 0.02, 0.166), (0.075, 0.05, 0.004), screws=False)


def valve_butterfly(b):
    """Wafer butterfly valve between flanges, with a lever and its notch plate."""
    body = P['grey']
    b.lathe((-0.045, 0, 0), X, [(0.2, 0), (0.225, 0.012), (0.225, 0.078), (0.2, 0.09)], body)
    for s in (-1, 1):
        b.cylinder((s * 0.09 - 0.038, 0, 0), X, 0.295, 0.076, body)
        b.bolt_circle((s * 0.128, 0, 0), (s, 0, 0), 0.252, 12, 0.019)
        b.lathe((s * 0.128, 0, 0), (s, 0, 0), [(0.205, 0), (0.182, 0.004)], body)
    for y, r, h in ((0.21, 0.065, 0.09), (0.3, 0.085, 0.022), (0.322, 0.04, 0.07)):
        b.cylinder((0, y, 0), Y, r, h, body)
    b.box((0, 0.404, 0), (0.15, 0.02, 0.13), P['dgrey'], bevel=0.004)
    for k in range(5):
        t = -0.5 + k * 0.25
        b.bolt((0.06 * math.cos(t), 0.414, 0.06 * math.sin(t)), Y, 0.007)
    b.cylinder((0, 0.414, 0), Y, 0.032, 0.05, P['red'])
    b.box((0.19, 0.452, 0), (0.4, 0.022, 0.032), P['red'], bevel=0.006)
    b.box((0.36, 0.452, 0), (0.11, 0.034, 0.046), P['black'], 'Rubber', bevel=0.012)
    b.box((0.2, 0.43, 0), (0.12, 0.012, 0.014), P['red'], bevel=0.002)


def valve_esd(b):
    """Ball valve along x with a spring-return actuator along z above it; for pipes of 0.13 m radius."""
    body = P['grey']
    for s in (-1, 1):
        b.cylinder((s * 0.34 - 0.022, 0, 0), X, 0.235, 0.044, body)
        b.bolt_circle((s * 0.362, 0, 0), (s, 0, 0), 0.19, 8, 0.02)
        b.bolt_circle((s * 0.318, 0, 0), (-s, 0, 0), 0.19, 8, 0.02)
    b.lathe((-0.32, 0, 0), X, [(0.15, 0), (0.17, 0.05), (0.245, 0.14), (0.27, 0.27), (0.27, 0.37), (0.245, 0.5), (0.17, 0.59), (0.15, 0.64)], body)
    b.cylinder((-0.11, 0, 0), X, 0.285, 0.035, body)
    b.bolt_circle((-0.075, 0, 0), X, 0.255, 10, 0.016)
    b.cylinder((0, 0.22, 0), Y, 0.11, 0.09, body)
    b.cylinder((0, 0.31, 0), Y, 0.135, 0.03, body)
    b.bolt_circle((0, 0.34, 0), Y, 0.11, 6, 0.013)
    for s in (-1, 1):
        b.box((0, 0.4, s * 0.085), (0.2, 0.13, 0.016), P['dgrey'])
    b.rod((0, 0.34, 0), (0, 0.45, 0), 0.028, P['bright'], 'Chrome')
    b.box((0, 0.56, 0), (0.26, 0.22, 0.26), P['dgrey'], bevel=0.03)
    for z, way, L, r in ((0.13, 1, 0.56, 0.155), (-0.13, -1, 0.28, 0.125)):
        a = (0, 0, way)
        b.cylinder((0, 0.56, z), a, r, L, P['yellow'])
        for d in (0.02, L - 0.05):
            b.cylinder((0, 0.56, z + way * d), a, r + 0.018, 0.035, P['yellow'])
        b.cylinder((0, 0.56, z + way * L), a, r * 0.6, 0.045, P['dgrey'])
        b.bolt_circle((0, 0.56, z + way * (L + 0.045)), a, r * 0.42, 4, 0.012)
        for sy in (-1, 1):
            for sx in (-1, 1):
                b.rod((sx * r * 0.74, 0.56 + sy * r * 0.74, z), (sx * r * 0.74, 0.56 + sy * r * 0.74, z + way * L), 0.009, P['bright'], 'Chrome', caps=False)
    b.box((0, 0.705, 0), (0.15, 0.085, 0.11), P['black'], bevel=0.015)
    b.cylinder((0, 0.745, 0), Y, 0.032, 0.015, P['red'])
    b.path([(0.08, 0.7, 0.03), (0.2, 0.72, 0.1), (0.19, 0.66, 0.34), (0.1, 0.62, 0.4)], 0.009, P['bright'], 'Chrome')
    b.path([(0.08, 0.68, -0.03), (0.22, 0.6, -0.06), (0.22, 0.24, -0.06), (0.14, 0.05, -0.2)], 0.009, P['bright'], 'Chrome')
    b.box((0.19, 0.52, 0.08), (0.08, 0.11, 0.09), P['steel'], 'Chrome', bevel=0.01)
    plate(b, (0.0, 0.08, 0.272), (0.1, 0.06, 0.004), screws=False)


def stack_valve(b, y, h, half, wheel_way, colour):
    """A valve body in a vertical stack, with its handwheel to one side."""
    b.box((0, y + h / 2, 0), (half * 2, h - 0.06, half * 2), colour, bevel=0.05)
    for yy, way in ((y, 1), (y + h - 0.045, -1)):
        b.cylinder((0, yy, 0), Y, half * 1.18, 0.045, colour)
        b.bolt_circle((0, yy + (0.045 if way > 0 else 0), 0), (0, way, 0), half * 0.99, 8, 0.022)
    if wheel_way is None:
        return
    a = V(wheel_way)
    mid = V((0, y + h / 2, 0))
    b.cylinder(mid + a * half, a, half * 0.52, 0.09, colour)
    b.bolt_circle(mid + a * (half + 0.09), a, half * 0.4, 6, 0.014)
    b.rod(mid + a * (half + 0.09), mid + a * (half + 0.42), 0.022, P['bright'], 'Chrome')
    b.cylinder(mid + a * (half + 0.09), a, 0.05, 0.11, P['dgrey'])
    b.handwheel(mid + a * (half + 0.36), a, 0.19, P['dgrey'])
    b.cylinder(mid - a * (half + 0.05), a, half * 0.4, 0.05, colour)


def xmas_tree(b):
    """Wellhead and christmas tree; origin: the deck on the well axis, wing outlet towards +z."""
    red, dark = P['red'], P['dgrey']
    for r, y, h in ((0.36, -0.2, 0.5), (0.5, 0.3, 0.06), (0.5, 0.365, 0.06), (0.34, 0.425, 0.2), (0.46, 0.625, 0.06), (0.46, 0.69, 0.06)):
        b.cylinder((0, y, 0), Y, r, h, dark)
    for y, up in ((0.3, -1), (0.425, 1), (0.625, -1), (0.75, 1)):
        b.bolt_circle((0, y, 0), (0, up, 0), 0.43 if y < 0.5 else 0.4, 16, 0.026)
    for y in (0.1, 0.52):  # casing outlets with their valves
        for s in (-1, 1):
            r = 0.36 if y < 0.3 else 0.34
            b.cylinder((s * r * 0.9, y, 0), (s, 0, 0), 0.07, 0.16, dark)
            b.flange((s * (r + 0.13), y, 0), X, 0.06, dark, pair=True, thick=0.026)
    stack_valve(b, 0.76, 0.47, 0.22, NZ if False else X, red)   # lower master valve
    stack_valve(b, 1.24, 0.52, 0.21, None, red)                 # cross with the wing outlets
    stack_valve(b, 1.77, 0.46, 0.19, X, red)                    # swab valve
    b.cylinder((0, 2.23, 0), Y, 0.215, 0.045, red)
    b.cylinder((0, 2.275, 0), Y, 0.13, 0.2, dark)
    b.cylinder((0, 2.475, 0), Y, 0.165, 0.05, dark)
    b.bolt_circle((0, 2.525, 0), Y, 0.135, 8, 0.016)
    b.rod((0, 2.52, 0), (0, 2.66, 0), 0.028, P['bright'], 'Chrome')
    b.gauge((0, 2.73, 0.02), Z, 0.1)
    b.cylinder((0, 1.5, 0.2), Z, 0.095, 1.06, red)
    stack_z = 0.52
    b.box((0, 1.5, stack_z), (0.34, 0.36, 0.3), red, bevel=0.05)  # wing valve under its actuator
    for s in (-1, 1):
        b.flange((0, 1.5, stack_z + s * 0.19), Z, 0.095, red, pair=True)
    b.cylinder((0, 1.68, stack_z), Y, 0.085, 0.13, dark)
    b.cylinder((0, 1.81, stack_z), Y, 0.215, 0.05, P['grey'])
    b.cylinder((0, 1.86, stack_z), Y, 0.19, 0.34, P['grey'])
    b.lathe((0, 2.2, stack_z), Y, [(0.19, 0), (0.15, 0.06), (0.05, 0.085)], P['grey'])
    b.bolt_circle((0, 1.86, stack_z), Y, 0.2, 10, 0.012)
    b.path([(0.19, 2.0, stack_z), (0.3, 2.0, stack_z), (0.3, 1.2, stack_z - 0.1), (0.3, 0.8, stack_z - 0.2), (0.45, 0.3, 0.3)], 0.01, P['bright'], 'Chrome')
    b.lathe((0, 1.5, 0.84), Z, [(0.095, 0), (0.15, 0.06), (0.15, 0.2), (0.095, 0.26)], red)  # choke
    b.cylinder((0, 1.6, 0.97), Y, 0.07, 0.2, red)
    b.handwheel((0, 1.86, 0.97), Y, 0.14, P['dgrey'])
    b.rod((0, 1.78, 0.97), (0, 1.88, 0.97), 0.018, P['bright'], 'Chrome')
    b.flange((0, 1.5, 1.25), Z, 0.095, red, pair=False)
    b.cylinder((0, 1.5, -0.72), Z, 0.075, 0.52, red)
    b.box((0, 1.5, -0.39), (0.27, 0.29, 0.25), red, bevel=0.045)
    for s in (-1, 1):
        b.flange((0, 1.5, -0.39 + s * 0.16), Z, 0.075, red, pair=True, thick=0.028)
    b.rod((0, 1.6, -0.39), (0, 1.86, -0.39), 0.022, P['bright'], 'Chrome')
    b.cylinder((0, 1.63, -0.39), Y, 0.06, 0.09, dark)
    b.handwheel((0, 1.84, -0.39), Y, 0.15, P['dgrey'])
    b.flange((0, 1.5, -0.73), Z, 0.075, red, pair=False, thick=0.028)


def gen_set(b):
    """An enclosed generator set along x on its base tank, with air duct and exhaust."""
    white, dgrey = P['white'], P['dgrey']
    for z in (-1.22, 1.22):
        channel(b, (-3.0, 0.13, z), (3.0, 0.13, z), 0.24, 0.14, dgrey)
    b.box((0, 0.13, 0), (5.7, 0.2, 2.2), dgrey, bevel=0.02)
    anchors(b, [(x, z) for x in (-2.7, -0.9, 0.9, 2.7) for z in (-1.36, 1.36)], 0.0)
    b.box((0, 1.63, 0), (5.94, 2.72, 2.42), white, bevel=0.035)
    b.box((0, 3.02, 0), (6.04, 0.07, 2.54), P['lgrey'], bevel=0.02)
    b.box((0, 2.575, 0), (6.0, 0.22, 2.47), P['teal'], bevel=0.012)
    for s in (-1, 1):
        z = s * 1.215
        for x in (-2.2, -0.9, 0.4, 1.7):  # doors with their frame, hinges and handle
            b.box((x, 1.38, z + s * 0.012), (1.12, 2.0, 0.025), white, bevel=0.008)
            for dy in (-0.7, 0.0, 0.7):
                b.cylinder((x - 0.55, 1.38 + dy - 0.06, z + s * 0.035), Y, 0.018, 0.12, dgrey)
            b.box((x + 0.42, 1.4, z + s * 0.045), (0.035, 0.2, 0.045), P['black'], bevel=0.008)
            if x in (-0.9, 1.7):  # air intake louvres in a dark opening
                b.box((x - 0.04, 1.72, z + s * 0.026), (0.8, 0.82, 0.006), P['black'])
                for k in range(11 if not b.lean else 5):
                    step = 0.075 if not b.lean else 0.165
                    b.box((x - 0.04, 1.36 + step * k, z + s * 0.05), (0.8, 0.014, 0.06), P['lgrey'], bevel=0.002, turn=(X, s * 0.6))
            else:
                b.disc((x - 0.3, 1.9, z + s * 0.028), (0, 0, s), 0.07, P['glass'], 'Chrome')
                b.ring((x - 0.3, 1.9, z + s * 0.03), Z, 0.075, 0.012, dgrey)
                plate(b, (x, 1.85, z + s * 0.03), (0.2, 0.12, 0.006), P['yellow'], way=(0, 0, s))
        for x in (-2.85, -1.55, -0.25, 1.05, 2.35, 2.9):
            b.box((x, 1.63, z), (0.05, 2.72, 0.04), white, bevel=0.008)
        if not b.lean:
            for k in range(30):
                b.bolt((-2.85 + k * 0.198, 2.9, z + s * 0.02), (0, 0, s), 0.012)
    b.box((-3.0, 1.45, 0), (0.05, 1.5, 1.8), P['black'])
    for k in range(17 if not b.lean else 8):
        b.box((-3.04, 0.74 + k * (0.09 if not b.lean else 0.19), 0), (0.05, 0.016, 1.82), P['lgrey'], bevel=0.002)
    # air duct with flanged joints
    b.box((-1.65, 4.98, 0), (1.3, 3.84, 1.2), P['galv'], 'Chrome', bevel=0.02)
    for y in (3.12, 4.1, 5.35, 6.9):
        b.box((-1.65, y, 0), (1.42, 0.05, 1.32), P['galv'], 'Chrome', bevel=0.008)
        for k in range(6):
            for s in (-1, 1):
                b.bolt((-2.18 + k * 0.212, y + 0.025, s * 0.63), Y, 0.012)
    # exhaust: flange, silencer, clamps with brackets and rain cap
    b.cylinder((2.0, 3.05, 0), Y, 0.6, 0.08, dgrey)
    b.bolt_circle((2.0, 3.13, 0), Y, 0.53, 14, 0.02)
    b.lathe((2.0, 3.13, 0), Y, [(0.45, 0), (0.42, 0.12), (0.42, 0.9), (0.55, 1.05), (0.55, 2.55), (0.42, 2.72), (0.42, 3.62)], P['steel'], 'Chrome')
    for y in (4.2, 5.5):
        b.cylinder((2.0, y, 0), Y, 0.575, 0.08, dgrey)
        b.box((1.25, y + 0.04, 0), (0.34, 0.07, 0.1), dgrey)
    b.cylinder((2.0, 6.75, 0), Y, 0.47, 0.05, dgrey)
    b.lathe((2.0, 6.86, 0), Y, [(0.56, 0), (0.1, 0.09)], dgrey)
    for x in (-2.6, 2.6):
        for z in (-0.95, 0.95):
            lug(b, (x, 3.1, z), Z, 0.08)


def cooler_bay(b):
    """An air cooler with two fans on legs, 4 m by 8 m along z."""
    steel, galv = P['dgrey'], P['galv']
    for x in (-1.85, 1.85):
        for z in (-3.7, 0.0, 3.7):
            b.box((x, 1.5, z - 0.085), (0.18, 3.0, 0.016), steel)
            b.box((x, 1.5, z + 0.085), (0.18, 3.0, 0.016), steel)
            b.box((x, 1.5, z), (0.016, 3.0, 0.155), steel)
            b.box((x, 0.012, z), (0.34, 0.024, 0.34), steel)
            anchors(b, [(x - 0.12, z - 0.12), (x + 0.12, z + 0.12)], 0.024)
        for z in (-3.7, 0.0):
            b.rod((x, 0.4, z), (x, 2.9, z + 3.7), 0.045, steel)
            b.rod((x, 2.9, z), (x, 0.4, z + 3.7), 0.045, steel)
            b.box((x, 1.65, z + 1.85), (0.03, 0.22, 0.22), steel)
    for z in (-3.7, 0.0, 3.7):
        channel(b, (-1.85, 2.93, z), (1.85, 2.93, z), 0.16, 0.12, steel)
    # finned tubes
    tubes = 13
    for k in range(tubes):
        x = -1.8 + 0.3 * k
        b.rod((x, 3.16, -3.84), (x, 3.16, 3.84), 0.026, P['steel'], 'Chrome', caps=False)
        step = 0.05 if b.m else 0.5 if b.lean else 0.26
        z = -3.7
        while z <= 3.7:
            b.cylinder((x, 3.16, z), Z, 0.072, 0.008, galv, 'Chrome', sides=12 if b.m else 6, chamfer=0)
            z += step
    for x in (-2.0, 2.0):
        b.box((x, 3.55, 0), (0.09, 1.1, 8.0), galv, 'Chrome', bevel=0.008)
        for y in (3.04, 4.06):
            b.box((x * 1.02, y, 0), (0.12, 0.08, 8.06), galv, 'Chrome', bevel=0.008)
        for k in range(16):
            b.bolt((x * 1.04, 3.55, -3.75 + k * 0.5), (1 if x > 0 else -1, 0, 0), 0.016)
    b.box((0, 4.07, 0), (4.0, 0.05, 8.0), galv, 'Chrome', bevel=0.01)
    for z in (-4.0, 4.0):
        s = 1 if z > 0 else -1
        b.box((0, 3.26, z), (3.9, 0.52, 0.32), P['grey'], bevel=0.04)
        for k in range(13):  # the plugs of the header box
            b.lathe((-1.8 + 0.3 * k, 3.16, z + s * 0.16), (0, 0, s), [(0.055, 0), (0.055, 0.02), (0.03, 0.035)], P['steel'], 'Chrome', sides=6)
        b.box((0, 3.79, z), (4.0, 0.52, 0.06), galv, 'Chrome', bevel=0.008)
        for x in (-1.2, 1.2):
            b.cylinder((x, 3.52, z), Y, 0.1, 0.72, P['grey'])
            b.flange((x, 4.29, z), Y, 0.1, P['grey'], pair=False)
    for z in (-2.0, 2.0):
        b.disc((0, 4.102, z), Y, 1.55, P['black'])
        b.lathe((0, 4.1, z), Y, [(1.66, 0), (1.6, 0.03), (1.585, 0.45), (1.63, 0.49), (1.58, 0.5), (1.53, 0.45), (1.52, 0.02)], P['yellow'], sides=56 if b.m else 16 if b.lean else 36)
        b.cylinder((0, 4.1, z), Y, 0.2, 0.22, steel)
        for k in range(6):  # blades
            t = TAU * k / 6 + z
            b.box((math.cos(t) * 0.85, 4.25, z + math.sin(t) * 0.85), (1.3, 0.012, 0.3), P['lgrey'], bevel=0.003, turn=(Y, -t))
        if not b.lean:  # guard over the ring
            for R in (0.35, 0.75, 1.15, 1.55):
                b.ring((0, 4.6, z), Y, R, 0.008, galv, 'Chrome', steps=48 if b.m else 28)
            for k in range(16):
                t = TAU * k / 16
                b.rod((0, 4.6, z), (math.cos(t) * 1.57, 4.6, z + math.sin(t) * 1.57), 0.007, galv, 'Chrome', caps=False)
        b.cylinder((0, 2.1, z), Y, 0.24, 0.7, P['blue'])
        for k in range(14 if not b.lean else 0):
            t = TAU * k / 14
            b.box((math.cos(t) * 0.25, 2.45, z + math.sin(t) * 0.25), (0.06, 0.55, 0.012), P['blue'], bevel=0.002, turn=(Y, -t))
        b.box((0.27, 2.5, z), (0.14, 0.2, 0.2), P['blue'], bevel=0.015)
        b.rod((0, 2.8, z), (0, 3.95, z), 0.05, steel)
        for s in (-1, 1):
            channel(b, (-1.85, 2.4, z + s * 0.3), (1.85, 2.4, z + s * 0.3), 0.14, 0.09, steel)


def drum(b):
    """A 200 litre drum with its rolling hoops and bungs."""
    blue = P['blue']
    b.lathe((0, 0.012, 0), Y, [(0.285, 0), (0.29, 0.02), (0.29, 0.28), (0.306, 0.295), (0.29, 0.31), (0.29, 0.57), (0.306, 0.585), (0.29, 0.6), (0.29, 0.86), (0.285, 0.878)], blue)
    for y in (0.0, 0.872):
        b.lathe((0, y, 0), Y, [(0.283, 0), (0.298, 0.006), (0.298, 0.022), (0.283, 0.028)], P['dgrey'])
    b.disc((0, 0.886, 0), Y, 0.284, blue)
    b.disc((0, 0.0, 0), NY, 0.284, blue)
    for x, z, r in ((0.17, 0.05, 0.035), (-0.14, -0.1, 0.022)):
        b.cylinder((x, 0.886, z), Y, r, 0.014, P['bright'], 'Chrome')
        b.cylinder((x, 0.9, z), Y, r * 0.55, 0.006, P['dgrey'])
    b.ring((0, 0.889, 0), Y, 0.24, 0.006, blue)


# which part of which file is rebuilt, and the floor it stands on (None: it hangs on a pipe)
PARTS = {'platform_kit': ('offshore/platform_kit.glb', {'pump_skid': (pump_skid, 0.0), 'sea_pump': (sea_pump, 0.0), 'xmas_tree': (xmas_tree, 0.0), 'valve_esd': (valve_esd, None),
                                                        'gen_set': (gen_set, 0.0), 'cooler_bay': (cooler_bay, 0.0)}),
         'detail_kit': ('models/detail_kit.glb', {'valve_gate': (valve_gate, None), 'valve_butterfly': (valve_butterfly, None), 'drum': (drum, 0.0)})}


def shade(objects, floor, seed):
    """Light that does not reach a corner is taken out of the colour of its points; a little unevenness of the paint."""
    verts, tris = [], []
    for o in objects:
        o.data.calc_loop_triangles()
        base = len(verts)
        verts += [v.co.copy() for v in o.data.vertices]
        tris += [[base + i for i in t.vertices] for t in o.data.loop_triangles]
    if floor is not None:
        base = len(verts)
        verts += [G(x, floor - 0.001, z) for x, z in ((-9, -9), (9, -9), (9, 9), (-9, 9))]
        tris.append([base, base + 1, base + 2, base + 3])
    tree = BVHTree.FromPolygons(verts, tris)
    rng = random.Random(seed)
    ways = []
    for k in range(20):  # even over the half sphere, more towards the normal
        r, t = math.sqrt((k + 0.5) / 20), k * 2.399963
        ways.append(Vector((r * math.cos(t), r * math.sin(t), math.sqrt(1 - r * r))))
    for o in objects:
        me = o.data
        paint = me.color_attributes['Color']
        values = [0.0] * (len(me.loops) * 4)
        paint.data.foreach_get('color', values)
        seen = {}
        normals = me.corner_normals
        for i, loop in enumerate(me.loops):
            p = me.vertices[loop.vertex_index].co
            n = normals[i].vector
            key = (loop.vertex_index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
            open_ = seen.get(key)
            if open_ is None:
                u = n.orthogonal().normalized()
                w = n.cross(u)
                start = p + n * 0.006
                hit = 0.0
                for d in ways:
                    at = tree.ray_cast(start, u * d.x + w * d.y + n * d.z, 0.45)
                    if at[0] is not None:
                        hit += 1.0 - at[3] / 0.45 * 0.6
                open_ = seen[key] = 1.0 - hit / len(ways)
            f = (0.3 + 0.7 * open_ ** 1.2)
            for c in range(3):
                values[i * 4 + c] *= f
        paint.data.foreach_set('color', values)
        for poly in me.polygons:  # paint is never quite one tone
            f = 0.96 + 0.08 * rng.random()
            for i in poly.loop_indices:
                for c in range(3):
                    paint.data[i].color[c] *= f


def build(level, spec):
    """-> {part: [objects]} of one file."""
    made = {}
    for k, (part, (make, floor)) in enumerate(spec.items()):
        b = Build(level)
        make(b)
        objects = b.meshes(part, name=lambda key, part=part: f'{part}__{key[-1]}')
        for o, key in zip(objects, sorted(b.chunks)):
            o['part'], o['title'] = part, f'{part}__{key[-1]}'
        shade(objects, floor, 17 + k)
        made[part] = objects
    return made


def build_far(level):
    """-> {part: [objects]} at their places on the platform, the levels of detail as elsewhere."""
    made = {}
    for k, (part, (make, at)) in enumerate(FAR.items()):
        b = Build(level)
        make(b)
        objects = b.meshes(part, name=lambda key, part=part: f'{part}__{key[-1]}')
        for o, key in zip(objects, sorted(b.chunks)):
            o['title'] = f'{part}__{key[-1]}'
        shade(objects, 0.0, 91 + k)
        for o in objects:
            o.location = G(*at)
        made[part] = objects
    return made


def original(path):
    have = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in have and o.type == 'MESH']


def main():
    args = sys.argv[1:]
    assets, out, master = args[:3]
    previews = args[3] if len(args) > 3 else None
    os.makedirs(out, exist_ok=True)
    os.makedirs(master, exist_ok=True)
    report = {'blender': bpy.app.version_string}
    for level in ('high', 'mobile', 'master'):
        for name, (path, spec) in PARTS.items():
            bpy.ops.wm.read_factory_settings(use_empty=True)
            old = original(os.path.join(assets, path))
            kept = [o for o in old if o.name.split('__')[0] not in spec]
            replaced = [o for o in old if o.name.split('__')[0] in spec]
            was = {p: triangles([o for o in replaced if o.name.split('__')[0] == p]) for p in spec}
            for o in replaced:  # free their names for the new ones
                bpy.data.objects.remove(o)
            made = build(level, spec)
            objects = [o for part in made.values() for o in part]
            entry = report.setdefault(level, {})
            entry[name] = {p: {'triangles_before': was[p], 'triangles_after': triangles(made[p])} for p in spec}
            if level == 'master':
                continue
            for o in objects:
                o.name = o['title']
            target = os.path.join(out, name + ('' if level == 'high' else '_mobile') + '.glb')
            export(kept + objects, target, texcoords=True)
            quantize(target)
            entry[name]['bytes'] = os.path.getsize(target)
            count = len(kept + objects)
            bpy.ops.wm.read_factory_settings(use_empty=True)
            again = original(target)
            if len(again) != count:
                raise RuntimeError(f'{target}: {len(again)} meshes read back, {count} written')
            missing = [p for p in spec if not any(o.name.startswith(p + '__') for o in again)]
            if missing:
                raise RuntimeError(f'{target}: parts missing after export: {missing}')
    for level in ('high', 'mobile'):  # parts that stand in the platform model (platform_main), put back beside it
        bpy.ops.wm.read_factory_settings(use_empty=True)
        made = build_far(level)
        objects = [o for part in made.values() for o in part]
        for o in objects:
            o.name = o['title']
        target = os.path.join(out, 'far_kit' + ('' if level == 'high' else '_mobile') + '.glb')
        export(objects, target, texcoords=True)
        quantize(target)
        report.setdefault(level, {})['far_kit'] = {p: {'triangles_after': triangles(made[p])} for p in made}
        report[level]['far_kit']['bytes'] = os.path.getsize(target)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        again = original(target)
        if not again or any(not any(o.name.startswith(p + '__') for o in again) for p in FAR):
            raise RuntimeError(f'{target}: parts missing after export')
    # the master: all rebuilt parts side by side in one scene, kept whole
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objects, x = [], 0.0
    for name, (path, spec) in PARTS.items():
        for part, made in build('master', spec).items():
            width = max(o.dimensions.x for o in made)
            x += width / 2 + 0.8
            for o in made:
                o.location.x += x
            x += width / 2
            objects += made
    for part, made in build_far('master').items():
        width = max(o.dimensions.x for o in made)
        x += width / 2 + 0.8
        for o in made:
            o.location = Vector((x, 0.0, 0.0))
        x += width / 2
        objects += made
    path = os.path.join(master, 'machines_master.glb')
    export(objects, path)
    report['master']['bytes'] = os.path.getsize(path)
    report['master']['triangles'] = triangles(objects)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(master, 'machines_master.blend'), compress=True)
    if previews:
        photograph(assets, previews)
    json.dump(report, open(os.path.join(out, 'machines_report.json'), 'w'), indent=1)
    print(json.dumps(report, indent=1))


def photograph(assets, folder):
    """Each rebuilt part beside the one it stands in for."""
    os.makedirs(folder, exist_ok=True)
    for name, (path, spec) in PARTS.items():
        for part, (make, floor) in spec.items():
            bpy.ops.wm.read_factory_settings(use_empty=True)
            old = [o for o in original(os.path.join(assets, path))]
            for o in old:
                if o.name.split('__')[0] != part:
                    bpy.data.objects.remove(o)
            old = [o for o in bpy.data.objects if o.type == 'MESH']
            for o in old:  # the old materials carry their colour in pictures that are not loaded here
                if not o.data.color_attributes:
                    colour = {'Paint_Grey': P['grey'], 'Paint_Red': P['red'], 'Paint_Blue': P['blue']}.get(o.material_slots[0].name, P['steel'])
                    mat = bpy.data.materials.new('plain')
                    mat.use_nodes = True
                    mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*colour, 1)
                    o.data.materials[0] = mat
            new = build('master', {part: (make, floor)})[part]
            lo = Vector((min((o.matrix_world @ Vector(c)).x for o in new for c in o.bound_box), 0, min((o.matrix_world @ Vector(c)).z for o in new for c in o.bound_box)))
            hi = Vector((max((o.matrix_world @ Vector(c)).x for o in new for c in o.bound_box), 0, max((o.matrix_world @ Vector(c)).z for o in new for c in o.bound_box)))
            size = max(hi.x - lo.x, hi.z - lo.z, 0.8)
            depth = max(o.dimensions.y for o in new)
            gap = depth + size * 0.25 if size > 3 else size * 1.15
            shift = Vector((0, gap, 0)) if size > 3 else Vector((-gap, 0, 0))
            for o in old:
                o.location += shift
            scene = bpy.context.scene
            world = bpy.data.worlds.new('sky')
            world.use_nodes = True
            world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.32, 0.37, 0.45, 1)
            scene.world = world
            sun = bpy.data.lights.new('sun', 'SUN')
            sun.energy, sun.angle = 3.2, 0.1
            o = bpy.data.objects.new('sun', sun)
            o.rotation_euler = (0.8, 0.15, 0.7)
            scene.collection.objects.link(o)
            floor_mesh = bpy.data.meshes.new('floor')
            y = floor if floor is not None else lo.z - 0.02
            floor_mesh.from_pydata([(-40, -40, y), (40, -40, y), (40, 40, y), (-40, 40, y)], [], [(0, 1, 2, 3)])
            mat = bpy.data.materials.new('floor')
            mat.use_nodes = True
            mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.09, 0.09, 0.095, 1)
            floor_mesh.materials.append(mat)
            scene.collection.objects.link(bpy.data.objects.new('floor', floor_mesh))
            cam = bpy.data.cameras.new('cam')
            cam.lens = 60
            eye = bpy.data.objects.new('cam', cam)
            scene.collection.objects.link(eye)
            scene.camera = eye
            mid = (lo + hi) / 2 + shift / 2
            look = Vector((0.42, -0.82, 0.39)).normalized()
            span = size + gap
            eye.location = mid + look * (span * 1.85)
            eye.rotation_euler = (mid - eye.location).to_track_quat('-Z', 'Y').to_euler()
            scene.render.engine = 'CYCLES'
            scene.cycles.samples, scene.cycles.seed, scene.cycles.use_denoising = int(os.environ.get('SAMPLES', 32)), 1, True
            scene.render.resolution_x, scene.render.resolution_y = 1280, 720
            scene.render.resolution_percentage = int(os.environ.get('SCALE', 100))
            scene.render.filepath = os.path.join(folder, f'machine_{part}.png')
            bpy.ops.render.render(write_still=True)


main()
