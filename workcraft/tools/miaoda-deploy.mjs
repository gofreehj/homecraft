#!/usr/bin/env node
// Stage workcraft/, check site metadata, and run `miaoda deploy patch`.
//
//   node workcraft/tools/miaoda-deploy.mjs
//   node workcraft/tools/miaoda-deploy.mjs --pull
//   node workcraft/tools/miaoda-deploy.mjs --since HEAD~1 --list
//   node workcraft/tools/miaoda-deploy.mjs --since HEAD~1 --dry-run
//   node workcraft/tools/miaoda-deploy.mjs --update assets/cover.css
//
// Stages workcraft/ into workcraft/dist/ (unless --skip-stage is passed),
// runs tools/check-site.mjs, collects rebuilt core files plus any extra or
// git-changed site assets, and invokes `miaoda deploy patch --skip-build`.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(here, '..');
const repo = resolve(site, '..');
const stageScript = join(here, 'stage.mjs');
const checkScript = join(repo, 'tools/check-site.mjs');

const CORE_FILES = ['index.html', 'cover.js', 'engine/world-3d.js', 'engine/build-info.json'];
const SAFE_REL_PATH = /^[A-Za-z0-9._/@-]+$/;

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  printHelp();
  process.exit(0);
}

const flag = name => argv.includes(name);
const values = name => {
  const out = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] !== name) continue;
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) throw new Error(`${name} needs a value`);
    out.push(next);
  }
  return out;
};
const lastValue = name => values(name).at(-1) ?? null;

const pull = flag('--pull');
const all = flag('--all');
const useManifest = flag('--manifest');
const listOnly = flag('--list');
const dryRun = flag('--dry-run');
const skipStage = flag('--skip-stage');
const skipCheck = flag('--skip-check');
const sinceArg = lastValue('--since');
const dirArg = lastValue('--dir');
const extraUpdates = values('--update');
const distDir = dirArg ? resolve(process.cwd(), dirArg) : join(site, 'dist');

if (pull && sinceArg) throw new Error('--pull and --since cannot be used together');

let diffFrom = sinceArg;
let diffTo = 'HEAD';

if (pull) {
  const dirty = git(['status', '--porcelain']);
  if (dirty) throw new Error('working tree has uncommitted changes; commit or stash before --pull');
  diffFrom = git(['rev-parse', 'HEAD']);
  console.log('[deploy] 0/3 pulling latest commits...');
  execFileSync('git', ['pull', '--ff-only'], { cwd: repo, stdio: 'inherit' });
  diffTo = git(['rev-parse', 'HEAD']);
}

if (!skipStage) {
  console.log('[deploy] 1/3 staging workcraft...');
  execFileSync(process.execPath, [stageScript, '--out', distDir], { cwd: repo, stdio: 'inherit' });
} else if (!existsSync(distDir) || !statSync(distDir).isDirectory()) {
  throw new Error(`staged directory is missing: ${distDir}`);
}

if (!skipCheck && existsSync(checkScript)) {
  console.log('[deploy] 2/3 checking site metadata...');
  execFileSync(process.execPath, [checkScript, site], { cwd: repo, stdio: 'inherit' });
} else {
  console.log('[deploy] 2/3 skipped site check');
}

const updateSet = new Set(CORE_FILES);

if (all) {
  for (const rel of listFiles(distDir)) {
    if (rel === '.spark' || rel.startsWith('.spark/')) continue;
    updateSet.add(rel);
  }
}

if (useManifest) {
  const manifestPath = join(distDir, '.deploy-manifest.json');
  if (!existsSync(manifestPath)) throw new Error(`missing manifest: ${manifestPath}`);
  const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const entries = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.files) ? parsed.files : [];
  for (const item of entries) {
    if (typeof item === 'string' && item) updateSet.add(normalizeRel(item));
  }
}

if (diffFrom && diffFrom !== diffTo) {
  const sitePrefix = `${relative(repo, site).split(sep).join('/')}/`;
  const changed = git(['diff', '--name-only', diffFrom, diffTo]).split(/\r?\n/).filter(Boolean);
  for (const path of changed) {
    if (!path.startsWith(sitePrefix)) continue;
    const rel = path.slice(sitePrefix.length);
    if (rel.startsWith('tools/') || rel.startsWith('dist/') || rel.startsWith('.spark/')) continue;
    const staged = join(distDir, rel);
    if (existsSync(staged) && statSync(staged).isFile()) updateSet.add(rel);
  }
}

for (const raw of extraUpdates) {
  updateSet.add(normalizeRel(raw));
}

const updates = [...updateSet];
for (const rel of updates) {
  const full = resolve(distDir, rel);
  const inside = relative(distDir, full);
  if (!inside || inside.startsWith('..') || isAbsolute(inside) || !existsSync(full) || !statSync(full).isFile()) {
    throw new Error(`--update target does not exist in staged output: ${rel}`);
  }
  if (!SAFE_REL_PATH.test(rel)) {
    throw new Error(`unsafe characters in --update path: ${rel}`);
  }
}

console.log(`[deploy] 3/3 ${updates.length} file(s) queued for miaoda patch (${relative(repo, distDir).split(sep).join('/') || '.'}):`);
for (const file of updates) console.log(`  ${file}`);

if (listOnly) process.exit(0);

const patchArgs = ['deploy', 'patch', '--skip-build', ...updates.flatMap(file => ['--update', file])];
console.log(`[deploy] miaoda ${patchArgs.join(' ')}`);

if (dryRun) {
  console.log('[deploy] dry-run: skipped miaoda execution');
  process.exit(0);
}

const result = spawnSync('miaoda', patchArgs, {
  cwd: distDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

function git(args) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
}

function normalizeRel(input) {
  const norm = input.replaceAll('\\', '/').replace(/^\.\//, '');
  if (!norm || norm.startsWith('/') || norm.includes('..')) {
    throw new Error(`invalid --update path: ${input}`);
  }
  return norm;
}

function listFiles(root) {
  const files = [];
  const walk = dir => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else files.push(relative(root, path).split(sep).join('/'));
    }
  };
  walk(root);
  return files.sort();
}

function printHelp() {
  console.log(`Usage: node workcraft/tools/miaoda-deploy.mjs [options]

Options:
  --pull            Verify clean git tree, run git pull --ff-only, and auto-include changed assets
  --since <ref>     Auto-include staged files changed since git <ref> (e.g. HEAD~1 or origin/main)
  --update <file>   Additional dist-relative file to pass to miaoda deploy patch (repeatable)
  --manifest        Include files listed in .deploy-manifest.json under --dir
  --all             Include all staged files (except .spark/) in --update
  --skip-stage      Skip running workcraft/tools/stage.mjs and deploy existing dist/
  --skip-check      Skip running tools/check-site.mjs
  --dir <path>      Staged directory to deploy from (default: workcraft/dist)
  --list            Print the update file list and exit without running miaoda
  --dry-run         Stage, check, and print the miaoda command without executing it
  -h, --help        Show this help message`);
}
