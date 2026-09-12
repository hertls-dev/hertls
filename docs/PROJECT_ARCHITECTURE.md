# Project Architecture

```text
[React Web App]
      |
      | edit / import / export
      v
[TokenLibrary]
      |
      |-------------------------------|
      |                               |
      v                               v
[Variables Module]              [Styles Module]
collections / modes             paint / text / effect / grid
variables / aliases             right-panel style resources
      |                               |
      |---------------|---------------|
                      v
              [Bindings Module]
        style property -> variable reference
                      |
                      v
        [Figma Plugin Companion or REST Payload]
```

## Modules

### Variables Module

Owns Figma variable data:

- collections
- modes
- variable names
- resolved types
- scopes
- values by mode
- logical aliases

### Styles Module

Owns Figma right-panel style data:

- Paint Styles
- Text Styles
- Effect Styles
- Grid Styles

### Bindings Module

Owns relationships between Styles and Variables.

This is intentionally separate because Variables can exist without Styles, and Styles can exist without Variables.

### Import / Export Module

Produces separate payloads:

- Variables-only plugin payload
- Styles-only plugin payload
- Bindings-only plugin payload
- Combined plugin payload
- REST Variables draft
- Portable design tokens JSON
