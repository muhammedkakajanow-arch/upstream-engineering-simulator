"""Machines one drives or operates in the onshore field (ROADMAP 1k): the field pickup, the mobile telescopic crane of
the equipment yard with the loads it lifts, and the mobile workover rig (well servicing unit) with the floor and well
control stack it sets on a producing well.

Run with Blender's Python (bpy 4.x/5.x wheel), headless, from prototype/:

    python -I tools/blender/build_field_ops.py                 # all models, all three qualities
    python -I tools/blender/build_field_ops.py high fo_crane   # one quality, some models

Qualities as in build_intervention.py: master (assets/master/fieldops/, not shipped), high, mobile
(public/assets3d/fieldops/<q>/). MASTER is built first and kept apart.

Models (.glb + .json, schema use.equipment/1). Every moving part is a node 'move_<part>__<material>' with its origin at
its pivot, drawn in its rest position; src/scene/fieldOps.js moves them from the state of the machine
(src/ops/units/*.js), whose geometry constants are the same as the ones here (test/fieldOps.test.js compares them).
    fo_pickup     four-door pickup: body, cab with dashboard, instruments, steering wheel, seats, pedals and gear
                  lever, lights, mirrors, beacon; the four wheels turn, the front ones steer    origin: ground, mid wheelbase
    fo_crane      four-axle mobile crane: carrier and cab, outrigger beams and jacks on timber mats, slewing
                  superstructure with counterweight, winch and operator's cab, three-section telescopic boom, lift
                  cylinder, hook block                                                          origin: ground, mid carrier
    fo_yard       the equipment yard: tool basket, pipe bundle and tank with their slings (the loads of the crane),
                  dunnage, a container, barriers and a lighting tower                          origin: world (0, 0, 0)
    fo_workover   workover rig on a three-axle carrier: cab, power unit, drawworks, telescopic mast with its raising
                  cylinders, crown block, traveling block with hook and elevator, rear jacks and the operator's station
                                                                                              origin: ground, rear
    fo_wo_floor   what the rig sets on the well: well control stack (adapter, double ram preventer, annular
                  preventer), working floor on legs with stairs and rails, slips, tubing tong, catwalk and pipe racks
                                                                                              origin: ground, well axis

ENGINEERING STATUS: ILLUSTRATIVE (Class C). Generic arrangements as seen on land wellsites; no manufacturer's product,
drawing, rating, capacity or dimension is reproduced. Sizes are chosen so that the machines look believable beside
each other and beside the existing equipment; no size is a specification. Original geometry; no third-party models.
"""
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '../..'))
_args = [v for v in sys.argv[1:] if v != '--' and not v.endswith('.py')]
QUALITIES = {  # name: (segment factor, small fasteners, AO rays, output directory)
    'master': (2.0, True, 64, os.path.join(ROOT, 'assets/master/fieldops')),
    'high': (1.0, True, 40, os.path.join(ROOT, 'public/assets3d/fieldops/high')),
    'mobile': (0.55, False, 20, os.path.join(ROOT, 'public/assets3d/fieldops/mobile')),
}
WANT_Q = [a for a in _args if a in QUALITIES] or list(QUALITIES)
ONLY = [a for a in _args if a not in QUALITIES]
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0]]

import bpy  # noqa: E402,F401
import numpy as np  # noqa: E402

import build_intervention as bi  # noqa: E402  (kit of the intervention units: wheels, cabs, consoles, rails)
import build_production as bp  # noqa: E402
from hero_mesh import NX, NY, NZ, PI, X, Y, Z, Hero, vec  # noqa: E402,F401

bp.rig.MATS.update({
    'Lamp_Head': (0xF4F1E6, 0.0, 0.2),  # headlights: lit by the runtime when the lights are on
    'Lamp_Tail': (0x9E1B16, 0.0, 0.3),  # tail and brake lights: lit by the runtime when braking
    'Lamp_Reverse': (0xE8E8E4, 0.0, 0.25),
    'Seat_Fabric': (0x3B3E42, 0.0, 0.9),
    'Dash_Plastic': (0x232528, 0.0, 0.7),
    'Rope_Wire': (0x47494B, 0.8, 0.5),
})
YEL, RED, GREY, DARK, WHITE, BLUE, STEELP = bp.YEL, bp.RED, bp.GREY, bp.DARK, bp.WHITE, bp.BLUE, bp.STEELP
STEEL, CHROME, RUB, CONC, GALV, OILED, GLASS, LAMP, GRATE = bp.STEEL, bp.CHROME, bp.RUB, bp.CONC, bp.GALV, bp.OILED, bp.GLASS, bp.LAMP, bp.GRATE
ORANGE, PLATE, INTER, WOOD, CWHITE = 'Paint_Orange', 'Floor_Plate', 'Interior', 'Wood', 'Container_White'
HEAD, TAIL, REV, SEAT, DASH, ROPE = 'Lamp_Head', 'Lamp_Tail', 'Lamp_Reverse', 'Seat_Fabric', 'Dash_Plastic', 'Rope_Wire'
S = bi.S
part, piece, wheel = bi.part, bi.piece, bi.wheel

# ------------------------------------------------ geometry shared with src/ops/units/*.js (test/fieldOps.test.js)
PICKUP = {'wheelbase': 3.3, 'track': 1.66, 'wheelR': 0.39, 'eye': (-0.2, 1.5, -0.42), 'door': (0.35, 0.0, -1.55)}
CRANE = {'axis': -1.6, 'deck': 1.95, 'foot': (-1.1, 2.6), 'boom': 9.0, 'tele': 12.0, 'head': 0.45, 'beams': ((3.1, 1.25, 3.4), (-4.7, 1.25, 3.4)),
         'jackLift': 0.12, 'padDrop': 0.3, 'cab': (0.15, 1.42, -1.05), 'door': (-0.6, 0.0, -2.3), 'liftLow': (-0.2, 0.3), 'liftHigh': (3.4, -0.55)}
WORKOVER = {'pivot': (0.55, 2.9), 'raised': 1.632, 'lower': 10.5, 'crown': 10.85, 'upper': 8.0, 'hang': 0.32, 'floor': 2.6, 'latch': 0.75, 'blockLen': 3.2,
            'jackLift': 0.1, 'padDrop': 0.34, 'joint': 9.5, 'station': (0.55, 4.28, -1.95), 'door': (4.35, 0.0, -2.0), 'well': -0.9, 'stowed': 1.0,
            'ramLow': (7.0, 1.55, 1.0), 'ramHigh': (3.0, -0.55)}


def finish(h, out, rays, refine=0.16):
    if not any(p.node == 'static' for p in h.prims):
        h.box(DARK, (0, 0, 0), (0.001, 0.001, 0.001))
    return h.finish(out, rays=rays, refine=refine)


def lamp_box(h, mat, c, size):
    h.box(DARK, c, (size[0] * 1.1 + 0.01, size[1] + 0.03, size[2] + 0.03), 0.01)
    h.box(mat, (c[0] + 0.006 * (1 if c[0] > 0 else -1), c[1], c[2]), size, 0.01)


