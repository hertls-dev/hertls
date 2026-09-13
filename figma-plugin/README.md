# Hertls Design Import

A local Figma plugin that writes the studio's export — variables, right-panel styles and components — into a Figma file. It exists because
there is no other way in: Figma's REST Variables write endpoint is Enterprise-only, so the Plugin API
is the path available to everyone else.

## Install once

1. Figma **desktop app** → menu → `Plugins` → `Development` → `Import plugin from manifest…`
2. Pick `figma-plugin/manifest.json` from this repo.

The plugin now lives under `Plugins → Development → Hertls Design Import` in every file you open.

## Import

1. In the studio (`npm run dev`), open **4. Import / Export** and press **Download Figma import bundle**.
   You get `manifest.json`, one file per collection/mode, `styles.json` and `components.json` — keep them together.
2. Open the target Figma file, run the plugin, and drop all of those files onto the drop zone
   (or use `choose files` and multi-select them). `manifest.json` must be among them: it is what
   declares the collections, their modes, and which file feeds which mode — unless you are running
   one of the standalone imports below, which need no manifest at all.
3. Press **Import**.
4. Publish the library in Figma if other files consume it — the plugin creates variables, it does not publish.

Re-running is an update, not a duplicate: collections match by name, modes by name, variables by name
within their collection. So the loop is edit in the studio → download → re-run the plugin.

## What it writes

Variables, from `manifest.json` and the DTCG files:

- Collections and modes
- Variables with `COLOR` / `FLOAT` / `STRING` / `BOOLEAN` types, named by their DTCG path (`color/neutral/9`)
- Values per mode; `{color.neutral.1}` becomes a real Figma alias to that variable, across collections
- `$description`, `$extensions["com.figma"].scopes`, and the WEB code syntax
- `hiddenFromPublishing` on the primitive tiers (Theme, Scale), per the creation spec

Right-panel styles, from `styles.json`:

- Paint, Text, Effect and Grid styles, with `/` in a name producing the folder Figma shows
- The bindings that give a colour style its value — a paint's fill, a shadow's colour and blur radius,
  a text style's size and line height all point at a variable rather than a copied number
- Styles are created after the variables in the same run, because every binding resolves against one

Styles can also be imported on their own: drop just `styles.json` and the bindings resolve against the
variables already in the file.

Icons, from `icons.json`, onto a page named **Icons Library** (created if absent) — **only when the
import dialog asks for it**:

- The dialog shows a *Build the Icons Library page* switch and a checkbox per set, each labelled
  with how many components it would create. Nothing is built unless the switch is on, because a set
  is thousands of components and the person who should weigh that is the one looking at the file
- The boxes arrive pre-ticked on what the studio adopted, but every export carries *both* sets, so
  a set nobody picked can still be built later without going back to the studio
- One component per icon **at each of the system's icon sizes**, 16 and 24, each sized by
  `size/icon/sm` and `size/icon/lg` rather than by a literal — so retuning the token moves every
  icon at once. Named `Phosphor/16/house`, because a slash is what gives the Figma assets panel its
  folders
- The icons are drawn as **vectors from the sets' own artwork**, not as type. Rendering them as
  glyphs meant the icon font had to be installed locally first, and a setup step between a designer
  and their icons is a step that does not happen — what happened instead was an empty page and a
  warning. Nothing needs installing now
- Lucide is stroked and Phosphor is filled, so each set carries the `<svg>` attributes it is drawn
  with; handing Figma bare paths would have drawn nothing at all

`icons.json` is also a complete run on its own: drop just that one file — the switch ticks itself,
since an icons-only drop can only mean one thing — and the page is built without a single variable
being touched. That is the ordinary case rather than the exception: the icon set is usually chosen
after the system is already in Figma, which is what **Download icons only** in the studio is for.

The `icon-family/*` variables are a separate matter from the page: they name the icon *font* for
code that consumes the design system, and Figma will say it cannot load that font. That warning is
about the token, not about the icons on the page.

### What styles cannot carry

- **Grid styles take no bindings.** Figma exposes no binding API for them, so their numbers are written as
  literals; the Spec Gate is what keeps them in step with Spacing.
- **A CENTER-aligned grid rejects an offset.** The offset is dropped with a warning rather than throwing.
- **A missing font is a warning, not a failure.** If the family is not available in the file, the style keeps
  its current typeface and still takes the size and spacing from the bundle, and the rest of the import lands.

## Fonts

The import loads every font it could touch before it writes anything — the families the bundle asks
for, and the families already on the file's text styles. This is not a nicety: once a text style binds
`fontFamily`, writing that variable makes Figma re-render the bound text, and re-rendering an unloaded
font throws `unloaded font "<family> <style>"`. Loading first is what makes changing the global typeface
a single value change rather than a failed import.

## Known limits

- **Mode count is a plan limit.** Starter allows 1 mode per collection, Professional 4. Theme needs 2 and
  Semantic needs 3, so a Starter file will stop with an explicit error naming the mode it could not add.
- **Desktop only.** `Import plugin from manifest…` does not exist in the browser.
- The plugin makes no network calls; `networkAccess` is `none`.

## Tests

`code.test.ts` runs `code.js` against a strict stub of the Variables and Styles APIs using the real export
bundle — it catches malformed writes, unresolved aliases, missing mode values, bindings sent to a field
Figma would reject, and duplicate-on-re-run before any of it reaches a design file. It runs as part of
`npm test`.
