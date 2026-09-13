/**
 * Regenerates `src/domain/icons/<set>-<weight>.json` from the icon sets' own published artwork.
 *
 * The plugin draws icons as vectors rather than as type, so what it needs is geometry: the markup
 * inside each `<svg>`, verbatim. Storing only `<path d>` would have quietly broken every Lucide
 * icon drawn with a circle, line, rect, polyline, polygon or ellipse — seven element types, not one.
 *
 * One file per set *and weight*, because Phosphor's weights are different artwork, not a font
 * variation. Each is loaded on its own through `import.meta.glob`, so choosing Bold never pulls in
 * the other five.
 *
 *   node scripts/build-icon-catalog.mjs
 *
 * Versions are pinned here and in IconLibraryEditor.tsx, and a test holds the two together: artwork
 * built from one version while the token records another would draw a glyph the set has since moved.
 */

import { mkdir, writeFile } from 'node:fs/promises';

const OUT_DIR = 'src/domain/icons';
const CONCURRENCY = 24;

/** Phosphor names its regular assets bare and every other weight with the weight as a suffix. */
const PHOSPHOR_VERSION = '2.1.1';
const PHOSPHOR_WEIGHTS = ['thin', 'light', 'regular', 'bold', 'fill', 'duotone'];
const LUCIDE_VERSION = '1.45.0';

async function fetchText(url) {
  const response = await fetch(url);
  if (!response.ok) return null;
  return response.text();
}

/** Runs `work` over `items` a few at a time — 9,180 requests in series is not a build step. */
async function mapLimit(items, limit, work) {
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const index = cursor++;
        results[index] = await work(items[index], index);
      }
    })
  );
  return results;
}

function innerSvg(markup) {
  const open = markup.indexOf('>', markup.indexOf('<svg'));
  const close = markup.lastIndexOf('</svg>');
  if (open === -1 || close === -1) return null;
  return markup
    .slice(open + 1, close)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function writeSet(file, payload) {
  await writeFile(`${OUT_DIR}/${file}.json`, `${JSON.stringify(payload)}\n`);
  const count = Object.keys(payload.icons).length;
  process.stdout.write(`${file}: ${count} icons\n`);
  return count;
}

await mkdir(OUT_DIR, { recursive: true });

// ---- Lucide: one file holds every icon as an element tree, so one request does it ----
const nodes = JSON.parse(
  await fetchText(`https://cdn.jsdelivr.net/npm/lucide-static@${LUCIDE_VERSION}/icon-nodes.json`)
);
const lucideIcons = {};
for (const [name, elements] of Object.entries(nodes).sort(([a], [b]) => a.localeCompare(b))) {
  lucideIcons[name] = elements
    .map(([tag, attrs]) =>
      `<${tag} ${Object.entries(attrs)
        .map(([key, value]) => `${key}="${value}"`)
        .join(' ')}/>`
    )
    .join('');
}
await writeSet('lucide-regular', {
  set: 'lucide',
  weight: 'regular',
  version: LUCIDE_VERSION,
  // The artwork package, which is not the font package the token records.
  package: 'lucide-static',
  viewBox: '0 0 24 24',
  // Lucide is drawn, not filled: its shapes are strokes of a constant width.
  render: 'stroke',
  strokeWidth: 2,
  source: `https://cdn.jsdelivr.net/npm/lucide-static@${LUCIDE_VERSION}/icon-nodes.json`,
  icons: lucideIcons
});

// ---- Phosphor: one SVG per icon per weight ----
// The font stylesheet is the list of icons the set actually publishes, and the one place the two
// packages agree on names.
const css = await fetchText(`https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/regular/style.css`);
const phosphorNames = [...css.matchAll(/\.ph\.ph-([a-z0-9-]+)::?before/g)].map((match) => match[1]).sort();

for (const weight of PHOSPHOR_WEIGHTS) {
  const suffix = weight === 'regular' ? '' : `-${weight}`;
  const fetched = await mapLimit(phosphorNames, CONCURRENCY, async (name) => {
    const markup = await fetchText(
      `https://cdn.jsdelivr.net/npm/@phosphor-icons/core@${PHOSPHOR_VERSION}/assets/${weight}/${name}${suffix}.svg`
    );
    return markup ? [name, innerSvg(markup)] : null;
  });

  const icons = {};
  const missing = [];
  for (let index = 0; index < fetched.length; index += 1) {
    const entry = fetched[index];
    if (entry && entry[1]) icons[entry[0]] = entry[1];
    else missing.push(phosphorNames[index]);
  }
  if (missing.length > 0) process.stdout.write(`  ${weight}: ${missing.length} without artwork (${missing.slice(0, 5).join(', ')}…)\n`);

  await writeSet(`phosphor-${weight}`, {
    set: 'phosphor',
    weight,
    version: PHOSPHOR_VERSION,
    // `@phosphor-icons/core` ships the artwork; `@phosphor-icons/web` ships the font the token
    // names. Two packages, two versions, and conflating them would misreport provenance.
    package: '@phosphor-icons/core',
    viewBox: '0 0 256 256',
    // Phosphor is filled artwork, including duotone's two stacked paths.
    render: 'fill',
    source: `https://cdn.jsdelivr.net/npm/@phosphor-icons/core@${PHOSPHOR_VERSION}/assets/${weight}/`,
    icons
  });
}

process.stdout.write(`wrote ${OUT_DIR}/\n`);
