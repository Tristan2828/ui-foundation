# Reminders

<!-- index: written by `npm run docs:index` in the package from the headings below; never edit it by hand -->
## Index

- [Allowing reminders](#allowing-reminders) · lines 41–73
- [A settings page: this device, a test and the devices](#a-settings-page-this-device-a-test-and-the-devices) · lines 75–147
- [On iPhone and iPad](#on-iphone-and-ipad) · lines 149–155
- [The app's own icon](#the-apps-own-icon) · lines 157–187
- [Home-screen shortcuts](#home-screen-shortcuts) · lines 189–205
- [Receiving a share](#receiving-a-share) · lines 207–231
- [A reminder is the app's own row](#a-reminder-is-the-apps-own-row) · lines 233–288
- [Repeating reminders](#repeating-reminders) · lines 290–373
- [A Done button on the notification](#a-done-button-on-the-notification) · lines 375–418
- [Testing](#testing) · lines 420–436

<!-- /index -->

A notification at a time the user chose ("time for your morning routine",
"a short break at 3 pm", a habit, a medication) that reaches them with the
app closed. It's Web Push: the browser subscribes with its push service
(Google's, Mozilla's, Apple's, Microsoft's), the backend encrypts a message
to that subscription and posts it there, and the push service delivers it
to the device, where the app's service worker shows it.

| Part | Where | What it does |
|---|---|---|
| `pwa({ name })` | `vite.config.ts`, from `@tristan2828/ui-foundation/vite` | The app installable: a manifest (with home-screen `shortcuts` and a `shareTarget` if asked), icons in the theme's colours (or the app's own), and `/push-sw.js`, the service worker that shows pushes and opens their path |
| `usePushPermission()` | the package | Whether this device gets reminders, and `enable`/`disable` |
| `AllowReminders` | the package | The control: says what reminders are, then asks, on a click |
| `ThisDeviceSetting`, `TestNotificationSetting`, `NotificationDevices` | the package | A settings page's rows: this device's switch, a test send to it, and the account's devices (renamed, removed) |
| `usePushDevices(push)` | the package | The account's devices for those rows, this one marked: `rename`, `remove`, `sendTest` |
| `/push/public-key`, `/push/subscriptions`, `/push/subscriptions/{id}`, `/push/subscriptions/{id}/test` | `openapi.yaml`, the foundation's part (optional) | The VAPID key to subscribe with; this device's subscription saved or dropped; the devices listed and renamed; a test sent |
| `foundation_backend.push` | `ui-foundation-backend` | `send_push(session, user_id, title, body, url)`: encrypted (RFC 8291), signed (VAPID), to every device the user allowed; optionally a `PushAction` button and `renotify` |
| `foundation_backend.reminders`, `reminders` | `ui-foundation-backend` | A reminder row (when, which days, the text, the path), and the `send-reminders` job that sends each one when it's due |

Off until the backend turns it on (`PUSH_ENABLED`, `docs/deploy.md`
"Reminders (Web Push)"). An app without reminders leaves `/push/*` out of
`openapi.yaml` and `pwa()` out of its config.

## Allowing reminders

```tsx
import { AllowReminders, usePushPermission } from '@tristan2828/ui-foundation'

const push = usePushPermission()
<AllowReminders push={push} description="We'll remind you when it's time for your routine." />
```

- **Never ask on page load.** A prompt nobody expected gets refused, and a
  refusal is final: only the browser's site settings undo it. The button
  says what reminders are first; `enable()` asks then, from the click.
- **Put it where reminders are set**: the top of the reminders list, or a
  settings page. One per device: each phone or browser allows its own.
- **Every state says what to do next.** `AllowReminders` shows them all:

| `status` | Means | Shows |
|---|---|---|
| `off` | Can be turned on | The description and "Allow Reminders" |
| `on` | This device gets them | "Reminders are on for this device", and "Turn Off" |
| `needs-install` | iPhone or iPad in a browser tab | How to add the app to the Home Screen |
| `blocked` | The person said no | Where to allow it again |
| `unsupported` | No push in this browser | That it can't |
| `mock` | The app runs on MSW | That reminders need the real backend |
| `unavailable` | The backend has push turned off (`GET /push/subscriptions` is a 404) | That the app's server doesn't send notifications yet |

`unavailable` is a status added after the first six: code of the app's
own that switches over `PushStatus` gives it a case.

A device removed from another one (the list below) is found the next
time `usePushPermission` works its status out: the browser is still
subscribed, but the account's list hasn't got it, so it unsubscribes
quietly and reads `off`. Nothing is ever sent to it.

## A settings page: this device, a test and the devices

Three rows of a settings page (design-language.md "A settings page"), in
one `SettingsCard`:

```tsx
import {
  NotificationDevices,
  SettingsCard,
  TestNotificationSetting,
  ThisDeviceSetting,
  usePushPermission,
} from '@tristan2828/ui-foundation'

const push = usePushPermission()
<SettingsCard>
  <ThisDeviceSetting push={push} />
  <TestNotificationSetting push={push} />
  <NotificationDevices push={push} />
</SettingsCard>
```

- **`ThisDeviceSetting`**, "On This Device": a switch that asks the
  browser only from its click. Where it can't be switched (`blocked`,
  `needs-install`, `unsupported`, `mock`, `unavailable`) it is off and
  disabled, and its help line says what to do: the same words
  `AllowReminders` shows.
- **`TestNotificationSetting`**, "Send a Test": one notification to this
  device, opening the page it was sent from (`url` to say otherwise). Its
  answer is on its own help line, with no toast: sent, "Wait N seconds
  and try again", or that the device can't be reached any more (its push
  service said it's gone or refused it for good, so the backend deleted it).
- **`NotificationDevices`**, "Devices": the account's devices, this one
  first and marked This Device, then the newest. Each name is edited in
  place (1 to 60 characters, ✓ Saved); one saved before names reads
  "Unknown device". Each shows "Added Nov 25, 2026" and Remove, a hard
  delete's confirm ("Removed iPhone, Safari"). Removing this device turns
  it off; another stops getting notifications at once and turns itself off
  the next time it opens. The list has its four states (loading, empty,
  an error with Try again, the devices); `unavailable` says so, and isn't
  an error.
- The rows share one request for the list with `usePushPermission`'s
  status check. Each fetches it itself; a story or test passes
  `devices` (usePushDevices' shape) to show any state.
- The names edit inside the page's `EditInPlaceScope` when there is one,
  and inside their own otherwise. Either needs the data router every app
  has.

What the backend does:

| Route | Does | Refuses |
|---|---|---|
| `GET /push/subscriptions` | The user's devices, newest first: `id`, `name`, `createdAt`, `endpointHash`. Never an endpoint or a key | 404 with push off |
| `PATCH /push/subscriptions/{id}` | Renames it, trimmed | 422 under 1 or over 60 characters; 404 for another user's |
| `POST /push/subscriptions/{id}/test` | One notification ("Test notification") to that device only, opening `url` (the app's own path) | 404 for another user's, or one its push service says is gone or refuses for good (400, 401, 403, 404, 410: deleted); 429 with `Retry-After` after 5 a minute per user; 502 when the push service is busy, down or out of reach (kept) |

- **Names**: a new device is named from its request's User-Agent, as
  "<platform>, <browser>" (`foundation_backend.push.device_name`):
  "iPhone, Safari", "iPhone, Home Screen app" (the installed app says no
  browser), "Android, Samsung Internet", "Windows, Edge", "Mac, Firefox",
  "Chromebook, Chrome". Whichever half is known, or no name. An iPad that
  reports itself as a Mac is "Mac, Safari"; the user can rename it.
- **Subscribing again** (new keys, or `disable()` learning its id) keeps
  the name and when the device was first added, and names a device that
  had none. `created_at` is when it was first added.
- **This Device** is found by hash: the browser hashes its own
  subscription's endpoint (SHA-256, base64url, no padding; the package's
  `hashEndpoint`) and finds the row with that `endpointHash`.
- **The column**: `push_subscriptions.name` (varchar 60, null), with its
  comment, and `created_at`'s comment rewritten. The backend package's
  reference migration is `migrations/0016_push_device_names.py`; copy it
  into the app's own chain, renumbered (the template carries it as
  `0019_push_device_names.py`).

## On iPhone and iPad

Push works only in the app added to the Home Screen (Share, then Add to
Home Screen) and opened from there, on iOS 16.4 or later. In a Safari tab
there is no push at all, so `usePushPermission` says `needs-install` and
`AllowReminders` shows the steps. `pwa()`'s manifest (`display:
standalone`) is what makes the Home Screen app an app.

## The app's own icon

Without one, `pwa()` draws the icons: an SVG with the name's first letter,
and PNGs of the theme colour alone (a letter in a PNG needs a font
rasteriser the package doesn't carry). An app with its own mark passes it,
each a path from the Vite root:

```ts
pwa({
  name: 'Quick Jot',
  icon: 'icons/icon-512.png', // a square PNG, 512×512 or more
  smallIcon: 'icons/icon-192.png', // the same at 192×192
  maskableIcon: 'icons/icon-maskable-512.png', // the mark inside the safe zone, background to the edges
  iconSvg: 'icons/icon.svg', // the mark as an SVG
})
```

| Option | In the manifest | Used for |
|---|---|---|
| `icon` (a PNG) | an `any` entry | iOS's Home Screen (the apple-touch-icon), a push's icon without `smallIcon`, and wherever nothing better fits |
| `smallIcon` (a PNG) | an `any` entry | Windows' Start menu and taskbar and the install prompt, which would scale the large one down; a push's icon |
| `maskableIcon` (a PNG) | the `maskable` entry | Android's Home Screen, cropped to the launcher's circle or squircle. Keep the mark inside the central 80% circle and the background to every edge. Without one, Android draws `icon` shrunk on a plain disc |
| `iconSvg` (an SVG) | an `any` entry with `sizes: "any"` | Chrome and Android, sharp at every size |

Each PNG's `sizes` is read from its own header, so a 1024×1024 `icon` is
named 1024x1024. The three beside `icon` need it (iOS takes a PNG only)
and are each optional: `icon` alone gives the manifest that one entry, as
before. `pwa()` can't resize a PNG (that needs a rasteriser, which isn't on
the allowlist), so export the 192 and maskable copies from the same artwork
in an image editor and commit the PNGs beside the large one. An SVG passed as `icon` is refused:
pass it as `iconSvg` beside a PNG.

## Home-screen shortcuts

`pwa({ name, shortcuts: [{ name: 'Add To-Do', url: '/todo/add' }] })` writes
the manifest's `shortcuts`: actions on the installed icon that open the
app at a path. `url` is a path inside the app (it gets the Vite `base`);
`shortName` and a square `icon` PNG (192×192 or more) are optional. Left
out, the manifest is unchanged.

| Platform | What it does with them |
|---|---|
| Android (Chrome, installed app) | Long-press the icon: the shortcuts list above it, and can be dragged to the Home Screen. Most launchers show about four |
| Desktop Chrome and Edge | Right-click the installed app's icon (taskbar, dock or Start menu) |
| iPhone and iPad | Ignored: the Home Screen app's long-press menu has none from the manifest. Safari supports `shortcuts` only on macOS (since 17.4), per [firt.dev's iOS PWA compatibility notes](https://firt.dev/notes/pwa-ios/), updated October 2026. Give the action somewhere in the app too |

Treat a shortcut as a convenience, never the only way to an action. A
phone caches the manifest, so a changed list can take a reinstall or a day
to show.

## Receiving a share

`pwa({ name, shareTarget: { action: '/share', params: { title: 'title', text: 'text', url: 'url' } } })`
writes the manifest's `share_target`: the installed app is offered in the
OS share sheet, and sharing to it opens `action` with what was shared in
the query (`/share?title=…&text=…&url=…`). `action` is a path inside the
app, with no query (it gets the Vite `base`); `params` names the query
parameter each of `title`, `text` and `url` arrives in, at least one,
each name the app's own. The method is always GET, so the route reads
them like any other query. Left out, the manifest is unchanged.

`action` is one fixed path for everyone, so a route that depends on the
person (their own list, their home page) is a small `/share` route that
reads the query and navigates on with it.

**Read both `text` and `url`.** Android puts a shared link in `text` as
often as in `url` (Chrome sends a page's address in `text`; many apps send
"Some words https://…" there and nothing in `url`), so find the link in
either, and a value may be missing or empty.

| Platform | What it does with it |
|---|---|
| Android (Chrome, installed app) | The app appears in the share sheet once it's installed from Chrome; a changed `share_target` can take a reinstall to show |
| Desktop Chrome and Edge | The installed app is offered where the OS share sheet is (Windows' Share, ChromeOS) |
| iPhone and iPad | Never: iOS doesn't offer web apps in the share sheet, installed or not. Give the action somewhere in the app too (a paste box) |

## A reminder is the app's own row

The reference backend has a `reminders` table and the job that sends it;
what a reminder means is the app's. Give it an API and screens like any
entity (`add-an-entity.md`): its fields are `title`, `body`, `url` (a
path in the app, opened when it's tapped), `timeOfDay` ("07:30"), `days`
(some of mon,tue,wed,thu,fri,sat,sun), `timeZone` (the person's IANA
zone: `Intl.DateTimeFormat().resolvedOptions().timeZone`) and `enabled`.
Scope it to the signed-in user, as Widgets are.

- **The job** (`send-reminders`, every minute, with `JOBS_ENABLED`)
  sends a reminder when today is one of its days in its time zone and the
  time has come, once a day at most. More than 15 minutes late (the
  backend was down) and it's skipped for the day rather than sent late.
- **Reminders in a table of the app's own** (another schema, another
  name, as an app with a schema per module keeps them): define its table
  model with the same columns (`id`, `user_id`, `title`, `body`, `url`,
  `time_of_day`, `days`, `time_zone`, `enabled`, `last_sent_on`) and hand
  it to the job, `reminders.register(model=MyReminder)` in place of
  `reminders.register()`. Left out, the job reads the package's
  `reminders` table. Neither table is on `SQLModel.metadata` until the
  app uses it: `push_subscriptions` arrives with `foundation_backend.push`
  (and `foundation_backend.reminders`, which sends through it), the
  package's `reminders` only with its `Reminder` model (imported, or the
  job run without a model). So an app without push, or with its own
  table, gets neither from `create_all` or autogenerate.
- **Channels beyond push** (email, a phone-alert app): hand the job a
  sender per channel, and it still decides what's due and stamps it once.
  A sender is `async def send(session, reminder)`: it returns `None` when
  sent, or a `ChannelResult` ("sent", "failed" with its `error`, or
  "skipped"), and an exception it raises is a failed result. `channels`
  picks a reminder's channels (every one when left out; push is
  `"push"`), and `on_sent` sees each reminder's results before its stamp
  is committed, so a last-sent time per channel lands with it:

  ```python
  reminders.register(
      model=MyReminder,
      senders={"email": send_email},
      channels=lambda r: r.channels.split(","),
      on_sent=stamp_channels,  # async (session, reminder, results)
  )
  ```

  One failed channel doesn't stop the others; it's sent to error
  reporting, and the reminder is done for the day either way (a channel
  that's down isn't tried again every minute). A sender reads the session
  but doesn't write it. `run_due_reminders` (same arguments) returns
  each reminder's results, for a script or a test; a sender named
  `"push"` replaces the package's.
- **Something else to send?** Call `send_push` from the app's own code or
  job: a message when a long task finishes, a daily summary. The `url` is
  always the app's own path.
- **Time zones** come from the system's time zone database. On Windows
  that's the `tzdata` package, which the backend doesn't install: a
  Windows dev machine reads only `UTC` until it's added.

## Repeating reminders

A weekday set and one time is the simple schedule. For anything more
(every 2nd Tuesday, the last day of the month, several times a day, an
end, "every! 3 days" counted from when it's done), a reminder carries a
**recurrence**: the contract's `Recurrence` schema (in the package's
`openapi/foundation.yaml`, marked `x-optional`: copy it into
`components.schemas` and reference it from the reminder's schema), the
package's `RecurrenceField` on the form and `inPlace.recurrence` on the
view, and `foundation_backend.recurrence` on the server. Both sides read
the same rules and agree on every next occurrence.

- **The value**: `{ rule, start, times, timeZone, fromCompletion }`.
  `rule` is RFC 5545's RRULE without DTSTART (`FREQ=MONTHLY;BYDAY=2TU`):
  FREQ daily to yearly, INTERVAL, BYDAY with an nth (`2TU`, `-1FR`),
  BYMONTHDAY (`-1` the last day), BYMONTH, UNTIL (a date) or COUNT, and
  WKST (below).
  `start` is the first day it can fall on; each of `times` is an
  occurrence on every day the rule falls on, read in `timeZone`. A day a
  month lacks falls on that month's last day, where RFC 5545 skips the
  month: monthly on the 31st (or from a 31 January start) falls on 28
  February (29 in a leap year), then 31 March; yearly on Feb 29 falls on
  Feb 28 in a common year. A day counted from the end (`-31`) still
  skips a month too short for it. A rule
  must fall within 28 years of its start, and one that then goes 28
  years without a day is taken as ended: its next is none.
- **Which day a week starts on (WKST)**: weeks start on Monday
  unless the rule says `WKST=SU` (or any weekday; `WKST=MO` is the
  default and isn't stored). It moves only an every-N-weeks rule with
  days: from Wednesday 2026-11-04, `FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,WE`
  next falls on Sunday the 8th (its Monday week runs to the 8th), and
  with `;WKST=SU` on Sunday the 15th (its Sunday week began on the 1st,
  before the start). Both sides agree, as python-dateutil and `rrule` do.
  An app whose weeks start on Sunday gives `RecurrenceField` and
  `inPlace.recurrence` `weekStart="SU"`: every weekly rule they build
  (the presets and what's typed) gets `WKST=SU`, and "weeks start mon"
  typed says otherwise. Give the same `weekStart` to `formatRecurrence`
  in a Repeats cell, which otherwise says ", weeks start Sun" on a rule
  where it matters. A rule stored without WKST keeps counting from
  Monday; an app that wants its old every-N-weeks rules counted from
  Sunday rewrites them in a migration of its own (append `;WKST=SU`).
  The rule pattern in `openapi/foundation.yaml` allows WKST:
  an app copies the new `Recurrence` when it stores one (an older copy
  still passes `check-contract`, but its mocks and spec refuse WKST).
- **The columns**: the app's reminders model inherits
  `foundation_backend.recurrence_models.RecurringReminderFields` and its
  migration adds them: `recurrence` (JSON), `next_at`, `sent_at`,
  `last_sent_at`, `done_occurrence`, `done_at` (timestamps with time
  zone), `nag_count` (integer, default 0), `nag_every_minutes` and
  `nag_limit` (integers, null for no nagging). `days` and `time_of_day`
  become nullable. Hand the model to the job
  (`reminders.register(model=MyReminder)`).
- **What the job does with a row whose `recurrence` is set**: each
  occurrence is due from its time until 15 minutes have passed, so
  several a day go out; one missed past that is skipped, not sent late
  (the run's line says "1 missed"). Sent and not done, it's re-sent
  every `nag_every_minutes`, at most `nag_limit` times (3 when only the
  interval is set). The next occurrence coming round ends the wait; a
  `fromCompletion` rule waits for done instead. A row with no
  `recurrence` is the weekday set.
- **Done**: the app's Done button (or a notification action that calls
  the app) runs `reminders.mark_done(row)` and commits: the occurrence is
  recorded (`done_occurrence`, `done_at`), nagging stops, and the next is
  pending; for `fromCompletion` it counts from the done time (and from
  the notification itself: "A Done button on the notification" below).
  After the rule itself changes, `reminders.schedule_changed(row)` forgets where it
  was.
- **Moving a simple schedule over**: `recurrence.from_weekdays(days,
  time_of_day, time_zone, start=today)` (and the package's
  `recurrenceFromWeekdays`) is the same schedule exactly; store its
  `model_dump(by_alias=True, mode="json")` in `recurrence`.
  `recurrence.as_weekdays(rule)` goes back when a rule is still that
  simple.
- **On screens**: add-an-entity.md "A `recurrence`" (the form and the
  view) and cell-patterns.md "A repeat and its next time" (the list).
- **A record whose times are its own fields** (a calendar event with a
  start and an end): `RecurrenceField times={false}` (and
  `inPlace.recurrence({ times: false })`) says only dates: the preview
  lists the next days from today on ("Sun, Nov 15"), the label and the
  box leave the times out, and "at 9am" typed is refused. The value still
  carries `times`, as the schema needs one: the value's own, else
  `defaultTimes` (09:00 when not given; `['00:00']` reads best for a
  calendar). In the list, `formatRecurrence(value, { times: false })` and
  `formatOccurrence(next, zone, { time: false })`.

## A Done button on the notification

A repeating reminder's push can carry a **Done** button that marks the
occurrence done without opening the app. The app names its own endpoint;
the job puts it on each occurrence's push:

```python
from foundation_backend import push, reminders

reminders.register(
    model=MyReminder,
    done_action=lambda row, occurrence: push.PushAction(
        f"/api/reminders/{row.id}/done", {"occurrence": occurrence.isoformat()}
    ),
)
```

- **The endpoint is the app's**: an ordinary signed-in route
  (`POST /reminders/{id}/done`, body `{ occurrence }`) that loads the
  user's own row, checks the occurrence is still the pending one (a tap
  on an old notification marks nothing), runs `reminders.mark_done(row)`
  and commits. Answer 2xx when done or already done; anything else counts
  as a failure. Return nothing the worker needs to read.
- **What the service worker does** (`/push-sw.js`, from `pwa()`): shows
  the button where the browser has notification buttons (Chrome, Edge,
  Firefox on desktop, Chrome on Android). Tapped, it POSTs the action's
  body as JSON to its path on the app's own origin with the session
  cookie (`credentials: 'same-origin'`), and opens no window. Done, the
  notification closes. Refused (signed out, a 4xx or 5xx) or offline, it
  opens the reminder's `url` instead, so the person can do it in the app.
- **iOS Safari and any browser without buttons** shows the notification
  without one; a tap opens the `url` as always. Keep a Done button on the
  reminder's own page.
- **Only the app's own paths.** `PushAction`'s `path` (like `url`) must
  start with one `/`: `send_push` refuses `https://...`, `//host`, a
  backslash or a control character, and the worker checks again and
  drops a button whose path resolves to any other origin.
- **Nags sound again.** A nag is re-sent under the same tag
  (`reminder-{id}`), which a browser otherwise replaces silently; the job
  sends it with `renotify`, so it rings again. `send_push(..., tag=...,
  renotify=True, action=PushAction(...))` does the same for an app's own
  pushes.
- **A weekday-set reminder** (no `recurrence`) has no occurrence to mark,
  so it gets no button. Left out, `done_action` adds none.

## Testing

Under MSW the page is held by MSW's service worker, so `usePushPermission`
reads `mock` and never subscribes: screens show the `mock` state, and a
Playwright spec checks it the same way. The device list works under MSW:
`seedMockPushDevices([{ name, createdAt }])` (from the package's
`/mocks`) puts devices in it, none of them This Device, and
`resetMockPush()` clears them. A 404 for `GET /push/subscriptions` (an MSW
override) shows `unavailable`. Send a Test can't be pressed there (the
status is `mock`); its answers are the package's own tests. The rest is
the backend's: its tests decrypt every message as a browser would.

To try it end to end, run the real backend with push on, turn
notifications on in the browser, and press Send a Test on the settings
page. `python -m foundation_backend.scripts.send_test_push <email>` (from
`backend/`) still sends to every device of an account, for a check on the
server itself.
