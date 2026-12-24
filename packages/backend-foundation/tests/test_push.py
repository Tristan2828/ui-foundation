"""foundation_backend.push and foundation_backend.routers.push: Web Push.

The encryption is checked byte for byte against RFC 8291's worked example
(Appendix A), and every message is decrypted here as the browser would.
Nothing is sent over the network except to a local server, for redirects.
"""

import hashlib
import hmac
import json
import threading
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from typing import Any

import pytest
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from httpx import AsyncClient
from sqlmodel import col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import config, push, rate_window
from foundation_backend.models import PushSubscription, User
from foundation_backend.routers import push as push_router

b64 = push.b64url_encode
unb64 = push.b64url_decode

FCM = "https://fcm.googleapis.com/fcm/send/abc123"


class Device:
    """A browser's side of a subscription: its key pair and auth secret."""

    def __init__(self) -> None:
        self.key = ec.generate_private_key(ec.SECP256R1())
        self.auth = b"0123456789abcdef"

    @property
    def p256dh(self) -> str:
        return b64(push.public_key_bytes(self.key))

    def decrypt(self, body: bytes) -> bytes:
        """RFC 8291 from the receiving end, written out apart from foundation_backend.push."""
        salt, record_size, id_length = body[:16], int.from_bytes(body[16:20], "big"), body[20]
        as_public = body[21 : 21 + id_length]
        assert record_size == 4096
        ua_public = push.public_key_bytes(self.key)
        secret = self.key.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), as_public))

        def hkdf(salt: bytes, ikm: bytes, info: bytes, length: int) -> bytes:
            prk = hmac.new(salt, ikm, hashlib.sha256).digest()
            return hmac.new(prk, info + b"\x01", hashlib.sha256).digest()[:length]

        ikm = hkdf(self.auth, secret, b"WebPush: info\x00" + ua_public + as_public, 32)
        cek = hkdf(salt, ikm, b"Content-Encoding: aes128gcm\x00", 16)
        nonce = hkdf(salt, ikm, b"Content-Encoding: nonce\x00", 12)
        plain = AESGCM(cek).decrypt(nonce, body[21 + id_length :], None)
        assert plain.endswith(b"\x02"), "the last record ends with the 0x02 delimiter"
        return plain[:-1]


@pytest.fixture
def vapid_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


@pytest.fixture
def push_on(monkeypatch: pytest.MonkeyPatch, vapid_key: ec.EllipticCurvePrivateKey) -> None:
    monkeypatch.setattr(config, "PUSH_ENABLED", True)
    monkeypatch.setattr(config, "VAPID_PRIVATE_KEY", push.private_key_b64(vapid_key))
    monkeypatch.setattr(config, "VAPID_SUBJECT", "mailto:ops@example.com")


# ------------------------------------------------------------- RFC 8291


def test_encryption_matches_rfc_8291_appendix_a() -> None:
    server_key = push.load_private_key("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw")
    assert b64(push.public_key_bytes(server_key)) == (
        "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8"
    )
    body = push.encrypt(
        b"When I grow up, I want to be a watermelon",
        "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
        "BTBZMqHH6r4Tts7J_aSIgg",
        server_key=server_key,
        salt=unb64("DGv6ra1nlYgDCS1FRnbzlw"),
    )
    header = unb64(
        "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml"
        "mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8"
    )
    ciphertext = unb64("8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ")
    assert body == header + ciphertext


def test_a_message_decrypts_on_the_device_and_each_one_is_fresh() -> None:
    device = Device()
    first = push.encrypt(b'{"title":"Hi"}', device.p256dh, b64(device.auth))
    second = push.encrypt(b'{"title":"Hi"}', device.p256dh, b64(device.auth))
    assert device.decrypt(first) == b'{"title":"Hi"}'
    # A new key and salt per message: the same text never looks the same.
    assert first != second and first[:16] != second[:16]


def test_a_payload_too_big_for_one_record_is_refused() -> None:
    device = Device()
    with pytest.raises(ValueError):
        push.encrypt(b"x" * (push.MAX_PAYLOAD_BYTES + 1), device.p256dh, b64(device.auth))


# ---------------------------------------------------------------- VAPID


