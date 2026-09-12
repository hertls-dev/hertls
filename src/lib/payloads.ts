import type { TokenLibrary, VariableModeValue } from '../domain/types';
import { isRgbaColor, rgbaToHex } from './color';

export interface PluginPayloadEnvelope {
  meta: TokenLibrary['meta'];
  action: 'CREATE_VARIABLES' | 'CREATE_STYLES' | 'BIND_STYLES_TO_VARIABLES' | 'CREATE_ALL';
  variables?: TokenLibrary['variables'];
  styles?: TokenLibrary['styles'];
  bindings?: TokenLibrary['bindings'];
}

export function createVariablesPluginPayload(library: TokenLibrary): PluginPayloadEnvelope {
  return { meta: library.meta, action: 'CREATE_VARIABLES', variables: library.variables };
}

export function createStylesPluginPayload(library: TokenLibrary): PluginPayloadEnvelope {
  return { meta: library.meta, action: 'CREATE_STYLES', styles: library.styles };
}

export function createBindingsPluginPayload(library: TokenLibrary): PluginPayloadEnvelope {
  return { meta: library.meta, action: 'BIND_STYLES_TO_VARIABLES', bindings: library.bindings };
}

export function createCombinedPluginPayload(library: TokenLibrary): PluginPayloadEnvelope {
  return {
    meta: library.meta,
    action: 'CREATE_ALL',
    variables: library.variables,
    styles: library.styles,
    bindings: library.bindings
  };
}

function serializeRestValue(value: VariableModeValue): unknown {
  if (isRgbaColor(value)) return value;
  if (typeof value === 'object' && value !== null && 'type' in value) {
    return {
      type: 'VARIABLE_ALIAS',
      collectionName: value.collectionName,
      variableName: value.variableName
    };
  }
  return value;
}

export function createRestVariablesPayload(library: TokenLibrary): Record<string, unknown> {
  const variableCollections: Array<Record<string, unknown>> = [];
  const variableModes: Array<Record<string, unknown>> = [];
  const variables: Array<Record<string, unknown>> = [];
  const variableModeValues: Array<Record<string, unknown>> = [];

  for (const collection of library.variables.collections) {
    variableCollections.push({
      action: 'CREATE',
      id: collection.id,
      name: collection.name,
      hiddenFromPublishing: collection.hiddenFromPublishing
    });

    for (const mode of collection.modes) {
      variableModes.push({
        action: 'CREATE',
        id: `${collection.id}/${mode.id}`,
        name: mode.name,
        variableCollectionId: collection.id
      });
    }

    for (const variable of collection.variables) {
      variables.push({
        action: 'CREATE',
        id: variable.id,
        name: variable.name,
        resolvedType: variable.resolvedType,
        variableCollectionId: collection.id,
        description: variable.description,
        scopes: variable.scopes ?? [],
        codeSyntax: variable.codeSyntax ?? []
      });

      for (const [modeId, value] of Object.entries(variable.valuesByMode)) {
        variableModeValues.push({
          variableId: variable.id,
          modeId: `${collection.id}/${modeId}`,
          value: serializeRestValue(value)
        });
      }
    }
  }

  return { variableCollections, variableModes, variables, variableModeValues };
}

function toDesignTokenValue(value: VariableModeValue): unknown {
  if (isRgbaColor(value)) return rgbaToHex(value);
  if (typeof value === 'object' && value !== null && 'type' in value) {
    return `{${value.collectionName}/${value.variableName}}`;
  }
  return value;
}

export function createPortableDesignTokenExport(library: TokenLibrary): Record<string, unknown> {
  return {
    $description: library.meta.description,
    $version: library.meta.version,
    variables: Object.fromEntries(
      library.variables.collections.map((collection) => [
        collection.name,
        {
          $type: 'group',
          $description: collection.description,
          modes: collection.modes,
          tokens: Object.fromEntries(
            collection.variables.map((variable) => [
              variable.name,
              {
                $type: variable.resolvedType.toLowerCase(),
                $description: variable.description,
                $extensions: {
                  figma: {
                    scopes: variable.scopes,
                    codeSyntax: variable.codeSyntax ?? [],
                    collectionRole: collection.role
                  }
                },
                $value: Object.fromEntries(
                  Object.entries(variable.valuesByMode).map(([modeId, value]) => [modeId, toDesignTokenValue(value)])
                )
              }
            ])
          )
        }
      ])
    ),
    styles: library.styles,
    bindings: library.bindings
  };
}
