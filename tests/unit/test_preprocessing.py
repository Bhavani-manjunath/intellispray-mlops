from __future__ import annotations

from pathlib import Path

import pytest
import torch
from PIL import Image

from src.data.preprocessing import (
    IMAGENET_MEAN,
    IMAGENET_STD,
    build_dataloaders,
    canonical_label_for,
    get_eval_transforms,
    map_checkpoint_classes,
    validate_image_file,
)

pytestmark = pytest.mark.unit


def _write_image(path: Path, color: tuple[int, int, int] = (40, 120, 200)) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.new("RGB", (32, 24), color=color).save(path, format="JPEG")


def test_validate_image_file_accepts_decodable_rgb_image(tmp_path: Path) -> None:
    image_path = tmp_path / "leaf.jpg"
    _write_image(image_path)

    valid, dimensions, error = validate_image_file(image_path)

    assert valid is True
    assert dimensions == (32, 24)
    assert error is None


@pytest.mark.parametrize("contents", [b"", b"not a decodable image"])
def test_validate_image_file_rejects_empty_or_corrupt_image(
    tmp_path: Path, contents: bytes
) -> None:
    image_path = tmp_path / "corrupt.jpg"
    image_path.write_bytes(contents)

    valid, dimensions, error = validate_image_file(image_path)

    assert valid is False
    assert dimensions is None
    assert error


def test_validate_image_file_reports_missing_path(tmp_path: Path) -> None:
    valid, dimensions, error = validate_image_file(tmp_path / "missing.jpg")

    assert valid is False
    assert dimensions is None
    assert error


def test_eval_transform_resizes_and_normalizes_to_imagenet_tensor() -> None:
    image = Image.new("RGB", (17, 29), color=(255, 0, 127))

    tensor = get_eval_transforms()(image)

    assert tuple(tensor.shape) == (3, 224, 224)
    expected = torch.tensor(
        [
            (1.0 - IMAGENET_MEAN[0]) / IMAGENET_STD[0],
            (0.0 - IMAGENET_MEAN[1]) / IMAGENET_STD[1],
            (127.0 / 255.0 - IMAGENET_MEAN[2]) / IMAGENET_STD[2],
        ]
    )
    torch.testing.assert_close(tensor[:, 0, 0], expected)


def test_checkpoint_class_names_map_to_canonical_labels() -> None:
    raw_classes = [
        "Tomato___Early_blight",
        "Tomato___Late_blight",
        "Tomato___healthy",
    ]

    assert map_checkpoint_classes(raw_classes) == [
        "Early Blight",
        "Late Blight",
        "Healthy",
    ]
    assert canonical_label_for("Tomato___healthy") == "Healthy"
    assert map_checkpoint_classes(["unmapped label"]) == ["unmapped label"]


def test_build_dataloaders_preserves_sorted_class_mapping(tmp_path: Path) -> None:
    classes = [
        "Tomato___Early_blight",
        "Tomato___Late_blight",
        "Tomato___healthy",
    ]
    for split in ("train", "val", "test"):
        for index, class_name in enumerate(classes):
            _write_image(
                tmp_path / split / class_name / "leaf.jpg",
                color=(index * 50, 80, 120),
            )

    loaders, class_to_idx = build_dataloaders(
        tmp_path,
        batch_size=3,
        expected_classes=classes,
    )

    assert class_to_idx == {class_name: index for index, class_name in enumerate(classes)}
    images, labels = next(iter(loaders["val"]))
    assert tuple(images.shape) == (3, 3, 224, 224)
    assert sorted(labels.tolist()) == [0, 1, 2]


def test_build_dataloaders_rejects_unexpected_class_mapping(tmp_path: Path) -> None:
    _write_image(tmp_path / "train" / "Tomato___Early_blight" / "leaf.jpg")
    for split in ("val", "test"):
        _write_image(tmp_path / split / "Tomato___Early_blight" / "leaf.jpg")

    with pytest.raises(ValueError, match="do not match expected"):
        build_dataloaders(tmp_path, expected_classes=["Different class"])
