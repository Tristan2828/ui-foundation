// A text with the words searched marked in it, wherever they are: a search
// result's name, and the line of its text that matched (DataTable's
// `titleLine`, cell-patterns.md "The line that matched").
//
//   <MarkedWords text={note.title} words={searchTerm} />
//
// The words are matched as typed, as one piece, case ignored and the ends
// trimmed: "trip pl" marks the "Trip Pl" of "Trip Plan". No words, or none
// of them there, is the text as it is. It's inline and in the font and
// colour of where it sits; only a marked piece takes the foreground, so it
// reads in a muted line too. A letter whose case folds to another length
// (the Turkish İ) goes unmarked; the text is always whole.

export type MarkedWordsProps = {
  /** The text, plain. */
  text: string
  /** The words searched, as typed. Empty (or left out): nothing is marked. */
  words?: string | null
}

const SPECIAL = /[\\^$.*+?()[\]{}|/]/g

export function MarkedWords({ text, words }: MarkedWordsProps) {
  const term = words?.trim() ?? ''
  if (term === '') return <>{text}</>
  // Split on a captured group: every odd piece is a match.
  const pieces = text.split(new RegExp(`(${term.replace(SPECIAL, '\\$&')})`, 'giu'))
  return (
    <>
      {pieces.map((piece, index) =>
        index % 2 === 1 ? (
          <mark key={index} data-slot="marked-words" className="rounded-sm bg-primary/25 px-px text-foreground">
            {piece}
          </mark>
        ) : (
          piece
        ),
      )}
    </>
  )
}
