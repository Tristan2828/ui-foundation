// Whether a link in written text points into the app itself (<Markdown
// appLinks>): a path on the site (`/tasks/3`, `tasks/3`, `?tab=notes`) or
// an address on the page's own origin. Such a link opens in this tab
// through the router; any other (another site, `mailto:`) opens in a new
// tab as before.

/**
 * The in-app address `href` points to (path, query and hash), or null when
 * it leaves the app. `origin` and `base` default to the page's own; with no
 * page (server rendering), only a path starting `/` counts.
 */
export function appAddress(href: string, origin?: string, base?: string): string | null {
  const pageOrigin = origin ?? (typeof window === 'undefined' ? undefined : window.location.origin)
  if (pageOrigin === undefined) return href.startsWith('/') && !href.startsWith('//') ? href : null
  let url: URL
  try {
    url = new URL(href, base ?? (typeof window === 'undefined' ? pageOrigin : window.location.href))
  } catch {
    return null
  }
  if (url.origin !== pageOrigin || (url.protocol !== 'http:' && url.protocol !== 'https:')) return null
  return `${url.pathname}${url.search}${url.hash}`
}
