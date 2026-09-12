import type { TokenLibrary } from '../domain/types';
import { createInitialSystemColors, type SystemColorInput } from '../features/variables/ColorRampGenerator';
import { createInitialPrimitiveGroups } from '../features/variables/PrimitiveValueEditor';
import { createFontFamilyVariable, createInitialFontFamily } from '../features/variables/FontFamilyEditor';
import { applyGlobalFont } from './globalFont';
import {
  createColorVariables,
  createNumberVariables,
  updateScaleCollection,
  updateThemeCollection
} from '../features/variables/PrimitiveSetupPanel';
import {
  createInitialAliasMap,
  createSemanticVariables,
  createTypefaceVariables,
  updateSemanticCollection
} from '../features/variables/SemanticSetupPanel';
import { createInitialOverrides, createSpacingVariables } from '../features/variables/SpacingSetupPanel';
import { createBrandVariables, createInitialBrands, updateBrandCollection } from '../features/variables/BrandSetupPanel';
import { createComponentVariables, createInitialComponentMap, updateComponentCollection } from '../features/variables/ComponentSetupPanel';

/**
 * The library a designer ends up with after pressing all three sync buttons in order:
 * Theme -> Scale -> Brand -> Semantic -> Component. Used for exports and tests that need
 * the full token set rather than the small starter fixture.
 *
 * `colors` and `fontFamily` exist so a caller can swap a base hue or the typeface and still get a
 * library built by this same chain — a second hand-rolled copy of the order would drift the moment
 * a layer is added to this one.
 */
export function buildSyncedLibrary(
  library: TokenLibrary,
  colors: SystemColorInput[] = createInitialSystemColors(),
  fontFamily: string = createInitialFontFamily()
): TokenLibrary {
  const withTheme = updateThemeCollection(library, createColorVariables(colors));
  const withScale = updateScaleCollection(withTheme, [
    ...createNumberVariables(createInitialPrimitiveGroups()),
    createFontFamilyVariable(fontFamily)
  ]);
  // Brand is built before Semantic: the brand-carrying semantic roles alias it, so creating
  // Semantic first would leave those aliases pointing at a collection that does not exist yet.
  const brands = createInitialBrands();
  const withBrand = updateBrandCollection(withScale, createBrandVariables(brands), brands);
  // Colour roles then numeric roles, both into Semantic: one collection, one density axis.
  const withSemantic = updateSemanticCollection(withBrand, [
    ...createSemanticVariables(createInitialAliasMap()),
    ...createSpacingVariables(createInitialOverrides()),
    ...createTypefaceVariables()
  ]);
  const withComponent = updateComponentCollection(withSemantic, createComponentVariables(createInitialComponentMap()));
  // Last, because it reads the text styles rather than the variable collections.
  return applyGlobalFont(withComponent, fontFamily);
}
