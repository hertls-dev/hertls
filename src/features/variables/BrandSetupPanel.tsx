import { useEffect, useMemo, useState } from 'react';
import type { DesignVariable, FigmaVariableScope, TokenLibrary, VariableCollection } from '../../domain/types';
import { asAlias, findCollection } from '../../lib/derive';
import type { AppCopy } from '../../i18n';
import { Disclosure } from '../../shared/ui/Disclosure';
import { TokenSelect } from '../../shared/ui/TokenSelect';
import { BASE_RAMP_STEP } from '../../lib/colorRamp';
import { SYSTEM_COLOR_ROLES } from './ColorRampGenerator';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/**
 * A brand is a product, and product names belong to the people shipping the product — so the
 * brand list is authored here rather than hardcoded. Each brand picks one hue ramp, and every
 * brand token resolves to a step of it; only the neutral-sourced tokens ignore the ramp.
 */
export interface BrandProfile {
  id: string;
  name: string;
  ramp: string;
}

interface BrandTokenDefinition {
  name: string;
  description: string;
  scopes: FigmaVariableScope[];
  /** 'ramp' resolves to `<the brand's ramp>/<step>`; 'neutral' is the same for every brand. */
  from: 'ramp' | 'neutral' | 'on';
  step: number;
}

export const BRAND_DEFINITIONS: BrandTokenDefinition[] = [
  { name: 'brand/action/primary/bg', description: 'Primary action background for this brand, light theme.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], from: 'ramp', step: 9 },
  { name: 'brand/action/primary/fg', description: 'Foreground measured to sit on the branded primary action background.', scopes: ['TEXT_FILL'], from: 'on', step: BASE_RAMP_STEP },
  { name: 'brand/action/primary/hover', description: 'Branded primary action hover background, light theme.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], from: 'ramp', step: 10 },
  { name: 'brand/action/primary/pressed', description: 'Branded primary action pressed background, light theme.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], from: 'ramp', step: 11 },
  { name: 'brand/surface/subtle', description: 'Subtle branded surface, light theme.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], from: 'ramp', step: 2 },
  // Step 11, not step 9. Step 9 is the seed verbatim and so does not move with the theme: a
  // white brand put a 1.02:1 focus ring on the light page, a black one a 1.11:1 ring on the
  // dark page, and the shipped default measured 2.06:1 — all of them invisible, none of them
  // reported. Step 11 is solved for a contrast floor and flips direction with the theme, which
  // is exactly what a focus indicator needs; across the ten QA brands its worst case is 5.47:1.
  { name: 'brand/border/focus', description: 'Branded focus ring colour. Step 11 tracks the theme; step 9 is the seed verbatim and can land invisibly on the page surface.', scopes: ['STROKE_COLOR'], from: 'ramp', step: 11 },
  { name: 'brand/content/link', description: 'Branded inline link colour. Step 11 is the low-contrast text step; step 9 is a solid fill and cannot carry body text.', scopes: ['TEXT_FILL'], from: 'ramp', step: 11 },
  { name: 'brand/content/on-brand', description: 'Text and icons placed directly on a branded solid surface.', scopes: ['TEXT_FILL'], from: 'on', step: BASE_RAMP_STEP },
  { name: 'brand/accent/bg', description: 'Branded accent background. Defaults to the brand hue: a product only needs a separate accent once it deliberately has one.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], from: 'ramp', step: 8 },
  { name: 'brand/accent/fg', description: 'Foreground measured to sit on the branded accent background.', scopes: ['TEXT_FILL'], from: 'on', step: BASE_RAMP_STEP }
];



/** Neutral is the shared foundation, never a brand hue. */
export const BRAND_RAMP_OPTIONS: string[] = SYSTEM_COLOR_ROLES.filter((role) => role.id !== 'neutral').map((role) => role.name);

const NEUTRAL_RAMP = 'color/neutral';

export function createInitialBrands(): BrandProfile[] {
  // One product, on the primary ramp. "Primary" is the first brand hue by definition, so a
  // single-product system should not reach for accent or secondary before it has a reason to.
  return [{ id: 'brand-1', name: 'Hertls', ramp: 'color/primary' }];
}

export function resolveBrandTarget(definition: BrandTokenDefinition, brand: BrandProfile): string {
  if (definition.from === 'neutral') return `${NEUTRAL_RAMP}/${definition.step}`;
  if (definition.from === 'on') return `${brand.ramp}/on-${definition.step}`;
  return `${brand.ramp}/${definition.step}`;
}

/** Per-brand, per-token overrides. Absent entries fall back to the resolved ramp step. */
export type BrandOverrides = Record<string, Record<string, string>>;

function targetFor(definition: BrandTokenDefinition, brand: BrandProfile, overrides: BrandOverrides): string {
  return overrides[definition.name]?.[brand.id] ?? resolveBrandTarget(definition, brand);
}

export function deriveBrands(library: TokenLibrary): BrandProfile[] {
  const collection = findCollection(library, 'BRAND');
  if (!collection || collection.modes.length === 0) return createInitialBrands();

  const anchor = BRAND_DEFINITIONS.find((definition) => definition.from === 'ramp');
  return collection.modes.map((mode, index) => {
    const variable = collection.variables.find((candidate) => candidate.name === anchor?.name);
    const target = asAlias(variable?.valuesByMode[mode.id])?.variableName;
    const ramp = target?.split('/').slice(0, 2).join('/');
    return {
      id: mode.id,
      name: mode.name,
      ramp: ramp && BRAND_RAMP_OPTIONS.includes(ramp) ? ramp : (createInitialBrands()[index]?.ramp ?? 'color/primary')
    };
  });
}

export function deriveBrandOverrides(library: TokenLibrary, brands: BrandProfile[]): BrandOverrides {
  const collection = findCollection(library, 'BRAND');
  if (!collection) return {};

  const overrides: BrandOverrides = {};
  for (const definition of BRAND_DEFINITIONS) {
    const variable = collection.variables.find((candidate) => candidate.name === definition.name);
    if (!variable) continue;
    for (const brand of brands) {
      const target = asAlias(variable.valuesByMode[brand.id])?.variableName;
      if (target && target !== resolveBrandTarget(definition, brand)) {
        overrides[definition.name] = { ...overrides[definition.name], [brand.id]: target };
      }
    }
  }
  return overrides;
}

function toVariableId(name: string): string {
  return `brand-${name.replace(/[/.]/g, '-')}`;
}

function toCssVariable(name: string): string {
  return `var(--${name.replace(/\//g, '-')})`;
}

export function createBrandVariables(brands: BrandProfile[], overrides: BrandOverrides = {}): DesignVariable[] {
  return BRAND_DEFINITIONS.map((definition) => ({
    id: toVariableId(definition.name),
    name: definition.name,
    resolvedType: 'COLOR',
    description: definition.description,
    scopes: definition.scopes,
    codeSyntax: [{ platform: 'WEB', value: toCssVariable(definition.name) }],
    valuesByMode: Object.fromEntries(
      brands.map((brand) => [
        brand.id,
        { type: 'VARIABLE_ALIAS' as const, collectionName: 'Theme', variableName: targetFor(definition, brand, overrides) }
      ])
    )
  }));
}

export function updateBrandCollection(library: TokenLibrary, variables: DesignVariable[], brands: BrandProfile[]): TokenLibrary {
  const brandCollection: VariableCollection = {
    id: 'collection-brand',
    name: 'Brand',
    role: 'BRAND',
    sortOrder: 4,
    hiddenFromPublishing: false,
    allowedConsumer: 'BRAND_OVERRIDES',
    description: 'Optional brand overlay. One mode per product; each product picks the hue ramp its brand tokens resolve against.',
    modes: brands.map((brand) => ({ id: brand.id, name: brand.name })),
    variables
  };

  const hasBrand = library.variables.collections.some((collection) => collection.role === 'BRAND');

  return {
    ...library,
    meta: { ...library.meta, updatedAt: new Date().toISOString() },
    variables: {
      ...library.variables,
      collections: hasBrand
        ? library.variables.collections.map((collection) =>
            collection.role === 'BRAND' ? { ...collection, ...brandCollection } : collection
          )
        : [...library.variables.collections, brandCollection].sort((a, b) => a.sortOrder - b.sortOrder)
    }
  };
}

function getPrimitiveColorNames(library: TokenLibrary): string[] {
  return (
    findCollection(library, 'THEME')
      ?.variables.filter((variable) => variable.resolvedType === 'COLOR')
      .map((variable) => variable.name)
      .sort() ?? []
  );
}

function nextBrandId(brands: BrandProfile[]): string {
  const used = new Set(brands.map((brand) => brand.id));
  let index = brands.length + 1;
  while (used.has(`brand-${index}`)) index += 1;
  return `brand-${index}`;
}

export function BrandSetupPanel({
  library,
  onLibraryChange,
  copy,
  onDirtyChange
}: {
  library: TokenLibrary;
  onLibraryChange: (library: TokenLibrary) => void;
  copy: AppCopy;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [brands, setBrands] = useState<BrandProfile[]>(() => deriveBrands(library));
  const [overrides, setOverrides] = useState<BrandOverrides>(() => deriveBrandOverrides(library, deriveBrands(library)));
  const [synced, setSynced] = useState(false);
  const primitiveColorNames = useMemo(() => getPrimitiveColorNames(library), [library]);
  const text = copy.variables.brand;

  const dirty = useMemo(() => {
    const libraryBrands = deriveBrands(library);
    return (
      JSON.stringify({ brands, overrides }) !==
      JSON.stringify({ brands: libraryBrands, overrides: deriveBrandOverrides(library, libraryBrands) })
    );
  }, [brands, overrides, library]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const namedBrands = brands.filter((brand) => brand.name.trim().length > 0);
  const duplicateNames = namedBrands.length !== new Set(namedBrands.map((brand) => brand.name.trim())).size;
  const blocked = namedBrands.length !== brands.length || duplicateNames;

  function updateBrand(id: string, patch: Partial<BrandProfile>): void {
    setBrands((current) => current.map((brand) => (brand.id === id ? { ...brand, ...patch } : brand)));
  }

  function addBrand(): void {
    setBrands((current) => {
      const id = nextBrandId(current);
      const ramp = BRAND_RAMP_OPTIONS.find((option) => !current.some((brand) => brand.ramp === option)) ?? BRAND_RAMP_OPTIONS[0];
      return [...current, { id, name: '', ramp }];
    });
  }

  function removeBrand(id: string): void {
    setBrands((current) => (current.length <= 1 ? current : current.filter((brand) => brand.id !== id)));
    setOverrides((current) =>
      Object.fromEntries(
        Object.entries(current)
          .map(([token, byBrand]) => [token, Object.fromEntries(Object.entries(byBrand).filter(([brandId]) => brandId !== id))])
          .filter(([, byBrand]) => Object.keys(byBrand as Record<string, string>).length > 0)
      )
    );
  }

  function updateTarget(tokenName: string, brandId: string, target: string): void {
    setOverrides((current) => ({ ...current, [tokenName]: { ...current[tokenName], [brandId]: target } }));
  }

  function syncBrand(): void {
    if (blocked) return;
    onLibraryChange(updateBrandCollection(library, createBrandVariables(brands, overrides), brands));
    setSynced(true);
    window.setTimeout(() => setSynced(false), 1600);
  }

  return (
    <div className="semantic-setup">
      <div className="primitive-setup__intro">
        <div>
          <p className="eyebrow">{text.eyebrow}</p>
          <h3>{text.title}</h3>
          <p>{text.description}</p>
        </div>
        <div className="primitive-setup__sync">
          {blocked ? (
            <p className="primitive-setup__blocked" role="alert">
              {text.syncBlocked}
            </p>
          ) : null}
          <Button type="button" onClick={syncBrand} disabled={blocked}>
            {synced ? text.synced : text.syncToBrand}
          </Button>
        </div>
      </div>

      <div className="brand-list">
        {brands.map((brand, index) => (
          <div key={brand.id} className="brand-list__row">
            <label>
              <span>{text.productName}</span>
              <input
                type="text"
                value={brand.name}
                placeholder={`${text.productPlaceholder} ${index + 1}`}
                onChange={(event) => updateBrand(brand.id, { name: event.target.value })}
              />
            </label>
            <label>
              <span>{text.productRamp}</span>
              <Select value={brand.ramp} onValueChange={(value) => updateBrand(brand.id, { ramp: value })}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BRAND_RAMP_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <Button type="button" onClick={() => removeBrand(brand.id)} disabled={brands.length <= 1}>
              {text.removeProduct}
            </Button>
          </div>
        ))}
        <Button type="button" onClick={addBrand}>
          {text.addProduct}
        </Button>
      </div>

      <Disclosure title={copy.disclosure.roleTable} meta={`${BRAND_DEFINITIONS.length} ${copy.disclosure.roles}`}>
        <div className="semantic-table">
          <div className="semantic-table__row semantic-table__row--head" style={{ gridTemplateColumns: `minmax(220px, 1.2fr) repeat(${brands.length}, minmax(180px, 1fr)) minmax(180px, 1fr)` }}>
            <span>{text.token}</span>
            {brands.map((brand, index) => (
              <span key={brand.id}>{brand.name.trim() || `${text.productPlaceholder} ${index + 1}`}</span>
            ))}
            <span>{copy.variables.semantic.scopes}</span>
          </div>
          {BRAND_DEFINITIONS.map((definition) => (
            <div
              key={definition.name}
              className="semantic-table__row"
              style={{ gridTemplateColumns: `minmax(220px, 1.2fr) repeat(${brands.length}, minmax(180px, 1fr)) minmax(180px, 1fr)` }}
            >
              <strong>{definition.name}</strong>
              {brands.map((brand) => {
                const current = targetFor(definition, brand, overrides);
                return (
                  <TokenSelect
                    key={brand.id}
                    value={current}
                    options={primitiveColorNames}
                    onChange={(target) => updateTarget(definition.name, brand.id, target)}
                    ariaLabel={`${definition.name} — ${brand.name}`}
                  />
                );
              })}
              <span className="scope-list">{definition.scopes.join(', ')}</span>
            </div>
          ))}
        </div>
      </Disclosure>
    </div>
  );
}
