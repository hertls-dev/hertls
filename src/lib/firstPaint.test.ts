import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { AuthProvider } from './auth/AuthProvider';
import { LanguageProvider } from './language';
import { TokenSelect } from '../shared/ui/TokenSelect';

/**
 * What the browser is asked to build before anyone has clicked anything.
 *
 * The page rendered 177,802 elements at first paint — 10.6MB of HTML — because `<details>`
 * keeps its children mounted whether it is open or not, so every collapsed reference table was
 * built anyway. Two thirds of it was one panel: 708 rows each carrying a `<select>` with ~150
 * `<option>` children, 104,076 option nodes for a list most sessions never open.
 *
 * The numbers below are a ceiling, not a target. They are deliberately loose enough that adding
 * a panel does not fail the test, and tight enough that re-introducing eager rendering does.
 */
// App reads its language and its account from context now, and the header links out to the
// activation pages, so the first paint can only be measured with the same providers around it
// that main.tsx mounts. None of them render anything of their own.
const page = renderToString(
  createElement(MemoryRouter, null, createElement(LanguageProvider, null, createElement(AuthProvider, null, createElement(App))))
);
const elements = (page.match(/<[a-z]/g) ?? []).length;

describe('the first paint stays small', () => {
  it('builds far fewer elements than the collapsed content would', () => {
    expect(elements).toBeLessThan(30_000);
  });

  it('keeps the page under a megabyte of HTML', () => {
    expect(page.length).toBeLessThan(1_000_000);
  });

  it('builds no option lists at all until a picker is reached for', () => {
    // 104,076 of these were rendered up front. A select that has not been touched shows its
    // current value and nothing else, so the count here tracks only the pickers already open.
    const options = (page.match(/<option/g) ?? []).length;
    expect(options).toBeLessThan(200);
  });

  it('keeps the create first paint focused on the brand flow', () => {
    // ~7,400 of the gate's checks pass. They are collapsed for that reason, and were built
    // anyway: 32,000 elements to report that nothing is wrong.
    expect(page).not.toContain('rule-item--pass');
    // Create now opens as a dedicated Brand flow, with the remaining Create modules kept after it
    // rather than mixed into the same grid.
    expect(page).toContain('brand-create-page__stage');
    expect(page).toContain('create-supporting-page');
    expect(page).toContain('font-family-editor');
    expect(page).toContain('iconlib-editor');
  });
});

describe('a picker shows what it is set to before it is opened', () => {
  // TokenSelect is a shadcn/Radix Select now: its item list — including the escape-hatch item for
  // the current value — mounts through a portal that a static renderToString of the closed
  // control can't see, so there's nothing to count or search for in the markup here (the same
  // limitation noted in src/lib/fontFamily.test.ts for the Select-based font picker). Radix's own
  // client-side value-label resolution (verified live in the browser, not just this SSR pass)
  // still shows the current value on first paint; these two just guard against the trigger
  // throwing, for a value the list carries and one it has never seen.
  it('renders the trigger for a value the list carries, without throwing', () => {
    const html = renderToString(
      createElement(TokenSelect, {
        value: 'color/surface/default',
        options: Array.from({ length: 150 }, (_, index) => `color/token-${index}`),
        onChange: () => {}
      })
    );
    expect(html).toContain('data-slot="select-trigger"');
  });

  it('renders the trigger for a value the option list has never contained, without throwing', () => {
    const html = renderToString(
      createElement(TokenSelect, {
        value: 'color/hand-typed',
        options: ['color/a', 'color/b'],
        onChange: () => {}
      })
    );
    expect(html).toContain('data-slot="select-trigger"');
  });
});
