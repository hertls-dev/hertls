# Figma Variable Styles Studio

Author a Figma design-token library in the browser — generate the colour scales, resolve every
role, validate the result against measured rules, and export a bundle Figma can ingest.

React + Vite + TypeScript. English / Chinese UI.

---

## What it does

You give it a base hex per colour role and a few numeric scales. It derives a complete light and
dark scale in OKLCH, works out which foreground each solid fill can actually carry, wires the
whole token graph, and refuses to export anything that would fail in Figma.

```text
base hex + numeric scales
        │
        ▼  generate
Theme · Scale                  raw values, one theme axis
        │
        ▼  alias
Semantic                       roles a designer picks from
        │
        ▼  alias
Brand · Component              product overlay, component internals
        │
        ▼  validate
Spec Gate                      ~2500 checks, measured not assumed
        │
        ▼  export
DTCG bundle / plugin payloads
```

---

## Token architecture

Five collections. **One mode axis per layer, and only where a designer needs a switch.**

| Collection | Modes | Holds |
|---|---|---|
| `Theme` | `Light` / `Dark` | 9 colour scales × 12 steps, an on-colour per scale, a neutral alpha ramp |
| `Scale` | single | spacing, size, radius, stroke width, type scale, line height, opacity, blur, elevation |
| `Semantic` | `Default` / `Compact` / `Comfortable` | colour roles and numeric roles — everything a designer binds to |
| `Brand` | one per product | only the roles whose hue changes when the product changes |
| `Component` | single | component-internal tokens (Button, Input, Card) |

Dependency direction is one-way and enforced:

```text
Theme ──┬──────────────► Semantic ──► Component
Scale ──┘                   ▲             ▲
        └─► Brand ──────────┘─────────────┘
```

- `Theme` and `Scale` alias nothing; they are where literals live.
- `Brand` aliases `Theme` only — a product swap is a hue swap.
- `Semantic` aliases `Theme`, `Scale` or `Brand`.
- `Component` aliases `Semantic` or `Brand`, never a raw value.

### Why the collection is called `Theme`, not `Primitives`

Figma labels the mode switch with the **collection name**. A designer flipping to dark mode sees
that label. `Primitives: Light / Dark` leaks the token architecture into the place where someone
is just trying to change the theme — so the collection that carries the theme axis is named for
what it does, and the values that have no theme live separately in `Scale`.

The result is that a layer shows exactly two switches, both readable on their own:

```text
Theme:    Light / Dark
Semantic: Default / Compact / Comfortable
```

`Scale`, `Component`, and a single-product `Brand` never appear, because a single-mode collection
has nothing to switch.

### Why three axes never multiply

Theme, density and brand each live on a different collection. Putting two of them on one
collection would force the cartesian product — a `Light+Compact`, `Light+Default`, `Dark+Compact`
… mode list, with every colour duplicated per density and every spacing value duplicated per
theme. Keeping one axis per layer is what avoids that.

---

## Colour generation

Both scales are generated from the same base hex, in OKLCH, with **identical step semantics**:

| Step | Means | In light | In dark |
|---|---|---|---|
| 1–2 | page and subtle surface | near-white | near-black |
| 3–5 | component background | | |
| 6–8 | borders | | |
| **9** | **solid fill — the base hex, untouched in both themes** | | |
| 10 | solid fill hover | | |
| **11** | **body text** ≥ 4.5:1 vs step 3 | | |
| **12** | **high-contrast text** ≥ 7:1 vs step 3 | | |

Because step 9 means the same thing in both scales, a semantic role maps to **one** step name and
the theme switch does the rest. Picking a different step per theme — the obvious alternative — is
what turns every pair into a manual judgement call.

Two properties are solved rather than assumed:

**On-colour.** Whether a solid fill takes white or near-black text is a property of the hue, not a
constant. Each scale publishes `color/<ramp>/on-9`, measured against its own step 9. Across the
nine built-in ramps the answer splits 8 ink / 1 white; swap in Netflix red and it becomes 5 white /
4 ink. Hardcoding near-white — the usual shortcut — is wrong for most hues.

