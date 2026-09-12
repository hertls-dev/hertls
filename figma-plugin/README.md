# Hertls Design Import

A local Figma plugin that writes the studio's export — variables *and* right-panel styles — into a Figma file. It exists because
there is no other way in: Figma's REST Variables write endpoint is Enterprise-only, so the Plugin API
is the path available to everyone else.

## Install once

1. Figma **desktop app** → menu → `Plugins` → `Development` → `Import plugin from manifest…`
2. Pick `figma-plugin/manifest.json` from this repo.

The plugin now lives under `Plugins → Development → Hertls Design Import` in every file you open.

## Import

1. In the studio (`npm run dev`), open **4. Import / Export** and press **Download Figma import bundle**.
   You get `manifest.json`, one file per collection/mode, and `styles.json` — keep them together.
2. Open the target Figma file, run the plugin, and drop all of those files onto the drop zone
   (or use `choose files` and multi-select them). `manifest.json` must be among them: it is what
   declares the collections, their modes, and which file feeds which mode.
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
