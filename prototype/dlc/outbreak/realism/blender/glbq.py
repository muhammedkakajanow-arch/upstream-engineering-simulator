"""Smaller GLB files: normals and colours as bytes."""
import json
import struct

import numpy as np


def quantize(path):
    """Normals and colours as bytes (KHR_mesh_quantization, which three.js reads): a third of the size of floats."""
    data = open(path, 'rb').read()
    n = struct.unpack('<I', data[12:16])[0]
    doc = json.loads(data[20:20 + n])
    binary = data[28 + n:]
    views, acc = doc['bufferViews'], doc['accessors']
    kind = {a: name for m in doc['meshes'] for p in m['primitives'] for name, a in p['attributes'].items()}
    chunks, offset = {}, 0
    for i, a in enumerate(acc):
        view = views[a['bufferView']]
        width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        dtype = {5121: '<u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        item = np.dtype(dtype).itemsize * width
        stride = view.get('byteStride', item)
        start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
        raw = b''.join(binary[start + k * stride:start + k * stride + item] for k in range(a['count']))
        values = np.frombuffer(raw, dtype).reshape(a['count'], width)
        name = kind.get(i, '')
        step = None
        if name == 'NORMAL':
            packed = np.zeros((a['count'], 4), np.int8)
            packed[:, :3] = np.round(np.clip(values, -1, 1) * 127)
            raw, step, a['componentType'], a['normalized'] = packed.tobytes(), 4, 5120, True
        elif name.startswith('COLOR'):
            top = {5121: 255, 5123: 65535, 5126: 1}[a['componentType']]
            packed = np.full((a['count'], 4), 255, np.uint8)
            packed[:, :width] = np.round(np.clip(values / top, 0, 1) * 255)
            raw, step, a['componentType'], a['normalized'], a['type'] = packed.tobytes(), 4, 5121, True, 'VEC4'
        elif width > 1:
            step = item
        a.pop('byteOffset', None)
        target = view.get('target')
        a['bufferView'] = len(chunks)
        chunks[len(chunks)] = (raw, step, target)
    for image in doc.get('images', []):  # pictures carried inside the file stay as they are
        view = views[image['bufferView']]
        start = view.get('byteOffset', 0)
        image['bufferView'] = len(chunks)
        chunks[len(chunks)] = (binary[start:start + view['byteLength']], None, None)
    body, doc['bufferViews'] = b'', []
    for raw, step, target in chunks.values():
        v = {'buffer': 0, 'byteOffset': len(body), 'byteLength': len(raw)}
        if step and target == 34962:
            v['byteStride'] = step
        if target:
            v['target'] = target
        doc['bufferViews'].append(v)
        body += raw + b'\0' * (-len(raw) % 4)
    doc['buffers'] = [{'byteLength': len(body)}]
    for key in ('extensionsUsed', 'extensionsRequired'):
        doc[key] = sorted(set(doc.get(key, [])) | {'KHR_mesh_quantization'})
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(body)) + struct.pack('<II', len(text), 0x4E4F534A) + text + struct.pack('<II', len(body), 0x004E4942) + body)
