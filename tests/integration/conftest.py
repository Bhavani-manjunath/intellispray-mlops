from __future__ import annotations

from dataclasses import replace
from pathlib import Path
from typing import Iterator

import pytest
import torch
from fastapi.testclient import TestClient

from src.config import PROJECT_ROOT
from src.model_loader import LoadedModelBundle, load_model_bundle

BEST_CHECKPOINT = PROJECT_ROOT / "models" / "intellispray_mlops_best.pth"
SAMPLE_IMAGES = PROJECT_ROOT / "sample_images"


def _require_checkpoint() -> None:
    if not BEST_CHECKPOINT.is_file():
        pytest.skip("Phase 4 checkpoint is not present; integration assets are required.")


def _find_sample_image() -> Path:
    for image_path in sorted(SAMPLE_IMAGES.rglob("*")):
        if image_path.is_file() and image_path.suffix.lower() in {
            ".jpg",
            ".jpeg",
            ".png",
            ".webp",
            ".bmp",
        }:
            return image_path
    pytest.skip("Real sample leaf images are not present.")


@pytest.fixture(scope="module")
def best_checkpoint_path() -> Path:
    _require_checkpoint()
    return BEST_CHECKPOINT


@pytest.fixture(scope="module")
def real_sample_image() -> Path:
    return _find_sample_image()


@pytest.fixture(scope="module")
def best_model_bundle(best_checkpoint_path: Path) -> LoadedModelBundle:
    return load_model_bundle(best_checkpoint_path, device=torch.device("cpu"))


@pytest.fixture(scope="module")
def best_model_api_client() -> Iterator[TestClient]:
    _require_checkpoint()
    from src import api

    original_settings = api.settings
    original_bundle = getattr(api.app.state, "bundle", None)
    api.settings = replace(original_settings, model_path=BEST_CHECKPOINT)
    try:
        with TestClient(api.app) as client:
            yield client
    finally:
        api.settings = original_settings
        api.app.state.bundle = original_bundle
