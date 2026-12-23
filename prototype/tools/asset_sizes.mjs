// Writes src/core/assetSizes.json: the size of every runtime asset, used for honest loading
// progress. Run after any change in public/assets3d:   node tools/asset_sizes.mjs
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public/assets3d/', import.meta.url));
export function assetSizes(dir = root) {
  const out = {};
  const walk = (d) => { for (const e of readdirSync(dir + d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { if (e.isDirectory()) walk(d + e.name + '/'); else if (/\.(glb|bin|json|jpg|webp|ktx2|hdr)$/.test(e.name)) out[d + e.name] = statSync(dir + d + e.name).size; } };
  walk('');
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = assetSizes();
  writeFileSync(fileURLToPath(new URL('../src/core/assetSizes.json', import.meta.url)), JSON.stringify(s, null, 1) + '\n');
  console.log(Object.keys(s).length + ' files, ' + (Object.values(s).reduce((a, b) => a + b, 0) / 1e6).toFixed(1) + ' MB');
}
