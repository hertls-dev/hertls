# Figma Studio UX Optimization

## Goal

Improve the frontend interaction model and visual hierarchy without removing existing capabilities. The redesign focuses on shorter copy, clearer module boundaries, less duplicate navigation, and progressive disclosure for advanced content.

## New interaction structure

```text
Figma Studio
   |
   +-- 01 Brand
   |     +-- Generate colour system
   |     +-- Fine-tune roles
   |
   +-- 02 System
   |     +-- Variables
   |     +-- Styles
   |     +-- Bindings
   |
   +-- 03 Check
   |     +-- Blockers / warnings / reviews
   |     +-- Locate issues
   |
   +-- 04 Export
         +-- Primary export actions
         +-- Live preview
         +-- Developer payloads (advanced)
```

## UX changes

### Navigation

- Removed duplicate sidebar step navigation.
- Kept one persistent four-step workflow navigation in the workspace toolbar.
- Replaced verbose status labels with compact status dots while preserving screen-reader labels.
- Added local System navigation for Variables, Styles, and Bindings.

### Brand

- Replaced the marketing-style hero with a compact task header.
- Removed the duplicate health card; health is shown once in the persistent toolbar.
- Shortened colour-generation guidance while keeping advanced controls intact.

### System

- Made Variables, Styles, and Bindings explicit submodules.
- Added anchor navigation between submodules.
- Moved the full collection/token reference tables behind a disclosure.
- Updated Locate so it opens every collapsed ancestor before scrolling to a target.

### Check

- Kept validation logic and severity handling unchanged.
- Kept Locate behaviour and issue highlighting intact.
- Reduced top-level copy and made the step intent clearer.

### Export

- Moved export actions before preview content so the primary task comes first.
- Kept live component preview available immediately.
- Moved raw developer payloads into an Advanced disclosure and lazy-renders them only when opened.

### Visual behaviour

- Replaced full-screen scene treatment with a workspace-style layout.
- Removed scroll snapping and decorative parallax behaviour.
- Reduced card radius, shadow weight, and excess spacing.
- Added a compact sticky workflow/health toolbar.
- Improved mobile behaviour with horizontal workflow navigation and a compact header.

## Preserved functionality

The following logic is intentionally unchanged:

- library persistence and reset
- colour-system generation
- Variables / Styles / Bindings editing and sync flows
- unsynced panel tracking
- Spec Gate validation rules
- warning/error counts
- Locate and highlight behaviour
- component preview
- Figma bundle export
- icons-only export
- portable token export
- developer payload copy/download
- English / Chinese language switching

## Validation performed

- Translation key parity checked: English and Chinese each contain the same 390 leaf keys.
- Changed TS/TSX files passed a TypeScript parser-level syntax check using the available global compiler; no syntax-class diagnostics were found.
- Full `npm run build` could not be completed in this environment because the dependency install could not finish: the npm registry package `zod-validation-error` was not available in the local cache and network installation timed out.

## Recommended final local check

```bash
npm ci
npm run test
npm run build
npm run dev
```

Then review desktop and mobile layouts and exercise one complete flow:

1. Generate a brand system.
2. Sync Variables, Styles, and Bindings.
3. Trigger and Locate a validation issue.
4. Resolve blockers.
5. Export the Figma bundle.

## Round 2 — Variables workspace split

The Variables editor is now organized as five focused workspaces instead of one long configuration stream:

```text
Variables
  01 Foundation  — Theme + Scale
  02 Semantic    — roles + density
  03 Brand       — product modes
  04 Component   — internal aliases
  05 Inspect     — architecture, coverage, collections
```

Interaction changes:

- Foundation is open by default; the other workspaces stay collapsed until needed.
- The five-item workspace navigator opens and scrolls directly to the selected workspace.
- Semantic color roles and density-aware numeric roles are grouped together because both write into the Semantic collection.
- Architecture, component coverage, and full collection/token tables are moved to Inspect, keeping reference-heavy content out of the authoring path.
- Repeated setup eyebrows are hidden inside workspace panels; the workspace summary already provides that context.
- Locate remains compatible with the new hierarchy: it opens all ancestor `<details>` elements before scrolling to a collection or variable.
- Mobile uses a horizontally scrollable workspace navigator rather than stacking five navigation cards above the editor.


## Round 3 — Token browser filters

Semantic and Component role tables now behave like working token browsers instead of static engineering tables.

Interaction changes:

- Added instant search across token names, alias targets, sources, and scopes.
- Added category filtering based on the token path taxonomy (for example Surface / Content / Action in Semantic and Button / Input / Table in Component).
- Added `Modified only` to isolate aliases that differ from the default definition.
- Added `Issues only` to isolate broken references where the current alias target no longer exists in its allowed source collection.
- Added compact per-row `Modified` and `Issue` status badges; unchanged rows remain visually quiet.
- Added visible result counts plus one-click filter reset.
- Added a focused empty state instead of leaving a blank table when filters return no matches.
- Added responsive filter stacking for narrow screens while preserving keyboard-operable native inputs and checkboxes.
- Kept Spec Gate semantics separate: this local `Issue` state only means an invalid alias target; it does not replace blocker/warning validation.

Validation after Round 3:

