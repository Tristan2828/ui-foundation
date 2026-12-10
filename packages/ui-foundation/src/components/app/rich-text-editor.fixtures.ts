// Markdown the rich-text editor must round-trip: the content real notes
// hold (headings, nested lists, tables, links, task lists), plus the cases
// its serializer writes its own way. `editorWrites` is what the editor
// serializes each fixture to when nothing is edited (captured from the
// real editor, Milkdown 7.22; recapture when it changes), so
// the merge tests in tests/markdown-merge.test.ts run on genuine output.
// Not shipped: the build leaves *.fixtures.ts out.
export type MarkdownFixture = { markdown: string; editorWrites: string }

export const MARKDOWN_FIXTURES: Record<string, MarkdownFixture> = {
  headings: {
    markdown: "# Title\n\nIntro paragraph.\n\n## Second level\n\nText under it.\n\n### Third level\n\nMore text.\n",
    editorWrites: "# Title\n\nIntro paragraph.\n\n## Second level\n\nText under it.\n\n### Third level\n\nMore text.\n",
  },
  // Toggle headings: the marker is kept, and a plain heading stays plain.
  toggleHeadings: {
    markdown: '# Plan {toggle="true"}\n\nIntro.\n\n## Safety {toggle="true"}\n\nGloves on.\n\n## Plain\n\nNot a toggle.\n\n### **Bold** words {toggle="true"}\n\nUnder it.\n',
    editorWrites: '# Plan {toggle="true"}\n\nIntro.\n\n## Safety {toggle="true"}\n\nGloves on.\n\n## Plain\n\nNot a toggle.\n\n### **Bold** words {toggle="true"}\n\nUnder it.\n',
  },
  nestedLists: {
    markdown: "- One\n- Two\n  - Two point one\n  - Two point two\n    - Deep\n- Three\n\n1. First\n2. Second\n   1. Nested ordered\n   2. Another\n3. Third\n",
    editorWrites: "- One\n- Two\n  - Two point one\n  - Two point two\n    - Deep\n- Three\n\n1. First\n2. Second\n   1. Nested ordered\n   2. Another\n3. Third\n",
  },
  starBullets: {
    markdown: "* Alpha\n* Beta\n  * Gamma\n",
    editorWrites: "* Alpha\n* Beta\n  * Gamma\n",
  },
  table: {
    markdown: "| Part | Count | Note |\n| :--- | ---: | :---: |\n| Receiver | 1 | small |\n| Battery | 2 | AA |\n\nAfter the table.\n",
    editorWrites: "| Part     | Count |  Note |\n| :------- | ----: | :---: |\n| Receiver |     1 | small |\n| Battery  |     2 |   AA  |\n\nAfter the table.\n",
  },
  links: {
    markdown: "See the [setup guide](https://example.com/setup) and [titled](https://example.com \"Title\").\n\nAn autolink <https://example.com/auto> and a bare https://example.com/bare one.\n",
    editorWrites: "See the [setup guide](https://example.com/setup) and [titled](https://example.com \"Title\").\n\nAn autolink <https://example.com/auto> and a bare <https://example.com/bare> one.\n",
  },
  // Page links: ordinary links an app marks as its pages, one alone
  // on its line (a page line), one inline. Nothing about them is written
  // differently.
  pageLinks: {
    markdown: "Notes for the move.\n\n[Getting Started](/notes/12/pages/3)\n\nThe [packing list](/notes/12/pages/5) is a page too.\n\nLast line.\n",
    editorWrites: "Notes for the move.\n\n[Getting Started](/notes/12/pages/3)\n\nThe [packing list](/notes/12/pages/5) is a page too.\n\nLast line.\n",
  },
  referenceLinks: {
    markdown: "A [reference link][ref] here.\n\n[ref]: https://example.com/ref\n\nA closing paragraph.\n",
    editorWrites: "A [reference link](https://example.com/ref) here.\n\nA closing paragraph.\n",
  },
  taskList: {
    markdown: "- [ ] Open item\n- [x] Done item\n  - [ ] Nested open\n\nNotes after the list.\n",
    editorWrites: "- [ ] Open item\n- [x] Done item\n  - [ ] Nested open\n\nNotes after the list.\n",
  },
  inline: {
    markdown: "Some *emphasis*, **strong**, `code`, ~~struck~~ and _underscore emphasis_ and __underscore strong__.\n\nSecond paragraph.\n",
    editorWrites: "Some *emphasis*, **strong**, `code`, ~~struck~~ and _underscore emphasis_ and __underscore strong__.\n\nSecond paragraph.\n",
  },
  // Single tildes are words ("about", a range); only `~~` strikes through.
  singleTildes: {
    markdown: "From 2~3 to 5~6 times, ~~not 8~~.\n\nSecond paragraph.\n",
    editorWrites: "From 2~3 to 5~6 times, ~~not 8~~.\n\nSecond paragraph.\n",
  },
  blocks: {
    markdown: "> A quote\n> over two lines\n\n```ts\nconst x = 1\n```\n\n---\n\nAfter the rule.\n",
    editorWrites: "> A quote\n> over two lines\n\n```ts\nconst x = 1\n```\n\n---\n\nAfter the rule.\n",
  },
  highlights: {
    markdown: "Pack the ==shared== shelves, then =={yellow}the **desks**==.\n\nA =={green}green== note and a =={red}red [link](https://example.com)== one.\n",
    editorWrites: "Pack the ==shared== shelves, then =={yellow}the **desks**==.\n\nA =={green}green== note and a =={red}red [link](https://example.com)== one.\n",
  },
  rawHtml: {
    markdown: "Before <b>not bold</b> after.\n\n<div>block html</div>\n\n<script>alert(1)</script>\n\nEnd.\n",
    editorWrites: "Before <b>not bold</b> after.\n\n<div>block html</div>\n\n<script>alert(1)</script>\n\nEnd.\n",
  },
  hardBreak: {
    markdown: "Line one  \nLine two\\\nLine three\n\nAnother paragraph.\n",
    editorWrites: "Line one\\\nLine two\\\nLine three\n\nAnother paragraph.\n",
  },
  shortTableRow: {
    markdown: "Intro line.\n\n| a | b | c |\n| --- | --- | --- |\n| 1 | 2 | 3 |\n| only one cell |\n\nOutro.\n",
    editorWrites: "Intro line.\n\n| a             | b | c |\n| ------------- | - | - |\n| 1             | 2 | 3 |\n| only one cell |   |   |\n\nOutro.\n",
  },
  boldLink: {
    markdown: "Intro line.\n\n- [**Example**](https://example.com) is a site\n- second item\n\nOutro.\n",
    editorWrites: "Intro line.\n\n- **[Example](https://example.com)** is a site\n- second item\n\nOutro.\n",
  },
  nestedMarks: {
    markdown: "Intro.\n\n[*__z__*](https://example.com/z) and ~~[**s**](https://example.com/s)~~ and **a *b* c**\n\nOutro.\n",
    editorWrites: "Intro.\n\n*__[z](https://example.com/z)__* and **[~~s~~](https://example.com/s)** and **a *b* c**\n\nOutro.\n",
  },
  callouts: {
    markdown: "> [!NOTE]\n> Measure twice.\n\n> [!warning]\n> Lower-case marker, kept.\n\n> [!TIP]\n>\n> - a list first\n> - two items\n\n> A plain quote.\n\nAfter the callouts.\n",
    editorWrites: "> [!NOTE]\n> Measure twice.\n\n> [!warning]\n> Lower-case marker, kept.\n\n> [!TIP]\n>\n> - a list first\n> - two items\n\n> A plain quote.\n\nAfter the callouts.\n",
  },
  // Images show in the editor (the editor keeps every one
  // as it loads). A reference image is written inline, as a reference link is.
  images: {
    markdown: "An inline ![a chart](https://example.com/chart.png) image.\n\n![](https://example.com/photo.jpg)\n\n![Titled](https://example.com/t.png \"A title\")\n\n![ref image][pic]\n\n[pic]: https://example.com/ref.png\n\nAfter the images.\n",
    editorWrites: "An inline ![a chart](https://example.com/chart.png) image.\n\n![](https://example.com/photo.jpg)\n\n![Titled](https://example.com/t.png \"A title\")\n\n![ref image](https://example.com/ref.png)\n\nAfter the images.\n",
  },
  // A code fence's info string past the language: the editor keeps
  // only the language, so an untouched fence must be kept as written.
  fenceMeta: {
    markdown: "Intro.\n\n```js title=\"app.js\"\nlet a = 1\n```\n\n``` js title=\"x.js\" {1,3}\nlet b = 2\n```\n\nSacrificial last paragraph.\n",
    editorWrites: "Intro.\n\n```js\nlet a = 1\n```\n\n```js\nlet b = 2\n```\n\nSacrificial last paragraph.\n",
  },
  // Windows line endings: an edit elsewhere leaves the multi-line
  // blocks nobody touched in CRLF, and what the editor writes is CRLF too.
  crlf: {
    markdown: "# Packing\r\n\r\n> [!NOTE]\r\n> Measure twice.\r\n\r\n> [!TIP]\r\n> Label the boxes\r\n> by room.\r\n\r\n- tape\r\n- markers\r\n\r\nLast paragraph\r\nover two lines.\r\n",
    editorWrites: "# Packing\n\n> [!NOTE]\n> Measure twice.\n\n> [!TIP]\n> Label the boxes\n> by room.\n\n- tape\n- markers\n\nLast paragraph\nover two lines.\n",
  },
  mixed: {
    markdown: "# Plan\n\nIntro with a [link](https://example.com).\n\n- [ ] Task one\n- [x] Task two\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n1. Step\n   - sub\n",
    editorWrites: "# Plan\n\nIntro with a [link](https://example.com).\n\n- [ ] Task one\n- [x] Task two\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n1. Step\n   - sub\n",
  },
  // Blocks indented by a few spaces (CommonMark allows up to three): an
  // edit elsewhere keeps each as written, its first line's indent included.
  indentedList: {
    markdown: "Intro.\n\n  - a\n  - b\n\n  1. one\n  2. two\n\nOutro.\n",
    editorWrites: "Intro.\n\n- a\n- b\n\n1. one\n2. two\n\nOutro.\n",
  },
  indentedFence: {
    markdown: "Intro.\n\n  ```js\n  let a = 1\n  ```\n\nOutro.\n",
    editorWrites: "Intro.\n\n```js\nlet a = 1\n```\n\nOutro.\n",
  },
  indentedQuote: {
    markdown: "Intro.\n\n  > a\n  > b\n\nOutro.\n",
    editorWrites: "Intro.\n\n> a\n> b\n\nOutro.\n",
  },
  footnotes: {
    markdown: "Intro with a note.[^1]\n\n[^1]: The note.\n\nOutro.\n",
    editorWrites: "Intro with a note.[^1]\n\n[^1]: The note.\n\nOutro.\n",
  },
  // Two definitions of one label: the first is the one that counts.
  duplicateDefinitions: {
    markdown: "See [the guide][g] and a note.[^n]\n\n[g]: https://example.com/first\n[g]: https://example.com/second\n\n[^n]: First note.\n\n[^n]: Second note.\n\nOutro.\n",
    editorWrites: "See [the guide](https://example.com/first) and a note.[^n]\n\n[^n]: First note.\n\n[^n]: Second note.\n\nOutro.\n",
  },
}
