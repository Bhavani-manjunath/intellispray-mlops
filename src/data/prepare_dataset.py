"""Validate images, remove duplicates, and create a stratified 70:15:15 split."""

from __future__ import annotations

import csv
import hashlib
import json
import shutil
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import yaml
from PIL import Image
from sklearn.model_selection import train_test_split

from src.config import PROJECT_ROOT, get_settings
from src.data.preprocessing import (
    VALID_IMAGE_EXTENSIONS,
    canonical_label_for,
    validate_image_file,
    verify_checkpoint_classes,
)


def _compute_hashes(image_path: Path) -> Tuple[str, str, str, int, int]:
    """Return (file_sha256, pixel_md5, dhash_hex, width, height)."""
    raw_bytes = image_path.read_bytes()
    file_sha256 = hashlib.sha256(raw_bytes).hexdigest()

    with Image.open(image_path) as img:
        rgb = img.convert("RGB")
        width, height = rgb.size
        pixel_payload = f"{width}x{height}:".encode("ascii") + rgb.tobytes()
        pixel_md5 = hashlib.md5(pixel_payload).hexdigest()

        gray_small = np.asarray(rgb.convert("L").resize((9, 8), Image.Resampling.BILINEAR))
        diff = gray_small[:, 1:] > gray_small[:, :-1]
        bits = 0
        for val in diff.flatten():
            bits = (bits << 1) | int(bool(val))
        dhash_hex = f"{bits:016x}"

    return file_sha256, pixel_md5, dhash_hex, width, height


