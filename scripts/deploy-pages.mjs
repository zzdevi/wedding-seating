import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temp = mkdtempSync(join(tmpdir(), 'wedding-pages-'));
const site = join(temp, 'site');
const outDir = join(temp, 'build');

function run(command, args, options = {}) {
  return execFileSync(command, args, { cwd: root, stdio: 'inherit', ...options });
}
const gitAuth = [];
if (process.env.GITHUB_TOKEN_EMBER) {
  gitAuth.push(
    '-c', 'credential.helper=',
    '-c', 'credential.helper=!f() { echo username=x-access-token; echo "password=$GITHUB_TOKEN_EMBER"; }; f',
  );
}
function git(args, options = {}) {
  return run('git', [...gitAuth, ...args], options);
}
function capture(args, options = {}) {
  return git(args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...options }).trim();
}

try {
  if (capture(['status', '--porcelain'])) {
    throw new Error('Commit your changes before deploying so the published site matches a source commit.');
  }
  const source = capture(['rev-parse', 'HEAD']);
  run('npm', ['test']);
  run('npm', ['run', 'build', '--', '--outDir', outDir], {
    env: { ...process.env, VITE_BASE_PATH: '/wedding-seating/' },
  });
  cpSync(outDir, site, { recursive: true });
  writeFileSync(join(site, '.nojekyll'), '');

  const remote = capture(['remote', 'get-url', '--push', 'origin']);
  const local = { cwd: site };
  git(['init', '-q', '-b', 'gh-pages'], local);
  const existing = capture(['ls-remote', remote, 'refs/heads/gh-pages']);
  if (existing) {
    git(['fetch', '-q', remote, 'refs/heads/gh-pages'], local);
    git(['reset', '-q', 'FETCH_HEAD'], local);
  }
  git(['add', '-A'], local);

  const tree = capture(['write-tree'], local);
  const previousTree = existing ? capture(['rev-parse', 'HEAD^{tree}'], local) : '';
  if (tree === previousTree) {
    console.log('GitHub Pages build is already up to date.');
  } else {
    const message = 'Deploy GitHub Pages from ' + source;
    const commitArgs = ['-c', 'user.name=' + capture(['log', '-1', '--format=%an']),
      '-c', 'user.email=' + capture(['log', '-1', '--format=%ae']),
      'commit', '-q', '-m', message];
    git(commitArgs, local);
    git(['push', remote, 'HEAD:refs/heads/gh-pages'], local);
    console.log('Published gh-pages commit ' + capture(['rev-parse', 'HEAD'], local));
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
