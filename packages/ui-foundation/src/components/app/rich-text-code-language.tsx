// A code block's language in the rich-text editor: a small picker at the
// block's top right (rendered into its node view's slot,
// rich-text-node-views.ts), "Plain text" and every language in the list
// (src/lib/code-languages.ts), and a fence's own unknown word kept as an
// item so it isn't lost by opening the menu. Picking one writes the
// fence's language, one step to undo (setCodeLanguage), and gives focus
// back to the text with the caret where it was. Read-only, it's the
// language's name, as <Markdown> shows it.
//
// The trigger is out of the tab order (Tab in a code block indents):
// Shift+F10 or the menu key in the block opens it (rich-text-code-block.ts),
// the arrow keys and typing move through it, Enter picks and Esc closes.
// A press on it never moves the caret, so it can't take keys being typed.
// On a touch screen it takes a 40px tap and its items are a finger tall,
// as the slash menu's are; the list scrolls in the room above or below it.
import { useEffect, useState } from 'react'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CODE_LANGUAGES, codeLanguage, isPlainCode } from '@/lib/code-languages'
import { CodeLanguageLabel } from './code-block'
import { CODE_LANGUAGE_EVENT } from './rich-text-code-block'

const PLAIN = 'plain-text'
// A fence's word that isn't in the list, as an item of its own.
const OWN = 'own:'

// An item: a finger tall on a touch screen.
const ITEM = 'pointer-coarse:min-h-11'

const LANGUAGE_ITEMS: Record<string, string> = Object.fromEntries([[PLAIN, 'Plain text'], ...CODE_LANGUAGES.map((language) => [language.id, language.name])])

export interface CodeLanguagePickerProps {
  /** The fence's language as written (`''`: none). */
  language: string
  readOnly: boolean
  /** The block's frame, where Shift+F10 asks for the picker. */
  frame: HTMLElement
  /** Called with the language to write (`''`: plain text). */
  onPick: (language: string) => void
  /** The editable element, where focus goes when the picker closes. */
  text: () => HTMLElement | null
}

export function CodeLanguagePicker({ language, readOnly, frame, onPick, text }: CodeLanguagePickerProps) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const ask = () => setOpen(true)
    frame.addEventListener(CODE_LANGUAGE_EVENT, ask)
    return () => frame.removeEventListener(CODE_LANGUAGE_EVENT, ask)
  }, [frame])
  if (readOnly) return <CodeLanguageLabel language={language} />

  const known = codeLanguage(language)
  const own = !known && !isPlainCode(language) ? language.trim().split(/\s+/)[0] : null
  const value = known ? known.id : own ? `${OWN}${own}` : PLAIN
  const items = own ? { ...LANGUAGE_ITEMS, [value]: own } : LANGUAGE_ITEMS
  return (
    <Select
      value={value}
      items={items}
      open={open}
      onOpenChange={setOpen}
      onValueChange={(next) => {
        if (next === null || next === value) return
        onPick(next === PLAIN ? '' : next.startsWith(OWN) ? next.slice(OWN.length) : next)
      }}
    >
      <SelectTrigger
        size="sm"
        tabIndex={-1}
        aria-label="Code Language"
        aria-keyshortcuts="Shift+F10"
        data-slot="rich-text-code-language"
        // The caret stays in the text until the menu opens.
        onMouseDown={(event) => event.preventDefault()}
        className="relative gap-1 border-transparent bg-transparent px-1.5 py-0 text-[length:var(--type-caption-size)] leading-(--type-caption-leading) text-foreground data-[size=sm]:h-6 shadow-none hover:bg-foreground/10 dark:bg-transparent dark:hover:bg-foreground/10 pointer-coarse:before:absolute pointer-coarse:before:top-1/2 pointer-coarse:before:left-1/2 pointer-coarse:before:size-10 pointer-coarse:before:-translate-1/2 pointer-coarse:before:content-['']"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent data-rich-text-menu="" align="end" alignItemWithTrigger={false} className="w-48" finalFocus={() => text() ?? true}>
        <SelectItem value={PLAIN} className={ITEM}>
          Plain text
        </SelectItem>
        {own && (
          <SelectItem value={`${OWN}${own}`} className={ITEM}>
            {own}
          </SelectItem>
        )}
        <SelectSeparator />
        {CODE_LANGUAGES.map((one) => (
          <SelectItem key={one.id} value={one.id} className={ITEM}>
            {one.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
