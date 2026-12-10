// ImageField rendered to markup: the app's image rules set once around
// it, a field's own overriding them; a number id's thumbnail from
// `thumbFor`; the thumbnail a View button only with `viewFor`. Uploading,
// and a form's Save waiting for it, are e2e/images.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ImageField } from '../src/components/app/image-field'
import type { ImageUpload } from '../src/lib/image-file'
import { ImageRulesContext } from '../src/lib/image-rules'

const never: ImageUpload<number> = () => new Promise(() => {})
const thumbFor = (id: number) => `/files/${id}/thumb`

const field = (props: Partial<Parameters<typeof ImageField<number>>[0]> = {}) => (
  <ImageField<number> value={7} onChange={() => {}} upload={never} thumbFor={thumbFor} aria-label="Photo" {...props} />
)

describe('ImageField', () => {
  it('takes the app\'s types from FoundationProviders, and a field\'s own over them', () => {
    expect(renderToStaticMarkup(field())).toContain('accept="image/jpeg,image/png,image/webp"')
    const rules = (children: React.ReactNode) => (
      <ImageRulesContext.Provider value={{ accept: ['image/png'] }}>{children}</ImageRulesContext.Provider>
    )
    expect(renderToStaticMarkup(rules(field()))).toContain('accept="image/png"')
    expect(renderToStaticMarkup(rules(field({ accept: ['image/webp'] })))).toContain('accept="image/webp"')
  })

  it('shows a number id\'s thumbnail from thumbFor, and thumbUrl over it', () => {
    expect(renderToStaticMarkup(field())).toContain('src="/files/7/thumb"')
    expect(renderToStaticMarkup(field({ thumbUrl: '/saved.png' }))).toContain('src="/saved.png"')
  })

  it('makes the thumbnail a View button only with viewFor', () => {
    expect(renderToStaticMarkup(field())).not.toContain('data-slot="image-field-view"')
    const html = renderToStaticMarkup(field({ viewFor: (id) => `/files/${id}` }))
    expect(html).toContain('data-slot="image-field-view"')
    expect(html).toContain('aria-label="View Photo"')
  })
})
