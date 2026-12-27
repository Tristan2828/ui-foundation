import AxeBuilder from './axe'
import { listedFixtures } from './fixture-list'
import { focusSettled } from './editor-timing'
import { expect, test } from './test'

// Every primitive the package ships with a story. Apps import these from
// the package rather than installing shadcn's own, so the package answers
// for their accessibility and their colours. Accessibility of whole
// screens — including dark-mode contrast — is the template's
// e2e/a11y.spec.ts. Story ids are `title`+export slugs.
const HARNESS_URL = 'http://localhost:6180'
const PRIMITIVES = [
  'alert',
  'badge',
  'button',
  'card',
  'checkbox',
  'empty',
  'input',
  'kbd',
  'progress',
  'separator',
  'sheet',
  'sidebar',
  'skeleton',
  'slider',
  'spinner',
  'switch',
  'table',
  'tabs',
  'toast',
  'toggle',
  'tooltip',
  'typography',
]

// Stories that exist to be contrast-checked rather than screenshotted:
// every semantic tone in every style on screen at once, so axe sees all
// twelve combinations in both themes. Adding a tone or a style without
// adding it here would ship an unmeasured color.
const TONE_STORY_IDS = ['ui-badge--all-tones']

// Composites whose job is design language rather than structure (<Markdown>, <RichTextEditor>, the banners,
// the cell patterns, the categorical slots, <EntityView>, <DataTable>, <WidgetCard>): each answers for its contrast and
// colours the way a primitive does. Each id comes with text the story must show, so a page that rendered nothing can't pass trivially,
// and, for a story that colours something once a chunk has loaded (code's syntax colours), what must be on screen before it's measured.
type CompositeStory = { id: string; mustShow: string; waitFor?: string }
const COMPOSITE_STORIES: CompositeStory[] = [
  // Every Button variant: the link one reads in --link, never the accent.
  { id: 'ui-button--variants', mustShow: 'Secondary' },
  // A section accent's card beside the app's own colour, and one that keeps it inside.
  { id: 'app-accent--cards', mustShow: 'Kept' },
  // A value against named marks: the track, band, pin, ticks and labels,
  // full and dropped to their values, and the empty scale.
  { id: 'app-markedscale--on-a-card', mustShow: 'Heating on' },
  { id: 'app-markedscale--edges', mustShow: 'Crowded marks' },
  // The dialogs and feedback standard: every toast tone held open,
  // a delete's confirm, and an action's error, a job's lines and the
  // offline bar together.
  { id: 'ui-toast--all-tones', mustShow: 'Deleted Harbor Light' },
  { id: 'app-deleteaction--open', mustShow: 'It goes to Deleted, and Restore brings it back.' },
  { id: 'app-feedback--all-states', mustShow: 'Checked 12 · 2 deals' },
  // A delete that asks a reason: its field, label and hint.
  { id: 'app-deleteaction--open-with-reason', mustShow: 'Kept with its history.' },
  // The record's empty value as an app draws it: the dash, words.
  { id: 'app-emptytext--places', mustShow: 'No budget yet' },
  // Invalid fields with their typed values, on a card.
  { id: 'ui-input--invalid-with-values', mustShow: "That code didn't match" },
  // A settings page: its groups, rows of controls, the palette's tiles, a
  // list to order, a framed table under the card, and without the pickers.
  { id: 'app-changepasswordform--default', mustShow: 'Confirm New Password' },
  { id: 'app-settingspage--default', mustShow: 'Text Size' },
  { id: 'app-settingspage--below-rows', mustShow: 'Up to five, in this order.' },
  { id: 'app-settingspage--with-table', mustShow: 'Suggest Labels' },
  { id: 'app-settingspage--no-picker', mustShow: 'Text Size' },
  // A guide page: the opening steps, groups, pictures, a table, On This
  // Page beside the text, and "New here?" on an overview.
  { id: 'app-guidepage--default', mustShow: 'Make a List' },
  { id: 'app-guidepage--no-pictures', mustShow: 'Skip Recent' },
  { id: 'app-guidepage--groups-only', mustShow: 'Sharing a List' },
  { id: 'app-guidepage--pointer', mustShow: 'New here? The guide shows what it does.' },
  { id: 'app-markdown--default', mustShow: 'Measure twice, cut once.' },
  // One-line values (`inline`) in a table's cells and a card's lines.
  { id: 'app-markdown--inline', mustShow: 'Waiting on the landlord' },
  { id: 'app-richtexteditor--default', mustShow: 'Measure twice, cut once.' },
  // Code blocks in every syntax colour (each loads the grammars first), edited, read-only and read.
  { id: 'app-markdown--code', mustShow: 'Some code to read.', waitFor: '.text-syntax-attribute' },
  { id: 'app-richtexteditor--code', mustShow: 'Some code to read.', waitFor: '.ProseMirror .text-syntax-attribute' },
  // Page links read and edited (removed, Restore), and PageTrail folded.
  { id: 'app-pagelinks--read', mustShow: 'Lost notes' },
  { id: 'app-pagelinks--edit', mustShow: 'Type / and pick Page' },
  { id: 'app-pagelinks--trail', mustShow: 'Five levels deep, narrow' },
  { id: 'app-richtexteditor--features', mustShow: 'characters over the limit' },
  { id: 'app-stagecircle--default', mustShow: 'In progress' },
  // A controls legend (keycaps, what each does) and every pad glyph in
  // both letter sets, on the page and on a dark stage.
  { id: 'app-controls--controls', mustShow: 'Back to zero' },
  { id: 'app-controls--glyphs', mustShow: 'On the dark stage' },
  { id: 'app-banners--default', mustShow: 'Dev data:' },
  { id: 'patterns-cellpatterns--pressed-icon-in-a-cell', mustShow: 'Bookshelf' },
  { id: 'patterns-cellpatterns--icons-with-one-tooltip', mustShow: 'Standing mat' },
  { id: 'patterns-cellpatterns--dependency-list', mustShow: '2 holds' },
  { id: 'app-countlink--default', mustShow: 'Move house' },
  { id: 'app-countlink--in-a-table', mustShow: 'Shed' },
  // <ColorSwatch>: a stored colour beside its name, its ring on every surface.
  { id: 'app-colorswatch--default', mustShow: 'On a muted surface' },
  { id: 'app-colorswatch--invalid-and-missing', mustShow: 'Typed wrong' },
  { id: 'app-colorswatch--in-a-badge', mustShow: 'secondary' },
  { id: 'app-colorswatch--in-a-table', mustShow: 'Errands' },
  { id: 'app-colorswatch--long-name', mustShow: 'A name longer than its column' },
  // <ColorField>: a stored colour on a form, its swatches as one radio group and Custom.
  { id: 'app-colorfield--default', mustShow: 'Calendar Colour' },
  { id: 'app-colorfield--own-colors', mustShow: 'Terracotta' },
  { id: 'app-colorfield--invalid', mustShow: 'That colour is taken by another label' },
  // <RatingInput>: stars to click, every state on a card, and inPlace.rating in a record's rail and rows.
  { id: 'app-ratinginput--default', mustShow: 'Locked' },
  { id: 'app-ratinginput--in-a-record', mustShow: 'My Rating' },
  { id: 'app-emojifield--default', mustShow: 'Routine Emoji' },
  { id: 'app-emojifield--open', mustShow: 'Smileys and Emotion' },
  // Emoji as Noto's pictures, and EmojiTile's filled and dashed tiles.
  { id: 'app-emoji--pictures', mustShow: 'Walk the dog' },
  { id: 'app-emoji--tiles', mustShow: 'Call the plumber' },
  // IconField closed and open: the grid and the line naming the icon.
  { id: 'app-iconfield--default', mustShow: 'Place Icon' },
  { id: 'app-iconfield--open', mustShow: 'Computer' },
  // The toggle group: picked, not picked, joined, disabled and invalid.
  { id: 'ui-togglegroup--default', mustShow: 'Morning' },
  // PillFilter with a lead before some labels.
  { id: 'app-pillfilter--with-leads', mustShow: 'Science' },
  // <Board>: a list as columns of cards, every app's second view of a list.
  { id: 'app-board--default', mustShow: 'Repaint the fence' },
  { id: 'app-board--empty-columns', mustShow: 'No planned projects' },
  { id: 'app-board--states', mustShow: 'No projects yet' },
  // An ordered board with the ⋯ menu, a grouped column (one group folded), and the header's slots.
  { id: 'app-board--ordered', mustShow: 'Show 2 More' },
  { id: 'app-board--grouped', mustShow: 'Someday 4' },
  { id: 'app-board--slots', mustShow: '1 waiting on parts' },
  // <SpinWheel>: its slices' fills and labels, a picked and a tinted slice, the empty wheel.
  { id: 'app-spinwheel--default', mustShow: 'Spin to pick what to do next.' },
  { id: 'app-spinwheel--all-states', mustShow: 'No items yet' },
  // <FillInQueue>: the progress, the choices (a suggestion dashed), the buttons, every state.
  { id: 'app-fillinqueue--default', mustShow: 'Repaint the fence' },
  { id: 'app-fillinqueue--states', mustShow: 'Every project has an effort' },
  // FillInField's rows by kind (money with a suggestion, a date, a long list), and a record's group.
  { id: 'app-fillinqueue--fields', mustShow: 'New desk chair' },
  { id: 'patterns-categoricalcolour--default', mustShow: 'On a card' },
  // The heat scale's five steps as fills and as cells holding their own text.
  { id: 'patterns-heatscale--default', mustShow: 'On a card' },
  // Every slot's depth ramp, as fills and as cells holding their own text.
  { id: 'patterns-depthramps--default', mustShow: 'On a card' },
  // Each theme's ramps beside its muted greys, under simulated colour vision.
  { id: 'patterns-depthramps--side-by-side', mustShow: 'Deuteranopia (simulated)' },
  // The edit-in-place presets at rest: a money value, a select's badge, a
  // reference, a pair read as one, links by label and by host.
  { id: 'app-editinplacepresets--presets', mustShow: '$1,234.56' },
  { id: 'app-editinplacepresets--fields-as-one', mustShow: 'Hours and Budget' },
  { id: 'app-editinplacepresets--links', mustShow: 'docs.example.com' },
  // A list in place under group headings, and its filter beside it.
  { id: 'app-editablelist--grouped-and-filtered', mustShow: 'By room' },
  { id: 'app-editablelist--folding-groups', mustShow: 'Market list' },
  // A record open in a dialog over its list, and the dialog's loading and not-found states.
  { id: 'app-recorddialog--open', mustShow: 'after a dry day' },
  { id: 'app-recorddialog--loading', mustShow: 'Open Full Page' },
  { id: 'app-recorddialog--not-found', mustShow: 'Back to Projects' },
  { id: 'app-recorddialog--dialog-only-deep-link', mustShow: 'after a dry day' },
  // A list at its own path (`listPath`) with a record open over it, and a sub-record over its parent's page.
  { id: 'app-recorddialog--list-at-its-own-path-open', mustShow: 'after a dry day' },
  { id: 'app-recorddialog--sub-record-open', mustShow: 'Sand the boards' },
  // A new record's form over its list (`newPath`), and a record's rail beside it at 1,120px.
  { id: 'app-recorddialog--new-record-open', mustShow: 'Add Project' },
  { id: 'app-recorddialog--rail-beside', mustShow: 'after a dry day' },
  // FormDialog: open, and with a failed save's Notice.
  { id: 'app-formdialog--default', mustShow: 'Add Book' },
  { id: 'app-formdialog--failed-save', mustShow: "Couldn't add the book" },
  // EntityForm in the form standard: rows by size, required marks, a status's badge,
  // sections as cards, and a failed save's Notice.
  { id: 'app-entityform--default', mustShow: 'Add Book' },
  { id: 'app-entityform--sections', mustShow: 'What It Is' },
  { id: 'app-entityform--failed-save', mustShow: "Couldn't add the book" },
  // FormField in an EntityForm given only `form`: labels, a hint, required marks.
  { id: 'app-formfield--bound-form', mustShow: 'Add Book' },
  // The record standard: the Details tab's record (a status mark in
  // the header, the strip as wide as its numbers, a box beside Notes), the
  // facts in the column, every status kind on the page, a card and a table,
  // a tiny record's card dialog, and choice fields two to a row.
  { id: 'app-entityview--details-tab', mustShow: 'Packing' },
  // More tabs than a phone's row holds, the row faded at its edge.
  { id: 'app-entityview--many-tabs', mustShow: 'Shelf bracket' },
  { id: 'app-entityview--details-in-the-column', mustShow: 'No follow-ups' },
  { id: 'app-statusmark--all-kinds', mustShow: 'Renew the permit' },
  // A kind's icon alone, decorative and named, and icon-only marks with their legend.
  { id: 'app-statusmark--icon-alone', mustShow: 'Named icons on a card' },
  { id: 'app-statusmark--icon-only-with-legend', mustShow: 'The key on a card' },
  { id: 'app-recorddialog--card', mustShow: 'Display Order' },
  // A record with tabs in the dialog, its 3B tab bar and counts.
  { id: 'app-recorddialog--tabs-open', mustShow: 'Open Full Page' },
  { id: 'app-formcontrols--choice-pairs', mustShow: 'Coats' },
  // A status as a choice, its kinds' icons coloured, one picked in the theme colour.
  { id: 'app-formcontrols--status-choices', mustShow: 'Status choices on a card' },
  // The same kinds on OptionSelect, a status of five or more, on the page and a card.
  { id: 'app-formcontrols--status-selects', mustShow: 'Status selects on a card' },
  // MultiChoice with OptionSelect's options: kind and plain icons on chips, a summary and (open) the list.
  { id: 'app-formcontrols--status-multi-choices', mustShow: 'Status multi choices on a card' },
  // A narrow MultiChoice filter's summary, cut off beside an Input.
  { id: 'app-formcontrols--narrow-filters', mustShow: 'Shelf:' },
  // EntityView's facts rail; the harness's desktop width draws it beside the tabs.
  { id: 'app-entityview--facts-rail', mustShow: 'Sam Example' },
  // Page width wide: the record fills the page, the rail stays 300px.
  { id: 'app-entityview--page-wide', mustShow: 'Sam Example' },
  // Several items in a fact, each marked by its kind's icon or a bullet.
  { id: 'app-factlist--links-box', mustShow: 'Moving day, the second weekend' },
  // An app's own boxes: links drawn by the items, a removed record, meta lines, end slots, an empty line.
  { id: 'app-factlist--own-box', mustShow: 'No prints yet.' },
  { id: 'app-entityview--facts-rail-only', mustShow: 'Not booked' },
  // Cards and no tabs: the rail level with the first card.
  { id: 'app-entityview--facts-rail-no-tabs', mustShow: 'Not booked' },
  // The status first with its action and hint, badges with icons, an editable strip.
  { id: 'app-entityview--facts-rail-status', mustShow: 'Close…' },
  // The status fact as its icon alone, beside one with its word.
  { id: 'app-entityview--facts-rail-status-icon', mustShow: 'Halfway' },
  // Long values in the rail, wrapped rather than cut; the Emoji fact as Noto's picture.
  { id: 'app-entityview--facts-rail-long', mustShow: 'Somewhat interested' },
  { id: 'app-entityview--facts-rail-long-in-a-dialog', mustShow: 'Fix the leaking tap' },
  // A confirm (420px) and the discard prompt.
  { id: 'ui-dialog--confirm', mustShow: "This can't be undone." },
  { id: 'ui-dialog--discard-prompt', mustShow: 'What you typed will be lost.' },
  { id: 'app-entityview--column', mustShow: 'Measure twice, cut once.' },
  { id: 'app-entityview--rail', mustShow: 'Measure twice, cut once.' },
  { id: 'app-entityview--rail-main-first', mustShow: 'Measure twice, cut once.' },
  // A record's trail above its title, outside AppShell.
  { id: 'app-entityview--record-trail', mustShow: 'Timber and sheet goods' },
  { id: 'app-entityview--lists', mustShow: 'Return the keys' },
  { id: 'app-entityview--autosave', mustShow: 'Moving to the third floor.' },
  // A page of the app's own editing in place (EditInPlaceScope): one note, and two in one scope.
  { id: 'app-editinplacescope--note', mustShow: 'Milk, eggs and bread.' },
  { id: 'app-editinplacescope--two-notes', mustShow: 'Milk, eggs and bread.' },
  { id: 'app-editinplacescope--note-tabs', mustShow: 'Milk, eggs and bread.' },
  { id: 'app-editinplacescope--kept-place', mustShow: 'Line 60 of a note longer than the screen.' },
  { id: 'app-editinplacescope--placed-status', mustShow: 'Updated just now' },
  { id: 'app-editinplacescope--filled-note', mustShow: 'Pack the shared shelves first.' },
  { id: 'app-editinplacescope--filled-page', mustShow: 'Milk, eggs and bread.' },
  { id: 'app-editinplacescope--filled-long-page', mustShow: 'Line 60 of a note longer than the screen.' },
  { id: 'app-editinplacescope--filled-long-page-end', mustShow: 'Footer block' },
  { id: 'app-editinplacescope--leaving-note', mustShow: 'Answer Held Save' },
  { id: 'app-entityview--print-notes', mustShow: 'Climbing the stairs' },
  // A note's page with its Print icon, PrintNotes in words, and printing
  // from a menu item (usePrintNotes).
  { id: 'app-printnotes--note', mustShow: 'Things for the weekend.' },
  { id: 'app-printnotes--sections', mustShow: 'Print Notes' },
  { id: 'app-printnotes--from-a-menu', mustShow: 'Oat milk' },
  // A notice across the page and a source credit under both columns.
  { id: 'app-entityview--notice-and-footer', mustShow: 'Data from' },
  // Tabs over the main column, in both layouts: the line list, its
  // selected and muted tabs; a mark and an avatar left of the title; rail
  // labels beside their values.
  { id: 'app-entityview--tabs', mustShow: 'Empty the shared shelves first.' },
  { id: 'app-entityview--tabs-column', mustShow: 'Empty the shared shelves first.' },
  { id: 'app-entityview--leading', mustShow: 'Facilities lead, third floor' },
  { id: 'app-entityview--leading-mark', mustShow: 'Measure twice, cut once.' },
  // The page standards' small parts: several values in a cell (+N), a list's
  // header, a record's timeline, what needs you, how fresh a number is, and a
  // part with nothing yet.
  { id: 'app-valuelist--default', mustShow: 'Example capsule B' },
  { id: 'app-valuelist--icons', mustShow: '+1' },
  { id: 'app-listheader--default', mustShow: 'Change log' },
  { id: 'app-listheader--showing-deleted', mustShow: 'Back to the List' },
  { id: 'app-listheader--siblings', mustShow: 'Cuttings' },
  { id: 'app-timeline--default', mustShow: 'Show All 7' },
  { id: 'app-timeline--in-a-narrow-card', mustShow: 'Show All 7' },
  { id: 'app-timeline--few-entries', mustShow: 'Nothing yet' },
  // A record's changes on the timeline: struck-through old values, a chat's
  // and a removed account's changes, a long one behind Show, the empty state.
  { id: 'app-changehistory--default', mustShow: 'Show All 7' },
  { id: 'app-changehistory--phone', mustShow: 'via an AI chat' },
  { id: 'app-changehistory--few-and-empty', mustShow: 'No changes logged yet' },
  { id: 'app-equalitems--cards', mustShow: 'Best value' },
  { id: 'app-equalitems--table-look', mustShow: 'Best value' },
  { id: 'app-equalitems--featured', mustShow: 'Over budget' },
  { id: 'app-equalitems--panels', mustShow: 'Best value' },
  { id: 'app-equalitems--stepper', mustShow: 'Two harder days a week' },
  { id: 'app-equalitems--long-titles', mustShow: 'Long titles, panels' },
  { id: 'app-equalitems--no-fields', mustShow: 'No fields, panels' },
  { id: 'app-equalitems--one-item', mustShow: 'One item, panels' },
  { id: 'app-equalitems--seven-items', mustShow: 'Seven items, panels' },
  { id: 'app-equalitems--content-and-actions', mustShow: 'Stores, panels' },
  { id: 'app-needsyou--default', mustShow: 'Needs you today' },
  { id: 'app-freshness--default', mustShow: 'Projection from' },
  { id: 'app-partempty--default', mustShow: 'Add the first line' },
  { id: 'app-partempty--in-widget-cards', mustShow: 'Add the first line' },
  // The overview standard: tiles with a part's detail open, a part
  // loading and failing, and the hub's card in the same anatomy.
  { id: 'app-overviewpage--default', mustShow: 'Everyday account' },
  { id: 'app-overviewpage--states', mustShow: "Couldn't reach the server." },
  { id: 'app-overviewpage--card-anatomy', mustShow: 'Add a plan' },
  { id: 'app-entityview--rail-fields-stacked', mustShow: 'No budget yet' },
  // The record standard: badges on the title's line, Print notes and
  // Delete as icons, the strip's icons, folded empties and the dash.
  { id: 'app-entityview--record-standard', mustShow: 'Timber and sheet goods' },
  { id: 'app-entityview--record-standard-long-title', mustShow: 'far side of the river' },
  { id: 'app-entityview--record-standard-editable-title', mustShow: 'Dr. Example' },
  { id: 'app-entityview--record-standard-editable-long-title', mustShow: 'far side of the river' },
  // <Notice>: every tone's wash, on the page and on a card.
  { id: 'app-notice--default', mustShow: 'This record is read-only.' },
  // A plain date on a form, required and optional.
  { id: 'app-datefield--default', mustShow: 'No due date' },
  // Every date calendar's control, with weeks from Monday and from Sunday (open ones: e2e/week-start.spec.ts).
  { id: 'app-datefield--every-calendar', mustShow: 'File the return' },
  { id: 'app-datefield--weeks-from-sunday', mustShow: 'File the return' },
  // Quick picks over the calendar (open: e2e/date-field.spec.ts).
  { id: 'app-datefield--quick-picks', mustShow: 'No start date' },
  // Date filters while off: "Any Due Date", and no doubled "Date" for a label ending in it.
  { id: 'app-datefield--filter-date-labels', mustShow: 'Any Start Date' },
  // The form standard's controls: choice buttons, typed dates, a
  // reference with Create, a long multi-pick, and a record's rows edited in place.
  { id: 'app-datefield--typed', mustShow: '2026-09-02' },
  { id: 'app-formcontrols--form', mustShow: 'Show All 40' },
  { id: 'app-formcontrols--edit-in-place', mustShow: 'The Quiet Harbour' },
  // A month and day with no year: set, empty and a stored value refused,
  // open on its days and on its months, and edited in place on a view.
  { id: 'app-monthdayfield--default', mustShow: 'No end day' },
  { id: 'app-monthdayfield--open-on-days', mustShow: 'March' },
  { id: 'app-monthdayfield--open-on-months', mustShow: 'Month' },
  { id: 'app-monthdayfield--edit-in-place', mustShow: 'Nov 1' },
  // How something repeats: presets pressed and not, a preview's label
  // and next dates, a refusal; on a form, in place, and as list cells.
  { id: 'app-recurrencefield--default', mustShow: 'Every 2nd Tue at 9:00 AM' },
  { id: 'app-recurrencefield--in-form', mustShow: 'Save Chore' },
  { id: 'app-recurrencefield--edit-in-place', mustShow: 'Every 2nd Tue at 9:00 AM' },
  { id: 'app-recurrencefield--list-cells', mustShow: 'Every last day of the month at 9:00 AM' },
  // With no times and weeks from Sunday: dates only, WKST=SU's rules.
  { id: 'app-recurrencefield--dates-only', mustShow: 'Sun, Nov 15' },
  // A quick add's line: reads marked in the box and shown as chips, the app's chips after.
  { id: 'app-quickaddinput--default', mustShow: 'Every other week on Mon after done' },
  { id: 'app-quickaddinput--lines', mustShow: 'Every Mon and Thu' },
  { id: 'app-quickaddinput--given-back', mustShow: 'Sun, Nov 22' },
  { id: 'app-quickaddinput--empty', mustShow: 'a few letters are enough' },
  // A month of days with the app's items: titles, a folded count, the picked day's list; weeks from Sunday; loading, empty, error.
  { id: 'app-monthcalendar--default', mustShow: 'Holiday dinner' },
  { id: 'app-monthcalendar--weeks-from-sunday', mustShow: 'Book club' },
  { id: 'app-monthcalendar--states', mustShow: 'Nothing this month' },
  { id: 'app-monthcalendar--opens-dialog', mustShow: 'Book club' },
  // One image on a record: every look of ImageField, and on a form.
  { id: 'app-imagefield--all-looks', mustShow: 'Add a photo of the plant.' },
  { id: 'app-imagefield--default', mustShow: 'Edit Plant' },
  // Images in written text, and the editor that uploads them (its Image button).
  { id: 'app-markdown--images', mustShow: 'A view of the yard:' },
  { id: 'app-richtexteditor--image-uploads', mustShow: 'Paste or drop a photo here.' },
  // A picture kept at a width, edited and read.
  { id: 'app-richtexteditor--image-widths', mustShow: 'A small photo:' },
  // The editor with its Image and Full Screen buttons left off.
  { id: 'app-richtexteditor--buttons-left-off', mustShow: 'Full Screen alone on the strip.' },
  // Written text under a page's h1 and a section's h2 (headingLevel), and
  // a wide table's box, a named tab stop while it scrolls.
  { id: 'app-markdown--heading-levels', mustShow: 'A page of notes' },
  { id: 'app-markdown--wide-table', mustShow: 'A table that scrolls sideways:' },
  { id: 'app-richtexteditor--heading-levels', mustShow: 'A form with notes' },
  { id: 'app-richtexteditor--wide-table', mustShow: 'wideTable' },
  { id: 'app-markdown--folding', mustShow: 'Fold All' },
  // The outline in a sheet, closed: the buttons that open it.
  { id: 'app-markdown--folding-sheet', mustShow: 'Headings Below' },
  // Task items ticked where they are read: checkboxes, nested and in a callout.
  { id: 'app-markdown--tickable-tasks', mustShow: '2/7 done' },
  { id: 'app-richtexteditor--folding', mustShow: 'Fold All' },
  // The outline in a sheet beside an editor, closed: the buttons that open it.
  { id: 'app-richtexteditor--folding-sheet', mustShow: 'Headings Below' },
  // The editor starting, a note to Tab in, and spaces at a line's start.
  { id: 'app-richtexteditor--starting', mustShow: 'Then the desks, then the chairs.' },
  { id: 'app-richtexteditor--tab-stays', mustShow: 'Another' },
  { id: 'app-richtexteditor--spaces', mustShow: 'escaped start.' },
  { id: 'app-richtexteditor--next-editor', mustShow: 'keys on the page' },
  // Allow reminders in every state, on a card.
  { id: 'app-allowreminders--default', mustShow: 'Reminders are on for this device.' },
  // The notification settings' rows: the switch in each status, Send a
  // Test's answers, and the device list's four states and its rows.
  { id: 'app-notificationsettings--default', mustShow: 'This Device' },
  { id: 'app-notificationsettings--this-device', mustShow: 'This app’s server doesn’t send notifications yet.' },
  { id: 'app-notificationsettings--test-sent', mustShow: 'Sent. It should arrive in a few seconds.' },
  { id: 'app-notificationsettings--test-off', mustShow: 'Turn on notifications for this device first.' },
  { id: 'app-notificationsettings--test-rate-limited', mustShow: 'Wait 42 seconds and try again.' },
  { id: 'app-notificationsettings--test-gone', mustShow: 'Turn it off and on again.' },
  { id: 'app-notificationsettings--test-failed', mustShow: 'Try again later.' },
  { id: 'app-notificationsettings--devices-loading', mustShow: 'Devices' },
  { id: 'app-notificationsettings--devices-empty', mustShow: 'No devices get notifications yet.' },
  { id: 'app-notificationsettings--devices-error', mustShow: 'Try Again' },
  { id: 'app-notificationsettings--devices-unavailable', mustShow: 'This app’s server doesn’t send notifications yet.' },
  { id: 'app-notificationsettings--devices-one', mustShow: 'iPhone, Home Screen app' },
  { id: 'app-notificationsettings--devices-many', mustShow: 'Unknown device' },
  { id: 'app-datatable--content-width', mustShow: 'Finance' },
  { id: 'app-datatable--edit-in-the-rows', mustShow: 'Finance' },
  { id: 'app-datatable--grouped', mustShow: 'Earlier This Week' },
  // Group headings pinned while scrolling: columns that fit, no header row, wide.
  { id: 'app-datatable--sticky-groups', mustShow: 'Thursday' },
  { id: 'app-datatable--sticky-groups-no-header', mustShow: 'Thursday' },
  { id: 'app-datatable--sticky-groups-wide', mustShow: 'Thursday' },
  { id: 'app-datatable--sticky-groups-below-a-bar', mustShow: 'Thursday' },
  { id: 'app-datatable--sticky-groups-wide-below-a-bar', mustShow: 'Thursday' },
  { id: 'app-datatable--sticky-groups-framed', mustShow: 'Thursday' },
  { id: 'app-datatable--sticky-groups-framed-below-a-bar', mustShow: 'Thursday' },
  // DataTable's card layouts: a feed's grid and compact list under
  // day headings, and covers with a round Read button and a placeholder.
  { id: 'app-datatable-layouts--feed', mustShow: 'Earlier This Week' },
  { id: 'app-datatable-layouts--feed-grid', mustShow: 'Earlier This Week' },
  { id: 'app-datatable-layouts--feed-compact', mustShow: 'Earlier This Week' },
  { id: 'app-datatable-layouts--covers', mustShow: 'Harbour Lights' },
  { id: 'app-datatable--grouped-no-matches', mustShow: 'No text items' },
  // A highlighted row's wash, with muted text inside it.
  { id: 'app-datatable--highlighted', mustShow: 'Health' },
  { id: 'app-datatable--highlighted-hand-built', mustShow: 'Health' },
  // A list's look: no stripes, content width, Notes cut to one
  // line, the rows-per-page menu; and the striped, full-width opt-ins.
  { id: 'app-datatable--list-look', mustShow: '1–50 of 120' },
  { id: 'app-datatable--list-look-in-rows', mustShow: '1–50 of 120' },
  { id: 'app-datatable--list-look-striped', mustShow: '1–50 of 120' },
  { id: 'app-datatable--title-column', mustShow: 'Shoes for the long walks' },
  { id: 'app-datatable--title-column-wrap', mustShow: 'Shoes for the long walks' },
  { id: 'app-datatable--title-column-fill', mustShow: 'Shoes for the long walks' },
  // A list of sub-records, and one whose items open to edit, with Duplicate.
  { id: 'app-listeditor--default', mustShow: 'Pack for the trip' },
  { id: 'app-listeditor--rows-that-open', mustShow: 'Romanian deadlift' },
  // A totals row under the columns it adds up, a pinned label.
  { id: 'app-datatable--totals', mustShow: 'Total · 8 items' },
  // The Group menu at None, rows grouped by a multi-value field (folding
  // headings, counts, summaries), the list with a detail panel, and a
  // record's goal and key numbers in its header.
  // The table tools: views, FilterBar, Columns, row actions, a capped related list.
  { id: 'app-datatable-tools--list-tools', mustShow: 'Needs a look' },
  { id: 'app-datatable-tools--list-tools-filtered', mustShow: 'Status: Thriving' },
  { id: 'app-datatable-tools--phone-row-lead', mustShow: 'Needs a look' },
  // A search's rows: the line that matched under the name, the words marked in it, in the name and in the highlighted row.
  { id: 'app-datatable-title-line--search', mustShow: 'Harbor walk' },
  { id: 'app-datatable-title-line--marked', mustShow: 'Take the early' },
  { id: 'app-datatable-tools--related', mustShow: 'View All 19' },
  { id: 'app-datatable-tools--framed', mustShow: 'Seeds' },
  // Views that fill the filters: the default view's statuses in the Status filter.
  { id: 'app-datatable-tools--views-fill-filters', mustShow: 'Needs Water' },
  // A date filter a view fills: the Due filter behind Filters, and its chip.
  { id: 'app-datatable-tools--date-views', mustShow: 'Repot the fig' },
  { id: 'app-datatable-tools--date-views-overdue', mustShow: 'Due: Before today' },
  { id: 'app-datatable-tools--more-views', mustShow: 'More Views' },
  { id: 'app-datatable-tools--view-groups', mustShow: 'Save View' },
  { id: 'app-datatable-tools--one-hook', mustShow: 'Query changes' },
  { id: 'app-datatable-tools--one-hook-filtered', mustShow: 'Status: Watch' },
  { id: 'app-datatable-tools--one-hook-default-view', mustShow: 'No plants yet' },
  // A list's header as wide as its framed table.
  { id: 'app-datatable-tools--header-at-table-edge', mustShow: 'New Plant' },
  { id: 'app-datatable-grouping--chores', mustShow: 'Descale the kettle' },
  { id: 'app-datatable-grouping--chores-by-area', mustShow: 'No area' },
  { id: 'app-datatable-grouping--chores-with-panel', mustShow: 'Descale the kettle' },
  { id: 'app-entityview--header-slots', mustShow: 'Boxes packed' },
  // Cell pattern 9's step bar and star, and pattern 13's ring.
  { id: 'patterns-scales--default', mustShow: 'On a card' },
  { id: 'app-appshell--sections', mustShow: 'Page at /projects/categories/2' },
  { id: 'app-appshell--flat', mustShow: 'Page at /projects/7' },
  // A page asking for 12px at a phone's sides (usePagePadding).
  { id: 'app-appshell--compact-padding', mustShow: "12px from a phone's edges" },
  // Sections that fold, open and folded.
  { id: 'app-appshell--collapsible', mustShow: 'Page at /projects/categories/2' },
  { id: 'app-appshell--version', mustShow: 'Version 3655449 · PR #139' },
  // An entry opening a list on a saved view, and a record's view in the shell.
  { id: 'app-appshell--saved-view', mustShow: 'Page at /reading?status=unread&sort=title:asc' },
  { id: 'app-appshell--with-view', mustShow: 'Pat Owner' },
  // The app's logo beside its title, and alone on the rail.
  { id: 'app-appshell--with-logo', mustShow: 'Page at /projects/7' },
  { id: 'app-appshell--with-logo-rail', mustShow: 'Page at /projects/7' },
  // A module's pages under its entry, open, and on the rail.
  { id: 'app-appshell--nested', mustShow: 'Page at /media/channels/3' },
  { id: 'app-appshell--nested-rail', mustShow: 'Page at /media/channels/3' },
  // The navigation standard: headings, the current entry's bar, counts and a Tools section at the foot, open and on the rail.
  { id: 'app-appshell--standard', mustShow: 'Page at /finance/accounts/3' },
  { id: 'app-appshell--standard-rail', mustShow: 'Page at /finance/accounts/3' },
  // A bare shell (frame="bare"): the page alone, with its own Log Out and version.
  { id: 'app-appshell--bare', mustShow: 'Page at /projects/7' },
  // The box that asks for an ended sign-in, over the page in both frames.
  { id: 'app-signinended--full', mustShow: 'Your Sign-In Ended' },
  { id: 'app-signinended--bare', mustShow: 'Your Sign-In Ended' },
  // The sidebar as icon tiles (#6C, navLook), and on the rail.
  { id: 'app-appshell--standard-tiles', mustShow: 'Page at /finance/accounts/3' },
  { id: 'app-appshell--standard-tiles-rail', mustShow: 'Page at /finance/accounts/3' },
  { id: 'app-appshell--standard-trail', mustShow: 'Bills and the paycheck' },
  { id: 'app-appshell--standard-search', mustShow: 'Page at /finance/budget' },
  // A lapsed sign-in at a proxy in front of the app (kind proxy_auth):
  // Sign In Again, full size, in a widget and on a module card.
  { id: 'app-errorstate--sign-in-again', mustShow: 'Ready to Start' },
  { id: 'app-widgetcard--default', mustShow: 'Fix the gate latch' },
  { id: 'app-widgetcard--all-states', mustShow: 'Nothing on hold' },
  // A card titled with an outside service's mark.
  { id: 'app-widgetcard--brand-mark', mustShow: 'Timber stains compared' },
  // A value over time against a target, every state.
  { id: 'app-linechart--default', mustShow: 'Standing desk' },
  { id: 'app-linechart--all-states', mustShow: 'No points yet' },
  // The target's label kept clear of the latest value's on short plots.
  { id: 'app-linechart--near-target', mustShow: 'Shares held' },
  // Several series on one plot with the legend, and dashed projections against a target.
  { id: 'app-multilinechart--default', mustShow: 'Owed' },
  { id: 'app-multilinechart--projections', mustShow: 'Low (4%)' },
  // Dated marks in lanes under the plot, and the lanes loading, empty, failed and as a picture.
  { id: 'app-multilinechart--lanes', mustShow: 'Promotions' },
  { id: 'app-multilinechart--lanes-every-state', mustShow: 'Nothing logged yet' },
  // StackedAreaChart: four bands stacked from zero with the legend; and loading, no points, one snapshot as a column, a shorter one.
  { id: 'app-stackedareachart--default', mustShow: 'US stocks' },
  { id: 'app-stackedareachart--all-states', mustShow: 'No points yet' },
  // Cards that fold to their header, one folded at rest.
  { id: 'app-widgetcard--collapsible', mustShow: 'Fix the gate latch' },
  // A folded card's value in each state, an accordion, and a hub's
  // Customize sheet, open.
  { id: 'app-widgetcard--folded-summary', mustShow: '3 ready' },
  { id: 'app-widgetcard--accordion', mustShow: 'Fix the gate latch' },
  { id: 'app-widgetlayoutsheet--open', mustShow: 'Customize This Page' },
  // <ModuleCard> is every hub's places: the band's 10% wash of each
  // slot under foreground text, the number, the note, the action, in
  // every state, and at compact.
  { id: 'app-modulecard--default', mustShow: 'beds planted' },
  { id: 'app-modulecard--all-states', mustShow: 'No slot: a plain band' },
  { id: 'app-modulecard--compact', mustShow: 'beds planted' },
  { id: 'app-modulecard--row', mustShow: 'beds planted' },
  { id: 'app-modulecard--row-states', mustShow: 'No slot: a plain band' },
  { id: 'app-modulecard--row-notes', mustShow: 'Home' },
  // <SessionView> is a timed screen's whole viewport: its header controls
  // and a timer's own (the big digits, the status line, a pressed toggle).
  { id: 'app-sessionview--timer', mustShow: '1:00' },
  // Its dark stage: dark inside the view in both app themes, the
  // lit time on the tone's glow, the quiet outline controls.
  { id: 'app-sessionview--dark-stage', mustShow: '1:00' },
  // <ImageViewer>: an image large on the dark stage in both app themes, its
  // counter, caption and an app's action, and the frame's failed state.
  { id: 'app-imageviewer--default', mustShow: 'Start From Here' },
  { id: 'app-imageviewer--failed', mustShow: 'This image couldn’t be loaded.' },
  // Every density, the primitives and DataTable in each (large and
  // extra-large are the ones that change their type and sizes).
  { id: 'patterns-density--primitives', mustShow: 'data-density="extra-large"' },
  { id: 'patterns-density--data-tables', mustShow: 'data-density="extra-large"' },
  { id: 'patterns-density--sidebars', mustShow: 'data-density="extra-large"' },
  { id: 'patterns-density--hub-cards', mustShow: 'data-density="extra-large"' },
]

