import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { ICON_FAMILY_ROLE } from '../features/variables/IconLibraryEditor';
import { SYSTEM_COLOR_ROLES } from '../features/variables/ColorRampGenerator';
import { SEMANTIC_COLOR_DEFINITIONS, SEMANTIC_TYPEFACE_DEFINITIONS } from '../features/variables/SemanticSetupPanel';
import { BRAND_DEFINITIONS, createInitialBrands, resolveBrandTarget } from '../features/variables/BrandSetupPanel';
import { SPACING_DEFINITIONS } from '../features/variables/SpacingSetupPanel';
import { COMPONENT_DEFINITIONS } from '../features/variables/ComponentSetupPanel';
import { buildImportManifest } from './figmaDtcg';
import { buildComponentsExport } from './figmaComponents';
import { buildSyncedLibrary } from './syncedLibrary';
import { validateVariableSpec } from './variableSpecRules';

const synced = buildSyncedLibrary(sampleLibrary);
const primitives = synced.variables.collections.find((collection) => collection.role === 'THEME')!;
const semantic = synced.variables.collections.find((collection) => collection.role === 'SEMANTIC')!;
// Numeric roles share the Semantic collection with the colour roles.
const numericRoles = SPACING_DEFINITIONS.map((definition) => definition.name);
const brand = synced.variables.collections.find((collection) => collection.role === 'BRAND')!;
const component = synced.variables.collections.find((collection) => collection.role === 'COMPONENT')!;

const rampOf = (name: string) => name.split('/').slice(0, 2).join('/');
const primitiveRamps = new Set(
  primitives.variables.filter((variable) => variable.resolvedType === 'COLOR').map((variable) => rampOf(variable.name))
);
const semanticNames = new Set(semantic.variables.map((variable) => variable.name));

function rampsConsumedBySemantic(): Set<string> {
  const consumed = new Set<string>();
  for (const variable of semantic.variables) {
    for (const value of Object.values(variable.valuesByMode)) {
      if (typeof value === 'object' && value !== null && 'type' in value) {
        consumed.add(rampOf((value as { variableName: string }).variableName));
      }
    }
  }
  return consumed;
}

