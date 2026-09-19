# Figma Variable Styles Studio

Author a Figma design-token library in the browser. Give it one brand colour; it derives the whole
system in OKLCH, wires the token graph, measures the result against rules rather than assuming it,
and exports a bundle a Figma plugin writes straight into a file.

React + Vite + TypeScript, on Cloudflare Pages with a D1-backed account server. English / Chinese
UI, key for key.

---

## Running it

```bash
pnpm install
pnpm dev             # :5173, against the in-browser account stand-in
pnpm test            # 689 tests across 30 files
pnpm run typecheck   # the app and the Worker, separately
pnpm lint
pnpm run audit:launch   # dependency-free static release invariants
```

`pnpm dev` runs against a stand-in account server that lives in the browser, so registration and
activation work with nothing else running — the demo cards are printed on the activation page.
To run against the real one, start the Worker and say so:

```bash
cd server && npx wrangler dev     # :8787, D1 and secrets from server/.dev.vars
VITE_AUTH=live pnpm dev           # Vite proxies /api to it
```

Then: **Variables** → set a brand colour → **Generate system** → **Sync** each layer →
**Import / Export** → **Download Figma import bundle** → run the plugin in Figma. The plugin is in
`figma-plugin/`; [installing it](#getting-it-into-figma) takes one step, once. Exporting needs an
account: [three are free](#accounts-cards-and-the-export-gate), and after that it takes a card.

Before a production release, use the browser/keyboard matrix and release gates in [`LAUNCH_READINESS.md`](LAUNCH_READINESS.md).

---

## Contents

- [What it produces](#what-it-produces)
- [Token architecture](#token-architecture)
- [Colour](#colour) — [why OKLCH](#why-oklch) · [the twelve steps](#the-twelve-steps) · [one brand colour, nine seeds](#one-brand-colour-nine-seeds) · [charts](#chart-series-are-categorical) · [collisions](#when-two-roles-come-out-the-same-colour) · [accessibility](#colour-alone-is-never-the-whole-answer)
- [The styles layer is derived, not listed](#the-styles-layer-is-derived-not-listed)
- [Spec Gate](#spec-gate)
- [Getting it into Figma](#getting-it-into-figma)
- [Verified Figma constraints](#verified-figma-constraints)
- [Things that were wrong](#things-that-were-wrong)
- [Accounts, cards and the export gate](#accounts-cards-and-the-export-gate)
- [Where the work is kept](#where-the-work-is-kept)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [What this does not do](#what-this-does-not-do)

---

## What it produces

```text
one brand colour
        │
        ▼  derive        nine seeds: neutral, primary, four status roles,
System Seeds             accent, secondary, eight chart hues
        │
        ▼  generate      17 ramps × 12 steps, light and dark, plus an
Theme · Scale            on-colour per ramp and a neutral alpha ramp
        │
        ▼  alias
Semantic                 the roles a designer actually picks from
        │
        ▼  alias
Brand · Component        product overlay, component internals
        │
        ▼  derive
Styles · Bindings        paint, text and effect styles, each bound to a role
        │
        ▼  validate
Spec Gate                7,984 checks, measured not assumed
        │
        ▼  export
DTCG bundle              12 files, one zip, imported in a single pass
```

A default library comes out as **1,160 variables, 1,037 resolved aliases, 95 styles and 114
bindings**, and — with the icon set enabled — 3,024 icon components and 71 component sets.

---

## Token architecture

Five collections. **One mode axis per layer, and only where a designer needs a switch.**

| Collection | Modes | Holds |
|---|---|---|
| `Theme` | `Light` / `Dark` | 17 colour ramps × 12 steps, an on-colour per ramp, a neutral alpha ramp |
| `Scale` | single | spacing, size, radius, stroke width, type scale, line height, opacity, blur, elevation, typeface, icon family |
| `Semantic` | `Default` / `Compact` / `Comfortable` | colour roles and numeric roles — everything a designer binds to |
| `Brand` | one per product | only the roles whose hue changes when the product changes |
| `Component` | single | 708 component-internal tokens |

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
that label. `Primitives: Light / Dark` leaks the token architecture into the place where someone is
just trying to change the theme — so the collection that carries the theme axis is named for what
it does, and the values that have no theme live separately in `Scale`.

The result is that a layer shows exactly two switches, both readable on their own:

```text
Theme:    Light / Dark
Semantic: Default / Compact / Comfortable
```

`Scale`, `Component`, and a single-product `Brand` never appear, because a single-mode collection
has nothing to switch.

### Why three axes never multiply

Theme, density and brand each live on a different collection. Putting two of them on one collection
would force the cartesian product — a `Light+Compact`, `Light+Default`, `Dark+Compact` … mode list,
with every colour duplicated per density and every spacing value duplicated per theme. Keeping one
axis per layer is what avoids that.

---

## Colour

### Why OKLCH

Every scale is built in OKLCH, and sRGB is only the transport Figma and the browser happen to
speak. Three properties are doing the work:

- **A lightness step is the same step at every hue.** OKLCH's `L` is perceptual, so one twelve-step
  curve serves every role. In HSL the same numeric step reads as a large change in yellow and a
  small one in blue, which is why an HSL-built palette has to be hand-corrected per hue.
- **Hue survives a lightness change.** `H` is an input, not a by-product, so a blue darkened for
  step 12 stays blue. Darkening the same blue in HSL swings it purple.
- **Out-of-gamut is a chroma question, and only a chroma question.** `L` and `H` are the two axes a
  token system cannot let drift — a step that darkened would break the contrast it was solved for,
  one that shifted hue would leave its own scale. So gamut mapping binary-searches `C` down to the
  sRGB boundary at that exact `L` and `H`. Per-channel clipping, the usual alternative, moves all
  three at once and turns saturated darks muddy.

The notation is first class throughout: a seed is accepted as hex **or** `oklch()` and the
generator switches a role between the two in place; every ramp step carries its own reading
(`L 75 C .132 H 223`, exact string on hover); and the DTCG bundle ships the reading in
`$extensions.oklch` beside the hex `$value` the importer requires. Precision is set where the
notation round-trips to the same 8-bit colour — at two decimals of `L` it does not, which would put
the two halves of an exported token in disagreement.

`src/lib/oklch.ts` is the only place the conversion matrices live.

### The twelve steps

Both scales are generated from the same seed, with **identical step semantics**:

| Step | Means | In light | In dark |
|---|---|---|---|
| 1–2 | page and subtle surface | near-white | near-black |
| 3–5 | component background, hover, pressed | | |
| 6–8 | borders | | |
| **9** | **solid fill — the seed, untouched in both themes** | | |
| 10 | solid fill hover | | |
| **11** | **body text** ≥ 4.5:1 vs step 3 | | |
| **12** | **high-contrast text** ≥ 7:1 vs step 3 | | |

Because step 9 means the same thing in both scales, a semantic role maps to **one** step name and
the theme switch does the rest. Picking a different step per theme — the obvious alternative — is
what turns every pair into a manual judgement call.

Two properties are solved rather than assumed:

**On-colour.** Whether a solid fill takes white or near-black text is a property of the hue, not a
constant. Each scale publishes `color/<ramp>/on-9`, measured against its own step 9.

**The two text steps** are contrast floors, not curve positions. The curve's value is kept whenever
it already clears the target and solved for only when it does not, so a passing step is left where
the curve put it rather than dragged down to the minimum.

The generator shows both scales in one column — light above, dark below, sharing a step label —
because every step means the same thing in both, and stacking them is the only way to see that hold
or break. The two text steps report the contrast they were solved for, against the same reference
step the curve used.

### One brand colour, nine seeds

The generator used to ask for nine hexes. Most teams have decided one, and pick the other eight by
eye — which is where a palette starts to look assembled rather than designed: a red that fights the
brand, a flat grey neutral beside a warm primary, eight chart colours that are really four.

`deriveSystemColorSeeds()` derives the other eight. Two rules hold whatever else changes:

- **The primary is returned exactly as it came in.** It is the one colour the designer actually
  decided, and "improving" it would be the algorithm overruling a brand.
- **Semantics beat harmony.** Danger is red because danger is red, not because red sat at a pleasing
  angle from the brand. Each status hue starts at its own anchor — danger 25°, success 145°, warning
  85°, info whichever of 195°/250° sits further from the brand — and the brand may pull it at most
  10° from there. A violet product does not get a violet danger.

The rest follows the brand's own measurements rather than a stock palette: a neutral tinted by the
brand hue at 8% of its chroma, derived lightness normalised into the band a UI colour can work in so
a near-black brand does not drag every status colour down with it, and chart hues stepped by the
golden angle.

A brand with no hue (`#808080`, `#000000`, `#FFFFFF`) falls back to a violet for everything derived
and says so in the UI. At that chroma the hue angle is 8-bit rounding noise, and a palette built on
it would be built on an accident.

Generating is a button, never a side effect of typing: the field previews live and applies only when
asked, because one keystroke silently overwriting a hand-tuned palette has no undo here.

Three strategies are one knob table at three settings. `balanced` is the default; `conservative`
pulls chroma, accent distance and neutral tint down for enterprise and fintech work, `expressive`
pushes them up. The numbers are a Hertls heuristic, not anything OKLCH implies, and a strategy only
ever moves the derived colours — never the primary.

One consequence worth knowing, because it looks like a bug and is not: a louder setting puts the
accent *further* from the brand, and sRGB may hold less chroma at the hue it lands on than at the
nearer one. For a saturated brand, `expressive` can therefore produce a **less** saturated accent
than `conservative`. The dial raises what is asked for; the gamut has the last word.

### Chart series are categorical

Eight ramps, `color/chart-1` to `color/chart-8`, one semantic role each pointing at that ramp's own
step 9. The previous model pointed `series-1/2/3` at steps 9, 7 and 5 of a *single* ramp — a
sequential palette wearing a categorical label. Three shades of the same blue tell a reader the
series are ordered and related, which for unrelated categories is simply wrong, and they merge the
moment the chart is small.

Hues step by the golden angle, 137.508°, which never revisits a hue — where an even eighth of the
circle puts series 1 and 2 uncomfortably close. It is identical in all three strategies on purpose:
the golden angle is a property of the circle, not a matter of taste. Expressive separates its series
with chroma instead.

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
`secondary` is involved in five of the seven collisions across the QA brands, because a fixed −105°
offset knows nothing about where the status anchors are.

This is reported, not corrected. Moving a status hue to dodge the brand breaks the rule the engine
rests on, and moving the brand is not the tool's call — so the generate panel names the pair before
the button is pressed, and the Spec Gate warns on any library, hand-edited ones included. It warns
rather than errors, because two roles sharing a hue can be deliberate.

Measured in Oklab, not as a contrast ratio. Contrast is a luminance ratio: a blue brand's primary
and danger measure 1.15:1, which would call them identical, and nobody would confuse them. The
threshold is 0.05 — well above the 0.02 where a difference becomes noticeable at all, because two
swatches side by side are not the same test as two buttons seen minutes apart.

### Colour alone is never the whole answer

**The focus ring is measured.** It used to alias step 9 — the seed verbatim, which does not move with
the theme — so a white brand shipped a 1.02:1 ring on the light page and the default shipped at
2.06:1, none of it reported. It now aliases step 11, which is solved for a contrast floor and flips
with the theme, and the Spec Gate holds it to the 3:1 a non-text indicator needs. Not 4.5:1: a ring
marks something rather than says something, and a gate that rejects visible rings gets ignored.

**Chart colours are not measured, because colour is not enough.** Eight hues spaced by the golden
angle are distinguishable to most readers and not to all of them — roughly one man in twelve has
some form of colour vision deficiency, and no eight-hue palette survives deuteranopia intact. A
chart in a real product must carry a second channel: direct labels, distinct shapes or stroke
patterns, or annotation. Treat the generated series as the colour layer of that, never the whole
of it.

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

Shadow colours are deliberately kept out of the paint styles: the effect styles already bind them as
`effects[0].color`, and a second publication under another name would invite someone to fill a
rectangle with a shadow.

The one judgement left is which colour-role families publish paint styles, so that is the only
control the panel offers — a checkbox per family, all on by default.

**Not everything a style carries is a token.** Font weight, display letter-spacing, and a shadow's
offset and spread have no role to read them from, so generating a style means carrying those values
rather than deriving them. A literal is a *fallback*: Figma shows it when a binding cannot resolve,
so one that has drifted from its own token silently wins in the UI.

---

## Spec Gate

7,984 checks against the **resolved** graph, so an alias chain is followed to the literal it ends
at. Errors block; warnings are judgement calls left to the designer.

**Structure**

- Collection names match the layer names exactly; every alias and the import manifest key off them.
- Creation order equals layer order, and every `sortOrder` is distinct. Figma has no reorder API —
  the order collections are created in is the order they stay in.
- `Theme` carries exactly `Light` / `Dark`; `Scale` must not add a mode at all.

**Graph**

- One-way dependency direction, checked per alias.
- Every alias target exists. Direction alone is not enough: an alias can name the right collection
  and a variable that was never created, which is exactly what a failed colour scale produces.
- Every colour ramp is consumed by something in the consumable tier; a ramp nobody aliases is twelve
  variables no component can reach.
- Variable names are unique across collections — Figma scopes names per collection, but import
  plugins key them globally.

**Values**

- Every mode has a value; the base mode of a semantic or brand role aliases a primitive layer.
- Scopes are explicit. An empty scope list resolves to `ALL_SCOPES` in Figma, which opens binding
  rather than closing it.
- Colour and spacing variables carry Web Code Syntax.

**Colour**

- **Measured WCAG contrast**, both themes: every `/bg` + `/fg` pair, plus body text, secondary text
  and links against the page surface. Text roles never form a `bg`/`fg` pair, which is how a link at
  2.09:1 can hide from a pairing-only check.
- The focus ring against the page surface, at 3:1.
- Ramps that mean different things are perceptually distinct at step 9, measured in Oklab.
- Every ramp has room for its steps: no two steps rendering one value, and no state change — hover,
  pressed, fill hover, the two text levels — that nobody would see.

**Styles and bindings**

- Bindings resolve to a style and a variable that exist, target the consumable tier, and match the
  property's type.
- Paint styles bind their colour; text styles bind `fontFamily`, `fontSize` and `lineHeight`; effect
  styles bind radius and shadow colour.
- Grid bindings are rejected outright — see the constraints below.

---

## Getting it into Figma

A web page cannot write to the open Figma document, and Figma's REST Variables *write* endpoint is
Enterprise-only. The Plugin API is the path available to everyone else, so the repository ships a
plugin.

**Install once** — Figma **desktop app** → `Plugins` → `Development` → `Import plugin from manifest…`
→ pick `figma-plugin/manifest.json`. It then appears under `Plugins → Development → Hertls Design
Import` in every file.

**Each time** — download the bundle from **Import / Export** and unzip it, drop every JSON file
onto the plugin (`manifest.json` included), press Import. Re-running is an update, not a duplicate: collections
match by name, modes by name, variables by name within their collection. So the loop is edit in the
studio → download → re-run the plugin → publish the library in Figma.

The bundle targets the DTCG dialect variable-import plugins parse (reference implementation:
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

Select **every** file at once. The importer flattens all files into one token map before resolving
aliases, so a cross-collection alias such as `Semantic -> Theme` only resolves when both files are
present. The manifest's key order decides the panel order, because an importer creates a collection
the first time it meets one.

Figma's own *export* dump is a different dialect and will not import:

| | Figma export dump | What the importer needs |
|---|---|---|
| Colour `$value` | `{ colorSpace, components, alpha, hex }` | `"#rrggbb"` / `"#rrggbbaa"` |
| Scopes | `$extensions["com.figma.scopes"]` | `$extensions["com.figma"].scopes` |
| Mode | `$extensions["com.figma.modeName"]` | `manifest.json` |

Aliases are dot paths in both; the importer turns `a.b.c` into the variable name `a/b/c`.

Six more exports target the companion scaffold and a REST proxy, each previewable, downloadable and
copyable on its own, because the full bundle is the wrong unit when only one step needs re-running:
`Variables payload`, `Styles payload`, `Bindings payload`, `Create All payload`,
`REST Variables draft`, and `Portable tokens` — the whole library in a shape a system that is not
Figma can read.

---

## Verified Figma constraints

Each of these was found by running against a real file, not read from documentation.

| Constraint | Consequence |
|---|---|
| `PADDING` is not a variable scope | Auto-layout padding binds through `GAP` |
| Figma cannot bind padding on a `TEXT` node | The surrounding auto-layout frame owns that spacing; the token stays, marked `standalone`, for code and prototypes |
| A `CENTER`-aligned column grid rejects `offset` | Page margins need `STRETCH`, which in turn rejects `sectionSize` |
| `GridStyle` exposes no binding API | A grid binding would sit in the payload and silently never apply, so the Spec Gate refuses one |
| Collections cannot be reordered | Creation order is final; `sortOrder` drives both export order and manifest key order |
| Paint, text and effect each bind differently | `setBoundVariableForPaint` on the paint, `setBoundVariable` on the text style, `setBoundVariableForEffect` on the effect |
| A font style is matched by exact string | `Semi Bold` is not `SemiBold`. A near miss resolves to nothing, and the import reports it as a warning it is happy to continue past |
| A removed node throws on every property but `removed` | A stale page reference is a node that is not there, not an error |

---

## Things that were wrong

Four defects worth recording, because each one was invisible in the way that matters: the page
looked fine, the tests were green, and the export succeeded.

**A warning that fires on everything says nothing.** The ramp-separation rule tested every adjacent
pair against 1.1:1 and so fired on all seventeen ramps, healthy ones included — the curve
*deliberately* puts the surface steps close, at 1.06 and 1.08 for every seed in both themes. It was
reporting the design. Seventeen identical warnings is the same as none: the one that mattered, a
black seed rendering steps 9 and 10 as the same `#000000`, was the third clause of the fourth of
them. It now reports two things only — two steps rendering one value, and a state change nobody
would see — and names one ramp on three of eight test palettes instead of every ramp on all of them.

**A first paint of 10.6MB.** Not the download: the bundle is 611KB of JS. `<details>` keeps its
children mounted whether it is open or not, so every collapsed reference table was built anyway. Two
thirds of it was one panel — 708 rows each carrying a `<select>` with ~150 `<option>` children,
104,076 option nodes for a list most sessions never open. Tables now build when their disclosure
opens, and a picker fills its list when a pointer or focus arrives. 177,802 elements became 14,096.

**A font name with a space in it.** The generated text styles asked for `Semi Bold`; Poppins ships
`SemiBold`. Figma matched nothing, every heading kept whatever typeface it already had, and the
import reported it as a warning among ninety lines of success. Nothing had asked for Semi Bold —
generating the styles layer meant carrying values that have no token to read them from, and the
first version invented a plausible table instead of taking the library's. Comparing fields rather
than counts turned up two more of the same: display letter-spacing dropped from −0.5/−1/−1.5 to 0,
and two shadow offsets halved with every spread lost.

**A focus ring at 1.02:1.** Covered [above](#colour-alone-is-never-the-whole-answer). Found by
running the ten brand colours named for manual QA as a test matrix instead — because "the page looks
fine" is not an acceptance condition for a colour system, and the failures that matter are all
invisible on a screen that renders without throwing.

---

## Accounts, cards and the export gate

Three things are kept apart that this kind of feature usually welds together: **who you are**
(an account), **how you prove it** (a password, a session), and **what you may do** (an
entitlement). Cards, activation codes and device limits are all the third one, so there is one
code model rather than three.

| | free | monthly | annual | lifetime |
|---|---|---|---|---|
| exports | **3, for the life of the account** | unlimited | unlimited | unlimited |
| after that | read-only | read-only at expiry | read-only at expiry | never expires |

Read-only keeps the whole editor and takes away only the export. The product's value is the last
step, so that is where the price becomes legible — and nothing is ever deleted, because a lapsed
customer is a customer.

The free quota is three exports **for the life of the account**, not three a month, and a paid
account that lapses does not get them back. That is the whole reason the counter lives on the
server next to the export it guards rather than in this browser.

**The export is assembled by the server.** A gate in front of files the browser already built is
decoration — anyone who wants them can open devtools. `POST /api/export/bundle` takes the token
library, builds the zip, and spends the quota in the same request. The build happens before the
charge, so a failure costs nothing.

**Cards** are sixteen Crockford Base32 characters, printed `XXXX-XXXX-XXXX-XXXX`. The alphabet
drops the four letters people misread and the decoder folds them back, because someone reading
`I` off a card meant `1`. The last character is a position-weighted check symbol — weighted so it
catches a transposition, which an unweighted sum is blind to — and it is verified in the input, so
a typo never reaches the server or spends one of the five attempts an hour the redeem endpoint
allows.

The server stores `HMAC-SHA256(code, pepper)` and nothing else. The plaintext exists exactly once,
in the CSV a mint produces; there is no endpoint that reads a code back, for support or for the
operator. Losing that CSV means reprinting the batch, and that is the trade being made on purpose.

`/admin` is the operator's side: mint a batch, watch it get redeemed, look one card up, revoke it.
Revoking stops a card being redeemed and leaves entitlements it already granted alone — they are a
decision about a card and a decision about a customer, and joining them would let a revoked batch
quietly cut off people who paid.

The contract is in [`src/lib/auth/contract.ts`](src/lib/auth/contract.ts) as schemas with
type-level assertions, so the wire format and the model cannot drift without failing the build.
The endpoints, the schema and the reasoning are in [`AUTH_API.md`](AUTH_API.md).

---

## Where the work is kept

The library is saved to `localStorage` on every change and restored on load, with a banner saying
when the restore came from and a one-click way back to the defaults. The server holds accounts and
entitlements, not work: nobody's token system is uploaded anywhere until they export it, so the
browser is still the only place a draft survives a refresh.

A save is trusted no further than it can be checked: it carries a revision, and one written by a
different revision — or one that no longer looks like a library — is discarded rather than migrated.
A token library is cheap to rebuild from the panels and expensive to debug when it is subtly wrong.
Every storage call is guarded, because Safari's private mode throws on access rather than returning
null; a user who has blocked site data gets an app that forgets, not one that fails to start.

---

## Project structure

```text
src/
  App.tsx                       restores the saved library, or builds a fully synced one
  i18n.ts                       English / Chinese copy, key for key
  domain/
    types.ts                    collections, modes, variables, styles, bindings
    sampleLibrary.ts            the starter the sync panels build on
    icons/                      Phosphor and Lucide glyph catalogues (dynamic import)
  features/auth/
    ActivatePage.tsx            the code, then the account, in one transaction
    LoginPage.tsx  ResetPage.tsx
    AccountPage.tsx             entitlement, devices, redemptions, danger zone
    EntitlementCard.tsx         the five things an account can be
    CodeInput.tsx               four groups of four, normalising as you type
  features/admin/
    AdminPage.tsx               mint, watch, look up, revoke
    CardQr.tsx                  the QR that goes on the printed card
  features/variables/
    PrimitiveSetupPanel.tsx     writes Theme and Scale from one button
    ColorRampGenerator.tsx      Generate from Primary, or a seed per role; hex or oklch()
    PrimitiveValueEditor.tsx    the numeric scales
    FontFamilyEditor.tsx        the global typeface — 33 free-to-ship families
    IconLibraryEditor.tsx       which icon set and weight ships
    SemanticSetupPanel.tsx      colour roles; owns the density modes and the upsert merge
    SpacingSetupPanel.tsx       numeric roles, written into Semantic beside the colour roles
    BrandSetupPanel.tsx         products: a name and a hue ramp each
    ComponentSetupPanel.tsx     708 component-internal tokens
    SemanticComponentCoverage.tsx   Ant Design families vs the roles they need
  features/
    styles/StylesSetupPanel.tsx which colour families publish a paint style; writes the layer
    styles/ bindings/           the derived styles and their bindings
    spec-validation/            Spec Gate UI
    import-export/ preview/     export actions and payload previews
  shared/ui/
    Disclosure.tsx              native <details>, with an onToggle so a body can build lazily
    TokenSelect.tsx             a picker that does not build its list until reached for
    SectionCard.tsx             the page's one section frame
  lib/
    oklch.ts                    the colour space: conversion, gamut mapping, hue helpers, notation
    systemColorSeed.ts          one brand colour into nine seeds
    colorRamp.ts                the twelve-step scales, on-colour, contrast floors, alpha ramp
    generatedStyles.ts          paint, text and effect styles derived from the semantic roles
    variableSpecRules.ts        every Spec Gate check
    figmaDtcg.ts                DTCG bundle + import manifest
    figmaStyles.ts figmaComponents.ts figmaIcons.ts   the non-DTCG export files
    iconCatalog.ts fontFamilies.ts   the catalogues, split out of the editors so a Worker
                                     can import them without React or import.meta.glob
    activationCode.ts           Crockford Base32, check symbol, masking
    zip.ts                      store-only archive, the same code in browser and Worker
    auth/
      types.ts entitlement.ts   the model, and what an account may do
      contract.ts               the wire format, with type-level drift guards
      client.ts                 the in-browser stand-in server
      httpClient.ts adminClient.ts   the real transport
      cards.ts                  minting, and the CSV that is the only copy
    syncedLibrary.ts            the library after every panel has synced
    derive.ts                   reads panel state back out of a library
    payloads.ts                 plugin payloads + REST draft + portable tokens
    persistence.ts              the library across a refresh, and what to do with a stale save
    color.ts  download.ts  globalFont.ts
  *.test.ts                     689 tests across 30 files

server/                         the account server: Workers + D1
  src/index.ts                  every endpoint, and the export gate
  src/crypto.ts                 passwords, code hashes, tokens, constant-time compare
  src/admin.ts                  minting, lookup, revocation, the operator role
  src/mail.ts                   password-reset mail, or a log line saying none was sent
  migrations/                   the schema, applied with wrangler d1
  scripts/admin.mjs             the operator's command line

figma-plugin/                   the plugin that writes into Figma — install this one
figma-plugin-companion/         an older runtime scaffold for the payload exports
docs/                           the PRD, the variable spec, and the API/model notes behind them
AUTH_API.md                     what the server promises, and what it deliberately will not do
```

---

## Deployment

One Worker serves the site and the API. That is not a convenience — a single origin is what lets
the session cookie stay `HttpOnly` and `SameSite=Lax`; split across two origins it would need CORS
with credentials and a laxer cookie, a wider surface for nothing gained. It is also what lets the
export endpoint fetch the icon artwork without being told where it lives.

It runs as a **Pages** project rather than a plain Worker, and the reason is worth writing down so
nobody re-discovers it: on the account this is deployed to, `workers.dev` answers `1101` for even a
blank script, and a Worker custom domain requires the zone to be on Cloudflare while this domain's
nameservers are elsewhere. Pages has neither constraint. Nothing about the Worker changed to make
that work — `pages-dist/` is the built site with the same bundle copied in as `_worker.js`, and in
Pages' advanced mode it handles every request and reaches the static files through `env.ASSETS`,
which is what the code already did. [`server/wrangler.toml`](server/wrangler.toml) stays as the
Worker config for the day the zone moves.

Pushing to `main` builds, checks and deploys — see
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). The checks are the point: the
paywall, the card format and the entitlement arithmetic are enforced in code that a green suite is
the only evidence for. The last step then asks the live site whether it is actually working, because
"deployed" and "running" are different claims.

```bash
pnpm run release   # the same thing by hand: build, bundle the Worker, deploy
```

Database changes are separate, and deliberately not automatic:

```bash
cd server && npx wrangler d1 migrations apply hertls --remote
```

Secrets — `CODE_PEPPER`, `ADMIN_TOKEN`, and optionally `RESEND_API_KEY` / `MAIL_FROM` — are set with
`wrangler pages secret put` and live nowhere in this repository. Rotating `CODE_PEPPER` voids every
unredeemed card, because the stored hash cannot be recomputed without it. Treat it as permanent.

Setting up the server from nothing is in [`server/README.md`](server/README.md).

---

## What this does not do

- It does not write into Figma by itself; the plugin does, and it is installed by hand.
- The REST draft covers Variables, not right-panel Styles. Figma's REST write endpoint is
  Enterprise-only anyway.
- Contrast is checked at WCAG 2 AA. APCA is not implemented, and WCAG 2's luminance-only model is
  known to mis-rank dark-theme pairs.
- Colour scales use a fixed lightness curve per theme; only the two text steps are solved for
  contrast. A seed whose scale fails elsewhere is reported, not repaired.
- `conservative` and `expressive` are starting points, not tuned results.
- There is no colour-vision-deficiency simulation. The chart palette is a colour layer, not a
  complete answer.
- Passwords are stretched with PBKDF2-HMAC-SHA256 at 100,000 iterations, which is the ceiling
  Workers' WebCrypto enforces and less than half what OWASP asks for. The honest remedy is
  argon2id compiled to WASM, not a larger number; the stored format carries its own parameters so
  that swap can be a rehash on next login rather than a reset for everyone.
- Password reset mail needs a provider (`RESEND_API_KEY`, `MAIL_FROM`). Without one the endpoint
  still answers `204` — it must, or it would become a way of asking whether an account exists —
  and the link silently never arrives. The Worker log says so; nothing else will.
- One code, one seat. Team cards are modelled in the schema and refused by the API, because they
  complicate refunds, ownership and seat recovery and nothing needs them yet.
- The advanced exports (portable tokens, icons only) answer to the same gate but spend no credit,
  so a free account can take that JSON more than three times. Charging for a debugging view seemed
  worse than the hole; an account that has spent its three exports is shut out of all of them.
