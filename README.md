# Figma Variable Styles Studio

A standard React + Vite + TypeScript frontend for managing Figma Variables and Figma right-panel Styles as two separate resources.

This version uses `docs/Figma变量规范.md` as the authoritative rulebook for variable creation, supports English / Chinese UI switching, and refines the former Spec Gate into a pre-submit checklist.

## What this project is for

This project helps you prepare, review, import and export design-system data before writing it into Figma.

It separates the Figma model into four layers:

```text
[Variables]
  token values: collections, modes, variables, aliases, scopes, code syntax
      |
      v
[Styles]
  right-panel style resources: Paint, Text, Effect, Grid
      |
      v
[Bindings]
  links style properties to variables where supported
      |
      v
[Spec Gate / 变量规范检查]
  English UI: Spec Gate + Pre-submit Checklist
  Chinese UI: 变量规范检查 + 提交前检查清单
```

## UI language behavior

The app now has a language switch in the sidebar.

- English mode keeps the product term `Spec Gate`.
- Chinese mode displays `变量规范检查`.
- The checklist subtitle becomes `Pre-submit Checklist` in English and `提交前检查清单` in Chinese.

Do not replace the product concept globally with only one language. The UI copy should be localized through `src/i18n.ts`.

## Variable creation rules now built in

The app now models these required rules:

- Four collections, created in this order: `Primitives`, `Semantic`, optional `Brand`, optional `Component`. Figma has no reorder API, so creation order is the panel order.
- `Primitives` uses a single mode named `Value` and is hidden from publishing.
- `Semantic` uses `Light` / `Dark` modes and should use aliases, not raw values.
- One axis per layer: `Primitives` carries `Light` / `Dark`, `Semantic` carries `Default` / `Compact` / `Comfortable`, `Brand` carries one mode per product. Numeric roles live in `Semantic` beside the colour roles, which is why the density axis is there.
- Variable names use lowercase slash groups with hyphenated words.
- Non-primitive variables require explicit scopes.
- Color and spacing variables require Web Code Syntax.
- Figma remains the source of truth; token files should be generated, not manually edited.

## Spec Gate / 变量规范检查

The former simple rule list has been refined into a pre-submit checklist.

Automated checks include:

- Collection architecture and numeric prefixes.
- Required `Primitives` and `Semantic` collections.
- Primitive `Value` mode and hidden publishing state.
- Default Figma mode names such as `Mode 1` / `Mode 2`.
- Lowercase slash-group variable naming.
- Complete values for every mode.
- Explicit scoping for non-primitive variables.
- Web Code Syntax for color and spacing variables.
- Alias-only values for semantic, spacing, brand and component layers.
- One-way dependency direction.
- `/bg` and `/fg` foreground pairing for action and status colors.

Manual review checklist items include:

- Color ramps are generated in OKLCH or an equivalent perceptual color space.
- Every color step has a documented responsibility.
- Contrast and dark-mode behavior have been verified.
- Components consume semantic variables only.
- Figma variants and code props are aligned.
- Publish notes and token package versioning are prepared.

## Important Figma model rule

Variables and Styles are not the same thing.

- **Variables** are reusable values: color, number, string and boolean values, grouped by collection and mode.
- **Styles** are Figma right-panel resources: Paint Styles, Text Styles, Effect Styles and Grid Styles.
- **Bindings** connect supported Style properties to Variables.

Because of this, the app uses separate export actions:

1. `Export Variables payload`
2. `Export Styles payload`
3. `Export Bindings payload`
4. `Export Create All payload`
5. `Export REST Variables draft`
6. `Export portable tokens`
7. `Export Figma import bundle (manifest + variables)`

## Importing variables back into Figma

