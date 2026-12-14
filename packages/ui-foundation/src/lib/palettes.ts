// The four dark palettes (design-language.md "Palettes"): an app's own
// look, graphite greys with one main colour each. FoundationProviders'
// `palette` names the app's default; with `palettePicker` the app shell's
// look menu or a settings page (PaletteSetting) offers all four and the
// choice is remembered on this device (localStorage, this store). A new
// device starts on the default. The palette rides on <html> as
// data-palette, so popups portaled to <body> wear it too, and the blocks in
// styles/palettes/ do the rest (components/app/palette-provider.tsx,
// hooks/use-palette.ts). styles.css loads every palette; an app that
// imports core.css loads its own palette's files (paletteFiles).
//
// The light palettes (LIGHT_PALETTES, so far one: Palm LCD) are opt-in: an
// app gets one only by naming it as `palette`. It forces the light theme,
// it is never in the picker, and it has no glow. Its block is
// `[data-palette="<name>"]` on top of :root.

import { browserStorage, createDeviceChoiceStore, otherTabsSubscriber, type DeviceChoiceStore, type StorageLike } from '@/lib/device-choice'

export const PALETTES = ['graphite-periwinkle', 'graphite-amber', 'graphite-silver', 'graphite-green'] as const

export type PaletteName = (typeof PALETTES)[number]

/** Each palette's name as a person reads it, in the picker's order. */
export const PALETTE_LABELS: Record<PaletteName, string> = {
  'graphite-periwinkle': 'Graphite and Periwinkle',
  'graphite-amber': 'Graphite and Amber',
  'graphite-silver': 'Graphite and Silver',
  'graphite-green': 'Graphite and Green',
}

/** Where a device's chosen palette is kept. */
export const PALETTE_STORAGE_KEY = 'ui-foundation:palette'

/** The parts of a dark palette every one shares (its greys) and the parts that are its main colour. */
const GREY_PARTS = ['background', 'panel', 'raised', 'border', 'strong-border', 'text', 'dim'] as const
type MainPart = 'accent' | 'accent-light' | 'accent-deep' | 'on-accent' | 'second'
export type PalettePart = (typeof GREY_PARTS)[number] | MainPart

/** The primitive (styles/palettes/) holding one part of a dark palette, for a swatch that shows it whichever palette is on screen. */
export function paletteColour(name: PaletteName, part: PalettePart): string {
  return (GREY_PARTS as readonly string[]).includes(part) ? `var(--palette-graphite-${part})` : `var(--palette-${name}-${part})`
}

export function isPaletteName(value: unknown): value is PaletteName {
  return typeof value === 'string' && (PALETTES as readonly string[]).includes(value)
}

/** The light palettes, which an app opts into by name: never in the picker (design-language.md "Palettes"). */
export const LIGHT_PALETTES = ['palm-lcd'] as const

export type LightPaletteName = (typeof LIGHT_PALETTES)[number]

/** Each light palette's name as a person reads it. */
export const LIGHT_PALETTE_LABELS: Record<LightPaletteName, string> = {
  'palm-lcd': 'Palm LCD',
}

/** Any palette an app can name: one of the four dark ones, or a light one. */
export type AppPaletteName = PaletteName | LightPaletteName

export function isLightPaletteName(value: unknown): value is LightPaletteName {
  return typeof value === 'string' && (LIGHT_PALETTES as readonly string[]).includes(value)
}

/** The theme a palette forces: light for a light palette, dark for the four. */
export function paletteColorScheme(palette: AppPaletteName): 'light' | 'dark' {
  return isLightPaletteName(palette) ? 'light' : 'dark'
}

/**
 * The files, under the package's styles/, that load one palette after
 * core.css: a graphite palette's shared greys and its hue, or a light
 * palette on its own. Each pairs with a primitive the file declares on
 * :root, which is empty when the file isn't loaded.
 */
export function paletteFiles(palette: AppPaletteName): { file: string; declares: string }[] {
  if (isLightPaletteName(palette)) return [{ file: `palettes/${palette}.css`, declares: `--palette-${palette}-background` }]
  return [
    { file: 'palettes/graphite.css', declares: '--palette-graphite-background' },
    { file: `palettes/${palette}.css`, declares: `--palette-${palette}-accent` },
  ]
}

const warnedPalettes = new Set<AppPaletteName>()

/**
 * Warns once per palette, on the console, when the palette on <html> has
 * files the page didn't load: an app that imports core.css and names a
 * palette (or offers one in the picker) whose files it doesn't import.
 * `read` gives a custom property's value on <html>.
 */
export function warnIfPaletteNotLoaded(palette: AppPaletteName, read: (property: string) => string): void {
  if (warnedPalettes.has(palette)) return
  const files = paletteFiles(palette)
  const missing = files.filter(({ declares }) => read(declares).trim() === '')
  if (missing.length === 0) return
  warnedPalettes.add(palette)
  console.warn(
    `ui-foundation: the palette "${palette}" is on <html>, but its colours aren't loaded (no ${missing.map(({ file }) => file).join(' or ')}). ` +
      `Import, after core.css: ${files.map(({ file }) => `@tristan2828/ui-foundation/styles/${file}`).join(', ')}; or import styles.css, which has every palette.`,
  )
}

/** Forgets which palettes warnIfPaletteNotLoaded warned about, for tests. */
export function resetPaletteWarnings(): void {
  warnedPalettes.clear()
}

export type PaletteStore = DeviceChoiceStore<PaletteName>

/** The store under usePalette, taking the storage so its rules are unit tested (tests/palettes.test.ts). */
export function createPaletteStore(getStorage: () => StorageLike | undefined): PaletteStore {
  return createDeviceChoiceStore(PALETTE_STORAGE_KEY, isPaletteName, getStorage)
}

export const browserPaletteStore = createPaletteStore(browserStorage)
export const subscribeToBrowserPaletteStore = otherTabsSubscriber(browserPaletteStore, PALETTE_STORAGE_KEY)
