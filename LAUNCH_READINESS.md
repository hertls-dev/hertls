# Hertls Launch Readiness — V10

## Architecture

```text
Browser-only React/Vite studio
        |
        +-- localStorage -------- saved TokenLibrary + UI step
        |
        +-- Brand --------------- seed/ramp generation
        |
        +-- System -------------- Variables -> Styles -> Bindings
        |
        +-- Check --------------- Spec Gate -> Locate -> fix
        |
        +-- Export -------------- Figma bundle / tokens / icons
        |
        +-- Cinematic shell ----- chapter reveal + subtle depth only
                                  (never owns product state or scrolling)

Exported JSON
        |
        +-- Figma plugin -------- writes Variables / Styles / Bindings / Components
```

## Current status

**Static launch-readiness audit: ready. Runtime release gate: not yet verified in this execution environment.**

The current environment repeatedly times out while fetching `node_modules`, so dependency-backed `npm run build`, `npm test`, `npm run lint`, and browser acceptance are not claimed here. The repository remains structured so those checks can be run unchanged in a normal Node/npm environment.

## Release scope

Critical user paths that must remain functional:

1. Brand colour -> Generate system.
2. Variables -> Foundation / Semantic / Brand / Component / Inspect.
3. Styles -> generate/sync -> browse/filter.
4. Bindings -> browse/filter -> inspect selected binding.
5. Check -> filter issue -> inspect guidance -> Locate -> fix.
6. Export -> readiness -> Figma bundle / portable tokens / icons.
7. Live Preview -> theme and density switches.
8. EN / 中文 switching.
9. Refresh -> restore local browser state -> reset to demo library.

## Environment and secrets

- The frontend is browser-only; there is no required backend for the current studio workflow.
- `.env.example` documents `FIGMA_ACCESS_TOKEN` as server-only. It must never be renamed to a `VITE_*` variable or shipped in a public bundle.
- `FIGMA_FILE_KEY` and `FIGMA_ACCESS_TOKEN` are only relevant to a future backend REST proxy; the current browser UI does not require them.
- User work is stored in browser `localStorage`; clearing site data removes it.

## Dependency gate

Before release, run from a clean checkout:

```bash
npm ci
npm run audit:launch
npm run build
npm test
npm run lint
npm run preview
```

`audit:launch` intentionally uses only Node built-ins and checks baseline release invariants even before project dependencies are installed.

## Accessibility gate

Verify manually with keyboard and at least one screen reader/browser combination:

- Skip to workspace appears on first Tab and moves focus to the main work area.
- Workflow, language, filters, disclosures, issue queue and export actions are keyboard reachable.
- Focus remains visible at every interactive element.
- `prefers-reduced-motion: reduce` removes parallax/entrance motion and smooth scrolling.
- Switching language updates the document language between `en` and `zh-CN`.
- Live regions announce status/results only; interactive buttons are not nested inside `role=status` regions.
- Live Preview's sample card is display-only; only Theme and Density controls are interactive.
- Windows High Contrast / forced-colors retains visible borders, active state and focus.

## Responsive browser matrix

| Viewport | Required acceptance |
| --- | --- |
| 390px | no page-level horizontal overflow; section navigation scrolls horizontally; 44px touch targets |
| 768px | full IA remains usable; workbench columns collapse where intended |
| 1440px | primary desktop layout; sticky toolbar and Locate offsets remain correct |
| 1920px | data tables gain width without stretching explanatory copy |

Also test wheel, trackpad, touch, keyboard PageUp/PageDown/Home/End, fast reverse scrolling, browser zoom at 200%, and runtime toggling of Reduce Motion.

## Cinematic-scroll gate

The cinematic layer must remain presentation-only:

- No wheel/touch `preventDefault`.
- No pinned editor, long scrub scene, preloader, sticky card stack or horizontal scroll gallery.
- Only the four workflow chapters receive cinematic state.
- Variables, Styles, Bindings, Check and Export controls stay in normal document flow.
- Chapter ResizeObserver updates must not trigger product-state changes.
- Locate and section navigation continue to use native `scrollIntoView` with reduced-motion fallback.

## Security and privacy

- No Figma personal access token in the browser bundle.
- No remote data submission is required for the current studio workflow.
- Saved library data stays in the browser unless the user explicitly downloads an export.
- Exported JSON should be treated as user-generated project data and reviewed before external sharing.

## Performance gate

- Keep large icon artwork dynamically loaded only when needed for export.
- Keep long reference/token tables lazy behind disclosure state.
- Keep cinematic scroll work to the four chapter elements and one animation-frame update per scroll frame.
- Confirm no long tasks or layout thrashing in Chrome Performance while rapidly scrolling through all four chapters.
- Confirm first interaction does not eagerly create the full Token Select option population.

## Rollback

- V11 is the clean rollback point before the V12 workflow-status/copy polish.
- V12 changes only navigation status derivation and count wording; it does not bump the persisted library revision or change the TokenLibrary model, so rollback to V11 requires no data migration.
- Keep the previous production artifact available until the V12 browser acceptance matrix is complete.

## Release decision

**Do not mark production-ready solely from the static checks in this environment.** Release when all of the following are true:

- clean `npm ci` succeeds;
- `npm run audit:launch` passes;
- `npm run build`, `npm test`, and `npm run lint` pass;
- the 390 / 768 / 1440 / 1920 browser matrix passes;
- keyboard + reduced-motion + EN/中文 acceptance passes;
- Brand -> System -> Check -> Export critical path completes without data loss or blocked Locate/export behavior.


## V11 stylesheet architecture

The CSS entrypoint is intentionally minimal and ordered:

```text
index.css
  -> foundation.css
  -> components.css
  -> workspace.css
  -> motion.css
  -> polish.css
```

Release review should reject new version-named override blocks appended to `index.css`. New styles belong in the file that owns the behavior. Cinematic rules remain isolated in `motion.css`; form/table/product-state behavior must not move there.


## V12 final UX polish gate

Before release, confirm in the live browser build that:

- entering on Brand shows Brand as current, while System / Check / Export are upcoming regardless of current blocker count;
- moving through System / Check / Export updates only workflow progress and does not depend on health counts;
- health pills remain the sole source of blocker / warning / unsynced status;
- English renders singular counts as `1 error`, `1 warning`, `1 unsynced item`, and `Fix 1 problem to export`;
- plural counts render correctly for values above one;
- Chinese count wording is unchanged.

The static launch audit now includes explicit guards for workflow-only StepBar status and singular English health copy.

## V12.1 release-hardening checks

The static launch audit additionally verifies that:

- repeated TokenFilterBar instances do not create duplicate search landmarks;
- Binding and Check selection use pressed-state semantics instead of current-page semantics;
- asynchronous Figma/icon export failures are caught and announced to the user;
- the frozen workflow/Cinematic architecture remains unchanged.
