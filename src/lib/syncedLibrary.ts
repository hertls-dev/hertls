import type { TokenLibrary } from '../domain/types';
import { createInitialSystemColors, type SystemColorInput } from '../features/variables/ColorRampGenerator';
import { createInitialPrimitiveGroups } from '../features/variables/PrimitiveValueEditor';
import { createFontFamilyVariable, createInitialFontFamily } from '../features/variables/FontFamilyEditor';
import {
  createIconFamilyVariables,
  createInitialIconLibrary,
  type IconLibrarySelection
} from '../features/variables/IconLibraryEditor';
import { applyGeneratedStyles, generateStyles, listColorFamilies } from './generatedStyles';
import { applyGlobalFont } from './globalFont';
import {
  createColorVariables,
  createNumberVariables,
  updateScaleCollection,
  updateThemeCollection
} from '../features/variables/PrimitiveSetupPanel';
import {
  applyIconRole,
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
 * `colors`, `fontFamily` and `iconLibrary` exist so a caller can swap a base hue, the typeface or
 * the icon set and still get a library built by this same chain — a second hand-rolled copy of the
 * order would drift the moment a layer is added to this one.
 */
export function buildSyncedLibrary(
  library: TokenLibrary,
  colors: SystemColorInput[] = createInitialSystemColors(),
  fontFamily: string = createInitialFontFamily(),
  iconLibrary: IconLibrarySelection = createInitialIconLibrary()
): TokenLibrary {
  const withTheme = updateThemeCollection(library, createColorVariables(colors));
  const withScale = updateScaleCollection(withTheme, [
    ...createNumberVariables(createInitialPrimitiveGroups()),
    createFontFamilyVariable(fontFamily),
    ...createIconFamilyVariables(iconLibrary)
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
  // The icon role is applied after the semantic roles exist, and separately from them, because an
  // empty selection has to take the role back out rather than leave it aliasing nothing.
  const withIcons = applyIconRole(withSemantic, iconLibrary);
  const withComponent = updateComponentCollection(withIcons, createComponentVariables(createInitialComponentMap()));
  // Styles after the roles, because every one of them is derived from a role. Every family
  // publishes by default: a paint style for 17 of 79 colour roles, which is what the fixture
  // held, was not a decision anyone had made.
  const withStyles = applyGeneratedStyles(
    withComponent,
    generateStyles(withComponent, listColorFamilies(withComponent).map((entry) => entry.family), fontFamily)
  );
  // Last, because it reads the text styles rather than the variable collections — and because
  // generating them replaced the fontFamily binding it adds.
  return applyGlobalFont(withStyles, fontFamily);
}
