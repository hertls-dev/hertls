#!/usr/bin/env node
/**
 * One-time dev tool: dumps every component.json token (button/checkbox/radio/switch/tabs/
 * select/input/dropdown), alias-resolved down to a literal, from the real design-system export at
 * /Users/pengshz/Desktop/22. Not wired into the app or its build — that path only exists on this
 * machine. Mirrors src/lib/figmaBundle.ts's flatten/alias-resolve approach (kept separate rather
 * than imported, since this is a plain .mjs script and that file is TypeScript), extended to chase
 * an alias chain all the way to a literal instead of just one hop.
 *
 * Usage: node scripts/extract-figma-tokens.mjs [group ...]
 *   No args: dumps button, checkbox, radio, switch, tabs, select, input, dropdown.
 *   With args: dumps only the named top-level component.json groups (e.g. `badge`).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

const BUNDLE_DIR = '/Users/pengshz/Desktop/22';
const DEFAULT_GROUPS = ['button', 'checkbox', 'radio', 'switch', 'tabs', 'select', 'input', 'dropdown'];

function loadJson(fileName) {
  return JSON.parse(readFileSync(path.join(BUNDLE_DIR, fileName), 'utf8'));
}

function isToken(node) {
  return Boolean(node && typeof node === 'object' && !Array.isArray(node) && '$value' in node);
}

/** Flattens nested DTCG token groups into { 'a/b/c': $value }, matching figmaBundle.ts's naming
 * convention (slash-joined) so alias strings like "{a.b.c}" decode to the same key shape. */
function flatten(node, prefix = [], out = {}) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return out;
  if (isToken(node)) {
    out[prefix.join('/')] = node.$value;
    return out;
  }
  for (const [key, child] of Object.entries(node)) flatten(child, [...prefix, key], out);
  return out;
}

function isAlias(value) {
  return typeof value === 'string' && value.startsWith('{') && value.endsWith('}');
}

function aliasTarget(value) {
  return value.slice(1, -1).replace(/\./g, '/');
}

function resolve(map, name, seen = new Set()) {
  if (seen.has(name)) return `CIRCULAR(${name})`;
  seen.add(name);
  const value = map[name];
  if (value === undefined) return `MISSING(${name})`;
  if (isAlias(value)) return resolve(map, aliasTarget(value), seen);
  return value;
}

const files = ['scale.json', 'semantic.default.json', 'brand.json', 'theme.light.json', 'component.json'];
const map = {};
for (const file of files) Object.assign(map, flatten(loadJson(file)));

console.log(`Loaded ${Object.keys(map).length} total tokens from ${files.join(', ')}.\n`);

console.log('Sanity checks:');
console.log(`  color/primary/9 => ${resolve(map, 'color/primary/9')} (expect #9fe870)`);
console.log(`  radius/md       => ${resolve(map, 'radius/md')} (expect 8)`);
console.log(`  space/4         => ${resolve(map, 'space/4')} (expect 16)`);
console.log('');

const groups = process.argv.length > 2 ? process.argv.slice(2) : DEFAULT_GROUPS;
for (const group of groups) {
  const names = Object.keys(map)
    .filter((name) => name === group || name.startsWith(`${group}/`))
    .sort();
  console.log(`--- ${group} (${names.length} tokens) ---`);
  if (names.length === 0) console.log('  (no top-level group with this name in component.json)');
  for (const name of names) {
    const raw = map[name];
    const resolved = resolve(map, name);
    console.log(`  ${name}: ${JSON.stringify(raw)} => ${JSON.stringify(resolved)}`);
  }
  console.log('');
}
