import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // Geometry/color from the real component spec (--input-* in src/index.css); Select's
        // trigger, Textarea, and NativeSelect share these same tokens per the source design.
        "h-[var(--input-height-md)] w-full min-w-0 rounded-[var(--input-radius)] border-[length:var(--input-border-width)] border-[var(--input-border)] bg-[var(--input-bg)] px-[var(--input-padding-x-md)] text-[length:var(--input-font-size-md)] text-[var(--input-fg)] shadow-xs transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-[var(--input-fg)] placeholder:text-[var(--input-fg-placeholder)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-[var(--input-bg-disabled)] disabled:text-[var(--input-fg-disabled)]",
        "focus-visible:border-[var(--input-border-focus)] focus-visible:ring-[3px] focus-visible:ring-[var(--input-border-focus)]/30",
        "aria-invalid:border-[var(--input-border-error)] aria-invalid:ring-[var(--input-border-error)]/20",
        className
      )}
      {...props}
    />
  )
}

export { Input }
