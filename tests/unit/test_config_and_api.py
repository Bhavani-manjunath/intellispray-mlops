from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from src import api
from src.config import PROJECT_ROOT, get_settings

pytestmark = pytest.mark.unit


def test_application_configuration_resolves_paths_and_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("MODEL_PATH", "models/example.pth")
    monkeypatch.setenv("LOG_DIR", "test-logs")
    monkeypatch.setenv("API_HOST", "0.0.0.0")
    monkeypatch.setenv("API_PORT", "8123")
    monkeypatch.setenv("CORS_ORIGINS", "https://example.test, http://localhost:5173")
    monkeypatch.setenv("LOG_LEVEL", "debug")

    settings = get_settings()

    assert settings.project_root == PROJECT_ROOT
    assert settings.model_path == (PROJECT_ROOT / "models" / "example.pth").resolve()
    assert settings.log_dir == (PROJECT_ROOT / "test-logs").resolve()
    assert settings.api_host == "0.0.0.0"
    assert settings.api_port == 8123
    assert settings.cors_origins == ["https://example.test", "http://localhost:5173"]
    assert settings.log_level == "DEBUG"


@pytest.mark.mocked
def test_health_endpoint_reports_degraded_when_model_loading_fails(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    def fail_model_load(_: Path):
        raise FileNotFoundError("mocked missing checkpoint")

    monkeypatch.setattr(api, "load_model_bundle", fail_model_load)
    monkeypatch.setenv("MONITORING_DB_PATH", str(tmp_path / "monitoring.sqlite3"))

    with TestClient(api.app) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "degraded"
    assert response.json()["model_loaded"] is False
    assert response.json()["error"] == "mocked missing checkpoint"
