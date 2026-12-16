from __future__ import annotations

import hashlib
import io
import json
import sqlite3
from dataclasses import replace
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from src import api
from src.model_loader import CANONICAL_CLASSES
from src.monitoring import (
    DRIFT_JENSEN_SHANNON_THRESHOLD,
    DRIFT_MIN_SAMPLE_SIZE,
    MonitoringStore,
    jensen_shannon_divergence,
)

pytestmark = pytest.mark.unit


def _write_reference(path: Path) -> dict[str, object]:
    reference = {
        "schema_version": 1,
        "reference_split": "val",
        "reference_sample_count": 300,
        "reference_class_counts": {
            "Early Blight": 100,
            "Late Blight": 100,
            "Healthy": 100,
        },
        "dataset_manifest_sha256": "a" * 64,
        "model_filename": "intellispray_mlops_best.pth",
        "model_sha256": "b" * 64,
    }
    path.write_text(json.dumps(reference), encoding="utf-8")
    return reference


def test_prediction_metrics_persist_without_retaining_upload_metadata(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    database_path = tmp_path / "monitoring.sqlite3"
    checkpoint_path = tmp_path / "intellispray_mlops_best.pth"
    checkpoint_path.write_bytes(b"test checkpoint fingerprint")
    model_sha256 = hashlib.sha256(checkpoint_path.read_bytes()).hexdigest()
    reference_path = tmp_path / "reference.json"
    reference = _write_reference(reference_path)
    reference["model_sha256"] = model_sha256
    reference_path.write_text(json.dumps(reference), encoding="utf-8")

    fake_bundle = SimpleNamespace(
        model_path=checkpoint_path,
        device="cpu",
        classes=list(CANONICAL_CLASSES),
        checkpoint_classes=list(CANONICAL_CLASSES),
    )
    fake_result = {
        "disease": "Early Blight",
        "confidence": 42.5,
        "probabilities": {"Early Blight": 42.5, "Late Blight": 30.0, "Healthy": 27.5},
        "gradcam_image": "data:image/png;base64,",
        "gradcam_overlay": "data:image/png;base64,",
        "model_name": "MobileNetV2 PyTorch (intellispray_mlops_best.pth)",
        "device": "cpu",
        "inference_time_ms": 15.5,
        "is_simulation": False,
    }

    def fake_prediction(bundle, image):
        assert bundle is fake_bundle
        assert image.size == (8, 8)
        return fake_result

    monkeypatch.setattr(api, "load_model_bundle", lambda _: fake_bundle)
    monkeypatch.setattr(api, "predict_pil_image", fake_prediction)
    monkeypatch.setenv("MONITORING_DB_PATH", str(database_path))
    monkeypatch.setattr(
        api,
        "MonitoringStore",
        lambda path: MonitoringStore(path, reference_path),
    )
    monkeypatch.setattr(
        api,
        "settings",
        replace(
            api.settings,
            model_path=checkpoint_path,
        ),
    )

    image_buffer = io.BytesIO()
    Image.new("RGB", (8, 8), color=(30, 120, 45)).save(image_buffer, format="PNG")

    with TestClient(api.app) as client:
        response = client.post(
            "/predict",
            files={
                "image": (
                    "private-leaf-name.png",
                    image_buffer.getvalue(),
                    "image/png",
                )
            },
        )
        assert response.status_code == 200

        invalid_response = client.post(
            "/predict",
            files={"image": ("invalid.txt", b"not an image", "text/plain")},
        )
        assert invalid_response.status_code == 400

        missing_image_response = client.post("/predict")
        assert missing_image_response.status_code == 422

        summary = client.get("/monitoring").json()
        assert summary["total_requests"] == 3
        assert summary["successful_predictions"] == 1
        assert summary["failed_requests"] == 2
        assert summary["class_distribution"]["Early Blight"]["count"] == 1
        assert summary["average_confidence_percent"] == 42.5
        assert summary["average_inference_latency_ms"] == 15.5
        assert summary["low_confidence_predictions"] == 1
        assert summary["drift"]["status"] == "insufficient_data"

    with TestClient(api.app) as restarted_client:
        persisted = restarted_client.get("/monitoring").json()

    assert persisted["total_requests"] == 3
    assert persisted["successful_predictions"] == 1
    assert persisted["model_sha256"] == model_sha256
    assert "private-leaf-name.png" not in caplog.text

    with sqlite3.connect(database_path) as connection:
        columns = {
            row[1]
            for row in connection.execute("PRAGMA table_info(prediction_events)")
        }
    assert columns == {
        "id",
        "recorded_at",
        "disease",
        "confidence",
        "inference_latency_ms",
        "low_confidence",
        "model_sha256",
    }


def test_distribution_drift_requires_minimum_sample_and_uses_js_divergence(
    tmp_path: Path,
) -> None:
    reference_path = tmp_path / "reference.json"
    _write_reference(reference_path)
    store = MonitoringStore(tmp_path / "monitoring.sqlite3", reference_path)
    model_sha256 = "b" * 64

    before_minimum = store.summary(
        "intellispray_mlops_best.pth", model_sha256, model_loaded=True
    )
    assert before_minimum["drift"]["status"] == "insufficient_data"
    assert before_minimum["drift"]["minimum_sample_size"] == DRIFT_MIN_SAMPLE_SIZE
    assert before_minimum["drift"]["threshold"] == DRIFT_JENSEN_SHANNON_THRESHOLD

    for _ in range(DRIFT_MIN_SAMPLE_SIZE):
        store.record_success("Early Blight", 80.0, 10.0, "b" * 64)
    for _ in range(20):
        store.record_success("Healthy", 80.0, 10.0, "c" * 64)

    after_minimum = store.summary(
        "intellispray_mlops_best.pth", model_sha256, model_loaded=True
    )
    assert after_minimum["drift"]["status"] == "drift_detected"
    assert after_minimum["recent_window"]["sample_size"] == DRIFT_MIN_SAMPLE_SIZE
    assert after_minimum["drift"]["divergence"] is not None


def test_jensen_shannon_divergence_is_zero_for_equal_distributions() -> None:
    balanced = {label: 10 for label in CANONICAL_CLASSES}
    assert jensen_shannon_divergence(balanced, balanced) == pytest.approx(0.0)