// Stories whose glyphs carry meaning on their own: every <svg> in them must
// clear WCAG's 3:1 non-text minimum against the background behind it.
// axe measures text only, so without this an icon could fade below it
// unnoticed (a faint "off" state, a category slot in dark mode).
// A story whose glyphs are in a popup opens it first, and names what it
// opened (`shows`: a selector for it, `[data-open]` by default).
const GLYPH_STORIES: {
  id: string
  open?: (page: import('@playwright/test').Page) => Promise<void>
  shows?: string
  name?: string
}[] = [
  { id: 'app-stagecircle--default' },
  // Each status kind's icon (5B) on the page, a card and a table row,
  // and the header's on the Details tab's record.
  { id: 'app-statusmark--all-kinds' },
  { id: 'app-statusmark--icon-alone' },
  { id: 'app-statusmark--icon-only-with-legend' },
  // The same kinds' icons on ChoiceButtons, picked (the primary tint) and not, on the page and a card.
  { id: 'app-formcontrols--status-choices' },
  // OptionSelect's kind icons on the trigger, on the page and a card, and in its open list.
  { id: 'app-formcontrols--status-selects' },
  {
    id: 'app-formcontrols--status-selects',
    name: 'list open',
    open: (page) => page.getByTestId('status-selects-page').getByRole('combobox', { name: 'Stage' }).click(),
  },
  // MultiChoice's kind icons on its chips and summary, on the page and a card, and in its open list.
  { id: 'app-formcontrols--status-multi-choices' },
  {
    id: 'app-formcontrols--status-multi-choices',
    name: 'list open',
    open: (page) => page.getByTestId('status-multi-choices-page').getByRole('combobox', { name: 'Stages' }).click(),
  },
  // The facts rail's status icon and external-link mark on its card.
  { id: 'app-entityview--facts-rail' },
  // A list fact's kind icons and external-link mark.
  { id: 'app-factlist--links-box' },
  { id: 'app-factlist--own-box' },
  // The status's hint mark and the badges' icons in the rail.
  { id: 'app-entityview--facts-rail-status' },
  { id: 'app-entityview--facts-rail-status-icon' },
  { id: 'app-entityview--details-tab' },
  // Each toast's icon in its tone on the popover surface, and the
  // offline bar's, an action error's and a job's (the spinner and check).
  {
    id: 'ui-toast--all-tones',
    open: (page) => page.locator('[data-sonner-toast]').nth(4).waitFor(),
    shows: '[data-sonner-toaster]',
  },
  { id: 'app-feedback--all-states' },
  // The ring's arc, the step bar's filled steps, the star in each shape.
  { id: 'patterns-scales--default' },
  // RatingInput's empty stars and hearts, outlines in muted-foreground on a card.
  { id: 'app-ratinginput--default' },
  { id: 'app-banners--default' },
  // Each tone's icon on its own wash, and the source credit's link marks.
  { id: 'app-notice--default' },
  { id: 'app-entityview--notice-and-footer' },
  // The strip's concept icons, Print notes and Delete as icons, and the
  // folded empties' chevron.
  { id: 'app-entityview--record-standard' },
  // The bells on the button, in the on notice and the blocked one.
  { id: 'app-allowreminders--default' },
  // Send a Test's icon, and the device list's error icon.
  { id: 'app-notificationsettings--default' },
  { id: 'app-notificationsettings--devices-error' },
  { id: 'patterns-cellpatterns--pressed-icon-in-a-cell' },
  { id: 'patterns-cellpatterns--icons-with-one-tooltip' },
  // Every categorical slot, against the page and against a card.
  { id: 'patterns-categoricalcolour--default' },
  {
    id: 'patterns-cellpatterns--dependency-list',
    open: (page) => page.getByRole('button', { name: /^2 holds/ }).click(),
  },
  { id: 'ui-toggle--default' },
  // Sign In Again's icon, and the error icons beside it.
  { id: 'app-errorstate--sign-in-again' },
  // A widget's title icon, external-link mark and compact error icon.
  { id: 'app-widgetcard--all-states' },
  { id: 'app-widgetcard--brand-mark' },
  // A chart's line (info-text) and target (success-text) on a card.
  { id: 'app-linechart--default' },
  { id: 'app-linechart--all-states' },
  { id: 'app-linechart--near-target' },
  // Every series and legend swatch of MultiLineChart, solid and dashed, in its tone.
  { id: 'app-multilinechart--default' },
  { id: 'app-multilinechart--projections' },
  // Every lane's marks, round and square, in its tone.
  { id: 'app-multilinechart--lanes' },
  { id: 'app-multilinechart--lanes-every-state' },
  // Every band, segment and legend swatch of StackedAreaChart, in its categorical slot.
  { id: 'app-stackedareachart--default' },
  { id: 'app-stackedareachart--all-states' },
  // The fold chevrons.
  { id: 'app-widgetcard--collapsible' },
  // The accordion's chevrons, and the sheet's arrows.
  { id: 'app-widgetcard--accordion' },
  { id: 'app-widgetlayoutsheet--open' },
  // A summary line's chevron and the row's Move, Duplicate and Remove icons.
  { id: 'app-listeditor--rows-that-open' },
  // A place's slot-tinted icon on its own wash, the external mark, a brand
  // mark, and the error icon.
  { id: 'app-modulecard--default' },
  { id: 'app-modulecard--all-states' },
  // SessionView's header (Full screen, Close) and a timer's controls. It's
  // open on load, portaled to <body> like a popup.
  {
    id: 'app-sessionview--timer',
    open: (page) => page.getByRole('dialog', { name: 'Morning stretch' }).waitFor(),
    shows: '[data-slot=session-view]',
  },
  {
    id: 'app-sessionview--dark-stage',
    open: (page) => page.getByRole('dialog', { name: 'Morning stretch' }).waitFor(),
    shows: '[data-slot=session-view]',
  },
  // ImageViewer's Close and step buttons on the dark stage, and the failed
  // frame's icon.
  {
    id: 'app-imageviewer--default',
    open: (page) => page.getByRole('dialog', { name: 'Plates' }).waitFor(),
    shows: '[data-slot=image-viewer]',
  },
  {
    id: 'app-imageviewer--failed',
    open: (page) => page.getByRole('alert').waitFor(),
    shows: '[data-slot=image-viewer]',
  },
  // Category glyphs in DataTable rows at every density.
  { id: 'patterns-density--data-tables' },
  // ImageField's buttons and its empty tile, and the toolbar's Image button.
  { id: 'app-imagefield--all-looks' },
  { id: 'app-richtexteditor--image-uploads' },
  // A selected image's Description button, on the popover surface.
  {
    id: 'app-richtexteditor--image-uploads',
    name: 'image description button',
    open: (page) => page.getByRole('textbox', { name: 'described', exact: true }).locator('img[src]').first().click(),
    shows: '[data-slot=rich-text-image-button]',
  },
  // A selected picture's bar with its sizes (one pressed, Large off) and its edge's handle.
  {
    id: 'app-richtexteditor--image-widths',
    name: 'picture sizes',
    open: (page) => page.getByRole('textbox', { name: 'sized', exact: true }).locator('img[src]').first().click(),
    shows: '[data-slot=rich-text-image-button]',
  },
  // The rich-text toolbar's icons (the read-only editor's are disabled:
  // a disabled control is exempt, and its opacity isn't measured here).
  { id: 'app-richtexteditor--features' },
  // The floating toolbar's, over selected words, on the popover surface.
  {
    id: 'app-richtexteditor--features',
    name: 'floating toolbar',
    open: (page) =>
      page.getByRole('textbox', { name: 'formats', exact: true }).locator('p').first().dblclick({ position: { x: 8, y: 8 } }),
    shows: '[data-slot=rich-text-floating-toolbar]',
  },
  // Written text's: callout icons on their washes, task boxes, the
  // external-link mark (<Markdown>), and the callout kind buttons (the
  // editor), then the callout menu's kind icons on the popover surface.
  { id: 'app-markdown--default' },
  { id: 'app-richtexteditor--default' },
  {
    id: 'app-richtexteditor--features',
    name: 'callout menu',
    open: (page) => page.getByRole('button', { name: 'Note callout: change its kind' }).click(),
    shows: '[data-slot=dropdown-menu-content]',
  },
  // A table cell's menu (Shift+F10), its colour swatches included, on the popover surface.
  {
    id: 'app-richtexteditor--features',
    name: 'table menu',
    open: async (page) => {
      // The editor's own table, not the text shown while it loads.
      await page.locator('[data-fixture="table"] [contenteditable] td').first().click()
      await focusSettled(page)
      await page.keyboard.press('Shift+F10')
    },
    shows: '[data-slot=dropdown-menu-content]',
  },
  // The slash menu's, on the popover surface, one item highlighted.
  {
    id: 'app-richtexteditor--features',
    name: 'slash menu',
    open: async (page) => {
      await page.getByRole('textbox', { name: 'formats', exact: true }).locator('p').last().click()
      await focusSettled(page)
      await page.keyboard.press('ControlOrMeta+End')
      await page.keyboard.press('Enter')
      await page.keyboard.type('/')
    },
    shows: '[data-slot=rich-text-slash-menu]',
  },
]

