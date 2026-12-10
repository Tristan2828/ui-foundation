"""foundation_backend.voice and foundation_backend.routers.voice: spoken cues
rendered to cached WAV clips, with a fake engine (no model, no extra)."""

import io
import math
import os
import wave
from collections.abc import Iterator, Sequence
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient

from foundation_backend import config, voice
from tests.minimal_app import app


class FakeEngine:
    """A 440 Hz tone a tenth of a second per character, after 50 ms of silence."""

    name = "fake"

    def __init__(self) -> None:
        self.rendered: list[str] = []

    def render(self, text: str) -> tuple[Sequence[float], int]:
        self.rendered.append(text)
        rate = 8000
        silence = [0.0] * 400
        tone = [0.5 * math.cos(2 * math.pi * 440 * i / rate) for i in range(80 * len(text))]
        return silence + tone, rate


@pytest.fixture
def engine(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[FakeEngine]:
    monkeypatch.setattr(config, "VOICE_ENABLED", True)
    monkeypatch.setattr(config, "VOICE_DIR", str(tmp_path / "voice"))
    fake = FakeEngine()
    voice.set_engine(fake)
    yield fake
    voice.set_engine(None)


def read_wav(data: bytes) -> tuple[int, int, int, list[int]]:
    with wave.open(io.BytesIO(data)) as clip:
        frames = clip.readframes(clip.getnframes())
        samples = [int.from_bytes(frames[i : i + 2], "little", signed=True) for i in range(0, len(frames), 2)]
        return clip.getnchannels(), clip.getsampwidth(), clip.getframerate(), samples


def test_an_id_is_the_same_for_the_same_line_and_voice(monkeypatch: pytest.MonkeyPatch) -> None:
    first = voice.line_id("Last one")
    assert first == voice.line_id("Last one")
    assert len(first) == 64 and voice.ID_PATTERN.fullmatch(first)
    assert voice.line_id("Last two") != first
    monkeypatch.setattr(config, "VOICE_NAME", "am_michael")
    assert voice.line_id("Last one") != first


def test_a_clip_is_mono_16_bit_levelled_and_starts_on_its_first_sound(engine: FakeEngine) -> None:
    [line] = voice.render_lines(["4"])
    data = voice.read_clip(line.id)
    assert data is not None
    channels, width, rate, samples = read_wav(data)
    assert (channels, width, rate) == (1, 2, 8000)
    # 50 ms of silence before it, trimmed to 5 ms.
    assert len(samples) == 40 + 80
    peak = max(abs(s) for s in samples)
    assert abs(peak / 32767 - voice.PEAK) < 0.01


def test_a_line_rendered_once_is_never_rendered_again(engine: FakeEngine) -> None:
    voice.render_lines(["Rest", "4"])
    voice.render_lines(["4", "Rest", "Last one"])
    assert engine.rendered == ["Rest", "4", "Last one"]


def test_silence_alone_is_still_a_clip(engine: FakeEngine, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(engine, "render", lambda text: ([0.0] * 10, 8000))
    [line] = voice.render_lines(["quiet"])
    data = voice.read_clip(line.id)
    assert data is not None and read_wav(data)[3] == [0] * 10


def test_an_id_that_isnt_one_reads_nothing(engine: FakeEngine) -> None:
    assert voice.read_clip("../../etc/passwd") is None
    assert voice.read_clip("0" * 64) is None


async def test_post_renders_each_line_in_order_and_get_serves_its_clip(client: AsyncClient, engine: FakeEngine) -> None:
    res = await client.post("/api/voice/lines", json={"texts": ["  Get ready ", "4", "4"]})
    assert res.status_code == 200
    lines = res.json()["lines"]
    assert [line["text"] for line in lines] == ["Get ready", "4", "4"]
    assert lines[1]["id"] == lines[2]["id"] == voice.line_id("4")
    assert engine.rendered == ["Get ready", "4"]

    clip = await client.get(f"/api/voice/lines/{lines[0]['id']}")
    assert clip.status_code == 200
    assert clip.headers["content-type"] == "audio/wav"
    assert clip.headers["cache-control"] == "private, max-age=31536000, immutable"
    assert clip.content[:4] == b"RIFF" and clip.content[8:12] == b"WAVE"


@pytest.mark.parametrize(
    "body",
    [
        {"texts": []},
        {"texts": ["   "]},
        {"texts": ["x" * 201]},
        {"texts": ["4"] * 101},
        {},
    ],
)
async def test_post_refuses_what_isnt_lines(client: AsyncClient, engine: FakeEngine, body: dict[str, object]) -> None:
    res = await client.post("/api/voice/lines", json=body)
    assert res.status_code == 422
    assert engine.rendered == []


async def test_a_line_of_200_characters_is_rendered(client: AsyncClient, engine: FakeEngine) -> None:
    res = await client.post("/api/voice/lines", json={"texts": ["x" * 200]})
    assert res.status_code == 200


async def test_get_of_a_line_never_rendered_is_404(client: AsyncClient, engine: FakeEngine) -> None:
    assert (await client.get(f"/api/voice/lines/{'a' * 64}")).status_code == 404
    assert (await client.get("/api/voice/lines/not-an-id")).status_code == 404


async def test_both_need_a_session(engine: FakeEngine) -> None:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as anonymous:
        assert (await anonymous.post("/api/voice/lines", json={"texts": ["4"]})).status_code == 401
        assert (await anonymous.get(f"/api/voice/lines/{voice.line_id('4')}")).status_code == 401
    assert engine.rendered == []


async def test_new_lines_are_limited_per_user_and_cached_ones_are_free(
    client: AsyncClient, engine: FakeEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(config, "VOICE_RENDERS_PER_USER_PER_HOUR", 3)
    assert (await client.post("/api/voice/lines", json={"texts": ["a", "b", "a"]})).status_code == 200
    # Cached: asked again as often as a screen likes.
    for _ in range(5):
        assert (await client.post("/api/voice/lines", json={"texts": ["a", "b"]})).status_code == 200
    over = await client.post("/api/voice/lines", json={"texts": ["a", "c", "d"]})
    assert over.status_code == 429
    assert 1 <= int(over.headers["retry-after"]) <= 60 * 60
    assert engine.rendered == ["a", "b"]
    # The one new line left this hour.
    assert (await client.post("/api/voice/lines", json={"texts": ["c"]})).status_code == 200
    assert engine.rendered == ["a", "b", "c"]


def test_the_cache_is_trimmed_to_its_cap_least_recently_used_first(
    engine: FakeEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    a, b = voice.render_lines(["a", "b"])
    path_a, path_b = voice.clip_path(a.id), voice.clip_path(b.id)
    assert path_a is not None and path_b is not None
    size = path_a.stat().st_size
    # b written after a, but a asked for again since: b is the one to go.
    os.utime(path_a, (500, 500))
    os.utime(path_b, (1000, 1000))
    voice.render_lines(["a"])
    monkeypatch.setattr(config, "VOICE_CACHE_MAX_MB", 2.5 * size / (1024 * 1024))
    (c,) = voice.render_lines(["c"])
    assert path_a.is_file() and not path_b.is_file()
    assert voice.read_clip(c.id) is not None
    # A trimmed line is rendered again when asked for.
    voice.render_lines(["b"])
    assert engine.rendered == ["a", "b", "c", "b"]


def test_trimming_never_deletes_the_requests_own_clips(engine: FakeEngine, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(config, "VOICE_CACHE_MAX_MB", 0)
    lines = voice.render_lines(["a", "b"])
    assert all(voice.read_clip(line.id) is not None for line in lines)
    voice.render_lines(["c"])
    assert [voice.read_clip(line.id) for line in lines] == [None, None]


async def test_off_unless_voice_enabled(client: AsyncClient, engine: FakeEngine, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(config, "VOICE_ENABLED", False)
    assert (await client.post("/api/voice/lines", json={"texts": ["4"]})).status_code == 404


def test_config_problem(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setattr(config, "VOICE_ENABLED", False)
    assert voice.config_problem() is None
    monkeypatch.setattr(config, "VOICE_ENABLED", True)
    monkeypatch.setattr(voice, "extra_installed", lambda: False)
    assert "voice extra" in (voice.config_problem() or "")
    monkeypatch.setattr(voice, "extra_installed", lambda: True)
    monkeypatch.setattr(config, "VOICE_MODEL_DIR", "")
    assert "VOICE_MODEL_DIR is unset" in (voice.config_problem() or "")
    monkeypatch.setattr(config, "VOICE_MODEL_DIR", str(tmp_path))
    assert voice.KOKORO_MODEL_FILE in (voice.config_problem() or "")
    (tmp_path / voice.KOKORO_MODEL_FILE).write_bytes(b"")
    (tmp_path / voice.KOKORO_VOICES_FILE).write_bytes(b"")
    assert voice.config_problem() is None
    monkeypatch.setattr(config, "VOICE_ENGINE", "piper")
    assert "only engine" in (voice.config_problem() or "")
