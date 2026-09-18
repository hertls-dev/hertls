import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildZip, jsonEntries } from './zip';

/**
 * A ZIP that only this code can read is not a ZIP. The archive is written to disk and handed to
 * the system's own `unzip`, because the thing being tested is whether something else agrees.
 */
function unzip(archive: Uint8Array): { listing: string; contents: string } {
  const dir = mkdtempSync(join(tmpdir(), 'hertls-zip-'));
  const file = join(dir, 'bundle.zip');
  writeFileSync(file, archive);
  return {
    listing: execFileSync('unzip', ['-l', file], { encoding: 'utf8' }),
    contents: execFileSync('unzip', ['-p', file, 'variables.json'], { encoding: 'utf8' })
  };
}

describe('the export archive', () => {
  const archive = buildZip(
    jsonEntries([
      { filename: 'variables.json', data: { collections: [{ name: 'primitives' }] } },
      { filename: 'styles.json', data: { styles: [] } }
    ]),
    new Date('2026-09-18T10:30:00Z')
  );

  it('is a ZIP that the operating system can open', () => {
    expect(unzip(archive).listing).toContain('variables.json');
  });

  it('carries every file it was given', () => {
    const { listing } = unzip(archive);
    expect(listing).toContain('styles.json');
    expect(listing).toMatch(/2 files/);
  });

  it('round-trips the JSON byte for byte', () => {
    expect(JSON.parse(unzip(archive).contents)).toEqual({ collections: [{ name: 'primitives' }] });
  });

  it('starts with the local file header signature, so it is recognised by content not by name', () => {
    expect([...archive.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
  });
});
