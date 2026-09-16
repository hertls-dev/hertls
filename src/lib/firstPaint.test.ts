import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import App from '../App';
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
const page = renderToString(createElement(App));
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

  it('leaves the passing checks unbuilt, since they are the ones nobody reads', () => {
    // ~7,400 of the gate's checks pass. They are collapsed for that reason, and were built
    // anyway: 32,000 elements to report that nothing is wrong.
    expect(page).not.toContain('rule-item--pass');
    // The gate's summary and its actual findings still have to be there.
    expect(page).toContain('check-queue-item--warning');
  });
});

describe('a picker shows what it is set to before it is opened', () => {
  it('renders the current value as the only option', () => {
    const html = renderToString(
      createElement(TokenSelect, {
        value: 'color/surface/default',
        options: Array.from({ length: 150 }, (_, index) => `color/token-${index}`),
        onChange: () => {}
      })
    );
    // Not an empty select: the control still reads correctly to anyone looking at it, and to a
    // screen reader, before the list is filled in.
    expect((html.match(/<option/g) ?? []).length).toBe(1);
    expect(html).toContain('color/surface/default');
  });

  it('does not drop a current value the option list has never contained', () => {
    const html = renderToString(
      createElement(TokenSelect, {
        value: 'color/hand-typed',
        options: ['color/a', 'color/b'],
        onChange: () => {}
      })
    );
    expect(html).toContain('color/hand-typed');
  });
});
