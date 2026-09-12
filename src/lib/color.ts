import type { RgbaColor, VariableModeValue } from '../domain/types';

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

export function channelToHex(value: number): string {
  return Math.round(Math.max(0, Math.min(1, value)) * 255)
    .toString(16)
    .padStart(2, '0');
}

export function rgbaToHex(value: RgbaColor): string {
  return `#${channelToHex(value.r)}${channelToHex(value.g)}${channelToHex(value.b)}`;
}

export function formatVariableValue(value: VariableModeValue): string {
  if (isRgbaColor(value)) return rgbaToHex(value);
  if (typeof value === 'object' && value !== null && 'type' in value) {
    return `alias:${value.collectionName}/${value.variableName}`;
  }
  return String(value);
}
