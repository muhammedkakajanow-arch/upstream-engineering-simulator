"""Pack the surface pictures and the pictures inside of the props into KTX2 (ROADMAP 1h.9d).

A KTX2 file (Basis Universal, ETC1S) is about as small as a JPG, but the graphics card can use it
as it is: 0.7 MB of its memory for 1024 x 1024 pixels and not 5.3 MB. See src/core/ktx2.js.

Input   assets/textures/<set>_{diff,nor,arm}.jpg   (tools/prepare_textures.py)
        assets/props/<id>.glb                      (tools/blender/prepare_props.py)
Output  public/assets3d/textures/*.ktx2, public/assets3d/props/*.glb

Needs Pillow and, only for this tool, the encoder ktx2-encoder 0.6.0 (MIT), which is not a part of
the project. In an empty folder: npm install --ignore-scripts ktx2-encoder@0.6.0. Then

    KTX2_ENCODER=<that folder> python tools/pack_textures.py [name ...]
    node tools/asset_sizes.mjs
"""
import io
import json
import os
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
SRC, OUT = HERE.parent / 'assets', HERE.parent / 'public' / 'assets3d'
ENCODER = os.environ.get('KTX2_ENCODER') or sys.exit('set KTX2_ENCODER to the folder with ktx2-encoder, see the top of this file')
only = set(sys.argv[1:])


def ktx2(image, kind, quality, flip=False):
    """kind: 'colour', 'normal' or 'values'; quality: 1 to 255. flip: surfaces are stored the way WebGL wants them, glTF does not turn pictures."""
    im = image.convert('RGBA')
    if flip:
        im = ImageOps.flip(im)
    with tempfile.TemporaryDirectory() as d:
        raw, out = Path(d, 'in.rgba'), Path(d, 'out.ktx2')
        raw.write_bytes(im.tobytes())
        subprocess.run(['node', str(HERE / 'ktx2_encode.mjs'), ENCODER, str(raw), str(out), str(im.width), str(im.height), kind, str(quality)], check=True, stdout=subprocess.DEVNULL)
        return out.read_bytes()


def kinds_of(doc):
    """What each picture of a glTF file is used for."""
    kind = {}
    for m in doc['materials']:
        p = m.get('pbrMetallicRoughness', {})
        for t, k in ((p.get('baseColorTexture'), 'colour'), (m.get('emissiveTexture'), 'colour'), (m.get('normalTexture'), 'normal'),
                     (p.get('metallicRoughnessTexture'), 'values'), (m.get('occlusionTexture'), 'values')):
            if t:
                kind[doc['textures'][t['index']]['source']] = k
    return kind


def pack_glb(data):
    n = struct.unpack_from('<I', data, 12)[0]
    doc, body = json.loads(data[20:20 + n]), data[28 + n:]
    kind = kinds_of(doc)
    views = [body[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in doc['bufferViews']]
    for i, im in enumerate(doc['images']):
        views[im['bufferView']] = ktx2(Image.open(io.BytesIO(views[im['bufferView']])), kind[i], 140)
        im['mimeType'] = 'image/ktx2'
    for t in doc['textures']:
        t['extensions'] = {'KHR_texture_basisu': {'source': t.pop('source')}}
    for key in ('extensionsUsed', 'extensionsRequired'):
        doc[key] = sorted({*doc.get(key, []), 'KHR_texture_basisu'})
    body = b''
    for v, b in zip(doc['bufferViews'], views):
        body += b'\0' * (-len(body) % 4)
        v['byteOffset'], v['byteLength'] = len(body), len(b)
        body += b
    body += b'\0' * (-len(body) % 4)
    doc['buffers'][0]['byteLength'] = len(body)
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    return struct.pack('<4sIII4s', b'glTF', 2, 28 + len(text) + len(body), len(text), b'JSON') + text + struct.pack('<I4s', len(body), b'BIN\0') + body


for f in sorted((SRC / 'textures').glob('*.jpg')) + sorted((SRC / 'props').glob('*.glb')):
    if only and f.stem not in only:
        continue
    if f.suffix == '.jpg':
        kind = {'diff': 'colour', 'nor': 'normal', 'arm': 'values'}[f.stem.split('_')[1]]
        out, data = OUT / 'textures' / (f.stem + '.ktx2'), ktx2(Image.open(f), kind, 220, flip=True)
    else:
        out, data = OUT / 'props' / f.name, pack_glb(f.read_bytes())
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)
    print(f'{out.name}: {f.stat().st_size} -> {len(data)} bytes')
