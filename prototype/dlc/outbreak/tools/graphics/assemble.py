"""Stage G: puts the pictures, packages, manifests and reports of all ways to play together, and judges them.

    python3 assemble.py <capture folder> <folder of the processing jobs> <result folder> <source_rooms.json>

Needs Pillow. Writes only what exists; exits with an error when a check fails, after everything is written.
"""
import glob
import json
import os
import shutil
import sys

from PIL import Image, ImageDraw, ImageFont

CAPTURE, PROCESSED, OUT, SOURCE = sys.argv[1:5]
WAYS = ['investigation', 'below', 'signal', 'survival']
CHAPTER = {'investigation': 'Chapter 1 · Investigation', 'below': 'Chapter 2 · Investigation', 'signal': 'Chapter 3 · Investigation', 'survival': 'Chapter 1 · Survival / Action'}
# what the game itself may spend (ROADMAP.md, docs/D6.md): the packages are previews and are not loaded by the game
BUDGET = {'interior_triangles': 150000, 'interior_draw_calls': 100, 'outdoor_triangles': 330000, 'outdoor_draw_calls': 110, 'game_adds_kB': 1500}


def read(path):
    with open(path) as f:
        return json.load(f)


def write(rel, data):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        f.write(data if isinstance(data, str) else json.dumps(data, indent=1))


def put(src, rel):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    shutil.copy(src, path)
    return rel


captures = {w: read(os.path.join(CAPTURE, w + '.json')) for w in WAYS if os.path.exists(os.path.join(CAPTURE, w + '.json'))}
reports, rendered = {}, {}
for f in glob.glob(os.path.join(PROCESSED, '**', 'work', 'reports', '*.json'), recursive=True):
    r = read(f)
    reports[r['way']] = r
    base = os.path.dirname(os.path.dirname(os.path.dirname(f)))
    for x in r['renders']:
        rendered[x['name']] = os.path.join(base, 'work', 'renders', x['file'])
    for sub in ('GLB', 'BLENDER_PROJECT'):
        src = os.path.join(base, sub)
        if os.path.isdir(src):
            shutil.copytree(src, os.path.join(OUT, sub), dirs_exist_ok=True)
source = read(SOURCE)
problems = [f'way not captured: {w}' for w in WAYS if w not in captures] + [f'way not processed: {w}' for w in WAYS if w not in reports]


# ------------------------------------------------------------------ pictures
def place(way, view):
    """Folder and file name of a view in the result."""
    if way == 'investigation':
        if view['id'] == 'platform_overview':
            return '', 'platform_overview'
        return view['group'], view['id']
    if way == 'below' and view['group'] == 'interiors':
        return 'interiors', 'chapter2_' + view['id']
    return 'chapters', f"{way}__{view['id']}"


try:
    FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 26)
except OSError:
    FONT = ImageFont.load_default()


def pair(before, after, title):
    """Before and after, side by side on a wide screen: each half keeps 800 pixels."""
    a, b = Image.open(before).convert('RGB'), Image.open(after).convert('RGB')
    w = 800
    h = round(w * a.height / a.width)
    sheet = Image.new('RGB', (w * 2 + 8, h + 44), (14, 17, 22))
    sheet.paste(a.resize((w, h), Image.LANCZOS), (0, 44))
    sheet.paste(b.resize((w, h), Image.LANCZOS), (w + 8, 44))
    d = ImageDraw.Draw(sheet)
    d.text((10, 8), f'BEFORE (game)  ·  {title}', font=FONT, fill=(225, 228, 232))
    d.text((w + 18, 8), 'AFTER (Blender)', font=FONT, fill=(255, 205, 110))
    return sheet