describe('semantic layer completeness', () => {
  it('gives every primitive colour ramp at least one semantic consumer', () => {
    const consumed = rampsConsumedBySemantic();
    expect([...primitiveRamps].filter((ramp) => !consumed.has(ramp)).sort()).toEqual([]);
  });

  it('resolves every semantic target promised by a colour ramp role', () => {
    // Ramp roles advertise which semantic tokens they feed; a `*` suffix is a prefix match.
    const unresolved: string[] = [];
    for (const role of SYSTEM_COLOR_ROLES) {
      for (const target of role.semanticTargets) {
        const matched = target.endsWith('*')
          ? [...semanticNames].some((name) => name.startsWith(target.slice(0, -1)))
          : semanticNames.has(target);
        if (!matched) unresolved.push(`${role.id}: ${target}`);
      }
    }
    expect(unresolved).toEqual([]);
  });

  it('pairs every solid semantic background with a foreground', () => {
    const missing = [...semanticNames]
      .filter((name) => /\/bg$/.test(name))
      .map((name) => name.replace(/\/bg$/, '/fg'))
      .filter((fg) => !semanticNames.has(fg));
    expect(missing).toEqual([]);
  });

  it('aliases every semantic value into Primitives or Brand', () => {
    // Numeric roles carry literal density overrides outside their base mode by design.
    const offenders: string[] = [];
    const base = semantic.modes[0].id;
    for (const variable of semantic.variables) {
      const numeric = numericRoles.includes(variable.name);
      for (const [mode, value] of Object.entries(variable.valuesByMode)) {
        const isAlias = typeof value === 'object' && value !== null && 'type' in value;
        if (!isAlias) {
          if (!numeric || mode === base) offenders.push(`${variable.name}/${mode}: raw value`);
          continue;
        }
        if (!['Theme', 'Scale', 'Brand'].includes((value as { collectionName: string }).collectionName)) {
          offenders.push(`${variable.name}/${mode}: aliases ${(value as { collectionName: string }).collectionName}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('carries the density axis, not the theme axis', () => {
    // Theme lives on Primitives; this collection's modes are densities.
    expect(semantic.modes.map((mode) => mode.name)).toEqual(['Default', 'Compact', 'Comfortable']);
  });

  it('maps each colour role to one step across every density', () => {
    // A colour role does not vary with density, so all three modes hold the same alias.
    for (const variable of semantic.variables) {
      if (numericRoles.includes(variable.name)) continue;
      const targets = new Set(
        Object.values(variable.valuesByMode).map((value) => JSON.stringify(value))
      );
      expect(targets.size, variable.name).toBe(1);
    }
  });

  it('still resolves that one step to a different colour in each theme', () => {
    // Proves the theme really moved down rather than disappearing.
    const resolve = (name: string, theme: string) => {
      const variable = semantic.variables.find((candidate) => candidate.name === name)!;
      const alias = Object.values(variable.valuesByMode)[0] as { collectionName: string; variableName: string };
      const collection = synced.variables.collections.find((c) => c.name === alias.collectionName)!;
      let target = collection.variables.find((v) => v.name === alias.variableName)!;
      let owner = collection;
      while (true) {
        const mode = owner.modes.find((m) => m.name === theme) ?? owner.modes[0];
        const value = target.valuesByMode[mode.id];
        if (typeof value === 'object' && value !== null && 'type' in value) {
          const next = value as { collectionName: string; variableName: string };
          owner = synced.variables.collections.find((c) => c.name === next.collectionName)!;
          target = owner.variables.find((v) => v.name === next.variableName)!;
          continue;
        }
        return JSON.stringify(value);
      }
    };
    expect(resolve('color/surface/default', 'Light')).not.toEqual(resolve('color/surface/default', 'Dark'));
    expect(resolve('color/content/primary', 'Light')).not.toEqual(resolve('color/content/primary', 'Dark'));
  });

  it('keeps the definition list and the synced collection in step', () => {
    // The icon role comes last and is conditional — it exists only while an icon set is chosen,
    // so it is named here rather than declared in a static list.
    expect(semantic.variables.map((variable) => variable.name)).toEqual([
      ...SEMANTIC_COLOR_DEFINITIONS.map((definition) => definition.name),
      ...numericRoles,
      ...SEMANTIC_TYPEFACE_DEFINITIONS.map((definition) => definition.name),
      ICON_FAMILY_ROLE
    ]);
  });

  it('clears every spec-gate error on the synced library', () => {
    const checks = validateVariableSpec(synced, 'en');
    expect(checks.filter((check) => check.severity === 'error').map((check) => check.detail)).toEqual([]);
  });

  it('raises no spec-gate warning against a semantic variable', () => {
    const checks = validateVariableSpec(synced, 'en');
    const semanticWarnings = checks
      .filter((check) => check.severity === 'warning')
      .filter((check) => [...semanticNames].some((name) => check.detail.startsWith(`${name}:`)));
    expect(semanticWarnings.map((check) => check.detail)).toEqual([]);
  });
});

describe('numeric roles inside Semantic', () => {
  const familyOf = (name: string) => name.split('/')[0];
  const numericFamilies = new Set(
    primitives.variables.filter((variable) => variable.resolvedType === 'FLOAT').map((variable) => familyOf(variable.name))
  );

  it('gives every numeric primitive family a consumer', () => {
    const consumed = new Set<string>();
    for (const variable of semantic.variables) {
      for (const value of Object.values(variable.valuesByMode)) {
        if (typeof value === 'object' && value !== null && 'type' in value) {
          consumed.add(familyOf((value as { variableName: string }).variableName));
        }
      }
    }
    expect([...numericFamilies].filter((family) => !consumed.has(family)).sort()).toEqual([]);
  });

  it('anchors the base mode to a primitive and leaves the density modes literal', () => {
    const offenders: string[] = [];
    for (const variable of semantic.variables.filter((v) => numericRoles.includes(v.name))) {
      const base = variable.valuesByMode[semantic.modes[0].id];
      if (typeof base !== 'object' || base === null || !('type' in base)) offenders.push(`${variable.name}: base is literal`);
      for (const mode of semantic.modes.slice(1)) {
        if (typeof variable.valuesByMode[mode.id] !== 'number') offenders.push(`${variable.name}/${mode.name}: not a number`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('pairs every font size with a line height of the same role', () => {
    const names = new Set(SPACING_DEFINITIONS.map((definition) => definition.name));
    const missing = [...names]
      .filter((name) => name.startsWith('font-size/'))
      .map((name) => name.replace(/^font-size\//, 'line-height/'))
      .filter((pair) => !names.has(pair));
    expect(missing).toEqual([]);
  });
});

describe('brand layer completeness', () => {
  const brandNames = new Set(brand.variables.map((variable) => variable.name));

  it('aliases every brand value into Primitives, in every brand mode', () => {
    const offenders: string[] = [];
    for (const variable of brand.variables) {
      for (const mode of brand.modes) {
        const value = variable.valuesByMode[mode.id];
        if (typeof value !== 'object' || value === null || !('type' in value)) {
          offenders.push(`${variable.name}/${mode.name}: raw value`);
        } else if ((value as { collectionName: string }).collectionName !== 'Theme') {
          offenders.push(`${variable.name}/${mode.name}: aliases ${(value as { collectionName: string }).collectionName}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('pairs every solid brand background with a foreground', () => {
    const missing = [...brandNames]
      .filter((name) => /\/bg$/.test(name))
      .map((name) => name.replace(/\/bg$/, '/fg'))
      .filter((fg) => !brandNames.has(fg));
    expect(missing).toEqual([]);
  });

  it('keeps the brand overlay small enough to stay an overlay', () => {
    // A brand layer that grows past a handful of roles is really a second semantic layer.
    // The cap allows a light/dark pair for each hue-carrying role.
    expect(brand.variables.length).toBeLessThanOrEqual(20);
    expect(brand.variables.length).toBe(BRAND_DEFINITIONS.length);
  });

  it('binds a measured on-colour rather than assuming near-white', () => {
    // Eight of nine ramps want dark text on their solid fill; hardcoding near-white was wrong
    // for all of them, and that is what shipped a 2.09:1 primary button.
    const onColourRoles = BRAND_DEFINITIONS.filter((definition) => definition.from === 'on');
    expect(onColourRoles.length).toBeGreaterThan(0);
    const [product] = createInitialBrands();
    for (const definition of onColourRoles) {
      expect(resolveBrandTarget(definition, product), definition.name).toBe(`${product.ramp}/on-9`);
    }
  });

  it('is actually consumed by the semantic layer', () => {
    // A brand overlay nobody aliases re-hues nothing on a product swap.
    const consumed = new Set<string>();
    for (const variable of semantic.variables) {
      for (const value of Object.values(variable.valuesByMode)) {
        if (typeof value === 'object' && value !== null && 'type' in value && (value as { collectionName: string }).collectionName === 'Brand') {
          consumed.add((value as { variableName: string }).variableName);
        }
      }
    }
    expect(consumed.size).toBeGreaterThan(0);
  });

  it('names its modes after products rather than shipping a vendor name', () => {
    // The mode name becomes the Figma mode, so it has to be the user's product name.
    for (const mode of brand.modes) expect(mode.name.trim().length).toBeGreaterThan(0);
    expect(brand.modes.map((mode) => mode.name)).not.toContain('MetaComp');
    expect(brand.modes.map((mode) => mode.name)).not.toContain('ALPay');
  });

  it('resolves every hue-carrying token against the product ramp', () => {
    const [product] = createInitialBrands();
    for (const definition of BRAND_DEFINITIONS.filter((d) => d.from === 'ramp')) {
      expect(resolveBrandTarget(definition, product), definition.name).toBe(`${product.ramp}/${definition.step}`);
    }
  });
});

describe('component layer completeness', () => {
  const CONSUMABLE = new Set(['Semantic', 'Spacing', 'Brand']);
  const allNames = new Set(synced.variables.collections.flatMap((collection) => collection.variables.map((v) => v.name)));
  const componentNames = new Set(component.variables.map((variable) => variable.name));

  it('exists as its own numbered collection with a single mode', () => {
    expect(component.name).toBe('Component');
    expect(component.sortOrder).toBe(5);
    expect(component.modes.map((mode) => mode.name)).toEqual(['Default']);
    expect(component.hiddenFromPublishing).toBe(true);
  });

  it('never reaches past the consumable tier into Primitives', () => {
    const offenders: string[] = [];
    for (const variable of component.variables) {
      for (const value of Object.values(variable.valuesByMode)) {
        if (typeof value !== 'object' || value === null || !('type' in value)) {
          offenders.push(`${variable.name}: raw value`);
          continue;
        }
        const source = (value as { collectionName: string }).collectionName;
        if (!CONSUMABLE.has(source)) offenders.push(`${variable.name}: aliases ${source}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('resolves every aliased target', () => {
    const dangling: string[] = [];
    for (const variable of component.variables) {
      for (const value of Object.values(variable.valuesByMode)) {
        if (typeof value === 'object' && value !== null && 'type' in value) {
          const target = (value as { variableName: string }).variableName;
          if (!allNames.has(target)) dangling.push(`${variable.name} -> ${target}`);
        }
      }
    }
    expect(dangling).toEqual([]);
  });

  it('matches the resolved type to the variable it actually aliases', () => {
    // A colour token aliasing a number cannot be bound in Figma, and the two families now
    // share a collection, so the only honest check is against the target itself.
    const targets = new Map(
      synced.variables.collections.flatMap((collection) => collection.variables.map((v) => [v.name, v.resolvedType]))
    );
    const offenders = COMPONENT_DEFINITIONS.filter((definition) => {
      const variable = component.variables.find((candidate) => candidate.name === definition.name)!;
      return variable.resolvedType !== targets.get(definition.target);
    }).map((definition) => `${definition.name} -> ${definition.target}`);
    expect(offenders).toEqual([]);
  });

  it('names every token as component/part/property', () => {
    const offenders = [...componentNames].filter((name) => name.split('/').length !== 3);
    expect(offenders).toEqual([]);
  });

  it('pairs every component background with a foreground in the same part', () => {
    const missing = [...componentNames]
      .filter((name) => /\/bg$/.test(name))
      .map((name) => name.replace(/\/bg$/, '/fg'))
      .filter((fg) => !componentNames.has(fg));
    expect(missing).toEqual([]);
  });

  it('gives every token family a component, and every component its family', () => {
    // A bound that gets raised every time a component lands is not a guard. What actually has to
    // hold is the pairing: a `progress/*` family with no Progress set is a tier growing on its
    // own, and a set with no family is a component reaching past the tier for its values.
    const families = new Set([...componentNames].map((name) => name.split('/')[0]));
    // `InputNumber` owns the `input-number/*` family, so the comparison is on the slug rather
    // than on a bare lowercase of the name.
    const slug = (name: string) => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
    const sets = new Set(buildComponentsExport(synced).sets.map((set) => slug(set.name)));

    expect([...families].filter((family) => !sets.has(family)).sort()).toEqual([]);
    expect([...sets].filter((set) => !families.has(set)).sort()).toEqual([]);
    expect(component.variables.length).toBe(COMPONENT_DEFINITIONS.length);
  });
});

describe('collection identity and order', () => {
  const LAYERS = ['Theme', 'Scale', 'Semantic', 'Brand', 'Component'];

  it('names every collection after its layer, with no numeric prefix', () => {
    // The prefix used to be load-bearing for Figma's panel order. It is gone, so the name is
    // now purely an identifier — and every alias and the import manifest key off it.
    const names = [...synced.variables.collections].sort((a, b) => a.sortOrder - b.sortOrder).map((c) => c.name);
    expect(names).toEqual(LAYERS);
    for (const name of names) expect(name).not.toMatch(/^\d/);
  });

  it('gives every collection a distinct sortOrder in layer order', () => {
    // Figma exposes no reorder API, so creation order is final and sortOrder is what drives it.
    const sortOrders = synced.variables.collections.map((c) => c.sortOrder);
    expect(new Set(sortOrders).size).toBe(sortOrders.length);
    const byOrder = [...synced.variables.collections].sort((a, b) => a.sortOrder - b.sortOrder);
    expect(byOrder.map((c) => c.role)).toEqual(['THEME', 'SCALE', 'SEMANTIC', 'BRAND', 'COMPONENT']);
  });

  it('lists the collections in that same order in the import manifest', () => {
    // An importer creates a collection the first time it meets one, so manifest key order is
    // what actually decides the panel order in Figma.
    expect(Object.keys(buildImportManifest(synced).collections)).toEqual(LAYERS);
  });

  it('points every alias at a collection that exists under its new name', () => {
    const names = new Set(synced.variables.collections.map((c) => c.name));
    const offenders: string[] = [];
    for (const collection of synced.variables.collections) {
      for (const variable of collection.variables) {
        for (const value of Object.values(variable.valuesByMode)) {
          if (typeof value === 'object' && value !== null && 'type' in value) {
            const target = (value as { collectionName: string }).collectionName;
            if (!names.has(target)) offenders.push(`${variable.name} -> ${target}`);
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
