# Figma Variable Styles Studio

Author a Figma design-token library in the browser — generate the colour scales, resolve every
role, validate the result against measured rules, and export a bundle Figma can ingest.

React + Vite + TypeScript. English / Chinese UI.

---

## What it does

You give it a base colour per role — hex or CSS `oklch()` — and a few numeric scales. It derives a
complete light and dark scale in OKLCH, works out which foreground each solid fill can actually
carry, wires the whole token graph, and refuses to export anything that would fail in Figma.

```text
base colour + numeric scales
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

### Why OKLCH

Every scale is built in OKLCH, and sRGB is only the transport Figma and the browser happen to
speak. Three properties are doing the work:

- **A lightness step is the same step at every hue.** OKLCH's `L` is perceptual, so one twelve-step
  curve serves all nine roles. In HSL the same numeric step reads as a large change in yellow and a
  small one in blue, which is why an HSL-built palette has to be hand-corrected per hue.
- **Hue survives a lightness change.** `H` is an input, not a by-product, so a blue darkened for
  step 12 stays blue. Darkening the same blue in HSL swings it purple.
- **Out-of-gamut is a chroma question, and only a chroma question.** `L` and `H` are the two axes a
  token system cannot let drift — a step that darkened would break the contrast it was solved for,
  one that shifted hue would leave its own scale. So gamut mapping binary-searches `C` down to the
  sRGB boundary at that exact `L` and `H`. Per-channel clipping, the usual alternative, moves all
  three at once and turns saturated darks muddy.

The notation is first class throughout: a seed is accepted as hex **or** `oklch()` and the generator
switches a role between the two in place; every ramp step carries its own reading (`L 75 C .132
H 223`, exact string on hover); and the DTCG bundle ships the reading in `$extensions.oklch` beside
the hex `$value` the importer requires. Precision is set where the notation round-trips to the same
8-bit colour — at two decimals of `L` it does not, which would put the two halves of an exported
token in disagreement.

`src/lib/oklch.ts` is the only place the conversion matrices live.

### One brand colour, nine seeds

The generator asked for nine hexes. Most teams have decided one — the brand colour — and pick the
other eight by eye, which is where a palette starts to look assembled rather than designed: a red
that fights the brand, a flat grey neutral beside a warm primary, eight chart colours that are
really four.

`deriveSystemColorSeeds()` derives the other eight from the one. Two rules hold whatever else
changes:

- **The primary is returned exactly as it came in.** It is the one colour the designer actually
  decided, and "improving" it would be the algorithm overruling a brand.
- **Semantics beat harmony.** Danger is red because danger is red, not because red sat at a
  pleasing angle from the brand. Each status hue starts at its own anchor — danger 25°, success
  145°, warning 85°, info whichever of 195°/250° sits further from the brand — and the brand may
  pull it at most 10° from there. A violet product does not get a violet danger.

The rest follows the brand's own measurements rather than a stock palette: a neutral tinted by the
brand hue at 8% of its chroma, derived lightness normalised into the band a UI colour can work in
so a near-black brand does not drag every status colour down with it, and chart hues stepped by the
golden angle — 137.508°, which never revisits a hue, where an even eighth of the circle puts series
1 and 2 uncomfortably close.

A brand with no hue (`#808080`, `#000000`, `#FFFFFF`) falls back to a violet for everything derived
and says so in the UI. At that chroma the hue angle is 8-bit rounding noise, and a palette built on
it would be built on an accident.

Generating is a button, never a side effect of typing: the field previews live and applies only
when asked, because one keystroke silently overwriting a hand-tuned palette has no undo here.

Three strategies are one knob table at three settings. `balanced` is the default; `conservative`
pulls chroma, accent distance and neutral tint down for enterprise and fintech work, `expressive`
pushes them up. The numbers are a Hertls heuristic, not anything OKLCH implies, and a strategy only
ever moves the derived colours — never the primary.