def contact(rel, pairs, title, across=2, width=808):
    if not pairs:
        return
    tiles = [p.resize((width, round(width * p.height / p.width)), Image.LANCZOS) for p in pairs]
    th, rows = tiles[0].height, (len(tiles) + across - 1) // across
    sheet = Image.new('RGB', (across * width + (across + 1) * 10, rows * (th + 10) + 70), (30, 34, 42))
    ImageDraw.Draw(sheet).text((14, 20), title, font=FONT, fill=(255, 255, 255))
    for i, t in enumerate(tiles):
        sheet.paste(t, (10 + (i % across) * (width + 10), 70 + (i // across) * (th + 10)))
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sheet.save(path, optimize=True)


sheets = {k: [] for k in ('complete_environment', 'exterior', 'interiors', 'equipment', 'chapter_comparison')}
views, failed_renders = [], []
for way, cap in captures.items():
    for view in cap['views']:
        folder, name = place(way, view)
        before = os.path.join(CAPTURE, view['file'])
        entry = {'way': way, 'view': view['id'], 'group': view['group'], 'original': None, 'enhanced': None, 'comparison': None}
        views.append(entry)
        if not os.path.exists(before):
            failed_renders.append(f"{view['name']}: no original picture")
            continue
        entry['original'] = put(before, os.path.join('ORIGINAL', folder, name + '.png'))
        after = rendered.get(view['name'])
        if not after or not os.path.exists(after):
            failed_renders.append(f"{view['name']}: Blender made no picture")
            continue
        entry['enhanced'] = put(after, os.path.join('BLENDER_ENHANCED', folder, name + '.png'))
        both = pair(before, after, f"{CHAPTER[way]} · {view['id'].replace('_', ' ')}")
        rel = os.path.join('BEFORE_AFTER', folder, ('platform_comparison' if folder == '' else name) + '.png')
        os.makedirs(os.path.dirname(os.path.join(OUT, rel)), exist_ok=True)
        both.save(os.path.join(OUT, rel), optimize=True)
        entry['comparison'] = rel
        if view['id'].startswith('platform_') or view['id'] == 'accommodation_block':
            sheets['complete_environment'].append(both)
        if way == 'investigation' and view['group'] == 'exterior':
            sheets['exterior'].append(both)
        if view['group'] == 'interiors' and not view['id'].endswith('_detail'):
            sheets['interiors'].append(both)
        if view['group'] == 'equipment':
            sheets['equipment'].append(both)
        if way != 'investigation' and view['group'] == 'chapters':
            sheets['chapter_comparison'].append(both)
TITLES = {'complete_environment': 'OUTBREAK · complete platform', 'exterior': 'OUTBREAK · exterior and structure', 'interiors': 'OUTBREAK · every room (chapters 1 and 2)',
          'equipment': 'OUTBREAK · equipment and props', 'chapter_comparison': 'OUTBREAK · what chapters 2, 3 and Survival add or change'}
for key, pairs in sheets.items():
    contact(f'CONTACT_SHEET/{key}.png', pairs, TITLES[key] + '  —  left: the game today, right: Blender')

# ------------------------------------------------------------------ manifests
AREAS = {'jacket': 'platform legs and support structure', 'piles': 'platform legs and support structure', 'anode': 'platform legs and support structure',
         'decks': 'decks and walkways', 'lower': 'lower deck', 'main': 'main deck', 'upper': 'upper deck', 'wells': 'wellheads', 'helideck': 'helideck', 'quarters': 'accommodation block (outside)',
         'rooms': 'rooms seen from outside', 'flare': 'flare', 'landing': 'boat landing and jetty', 'pipes_sea': 'sea pipes', 'rail_post': 'railings', 'lifeboat': 'lifeboats',
         'crane_': 'cranes', 'valve_': 'valves', 'pump_skid': 'pumps', 'sea_pump': 'pumps', 'gen_set': 'generator sets', 'xmas_tree': 'wellhead trees', 'cooler_bay': 'coolers', 'static': 'windows, lamps and glass',
         'deck_lower': "game's props · lower deck", 'deck_process': "game's props · process deck", 'deck_jetty': "game's props · jetty", 'deck_top': "game's props · top deck",
         'outbreak_quarters': 'quarters: doors, signs, furnishings', 'outbreak_ladders': 'ladders and hatches', 'outbreak_people': 'characters', 'outbreak_board': 'power board'}


def area_of(mesh):
    path, name = mesh['path'], mesh['name']
    if name.startswith('room_'):
        return name
    for key in ('outbreak_people', 'outbreak_ladders', 'outbreak_quarters', 'outbreak_board'):
        if key in path:
            return AREAS[key]
    for key in sorted(AREAS, key=len, reverse=True):
        if name.startswith(key):
            return AREAS[key]
    return 'other'


source_manifest, processed_manifest, coverage = {}, {}, []
for way, cap in captures.items():
    source_manifest[way] = {
        'chapter': cap['chapter'], 'mode': cap['mode'], 'place': cap['pack'], 'rooms': [r['id'] for r in cap['rooms']], 'views': [v['id'] for v in cap['views']],
        'meshes': len(cap['objects']), 'materials': len(cap['materials']), 'textures': len(cap['textures']), 'unreadable_textures': cap['unreadable'], 'skipped': cap['skipped'],
        'objects': [{'path': '/'.join(o['path']), 'vertices': o['geometry']['vertices'], 'triangles': o['geometry']['triangles'], 'instances': len(o.get('instances') or []) or 1, 'geometry': o['geometry']['id']} for o in cap['objects']],
    }
    for room in source[cap['pack']]:
        if room not in source_manifest[way]['rooms']:
            problems.append(f'{way}: room {room} of the source was not captured')
for way, r in reports.items():
    processed_manifest[way] = {k: r[k] for k in ('chapter', 'mode', 'place', 'totals', 'rooms', 'classes', 'bevelled_meshes', 'normals_repaired', 'meshes')}
    first = {m['geometry'] for m in reports.get('investigation', r)['meshes']}
    areas = {}
    for m in r['meshes']:
        areas.setdefault(area_of(m), []).append(m)
    for area, meshes in sorted(areas.items()):
        built = [m for m in meshes if m['built']]
        packages = sorted({p for m in meshes for p in m['packages']})
        same = way != 'investigation' and all(m['geometry'] in first for m in built)
        room = area[5:] if area.startswith('room_') else None
        status = ('not built' if not built else 'exported' if packages else 'same geometry as chapter 1: in its packages' if same
                  else 'processed and rendered; moved by the game, so not in a still package')
        coverage.append({
            'chapter': r['chapter'], 'mode': r['mode'], 'environment': area, 'way': way, 'exported_scene': packages, 'export_status': status,
            'mesh_count': len(meshes), 'object_count': sum(m['instances'] for m in built), 'vertex_count': sum(m['vertices'] * m['instances'] for m in built),
            'triangle_count': sum(m['triangles'] * m['instances'] for m in built), 'material_count': len({x for m in built for x in m['blender_materials']}),
            'texture_count': len({x for m in built for x in m['textures']}), 'views': [v['view'] for v in views if v['way'] == way and room and v['view'].startswith('room_' + room)],
            'missing_or_unsupported': [f"{m['name']}: {m['not_built']}" for m in meshes if m['not_built']],
        })
write('MANIFESTS/source_scene_manifest.json', source_manifest)
write('MANIFESTS/processed_scene_manifest.json', processed_manifest)
write('MANIFESTS/environment_coverage.json', coverage)

# ------------------------------------------------------------------ reports
glb = {p: dict(v, way=w) for w, r in reports.items() for p, v in r['glb'].items()}
suspect = [f"{x['name']}: nearly black or flat (luminance {x['mean_luminance']}, contrast {x['contrast']})" for r in reports.values() for x in r['renders'] if x['mean_luminance'] < 6 or x['contrast'] < 4]
problems += failed_renders + [f"GLB {p}: {'; '.join(v['problems'])}" for p, v in glb.items() if not v['ok']]
problems += [f'capture: {x["way"]} {x["view"]}: {x["error"]}' for f in glob.glob(os.path.join(CAPTURE, 'capture_failures*.json')) for x in read(f)]
for key in ('complete_environment', 'exterior', 'interiors', 'equipment', 'chapter_comparison'):
    if not sheets[key]:
        problems.append(f'no contact sheet: {key}')
missing = {
    'failed_renders': failed_renders, 'dark_or_flat_renders_to_look_at': suspect,
    'not_exported_by_capture': {w: sorted({f"{s['path']}: {s['why']}" for s in c['skipped']}) for w, c in captures.items()},
    'not_built_in_blender': {w: sorted({f"{m['path']}: {m['not_built']}" for m in r['meshes'] if m['not_built']}) for w, r in reports.items()},
    'unreadable_textures': {w: c['unreadable'] for w, c in captures.items()},
    'errors_logged_by_the_game_page': {w: c['errors'] for w, c in captures.items()},
    'not_reproduced_by_design': ['sea, sky, smoke, flare flame, lamp glows and beams are shader effects of the running game; the pictures use a stand-in sea and sky',
                                 'characters are posed as at the moment of capture and are not in any GLB', 'the custom wall, floor and cloth patterns of the game are rebuilt by surface class, not copied texel by texel'],
}
write('REPORTS/missing_assets_report.json', missing)
write('REPORTS/validation_report.json', {'passed': not problems, 'problems': problems, 'views': views, 'glb': glb, 'source_rooms': source})
write('REPORTS/performance_metrics.json', {
    'note': 'Preview packages for inspection; the game does not load them and the Android app is unchanged. Sizes are not comparable with the game budget until a package is reduced for the game.',
    'game_budget': BUDGET,
    'glb': {p: {k: v.get(k) for k in ('bytes', 'objects', 'meshes', 'vertices', 'triangles', 'materials', 'textures', 'largest_texture', 'size_m')} for p, v in glb.items()},
})
first = next(iter(reports.values()), {})
processing = {
    'blender': first.get('blender'), 'commit': os.environ.get('GITHUB_SHA'), 'run': f"{os.environ.get('GITHUB_SERVER_URL', '')}/{os.environ.get('GITHUB_REPOSITORY', '')}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '')}",
    'ai_services_used': 'none: capture, processing, rendering, export, checks and packaging are scripts of this repository run by GitHub Actions',
    'ways': {w: {k: r[k] for k in ('chapter', 'mode', 'seconds', 'samples', 'resolution', 'totals', 'bevelled_meshes')} for w, r in reports.items()},
    'renders': [x for r in reports.values() for x in r['renders']],
}
write('REPORTS/processing_report.json', processing)

rooms = sorted({f"{c['environment'][5:]} ({c['way']})" for c in coverage if c['environment'].startswith('room_')})
lines = ['# OUTBREAK · Blender results', '',
         f"Status: **{'all checks passed' if not problems else f'{len(problems)} problem(s), see below'}** · Blender {first.get('blender')}", '',
         'Open `CONTACT_SHEET/` first, then `BEFORE_AFTER/` for single places. Left is always the game as it is today, right the same view after Blender.',
         'These are previews: the game and the Android app are unchanged.', '',
         f"Views: {sum(1 for v in views if v['comparison'])} compared of {len(views)} taken. GLB packages: {sum(1 for v in glb.values() if v['ok'])} of {len(glb)} passed re-import.", '',
         '## Per way to play', '', '| Way | Source meshes | Objects | Vertices | Triangles | Materials | Textures |', '|---|---|---|---|---|---|---|']
lines += [f"| {CHAPTER[w]} | {t['source_meshes']} | {t['objects_built']} | {t['vertices']} | {t['triangles']} | {t['materials']} | {t['textures']} |" for w, t in ((w, r['totals']) for w, r in reports.items())]
lines += ['', '## GLB packages', '', '| Package | MB | Triangles | Check |', '|---|---|---|---|']
lines += [f"| {p} | {v.get('bytes', 0) / 1e6:.1f} | {v.get('triangles')} | {'ok' if v['ok'] else 'FAILED'} |" for p, v in sorted(glb.items())]
lines += ['', '## Rooms processed', '', ', '.join(rooms), '', '## Not reproduced', ''] + ['- ' + x for x in missing['not_reproduced_by_design']]
if suspect:
    lines += ['', '## Pictures to look at (dark or flat)', ''] + ['- ' + x for x in suspect]
if problems:
    lines += ['', '## Problems', ''] + ['- ' + x for x in problems]
write('README_RESULTS.md', '\n'.join(lines) + '\n')

print('\n'.join(lines))
sys.exit(1 if problems else 0)
