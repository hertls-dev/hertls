import { describe, expect, it, vi } from 'vitest';
import { resolveInitialLanguage, syncLanguageToBrowser } from './language';

function storage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
    setItem: (key: string, value: string) => {
      data.set(key, value);
    }
  };
}

function withBrowser(options: { stored?: string; language?: string; languages?: readonly string[] }, run: (localStorage: Storage) => void): void {
  const localStorage = storage(options.stored ? { 'hertls.language': options.stored } : {});
  vi.stubGlobal('window', {
    localStorage,
    navigator: {
      language: options.language ?? 'en-US',
      languages: options.languages ?? [options.language ?? 'en-US']
    }
  });
  vi.stubGlobal('document', {
    documentElement: {
      lang: ''
    }
  });

  try {
    run(localStorage);
  } finally {
    vi.unstubAllGlobals();
  }
}

describe('language preference', () => {
  it('uses a saved language before browser preferences', () => {
    withBrowser({ stored: 'zh', language: 'en-US' }, () => {
      expect(resolveInitialLanguage()).toBe('zh');
    });
  });

  it('starts in Chinese for Chinese browser preferences', () => {
    withBrowser({ language: 'en-US', languages: ['en-US', 'zh-CN'] }, () => {
      expect(resolveInitialLanguage()).toBe('zh');
    });
  });

  it('syncs the active language to storage and the html lang attribute', () => {
    withBrowser({}, (localStorage) => {
      syncLanguageToBrowser('zh');
      expect(localStorage.getItem('hertls.language')).toBe('zh');
      expect(document.documentElement.lang).toBe('zh-CN');
    });
  });
});
