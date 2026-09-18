"use client"

import * as React from "react"
import { cn } from "cn"
import { Switch as SwitchPrimitive } from "radix-ui"

function Switch({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        // --switch-* tokens from src/index.css. "default" here is the source spec's "size-md".
        "peer group/switch inline-flex shrink-0 items-center rounded-[var(--switch-radius)] border-[length:var(--switch-inset)] border-transparent shadow-xs transition-all outline-none focus-visible:border-[var(--radio-border-checked)] focus-visible:ring-[3px] focus-visible:ring-[var(--switch-bg-on)]/30 disabled:cursor-not-allowed data-[size=default]:h-[var(--switch-height-md)] data-[size=default]:w-[var(--switch-track-md)] data-[size=sm]:h-[var(--switch-height-sm)] data-[size=sm]:w-[var(--switch-track-sm)] data-[state=checked]:bg-[var(--switch-bg-on)] data-[state=unchecked]:bg-[var(--switch-bg-off)] disabled:data-[state=checked]:bg-[var(--switch-bg-on-disabled)] disabled:data-[state=unchecked]:bg-[var(--switch-bg-off-disabled)]",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block rounded-full bg-[var(--switch-thumb)] ring-0 transition-transform group-data-[size=default]/switch:size-[var(--switch-thumb-md)] group-data-[size=sm]/switch:size-[var(--switch-thumb-sm)]",
          "group-data-[size=default]/switch:data-[state=checked]:translate-x-[calc(var(--switch-track-md)-var(--switch-thumb-md)-2*var(--switch-inset))] group-data-[size=sm]/switch:data-[state=checked]:translate-x-[calc(var(--switch-track-sm)-var(--switch-thumb-sm)-2*var(--switch-inset))] data-[state=unchecked]:translate-x-0"
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
