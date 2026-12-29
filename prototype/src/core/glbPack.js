// Triangle lists of the models, stored so that the app package gets smaller (ROADMAP 1h.9d). A list names
// the corners of the triangles one after the other: 5201, 5202, 5203, 5202 ... A zip archive finds nothing
// to save in that. The differences 1, 1, -1 ... repeat all the time: a quarter of the size.
// vite.config.js packs the models while building; the files in public/ stay ordinary GLB files, and so does
// everything that reads them there. A packed file begins with 'glTD', so no other program reads it by mistake.
const GLB = 0x46546C67, PACKED = 0x44546C67; // 'glTF', 'glTD'
const WORD = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array };

/** Views of all triangle lists in the file (each one once), as typed arrays over `bytes`. */
function lists(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = v.getUint32(12, true), out = new Map();
  const doc = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + n))), start = bytes.byteOffset + 28 + n;
  for (const m of doc.meshes || []) for (const p of m.primitives) {
    if (p.indices === undefined || out.has(p.indices)) continue;
    const a = doc.accessors[p.indices], view = doc.bufferViews[a.bufferView], at = start + (view.byteOffset || 0) + (a.byteOffset || 0);
    out.set(p.indices, new WORD[a.componentType](bytes.buffer, at, a.count));
  }
  // two lists over the same bytes would be changed twice
  const seen = new Set();
  return [...out.values()].filter((l) => !seen.has(l.byteOffset) && seen.add(l.byteOffset));
}
const mark = (bytes, m) => new DataView(bytes.buffer, bytes.byteOffset, 4).setUint32(0, m, true);
export const isPacked = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true) === PACKED;

/** Both change the bytes (Uint8Array of a whole GLB file) in place and return them. The size stays. */
export function packGlb(bytes) {
  if (new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true) !== GLB) throw new Error('not a GLB file');
  for (const l of lists(bytes)) for (let i = l.length - 1; i > 0; i--) l[i] -= l[i - 1]; // wraps around, and back again
  mark(bytes, PACKED);
  return bytes;
}
export function unpackGlb(bytes) {
  if (!isPacked(bytes)) return bytes;
  for (const l of lists(bytes)) for (let i = 1; i < l.length; i++) l[i] += l[i - 1];
  mark(bytes, GLB);
  return bytes;
}
