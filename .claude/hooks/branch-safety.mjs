// PreToolUse hook (Bash / PowerShell): stops dangerous Git and delete commands.
//   deny = never allowed by the ROADMAP (commit, push or merge to main, force-push).
//   ask  = could lose work, so a person must confirm. An unattended run is refused.
// Everything else passes silently. This is a guard against accidents, not a security boundary:
// it reads the command text, so scripts, aliases and variables can hide an operation from it.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = 'upstream-engineering-simulator';
const isMain = (b) => /^(refs\/heads\/)?(main|master)$/.test(b || '');
const PROTECTED = [/^\.git$/, /^\.git\//, /^\d\d_[A-Z_]+(\/|$)/, /^(ROADMAP|README|CLAUDE)\.md$/, /^\.claude(\/|$)/,
  /^prototype$/, /^prototype\/(public|tools)$/, /^prototype\/public\/assets3d(\/|$)/, /^prototype\/tools\/blender(\/|$)/, /^prototype\/assets(\/|$)/];

// ---------------------------------------------------------------- shell text -> simple commands
export function parse(command) {
  const src = command.replace(/\\\r?\n/g, ' ').replace(/<<-?\s*(['"]?)([A-Za-z_]\w*)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2(?=\r?\n|$|\s*\))/g, '$3');
  const cmds = []; let words = []; let cur = null; let quote = null;
  const word = () => { if (cur !== null) words.push(cur); cur = null; };
  const end = () => { word(); if (words.length) cmds.push(words); words = []; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (quote === '"' && c === '\\' && /["\\$`]/.test(src[i + 1] || '')) cur += src[++i];
      else cur += c;
    } else if (c === '"' || c === "'") { quote = c; cur ??= ''; }
    else if (c === '\\' && i + 1 < src.length && /[\s"'\\$&;|()<>*?#]/.test(src[i + 1])) cur = (cur ?? '') + src[++i];
    else if (c === '#' && cur === null) { while (i + 1 < src.length && src[i + 1] !== '\n') i++; }
    else if (c === '&' && (src[i - 1] === '>' || src[i + 1] === '>')) cur = (cur ?? '') + c;
    else if (/[;&|\n()`]/.test(c)) end();
    else if (/\s/.test(c)) word();
    else cur = (cur ?? '') + c;
  }
  end();
  return cmds;
}

const SKIP = new Set(['sudo', 'command', 'time', 'nohup', 'exec', 'env', 'then', 'do', 'else', 'if', 'while', 'until', '!', '{', '&']);
function unwrap(words) {
  let w = words;
  while (w.length && (SKIP.has(w[0]) || /^[A-Za-z_]\w*=/.test(w[0]))) w = w.slice(1);
  if (w[0] === 'timeout') { w = w.slice(1); while (w.length && /^(-|\d)/.test(w[0])) w = w.slice(1); }
  return w;
}
const base = (p) => (p || '').replace(/\\/g, '/').split('/').pop().replace(/\.exe$/i, '').toLowerCase();
const winPath = (p) => (process.platform === 'win32' ? p.replace(/^\/([a-zA-Z])(?=\/|$)/, '$1:') : p);
const hasShort = (args, ch) => args.some((a) => /^-[A-Za-z]+$/.test(a) && a.includes(ch));

// ---------------------------------------------------------------- checks
export function check(command, cwd, project = cwd, run = execFileSync) {
  if (!/\b(git|gh|rm|rmdir|rd|del|erase|ri|unlink|mv|move|remove-item|move-item)\b/i.test(command)) return null;
  const sh = (prog, args, dir, timeout = 5000) => {
    try { return String(run(prog, args, { cwd: dir, encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'ignore'] })).trim(); } catch { return null; }
  };
  const git = (dir, ...a) => sh('git', a, dir);
  let dir = cwd; let committed = false; const branch = {};
  let result = null;
  const deny = (reason) => { result = { decision: 'deny', reason }; };
  const ask = (reason) => { if (!result) result = { decision: 'ask', reason }; };

  const ours = (d) => {
    const common = git(d, 'rev-parse', '--path-format=absolute', '--git-common-dir');
    if (common === null) return false;
    return common === git(project, 'rev-parse', '--path-format=absolute', '--git-common-dir') || (git(d, 'remote', 'get-url', 'origin') || '').includes(REPO);
  };

  const checkDelete = (d, targets, verb) => {
    for (const t of targets) {
      if (/[$`]/.test(t)) continue; // unknown at this point
      const rel = relative(project, resolve(d, winPath(t))).replace(/\\/g, '/');
      if (rel.startsWith('..') || isAbsolute(rel)) continue; // outside the project
      const tracked = rel === '' || git(project, 'ls-files', '--', rel);
      if (rel === '' || PROTECTED.some((p) => p.test(rel) && (tracked || rel.startsWith('.git')))) {
        return ask(`${verb} "${rel || 'the project folder'}" touches approved project files. The Project Owner must confirm this.`);
      }
      if (tracked && tracked.split('\n')[0].replace(/^"/, '') !== rel) return ask(`${verb} "${rel}" removes a folder of tracked project files. The Project Owner must confirm this.`);
    }
  };

  const checkGit = (words) => {
    let d = dir; let i = 1;
    for (; i < words.length && words[i].startsWith('-'); i++) {
      if (words[i] === '-C') d = resolve(d, winPath(words[++i] || '.'));
      else if (['-c', '--git-dir', '--work-tree', '--namespace'].includes(words[i])) i++;
    }
    const sub = words[i]; const args = words.slice(i + 1);
    const pos = args.filter((a) => !a.startsWith('-'));
    const risky = ['commit', 'merge', 'cherry-pick', 'revert', 'rebase', 'am', 'pull', 'push', 'reset', 'clean', 'checkout', 'switch', 'restore', 'branch', 'update-ref', 'filter-branch', 'filter-repo', 'rm', 'mv', 'symbolic-ref'];
    if (!risky.includes(sub) || !ours(d)) return;
    const current = () => (branch[d] ??= git(d, 'branch', '--show-current') ?? '');
    const dirty = () => (git(d, 'status', '--porcelain', '--untracked-files=no') ?? '?') !== '';
    const unpushed = (ref) => (git(d, 'rev-list', '--max-count=1', ref, '--not', '--remotes') ?? '?') !== '';
    const how = 'Work on a feature branch created from develop: git switch -c <branch> origin/develop.';

    if (['commit', 'cherry-pick', 'revert', 'rebase', 'am'].includes(sub)) {
      if (isMain(current()) && !args.some((a) => ['--abort', '--quit', '--dry-run'].includes(a))) return deny(`Commits to main are not allowed. ${how}`);
      committed = true;
    } else if (sub === 'merge') {
      if (isMain(current()) && !args.includes('--abort') && !(args.includes('--ff-only') && pos.length === 1 && pos[0] === 'origin/main')) return deny('Merging into main is reserved for the Project Owner. To update a local main, use: git merge --ff-only origin/main.');
      committed = true;
    } else if (sub === 'pull') {
      if (isMain(current()) && pos.length > 1 && !pos.slice(1).every(isMain)) return deny('Pulling another branch into main is a merge into main, which is reserved for the Project Owner.');
    } else if (sub === 'push') {
      if (args.some((a) => /^--force/.test(a)) || hasShort(args, 'f') || pos.slice(1).some((r) => r.startsWith('+'))) return deny('Force-push is not allowed. Add a new commit, or merge the remote branch and push again.');
      if (args.some((a) => ['--all', '--mirror', '--branches'].includes(a))) return deny('Pushing all branches would include main. Push one named feature branch.');
      const refs = pos.slice(1); const del = args.includes('--delete') || hasShort(args, 'd');
      const targets = refs.length ? refs.map((r) => (r.includes(':') ? r.split(':').pop() : r)).map((r) => (r === 'HEAD' || r === '@' ? current() : r)) : [current()];
      if (targets.some(isMain)) return deny('Pushing to main is not allowed. Only the Project Owner merges into main (ROADMAP R2).');
      if (del || refs.some((r) => r.startsWith(':'))) return ask('This deletes a remote branch. Branch deletion is a Project Owner decision.');
    } else if (sub === 'reset') {
      if (args.includes('--hard') && (committed || dirty() || unpushed('HEAD'))) return ask('git reset --hard would discard uncommitted changes or unpushed commits. Safer: commit to a branch or git stash first.');
    } else if (sub === 'clean') {
      if ((hasShort(args, 'f') || args.includes('--force')) && !hasShort(args, 'n') && !args.includes('--dry-run') && !hasShort(args, 'X')) return ask('git clean deletes untracked files permanently. Preview with git clean -n first.');
    } else if (sub === 'checkout' || sub === 'switch') {
      const all = pos.length && pos[pos.length - 1] === '.';
      if ((all || hasShort(args, 'f') || args.includes('--force') || args.includes('--discard-changes')) && dirty()) return ask('This discards all uncommitted changes. Safer: commit or git stash first.');
      const create = args.findIndex((a) => ['-b', '-B', '-c', '-C', '--create', '--force-create', '--orphan'].includes(a));
      const forced = args.some((a) => ['-B', '-C', '--force-create'].includes(a));
      if (create >= 0) { if (forced && isMain(args[create + 1])) return deny('Re-creating main is not allowed.'); branch[d] = args[create + 1]; }
      else if (pos.length === 1 && !args.includes('--') && !all) branch[d] = args.includes('--detach') ? '' : pos[0];
    } else if (sub === 'restore') {
      if (pos.includes('.') && !(args.includes('--staged') && !args.includes('--worktree')) && dirty()) return ask('This discards all uncommitted changes. Safer: restore named files, or git stash first.');
    } else if (sub === 'branch') {
      const moves = args.some((a) => ['-f', '--force', '-D', '-d', '--delete', '-M', '-m', '--move'].includes(a));
      if (moves && pos.some((b) => isMain(b) || b === 'develop')) return deny('main and develop must not be deleted, renamed or moved.');
      if (args.includes('-D') || (args.includes('--delete') && args.includes('--force'))) for (const b of pos) if (unpushed(b)) return ask(`Branch "${b}" has commits that are not on the remote; deleting it loses them.`);
    } else if (sub === 'update-ref') {
      if (pos.some(isMain)) return deny('Moving main directly is not allowed.');
      if (args.includes('-d')) return ask('This deletes a branch or tag reference.');
    } else if (sub === 'filter-branch' || sub === 'filter-repo') return ask('This rewrites repository history. The Project Owner must confirm this.');
    else if (sub === 'rm' && !args.includes('--cached')) checkDelete(d, pos, 'git rm');
    else if (sub === 'mv') checkDelete(d, pos.slice(0, -1), 'git mv');
  };

  const checkPrMerge = (repo, n) => {
    if (!/^\d+$/.test(n || '') || /[$`{]/.test(repo || '')) return deny('Write the repository and PR number literally in a merge command, so that the target branch can be checked.');
    const target = sh('gh', ['api', `repos/${repo}/pulls/${n}`, '--jq', '.base.ref'], dir, 12000);
    if (target === null) return ask(`Could not check the target branch of PR #${n}.`);
    if (isMain(target)) return deny(`PR #${n} targets main. Only the Project Owner merges into main (ROADMAP R2).`);
  };

  const checkGh = (words) => {
    const repoFlag = words.findIndex((w) => w === '-R' || w === '--repo');
    if (words[1] === 'pr' && words[2] === 'merge') {
      const slug = repoFlag > 0 ? words[repoFlag + 1] : (/([^/:]+\/[^/]+?)(?:\.git)?$/.exec(git(dir, 'remote', 'get-url', 'origin') || '') || [])[1];
      return checkPrMerge(slug, words.slice(3).find((w) => /^\d+$/.test(w)));
    }
    if (words[1] !== 'api') return;
    const url = (words.slice(2).find((w) => /^\/?repos\//.test(w)) || '').replace(/^\//, '');
    if (!url) return;
    let method = 'GET'; const fields = {};
    words.forEach((w, i) => {
      const x = /^(?:-X|--method=)(.+)$/.exec(w);
      if (x) method = x[1].toUpperCase(); else if (w === '-X' || w === '--method') method = (words[i + 1] || '').toUpperCase();
      else if (['-f', '-F', '--field', '--raw-field'].includes(w)) { const [k, ...v] = (words[i + 1] || '').split('='); fields[k] = v.join('='); if (method === 'GET') method = 'POST'; }
      else if (w === '--input' && method === 'GET') method = 'POST';
    });
    if (method === 'GET') return;
    let m;
    if ((m = /^repos\/([^/]+\/[^/]+)\/pulls\/([^/]+)\/(merge|ccr\/auto_merge)$/.exec(url))) return method === 'DELETE' ? undefined : checkPrMerge(m[1], m[2]);
    if (!url.includes(REPO)) return;
    if ((m = /\/git\/refs\/heads\/(.+)$/.exec(url))) {
      if (isMain(m[1])) return deny('Changing main through the API is not allowed.');
      if (method === 'DELETE') return ask('This deletes a remote branch. Branch deletion is a Project Owner decision.');
      if (fields.force === 'true') return deny('Force-updating a branch is not allowed.');
    }
    if (/\/merges$/.test(url) && (!fields.base || isMain(fields.base))) return deny('Merging into main is reserved for the Project Owner. Name another base branch with -f base=…');
    if (/\/contents\//.test(url) && (!fields.branch || isMain(fields.branch))) return deny('This writes to main (the default branch). Name a feature branch with -f branch=…');
  };

  const visit = (words, depth) => {
    const w = unwrap(words); const prog = base(w[0]);
    if (['bash', 'sh', 'zsh', 'pwsh', 'powershell', 'eval'].includes(prog) && depth < 3) {
      const at = w.findIndex((a) => /^-(l?c|Command)$/i.test(a));
      const inner = prog === 'eval' ? w.slice(1).join(' ') : at > 0 ? w[at + 1] : null;
      if (inner) for (const c of parse(inner)) visit(c, depth + 1);
    } else if (['cd', 'pushd', 'set-location'].includes(prog)) { if (w[1] && !/[$`~]/.test(w[1])) dir = resolve(dir, winPath(w[1])); }
    else if (prog === 'git') checkGit(w);
    else if (prog === 'gh') checkGh(w);
    else if (['rm', 'rmdir', 'rd', 'del', 'erase', 'ri', 'unlink', 'remove-item'].includes(prog)) checkDelete(dir, w.slice(1).filter((a) => !a.startsWith('-') && !/^\d*[<>]/.test(a)), 'Deleting');
    else if (['mv', 'move', 'move-item'].includes(prog)) checkDelete(dir, w.slice(1).filter((a) => !a.startsWith('-')).slice(0, -1), 'Moving');
  };
  for (const c of parse(command)) { visit(c, 0); if (result?.decision === 'deny') break; }
  return result;
}

function answer(decision, reason) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: `[branch-safety] ${reason}` } }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const input = JSON.parse(readFileSync(0, 'utf8'));
    const cwd = input.cwd || process.cwd();
    const r = check(String(input.tool_input?.command ?? ''), cwd, process.env.CLAUDE_PROJECT_DIR || cwd);
    if (r) answer(r.decision, r.reason);
  } catch (e) {
    answer('ask', `The safety check itself failed (${e.message}). Confirm the command manually.`);
  }
}
