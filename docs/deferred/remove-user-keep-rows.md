# `remove_user --keep-rows`

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`remove_user --keep-rows`** (#472's second option). `remove_user` deletes an account only once nothing references it, through the app's `register_user_removal` handlers; there is no mode that points the app's rows at a placeholder account instead. Disabling (`disable_user`) keeps the rows and is the default

**Revisit when:** An app wants the person gone but their shared rows kept under "a former member". Then a placeholder account (disabled, made once) and the handlers told to reassign to it, rather than a generic rewrite of every foreign key
