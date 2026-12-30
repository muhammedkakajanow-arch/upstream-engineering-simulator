"""Puts the pictures of the two editions side by side and says what each of them draws.

    python compare.py <shots of the game as it is> <shots of the realism edition> <pictures of the parts> <out>
"""
import json
import os
import shutil
import sys

from PIL import Image, ImageChops, ImageDraw, ImageStat

before, after, parts, out = sys.argv[1:5]
for d in ('CONTACT_SHEET', 'BEFORE_AFTER', 'IN_GAME_AFTER', 'REPORTS'):
    os.makedirs(os.path.join(out, d), exist_ok=True)

# the limits of the game (dlc/outbreak/docs/D6.md): draw calls and triangles of one picture, indoors and outdoors
LIMIT = {'interiors': (100, 150_000), 'exterior': (110, 330_000), 'equipment': (110, 330_000)}


def pair(a, b, left, right, width=1600):
    a, b = Image.open(a).convert('RGB'), Image.open(b).convert('RGB')
    half = width // 2
    h = round(a.height * half / a.width)
    canvas = Image.new('RGB', (width, h + 34), (14, 16, 18))
    canvas.paste(a.resize((half, h), Image.LANCZOS), (0, 34))
    canvas.paste(b.resize((half, h), Image.LANCZOS), (half, 34))
    d = ImageDraw.Draw(canvas)
    d.text((12, 11), left, fill=(230, 230, 230))
    d.text((half + 12, 11), right, fill=(255, 214, 120))
    d.line([(half, 0), (half, h + 34)], fill=(255, 214, 120), width=2)
    return canvas


def read(folder):
    ways = {}
    for root, _, files in os.walk(folder):
        for f in files:
            if f.endswith('.json'):
                data = json.load(open(os.path.join(root, f)))
                data['folder'] = root
                ways[data['way']] = data
    return ways


base, real = read(before), read(after)
rows, over, problems = [], [], []
for way in ('investigation', 'below', 'signal', 'survival'):
    a, b = base.get(way), real.get(way)
    if not a or not b:
        problems.append(f'{way}: no pictures of ' + ('either edition' if not a and not b else 'one edition'))
        continue
    drawn = {v['id']: v for v in a['views']}
    tiles = []
    for v in b['views']:
        if v['id'] not in drawn:
            continue
        name = f"{way}__{v['id']}"
        first, second = os.path.join(a['folder'], name + '.png'), os.path.join(b['folder'], name + '.png')
        sheet = pair(first, second, f"GAME NOW  {way} / {v['id']}", 'REALISM EDITION (in the game)')
        sheet.save(os.path.join(out, 'BEFORE_AFTER', name + '.jpg'), quality=86)
        Image.open(second).convert('RGB').save(os.path.join(out, 'IN_GAME_AFTER', name + '.jpg'), quality=88)
        changed = sum(ImageStat.Stat(ImageChops.difference(Image.open(first).convert('RGB'), Image.open(second).convert('RGB'))).mean) / 3
        u = drawn[v['id']]
        rows.append((way, v['id'], u['calls'], v['calls'], u['triangles'], v['triangles'], changed))
        calls, triangles = LIMIT.get(v['group'], (None, None)) # a close look at somebody may be indoors or out: no limit of its own
        if calls and (v['calls'] > calls or v['triangles'] > triangles):
            over.append(f"{name}: {v['calls']} calls, {v['triangles']} triangles; limit {calls}, {triangles} (game now: {u['calls']}, {u['triangles']})")
        tiles.append(sheet.resize((800, round(sheet.height / 2)), Image.LANCZOS))
    if tiles:
        h = tiles[0].height
        canvas = Image.new('RGB', (1600, h * ((len(tiles) + 1) // 2)), (14, 16, 18))
        for i, t in enumerate(tiles):
            canvas.paste(t, ((i % 2) * 800, (i // 2) * h))
        canvas.save(os.path.join(out, 'CONTACT_SHEET', way + '.jpg'), quality=82)
    for label, data in (('game now', a), ('realism', b)):
        problems += [f'{way}, {label}: view not taken: {f["view"]}' for f in data['failures']]
        problems += [f'{way}, {label}: page error: {e.splitlines()[0][:200]}' for e in dict.fromkeys(data['errors'])]
    info = b.get('realism') or {}
    if not info.get('outside') or info.get('errors'):
        problems.append(f'{way}: the realism additions are not fully active: {json.dumps(info)}')

blender = []
if os.path.isdir(parts):
    pictures = sorted(f for f in os.listdir(parts) if f.endswith('.png'))
    for f in pictures:
        im = Image.open(os.path.join(parts, f)).convert('RGB')
        d = ImageDraw.Draw(im)
        d.text((12, 10), f'BLENDER  {f[8:-4]}: the old part (left or behind) and the rebuilt one', fill=(255, 255, 255))
        blender.append(im.resize((800, round(im.height * 800 / im.width)), Image.LANCZOS))
    if blender:
        h = blender[0].height
        canvas = Image.new('RGB', (1600, h * ((len(blender) + 1) // 2)), (14, 16, 18))
        for i, t in enumerate(blender):
            canvas.paste(t, ((i % 2) * 800, (i // 2) * h))
        canvas.save(os.path.join(out, 'CONTACT_SHEET', 'blender_parts.jpg'), quality=84)

lines = ['# OUTBREAK: the game now and the realism edition', '',
         'Pictures taken in the running game (headless browser without a graphics card: looks and counts, not speed).', '',
         '| way | view | draw calls now | realism | triangles now | realism | picture changed (0-255) |', '|---|---|---|---|---|---|---|']
lines += [f'| {w} | {v} | {c0} | {c1} | {t0} | {t1} | {d:.1f} |' for w, v, c0, c1, t0, t1, d in rows]
lines += ['', f'## Over the limits of the game ({len(over)})', 'platform_overview and accommodation_block are far views with every deck forced on, which no player sees.'] + ([f'- {x}' for x in over] or ['- none'])
lines += ['', f'## Problems ({len(problems)})'] + ([f'- {x}' for x in problems] or ['- none'])
for name in ('build_report.json', 'machines_report.json', 'structure_report.json'):
    source = os.path.join(parts, '..', 'out', name)
    if os.path.exists(source):
        shutil.copy(source, os.path.join(out, 'REPORTS', name))
open(os.path.join(out, 'REPORTS', 'comparison.md'), 'w').write('\n'.join(lines) + '\n')
json.dump({'views': rows, 'over': over, 'problems': problems, 'realism': {w: d.get('realism') for w, d in real.items()}}, open(os.path.join(out, 'REPORTS', 'comparison.json'), 'w'), indent=1)
print('\n'.join(lines))
if not rows or any('not fully active' in p or 'no pictures' in p or 'view not taken' in p for p in problems):
    sys.exit(1)
