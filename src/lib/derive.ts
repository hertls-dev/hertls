import type { TokenLibrary, VariableAliasValue, VariableCollection, VariableCollectionRole, VariableModeValue } from '../domain/types';

/**
 * Helpers for reading editable state back out of a library. The setup panels hold local
 * state, so without these an imported library would be silently overwritten by the panel
 * defaults the moment the designer pressed Sync.
 */

export function findCollection(library: TokenLibrary, role: VariableCollectionRole): VariableCollection | undefined {
  return library.variables.collections.find((collection) => collection.role === role);
}

export function findVariableValue(
  library: TokenLibrary,
  role: VariableCollectionRole,
  variableName: string,
  modeIndex = 0
): VariableModeValue | undefined {
  const collection = findCollection(library, role);
  const variable = collection?.variables.find((candidate) => candidate.name === variableName);
  const mode = collection?.modes[modeIndex];
  if (!variable || !mode) return undefined;
  return variable.valuesByMode[mode.id];
}

export function asAlias(value: VariableModeValue | undefined): VariableAliasValue | undefined {
  return typeof value === 'object' && value !== null && 'type' in value && value.type === 'VARIABLE_ALIAS' ? value : undefined;
}

export function asNumber(value: VariableModeValue | undefined): number | undefined {
  return typeof value === 'number' ? value : undefined;
}
