// Compressed surface pictures (ROADMAP 1h.9d). A .ktx2 file (Basis Universal, ETC1S) is turned into the
// format that this graphics card reads directly. Such a picture stays compressed on the card: a surface of
// 1024 x 1024 pixels takes 0.7 MB there and not 5.3 MB, and the card has less to fetch for every pixel.
// The transcoder (Apache 2.0) comes with three.js. It is loaded with the first picture, not with the app.
// tools/pack_textures.mjs makes the files. Nothing here knows about the scene.
import * as THREE from 'three';
import wasmUrl from 'three/examples/jsm/libs/basis/basis_transcoder.wasm?url';
import { fetchAsset } from './fetchAsset.js';

// numbers of the transcoder for its target formats
const ETC1 = 0, ETC2_RGBA = 1, BC1 = 2, BC3 = 3, BC7 = 6, ASTC = 10, RGBA32 = 13;
// Phones offer ETC2 (part of OpenGL ES 3), desktop cards BC7 or BC1/BC3.
const TARGETS = [
  { ext: 'WEBGL_compressed_texture_etc', plain: [ETC1, THREE.RGB_ETC2_Format], alpha: [ETC2_RGBA, THREE.RGBA_ETC2_EAC_Format] },
  { ext: 'EXT_texture_compression_bptc', plain: [BC7, THREE.RGBA_BPTC_Format], alpha: [BC7, THREE.RGBA_BPTC_Format] },
  { ext: 'WEBGL_compressed_texture_s3tc', also: 'WEBGL_compressed_texture_s3tc_srgb', plain: [BC1, THREE.RGB_S3TC_DXT1_Format], alpha: [BC3, THREE.RGBA_S3TC_DXT5_Format] },
  { ext: 'WEBGL_compressed_texture_astc', plain: [ASTC, THREE.RGBA_ASTC_4x4_Format], alpha: [ASTC, THREE.RGBA_ASTC_4x4_Format] },
];
const PLAIN = { ext: 'none', plain: [RGBA32, THREE.RGBAFormat], alpha: [RGBA32, THREE.RGBAFormat] }; // no compressed format at all

/** has(name): does the graphics card offer this extension? */
export const targetFor = (has) => TARGETS.find((t) => has(t.ext) && (!t.also || has(t.also))) || PLAIN;

/** Pictures of one file, large to small: { width, height, format, mipmaps }. skip: leave out the largest ones. */
export function transcode(M, bytes, target, skip = 0) {
  const file = new M.KTX2File(bytes);
  try {
    if (!file.isValid()) throw new Error('not a KTX2 file');
    const [to, format] = file.getHasAlpha() ? target.alpha : target.plain, levels = file.getLevels(), mipmaps = [];
    if (!file.startTranscoding()) throw new Error('KTX2: cannot be read');
    for (let l = Math.min(skip, levels - 1); l < levels; l++) {
      const { origWidth: width, origHeight: height } = file.getImageLevelInfo(l, 0, 0);
      const data = new Uint8Array(file.getImageTranscodedSizeInBytes(l, 0, 0, to));
      if (!file.transcodeImage(data, l, 0, 0, to, 0, -1, -1)) throw new Error('KTX2: level ' + l);
      mipmaps.push({ data, width, height });
    }
    return { width: mipmaps[0].width, height: mipmaps[0].height, format, mipmaps };
  } finally { file.close(); file.delete(); }
}

/** Puts the pictures into a texture that may be in use already. The caller disposes it first and uploads it after. */
export function fill(texture, p) {
  texture.isCompressedTexture = true;
  texture.format = p.format;
  texture.mipmaps = p.mipmaps;
  texture.generateMipmaps = false;
  texture.flipY = false; // compressed pictures cannot be turned while uploading; the files of the surfaces are turned already
  texture.image = { width: p.width, height: p.height };
  texture.needsUpdate = true;
  return texture;
}

/** A second texture with settings of its own; the picture is on the graphics card only once. */
export function twin(texture) {
  const t = texture.clone();
  if (texture.isCompressedTexture) t.isCompressedTexture = true; // not copied by three.js
  return t;
}

export function createKtx2({ renderer, scale = 1 }) {
  const skip = Math.max(0, Math.round(-Math.log2(scale)));
  let ready = null, target = null;
  const start = () => (ready ||= (async () => {
    const [{ default: BASIS }, wasmBinary] = await Promise.all([import('three/examples/jsm/libs/basis/basis_transcoder.js'), fetchAsset(wasmUrl)]);
    const M = await BASIS({ wasmBinary });
    M.initializeBasis();
    target = targetFor((e) => renderer.extensions.has(e));
    return M;
  })().catch((e) => { ready = null; throw e; }));
  const read = async (bytes) => transcode(await start(), new Uint8Array(bytes), target, skip);
  return {
    start, read,
    get target() { return target && target.ext; },
    /** What GLTFLoader asks for the pictures inside of a model (KHR_texture_basisu). */
    loader: {
      load(url, onLoad, onProgress, onError) {
        fetch(url).then((r) => r.arrayBuffer()).then(read).then((p) => onLoad(fill(new THREE.CompressedTexture(), p))).catch(onError);
      },
    },
  };
}
