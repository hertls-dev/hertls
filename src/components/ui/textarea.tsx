import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        // Same --input-* tokens as Input (src/index.css) — the source spec doesn't define a
        // separate textarea component, so it inherits the input look.
        "flex field-sizing-content min-h-16 w-full rounded-[var(--input-radius)] border-[length:var(--input-border-width)] border-[var(--input-border)] bg-[var(--input-bg)] px-[var(--input-padding-x-md)] py-2 text-[length:var(--input-font-size-md)] text-[var(--input-fg)] shadow-xs transition-[color,box-shadow] outline-none placeholder:text-[var(--input-fg-placeholder)] focus-visible:border-[var(--input-border-focus)] focus-visible:ring-[3px] focus-visible:ring-[var(--input-border-focus)]/30 disabled:cursor-not-allowed disabled:bg-[var(--input-bg-disabled)] disabled:text-[var(--input-fg-disabled)] aria-invalid:border-[var(--input-border-error)] aria-invalid:ring-[var(--input-border-error)]/20",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
