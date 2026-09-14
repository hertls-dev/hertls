import { useState } from 'react';

/**
 * A token picker that does not build its list until someone reaches for it.
 *
 * The role tables offer the same ~150 targets on every row, and there are 708 rows in the
 * component table alone: 104,076 `<option>` nodes, 97% of that panel's DOM and 59% of the whole
 * page's. A `<select>` pays for every option whether or not the list is ever opened, and these
 * lists are reference material — most of them are never touched in a session.
 *
 * So the select renders only its current value until the pointer arrives or focus lands, and
 * fills in at that moment. Every route in is covered: hover before a click, focus for the
 * keyboard, touchstart for a finger, and mousedown as the backstop for a click that somehow
 * arrives without hover. React flushes a discrete event synchronously, so the list is in the
 * DOM before the browser opens the picker.
 */
export function TokenSelect({
  value,
  options,
  onChange,
  ariaLabel
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  ariaLabel?: string;
}) {
  const [ready, setReady] = useState(false);
  const reveal = () => setReady(true);
  // Until then the current value is the only option, so the control still reads correctly —
  // it is a select showing what it is set to, not an empty one.
  const listed = ready ? options : [];

  return (
    <select
      value={value}
      aria-label={ariaLabel}
      onChange={(event) => onChange(event.target.value)}
      onPointerEnter={reveal}
      onFocus={reveal}
      onMouseDown={reveal}
      onTouchStart={reveal}
    >
      {/* A target the list does not contain is still the current value, and must stay selectable. */}
      {listed.includes(value) ? null : <option value={value}>{value}</option>}
      {listed.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}
