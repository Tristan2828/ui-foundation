# The step row's keep-in-view math looks off by the row's own offset

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The step row's keep-in-view math looks off by the row's own offset** (found 2026-11-18, #390). `useKeepStepInView` (`src/components/app/step-row.ts`, shared by the stepper look and `StepTrack`) computes `step.offsetLeft - row.offsetLeft`, but the row is `relative`, so `step.offsetLeft` is already measured from the row and the subtraction is off by however far the row sits from its offset parent. A bounding-rect version (`step.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft`) passed the same specs, and so did the original at 390px, so no test tells them apart

**Revisit when:** A stepper or track lands its current step out of view. Then switch to the bounding-rect math, with a spec that puts the row well inside a padded, positioned parent so the two differ
