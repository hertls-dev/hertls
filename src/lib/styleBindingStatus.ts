import type { FigmaStyleKind, StyleVariableBinding, TokenLibrary } from '../domain/types';

const STYLE_NAME_PATTERN = /^[A-Z][A-Za-z0-9]*(?: [A-Za-z0-9]+)*(?:\/[A-Z0-9][A-Za-z0-9]*(?: [A-Za-z0-9]+)*)+$/;
const COLOUR_PROPERTY_PATTERN = /(^|\.)color$/;

function styleNames(library: TokenLibrary): Record<FigmaStyleKind, Set<string>> {
  return {
    PAINT: new Set(library.styles.paint.map((style) => style.name)),
    TEXT: new Set(library.styles.text.map((style) => style.name)),
    EFFECT: new Set(library.styles.effect.map((style) => style.name)),
    GRID: new Set(library.styles.grid.map((style) => style.name))
  };
}

function bindingVariable(library: TokenLibrary, binding: StyleVariableBinding) {
  return library.variables.collections
    .find((collection) => collection.name === binding.collectionName)
    ?.variables.find((variable) => variable.name === binding.variableName);
}

export interface BindingStatus {
  missing: boolean;
  issue: boolean;
}

export function getBindingStatus(library: TokenLibrary, binding: StyleVariableBinding): BindingStatus {
  const names = styleNames(library);
  const styleExists = names[binding.styleKind].has(binding.styleName);
  const collection = library.variables.collections.find((candidate) => candidate.name === binding.collectionName);
  const variable = bindingVariable(library, binding);
  const missing = !styleExists || !variable;
  const bindable = binding.styleKind !== 'GRID';
  const consumable = collection?.role === 'SEMANTIC' || collection?.role === 'BRAND';
  const expectedType = COLOUR_PROPERTY_PATTERN.test(binding.property)
    ? 'COLOR'
    : binding.property === 'fontFamily'
      ? 'STRING'
      : 'FLOAT';
  const typeMatches = variable ? variable.resolvedType === expectedType : false;

  return {
    missing,
    issue: !bindable || missing || !consumable || !typeMatches
  };
}

export interface StyleStatus {
  bindingCount: number;
  issue: boolean;
}

export function getStyleStatus(library: TokenLibrary, kind: FigmaStyleKind, styleName: string): StyleStatus {
  const bindings = library.bindings.filter(
    (binding) => binding.styleKind === kind && binding.styleName === styleName
  );
  const properties = new Set(bindings.map((binding) => binding.property));
  const hasColour = [...properties].some((property) => COLOUR_PROPERTY_PATTERN.test(property));
  const hasRadius = [...properties].some((property) => property.endsWith('.radius'));

  let requiredBindingsMissing = false;
  if (kind === 'PAINT') requiredBindingsMissing = !hasColour;
  if (kind === 'TEXT') {
    requiredBindingsMissing = !properties.has('fontFamily') || !properties.has('fontSize') || !properties.has('lineHeight');
  }
  if (kind === 'EFFECT') requiredBindingsMissing = !hasColour || !hasRadius;

  let styleSpecificIssue = false;
  if (kind === 'GRID') {
    const style = library.styles.grid.find((candidate) => candidate.name === styleName);
    if (style) {
      const { pattern, alignment, offset, sectionSize } = style.layoutGrid;
      const isRowsOrColumns = pattern === 'COLUMNS' || pattern === 'ROWS';
      const offsetAllowed = !isRowsOrColumns || alignment === 'MIN' || alignment === 'MAX' || alignment === 'STRETCH';
      styleSpecificIssue = (offset !== undefined && !offsetAllowed) || (sectionSize !== undefined && alignment === 'STRETCH');
    }
  }

  return {
    bindingCount: bindings.length,
    issue:
      !STYLE_NAME_PATTERN.test(styleName) ||
      requiredBindingsMissing ||
      styleSpecificIssue ||
      bindings.some((binding) => getBindingStatus(library, binding).issue)
  };
}
