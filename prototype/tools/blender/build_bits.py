"""Two drill bits for the bit view (ROADMAP 1f.5): fixed cutters (PDC) and three roller cones.

  python -I tools/blender/build_bits.py public/assets3d/geology

Drawn ten times life size: 1 unit = 0.1 m, axis along y, lowest point of the cutters at y = 0, hole
radius R. A bit turns clockwise seen from above (negative rotation about y), so at a blade that
points to +x the cutters face +z. ILLUSTRATIVE (Class C): generic bits with the right working
principle, no manufacturer's design, no real size, number of cutters or angle.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import bpy  # noqa: E402,F401  (must precede mathutils)
import build_rig  # noqa: E402
from hero_mesh import Hero, PI, X, Y, unit, vec  # noqa: E402

BODY, STEEL, DARK, CARBIDE, DIAMOND, FACE = 'Bit_Body', 'Bit_Steel', 'Bit_Dark', 'Carbide', 'Diamond', 'Bit_Face'
build_rig.MATS.update({
    BODY: (0x5A5E63, 0.75, 0.52), STEEL: (0x8B9096, 0.9, 0.34), DARK: (0x23262A, 0.5, 0.6),
    CARBIDE: (0xA7A49C, 0.85, 0.32), DIAMOND: (0x0D0E11, 0.35, 0.12), FACE: (0x6C5A3C, 0.55, 0.6),
})
R = 1.55


def turned(deg):
    a = math.radians(deg)
    return (math.cos(a), 0, -math.sin(a))


def shank(h, y0, top=5.2):
    """Pin end with breaker slots and the drill collar above it."""
    h.lathe(STEEL, (0, 0, 0), Y, [(1.02, y0), (1.02, y0 + 0.12), (0.93, y0 + 0.22), (0.93, y0 + 0.62), (1.0, y0 + 0.70), (1.0, y0 + 0.86), (0.7, y0 + 0.88)], 40)
    for s in (0, 180):
        with h.at((0, y0 + 0.42, 0), turned(s), Y):
            h.box(DARK, (0.90, 0, 0), (0.10, 0.34, 0.72), 0.02)
    h.lathe(DARK, (0, 0, 0), Y, [(0.72, y0 + 0.84), (0.72, y0 + 0.96)], 32)
    h.lathe(BODY, (0, 0, 0), Y, [(0.72, y0 + 0.94), (1.0, y0 + 0.96), (1.06, y0 + 1.04), (1.06, top)], 40, caps='start')
    # hard-metal bands on the collar
    for k in range(3):
        y = y0 + 1.5 + 0.34 * k
        if y + 0.14 < top:
            h.lathe(STEEL, (0, 0, 0), Y, [(1.055, y), (1.085, y + 0.03), (1.085, y + 0.12), (1.055, y + 0.15)], 40, caps=False)


# ---------------------------------------------------------------------------------- fixed cutters
def profile(n=60):
    """Points (r, y) of the cutting profile with outward normals: cone, nose, shoulder, gauge."""
    P = []
    for k in range(n + 1):
        t = k / n
        if t < 0.30:
            q = t / 0.30
            P.append((0.82 * q, 0.30 * (1 - q) ** 1.35))
        elif t < 0.74:
            a = (t - 0.30) / 0.44 * PI / 2
            P.append((0.82 + 0.66 * math.sin(a), 0.80 * (1 - math.cos(a))))
        else:
            P.append((1.48, 0.80 + (t - 0.74) / 0.26 * 1.15))
    P = np.array(P)
    d = np.gradient(P, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    return P, np.stack([d[:, 1], -d[:, 0]], 1), s


def pdc(out):
    h = Hero('bit_pdc', 'Bit with fixed PDC cutters', ao=1.3)
    P, N, S = profile()

    def on_curve(s):
        return np.array([np.interp(s, S, P[:, k]) for k in (0, 1)]), unit([np.interp(s, S, N[:, k]) for k in (0, 1)])
    with h.on(tag='body'):
        core = [(0.02, 0.62), (0.45, 0.56), (0.80, 0.52), (1.02, 0.78), (1.10, 1.2), (1.10, 2.0), (1.02, 2.35), (1.02, 2.45)]
        h.lathe(BODY, (0, 0, 0), Y, core, 48)
        shank(h, 2.42)
    s_gauge = float(np.interp(0.80, P[40:, 1], S[40:]))
    for b in range(6):
        first = b % 2 == 0
        s0 = 0.10 if first and b == 0 else 0.24 if first else 0.62
        a0 = 60 * b
        steps = np.linspace(s0, S[-1], 30)
        rings = []
        for s in steps:
            p, n = on_curve(s)
            twist = max(0.0, s - s_gauge) * 9.0           # the gauge trails a little: spiral blade
            a = math.radians(a0 + twist)
            back = min(1.0, 0.45 + (s - s0) * 1.2)
            w0, w1 = 0.035 * back, -0.40 * back           # front and back edge along the direction of travel
            ex, ez = np.array([math.cos(a), 0, -math.sin(a)]), np.array([math.sin(a), 0, math.cos(a)])
            depth = 0.52 if p[1] > 0.75 else 0.62
            q = lambda z, d: ex * (p[0] - n[0] * d) + np.array([0, p[1] - n[1] * d, 0]) + ez * z  # noqa: E731
            rings.append([q(w0, depth), q(w0, 0.07), q(w0 - 0.03, 0.045), q(w1 + 0.06, 0.06), q(w1, 0.12), q(w1 - 0.03, depth)])
        with h.on(tag='blades'):
            h.skin(BODY, rings, smooth=40)
        # cutters: a carbide stud in a pocket with a black diamond face; tilted back a little
        s = s0 + 0.05
        while s < s_gauge + 0.10:
            p, n = on_curve(s)
            a = math.radians(a0)
            ex, ez = vec([math.cos(a), 0, -math.sin(a)]), vec([math.sin(a), 0, math.cos(a)])
            nn = ex * n[0] + vec(Y) * n[1]
            c = ex * p[0] + vec(Y) * p[1] - nn * 0.086
            f = unit(ez * math.cos(0.30) - nn * -math.sin(0.30))
            r = 0.092
            with h.on(tag='cutters'):
                h.disc(CARBIDE, c + ez * 0.03, f, r, -0.22, 0.035, 14, 0.0)
                h.disc(DIAMOND, c + ez * 0.03, f, r + 0.001, 0.035, 0.07, 18, 0.009)
            s += 0.205
        with h.on(tag='gauge'):
            for k in range(7):                             # wear studs flush in the gauge pad
                p, n = on_curve(s_gauge + 0.20 + 0.135 * k)
                a = math.radians(a0 + (0.20 + 0.135 * k) * 9.0 - 6.5)
                e = vec([math.cos(a), 0, -math.sin(a)])
                h.disc(CARBIDE, e * 1.415 + vec(Y) * p[1], e, 0.05, 0, 0.035, 10, 0.008)
    with h.on(tag='nozzles'):
        for b in range(6):
            a, r = 60 * b + 32, 0.62 if b % 2 else 0.86
            e = vec(turned(a))
            c, d = e * r + vec(Y) * (0.60 if b % 2 else 0.66), unit(e * 0.30 - vec(Y))
            h.lathe(STEEL, c - d * 0.02, d, [(0.15, -0.1), (0.15, 0.06), (0.125, 0.085), (0.085, 0.085), (0.07, 0.02), (0.07, -0.02)], 18, caps=False)
            h.disc(DIAMOND, c, d, 0.072, -0.03, 0.0, 14)
            h.anchor(f'nozzle{b}', c + d * 0.09)
    h.view = {'az': 0.4, 'el': -0.3, 'dist': 8, 'target': [0, 0.9, 0]}
    h.anchor('cutters', (1.1, 0.35, 0.6))
    h.anchor('gauge', (1.5, 1.5, 0))
    return h.finish(out, rays=48, refine=0.5)


# ---------------------------------------------------------------------------------- roller cones
BETA = math.radians(33.0)
APEX = (0.075, 0.20)


def cone_bit(out):
    h = Hero('bit_cone', 'Bit with three roller cones', ao=1.3)
    u = vec([math.cos(BETA), math.sin(BETA), 0])            # cone axis, from the middle of the hole outwards
    L = 1.20
    big = L * math.tan(BETA)
    with h.on(tag='body'):
        h.lathe(BODY, (0, 0, 0), Y, [(0.05, 1.60), (0.55, 1.56), (0.95, 1.66), (1.16, 2.0), (1.16, 2.7), (1.02, 3.0), (1.02, 3.05)], 48)
        shank(h, 3.02, 5.8)
    for k in range(3):
        with h.at((0, 0, 0), turned(120 * k), Y):
            with h.on(tag='legs'):
                rings = []
                for y, ro, ri, half in ((3.0, 1.10, 0.6, 30), (2.6, 1.30, 0.6, 33), (2.2, 1.46, 0.7, 34), (1.75, 1.50, 0.95, 34), (1.40, 1.50, 1.16, 33), (1.12, 1.49, 1.27, 30), (0.88, 1.475, 1.32, 24), (0.70, 1.45, 1.35, 15), (0.62, 1.43, 1.37, 7)):
                    seg = 9
                    outer = [math.radians(-half + 2 * half * i / seg) for i in range(seg + 1)]
                    ring = [(ro * math.cos(a), y, ro * math.sin(a)) for a in outer]
                    ring += [(ri * math.cos(a), y, ri * math.sin(a)) for a in outer[::-1]]
                    rings.append(ring)
                h.skin(BODY, rings, smooth=42)
                # journal pin and seal land behind the cone
                b = vec([APEX[0], APEX[1], 0]) + u * (L + 0.02)
                h.lathe(STEEL, b, u, [(0.46, -0.10), (0.46, 0.10), (0.52, 0.26)], 28)
                for i in range(5):                        # hard-metal studs on the shirttail
                    a = math.radians(-20 + 10 * i)
                    e = vec([math.cos(a), 0, math.sin(a)])
                    h.disc(CARBIDE, e * 1.49 + vec(Y) * (1.28 + 0.10 * abs(i - 2)), e, 0.055, -0.03, 0.03, 10, 0.012)
                h.disc(STEEL, vec([1.43, 2.12, 0]), (0.94, 0.34, 0), 0.17, 0, 0.09, 20, 0.02)      # grease reservoir cap
                h.disc(DARK, vec([1.43, 2.12, 0]), (0.94, 0.34, 0), 0.085, 0.085, 0.10, 6)
            with h.move(f'cone{k}', 'spin', vec([APEX[0], APEX[1], 0]) + u * L, u):
                o = vec([APEX[0], APEX[1], 0])
                t = math.tan(BETA)
                body = [(0.02, 0.10), (0.13, 0.11), (0.17, 0.17)]
                rows = [(0.30, 5), (0.56, 8), (0.82, 12), (1.05, 16)]    # distance from the tip, number of inserts
                for i, (s, n) in enumerate(rows):
                    body += [(t * (s - 0.10) - 0.02, s - 0.10), (t * (s - 0.07) + 0.015, s - 0.07), (t * (s + 0.07) + 0.015, s + 0.07), (t * (s + 0.10) - 0.045, s + 0.10)]
                body += [(big - 0.03, L - 0.03), (big - 0.10, L + 0.05), (0.50, L + 0.06)]
                with h.on(tag='cones'):
                    h.lathe(STEEL, o, u, body, 40, smooth=35)
                x = unit(np.cross(u, (0, 0, 1)))
                z = np.cross(u, x)
                nrm = lambda a: unit((x * math.cos(a) + z * math.sin(a)) * math.cos(BETA) - u * math.sin(BETA))  # noqa: E731

                def insert(c, d, tang, r, length):
                    """Blunt chisel: a round stud that narrows to a rounded edge across the direction of rolling."""
                    side = np.cross(d, tang)
                    ringsi = []
                    for q, w, v in ((-0.05, 1, 1), (0.42, 1, 1), (0.66, 0.97, 0.80), (0.86, 0.80, 0.50), (0.97, 0.58, 0.28), (1.0, 0.40, 0.14)):
                        ringsi.append([c + d * length * q + side * (math.cos(g) * r * w) + tang * (math.sin(g) * r * v) for g in np.linspace(0, 2 * PI, 11)[:-1]])
                    h.skin(CARBIDE, ringsi, smooth=60)
                with h.on(tag='inserts'):
                    for i, (s, n) in enumerate(rows):
                        for j in range(n):
                            a = 2 * PI * (j + 0.37 * i + 0.31 * k) / n
                            rad = x * math.cos(a) + z * math.sin(a)
                            c = o + u * s + rad * (t * s + 0.01)
                            insert(c, nrm(a), unit(np.cross(u, rad)), 0.070 if i else 0.06, 0.165)
                    for j in range(18):                   # gauge row, flush, keeps the hole to size
                        a = 2 * PI * (j + 0.2) / 18
                        rad = x * math.cos(a) + z * math.sin(a)
                        h.disc(CARBIDE, o + u * (L + 0.01) + rad * (big - 0.065), unit(rad + u * 0.9), 0.048, -0.02, 0.028, 9, 0.012)
                    h.lathe(CARBIDE, o + u * 0.11, -u, [(0.06, -0.02), (0.06, 0.03), (0.04, 0.07), (0.01, 0.085)], 10)
        with h.at((0, 0, 0), turned(120 * k + 60), Y):    # nozzle between two cones
            with h.on(tag='nozzles'):
                h.lathe(BODY, (1.02, 1.95, 0), (0.14, -1, 0), [(0.26, -0.5), (0.30, -0.1), (0.30, 0.36), (0.25, 0.46), (0.14, 0.46)], 24)
                h.lathe(STEEL, (1.02, 1.95, 0), (0.14, -1, 0), [(0.14, 0.43), (0.14, 0.50), (0.11, 0.52), (0.075, 0.52), (0.065, 0.44)], 18, caps=False)
                h.disc(DIAMOND, (1.02, 1.95, 0), (0.14, -1, 0), 0.07, 0.42, 0.45, 12)
                h.anchor(f'nozzle{k}', vec([1.02, 1.95, 0]) + unit((0.14, -1, 0)) * 0.54)
    h.anchor('cones', (0.9, 0.5, 0.75))
    h.anchor('inserts', (1.2, 0.1, 0.4))
    h.view = {'az': 0.4, 'el': -0.3, 'dist': 8, 'target': [0, 1.2, 0]}
    return h.finish(out, rays=48, refine=0.5)


if __name__ == '__main__':
    OUT = sys.argv[1]
    if len(sys.argv) < 3 or 'pdc' in sys.argv[2:]:
        pdc(OUT)
    if len(sys.argv) < 3 or 'cone' in sys.argv[2:]:
        cone_bit(OUT)
