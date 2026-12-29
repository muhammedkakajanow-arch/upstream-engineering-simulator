// Compressed surface pictures (ROADMAP 1h.9d): read with the real transcoder of three.js.
import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as THREE from 'three';
import { fill, targetFor, transcode, twin } from '../src/core/ktx2.js';
import { planOf } from '../src/core/loadPlan.js';
import { plainInvokers } from '../tools/basis_plain.mjs';

const dir = new URL('../public/assets3d/textures/', import.meta.url);
const files = readdirSync(dir), read = (f) => new Uint8Array(readFileSync(new URL(f, dir)));
const etc = targetFor((e) => e === 'WEBGL_compressed_texture_etc');
let M;
beforeAll(async () => {
  // three.js ships it as a classic script inside of a package of modules: node cannot import it, vite can
  const lib = new URL('../node_modules/three/examples/jsm/libs/basis/', import.meta.url), module = { exports: {} };
  new Function('module', 'exports', 'require', '__filename', '__dirname', plainInvokers(readFileSync(new URL('basis_transcoder.js', lib), 'utf8')))(module, module.exports, createRequire(import.meta.url), lib.pathname + 'basis_transcoder.js', lib.pathname);
  M = await module.exports({ wasmBinary: readFileSync(new URL('basis_transcoder.wasm', lib)) });
  M.initializeBasis();
}, 30000);

describe('the format for the graphics card', () => {
  it('is what the card offers: ETC2 on phones, BC on desktops, plain pixels where there is nothing', () => {
    expect(etc.plain[1]).toBe(THREE.RGB_ETC2_Format);
    expect(etc.alpha[1]).toBe(THREE.RGBA_ETC2_EAC_Format);
    expect(targetFor(() => true)).toBe(etc);
    expect(targetFor((e) => /bptc|s3tc/.test(e)).plain[1]).toBe(THREE.RGBA_BPTC_Format);
    expect(targetFor((e) => /s3tc/.test(e)).plain[1]).toBe(THREE.RGB_S3TC_DXT1_Format);
    expect(targetFor((e) => e === 'WEBGL_compressed_texture_s3tc').ext).toBe('none'); // colours need the sRGB kind as well
    expect(targetFor(() => false).plain[1]).toBe(THREE.RGBAFormat);
  });
});

describe('the surface pictures', () => {
  it('are there for every surface of both plans, and nothing else', () => {
    const want = new Set(['onshore', 'offshore'].flatMap((e) => planOf(e).files).filter((f) => f.startsWith('textures/')).map((f) => f.slice(9)));
    expect(files.sort()).toEqual([...want].sort());
  });
  it('can all be read, with every smaller size, in an eighth of the memory', () => {
    for (const f of files) {
      const p = transcode(M, read(f), etc);
      expect([f, p.width, p.height, p.mipmaps.length]).toEqual([f, 1024, 1024, 11]);
      expect(p.mipmaps.at(-1)).toMatchObject({ width: 1, height: 1 });
      expect(p.mipmaps.reduce((s, m) => s + m.data.length, 0)).toBeLessThan((1024 * 1024 * 4 * 4) / 3 / 7.9);
    }
  });
  it('look like the pictures they were made from', () => {
    const p = transcode(M, read('floor_diff.ktx2'), targetFor(() => false)); // plain pixels
    expect(p.format).toBe(THREE.RGBAFormat);
    const small = p.mipmaps.at(-1).data;
    [114, 110, 102].forEach((v, c) => expect(Math.abs(small[c] - v)).toBeLessThan(10)); // mean colour of assets/textures/floor_diff.jpg
    // the relief: straight up on the whole
    const n = transcode(M, read('paint_nor.ktx2'), targetFor(() => false)).mipmaps.at(-1).data;
    expect(Math.abs(n[0] - 128)).toBeLessThan(8);
    expect(n[2]).toBeGreaterThan(235);
  });
  it('leave out the largest sizes for a weaker device', () => {
    const p = transcode(M, read('paint_nor.ktx2'), etc, 1);
    expect([p.width, p.height, p.mipmaps.length]).toEqual([512, 512, 10]);
  });
  it('need no program text made at run time, which a strict page forbids', () => {
    const code = readFileSync(new URL('../node_modules/three/examples/jsm/libs/basis/basis_transcoder.js', import.meta.url), 'utf8');
    expect(/newFunc\(Function|\beval\(|new Function/.test(plainInvokers(code))).toBe(false);
    expect(() => plainInvokers('something else')).toThrow(/changed/);
    expect(() => new M.KTX2File()).toThrow();
    const f = new M.KTX2File(read('paint_nor.ktx2'));
    expect(() => f.getImageLevelInfo(0)).toThrow(/arguments/);
    f.close(); f.delete();
  });
  it('refuse a file that is something else', () => {
    expect(() => transcode(M, new Uint8Array(200), etc)).toThrow(/KTX2/);
  });
  it('have their originals and the source in the register', () => {
    const list = readFileSync(new URL('../assets/LICENSES.md', import.meta.url), 'utf8');
    for (const f of files) {
      expect(existsSync(new URL('../assets/textures/' + f.replace('ktx2', 'jpg'), import.meta.url)), f).toBe(true);
      expect(list).toContain('`textures/' + f.split('_')[0] + '_*`');
    }
  });
});

describe('textures in use', () => {
  it('share one picture and keep their own repeat', () => {
    const a = new THREE.Texture({ width: 1, height: 1 }), b = twin(a);
    b.repeat.set(5, 5);
    const p = transcode(M, read('paint_nor.ktx2'), etc);
    for (const t of [a, b]) fill(t, p);
    expect(b.source).toBe(a.source);
    expect(a.repeat.x).toBe(1);
    for (const t of [a, b, twin(b)]) expect([t.isCompressedTexture, t.format, t.mipmaps.length, t.generateMipmaps, t.flipY]).toEqual([true, THREE.RGB_ETC2_Format, 11, false, false]);
  });
});

describe('the props', () => {
  const props = new URL('../public/assets3d/props/', import.meta.url);
  const open = (f) => { const b = readFileSync(new URL(f, props)), n = b.readUInt32LE(12); return { doc: JSON.parse(b.subarray(20, 20 + n)), body: b.subarray(28 + n), size: b.length, said: b.readUInt32LE(8) }; };
  it('carry compressed pictures that can be read', () => {
    for (const f of readdirSync(props)) {
      const { doc, body, size, said } = open(f);
      expect(said).toBe(size);
      expect(doc.extensionsRequired).toContain('KHR_texture_basisu');
      for (const t of doc.textures) expect(doc.images[t.extensions.KHR_texture_basisu.source].mimeType).toBe('image/ktx2');
      for (const im of doc.images) {
        const v = doc.bufferViews[im.bufferView], p = transcode(M, new Uint8Array(body.subarray(v.byteOffset, v.byteOffset + v.byteLength)), etc);
        expect([p.width, p.mipmaps.length]).toEqual([512, 10]);
      }
    }
  });
  it('are the same models as before: only the pictures changed', () => {
    const plain = (d) => JSON.stringify([d.meshes, d.materials, d.nodes, d.accessors, d.samplers]);
    for (const f of readdirSync(props)) {
      const b = readFileSync(new URL('../assets/props/' + f, import.meta.url)), was = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
      expect(plain(open(f).doc), f).toBe(plain(was));
    }
  });
});
