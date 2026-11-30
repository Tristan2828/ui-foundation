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
import { useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent as ReactKeyboardEvent, type Ref } from 'react'
import { NodeSelection, type EditorState } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { CaptionsIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PopoverContent } from '@/components/ui/popover'
import type { BoxAnchor } from './rich-text-box-anchor'

const GAP = 8

/** The image the selection is, with where it is and what it says now. */
export type SelectedImage = { pos: number; alt: string }

/** The selected image, when the selection is one image and nothing else. */
export function selectedImage(state: EditorState): SelectedImage | null {
  const { selection } = state
  if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'image') return null
  return { pos: selection.from, alt: String(selection.node.attrs.alt ?? '') }
}

/**
 * A tap on an image selects it, as a click does. ProseMirror leaves a
 * touch's selection to the browser, which puts the caret beside an image.
 */
export function selectTappedImage(view: EditorView, event: Event): void {
  const target = event.target
  if (!view.editable || !(target instanceof HTMLImageElement) || !view.dom.contains(target)) return
  const pos = view.posAtDOM(target, 0)
  const node = view.state.doc.nodeAt(pos)
  if (node?.type.name !== 'image') return
  const { selection } = view.state
  if (selection instanceof NodeSelection && selection.from === pos) return
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
}

/** The description set on the image at `pos`, as one step (one undo), the image kept selected. */
export function setImageDescription(view: Pick<EditorView, 'state' | 'dispatch'>, pos: number, description: string): boolean {
  const node = view.state.doc.nodeAt(pos)
  if (!node || node.type.name !== 'image') return false
  const alt = description.replace(/\s+/g, ' ').trim()
  if (alt === node.attrs.alt) return true
  view.dispatch(view.state.tr.setNodeAttribute(pos, 'alt', alt))
  return true
}

/** The image's element on screen, for the button and the box. */
function imageElement(view: EditorView, pos: number): HTMLElement | null {
  const dom = view.nodeDOM(pos)
  return dom instanceof HTMLElement ? dom : null
}

/** The box's anchor: the image's bottom-left corner. */
export function imageAnchor(view: EditorView, pos: number): BoxAnchor {
  return {
    getBoundingClientRect: () => {
      const image = imageElement(view, pos)?.getBoundingClientRect()
      return image ? new DOMRect(image.left, image.top, image.width, image.height) : new DOMRect()
    },
    contextElement: view.dom,
  }
}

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
  /** Esc or Tab: focus back to the text. */
  onReturn: () => void
  onBlur: (event: FocusEvent) => void
  ref?: Ref<HTMLDivElement>
}

/** The Description button over the selected image's top-left corner. */
export function RichTextImageButton({ view, state, image, field, onOpen, onReturn, onBlur, ref }: RichTextImageButtonProps) {
  const [bar, setBar] = useState<HTMLDivElement | null>(null)
  const [placement, setPlacement] = useState<{ top: number; left: number } | null>(null)

  // Over the image's corner when it's big enough to hold the button, else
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
      setPlacement({ top: top - box.top, left })
    }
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
    }
  }

  return (
    <div
      ref={(element) => {
        setBar(element)
        if (typeof ref === 'function') ref(element)
        else if (ref) ref.current = element
      }}
      data-slot="rich-text-image-button"
      data-rich-text-menu=""
      style={placement ? { top: placement.top, left: placement.left } : undefined}
      className={cn(
        'absolute z-50 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10',
        'animate-in fade-in-0 zoom-in-95 duration-100',
        !placement && 'invisible',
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
    </div>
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
