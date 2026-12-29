"""Jack-up drilling rig of the offshore environment (ROADMAP 1g.3).

    python -I build_jackup.py <output_dir> [<models_dir>]
        # bpy pip wheel; ../../public/assets3d/offshore, and ../models beside it for the shared kit

Outputs (three.js metres, x towards the bow, y up, z to starboard; the well centre is the origin):
    jackup_main.glb      hull, cantilever, drill floor, derrick, quarters, rooms; vertex colours with baked shading
    offshore_kit.glb     repeated parts at the origin (leg bay, jacking case, crane, lifeboat, ...)
    jackup_details.json  placements of offshore_kit.glb
    jackup_fittings.json placements of the shared detail_kit.glb (rail posts, floodlights, ...)
    jackup_layout.json   key points for the runtime

y = 0 is the main deck and the drill floor lies 7 m higher, as on the land rig, so that the detailed
machines of equipment/*.glb and the driller's cabin fit without a second version. 'far_*' nodes are the
simple twins of those machines.

ENGINEERING STATUS: every dimension and position is ILLUSTRATIVE (Class C), chosen to look plausible for
a generic independent-leg cantilever unit. Nothing is taken from a manufacturer, a rating, a standard or a
photograph, and nothing here may be used for engineering. Original geometry; no third-party models.
"""
import json
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_DIRS = [os.path.abspath(a) for a in sys.argv[1:] if os.path.isdir(a)]  # read now: build_site replaces sys.argv
import bpy  # noqa: E402,F401
import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Quaternion, Vector  # noqa: E402
from mathutils.geometry import tessellate_polygon  # noqa: E402

import build_rig as rig  # noqa: E402
import build_site as site  # noqa: E402
import site_mesh as sm  # noqa: E402
from build_rig import beam, cyl, flight, rail, ring, rod, sphere  # noqa: E402
from site_mesh import B, SiteAsset, bake, lathe, line, loft, prism, quad, tube, write_glb  # noqa: E402

OUT = rig.OUT = site.OUT = _DIRS[0]
MODELS = _DIRS[1] if len(_DIRS) > 1 else os.path.join(OUT, '..', 'models')
PI = math.pi
SEA, SEABED = -20.0, -70.0
FLOOR = rig.FLOOR_Y  # 7.0
HULL_LOW = -8.0
PIPE_DECK = 4.4
BEAM_END = 30.5  # inner end of the cantilever; pulled in by 16 m it ends in front of the forward leg (1h.3b)
LEG_R = 5.8  # leg centre to chord
BAY, LEG_LOW, LEG_BAYS = 5.8, -72.4, 20
LEGS = [(22.0, -23.0, PI / 2), (22.0, 23.0, -PI / 2), (54.0, 0.0, 0.0)]  # x, z, yaw of the first chord
OUTLINE = [(10, -28), (14, -32), (44, -32), (78, -15), (80, -12), (80, 12), (78, 15), (44, 32), (14, 32), (10, 28)]
HATCH = (34.0, 39.4, -12.7, -11.1)
ROOM = (13.0, 46.0, -14.0, 14.0, -7.0, -0.7)  # pump and pit room in the hull
PUMP_Z = (-5.2, 0.0, 5.2)
PUMP_AT = 39.5

# materials with a picture: painted plate, tread plate, grating
sm.MATERIALS.update({'Paint_VC': ((1, 1, 1), 0.2, 0.55), 'Floor_Plate': ((1, 1, 1), 0.7, 0.5), 'Grating': ((1, 1, 1), 0.7, 0.55),
                     'Glass_Clear': ((0.35, 0.45, 0.53), 0.0, 0.05)})
sm.SURFACES.update({'Paint_VC': 3.2, 'Floor_Plate': 1.5, 'Grating': 1.0})
for name, h in {'hull': 0x24435C, 'boot': 0x7A2E24, 'deck': 0x5E7A6C, 'leg': 0xB4B9BA, 'mast': 0xC2C6C6, 'boat': 0xD9541A, 'helideck': 0x3F5F55, 'pump': 0x3E6C99, 'mudw': 0x5A4A38}.items():
    sm.PAL[name], sm.PAL_LIN[name] = h, sm.lin(h)

# material names of build_rig.py -> colour of this asset; '*' = with the picture of painted plate
RIG = {'Paint_Yellow': 'yellow*', 'Paint_Blue': 'blue*', 'Paint_Red': 'red*', 'Paint_White': 'white', 'Paint_Grey': 'grey*', 'Paint_Green': 'olive*',
       'Paint_Steel': 'dgrey*', 'Paint_Dark': 'dark*', 'Steel_Bare': 'steel', 'Chrome': 'silver', 'Rubber': 'rubber', 'Concrete': 'concrete',
       'Glass': 'Site_Window', 'Interior': 'lgrey', 'Wire': 'dark', 'Wood': 'wood', 'Line_Suction': 'dgrey', 'Line_Discharge': 'dred', 'Line_Return': 'dgrey'}


# The positioning exercise (1h.3b) moves the real rig: h hull, c cantilever, f drill floor and derrick, b deck of the
# preventers, l what is only joined on in working position (stairs, hoses, lines). One letter for every placed part.
RIDES = {'cantilever': 'c', 'floor': 'f', 'derrick': 'f', 'far_bopdeck': 'b', 'far_links': 'l'}
_now = ['h']


class Riders(list):
    def __init__(self):
        super().__init__()
        self.codes = ''

    def append(self, v):
        super().append(v)
        self.codes += _now[0]


class Places(dict):
    def setdefault(self, k, _=None):
        return dict.setdefault(self, k, Riders())


rig.DETAILS = Places()


class Asset(SiteAsset):
    @property
    def node(self):
        return self._node

    @node.setter
    def node(self, name):
        self._node = name
        _now[0] = RIDES.get(name, 'h')

    def bm(self, node, mat):
        mat = RIG.get(mat, mat)
        skin = mat.endswith('*')
        out = super().bm(node, mat.rstrip('*'))
        if skin:
            self.prims[-1].skin = 'Paint_VC'
        return out


_box = rig.box


def box(a, mat, c, size, yaw=0.0, node='static', bevel=0.0):
    """build_rig.box, with the bevel that is the same on every run."""
    (site.box if bevel > 0 else _box)(a, mat, c, size, yaw, node, bevel)


rig.box = box


def B2(a, mat, x0, x1, y0, y1, z0, z1, bevel=0.0, node='static'):
    box(a, mat, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), bevel=bevel, node=node)


def turn(p, yaw):
    c, s = math.cos(yaw), math.sin(yaw)
    return (c * p[0] + s * p[1], -s * p[0] + c * p[1])


def subdivide(poly, step):
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        n = max(1, round(math.dist(p, q) / step))
        out += [(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n) for i in range(n)]
    return out


def plate(a, mat, outer, holes, y, step=2.0, up=True):
    """Flat plate with openings, cut into squares so that the baked shading stays local."""
    loops = [[Vector((x, z, 0)) for x, z in p] for p in [outer] + list(holes)]
    pts = [v for lp in loops for v in lp]
    bm = a.bm('static', mat)
    vs = [bm.verts.new(B((p.x, y, p.y))) for p in pts]
    for t in tessellate_polygon(loops):
        if len(set(t)) == 3:
            bm.faces.new([vs[i] for i in t])
    xs, zs = [p[0] for p in outer], [p[1] for p in outer]
    for lo, hi, n in ((min(xs), max(xs), (1, 0, 0)), (min(zs), max(zs), (0, 0, 1))):
        for k in range(math.floor(lo / step) + 1, math.ceil(hi / step)):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=B((k * step * n[0], 0, k * step * n[2])), plane_no=B(n))
    for f in bm.faces:
        f.normal_update()
    bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces if (f.normal.z > 0) != up])


CRANE_LANDING = 8.0  # ring platform below a crane; ILLUSTRATIVE, room for a person below the turning house


def landing(a, x, z, y, r, R, n=12):
    """Ring platform around a column of radius r; its rail is open towards +x, where a ladder comes up (1h.5)."""
    pts = [(x + R * math.cos(2 * PI * (k + 0.5) / n), z + R * math.sin(2 * PI * (k + 0.5) / n)) for k in range(n)]
    plate(a, 'Grating', pts, [[(x + r * math.cos(2 * PI * k / 24), z + r * math.sin(2 * PI * k / 24)) for k in range(24)]], y, 6.0)
    for k in range(n):
        p, q = pts[k], pts[(k + 1) % n]
        beam(a, 'dgrey', (p[0], y - 0.09, p[1]), (q[0], y - 0.09, q[1]), 0.06, 0.16)
        if k != n - 1:
            rail(a, (p[0], y, p[1]), (q[0], y, q[1]))
        if k % 2 == 0:  # bracket on the column
            c, s = math.cos(2 * PI * (k + 0.5) / n), math.sin(2 * PI * (k + 0.5) / n)
            beam(a, 'dgrey', (x + r * c, y - 0.09, z + r * s), (x + (R - 0.05) * c, y - 0.09, z + (R - 0.05) * s), 0.09, 0.12)
            beam(a, 'dgrey', (x + r * c, y - 1.05, z + r * s), (x + (R - 0.15) * c, y - 0.14, z + (R - 0.15) * s), 0.08)


def leg_hole(leg, r=7.3, spread=0.27):
    x, z, yaw = leg
    out = []
    for k in range(3):
        for d in (-spread, spread):
            t = 2 * PI * k / 3 + d
            dx, dz = turn((r * math.cos(t), -r * math.sin(t)), yaw)
            out.append((x + dx, z + dz))
    return out


def rect(x0, x1, z0, z1):
    return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


def wall(a, mat, ring_pts, levels, out=True):
    """Upright skin along a closed line at the given heights."""
    pts = subdivide(ring_pts, 3.0)
    n = len(pts)
    cx, cz = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    bm = a.bm('static', mat)
    vs = [[bm.verts.new(B((x, y, z))) for x, z in pts] for y in levels]
    for lo, hi in zip(vs, vs[1:]):
        for i in range(n):
            bm.faces.new([lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]])
    for f in bm.faces:
        f.normal_update()
    c = B((cx, 0, cz))
    f = max(bm.faces, key=lambda q: (q.calc_center_median() - c).xy.length)
    if (f.normal.xy.dot((f.calc_center_median() - c).xy) > 0) != out:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])