# ================================================================ PICKUP
def fo_pickup(out, rays):
    h = Hero('fo_pickup', 'Field pickup: four doors, double cab and load bed', floor=0.0)
    wb, tr, R = PICKUP['wheelbase'], PICKUP['track'], PICKUP['wheelR']
    fx, rx, W = wb / 2, -wb / 2, 0.93  # axles, half width of the body
    with part(h, 'chassis', NY, 0.3):
        for s in (-1, 1):
            h.channel(DARK, (rx - 1.2, 0.42, s * 0.48), (fx + 0.95, 0.42, s * 0.48), 0.16, 0.06, 0.006, Y)
        for x in (rx - 1.1, rx, -0.5, 0.6, fx):
            h.bar(DARK, (x, 0.42, -0.48), (x, 0.42, 0.48), 0.06, 0.1)
        h.rod(DARK, (rx, R, -0.62), (rx, R, 0.62), 0.06, S(10))  # rear axle and its differential
        h.lathe(DARK, (rx, R, 0), X, [(0.0, -0.16), (0.14, -0.14), (0.15, 0.0), (0.12, 0.14), (0.05, 0.2)], S(14))
        h.rod(DARK, (rx + 0.2, R, 0), (fx - 1.2, 0.44, 0), 0.035, S(8))  # propeller shaft
        for s in (-1, 1):  # leaf springs and shock absorbers
            h.tube(STEEL, [(rx - 0.65, 0.5, s * 0.52), (rx, 0.36, s * 0.52), (rx + 0.65, 0.5, s * 0.52)], 0.025, S(6))
            h.rod(GREY, (rx + 0.2, 0.3, s * 0.6), (rx + 0.32, 0.6, s * 0.5), 0.025, S(8))
            h.rod(GREY, (fx - 0.15, 0.32, s * 0.6), (fx - 0.1, 0.7, s * 0.55), 0.025, S(8))
        h.tube(STEEL, [(fx + 0.5, 0.48, 0.3), (0.4, 0.33, 0.3), (rx - 0.2, 0.33, 0.32), (rx - 1.2, 0.32, 0.55)], 0.028, S(8), bend=0.2)  # exhaust
        h.box(DARK, (-0.9, 0.42, -0.62), (0.7, 0.22, 0.32), 0.02)  # fuel tank
    # body: lower shell over the whole length, the cab and the bed walls on it
    with part(h, 'body', Y, 0.6):
        x0, x1 = rx - 1.22, fx + 1.1
        side = [(x0, 0.55), (x1 - 0.1, 0.55), (x1, 0.64), (x1 + 0.02, 0.95), (x1 - 0.08, 1.12), (fx - 0.1, 1.17), (0.82, 1.2), (0.78, 1.15), (-0.62, 1.15), (-0.62, 0.92), (x0, 0.92)]
        h.cast(WHITE, side, -W, W, 'z', r=0.04, seg=S(2), b=0.02)
        for s in (-1, 1):  # wheel arches, darker liners
            for x in (fx, rx):
                h.ringbar(DARK, (x, R, s * (W - 0.02)), Z, R + 0.07, 0.035, S(18), 5, a0=0.05, a1=PI - 0.05)
        # cab shell: A pillars, roof, B and C pillars; glass between
        for s in (-1, 1):
            h.cast(WHITE, [(0.8, 1.17), (0.86, 1.19), (0.34, 1.8), (0.28, 1.79)], min(s * W, s * (W - 0.04)), max(s * W, s * (W - 0.04)), 'z')  # A pillars
        h.cast(WHITE, [(0.32, 1.76), (-0.58, 1.76), (-0.62, 1.82), (0.3, 1.82)], -W + 0.05, W - 0.05, 'z', r=0.02, seg=S(2))  # roof
        for s in (-1, 1):
            for x in (-0.05, -0.6):  # B and C pillars
                h.box(WHITE, (x, 1.47, s * (W - 0.03)), (0.08, 0.62, 0.06))
            h.box(WHITE, (0.0, 1.79, s * (W - 0.05)), (1.2, 0.06, 0.08))  # roof rail
        h.cast(GLASS, [(0.78, 1.2), (0.82, 1.2), (0.32, 1.76), (0.28, 1.76)], -W + 0.06, W - 0.06, 'z')  # windscreen
        for s in (-1, 1):
            h.cast(GLASS, [(0.74, 1.2), (0.28, 1.74), (-0.02, 1.74), (-0.02, 1.2)], s * (W - 0.02) - 0.006, s * (W - 0.02) + 0.006, 'z')
            h.cast(GLASS, [(-0.09, 1.2), (-0.09, 1.74), (-0.56, 1.74), (-0.56, 1.2)], s * (W - 0.02) - 0.006, s * (W - 0.02) + 0.006, 'z')
            for x in (0.42, -0.34):  # door handles and door gaps
                h.box(DARK, (x - 0.15, 1.08, s * (W + 0.008)), (0.16, 0.025, 0.02))
            for x in (0.8, -0.06, -0.62):
                h.box(DARK, (x, 0.88, s * (W + 0.003)), (0.008, 0.6, 0.006))
            h.box(DARK, (0.1, 0.6, s * (W + 0.02)), (1.4, 0.06, 0.05))  # step bar
            # mirrors
            m = (0.86, 1.33, s * (W + 0.18))
            h.rod(DARK, (0.78, 1.25, s * W), m, 0.015, S(6))
            h.box(DARK, m, (0.08, 0.22, 0.2), 0.02)
            h.box(GLASS, (m[0] - 0.045, m[1], m[2]), (0.005, 0.18, 0.16))
        h.cast(GLASS, [(-0.64, 1.25), (-0.64, 1.7), (-0.66, 1.7), (-0.66, 1.25)], -0.65, 0.65, 'z')  # rear window
        # load bed: floor, walls, tailgate, tie-down rails
        h.box(PLATE, ((x0 + -0.68) / 2, 0.93, 0), (-0.68 - x0, 0.03, 2 * W - 0.12))
        for s in (-1, 1):
            h.box(WHITE, ((x0 - 0.68) / 2, 1.13, s * (W - 0.03)), (-0.68 - x0, 0.4, 0.06), 0.01)
            h.rod(CHROME, (x0 + 0.1, 1.34, s * (W - 0.03)), (-0.75, 1.34, s * (W - 0.03)), 0.015, S(6))
        h.box(WHITE, (x0 + 0.02, 1.0, 0), (0.05, 0.56, 2 * W - 0.02), 0.01)  # tailgate
        h.box(DARK, (x0 + 0.0, 1.22, 0), (0.02, 0.05, 0.3))
        h.box(WHITE, (-0.7, 1.13, 0), (0.06, 0.42, 2 * W - 0.1))
        # front: grille, bumper, headlights; rear: bumper, tail and reversing lights, number plate frames
        h.box(DARK, (x1 + 0.01, 0.86, 0), (0.03, 0.2, 1.05), 0.01)
        for k in range(S(5)):
            h.box(CHROME, (x1 + 0.03, 0.78 + 0.04 * k, 0), (0.01, 0.012, 1.0))
        h.box(GREY, (x1 + 0.08, 0.6, 0), (0.18, 0.18, 2 * W + 0.04), 0.03)
        h.box(INTER, (x1 + 0.17, 0.6, 0), (0.01, 0.11, 0.42))
        for s in (-1, 1):
            lamp_box(h, HEAD, (x1 + 0.0, 0.93, s * 0.68), (0.03, 0.12, 0.3))
            h.box(ORANGE, (x1 + 0.0, 0.79, s * 0.8), (0.03, 0.06, 0.12), 0.01)
            lamp_box(h, TAIL, (x0 - 0.01, 1.12, s * (W - 0.1)), (0.03, 0.24, 0.12))
            lamp_box(h, REV, (x0 - 0.01, 0.95, s * (W - 0.1)), (0.03, 0.07, 0.12))
        h.box(GREY, (x0 - 0.06, 0.62, 0), (0.14, 0.16, 2 * W), 0.02)
        h.box(INTER, (x0 - 0.135, 0.62, 0), (0.01, 0.11, 0.42))
        lamp_box(h, TAIL, (-0.62, 1.86, 0), (0.03, 0.03, 0.3))  # high brake light
        # roof: light bar and the beacon one sees field vehicles by, a whip flag mount
        h.box(DARK, (0.05, 1.86, 0), (0.3, 0.05, 1.2), 0.01)
        for s in (-1, 1):
            h.lathe(ORANGE, (0.05, 1.88, s * 0.45), Y, [(0.07, 0), (0.07, 0.03), (0.055, 0.11), (0.0, 0.12)], S(10))
        h.rod(RED, (x0 + 0.1, 1.34, W - 0.03), (x0 + 0.1, 3.4, W - 0.03), 0.006, S(5))
        h.cast(RED, [(0, 3.1), (0.35, 3.25), (0, 3.4)], W - 0.035, W - 0.025, 'z')
    # interior: dashboard, instruments, console, seats, pedals
    with part(h, 'interior', Y, 0.4):
        h.cast(DASH, [(0.78, 1.0), (0.78, 1.18), (0.55, 1.22), (0.42, 1.14), (0.44, 1.0)], -W + 0.08, W - 0.08, 'z', r=0.03, seg=S(2))
        h.cast(DASH, [(0.5, 1.15), (0.5, 1.26), (0.42, 1.28), (0.38, 1.2)], -0.62, -0.22, 'z', r=0.02, seg=S(2))  # cluster hood
        for k, (g, z) in enumerate((('fo_speed', -0.5), ('fo_rpm', -0.34))):
            h.gauge(g, (0.445, 1.19, z), vec((-1, 0.35, 0)), 0.06, 0.01, body=DASH, dial=INTER)
        h.box(INTER, (0.52, 1.13, 0.05), (0.02, 0.1, 0.18))  # radio and display
        h.box(DASH, (0.35, 0.78, 0), (0.55, 0.32, 0.24), 0.02)  # centre console
        h.box(DASH, (-0.02, 0.72, 0), (0.6, 0.16, 0.24), 0.02)
        for s in (-1, 1):  # front seats: cushion, back, head rest
            z = s * 0.42
            h.box(SEAT, (-0.02, 0.76, z), (0.5, 0.12, 0.5), 0.04)
            h.cast(SEAT, [(-0.3, 0.8), (-0.22, 0.8), (-0.28, 1.36), (-0.36, 1.36)], z - 0.24, z + 0.24, 'z', r=0.04, seg=S(2))
            h.box(SEAT, (-0.33, 1.44, z), (0.08, 0.16, 0.26), 0.03)
            h.box(DARK, (-0.02, 0.62, z), (0.44, 0.16, 0.4))
        h.box(SEAT, (-0.42, 0.74, 0), (0.42, 0.12, 1.55), 0.04)  # rear bench
        h.cast(SEAT, [(-0.62, 0.78), (-0.55, 0.78), (-0.6, 1.3), (-0.66, 1.3)], -0.77, 0.77, 'z', r=0.04, seg=S(2))
        for dz, w in ((-0.5, 0.06), (-0.36, 0.08), (-0.28, 0.06)):  # clutch-free: brake and accelerator, foot rest
            h.box(DARK, (0.62, 0.62, dz), (0.03, 0.09, w), 0.01)
        h.box(RUB, (0.3, 0.58, 0), (1.2, 0.02, 1.7))  # floor mat
    with part(h, 'steering_wheel', Y, 0.3, pivot=(0.38, 1.13, -0.42)):  # turns about the column
        c = vec((0.38, 1.13, -0.42))
        col = vec((0.89, 0.45, 0.0))
        col = col / np.linalg.norm(col)
        h.ringbar(DASH, tuple(c), tuple(col), 0.19, 0.016, S(22), 6)
        for a in (0.0, 2.1, 4.2):
            q = vec((0, math.sin(a), math.cos(a)))
            q = q - col * q.dot(col)
            q = q / np.linalg.norm(q)
            h.rod(DASH, tuple(c), tuple(c + q * 0.18), 0.012, S(5))
        h.lathe(DASH, tuple(c), tuple(col), [(0.0, -0.02), (0.06, -0.02), (0.06, 0.02), (0.0, 0.03)], S(12))
    h.extra['steeringAxis'] = [0.89 / math.hypot(0.89, 0.45), 0.45 / math.hypot(0.89, 0.45), 0.0]
    with part(h, 'column', Y, 0.3):
        h.rod(DASH, (0.42, 1.15, -0.42), (0.66, 1.27, -0.42), 0.035, S(10))
    with part(h, 'gear_lever', Y, 0.2, pivot=(0.35, 0.92, 0.0)):
        h.rod(CHROME, (0.35, 0.92, 0.0), (0.33, 1.05, 0.0), 0.01, S(6))
        h.lathe(DASH, (0.33, 1.05, 0.0), Y, [(0.02, 0), (0.025, 0.02), (0.0, 0.05)], S(8))
    for name, x, s in (('wheel_fl', fx, -1), ('wheel_fr', fx, 1), ('wheel_rl', rx, -1), ('wheel_rr', rx, 1)):
        with part(h, name, (0, 0, s), 0.4, pivot=(x, R, s * tr / 2)):
            wheel(h, (x, R, s * tr / 2), R, 0.27, False, s)
    h.anchor('eye', PICKUP['eye'])
    h.anchor('door', PICKUP['door'])
    h.extra['operate'] = {'eye': list(PICKUP['eye']), 'door': list(PICKUP['door']), 'wheelbase': wb, 'wheelR': R, 'half': [x1 + 0.15, W + 0.05, x0 - 0.1]}
    h.view = {'az': 0.7, 'el': 0.25, 'dist': 8.0}
    return finish(h, out, rays)


