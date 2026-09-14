import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import {
  DEFAULT_FONT_FAMILY,
  FONT_FAMILY_GROUPS,
  FONT_FAMILY_OPTIONS,
  FontFamilyEditor
} from '../features/variables/FontFamilyEditor';
import { getCopy } from '../i18n';

describe('the typeface list is usable and shippable', () => {
  it('offers no family twice', () => {
    expect(new Set(FONT_FAMILY_OPTIONS).size).toBe(FONT_FAMILY_OPTIONS.length);
  });

  it('still contains the default, so the control opens on a real choice', () => {
    expect(FONT_FAMILY_OPTIONS).toContain(DEFAULT_FONT_FAMILY);
  });

  it('puts every family in a group, and leaves no group empty', () => {
    const grouped = FONT_FAMILY_GROUPS.flatMap((group) => group.families);
    expect(grouped.length).toBe(FONT_FAMILY_OPTIONS.length);
    for (const group of FONT_FAMILY_GROUPS) expect(group.families.length, group.id).toBeGreaterThan(0);
  });

  it('covers CJK, which a list of Latin faces alone does not', () => {
    // A Chinese or Japanese product had to type a family name in by hand.
    const cjk = FONT_FAMILY_GROUPS.find((group) => group.id === 'cjk')!;
    expect(cjk.families.length).toBeGreaterThanOrEqual(4);
  });

  it('spells every name the way a font name is spelled', () => {
    // Figma matches a family by exact string, and a near miss resolves to nothing while the
    // import carries on with a warning — which is how this library shipped headings asking for
    // "Semi Bold" when Poppins calls it "SemiBold". Stray or doubled spaces are the shape that
    // mistake takes, so they are refused here rather than discovered in Figma.
    for (const family of FONT_FAMILY_OPTIONS) {
      expect(family, family).toBe(family.trim());
      expect(family, family).not.toMatch(/\s{2,}/);
      expect(family.length, family).toBeGreaterThan(0);
    }
  });
});

describe('the picker renders its groups', () => {
  const html = renderToString(
    createElement(FontFamilyEditor, { fontFamily: DEFAULT_FONT_FAMILY, onFontFamilyChange: () => {}, copy: getCopy('en') })
  );

  it('renders one optgroup per group and one option per family', () => {
    expect((html.match(/<optgroup/g) ?? []).length).toBe(FONT_FAMILY_GROUPS.length);
    // Every family, plus the "Other" escape hatch.
    expect((html.match(/<option/g) ?? []).length).toBe(FONT_FAMILY_OPTIONS.length + 1);
  });

  it('keeps the escape hatch for a family the list does not carry', () => {
    expect(html).toContain('__custom__');
  });

  it('labels the groups in both languages', () => {
    for (const language of ['en', 'zh'] as const) {
      const copy = getCopy(language);
      for (const group of FONT_FAMILY_GROUPS) {
        expect(copy.variables.fontFamily.groups[group.id], `${language} ${group.id}`).toBeTruthy();
      }
    }
  });
});