# ================================================================== hull
def build_hull(a):
    a.node = 'hull'
    holes = [leg_hole(g) for g in LEGS]
    x0, x1, z0, z1 = HATCH
    plate(a, 'deck*', OUTLINE, holes + [rect(x0, x1, z0, z1)], 0.0)
    plate(a, 'boot*', OUTLINE, holes, HULL_LOW, 6.0, up=False)
    wall(a, 'hull*', OUTLINE, [-5.4, -2.6, 0.0])
    wall(a, 'boot*', OUTLINE, [HULL_LOW, -5.4])
    for h in holes:
        wall(a, 'lgrey*', h, [HULL_LOW, -4.0, 0.0], out=False)
        for p, q in zip(h, h[1:] + h[:1]):  # coaming around the leg opening
            beam(a, 'yellow*', (p[0], 0.12, p[1]), (q[0], 0.12, q[1]), 0.14, 0.24)
    # plate seams, frames and a fender strake give the long sides their scale
    edge = subdivide(OUTLINE, 4.0)
    for p, q in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1]):
        d = Vector((q[0] - p[0], 0, q[1] - p[1])).normalized()
        n = Vector((d.z, 0, -d.x))
        if n.dot(Vector((p[0] + q[0] - 88, 0, p[1] + q[1]))) < 0:
            n = -n
        L = math.dist(p, q)
        beam(a, 'dark', (p[0], -0.62, p[1]), (q[0], -0.62, q[1]), 0.3, 0.26)
        for y in (-2.6, -5.4):
            line(a, 'dark', (p[0], y, p[1]), (q[0], y, q[1]), 0.05, tuple(n), 0.012)
        for k in range(1, int(L // 4)):
            c = Vector((p[0], 0, p[1])) + d * (k * L / int(L // 4))
            line(a, 'dgrey', (c.x, -0.8, c.z), (c.x, HULL_LOW + 0.05, c.z), 0.045, tuple(n), 0.012)
        if L > 20:  # depth marks and a white stripe
            for y in (-1.45, -1.62):
                line(a, 'white', (p[0] + d.x * 1.2, y, p[1] + d.z * 1.2), (q[0] - d.x * 1.2, y, q[1] - d.z * 1.2), 0.09, tuple(n), 0.014)
            for s in (3.0, L - 3.0):
                c = Vector((p[0], 0, p[1])) + d * s
                for k in range(9):
                    y = -3.2 - 0.5 * k
                    line(a, 'white', (c.x - d.x * 0.22, y, c.z - d.z * 0.22), (c.x + d.x * (0.22 if k % 2 else 0.4), y, c.z + d.z * (0.22 if k % 2 else 0.4)), 0.1, tuple(n), 0.016)
    # rails along the edge; open where the boats are lowered and between the cantilever beams
    corners = OUTLINE
    for p, q in zip(corners, corners[1:] + corners[:1]):
        P = [(p[0] * 0.996 + 0.18 * (1 if p[0] < 40 else -1), p[1] * 0.99), (q[0] * 0.996 + 0.18 * (1 if q[0] < 40 else -1), q[1] * 0.99)]
        if p[0] == q[0] == 10:
            for s in (-1, 1):
                rail(a, (10.2, 0, s * 27.7), (10.2, 0, s * 11.4))
                rail(a, (10.2, 0, s * 9.0), (10.2, 0, s * 8.4))
                rail(a, (10.2, 0, s * 6.6), (10.2, 0, s * 1.3))
            rail(a, (10.2, 0, -11.4), (10.2, 0, -10.95))  # open for the stair to the wellhead platform (1h.3)
            rail(a, (10.2, 0, -9.45), (10.2, 0, -9.0))
            continue
        rail(a, (P[0][0], 0, P[0][1]), (P[1][0], 0, P[1][1]))
    # mooring bitts and vents
    for x, z in ((16, -31), (30, -31), (42, -31), (16, 31), (30, 31), (42, 31), (77, -10), (77, 10)):
        B2(a, 'black', x - 0.6, x + 0.6, 0, 0.08, z - 0.25, z + 0.25)
        for s in (-0.35, 0.35):
            cyl(a, 'black', (x + s, 0.4, z), 0.15, 0.7, seg=10)
            cyl(a, 'black', (x + s, 0.76, z), 0.19, 0.07, seg=10)
    for x, z in ((47.5, -14), (48.5, 13), (45.5, 27.5), (32, 28.5), (12.6, -20), (59, 12.5), (13, 26)):
        tube(a, 'white', [(x, 0, z), (x, 1.3, z), (x + 0.42, 1.3, z), (x + 0.42, 0.95, z)], 0.13, 8, 0.2)
    # cable trays and pipes along the deck, fire main in red
    for z in (-29.6, 29.6):
        s = 1 if z > 0 else -1
        tube(a, 'red', [(32, 0.42, z), (44, 0.42, z), (60, 0.42, z - s * 8)], 0.1, 8)
        tube(a, 'galv', [(32, 0.42, z - s * 0.4), (44, 0.42, z - s * 0.4), (60, 0.42, z - s * 8.4)], 0.07, 8)
        for x in (32.5, 36, 40, 43.5):
            site.pipe_stand(a, x, z - s * 0.2, 0.42, 0.18)
    for x, z in ((31.2, -16.2), (31.2, 16.2), (60, -18), (60, 18), (12.4, 18.5)):
        B2(a, 'red*', x - 0.45, x + 0.45, 0.35, 1.25, z - 0.2, z + 0.2, 0.02)
        for s in (-0.35, 0.35):
            beam(a, 'dgrey', (x + s, 0, z), (x + s, 0.4, z), 0.06)


def build_jackhouses(a):
    a.node = 'hull'
    for gx, gz, yaw in LEGS:
        P = []
        for k in range(3):
            t = 2 * PI * k / 3
            dx, dz = turn((LEG_R * math.cos(t), -LEG_R * math.sin(t)), yaw)
            P.append(Vector((gx + dx, 0, gz + dz)))
            rig.DETAILS.setdefault('jack_case', []).append(rig_place((gx + dx, 0, gz + dz), yaw + t))
        for i in range(3):  # upper guide frame
            p, q = P[i], P[(i + 1) % 3]
            d = (q - p).normalized()
            for y, w in ((7.3, 0.7), (4.2, 0.36)):
                beam(a, 'yellow*', tuple(p + d * 1.4 + Vector((0, y, 0))), tuple(q - d * 1.4 + Vector((0, y, 0))), w, 0.5)
            m = (p + q) / 2
            for s in (1, -1):
                beam(a, 'yellow*', tuple(m + Vector((0, 7.1, 0))), tuple(m - d * s * 3.2 + Vector((0, 4.4, 0))), 0.22)
                beam(a, 'yellow*', tuple(m + d * s * 0.15 + Vector((0, 4.1, 0))), tuple(m + d * s * 3.4 + Vector((0, 0.1, 0))), 0.22)


def wall_lamp(a, p, n):
    """Small bulkhead lamp; n = away from the wall."""
    c = [p[i] + n[i] * 0.09 for i in range(3)]
    box(a, 'dgrey', c, (0.18, 0.2, 0.18) if n[1] == 0 else (0.3, 0.12, 0.3))
    c = [p[i] + n[i] * 0.2 + (0, -0.03, 0)[i] for i in range(3)]
    box(a, 'Lamp', c, (0.08, 0.14, 0.14) if n[0] else (0.14, 0.08, 0.14) if n[1] else (0.14, 0.14, 0.08))
    LAYOUT['wallLamps'].append([round(p[i] + n[i] * 0.45, 3) for i in range(3)])


def rig_place(pos, yaw=0.0, lift=0.0, s=1.0):
    q = Quaternion((0, 1, 0), yaw) @ Quaternion((0, 0, 1), lift)
    return [round(v, 4) for v in (*pos, q.x, q.y, q.z, q.w, s)]


def put(kit, x, y, z, yaw=0.0, lift=0.0, s=1.0):
    rig.DETAILS.setdefault(kit, []).append(rig_place((x, y, z), yaw, lift, s))


# ================================================================== rooms in the hull
def build_rooms(a):
    a.node = 'rooms'
    x0, x1, z0, z1, y0, y1 = ROOM
    hx0, hx1, hz0, hz1 = HATCH
    plate(a, 'dgrey*', rect(x0, x1, z0, z1), [], y0, 2.0)
    plate(a, 'white', rect(x0, x1, z0, z1), [rect(hx0, hx1, hz0, hz1)], y1, 3.0, up=False)
    wall(a, 'cream', rect(x0, x1, z0, z1), [y0 + 1.2, (y0 + y1) / 2, y1], out=False)
    wall(a, 'olive*', rect(x0, x1, z0, z1), [y0, y0 + 1.2], out=False)
    wall(a, 'yellow*', rect(hx0, hx1, hz0, hz1), [y1, 0.0], out=False)
    for x in np.arange(x0 + 2.5, x1, 3.0):  # deck beams
        if hx0 - 0.3 < x < hx1 + 0.3:
            B2(a, 'white', x - 0.09, x + 0.09, y1 - 0.42, y1, hz1 + 0.1, z1)
        else:
            B2(a, 'white', x - 0.09, x + 0.09, y1 - 0.42, y1, z0, z1)
    for z in (-13.75, 13.75):
        for x in np.arange(x0 + 2.5, x1, 3.0):
            B2(a, 'cream', x - 0.12, x + 0.12, y0, y1, z - 0.2, z + 0.2)
    for x in (17, 23, 29, 35, 41, 45):
        for z in (-7.8, 2.6, 9.5):
            B2(a, 'lgrey', x - 0.75, x + 0.75, y1 - 0.62, y1 - 0.5, z - 0.12, z + 0.12)
            B2(a, 'Lamp', x - 0.7, x + 0.7, y1 - 0.64, y1 - 0.62, z - 0.09, z + 0.09)
            LAYOUT['roomLamps'].append([x, y1 - 0.7, z])
    flight(a, (hx1 + 2.3, y0, (hz0 + hz1) / 2), (hx0, 0.0, (hz0 + hz1) / 2), 1.1)
    rail(a, (hx0 + 0.3, 0, hz0 - 0.12), (hx1 + 0.12, 0, hz0 - 0.12))
    rail(a, (hx0 + 0.3, 0, hz1 + 0.12), (hx1 + 0.12, 0, hz1 + 0.12))
    rail(a, (hx1 + 0.12, 0, hz0 - 0.12), (hx1 + 0.12, 0, hz1 + 0.12))

    # mud pits: open tanks with a walkway on top
    ty = y0 + 3.0
    for k, zc in enumerate((-9.3, 0.0, 9.3)):
        X0, X1, Z0, Z1 = 14.0, 26.0, zc - 3.5, zc + 3.5
        wall(a, 'blue*' if k != 1 else 'pump*', rect(X0, X1, Z0, Z1), [y0, y0 + 1.5, ty])
        wall(a, 'dgrey*', rect(X0 + 0.12, X1 - 0.12, Z0 + 0.12, Z1 - 0.12), [ty - 1.2, ty], out=False)
        plate(a, 'mudw', rect(X0 + 0.12, X1 - 0.12, Z0 + 0.12, Z1 - 0.12), [], ty - 0.75 - 0.12 * k, 1.5)
        plate(a, 'blue*', rect(X0, X1, Z0, Z1), [rect(X0 + 0.12, X1 - 0.12, Z0 + 0.12, Z1 - 0.12)], ty, 6.0)
        for x in np.arange(X0 + 1.5, X1, 1.5):
            for z in (Z0, Z1):
                B2(a, 'blue*', x - 0.05, x + 0.05, y0, ty - 0.05, z - 0.08, z + 0.08)
        B2(a, 'Grating', X0, X1, ty, ty + 0.05, zc - 0.65, zc + 0.65)
        for z in (zc - 0.7, zc + 0.7):
            rail(a, (X0 + 0.1, ty + 0.05, z), (X1 - 0.1, ty + 0.05, z))
        for x in (17.0, 23.0):  # agitators beside the walkway
            z = zc + 1.75
            B2(a, 'dgrey', x - 0.12, x + 0.12, ty - 0.05, ty + 0.12, Z0 + 0.05, Z1 - 0.05)
            B2(a, 'blue*', x - 0.35, x + 0.35, ty + 0.12, ty + 0.6, z - 0.35, z + 0.35, 0.04)
            cyl(a, 'blue', (x, ty + 0.95, z), 0.24, 0.75, seg=14)
            cyl(a, 'dgrey', (x, ty + 1.36, z), 0.2, 0.08, seg=14)
            cyl(a, 'steel', (x, ty - 0.6, z), 0.05, 1.2, seg=8)
        # suction outlet and valve towards the pumps
        tube(a, 'dgrey', [(X1, y0 + 0.55, zc), (28.2, y0 + 0.55, zc)], 0.16, 12)
        site.gate_valve(a, (27.2, y0 + 0.55, zc), (1, 0, 0), (0, 1, 0), 0.16)
    # platform between the pit walkways and the pump room, with its stair
    B2(a, 'Grating', 26.0, 27.3, ty, ty + 0.05, -10.4, 10.4)
    for z0_, z1_ in ((-10.4, 3.9), (5.3, 10.4)):
        rail(a, (27.25, ty + 0.05, z0_), (27.25, ty + 0.05, z1_))
    for za, zb in ((-10.4, -10.0), (-8.6, -0.7), (0.7, 8.6), (10.0, 10.4)):
        rail(a, (26.05, ty + 0.05, za), (26.05, ty + 0.05, zb))
    for z in (-10.4, 10.4):
        rail(a, (26.05, ty + 0.05, z), (27.25, ty + 0.05, z))
    flight(a, (30.9, y0, 4.6), (27.3, ty + 0.05, 4.6), 1.1)
    for z in (-10.2, -5, 0.9, 10.2):
        beam(a, 'dgrey*', (27.1, y0, z), (27.1, ty, z), 0.14)

    # suction header, pumps, discharge header and the riser to the deck
    tube(a, 'dgrey', [(28.2, y0 + 0.55, -9.3), (28.2, y0 + 0.55, 9.3)], 0.2, 12)
    for n, z in enumerate(PUMP_Z, 1):
        dx, dy, dz = PUMP_AT + 14.0, y0, z - 22.01
        a.at(dx, dz, 0.0, dy)
        a.node = 'rooms'
        with rig.far(a, f'far_pump{n}'):
            pass
        build_far_pump(a, n)
        a.at()
        a.node = 'rooms'
        tube(a, 'dgrey', [(28.2, y0 + 0.55, z), (33.0, y0 + 0.55, z), (36.0, y0 + 0.4, z)], 0.15, 10)
        tube(a, 'dred', [(37.0, y0 + 1.5, z - 1.5), (37.0, y0 + 4.6, z - 1.5)], 0.085, 10)
    a.node = 'rooms'
    tube(a, 'dred', [(37.0, y0 + 4.6, 5.5), (37.0, y0 + 4.6, -9.2), (30.6, y0 + 4.6, -9.2), (30.6, 1.2, -9.2)], 0.1, 10)
    for z in (-6.7, -1.5, 3.7):
        site.flange(a, (37.0, y0 + 3.2, z), (0, 1, 0), 0.085, bolts=0)
    for z in (-13.4,):  # switchboards along the wall
        for x in np.arange(16.0, 25.0, 1.0):
            B2(a, 'lgrey*', x - 0.48, x + 0.48, y0, y0 + 2.1, z - 0.35, z + 0.3, 0.01)
            B2(a, 'dgrey', x - 0.3, x + 0.3, y0 + 1.3, y0 + 1.7, z + 0.3, z + 0.32)
    for x, z in ((44.6, 11.5), (44.6, 9.4)):
        cyl(a, 'olive', (x, y0 + 1.2, z), 0.7, 2.2, seg=18)
        sphere(a, 'olive', (x, y0 + 2.3, z), 0.69, 14)
    put('tool_box', 45.2, y0, -9.0, PI / 2)
    for x, z in ((44.9, 6.4), (45.0, 7.1), (44.3, 6.9)):
        put('drum', x, y0, z)


def build_far_pump(a, n):
    """Simple twin of equipment/mud_pump.glb in that model's own coordinates (centre -14, 0, 22.01)."""
    N, z = f'far_pump{n}', 22.01
    B2(a, 'dark*', -17.4, -10.6, 0.05, 0.4, z - 1.2, z + 1.2, node=N)
    B2(a, 'pump*', -14.0, -10.9, 0.4, 2.0, z - 1.0, z + 1.0, 0.12, node=N)
    cyl(a, 'pump*', (-12.2, 1.95, z), 0.85, 1.9, axis='z', seg=24, node=N)
    B2(a, 'pump*', -15.4, -14.0, 0.5, 1.5, z - 0.95, z + 0.95, 0.05, node=N)
    for k in (-0.55, 0, 0.55):
        B2(a, 'dgrey*', -17.0, -15.4, 0.5, 1.7, z + k - 0.24, z + k + 0.24, 0.04, node=N)
    for s in (-0.55, 0.55):
        cyl(a, 'dgrey', (-11.7, 2.9, z + s), 0.42, 0.9, axis='x', seg=18, node=N)
    cyl(a, 'dgrey', (-16.2, 2.3, z), 0.38, 0.9, seg=18, node=N)


# ================================================================== cantilever and drill floor
def build_cantilever(a):
    a.node = 'cantilever'
    for s in (-1, 1):
        z = s * 7.5
        a.node = 'hull'
        B2(a, 'yellow*', 10.4, 50.0, 0.0, 0.38, z - 0.55, z + 0.55)  # skid rail on deck
        for x in (12.0, 25.0):  # claws that hold the beam down
            for t in (-1, 1):
                B2(a, 'yellow*', x - 1.1, x + 1.1, 0.0, 1.5, z + t * 1.1 - 0.3, z + t * 1.1 + 0.3, 0.05)
                B2(a, 'yellow*', x - 0.9, x + 0.9, 0.72, 1.2, z + t * 0.72 - 0.3, z + t * 0.72 + 0.3)
        for x in (36.0, 45.9):  # steps over the skid rail
            for t in (-1, 1):
                B2(a, 'Grating', x, x + 2.0, 0.02, 0.21, z + t * 0.78 - 0.24, z + t * 0.78 + 0.24)
            B2(a, 'Grating', x, x + 2.0, 0.36, 0.4, z - 0.52, z + 0.52)
        B2(a, 'yellow*', 50.0, 50.8, 0.0, 1.5, z - 0.6, z + 0.6, 0.04)
        a.node = 'cantilever'
        for y0, y1, w in ((0.45, 0.7, 0.75), (3.95, 4.2, 0.75)):
            B2(a, 'dgrey*', -9.0, BEAM_END, y0, y1, z - w, z + w)
        n = 20
        span = BEAM_END + 9.0
        for k in range(n):  # web in panels, stiffeners between them
            xa, xb = -9.0 + span * k / n, -9.0 + span * (k + 1) / n
            B2(a, 'dgrey*', xa, xb, 0.7, 3.95, z - 0.4, z + 0.4)
            for t in (-1, 1):
                B2(a, 'dgrey*', xa - 0.05, xa + 0.05, 0.7, 3.95, z + t * 0.4 - 0.17, z + t * 0.4 + 0.17)
        cyl(a, 'steel', (BEAM_END - 1.2, 0.62, z + 0.95), 0.16, 2.4, axis='x', seg=12)  # jack that skids it
        B2(a, 'yellow*', BEAM_END - 0.2, BEAM_END + 0.1, 0.4, 1.0, z + 0.3, z + 1.2)
    for x in np.arange(-8.0, BEAM_END, 5.3):
        B2(a, 'dgrey*', x - 0.18, x + 0.18, 3.7, 4.2, -7.1, 7.1)
    for x in (-8.2, 7.2):  # cross rails: the drill floor can be moved sideways on them, away from the shakers
        B2(a, 'yellow*', x - 0.3, x + 0.3, 4.2, 4.6, -11.7, 8.3)
        B2(a, 'yellow*', x - 0.3, x + 0.3, 4.2, 5.1, -11.9, -11.7)
    B2(a, 'dgrey*', -9.0, -8.6, 0.9, 4.2, -7.1, 7.1)
    # pipe deck with racks and catwalk
    B2(a, 'dgrey*', 9.0, BEAM_END, 4.2, 4.3, -8.4, 8.4)
    plate(a, 'Floor_Plate', rect(9.0, BEAM_END, -8.4, 8.4), [], PIPE_DECK, 1.8)
    wall(a, 'dgrey*', rect(9.0, BEAM_END, -8.4, 8.4), [4.2, PIPE_DECK])
    for s in (-1, 1):
        rail(a, (16.0, PIPE_DECK, s * 8.3), (BEAM_END - 0.1, PIPE_DECK, s * 8.3))
        rail(a, (9.1, PIPE_DECK, s * 8.3), (14.2, PIPE_DECK, s * 8.3))
        rail(a, (BEAM_END - 0.1, PIPE_DECK, s * 8.3), (BEAM_END - 0.1, PIPE_DECK, 0))
        for x in (18.0, 22.4, 26.8):
            B2(a, 'yellow*', x - 0.14, x + 0.14, PIPE_DECK, PIPE_DECK + 0.4, s * 4.6 - 2.5, s * 4.6 + 2.5)
            for z in (s * 4.6 - 2.5, s * 4.6 + 2.5):
                beam(a, 'yellow*', (x, PIPE_DECK, z), (x, PIPE_DECK + 1.5, z), 0.16)
        for x0, rows in ((17.3, 4),):
            for k in range(rows):
                cnt = 21 - k
                for i in range(cnt):
                    put('pipe_joint', x0 + (0.07 if (i + k) % 3 else 0), PIPE_DECK + 0.49 + k * 0.17, s * 4.6 + (i - (cnt - 1) / 2) * 0.205)
        a.node = 'far_links'
        flight(a, (21.5, 0.0, s * 9.2), (15.8, PIPE_DECK, s * 9.2), 1.1)
        B2(a, 'Grating', 14.2, 15.85, PIPE_DECK - 0.05, PIPE_DECK, s * 9.1 - 0.75, s * 9.1 + 0.75)
        rail(a, (14.2, PIPE_DECK, s * 9.78), (15.8, PIPE_DECK, s * 9.78))
        rail(a, (14.2, PIPE_DECK, s * 8.3), (14.2, PIPE_DECK, s * 9.78))
        a.node = 'cantilever'
    B2(a, 'yellow*', 13.4, 30.0, PIPE_DECK, PIPE_DECK + 0.52, -1.0, 1.0, 0.03)
    B2(a, 'Floor_Plate', 13.4, 30.0, PIPE_DECK + 0.52, PIPE_DECK + 0.55, -0.9, 0.9)
    beam(a, 'Floor_Plate', (7.7, FLOOR - 0.15, 0), (13.5, PIPE_DECK + 0.42, 0), 2.0, 0.3)
    for s in (-1, 1):
        beam(a, 'yellow*', (7.7, FLOOR + 0.05, s * 1.05), (13.5, PIPE_DECK + 0.6, s * 1.05), 0.1, 0.42)
    # a joint on the catwalk, hoses that follow the cantilever
    put('pipe_joint', 17.6, PIPE_DECK + 0.62, 0.3)
    a.node = 'far_links'
    for k in range(5):
        z = -9.6 - 0.24 * k
        tube(a, 'rubber', [(30.6, 0.35, z), (24.5, 0.35, z), (23.4, 1.0, z), (24.5, 1.65, z), (30.0, 1.65, z)] if k else [(30.6, 1.2, -9.2), (30.6, 1.9, -9.2), (29.0, 2.4, -8.7), (12.0, 2.4, -8.7)], 0.085, 8, 0.5)
    a.node = 'hull'
    B2(a, 'dgrey*', 22.6, 31.6, 0.02, 0.18, -10.8, -9.4)


def build_floor(a):
    a.node = 'floor'
    # substructure on the cantilever
    for s in (-1, 1):
        for x0, x1 in ((-8.6, 7.6),):
            B2(a, 'dgrey*', x0, x1, 4.6, 4.95, s * 7.5 - 0.6, s * 7.5 + 0.6)
            B2(a, 'dgrey*', x0, x1, 6.3, 6.85, s * 7.5 - 0.4, s * 7.5 + 0.4)
        for x in (-8.2, -4.2, 0.0, 4.0, 7.2):
            B2(a, 'dgrey*', x - 0.25, x + 0.25, 4.95, 6.3, s * 7.5 - 0.35, s * 7.5 + 0.35)
        for x0, x1 in ((-8.2, -4.2), (4.0, 7.2)):
            beam(a, 'dgrey*', (x0, 5.05, s * 7.5), (x1, 6.25, s * 7.5), 0.22)
            beam(a, 'dgrey*', (x1, 5.05, s * 7.5), (x0, 6.25, s * 7.5), 0.22)
    for x in (-8.2, -4.2, -1.3, 1.3, 4.0, 7.2):
        B2(a, 'dgrey*', x - 0.2, x + 0.2, 6.25, 6.85, -7.1, 7.1)
    B2(a, 'dgrey*', -8.6, 7.6, 6.7, 6.85, -8.6, 8.6)
    plate(a, 'Floor_Plate', rect(-8.6, 7.6, -8.6, 8.6), [], FLOOR, 1.2)
    wall(a, 'yellow*', rect(-8.6, 7.6, -8.6, 8.6), [6.7, FLOOR])
    box(a, 'grey*', (0, FLOOR, 0), (2.0, 0.3, 2.0), bevel=0.03)
    cyl(a, 'steel', (0, FLOOR + 0.18, 0), 0.75, 0.06, seg=32, node='rotary')
    cyl(a, 'dark', (0, FLOOR + 0.2, 0), 0.32, 0.08, seg=24, node='rotary')
    for k in range(4):
        t = PI / 2 * k
        box(a, 'dark', (0.52 * math.cos(t), FLOOR + 0.225, 0.52 * math.sin(t)), (0.16, 0.05, 0.16), yaw=-t, node='rotary')
    y = FLOOR
    rail(a, (7.45, y, -8.45), (7.45, y, -7.2))
    rail(a, (7.45, y, -5.9), (7.45, y, -1.3))
    rail(a, (7.45, y, 1.3), (7.45, y, 8.45))
    for s in (-1, 1):
        rail(a, (-8.45, y, s * 8.45), (7.45, y, s * 8.45))
    rail(a, (-8.45, y, -8.45), (-8.45, y, 8.45))
    rig.gate(a, (7.45, y, -1.3), (7.45, y, 0.0))
    rig.gate(a, (7.45, y, 1.3), (7.45, y, 0.0))
    a.node = 'cantilever'
    flight(a, (11.0, PIPE_DECK, -6.55), (7.6, FLOOR, -6.55), 1.1)
    a.node = 'floor'
    with rig.far(a, 'x'):
        pass
    a.node = 'far_drawworks'
    rig.build_drawworks(a)
    a.node = 'floor'
    rig.build_cabin(a)
    # dog house on the other side, tool racks, air winches
    B2(a, 'white', -8.2, -3.6, y, y + 2.7, -8.2, -5.6, 0.04)
    B2(a, 'dgrey*', -8.35, -3.45, y + 2.7, y + 2.8, -8.35, -5.45)
    B2(a, 'blue*', -5.4, -4.5, y + 0.05, y + 2.1, -5.6, -5.55)
    for x in (-7.4, -6.4):
        B2(a, 'Site_Window', x - 0.38, x + 0.38, y + 1.2, y + 2.0, -5.6, -5.57)
    B2(a, 'Site_Window', -3.62, -3.57, y + 1.2, y + 2.0, -7.6, -6.2)
    for x, z in ((6.4, 6.6), (6.4, -4.6)):
        B2(a, 'yellow*', x - 0.5, x + 0.5, y, y + 0.25, z - 0.7, z + 0.7)
        cyl(a, 'orange', (x, y + 0.62, z), 0.26, 0.9, axis='z', seg=16)
        for s in (-1, 1):
            cyl(a, 'yellow', (x, y + 0.62, z + s * 0.48), 0.42, 0.06, axis='z', seg=16)
    a.node = 'far_standpipe'
    tube(a, 'dred', [(-5.9, y + 0.5, -3.6), (-3.1, y + 0.5, -3.6)], 0.09, 10)
    B2(a, 'dgrey', -5.2, -3.9, y, y + 0.35, -3.9, -3.3)
    a.node = 'floor'
    put('tool_box', 5.6, y, 8.0)
    put('tool_box', 1.4, y, 8.0)
    for x, z in ((3.4, 8.0), (4.1, 8.05)):
        put('drum', x, y, z)
    # blow-out preventer on its deck below the floor, with the bridge to the hull
    a.node = 'far_bop'
    n = len(a.prims)
    rig.build_bop(a)
    a.prims[n:] = [p for p in a.prims[n:] if p.mat != 'concrete']
    a.node = 'far_bopdeck'
    B2(a, 'dgrey*', -6.0, 6.0, -0.3, -0.05, -6.2, -5.9)
    B2(a, 'dgrey*', -6.0, 6.0, -0.3, -0.05, 5.9, 6.2)
    for x in (-6.0, -2.2, 2.2, 5.9):
        B2(a, 'dgrey*', x - 0.12, x + 0.12, -0.35, -0.05, -6.2, 6.2)
    plate(a, 'Grating', rect(-6.1, 6.1, -6.2, 6.2), [[(0.8 * math.cos(2 * PI * k / 12), 0.8 * math.sin(2 * PI * k / 12)) for k in range(12)]], 0.0, 1.5)
    plate(a, 'Grating', rect(-6.1, 6.1, -6.2, 6.2), [], -0.045, 6.0, up=False)
    a.node = 'far_links'
    B2(a, 'Grating', 6.1, 10.2, -0.06, 0.0, -1.2, 1.2)
    for s in (-1, 1):
        beam(a, 'dgrey*', (6.1, -0.18, s * 1.1), (10.1, -0.18, s * 1.1), 0.16, 0.24)
        rail(a, (6.1, 0, s * 1.2), (10.2, 0, s * 1.2))
    a.node = 'far_bopdeck'
    for s in (-1, 1):
        rail(a, (6.0, 0, s * 1.2), (6.0, 0, s * 6.1))
        rail(a, (-6.0, 0, s * 6.1), (6.0, 0, s * 6.1))
        for x in (-5.8, 5.8):
            beam(a, 'steel', (x, 0, s * 6.05), (x, 3.9, s * 6.9), 0.12)
    rail(a, (-6.0, 0, -6.1), (-6.0, 0, 6.1))
    a.node = 'cantilever'
    for x in (-4.2, 4.0):
        for s in (-1, 1):
            wall_lamp(a, (x, 3.6, s * 7.08), (0, 0, -s))
    for x in (17.0, 28.4):  # lamp posts on the pipe deck
        for s in (-1, 1):
            rod(a, 'galv', (x, PIPE_DECK, s * 8.32), (x, PIPE_DECK + 3.4, s * 8.32), 0.05, 6)
            wall_lamp(a, (x, PIPE_DECK + 3.4, s * 8.3), (0, 0, -s))
    # conductor: from the blow-out preventer down to the seabed
    a.node = 'well'
    for y0, y1, r in ((SEABED - 1.5, -3.0, 0.46), (-3.0, -0.5, 0.52)):
        n = 12 if y1 < -2 else 1
        for k in range(n):
            ya, yb = y0 + (y1 - y0) * k / n, y0 + (y1 - y0) * (k + 1) / n
            cyl(a, 'leg*' if k % 2 else 'lgrey*', (0, (ya + yb) / 2, 0), r, yb - ya, seg=20, caps=False)
            cyl(a, 'dgrey', (0, yb, 0), r + 0.09, 0.34, seg=20)
    cyl(a, 'steel', (0, -0.25, 0), 0.62, 0.3, seg=20)


def build_shakers(a):
    """Shaker platform beside the cantilever; the machines stand where they stand on land."""
    a.node = 'cantilever'
    Y = 2.77
    B2(a, 'dgrey*', -5.6, 7.2, Y - 0.45, Y - 0.06, 8.4, 8.8)
    B2(a, 'dgrey*', -5.6, 7.2, Y - 0.45, Y - 0.06, 16.6, 17.0)
    for x in (-5.6, -1.6, 2.6, 6.8):
        B2(a, 'dgrey*', x, x + 0.35, Y - 0.42, Y - 0.06, 8.2, 17.0)
        beam(a, 'dgrey*', (x + 0.17, Y - 0.4, 16.2), (x + 0.17, 0.9, 8.2), 0.26)
    B2(a, 'Grating', -5.6, 7.2, Y - 0.06, Y, 8.4, 17.0)
    rail(a, (-5.5, Y, 16.9), (7.1, Y, 16.9))
    rail(a, (-5.5, Y, 8.5), (-5.5, Y, 16.9))
    rail(a, (7.1, Y, 11.0), (7.1, Y, 16.9))
    a.node = 'far_links'
    flight(a, (10.6, 0, 10.2), (7.2, Y, 10.2), 1.2)
    a.node = 'cantilever'
    for x in (-5.3, 6.9):
        for z in (8.7, 16.7):
            beam(a, 'yellow*', (x, Y, z), (x, 6.0, z), 0.16)
    B2(a, 'blue*', -5.8, 7.4, 6.0, 6.12, 8.7, 17.2)  # weather roof
    for x in np.arange(-5.4, 7.2, 1.05):
        B2(a, 'blue*', x, x + 0.35, 6.12, 6.18, 8.7, 17.2)
    for n, dx in ((1, 0.0), (2, -3.0)):
        a.node = 'far_shaker' + ('' if n == 1 else '2')
        B2(a, 'dgrey*', -0.5 + dx, 1.8 + dx, Y, Y + 1.0, 13.0, 15.6, 0.03)
        B2(a, 'grey*', -0.35 + dx, 1.65 + dx, Y + 1.0, Y + 1.5, 13.2, 15.5, 0.03)
        B2(a, 'blue*', -0.4 + dx, 1.7 + dx, Y + 0.7, Y + 1.9, 12.6, 13.2, 0.03)
    a.node = 'cantilever'
    for x in (-2.0, 3.6):
        wall_lamp(a, (x, 6.0, 12.4), (0, -1, 0))
    a.node = 'far_links'
    tube(a, 'dgrey', [(0, 5.8, 0.4), (0, 5.8, 1.6), (0.5, 4.85, 11.9), (0.5, 4.6, 12.8)], 0.17, 12)
    tube(a, 'dgrey', [(0.5, 4.86, 11.6), (-2.4, 4.8, 11.8), (-2.5, 4.6, 12.8)], 0.15, 12)
    # cuttings chute over the side, line back to the pits
    B2(a, 'dgrey*', -3.6, 1.9, Y + 0.35, Y + 0.45, 15.7, 16.3)
    tube(a, 'dgrey', [(-1.0, Y + 0.4, 16.2), (-1.0, Y - 0.6, 17.2), (-1.0, -6.0, 17.2)], 0.22, 12)
    tube(a, 'dgrey', [(1.9, Y + 0.3, 14.4), (5.0, Y + 0.25, 14.4), (5.0, Y + 0.25, 9.3), (9.0, 1.2, 9.3), (12.4, 0.6, 9.9), (12.4, -0.7, 9.9)], 0.15, 12)
    a.node = 'cantilever'
    for x, z in ((-4.7, 9.4), (-4.0, 9.4)):
        put('drum', x, Y, z)


# ================================================================== derrick
def half(y):
    t = (y - FLOOR) / 40.0
    return 6.6 + (1.45 - 6.6) * min(1.0, t * 1.0) if t <= 1 else 1.45


def build_derrick(a):
    a.node = 'derrick'
    M = 'mast'
    y0, y1 = FLOOR, FLOOR + 40.0
    for sx in (-1, 1):
        for sz in (-1, 1):
            beam(a, M, (sx * 6.6, y0, sz * 6.6), (sx * 1.45, y1, sz * 1.45), 0.44, up=(1, 0, 0))
            box(a, 'dgrey*', (sx * 6.6, y0 + 0.2, sz * 6.6), (1.1, 0.4, 1.1))
    levels = [y0, 13.0, 18.4, 23.3, 27.8, 31.9, 35.6, 38.9, 41.8, 44.5, y1]
    faces = {'aft': lambda h, y, s: (-h, y, s * h), 'fore': lambda h, y, s: (h, y, s * h), 'port': lambda h, y, s: (s * h, y, -h), 'star': lambda h, y, s: (s * h, y, h)}
    for i, (ya, yb) in enumerate(zip(levels, levels[1:])):
        ha, hb = half(ya), half(yb)
        for name, P in faces.items():
            beam(a, M, P(hb, yb, -1), P(hb, yb, 1), 0.24)
            if name == 'fore' and yb < 19:  # opening for the pipe
                for s in (-1, 1):
                    beam(a, M, P(ha, ya, s), tuple(np.add(P(hb, yb, s), (0, 0, -s * hb * 0.55))), 0.18)
                continue
            if name in ('port', 'star') and i == 0:
                mid = P(hb, yb, 0)
                for s in (-1, 1):
                    beam(a, M, P(half(ya + 2.8), ya + 2.8, s), mid, 0.2)  # free below: the door of the cabin
                continue
            mid = tuple((np.array(P(ha, ya, -1)) + np.array(P(hb, yb, 1))) / 2)
            beam(a, M, P(ha, ya, -1), P(hb, yb, 1), 0.17)
            beam(a, M, P(ha, ya, 1), P(hb, yb, -1), 0.17)
            box(a, M, mid, (0.5, 0.5, 0.12) if name in ('port', 'star') else (0.12, 0.5, 0.5))
    # wind walls around the working level and the racking board
    for lo, hi, col in ((y0 + 2.9, 12.8, 'blue*'), (32.0, 35.4, 'blue*')):
        for name in ('aft', 'port', 'star'):
            P = faces[name]
            q = [P(half(lo) + 0.16, lo, -1), P(half(lo) + 0.16, lo, 1), P(half(hi) + 0.16, hi, 1), P(half(hi) + 0.16, hi, -1)]
            out = {'aft': (-1, 0, 0), 'port': (0, 0, -1), 'star': (0, 0, 1)}[name]
            n = 14 if lo < 20 else 7
            for k in range(n):  # corrugated: every second strip stands out
                u, v = k / n, (k + 1) / n
                A = [tuple(Vector(q[0]).lerp(Vector(q[1]), t)) for t in (u, v)]
                C = [tuple(Vector(q[3]).lerp(Vector(q[2]), t)) for t in (v, u)]
                quad(a, col, A + C, out, 0.05 if k % 2 else 0.0)
                quad(a, 'dgrey', A + C, tuple(-c for c in out), 0.02)
    for s in (-1, 1):  # guide rails of the top drive
        box(a, 'dark*', (-1.0, (y0 + 1.0 + y1 - 1.5) / 2, s * 0.42), (0.18, y1 - y0 - 2.5, 0.18))
    for yy in (13.0, 18.4, 23.3, 27.8, 31.9, 35.6, 38.9, 41.8):
        beam(a, 'dark*', (-half(yy), yy, 0), (-1.0, yy, 0), 0.14)
        beam(a, 'dark*', (-1.0, yy, -0.5), (-1.0, yy, 0.5), 0.12)
    # racking board, stands
    ry, hx = 34.0, half(34.0)
    B2(a, 'Grating', 0.9, hx - 0.1, ry - 0.05, ry, -0.45, 0.45)
    for s in (-1, 1):
        for k in range(6):
            x = 1.15 + k * 0.36
            B2(a, 'yellow*', x - 0.04, x + 0.04, ry - 0.05, ry + 0.06, min(s * 0.5, s * hx), max(s * 0.5, s * hx))
        rail(a, (0.95, ry, s * 0.45), (0.95, ry, s * 0.44))
        for ix in range(5):
            for iz in range(6):
                x, z = 2.75 + ix * 0.36, s * (2.3 + iz * 0.3)
                rod(a, 'grey', (x, y0 + 0.05, z), (1.33 + ix * 0.36, ry + 0.9, s * (0.9 + iz * 0.3)), 0.064, 6)
        B2(a, 'dwood', 2.4, 4.6, y0, y0 + 0.06, min(s * 2.0, s * 4.1), max(s * 2.0, s * 4.1))
    # crown (hidden while the detailed one is shown)
    F = 'far_crown'
    box(a, 'Grating', (0, y1 + 0.05, 0), (3.6, 0.1, 3.6), node=F)
    box(a, 'yellow*', (0, y1 - 0.25, 0), (2.4, 0.5, 2.4), node=F)
    for k in range(6):
        cyl(a, 'yellow', (-0.1, y1 + 0.75, -0.5 + 0.2 * k), 0.72, 0.1, axis='z', seg=24, node=F)
    box(a, 'yellow*', (-0.1, y1 + 0.4, 0), (1.9, 0.6, 1.4), node=F)
    a.node = 'derrick'
    for p, q in (((-1.8, -1.8), (1.8, -1.8)), ((-1.8, 1.8), (1.8, 1.8)), ((-1.8, -1.8), (-1.8, 1.8)), ((1.8, -1.8), (1.8, 1.8))):
        rail(a, (p[0], y1, p[1]), (q[0], y1, q[1]), 1.0)
    # ladder on the aft face, standpipe with gooseneck, vent line
    lz = -1.4
    for s in (-1, 1):
        beam(a, 'yellow', (-6.9, y0, lz + s * 0.24), (-1.75, y1, lz + s * 0.24), 0.05, 0.07)
    n = 120
    for i in range(1, n):
        t = i / n
        rod(a, 'yellow', (-6.9 + 5.15 * t, y0 + 40 * t, lz - 0.24), (-6.9 + 5.15 * t, y0 + 40 * t, lz + 0.24), 0.016, 4)
    tube(a, 'dred', [(-4.6, y0 + 0.55, -3.6), (-4.6, y0 + 3.0, -3.6), (-3.2, y0 + 16.6, -2.45), (-2.95, 24.1, -2.15)], 0.08, 10, 0.4)
    tube(a, 'galv', [(-6.2, y0, -6.9), (-1.6, y1 + 0.5, -1.75), (-1.6, y1 + 4.2, -1.75)], 0.09, 8)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for yy in (18.4, 31.9):
                rig.flood((sx * (half(yy) - 0.2), yy + 0.4, sz * (half(yy) - 0.2)), (0, FLOOR, 0))
                LAYOUT['mastLamps'].append([round(sx * (half(yy) - 0.3), 3), yy + 0.4, round(sz * (half(yy) - 0.3), 3)])
            y = 12.4
            rig.flood((sx * (half(y) - 0.4), y, sz * (half(y) - 0.4)), (sx * 1.0, FLOOR, sz * 1.0))
            LAYOUT['floorLamps'].append([round(sx * (half(y) - 0.5), 3), y, round(sz * (half(y) - 0.5), 3)])


# ================================================================== deck
def build_deck(a):
    a.node = 'deck'
    # bulk tanks
    for x in (32.6, 36.4, 40.2, 44.0):
        put('bulk_tank', x, 0, 14.4)
    tube(a, 'galv', [(32.6, 7.2, 14.4), (32.6, 7.9, 14.4), (44.0, 7.9, 14.4), (44.0, 7.2, 14.4)], 0.09, 8)
    tube(a, 'galv', [(31.2, 0.5, 12.6), (45.6, 0.5, 12.6)], 0.1, 8)
    # choke manifold and accumulator (simple twins), separator
    a.node = 'far_choke'
    B2(a, 'dgrey*', 12.1, 16.0, 0, 0.3, 11.3, 16.4)
    for x in (13.0, 14.3, 15.4):
        tube(a, 'red', [(x, 1.0, 11.8), (x, 1.0, 16.0)], 0.1, 8)
    for z in (12.4, 14.0, 15.6):
        tube(a, 'red', [(12.6, 1.0, z), (15.8, 1.0, z)], 0.09, 8)
        cyl(a, 'red', (13.6, 1.4, z), 0.16, 0.6, seg=10)
    a.node = 'far_accumulator'
    B2(a, 'dgrey*', 11.9, 16.1, 0, 0.3, -12.8, -11.2)
    for k in range(12):
        cyl(a, 'dred', (12.3 + 0.32 * k, 1.05, -12.5 if k % 2 else -11.6), 0.14, 1.4, seg=10)
    a.node = 'deck'
    cyl(a, 'lgrey', (12.6, 3.6, 19.6), 0.62, 5.8, seg=20)
    for y in (0.7, 6.5):
        sphere(a, 'lgrey', (12.6, y, 19.6), 0.62, 16)
    for k in range(3):
        t = 2 * PI * k / 3
        beam(a, 'dgrey', (12.6 + 0.6 * math.cos(t), 0, 19.6 + 0.6 * math.sin(t)), (12.6 + 0.55 * math.cos(t), 1.2, 19.6 + 0.55 * math.sin(t)), 0.12)
    tube(a, 'galv', [(12.6, 6.9, 19.6), (12.6, 8.2, 19.6), (9.0, 8.2, 16.5)], 0.1, 8)
    # containers, baskets, workshop
    site.container(a, 37.6, -17.4, 'blue*')
    site.container(a, 37.6, -20.2, 'lgrey*', door=-1)
    site.container(a, 37.6, -20.2, 'orange*', y=2.6)
    B2(a, 'white', 31.0, 36.6, 0, 3.0, 19.2, 25.4, 0.05)
    B2(a, 'dgrey*', 30.8, 36.8, 3.0, 3.12, 19.0, 25.6)
    B2(a, 'blue*', 33.0, 34.0, 0.06, 2.2, 19.14, 19.2)
    for x in (31.7, 35.4):
        B2(a, 'Site_Window', x - 0.45, x + 0.45, 1.3, 2.2, 19.16, 19.2)
    for x, z in ((41.4, 21.0), (41.4, 23.6)):  # open cargo baskets
        for zz in (z - 0.95, z + 0.95):
            B2(a, 'yellow*', x - 3.0, x + 3.0, 0.15, 0.3, zz - 0.06, zz + 0.06)
            B2(a, 'yellow*', x - 3.0, x + 3.0, 1.0, 1.12, zz - 0.06, zz + 0.06)
            for k in range(7):
                B2(a, 'yellow*', x - 3.0 + k - 0.04, x - 3.0 + k + 0.04, 0.15, 1.1, zz - 0.05, zz + 0.05)
        for xx in (x - 3.0, x + 3.0):
            B2(a, 'yellow*', xx - 0.05, xx + 0.05, 0.15, 1.1, z - 0.95, z + 0.95)
        B2(a, 'dwood', x - 2.95, x + 2.95, 0.16, 0.22, z - 0.9, z + 0.9)
        for k in range(5):
            tube(a, ('grey', 'steel', 'dgrey')[k % 3], [(x - 2.6, 0.36, z - 0.6 + 0.28 * k), (x + 2.3 + 0.1 * (k % 3), 0.36, z - 0.6 + 0.28 * k)], 0.1, 8)
    for x, z, yaw in ((46.6, -17.5, 0.0), (46.6, -21.0, 0.0)):
        put('store_box', x, 0, z, PI)
    for x, z in ((33.0, -24.3), (34.6, -24.4), (36.4, -24.2)):
        put('pallet', x, 0, z)
    for dx, dz in ((-0.31, -0.31), (0.31, -0.31), (-0.31, 0.31), (0.31, 0.31)):
        put('drum', 33.0 + dx, rig.PALLET_H, -24.3 + dz)
    put('crate', 34.6, rig.PALLET_H, -24.4, 0.1)
    put('crate', 36.4, rig.PALLET_H, -24.2, -0.15)
    # engine exhausts and cooler block behind the forward leg
    B2(a, 'lgrey', 48.4, 52.6, 0, 3.2, 12.4, 17.0, 0.05)
    for k in range(4):
        B2(a, 'dark', 48.36, 48.42, 0.5, 2.8, 12.7 + k * 1.08, 13.5 + k * 1.08)
    for k in range(4):
        x = 49.0 + k * 1.05
        tube(a, 'dgrey', [(x, 3.2, 14.6), (x, 8.6, 14.6), (x, 9.3, 15.3)], 0.24, 12, 0.5)
        cyl(a, 'galv', (x, 5.6, 14.6), 0.36, 2.2, seg=14)
        LAYOUT['smoke'].append([x, 9.4, 15.4])
    # burner boom folded out over the side
    o, d = Vector((13.2, 1.4, -31.6)), Vector((-0.5, 0.1, -0.86)).normalized()
    s = d.cross(Vector((0, 1, 0))).normalized()
    u = s.cross(d)
    L, n = 19.0, 13
    def P(k, i):
        w = 0.8 * (1 - 0.35 * k / n)
        return tuple(o + d * (L * k / n) + (s * w if i == 0 else s * -w if i == 1 else u * w * 1.6))
    for i in range(3):
        rod(a, 'red', P(0, i), P(n, i), 0.07, 8)
    for k in range(n + 1):
        for i in range(3):
            rod(a, 'red', P(k, i), P(k, (i + 1) % 3), 0.035, 5)
            if k < n:
                rod(a, 'red', P(k, i), P(k + 1, (i + 1) % 3), 0.035, 5)
    for off in (-0.3, 0.0, 0.3):
        e = o + s * off + u * 0.18
        rod(a, 'galv', tuple(e), tuple(e + d * (L + 0.6)), 0.06, 8)
    c = o + d * (L + 0.7)
    lathe(a, 'dark', tuple(c), tuple(d), [(0.2, 0), (0.5, 0.35), (0.62, 0.9)], 14)
    beam(a, 'yellow*', (13.2, 0, -31.2), (13.2, 5.2, -31.2), 0.3)
    rod(a, 'dark', (13.2, 5.1, -31.2), tuple(o + d * 12 + u * 1.2), 0.03, 5)
    # cranes: pedestals here, house and boom are kit parts
    for x, z, yaw, lift in CRANES:
        cyl(a, 'white', (x, 5.0, z), 1.5, 10.0, seg=24)
        cyl(a, 'white', (x, 0.4, z), 2.1, 0.8, seg=24, r2=1.5)
        cyl(a, 'dgrey', (x, 10.15, z), 1.75, 0.3, seg=24)
        landing(a, x, z, CRANE_LANDING, 1.5, 2.55)
        site.ladder(a, (x + 2.62, 0, z), (x + 2.62, CRANE_LANDING + 1.0, z), (1, 0, 0), landing=CRANE_LANDING)
    # life rings, raft canisters, floodlights
    for x, z in ((46, -30.4), (46, 30.4), (74, -16.6), (74, 16.6), (14, -31.4)):
        rig.ring(a, 'orange', (x, 0.75, z), 0.32, 0.07, axis='z', seg=12)
    for z in (-1, 1):
        for x in (71.5, 73.5):
            cyl(a, 'white', (x, 0.85, z * 17.0), 0.42, 1.5, axis='x', seg=16)
            B2(a, 'dgrey', x - 0.6, x + 0.6, 0, 0.45, z * 17.0 - 0.3, z * 17.0 + 0.3)
    for x, z in ((30.4, -30.6), (30.4, 30.6), (47.5, 26.0), (47.5, -26.0), (12.0, -24.0), (12.0, 24.0)):
        cyl(a, 'galv', (x, 4.0, z), 0.1, 8.0, seg=10)
        aim = (x + (6 if x < 40 else -6), 0, z * 0.7)
        for k in (-0.3, 0.3):
            rig.flood((x, 8.2, z + k), aim)
        LAYOUT['lamps'].append([x, 8.2, z])


# x, z of the pedestal, slewing angle and lift of the boom; ILLUSTRATIVE rest position
CRANES = [(37.0, -28.2, PI - 0.16, 0.42), (37.0, 28.2, PI + 0.16, 0.42)]


# ================================================================== quarters and helideck
def helideck(a, cx, y, R, rails=True):
    """Octagon on the x axis with its marks, the net around it and the edge lights; the rail on the -x edge is open for a stair at z = -2.
    rails: False where something else is built along that edge. Returns the corners."""
    a.node = 'helideck'
    O = [(cx + R * math.cos(PI / 8 + k * PI / 4), R * math.sin(PI / 8 + k * PI / 4)) for k in range(8)]
    plate(a, 'helideck*', O, [], y, 2.2)
    plate(a, 'dgrey*', O, [], y - 0.35, 6.0, up=False)
    wall(a, 'dgrey*', O, [y - 0.35, y])
    for r, w, col in ((9.5, 0.32, 'white'), (5.4, 0.7, 'yellow')):
        n = 40
        for k in range(n):
            t0, t1 = 2 * PI * k / n, 2 * PI * (k + 1) / n
            q = [(cx + rr * math.cos(t), y, rr * math.sin(t)) for rr, t in ((r, t0), (r, t1), (r - w, t1), (r - w, t0))]
            quad(a, col, q, (0, 1, 0), 0.012)
    for z in (-1.05, 1.05):
        quad(a, 'white', [(cx - 1.7, y, z - 0.25), (cx + 1.7, y, z - 0.25), (cx + 1.7, y, z + 0.25), (cx - 1.7, y, z + 0.25)], (0, 1, 0), 0.014)
    quad(a, 'white', [(cx - 0.25, y, -0.8), (cx + 0.25, y, -0.8), (cx + 0.25, y, 0.8), (cx - 0.25, y, 0.8)], (0, 1, 0), 0.014)
    ON = [(cx + (R + 1.4) * math.cos(PI / 8 + k * PI / 4), (R + 1.4) * math.sin(PI / 8 + k * PI / 4)) for k in range(8)]
    for s in (-1, 1) if rails else ():  # aft edge: rails with an opening for the stair
        rail(a, (O[3][0] + 0.1, y, s * 4.0), (O[3][0] + 0.1, y, -2.6 if s < 0 else -1.4))
    for k in range(8):
        if k == 3:
            continue
        p, q, m, n = O[k], O[(k + 1) % 8], ON[k], ON[(k + 1) % 8]
        rod(a, 'galv', (m[0], y + 0.1, m[1]), (n[0], y + 0.1, n[1]), 0.05, 6)
        for i in range(9):
            t = i / 8
            A, Bp = Vector((p[0], y - 0.25, p[1])).lerp(Vector((q[0], y - 0.25, q[1])), t), Vector((m[0], y + 0.1, m[1])).lerp(Vector((n[0], y + 0.1, n[1])), t)
            rod(a, 'galv', tuple(A), tuple(Bp), 0.022, 4)
        for f in (0.35, 0.7):
            A = [Vector((u[0], y - 0.25, u[1])).lerp(Vector((v[0], y + 0.1, v[1])), f) for u, v in ((p, m), (q, n))]
            rod(a, 'galv', tuple(A[0]), tuple(A[1]), 0.014, 4)
    for k in range(16):  # edge lights
        t = 2 * PI * k / 16
        c = (cx + 9.9 * math.cos(t), y + 0.08, 9.9 * math.sin(t))
        cyl(a, 'Lamp', c, 0.09, 0.14, seg=8)
        LAYOUT['deckLights'].append([round(c[0], 3), y + 0.2, round(c[2], 3)])
    return O


def build_quarters(a):
    a.node = 'quarters'
    X0, X1, Z = 62.4, 75.0, 13.6
    H = 3.1
    B2(a, 'white', X0, X1, 0, 4 * H, -Z, Z, 0.06)
    for k in range(1, 5):
        B2(a, 'lgrey', X0 - 0.12, X1 + 0.12, k * H - 0.12, k * H, -Z - 0.12, Z + 0.12)
    for y0 in (0.0,):
        for s in (-1, 1):
            B2(a, 'blue*', X0 - 0.03, X1 + 0.03, 4 * H - 0.95, 4 * H - 0.35, s * Z - 0.03, s * Z + 0.03)
    for k in range(4):
        y = k * H + 1.35
        for s in (-1, 1):
            for x in np.arange(X0 + 1.6, X1 - 1, 2.1):
                B2(a, 'grey', x - 0.5, x + 0.5, y - 0.08, y + 0.88, s * Z - 0.05, s * Z + 0.05)
                B2(a, 'Site_Window', x - 0.42, x + 0.42, y, y + 0.8, s * Z - 0.07, s * Z + 0.07)
        for z in np.arange(-Z + 1.9, Z - 1, 2.3):
            for x, t in ((X0, -1), (X1, 1)):
                if x == X0 and (k == 3 or (abs(z - 0.4) < 1.3 and k < 3)):
                    continue
                B2(a, 'grey', x - 0.05, x + 0.05, y - 0.08, y + 0.88, z - 0.5, z + 0.5)
                B2(a, 'Site_Window', x - 0.07, x + 0.07, y, y + 0.8, z - 0.42, z + 0.42)
    # control room with a wide window over the deck
    y = 3 * H
    B2(a, 'white', X0 - 1.6, X0, y + 0.02, y + 1.1, -7.0, 7.0)
    B2(a, 'white', X0 - 1.7, X0, y + 2.45, y + 2.95, -7.2, 7.2)
    prism(a, 'Site_Window', [(X0 - 1.45, y + 1.1), (X0 - 0.02, y + 1.1), (X0 - 0.02, y + 2.45), (X0 - 1.62, y + 2.45)], 'z', -6.9, 6.9)
    for z in np.arange(-7.0, 7.01, 1.75):
        beam(a, 'white', (X0 - 1.5, y + 1.05, z), (X0 - 1.68, y + 2.5, z), 0.1)
    # walkways and stairs on the aft face
    for k in range(1, 4):
        yy = k * H
        z0, z1 = (-Z, Z) if k < 3 else (-Z, -7.4)
        B2(a, 'Grating', X0 - 1.35, X0, yy - 0.06, yy, z0, z1)
        rail(a, (X0 - 1.3, yy, z0), (X0 - 1.3, yy, z1 if k == 3 else z1))
        if k == 3:
            rail(a, (X0 - 1.3, yy, z1), (X0 - 0.1, yy, z1))
        for z in np.arange(z0 + 1, z1, 3.8):
            beam(a, 'dgrey*', (X0 - 1.3, yy - 0.1, z), (X0, yy - 1.1, z), 0.1)
    for k in range(3):
        for z in ((0.4,) if k else (0.4, -9.5)):
            B2(a, 'blue*', X0 - 0.05, X0 + 0.02, k * H + 0.05, k * H + 2.1, z - 0.45, z + 0.45, 0.01)
    tw = -Z - 1.0  # stair tower on the port side
    for k in range(4):
        y0, y1 = k * H, (k + 1) * H
        xa, xb = (65.0, 68.8) if k % 2 == 0 else (68.8, 65.0)
        zz = tw - (0.0 if k % 2 == 0 else 1.15)
        flight(a, (xa, y0, zz), (xb, y1, zz), 0.95)
        xl = (68.8, 70.2) if k % 2 == 0 else (63.6, 65.0)
        B2(a, 'Grating', xl[0], xl[1], y1 - 0.06, y1, tw - 1.7, -Z)
        rail(a, (xl[0], y1, tw - 1.65), (xl[1], y1, tw - 1.65))
        e = xl[1] if k % 2 == 0 else xl[0]
        if k != 1:  # there the walkway along the aft face begins
            rail(a, (e, y1, tw - 1.65), (e, y1, -Z - (0.1 if k % 2 == 0 else 0.0)))
    B2(a, 'Grating', X0 - 1.35, 63.6, 2 * H - 0.06, 2 * H, -Z - 2.7, -Z)
    rail(a, (X0 - 1.3, 2 * H, -Z - 2.65), (63.6, 2 * H, -Z - 2.65))
    rail(a, (X0 - 1.3, 2 * H, -Z - 2.65), (X0 - 1.3, 2 * H, -Z))
    for k in range(3):  # lamps over the doors and on the stairs
        for z in ((-9.5, 0.4, 9.6) if k == 0 else (0.4,)):
            wall_lamp(a, (X0 - 0.02, k * H + 2.5, z), (-1, 0, 0))
    for y0 in (2.5, 8.7):
        wall_lamp(a, (67.0, y0, -Z - 0.02), (0, 0, -1))
    for x, z in ((63.7, tw - 1.65), (70.1, tw - 1.65), (63.7, -Z - 0.2), (70.1, -Z - 0.2)):
        beam(a, 'dgrey*', (x, 0, z), (x, 4 * H, z), 0.16)
    # roof
    top = 4 * H
    for s in (-1, 1):
        rail(a, (X0 + 0.1 if s > 0 else 65.05, top, s * (Z - 0.1)), (X1 - 0.1, top, s * (Z - 0.1)))
    rail(a, (X0 + 0.1, top, -Z + 0.1), (63.7, top, -Z + 0.1))
    rail(a, (X0 + 0.1, top, -Z + 0.1), (X0 + 0.1, top, Z - 0.1))
    rail(a, (X1 - 0.1, top, -Z + 0.1), (X1 - 0.1, top, Z - 0.1))
    for x, z in ((64.6, 9), (64.6, 5), (67.4, 9)):
        B2(a, 'lgrey*', x - 1.0, x + 1.0, top, top + 1.2, z - 1.0, z + 1.0, 0.03)
        cyl(a, 'dark', (x, top + 1.24, z), 0.7, 0.1, seg=20)
    cyl(a, 'galv', (64.4, top + 4.5, -1.0), 0.14, 9.0, seg=10)  # aerials
    for yy, w in ((3.2, 1.6), (5.4, 1.2), (7.2, 0.8)):
        beam(a, 'galv', (64.4, top + yy, -1.0 - w), (64.4, top + yy, -1.0 + w), 0.07)
        for s in (-1, 1):
            rod(a, 'white', (64.4, top + yy, -1.0 + s * w), (64.4, top + yy + 1.5, -1.0 + s * w), 0.025, 5)
    sphere(a, 'white', (64.6, top + 1.5, -5.0), 0.85, 18)
    cyl(a, 'grey', (64.6, top + 0.35, -5.0), 0.4, 0.7, seg=12)
    LAYOUT['mastLight'] = [64.4, top + 9.1, -1.0]
    cx, y, R = 82.0, 16.6, 10.6
    O = helideck(a, cx, y, R)
    rod(a, 'white', (75.2, y - 0.4, 7.4), (75.2, y + 3.2, 7.4), 0.045, 6)
    LAYOUT['windsock'] = [75.2, y + 3.1, 7.4]
    for z in (-6.5, 0, 6.5):
        for x in (75.5, 84.5):
            beam(a, 'mast', (x, y - 0.6, z - 2.6), (x, y - 0.6, z + 2.6), 0.3, 0.5)
        beam(a, 'mast', (73.0, y - 0.6, z), (90.4, y - 0.6, z), 0.3, 0.5)
        beam(a, 'mast', (78.6, 0.0, z), (84.5, y - 0.9, z), 0.34)
        beam(a, 'mast', (75.2, 8.5, z), (84.5, y - 0.9, z), 0.26)
        beam(a, 'mast', (73.4, top, z), (73.4, y - 0.6, z), 0.3)
    for y0 in (6.0,):
        beam(a, 'mast', (81.0, 6.7, -6.5), (81.0, 6.7, 6.5), 0.2)
    flight(a, (67.4, top, -2.0), (O[3][0] + 0.05, y, -2.0), 1.1)
    # lifeboats on davits
    for x, zz in ((56.6, 24.6), (67.2, 19.4)):
        for s in (-1, 1):
            put('lifeboat', x, 0, s * zz, 0.0 if s > 0 else PI)


# ================================================================== kit
KIT = {
    'leg_bay': 'one bay of a three-chord truss leg, 5.8 m high; origin = leg centre at the lower end, first chord towards +X',
    'jack_case': 'jacking case around one chord with pinion drives; origin = chord centre on deck, outward = +X',
    'spudcan': 'footing of a leg; origin = leg centre at the lower end of the first bay',
    'pipe_joint': 'pipe joint 9.4 m long along +X; origin = start of the axis',
    'bulk_tank': 'upright bulk tank on a skirt; origin = base centre',
    'lifeboat': 'enclosed lifeboat 8 m long (X) on its davit, water side = +Z; origin = deck level below the boat',
    'crane_house': 'machinery house, cab and gantry of a pedestal crane; origin = slewing centre, boom towards +X',
    'crane_boom': 'lattice boom 34 m along +X; origin = boom foot',
    'crane_hook': 'hook block; origin = where the slings lie in the hook',
}
BOOM_FOOT = (1.7, 1.5)
BOOM_L = 34.0


def kit_leg(a):
    a.node = 'leg_bay'
    P = [(LEG_R * math.cos(2 * PI * k / 3), -LEG_R * math.sin(2 * PI * k / 3)) for k in range(3)]
    for k, (x, z) in enumerate(P):
        cyl(a, 'leg*', (x, BAY / 2, z), 0.4, BAY, seg=14, caps=False)
        out = Vector((x, 0, z)).normalized()
        side = Vector((-out.z, 0, out.x))
        for s in (-1, 1):  # rack plates with teeth
            c = Vector((x, 0, z)) + side * s * 0.52
            beam(a, 'leg*', (c.x, 0, c.z), (c.x, BAY, c.z), 0.16, 0.34, up=tuple(side))
            for i in range(12):
                y = (i + 0.5) * BAY / 12
                q = c + side * s * 0.2
                beam(a, 'steel', tuple(q + Vector((0, y - 0.11, 0))), tuple(q + Vector((0, y + 0.11, 0))), 0.15, 0.14, up=tuple(side))
    for i in range(3):
        p, q = Vector((P[i][0], 0, P[i][1])), Vector((P[(i + 1) % 3][0], 0, P[(i + 1) % 3][1]))
        d = (q - p).normalized()
        p, q = p + d * 0.35, q - d * 0.35
        rod(a, 'leg*', tuple(p), tuple(q), 0.17, 8)
        m = (p + q) / 2
        up = Vector((0, BAY, 0))
        rod(a, 'leg*', tuple(p), tuple(m + up), 0.15, 8)
        rod(a, 'leg*', tuple(q), tuple(m + up), 0.15, 8)
        n = (Vector((P[(i + 1) % 3][0], 0, P[(i + 1) % 3][1])) + Vector((P[(i + 2) % 3][0], 0, P[(i + 2) % 3][1]))) / 2
        rod(a, 'leg*', tuple((Vector((P[i][0], 0, P[i][1])) + Vector((P[(i + 1) % 3][0], 0, P[(i + 1) % 3][1]))) / 2), tuple(n), 0.1, 6)


def kit_jack(a):
    a.node = 'jack_case'
    for s in (-1, 1):
        B2(a, 'yellow*', -0.9, 0.9, 0, 7.6, s * 1.25 - 0.18, s * 1.25 + 0.18, 0.04)
        B2(a, 'yellow*', 0.85, 1.1, 0, 7.6, min(s * 0.75, s * 1.45), max(s * 0.75, s * 1.45))
        for k in range(4):
            y = 1.1 + 1.75 * k
            B2(a, 'dgrey*', -0.6, 0.6, y - 0.55, y + 0.55, min(s * 1.4, s * 2.0), max(s * 1.4, s * 2.0), 0.06)
            cyl(a, 'grey', (0, y, s * 2.35), 0.42, 0.8, axis='z', seg=16)
            cyl(a, 'blue', (0, y, s * 3.05), 0.3, 0.7, axis='z', seg=14)
            cyl(a, 'dgrey', (0, y, s * 3.42), 0.24, 0.1, axis='z', seg=12)
            cyl(a, 'steel', (0, y, s * 0.92), 0.34, 0.24, axis='z', seg=12)
    B2(a, 'yellow*', -0.95, 1.15, 7.6, 7.85, -1.5, 1.5, 0.03)
    B2(a, 'yellow*', 0.85, 1.05, 3.4, 3.9, -0.8, 0.8)


def kit_small(a):
    a.node = 'spudcan'
    lathe(a, 'leg*', (0, 0, 0), (0, 1, 0), [(0.05, -4.2), (1.2, -3.6), (6.6, -2.0), (7.4, -1.5), (7.4, -0.9), (6.4, 0.0), (1.2, 0.5)], 24)
    a.node = 'pipe_joint'
    tube(a, 'grey', [(0, 0, 0), (9.4, 0, 0)], 0.064, 7)
    for x in (0.0, 9.0):
        tube(a, 'steel', [(x, 0, 0), (x + 0.4, 0, 0)], 0.09, 8)
    a.node = 'bulk_tank'
    lathe(a, 'white', (0, 0, 0), (0, 1, 0), [(0.3, 0.9), (1.55, 2.3), (1.55, 6.3), (1.1, 6.95), (0.3, 7.2)], 24)
    lathe(a, 'white', (0, 0, 0), (0, 1, 0), [(1.45, 0.0), (1.45, 2.3)], 24, caps=False)
    for y in (2.4, 4.3, 6.2):
        lathe(a, 'lgrey', (0, 0, 0), (0, 1, 0), [(1.56, y - 0.05), (1.6, y), (1.56, y + 0.05)], 24, caps=False)
    for k in range(4):
        t = PI / 4 + k * PI / 2
        box(a, 'dgrey', (1.45 * math.cos(t), 0.1, 1.45 * math.sin(t)), (0.5, 0.2, 0.5))
    site.ladder(a, (0, 0, 1.65), (0, 7.1, 1.65), (0, 0, 1))
    a.node = 'lifeboat'
    y = 2.9
    ST = [(-4.0, 0.25, 0.9, 0.3), (-3.5, 0.95, 0.35, 0.75), (-2.0, 1.4, 0.05, 1.2), (0.5, 1.5, 0.0, 1.3), (2.4, 1.3, 0.1, 1.15), (3.6, 0.7, 0.45, 0.8), (4.1, 0.12, 0.95, 0.35)]
    def sect(st, hullside):
        x, w, low, hi = st
        if hullside:
            return [(x, y + low, 0), (x, y + low + 0.35, w * 0.7), (x, y + 1.15, w), (x, y + 1.15, -w), (x, y + low + 0.35, -w * 0.7)]
        return [(x, y + 1.15, w), (x, y + 1.15 + hi * 0.55, w * 0.92), (x, y + 1.15 + hi, w * 0.55), (x, y + 1.15 + hi, -w * 0.55), (x, y + 1.15 + hi * 0.55, -w * 0.92), (x, y + 1.15, -w)]
    a.smooth = 60
    loft(a, 'boat', [sect(s, True) for s in ST])
    loft(a, 'boat', [sect(s, False) for s in ST])
    a.smooth = None
    B2(a, 'boat', -2.6, -1.3, y + 2.3, y + 2.95, -0.6, 0.6, 0.12)
    B2(a, 'Site_Window', -1.32, -1.28, y + 2.5, y + 2.8, -0.45, 0.45)
    for s in (-1, 1):
        for x in (-1.3, -0.1, 1.1):  # set into the curved side
            w = float(np.interp(x, [k[0] for k in ST], [k[1] for k in ST])) * 0.965
            B2(a, 'Site_Window', x - 0.27, x + 0.27, y + 1.36, y + 1.64, s * w - 0.05, s * w + 0.05, 0.02)
        line(a, 'black', (-3.4, y + 1.16, s * 0.96), (3.4, y + 1.16, s * 0.8), 0.1, (0, 0, s), 0.55)
    for x in (-2.7, 2.7):
        beam(a, 'white*', (x, 0, -2.3), (x, 5.6, -2.3), 0.34)
        beam(a, 'white*', (x, 5.5, -2.4), (x, 6.0, 0.5), 0.34, 0.4)
        beam(a, 'white*', (x, 2.6, -2.3), (x, 2.6, 0.3), 0.22)
        beam(a, 'white*', (x, 3.6, -2.3), (x, 5.6, -0.9), 0.16)
        rod(a, 'dark', (x, 5.8, 0.1), (x, y + 2.2, 0.0), 0.03, 5)
        cyl(a, 'yellow', (x, 5.6, 0.1), 0.2, 0.14, axis='x', seg=12)
    B2(a, 'Grating', -3.3, 3.3, 2.2, 2.26, -2.2, -1.5)
    B2(a, 'grey', -0.7, 0.7, 0.0, 0.8, -2.9, -2.0, 0.05)
    cyl(a, 'orange', (0, 1.05, -2.45), 0.26, 1.0, axis='x', seg=14)


def kit_crane(a):
    a.node = 'crane_house'
    cyl(a, 'dgrey', (0, 0.18, 0), 1.7, 0.36, seg=24)
    B2(a, 'yellow*', -4.4, 1.6, 0.36, 0.8, -1.7, 1.7, 0.05)
    B2(a, 'yellow*', -4.3, 0.2, 0.8, 2.9, -1.6, 0.7, 0.08)
    B2(a, 'dgrey*', -4.35, 0.25, 2.9, 3.0, -1.65, 0.75)
    for k in range(4):
        B2(a, 'dark', -3.9 + 1.0 * k, -3.1 + 1.0 * k, 1.2, 2.4, -1.63, -1.58)
    B2(a, 'dark', -4.33, -4.28, 1.1, 2.5, -1.2, 0.3)
    # cab with a window to the load
    B2(a, 'yellow*', -0.5, 1.5, 0.8, 1.5, 0.85, 2.15, 0.04)
    B2(a, 'yellow*', -0.55, 1.35, 2.75, 2.9, 0.8, 2.2, 0.02)
    prism(a, 'Site_Window', [(-0.45, 1.5), (1.5, 1.5), (1.3, 2.75), (-0.45, 2.75)], 'z', 0.9, 2.1)
    for x, z in ((-0.45, 0.9), (-0.45, 2.1), (1.4, 0.9), (1.4, 2.1)):
        beam(a, 'yellow', (x, 1.45, z), (x - (0.18 if x > 0 else 0), 2.8, z), 0.09)
    # gantry
    for s in (-1, 1):
        beam(a, 'yellow*', (0.9, 0.8, s * 0.75), (-1.6, 8.2, s * 0.6), 0.3)
        beam(a, 'yellow*', (-4.0, 0.8, s * 0.75), (-1.6, 8.2, s * 0.6), 0.24)
        B2(a, 'dgrey*', 1.2, 2.0, 0.8, 1.8, s * 1.0 - 0.14, s * 1.0 + 0.14, 0.03)
    beam(a, 'yellow*', (-1.6, 8.2, -0.75), (-1.6, 8.2, 0.75), 0.34)
    beam(a, 'yellow*', (-0.4, 4.6, -0.7), (-0.4, 4.6, 0.7), 0.2)
    for z in (-0.35, 0, 0.35):
        cyl(a, 'dgrey', (-1.6, 8.5, z), 0.34, 0.1, axis='z', seg=16)
    for x, z in ((-2.6, -0.5), (-1.2, -0.5)):
        cyl(a, 'dgrey', (x, 3.4, z), 0.42, 0.9, axis='z', seg=16)
    site.guard(a, (-4.35, 3.0, -1.6), (0.2, 3.0, -1.6))
    site.guard(a, (-4.35, 3.0, -1.6), (-4.35, 3.0, 0.7))
    a.node = 'crane_boom'
    n = 17
    def P(k, i):
        t = k / n
        w = 1.0 if 0.12 < t < 0.88 else 0.32 + 0.68 * min(t / 0.12, (1 - t) / 0.12)
        sy, sz = ((1, 1), (1, -1), (-1, -1), (-1, 1))[i]
        return (BOOM_L * t, sy * 0.85 * w, sz * (0.95 if t < 0.12 else 0.95 * max(w, 0.5)))
    for k in range(n):
        for i in range(4):
            rod(a, 'yellow', P(k, i), P(k + 1, i), 0.075, 6)
            j = (i + 1) % 4
            rod(a, 'yellow', P(k, i) if k % 2 else P(k, j), P(k + 1, j) if k % 2 else P(k + 1, i), 0.038, 5)
            if k:
                rod(a, 'yellow', P(k, i), P(k, j), 0.038, 5)
    B2(a, 'yellow*', BOOM_L - 0.5, BOOM_L + 0.7, -0.35, 0.35, -0.6, 0.6, 0.04)
    for z in (-0.25, 0.25):
        cyl(a, 'dgrey', (BOOM_L + 0.35, -0.1, z), 0.42, 0.1, axis='z', seg=18)
    B2(a, 'Grating', 2.5, BOOM_L - 2, 0.88, 0.92, -0.3, 0.3)


LAYOUT = {'units': 'm', 'class': 'C (illustrative)', 'floorY': FLOOR, 'crownY': FLOOR + 40.0, 'seaLevel': SEA, 'seabed': SEABED, 'lamps': [], 'roomLamps': [], 'smoke': [], 'floorLamps': [], 'wallLamps': [], 'deckLights': [], 'mastLamps': []}


def kit_hook(a):
    """Hook block of a crane: cheeks, two sheaves, swivel, hook. The origin is where the slings lie in the hook."""
    a.node = 'crane_hook'
    a.smooth = 40
    for z in (-0.16, 0.16):
        prism(a, 'yellow*', [(-0.42, 1.2), (-0.2, 0.82), (0.2, 0.82), (0.42, 1.2), (0.42, 1.75), (0.22, 2.0), (-0.22, 2.0), (-0.42, 1.75)], 'z', z - 0.03, z + 0.03)
    lathe(a, 'dgrey', (0, 1.55, -0.1), (0, 0, 1), [(0.05, 0), (0.38, 0.0), (0.38, 0.05), (0.31, 0.1), (0.38, 0.15), (0.38, 0.2), (0.05, 0.2)], 20)
    cyl(a, 'steel', (0, 1.55, 0), 0.08, 0.5, axis='z', seg=10)
    for s in (-1, 1):  # black stripes, so that the block is seen from the cab
        quad(a, 'black', [(-0.36, 1.3, s * 0.19), (-0.12, 1.3, s * 0.19), (0.12, 1.75, s * 0.19), (-0.12, 1.75, s * 0.19)], (0, 0, s), 0.004)
        quad(a, 'black', [(0.06, 1.3, s * 0.19), (0.3, 1.3, s * 0.19), (0.36, 1.42, s * 0.19), (0.36, 1.75, s * 0.19)], (0, 0, s), 0.004)
    cyl(a, 'dgrey', (0, 0.7, 0), 0.16, 0.26, seg=14)
    cyl(a, 'steel', (0, 0.5, 0), 0.075, 0.24, seg=12)
    pts = [(0.0, 0.42, 0.0)] + [(0.05 + 0.2 * math.cos(t), 0.16 + 0.2 * math.sin(t), 0.0) for t in np.linspace(PI * 0.62, PI * 2.02, 10)]
    tube(a, 'orange', pts, 0.06, 8, bend=0.02, n=1)
    sphere(a, 'orange', pts[-1], 0.06, 8)
    rod(a, 'steel', (-0.06, 0.36, 0.0), (0.24, 0.2, 0.0), 0.022, 6)  # latch
    a.smooth = None


def main():
    rig.DETAILS.clear()
    rig._POSTS.clear()
    m = Asset(ground=False, seed=21)
    for fn in (build_hull, build_jackhouses, build_rooms, build_cantilever, build_floor, build_shakers, build_derrick, build_deck, build_quarters):
        fn(m)
    for x, z, yaw in LEGS:
        put('spudcan', x, LEG_LOW, z, yaw)
    for k in reversed(range(LEG_BAYS)):  # from the top: the runtime leaves out what the sea hides
        for x, z, yaw in LEGS:
            put('leg_bay', x, LEG_LOW + k * BAY, z, yaw)
    for x, z, yaw, lift in CRANES:
        put('crane_house', x, 10.3, z, yaw)
        c, s = math.cos(yaw), math.sin(yaw)
        put('crane_boom', x + c * BOOM_FOOT[0], 10.3 + BOOM_FOOT[1], z - s * BOOM_FOOT[0], yaw, lift)
        r = BOOM_FOOT[0] + BOOM_L * math.cos(lift)  # rest position; the program moves crane, ropes and hook
        put('crane_hook', x + c * r, 10.3 + BOOM_FOOT[1] + BOOM_L * math.sin(lift) - 6.0, z - s * r, yaw)
    lights = {'cantilever': 'far_lamp_c', 'floor': 'far_lamp_f', 'derrick': 'far_lamp_f'}  # what moves in the positioning exercise takes its windows along
    for p in m.prims:  # few quads: one node each
        if p.mat in ('Site_Window', 'Lamp') and not p.node.startswith('far_'):
            p.node = lights.get(p.node, 'static')
    quick = os.environ.get('QUICK')  # few rays, for a first look
    rays = 6 if quick else 26
    main_out = bake(m, ao_dist=2.4, ao_strength=0.8, dust=0.0, top_dust=0.05, rays=rays)
    kit_out, tris = {}, {}
    k = Asset(ground=False, seed=5)
    for fn in (kit_leg, kit_jack, kit_small, kit_crane, kit_hook):
        fn(k)
    for name in KIT:
        sub = Asset(ground=False)
        sub.prims = [p for p in k.prims if p.node == name]
        kit_out.update(bake(sub, ao_dist=1.2, dust=0.0, top_dust=0.05, rays=rays))
        tris[name] = sum(sub.tris.values())
    t_main = write_glb(os.path.join(OUT, 'jackup_main.glb'), main_out)
    t_kit = write_glb(os.path.join(OUT, 'offshore_kit.glb'), kit_out)
    info = {**{n: (d, tris[n]) for n, d in KIT.items()}}
    shared = json.load(open(os.path.join(MODELS, 'rig_details.json')))['kits']
    LAYOUT['crewPivots'] = json.load(open(os.path.join(MODELS, 'site_layout.json')))['crewPivots']
    head = {'schema': 'use.rig-details/1', 'units': 'm', 'class': 'C (illustrative)', 'source': 'prototype/tools/blender/build_jackup.py',
            'placement': '[x, y, z, qx, qy, qz, qw, uniformScale] in three.js coordinates'}
    own, fit = {}, {}
    for n, inst in sorted(rig.DETAILS.items()):
        if n in info:
            own[n] = {'description': info[n][0], 'nominalPipeRadius': None, 'shadow': True, 'trianglesPerInstance': info[n][1], 'rides': inst.codes, 'instances': inst}
        else:
            fit[n] = {**{q: shared[n][q] for q in ('description', 'nominalPipeRadius', 'shadow', 'trianglesPerInstance')}, 'rides': inst.codes, 'instances': inst}
    missing = set(KIT) - set(own)
    if missing:
        raise SystemExit(f'kit parts without a place: {sorted(missing)}')
    site.write_json('jackup_details.json', {**head, 'lowest': -80, 'kitFile': 'offshore_kit.glb', 'kits': own})
    site.write_json('jackup_fittings.json', {**head, 'lowest': -8, 'kitFile': 'detail_kit.glb', 'kits': fit})
    LAYOUT.update({
        'screens': rig.LAYOUT['screens'],
        'gooseneck': [-2.95, 24.1, -2.15],
        'flowPath': [[28.2, -6.45, 0], [33, -6.45, 0], [36, -6.6, 0], [37, -5.5, -1.5], [37, -2.4, -1.5], [37, -2.4, -9.2], [30.6, -2.4, -9.2], [30.6, 1.9, -9.2], [29, 2.4, -8.7], [12, 2.4, -8.7], [-4.6, 2.4, -8.7],
                     [-4.6, 7.5, -8.7], [-4.6, 7.5, -3.6], [-4.6, 10, -3.6], [-3.2, 23.6, -2.45], [-2.95, 24.1, -2.15]],
        'returnPath': [[0, 5.8, 0.4], [0, 5.8, 1.6], [0.5, 4.85, 11.9], [0.5, 4.4, 12.8], [1.9, 3.07, 14.4], [5, 3.02, 14.4], [5, 3.02, 9.3], [9, 1.2, 9.3], [12.4, 0.6, 9.9], [12.4, -0.7, 9.9], [15, -3.4, 9.3]],
        'topDrive': {'hoseEnd': [0.0, 3.2, -0.75], 'sheaveY': 6.55, 'nominalY': 25.0},
        'legs': [list(g[:2]) for g in LEGS], 'legTops': [[g[0], round(LEG_LOW + LEG_BAYS * BAY + 0.9, 3), g[1]] for g in LEGS], 'legRadius': LEG_R, 'legBottom': LEG_LOW, 'legBaysAbove': 3 * sum(LEG_LOW + (k + 1) * BAY > SEA - 2.5 for k in range(LEG_BAYS)), 'outline': [list(p) for p in OUTLINE], 'hullLow': HULL_LOW,
        'cranes': [{'pedestal': [x, 10.3, z], 'yaw': round(yaw, 4), 'lift': lift, 'foot': list(BOOM_FOOT), 'boom': BOOM_L} for x, z, yaw, lift in CRANES],
        'triangles': {'jackup_main': t_main, 'offshore_kit': t_kit, 'kit_drawn': sum(v['trianglesPerInstance'] * len(v['instances']) for v in own.values()),
                      'fittings_drawn': sum(v['trianglesPerInstance'] * len(v['instances']) for v in fit.values())},
    })
    site.write_json('jackup_layout.json', LAYOUT)
    print(LAYOUT['triangles'], {f: round(os.path.getsize(os.path.join(OUT, f)) / 1e6, 2) for f in ('jackup_main.glb', 'offshore_kit.glb')})
    zones = {}
    for (n, _), t in m.tris.items():
        zones[n] = zones.get(n, 0) + t
    print(dict(sorted(zones.items(), key=lambda v: -v[1])), len(main_out), 'meshes')
    print({n: (len(v['instances']), v['trianglesPerInstance']) for n, v in {**own, **fit}.items()})


if __name__ == '__main__':
    main()
