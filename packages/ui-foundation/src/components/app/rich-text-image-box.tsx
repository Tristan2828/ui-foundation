// A selected image's description in the rich-text editor: the alt text a
// screen reader reads in its place, saved as `![description](url)`. The
// editor decides when each part shows (milkdown-editor.tsx):
//
// - The Description button, on the image while it's selected (a click or
//   a tap on it, or the arrow keys onto it) and the text is editable. It
//   sits inside the field's own element, placed against it, as the
//   floating toolbar does. A mouse press never takes focus from the text.
// - The box, opened by the button, by Enter on the selected image, or
//   Alt+F10 then Enter: the description, and Apply. Enter applies it, in
//   one undo step; Esc closes the box, the image left as it was. An empty
//   description is saved as `![](url)`: the image only decorates.
//
// A selected picture's size (src/lib/markdown-image-widths.ts):
//
// - Small, Medium, Large and Original in the same bar, beside
//   Description: the phone's and the keyboard's way. The bar is a toolbar:
//   the arrow keys move along it, Tab and Esc go back to the text. A size
//   wider than the picture's own pixels is off. Each is one undo step.
// - With a mouse, a handle on the picture's right edge: dragged, the
//   picture follows, catching on the three sizes, the width in a label
//   beside it, and is set as one undo step once the button comes up. Never
//   wider than the picture's own pixels or the text's column. A touch
//   screen has the bar's sizes instead.
import { useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type Ref } from 'react'
import type { EditorState } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { CaptionsIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PopoverContent } from '@/components/ui/popover'
import { catchImageWidth, IMAGE_SIZES } from '@/lib/markdown-image-widths'
import type { BoxAnchor } from './rich-text-box-anchor'
import { imageElement, type SelectedImage } from './rich-text-image-select'

const GAP = 8

export type ImageBox = SelectedImage & { anchor: BoxAnchor }

export interface RichTextImageButtonProps {
  view: EditorView
  /** The editor's state now, so it moves with the image. */
  state: EditorState
  image: SelectedImage
  /** The field's element it's placed against (positioned: `relative`). */
  field: HTMLElement | null
  /** Pressed: open the box. */
  onOpen: () => void
  /** A size picked or an edge dragged: the width to set (null: the picture's own size). */
  onWidth: (width: number | null) => void
  /** Esc or Tab: focus back to the text. */
  onReturn: () => void
  onBlur: (event: FocusEvent) => void
  ref?: Ref<HTMLDivElement>
}

// The picture's own pixels, once it has loaded (0 before).
const naturalWidth = (element: HTMLElement | null) => (element instanceof HTMLImageElement ? element.naturalWidth : 0)

