"""Generate dataset summary metrics, charts, sample grids, and preprocessing visuals."""

from __future__ import annotations

import json
import random
from pathlib import Path
from typing import Dict, List

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import torch
from PIL import Image

from src.config import PROJECT_ROOT
from src.data.preprocessing import (
    canonical_label_for,
    denormalize_tensor,
    get_eval_transforms,
    get_train_transforms,
)


def _plot_class_distribution(stats: Dict, out_path: Path) -> None:
    classes: List[str] = stats["classes"]
    display_labels = [canonical_label_for(c) for c in classes]
    train_vals = [stats["split_counts"]["train"][c] for c in classes]
    val_vals = [stats["split_counts"]["val"][c] for c in classes]
    test_vals = [stats["split_counts"]["test"][c] for c in classes]
    totals = [stats["deduplicated_class_counts"][c] for c in classes]

    x = np.arange(len(classes))
    width = 0.2

    fig, ax = plt.subplots(figsize=(10, 5.5), dpi=150)
    b1 = ax.bar(x - 1.5 * width, train_vals, width, label="Train (70%)", color="#059669")
    b2 = ax.bar(x - 0.5 * width, val_vals, width, label="Val (15%)", color="#0284c7")
    b3 = ax.bar(x + 0.5 * width, test_vals, width, label="Test (15%)", color="#d97706")
    b4 = ax.bar(x + 1.5 * width, totals, width, label="Total", color="#334155")

    for bars in (b1, b2, b3, b4):
        for bar in bars:
            h = bar.get_height()
            ax.annotate(
                f"{int(h)}",
                xy=(bar.get_x() + bar.get_width() / 2, h),
                xytext=(0, 3),
                textcoords="offset points",
                ha="center",
                va="bottom",
                fontsize=8,
                fontweight="bold",
            )

    ax.set_title(
        "PlantVillage Tomato Subset — Class & Split Distribution (Stratified 70:15:15)",
        fontsize=12,
        fontweight="bold",
        pad=12,
    )
    ax.set_xticks(x)
    ax.set_xticklabels([f"{lbl}\n({raw})" for lbl, raw in zip(display_labels, classes)], fontsize=9)
    ax.set_ylabel("Number of Images")
    ax.grid(axis="y", linestyle="--", alpha=0.35)
    ax.legend(frameon=True)
    fig.tight_layout()
    fig.savefig(out_path)
    plt.close(fig)


def _plot_sample_grid(stats: Dict, sample_dir: Path, out_path: Path) -> None:
    classes: List[str] = stats["classes"]
    fig, axes = plt.subplots(len(classes), 3, figsize=(9, 9), dpi=150)

    for r_idx, cls in enumerate(classes):
        imgs = sorted([p for p in (sample_dir / cls).iterdir() if p.is_file()])[:3]
        for c_idx in range(3):
            ax = axes[r_idx, c_idx]
            ax.axis("off")
            if c_idx < len(imgs):
                with Image.open(imgs[c_idx]) as im:
                    ax.imshow(im.convert("RGB"))
                ax.set_title(
                    f"{canonical_label_for(cls)}\n{imgs[c_idx].name[:26]}",
                    fontsize=8,
                )

    fig.suptitle("Representative Sample Images Per Class (Test Split)", fontsize=12, fontweight="bold")
    fig.tight_layout()
    fig.savefig(out_path)
    plt.close(fig)


