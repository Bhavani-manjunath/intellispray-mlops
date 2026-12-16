"""Privacy-minimal local prediction monitoring and distribution drift checks."""

from __future__ import annotations

import json
import math
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

from src.model_loader import CANONICAL_CLASSES

LOW_CONFIDENCE_THRESHOLD = 60.0
DRIFT_WINDOW_SIZE = 500
DRIFT_MIN_SAMPLE_SIZE = 100
DRIFT_JENSEN_SHANNON_THRESHOLD = 0.10
MAX_RETAINED_PREDICTIONS = 5000
REFERENCE_PATH = Path(__file__).with_name("monitoring_reference.json")

CLASS_COUNT_COLUMNS = {
    "Early Blight": "early_blight_count",
    "Late Blight": "late_blight_count",
    "Healthy": "healthy_count",
}


def sha256_file(path: Path) -> str:
    """Hash a file in bounded memory without modifying it."""
    import hashlib

    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _distribution(counts: Dict[str, int]) -> Dict[str, Dict[str, float | int]]:
    total = sum(counts.values())
    return {
        label: {
            "count": count,
            "percentage": round(count / total * 100.0, 2) if total else 0.0,
        }
        for label, count in counts.items()
    }


def _smoothed_probabilities(counts: Dict[str, int]) -> Dict[str, float]:
    denominator = sum(counts.values()) + len(CANONICAL_CLASSES) * 0.5
    return {
        label: (counts.get(label, 0) + 0.5) / denominator
        for label in CANONICAL_CLASSES
    }


def jensen_shannon_divergence(
    reference_counts: Dict[str, int], observed_counts: Dict[str, int]
) -> float:
    """Return base-2 Jensen-Shannon divergence in [0, 1], with 0.5 smoothing."""
    reference = _smoothed_probabilities(reference_counts)
    observed = _smoothed_probabilities(observed_counts)
    midpoint = {
        label: (reference[label] + observed[label]) / 2.0
        for label in CANONICAL_CLASSES
    }

    def kl_divergence(distribution: Dict[str, float]) -> float:
        return sum(
            probability * math.log2(probability / midpoint[label])
            for label, probability in distribution.items()
        )

    return (kl_divergence(reference) + kl_divergence(observed)) / 2.0