def test_the_vapid_header_is_an_es256_token_for_the_push_service(vapid_key: ec.EllipticCurvePrivateKey) -> None:
    header = push.vapid_authorization(FCM, vapid_key, "mailto:ops@example.com", now=1_000_000)
    token = header.removeprefix("vapid t=").split(", k=")[0]
    assert header.endswith(f", k={b64(push.public_key_bytes(vapid_key))}")
    head, claims, signature = token.split(".")
    assert json.loads(unb64(head)) == {"typ": "JWT", "alg": "ES256"}
    assert json.loads(unb64(claims)) == {
        "aud": "https://fcm.googleapis.com",
        "exp": 1_000_000 + push.VAPID_TOKEN_SECONDS,
        "sub": "mailto:ops@example.com",
    }
    raw = unb64(signature)
    assert len(raw) == 64
    der = encode_dss_signature(int.from_bytes(raw[:32], "big"), int.from_bytes(raw[32:], "big"))
    # Raises if the signature doesn't verify.
    vapid_key.public_key().verify(der, f"{head}.{claims}".encode(), ec.ECDSA(hashes.SHA256()))


def test_a_private_key_round_trips_through_its_base64url_form(vapid_key: ec.EllipticCurvePrivateKey) -> None:
    again = push.load_private_key(push.private_key_b64(vapid_key))
    assert push.public_key_bytes(again) == push.public_key_bytes(vapid_key)
    with pytest.raises(ValueError):
        push.load_private_key(b64(b"too short"))


# --------------------------------------------------------- the endpoint


@pytest.mark.parametrize(
    "endpoint",
    [
        FCM,
        "https://updates.push.services.mozilla.com/wpush/v2/gAAAA",
        "https://web.push.apple.com/QGuQyavXutnMH",
        "https://wns2-par02p.notify.windows.com/w/?token=BQYAAA",
    ],
)
def test_the_browsers_push_services_are_allowed(endpoint: str) -> None:
    assert push.endpoint_problem(endpoint) is None


@pytest.mark.parametrize(
    "endpoint",
    [
        "http://fcm.googleapis.com/fcm/send/abc",
        "https://fcm.googleapis.com.evil.example/fcm/send/abc",
        "https://evilfcm.googleapis.com/x",
        "https://169.254.169.254/latest/meta-data",
        "https://localhost/x",
        "https://fcm.googleapis.com:8443/x",
        "https://user@fcm.googleapis.com/x",
        "not a url",
    ],
)
def test_anywhere_else_is_refused(endpoint: str) -> None:
    assert push.endpoint_problem(endpoint) is not None


def test_a_redirect_from_the_endpoint_is_not_followed() -> None:
    hits: list[str] = []

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self) -> None:
            hits.append(self.path)
            # Read the body before answering, as a real server does: closing
            # a socket with unread data on it is a TCP reset on Windows, which
            # the client can see before the 302.
            self.rfile.read(int(self.headers.get("Content-Length", 0)))
            self.send_response(302)
            self.send_header("Location", "/elsewhere")
            self.end_headers()

        def log_message(self, *_: Any) -> None:
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        status = push.deliver(f"http://127.0.0.1:{server.server_port}/push", b"x", "vapid t=x, k=y", 60)
    finally:
        server.shutdown()
    assert status == 302
    assert hits == ["/push"]


# --------------------------------------------------------------- config


def test_config_problems_name_what_is_missing(monkeypatch: pytest.MonkeyPatch, push_on: None) -> None:
    assert push.config_problem() is None
    monkeypatch.setattr(config, "VAPID_SUBJECT", "ops@example.com")
    assert "VAPID_SUBJECT" in (push.config_problem() or "")
    monkeypatch.setattr(config, "VAPID_PRIVATE_KEY", "bm90IGEga2V5")
    assert "VAPID_PRIVATE_KEY" in (push.config_problem() or "")
    monkeypatch.setattr(config, "VAPID_PRIVATE_KEY", None)
    assert "VAPID_PRIVATE_KEY" in (push.config_problem() or "")
    monkeypatch.setattr(push, "crypto_installed", lambda: False)
    assert "push extra" in (push.config_problem() or "")
    monkeypatch.setattr(config, "PUSH_ENABLED", False)
    assert push.config_problem() is None


# ---------------------------------------------------------------- routes


