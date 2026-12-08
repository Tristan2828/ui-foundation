import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import { cn } from "cn"

// What each thumb's input is told: what a screen reader hears for its value
// ("Page 12 of 21") and its name. Base UI reads these on the Thumb, not the
// Root, so they're passed through to every thumb.
type SliderThumbProps = Pick<
  SliderPrimitive.Thumb.Props,
  "aria-valuetext" | "getAriaLabel" | "getAriaValueText" | "inputRef"
>

type SliderProps = SliderPrimitive.Root.Props & {
  /** Given to every thumb's input: `aria-valuetext`, `getAriaLabel`, `getAriaValueText`, `inputRef`. */
  thumbProps?: SliderThumbProps
}

// How many thumbs to draw: one per value in an array, one for a plain
// number, and a range (two) only when neither value is given.
function thumbCount(
  value: SliderPrimitive.Root.Props["value"],
  defaultValue: SliderPrimitive.Root.Props["defaultValue"]
) {
  const given = value ?? defaultValue
  if (Array.isArray(given)) return given.length
  return typeof given === "number" ? 1 : 2
}

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  thumbProps,
  ...props
}: SliderProps) {
  const count = thumbCount(value, defaultValue)

  return (
    <SliderPrimitive.Root
      className={cn("data-horizontal:w-full data-vertical:h-full", className)}
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full touch-none items-center select-none data-disabled:opacity-50 data-vertical:h-full data-vertical:min-h-40 data-vertical:w-auto data-vertical:flex-col">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative grow overflow-hidden rounded-full bg-muted select-none data-horizontal:h-1 data-horizontal:w-full data-vertical:h-full data-vertical:w-1"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="bg-primary select-none data-horizontal:h-full data-vertical:w-full"
          />
        </SliderPrimitive.Track>
        {Array.from({ length: count }, (_, index) => (
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            key={index}
            index={count > 1 ? index : undefined}
            {...thumbProps}
            className="relative block size-3 shrink-0 rounded-full border border-ring bg-white ring-ring/50 transition-[color,box-shadow] palette:shadow-(--thumb-glow) select-none after:absolute after:-inset-2 hover:ring-3 focus-visible:ring-3 focus-visible:outline-hidden active:ring-3 disabled:pointer-events-none disabled:opacity-50"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider, type SliderProps, type SliderThumbProps }
