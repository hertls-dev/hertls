import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// Geometry and color come from the real Hertls component spec (--btn-* in src/index.css,
// extracted from the Figma export) rather than Tailwind's default scale, so a shadcn Button
// matches the design system's button/* tokens exactly instead of an approximation.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-[var(--btn-gap)] rounded-[var(--btn-radius)] font-medium whitespace-nowrap transition-all outline-none border-[length:var(--btn-border-width)] border-transparent focus-visible:ring-[3px] focus-visible:ring-[var(--btn-border-focus)] disabled:pointer-events-none disabled:text-[var(--btn-fg-disabled)] aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[var(--btn-icon-size-md)]",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-bg-hover)] active:bg-[var(--btn-primary-bg-pressed)] disabled:bg-[var(--btn-primary-bg-disabled)]",
        destructive:
          "bg-[var(--btn-danger-bg)] text-[var(--btn-danger-fg)] border-[var(--btn-danger-border)] hover:opacity-90 disabled:opacity-50",
        outline:
          "border-[var(--btn-secondary-border)] bg-transparent text-[var(--btn-secondary-fg)] hover:bg-[var(--btn-secondary-bg)] disabled:border-[var(--btn-border-disabled)]",
        secondary:
          "bg-[var(--btn-secondary-bg)] text-[var(--btn-secondary-fg)] hover:opacity-90 disabled:bg-[var(--btn-bg-disabled)]",
        ghost: "bg-transparent text-[var(--btn-text-fg)] hover:bg-[var(--btn-text-bg)]",
        link: "text-[var(--btn-link-fg)] underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-[var(--btn-height-md)] px-[var(--btn-padding-x-md)] text-[length:var(--btn-font-size-md)] has-[>svg]:px-[calc(var(--btn-padding-x-md)*0.75)]",
        xs: "h-6 gap-1 px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-[var(--btn-height-sm)] px-[var(--btn-padding-x-sm)] text-[length:var(--btn-font-size-sm)] [&_svg:not([class*='size-'])]:size-[var(--btn-icon-size-sm)] has-[>svg]:px-[calc(var(--btn-padding-x-sm)*0.75)]",
        lg: "h-[var(--btn-height-lg)] px-[var(--btn-padding-x-lg)] text-[length:var(--btn-font-size-lg)] [&_svg:not([class*='size-'])]:size-[var(--btn-icon-size-lg)] has-[>svg]:px-[calc(var(--btn-padding-x-lg)*0.75)]",
        icon: "size-[var(--btn-height-md)]",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-[var(--btn-height-sm)]",
        "icon-lg": "size-[var(--btn-height-lg)]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