// The densities that grow type and sizes, not only table rows.
const LARGE_DENSITIES = ['large', 'extra-large'] as const
type LargeDensity = (typeof LARGE_DENSITIES)[number]

function storyUrlById(id: string, theme: 'light' | 'dark', density?: LargeDensity) {
  const query = density ? `theme=${theme}&density=${density}` : `theme=${theme}`
  return `${HARNESS_URL}/story.html?id=${id}&${query}`
}

// The palettes (styles/theme.css, design-language.md "Palettes"): each
// forces its theme, so each runs once, in it: the four on top of the dark
// theme, Palm LCD on top of the light one.
const PALETTES = ['graphite-periwinkle', 'graphite-amber', 'graphite-silver', 'graphite-green', 'palm-lcd'] as const
type Palette = (typeof PALETTES)[number]
const paletteTheme = (palette: Palette) => (palette === 'palm-lcd' ? 'light' : 'dark')

function paletteUrl(id: string, palette: Palette) {
  return `${HARNESS_URL}/story.html?id=${id}&theme=${paletteTheme(palette)}&palette=${palette}`
}

async function expectPalette(page: import('@playwright/test').Page, palette: Palette) {
  if (paletteTheme(palette) === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
  else await expect(page.locator('html')).not.toHaveClass(/dark/)
  await expect(page.locator('html')).toHaveAttribute('data-palette', palette)
}

function storyUrl(name: string, theme: 'light' | 'dark') {
  return storyUrlById(`ui-${name}--default`, theme)
}

// The harness's story.html is an isolated component preview, not a full
// page — it has no <main>, no <h1>, and content isn't wrapped in a
// landmark by design. axe's page-structure rules exist to catch real
// pages missing this; on a story preview they're false positives, not a
// component defect (the old kitchen-sink test never hit this because it
// ran against the full /kitchen-sink page, which had both).
function analyzeStory(page: import('@playwright/test').Page) {
  return new AxeBuilder({ page })
    .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
    .analyze()
}

// Every fixture the harness has, in both themes, one test each: the list
// comes from the fixture files (`fixture-list.ts`), so a new state is swept
// the day it's added, with no list here to forget. A state named in
// COMPOSITE_STORIES or TONE_STORY_IDS also waits for its text (and its
// `waitFor`), so it can't pass on a page that rendered nothing yet.
const SWEEP_EXTRAS = new Map<string, { mustShow?: string; waitFor?: string }>([
  ...COMPOSITE_STORIES.map(({ id, mustShow, waitFor }) => [id, { mustShow, waitFor }] as const),
  ...TONE_STORY_IDS.map((id) => [id, { mustShow: 'outline-success' }] as const),
])

// States left out of the sweep, each with why. Empty is the goal.
const SWEEP_SKIP = new Map<string, string>([])

test.describe('every fixture has zero axe violations in both themes', () => {
  // The largest states (an open emoji grid, a 5,000-word note) take axe
  // longer than the default 30 s on a busy machine.
  test.describe.configure({ timeout: 90_000 })
  for (const { id } of listedFixtures) {
    if (SWEEP_SKIP.has(id)) continue
    const { mustShow, waitFor } = SWEEP_EXTRAS.get(id) ?? {}
    for (const theme of ['light', 'dark'] as const) {
      test(`${id} is accessible (${theme})`, async ({ page }) => {
        await page.goto(storyUrlById(id, theme))
        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
        await expect(page.getByText(/^No fixture with the id/)).toHaveCount(0)
        if (mustShow) await expect(page.getByText(mustShow).first()).toBeVisible()
        if (waitFor) await expect(page.locator(waitFor).first()).toBeVisible()
        // A lazy chunk (the editor, a code block's grammar) in before it's measured.
        await page.waitForLoadState('networkidle')
        const results = await analyzeStory(page)
        expect(results.violations).toEqual([])
      })
    }
  }
})

// The sweep's list is read from the files in Node; the harness's registry
// reads them in the browser. They must name the same states.
test('the sweep lists every fixture the harness has, and no other', async ({ page }) => {
  await page.goto(`${HARNESS_URL}/index.html`)
  const links = page.locator('a[href^="story.html?id="]')
  await expect(links.first()).toBeVisible()
  const hrefs = await links.evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href') ?? ''))
  const harness = hrefs.map((href) => new URLSearchParams(href.slice(href.indexOf('?'))).get('id')).sort()
  expect(listedFixtures.map(({ id }) => id).sort()).toEqual(harness)
  expect(new Set(harness).size).toBe(harness.length)
})

// The collapsed icon rail hides each group label with opacity and pulls it
// up over the group above (-mt-8). Invisible is not inert: without
// pointer-events-none, a second group's label swallows clicks on the last
// entry of the first. click() fails on "element intercepts pointer events".
test('collapsed sidebar: a second group label does not swallow clicks on the group above', async ({ page }) => {
  await page.goto(storyUrlById('ui-sidebar--collapsed-with-two-groups', 'light'))
  await page.getByRole('button', { name: 'Item two' }).click({ timeout: 5_000 })
  await expect(page.getByText('Clicked: Item two')).toBeVisible()
})

// Every primitive, composite and tone story again in each palette: a
// palette remaps the surfaces, text, accent and status shades, so each
// answers for its own contrast (the ratios beside its primitives in
// theme.css are what this re-measures against the rendered DOM).
test.describe('stories have zero axe violations in each palette', () => {
  const stories: { id: string; mustShow?: string; waitFor?: string }[] = [
    ...PRIMITIVES.map((name) => ({ id: `ui-${name}--default` })),
    ...COMPOSITE_STORIES,
    ...TONE_STORY_IDS.map((id) => ({ id, mustShow: 'outline-success' })),
  ]
  for (const palette of PALETTES) {
    for (const { id, mustShow, waitFor } of stories) {
      test(`${id} is accessible (${palette})`, async ({ page }) => {
        await page.goto(paletteUrl(id, palette))
        await expectPalette(page, palette)
        if (mustShow) await expect(page.getByText(mustShow).first()).toBeVisible()
        else await expect(page.locator('#root')).toBeVisible()
        if (waitFor) await expect(page.locator(waitFor).first()).toBeVisible()
        const results = await analyzeStory(page)
        expect(results.violations).toEqual([])
      })
    }
  }
})

// The large and extra-large densities change every primitive's type and
// size, so each primitive's own story runs again under each (data-density
// on <html>, the way an app sets it), in both themes.
for (const density of LARGE_DENSITIES) {
  test.describe(`primitive stories have zero axe violations at the ${density} density`, () => {
    for (const name of PRIMITIVES) {
      for (const theme of ['light', 'dark'] as const) {
        test(`${name} story is accessible at ${density} (${theme})`, async ({ page }) => {
          await page.goto(storyUrlById(`ui-${name}--default`, theme, density))
          await expect(page.locator('html')).toHaveAttribute('data-density', density)
          if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
          const results = await analyzeStory(page)
          expect(results.violations).toEqual([])
        })
      }
    }
  })
}

// Composites read on a screen across the room (a hub page on a TV), run
// again under the large densities in both themes.
const LARGE_COMPOSITE_STORIES = [
  { id: 'app-widgetcard--default', mustShow: 'Fix the gate latch' },
  { id: 'app-widgetcard--all-states', mustShow: 'Nothing on hold' },
  { id: 'app-modulecard--default', mustShow: 'beds planted' },
  { id: 'app-modulecard--all-states', mustShow: 'No slot: a plain band' },
  { id: 'app-settingspage--default', mustShow: 'Text Size' },
  // The record page at Large and Extra Large: the wider rail, wrapped values.
  { id: 'app-entityview--facts-rail-long', mustShow: 'Somewhat interested' },
  { id: 'app-monthcalendar--default', mustShow: 'Holiday dinner' },
]

for (const density of LARGE_DENSITIES) {
  test.describe(`composite stories have zero axe violations at the ${density} density`, () => {
    for (const { id, mustShow } of LARGE_COMPOSITE_STORIES) {
      for (const theme of ['light', 'dark'] as const) {
        test(`${id} is accessible at ${density} (${theme})`, async ({ page }) => {
          await page.goto(storyUrlById(id, theme, density))
          await expect(page.locator('html')).toHaveAttribute('data-density', density)
          if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
          await expect(page.getByText(mustShow).first()).toBeVisible()
          const results = await analyzeStory(page)
          expect(results.violations).toEqual([])
        })
      }
    }
  })
}

// Every colour a shipped primitive paints must come from a token.
//
// This replaces the pixel screenshot baselines that used to guard the same
// thing. Those existed to catch hardcoded colours the ESLint token rule
// cannot see — an inline style, an SVG fill — but they cost a Linux
// round-trip through CI's artifact upload to regenerate, and every new
// variant multiplied the images to review. This asserts the actual
// property instead of a picture of it, runs on any OS, and needs no
// baseline.
//
// The mechanics that make it work: a computed colour is not a token
// *string* — `--success` reads back as `oklch(52.7% .154 150.069)` while
// the element computes `oklch(0.527 0.154 150.069)`, and an opacity
// modifier computes as `oklab(0.527 -0.133 0.077 / 0.15)`. All three are
// the same colour. So both sides are normalised through a canvas, which
// resolves any CSS colour to sRGB, and alpha is dropped — an opacity
// modifier is still the token's colour.
const COLOR_PROPERTIES = ['backgroundColor', 'color', 'borderTopColor', 'fill'] as const

// A colour mid-transition (a button's 120ms hover or focus fill, as a
// popup opens and moves focus) is a blend of two tokens, which is no token,
// so the check waits for every transition and animation that ends to end.
// One that never ends (a spinner, a skeleton's pulse) is left running.
async function settled(page: import('@playwright/test').Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  )
}

