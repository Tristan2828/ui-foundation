// The ring's glide: from where it was to where its target is now, so it
// closes on a target that is itself moving (a row still scrolling).

export type RingBox = { x: number; y: number; width: number; height: number; radius: number }

/** The ring `progress` (0 to 1) of the way from `from` to `to`, ease-out cubic. */
export function glide(from: RingBox, to: RingBox, progress: number): RingBox {
  const eased = 1 - (1 - Math.min(1, Math.max(0, progress))) ** 3
  const between = (a: number, b: number) => a + (b - a) * eased
  return {
    x: between(from.x, to.x),
    y: between(from.y, to.y),
    width: between(from.width, to.width),
    height: between(from.height, to.height),
    radius: between(from.radius, to.radius),
  }
}

/** A CSS time in milliseconds, or null when it isn't one. A build may have written `150ms` as `.15s`. */
export function milliseconds(time: string): number | null {
  const [, amount, unit] = /^\s*(\d*\.?\d+)(m?s)\s*$/.exec(time) ?? []
  return amount === undefined ? null : Number(amount) * (unit === 's' ? 1000 : 1)
}