def _plot_preprocessing_examples(stats: Dict, sample_dir: Path, out_path: Path) -> None:
    classes: List[str] = stats["classes"]
    seed = int(stats.get("seed", 42))
    random.seed(seed)
    torch.manual_seed(seed)

    train_tfm = get_train_transforms(224)
    eval_tfm = get_eval_transforms(224)

    fig, axes = plt.subplots(len(classes), 4, figsize=(12, 9), dpi=150)
    col_titles = [
        "1. Original Raw RGB",
        "2. Resized (224x224)",
        "3. Train Augmented\n(Denormalized Preview)",
        "4. Eval Normalized\n(ImageNet Z-score Clip)",
    ]

    for r_idx, cls in enumerate(classes):
        imgs = sorted([p for p in (sample_dir / cls).iterdir() if p.is_file()])
        if not imgs:
            continue
        with Image.open(imgs[0]) as im:
            raw_rgb = im.convert("RGB")
            resized = raw_rgb.resize((224, 224))
            train_tensor = train_tfm(raw_rgb)
            eval_tensor = eval_tfm(raw_rgb)

        train_vis = denormalize_tensor(train_tensor).permute(1, 2, 0).numpy()
        eval_vis = np.clip((eval_tensor.permute(1, 2, 0).numpy() + 2.5) / 5.0, 0.0, 1.0)

        panels = [np.asarray(raw_rgb), np.asarray(resized), train_vis, eval_vis]
        for c_idx, panel in enumerate(panels):
            ax = axes[r_idx, c_idx]
            ax.imshow(panel)
            ax.set_xticks([])
            ax.set_yticks([])
            if r_idx == 0:
                ax.set_title(col_titles[c_idx], fontsize=9, fontweight="bold")
            if c_idx == 0:
                ax.set_ylabel(canonical_label_for(cls), fontsize=9, fontweight="bold")

    fig.suptitle(
        "Before-and-After Preprocessing Pipeline Examples (224x224, ImageNet Normalization)",
        fontsize=12,
        fontweight="bold",
    )
    fig.tight_layout()
    fig.savefig(out_path)
    plt.close(fig)


def analyze_dataset(
    stats_path: Path = PROJECT_ROOT / "dataset" / "dataset_stats.json",
    meta_path: Path = PROJECT_ROOT / "dataset" / "metadata.json",
    sample_dir: Path = PROJECT_ROOT / "sample_images",
    out_dir: Path = PROJECT_ROOT / "outputs" / "dataset_analysis",
) -> Dict:
    """Create dataset summary files and visual analysis charts."""
    stats = json.loads(Path(stats_path).read_text(encoding="utf-8"))
    meta = json.loads(Path(meta_path).read_text(encoding="utf-8")) if Path(meta_path).is_file() else {}

    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    summary = {
        "source": meta.get("source_repo"),
        "license": meta.get("license"),
        "upstream_commit_sha": meta.get("upstream_commit_sha"),
        **stats,
    }
    summary_json_path = out_dir / "dataset_summary.json"
    summary_json_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    lines = [
        "# IntelliSpray AI — Dataset Analysis Report",
        "",
        f"- **Source Repository**: `{summary.get('source')}`",
        f"- **Upstream Commit**: `{summary.get('upstream_commit_sha')}`",
        f"- **License**: `{summary.get('license')}`",
        f"- **Random Seed**: `{summary['seed']}`",
        f"- **Raw Images Downloaded**: `{summary['raw_total_images']}`",
        f"- **Invalid Images Removed**: `{summary['invalid_images_removed']}`",
        f"- **Exact Byte Duplicates Removed**: `{summary['exact_byte_duplicates_removed']}`",
        f"- **Pixel Duplicates Removed**: `{summary['pixel_duplicates_removed']}`",
        f"- **Deduplicated Total Images**: `{summary['deduplicated_total_images']}`",
        "",
        "## Class & Split Distribution (70:15:15)",
        "",
        "| Class Folder | Model Label | Class Index | Train | Val | Test | Total |",
        "| :--- | :--- | :---: | ---: | ---: | ---: | ---: |",
    ]
    for cls in summary["classes"]:
        lines.append(
            f"| `{cls}` | {summary['canonical_mapping'][cls]} | {summary['class_to_idx'][cls]} | "
            f"{summary['split_counts']['train'][cls]} | "
            f"{summary['split_counts']['val'][cls]} | "
            f"{summary['split_counts']['test'][cls]} | "
            f"{summary['deduplicated_class_counts'][cls]} |"
        )
    lines.append(
        f"| **Total** | — | — | **{summary['split_totals']['train']}** | "
        f"**{summary['split_totals']['val']}** | "
        f"**{summary['split_totals']['test']}** | "
        f"**{summary['deduplicated_total_images']}** |"
    )
    (out_dir / "dataset_summary.md").write_text("\n".join(lines), encoding="utf-8")

    _plot_class_distribution(stats, out_dir / "class_distribution.png")
    _plot_sample_grid(stats, Path(sample_dir), out_dir / "sample_grid.png")
    _plot_preprocessing_examples(stats, Path(sample_dir), out_dir / "preprocessing_examples.png")

    print(f"[analyze] Generated artifacts in '{out_dir}'")
    return summary


if __name__ == "__main__":
    analyze_dataset()