async function offTokenColors(page: import('@playwright/test').Page) {
  await settled(page)
  return page.evaluate((properties) => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!

    // Assigning to fillStyle does NOT normalise a modern colour: Chrome
    // echoes `oklch(...)` back in the same space. Rasterising does — fill a
    // 1x1 pixel and read it, and the browser has done the conversion for
    // us, whatever the input space.
    //
    // Alpha is stripped from the string first rather than handled after:
    // an opacity modifier is still the token's colour, and an opaque fill
    // reads back as exact integers with no rounding to tolerate.
    const stripAlpha = (value: string): string | null => {
      const slash = value.match(/^(\w+)\((.*?)\s*\/\s*([\d.%]+)\s*\)$/)
      if (slash) {
        const alpha = slash[3].endsWith('%') ? Number(slash[3].slice(0, -1)) / 100 : Number(slash[3])
        return alpha === 0 ? null : `${slash[1]}(${slash[2]})`
      }
      const rgba = value.match(/^rgba?\(([^)]+)\)$/)
      if (rgba) {
        const parts = rgba[1].split(',').map((p) => p.trim())
        if (parts.length === 4 && Number(parts[3]) === 0) return null
        return `rgb(${parts.slice(0, 3).join(', ')})`
      }
      return value
    }

    const toRgb = (value: string): string | null => {
      const opaque = stripAlpha(value.trim())
      if (!opaque) return null // fully transparent: paints nothing
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = '#000000'
      ctx.fillStyle = opaque
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
      return `rgb(${r}, ${g}, ${b})`
    }

    const rootStyle = getComputedStyle(document.documentElement)

    // getComputedStyle does not *enumerate* custom properties, only resolve
    // them by name — so the token names have to come from the stylesheets
    // themselves. Any `--x` declared on :root or .dark counts, which picks
    // up both layers: the semantic tokens components consume and the
    // primitives those resolve to. Either is a token; a hardcoded colour is
    // neither.
    const tokenNames = new Set<string>()
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList
      try {
        rules = sheet.cssRules
      } catch {
        continue // cross-origin sheet; nothing of ours lives there
      }
      for (const rule of Array.from(rules)) {
        const style = (rule as CSSStyleRule).style
        const selector = (rule as CSSStyleRule).selectorText
        if (!style || !selector) continue
        if (!selector.includes(':root') && !selector.includes('.dark')) continue
        for (const name of Array.from(style)) {
          if (name.startsWith('--')) tokenNames.add(name)
        }
      }
    }

    const allowed = new Set<string>()
    for (const name of tokenNames) {
      const declared = rootStyle.getPropertyValue(name).trim()
      if (!declared) continue
      const rgb = toRgb(declared)
      if (rgb) allowed.add(rgb)
    }
    // Pure black and white are legitimate even when no token resolves to
    // them — a UA default border, an SVG with no fill of its own.
    for (const extra of ['rgb(0, 0, 0)', 'rgb(255, 255, 255)']) allowed.add(extra)

    if (tokenNames.size === 0) {
      return ['no custom properties found in any stylesheet — the check would be vacuous']
    }

    // A stored colour as the browser computes it, to compare like with like.
    const storedFill = (value: string) => {
      const probe = document.createElement('span')
      probe.style.backgroundColor = value
      document.body.append(probe)
      const computed = getComputedStyle(probe).backgroundColor
      probe.remove()
      return probe.style.backgroundColor ? computed : null
    }

    const offenders: string[] = []
    const root = document.querySelector('#root')
    if (!root) return ['#root not found — the story did not render']
    for (const element of [root, ...Array.from(root.querySelectorAll('*'))]) {
      const style = getComputedStyle(element as Element)
      // The one colour that isn't a token: a ColorSwatch's fill, the user's
      // stored colour (data, not design). Exempt only that element's
      // background, and only while it is exactly the value it carries in
      // data-color; its ring and everything around it are still checked.
      const stored = (element as HTMLElement).matches?.('[data-slot=color-swatch][data-color]')
        ? storedFill((element as HTMLElement).dataset.color!)
        : null
      for (const property of properties) {
        const raw = style[property as 'color']
        if (!raw || raw === 'none') continue
        if (property === 'backgroundColor' && stored !== null && raw === stored) continue
        const rgb = toRgb(raw)
        if (rgb && !allowed.has(rgb)) {
          offenders.push(`<${element.tagName.toLowerCase()}> ${property}: ${raw} -> ${rgb}`)
        }
      }
    }
    return offenders
  }, COLOR_PROPERTIES as unknown as string[])
}

