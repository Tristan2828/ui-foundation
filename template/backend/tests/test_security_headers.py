"""The app's responses carry the package's security headers
(foundation_backend.security_headers, added in app/main.py), and the
policy they send is the one e2e/csp.spec.ts runs every screen under
(e2e/content-security-policy.txt): change one, change both. An app that
widens its policy (CSP_IMG_SRC, csp_extra=) puts the new policy in that
file, so the browser run checks the policy it really sends."""

from pathlib import Path

from httpx import AsyncClient

POLICY_FILE = Path(__file__).resolve().parents[2] / "e2e" / "content-security-policy.txt"


async def test_api_and_error_responses_carry_the_headers(client: AsyncClient) -> None:
    for path in ("/api/widgets", "/api/widgets/99999", "/api/nowhere"):
        response = await client.get(path)
        assert response.headers["x-content-type-options"] == "nosniff", path
        assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin", path
        assert response.headers["x-frame-options"] == "DENY", path
        assert "frame-ancestors 'none'" in response.headers["content-security-policy"], path
        # Tests run as development: never HSTS.
        assert "strict-transport-security" not in response.headers, path


async def test_the_policy_is_the_one_the_browser_run_checks(client: AsyncClient) -> None:
    sent = (await client.get("/api/widgets")).headers["content-security-policy"]
    assert sent == POLICY_FILE.read_text(encoding="utf-8").strip()
