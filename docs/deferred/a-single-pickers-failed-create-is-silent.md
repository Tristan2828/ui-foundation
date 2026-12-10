# A single picker's failed Create is silent

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A single picker's failed Create is silent** (4.88). `ReferenceCombobox` and `MultiReference` treat a rejected `onCreate` like a cancel: nothing picked, no reason shown, since their `onCreate` is the app's `FormDialog`, which shows its own refusal. `MultiPick`'s (4.102) shows the reason in the picker and keeps the name. They share no code (a combobox list against toggle chips)

**Revisit when:** An app gives a reference picker an `onCreate` that saves at once, with no form, and its refusal is lost. Then the same reason line under those pickers, the typed name kept, with their specs