test.describe('primitives paint only token colours', () => {
  for (const name of PRIMITIVES) {
    for (const theme of ['light', 'dark'] as const) {
      test(`${name} uses only tokens (${theme})`, async ({ page }) => {
        await page.goto(storyUrl(name, theme))
        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
        await expect(page.locator('#root')).toBeVisible()
        expect(await offTokenColors(page)).toEqual([])
      })
    }
  }

  for (const { id, mustShow, waitFor } of COMPOSITE_STORIES) {
    for (const theme of ['light', 'dark'] as const) {
      test(`${id} uses only tokens (${theme})`, async ({ page }) => {
        await page.goto(storyUrlById(id, theme))
        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
        await expect(page.getByText(mustShow).first()).toBeVisible()
        if (waitFor) await expect(page.locator(waitFor).first()).toBeVisible()
        expect(await offTokenColors(page)).toEqual([])
      })
    }
  }

  for (const id of TONE_STORY_IDS) {
    for (const theme of ['light', 'dark'] as const) {
      test(`${id} uses only tokens (${theme})`, async ({ page }) => {
        await page.goto(storyUrlById(id, theme))
        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
        await expect(page.getByText('outline-success')).toBeVisible()
        expect(await offTokenColors(page)).toEqual([])
      })
    }
  }
})

