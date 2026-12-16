"""Reusable PyTorch dataset preprocessing and DataLoader utilities."""

from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Optional, Tuple

import torch
from PIL import Image, UnidentifiedImageError
from torch.utils.data import DataLoader
from torchvision import datasets, transforms

from src.model_loader import CANONICAL_CLASSES, map_checkpoint_classes

IMAGENET_MEAN: Tuple[float, float, float] = (0.485, 0.456, 0.406)
IMAGENET_STD: Tuple[float, float, float] = (0.229, 0.224, 0.225)
DEFAULT_IMAGE_SIZE: int = 224
VALID_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def validate_image_file(image_path: Path) -> Tuple[bool, Optional[Tuple[int, int]], Optional[str]]:
    """Verify that an image file opens, decodes as RGB, and has valid dimensions."""
    try:
        with Image.open(image_path) as img:
            img.verify()
        with Image.open(image_path) as img:
            rgb = img.convert("RGB")
            width, height = rgb.size
            if width <= 0 or height <= 0:
                return False, None, "Zero image dimensions"
            return True, (width, height), None
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        return False, None, str(exc)


def get_train_transforms(image_size: int = DEFAULT_IMAGE_SIZE) -> transforms.Compose:
    """Training transforms: resize to 224x224, augment, and apply ImageNet normalization."""
    return transforms.Compose(
        [
            transforms.Resize((image_size, image_size)),
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomVerticalFlip(p=0.2),
            transforms.RandomRotation(degrees=15),
            transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.15),
            transforms.ToTensor(),
            transforms.Normalize(mean=list(IMAGENET_MEAN), std=list(IMAGENET_STD)),
        ]
    )


def get_eval_transforms(image_size: int = DEFAULT_IMAGE_SIZE) -> transforms.Compose:
    """Validation/test transforms matching inference preprocessing in src/model_loader.py."""
    return transforms.Compose(
        [
            transforms.Resize((image_size, image_size)),
            transforms.ToTensor(),
            transforms.Normalize(mean=list(IMAGENET_MEAN), std=list(IMAGENET_STD)),
        ]
    )


def verify_checkpoint_classes(
    checkpoint_path: Path, expected_classes: List[str]
) -> List[str]:
    """Verify dataset class names match the saved PyTorch checkpoint class order."""
    ckpt = torch.load(checkpoint_path, map_location="cpu", weights_only=True)
    if not isinstance(ckpt, dict) or "classes" not in ckpt:
        raise ValueError(
            f"Checkpoint '{checkpoint_path}' does not contain 'classes' metadata."
        )
    ckpt_classes = [str(c) for c in ckpt["classes"]]
    if ckpt_classes != expected_classes:
        raise ValueError(
            f"Class mismatch! Checkpoint has {ckpt_classes}, expected {expected_classes}."
        )
    return ckpt_classes


def build_dataloaders(
    processed_dir: Path,
    image_size: int = DEFAULT_IMAGE_SIZE,
    batch_size: int = 32,
    num_workers: int = 0,
    expected_classes: Optional[List[str]] = None,
) -> Tuple[Dict[str, DataLoader], Dict[str, int]]:
    """Create train/val/test PyTorch DataLoaders with verified class-to-index mapping."""
    processed_dir = Path(processed_dir)
    split_transforms = {
        "train": get_train_transforms(image_size),
        "val": get_eval_transforms(image_size),
        "test": get_eval_transforms(image_size),
    }

    loaders: Dict[str, DataLoader] = {}
    class_to_idx: Dict[str, int] = {}

    for split_name, tfm in split_transforms.items():
        split_path = processed_dir / split_name
        if not split_path.is_dir():
            raise FileNotFoundError(f"Split directory missing: '{split_path}'")

        ds = datasets.ImageFolder(root=str(split_path), transform=tfm)
        if expected_classes is not None and ds.classes != expected_classes:
            raise ValueError(
                f"Split '{split_name}' classes {ds.classes} do not match expected {expected_classes}."
            )
        class_to_idx = dict(ds.class_to_idx)
        loaders[split_name] = DataLoader(
            ds,
            batch_size=batch_size,
            shuffle=(split_name == "train"),
            num_workers=num_workers,
            pin_memory=torch.cuda.is_available(),
        )

    return loaders, class_to_idx


def denormalize_tensor(tensor: torch.Tensor) -> torch.Tensor:
    """Invert ImageNet normalization for visualization."""
    mean = torch.tensor(IMAGENET_MEAN, device=tensor.device).view(3, 1, 1)
    std = torch.tensor(IMAGENET_STD, device=tensor.device).view(3, 1, 1)
    return torch.clamp(tensor * std + mean, 0.0, 1.0)


def canonical_label_for(raw_class: str) -> str:
    """Return canonical UI label for a raw PlantVillage class folder name."""
    return map_checkpoint_classes([raw_class])[0] if raw_class else CANONICAL_CLASSES[0]
