"""Fetch the voice model's files for the voice extra (an app's Dockerfile,
or a developer's machine):

    python -m foundation_backend.scripts.fetch_voice_model /app/voice-model

Downloads Kokoro's 8-bit model and its voices from kokoro-onnx's pinned
release and checks each against its pinned SHA-256, so a changed file
fails the build rather than speaking in some other voice. A file already
there with the right hash is kept. Point VOICE_MODEL_DIR at the folder.

Licences: Kokoro's weights are Apache-2.0; kokoro-onnx is MIT; it
phonemizes with espeak-ng (GPL-3), loaded as a library at run time.
"""

import hashlib
import sys
import urllib.request
from pathlib import Path

from foundation_backend.voice import KOKORO_MODEL_FILE, KOKORO_VOICES_FILE

RELEASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"

FILES: dict[str, str] = {
    KOKORO_MODEL_FILE: "6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb",
    KOKORO_VOICES_FILE: "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def fetch(folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for name, expected in FILES.items():
        path = folder / name
        if path.is_file() and sha256(path) == expected:
            print(f"{name}: already there")
            continue
        partial = path.with_suffix(path.suffix + ".part")
        print(f"{name}: downloading")
        urllib.request.urlretrieve(f"{RELEASE}/{name}", partial)  # noqa: S310 (a fixed https URL)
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