`chartHueStep` is identical in all three on purpose: the golden angle is a property of the circle,
not a matter of taste, and turning it down would put neighbouring series close together — the one
thing a categorical palette cannot do. Expressive separates its series with chroma instead.

One consequence worth knowing, because it looks like a bug and is not: a louder setting puts the
accent *further* from the brand, and sRGB may hold less chroma at the hue it lands on than at the
nearer one. For a saturated brand, `expressive` can therefore produce a **less** saturated accent
than `conservative`. The dial raises what is asked for; the gamut has the last word.

### Colour alone is never the whole answer

Two things the system measures, and one it cannot:

**The focus ring is measured.** It used to alias step 9 — the seed verbatim, which does not move
with the theme — so a white brand shipped a 1.02:1 ring on the light page and the default shipped
at 2.06:1, none of it reported. It now aliases step 11, which is solved for a contrast floor and
flips with the theme, and the Spec Gate holds it to the 3:1 a non-text indicator needs. (Not 4.5:1:
a ring marks something rather than says something, and a gate that rejects visible rings gets
ignored.)

**Chart colours are not measured, because colour is not enough.** Eight hues spaced by the golden
angle are distinguishable to most readers and not to all of them — roughly one man in twelve has
some form of colour vision deficiency, and no eight-hue palette survives deuteranopia intact. A
chart in a real product must carry a second channel: direct labels, distinct shapes or stroke
patterns, or annotation. Treat the generated series as the colour layer of that, never as the whole
of it.

### When two roles come out the same colour

Status hues sit at fixed anchors and accent and secondary at fixed angles from the brand, and
nothing checked whether those landing spots overlap. For some brands they do:

| Brand | Collision | Oklab distance |
|---|---|---|
| `#0066FF` blue | success = secondary | 0.006 |
| `#381E72` violet | info = secondary | 0.047 |
| `#D92D20` red | primary = danger | 0.048 |
| shipped defaults | info = secondary brand | 0.041 |

A red brand's confirm and delete buttons are the same colour; a blue brand's secondary is its
success green. The obvious case — primary against danger — turns out not to be the worst one, and
`secondary` is involved in five of the seven collisions across the QA brands, because a fixed
−105° offset knows nothing about where the status anchors are.

This is reported, not corrected. Moving a status hue to dodge the brand breaks the rule the engine
rests on, and moving the brand is not the tool's call — so the generate panel names the pair before
the button is pressed, and the Spec Gate warns on any library, hand-edited ones included. It warns
rather than errors, because two roles sharing a hue can be deliberate.

Measured in Oklab, not as a contrast ratio. Contrast is a luminance ratio: a blue brand's primary
and danger measure 1.15:1, which would call them identical, and nobody would confuse them. The
threshold is 0.05 — well above the 0.02 where a difference becomes noticeable at all, because two
swatches side by side are not the same test as two buttons seen minutes apart.

### Chart series are categorical

Eight ramps, `color/chart-1` to `color/chart-8`, one semantic role each pointing at that ramp's own
step 9. The previous model pointed `series-1/2/3` at steps 9, 7 and 5 of a *single* ramp — a
sequential palette wearing a categorical label. Three shades of the same blue tell a reader the
series are ordered and related, which for unrelated categories is simply wrong, and they merge the
moment the chart is small.

### The twelve steps

Both scales are generated from the same base colour, in OKLCH, with **identical step semantics**:

| Step | Means | In light | In dark |
|---|---|---|---|
| 1–2 | page and subtle surface | near-white | near-black |
| 3–5 | component background | | |
| 6–8 | borders | | |
| **9** | **solid fill — the base colour, untouched in both themes** | | |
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

## The styles layer is derived, not listed

Every other layer is generated from a decision someone made — Theme from the seeds, Semantic from
the alias map, Component from the component map. Styles were the exception: a fixed list in the
starter fixture. That is how the library came to publish paint styles for **17 of its 79 semantic
colour roles**, with no rule saying which 17. The set could not track the roles because nothing
connected them.