- 74 TS/TSX source files parsed with 0 syntax diagnostics.
- Relative source imports checked with 0 missing paths.
- English / Chinese i18n parity checked at 326 / 326 leaf keys with 0 missing keys.
- A full dependency-backed `npm run build` is still not claimed because project dependencies are not installed in this execution environment.


## Round 4 — Styles and Bindings browsers

Styles and Bindings now use the same browse/filter interaction model as the dense Variable tables, while keeping generation and binding data untouched.

### Styles

- Added search across style name, type, and rendered value/description.
- Added style-type filtering for Paint / Text / Effect / Grid.
- Added `Bound only` to isolate styles that currently have variable bindings.
- Added `Issues only` using the same concrete validity rules as the Spec Gate: naming, required binding coverage, invalid binding targets/types, and invalid Grid combinations.
- Added compact binding-count badges and issue badges without adding status noise to healthy rows.
- Kept Grid Styles explicit as `No binding API` instead of presenting their intentionally unbound state as an error.
- Updated Spec Gate Locate: if a Style is hidden by an active browser filter, Locate clears the filters first, then opens and highlights the target row.

### Bindings

- Added search across style, property, collection, variable, and note text.
- Added style-type filtering plus `Missing only` and `Issues only`.
- `Missing` means the referenced Style or Variable does not exist; `Issue` also covers unsupported Grid bindings, non-consumable target tiers, and type mismatches.
- Reduced the main table from four dense columns to the three decision fields: Style, Property, Variable.
- Moved repeated explanatory notes into a persistent detail inspector. Selecting a row reveals status, target, property, and note without repeating that prose across the whole table.
- Kept filters as view state only; no filter mutates or partially syncs binding data.
- Added responsive behaviour: the inspector drops below the list on medium screens and rows stack on small screens.

Validation after Round 4:

- 75 TS/TSX source files parsed with 0 syntax diagnostics.
- Relative source imports checked with 0 missing paths.
- English / Chinese i18n parity checked at 355 / 355 leaf keys with 0 missing keys.
- The new non-React status helper and i18n module pass strict standalone TypeScript checking.
- A complete `npm ci` was attempted again but timed out before React packages finished installing, so a dependency-backed `npm run build` is still not claimed.


## Round 5 — Check repair workbench

The Spec Gate is now organized as a repair workflow instead of a long validation report. Validation rules and severities are unchanged; only the presentation model and issue guidance were reorganized.

```text
Check
  Needs attention
    Blockers
    Warnings
    Manual review
  Passed

Issue queue  ->  Issue detail
                 - What needs attention
                 - Why it matters
                 - Suggested fix
                 - Locate in system / Manual review note
```

Interaction changes:

- Added one-click status views for Needs attention, Blockers, Warnings, Manual review, and Passed.
- Needs attention is the default working view, so successful checks no longer compete with unresolved work.
- Added issue search plus section filtering across collection architecture, naming, modes, aliasing, scoping, color, usage, and publishing.
- Replaced verbose issue cards with a compact grouped queue. Selecting an item opens its full explanation in a persistent detail panel.
- Added concise section-aware impact and suggested-fix guidance while preserving each rule's original, specific validation detail.
- Automated checks keep the existing Locate action. Manual-review items explicitly explain why no single automatic target exists.
- Passed checks remain lazy: section disclosures render successful rows only when a designer opens that section.
- Filtering is view state only; it does not mutate validation data, Token data, export gating, or Locate targets.
- Added responsive behavior: the repair detail drops below the queue on medium screens and the status filters become a horizontal scroller on narrow screens.
- Added a stable internal `sectionKey` to validation results so localized section guidance can be selected without parsing translated labels.

Validation after Round 5:

- 75 TS/TSX source files parsed with 0 syntax diagnostics.
- Relative source imports checked with 0 missing paths.
- English / Chinese i18n parity checked at 390 / 390 leaf keys with 0 missing keys, 0 blank strings, and 0 placeholder mismatches.
- `i18n.ts` and `variableSpecRules.ts` pass strict standalone TypeScript checking with the available global compiler.
- A dependency-backed full build is still not claimed because project React/Vitest packages are not installed in this execution environment.

## Round 6 - Export + Live Preview

- Reframed Export as a final decision step: readiness first, deliverable choice second, preview third, developer payloads last.
- Added a readiness state with blocker, warning, and manual-review counts plus a direct path back to Check.
- Split the three downloads into clear deliverable cards. The Figma import bundle is the primary deliverable; portable tokens and icons remain available without being visually equivalent to the main action.
- Preserved the existing export gate: blockers disable the Figma bundle, warnings still require confirmation, portable tokens and icons keep their previous behavior.
- Added Light / Dark / Split preview controls alongside the existing density modes so designers can do a focused pre-export visual check.
- Added Export section jump navigation for Deliverables, Live preview, and Developer payloads.
- Developer payloads remain lazy-rendered under the Advanced disclosure.

### Round 6 verification

- TypeScript parser scan: 74 TS/TSX source files, 0 syntax diagnostics.
- English and Chinese copy: 410 leaf keys each, 0 missing keys.
- Relative source imports: 0 missing paths.
- `src/i18n.ts` passes standalone strict TypeScript checking.
- A full dependency-backed app build is not claimed because `node_modules` is not present in this execution environment.
