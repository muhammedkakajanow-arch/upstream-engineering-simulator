// Run: node --test .claude/hooks/tests/hooks.test.mjs   (no dependencies)
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from '../branch-safety.mjs';
import { nextItem, report } from '../session-resume.mjs';

let root, repo, other;
const git = (dir, ...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const put = (p, s = 'x\n') => { const f = join(repo, p); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, s); };
const ROADMAP = `# R
## Stage 1b — Realism
- [x] 1b.1 Parent:
  - [x] 1b.1a Done
- [x] 1b.2 Done
- [ ] 1b.3 Lighting
## Stage 1c — Learning
Order: **1b.2 first, then 1c.1–1c.3, then 1b.3 onwards.** Text.
- [x] 1c.1 Done
- [ ] 1c.2 Tour
- [ ] 1c.3 Game
## Stage 2 — Kernel (needs Gate A)
- [ ] Kernel state store
`;

before(() => {
  root = realpathSync.native(mkdtempSync(join(tmpdir(), 'hook-')));
  repo = join(root, 'work tree'); other = join(root, 'other');
  git(root, 'init', '-q', '--bare', '-b', 'main', 'upstream-engineering-simulator.git');
  git(root, 'init', '-q', '-b', 'main', repo);
  git(root, 'init', '-q', '-b', 'main', other);
  for (const d of [repo, other]) { git(d, 'config', 'user.email', 't@example.com'); git(d, 'config', 'user.name', 't'); git(d, 'config', 'commit.gpgsign', 'false'); }
  put('ROADMAP.md', ROADMAP); put('00_GOVERNANCE/reg.md'); put('prototype/src/a.js'); put('prototype/src/b.js');
  put('prototype/public/assets3d/models/rig_main.glb'); put('.gitignore', 'dist/\n');
  git(repo, 'add', '-A'); git(repo, 'commit', '-qm', 'init');
  git(repo, 'remote', 'add', 'origin', join(root, 'upstream-engineering-simulator.git'));
  git(repo, 'branch', 'develop'); git(repo, 'push', '-q', 'origin', 'main', 'develop');
});
after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));

const on = (b) => git(repo, 'switch', '-q', b);
const verdict = (cmd, cwd = repo, run) => check(cmd, cwd, repo, run)?.decision ?? 'pass';
const table = (rows) => { for (const [want, cmd] of rows) assert.equal(verdict(cmd), want, cmd); };

test('on main: commits, merges and pushes are denied; reading is allowed', () => {
  on('main');
  table([
    ['deny', 'git commit -m "x"'], ['deny', 'git add -A && git commit -m "x"'], ['deny', 'git merge develop'],
    ['deny', 'git pull origin develop'], ['deny', 'git push'], ['deny', 'git push origin HEAD'], ['deny', 'bash -c "git commit -m x"'],
    ['deny', 'git switch develop && git switch main && git commit -m x'],
    ['pass', 'git log main'], ['pass', 'git diff main..develop'], ['pass', 'git show origin/main:README.md'], ['pass', 'git pull --ff-only origin main'],
    ['pass', 'git merge --ff-only origin/main'], ['pass', 'git switch -c feat/x origin/develop'],
    ['pass', 'git switch -c feat/x origin/develop && git commit -m "x" && git push -u origin feat/x'],
  ]);
});

test('on develop: normal work passes; main and force-push are denied', () => {
  on('develop');
  table([
    ['pass', 'git commit -m "never git push --force origin main"'], ['pass', 'git push -u origin feat/x'], ['pass', 'git push origin develop'],
    ['pass', 'git merge feat/x'], ['pass', 'git fetch origin main'], ['pass', 'git branch -d feat/x'], ['pass', 'git status 2>&1 | head'],
    ['pass', 'git commit -m "$(cat <<\'EOF\'\nTitle\n\ngit push --force origin main; rm -rf .git\nEOF\n)"'],
    ['pass', 'git push origin feat/main-menu'], ['pass', 'echo "git push origin main"'], ['pass', 'npm test && npm run build'],
    ['deny', 'git push origin main'], ['deny', 'git push origin HEAD:main'], ['deny', 'git push origin HEAD:refs/heads/main'], ['deny', 'git -c a.b=c push origin develop:main'],
    ['deny', 'git push --force'], ['deny', 'git push -f origin feat/x'], ['deny', 'git push --force-with-lease origin feat/x'], ['deny', 'git push origin +feat/x'], ['deny', 'git push -uf origin feat/x'],
    ['deny', 'git push --all'], ['deny', 'git push --mirror'], ['deny', 'git push origin :main'], ['deny', 'git branch -D develop'], ['deny', 'git branch -f main HEAD~1'], ['deny', 'git update-ref refs/heads/main HEAD'],
    ['ask', 'git push origin --delete feat/x'], ['ask', 'git push origin :feat/x'], ['ask', 'git clean -fd'], ['pass', 'git clean -nd'], ['ask', 'git filter-branch --all'],
  ]);
});