# ================================================================ CRANE
def oct_ring(P, d, u, w, bw, bh, ch):
    pts = [(-bw / 2, bh / 2), (bw / 2, bh / 2), (bw / 2, -bh / 2 + ch), (bw / 2 - ch * 0.8, -bh / 2), (-bw / 2 + ch * 0.8, -bh / 2), (-bw / 2, -bh / 2 + ch)]
    return [tuple(P + w * a + u * b) for a, b in pts]


def boom_section(h, mat, t0, t1, bw, bh, foot):
    d, u, w = vec(X), vec(Y), vec(Z)
    rings = [oct_ring(foot + d * t, d, u, w, bw, bh, bh * 0.28) for t in (t0, t1)]
    h.skin(mat, rings)
    c0 = foot + d * (t1 - 0.28)  # collar with wear pads
    h.skin(DARK, [oct_ring(c0, d, u, w, bw + 0.07, bh + 0.07, bh * 0.28), oct_ring(c0 + d * 0.26, d, u, w, bw + 0.07, bh + 0.07, bh * 0.28)])
    for s in (-1, 1):
        h.box(RUB, tuple(c0 + d * 0.13 + w * s * (bw / 2 + 0.04)), (0.18, bh * 0.5, 0.012))


def fo_crane(out, rays):
    h = Hero('fo_crane', 'Mobile telescopic crane on outriggers', floor=0.0)
    C, D = YEL, DARK
    ax, deck = CRANE['axis'], CRANE['deck']
    with part(h, 'carrier', NY, 0.4):
        bi.rails(h, -5.6, 5.0, 0.95, 0.5, D)
        h.box(C, (-0.6, 1.3, 0), (9.6, 0.34, 2.5), 0.03)
        h.box(C, (-5.55, 1.05, 0), (0.12, 0.5, 2.5))
        for x in (3.9, 2.4, -2.5, -4.0):
            bi.axle(h, x, 0.58, 1.02, r=0.58, w=0.42)
        for s in (-1, 1):
            h.box(GALV, (0.6, 0.85, s * 1.02), (1.0, 0.5, 0.42), 0.04)  # tool boxes, tanks
            bi.tank_cyl(h, (-0.9, 0.82, s * 1.0), X, 0.24, 1.0, GREY)
            for k in range(3):
                h.box(PLATE, (4.9, 0.55 + 0.32 * k, s * 1.28), (0.35, 0.03, 0.22))
            lamp_box(h, TAIL, (-5.62, 1.05, s * 1.0), (0.03, 0.12, 0.22))
        bi.cab(h, 4.35, 5.95, 0.98, 1.8, 1.25, C)
        for x, hw, _out in CRANE['beams']:  # outrigger boxes across the carrier
            h.box(C, (x, 0.98, 0), (0.44, 0.44, 2 * hw + 0.05), 0.02)
            for s in (-1, 1):
                for k in range(4):  # timber mats, laid out where the pads come down
                    h.box(WOOD, (x - 0.42 + 0.28 * k, 0.06, s * 3.4), (0.26, 0.12, 1.2))
        for s in (-1, 1):  # boom rest over the cab
            h.bar(D, (6.15, 1.5, s * 0.5), (6.15, 4.0, s * 0.5), 0.12, 0.12)
        h.box(D, (6.15, 4.0, 0), (0.18, 0.14, 1.12))
        h.box(RUB, (6.15, 4.09, 0), (0.24, 0.04, 0.8))
    for name, (x, hw, reach), s in (('beam_fl', CRANE['beams'][0], -1), ('beam_fr', CRANE['beams'][0], 1), ('beam_rl', CRANE['beams'][1], -1), ('beam_rr', CRANE['beams'][1], 1)):
        zr = s * (hw + 0.15)  # outer end, retracted
        with part(h, name, (0, 0, s), reach - hw - 0.15, pivot=(x, 0.98, zr)):
            h.box('Paint_Grey', (x, 0.98, zr - s * 1.0), (0.3, 0.3, 2.0))
            h.box(C, (x, 0.98, zr + s * 0.02), (0.4, 0.42, 0.3), 0.02)
            h.rod(C, (x, 0.72, zr + s * 0.02), (x, 1.3, zr + s * 0.02), 0.13, S(12), caps=True)  # jack barrel
            h.box(RED, (x, 1.18, zr + s * 0.19), (0.32, 0.12, 0.01))
            h.box(WHITE, (x, 1.02, zr + s * 0.19), (0.32, 0.1, 0.01))
        with part(h, name.replace('beam', 'pad'), Y, 0.0, pivot=(x, 0.38, zr + s * 0.02)):
            h.rod(CHROME, (x, 0.38, zr + s * 0.02), (x, 1.2, zr + s * 0.02), 0.08, S(10))
            h.lathe(D, (x, 0.38, zr + s * 0.02), NY, [(0.08, 0), (0.3, 0.03), (0.32, 0.08), (0.0, 0.08)], S(14))
    with part(h, 'turret', Y, 0.6, pivot=(ax, deck, 0)):  # the slewing superstructure
        h.lathe(D, (ax, 1.47, 0), Y, [(0.98, 0), (0.98, 0.22), (0.88, 0.26), (0.9, 0.48)], S(24))
        h.box(C, (ax - 0.5, deck + 0.2, 0), (4.3, 0.4, 2.4), 0.03)
        for s in (-1, 1):  # boom foot plates
            h.cast(C, [(ax - 1.75, deck + 0.38), (ax + 0.7, deck + 0.38), (ax - 0.6, deck + CRANE['foot'][1] + 0.35), (ax - 1.5, deck + CRANE['foot'][1] + 0.35)], s * 0.44 - 0.05, s * 0.44 + 0.05, 'z')
        fy = deck + CRANE['foot'][1]
        h.rod(STEEL, (ax + CRANE['foot'][0], fy, -0.56), (ax + CRANE['foot'][0], fy, 0.56), 0.1, S(12), caps=True)
        cw = [(ax - 3.45, deck + 0.05), (ax - 2.5, deck + 0.05), (ax - 2.5, deck + 1.45), (ax - 3.25, deck + 1.45), (ax - 3.45, deck + 1.25)]
        h.cast(GREY, cw, -1.2, 1.2, 'z', r=0.04, seg=S(2))  # counterweight
        for i in range(5):
            z = -1.0 + 0.5 * i
            h.box(YEL if i % 2 == 0 else D, (ax - 3.455, deck + 0.18, z), (0.01, 0.16, 0.44))
        h.cast(C, [(ax - 2.35, deck + 0.4), (ax + 0.2, deck + 0.4), (ax + 0.2, deck + 1.1), (ax, deck + 1.3), (ax - 2.35, deck + 1.3)], 0.55, 1.2, 'z', r=0.03, seg=S(2))  # engine housing
        for i in range(6):
            h.box(D, (ax - 1.9 + 0.26 * i, deck + 0.85, 1.205), (0.12, 0.5, 0.01))
        h.tube(STEEL, [(ax - 1.6, deck + 1.25, 0.85), (ax - 1.6, deck + 1.9, 0.85), (ax - 1.75, deck + 2.0, 0.85)], 0.06, S(8), bend=0.1)
        for x in (ax - 1.8,):  # hoist winch
            h.lathe(STEEL, (x, deck + 0.85, 0), Z, [(0.26, -0.32), (0.26, 0.32)], S(18))
            for s in (-1, 1):
                h.disc(D, (x, deck + 0.85, s * 0.34), Z, 0.36, -0.02, 0.02, S(18))
            h.small_motor(D, (x, deck + 0.85, -0.55), Z, 0.14, 0.3, seg=S(12))
        # operator's cab on the left of the boom; seat and levers inside
        cx0, cx1, cz0, cz1 = ax - 0.9, ax + 1.05, -1.55, -0.62
        h.cast(C, [(cx0, deck + 0.1), (cx1, deck + 0.1), (cx1 + 0.18, deck + 0.4), (cx1 + 0.05, deck + 1.2), (cx1 - 0.2, deck + 1.7), (cx0, deck + 1.7)], cz0, cz1, 'z', r=0.04, seg=S(2))
        h.cast(GLASS, [(cx1 + 0.19, deck + 0.45), (cx1 + 0.21, deck + 0.45), (cx1 + 0.07, deck + 1.18), (cx1 + 0.05, deck + 1.18)], cz0 + 0.06, cz1 - 0.06, 'z')
        h.cast(GLASS, [(cx1 - 0.18, deck + 1.69), (cx1 + 0.03, deck + 1.22), (cx1 + 0.05, deck + 1.24), (cx1 - 0.16, deck + 1.71)], cz0 + 0.06, cz1 - 0.06, 'z')  # roof window: one looks up the boom
        for z, n in ((cz0 - 0.005, NZ), (cz1 + 0.005, Z)):
            h.cast(GLASS, [(cx0 + 0.15, deck + 0.75), (cx1 - 0.05, deck + 0.75), (cx1 - 0.25, deck + 1.6), (cx0 + 0.15, deck + 1.6)], z - 0.004, z + 0.004, 'z')
        e = CRANE['cab']
        h.box(SEAT, (ax + e[0] - 0.2, deck + 0.55, cz0 + 0.46), (0.45, 0.1, 0.45), 0.03)
        h.box(SEAT, (ax + e[0] - 0.45, deck + 0.9, cz0 + 0.46), (0.08, 0.6, 0.45), 0.03)
        for s in (-1, 1):  # joysticks on the arm rests, the load moment display in front
            z = cz0 + 0.46 + s * 0.3
            h.box(DASH, (ax + e[0] - 0.05, deck + 0.68, z), (0.4, 0.08, 0.1), 0.02)
            h.rod(DASH, (ax + e[0] + 0.05, deck + 0.72, z), (ax + e[0] + 0.07, deck + 0.86, z), 0.012, S(6))
            h.lathe(RED if s > 0 else DARK, (ax + e[0] + 0.07, deck + 0.86, z), Y, [(0.02, 0), (0.025, 0.03), (0.0, 0.06)], S(8))
        h.box(DASH, (cx1 - 0.15, deck + 0.82, cz0 + 0.46), (0.06, 0.2, 0.35), 0.02)
        h.box(INTER, (cx1 - 0.183, deck + 0.84, cz0 + 0.46), (0.005, 0.15, 0.3))
        for k in range(3):  # steps up to the cab door
            h.box(PLATE, (ax + 0.1 + 0.32 * k, deck + 0.02 - 0.3 * k, cz0 - 0.08), (0.3, 0.03, 0.22))
        h.gauge('crane_lmi', (cx1 - 0.19, deck + 1.02, cz0 + 0.46), NX, 0.05, 0.01)
    foot = vec((ax + CRANE['foot'][0], deck + CRANE['foot'][1], 0))
    L = CRANE['boom']
    with part(h, 'boom_base', Y, 0.5, pivot=tuple(foot)):
        boom_section(h, C, -0.35, 8.0, 0.7, 0.86, foot)
        for s in (-1, 1):
            h.rod(STEEL, tuple(foot + vec((3.4, -0.55, s * 0.24))), tuple(foot + vec((3.4, -0.55, s * 0.36))), 0.09, S(10), caps=True)  # cylinder eye
            for t in (1.5, 2.5, 3.5):
                h.box(D, tuple(foot + vec((t, 0.1, s * 0.352))), (0.6, 0.12, 0.005))
        h.box(D, tuple(foot + vec((3.4, -0.5, 0))), (0.5, 0.16, 0.5))
    with part(h, 'boom_mid', X, 0.0, pivot=tuple(foot)):
        boom_section(h, C, 0.8, 8.5, 0.58, 0.72, foot)
    with part(h, 'boom_fly', X, 0.0, pivot=tuple(foot)):
        boom_section(h, C, 1.3, L - 0.3, 0.47, 0.6, foot)
        hd = foot + vec((L, 0, 0))
        with h.at(tuple(foot)):  # boom head and its sheaves
            for s in (-1, 1):
                h.cast(C, [(L - 0.75, 0.25), (L + 0.2, 0.18), (L + 0.2, -0.5), (L - 0.35, -0.55)], s * 0.22 - 0.015, s * 0.22 + 0.015, 'z')
        for z in (-0.12, 0.0, 0.12):
            with h.at(tuple(foot)):
                h.lathe(D, (L, -CRANE['head'], z), Z, [(0.08, -0.03), (0.27, -0.03), (0.24, 0.0), (0.27, 0.03), (0.08, 0.03)], S(18))
        h.rod(STEEL, tuple(hd + vec((0, -CRANE['head'], -0.24))), tuple(hd + vec((0, -CRANE['head'], 0.24))), 0.04, S(8), caps=True)
        h.box(RED, tuple(hd + vec((0.21, -0.1, 0))), (0.01, 0.15, 0.3))
    p0 = vec((ax + CRANE['liftLow'][0], deck + CRANE['liftLow'][1], 0))
    with part(h, 'lift_barrel', X, 0.0, pivot=tuple(p0)):  # drawn along +x from its lower pin; turned by the runtime
        h.rod(D, tuple(p0), tuple(p0 + vec((2.9, 0, 0))), 0.17, S(14), caps=True)
        h.rod(STEEL, tuple(p0 + vec((0, 0, -0.22))), tuple(p0 + vec((0, 0, 0.22))), 0.08, S(8), caps=True)
        h.hose([tuple(p0 + vec((0.3, 0.17, 0.12))), tuple(p0 + vec((1.5, 0.25, 0.14))), tuple(p0 + vec((2.7, 0.17, 0.12)))], 0.02, S(6))
    p1 = foot + vec((CRANE['liftHigh'][0], CRANE['liftHigh'][1], 0))
    with part(h, 'lift_rod', X, 0.0, pivot=tuple(p1)):  # drawn along -x from its upper pin
        h.rod(CHROME, tuple(p1), tuple(p1 - vec((2.9, 0, 0))), 0.1, S(12))
        h.lathe(D, tuple(p1), X, [(0.0, -0.1), (0.13, -0.08), (0.13, 0.08), (0.0, 0.1)], S(12))
    with part(h, 'hook_block', Y, 0.0, pivot=(6.0, 2.2, 0)):  # top of the block; hangs under the boom head
        hx, hy = 6.0, 2.2
        h.cast(C, [(hx - 0.32, hy - 0.75), (hx + 0.32, hy - 0.75), (hx + 0.32, hy - 0.1), (hx + 0.12, hy), (hx - 0.12, hy), (hx - 0.32, hy - 0.1)], -0.2, 0.2, 'z', r=0.03, seg=S(2))
        for i in range(3):
            for s in (-1, 1):
                h.box(D, (hx, hy - 0.62 + 0.18 * i, s * 0.205), (0.62, 0.07, 0.005))
        h.rod(STEEL, (hx, hy - 0.75, 0), (hx, hy - 0.95, 0), 0.07, S(8))
        hk = [(hx, hy - 0.95, 0), (hx, hy - 1.1, 0)] + [(hx + 0.17 * math.sin(t), hy - 1.3 + 0.17 * math.cos(t), 0) for t in [math.radians(v) for v in range(20, 261, 40)]]
        h.tube(RED, hk, 0.05, S(8), bend=0.02)
        h.box(YEL, (hx + 0.08, hy - 1.1, 0), (0.1, 0.02, 0.03))  # safety latch
    h.anchor('eye', (ax + CRANE['cab'][0], deck + CRANE['cab'][1], CRANE['cab'][2]))
    h.anchor('door', CRANE['door'])
    h.extra['operate'] = {k: (list(v) if isinstance(v, tuple) else v) for k, v in CRANE.items() if k != 'beams'}
    h.extra['operate']['beams'] = [list(b) for b in CRANE['beams']]
    h.extra['operate']['hookTop'] = [6.0, 2.2, 0.0]
    h.extra['operate']['liftPins'] = [[float(p0[0]), float(p0[1])], [float(p1[0]), float(p1[1])]]
    h.view = {'az': 0.9, 'el': 0.25, 'dist': 18.0}
    return finish(h, out, rays)


