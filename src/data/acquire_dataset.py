"""Acquire only the 3 Tomato classes from the public PlantVillage GitHub repository."""

from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List

import yaml

from src.config import PROJECT_ROOT, get_settings
from src.data.preprocessing import VALID_IMAGE_EXTENSIONS, verify_checkpoint_classes


def load_dataset_params(params_path: Path) -> Dict:
    """Load dataset configuration from params.yaml."""
    with open(params_path, "r", encoding="utf-8") as fh:
        return yaml.safe_load(fh)["dataset"]


def acquire_plantvillage_subset(
    params_path: Path = PROJECT_ROOT / "params.yaml",
    raw_dir: Path = PROJECT_ROOT / "dataset" / "raw",
    force: bool = False,
) -> Dict:
    """Download only the 3 Tomato classes using Git sparse-checkout (no full repo download)."""
    cfg = load_dataset_params(params_path)
    classes: List[str] = list(cfg["classes"])
    source_repo: str = cfg["source_repo"]
    source_subdir: str = cfg["source_subdir"]

    settings = get_settings()
    verify_checkpoint_classes(settings.model_path, classes)

    raw_dir = Path(raw_dir)
    if raw_dir.exists() and not force:
        existing_counts = {
            cls: len(
                [
                    p
                    for p in (raw_dir / cls).glob("*")
                    if p.is_file() and p.suffix.lower() in VALID_IMAGE_EXTENSIONS
                ]
            )
            for cls in classes
            if (raw_dir / cls).is_dir()
        }
        if len(existing_counts) == len(classes) and all(v > 0 for v in existing_counts.values()):
            print(f"[acquire] Existing raw dataset found at '{raw_dir}': {existing_counts}")
            meta_path = PROJECT_ROOT / "dataset" / "metadata.json"
            if meta_path.is_file():
                return json.loads(meta_path.read_text(encoding="utf-8"))

    raw_dir.mkdir(parents=True, exist_ok=True)
    sparse_targets = [f"{source_subdir}/{cls}" for cls in classes]

    with tempfile.TemporaryDirectory(prefix="pv_sparse_") as tmp_dir:
        clone_dir = Path(tmp_dir) / "PlantVillage-Dataset"
        print(f"[acquire] Sparse cloning '{source_repo}' for classes: {classes}")
        subprocess.run(
            [
                "git",
                "clone",
                "--depth",
                "1",
                "--filter=blob:none",
                "--sparse",
                source_repo,
                str(clone_dir),
            ],
            check=True,
        )
        subprocess.run(
            ["git", "-C", str(clone_dir), "sparse-checkout", "set", *sparse_targets],
            check=True,
        )

        commit_sha = subprocess.check_output(
            ["git", "-C", str(clone_dir), "rev-parse", "HEAD"], text=True
        ).strip()

        for doc_name in ("LICENSE", "README.md"):
            doc_src = clone_dir / doc_name
            if doc_src.is_file():
                target_name = "DATASET_LICENSE.txt" if doc_name == "LICENSE" else "UPSTREAM_README.md"
                shutil.copy2(doc_src, PROJECT_ROOT / "dataset" / target_name)

        class_counts: Dict[str, int] = {}
        for cls in classes:
            src_cls_dir = clone_dir / source_subdir / cls
            if not src_cls_dir.is_dir():
                raise FileNotFoundError(
                    f"Expected class directory '{src_cls_dir}' missing from cloned repository."
                )
            dst_cls_dir = raw_dir / cls
            if dst_cls_dir.exists():
                shutil.rmtree(dst_cls_dir)
            dst_cls_dir.mkdir(parents=True, exist_ok=True)

            count = 0
            for img_path in sorted(src_cls_dir.iterdir()):
                if img_path.is_file() and img_path.suffix.lower() in VALID_IMAGE_EXTENSIONS:
                    shutil.copy2(img_path, dst_cls_dir / img_path.name)
                    count += 1
            class_counts[cls] = count

    metadata = {
        "source_repo": source_repo,
        "source_subdir": source_subdir,
        "upstream_commit_sha": commit_sha,
        "license": cfg.get("license", "Unverified"),
        "acquired_at_utc": datetime.now(timezone.utc).isoformat(),
        "classes": classes,
        "raw_class_counts": class_counts,
        "total_raw_images": sum(class_counts.values()),
    }
    meta_path = PROJECT_ROOT / "dataset" / "metadata.json"
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(f"[acquire] Completed download: {metadata['total_raw_images']} images -> {class_counts}")
    return metadata


if __name__ == "__main__":
    acquire_plantvillage_subset()
