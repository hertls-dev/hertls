"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Tabs as TabsPrimitive } from "radix-ui"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-[orientation=horizontal]:flex-col",
        className
      )}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  // "default" here is the source spec's tabs/card/* (a raised-pill track); "line" is tabs/base/*
  // (an underline indicator, no track). See src/index.css for --tabs-*.
  "group/tabs-list inline-flex w-fit items-center justify-center rounded-[var(--tabs-card-radius)] p-[3px] text-[var(--tabs-fg)] group-data-[orientation=horizontal]/tabs:h-9 group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "bg-[var(--tabs-card-bg)]",
        line: "gap-1 bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        // --tabs-* tokens from src/index.css. "line" variant = tabs/base/* (underline indicator);
        // "default" variant = tabs/card/* (raised-pill track, selected tab gets its own bg/border).
        "relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-[var(--tabs-gap)] rounded-[var(--tabs-card-radius)] border-[length:var(--tabs-card-border-width)] border-transparent px-[var(--tabs-padding-x)] py-[var(--tabs-padding-y)] text-[length:var(--tabs-font-size)] font-medium whitespace-nowrap text-[var(--tabs-card-fg)] transition-all group-data-[orientation=vertical]/tabs:w-full group-data-[orientation=vertical]/tabs:justify-start focus-visible:border-[var(--btn-border-focus)] focus-visible:ring-[3px] focus-visible:ring-[var(--btn-border-focus)]/30 disabled:pointer-events-none disabled:text-[var(--tabs-fg-disabled)] group-data-[variant=default]/tabs-list:data-[state=active]:shadow-sm group-data-[variant=line]/tabs-list:data-[state=active]:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        "group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:text-[var(--tabs-fg)] group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent group-data-[variant=line]/tabs-list:data-[state=active]:text-[var(--tabs-fg-selected)]",
        "data-[state=active]:bg-[var(--tabs-card-bg-selected)] data-[state=active]:border-[var(--tabs-card-border)] data-[state=active]:text-[var(--tabs-card-fg)]",
        "after:absolute after:bg-[var(--tabs-indicator)] after:opacity-0 after:transition-opacity group-data-[orientation=horizontal]/tabs:after:inset-x-0 group-data-[orientation=horizontal]/tabs:after:bottom-[-5px] group-data-[orientation=horizontal]/tabs:after:h-[var(--tabs-indicator-height)] group-data-[orientation=vertical]/tabs:after:inset-y-0 group-data-[orientation=vertical]/tabs:after:-right-1 group-data-[orientation=vertical]/tabs:after:w-[var(--tabs-indicator-height)] group-data-[variant=line]/tabs-list:data-[state=active]:after:opacity-100",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
