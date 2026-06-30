import { Slider as SliderPrimitive } from "@base-ui/react/slider"

import { cn } from "@/lib/utils"

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  centerMarkPercent,
  "aria-label": ariaLabel,
  ...props
}: SliderPrimitive.Root.Props & { centerMarkPercent?: number }) {
  const _values = Array.isArray(value)
    ? value
    : Array.isArray(defaultValue)
      ? defaultValue
      : [min, max]

  // NOTE: sizing is set with plain horizontal utilities (h-1.5, w-full, h-full)
  // rather than the `data-horizontal:` variants. That variant is not registered
  // in tailwind.config, so `data-horizontal:h-1` / `data-horizontal:h-full`
  // emitted no CSS and collapsed the track + active range to 0px (invisible).
  // Every slider in the editor is horizontal, so explicit utilities are safe.
  const root = (
    <SliderPrimitive.Root
      className={cn("w-full", className)}
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      thumbAlignment="edge"
      aria-label={ariaLabel}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full touch-none items-center py-1.5 select-none data-disabled:opacity-50">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-slate-200 select-none dark:bg-slate-700"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="absolute inset-y-0 left-0 h-full rounded-full bg-primary select-none"
          />
          {typeof centerMarkPercent === "number" ? (
            <div
              className="absolute inset-y-0 w-0.5 bg-slate-400 dark:bg-slate-500 z-10"
              style={{ left: `${centerMarkPercent}%`, transform: "translateX(-50%)" }}
            />
          ) : null}
        </SliderPrimitive.Track>
        {Array.from({ length: _values.length }, (_, index) => (
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            key={index}
            className="relative block size-4 shrink-0 rounded-full border-2 border-primary bg-white shadow-sm ring-ring/50 transition-[color,box-shadow] select-none after:absolute after:-inset-2 hover:ring-3 focus-visible:ring-3 focus-visible:outline-hidden active:ring-3 disabled:pointer-events-none disabled:opacity-50"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )

  if (typeof ariaLabel !== "string") return root

  return (
    <div
      role="slider"
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={_values[0] ?? min}
      tabIndex={props.disabled ? -1 : 0}
      onKeyDown={props.onKeyDown}
      className="w-full"
    >
      {root}
    </div>
  )
}

export { Slider }
