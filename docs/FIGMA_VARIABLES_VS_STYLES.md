# Figma Variables vs Styles

## Variables

Variables are reusable values.

Examples:

```text
color/brand/primary = #381e72
spacing/16 = 16
radius/card = 12
font/family/base = Tahoma
```

Variables are grouped into collections and can have modes such as Light, Dark, Brand A, Brand B, Desktop or Mobile.

## Styles

Styles are right-panel resources.

Examples:

```text
Color/Brand/Primary          # Paint Style
Typography/Heading/H1        # Text Style
Effect/Card/Default          # Effect Style
Grid/Desktop/12 Columns      # Grid Style
```

Styles are not the same resource type as Variables. They must be created separately.

## Bindings

Bindings connect a Style property to a Variable where Figma supports it.

Example:

```text
Paint Style: Color/Brand/Primary
property: paints[0].color
variable: Semantic UI / color/brand/primary
```

## Product workflow

Use this order:

1. Create Variables
2. Create Styles
3. Bind Styles to Variables
4. Publish library changes when needed