# ================================================================ YARD AND LOADS
YARD = {'minX': -141.0, 'maxX': -116.0, 'minZ': 86.0, 'maxZ': 112.0}  # src/scene/fieldOpsLayout.js: FIELD_YARD ...
CRANE_AT = (-130.0, 99.0, 0.0)  # x, z, yaw
LOADS_AT = {'basket': (-125.0, 107.0, 0.0), 'bundle': (-133.0, 107.5, 0.0), 'tank': (-127.0, 89.3, 0.0)}
SET_DOWN = (-122.0, 106.0)  # dunnage where loads are set down
CONTAINER_AT = (-137.0, 88.5)
LIGHT_TOWER_AT = (-119.0, 110.0)


def sling_set(h, c, top, lift, hx, hz):
    x, y, z = c
    ring = (x, y + lift, z)
    h.ringbar(STEEL, ring, Z, 0.06, 0.012, S(10), 4)
    for a, b in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        p = (x + a * (hx - 0.1), y + top, z + b * (hz - 0.05))
        h.tube(ROPE, [p, (ring[0] + a * 0.03, ring[1] - 0.05, ring[2])], 0.009, S(5))
        h.eye(STEEL, p, (0, 1, 0), 0.035, 0.012)


def fo_yard(out, rays):
    h = Hero('fo_yard', 'Equipment yard: loads for the crane, dunnage, container, barriers, lighting tower', floor=0.0)
    with part(h, 'basket', Y, 0.0, pivot=(*LOADS_AT['basket'][:1], 0.0, LOADS_AT['basket'][1])):
        x, z = LOADS_AT['basket'][:2]
        for s in (-1, 1):
            h.bar(YEL, (x - 1.2, 0.08, z + s * 0.58), (x + 1.2, 0.08, z + s * 0.58), 0.08, 0.16)
            h.bar(YEL, (x - 1.2, 0.98, z + s * 0.58), (x + 1.2, 0.98, z + s * 0.58), 0.06, 0.06)
        for k in range(5):
            xx = x - 1.15 + 0.575 * k
            for s in (-1, 1):
                h.bar(YEL, (xx, 0.08, z + s * 0.58), (xx, 0.98, z + s * 0.58), 0.05, 0.05)
        h.box(PLATE, (x, 0.12, z), (2.38, 0.04, 1.14))
        h.box('Paint_Grey', (x - 0.4, 0.45, z), (0.9, 0.62, 0.7), 0.02)  # tool boxes inside
        h.box(BLUE, (x + 0.55, 0.35, z - 0.2), (0.7, 0.4, 0.5), 0.02)
        sling_set(h, (x, 0, z), 1.0, 2.6, 1.2, 0.6)
    with part(h, 'bundle', Y, 0.0, pivot=(LOADS_AT['bundle'][0], 0.0, LOADS_AT['bundle'][1])):
        x, z = LOADS_AT['bundle'][:2]
        for i in range(4):
            for j in range(3):
                zz, yy = z - 0.24 + 0.16 * i + (0.08 if j % 2 else 0) - 0.04, 0.16 + 0.15 * j
                if i == 3 and j % 2:
                    continue
                h.lathe(RED if (i + j) % 3 else GREY, (x - 3.0, yy, zz), X, [(0.05, 0), (0.073, 0), (0.073, 6.0), (0.05, 6.0)], S(10))
        for dx in (-2.2, 2.2):
            h.ringbar(DARK, (x + dx, 0.38, z), X, 0.36, 0.012, S(14), 4)
            h.box(WOOD, (x + dx, 0.05, z), (0.15, 0.1, 0.8))
        sling_set(h, (x, 0, z), 0.72, 2.4, 2.3, 0.3)
    with part(h, 'tank', Y, 0.0, pivot=(LOADS_AT['tank'][0], 0.0, LOADS_AT['tank'][1])):
        x, z = LOADS_AT['tank'][:2]
        h.box(GREY, (x, 0.08, z), (2.5, 0.16, 2.0))  # skid
        h.lathe(WHITE, (x, 0.16, z), Y, [(0.0, 0), (0.9, 0), (0.95, 0.05), (0.95, 1.85), (0.8, 2.02), (0.0, 2.06)], S(24))
        h.lathe(GREY, (x, 2.0, z), Y, [(0.0, 0), (0.25, 0), (0.25, 0.08), (0.0, 0.08)], S(12))
        for a in (0.5, 2.0, 3.6, 5.1):
            h.bar(GREY, (x + 0.92 * math.cos(a), 0.16, z + 0.92 * math.sin(a)), (x + 0.92 * math.cos(a), 0.9, z + 0.92 * math.sin(a)), 0.08, 0.08)
        h.box(RED, (x, 1.2, z + 0.955), (0.6, 0.3, 0.01))
        sling_set(h, (x, 0, z), 2.2, 3.4, 1.25, 1.0)
    with part(h, 'dunnage', Y, 0.0):
        x, z = SET_DOWN
        for k in range(3):
            h.box(WOOD, (x, 0.08, z - 1.0 + 1.0 * k), (3.0, 0.16, 0.2))
        for s in (-1, 1):
            for dz in (-1.5, 1.5):
                h.box(YEL, (x + s * 1.9, 0.02, z + dz), (0.08, 0.02, 1.2))  # painted set-down area
    with part(h, 'container', Y, 0.0):
        x, z = CONTAINER_AT
        h.box(CWHITE, (x, 1.3, z), (6.06, 2.6, 2.44), 0.02)
        for k in range(S(14)):
            h.box(CWHITE, (x - 2.9 + 0.42 * k, 1.3, z + 1.23), (0.2, 2.4, 0.02))
            h.box(CWHITE, (x - 2.9 + 0.42 * k, 1.3, z - 1.23), (0.2, 2.4, 0.02))
        h.box(DARK, (x + 3.04, 1.3, z), (0.02, 2.5, 2.3))  # doors
        for dz in (-0.6, 0.6):
            h.rod(STEEL, (x + 3.07, 0.2, z + dz), (x + 3.07, 2.4, z + dz), 0.015, S(5))
        h.box(DARK, (x, 0.05, z), (6.1, 0.1, 2.5))
    with part(h, 'barriers', Y, 0.0):
        for k in range(6):
            bi.jersey(h, -140.2, 92.0 + 2.1 * k, Z)
    with part(h, 'light_tower', Y, 0.0):
        x, z = LIGHT_TOWER_AT
        h.box(YEL, (x, 0.6, z), (2.2, 1.0, 1.3), 0.03)
        for s in (-1, 1):
            bi.wheel(h, (x, 0.3, z + s * 0.72), 0.3, 0.18, False, s)
        h.rod(GALV, (x, 1.1, z), (x, 7.0, z), 0.07, S(10))
        h.box(DARK, (x, 7.1, z), (0.2, 0.15, 1.6))
        for s in (-1.5, -0.5, 0.5, 1.5):
            lamp_box(h, LAMP, (x - 0.1, 7.4, z + s * 0.38), (0.06, 0.35, 0.32))
    h.extra['yard'] = {'bounds': YARD, 'crane': list(CRANE_AT), 'loads': {k: list(v) for k, v in LOADS_AT.items()}, 'setDown': list(SET_DOWN),
                       'container': list(CONTAINER_AT), 'lightTower': list(LIGHT_TOWER_AT)}
    h.view = {'az': 0.6, 'el': 0.4, 'dist': 30.0}
    return finish(h, out, rays)


