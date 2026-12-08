// Code blocks in every token's colour, one whose line is wider than the
// text (it scrolls sideways), a plain one and one in a language not in the
// list, shared by <Markdown>'s and the editor's Code stories (axe's
// contrast, scrollable-region-focusable and the token check on each
// colour, in both themes and every palette; e2e/rich-text-code.spec.ts).
// Not shipped.
export const CODE_SAMPLE = `Some code to read.

\`\`\`python
# Area of a circle
def area(r):
    return 3.14 * r * r if r > 0 else None

print(f"area: {area(2)}")
\`\`\`

\`\`\`ts
class Shelf extends Base {
  readonly name: string = 'oak'
  count(): number { return this.items.length }
}
\`\`\`

\`\`\`css
.shelf > #top[data-wide]:hover { margin: 0 4px; }
\`\`\`

\`\`\`html
<a href="/shelves" class="link">Shelves</a>
\`\`\`

\`\`\`bash
curl -fsSL https://example.com/shelves/install.sh | sh -s -- --prefix=/usr/local/shelves --with-extras --no-modify-path
\`\`\`

\`\`\`
width = 120  # cm
\`\`\`

\`\`\`brainfreeze
++[>+<-]
\`\`\`
`

// The same with its wide line another, for a second copy on the page: two
// regions with one name are axe's landmark-unique.
export const CODE_SAMPLE_AGAIN = CODE_SAMPLE.replace('curl -fsSL https://example.com', 'wget -qO- https://example.com')
