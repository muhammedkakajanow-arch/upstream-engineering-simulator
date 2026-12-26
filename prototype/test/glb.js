// Reads the parts of a GLB file for the tests: every node with its place, its material and its points.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ASSETS = fileURLToPath(new URL('../public/assets3d/', import.meta.url));
const READ = { 5120: ['readInt8', 1, 127], 5121: ['readUInt8', 1, 255], 5123: ['readUInt16LE', 2, 65535], 5125: ['readUInt32LE', 4, 1], 5126: ['readFloatLE', 4, 1] };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

export function readGlb(file) {
  const buf = readFileSync(ASSETS + file);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error(file + ' is not a GLB file');
  const n = buf.readUInt32LE(12);
  const doc = JSON.parse(buf.subarray(20, 20 + n).toString('utf8'));
  const bin = buf.subarray(28 + n);
  const rows = (i) => {
    const a = doc.accessors[i], v = doc.bufferViews[a.bufferView];
    const [read, size, max] = READ[a.componentType], w = WIDTH[a.type], step = v.byteStride || w * size, at = (v.byteOffset || 0) + (a.byteOffset || 0);
    return Array.from({ length: a.count }, (_, r) => Array.from({ length: w }, (_, c) => bin[read](at + r * step + c * size) / (a.normalized ? max : 1)));
  };
  const nodes = [];
  const walk = (i, base, parent) => {
    const nd = doc.nodes[i], at = (nd.translation || [0, 0, 0]).map((v, k) => v + base[k]), prim = doc.meshes[nd.mesh].primitives[0];
    nodes.push({ ...nd, at, parent, prim, id: nd.name.split('__')[0], mat: nd.name.split('__')[1], points: () => rows(prim.attributes.POSITION).map((p) => p.map((v, k) => v + at[k])) });
    for (const c of nd.children || []) walk(c, at, nd.name);
  };
  for (const r of doc.scenes[0].nodes) walk(r, [0, 0, 0], null);
  return { doc, rows, nodes };
}
