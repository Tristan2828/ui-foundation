# Two choices on a phone fit by the whole field's width

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Two choices on a phone fit by the whole field's width** (4.98, 9C). The pair's CSS sizes each field from its widest line (`flex: 1 1 max-content`), so a long label, a hint or an error line makes the field take its own row even when its buttons would fit beside the other's

**Revisit when:** A form's choice with a long hint goes one per row where the developer wants the pair. Then measure the buttons alone (FieldGroup's layOut) and set the pairing from that