**Text-step contrast floors.** Steps 11 and 12 are floors, not targets: the curve's value is kept
whenever it already clears the threshold, and solved for by binary search only when it does not.
A floor raises contrast and never lowers it, so a scale that was already comfortable stays that
way. This is what keeps a very light base — yellow, lime, near-white — legible; without it those
bases land at 3.0–3.6:1.

---

## Spec Gate

Every check runs against the **resolved** graph, so an alias chain is followed to the literal it
ends at. Failures are errors, not advice.

**Structure**

- Collection names match the layer names exactly; every alias and the import manifest key off them.
- Creation order equals layer order, and every `sortOrder` is distinct. Figma has no reorder API —
  the order collections are created in is the order they stay in.
- `Theme` carries exactly `Light` / `Dark`; `Scale` must not add a mode at all.
- `Theme` and `Scale` are publishable. A consumer that cannot select a mode cannot switch theme;
  alias-only discipline is carried by scopes, not by hiding the collection.

**Graph**

- One-way dependency direction, checked per alias.
- Every alias target exists. Direction alone is not enough: an alias can name the right collection
  and a variable that was never created, which is exactly what a failed colour scale produces.
- Every colour scale is consumed by something in the consumable tier; a scale nobody aliases is
  twelve variables no component can reach.
- Variable names are unique across collections — Figma scopes names per collection, but import
  plugins key them globally.

**Values**

- Every mode has a value; the base mode of a semantic or brand role aliases a primitive layer.
- Scopes are explicit. An empty scope list resolves to `ALL_SCOPES` in Figma, which opens binding
  rather than closing it.
- Colour and spacing variables carry Web Code Syntax.

**Colour**

- **Measured WCAG contrast**, both themes: every `/bg` + `/fg` pair, plus body text, secondary text
  and links against the page surface. Text roles never form a `bg`/`fg` pair, which is how a link
  at 2.09:1 can hide from a pairing-only check.
- Every solid background has a paired foreground.

**Styles and bindings**

- Bindings resolve to a style and a variable that exist, target the consumable tier, and match the
  property's type.
- Paint styles bind their colour; text styles bind `fontSize` and `lineHeight`; effect styles bind
  radius and shadow colour.
- Grid bindings are rejected outright — see the constraints below.

---

## Verified Figma constraints

These were each found by running against a real file, not read from documentation.

| Constraint | Consequence |
|---|---|
| `PADDING` is not a variable scope | Auto-layout padding binds through `GAP`. The accepted enum is `ALL_SCOPES`, `TEXT_CONTENT`, `CORNER_RADIUS`, `WIDTH_HEIGHT`, `GAP`, `ALL_FILLS`, `FRAME_FILL`, `SHAPE_FILL`, `TEXT_FILL`, `STROKE_COLOR`, `STROKE_FLOAT`, `EFFECT_FLOAT`, `EFFECT_COLOR`, `OPACITY`, `FONT_FAMILY`, `FONT_STYLE`, `FONT_WEIGHT`, `FONT_SIZE`, `LINE_HEIGHT`, `LETTER_SPACING`, `PARAGRAPH_SPACING`, `PARAGRAPH_INDENT` |
| A `CENTER`-aligned column grid rejects `offset` | Page margins need `STRETCH`, which in turn rejects `sectionSize` |
| `GridStyle` exposes no binding API | A grid binding would sit in the payload and silently never apply, so the Spec Gate refuses one and keeps grid values honest by checking they still resolve to a numeric role |
| Collections cannot be reordered | Creation order is final; `sortOrder` drives both export order and manifest key order |
| Paint, text and effect each bind differently | `setBoundVariableForPaint` on the paint, `setBoundVariable` on the text style, `setBoundVariableForEffect` on the effect |

---

## Exporting, and importing back into Figma