def _subscription(device: Device, endpoint: str = FCM) -> dict[str, Any]:
    return {"endpoint": endpoint, "expirationTime": None, "keys": {"p256dh": device.p256dh, "auth": b64(device.auth)}}


async def test_every_route_is_404_when_push_is_off(client: AsyncClient) -> None:
    assert config.PUSH_ENABLED is False
    assert (await client.get("/api/push/public-key")).status_code == 404
    assert (await client.post("/api/push/subscriptions", json=_subscription(Device()))).status_code == 404
    assert (await client.delete("/api/push/subscriptions/1")).status_code == 404
    assert (await client.delete(f"/api/push/subscriptions/{2**63}")).status_code == 404


async def test_the_public_key_is_the_configured_keys(
    client: AsyncClient, push_on: None, vapid_key: ec.EllipticCurvePrivateKey
) -> None:
    response = await client.get("/api/push/public-key")
    assert response.status_code == 200
    assert response.json() == {"publicKey": b64(push.public_key_bytes(vapid_key))}


async def test_a_device_subscribes_once_however_often_it_asks(
    client: AsyncClient, session: AsyncSession, push_on: None
) -> None:
    device = Device()
    first = await client.post("/api/push/subscriptions", json=_subscription(device))
    assert first.status_code == 201
    renewed = Device()
    again = await client.post("/api/push/subscriptions", json=_subscription(renewed))
    assert again.status_code == 201
    assert again.json() == first.json()
    rows = (await session.exec(select(PushSubscription))).all()
    assert [(row.endpoint, row.p256dh, row.user_id) for row in rows] == [(FCM, renewed.p256dh, 1)]


async def test_a_subscription_to_somewhere_else_or_with_bad_keys_is_a_422(client: AsyncClient, push_on: None) -> None:
    elsewhere = await client.post("/api/push/subscriptions", json=_subscription(Device(), "https://example.com/x"))
    assert elsewhere.status_code == 422
    assert elsewhere.json()["detail"][0]["loc"] == ["body", "endpoint"]
    bad_keys = _subscription(Device())
    bad_keys["keys"]["p256dh"] = b64(b"\x04" + b"\x00" * 64)
    response = await client.post("/api/push/subscriptions", json=bad_keys)
    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "keys"]


