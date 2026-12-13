import type { Plugin } from 'vite'

export type BuildInfoOptions = {
  /** The app's repository, e.g. `https://github.com/me/app`. `BUILD_REPO_URL` wins over it. */
  repoUrl?: string
  /**
   * The Alembic versions folder, from the Vite root (`backend/migrations/versions`).
   * Adds `schema`, the head revision, to `build-info.json`; no head or
   * several fails the build.
   */
  alembic?: string
  /**
   * More fields for `build-info.json`, merged in. `api`, `commit`, `pr`,
   * `builtAt` and `schema` are the plugin's own: returning one fails the build.
   */
  extra?: () => Record<string, unknown>
}

/**
 * On `vite build`, writes `dist/build-info.json` (`api`: "real" or "mock",
 * `commit`, `pr`, `builtAt`, and `schema` with `alembic`) and sets
 * `import.meta.env.VITE_BUILD_COMMIT`, `VITE_BUILD_PR` and
 * `VITE_BUILD_REPO_URL` from `BUILD_COMMIT`, `BUILD_PR` and
 * `BUILD_REPO_URL`.
 */
export default function buildInfo(options?: BuildInfoOptions): Plugin

export type PwaOptions = {
  /** The app's name, as the Home Screen and the install prompt show it. */
  name: string
  /** A shorter one for under the icon. Defaults to `name`; its first letter is the SVG icon's. */
  shortName?: string
  description?: string
  /**
   * The app's palette, the same one FoundationProviders names: the colours
   * below default to its accent, its text on the accent and its background
   * instead of the light theme's.
   */
  palette?: 'graphite-periwinkle' | 'graphite-amber' | 'graphite-silver' | 'graphite-green' | 'palm-lcd'
  /** `#rrggbb`. Defaults to the package's `--primary` token (or the palette's accent). */
  themeColor?: string
  /** The letter's colour on the SVG icon, `#rrggbb`. Defaults to `--primary-foreground`. */
  themeForegroundColor?: string
  /** The splash screen's, `#rrggbb`. Defaults to `--background`. */
  backgroundColor?: string
  /**
   * The app's own icon, a square PNG of at least 512×512 (path from the Vite
   * root). Replaces the generated ones everywhere: the manifest's `any`
   * entry (its `sizes` read from the PNG), the apple-touch-icon and, without
   * a `smallIcon`, a push's icon. Alone it is the manifest's only icon;
   * the three below add the rest.
   */
  icon?: string
  /**
   * A smaller copy of `icon`, a square PNG of 192×192 (path from the Vite
   * root): a second `any` entry, for the places that would scale the large
   * one down (Windows, the install prompt), and a push's icon. Needs `icon`.
   */
  smallIcon?: string
  /**
   * The icon to crop to the device's mask shape (Android's circle or
   * squircle), a square PNG of at least 512×512 (path from the Vite root)
   * with the mark inside the central 80% circle and the background to the
   * edges: the manifest's `maskable` entry. Without one, Android draws
   * `icon` shrunk on a plain disc. Needs `icon`.
   */
  maskableIcon?: string
  /**
   * The app's mark as an SVG (path from the Vite root): an `any` entry
   * with `sizes: 'any'`, which Chrome and Android draw sharp at every size.
   * Needs `icon`, since iOS's Home Screen takes a PNG only.
   */
  iconSvg?: string
  /**
   * Home-screen shortcuts: actions offered when the installed icon is
   * long-pressed (Android, Chrome and Edge on desktop). Left out, the manifest
   * has none. iOS and iPadOS ignore them.
   */
  shortcuts?: PwaShortcut[]
  /**
   * Offers the installed app in the OS share sheet (Android, and desktop
   * Chrome and Edge): the manifest's `share_target`, opening `action` with
   * what was shared in the query. Left out, the manifest has none. iPhones
   * and iPads never offer a web app there. Android puts a shared link in
   * `text` as often as in `url`, so read both.
   */
  shareTarget?: PwaShareTarget
}

export type PwaShareTarget = {
  /** A path inside the app, starting with `/`, with no query, e.g. `/share`. Prefixed with the base. Opened with GET. */
  action: string
  /** The query name each shared value arrives in, e.g. `{ text: 'text', url: 'url' }`. At least one. */
  params: {
    title?: string
    text?: string
    url?: string
  }
}

export type PwaShortcut = {
  /** The action's label, e.g. "Add To-Do". */
  name: string
  /** A shorter label where space is tight. */
  shortName?: string
  /** A path inside the app, starting with `/`, e.g. `/todo/add`. Prefixed with the base. */
  url: string
  /** A square PNG of at least 192×192 (path from the Vite root). Without one the OS uses the app's icon. */
  icon?: string
}

/**
 * Makes the app installable and receives reminders: serves and builds
 * `/manifest.webmanifest`, `/icons/*` and `/push-sw.js` (the service worker
 * usePushPermission registers), and adds the manifest, theme-color and
 * apple-touch-icon tags to index.html.
 */
export function pwa(options: PwaOptions): Plugin

export type EmojiOptions = {
  /** Another folder holding a packed `pictures.json.br`, for tests. Defaults to the package's own `emoji/`. */
  dir?: string
}

/**
 * Serves (in dev) and builds (into `dist/`) the pictures `<Emoji>` draws, at
 * `/assets/emoji-18.0/`: one Noto SVG per emoji `EmojiField` offers, and
 * their `LICENSE`. Under `assets/` the reference backend serves them
 * immutable.
 */
export function emoji(options?: EmojiOptions): Plugin
