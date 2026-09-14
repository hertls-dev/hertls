import type { RgbaColor, VariableModeValue } from '../domain/types';
import { formatOklch, rgbaToHex, rgbToOklch } from './oklch';

export { rgbaToHex };

export function isRgbaColor(value: unknown): value is RgbaColor {
  return (
    typeof value === 'object' &&
    value !== null &&
    'r' in value &&
    'g' in value &&
    'b' in value &&
    'a' in value
  );
}

/**
 * Lowercase, alpha-capable channel hex. The DTCG export is the only caller left: it writes a
 * `#rrggbbaa` string whose casing is part of the file's shape, so it keeps its own path while
 * everything a designer reads goes through the shared uppercase `rgbaToHex`.
 */
export function channelToHex(value: number): string {
  return Math.round(Math.max(0, Math.min(1, value)) * 255)
    .toString(16)
    .padStart(2, '0');
}

/**
 * The reading a designer can act on. Hex says what ships; the OKLCH beside it says where the
 * value sits in the space the system reasons in — which is the only one of the two you can
 * compare two swatches in without rendering them.
 */
export function describeColor(value: RgbaColor): string {
  return `${rgbaToHex(value)} · ${formatOklch(rgbToOklch(value))}`;
}

export function formatVariableValue(value: VariableModeValue): string {
  if (isRgbaColor(value)) return rgbaToHex(value);
  if (typeof value === 'object' && value !== null && 'type' in value) {
    return `alias:${value.collectionName}/${value.variableName}`;
  }
  return String(value);
}
