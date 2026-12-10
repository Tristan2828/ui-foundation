# Uploaded pictures nothing points at are kept

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Uploaded pictures nothing points at are kept** (4.149). The template's `/files` reference deletes nothing: a picture removed from a text, an upload abandoned with its form, and the pictures of a hard-deleted record stay in `files` and `file_contents`. A soft-deleted record must keep its pictures, so the first version keeps them all

**Revisit when:** The database grows by pictures no one can reach, or an app hard-deletes records. Then a scheduled job (`foundation_backend.jobs`) that deletes a file no record's column or text names, and that's older than a day, across every table that can point at one