/** The selected picture's bar (Description and the sizes) over its top-left corner, and its edge's handle. */
export function RichTextImageButton({ view, state, image, field, onOpen, onWidth, onReturn, onBlur, ref }: RichTextImageButtonProps) {
  const [bar, setBar] = useState<HTMLDivElement | null>(null)
  const [placement, setPlacement] = useState<{ top: number; left: number; most: number } | null>(null)
  // The handle's place, at the middle of the picture's right edge.
  const [edge, setEdge] = useState<{ top: number; left: number } | null>(null)
  const [natural, setNatural] = useState(0)
  // While the edge is dragged: the label beside it.
  const [drag, setDrag] = useState<string | null>(null)
  const placeRef = useRef<() => void>(() => {})

  // Over the image's corner when it's big enough to hold the bar, else
  // just under it; never past the field's sides.
  useLayoutEffect(() => {
    if (!bar || !field) return
    const update = () => {
      const element = imageElement(view, image.pos)
      if (!element) return
      const picture = element.getBoundingClientRect()
      const box = field.getBoundingClientRect()
      const { offsetWidth: width, offsetHeight: height } = bar
      const inside = picture.width >= width + 2 * GAP && picture.height >= height + 2 * GAP
      const top = inside ? picture.top + GAP : picture.bottom + GAP
      const left = Math.max(0, Math.min((inside ? picture.left + GAP : picture.left) - box.left, box.width - width))
      setPlacement({ top: top - box.top, left, most: box.width })
      setEdge({ top: picture.top - box.top + picture.height / 2, left: picture.right - box.left })
      setNatural(naturalWidth(element))
    }
    placeRef.current = update
    update()
    // An image still loading has no size yet.
    const element = imageElement(view, image.pos)
    element?.addEventListener('load', update)
    window.addEventListener('resize', update)
    return () => {
      element?.removeEventListener('load', update)
      window.removeEventListener('resize', update)
    }
  }, [view, state, image.pos, field, bar])

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      // Its own: not the field's (editing in place would give up the edit).
      event.preventDefault()
      event.stopPropagation()
      onReturn()
      return
    }
    // A toolbar: the arrow keys, Home and End move along its buttons.
    const buttons = [...(bar?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [])]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const to =
      event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : null
    if (to === null || at < 0 || buttons.length === 0) return
    event.preventDefault()
    buttons[(to + buttons.length) % buttons.length].focus()
  }

  // The widest the picture may be: its own pixels, and the text's column.
  const most = () => {
    const column = view.dom.clientWidth
    const own = naturalWidth(imageElement(view, image.pos))
    return Math.min(own || Infinity, column || Infinity)
  }

  // Dragging the right edge: the picture follows (an inline width, not an
  // edit) until the button comes up, then one edit. A press that doesn't
  // move changes nothing.
  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const element = imageElement(view, image.pos)
    if (!element || event.button !== 0) return
    event.preventDefault()
    const handle = event.currentTarget
    const startX = event.clientX
    const startWidth = element.getBoundingClientRect().width
    const limit = most()
    let width: number | null = null
    handle.setPointerCapture(event.pointerId)
    const stop = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', up)
      handle.removeEventListener('pointercancel', cancel)
      element.style.width = ''
      setDrag(null)
    }
    const move = (next: PointerEvent) => {
      const caught = catchImageWidth(startWidth + next.clientX - startX, limit)
      width = caught.width
      element.style.width = `${width}px`
      setDrag(caught.size ? `${caught.size} · ${width} px` : `${width} px`)
      placeRef.current()
    }
    const up = () => {
      stop()
      if (width !== null) onWidth(width)
    }
    const cancel = () => stop()
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up)
    handle.addEventListener('pointercancel', cancel)
  }

  // The sizes: one is pressed when it's the picture's width; Original when it has none.
  const sizes = [
    ...IMAGE_SIZES.map((size) => ({ label: size.label, width: size.width as number | null, off: natural > 0 && size.width > natural })),
    { label: 'Original', width: null, off: false },
  ]
  const sizeButton = 'pointer-coarse:h-11'

  return (
    <>
      <div
        ref={(element) => {
          setBar(element)
          if (typeof ref === 'function') ref(element)
          else if (ref) ref.current = element
        }}
        data-slot="rich-text-image-button"
        data-rich-text-menu=""
        role="toolbar"
        aria-label="Picture"
        // Never wider than the field: on a phone the sizes take a second line.
        style={placement ? { top: placement.top, left: placement.left, maxWidth: placement.most } : undefined}
        className={cn(
          'absolute z-50 flex flex-wrap items-center gap-0.5 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10',
          'animate-in fade-in-0 zoom-in-95 duration-100',
          'transition-[top,left]',
          // Not `invisible`, as the floating toolbar's: Alt+F10 focuses it at once.
          !placement && 'pointer-events-none opacity-0',
        )}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      >
        <Button
          size="sm"
          variant="ghost"
          tabIndex={0}
          aria-keyshortcuts="Enter"
          // At least a 40px tap on a touch screen, as the keyboard row's.
          className="pointer-coarse:h-11"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onOpen}
        >
          <CaptionsIcon aria-hidden />
          {image.alt ? 'Edit Description' : 'Add Description'}
        </Button>
        <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-border pointer-coarse:hidden" />
        <div role="group" aria-label="Size" className="flex flex-wrap items-center gap-0.5">
          {sizes.map((size) => (
            <Button
              key={size.label}
              size="sm"
              variant="ghost"
              tabIndex={-1}
              aria-pressed={image.width === size.width}
              disabled={size.off}
              className={cn(sizeButton, 'aria-pressed:bg-muted aria-pressed:text-foreground')}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onWidth(size.width)}
            >
              {size.label}
            </Button>
          ))}
        </div>
      </div>
      {edge && (
        <div
          data-slot="rich-text-image-edge"
          data-rich-text-menu=""
          aria-hidden="true"
          style={{ top: edge.top, left: edge.left }}
          className="absolute z-40 flex h-10 w-3 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none justify-center pointer-coarse:hidden"
          onPointerDown={startDrag}
        >
          <span className="h-full w-1.5 rounded-full border border-background bg-primary" />
          {drag && (
            <span
              data-slot="rich-text-image-size"
              className="absolute top-1/2 left-4 -translate-y-1/2 rounded-md bg-popover px-1.5 py-0.5 type-caption whitespace-nowrap text-popover-foreground shadow-md ring-1 ring-foreground/10"
            >
              {drag}
            </span>
          )}
        </div>
      )}
    </>
  )
}

/** The box: the image's description, and Apply. */
export function ImageDescriptionForm({ box, onApply }: { box: ImageBox; onApply: (description: string) => void }) {
  const [typed, setTyped] = useState(box.alt)
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const helpId = `${inputId}-help`

  // Enter (Ctrl/Cmd+Enter too) applies and stays its own: editing in place
  // listens for Ctrl/Cmd+Enter through the portal, and would save the
  // field without it. Esc is the popover's: it closes the box only.
  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === 'Enter' && event.target === inputRef.current) {
      event.preventDefault()
      event.stopPropagation()
      onApply(typed)
    }
  }

  return (
    <PopoverContent
      anchor={box.anchor}
      align="start"
      aria-label={box.alt ? 'Edit Description' : 'Add Description'}
      initialFocus={inputRef}
      finalFocus={false}
      className="w-80"
      onKeyDown={onKeyDown}
    >
      <Field>
        <FieldLabel htmlFor={inputId}>Image Description</FieldLabel>
        <Input
          ref={inputRef}
          id={inputId}
          value={typed}
          autoComplete="off"
          aria-describedby={helpId}
          onChange={(event) => setTyped(event.target.value)}
        />
        <FieldDescription id={helpId}>Read aloud in place of the picture. Leave it empty if the picture only decorates.</FieldDescription>
      </Field>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => onApply(typed)}>
          Apply
        </Button>
      </div>
    </PopoverContent>
  )
}
