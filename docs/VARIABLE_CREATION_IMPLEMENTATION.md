# Variable Creation Implementation

This project treats `docs/Figma变量规范.md` as the source rulebook for creating Figma Variables.

The UI supports English and Chinese. English mode keeps the product term `Spec Gate`; Chinese mode shows `变量规范检查`. The rule list is now expressed as a pre-submit checklist (`Pre-submit Checklist` / `提交前检查清单`).

## Product model

```text
[1. Primitives]
  raw values, single Value mode, hidden from publishing
      |
      v
[2. Semantic]
  Light / Dark, designer-facing, aliases only
      |
      v
[5. Component]
  optional component-specific aliases

[3. Spacing]
  Default / Compact / Comfortable density mapping

[4. Brand]
  optional brand overlay for a small number of brand tokens
```

## Implementation changes

1. `src/i18n.ts`
   - Adds English / Chinese UI copy.
   - English UI displays `Spec Gate` and `Pre-submit Checklist`.
   - Chinese UI displays `变量规范检查` and `提交前检查清单`.

2. `src/domain/types.ts`
   - Adds `VariableCollectionRole`.
   - Adds `hiddenFromPublishing` to collections.
   - Adds `scopes` as a required variable field.
   - Adds `codeSyntax` with Web/iOS/Android platform support.
   - Adds a creation policy object for spec-level defaults.

3. `src/domain/sampleLibrary.ts`
   - Uses numbered collections: `1. Primitives`, `2. Semantic`, `3. Spacing`, `4. Brand`.
   - Uses `Value` mode for primitives.
   - Uses `Light` / `Dark` for semantic variables.
   - Uses `Default` / `Compact` / `Comfortable` for spacing.
   - Uses semantic alias values instead of raw semantic values.
   - Keeps primitives hidden from publishing.
   - Includes Web Code Syntax for color and spacing values.

4. `src/lib/variableSpecRules.ts`
   - Converts the former simple Spec Gate rules into a pre-submit checklist.
   - Automated blocker checks cover collection architecture, numeric prefixes, mode names, mode completeness, variable naming, scoping, Web Code Syntax, alias rules, dependency direction, and on-color foreground pairs.
   - Manual review items cover OKLCH color ramp generation, step responsibilities, contrast, dark-mode behavior, semantic-only component consumption, Figma/code component naming alignment, and publish/version readiness.

5. `src/features/spec-validation/SpecValidationPanel.tsx`
   - Displays grouped checklist sections.
   - Shows blockers, warnings, manual review items and passes separately.
   - Uses localized copy from `src/i18n.ts`.

6. `figma-plugin-companion/src/code.ts`
   - Accepts `hiddenFromPublishing`, `scopes` and `codeSyntax` metadata in payloads.
   - Creates Variables, Styles and Bindings as separate actions.

## Actions kept separate

- `CREATE_VARIABLES`: creates collections, modes, variables and aliases.
- `CREATE_STYLES`: creates right-panel Paint/Text/Effect/Grid Styles.
- `BIND_STYLES_TO_VARIABLES`: binds supported style properties to variables.
- `CREATE_ALL`: runs the above in order.

## Important boundary

Variables are the token/value source. Right-panel Styles are separate Figma resources. The app must not collapse them into one creation concept.