test('destructive resets ask only when something would be lost', () => {
  on('develop');
  assert.equal(verdict('git reset --hard origin/develop'), 'pass');
  assert.equal(verdict('git reset HEAD~1'), 'pass');
  put('prototype/src/a.js', 'changed\n');
  for (const c of ['git reset --hard', 'git checkout -- .', 'git restore .', 'git checkout -f main']) assert.equal(verdict(c), 'ask', c);
  assert.equal(verdict('git restore prototype/src/a.js'), 'pass');
  git(repo, 'checkout', '--', '.');
  git(repo, 'switch', '-qc', 'feat/local'); git(repo, 'commit', '-q', '--allow-empty', '-m', 'local');
  assert.equal(verdict('git reset --hard origin/develop'), 'ask');
  on('develop');
  assert.equal(verdict('git branch -D feat/local'), 'ask');
  git(repo, 'branch', '-D', 'feat/local');
});

test('deleting approved files asks; build output and other folders pass', () => {
  on('develop');
  table([
    ['ask', 'rm -rf 00_GOVERNANCE'], ['ask', 'rm "00_GOVERNANCE/reg.md"'], ['ask', 'rm -rf .git'], ['ask', 'rm -rf .'], ['ask', 'rm ROADMAP.md'], ['ask', 'rm -rf prototype/src'],
    ['ask', 'rm prototype/public/assets3d/models/rig_main.glb'], ['ask', 'cd prototype && rm -r public'], ['ask', 'git rm -r 00_GOVERNANCE'], ['ask', 'mv ROADMAP.md old.md'], ['ask', 'Remove-Item -Recurse prototype/src'],
    ['pass', 'rm -rf prototype/dist prototype/node_modules'], ['pass', 'rm prototype/src/a.js'], ['pass', 'git rm --cached ROADMAP.md'], ['pass', `rm -rf "${join(root, 'other').replace(/\\/g, '/')}"`],
  ]);
});

test('GitHub API merges are checked against the PR target branch', () => {
  on('develop');
  const gh = (target) => (p, a, o) => { if (p !== 'gh') return execFileSync(p, a, o); if (!target) throw new Error('offline'); return target; };
  const url = 'repos/o/upstream-engineering-simulator';
  const merge = `gh api -X PUT ${url}/pulls/8/merge`;
  assert.equal(verdict(merge, repo, gh('main')), 'deny');
  assert.equal(verdict(merge, repo, gh('develop')), 'pass');
  assert.equal(verdict(merge, repo, gh(null)), 'ask');
  assert.equal(verdict('gh pr merge 8 --squash', repo, gh('main')), 'deny');
  assert.equal(verdict(`gh api -X PUT ${url}/pulls/$N/merge`, repo, gh('develop')), 'deny');
  table([
    ['deny', `gh api -X PATCH ${url}/git/refs/heads/main -f sha=1`], ['ask', `gh api -X DELETE ${url}/git/refs/heads/feat/x`], ['deny', `gh api -X PUT ${url}/contents/a.md -f message=x`],
    ['pass', `gh api -X PUT ${url}/contents/a.md -f message=x -f branch=feat/x`], ['pass', `gh api ${url}/pulls -f base=develop -f head=feat/x -f title=t`], ['pass', `gh api ${url}/pulls/8`],
  ]);
});

test('other repositories are not affected', () => { assert.equal(verdict('git commit -m x', other), 'pass'); });

test('hook process: JSON in, JSON out; a broken input asks instead of failing silently', () => {
  on('develop');
  const script = fileURLToPath(new URL('../branch-safety.mjs', import.meta.url));
  const go = (input) => spawnSync(process.execPath, [script], { input, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: repo } });
  const out = go(JSON.stringify({ tool_name: 'Bash', cwd: repo, tool_input: { command: 'git push origin main' } }));
  assert.equal(out.status, 0); assert.equal(JSON.parse(out.stdout).hookSpecificOutput.permissionDecision, 'deny');
  assert.equal(go(JSON.stringify({ tool_name: 'Bash', cwd: repo, tool_input: { command: 'npm test' } })).stdout, '');
  assert.equal(JSON.parse(go('not json').stdout).hookSpecificOutput.permissionDecision, 'ask');
});

test('session-resume follows the stated ROADMAP order and stays short', () => {
  assert.match(nextItem(ROADMAP).item.text, /^1c\.2/);
  const later = ROADMAP.replace('[ ] 1c.2', '[x] 1c.2').replace('[ ] 1c.3', '[x] 1c.3');
  assert.match(nextItem(later).item.text, /^1b\.3/);
  assert.match(nextItem(later.replace('[ ] 1b.3', '[x] 1b.3')).item.text, /^Kernel/);
  assert.equal(nextItem('- [x] done').item, null);
  on('main');
  const r = report(repo);
  assert.match(r, /Branch: main/); assert.match(r, /1c\.2 Tour/); assert.ok(r.split('\n').length <= 8);
});
