from __future__ import annotations

import base64
import io
from pathlib import Path
from typing import Any, Dict

import pytest
from PIL import Image

from src.model_loader import predict_pil_image

pytestmark = pytest.mark.integration


def _assert_prediction_shape(prediction: Dict[str, Any]) -> None:
    required_keys = {
        "disease",
        "confidence",
        "probabilities",
        "gradcam_image",
        "gradcam_overlay",
        "model_name",
        "device",
        "inference_time_ms",
        "is_simulation",
    }
    assert required_keys.issubset(prediction)
    assert prediction["disease"] in {"Early Blight", "Late Blight", "Healthy"}
    assert prediction["is_simulation"] is False


def _assert_png_data_uri(uri: str) -> None:
    prefix, encoded = uri.split(",", maxsplit=1)
    assert prefix == "data:image/png;base64"
    image = Image.open(io.BytesIO(base64.b64decode(encoded, validate=True)))
    image.load()
    assert image.mode == "RGB"
    assert image.size == (224, 224)


def test_new_checkpoint_loads_into_backend_model_loader(best_model_bundle) -> None:
    assert best_model_bundle.classes == ["Early Blight", "Late Blight", "Healthy"]
    assert best_model_bundle.model_path.name == "intellispray_mlops_best.pth"
    assert best_model_bundle.model.training is False


def test_real_prediction_probabilities_heatmap_and_overlay(
    best_model_bundle, real_sample_image: Path
) -> None:
    with Image.open(real_sample_image) as image:
        prediction = predict_pil_image(best_model_bundle, image)

    _assert_prediction_shape(prediction)
    probabilities = prediction["probabilities"]
    assert set(probabilities) == {"Early Blight", "Late Blight", "Healthy"}
    assert all(0.0 <= value <= 100.0 for value in probabilities.values())
    assert sum(probabilities.values()) == pytest.approx(100.0, abs=0.03)
    assert prediction["confidence"] == pytest.approx(
        max(probabilities.values()), abs=0.01
    )
    assert prediction["inference_time_ms"] >= 0.0
    _assert_png_data_uri(prediction["gradcam_image"])
    _assert_png_data_uri(prediction["gradcam_overlay"])


def test_health_endpoint_uses_new_checkpoint(best_model_api_client) -> None:
    response = best_model_api_client.get("/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "online"
    assert payload["model_loaded"] is True
    assert Path(payload["model_path"]).name == "intellispray_mlops_best.pth"
    assert payload["target_classes"] == ["Early Blight", "Late Blight", "Healthy"]


def test_prediction_endpoint_accepts_real_leaf_image(
    best_model_api_client, real_sample_image: Path
) -> None:
    response = best_model_api_client.post(
        "/predict",
        files={
            "image": (
                real_sample_image.name,
                real_sample_image.read_bytes(),
                "image/jpeg",
            )
        },
    )

    assert response.status_code == 200
    prediction = response.json()
    _assert_prediction_shape(prediction)
    assert sum(prediction["probabilities"].values()) == pytest.approx(
        100.0, abs=0.03
    )
    _assert_png_data_uri(prediction["gradcam_image"])
    _assert_png_data_uri(prediction["gradcam_overlay"])


@pytest.mark.parametrize(
    ("filename", "content", "expected_detail"),
    [
        ("broken.jpg", b"not an image", "Invalid or unsupported image file"),
        ("empty.jpg", b"", "Uploaded image file is empty"),
    ],
)
def test_prediction_endpoint_rejects_invalid_image_upload(
    best_model_api_client,
    filename: str,
    content: bytes,
    expected_detail: str,
) -> None:
    response = best_model_api_client.post(
        "/predict",
        files={"image": (filename, content, "image/jpeg")},
    )

    assert response.status_code == 400
    assert expected_detail in response.json()["detail"]


def test_prediction_endpoint_requires_image_upload(best_model_api_client) -> None:
    response = best_model_api_client.post("/predict")

    assert response.status_code == 422