# ================================================================ WORKOVER RIG
def lattice_mast(h, mat, x0, x1, w, d, foot, brace=1.2):
    """Box-lattice mast section along +x from foot: four legs, horizontals and diagonals on all faces."""
    fx, fy = foot
    legs = [(a, b) for a in (-1, 1) for b in (-1, 1)]
    for a, b in legs:
        h.bar(mat, (fx + x0, fy + a * d / 2, b * w / 2), (fx + x1, fy + a * d / 2, b * w / 2), 0.1, 0.1)
    n = max(2, int((x1 - x0) / brace))
    for i in range(n + 1):
        x = fx + x0 + (x1 - x0) * i / n
        for a in (-1, 1):
            h.bar(mat, (x, fy + a * d / 2, -w / 2), (x, fy + a * d / 2, w / 2), 0.05, 0.05)
        for b in (-1, 1):
            h.bar(mat, (x, fy - d / 2, b * w / 2), (x, fy + d / 2, b * w / 2), 0.05, 0.05)
        if i < n:
            xn = fx + x0 + (x1 - x0) * (i + 1) / n
            for b in (-1, 1):
                h.bar(mat, (x, fy - d / 2, b * w / 2), (xn, fy + d / 2, b * w / 2), 0.04, 0.04)
            h.bar(mat, (x, fy + d / 2, -w / 2), (xn, fy + d / 2, w / 2), 0.04, 0.04)


