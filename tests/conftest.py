from __future__ import annotations

from pathlib import Path

import pytest
from PIL import Image

from src.config import PROJECT_ROOT


@pytest.fixture
def rgb_image() -> Image.Image:
    return Image.new("RGB", (37, 61), color=(210, 80, 35))


@pytest.fixture
def project_root() -> Path:
    return PROJECT_ROOT
