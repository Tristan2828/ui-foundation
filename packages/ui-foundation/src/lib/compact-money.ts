// Money for a narrow place (an OverviewPage tile): an amount of `from`
// or more (100,000 by default, either sign) as a compact figure,
// "$1.24M" or "$409K" to three figures, with the full one ("$1,240,330.12")
// beside it for the tooltip and a screen reader. Below it, the full figure
// alone. Spread into an OverviewPart: `{ ...compactMoney(balance), … }`.
export type CompactMoney = {
  /** What the tile shows. */
  value: string
  /** The amount in full, when `value` is the compact form. */
  fullValue?: string
}

export function compactMoney(
  amount: number,
  { currency = 'USD', from = 100_000, locale }: { currency?: string; from?: number; locale?: string } = {},
): CompactMoney {
  const full = new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount)
  if (Math.abs(amount) < from) return { value: full }
  const short = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumSignificantDigits: 3,
  }).format(amount)
  return { value: short, fullValue: full }
}
