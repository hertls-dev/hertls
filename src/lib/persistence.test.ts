import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { buildSyncedLibrary } from './syncedLibrary';
import { clearLibrary, loadLibrary, saveLibrary, savedAt } from './persistence';

const STORAGE_KEY = 'hertls.library';

function fakeStorage() {
  const entries = new Map<string, string>();
  return {
    entries,
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
    removeItem: (key: string) => void entries.delete(key)
  };
}

let storage: ReturnType<typeof fakeStorage>;

beforeEach(() => {
  storage = fakeStorage();
  vi.stubGlobal('window', { localStorage: storage });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a session survives a refresh', () => {
  it('restores the library it saved', () => {
    const library = buildSyncedLibrary(sampleLibrary);
    saveLibrary(library);
    expect(loadLibrary()).toEqual(library);
  });

  it('reports nothing when nothing was ever saved', () => {
    expect(loadLibrary()).toBeNull();
    expect(savedAt()).toBeNull();
  });

  it('forgets on request, so the defaults are always one click away', () => {
    saveLibrary(buildSyncedLibrary(sampleLibrary));
    clearLibrary();
    expect(loadLibrary()).toBeNull();
  });

  it('records when the save happened', () => {
    saveLibrary(buildSyncedLibrary(sampleLibrary));
    expect(Number.isNaN(Date.parse(savedAt()!))).toBe(false);
  });
});

describe('a save that cannot be trusted is dropped, not half-restored', () => {
  it('discards a save written by a different revision', () => {
    const library = buildSyncedLibrary(sampleLibrary);
    storage.entries.set(STORAGE_KEY, JSON.stringify({ revision: 99, savedAt: '', library }));
    expect(loadLibrary()).toBeNull();
  });

  it.each([
    ['not json at all', '{{{'],
    ['a library missing its collections', JSON.stringify({ revision: 1, library: { meta: {}, variables: {}, styles: {}, bindings: [] } })],
    ['a library that is not an object', JSON.stringify({ revision: 1, library: 'nope' })],
    ['an empty envelope', JSON.stringify({})]
  ])('discards %s', (_label, raw) => {
    storage.entries.set(STORAGE_KEY, raw);
    expect(loadLibrary()).toBeNull();
  });
});

describe('storage that refuses to work is not a crash', () => {
  // Safari's private mode throws on access rather than returning null, and a user who has
  // blocked site data should get an app that forgets — never one that fails to start.
  beforeEach(() => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('denied');
        },
        setItem: () => {
          throw new Error('denied');
        },
        removeItem: () => {
          throw new Error('denied');
        }
      }
    });
  });

  it('reads as empty', () => {
    expect(loadLibrary()).toBeNull();
    expect(savedAt()).toBeNull();
  });

  it('writes and clears without throwing', () => {
    expect(() => saveLibrary(buildSyncedLibrary(sampleLibrary))).not.toThrow();
    expect(() => clearLibrary()).not.toThrow();
  });
});
