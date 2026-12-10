# ImageField and ImageViewer: Improvements

**Status:** `/improve` (Opus · high), on `@tristan2828/ui-foundation` 6.22.1.
Drawn from the package's code (`image-field.tsx`, `image-viewer.tsx`,
`src/lib/image-file.ts`), the harness running, the playbook's "An image on
a record", the apps' code (homebase's `main`, quick-jot, palm-datebook, the
template), and similar libraries (Ant Design's Upload and Image, Mantine's
Dropzone).

## Summary

ImageField is used on five homebase screens (an item's and a print's form
and view, a plan's background), ImageViewer on two. The field works; what
each use writes around it is the same few lines: the record's number id
turned into the field's string and back, the thumbnail's address worked
out from it, and the app's accepted types and size passed again (5 of 5)
(I1). None wires `onBusyChange`, so on the two forms Save can go while a
photo is still uploading and save the old one (I2). And a record's photo
on its view (shown, opened large, replaced) has no part: homebase built a
tile that opens ImageViewer, with ImageField in a dialog behind it (I3).
Smaller: the field could say what it takes (I4), and ImageViewer could
close itself when its index runs off the list (I5).

## Ideas

### I1. A form field in fewer lines

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: homebase's five ImageFields.
- **What it would do:** for the agent, the field takes the id as the
  record stores it (a number or a string) and a `thumbFor(id)` that gives
  a thumbnail's address, so a `Controller` passes `field.value` and
  `field.onChange` straight through, with no conversion either way and no
  `value === null ? null : …` for the thumbnail.
- **Evidence:** all five homebase uses write `value={v === null ? null :
  String(v)}`, `onChange={(id) => … id === null ? null : Number(id)}` and
  `thumbUrl={v === null ? null : fileContentUrl(v, 'thumb')}`; the
  playbook's recipe says the same ("`String(id)` in, `Number(value)`
  out"). All five also pass the same `accept` and `maxSize` constants,
  which an app could set once.
- **Where:** `image-field.tsx`, the playbook's "An image on a record".
- **Contract:** additive (`value` widened, `thumbFor` beside `thumbUrl`).
- **Direction:** the field keeps the id's type it was given; the app's
  image types and size limit set once (on `FoundationProviders` or the
  gateway's `ImageUpload`, which already belongs to the app), the props
  overriding it.
- **Outcome:** #624

### I2. A form holds its Save while a photo uploads, without wiring

- **Value:** medium. **Effort:** medium. **Confidence:** medium (would be
  settled by saving one of homebase's forms mid-upload on a slow
  network).
- **Track:** structure. The screens: homebase's item and print forms.
- **What it would do:** for the person, Save waits for the photo that's
  still uploading (or says it's waiting), so the record never saves
  without the photo just picked. For the agent, nothing to remember:
  inside EntityForm or FormDialog the field tells the form itself.
- **Evidence:** `onBusyChange` is passed at none of the five uses,
  though two are forms; the field changes its value only once the file is
  stored, so a Save during the upload sends the old value. The playbook
  says to wire it, in prose.
- **Where:** `image-field.tsx`, EntityForm and FormDialog (a busy
  context), the rich-text editor's uploads too (`DEFERRED.md`'s "an
  upload outlives no editor" is the same need).
- **Contract:** additive (`onBusyChange` stays for a form of an app's
  own).
- **Direction:** a context the forms provide and the field reports to;
  the form's submit disabled with "Waiting for the photo…" while any
  field is busy. The queued fix for a field that unmounts mid-upload (the
  December review's step 15) comes first.
- **Outcome:** #623

### I3. A record's photo on its view

- **Value:** medium. **Effort:** medium. **Confidence:** medium (would be
  settled by a second entity with a photo on its view).
- **Track:** structure. The screens: homebase's item and print views
  (a photo tile) and its attachments.
- **What it would do:** for the person, a record's photo on its page is a
  tile that opens it large in ImageViewer; empty, the tile adds one; a
  Replace in its edit. For the agent, one part for the view's side of an
  image, as ImageField is the form's.
- **Evidence:** homebase's `ItemPhoto` is a button around a thumbnail
  that opens the viewer, or, with no photo, a dialog holding ImageField;
  its `photoEdit` helper wraps ImageField in `editInPlace` for the views.
  ImageField's own thumbnail doesn't open anything.
- **Where:** a small part beside ImageField (or a `viewUrl` on ImageField
  for its thumbnail to open), the playbook's "An image on a record".
- **Contract:** additive (a new export).
- **Direction:** against homebase's two views; the field's thumbnail
  opening the viewer is the smaller first step.
- **Outcome:** #625

### I4. The field says what it takes

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screen: homebase's item form.
- **What it would do:** for the person, the types and the size limit are
  a line under the field before they pick a file, written from `accept`
  and `maxSize`, so it never disagrees with what the field refuses.
- **Evidence:** homebase's item form writes "JPEG, PNG, WebP or HEIC, up
  to 20 MB" in a `FieldDescription` by hand; the field already turns the
  same props into its refusal messages.
- **Where:** `image-field.tsx` (`src/lib/image-file.ts` has the names).
- **Contract:** additive (an opt-in `describe` or an exported
  `imageRules(accept, maxSize)` for the description).
- **Direction:** the words from the same table the refusals use.
- **Outcome:** Not now

### I5. ImageViewer closes when its index runs off the list

- **Value:** low. **Effort:** small. **Confidence:** medium (would be
  settled by checking that no app wants the clamp).
- **Track:** structure. The screens: homebase's attachments and its kept
  issues wall.
- **What it would do:** for the agent, `index={shown}` is enough: if the
  list shrinks under an open viewer (an image removed, a filter changed),
  the viewer calls `onIndexChange(null)` instead of showing another
  image.
- **Evidence:** both homebase uses pass `index={shown !== null && shown <
  list.length ? shown : null}`; the viewer clamps an index past the end
  to the last image.
- **Where:** `image-viewer.tsx`.
- **Contract:** a changed behaviour for an out-of-range index.
- **Direction:** close, and the docs say so.
- **Outcome:** Not now

### I6. Paste a picture into the field

- **Value:** low. **Effort:** small. **Confidence:** low (no app asks).
- **Track:** structure, no app yet. Fold into the `DEFERRED.md` row
  "`ImageField`: no drop target, one image", which already waits on an app
  that asks for drag-and-drop.
- **What it would do:** with the field focused, Ctrl V with a picture on
  the clipboard uploads it, as the rich-text editor already does.
- **Evidence:** the editor takes pasted and dropped pictures; the field
  takes only the button's picker.
- **Where:** `image-field.tsx`.
- **Contract:** additive.
- **Direction:** with the drop target, against the same screen.
- **Outcome:** Not now

## Questions for the Developer

None.

## How This Was Done

- **Harness** on :6184: `app-imagefield--all-looks` (empty, a photo, a
  missing address, read-only, refused) at laptop width, light; the
  ImageViewer fixtures were left to `e2e/image-viewer.spec.ts`.
- **Package:** `image-field.tsx`, `image-viewer.tsx`, `image-file.ts`,
  `e2e/images.spec.ts`.
- **Conventions:** `add-an-entity.md` "An image on a record" and the
  `/files` reference, `design-language.md` "Images full screen".
- **Apps:** homebase's `main`: its five ImageFields (props, the id and
  thumbnail conversions, the constants), `photoEdit`, `ItemPhoto`, its
  two ImageViewers and their index guards, its own multi-file attachments
  (a ListEditor's job, not this field's). quick-jot and the template use
  `uploadImage` for the editor only; palm-datebook has neither.
- **Libraries:** Ant Design's Upload (a picture card that previews, a
  count limit) and Image (a preview group), Mantine's Dropzone. Ideas
  only.
- **Queue checked:** `DEFERRED.md`'s rows on one image and no drop target,
  ImageViewer's zoom and strip, server-side thumbnails and HEIC, and the
  editor's uploads; the December review's step 15 (a dark viewer's
  palette, `onBusyChange` on unmount). None is proposed again; I6 would fold
  into the drop-target row.
- **Fault found on the way:** none in the package. Homebase's comment on
  its photo label ("Not a `<label>`: it would rename the field's Add photo
  button") disagrees with the fixture, which uses `FieldLabel htmlFor`
  and the button keeps its name; worth a line in the playbook's recipe.
