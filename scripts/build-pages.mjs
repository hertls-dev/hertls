/**
 * Assembles the Pages bundle: the built site, plus the account Worker as `_worker.js`.
 *
 * The two are built separately and joined here rather than having Vite emit the Worker, because
 * they are different programs for different runtimes — and because `_worker.js` must not sit in
 * `dist/`, which the Worker deployment serves as public static files.
 */
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(new URL('.', import.meta.url)));
const out = path.join(root, 'pages-dist');
const staging = path.join(root, 'server', '.worker-build');

execFileSync('npx', ['wrangler', 'deploy', '--dry-run', '--outdir', staging], {
  cwd: path.join(root, 'server'),
  stdio: 'inherit'
});

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(path.join(root, 'dist'), out, { recursive: true });
cpSync(path.join(staging, 'index.js'), path.join(out, '_worker.js'));

console.log('Assembled pages-dist/ — the built site plus _worker.js.');