// Density is tokens, not a prop (styles/theme.css), so nothing type-checks
// that data-density reaches the cells. This measures it: in the Densities
// story, each step must make both the header and the body rows taller.
// The default rows are compact (theme.css), so compact keeps them.
test('table density tokens change row height: compact = default < regular rows < comfortable < large < extra-large', async ({ page }) => {
  await page.goto(storyUrlById('ui-table--densities', 'light'))
  const heights = async (density: string, part: 'th' | 'td') =>
    page
      .getByRole('table', { name: `Widgets (${density})` })
      .locator(part)
      .first()
      .evaluate((cell) => cell.getBoundingClientRect().height)
  for (const part of ['th', 'td'] as const) {
    const [compact, standard, comfortable] = [
      await heights('compact', part),
      await heights('default', part),
      await heights('comfortable', part),
    ]
    const regular = await heights('regular rows', part)
    expect(compact, `${part}: compact vs default`).toBeCloseTo(standard, 1)
    expect(standard, `${part}: default vs regular rows`).toBeLessThan(regular)
    expect(regular, `${part}: regular rows vs comfortable`).toBeLessThan(comfortable)
    // A data-density nearer the cells wins over the device's rows.
    expect(await heights('compact in regular rows', part), `${part}: compact inside regular rows`).toBeCloseTo(standard, 1)
    const large = await heights('large', part)
    expect(comfortable, `${part}: comfortable vs large`).toBeLessThan(large)
    expect(large, `${part}: large vs extra-large`).toBeLessThan(await heights('extra-large', part))
  }
})

// Large and extra-large reach past tables through Tailwind's own scale and a few patched
// primitives (styles/theme.css), so nothing type-checks them either. In the
// Density stories, every measured part must keep today's size with no
// data-density (and at compact and comfortable, which only touch tables),
// be larger at large, and larger again at extra-large. The pixel values are what the primitives had
// before density reached them: a change to one is a change for every app.
const TODAY: Record<string, { width?: number; height?: number; fontSize?: number }> = {
  // 36px buttons and fields, an 18px checkbox: the shared style guide's.
  button: { height: 36 },
  icon: { width: 16, height: 16 },
  input: { height: 36 },
  body: { fontSize: 14 },
  checkbox: { width: 18, height: 18 },
  switch: { width: 32, height: 18.4 },
  badge: { height: 20 },
}

test('the large densities grow the primitives, each past the last; every other density keeps their size', async ({ page }) => {
  await page.goto(storyUrlById('patterns-density--primitives', 'light'))
  const measure = (density: string, part: string) =>
    page
      .locator(`[data-sample="${density}"] [data-measure="${part}"]`)
      .evaluate((el) => {
        const box = el.getBoundingClientRect()
        return { width: box.width, height: box.height, fontSize: parseFloat(getComputedStyle(el).fontSize) }
      })
  for (const [part, today] of Object.entries(TODAY)) {
    const keys = Object.keys(today) as (keyof typeof today)[]
    for (const density of ['default', 'compact', 'comfortable']) {
      const got = await measure(density, part)
      for (const key of keys) expect(got[key], `${part} ${key} (${density})`).toBeCloseTo(today[key]!, 1)
    }
    const large = await measure('large', part)
    const extraLarge = await measure('extra-large', part)
    for (const key of keys) {
      expect(large[key], `${part} ${key} (large)`).toBeGreaterThan(today[key]!)
      expect(extraLarge[key], `${part} ${key} (extra-large)`).toBeGreaterThan(large[key])
    }
  }
})

// compact reaches a hub's cards through the density-compact variant
//, which nothing type-checks. In the Hub cards story, compact must
// tighten WidgetCard's padding and rows and ModuleCard's band and body;
// every other density keeps today's (large grows them, as it grows all).
// Text stays at type-body: the rows' text keeps its 14px.
test('compact density tightens the hub cards; the default keeps their size', async ({ page }) => {
  await page.goto(storyUrlById('patterns-density--hub-cards', 'light'))
  const measure = (density: string) =>
    page.locator(`[data-sample="${density}"]`).evaluate((sample) => {
      const height = (selector: string) => sample.querySelector(selector)!.getBoundingClientRect().height
      const widget = sample.querySelector('[data-slot=widget-card] [data-slot=card]')!
      return {
        // The bottom: the top is the header's tinted bar, flush with the edge.
        widgetPadding: parseFloat(getComputedStyle(widget).paddingBottom),
        row: height('[data-slot=widget-list-item]'),
        band: height('[data-slot=module-card-band]'),
        body: height('[data-slot=module-card-body]'),
        rowText: parseFloat(getComputedStyle(sample.querySelector('[data-slot=widget-list-item]')!).fontSize),
      }
    })
  // Rows and the body are a pixel taller since body text's line is 1.5.
  const today = { widgetPadding: 16, row: 38, band: 36, body: 67, rowText: 14 }
  for (const density of ['default', 'comfortable']) {
    const got = await measure(density)
    for (const [key, value] of Object.entries(today)) {
      expect(got[key as keyof typeof today], `${key} (${density})`).toBeCloseTo(value, 1)
    }
  }
  const compact = await measure('compact')
  for (const key of ['widgetPadding', 'row', 'band', 'body'] as const) {
    expect(compact[key], `${key} (compact)`).toBeLessThan(today[key])
  }
  expect(compact.rowText, 'rowText (compact)').toBe(today.rowText)
})

test('the large densities widen the sidebar; the default keeps 16rem', async ({ page }) => {
  await page.goto(storyUrlById('patterns-density--sidebars', 'light'))
  const width = (density: string) =>
    page
      .locator(`[data-sample="${density}"] [data-measure="sidebar"]`)
      .evaluate((el) => el.getBoundingClientRect().width)
  expect(await width('default')).toBe(256)
  expect(await width('large')).toBeCloseTo(320, 1)
  expect(await width('extra-large')).toBeCloseTo(358.4, 1)
})

// The type-* roles are @utility rules over --type-* tokens. A typo in
// either is silent: the class just sets nothing. Each role's computed font
// size must equal its token, so an unbuilt or misnamed role fails here.
test('typography roles resolve to their tokens', async ({ page }) => {
  await page.goto(storyUrlById('ui-typography--default', 'light'))
  const roles = ['page-title', 'section-title', 'body', 'label', 'caption', 'numeric', 'heading-1', 'heading-2', 'heading-3']
  for (const role of roles) {
    const { size, expected, weight, expectedWeight } = await page
      .locator(`[data-role="type-${role}"]`)
      .evaluate((el, name) => {
        const root = getComputedStyle(document.documentElement)
        const px = (rem: string) => `${parseFloat(rem) * parseFloat(root.fontSize)}px`
        const style = getComputedStyle(el)
        return {
          size: style.fontSize,
          expected: px(root.getPropertyValue(`--type-${name}-size`)),
          weight: style.fontWeight,
          expectedWeight: root.getPropertyValue(`--type-${name}-weight`).trim(),
        }
      }, role)
    expect(size, `type-${role} font-size`).toBe(expected)
    expect(weight, `type-${role} font-weight`).toBe(expectedWeight)
  }
  await expect(page.locator('[data-role="type-numeric"]')).toHaveCSS('font-variant-numeric', 'tabular-nums')
})

// Each <svg>'s ink (its `color`, which strokes and fills use through
// currentColor) against the first opaque background behind it, as a WCAG
// contrast ratio. Colours go through the same canvas as the token check,
// so any colour space resolves; a translucent ink (an opacity modifier) is
// painted over its background first, so the ratio is of what's on screen.
// `target` measures something other than an icon the same way: a
// ColorSwatch's ring (its border colour, against what's behind the swatch,
// since the swatch's own fill is the stored colour).
type InkTarget = { selector: string; ink: 'color' | 'borderTopColor' | 'fill' | 'backgroundColor'; behind: 'self' | 'parent' }
const GLYPH: InkTarget = { selector: 'svg', ink: 'color', behind: 'self' }

async function glyphContrasts(page: import('@playwright/test').Page, target: InkTarget = GLYPH) {
  return page.evaluate(({ selector, ink: inkProperty, behind }) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const paint = (...colours: string[]) => {
      ctx.clearRect(0, 0, 1, 1)
      for (const colour of colours) {
        ctx.fillStyle = '#000000'
        ctx.fillStyle = colour
        ctx.fillRect(0, 0, 1, 1)
      }
      return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))
    }
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const alpha = (colour: string) => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = 'rgba(0, 0, 0, 0)'
      ctx.fillStyle = colour
      ctx.fillRect(0, 0, 1, 1)
      return ctx.getImageData(0, 0, 1, 1).data[3]
    }
    // Every background behind the element, outermost first, from the first
    // opaque one: painted in that order, they're what the glyph sits on.
    const backgroundsBehind = (element: Element) => {
      const layers: string[] = []
      for (let node: Element | null = element; node; node = node.parentElement) {
        const colour = getComputedStyle(node).backgroundColor
        const a = alpha(colour)
        if (a === 0) continue
        layers.unshift(colour)
        if (a === 255) return layers
      }
      return ['rgb(255, 255, 255)', ...layers]
    }
    // The page, not only the story's root: a popup is portaled to <body>.
    const visible = Array.from(document.body.querySelectorAll(selector)).filter((svg) => svg.checkVisibility())
    return visible.map((svg) => {
      const backgrounds = backgroundsBehind(behind === 'parent' ? svg.parentElement! : svg)
      const ink = getComputedStyle(svg)[inkProperty]
      const [a, b] = [luminance(paint(...backgrounds, ink)), luminance(paint(...backgrounds))]
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const where = svg.closest('[aria-label]')?.getAttribute('aria-label') ?? svg.closest('li, td, th')?.textContent
      return { glyph: `${svg.getAttribute('class')} in "${where}"`, ratio: Math.round(ratio * 100) / 100 }
    })
  }, target)
}

test.describe('glyphs clear the 3:1 non-text minimum in both themes and each palette', () => {
  for (const { id, open, shows = '[data-open]', name } of GLYPH_STORIES) {
    for (const theme of ['light', 'dark', ...PALETTES] as const) {
      test(`${id}${name ? ` ${name}` : ''} (${theme})`, async ({ page }) => {
        if (theme === 'light' || theme === 'dark') {
          await page.goto(storyUrlById(id, theme))
          if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
        } else {
          await page.goto(paletteUrl(id, theme))
          await expectPalette(page, theme)
        }
        await open?.(page)
        await expect(page.locator(open ? `${shows} svg` : '#root svg').first()).toBeVisible()
        const glyphs = await glyphContrasts(page)
        if (process.env.PRINT_GLYPHS) console.log(id, theme, JSON.stringify(glyphs))
        expect(glyphs.length).toBeGreaterThan(0)
        expect(glyphs.filter(({ ratio }) => ratio < 3)).toEqual([])
      })
    }
  }
})

// A ColorSwatch's ring is what keeps a stored colour visible whatever it is
// (white on a white card, near-black in dark mode), so it must clear the
// 3:1 non-text minimum against whatever is behind the swatch: the page, a
// card, a muted surface, a table row, a Badge's wash, in light, dark and
// every palette. The fill is the user's data and isn't measured.
const SWATCH_STORIES = [
  'app-colorswatch--default',
  'app-colorswatch--invalid-and-missing',
  'app-colorswatch--in-a-badge',
  'app-colorswatch--in-a-table',
  'app-colorswatch--long-name',
  'app-colorfield--default',
  'app-colorfield--own-colors',
  'app-colorfield--invalid',
]
const SWATCH_RING: InkTarget = { selector: '[data-slot=color-swatch]', ink: 'borderTopColor', behind: 'parent' }
// ColorField's Custom picker (<input type="color">) shows its colour the
// same way, so its edge is held to the same 3:1.
const PICKER_EDGE: InkTarget = { selector: '[data-slot=color-field-picker]', ink: 'borderTopColor', behind: 'parent' }