async def test_a_user_keeps_their_newest_devices_up_to_the_cap(
    client: AsyncClient, session: AsyncSession, push_on: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(push_router, "MAX_DEVICES_PER_USER", 2)
    device = Device()
    for name in ("a", "b", "c"):
        assert (await client.post("/api/push/subscriptions", json=_subscription(device, f"{FCM}-{name}"))).status_code == 201
    endpoints = (await session.exec(select(col(PushSubscription.endpoint)).order_by(col(PushSubscription.id)))).all()
    assert endpoints == [f"{FCM}-b", f"{FCM}-c"]


async def test_an_expiration_time_that_isnt_whole_is_accepted(client: AsyncClient, push_on: None) -> None:
    body = _subscription(Device())
    body["expirationTime"] = 1767225600000.5
    assert (await client.post("/api/push/subscriptions", json=body)).status_code == 201


async def test_a_user_deletes_their_own_device_and_no_one_elses(
    client: AsyncClient, session: AsyncSession, push_on: None
) -> None:
    session.add(User(id=2, email="other@example.com", name="Other", password_hash="unused"))
    await session.flush()
    session.add(
        PushSubscription(
            id=50, user_id=2, endpoint=f"{FCM}-other", p256dh="x", auth="y", created_at=datetime.now(timezone.utc)
        )
    )
    await session.commit()
    mine = (await client.post("/api/push/subscriptions", json=_subscription(Device()))).json()["id"]
    assert (await client.delete("/api/push/subscriptions/50")).status_code == 404
    assert (await client.delete(f"/api/push/subscriptions/{mine}")).status_code == 204
    assert (await client.delete(f"/api/push/subscriptions/{mine}")).status_code == 404
    left = (await session.exec(select(col(PushSubscription.id)))).all()
    assert left == [50]


# ------------------------------------------------------------------ send


class PushService:
    """Stands in for deliver(): records each POST, answers 201 unless told otherwise."""

    def __init__(self) -> None:
        self.sent: list[dict[str, Any]] = []
        self.statuses: dict[str, int] = {}

    def deliver(self, endpoint: str, body: bytes, authorization: str, ttl: int) -> int:
        self.sent.append({"endpoint": endpoint, "body": body, "authorization": authorization, "ttl": ttl})
        return self.statuses.get(endpoint, 201)


@pytest.fixture
def push_service(monkeypatch: pytest.MonkeyPatch) -> PushService:
    service = PushService()
    monkeypatch.setattr(push, "deliver", service.deliver)
    return service


async def _subscribe(session: AsyncSession, device: Device, endpoint: str, user_id: int = 1) -> None:
    session.add(
        PushSubscription(
            user_id=user_id, endpoint=endpoint, p256dh=device.p256dh, auth=b64(device.auth), created_at=datetime.now(timezone.utc)
        )
    )
    await session.commit()


async def test_send_push_reaches_every_device_and_drops_the_gone_ones(
    session: AsyncSession, push_on: None, push_service: PushService
) -> None:
    statuses = push_service.statuses
    phone, laptop, old = Device(), Device(), Device()
    await _subscribe(session, phone, f"{FCM}-phone")
    await _subscribe(session, laptop, "https://updates.push.services.mozilla.com/wpush/v2/laptop")
    await _subscribe(session, old, f"{FCM}-old")
    statuses[f"{FCM}-old"] = 410
    statuses["https://updates.push.services.mozilla.com/wpush/v2/laptop"] = 503

    result = await push.send_push(session, 1, "Time to stretch", "Two minutes.", "/routines/3", tag="reminder-3")

    assert (result.sent, result.removed, result.failed) == (1, 1, 1)
    assert result.summary() == "1 sent, 1 gone, 1 failed"
    phone_message = next(sent for sent in push_service.sent if sent["endpoint"] == f"{FCM}-phone")
    assert json.loads(phone.decrypt(phone_message["body"])) == {
        "title": "Time to stretch",
        "body": "Two minutes.",
        "url": "/routines/3",
        "tag": "reminder-3",
    }
    assert phone_message["authorization"].startswith("vapid t=")
    assert phone_message["ttl"] == push.DEFAULT_TTL_SECONDS
    endpoints = (await session.exec(select(col(PushSubscription.endpoint)).order_by(col(PushSubscription.id)))).all()
    assert endpoints == [f"{FCM}-phone", "https://updates.push.services.mozilla.com/wpush/v2/laptop"]


async def test_a_device_its_push_service_refuses_for_good_is_dropped_and_a_busy_one_kept(
    session: AsyncSession, push_on: None, push_service: PushService
) -> None:
    # 400, 401 and 403 answer the same for that subscription every time (one
    # made with another VAPID key, say): kept, it would fail every send for
    # good. 429 and 5xx are the service's own trouble: kept for the next send.
    refused = {400: f"{FCM}-bad", 401: f"{FCM}-unauthorized", 403: f"{FCM}-other-key"}
    busy = {429: f"{FCM}-busy", 503: f"{FCM}-down"}
    for status, endpoint in {**refused, **busy}.items():
        await _subscribe(session, Device(), endpoint)
        push_service.statuses[endpoint] = status

    result = await push.send_push(session, 1, "Hi")

    assert (result.sent, result.removed, result.failed) == (0, 3, 2)
    left = (await session.exec(select(col(PushSubscription.endpoint)).order_by(col(PushSubscription.id)))).all()
    assert left == list(busy.values())


async def test_send_push_never_sends_to_a_host_no_longer_allowed(
    session: AsyncSession, push_on: None, push_service: PushService, monkeypatch: pytest.MonkeyPatch
) -> None:
    await _subscribe(session, Device(), FCM)
    monkeypatch.setattr(config, "PUSH_ALLOWED_HOSTS", ("updates.push.services.mozilla.com",))
    result = await push.send_push(session, 1, "Hi")
    assert (result.sent, result.failed) == (0, 1)
    assert push_service.sent == []


async def test_a_message_opens_a_path_in_the_app_only(session: AsyncSession, push_on: None) -> None:
    for url in ("https://example.com", "//example.com/x", "routines"):
        with pytest.raises(ValueError):
            await push.send_push(session, 1, "Hi", url=url)


def test_a_message_carries_renotify_and_a_done_action_as_json() -> None:
    action = push.PushAction("/api/reminders/7/done", {"occurrence": "2026-11-05T09:00:00+00:00"})
    message = push.PushMessage("Water the plants", url="/reminders/7", tag="reminder-7", renotify=True, action=action)
    assert json.loads(message.payload()) == {
        "title": "Water the plants",
        "body": "",
        "url": "/reminders/7",
        "tag": "reminder-7",
        "renotify": True,
        "action": {"title": "Done", "path": "/api/reminders/7/done", "body": {"occurrence": "2026-11-05T09:00:00+00:00"}},
    }
    # Without the new fields the payload is byte for byte what it was; renotify needs a tag.
    assert json.loads(push.PushMessage("Hi", tag="t").payload()) == {"title": "Hi", "body": "", "url": "/", "tag": "t"}
    assert "renotify" not in json.loads(push.PushMessage("Hi", renotify=True).payload())


@pytest.mark.parametrize(
    "path", ["https://example.com/done", "//example.com/done", "/\\example.com/done", "api/done", "/a\nb", "/a\\b"]
)
def test_an_action_posts_only_to_a_path_in_the_app(path: str) -> None:
    with pytest.raises(ValueError, match="app's own"):
        push.PushMessage("Hi", action=push.PushAction(path)).payload()


def test_an_action_needs_a_title_and_a_body_that_fits() -> None:
    with pytest.raises(ValueError, match="title"):
        push.PushMessage("Hi", action=push.PushAction("/done", title=" ")).payload()
    with pytest.raises(ValueError, match="at most"):
        push.PushMessage("Hi", action=push.PushAction("/done", {"note": "x" * push.MAX_PAYLOAD_BYTES})).payload()


async def test_send_push_carries_the_action_and_renotify_to_the_device(
    session: AsyncSession, push_on: None, push_service: PushService
) -> None:
    phone = Device()
    await _subscribe(session, phone, FCM)
    action = push.PushAction("/api/reminders/3/done", {"occurrence": "2026-11-05T09:00:00+00:00"})
    result = await push.send_push(session, 1, "Stretch", url="/routines/3", tag="reminder-3", renotify=True, action=action)
    assert result.sent == 1
    data = json.loads(phone.decrypt(push_service.sent[0]["body"]))
    assert data["renotify"] is True
    assert data["action"] == {"title": "Done", "path": "/api/reminders/3/done", "body": {"occurrence": "2026-11-05T09:00:00+00:00"}}


# ------------------------------------------------------- the device list


@pytest.fixture(autouse=True)
def _fresh_rate_window() -> None:
    rate_window.reset()


IPHONE_SAFARI = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
)
WINDOWS_CHROME = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)


