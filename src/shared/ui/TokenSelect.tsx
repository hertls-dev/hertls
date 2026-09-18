import { useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/**
 * A token picker that does not build its list until someone reaches for it.
 *
 * The role tables offer the same ~150 targets on every row, and there are 708 rows in the
 * component table alone: 104,076 options on every row, 97% of that panel's DOM and 59% of the
 * whole page's, if every one were rendered up front. A shadcn `Select` still pays to mount its
 * popover once opened either way — real Radix `SelectItem`s, not the free-to-parse native
 * `<option>` — so this keeps the same lazy trick: the item list stays empty until the pointer
 * arrives or focus lands, deferring that cost exactly as long as the native version did.
 *
 * That deferral is a partial win now rather than the full one the native `<select>` had — an open
 * accepted trade-off for a consistent shadcn/ui component set, not an oversight.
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
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label={ariaLabel}
        className="w-full"
        onPointerEnter={reveal}
        onFocus={reveal}
        onMouseDown={reveal}
        onTouchStart={reveal}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {/* A target the list does not contain is still the current value, and must stay selectable. */}
        {listed.includes(value) ? null : <SelectItem value={value}>{value}</SelectItem>}
        {listed.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
