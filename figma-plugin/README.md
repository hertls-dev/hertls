# Hertls Variable Import

A local Figma plugin that writes the studio's variable export into a Figma file. It exists because
there is no other way in: Figma's REST Variables write endpoint is Enterprise-only, so the Plugin API
is the path available to everyone else.

## Install once

1. Figma **desktop app** → menu → `Plugins` → `Development` → `Import plugin from manifest…`
2. Pick `figma-plugin/manifest.json` from this repo.

The plugin now lives under `Plugins → Development → Hertls Variable Import` in every file you open.

## Import

1. In the studio (`npm run dev`), open **4. Import / Export** and press **Download Figma variable JSON**.
   You get `manifest.json` plus one file per collection/mode — keep them together.
2. Open the target Figma file, run the plugin, and drop all of those files onto the drop zone
   (or use `choose files` and multi-select them). `manifest.json` must be among them: it is what
   declares the collections, their modes, and which file feeds which mode.
3. Press **Import variables**.
4. Publish the library in Figma if other files consume it — the plugin creates variables, it does not publish.

Re-running is an update, not a duplicate: collections match by name, modes by name, variables by name
within their collection. So the loop is edit in the studio → download → re-run the plugin.

## What it writes

- Collections and modes, from `manifest.json`
- Variables with `COLOR` / `FLOAT` / `STRING` / `BOOLEAN` types, named by their DTCG path (`color/neutral/9`)
- Values per mode; `{color.neutral.1}` becomes a real Figma alias to that variable, across collections
- `$description`, `$extensions["com.figma"].scopes`, and the WEB code syntax
- `hiddenFromPublishing` on the primitive tiers (Theme, Scale), per the creation spec

Right-panel Styles are not part of this — they are a separate Figma concept and a separate flow.

## Known limits

- **Mode count is a plan limit.** Starter allows 1 mode per collection, Professional 4. Theme needs 2 and
  Semantic needs 3, so a Starter file will stop with an explicit error naming the mode it could not add.
- **Desktop only.** `Import plugin from manifest…` does not exist in the browser.
- The plugin makes no network calls; `networkAccess` is `none`.

## Tests

`code.test.ts` runs `code.js` against a strict stub of the Variables API using the real export bundle —
it catches malformed writes, unresolved aliases, missing mode values and duplicate-on-re-run before any
of it reaches a design file. It runs as part of `npm test`.
