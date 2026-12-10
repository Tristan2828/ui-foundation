// A fixture's id from its meta's title and its export's name, used by the
// harness's registry and by the specs that list fixtures from the files
// (`e2e/fixture-list.ts`), so both name a fixture the same way.

// The words of an export name: `WithLogoRail` -> `With Logo Rail`,
// `Step2` -> `Step 2`.
export function words(text: string) {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-zA-Z])([0-9])/g, '$1 $2')
    .replace(/([0-9])([a-zA-Z])/g, '$1 $2')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
}

export const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

// `app/Board` and `EmptyColumns` -> `app-board--empty-columns`.
export const fixtureId = (title: string, exportName: string) => `${slug(title)}--${slug(words(exportName))}`