class MonitoringStore:
    """SQLite-backed aggregate counters and a bounded prediction-only sample window."""

    def __init__(
        self, database_path: Path, reference_path: Path = REFERENCE_PATH
    ) -> None:
        self.database_path = Path(database_path)
        self.reference_path = Path(reference_path)
        self.reference = self._load_reference()
        self._initialize()

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(str(self.database_path), timeout=10.0)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA busy_timeout = 10000")
        return connection

    def _initialize(self) -> None:
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self._connect()) as connection, connection:
            connection.execute("PRAGMA journal_mode = WAL")
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS monitoring_totals (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    total_requests INTEGER NOT NULL DEFAULT 0,
                    successful_predictions INTEGER NOT NULL DEFAULT 0,
                    failed_requests INTEGER NOT NULL DEFAULT 0,
                    early_blight_count INTEGER NOT NULL DEFAULT 0,
                    late_blight_count INTEGER NOT NULL DEFAULT 0,
                    healthy_count INTEGER NOT NULL DEFAULT 0,
                    confidence_total REAL NOT NULL DEFAULT 0,
                    inference_latency_total_ms REAL NOT NULL DEFAULT 0,
                    low_confidence_count INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT
                )
                """
            )
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS prediction_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    recorded_at TEXT NOT NULL,
                    disease TEXT NOT NULL,
                    confidence REAL NOT NULL,
                    inference_latency_ms REAL NOT NULL,
                    low_confidence INTEGER NOT NULL,
                    model_sha256 TEXT NOT NULL DEFAULT ''
                )
                """
            )
            event_columns = {
                row["name"]
                for row in connection.execute(
                    "PRAGMA table_info(prediction_events)"
                ).fetchall()
            }
            if "model_sha256" not in event_columns:
                connection.execute(
                    "ALTER TABLE prediction_events "
                    "ADD COLUMN model_sha256 TEXT NOT NULL DEFAULT ''"
                )
            connection.execute(
                """
                CREATE INDEX IF NOT EXISTS prediction_events_model_id
                ON prediction_events (model_sha256, id DESC)
                """
            )
            connection.execute(
                "INSERT OR IGNORE INTO monitoring_totals (id) VALUES (1)"
            )

    def _load_reference(self) -> Optional[Dict[str, Any]]:
        if not self.reference_path.is_file():
            return None

        with self.reference_path.open("r", encoding="utf-8") as handle:
            reference = json.load(handle)

        if not isinstance(reference, dict):
            raise ValueError(f"Invalid monitoring reference file: {self.reference_path}")
        class_counts = reference.get("reference_class_counts")
        sample_count = reference.get("reference_sample_count")
        if (
            reference.get("schema_version") != 1
            or not isinstance(class_counts, dict)
            or set(class_counts) != set(CANONICAL_CLASSES)
            or any(
                not isinstance(count, int) or isinstance(count, bool) or count < 0
                for count in class_counts.values()
            )
            or not isinstance(sample_count, int)
            or isinstance(sample_count, bool)
            or sample_count <= 0
            or sum(class_counts.values()) != sample_count
            or not reference.get("model_filename")
            or not isinstance(reference.get("model_sha256"), str)
            or len(reference.get("model_sha256", "")) != 64
            or any(
                char not in "0123456789abcdef"
                for char in reference.get("model_sha256", "").lower()
            )
        ):
            raise ValueError(f"Invalid monitoring reference file: {self.reference_path}")
        return reference

    def record_failure(self) -> None:
        """Increment failure counters without retaining request bodies or error details."""
        with closing(self._connect()) as connection, connection:
            connection.execute(
                """
                UPDATE monitoring_totals
                SET total_requests = total_requests + 1,
                    failed_requests = failed_requests + 1,
                    updated_at = ?
                WHERE id = 1
                """,
                (_utc_now(),),
            )

    def record_success(
        self,
        disease: str,
        confidence: float,
        inference_latency_ms: float,
        model_sha256: Optional[str],
    ) -> None:
        """Persist only prediction class, confidence, latency, and timestamp."""
        if disease not in CLASS_COUNT_COLUMNS:
            raise ValueError(f"Unsupported prediction class: {disease}")
        if (
            not math.isfinite(confidence)
            or confidence < 0.0
            or confidence > 100.0
        ):
            raise ValueError("Prediction confidence must be a finite percentage.")
        if not math.isfinite(inference_latency_ms) or inference_latency_ms < 0.0:
            raise ValueError("Inference latency must be a finite non-negative value.")

        low_confidence = confidence < LOW_CONFIDENCE_THRESHOLD
        class_column = CLASS_COUNT_COLUMNS[disease]
        recorded_at = _utc_now()
        with closing(self._connect()) as connection, connection:
            connection.execute(
                f"""
                UPDATE monitoring_totals
                SET total_requests = total_requests + 1,
                    successful_predictions = successful_predictions + 1,
                    {class_column} = {class_column} + 1,
                    confidence_total = confidence_total + ?,
                    inference_latency_total_ms = inference_latency_total_ms + ?,
                    low_confidence_count = low_confidence_count + ?,
                    updated_at = ?
                WHERE id = 1
                """,
                (confidence, inference_latency_ms, int(low_confidence), recorded_at),
            )
            connection.execute(
                """
                INSERT INTO prediction_events (
                    recorded_at, disease, confidence, inference_latency_ms,
                    low_confidence, model_sha256
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    recorded_at,
                    disease,
                    confidence,
                    inference_latency_ms,
                    int(low_confidence),
                    model_sha256 or "",
                ),
            )
            connection.execute(
                """
                DELETE FROM prediction_events
                WHERE id NOT IN (
                    SELECT id FROM prediction_events
                    ORDER BY id DESC LIMIT ?
                )
                """,
                (MAX_RETAINED_PREDICTIONS,),
            )

    def summary(
        self,
        model_version: Optional[str],
        model_sha256: Optional[str],
        model_loaded: bool,
    ) -> Dict[str, Any]:
        with closing(self._connect()) as connection, connection:
            totals = connection.execute(
                "SELECT * FROM monitoring_totals WHERE id = 1"
            ).fetchone()
            recent_rows = connection.execute(
                """
                SELECT disease FROM prediction_events
                WHERE model_sha256 = ?
                ORDER BY id DESC LIMIT ?
                """,
                (model_sha256 or "", DRIFT_WINDOW_SIZE),
            ).fetchall()

        if totals is None:
            raise RuntimeError("Monitoring totals row is missing from local storage.")
        class_counts = {
            label: int(totals[column])
            for label, column in CLASS_COUNT_COLUMNS.items()
        }
        recent_counts = {label: 0 for label in CANONICAL_CLASSES}
        for row in recent_rows:
            recent_counts[str(row["disease"])] += 1

        successes = int(totals["successful_predictions"])
        recent_sample_size = len(recent_rows)
        drift_status = "reference_unavailable"
        divergence: Optional[float] = None
        reference_counts = {label: 0 for label in CANONICAL_CLASSES}

        if self.reference is not None:
            reference_counts = {
                label: int(self.reference["reference_class_counts"][label])
                for label in CANONICAL_CLASSES
            }
            if not model_loaded:
                drift_status = "model_unavailable"
            elif (
                model_version != self.reference["model_filename"]
                or model_sha256 != self.reference["model_sha256"]
            ):
                drift_status = "baseline_model_mismatch"
            elif recent_sample_size < DRIFT_MIN_SAMPLE_SIZE:
                drift_status = "insufficient_data"
            else:
                divergence = jensen_shannon_divergence(
                    reference_counts, recent_counts
                )
                drift_status = (
                    "drift_detected"
                    if divergence >= DRIFT_JENSEN_SHANNON_THRESHOLD
                    else "within_threshold"
                )

        total_requests = int(totals["total_requests"])
        failed_requests = int(totals["failed_requests"])
        low_confidence_count = int(totals["low_confidence_count"])
        return {
            "api_health": "online",
            "model_health": "online" if model_loaded else "degraded",
            "model_loaded": model_loaded,
            "model_version": model_version,
            "model_sha256": model_sha256,
            "total_requests": total_requests,
            "successful_predictions": successes,
            "failed_requests": failed_requests,
            "class_distribution": _distribution(class_counts),
            "average_confidence_percent": (
                round(float(totals["confidence_total"]) / successes, 2)
                if successes
                else None
            ),
            "average_inference_latency_ms": (
                round(float(totals["inference_latency_total_ms"]) / successes, 2)
                if successes
                else None
            ),
            "low_confidence_predictions": low_confidence_count,
            "low_confidence_threshold_percent": LOW_CONFIDENCE_THRESHOLD,
            "recent_window": {
                "sample_size": recent_sample_size,
                "maximum_size": DRIFT_WINDOW_SIZE,
                "class_distribution": _distribution(recent_counts),
            },
            "drift": {
                "status": drift_status,
                "method": "Jensen-Shannon divergence (base 2; 0.5-count smoothing)",
                "divergence": round(divergence, 4) if divergence is not None else None,
                "threshold": DRIFT_JENSEN_SHANNON_THRESHOLD,
                "sample_size": recent_sample_size,
                "minimum_sample_size": DRIFT_MIN_SAMPLE_SIZE,
                "reference": (
                    {
                        "split": self.reference["reference_split"],
                        "sample_size": self.reference["reference_sample_count"],
                        "dataset_manifest_sha256": self.reference[
                            "dataset_manifest_sha256"
                        ],
                        "model_filename": self.reference["model_filename"],
                        "model_sha256": self.reference["model_sha256"],
                        "class_distribution": _distribution(reference_counts),
                    }
                    if self.reference is not None
                    else None
                ),
            },
            "updated_at": totals["updated_at"],
        }
