# Hertls CSS architecture

The stylesheet is intentionally split by responsibility while preserving the proven V10 cascade order.

1. `foundation.css` — generated UI color tokens, document defaults, global controls.
2. `components.css` — reusable component and feature primitives that predate the workspace shell.
3. `workspace.css` — current product shell and task-specific workspaces: Brand, System, Check, Export.
4. `motion.css` — cinematic chapter layer only. Do not place form/table interaction motion here.
5. `polish.css` — final surface, responsive, touch, focus and accessibility overrides.
6. `auth.css` — activation, sign-in and account screens, plus the header account corner and the export gate's quota line.

## Rules

- Keep business state out of CSS. Motion reads chapter state but never drives product state.
- Prefer changing the owning file instead of appending another override block.
- Do not reintroduce global `translate`/`scale` button interactions.
- Product workbenches remain native document flow; no pinned or scrubbed editing surfaces.
- Any new motion must have a `prefers-reduced-motion` fallback and a coarse-pointer/mobile fallback when needed.
- Keep `index.css` as imports only so cascade order remains visible at a glance.
