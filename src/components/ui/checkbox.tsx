import * as React from "react"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"
import { Checkbox as CheckboxPrimitive } from "radix-ui"

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        // --checkbox-* tokens from src/index.css.
        "peer size-[var(--checkbox-size)] shrink-0 rounded-[var(--checkbox-radius)] border-[length:var(--checkbox-border-width)] border-[var(--checkbox-border)] bg-[var(--checkbox-bg)] shadow-xs transition-shadow outline-none focus-visible:border-[var(--checkbox-border-checked)] focus-visible:ring-[3px] focus-visible:ring-[var(--checkbox-border-checked)]/30 disabled:cursor-not-allowed disabled:bg-[var(--checkbox-bg-disabled)] disabled:border-[var(--checkbox-border-disabled)] aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-[state=checked]:border-[var(--checkbox-border-checked)] data-[state=checked]:bg-[var(--checkbox-bg-checked)] data-[state=checked]:text-[var(--checkbox-mark)]",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-none"
      >
        <CheckIcon className="size-3.5" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
