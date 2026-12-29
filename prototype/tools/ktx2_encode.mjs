// One picture (raw RGBA) to a KTX2 file with all its smaller levels. Called by tools/pack_textures.py.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [folder, from, to, width, height, kind, quality] = process.argv.slice(2);
const { encodeToKTX2 } = await import(pathToFileURL(join(resolve(folder), 'node_modules/ktx2-encoder/dist/node/index.js')).href);
const data = new Uint8Array(readFileSync(from)), colour = kind === 'colour';
writeFileSync(to, await encodeToKTX2(data, {
  isKTX2File: true, isUASTC: false, generateMipmap: true, qualityLevel: +quality, compressionLevel: 2,
  isPerceptual: colour, isSetKTX2SRGBTransferFunc: colour, isNormalMap: kind === 'normal',
  imageDecoder: async () => ({ width: +width, height: +height, data }),
}));