None of it needed inventing:

| Style | Derived from |
|---|---|
| Paint | one per semantic colour role, bound to that role |
| Text | a `font-size/*` role plus the `line-height/*` role sharing its key |
| Effect | a `blur/elevation/*` role plus the `color/shadow/*` role sharing its key |
| Grid | **nothing** — Figma exposes no binding API, so there is nothing to derive |

Shadow colours are deliberately kept out of the paint styles: the effect styles already bind them
as `effects[0].color`, and a second publication under another name would invite someone to fill a
rectangle with a shadow.

The one judgement left is which colour-role families publish paint styles, so that is the only
control the panel offers — a checkbox per family, all on by default.

**Not everything a style carries is a token.** Font weight, display letter-spacing, and a shadow's
offset and spread have no role to read them from, so generating a style means carrying those values
rather than deriving them — and the first version invented a plausible table instead of taking the
library's. That shipped headings as `Semi Bold`, which is not a name Poppins has (it ships
`SemiBold`), so Figma matched nothing and left every heading on whatever typeface it already had;
it dropped the negative tracking on display type, leaving 72px headlines visibly loose; and it
halved two shadow offsets and every spread.

None of it failed a test, because the tests compared counts and names. They compare fields now, and
the generator is restricted to the two font weights the library has actually imported — a font
style is matched by exact string, so a plausible guess fails silently rather than loudly.

Three things this had to get right, the first two caught by the existing tests rather than by
inspection:

- **A literal is a fallback, not a copy.** Figma shows a style's own value when its binding cannot
  resolve, so a literal that has drifted from its token silently wins in the UI. Semantic roles are
  aliases by construction, so the generator resolves the alias chain to a real number; reading
  `valuesByMode` directly yields an alias object and a default, which shipped nine text styles at
  one size while their bindings all pointed elsewhere.
- **Regenerating replaces every `TEXT` binding**, including the `fontFamily` one `applyGlobalFont`
  adds — so the typeface is re-applied afterwards. The Spec Gate calls a text style with no
  `fontFamily` binding an error, which is exactly how this surfaced.

---

## A warning that fires on everything says nothing

The ramp-separation rule tested every adjacent pair against 1.1:1 and so fired on all seventeen
ramps, healthy ones included. The curve *deliberately* puts the surface steps close: across eleven
seeds in both themes, step 1 to 2 lands at 1.06 and 2 to 3 at 1.08, every time. Those are layering
distinctions, meant to be felt rather than told apart — the rule was reporting the design.

Seventeen identical warnings is the same as none. The one that mattered — a black seed rendering
steps 9 and 10 as the same `#000000` — was the third clause of the fourth of them.

It now reports two things, and nothing else:

- **Two steps rendering the same value.** A token sharing another's value is a name with nothing
  behind it. Alpha counts as part of the value, or the neutral alpha ramp — one colour at six
  opacities, which is its whole purpose — reads as six copies of one token.
- **A state change nobody would see.** Only the pairs a user watches replace one another or rank
  one another: background to hover, hover to pressed, solid fill to its hover, and the two text
  levels. The 1.1:1 floor is measured — a healthy ramp clears it at 1.12 worst-case, and the pairs
  that fall below it have genuinely collapsed, down to 1.00. Translucent steps are skipped, because
  contrast against an unknown backdrop is not a number.

On eight test palettes it now names one ramp on three of them and stays silent on five. The
selectivity is what `rampRoom.test.ts` holds, since widening the rule back is the easy mistake.

---

## What the browser is asked to build

The page rendered **177,802 elements — 10.6MB of HTML — before anyone clicked anything.** Not the
download: the bundle is 610KB of JS and 22KB of CSS, and the icon catalogues are already behind a
dynamic import. This was the DOM that 610KB then built.

