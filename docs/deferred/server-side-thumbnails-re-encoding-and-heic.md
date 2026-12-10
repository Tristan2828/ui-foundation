# Server-side thumbnails, re-encoding and HEIC

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Server-side thumbnails, re-encoding and HEIC** (4.149). The reference stores a picture as it's sent: no thumbnail (`?size=thumb` is taken and ignored), no re-encode on the server (a client that skips `shrinkImage` stores its EXIF, location included), no HEIC. Homebase's `/files` does all three with python-multipart, Pillow and pillow-heif, behind the same addresses

**Revisit when:** An app needs thumbnails, or serves pictures uploaded by someone other than the account that views them (where re-encoding is the stronger defence). Then an optional extra of the backend package (as `push` is, with `cryptography`), behind the same `POST /files` and `GET /files/{id}/content?size=`, so no stored text changes