def fo_workover(out, rays):
    h = Hero('fo_workover', 'Mobile workover rig: carrier, drawworks, telescopic mast, traveling block', floor=0.0)
    C, D = RED, DARK
    G = WORKOVER
    px, py = G['pivot']
    with part(h, 'carrier', NY, 0.4):
        bi.rails(h, 0.0, 12.2, 0.95, 0.52, D)
        h.box(PLATE, (5.2, 1.3, 0), (10.4, 0.06, 2.5))
        for x in (3.4, 4.8, 10.9):
            bi.axle(h, x, 0.58, 1.04, r=0.58, w=0.42, dual=x < 6)
        bi.cab(h, 11.05, 12.8, 1.0, 1.95, 1.25, C)
        # power unit behind the cab: engine hood, radiator, exhaust
        h.box(C, (9.9, 1.85, 0), (1.9, 1.05, 2.2), 0.04)
        for k in range(8):
            h.box(D, (9.2 + 0.18 * k, 1.85, 1.105), (0.1, 0.75, 0.01))
        h.tube(STEEL, [(9.4, 2.45, -0.8), (9.4, 3.3, -0.8), (9.25, 3.45, -0.8)], 0.07, S(8), bend=0.1)
        # headache rack: the mast rests on it when lowered
        for s in (-1, 1):
            h.bar(D, (10.6, 1.3, s * 0.9), (10.6, py - 0.55, s * 0.9), 0.14, 0.14)
        h.bar(D, (10.6, py - 0.55, -0.95), (10.6, py - 0.55, 0.95), 0.16, 0.16)
        h.box(RUB, (10.6, py - 0.45, 0), (0.25, 0.05, 1.2))
        # drawworks: drum frame, brake bands, chain guard
        for s in (-1, 1):
            h.box(C, (6.4, 1.6, s * 0.95), (1.6, 0.6, 0.1), 0.02)
        h.box(C, (7.6, 1.55, 0.2), (0.5, 0.5, 1.3), 0.03)  # transmission
        for s in (-1, 1):
            h.ringbar(STEEL, (6.4, 1.58, s * 0.78), Z, 0.52, 0.025, S(20), 4)
        h.box(GREY, (5.4, 1.5, 0), (0.4, 0.35, 1.9), 0.02)
        # mast foot: pin supports at the rear; raising cylinder anchors
        for s in (-1, 1):
            h.cast(C, [(px - 0.5, 1.3), (px + 0.5, 1.3), (px + 0.15, py + 0.15), (px - 0.25, py + 0.15)], s * 0.72 - 0.05, s * 0.72 + 0.05, 'z')
            rl = G['ramLow']
            h.box(C, (rl[0], 1.45, s * rl[2]), (0.5, 0.3, 0.2), 0.02)  # raising cylinder anchors
            h.rod(STEEL, (rl[0], rl[1], s * (rl[2] - 0.14)), (rl[0], rl[1], s * (rl[2] + 0.14)), 0.06, S(8), caps=True)
        h.rod(STEEL, (px, py, -0.82), (px, py, 0.82), 0.09, S(12), caps=True)
        # operator's station: platform at floor height at the rear left, with rail, console and steps
        sx, sz = 0.55, -1.95
        h.box(GRATE, (sx, G['floor'] - 0.03, sz), (1.6, 0.06, 1.0))
        for dx in (-0.7, 0.7):
            for dz in (-0.42, 0.42):
                h.bar(D, (sx + dx, 0.0, sz + dz), (sx + dx, G['floor'] - 0.06, sz + dz), 0.08, 0.08)
        bi.handrail(h, [(sx + 0.8, G['floor'], sz - 0.5), (sx - 0.8, G['floor'], sz - 0.5)], 1.05, YEL, 0.8)
        bi.handrail(h, [(sx + 0.8, G['floor'], sz + 0.45), (sx + 0.8, G['floor'], sz - 0.5)], 1.05, YEL, 0.8)
        for k in range(8):  # stairs down beside the carrier
            h.box(GRATE, (sx + 1.15 + 0.27 * k, G['floor'] - 0.33 * (k + 1), sz - 0.05), (0.27, 0.04, 0.8))
        with h.at((sx - 0.5, G['floor'], sz), (0, 0, 1), Y):  # the console faces +x (the operator stands towards the front)
            h.box(GREY, (0, 0.5, 0), (0.9, 1.0, 0.4), 0.02)
            h.cast(D, [(-0.2, 1.0), (0.2, 1.0), (0.05, 1.3), (-0.2, 1.3)], -0.45, 0.45, 'x')
            for k in range(4):
                xx = -0.33 + 0.22 * k
                h.rod(CHROME, (xx, 1.0, 0.15), (xx, 1.22, 0.22), 0.012, S(6))
                h.lathe(RED if k == 0 else D, (xx, 1.22, 0.22), Y, [(0.025, 0), (0.028, 0.03), (0.0, 0.055)], S(8))
        h.gauge('wo_weight', (sx - 0.38, G['floor'] + 1.2, sz), vec((1, 0.5, 0)), 0.11, 0.02)
        h.gauge('wo_pressure', (sx - 0.38, G['floor'] + 1.2, sz + 0.28), vec((1, 0.5, 0)), 0.06, 0.02)
        h.box(RED, (sx - 0.45, G['floor'] + 1.15, sz - 0.33), (0.06, 0.1, 0.1))  # emergency stop
        # rear jack housings
        for s in (-1, 1):
            h.box(C, (0.35, 0.95, s * 1.2), (0.5, 0.42, 0.4), 0.02)
            h.rod(C, (0.35, 0.6, s * 1.45), (0.35, 1.3, s * 1.45), 0.13, S(12), caps=True)
    for name, s in (('jack_rl', -1), ('jack_rr', 1)):
        with part(h, name, Y, 0.0, pivot=(0.35, 0.42, s * 1.45)):
            h.rod(CHROME, (0.35, 0.42, s * 1.45), (0.35, 1.2, s * 1.45), 0.08, S(10))
            h.lathe(D, (0.35, 0.42, s * 1.45), NY, [(0.08, 0), (0.28, 0.03), (0.3, 0.08), (0.0, 0.08)], S(14))
    with part(h, 'drum', Z, 0.0, pivot=(6.4, 1.58, 0)):
        h.lathe(STEEL, (6.4, 1.58, 0), Z, [(0.28, -0.72), (0.28, 0.72)], S(22))
        for s in (-1, 1):
            h.disc(C, (6.4, 1.58, s * 0.74), Z, 0.5, -0.03, 0.03, S(22))
        for k in range(6):  # the wraps of hoisting line on the drum
            h.ringbar(ROPE, (6.4, 1.58, -0.6 + 0.24 * k), Z, 0.3, 0.018, S(18), 4)
    # mast: lower section lying forward from the pin; the upper section nested in it
    with part(h, 'mast', Y, 0.0, pivot=(px, py, 0)):
        lattice_mast(h, C, 0.0, G['lower'], 1.1, 0.9, (px, py))
        rh = G['ramHigh']
        for s in (-1, 1):
            h.box(D, (px + 0.3, py, s * 0.55), (0.6, 0.9, 0.06))  # foot plates round the pin
            h.box(C, (px + rh[0], py + rh[1] + 0.1, s * 0.78), (0.35, 0.3, 0.5), 0.02)  # lugs of the raising cylinders
            h.rod(STEEL, (px + rh[0], py + rh[1], s * 0.85), (px + rh[0], py + rh[1], s * 1.15), 0.06, S(8), caps=True)
        h.box(GRATE, (px + 6.0, py + 0.48, 0), (0.5, 0.04, 0.8))  # racking board, folded
        for k in range(int(G['lower'] / 0.4)):  # ladder on the back face
            h.rod(GALV, (px + 0.3 + 0.4 * k, py - 0.48, -0.25), (px + 0.3 + 0.4 * k, py - 0.48, 0.25), 0.012, S(5))
    with part(h, 'mast_upper', X, G['upper'], pivot=(px, py, 0)):
        lattice_mast(h, 'Paint_Grey', 1.8, G['lower'] + 0.2, 0.86, 0.7, (px, py))
        top = px + G['lower'] + 0.2
        h.box(C, (top + 0.2, py + 0.1, 0), (0.4, 1.0, 1.1), 0.02)  # crown
        for z in (-0.3, -0.1, 0.1, 0.3):
            h.lathe(D, (top + 0.15, py + G['hang'], z), Z, [(0.06, -0.035), (0.32, -0.035), (0.28, 0.0), (0.32, 0.035), (0.06, 0.035)], S(18))
        h.rod(STEEL, (top + 0.15, py + G['hang'], -0.42), (top + 0.15, py + G['hang'], 0.42), 0.05, S(8), caps=True)
        h.box(RED, (top + 0.42, py + 0.1, 0), (0.02, 0.3, 0.3))
        h.lathe(LAMP, (top + 0.45, py - 0.35, 0.45), X, [(0.0, 0), (0.06, 0), (0.06, 0.05), (0.0, 0.07)], S(8))  # obstruction light
    # telescopic raising cylinders: barrel from the carrier pin, rod from the mast pin, a middle stage between them;
    # all three drawn along +x from their pin (the middle one about its centre) and turned by the runtime
    rl, rh = G['ramLow'], G['ramHigh']
    for s, nm in ((-1, 'l'), (1, 'r')):
        p0 = (rl[0], rl[1], s * rl[2])
        with part(h, 'ram_barrel_' + nm, X, 0.0, pivot=p0):
            h.rod(D, p0, (p0[0] + 3.3, p0[1], p0[2]), 0.13, S(12), caps=True)
            h.hose([(p0[0] + 0.3, p0[1] + 0.13, p0[2]), (p0[0] + 1.6, p0[1] + 0.2, p0[2]), (p0[0] + 3.0, p0[1] + 0.13, p0[2])], 0.02, S(6))
        pm = (rl[0] - 1.7, rl[1] + 0.4, s * rl[2])  # placed by the runtime between the two pins
        with part(h, 'ram_mid_' + nm, X, 0.0, pivot=pm):
            h.rod(CHROME, (pm[0] - 1.0, pm[1], pm[2]), (pm[0] + 1.0, pm[1], pm[2]), 0.1, S(10), caps=True)
        p1 = (px + rh[0], py + rh[1], s * rl[2])
        with part(h, 'ram_rod_' + nm, X, 0.0, pivot=p1):
            h.rod(CHROME, p1, (p1[0] + 3.3, p1[1], p1[2]), 0.075, S(10))
    # traveling block with hook, links and elevator, stowed lying in the mast: the runtime turns it upright under the
    # crown once the mast stands. Pivot: the bottom of the elevator; the block along +x from it (upwards when it hangs).
    bx, by = px + G['stowed'], py
    with part(h, 'block', X, 0.0, pivot=(bx, by, 0)):
        def P(a, b=0.0, c=0.0):  # a: along the block, b: across (world +y when stowed), c: z
            return (bx + a, by + b, c)
        h.cast(YEL, [(bx + 2.1, by - 0.35), (bx + 2.1, by + 0.35), (bx + 2.9, by + 0.35), (bx + 3.15, by + 0.15), (bx + 3.15, by - 0.15), (bx + 2.9, by - 0.35)], -0.25, 0.25, 'z', r=0.04, seg=S(2))
        for i in range(3):
            for s in (-1, 1):
                h.box(D, P(2.25 + 0.25 * i, 0, s * 0.255), (0.08, 0.66, 0.005))
        h.rod(STEEL, P(2.1), P(1.75), 0.08, S(8))
        hk = [P(1.75), P(1.62)] + [P(1.45 + 0.16 * math.cos(t), 0.16 * math.sin(t)) for t in [math.radians(v) for v in range(20, 261, 40)]]
        h.tube(YEL, hk, 0.05, S(8), bend=0.02)
        for s in (-1, 1):  # links to the elevator
            h.tube(STEEL, [P(1.35, 0, s * 0.12), P(0.2, 0, s * 0.22)], 0.025, S(6))
        h.lathe(D, P(0), X, [(0.05, 0), (0.15, 0), (0.15, 0.2), (0.05, 0.2)], S(14))  # elevator
        for s in (-1, 1):
            h.box(D, P(0.1, 0, s * 0.2), (0.18, 0.1, 0.08))
        h.box(YEL, P(0.1, 0.16, 0), (0.12, 0.04, 0.14))
    h.anchor('eye', G['station'])
    h.anchor('door', G['door'])
    h.extra['operate'] = {k: (list(v) if isinstance(v, tuple) else v) for k, v in G.items()}
    h.extra['operate']['blockTop'] = 3.15  # from the elevator bottom to the top of the block (along +x as stowed)
    h.extra['operate']['drum'] = [6.4, 1.58, 0.3]  # centre and radius of the line on the drum
    h.extra['operate']['crownAt'] = G['crown']
    h.extra['operate']['deadline'] = [8.6, 1.35, -0.6]
    h.view = {'az': 0.8, 'el': 0.25, 'dist': 20.0}
    return finish(h, out, rays)


