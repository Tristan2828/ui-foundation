// A Notice that can appear after the page loads (`live`) keeps its own
// role="status" region there, empty while it has nothing to say, so what
// appears in it is announced; FormConflictNotice, exported for an app's
// own form, is one. Its region staying the same element across the change
// is e2e/form-conflict.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FormConflictNotice } from '../src/components/app/form-conflict-notice'
import { Notice, NoticeRegion } from '../src/components/app/notice'

const EMPTY_REGION = '<div role="status" data-slot="notice-region" class="empty:hidden"></div>'

describe('Notice live', () => {
  it.each([null, undefined, false, ''])('with nothing to say (%s): only the empty status region', (children) => {
    expect(renderToStaticMarkup(<Notice live tone="destructive">{children}</Notice>)).toBe(EMPTY_REGION)
  })

  it('with a message: the Notice inside the region', () => {
    const html = renderToStaticMarkup(<Notice live tone="destructive" title="Not saved">The server refused it.</Notice>)
    expect(html.startsWith('<div role="status" data-slot="notice-region"')).toBe(true)
    expect(html).toContain('data-slot="notice"')
    expect(html).toContain('The server refused it.')
  })

  it('without live: no region, and no role of its own', () => {
    const html = renderToStaticMarkup(<Notice>On hold.</Notice>)
    expect(html).not.toContain('role=')
    expect(html).not.toContain('notice-region')
  })

  it('NoticeRegion keeps a slot and classes passed to it', () => {
    expect(renderToStaticMarkup(<NoticeRegion data-slot="action-error" className="mt-2" />)).toBe(
      '<div role="status" data-slot="action-error" class="empty:hidden mt-2"></div>',
    )
  })
})

describe('FormConflictNotice', () => {
  const props = { onShowSaved: () => {}, onKeepMine: () => {} }

  it('not shown: the empty region, ready to announce it', () => {
    expect(renderToStaticMarkup(<FormConflictNotice show={false} {...props} />)).toBe(EMPTY_REGION)
  })

  it('shown: Changed elsewhere, the message and both buttons, in the region', () => {
    const html = renderToStaticMarkup(<FormConflictNotice show {...props} />)
    expect(html.startsWith('<div role="status"')).toBe(true)
    expect(html).toContain('Changed elsewhere')
    expect(html).toContain('nothing was saved')
    expect(html).toMatch(/>Show Saved</)
    expect(html).toMatch(/>Keep Mine</)
    expect(html).not.toMatch(/ disabled=""/)
  })

  it('pending: both buttons wait', () => {
    const html = renderToStaticMarkup(<FormConflictNotice show pending {...props} />)
    expect(html.match(/ disabled=""/g)).toHaveLength(2)
  })
})