`<details>` is the cause. Collapsing is presentation only — the children stay mounted whether the
section is open or not — so every collapsed reference table on the page was built anyway. Two
thirds of the total was a single panel:

| | Before | After |
|---|---|---|
| Component role table | 708 rows × ~150 `<option>` = 104,076 option nodes | built when opened |
| Passing Spec Gate checks | ~7,400 articles, 32,054 elements | built when opened |
| Whole page | 10.61MB / 177,802 elements | **0.62MB / 14,153** |

Two changes. Each role table builds its body only when its disclosure opens, using the `onToggle`
hook `Disclosure` now carries. And `TokenSelect` renders only its current value until a pointer
arrives or focus lands, then fills in the list — covering hover, keyboard focus, touch, and
mousedown as the backstop, since React flushes a discrete event before the browser opens the
picker. A select that has not been touched still reads correctly: it shows what it is set to, not
an empty list.

`src/lib/firstPaint.test.ts` holds the ceiling, deliberately loose enough that adding a panel does
not fail it and tight enough that re-introducing eager rendering does.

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

The other export actions target the companion plugin and a REST proxy. Each is previewable in
the page and downloadable or copyable on its own, because the full bundle is the wrong unit when
only one step needs re-running:

1. `Variables payload` — `CREATE_VARIABLES`
2. `Styles payload` — `CREATE_STYLES`
3. `Bindings payload` — `BIND_STYLES_TO_VARIABLES`
4. `Create All payload`
5. `REST Variables draft`
6. `Portable tokens` — the whole library, variables, styles and bindings, in a shape a system
   that is not Figma can read
7. `Figma import bundle (manifest + variables)`

The payload text itself is built only when its section is opened. `<details>` keeps its children
mounted either way, so rendering all five unconditionally put several megabytes of stringified
JSON into the DOM on first paint.

---

## Where the work is kept

The library is saved to `localStorage` on every change and restored on load, with a banner saying
when the restore came from and a one-click way back to the defaults. There is no server, so the
browser is the only place a session can survive a refresh.

A save is trusted no further than it can be checked: it carries a revision, and one written by a
different revision — or one that no longer looks like a library — is discarded rather than
migrated. A token library is cheap to rebuild from the panels and expensive to debug when it is
subtly wrong. Every storage call is guarded, because Safari's private mode throws on access
rather than returning null; a user who has blocked site data gets an app that forgets, not one
that fails to start.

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
    ColorRampGenerator.tsx      per-role base colour, hex or oklch(), blocks sync on an unparseable one
    PrimitiveValueEditor.tsx    the numeric scales
    SemanticSetupPanel.tsx      colour roles; owns the density modes and the upsert merge
    SpacingSetupPanel.tsx       numeric roles, written into Semantic alongside the colour roles
    BrandSetupPanel.tsx         products: a name and a hue ramp each
    ComponentSetupPanel.tsx     component-internal tokens
    SemanticComponentCoverage.tsx   Ant Design component families vs the roles they need
  features/
    styles/ bindings/           right-panel styles and their bindings
    styles/StylesSetupPanel.tsx which colour families publish a paint style; writes the layer
    spec-validation/            Spec Gate UI
    import-export/ preview/     export actions and payload previews
  lib/
    oklch.ts                    the colour space: conversion, gamut mapping, hue helpers, notation
    systemColorSeed.ts          one brand colour into nine seeds
    colorRamp.ts                OKLCH scales, on-colour, contrast floors, alpha ramp
    variableSpecRules.ts        every Spec Gate check
    figmaDtcg.ts                DTCG bundle + import manifest
    syncedLibrary.ts            the library after every panel has synced
    derive.ts                   reads panel state back out of a library
    payloads.ts                 plugin payloads + REST draft + portable tokens
    persistence.ts              the library across a refresh, and what to do with a stale save
    generatedStyles.ts          paint, text and effect styles derived from the semantic roles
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
