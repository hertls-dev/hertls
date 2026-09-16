import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checks = [];
const failures = [];

function check(condition, label) {
  checks.push(label);
  if (!condition) failures.push(label);
}

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function exists(relativePath) {
  return fs.existsSync(path.join(root, relativePath));
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(target);
    return [target];
  });
}

const packageJson = JSON.parse(read('package.json'));
const indexHtml = read('index.html');
const appShell = read('src/components/AppShell.tsx');
const cinematic = read('src/lib/cinematicScroll.ts');
const cssEntry = read('src/index.css');
const css = ['foundation', 'components', 'workspace', 'motion', 'polish']
  .map((name) => read(`src/styles/${name}.css`))
  .join('\n');
const envExample = read('.env.example');
const appSource = read('src/App.tsx');
const bindingsSource = read('src/features/bindings/BindingsManager.tsx');
const previewSource = read('src/features/preview/ComponentPreview.tsx');
const exportSource = read('src/features/import-export/ImportExportPanel.tsx');
const filterSource = read('src/shared/ui/TokenFilterBar.tsx');
const stepBarSource = read('src/components/StepBar.tsx');
const healthBarSource = read('src/components/HealthBar.tsx');
const i18nSource = read('src/i18n.ts');

check(packageJson.scripts?.build === 'tsc -b && vite build', 'build script stays tsc -b && vite build');
check(packageJson.scripts?.test === 'vitest run', 'test script stays vitest run');
check(packageJson.scripts?.lint === 'eslint .', 'lint script stays eslint .');
check(indexHtml.includes('<html lang="en">'), 'initial document language matches the default English UI');
check(indexHtml.includes('name="viewport"'), 'viewport metadata is present');
check(indexHtml.includes('name="description"'), 'page description metadata is present');
check(indexHtml.includes('<noscript>'), 'JavaScript-disabled users receive a fallback message');
check(appShell.includes('className="skip-link"'), 'keyboard skip link is present');
check(appShell.includes('id="main-workspace"'), 'skip-link target exists');
check(cssEntry.includes("@import './styles/foundation.css';") && cssEntry.includes("@import './styles/polish.css';"), 'CSS entrypoint exposes the canonical style architecture');
check(css.includes('@media (prefers-reduced-motion: reduce)'), 'reduced-motion CSS fallback is present');
check(!css.includes('.hero-card'), 'retired hero-card selectors are removed');
check(!css.includes('.step-section--visible'), 'retired visible-step selector is removed');
check(!css.includes('.sidebar__flow'), 'retired sidebar workflow strip is removed');
check(cinematic.includes("matchMedia('(prefers-reduced-motion: reduce)')"), 'cinematic runtime observes reduced-motion');
check(!/preventDefault\s*\(\s*\)/.test(cinematic), 'cinematic layer does not hijack native scroll input');
check(!/VITE_[A-Z0-9_]*(TOKEN|SECRET|PASSWORD|KEY)\s*=/.test(envExample), 'example secrets are not exposed through VITE_ variables');
check(envExample.includes('FIGMA_ACCESS_TOKEN=keep_this_on_server_only'), 'Figma access token is explicitly server-only');
check(exists('src/lib/checkLocate.ts'), 'Locate helper exists');
check(exists('src/features/spec-validation/SpecValidationPanel.tsx'), 'Spec Gate UI exists');
check(exists('src/features/import-export/ImportExportPanel.tsx'), 'Export UI exists');
check(!bindingsSource.includes('role="listitem"'), 'Binding selector buttons do not impersonate listitems');
check(!previewSource.includes('role="radio"'), 'Preview segmented controls do not claim unimplemented radio keyboard semantics');
check(previewSource.includes('component-preview__demo-action'), 'Preview sample actions are non-interactive visual elements');
check(!appSource.includes('className="restore-bar" role="status"'), 'Restore action is outside the live status region');
check(!exportSource.includes('export-readiness--${tone}`} role="status"'), 'Export review action is outside the live status region');
check(!filterSource.includes('token-filter__results" aria-live'), 'Filter clear action is outside the live result region');
check(!filterSource.includes('role="search"'), 'Token filters do not create repeated search landmarks');
check(bindingsSource.includes('aria-pressed={active}'), 'Binding selection exposes pressed state instead of current-page semantics');
check(read('src/features/spec-validation/SpecValidationPanel.tsx').includes('aria-pressed={selectedCheck?.id === check.id}'), 'Check selection exposes pressed state instead of current-page semantics');
check(exportSource.includes('setExportError(copy.importExport.downloadError)') && exportSource.includes('role="alert"'), 'Async export failures surface a user-visible alert');
check(!stepBarSource.includes("id === 'check'"), 'StepBar status is derived only from workflow position');
check(healthBarSource.includes('copy.healthBar.error') && healthBarSource.includes('copy.healthBar.exportBlockedOne'), 'HealthBar supports singular English count labels');
check(i18nSource.includes("error: '{count} error'") && i18nSource.includes("exportBlockedOne: 'Fix {count} problem to export'"), 'English singular health copy is present');

const sourceFiles = walk(path.join(root, 'src')).filter((file) => /\.(ts|tsx)$/.test(file));
const missingImports = [];
for (const file of sourceFiles) {
  const source = fs.readFileSync(file, 'utf8');
  const importPattern = /from\s+['"](\.{1,2}\/[^'"]+)['"]/g;
  for (const match of source.matchAll(importPattern)) {
    const base = path.resolve(path.dirname(file), match[1]);
    const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}.json`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')];
    if (!candidates.some((candidate) => fs.existsSync(candidate))) {
      missingImports.push(`${path.relative(root, file)} -> ${match[1]}`);
    }
  }
}
check(missingImports.length === 0, 'all relative TypeScript imports resolve to local files');

console.log(`Launch readiness static audit: ${failures.length === 0 ? 'PASS' : 'FAIL'}`);
console.log(`Checks: ${checks.length}; failures: ${failures.length}`);
if (missingImports.length) {
  console.log('Missing imports:');
  missingImports.forEach((item) => console.log(`- ${item}`));
}
if (failures.length) {
  console.log('Failed checks:');
  failures.forEach((item) => console.log(`- ${item}`));
  process.exitCode = 1;
}
