"""Spoken cues rendered to audio clips (the app's timed screens).

A screen's spoken lines ("Get ready", "4", "Last one") are played as short
clips through the same Web Audio context as its chimes, so the two never
fight over a phone's audio session and a line can be booked on the audio
clock (docs/foundation/timed-screens.md "Sound"). This module renders a
line to a clip and keeps it: one mono 16-bit WAV per line, levelled to
-1 dBFS and trimmed of its leading silence, so it starts on its booking.

A line's id is the SHA-256 of `engine|voice|speed|text`, in hex. A clip
already in VOICE_DIR is never rendered again, and a new voice is a new id,
so a cached clip never goes stale. WAV, not Opus or AAC: a two-second line
is about 100 KB, fetched once per device then cached, and every browser
decodes it; another format would add an encoder for bytes nobody waits for.

The engine sits behind VoiceEngine, so tests use a fake one. The one real
engine is Kokoro (kokoro-onnx and its 8-bit model), the voice extra:
`ui-foundation-backend[voice]`. Its model loads on the first render and
stays loaded. Renders run one at a time, off the event loop
(routers/voice.py).
"""

import hashlib
import io
import os
import re
import tempfile
import threading
import wave
from collections.abc import Sequence, Set as AbstractSet
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

from foundation_backend import config

# The model's two files, as fetch_voice_model writes them to VOICE_MODEL_DIR.
KOKORO_MODEL_FILE = "kokoro-v1.0.int8.onnx"
KOKORO_VOICES_FILE = "voices-v1.0.bin"

# -1 dBFS: as loud as a clip goes without clipping in a browser's resampler.
PEAK = 10 ** (-1 / 20)
# Below this (of full scale) a sample counts as silence when trimming the start.
SILENCE = 0.01
# Kept before the first sound, so a consonant's onset isn't clipped.
LEAD_SECONDS = 0.005

ID_PATTERN = re.compile(r"^[0-9a-f]{64}$")


class VoiceEngine(Protocol):
    """Renders one line: its samples (floats, -1 to 1) and sample rate."""

    name: str

    def render(self, text: str) -> tuple[Sequence[float], int]: ...


@dataclass(frozen=True)
class VoiceLine:
    text: str
    id: str


class KokoroEngine:
    """Kokoro through kokoro-onnx. Loads the model on the first render."""

    name = "kokoro"

    def __init__(self, model_dir: str, voice: str, speed: float) -> None:
        self.model_dir = Path(model_dir)
        self.voice = voice
        self.speed = speed
        self._model: Any = None

    def render(self, text: str) -> tuple[Sequence[float], int]:
        if self._model is None:
            from kokoro_onnx import Kokoro  # the voice extra; imported only when used

            self._model = Kokoro(str(self.model_dir / KOKORO_MODEL_FILE), str(self.model_dir / KOKORO_VOICES_FILE))
        # Kokoro's voices are named for their accent: b… British, a… American.
        lang = "en-gb" if self.voice.startswith("b") else "en-us"
        samples, rate = self._model.create(text, voice=self.voice, speed=self.speed, lang=lang)
        return samples, int(rate)


def extra_installed() -> bool:
    try:
        import kokoro_onnx  # noqa: F401
    except ImportError:
        return False
    return True


def config_problem() -> str | None:
    """Why the voice can't run as configured, or None. An app's main.py
    refuses to start with VOICE_ENABLED and a problem: otherwise every line
    would quietly fall back to the browser's speech."""
    if not config.VOICE_ENABLED:
        return None
    if config.VOICE_ENGINE != "kokoro":
        return f"VOICE_ENGINE is {config.VOICE_ENGINE!r}; the only engine is 'kokoro'."
    if not extra_installed():
        return 'VOICE_ENABLED is true but the voice extra isn\'t installed: pip install "ui-foundation-backend[voice]".'
    if not config.VOICE_MODEL_DIR:
        return "VOICE_ENABLED is true but VOICE_MODEL_DIR is unset. Fetch the model with scripts/fetch_voice_model.py."
    for name in (KOKORO_MODEL_FILE, KOKORO_VOICES_FILE):
        if not (Path(config.VOICE_MODEL_DIR) / name).is_file():
            return f"VOICE_MODEL_DIR has no {name}. Fetch the model with scripts/fetch_voice_model.py."
    if not 0.5 <= config.VOICE_SPEED <= 2:
        return "VOICE_SPEED is 0.5 to 2."
    return None


_engine: VoiceEngine | None = None
_render_lock = threading.Lock()


def engine() -> VoiceEngine:
    """The configured engine, made once."""
    global _engine
    if _engine is None:
        _engine = KokoroEngine(config.VOICE_MODEL_DIR, config.VOICE_NAME, config.VOICE_SPEED)
    return _engine


