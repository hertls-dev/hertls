import * as React from "react"
import { cn } from "cn"
import { Slot } from "radix-ui"

type MotionPreset =
  | "fade"
  | "slide-up"
  | "slide-down"
  | "slide-left"
  | "slide-right"
  | "zoom"
  | "pop"
  | "blur"
  | "rotate"
  | "path"

type MotionEase = "standard" | "entrance" | "exit" | "linear" | "spring"

type MotionStyle = React.CSSProperties & Record<`--${string}`, string | number | undefined>

const easeMap: Record<MotionEase, string> = {
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  entrance: "cubic-bezier(0.16, 1, 0.3, 1)",
  exit: "cubic-bezier(0.7, 0, 0.84, 0)",
  linear: "linear",
  spring: "cubic-bezier(0.18, 0.89, 0.32, 1.28)",
}

function motionStyle({
  delay,
  duration,
  distance,
  ease,
  index,
  path,
  repeat,
}: {
  delay?: number
  duration?: number
  distance?: number | string
  ease?: MotionEase | string
  index?: number
  path?: string
  repeat?: boolean | number
}) {
  const style: MotionStyle = {}

  if (delay !== undefined) style["--motion-delay"] = `${delay}ms`
  if (duration !== undefined) style["--motion-duration"] = `${duration}ms`
  if (distance !== undefined) style["--motion-distance"] = typeof distance === "number" ? `${distance}px` : distance
  if (ease !== undefined) style["--motion-ease"] = ease in easeMap ? easeMap[ease as MotionEase] : ease
  if (index !== undefined) style["--motion-index"] = index
  if (path !== undefined) style["--motion-path"] = `path("${path}")`
  if (repeat) style["--motion-iteration"] = repeat === true ? "infinite" : repeat

  return style
}

function mergeStyles(...styles: Array<React.CSSProperties | undefined>) {
  return Object.assign({}, ...styles) as React.CSSProperties
}

function useReducedMotion() {
  const [reduced, setReduced] = React.useState(() =>
    typeof window === "undefined" ? false : window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const handleChange = () => setReduced(media.matches)
    media.addEventListener("change", handleChange)
    return () => media.removeEventListener("change", handleChange)
  }, [])

  return reduced
}

function useInView<T extends HTMLElement>({
  once = true,
  amount = 0.35,
  rootMargin = "0px",
}: {
  once?: boolean
  amount?: number
  rootMargin?: string
}) {
  const ref = React.useRef<T | null>(null)
  const [inView, setInView] = React.useState(false)

  React.useEffect(() => {
    const element = ref.current
    if (!element) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        const next = entry.isIntersecting && entry.intersectionRatio >= amount
        setInView(next)
        if (next && once) observer.disconnect()
      },
      { threshold: [0, amount, 1], rootMargin }
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [amount, once, rootMargin])

  return { ref, inView }
}

function Motion({
  asChild = false,
  preset = "fade",
  active = true,
  delay,
  duration,
  distance,
  ease = "entrance",
  repeat,
  yoyo = false,
  path,
  className,
  style,
  ...props
}: React.ComponentProps<"div"> & {
  asChild?: boolean
  preset?: MotionPreset
  active?: boolean
  delay?: number
  duration?: number
  distance?: number | string
  ease?: MotionEase | string
  repeat?: boolean | number
  yoyo?: boolean
  path?: string
}) {
  const Comp = asChild ? Slot.Root : "div"

  return (
    <Comp
      data-slot="motion"
      data-motion={preset}
      data-state={active ? "enter" : "leave"}
      data-yoyo={yoyo || undefined}
      className={cn("motion", className)}
      style={mergeStyles(motionStyle({ delay, duration, distance, ease, path, repeat }), style)}
      {...props}
    />
  )
}

function MotionGroup({
  asChild = false,
  preset = "slide-up",
  active = true,
  stagger = 80,
  delay,
  duration,
  distance,
  ease = "entrance",
  className,
  style,
  ...props
}: React.ComponentProps<"div"> & {
  asChild?: boolean
  preset?: Exclude<MotionPreset, "path">
  active?: boolean
  stagger?: number
  delay?: number
  duration?: number
  distance?: number | string
  ease?: MotionEase | string
}) {
  const Comp = asChild ? Slot.Root : "div"
  const groupStyle: MotionStyle = {
    "--motion-stagger": `${stagger}ms`,
    ...motionStyle({ delay, duration, distance, ease }),
  }

  return (
    <Comp
      data-slot="motion-group"
      data-motion-group={preset}
      data-state={active ? "enter" : "leave"}
      className={cn("motion-group", className)}
      style={mergeStyles(groupStyle, style)}
      {...props}
    />
  )
}

