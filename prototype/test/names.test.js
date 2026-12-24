// A name that is used but never declared or imported fails only when that line runs in the browser
// (the search did so once after an import was moved). This looks for such names in every program file.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseAst } from 'rollup/parseAst';

const root = new URL('../src/', import.meta.url);
const files = readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.js'));

/** Names used in a file that are declared nowhere in it. Scopes are not told apart: enough to find a lost import. */
export function strangers(code) {
  const own = new Set(), used = new Set();
  const bind = (p) => {
    if (!p) return;
    if (p.type === 'Identifier') own.add(p.name);
    else if (p.type === 'ObjectPattern') p.properties.forEach((x) => bind(x.value || x.argument));
    else if (p.type === 'ArrayPattern') p.elements.forEach(bind);
    else if (p.type === 'AssignmentPattern') bind(p.left);
    else if (p.type === 'RestElement') bind(p.argument);
  };
  const walk = (n) => {
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'Identifier') { used.add(n.name); return; }
    if (n.type === 'VariableDeclarator') bind(n.id);
    if (/Function/.test(n.type)) { bind(n.id); n.params.forEach(bind); }
    if (/^Class/.test(n.type)) bind(n.id);
    if (n.type === 'CatchClause') bind(n.param);
    if (/^Import.*Specifier$/.test(n.type)) { own.add(n.local.name); return; }
    if (n.type === 'ExportSpecifier' || n.type === 'MetaProperty') return;
    for (const [k, v] of Object.entries(n)) {
      if (k === 'label' || (k === 'property' && !n.computed) || (k === 'key' && !n.computed)) continue;
      walk(v);
    }
  };
  walk(parseAst(code).body);
  return [...used].filter((x) => !own.has(x));
}

// what a browser (or the bundler) provides
const GIVEN = new Set(Object.getOwnPropertyNames(globalThis).concat(['undefined', 'arguments', 'window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'requestAnimationFrame',
  'cancelAnimationFrame', 'getComputedStyle', 'matchMedia', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'Image', 'Audio', 'AudioContext', 'webkitAudioContext', 'speechSynthesis', 'SpeechSynthesisUtterance',
  'ResizeObserver', 'HTMLElement', 'Node', 'CustomEvent', 'addEventListener', 'removeEventListener', 'createImageBitmap', 'ImageData', 'OffscreenCanvas', 'indexedDB', 'caches', 'self', 'screen', 'visualViewport']));

describe('names in the program', () => {
  it('finds a lost import', () => {
    expect(strangers('import { a } from "./a.js"; const f = ({ b, c: [d] }, ...e) => a + b + d + e.length + LOST[b].x; f({ key: 1 });')).toEqual(['LOST']);
  });
  it('every name is declared, imported or given by the browser', () => {
    expect(files.length).toBeGreaterThan(80);
    const lost = files.flatMap((f) => strangers(readFileSync(new URL(f, root), 'utf8')).filter((x) => !GIVEN.has(x)).map((x) => f + ': ' + x));
    expect(lost).toEqual([]);
  });
});
