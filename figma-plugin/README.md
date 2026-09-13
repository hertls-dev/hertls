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

Components, from `components.json`, **one page per component** (the Cover page is never touched):

- Each set gets its own page, so opening Button does not mean scrolling past the other seven. The
  pages are grouped the way Ant Design Vue groups its documentation — General, Layout, Navigation,
  Data Entry, Data Display, Feedback, Other — and since Figma has no page groups, an empty page
  named `—— Data Entry ——` is what divides one group from the next
- A separator is only created for a group that has something under it, and the Icons Library stays
  last: it is a reference shelf, not a step in the reading order
- One component set per spec, with the variant matrix already expanded: Button 60, Tag 24, Alert 16,
  Input 12, InputNumber 12, Select 12, Pagination 12, Badge 10, Switch 8, Steps 8, Timeline 8,
  Notification 8, Result 8, Form 8, Dropdown 8, Checkbox 6, Spin 6, Avatar 6, Progress 6,
  Skeleton 6, Menu 6, Message 5, Card 4, Radio 4, Collapse 4, Segmented 4, Tabs 4, Tooltip 4,
  Divider 4, Modal 4, Drawer 4, Table 4, Statistic 3, Breadcrumb 2, Slider 2, Empty 2,
  Popconfirm 2
- A component made of repeated parts — Tabs, Breadcrumb, Steps, Timeline, Segmented, Skeleton,
  Pagination, Menu, Dropdown, Table, Form — ships as the *part*: one tab, one crumb, one step, one
  cell, one field. The bar, the trail, the table and the form are assembled from instances.
  The bar or the trail is assembled from instances, which is the only thing a set can be until a
  component can hold an instance of another component
- Variant axes are the props Ant Design Vue actually exposes — `type`, `danger`, `size`, `disabled`,
  `status`
- Per-instance content is a component property instead of a variant, so a label or an icon does not
  multiply the matrix: Button carries `Label` (text), `Show icon` (boolean) and `Icon` (instance swap)
- A slot can hold an instance of **anything the file already has**: an icon, or a variant of
  another component set. Modal's footer is two real Buttons, so it cannot drift from Button the way
  a restated copy of the button tokens would. Sets are built in dependency order and each one joins
  the index as it lands, so a set can hold the set built two iterations before it
- An icon slot names the *role* it plays — `add` on a Button, `search` on an Input, `close` on a
  Tag, the matching status icon on each Alert type — never the spelling, because the two icon sets
  disagree on four of the seven names. Import the icons and the slots bind themselves; skip them and
  every icon slot stays the placeholder box it was, quietly
- A missing reference is judged by its family: no Phosphor in the file at all means the icons were
  never imported and the silence is correct, while a file full of Phosphor missing one name is a
  spec naming something that should be there, and says so
- The set is laid out as a wrapping grid after it is combined, because Figma leaves every variant
  stacked at 0,0 until something says otherwise
- Hover and pressed are deliberately not variant axes. They are interaction states, not props, and the
  Spec Gate's review checklist rejects modelling them as variants
- Every fill, stroke, radius, padding, gap, height and font size binds a Component-tier variable — the
  components carry no hardcoded colour or measurement

**Regenerating replaces a set, and replacing a component set in Figma detaches its instances.** So an
existing set is left alone and reported, unless you tick *Replace existing component sets*.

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
- Each grid sits on `color/surface/default` and every icon is drawn in `color/content/primary`,
  both bound rather than literal — a theme switch moves the icons and the sheet under them together
- The icons are drawn as **vectors from the sets' own artwork**, not as type. Rendering them as
  glyphs meant the icon font had to be installed locally first, and a setup step between a designer
  and their icons is a step that does not happen — what happened instead was an empty page and a
  warning. Nothing needs installing now
- Lucide is stroked and Phosphor is filled, so each set carries the `<svg>` attributes it is drawn
  with; handing Figma bare paths would have drawn nothing at all

The icons are built *before* the components, because a component's icon slot is an instance of an
icon component and the icons have to exist by the time the slot is built.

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