def prepare_dataset(
    params_path: Path = PROJECT_ROOT / "params.yaml",
    raw_dir: Path = PROJECT_ROOT / "dataset" / "raw",
    processed_dir: Path = PROJECT_ROOT / "dataset" / "processed",
    sample_dir: Path = PROJECT_ROOT / "sample_images",
) -> Dict:
    """Validate, deduplicate, and split dataset into stratified train/val/test directories."""
    with open(params_path, "r", encoding="utf-8") as fh:
        cfg = yaml.safe_load(fh)["dataset"]

    classes: List[str] = list(cfg["classes"])
    seed: int = int(cfg["seed"])
    train_ratio: float = float(cfg["train_ratio"])
    val_ratio: float = float(cfg["val_ratio"])
    test_ratio: float = float(cfg["test_ratio"])
    sample_per_class: int = int(cfg.get("sample_per_class", 3))

    if abs((train_ratio + val_ratio + test_ratio) - 1.0) > 1e-6:
        raise ValueError("train_ratio + val_ratio + test_ratio must equal 1.0")

    settings = get_settings()
    verify_checkpoint_classes(settings.model_path, classes)

    raw_dir = Path(raw_dir)
    processed_dir = Path(processed_dir)
    sample_dir = Path(sample_dir)

    seen_sha256: Dict[str, str] = {}
    seen_pixel_md5: Dict[str, str] = {}
    dhash_groups: Dict[str, List[str]] = defaultdict(list)

    invalid_files: List[Dict[str, str]] = []
    exact_byte_duplicates: List[Dict[str, str]] = []
    pixel_duplicates: List[Dict[str, str]] = []
    raw_counts: Dict[str, int] = {}
    records: List[Dict] = []

    for class_idx, cls in enumerate(classes):
        cls_dir = raw_dir / cls
        if not cls_dir.is_dir():
            raise FileNotFoundError(f"Missing raw class folder: '{cls_dir}'")

        files = sorted(
            [
                p
                for p in cls_dir.iterdir()
                if p.is_file() and p.suffix.lower() in VALID_IMAGE_EXTENSIONS
            ]
        )
        raw_counts[cls] = len(files)

        for img_path in files:
            ok, dims, err = validate_image_file(img_path)
            if not ok or dims is None:
                invalid_files.append({"path": str(img_path), "error": err or "invalid"})
                continue

            file_sha256, pixel_md5, dhash_hex, width, height = _compute_hashes(img_path)

            if file_sha256 in seen_sha256:
                exact_byte_duplicates.append(
                    {"duplicate": str(img_path), "original": seen_sha256[file_sha256]}
                )
                continue
            if pixel_md5 in seen_pixel_md5:
                pixel_duplicates.append(
                    {"duplicate": str(img_path), "original": seen_pixel_md5[pixel_md5]}
                )
                continue

            seen_sha256[file_sha256] = str(img_path)
            seen_pixel_md5[pixel_md5] = str(img_path)
            dhash_groups[dhash_hex].append(f"{cls}/{img_path.name}")

            records.append(
                {
                    "src_path": img_path,
                    "filename": img_path.name,
                    "class_name": cls,
                    "canonical_label": canonical_label_for(cls),
                    "class_idx": class_idx,
                    "file_sha256": file_sha256,
                    "pixel_md5": pixel_md5,
                    "dhash": dhash_hex,
                    "width": width,
                    "height": height,
                }
            )

    if not records:
        raise RuntimeError(f"No valid images found inside '{raw_dir}'.")

    near_duplicate_groups = {k: v for k, v in dhash_groups.items() if len(v) > 1}

    indices = list(range(len(records)))
    labels = [records[i]["class_idx"] for i in indices]

    train_idx, temp_idx = train_test_split(
        indices,
        test_size=(val_ratio + test_ratio),
        stratify=labels,
        random_state=seed,
    )
    temp_labels = [records[i]["class_idx"] for i in temp_idx]
    val_fraction_of_temp = val_ratio / (val_ratio + test_ratio)
    val_idx, test_idx = train_test_split(
        temp_idx,
        test_size=(1.0 - val_fraction_of_temp),
        stratify=temp_labels,
        random_state=seed,
    )

    split_assignment: Dict[int, str] = {}
    for i in train_idx:
        split_assignment[i] = "train"
    for i in val_idx:
        split_assignment[i] = "val"
    for i in test_idx:
        split_assignment[i] = "test"

    if processed_dir.exists():
        shutil.rmtree(processed_dir)
    for split_name in ("train", "val", "test"):
        for cls in classes:
            (processed_dir / split_name / cls).mkdir(parents=True, exist_ok=True)

    manifest_rows: List[Dict] = []
    split_counts: Dict[str, Dict[str, int]] = {
        s: {cls: 0 for cls in classes} for s in ("train", "val", "test")
    }

    for idx, rec in enumerate(records):
        split_name = split_assignment[idx]
        cls = rec["class_name"]
        dst_path = processed_dir / split_name / cls / rec["filename"]
        shutil.copy2(rec["src_path"], dst_path)
        split_counts[split_name][cls] += 1
        manifest_rows.append(
            {
                "rel_path": dst_path.relative_to(PROJECT_ROOT).as_posix(),
                "split": split_name,
                "class_name": cls,
                "canonical_label": rec["canonical_label"],
                "class_idx": rec["class_idx"],
                "file_sha256": rec["file_sha256"],
                "pixel_md5": rec["pixel_md5"],
                "dhash": rec["dhash"],
                "width": rec["width"],
                "height": rec["height"],
            }
        )

    manifest_path = PROJECT_ROOT / "dataset" / "splits_manifest.csv"
    with open(manifest_path, "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(manifest_rows[0].keys()))
        writer.writeheader()
        writer.writerows(manifest_rows)

    # Populate sample_images/ with real test-split specimens per class
    for cls in classes:
        cls_sample_dir = sample_dir / cls
        if cls_sample_dir.exists():
            shutil.rmtree(cls_sample_dir)
        cls_sample_dir.mkdir(parents=True, exist_ok=True)
        test_candidates = sorted(
            [p for p in (processed_dir / "test" / cls).iterdir() if p.is_file()]
        )
        for sample_src in test_candidates[:sample_per_class]:
            shutil.copy2(sample_src, cls_sample_dir / sample_src.name)

    dedup_class_counts = Counter(r["class_name"] for r in records)
    resolutions = Counter(f"{r['width']}x{r['height']}" for r in records)

    stats = {
        "seed": seed,
        "split_ratios": {"train": train_ratio, "val": val_ratio, "test": test_ratio},
        "classes": classes,
        "class_to_idx": {cls: i for i, cls in enumerate(classes)},
        "canonical_mapping": {cls: canonical_label_for(cls) for cls in classes},
        "raw_total_images": sum(raw_counts.values()),
        "raw_class_counts": raw_counts,
        "invalid_images_removed": len(invalid_files),
        "exact_byte_duplicates_removed": len(exact_byte_duplicates),
        "pixel_duplicates_removed": len(pixel_duplicates),
        "near_duplicate_dhash_groups_count": len(near_duplicate_groups),
        "deduplicated_total_images": len(records),
        "deduplicated_class_counts": {cls: dedup_class_counts[cls] for cls in classes},
        "split_counts": split_counts,
        "split_totals": {
            s: sum(split_counts[s].values()) for s in ("train", "val", "test")
        },
        "resolutions": dict(resolutions),
    }

    stats_path = PROJECT_ROOT / "dataset" / "dataset_stats.json"
    stats_path.write_text(json.dumps(stats, indent=2), encoding="utf-8")
    print(f"[prepare] Deduplicated total: {stats['deduplicated_total_images']} images")
    print(f"[prepare] Split totals: {stats['split_totals']}")
    print(
        f"[prepare] Duplicates removed -> byte: {len(exact_byte_duplicates)}, "
        f"pixel: {len(pixel_duplicates)}, invalid: {len(invalid_files)}"
    )
    return stats


if __name__ == "__main__":
    prepare_dataset()