def _esp_head_top():
    """Top of the tubing head of well P-2, where the stack is made up once the tree is off (build_production.py)."""
    h = Hero('tmp', 'tmp')
    y = bp.casing_head(h, 0.05, NZ)
    return round(float(bp.tubing_head(h, y, 0.32, [(X, 'penetrator')])), 3)


HEAD_TOP = _esp_head_top()


def ram_body(h, y, hgt):
    h.box(GREY, (0, y + hgt / 2, 0), (0.6, hgt, 0.6), 0.02)
    for s in (-1, 1):
        h.lathe(GREY, (0, y + hgt / 2, s * 0.3), (0, 0, s), [(0.2, 0), (0.22, 0.02), (0.22, 0.38), (0.15, 0.42), (0.0, 0.42)], S(16))
        h.rod(STEEL, (0, y + hgt / 2, s * 0.72), (0, y + hgt / 2, s * 0.98), 0.025, S(6))
        h.handwheel(RED, (0, y + hgt / 2, s * 0.98), (0, 0, s), 0.16, S(16), 5)
        bi.nuts(h, STEEL, (0, y + hgt / 2, s * 0.3), (0, 0, s), 0.2, 8, 0.02, 0.025)
        h.hose([(0.25, y + hgt / 2, s * 0.55), (0.45, y + hgt / 2 - 0.2, s * 0.6), (0.6, 0.3, s * 0.6)], 0.016, S(6))


