import type { TokenLibrary } from '../domain/types';
import { createInitialSystemColors } from '../features/variables/ColorRampGenerator';
import { createInitialPrimitiveGroups } from '../features/variables/PrimitiveValueEditor';
import {
  createColorVariables,
  createNumberVariables,
  updateScaleCollection,
  updateThemeCollection
} from '../features/variables/PrimitiveSetupPanel';
import { createInitialAliasMap, createSemanticVariables, updateSemanticCollection } from '../features/variables/SemanticSetupPanel';
import { createInitialOverrides, createSpacingVariables } from '../features/variables/SpacingSetupPanel';
import { createBrandVariables, createInitialBrands, updateBrandCollection } from '../features/variables/BrandSetupPanel';
import { createComponentVariables, createInitialComponentMap, updateComponentCollection } from '../features/variables/ComponentSetupPanel';

/**
 * The library a designer ends up with after pressing all three sync buttons in order:
 * Theme -> Scale -> Brand -> Semantic -> Component. Used for exports and tests that need
 * the full token set rather than the small starter fixture.
 */
export function buildSyncedLibrary(library: TokenLibrary): TokenLibrary {
  const withTheme = updateThemeCollection(library, createColorVariables(createInitialSystemColors()));
  const withScale = updateScaleCollection(withTheme, createNumberVariables(createInitialPrimitiveGroups()));
  // Brand is built before Semantic: the brand-carrying semantic roles alias it, so creating
  // Semantic first would leave those aliases pointing at a collection that does not exist yet.
  const brands = createInitialBrands();
  const withBrand = updateBrandCollection(withScale, createBrandVariables(brands), brands);
  // Colour roles then numeric roles, both into Semantic: one collection, one density axis.
  const withSemantic = updateSemanticCollection(withBrand, [
    ...createSemanticVariables(createInitialAliasMap()),
    ...createSpacingVariables(createInitialOverrides())
  ]);
  return updateComponentCollection(withSemantic, createComponentVariables(createInitialComponentMap()));
}