test.describe('a stored colour', () => {
  for (const id of SWATCH_STORIES) {
    for (const theme of ['light', 'dark', ...PALETTES] as const) {
      test(`${id}: the swatch's ring clears 3:1 against what's behind it (${theme})`, async ({ page }) => {
        if (theme === 'light' || theme === 'dark') {
          await page.goto(storyUrlById(id, theme))
          if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
        } else {
          await page.goto(paletteUrl(id, theme))
          await expectPalette(page, theme)
        }
        await expect(page.locator('[data-slot=color-swatch]').first()).toBeVisible()
        const rings = await glyphContrasts(page, SWATCH_RING)
        if (process.env.PRINT_GLYPHS) console.log(id, theme, JSON.stringify(rings))
        expect(rings.length).toBeGreaterThan(0)
        expect(rings.filter(({ ratio }) => ratio < 3)).toEqual([])
        if (id.startsWith('app-colorfield--')) {
          const edges = await glyphContrasts(page, PICKER_EDGE)
          expect(edges.length).toBeGreaterThan(0)
          expect(edges.filter(({ ratio }) => ratio < 3)).toEqual([])
        }
      })
    }
  }

  // ColorField's default colours are chosen to read on the card a form
  // sits on: each fill against the card clears 3:1 in light, dark and the
  // dark palettes, and 2.3:1 on Palm LCD, whose panel is a middle grey-green
  // no middle colour can clear 3:1 on (the ring shows the edge there).
  // Unpicked ones only, so it's the card behind them, not the picked one's
  // wash: each colour is unpicked in at least one of the story's fields.
  for (const theme of ['light', 'dark', ...PALETTES] as const) {
    test(`app-colorfield--default: the default colours read on the card (${theme})`, async ({ page }) => {
      if (theme === 'light' || theme === 'dark') {
        await page.goto(storyUrlById('app-colorfield--default', theme))
        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      } else {
        await page.goto(paletteUrl('app-colorfield--default', theme))
        await expectPalette(page, theme)
      }
      const group = page.getByRole('radiogroup', { name: 'Label Colour' })
      await expect(group.locator('[data-slot=color-swatch][data-color]')).toHaveCount(12)
      const fills = (await glyphContrasts(page, { selector: '[data-slot=color-field-choice]:not(:has([data-checked])) [data-slot=color-swatch]', ink: 'backgroundColor', behind: 'parent' }))
      if (process.env.PRINT_GLYPHS) console.log(theme, JSON.stringify(fills))
      expect(fills.length).toBe(35)
      expect(fills.filter(({ ratio }) => ratio < (theme === 'palm-lcd' ? 2.3 : 3))).toEqual([])
    })
  }

  test('is filled with a valid stored colour, hidden, beside its name; a bad one paints nothing', async ({ page }) => {
    await page.goto(storyUrlById('app-colorswatch--default', 'light'))
    const brick = page.locator('[data-slot=color-swatch][data-color="#c0392b"]').first()
    await expect(brick).toHaveCSS('background-color', 'rgb(192, 57, 43)')
    await expect(brick).toHaveAttribute('aria-hidden', 'true')
    await expect(brick.locator('xpath=following-sibling::span')).toHaveText('Brick red')
    // Stored without its #, still drawn.
    await expect(page.locator('[data-slot=color-swatch][data-color="#e9c46a"]').first()).toHaveCSS('background-color', 'rgb(233, 196, 106)')

    await page.goto(storyUrlById('app-colorswatch--invalid-and-missing', 'light'))
    const empty = page.locator('[data-slot=color-swatch]')
    await expect(empty).toHaveCount(6)
    for (const swatch of await empty.all()) {
      await expect(swatch).toHaveAttribute('data-empty', '')
      await expect(swatch).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await expect(swatch).toHaveCSS('border-top-style', 'dashed')
    }
  })
})

// A MultiPick's picked chips read apart from the rest at a glance, not by
// the tick alone: an unpicked chip has no edge (its edge is what's behind
// it), and a picked chip's edge clears 3:1 against an unpicked one's, each
// painted over what's behind it, in both themes and each palette.
const PICK_STORIES = ['app-multipick--on-a-form', 'app-multipick--chips-alone']

async function pickedEdgeContrast(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    const paint = (...colours: string[]) => {
      ctx.clearRect(0, 0, 1, 1)
      for (const colour of colours) {
        ctx.fillStyle = '#000000'
        ctx.fillStyle = colour
        ctx.fillRect(0, 0, 1, 1)
      }
      return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))
    }
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    // The chip's border over its own fill and every background behind it,
    // outermost first:
    // painted in that order, an opaque one covers what's under it.
    const behind = (chip: Element) => {
      const layers: string[] = []
      for (let node: Element | null = chip.parentElement; node; node = node.parentElement) layers.unshift(getComputedStyle(node).backgroundColor)
      return layers
    }
    const edge = (chip: Element) => {
      const own = getComputedStyle(chip)
      return luminance(paint('rgb(255, 255, 255)', ...behind(chip), own.backgroundColor, own.borderTopColor))
    }
    const ratio = (a: number, b: number) => Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100
    const chips = Array.from(document.querySelectorAll('[data-slot=multi-pick] [data-slot=toggle-group-item]'))
    const picked = chips.find((chip) => chip.getAttribute('aria-pressed') === 'true')
    const unpicked = chips.find((chip) => chip.getAttribute('aria-pressed') === 'false')
    if (!picked || !unpicked) return null
    return {
      apart: ratio(edge(picked), edge(unpicked)),
      unpickedEdge: ratio(edge(unpicked), luminance(paint('rgb(255, 255, 255)', ...behind(unpicked)))),
    }
  })
}

test.describe('a picked chip stands out from an unpicked one', () => {
  for (const id of PICK_STORIES) {
    for (const theme of ['light', 'dark', ...PALETTES] as const) {
      test(`${id}: an unpicked chip has no edge, and a picked one's clears 3:1 against it (${theme})`, async ({ page }) => {
        if (theme === 'light' || theme === 'dark') {
          await page.goto(storyUrlById(id, theme))
          if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
        } else {
          await page.goto(paletteUrl(id, theme))
          await expectPalette(page, theme)
        }
        await expect(page.locator('[data-slot=multi-pick] [aria-pressed=true]').first()).toBeVisible()
        const measured = await pickedEdgeContrast(page)
        if (process.env.PRINT_GLYPHS) console.log(id, theme, measured)
        expect(measured?.unpickedEdge).toBe(1)
        expect(measured?.apart).toBeGreaterThanOrEqual(3)
      })
    }
  }
})

// The categorical slots: each resolves to its own colour on both surfaces,
// in both themes and each palette. A slot whose token is missing (in one theme, or from
// core.css's Tailwind colours) leaves its glyph the label's colour, which
// the glyph check above would pass.
test.describe('categorical slots', () => {
  for (const theme of ['light', 'dark', ...PALETTES] as const) {
    test(`all twelve are distinct colours on the page and on a card (${theme})`, async ({ page }) => {
      if (theme === 'light' || theme === 'dark') {
        await page.goto(storyUrlById('patterns-categoricalcolour--default', theme))
        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      } else {
        await page.goto(paletteUrl('patterns-categoricalcolour--default', theme))
        await expectPalette(page, theme)
      }
      for (const surface of ['background', 'card']) {
        const list = page.locator(`[data-surface="${surface}"]`)
        await expect(list.locator('li')).toHaveCount(12)
        const colours = await list.locator('li').evaluateAll((items) =>
          items.map((li) => ({ glyph: getComputedStyle(li.querySelector('svg')!).color, label: getComputedStyle(li).color })),
        )
        expect(new Set(colours.map(({ glyph }) => glyph)).size).toBe(12)
        for (const { glyph, label } of colours) expect(glyph).not.toBe(label)
      }
    })
  }
})

// The heat scale: every step, as `fill-heat-*` and as `bg-heat-*`, resolves to
// its own colour and clears 3:1 against the page and a card, in both themes and
// each palette. Axe (COMPOSITE_STORIES above) reads the text on the cells; it
// doesn't measure a shape, and a step whose token is missing paints nothing,
// which passes it.
const HEAT_FILL: InkTarget = { selector: '[data-heat-fill]', ink: 'fill', behind: 'parent' }
const HEAT_CELL: InkTarget = { selector: '[data-heat-cell]', ink: 'backgroundColor', behind: 'parent' }

test.describe('heat scale', () => {
  for (const theme of ['light', 'dark', ...PALETTES] as const) {
    test(`all five steps are distinct and clear 3:1 on the page and on a card (${theme})`, async ({ page }) => {
      if (theme === 'light' || theme === 'dark') {
        await page.goto(storyUrlById('patterns-heatscale--default', theme))
        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      } else {
        await page.goto(paletteUrl('patterns-heatscale--default', theme))
        await expectPalette(page, theme)
      }
      for (const target of [HEAT_FILL, HEAT_CELL]) {
        const steps = await glyphContrasts(page, target)
        if (process.env.PRINT_GLYPHS) console.log('heat', theme, target.ink, JSON.stringify(steps))
        expect(steps).toHaveLength(10)
        expect(steps.filter(({ ratio }) => ratio < 3)).toEqual([])
      }
      for (const surface of ['background', 'card']) {
        const list = page.locator(`[data-surface="${surface}"]`)
        const fills = await list.locator('[data-heat-fill]').evaluateAll((rects) => rects.map((rect) => getComputedStyle(rect).fill))
        const cells = await list.locator('[data-heat-cell]').evaluateAll((items) =>
          items.map((li) => ({ background: getComputedStyle(li).backgroundColor, text: getComputedStyle(li).color })),
        )
        expect(new Set(fills).size).toBe(5)
        expect(cells.map(({ background }) => background)).toEqual(fills)
        for (const { background, text } of cells) expect(text).not.toBe(background)
      }
    })
  }
})

// The depth ramps, as the heat scale above: every step of every slot, as
// `fill-category-N-depth-M` and as `bg-category-N-depth-M`, resolves to its own
// colour and clears 3:1 against the page and a card, in both themes and each
// palette. Axe (COMPOSITE_STORIES) reads the text on the cells.
const DEPTH_FILL: InkTarget = { selector: '[data-depth-fill]', ink: 'fill', behind: 'parent' }
const DEPTH_CELL: InkTarget = { selector: '[data-depth-cell]', ink: 'backgroundColor', behind: 'parent' }

test.describe('depth ramps', () => {
  for (const theme of ['light', 'dark', ...PALETTES] as const) {
    test(`every step of every slot is distinct and clears 3:1 on the page and on a card (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 })
      if (theme === 'light' || theme === 'dark') {
        await page.goto(storyUrlById('patterns-depthramps--default', theme))
        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/)
      } else {
        await page.goto(paletteUrl('patterns-depthramps--default', theme))
        await expectPalette(page, theme)
      }
      for (const target of [DEPTH_FILL, DEPTH_CELL]) {
        const steps = await glyphContrasts(page, target)
        if (process.env.PRINT_GLYPHS) console.log('depth', theme, target.ink, JSON.stringify(steps))
        expect(steps).toHaveLength(120)
        expect(steps.filter(({ ratio }) => ratio < 3)).toEqual([])
      }
      for (const surface of ['background', 'card']) {
        const list = page.locator(`[data-surface="${surface}"]`)
        const fills = await list.locator('[data-depth-fill]').evaluateAll((rects) => rects.map((rect) => getComputedStyle(rect).fill))
        const cells = await list.locator('[data-depth-cell]').evaluateAll((items) =>
          items.map((li) => ({ background: getComputedStyle(li).backgroundColor, text: getComputedStyle(li).color })),
        )
        expect(fills).toHaveLength(60)
        for (let slot = 0; slot < 12; slot++) expect(new Set(fills.slice(slot * 5, slot * 5 + 5)).size).toBe(5)
        expect(cells.map(({ background }) => background)).toEqual(fills)
        for (const { background, text } of cells) expect(text).not.toBe(background)
      }
    })
  }
})

// Cell pattern 15's variant: a pressed icon inside another value's cell.
test.describe('pressed icon in a cell', () => {
  const STORY = 'patterns-cellpatterns--pressed-icon-in-a-cell'

  test('is aria-pressed, named for its row, and only there while the value allows it', async ({ page }) => {
    await page.goto(storyUrlById(STORY, 'light'))
    const on = page.getByRole('button', { name: 'Focus: Desk lamp' })
    const off = page.getByRole('button', { name: 'Focus: Bookshelf' })
    await expect(on).toHaveAttribute('aria-pressed', 'true')
    await expect(off).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('button', { name: 'Focus: Office chair' })).toHaveCount(0)
    // Pressed is toned and filled; not pressed is neither.
    const fill = (button: typeof on) => button.locator('svg').evaluate((svg) => getComputedStyle(svg).fill)
    expect(await fill(on)).not.toBe('none')
    expect(await fill(off)).toBe('none')
    // Hovered, pressed keeps its tone (the primitive's hover is foreground).
    const colour = (button: typeof on) => button.evaluate((element) => getComputedStyle(element).color)
    const toned = await colour(on)
    await on.hover()
    expect(await colour(on)).toBe(toned)
  })

  test('flips from the keyboard, with "Saving" beside it', async ({ page }) => {
    await page.goto(storyUrlById(STORY, 'light'))
    const off = page.getByRole('button', { name: 'Focus: Bookshelf' })
    await off.focus()
    await page.keyboard.press('Space')
    await expect(off).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('status', { name: 'Saving' })).toBeVisible()
    await expect(page.getByRole('status', { name: 'Saving' })).toHaveCount(0)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`pressed and not, focused and hovered, have zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(storyUrlById(STORY, theme))
      await page.getByRole('button', { name: 'Focus: Bookshelf' }).hover()
      await page.getByRole('button', { name: 'Focus: Desk lamp' }).focus()
      const results = await analyzeStory(page)
      expect(results.violations).toEqual([])
    })
  }
})

