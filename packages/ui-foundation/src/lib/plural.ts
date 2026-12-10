// A word for a count: its form for one or for many, picked by the
// language's plural rules (Intl.PluralRules), so a later locale with more
// forms isn't a second change to every caller.
const RULES = new Map<string, Intl.PluralRules>()

function rulesFor(locale: string) {
  let rules = RULES.get(locale)
  if (!rules) {
    rules = new Intl.PluralRules(locale)
    RULES.set(locale, rules)
  }
  return rules
}

/** `one` for a count of one, `other` for any other (`plural(3, 'task', 'tasks')` is `tasks`). The word only, without the count. */
export function plural(count: number, one: string, other: string, locale = 'en'): string {
  return rulesFor(locale).select(count) === 'one' ? one : other
}