def set_engine(replacement: VoiceEngine | None) -> None:
    """For tests: render with a fake engine (None goes back to the configured one)."""
    global _engine
    _engine = replacement


def line_id(text: str) -> str:
    """The clip's id: the same text in the same voice is the same clip."""
    key = f"{config.VOICE_ENGINE}|{config.VOICE_NAME}|{config.VOICE_SPEED:g}|{text}"
    return hashlib.sha256(key.encode("utf-8")).hexdigest()


def clip_path(id: str) -> Path | None:
    """Where a clip is kept, or None for an id that can't be one."""
    if not ID_PATTERN.fullmatch(id):
        return None
    return Path(config.VOICE_DIR) / f"{id}.wav"


def to_wav(samples: Sequence[float], rate: int) -> bytes:
    """A mono 16-bit WAV of the samples, from their first sound, at -1 dBFS."""
    # A numpy array (Kokoro's) turns into floats far faster whole.
    to_list = getattr(samples, "tolist", None)
    values: list[Any] = to_list() if callable(to_list) else list(samples)
    flat: list[float] = []
    for value in values:
        # An engine may hand back a column ([[s], [s], …]).
        if isinstance(value, list):
            flat.extend(float(v) for v in value)
        else:
            flat.append(float(value))
    peak = max((abs(v) for v in flat), default=0.0)
    if peak > 0:
        first = next(i for i, v in enumerate(flat) if abs(v) / peak > SILENCE)
        flat = flat[max(0, first - int(rate * LEAD_SECONDS)) :]
        scale = PEAK / peak
    else:
        scale = 0.0
    pcm = bytearray()
    for v in flat:
        pcm += int(max(-1.0, min(1.0, v * scale)) * 32767).to_bytes(2, "little", signed=True)
    out = io.BytesIO()
    with wave.open(out, "wb") as clip:
        clip.setnchannels(1)
        clip.setsampwidth(2)
        clip.setframerate(rate)
        clip.writeframes(bytes(pcm))
    return out.getvalue()


def _write(path: Path, data: bytes) -> None:
    """Whole or not at all: a clip half-written by a crash would be served."""
    path.parent.mkdir(parents=True, exist_ok=True)
    handle, temporary = tempfile.mkstemp(dir=path.parent, suffix=".part")
    try:
        with os.fdopen(handle, "wb") as file:
            file.write(data)
        os.replace(temporary, path)
    except BaseException:
        Path(temporary).unlink(missing_ok=True)
        raise


def uncached(texts: Sequence[str]) -> set[str]:
    """The ids of the texts with no clip yet: what rendering them would cost."""
    ids = {line_id(text) for text in texts}
    return {id for id in ids if not Path(config.VOICE_DIR, f"{id}.wav").is_file()}


def render_lines(texts: Sequence[str]) -> list[VoiceLine]:
    """Each text's line, rendering those not cached yet, in order, one at a
    time. Blocking: the router runs it in a thread. A cached clip asked for
    again is marked as used, so trimming the cache keeps it."""
    lines = [VoiceLine(text=text, id=line_id(text)) for text in texts]
    rendered = False
    for line in lines:
        path = clip_path(line.id)
        assert path is not None
        if path.is_file():
            _touch(path)
            continue
        with _render_lock:
            if path.is_file():  # Another request rendered it meanwhile.
                continue
            samples, rate = engine().render(line.text)
            _write(path, to_wav(samples, rate))
            rendered = True
    if rendered:
        trim_cache(keep={line.id for line in lines})
    return lines


def _touch(path: Path) -> None:
    try:
        os.utime(path)
    except OSError:
        pass  # Trimmed meanwhile: it is rendered again next time.


def trim_cache(keep: AbstractSet[str] = frozenset()) -> None:
    """Deletes the least recently used clips until VOICE_DIR holds at most
    VOICE_CACHE_MAX_MB, never one in `keep` (the request's own). A deleted
    clip is rendered again when a screen next asks for it."""
    limit = config.VOICE_CACHE_MAX_MB * 1024 * 1024
    clips: list[tuple[float, int, Path]] = []
    total = 0
    with os.scandir(config.VOICE_DIR) as entries:
        for entry in entries:
            if not entry.name.endswith(".wav") or not entry.is_file():
                continue
            stat = entry.stat()
            total += stat.st_size
            clips.append((stat.st_mtime, stat.st_size, Path(entry.path)))
    if total <= limit:
        return
    for _, size, path in sorted(clips):
        if path.stem in keep:
            continue
        path.unlink(missing_ok=True)
        total -= size
        if total <= limit:
            return


def read_clip(id: str) -> bytes | None:
    """A rendered clip's bytes, or None for an id never rendered."""
    path = clip_path(id)
    if path is None or not path.is_file():
        return None
    return path.read_bytes()