// Cell pattern 4 for a multi value: the icons side by side, every name in
// one tooltip on the whole group.
test.describe('icons with one tooltip', () => {
  const STORY = 'patterns-cellpatterns--icons-with-one-tooltip'

  test('the group is one focusable image named by every value, "…" while one loads', async ({ page }) => {
    await page.goto(storyUrlById(STORY, 'light'))
    await expect(page.getByRole('img', { name: 'Home, Finance', exact: true })).toBeVisible()
    await expect(page.getByRole('img', { name: 'Repairs, …', exact: true })).toBeVisible()
    await expect(page.getByRole('row', { name: /Standing mat/ })).toContainText('—')
    // Read-only: no button in the cell.
    await expect(page.getByRole('table').getByRole('button')).toHaveCount(0)
  })

  // With several tooltips on a page, one that's closing stays in the DOM
  // for a moment: the open one is the one with [data-open].
  test('focus opens the tooltip; the open one is read by [data-open]', async ({ page }) => {
    await page.goto(storyUrlById(STORY, 'light'))
    const open = page.locator('[data-slot=tooltip-content][data-open]')
    await page.getByRole('img', { name: 'Home, Finance', exact: true }).focus()
    await expect(open).toHaveText('Home, Finance')
    await page.keyboard.press('Tab')
    await expect(open).toHaveText('Repairs, Home, Finance')
    await expect(open).toHaveCount(1)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`with the tooltip open, zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(storyUrlById(STORY, theme))
      await page.getByRole('img', { name: 'Home, Finance', exact: true }).focus()
      await expect(page.locator('[data-slot=tooltip-content][data-open]')).toBeVisible()
      const results = await analyzeStory(page)
      expect(results.violations).toEqual([])
    })
  }
})

// Cell pattern 10 for a dependency list: a summary in the cell, every
// related record in a popover, grouped by kind.
test.describe('dependency list', () => {
  const STORY = 'patterns-cellpatterns--dependency-list'

  test('opens on a tap, grouped by kind, held with its reason; nothing linked is plain text', async ({ page }) => {
    await page.goto(storyUrlById(STORY, 'light'))
    await page.getByRole('button', { name: /^2 holds/ }).click()
    const popup = page.getByRole('dialog')
    await expect(popup.getByRole('region', { name: 'Parts' })).toContainText('Bulb: unavailable')
    await expect(popup.getByRole('region', { name: 'Dates' })).toContainText("Delivery day: hasn't happened")
    await expect(popup.getByRole('region', { name: 'Links' })).toContainText('Bookshelf: clear')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('row', { name: /Office chair/ })).toContainText('Ready')
    await expect(page.getByRole('row', { name: /Office chair/ }).getByRole('button')).toHaveCount(0)
  })

  test('opens on hover too', async ({ page }) => {
    await page.goto(storyUrlById(STORY, 'light'))
    await page.getByRole('button', { name: /^Ready/ }).hover()
    await expect(page.getByRole('dialog')).toContainText('Screws')
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`with the popover open, zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(storyUrlById(STORY, theme))
      await page.getByRole('button', { name: /^2 holds/ }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      const results = await analyzeStory(page)
      expect(results.violations).toEqual([])
    })
  }
})

// <CountLink>, cell pattern 20: a count linking to the other table,
// filtered to this row.
test.describe('count link', () => {
  const STORY = 'app-countlink--default'

  test('each count is a link named for its row, to the filtered list; zero is plain text', async ({ page }) => {
    await page.goto(storyUrlById(STORY, 'light'))
    const three = page.getByRole('link', { name: '3 open tasks in Kitchen remodel', exact: true })
    await expect(three).toHaveText('3')
    // The link names every condition the count has: a named filter opens the list without its default view's.
    await expect(three).toHaveAttribute('href', '/tasks?project=1&status=todo&status=doing')
    // Singular for one.
    await expect(page.getByRole('link', { name: '1 open task in Garden', exact: true })).toHaveText('1')
    // Found by what it shows, as speech input would.
    await expect(page.getByRole('link', { name: /^12 / })).toHaveAttribute('href', '/tasks?project=4&status=todo&status=doing')
    // Zero is a value, not a link.
    await expect(page.getByRole('row', { name: /Taxes/ })).toContainText('0')
    await expect(page.getByRole('row', { name: /Taxes/ }).getByRole('link')).toHaveCount(0)
    await expect(page.getByRole('link')).toHaveCount(3)
    // Underlined at rest, not only on hover.
    const line = await three.evaluate((element) => getComputedStyle(element).textDecorationLine)
    expect(line).toContain('underline')
  })

  test('reachable from the keyboard, in row order', async ({ page }) => {
    await page.goto(storyUrlById(STORY, 'light'))
    await page.getByRole('link', { name: '3 open tasks in Kitchen remodel' }).focus()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: '1 open task in Garden' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: '12 open tasks in Move house' })).toBeFocused()
  })

  test('Enter goes to the list filtered to that row', async ({ page }) => {
    await page.goto(storyUrlById(STORY, 'light'))
    await page.getByRole('link', { name: '1 open task in Garden' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible()
    await expect(page.getByText('Filtered to Garden.')).toBeVisible()
    await expect(page.getByText('Status: todo, doing.')).toBeVisible()
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`focused and hovered, zero axe violations (${theme})`, async ({ page }) => {
      await page.goto(storyUrlById(STORY, theme))
      await page.getByRole('link', { name: /^1 open task/ }).hover()
      await page.getByRole('link', { name: /^3 open tasks/ }).focus()
      const results = await analyzeStory(page)
      expect(results.violations).toEqual([])
    })
  }
})

// WidgetCard (a hub page's widget): what its names and states promise.
test.describe('widget card', () => {
  const ALL = 'app-widgetcard--all-states'
  const inState = (page: import('@playwright/test').Page, state: string) =>
    page.getByRole('region', { name: `State: ${state}` })

  test('each widget is a region named by its heading, in the page outline', async ({ page }) => {
    await page.goto(storyUrlById('app-widgetcard--default', 'light'))
    for (const title of ['Ready to Start', 'Waiting on', 'Saved links', 'Routines']) {
      await expect(page.getByRole('region', { name: title })).toBeVisible()
      await expect(page.getByRole('heading', { level: 2, name: title })).toBeVisible()
    }
  })

  test('a header link is described by its title, so two "All" links stay distinct', async ({ page }) => {
    await page.goto(storyUrlById('app-widgetcard--default', 'light'))
    const ready = page.getByRole('region', { name: 'Ready to Start' }).getByRole('link', { name: 'All', exact: true })
    await expect(ready).toHaveAccessibleDescription('Ready to Start')
    const waiting = page.getByRole('region', { name: 'Waiting on' }).getByRole('link', { name: 'All', exact: true })
    await expect(waiting).toHaveAccessibleDescription('Waiting on')
  })

  test("a row's switch is named by the row's text", async ({ page }) => {
    await page.goto(storyUrlById('app-widgetcard--default', 'light'))
    await expect(page.getByRole('switch', { name: 'Parts arrive' })).not.toBeChecked()
    await expect(page.getByRole('switch', { name: 'Weather clears' })).toBeChecked()
  })

  test('a long row is cut to one line, with its whole text in the link and its tooltip', async ({ page }) => {
    await page.goto(storyUrlById('app-widgetcard--default', 'light'))
    const text = 'Choosing an exterior paint for a timber shed that sees a lot of weather'
    const link = page.getByRole('link', { name: `${text} (opens in a new tab)` })
    await expect(link).toHaveAttribute('title', text)
    await expect(link).toHaveAttribute('target', '_blank')
    const cut = await link.locator('span').first().evaluate((span) => span.scrollWidth > span.clientWidth)
    expect(cut).toBe(true)
  })

  test('every state is in each widget: skeleton, empty line, compact error with retry, rows', async ({ page }) => {
    await page.goto(storyUrlById(ALL, 'light'))
    await expect(inState(page, 'loading').locator('[data-slot=widget-card][data-state=loading]')).toHaveCount(4)
    await expect(inState(page, 'empty').getByText('Nothing waiting')).toBeVisible()
    const errors = inState(page, 'error')
    await expect(errors.getByText('Connection problem')).toHaveCount(4)
    await expect(errors.getByRole('button', { name: 'Try Again' })).toHaveCount(4)
    await expect(errors.locator('[data-state=error][data-size=compact]')).toHaveCount(4)
    await expect(inState(page, 'success').getByRole('listitem')).toHaveCount(10)
  })

  // The skeleton holds as many rows as the widget usually does, so a card
  // keeps its height when its data arrives.
  test("a loading widget is its loaded height, within a few pixels", async ({ page }) => {
    await page.goto(storyUrlById(ALL, 'light'))
    for (const title of ['Ready to Start', 'Waiting on', 'Saved links']) {
      const height = async (state: string) =>
        (await page.getByRole('region', { name: `${title} (${state})` }).boundingBox())!.height
      expect(Math.abs((await height('loading')) - (await height('success')))).toBeLessThanOrEqual(4)
    }
  })
})

// <Slider>: a plain-number value is one thumb (not a range from min to
// max), and `thumbProps` reach each thumb's input, so a screen reader hears
// "Page 12 of 21" named Page.
test('a plain-number slider has one thumb, its input given the thumb props', async ({ page }) => {
  await page.goto(`${HARNESS_URL}/story.html?id=ui-slider--default&theme=light`)
  const volume = page.getByRole('slider', { name: 'Volume' })
  await expect(volume).toHaveCount(1)
  await expect(page.getByRole('slider', { name: 'Price range' })).toHaveCount(2)
  const pageSlider = page.getByTestId('page-slider')
  await expect(pageSlider.locator('[data-slot=slider-thumb]')).toHaveCount(1)
  const input = pageSlider.getByRole('slider', { name: 'Page', exact: true })
  await expect(input).toHaveAttribute('aria-valuetext', 'Page 12 of 21')
  await input.focus()
  await page.keyboard.press('ArrowRight')
  await expect(input).toHaveAttribute('aria-valuetext', 'Page 13 of 21')
})

// <TabsList> grows with a two-line trigger (a name over a count): every
// trigger, one line or two, stays inside the bar and the open tab's frame
// holds its second line.
test('a two-line tab trigger fits its bar, in both looks', async ({ page }) => {
  await page.goto(`${HARNESS_URL}/story.html?id=ui-tabs--default&theme=light`)
  const lists = page.getByTestId('two-line-tabs').getByRole('tablist')
  await expect(lists).toHaveCount(2)
  for (const list of await lists.all()) {
    const bar = (await list.boundingBox())!
    const heights = new Set<number>()
    for (const tab of await list.getByRole('tab').all()) {
      const box = (await tab.boundingBox())!
      expect(box.y).toBeGreaterThanOrEqual(bar.y)
      expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height)
      // Nothing of its text runs out of its frame. (Not scrollHeight: the
      // line look's underline sits below the tab on purpose.)
      const inside = await tab.evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        const text = range.getBoundingClientRect()
        const frame = el.getBoundingClientRect()
        return text.top >= frame.top && text.bottom <= frame.bottom
      })
      expect(inside).toBe(true)
      heights.add(Math.round(box.height))
    }
    expect(heights.size).toBe(1)
  }
  // A one-line bar keeps shadcn's 32px.
  const pill = (await page.getByTestId('pill-tabs').getByRole('tablist').boundingBox())!
  expect(pill.height).toBeCloseTo(32, 0)
})
