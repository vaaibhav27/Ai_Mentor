import pytest
from fastapi.testclient import TestClient

from backend.config import get_cors_allowed_origins
from backend.main import create_app


def test_origins_match_browser_serialization(monkeypatch):
    monkeypatch.setenv(
        "CORS_ALLOWED_ORIGINS", "https://Learn.Example:443/, http://[::1]:80, https://app.example:8443"
    )

    assert get_cors_allowed_origins() == [
        "https://learn.example", "http://[::1]", "https://app.example:8443"
    ]


@pytest.mark.parametrize("origin", ["http://localhost:5173", "http://localhost:5174"])
def test_local_origins_are_allowed_by_default(monkeypatch, origin):
    monkeypatch.delenv("CORS_ALLOWED_ORIGINS", raising=False)
    response = TestClient(create_app()).get("/", headers={"Origin": origin})

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin
    assert "access-control-allow-credentials" not in response.headers


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv(
        "CORS_ALLOWED_ORIGINS", " https://learn.example/ , , https://admin.example:8443 "
    )
    return TestClient(create_app())


@pytest.mark.parametrize("origin", ["https://learn.example", "https://admin.example:8443"])
def test_deployed_origins_are_allowed(client, origin):
    response = client.get("/", headers={"Origin": origin})

    assert response.headers["access-control-allow-origin"] == origin
    assert "Origin" in response.headers["vary"]


@pytest.mark.parametrize(
    "origin",
    ["http://localhost:5173", "https://unknown.example", "https://admin.example", "null"],
)
def test_unlisted_origins_receive_no_cors_grant(client, origin):
    response = client.get("/", headers={"Origin": origin})

    assert "access-control-allow-origin" not in response.headers


def test_empty_configuration_disables_cross_origin_access(monkeypatch):
    monkeypatch.setenv("CORS_ALLOWED_ORIGINS", " , ")
    response = TestClient(create_app()).get("/", headers={"Origin": "http://localhost:5173"})

    assert "access-control-allow-origin" not in response.headers


def preflight(client, origin, method, headers):
    return client.options(
        "/generate",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": method,
            "Access-Control-Request-Headers": headers,
        },
    )


def test_preflight_allows_api_methods_and_bearer_authorization(client):
    origin = "https://learn.example"
    response = preflight(client, origin, "POST", "Authorization, Content-Type")

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin
    assert "access-control-allow-credentials" not in response.headers
    assert set(response.headers["access-control-allow-methods"].split(", ")) == {
        "GET", "POST", "HEAD"
    }
    allowed_headers = response.headers["access-control-allow-headers"].lower()
    assert "authorization" in allowed_headers
    assert "content-type" in allowed_headers


@pytest.mark.parametrize(
    ("origin", "method", "headers"),
    [
        ("https://unknown.example", "POST", "Authorization"),
        ("https://learn.example", "DELETE", "Authorization"),
        ("https://learn.example", "POST", "X-Service-Key"),
    ],
)
def test_disallowed_preflight_is_rejected(client, origin, method, headers):
    response = preflight(client, origin, method, headers)

    assert response.status_code == 400
    if origin == "https://unknown.example":
        assert "access-control-allow-origin" not in response.headers
    assert "access-control-allow-credentials" not in response.headers


def test_allowed_origin_still_requires_oauth(monkeypatch, client):
    monkeypatch.setenv("OAUTH_ISSUER", "https://issuer.example")
    monkeypatch.setenv("OAUTH_AUDIENCE", "ai-service")
    monkeypatch.setenv("OAUTH_JWKS_URL", "https://issuer.example/jwks")
    monkeypatch.setenv("OAUTH_REQUIRED_SCOPE", "ai:access")
    response = client.get("/voices", headers={"Origin": "https://learn.example"})

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.headers["access-control-allow-origin"] == "https://learn.example"


@pytest.mark.parametrize(
    "invalid",
    [
        "*",
        "https://*.example",
        "null",
        "https://learn.example/path",
        "https://user@learn.example",
        "https://learn.example:invalid",
        "https://learn.example?query",
        "https://learn.example#fragment",
        "file://localhost",
    ],
)
def test_invalid_origin_prevents_startup(monkeypatch, invalid):
    monkeypatch.setenv("CORS_ALLOWED_ORIGINS", f"https://learn.example, {invalid}")

    with pytest.raises(ValueError, match="CORS_ALLOWED_ORIGINS"):
        create_app()
