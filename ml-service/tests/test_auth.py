import os
import pytest
from fastapi.testclient import TestClient

os.environ["ML_SERVICE_SECRET"] = "test-ml-internal-secret-value-123"

from app.config import get_settings, load_matching_config  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def reset_settings_cache():
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


client = TestClient(app)
VALID_HEADERS = {"X-Internal-Secret": "test-ml-internal-secret-value-123"}


def test_health_is_public():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_internal_routes_reject_missing_secret():
    assert client.get("/internal/ping").status_code == 403
    assert client.get("/internal/matching-config").status_code == 403


def test_internal_routes_reject_wrong_secret():
    res = client.get("/internal/ping", headers={"X-Internal-Secret": "wrong-secret"})
    assert res.status_code == 403


def test_internal_routes_allow_valid_secret():
    ping = client.get("/internal/ping", headers=VALID_HEADERS)
    assert ping.status_code == 200
    assert ping.json()["message"] == "Internal secret verified"


def test_matching_config_weights_sum_to_one():
    res = client.get("/internal/matching-config", headers=VALID_HEADERS)
    assert res.status_code == 200
    config = res.json()
    assert config == load_matching_config()
    weights = config["weights"]
    assert weights["skillOverlap"] == 0.50
    assert weights["semanticSimilarity"] == 0.35
    assert weights["experienceFit"] == 0.15
    assert abs(sum(weights.values()) - 1.0) < 1e-6
    assert config["embeddingInputs"]["candidate"] == [
        "skills",
        "experience.description",
        "projects",
    ]
