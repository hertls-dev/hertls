/**
 * Regenerates `src/domain/iconCatalog.json` from the icon sets' own published stylesheets.
 *
 * The catalogue is glyph data — a name and the codepoint that draws it — so it has to come from
 * the font that ships it, not from anyone typing 3,628 entries. Committing the output keeps the
 * build offline; committing this script keeps the output checkable.
 *
 *   node scripts/build-icon-catalog.mjs
 *
 * Versions are pinned here and in IconLibraryEditor.tsx, and a test holds the two together: a
 * catalogue built from one version while the token records another would name glyphs that the
 * installed font draws differently.
 */

import { writeFile } from 'node:fs/promises';

const SOURCES = [
  {
    id: 'phosphor',
    version: '2.1.2',
    // Every Phosphor weight is a separate family over one shared codepoint map, so the regular
    // stylesheet describes all six.
    url: 'https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/regular/style.css',
    pattern: /\.ph\.ph-([a-z0-9-]+)::?before\s*\{\s*content:\s*"\\([0-9a-fA-F]+)"/g
  },
  {
    id: 'lucide',
    version: '1.45.0',
    url: 'https://cdn.jsdelivr.net/npm/lucide-static@1.45.0/font/lucide.css',
    pattern: /\.icon-([a-z0-9-]+)::?before\s*\{\s*content:\s*"\\([0-9a-fA-F]+)"/g
  }
];

const catalogue = { $generatedBy: 'scripts/build-icon-catalog.mjs', sets: {} };

for (const source of SOURCES) {
  const response = await fetch(source.url);
  if (!response.ok) throw new Error(`${source.id}: ${response.status} from ${source.url}`);
  const css = await response.text();

  const icons = {};
  for (const match of css.matchAll(source.pattern)) icons[match[1]] = match[2].toLowerCase();
  const names = Object.keys(icons).sort();
  if (names.length === 0) throw new Error(`${source.id}: the stylesheet matched no icons`);

  catalogue.sets[source.id] = {
    version: source.version,
    source: source.url,
    icons: Object.fromEntries(names.map((name) => [name, icons[name]]))
  };
  process.stdout.write(`${source.id}@${source.version}: ${names.length} icons\n`);
}

await writeFile('src/domain/iconCatalog.json', `${JSON.stringify(catalogue, null, 1)}\n`);
process.stdout.write('wrote src/domain/iconCatalog.json\n');
