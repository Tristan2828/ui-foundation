"""Fetch the voice model's files for the voice extra (an app's Dockerfile,
or a developer's machine):

    python -m foundation_backend.scripts.fetch_voice_model /app/voice-model

Downloads Kokoro's 8-bit model and its voices from kokoro-onnx's pinned
release and checks each against its pinned SHA-256, so a changed file
fails the build rather than speaking in some other voice. A file already
there with the right hash is kept. Point VOICE_MODEL_DIR at the folder.

A connection that goes quiet for QUIET_SECONDS, or fails, is dropped and
the file fetched again from its start, TRIES times in all; then the script
exits with an error naming the file, so an image build stops rather than
hangs. A slow download that keeps moving takes as long as it takes.

Licences: Kokoro's weights are Apache-2.0; kokoro-onnx is MIT; it
phonemizes with espeak-ng (GPL-3), loaded as a library at run time.
"""

import hashlib
import http.client
import sys
import time
import urllib.request
from pathlib import Path

from foundation_backend.voice import KOKORO_MODEL_FILE, KOKORO_VOICES_FILE

RELEASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"

FILES: dict[str, str] = {
    KOKORO_MODEL_FILE: "6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb",
    KOKORO_VOICES_FILE: "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}

# How long a connection may send nothing before it is dropped.
QUIET_SECONDS = 30.0
TRIES = 4
PAUSE_SECONDS = 5.0


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def download(url: str, to: Path) -> None:
    """One try. The timeout is on each wait (connecting, then every read), not on the whole."""
    with urllib.request.urlopen(url, timeout=QUIET_SECONDS) as response, to.open("wb") as file:  # noqa: S310 (a fixed https URL)
        length = response.headers.get("Content-Length")
        # read1 returns what one wait brought, so a slow connection is seen to move.
        while block := response.read1(1 << 16):
            file.write(block)
        size = file.tell()
    # A connection closed early reads as the end of the file.
    if length is not None and size != int(length):
        raise http.client.IncompleteRead(b"", int(length) - size)


def download_with_retries(name: str, to: Path) -> None:
    for attempt in range(1, TRIES + 1):
        try:
            download(f"{RELEASE}/{name}", to)
            return
        except (OSError, http.client.HTTPException) as error:
            to.unlink(missing_ok=True)
            reason = f"nothing received for {QUIET_SECONDS:g} seconds" if is_timeout(error) else repr(error)
            if attempt == TRIES:
                raise SystemExit(f"{name}: download failed {TRIES} times, giving up. The last time: {reason}.") from error
            print(f"{name}: {reason}, trying again ({attempt + 1} of {TRIES})", flush=True)
            time.sleep(PAUSE_SECONDS)


def is_timeout(error: Exception) -> bool:
    # While connecting, urllib wraps the timeout in a URLError.
    return isinstance(error, TimeoutError) or isinstance(getattr(error, "reason", None), TimeoutError)


def fetch(folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for name, expected in FILES.items():
        path = folder / name
        if path.is_file() and sha256(path) == expected:
            print(f"{name}: already there")
            continue
        partial = path.with_suffix(path.suffix + ".part")
        print(f"{name}: downloading", flush=True)
        download_with_retries(name, partial)
        actual = sha256(partial)
        if actual != expected:
            partial.unlink()
            raise SystemExit(f"{name}: SHA-256 {actual}, expected {expected}. Not kept.")
        partial.replace(path)


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python -m foundation_backend.scripts.fetch_voice_model <folder>")
    fetch(Path(sys.argv[1]))


if __name__ == "__main__":
    main()
