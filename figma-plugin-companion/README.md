# Figma Plugin Companion

This folder contains the Figma-side companion for the React app.

The React app exports separate payloads:

- `CREATE_VARIABLES`
- `CREATE_STYLES`
- `BIND_STYLES_TO_VARIABLES`
- `CREATE_ALL`

The Figma plugin should receive one of those payloads through `figma.ui.postMessage` and call the corresponding runtime function.

## Why a plugin is needed

A normal React webpage cannot directly write to the currently open Figma document. A Figma plugin can create local Variables and right-panel Styles in the open file.

## Recommended execution order

```text
1. Create variables
2. Create styles
3. Bind supported style properties to variables
4. Notify the designer to review and publish library changes
```

## Notes

The included `src/code.ts` is a companion runtime scaffold. It should be compiled with your preferred Figma plugin bundler before use.
