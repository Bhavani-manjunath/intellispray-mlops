from __future__ import annotations

import csv
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List

import pytest

from src.config import PROJECT_ROOT

pytestmark = pytest.mark.integration
MANIFEST_PATH = PROJECT_ROOT / "dataset" / "splits_manifest.csv"


@pytest.fixture(scope="module")
def split_manifest() -> List[Dict[str, str]]:
    if not MANIFEST_PATH.is_file():
        pytest.skip("Dataset split manifest is not present.")
    with MANIFEST_PATH.open("r", newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def test_split_manifest_has_expected_classes_counts_and_existing_paths(
    split_manifest: List[Dict[str, str]],
) -> None:
    expected_counts = {
        ("train", "Tomato___Early_blight"): 700,
        ("train", "Tomato___Late_blight"): 1331,
        ("train", "Tomato___healthy"): 1109,
        ("val", "Tomato___Early_blight"): 150,
        ("val", "Tomato___Late_blight"): 285,
        ("val", "Tomato___healthy"): 238,
        ("test", "Tomato___Early_blight"): 150,
        ("test", "Tomato___Late_blight"): 285,
        ("test", "Tomato___healthy"): 238,
    }
    counts = Counter((row["split"], row["class_name"]) for row in split_manifest)

    assert counts == expected_counts
    assert len(split_manifest) == 4486
    for row in split_manifest:
        path_parts = Path(row["rel_path"]).parts
        assert path_parts[:4] == (
            "dataset",
            "processed",
            row["split"],
            row["class_name"],
        )
        assert (PROJECT_ROOT / Path(row["rel_path"])).is_file()
        assert int(row["class_idx"]) == sorted(
            {entry["class_name"] for entry in split_manifest}
        ).index(row["class_name"])


def test_exact_duplicate_hashes_do_not_leak_between_splits(
    split_manifest: List[Dict[str, str]],
) -> None:
    sha_to_splits: Dict[str, set[str]] = defaultdict(set)
    sha_counts: Counter[str] = Counter()
    pixel_counts: Counter[str] = Counter()

    for row in split_manifest:
        sha_to_splits[row["file_sha256"]].add(row["split"])
        sha_counts[row["file_sha256"]] += 1
        pixel_counts[row["pixel_md5"]] += 1

    assert all(len(splits) == 1 for splits in sha_to_splits.values())
    assert all(count == 1 for count in sha_counts.values())
    assert all(count == 1 for count in pixel_counts.values())