@pytest.mark.parametrize(
    ("user_agent", "name"),
    [
        (IPHONE_SAFARI, "iPhone, Safari"),
        (
            "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
            "iPhone, Home Screen app",
        ),
        (
            "Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) "
            "Version/17.6 Mobile/15E148 Safari/604.1",
            "iPad, Safari",
        ),
        (
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Mobile Safari/537.36",
            "Android, Chrome",
        ),
        (
            "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) "
            "SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
            "Android, Samsung Internet",
        ),
        (WINDOWS_CHROME, "Windows, Chrome"),
        (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
            "Windows, Edge",
        ),
        (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) "
            "Version/18.1 Safari/605.1.15",
            "Mac, Safari",
        ),
        ("Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:132.0) Gecko/20100101 Firefox/132.0", "Mac, Firefox"),
        ("Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0", "Linux, Firefox"),
        (
            "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36",
            "Chromebook, Chrome",
        ),
        ("curl/8.4.0", None),
        ("", None),
        (None, None),
    ],
)
def test_a_device_is_named_from_its_user_agent(user_agent: str | None, name: str | None) -> None:
    assert push.device_name(user_agent) == name


def test_a_name_is_at_most_60_characters() -> None:
    assert len(push.device_name("Windows Chrome/1 " + "x" * 200) or "") <= push.MAX_DEVICE_NAME


# The vector the package's tests/use-push-permission.test.ts checks its
# browser-side hash against: both must give the same string.
HASH_VECTOR = (FCM, "05WsUk2skTnEadK3gumTP-dXSxF6KLphv0QpFkDOJ84")


