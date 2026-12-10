# `large` and `extra-large` don't grow containers or container-query thresholds

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`large` and `extra-large` don't grow containers or container-query thresholds.** `max-w-*` containers and `@container` breakpoints (`--container-*`) keep their widths under `data-density="large"` and `"extra-large"`, on purpose: they decide layout, and growing them would change it. So a screen inside `max-w-xl` fits about a fifth fewer characters per line at `large`, and about 30% fewer at `extra-large`

**Revisit when:** A real screen at either reads as cramped inside its container. Then decide per container whether it's layout (keep it) or a reading measure (grow it with the density)
