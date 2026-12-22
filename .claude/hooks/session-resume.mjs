// SessionStart hook: prints a short project state report (about 8 lines).
// Offline by design: it reads local git refs only, so it is fast and cannot hang on the network.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ITEM = /^(\s*)- \[([ xX])\]\s+(.*)$/;
const ID = /^(\d+[a-z]?\.\d+[a-z]?)\b/;

export function parseRoadmap(text) {
  const items = [];
  let stage = '';
  for (const line of text.split(/\r?\n/)) {
    const h = /^##\s+(.*)$/.exec(line);
    if (h) { stage = h[1].trim(); continue; }
    const m = ITEM.exec(line);
    if (!m) continue;
    const id = ID.exec(m[3]);
    items.push({ stage, indent: m[1].length, done: m[2] !== ' ', text: m[3].trim(), id: id ? id[1] : null });
  }
  // A parent whose sub-items are listed below it is represented by those sub-items.
  return items.filter((it, i) => !(items[i + 1] && items[i + 1].stage === it.stage && items[i + 1].indent > it.indent && !it.done));
}

const split = (id) => { const m = /^(\d+[a-z]?)\.(\d+)/.exec(id); return m ? [m[1], Number(m[2])] : [null, 0]; };

// The ROADMAP can state an order that differs from the file order, e.g.
// "Order: **1b.2 first, then 1c.1–1c.3, then 1b.3 onwards.**"
export function nextItem(text) {
  const items = parseRoadmap(text);
  const open = items.filter((i) => !i.done);
  const order = /\bOrder:\s*\*\*([\s\S]*?)\*\*/.exec(text);
  if (order) {
    const token = /(\d+[a-z]?\.\d+)[a-z]?(?:\s*[–—-]\s*(\d+[a-z]?\.\d+))?(\s+onwards)?/g;
    for (const m of order[1].matchAll(token)) {
      const [stage, from] = split(m[1]);
      const to = m[2] ? split(m[2])[1] : m[3] ? Infinity : from;
      const hit = open.find((i) => { if (!i.id) return false; const [s, n] = split(i.id); return s === stage && n >= from && n <= to; });
      if (hit) return { item: hit, basis: 'stated ROADMAP order' };
    }
  }
  return { item: open[0] || null, basis: 'file order' };
}

const short = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

export function report(cwd) {
  const git = (...a) => { try { return execFileSync('git', a, { cwd, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  if (git('rev-parse', '--git-dir') === null) return 'Project state: this folder is not a git repository (or git is not installed).';
  const url = git('remote', 'get-url', 'origin') || '';
  const repo = (/([^/:]+\/[^/]+?)(?:\.git)?$/.exec(url) || [])[1] || '(no origin)';
  const dirty = (git('status', '--porcelain') || '').split('\n').filter(Boolean).length;
  const out = [
    'Project state (local refs; run `git fetch origin` for the latest):',
    `- Repository: ${repo}`,
    `- Branch: ${git('branch', '--show-current') || '(detached HEAD)'}`,
    `- Commit: ${short(git('log', '-1', '--format=%h %s (%cs)') || '(none)', 110)}`,
    `- Working tree: ${dirty ? dirty + ' uncommitted change(s)' : 'clean'}`,
  ];
  let text = null; let from = '';
  for (const ref of ['origin/develop', 'develop']) { text = git('show', `${ref}:ROADMAP.md`); if (text) { from = ref; break; } }
  if (!text) { try { text = readFileSync(join(cwd, 'ROADMAP.md'), 'utf8'); from = 'working tree'; } catch { /* reported below */ } }
  if (!text) return [...out, '- ROADMAP: not available locally. Run `git fetch origin develop`, then read ROADMAP.md on develop.'].join('\n');
  const { item, basis } = nextItem(text);
  if (!item) return [...out, `- ROADMAP (${from}): no unchecked item found.`].join('\n');
  return [...out, `- ROADMAP position (${from}): ${short(item.stage, 110)}`, `- Next unchecked item (${basis}): ${short(item.text.replace(/\*\*/g, ''), 170)}`].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(report(process.env.CLAUDE_PROJECT_DIR || process.cwd()));
}