def test_the_endpoint_hash_is_base64url_sha256_without_padding() -> None:
    endpoint, expected = HASH_VECTOR
    assert push.endpoint_hash(endpoint) == expected
    assert "=" not in expected


async def _other_user(session: AsyncSession) -> None:
    session.add(User(id=2, email="other@example.com", name="Other", password_hash="unused"))
    await session.commit()


async def test_every_new_route_is_404_when_push_is_off(client: AsyncClient) -> None:
    assert config.PUSH_ENABLED is False
    assert (await client.get("/api/push/subscriptions")).status_code == 404
    assert (await client.patch("/api/push/subscriptions/1", json={"name": "Phone"})).status_code == 404
    assert (await client.post("/api/push/subscriptions/1/test", json={"url": "/"})).status_code == 404


async def test_the_list_is_mine_only_newest_first_without_endpoints_or_keys(
    client: AsyncClient, session: AsyncSession, push_on: None
) -> None:
    await _other_user(session)
    session.add(
        PushSubscription(
            user_id=2, endpoint=f"{FCM}-other", p256dh="x", auth="y", name="Theirs", created_at=datetime.now(timezone.utc)
        )
    )
    await session.commit()
    device = Device()
    older = await client.post(
        "/api/push/subscriptions", json=_subscription(device, f"{FCM}-old"), headers={"user-agent": WINDOWS_CHROME}
    )
    newer = await client.post("/api/push/subscriptions", json=_subscription(device, FCM), headers={"user-agent": IPHONE_SAFARI})
    response = await client.get("/api/push/subscriptions")
    assert response.status_code == 200
    devices = response.json()
    assert [d["id"] for d in devices] == [newer.json()["id"], older.json()["id"]]
    assert [d["name"] for d in devices] == ["iPhone, Safari", "Windows, Chrome"]
    assert set(devices[0]) == {"id", "name", "createdAt", "endpointHash"}
    assert devices[0]["endpointHash"] == HASH_VECTOR[1]
    text = response.text
    assert "fcm.googleapis.com" not in text and device.p256dh not in text and "Theirs" not in text


async def test_subscribing_again_keeps_the_name_and_date_and_fills_a_missing_name(
    client: AsyncClient, session: AsyncSession, push_on: None
) -> None:
    added = datetime(2026, 10, 28, 9, 0, tzinfo=timezone.utc)
    session.add(PushSubscription(id=7, user_id=1, endpoint=FCM, p256dh="x", auth="y", created_at=added))
    await session.commit()
    headers = {"user-agent": IPHONE_SAFARI}
    assert (await client.post("/api/push/subscriptions", json=_subscription(Device()), headers=headers)).json() == {"id": 7}
    listed = (await client.get("/api/push/subscriptions")).json()
    assert listed[0]["name"] == "iPhone, Safari"
    assert listed[0]["createdAt"].startswith("2026-10-28T09:00:00")
    assert (await client.patch("/api/push/subscriptions/7", json={"name": "Kitchen iPad"})).status_code == 200
    await client.post("/api/push/subscriptions", json=_subscription(Device()), headers={"user-agent": WINDOWS_CHROME})
    again = (await client.get("/api/push/subscriptions")).json()[0]
    assert again["name"] == "Kitchen iPad"
    assert again["createdAt"].startswith("2026-10-28T09:00:00")


async def test_a_rename_is_trimmed_between_1_and_60_characters_and_mine_only(
    client: AsyncClient, session: AsyncSession, push_on: None
) -> None:
    await _other_user(session)
    session.add(
        PushSubscription(id=50, user_id=2, endpoint=f"{FCM}-other", p256dh="x", auth="y", created_at=datetime.now(timezone.utc))
    )
    await session.commit()
    mine = (await client.post("/api/push/subscriptions", json=_subscription(Device()))).json()["id"]
    renamed = await client.patch(f"/api/push/subscriptions/{mine}", json={"name": "  Work laptop  "})
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Work laptop"
    assert set(renamed.json()) == {"id", "name", "createdAt", "endpointHash"}
    for bad in ("   ", "x" * 61):
        refused = await client.patch(f"/api/push/subscriptions/{mine}", json={"name": bad})
        assert refused.status_code == 422
        assert refused.json()["detail"][0]["loc"] == ["body", "name"]
    assert (await client.patch(f"/api/push/subscriptions/{mine}", json={"name": "x" * 60})).status_code == 200
    assert (await client.patch("/api/push/subscriptions/50", json={"name": "Mine now"})).status_code == 404
    theirs = await session.get(PushSubscription, 50)
    assert theirs is not None and theirs.name is None


