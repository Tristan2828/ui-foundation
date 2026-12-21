"""The voice model's download: a quiet connection is dropped and tried
again, a slow one is left alone, and only a file with the right hash is
kept. Against a server on this machine, never the network."""

import hashlib
import threading
import time
from collections.abc import Callable, Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

from foundation_backend.scripts import fetch_voice_model

NAME = "voice.bin"
BODY = b"a made-up model " * 64
QUIET = 0.5

Reply = Callable[[BaseHTTPRequestHandler], None]


class Server:
    """Answers each request with the next of `replies`, the last one from then on."""

    def __init__(self) -> None:
        self.replies: list[Reply] = []
        self.requests = 0
        self.stop = threading.Event()


@pytest.fixture
def server(monkeypatch: pytest.MonkeyPatch) -> Iterator[Server]:
    state = Server()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            reply = state.replies[min(state.requests, len(state.replies) - 1)]
            state.requests += 1
            reply(self)

        def log_message(self, format: str, *args: object) -> None:
            pass

    httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    monkeypatch.setenv("NO_PROXY", "*")
    monkeypatch.setattr(fetch_voice_model, "RELEASE", f"http://127.0.0.1:{httpd.server_port}")
    monkeypatch.setattr(fetch_voice_model, "FILES", {NAME: hashlib.sha256(BODY).hexdigest()})
    monkeypatch.setattr(fetch_voice_model, "QUIET_SECONDS", QUIET)
    monkeypatch.setattr(fetch_voice_model, "PAUSE_SECONDS", 0.0)
    yield state
    state.stop.set()
    httpd.shutdown()
    httpd.server_close()


def head(handler: BaseHTTPRequestHandler) -> None:
    handler.send_response(200)
    handler.send_header("Content-Length", str(len(BODY)))
    handler.end_headers()


def whole(handler: BaseHTTPRequestHandler) -> None:
    head(handler)
    handler.wfile.write(BODY)


def cut_short(handler: BaseHTTPRequestHandler) -> None:
    head(handler)
    handler.wfile.write(BODY[:100])


def slow(handler: BaseHTTPRequestHandler) -> None:
    """Never quiet for long, but longer than the quiet limit in all."""
    head(handler)
    step = len(BODY) // 10
    for start in range(0, len(BODY), step):
        handler.wfile.write(BODY[start : start + step])
        time.sleep(QUIET / 5)


def stalls(server: Server) -> Reply:
    def reply(handler: BaseHTTPRequestHandler) -> None:
        head(handler)
        handler.wfile.write(BODY[:100])
        server.stop.wait(30)

    return reply


def never_answers(server: Server) -> Reply:
    def reply(handler: BaseHTTPRequestHandler) -> None:
        server.stop.wait(30)

    return reply


def test_a_stalled_download_is_tried_again(server: Server, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    server.replies = [stalls(server), whole]
    fetch_voice_model.fetch(tmp_path)
    assert (tmp_path / NAME).read_bytes() == BODY
    assert server.requests == 2
    assert f"{NAME}: nothing received for 0.5 seconds, trying again (2 of 4)" in capsys.readouterr().out


def test_a_connection_closed_early_is_tried_again(server: Server, tmp_path: Path) -> None:
    server.replies = [cut_short, whole]
    fetch_voice_model.fetch(tmp_path)
    assert (tmp_path / NAME).read_bytes() == BODY
    assert server.requests == 2


@pytest.mark.parametrize("quiet", [stalls, never_answers])
def test_it_gives_up_naming_the_file(server: Server, tmp_path: Path, quiet: Callable[[Server], Reply]) -> None:
    server.replies = [quiet(server)]
    with pytest.raises(SystemExit) as stopped:
        fetch_voice_model.fetch(tmp_path)
    assert str(stopped.value) == (
        f"{NAME}: download failed 4 times, giving up. The last time: nothing received for 0.5 seconds."
    )
    assert server.requests == fetch_voice_model.TRIES
    assert list(tmp_path.iterdir()) == []


def test_a_slow_download_that_keeps_moving_is_not_cut_off(server: Server, tmp_path: Path) -> None:
    server.replies = [slow]
    started = time.monotonic()
    fetch_voice_model.fetch(tmp_path)
    assert time.monotonic() - started > QUIET
    assert (tmp_path / NAME).read_bytes() == BODY
    assert server.requests == 1


def test_a_file_with_the_wrong_hash_is_not_kept_or_tried_again(
    server: Server, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(fetch_voice_model, "FILES", {NAME: "0" * 64})
    server.replies = [whole]
    with pytest.raises(SystemExit, match=f"{NAME}: SHA-256 .* Not kept"):
        fetch_voice_model.fetch(tmp_path)
    assert server.requests == 1
    assert list(tmp_path.iterdir()) == []


def test_a_file_already_there_is_kept(server: Server, tmp_path: Path) -> None:
    (tmp_path / NAME).write_bytes(BODY)
    fetch_voice_model.fetch(tmp_path)
    assert server.requests == 0
