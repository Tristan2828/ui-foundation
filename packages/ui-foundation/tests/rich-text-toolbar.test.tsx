// The rich-text toolbar never points `aria-controls` at an element that
// isn't in the page (axe's aria-valid-attr-value, critical). The editable
// element is made by the editor after its chunk loads and after it mounts,
// so the page is checked at both of those moments, rendered to HTML: no
// effect runs there, so the editor is never made.
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import MilkdownEditor from '../src/components/app/milkdown-editor'
import { RichTextEditor } from '../src/components/app/rich-text-editor'
import { RichTextToolsBar, type RichTextToolsBarProps } from '../src/components/app/rich-text-tools-bar'

// Every id an `aria-controls` names that no element in the HTML has.
function missingControls(html: string): string[] {
  const ids = new Set([...html.matchAll(/\sid="([^"]*)"/g)].map((found) => found[1]))
  return [...html.matchAll(/\saria-controls="([^"]*)"/g)]
    .flatMap((found) => found[1].split(/\s+/))
    .filter((id) => !ids.has(id))
}

const props = { id: 'notes', defaultValue: 'Some **notes**.', onChange: () => {}, 'aria-label': 'Notes' }

describe('RichTextEditor: aria-controls', () => {
  it("names nothing missing while the editor's chunk is still loading", () => {
    const html = renderToString(<RichTextEditor {...props} />)
    expect(html).toContain('data-state="loading"')
    expect(missingControls(html)).toEqual([])
  })

  it('names nothing missing once the chunk is in but before the editor is made', () => {
    const html = renderToString(<MilkdownEditor {...props} />)
    expect(html).toContain('role="toolbar"')
    expect(html).not.toContain('id="notes"')
    expect(missingControls(html)).toEqual([])
  })
})

// `imageButton={false}` and `fullScreenButton={false}`: the two buttons are
// left off every toolbar, while `upload` still takes pictures (its file
// input stays for "/image"; paste and drop are e2e/rich-text-editor.spec.ts
// "buttons left off").
describe('RichTextEditor: the Image and Full Screen buttons', () => {
  const upload = async () => ({ id: 'f1', thumbUrl: '/files/f1/thumb', url: '/files/f1' })

  it('are on the fixed toolbar by default, Image with `upload`', () => {
    const html = renderToString(<MilkdownEditor {...props} upload={upload} />)
    expect(html).toContain('aria-label="Image"')
    expect(html).toContain('aria-label="Full Screen"')
  })

  it('are left off with imageButton={false} and fullScreenButton={false}, the picker kept for /image', () => {
    const html = renderToString(<MilkdownEditor {...props} upload={upload} imageButton={false} fullScreenButton={false} />)
    expect(html).toContain('role="toolbar"')
    expect(html).toContain('aria-label="Bold"')
    expect(html).not.toContain('aria-label="Image"')
    expect(html).not.toContain('aria-label="Full Screen"')
    expect(html).toContain('type="file"')
  })

  it('each goes on its own', () => {
    const noImage = renderToString(<MilkdownEditor {...props} upload={upload} imageButton={false} />)
    expect(noImage).not.toContain('aria-label="Image"')
    expect(noImage).toContain('aria-label="Full Screen"')
    const noFullScreen = renderToString(<MilkdownEditor {...props} upload={upload} fullScreenButton={false} />)
    expect(noFullScreen).toContain('aria-label="Image"')
    expect(noFullScreen).not.toContain('aria-label="Full Screen"')
  })
})

// The tools strip (`toolbar="floating"`) on a laptop: Outdent and Indent are
// a narrow screen's, so with neither Image nor Full Screen it has no button
// and isn't drawn; Full Screen alone comes with no divider before it.
describe('RichTextToolsBar', () => {
  const bar = (extra: Partial<RichTextToolsBarProps>) =>
    renderToString(
      <RichTextToolsBar state={null} readOnly={false} fullScreen={false} controls="notes" onFormat={() => {}} onReturn={() => {}} onBlur={() => {}} {...extra} />,
    )

  it('is not drawn with no button to show', () => {
    expect(bar({})).toBe('')
  })

  it('holds Full Screen alone with no divider before it', () => {
    const html = bar({ onFullScreen: () => {} })
    expect(html).toContain('aria-label="Editor Tools"')
    expect(html).toContain('aria-label="Full Screen"')
    expect(html).not.toContain('data-slot="separator"')
  })

  it('puts the divider between Image and Full Screen', () => {
    const html = bar({ onImage: () => {}, onFullScreen: () => {} })
    expect(html.indexOf('data-slot="separator"')).toBeGreaterThan(html.indexOf('aria-label="Image"'))
    expect(html.indexOf('data-slot="separator"')).toBeLessThan(html.indexOf('aria-label="Full Screen"'))
  })
})