async def _my_device_id(client: AsyncClient, endpoint: str) -> int:
    devices = (await client.get("/api/push/subscriptions")).json()
    return int(next(d["id"] for d in devices if d["endpointHash"] == push.endpoint_hash(endpoint)))


async def test_a_test_goes_to_that_device_only(
    client: AsyncClient, session: AsyncSession, push_on: None, push_service: PushService
) -> None:
    phone, laptop = Device(), Device()
    await _subscribe(session, phone, f"{FCM}-phone")
    await _subscribe(session, laptop, f"{FCM}-laptop")
    phone_id = await _my_device_id(client, f"{FCM}-phone")
    response = await client.post(f"/api/push/subscriptions/{phone_id}/test", json={"url": "/settings/notifications"})
    assert response.status_code == 204
    assert [sent["endpoint"] for sent in push_service.sent] == [f"{FCM}-phone"]
    assert json.loads(phone.decrypt(push_service.sent[0]["body"])) == {
        "title": "Test notification",
        "body": "Notifications work on this device.",
        "url": "/settings/notifications",
        "tag": "push-test",
    }


async def test_a_test_to_another_users_device_or_a_bad_url_is_refused(
    client: AsyncClient, session: AsyncSession, push_on: None, push_service: PushService
) -> None:
    await _other_user(session)
    await _subscribe(session, Device(), f"{FCM}-other", user_id=2)
    theirs = (await session.exec(select(col(PushSubscription.id)))).one()
    assert (await client.post(f"/api/push/subscriptions/{theirs}/test", json={"url": "/"})).status_code == 404
    await _subscribe(session, Device(), FCM)
    mine = await _my_device_id(client, FCM)
    for url in ("https://example.com", "//example.com/x"):
        refused = await client.post(f"/api/push/subscriptions/{mine}/test", json={"url": url})
        assert refused.status_code == 422
        assert refused.json()["detail"][0]["loc"] == ["body", "url"]
    assert push_service.sent == []


async def test_a_test_to_a_device_gone_from_its_push_service_deletes_it(
    client: AsyncClient, session: AsyncSession, push_on: None, push_service: PushService
) -> None:
    await _subscribe(session, Device(), FCM)
    push_service.statuses[FCM] = 410
    mine = await _my_device_id(client, FCM)
    response = await client.post(f"/api/push/subscriptions/{mine}/test", json={"url": "/"})
    assert response.status_code == 404
    assert response.json() == {"detail": "This device can't be reached any more."}
    assert (await client.get("/api/push/subscriptions")).json() == []


async def test_a_test_the_push_service_refuses_otherwise_is_a_502_and_kept(
    client: AsyncClient, session: AsyncSession, push_on: None, push_service: PushService
) -> None:
    await _subscribe(session, Device(), FCM)
    push_service.statuses[FCM] = 503
    mine = await _my_device_id(client, FCM)
    response = await client.post(f"/api/push/subscriptions/{mine}/test", json={"url": "/"})
    assert response.status_code == 502
    assert response.json() == {"detail": "The push service didn't take it. Try again later."}
    assert len((await client.get("/api/push/subscriptions")).json()) == 1


async def test_the_sixth_test_in_a_minute_is_a_429_with_retry_after(
    client: AsyncClient, session: AsyncSession, push_on: None, push_service: PushService
) -> None:
    await _subscribe(session, Device(), FCM)
    mine = await _my_device_id(client, FCM)
    for _ in range(push_router.TEST_SENDS_PER_MINUTE):
        assert (await client.post(f"/api/push/subscriptions/{mine}/test", json={"url": "/"})).status_code == 204
    limited = await client.post(f"/api/push/subscriptions/{mine}/test", json={"url": "/"})
    assert limited.status_code == 429
    assert 1 <= int(limited.headers["retry-after"]) <= 60
    assert len(push_service.sent) == push_router.TEST_SENDS_PER_MINUTE
