/**
 * Copies the icon artwork into public/ so it is served as a static asset.
 *
 * The browser reaches it through `import.meta.glob`, which code-splits it per set and weight. The
 * server cannot: a Worker has no Vite, and 4.3MB of artwork does not fit in a Worker bundle. So
 * the export endpoint fetches these files from its own origin, and they have to be there.
 */
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(new URL('.', import.meta.url)));
const source = path.join(root, 'src', 'domain', 'icons');
const target = path.join(root, 'public', 'icons');

mkdirSync(target, { recursive: true });
const files = readdirSync(source).filter((name) => name.endsWith('.json'));
for (const name of files) cpSync(path.join(source, name), path.join(target, name));

console.log(`Published ${files.length} icon artwork files to public/icons/.`);
