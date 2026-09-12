import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../src/domain/sampleLibrary';
import { buildSyncedLibrary } from '../src/lib/syncedLibrary';
import { createFigmaExportFiles } from '../src/lib/figmaDtcg';

/**
 * The plugin runs inside Figma, so the only way to test it here is to run `code.js` against a
 * stand-in for the Variables API. The stub is deliberately strict — it throws on a stale mode id,
 * a colour that is not an {r,g,b,a}, a NaN number — so a malformed write fails here rather than
 * silently producing a wrong variable in the design file.
 */

const PLUGIN_SOURCE = fileURLToPath(new URL('./code.js', import.meta.url));

interface StubMode {
  modeId: string;
  name: string;
}

interface StubCollection {
  id: string;
  name: string;
  modes: StubMode[];
  renameMode(modeId: string, next: string): void;
  addMode(next: string): string;
}

interface StubVariable {
  id: string;
  name: string;
  resolvedType: string;
  variableCollectionId: string;
  description: string;
  scopes: string[];
  hiddenFromPublishing: boolean;
  codeSyntax: Record<string, string>;
  valuesByMode: Record<string, unknown>;
  setVariableCodeSyntax(platform: string, value: string): void;
  setValueForMode(modeId: string, value: unknown): void;
}

interface PluginMessage {
  type: 'progress' | 'done' | 'error';
  message?: string;
  log?: string[];
  warnings?: string[];
}

/** The only alias shape the plugin produces, and the only one the stub accepts. */
interface StubAlias {
  type: 'VARIABLE_ALIAS';
  id: string;
}

function asAlias(value: unknown): StubAlias | null {
  return typeof value === 'object' && value !== null && (value as StubAlias).type === 'VARIABLE_ALIAS'
    ? (value as StubAlias)
    : null;
}

function buildBundle() {
  const files: Record<string, unknown> = {};
  let manifest: unknown = null;
  for (const file of createFigmaExportFiles(buildSyncedLibrary(sampleLibrary))) {
    if (file.filename === 'manifest.json') manifest = file.data;
    else files[file.filename] = file.data;
  }
  return { manifest, files };
}

function createStub({ modeLimit = 99 }: { modeLimit?: number } = {}) {
  let uid = 0;
  const collections: StubCollection[] = [];
  const variables: StubVariable[] = [];
  const messages: PluginMessage[] = [];

  function createVariableCollection(name: string): StubCollection {
    const collection: StubCollection = {
      id: `c${(uid += 1)}`,
      name,
      modes: [{ modeId: `m${(uid += 1)}`, name: 'Mode 1' }] as StubMode[],
      renameMode(modeId: string, next: string) {
        this.modes.find((mode) => mode.modeId === modeId)!.name = next;
      },
      addMode(next: string) {
        if (this.modes.length >= modeLimit) throw new Error(`Limited to ${modeLimit} modes`);
        const modeId = `m${(uid += 1)}`;
        this.modes.push({ modeId, name: next });
        return modeId;
      }
    };
    collections.push(collection);
    return collection;
  }

  const figma = {
    showUI() {},
    notify() {},
    closePlugin() {},
    ui: {
      postMessage: (message: PluginMessage) => messages.push(message),
      onmessage: undefined as undefined | ((message: unknown) => Promise<void>)
    },
    variables: {
      getLocalVariableCollectionsAsync: async () => collections,
      getLocalVariablesAsync: async () => variables,
      createVariableCollection,
      createVariable(name: string, collection: StubCollection, resolvedType: string): StubVariable {
        expect(typeof collection).toBe('object');
        const variable: StubVariable = {
          id: `v${(uid += 1)}`,
          name,
          resolvedType,
          variableCollectionId: collection.id,
          description: '',
          scopes: ['ALL_SCOPES'],
          hiddenFromPublishing: false,
          codeSyntax: {} as Record<string, string>,
          valuesByMode: {} as Record<string, unknown>,
          setVariableCodeSyntax(platform: string, value: string) {
            this.codeSyntax[platform] = value;
          },
          setValueForMode(modeId: string, value: unknown) {
            if (!collection.modes.some((mode) => mode.modeId === modeId)) {
              throw new Error(`unknown mode id for ${name}`);
            }
            const isAlias = asAlias(value) !== null;
            const channel = (value as { r?: unknown } | null)?.r;
            if (this.resolvedType === 'COLOR' && !isAlias && typeof channel !== 'number') {
              throw new Error(`bad colour on ${name}: ${JSON.stringify(value)}`);
            }
            if (this.resolvedType === 'FLOAT' && !isAlias && !Number.isFinite(value)) {
              throw new Error(`bad number on ${name}: ${JSON.stringify(value)}`);
            }
            this.valuesByMode[modeId] = value;
          }
        };
        variables.push(variable);
        return variable;
      },
      createVariableAlias(target: StubVariable | undefined): StubAlias {
        if (!target) throw new Error('alias to a missing variable');
        return { type: 'VARIABLE_ALIAS', id: target.id };
      }
    }
  };

  const context = vm.createContext({ figma, __html__: '', console });
  vm.runInContext(readFileSync(PLUGIN_SOURCE, 'utf8'), context);

  return {
    collections,
    variables,
    messages,
    async run(bundle: unknown) {
      messages.length = 0;
      await figma.ui.onmessage!({ type: 'import', bundle });
      const error = messages.find((message) => message.type === 'error');
      const done = messages.find((message) => message.type === 'done');
      return { error, done };
    }
  };
}