Figma has no native JSON import for variables, so action 7 targets the DTCG dialect that
variable-import plugins parse (reference implementation:
[microsoft/figma-variables-import](https://github.com/microsoft/figma-variables-import)).

The bundle is variables only — right-panel Styles are not part of this flow.

```text
manifest.json            collections -> modes -> filenames, in layer order
primitives.light.json     Primitives / Light
primitives.dark.json      Primitives / Dark
semantic.default.json     Semantic / Default
semantic.compact.json     Semantic / Compact
semantic.comfortable.json Semantic / Comfortable
brand.json                Brand (single mode, no suffix)
component.json            Component
```

Collection names carry no numeric prefix. Figma exposes no reordering API — a collection's
position in the variables panel is the order it was created in, and nothing else — so the
sequence is carried by `sortOrder`, which drives both the export file order and the manifest
key order an importer walks.

Select **every** file in the plugin at once, including `manifest.json`. The importer
flattens all files into one token map before resolving aliases, so a cross-collection
alias such as `Semantic -> Primitives` only resolves when both files are present.

Format notes, which differ from Figma's own *export* dump (`mds-export/`):

| | Figma export dump | What the importer needs |
|---|---|---|
| Color `$value` | `{ colorSpace, components, alpha, hex }` | `"#rrggbb"` / `"#rrggbbaa"` |
| Scopes | `$extensions["com.figma.scopes"]` | `$extensions["com.figma"].scopes` |
| Mode | `$extensions["com.figma.modeName"]` | `manifest.json` |

Aliases are dot paths in both dialects; the importer converts `a.b.c` to the Figma
variable name `a/b/c`.

Two constraints the exporter enforces, both verified by a real import:

- **`PADDING` is not a Figma variable scope.** The accepted enum is `ALL_SCOPES`,
  `TEXT_CONTENT`, `CORNER_RADIUS`, `WIDTH_HEIGHT`, `GAP`, `ALL_FILLS`, `FRAME_FILL`,
  `SHAPE_FILL`, `TEXT_FILL`, `STROKE_COLOR`, `STROKE_FLOAT`, `EFFECT_FLOAT`,
  `EFFECT_COLOR`, `OPACITY`, `FONT_FAMILY`, `FONT_STYLE`, `FONT_WEIGHT`, `FONT_SIZE`,
  `LINE_HEIGHT`, `LETTER_SPACING`, `PARAGRAPH_SPACING`, `PARAGRAPH_INDENT`. Auto-layout
  padding uses `GAP`.
- **Variable names must be unique across collections.** Figma itself scopes names per
  collection, but the importer keys them globally: a name declared in two collections
  lands in whichever was created first, and a token aliasing its same-named twin becomes
  a self-referencing cycle.

## Run locally

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
```

## Project structure

```text
src/
  i18n.ts                # English / Chinese UI copy
  domain/
    types.ts              # Source-of-truth data model
    sampleLibrary.ts      # Spec-aligned starter variables, styles and bindings
  features/
    variables/            # Variables Manager UI
    styles/               # Styles Manager UI
    bindings/             # Style-to-variable binding UI
    spec-validation/      # Spec Gate / 变量规范检查 pre-submit checklist UI
    import-export/        # JSON import/export actions
    preview/              # Payload previews
  lib/
    variableSpecRules.ts  # Pre-submit checklist checks based on the uploaded variable spec
    payloads.ts           # Figma plugin payloads + REST draft exporters
    color.ts              # RGBA formatting helpers
    download.ts           # JSON download helper
  shared/ui/
    SectionCard.tsx       # Shared UI wrapper
  components/
    AppShell.tsx          # Shell, navigation and language switch

docs/
  Figma变量规范.md
  VARIABLE_CREATION_IMPLEMENTATION.md
  PROJECT_ARCHITECTURE.md
  FIGMA_VARIABLES_VS_STYLES.md
  API_LIMITATIONS.md

figma-plugin-companion/
  manifest.json
  src/code.ts             # Figma runtime scaffold
```

## Figma writing strategy

A normal React webpage cannot directly write to the currently open Figma document. Use one of these paths:

### Path A: Figma Plugin Companion

Use `figma-plugin-companion/` to build a Figma plugin. The plugin can receive the exported plugin payload and create local Variables and Styles.

### Path B: Figma REST Variables API

Use the REST draft payload from the React app as input to a backend route that calls Figma's Variables API. This path is suitable for Variables. Right-panel Styles are better handled by a Figma plugin.

## Recommended product actions

Use these buttons in the final product experience:

1. **Create Variables**
   - Create collections
   - Create modes
   - Create variables
   - Set values and aliases
   - Set scopes and code syntax

2. **Create Styles**
   - Create Paint Styles
   - Create Text Styles
   - Create Effect Styles
   - Create Grid Styles

3. **Bind Styles to Variables**
   - Bind supported Paint Style properties to color variables
   - Extend Text / Effect binding only after confirming exact Figma Plugin API support for your target Figma version

4. **Run Spec Gate / 运行变量规范检查**
   - English: run the Spec Gate pre-submit checklist before export or plugin execution
   - Chinese: 在导出或插件执行前运行变量规范检查 / 提交前检查清单

## Current limitations

- This React project does not claim to write into Figma by itself.
- Plugin companion code is a starting point, not a published plugin package.
- REST payload export currently focuses on Variables, not right-panel Styles.
- Binding support should be validated in your target Figma file before production use.
