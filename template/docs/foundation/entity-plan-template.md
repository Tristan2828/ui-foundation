# <Entity> — entity plan

The input to the entity playbook (`docs/foundation/add-an-entity.md`). It builds
exactly what this file says — no invented fields, options or rules. Copy
this file to `docs/entities/<entity>.md` (kebab-case, singular: `game.md`)
and fill it in, or ask your AI tool to plan the entity with you and it
will talk it through and write this file. `docs/entities/widget.md` (the
template's demo entity, until you delete it) is a filled-in example.

## Purpose

One or two sentences: what one record is, and who uses the screens.

## Fields

| Field | Label | Type | Required | Options / rules | List | Filter |
|---|---|---|---|---|---|---|
| title | Title | text | yes | 1–200 chars | column, sortable | search |
| status | Status | single choice | yes | Backlog, Playing, Finished; default Backlog | column, sortable | yes |
| priority | Priority | single choice | no | Low, Normal, High; empty means not set | column, sortable | yes |

- **Field**: camelCase, as it appears in the API (`releaseDate`).
- **Type** — what the foundation supports today:
  - *Demonstrated by the Widget reference* (copied directly): `text` (one
    line), `long text` (say `Markdown` when it's written in Markdown, like
    notes or a write-up: the view renders its headings, lists, tables and
    links, the form and editing in place edit it as formatted text, and
    it's never a table column), `decimal` (fixed places — say how many),
    `date-time`, `email`, `yes/no` (a boolean that is always yes or no:
    say its default and the filter's three labels, e.g. Any stock /
    In stock / Out of stock), `single choice` (list the options, in display
    order, with a label for any whose wire value isn't fit to show, as for
    a multi choice; see the note below if it is *optional*), `multi choice` (list
    the options, with a label for any whose wire value isn't fit to show,
    e.g. `quick_win` (Quick win); any number can be picked —
    chips on the form, badges in the table, an any-of filter), `reference`
    (to another entity — name it; a searchable combobox), `multi reference`
    (to any number of records of another entity — name it; chips with a
    searchable dropdown, names as badges in the table, an any-of filter;
    the other entity's list endpoint must also accept `ids`),
    either multi marked `small` when its options are few and stay few (up
    to about 25: a dozen labels): every option shown at once as chips,
    and editing in place saves each click,
    `computed` (read-only: the server works it out from other data on
    every read and never stores it — give its rule, and if it's a choice,
    its values in sort order with a label for each; a read-only column, a filter and a sort the
    server evaluates, never on the form). A count of related records is a
    `computed` integer; say whether its column links to those records
    (cell pattern 20) and which of them it counts (`open tasks`).
  - *Close variants* (built by a small, stated change to the nearest
    pattern): `integer` (from decimal), `url` (from email — a format
    check).
  - *From the package, no Widget example:* `date` (a calendar day, no
    time: OpenAPI `format: date`; the foundation's `DateField`; say
    whether it's optional, whether the day is **ahead** (a due, start,
    review or closing day: it gets quick picks) or **past** (a day
    something happened: a purchase, a birth; none), and the day the app's
    weeks start on when it isn't Monday (`weekStart`)), `month-day` (a day that comes round every
    year, no year: `'MM-DD'`; the foundation's `MonthDayField`; say
    whether it's optional), `recurrence` (how it repeats: the
    foundation's `Recurrence` schema and `RecurrenceField`; say whether
    it's optional, whether its times are the record's own fields
    (`times={false}`), and the day the app's weeks start on when it
    isn't Monday (`weekStart`)), `image` (a photo of the record: the
    stored file's id; the foundation's `ImageField`; the upload endpoint
    and the storage are the app's own).
  - *Not supported yet:* a yes/no that can also be unset (three states),
    file, and anything else.
    Write it anyway with a note; the playbook will stop and raise it
    rather than improvise.
- **Required**: `yes`, or `no` (then say whether empty means "unknown").
  An **optional `single choice`** needs one extra decision: the label for
  "not set" (`Not checked`, `Any`, `None`…), because the form shows it as
  a real option rather than a blank. Say it in the Options column. Widget
  has no optional choice field: the playbook builds it with the package's
  `OptionSelect` or clearable `ChoiceButtons`
  (`docs/foundation/add-an-entity.md` "`<SelectValue>` shows the value,
  not the label").
- **List**: `column` if it shows in the table, and `sortable` if you can
  sort by it; blank if it's only on the form and the view. The title
  field's column links to the record's view. A `yes/no` can also say `toggle`:
  flipped straight from its row, saved on its own (cell pattern 15).
- **Filter**: `search` (the text search box), `yes` (a filter control), or
  blank.

## Sub-records

Optional. A list of small items that belong to one record alone and are
edited on its form, saved with it (a checklist, a set of links). One block
per list; delete the section if there are none.

### checklist — Checklist

- Most items: 50.
- In the table: a done-count (`2/6 done`), or blank if the list isn't
  shown.
- On the view: always shown: the done-count, then each item in order (a
  `url` item field opens in a new tab). Read-only, unless the View
  screen's `Quick actions` names the list: then its yes/no item field is a
  checkbox on each item, ticked in place. If its `Edit in place` names
  the list, its items are also added, edited, moved and removed there.

| Field | Label | Type | Required | Options / rules |
|---|---|---|---|---|
| text | Text | text | yes | 1–300 chars, trimmed |
| done | Done | yes/no | yes | default no |

- Item fields use the same types as the main table (`text`, `url`,
  `yes/no`…), including a `reference` (below), but not another
  sub-record, a `multi reference` or a `multi choice`. Items have no
  screen of their own: they're added, edited, reordered and removed on
  the record's form, and the order is kept.
- **A `reference` item field** points each item at a record of another
  entity: name it, as for a top-level reference (`seriesId` → Series).
  Each row picks it with the same searchable combobox; the item carries
  the referenced id only, and every name comes from the other entity's
  lookup by id (its list endpoint must accept `ids`). Say whether it's
  required, and whether the same record may appear in more than one
  item. On the view each item reads as the record's name, linked to its
  view when it has one. An optional text item field beside it is `""`
  when empty. Widget's `pairings` is the worked example
  (`docs/entities/widget.md`):

  | Field | Label | Type | Required | Options / rules |
  |---|---|---|---|---|
  | categoryId | Category | reference → WidgetCategory | yes | picked from a searchable list; repeats allowed |
  | note | Note | text | no | up to 100 chars, trimmed; empty means none |

  Not supported yet: creating the referenced record from the item's
  picker (a "New …" option); create it on its own screen first.

## List screen

- Opens a record: one of `dialog` (a dialog over the list, with its full
  page), `dialog-only` (a small record with no notes: no page of its
  own), `page` (too big for a dialog: say why), `panel`, or `rows`
  (edited in its rows, no view). add-an-entity.md "How a list opens a
  record".
- Default sort:
- Page size: 10 unless there's a reason.
- Saved views (optional; delete if none): one row per view, a button
  above the filters that sets every filter and the sort in one press.
  Columns: blank for the table's usual columns, or the exact columns the
  view shows, for a view of one kind of record that shows a field only
  that kind uses. The columns last while the view's filters do; any other
  filter puts the usual columns back. If the usual columns should leave
  out a field only a view shows, say so here.

| View | Filters | Sort | Columns |
|---|---|---|---|
| All tasks | none | dueDate asc | |
| Bugs | kind = bug | dueDate asc | title, severity, assignee, dueDate |

- Row actions (optional; delete if none): the commands a row offers
  without opening the record (Delete, a command used row after row).
  None by default: the record's view has Delete and edits every field.
- Width (optional): `full` for a table that should take the whole page.
  Leave it out for the default, as wide as the columns need (cell pattern
  18, "`width="content"`").
- Anything else the table must show or do:

## View screen

One record (`/<entities>/:id`), opened from its list as the List screen
says: the same view in a dialog or on its page. Its shape is the one in
add-an-entity.md "The record view": values edited in place, Delete in its
header, and no Edit unless a field can't be edited in place, so the
table needs no row actions unless the List screen names some. Every field it shows renders as its table cell
does, except the quick actions, if any.

- Title: the field that names a record, shown as the page heading and
  linked from the table: `title`.
- Badges beside the title: a few status-like fields: `status` (its
  StatusMark; a `StageCircle` instead only if you say the status is a
  pipeline of four or more stages, cell pattern 19), `priority`.
- Sections, in order. Each lists its fields in the order they show. A
  section holding a single long text or a single sub-records list shows
  it under the section's heading, with no label of its own. Placement
  (the record standard: no right rail): `details` for the short
  label/value facts, which are the record's last tab, Details, when it
  has tabs (Tab), and stay in the column, labels beside values, when it
  has none; `main` for everything else. A `details` section with a Tab is
  a small box beside that tab's sections: short facts only, never free
  text. Delete the Tab column when nothing goes under a tab.

| Section | Fields | Placement | Tab |
|---|---|---|---|
| Details | dueDate, project, tags | details | |
| Checklist | checklist | main | |
| Notes | notes | main | |

- "Not set" labels: what an empty optional field reads as on the view
  (`dueDate`: No due date; `checklist`: No items). A field not listed here
  shows a dash (read aloud as "Not set"). A `yes/no` is never empty: it reads Yes or No.
- Quick actions (optional; delete if none): the values the view changes
  with one click, each saved on its own the moment it changes, without
  the form: a `yes/no` (a switch), or a sub-records list (its yes/no item
  field ticked on each item). Only values people change often and can
  change back as easily.
  Say any rule the server enforces on one (it can refuse the change) and
  any side effect (another field the server changes with it), so each
  gets a test; the view always shows the record the server returns.

  Quick actions: checklist

- Edit in place (optional; delete if none): the fields that turn into
  their form control where the view shows them and save when you leave
  them (cell pattern 18): the title, a badge field, a field row, a long
  text, a sub-records list (its items added, edited, moved and removed on
  the view). Text, long text, an integer or a decimal, a date, a
  month-day, a recurrence, a single choice, a yes/no, a single or multi
  reference, a multi marked `small`, a sub-records list. Never a
  computed field. Every value not named here, or under Quick actions,
  stays read-only. Say any rule the server enforces on one (its refusal
  shows under the field) and any side effect:

  Edit in place: title, status (the server refuses Finished while the
  checklist has open items), dueDate, notes

## Screens and access

- Screens: list, view, create, delete (the shape the playbook builds:
  every field edited in place on the view). Add `edit` only for a field
  the view can't edit in place yet, and say which. Or, for a small entity (a name and a few fields, no page of
  its own): `list, edited in the row`, with no View screen section. Every
  field the table shows is edited in its cell, a new record is created
  from its name in the table's toolbar (say what every other field
  starts as), and delete is a row action (cell pattern 18, "In a table's
  rows").
- Ownership: **shared** (every signed-in user sees every record) or
  **per-user** (each user sees only their own).
- Deleting: how a record goes away, one of
  - **retired by a status**: no delete; a status (Archived, Finished)
    takes it out of the way, and a filter brings it back;
  - **soft-deleted** (the default for a record someone typed): delete
    marks it (`deleted_at`, null means live) and it comes back with
    restore. The view's delete offers Undo, lists leave deleted records
    out, and AI chats (MCP) can delete and restore it;
  - **hard-deleted**: gone for good, back only from a backup. AI chats get
    no delete for it. Say why it must be.
  (`docs/foundation/add-an-entity.md` "Deleting".)

## Open questions

Anything not decided yet. The playbook won't start while this section has
an unresolved item.
