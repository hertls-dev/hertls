import * as React from "react"
import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"

function NativeSelect({
  className,
  size = "default",
  ...props
}: Omit<React.ComponentProps<"select">, "size"> & { size?: "sm" | "default" }) {
  return (
    <div
      className="group/native-select relative w-fit has-[select:disabled]:opacity-50"
      data-slot="native-select-wrapper"
    >
      <select
        data-slot="native-select"
        data-size={size}
        className={cn(
          // Same --input-* tokens as Input/Textarea (src/index.css) — the source spec doesn't
          // give Select its own trigger colors, it explicitly reuses Input's.
          "h-[var(--input-height-md)] w-full min-w-0 appearance-none rounded-[var(--input-radius)] border-[length:var(--input-border-width)] border-[var(--input-border)] bg-[var(--input-bg)] px-[var(--input-padding-x-md)] pr-9 text-[length:var(--input-font-size-md)] text-[var(--input-fg)] shadow-xs transition-[color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground placeholder:text-[var(--input-fg-placeholder)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-[var(--input-bg-disabled)] disabled:text-[var(--input-fg-disabled)] data-[size=sm]:h-[var(--input-height-sm)] data-[size=sm]:px-[var(--input-padding-x-sm)]",
          "focus-visible:border-[var(--input-border-focus)] focus-visible:ring-[3px] focus-visible:ring-[var(--input-border-focus)]/30",
          "aria-invalid:border-[var(--input-border-error)] aria-invalid:ring-[var(--input-border-error)]/20",
          className
        )}
        {...props}
      />
      <ChevronDownIcon
        className="pointer-events-none absolute top-1/2 right-3.5 size-[var(--select-icon-size)] -translate-y-1/2 text-[var(--select-fg-arrow)] select-none group-has-[select:disabled]/native-select:text-[var(--select-fg-arrow-disabled)]"
        aria-hidden="true"
        data-slot="native-select-icon"
      />
    </div>
  )
}

function NativeSelectOption({
  className,
  ...props
}: React.ComponentProps<"option">) {
  return (
    <option
      data-slot="native-select-option"
      className={cn("bg-[Canvas] text-[CanvasText]", className)}
      {...props}
    />
  )
}

function NativeSelectOptGroup({
  className,
  ...props
}: React.ComponentProps<"optgroup">) {
  return (
    <optgroup
      data-slot="native-select-optgroup"
      className={cn("bg-[Canvas] text-[CanvasText]", className)}
      {...props}
    />
  )
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption }
