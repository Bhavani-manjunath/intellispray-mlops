"""Generate a model prediction-distribution reference from local DVC data."""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path
from typing import Dict

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import torch
from torch.utils.data import DataLoader
from torchvision import datasets

from src.data.preprocessing import get_eval_transforms
from src.model_loader import load_model_bundle, map_checkpoint_classes
from src.monitoring import sha256_file

DEFAULT_MODEL = PROJECT_ROOT / "models" / "intellispray_mlops_best.pth"
DEFAULT_OUTPUT = PROJECT_ROOT / "src" / "monitoring_reference.json"


def build_reference(split: str, model_path: Path, output_path: Path) -> Dict[str, object]:
    """Run inference only and write class counts plus reproducibility fingerprints."""
    split_path = PROJECT_ROOT / "dataset" / "processed" / split
    manifest_path = PROJECT_ROOT / "dataset" / "splits_manifest.csv"
    if not manifest_path.is_file():
        raise FileNotFoundError(f"DVC split manifest not found: {manifest_path}")
    if not split_path.is_dir():
        raise FileNotFoundError(f"DVC {split} split not found: {split_path}")

    model_path = Path(model_path).resolve()
    bundle = load_model_bundle(model_path, device=torch.device("cpu"))
    dataset = datasets.ImageFolder(
        str(split_path), transform=get_eval_transforms(image_size=224)
    )
    dataset_classes = map_checkpoint_classes(dataset.classes)
    if dataset_classes != bundle.classes:
        raise ValueError(
            f"{split} classes {dataset_classes} do not match model classes "
            f"{bundle.classes}."
        )
    if not dataset.samples:
        raise ValueError(f"The DVC {split} split is empty.")

    torch.set_num_threads(2)
    loader = DataLoader(dataset, batch_size=32, shuffle=False, num_workers=0)
    predictions: Counter[str] = Counter()
    with torch.inference_mode():
        for images, _ in loader:
            logits = bundle.model(images.to(bundle.device))
            for index in logits.argmax(dim=1).tolist():
                predictions[bundle.classes[index]] += 1

    class_counts = {label: predictions[label] for label in bundle.classes}
    result: Dict[str, object] = {
        "schema_version": 1,
        "reference_split": split,
        "reference_sample_count": len(dataset),
        "reference_class_counts": class_counts,
        "dataset_manifest_sha256": sha256_file(manifest_path),
        "model_filename": model_path.name,
        "model_sha256": sha256_file(model_path),
        "prediction_method": (
            "MobileNetV2 argmax on the existing split using deterministic "
            "224x224 evaluation transforms; no training or augmentation."
        ),
    }

    output_path = Path(output_path).resolve()
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps(result, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    print(f"Reference split: {split} ({len(dataset)} examples)")
    print(f"Predicted class counts: {class_counts}")
    print(f"Reference written to: {output_path}")
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--split", choices=("val", "test"), default="val")
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    arguments = parser.parse_args()
    build_reference(arguments.split, arguments.model, arguments.output)


if __name__ == "__main__":
    main()