describe('figma-plugin/code.js', () => {
  it('creates every collection, mode and variable in the export bundle', async () => {
    const stub = createStub();
    const { error, done } = await stub.run(buildBundle());

    expect(error).toBeUndefined();
    expect(done.warnings).toEqual([]);
    expect(stub.collections.map((collection) => collection.name)).toEqual([
      'Theme',
      'Scale',
      'Semantic',
      'Brand',
      'Component'
    ]);
    expect(stub.collections[0].modes.map((mode) => mode.name)).toEqual(['Light', 'Dark']);
    expect(stub.collections[3].modes.map((mode) => mode.name)).toEqual(['Hertls']);
    expect(stub.variables.length).toBeGreaterThan(300);
  });

  it('gives every variable a value in every mode of its collection', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    for (const variable of stub.variables) {
      const collection = stub.collections.find((candidate) => candidate.id === variable.variableCollectionId)!;
      for (const mode of collection.modes) {
        expect(Object.keys(variable.valuesByMode)).toContain(mode.modeId);
      }
    }
  });

  it('resolves cross-collection aliases to the variable, not a copied value', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const surface = stub.variables.find((variable) => variable.name === 'color/surface/default')!;
    const neutral = stub.variables.find((variable) => variable.name === 'color/neutral/1')!;
    for (const value of Object.values(surface.valuesByMode)) {
      expect(value).toEqual({ type: 'VARIABLE_ALIAS', id: neutral.id });
    }
  });

  it('carries description, scopes and web code syntax onto the variable', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const surface = stub.variables.find((variable) => variable.name === 'color/surface/default')!;
    expect(surface.scopes).toEqual(['FRAME_FILL', 'SHAPE_FILL']);
    expect(surface.codeSyntax).toEqual({ WEB: 'var(--color-surface-default)' });
    expect(surface.description).not.toBe('');
  });

  it('hides the primitive tiers from publishing and leaves the consumable tiers visible', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const hiddenIn = (collectionName: string) => {
      const collection = stub.collections.find((candidate) => candidate.name === collectionName)!;
      return stub.variables
        .filter((variable) => variable.variableCollectionId === collection.id)
        .map((variable) => variable.hiddenFromPublishing);
    };

    expect(hiddenIn('Theme').every(Boolean)).toBe(true);
    expect(hiddenIn('Scale').every(Boolean)).toBe(true);
    expect(hiddenIn('Semantic').some(Boolean)).toBe(false);
    expect(hiddenIn('Component').some(Boolean)).toBe(false);
  });

  it('updates in place on a re-run instead of duplicating', async () => {
    const stub = createStub();
    const bundle = buildBundle();
    await stub.run(bundle);
    const count = stub.variables.length;

    const { error, done } = await stub.run(bundle);
    expect(error).toBeUndefined();
    expect(stub.variables.length).toBe(count);
    expect(done.log[0]).toContain('Created 0 variables');
  });

  it('reports a mode limit as a plan limit rather than failing silently', async () => {
    const stub = createStub({ modeLimit: 1 });
    const { error } = await stub.run(buildBundle());

    expect(error.message).toContain('Could not add mode "Dark"');
    expect(error.message).toContain('Figma limits modes per collection by plan');
  });

  it('warns instead of throwing when the manifest lists a file that was not supplied', async () => {
    const stub = createStub();
    const bundle = buildBundle();
    delete (bundle.files as Record<string, unknown>)['theme.dark.json'];

    const { error, done } = await stub.run(bundle);
    expect(error).toBeUndefined();
    expect(done.warnings.join(' ')).toContain('theme.dark.json');
  });
});
