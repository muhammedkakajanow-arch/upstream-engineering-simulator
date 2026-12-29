"""Description files of the close-up equipment models (ROADMAP 1e.4): <name>.json beside <name>.glb.

One format for all models, schema use.equipment/1:
    bounds   [[min], [max]] of the model at its first place, metres, three.js axes
    places   where the app draws it, one entry per machine:
             offset    added to the whole model; null = has no place on the site (own stage)
             replaces  node groups '<id>__<material>' that are hidden while the model is shown;
                       'top_drive' stands for the whole of models/top_drive.glb
             at        centre from which the distance to the camera is measured
    moves    <name>: kind, axis, range [closed or low, open or high] (radians or metres, null = turns
             freely), rest = the pose in the file, nodes, parent (a move whose nodes carry this one)
    groups   <name>: moves that are driven together
    anchors  <part>: label position
    view     camera direction: az (0 = from the south, +z; PI/2 = from the east, +x), el, dist, target
    views, reeving, note: only where a model needs them

ILLUSTRATIVE (Class C): positions fit the drawing of the site, they are no real dimensions.
"""
import json

HERE = (0.0, 0.0, 0.0)
PLACES = {  # name: [(offset, replaced node groups)]
    'mud_pump': [(HERE, ['far_pump1', 'pump1_rod1', 'pump1_rod2', 'pump1_rod3']), ((10.0, 0.0, 0.0), ['far_pump2', 'pump2_rod1', 'pump2_rod2', 'pump2_rod3'])],
    'shale_shaker': [(HERE, ['far_shaker', 'shaker_deck'])],
    'bop_stack': [(HERE, ['far_bop'])],
    'bop_cut': [(None, [])],
    'accumulator': [(HERE, ['far_accumulator'])],
    'drawworks': [(HERE, ['far_drawworks', 'far_fast_line'])],
    'top_drive': [(HERE, ['top_drive'])],
    'crown_block': [(HERE, ['far_crown'])],
    'standpipe_manifold': [(HERE, ['far_standpipe'])],
    'tank_fittings': [(HERE, ['far_agitators', 'far_tank_valves'])],
    'mixing_hopper': [(HERE, ['far_hopper'])],
    'hopper_panel': [(HERE, [])],
    'hydrocyclones': [(HERE, ['far_cones'])],
    'centrifuge': [(HERE, ['far_centrifuge'])],
    'cone_panel': [(HERE, [])],
    'bowl_panel': [(HERE, [])],
    'choke_panel': [(HERE, [])],
    'test_separator': [(HERE, ['far_test_separator'])],  # at sea, counted like the platform
    'separator_panel': [(HERE, ['far_separator_panel'])],
    'export_pump': [((0.0, 0.0, -2.7 * k), [f'far_export_pump_{k + 1}']) for k in range(3)],
    'pump_post': [((0.0, 0.0, -2.7 * k), [f'far_pump_post_{k + 1}']) for k in range(3)],
    'meter_skid': [(HERE, ['far_meter_skid'])],
    'meter_panel': [(HERE, ['far_meter_panel'])],
    'safety_panel': [(HERE, [])],
    'fire_pump_panel': [(HERE, [])],
    'fire_pump': [(HERE, ['far_fire_pump'])],
    'deluge': [(HERE, ['far_deluge'])],  # water over the export pumps with its valve, the detectors, the siren
    'compressor': [(HERE, ['far_compressor_1']), ((12.4, 0.0, 0.0), ['far_compressor_2'])],
    'compressor_panel': [(HERE, ['far_compressor_panel'])],
    'cooler_fans': [((4.2 * k, 0.0, 0.0), [f'far_fans_{k + 1}']) for k in range(3)],
    'well_tree': [((3.0 * (k // 2), 0.0, 0.0) if k % 2 == 0 else (-30.0 + 3.0 * (k // 2), 0.0, 0.0), [f'kit_tree_{k + 1}'], *([] if k % 2 == 0 else ['turned'])) for k in range(6)],  # trees of platform_kit.glb, put out of sight by src/scene/offshore/platform.js
    'well_manifold': [(HERE, ['kit_manifold'])],
    'well_panel': [(HERE, ['far_well_panel'])],
    'boat_station': [(HERE, ['kit_lifeboat'])],  # one lifeboat of offshore_kit.glb, put out of sight by src/scene/offshore/platform.js
    'muster_board': [(HERE, [])],
    'helideck_gear': [(HERE, [])],
    'deck_panel': [(HERE, [])],
    'helicopter': [(None, [])],  # wherever it flies
    'genset': [((0.0, 0.0, -3.7 * k), [f'far_genset{k + 1}']) for k in range(3)],
    'switchboard': [(HERE, ['far_switchboard'])],
    'pit_panel': [(HERE, [])],
    'shaker_panel': [(HERE, [])],
    'choke_manifold': [(HERE, ['far_choke'])],
    'drill_floor': [(HERE, [])],
    'pump_control': [(HERE, []), ((10.0, 0.0, 0.0), [])],
    'driller_desk': [(HERE, [])],
    'pipe_panel': [(HERE, [])],
    'crane_station': [(HERE, [])],  # counted like the platform it stands on (offshore)
    'crane_unit': [(None, [])],  # wherever somebody carries it
    'bit_pdc': [(None, [])],
    'bit_cone': [(None, [])],
}


def _num(v, digits=3):
    return round(float(v), digits) + 0.0


def _vec(p, digits=3):
    return [_num(v, digits) for v in p]


def _place(mid, offset, ids, turned=None):
    """turned: half a turn about the origin of the file first, then the offset."""
    m = [-mid[0], mid[1], -mid[2]] if turned else mid
    return {'offset': _vec(offset) if offset else None, **({'turned': True} if turned else {}), 'replaces': ids, 'at': _vec([v + d for v, d in zip(m, offset or HERE)], 2)}


def write_info(path, name, title, lo, hi, moves, anchors, view, groups=None, extra=None):
    """Writes <path>. moves: {name: {kind, axis, range, rest, nodes[, parent]}}, other keys are left out."""
    mid = [(a + b) / 2 for a, b in zip(lo, hi)]
    doc = {
        'schema': 'use.equipment/1', 'class': 'C (illustrative)', 'model': title, 'file': name + '.glb', 'units': 'm',
        'bounds': [_vec(lo), _vec(hi)],
        'places': [_place(mid, *p) for p in PLACES[name]],
        'moves': {},
        'groups': groups or {},
        'anchors': {k: _vec(p) for k, p in anchors.items()},
        'view': {'az': view['az'], 'el': view['el'], 'dist': view['dist'], 'target': _vec(view.get('target') or mid, 2)},
        **(extra or {}),
    }
    for k, m in moves.items():
        doc['moves'][k] = {'kind': m['kind'], 'axis': _vec(m['axis'], 4), 'range': m['range'] and _vec(m['range'], 4), 'rest': _num(m['rest'], 4), 'nodes': sorted(m['nodes'])}
        if m.get('parent'):
            doc['moves'][k]['parent'] = m['parent']
    with open(path, 'w') as fh:
        fh.write(_lines(doc) + '\n')
    return doc


def _lines(doc):
    """JSON with one line per entry of the second level."""
    out = []
    for k, v in doc.items():
        if isinstance(v, dict) and any(isinstance(x, (dict, list)) for x in v.values()):
            out.append(f' {json.dumps(k)}: {{\n' + ',\n'.join(f'  {json.dumps(a)}: {json.dumps(b)}' for a, b in v.items()) + '\n }')
        elif isinstance(v, list) and v and isinstance(v[0], dict):
            out.append(f' {json.dumps(k)}: [\n' + ',\n'.join(f'  {json.dumps(a)}' for a in v) + '\n ]')
        else:
            out.append(f' {json.dumps(k)}: {json.dumps(v)}')
    return '{\n' + ',\n'.join(out) + '\n}'
