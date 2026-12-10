# Nothing checks a label's case

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Nothing checks a label's case** (4.97's Title Case rule, design-language.md "Words on screen"). The package's own labels were rewritten by hand, from an AST search of button and menu text, titles, field labels, column headers and `*Label` props; a lint rule could flag a sentence-case `<Button>` text or `submitLabel`, but it can't tell a label from a message everywhere (an `EmptyState` title is a message, a `title` prop may be a record's name)

**Revisit when:** A sentence-case label ships in the package or the template again. Then a rule on the unambiguous places only: JSX text in `Button`, menu items, tabs, `FieldLabel`, `DialogTitle`, and `submitLabel`/`addLabel`