Figma has no native JSON import for variables. The DTCG bundle targets the dialect that
variable-import plugins parse (reference implementation:
[microsoft/figma-variables-import](https://github.com/microsoft/figma-variables-import)).

```text
manifest.json              collections -> modes -> filenames, in layer order
theme.light.json           Theme / Light
theme.dark.json            Theme / Dark
scale.json                 Scale (single mode, no suffix)
semantic.default.json      Semantic / Default
semantic.compact.json      Semantic / Compact
semantic.comfortable.json  Semantic / Comfortable
brand.json                 Brand
component.json             Component
```

Select **every** file at once, `manifest.json` included. The importer flattens all files into one
token map before resolving aliases, so a cross-collection alias such as `Semantic -> Theme` only
resolves when both files are present. The manifest's key order is what decides the panel order,
because an importer creates a collection the first time it meets one.

Figma's own *export* dump is a different dialect and will not import:

| | Figma export dump | What the importer needs |
|---|---|---|
| Colour `$value` | `{ colorSpace, components, alpha, hex }` | `"#rrggbb"` / `"#rrggbbaa"` |
| Scopes | `$extensions["com.figma.scopes"]` | `$extensions["com.figma"].scopes` |
| Mode | `$extensions["com.figma.modeName"]` | `manifest.json` |

Aliases are dot paths in both; the importer turns `a.b.c` into the variable name `a/b/c`.

The other export actions target the companion plugin and a REST proxy:

1. `Export Variables payload` — `CREATE_VARIABLES`
2. `Export Styles payload` — `CREATE_STYLES`
3. `Export Bindings payload` — `BIND_STYLES_TO_VARIABLES`
4. `Export Create All payload`
5. `Export REST Variables draft`
6. `Export portable tokens`
7. `Export Figma import bundle (manifest + variables)`

---

## Writing into Figma

A web page cannot write to the open Figma document. Two paths:

**Plugin companion** — `figma-plugin-companion/` is a runtime scaffold that consumes the payloads
above and creates local Variables and Styles. Styles must go this way; the REST API is not the
right entry point for them.

**REST Variables API** — feed the REST draft to a backend route. Suitable for Variables only, and
the access token must stay server-side.

---

## Running it

```bash
npm install
npm run dev        # dev server
npm run build      # tsc -b && vite build
npm test           # 141 tests
npm run lint
```

---

## Project structure

```text
src/
  App.tsx                       seeds from a fully synced library; remounts panels on import
  i18n.ts                       English / Chinese copy, key-for-key
  domain/
    types.ts                    data model: collections, modes, variables, styles, bindings
    sampleLibrary.ts            starter stub the sync panels build on
  features/variables/
    PrimitiveSetupPanel.tsx     writes Theme and Scale from one button
    ColorRampGenerator.tsx      per-role base hex, blocks sync on an unparseable one
    PrimitiveValueEditor.tsx    the numeric scales
    SemanticSetupPanel.tsx      colour roles; owns the density modes and the upsert merge
    SpacingSetupPanel.tsx       numeric roles, written into Semantic alongside the colour roles
    BrandSetupPanel.tsx         products: a name and a hue ramp each
    ComponentSetupPanel.tsx     component-internal tokens
    SemanticComponentCoverage.tsx   Ant Design component families vs the roles they need
  features/
    styles/ bindings/           right-panel styles and their bindings
    spec-validation/            Spec Gate UI
    import-export/ preview/     export actions and payload previews
  lib/
    colorRamp.ts                OKLCH scales, on-colour, contrast floors, alpha ramp
    variableSpecRules.ts        every Spec Gate check
    figmaDtcg.ts                DTCG bundle + import manifest
    syncedLibrary.ts            the library after every panel has synced
    derive.ts                   reads panel state back out of a library
    payloads.ts                 plugin payloads + REST draft
    color.ts  download.ts
  *.test.ts                     141 guards across 7 files

docs/                           Figma变量规范.md and the model/API notes it rests on
figma-plugin-companion/         Figma-side runtime scaffold
```

---

## What this project does not do

- It does not write into Figma by itself.
- The plugin companion is a scaffold, not a published plugin.
- The REST draft covers Variables, not right-panel Styles.
- Contrast is checked at WCAG 2 AA. APCA is not implemented.
- Colour scales use a fixed lightness curve per theme; only the two text steps are solved for
  contrast. A base colour whose scale fails elsewhere would be reported, not repaired.
