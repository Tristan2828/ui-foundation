# 4.30's interruption recovery and `keepAudioAlive` (#217) are checked against fakes only

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**4.30's interruption recovery and `keepAudioAlive` (#217) are checked against fakes only.** The recovery logic runs against a fake `AudioContext` and a recording one in Playwright; nothing has run on a real iPhone, where `interrupted`, the lock screen and the Media Session behave as Safari decides. `keepAudioAlive` has unit tests but no story or e2e, and no `resume()`: after `pause()` an app calls it again from a click

**Revisit when:** The app that asked for it (#217) takes 4.30 and tests an interval timer on an iPhone, or anyone reports a chime lost or doubled after a call or a lock. Then fix what the device shows, add a `keepAudioAlive` story to the Timer, and give it `resume()` if calling it again is awkward