def fo_wo_floor(out, rays):
    h = Hero('fo_wo_floor', 'Workover floor over the well: well control stack, floor, slips, tong, catwalk and racks', floor=0.0)
    G = WORKOVER
    fl = G['floor']
    with part(h, 'stack', Y, 0.6):  # adapter spool, double ram preventer, annular preventer, bell nipple
        y = HEAD_TOP
        h.joint(STEEL, (0, y, 0), Y, 0.12, 0.26, 0.04, 12 if bp.SMALL else 8)
        h.lathe(GREY, (0, y, 0), Y, [(0.14, 0.0), (0.14, 0.3)], S(18))
        y += 0.3
        h.joint(GREY, (0, y, 0), Y, 0.14, 0.3, 0.045, 12 if bp.SMALL else 8)
        ram_body(h, y, 0.42)
        ram_body(h, y + 0.44, 0.42)
        y += 0.88
        h.joint(GREY, (0, y, 0), Y, 0.14, 0.3, 0.045, 12 if bp.SMALL else 8)
        top = fl - 0.1
        h.lathe(GREY, (0, y, 0), Y, [(0.3, 0.0), (0.42, 0.06), (0.44, 0.2), (0.42, (top - y) * 0.7), (0.3, top - y - 0.05), (0.14, top - y)], S(22))  # annular
        h.hose([(0.4, y + 0.15, 0.2), (0.7, 0.4, 0.4), (1.2, 0.08, 0.6)], 0.02, S(6))
    with part(h, 'floor', Y, 1.0):
        h.box(GRATE, (0, fl - 0.03, -1.0), (3.2, 0.06, 1.2))
        h.box(GRATE, (0, fl - 0.03, 1.0), (3.2, 0.06, 1.2))
        h.box(GRATE, (-1.0, fl - 0.03, 0), (1.2, 0.06, 0.8))
        h.box(GRATE, (1.0, fl - 0.03, 0), (1.2, 0.06, 0.8))
        for x in (-1.5, 1.5):
            for z in (-1.5, 1.5):
                h.bar(DARK, (x, 0.0, z), (x, fl - 0.06, z), 0.1, 0.1)
        for x in (-1.6, 1.6):
            h.ibeam(DARK, (x, fl - 0.15, -1.6), (x, fl - 0.15, 1.6), 0.2, 0.12)
        bi.handrail(h, [(-1.6, fl, -1.6), (1.6, fl, -1.6), (1.6, fl, 1.6), (-1.6, fl, 1.6)], 1.05, YEL, 0.9)
        for k in range(8):  # stairs down on the -z side
            h.box(GRATE, (-1.2, fl - 0.33 * (k + 1), -1.75 - 0.27 * k), (0.8, 0.04, 0.27))
        h.lathe(GREY, (0, fl - 0.2, 0), Y, [(0.2, 0), (0.32, 0), (0.32, 0.2), (0.2, 0.2)], S(20))  # slip bowl
    with part(h, 'slips', Y, 0.3, pivot=(0, fl, 0)):
        for k in range(3):
            a = 2 * PI * k / 3
            with h.at((0, fl, 0), (math.cos(a), 0, math.sin(a)), Y):
                h.box(DARK, (0.13, 0.08, 0), (0.1, 0.2, 0.14))
                h.rod(STEEL, (0.18, 0.2, 0), (0.3, 0.45, 0), 0.015, S(5))
    with part(h, 'tong', Y, 0.3):  # hydraulic tubing tong on its hanger
        h.rod(GALV, (1.3, fl, 1.3), (1.3, fl + 2.4, 1.3), 0.05, S(8))
        h.rod(GALV, (1.3, fl + 2.35, 1.3), (0.7, fl + 2.35, 0.7), 0.04, S(8))
        h.tube(ROPE, [(0.7, fl + 2.35, 0.7), (0.7, fl + 1.35, 0.7)], 0.008, S(5))
        h.box(YEL, (0.7, fl + 1.0, 0.7), (0.7, 0.35, 0.5), 0.04)
        h.lathe(DARK, (0.55, fl + 1.0, 0.55), Y, [(0.12, -0.18), (0.16, -0.18), (0.16, 0.18), (0.12, 0.18)], S(14))
        h.hose([(0.9, fl + 1.0, 0.9), (1.3, fl + 0.2, 1.3)], 0.016, S(6))
    with part(h, 'catwalk', X, 1.0):  # along +x, away from the floor, with the pipe racks on both sides
        h.box(PLATE, (6.5, 0.85, 0), (9.6, 0.06, 1.0))
        for x in (2.0, 6.5, 11.0):
            for s in (-1, 1):
                h.bar(DARK, (x, 0.0, s * 0.45), (x, 0.82, s * 0.45), 0.1, 0.1)
        h.cast(PLATE, [(1.7, 0.85), (1.7, 0.9), (0.8, fl - 0.05), (0.8, fl)], -0.5, 0.5, 'z')  # ramp up to the floor
        for s in (-1, 1):
            for x in (3.0, 7.0, 11.0):
                h.ibeam(DARK, (x, 0.75, s * 0.7), (x, 0.75, s * 2.6), 0.16, 0.1)
                h.bar(DARK, (x, 0.0, s * 2.5), (x, 0.67, s * 2.5), 0.1, 0.1)
                h.bar(DARK, (x, 0.0, s * 0.8), (x, 0.67, s * 0.8), 0.1, 0.1)
    h.extra['operate'] = {'floor': fl, 'headTop': HEAD_TOP, 'rack': [[3.0, 0.84, 1.0], [11.0, 0.84, 2.5]], 'stub': 0.6}
    h.view = {'az': 0.6, 'el': 0.3, 'dist': 12.0}
    return finish(h, out, rays)


MODELS = {'fo_pickup': fo_pickup, 'fo_crane': fo_crane, 'fo_yard': fo_yard, 'fo_workover': fo_workover, 'fo_wo_floor': fo_wo_floor}
bi.equip_info.PLACES.update({name: [(None, [])] for name in MODELS})  # placed by src/scene/fieldOps.js

if __name__ == '__main__':
    for qname in WANT_Q:
        q, small, rays, out = QUALITIES[qname]
        bp.Q, bp.SMALL = q, small
        print(f'--- {qname} -> {out}   ESP head top {HEAD_TOP}')
        for name, build in MODELS.items():
            if not ONLY or name in ONLY:
                build(out, rays)