function TextMotion({
  text,
  as = "span",
  split = "character",
  preset = "slide-up",
  active = true,
  mode = "smooth",
  delay,
  duration,
  stagger = 36,
  className,
  style,
  children,
  ...props
}: Omit<React.HTMLAttributes<HTMLElement>, "children"> & {
  text?: string
  as?: keyof React.JSX.IntrinsicElements
  split?: "character" | "word"
  preset?: Exclude<MotionPreset, "path">
  active?: boolean
  mode?: "smooth" | "reverse" | "random" | "sync"
  delay?: number
  duration?: number
  stagger?: number
  children?: string
}) {
  const content = text ?? children ?? ""
  const parts = React.useMemo(() => {
    if (split === "word") return content.split(/(\s+)/)
    return Array.from(content)
  }, [content, split])

  const order = React.useMemo(() => {
    const indexes = parts.map((_, index) => index)
    if (mode === "reverse") return indexes.reverse()
    if (mode === "random") {
      return indexes
        .map((index) => ({ index, sort: Math.sin((index + 1) * 999) }))
        .sort((a, b) => a.sort - b.sort)
        .map(({ index }) => index)
    }
    return indexes
  }, [mode, parts])

  const Component = as as React.ElementType
  const textStyle: MotionStyle = {
    "--motion-stagger": `${mode === "sync" ? 0 : stagger}ms`,
    ...motionStyle({ delay, duration }),
  }

  return (
    <Component
      data-slot="text-motion"
      data-text-motion={preset}
      data-state={active ? "enter" : "leave"}
      className={cn("text-motion", className)}
      style={mergeStyles(textStyle, style)}
      {...props}
    >
      {parts.map((part, index) => (
        <span
          aria-hidden="true"
          className="text-motion__item"
          data-empty={part.trim() ? undefined : true}
          key={`${part}-${index}`}
          style={motionStyle({ index: order.indexOf(index) })}
        >
          {part}
        </span>
      ))}
      <span className="sr-only">{content}</span>
    </Component>
  )
}

function ScrollMotion({
  asChild = false,
  preset = "slide-up",
  once = true,
  amount = 0.35,
  rootMargin,
  delay,
  duration,
  distance,
  ease = "entrance",
  className,
  style,
  ...props
}: React.ComponentProps<"div"> & {
  asChild?: boolean
  preset?: Exclude<MotionPreset, "path">
  once?: boolean
  amount?: number
  rootMargin?: string
  delay?: number
  duration?: number
  distance?: number | string
  ease?: MotionEase | string
}) {
  const { ref, inView } = useInView<HTMLDivElement>({ once, amount, rootMargin })
  const Comp = asChild ? Slot.Root : "div"

  return (
    <Comp
      ref={ref}
      data-slot="scroll-motion"
      data-motion={preset}
      data-state={inView ? "enter" : "leave"}
      className={cn("motion", className)}
      style={mergeStyles(motionStyle({ delay, duration, distance, ease }), style)}
      {...props}
    />
  )
}

function ParallaxMotion({
  asChild = false,
  speed = 0.2,
  max = 80,
  className,
  style,
  ...props
}: React.ComponentProps<"div"> & {
  asChild?: boolean
  speed?: number
  max?: number
}) {
  const ref = React.useRef<HTMLDivElement | null>(null)
  const reducedMotion = useReducedMotion()
  const Comp = asChild ? Slot.Root : "div"

  React.useEffect(() => {
    const element = ref.current
    if (!element || reducedMotion) return

    let raf = 0
    const update = () => {
      const rect = element.getBoundingClientRect()
      const viewportCenter = window.innerHeight / 2
      const elementCenter = rect.top + rect.height / 2
      const raw = (viewportCenter - elementCenter) * speed
      const y = Math.max(-max, Math.min(max, raw))
      element.style.setProperty("--motion-parallax-y", `${y.toFixed(2)}px`)
    }
    const schedule = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(update)
    }

    update()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [max, reducedMotion, speed])

  return (
    <Comp
      ref={ref}
      data-slot="parallax-motion"
      className={cn("parallax-motion", className)}
      style={style}
      {...props}
    />
  )
}

function CountMotion({
  value,
  from = 0,
  duration = 1000,
  format,
  once = true,
  amount = 0.4,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  value: number
  from?: number
  duration?: number
  format?: (value: number) => React.ReactNode
  once?: boolean
  amount?: number
}) {
  const { ref, inView } = useInView<HTMLSpanElement>({ once, amount })
  const reducedMotion = useReducedMotion()
  const [displayValue, setDisplayValue] = React.useState(from)

  React.useEffect(() => {
    if (!inView) {
      if (!once) {
        const frame = requestAnimationFrame(() => setDisplayValue(from))
        return () => cancelAnimationFrame(frame)
      }
      return
    }
    if (reducedMotion) {
      const frame = requestAnimationFrame(() => setDisplayValue(value))
      return () => cancelAnimationFrame(frame)
    }

    let frame = 0
    const start = performance.now()
    const diff = value - from
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayValue(from + diff * eased)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [duration, from, inView, once, reducedMotion, value])

  return (
    <span ref={ref} data-slot="count-motion" className={cn("count-motion", className)} {...props}>
      {format ? format(displayValue) : Math.round(displayValue).toLocaleString()}
    </span>
  )
}

function SvgDrawMotion({
  active = true,
  duration,
  delay,
  className,
  style,
  ...props
}: React.ComponentProps<"svg"> & {
  active?: boolean
  duration?: number
  delay?: number
}) {
  return (
    <svg
      data-slot="svg-draw-motion"
      data-state={active ? "enter" : "leave"}
      className={cn("svg-draw-motion", className)}
      style={mergeStyles(motionStyle({ delay, duration }), style)}
      {...props}
    />
  )
}

export {
  CountMotion,
  Motion,
  MotionGroup,
  ParallaxMotion,
  ScrollMotion,
  SvgDrawMotion,
  TextMotion,
}
