"""CPU-friendly MobileNetV2 transfer learning with local MLflow tracking."""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt
import mlflow
import mlflow.pytorch
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
import yaml
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    precision_recall_fscore_support,
)
from torch.utils.data import DataLoader, TensorDataset
from torchvision import datasets, models

from src.config import PROJECT_ROOT
from src.data.preprocessing import get_eval_transforms
from src.model_loader import load_model_bundle

CHECKPOINT_PATH = PROJECT_ROOT / "models" / "intellispray_mlops_best.pth"
ARTIFACT_ROOT = PROJECT_ROOT / "mlartifacts"
TRACKING_DATABASE = PROJECT_ROOT / "mlflow.db"


def _read_config() -> Dict[str, Any]:
    with (PROJECT_ROOT / "params.yaml").open("r", encoding="utf-8") as handle:
        config = yaml.safe_load(handle)
    if not isinstance(config, dict) or "dataset" not in config or "training" not in config:
        raise ValueError("params.yaml must contain dataset and training sections.")
    return config


def _set_seed(seed: int, cpu_threads: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.set_num_threads(cpu_threads)


def _dataset_version() -> str:
    manifest_path = PROJECT_ROOT / "dataset" / "splits_manifest.csv"
    if not manifest_path.is_file():
        raise FileNotFoundError(f"Dataset split manifest not found: {manifest_path}")
    digest = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
    return f"sha256:{digest}"


def _make_loaders(
    classes: Sequence[str],
    image_size: int,
    batch_size: int,
    num_workers: int,
) -> Dict[str, DataLoader]:
    loaders: Dict[str, DataLoader] = {}
    transform = get_eval_transforms(image_size)
    for split in ("train", "val", "test"):
        split_path = PROJECT_ROOT / "dataset" / "processed" / split
        if not split_path.is_dir():
            raise FileNotFoundError(f"Dataset split directory not found: {split_path}")
        dataset = datasets.ImageFolder(str(split_path), transform=transform)
        if dataset.classes != list(classes):
            raise ValueError(
                f"{split} classes {dataset.classes} do not match params.yaml {list(classes)}."
            )
        loaders[split] = DataLoader(
            dataset,
            batch_size=batch_size,
            shuffle=False,
            num_workers=num_workers,
            pin_memory=False,
        )
    return loaders


def _extract_features(
    model: nn.Module,
    loader: DataLoader,
    max_batches: Optional[int] = None,
) -> Tuple[torch.Tensor, torch.Tensor]:
    model.eval()
    features: List[torch.Tensor] = []
    labels: List[torch.Tensor] = []
    with torch.no_grad():
        for batch_index, (images, targets) in enumerate(loader):
            if max_batches is not None and batch_index >= max_batches:
                break
            batch_features = model.features(images)
            batch_features = F.adaptive_avg_pool2d(batch_features, (1, 1))
            features.append(torch.flatten(batch_features, 1).cpu())
            labels.append(targets.cpu())
    if not features:
        raise RuntimeError(f"No features extracted from {len(loader.dataset)} images.")
    return torch.cat(features), torch.cat(labels)


def _cached_metrics(
    model: nn.Module,
    features: torch.Tensor,
    labels: torch.Tensor,
    batch_size: int,
) -> Tuple[float, np.ndarray, np.ndarray]:
    model.eval()
    losses: List[float] = []
    predictions: List[torch.Tensor] = []
    criterion = nn.CrossEntropyLoss()
    with torch.inference_mode():
        for start in range(0, len(labels), batch_size):
            batch_features = features[start : start + batch_size]
            batch_labels = labels[start : start + batch_size]
            logits = model.classifier(batch_features)
            losses.append(float(criterion(logits, batch_labels).item()) * len(batch_labels))
            predictions.append(logits.argmax(dim=1))
    predicted = torch.cat(predictions).numpy()
    actual = labels.numpy()
    return sum(losses) / len(actual), actual, predicted


def _score(actual: np.ndarray, predicted: np.ndarray) -> Dict[str, float]:
    precision, recall, f1, _ = precision_recall_fscore_support(
        actual, predicted, average="macro", zero_division=0
    )
    return {
        "accuracy": float(accuracy_score(actual, predicted)),
        "precision_macro": float(precision),
        "recall_macro": float(recall),
        "f1_macro": float(f1),
    }


def _classification_report(
    actual: np.ndarray, predicted: np.ndarray, classes: Sequence[str]
) -> str:
    return classification_report(
        actual,
        predicted,
        labels=list(range(len(classes))),
        target_names=list(classes),
        zero_division=0,
        digits=4,
    )


def _save_confusion_matrix(
    actual: np.ndarray,
    predicted: np.ndarray,
    classes: Sequence[str],
    destination: Path,
    title: str,
) -> None:
    matrix = confusion_matrix(actual, predicted, labels=list(range(len(classes))))
    figure, axis = plt.subplots(figsize=(8, 6))
    image = axis.imshow(matrix, interpolation="nearest", cmap="Blues")
    figure.colorbar(image, ax=axis)
    axis.set(
        xticks=np.arange(len(classes)),
        yticks=np.arange(len(classes)),
        xticklabels=list(classes),
        yticklabels=list(classes),
        xlabel="Predicted label",
        ylabel="True label",
        title=title,
    )
    plt.setp(axis.get_xticklabels(), rotation=25, ha="right", rotation_mode="anchor")
    threshold = matrix.max() / 2 if matrix.size else 0
    for row in range(matrix.shape[0]):
        for column in range(matrix.shape[1]):
            axis.text(
                column,
                row,
                str(matrix[row, column]),
                ha="center",
                va="center",
                color="white" if matrix[row, column] > threshold else "black",
            )
    figure.tight_layout()
    figure.savefig(destination, dpi=150)
    plt.close(figure)


def _save_training_curves(history: List[Dict[str, float]], destination: Path) -> None:
    epochs = [int(item["epoch"]) for item in history]
    figure, axis = plt.subplots(figsize=(8, 5))
    axis.plot(epochs, [item["train_loss"] for item in history], marker="o", label="Train")
    axis.plot(epochs, [item["val_loss"] for item in history], marker="o", label="Validation")
    axis.set(xlabel="Epoch", ylabel="Cross-entropy loss", title="Training and validation loss")
    axis.set_xticks(epochs)
    axis.legend()
    axis.grid(alpha=0.25)
    figure.tight_layout()
    figure.savefig(destination, dpi=150)
    plt.close(figure)


def _create_experiment(experiment_name: str) -> str:
    ARTIFACT_ROOT.mkdir(parents=True, exist_ok=True)
    mlflow.set_tracking_uri(f"sqlite:///{TRACKING_DATABASE.as_posix()}")
    client = mlflow.tracking.MlflowClient()
    experiment = client.get_experiment_by_name(experiment_name)
    if experiment is not None:
        return experiment.experiment_id
    return client.create_experiment(
        experiment_name,
        artifact_location=ARTIFACT_ROOT.as_uri(),
    )


def _run_experiment(
    *,
    model: nn.Module,
    train_features: torch.Tensor,
    train_labels: torch.Tensor,
    val_features: torch.Tensor,
    val_labels: torch.Tensor,
    classes: Sequence[str],
    training_config: Dict[str, Any],
    learning_rate: float,
    seed: int,
    dataset_version: str,
    experiment_id: str,
    smoke_test: bool,
) -> Dict[str, Any]:
    _set_seed(seed, int(training_config["cpu_threads"]))
    model.classifier[1] = nn.Linear(model.last_channel, len(classes))
    optimizer = torch.optim.Adam(model.classifier.parameters(), lr=learning_rate)
    criterion = nn.CrossEntropyLoss()
    batch_size = int(training_config["batch_size"])
    generator = torch.Generator().manual_seed(seed)
    training_loader = DataLoader(
        TensorDataset(train_features, train_labels),
        batch_size=batch_size,
        shuffle=True,
        generator=generator,
        num_workers=0,
    )
    epochs = 1 if smoke_test else int(training_config["epochs"])
    run_name = f"adam_lr_{learning_rate:g}_seed_{seed}"
    if smoke_test:
        run_name = f"smoke_{run_name}"

    start_time = time.perf_counter()
    history: List[Dict[str, float]] = []
    best_key = (-1.0, float("inf"))
    best_state: Optional[Dict[str, torch.Tensor]] = None
    best_metrics: Dict[str, float] = {}
    best_actual = np.array([], dtype=np.int64)
    best_predicted = np.array([], dtype=np.int64)
    best_epoch = 0

    with mlflow.start_run(experiment_id=experiment_id, run_name=run_name) as run:
        mlflow.log_params(
            {
                "architecture": "MobileNetV2",
                "pretrained_weights": "MobileNet_V2_Weights.IMAGENET1K_V2",
                "backbone_frozen": True,
                "feature_cache": True,
                "optimizer": training_config["optimizer"],
                "learning_rate": learning_rate,
                "batch_size": batch_size,
                "epochs": epochs,
                "seed": seed,
                "device": "cpu",
                "cpu_threads": int(training_config["cpu_threads"]),
                "num_classes": len(classes),
                "dataset_version": dataset_version,
                "train_examples": len(train_labels),
                "validation_examples": len(val_labels),
                "smoke_test": smoke_test,
            }
        )
        mlflow.set_tag("dataset_version", dataset_version)

        for epoch in range(1, epochs + 1):
            model.train()
            running_loss = 0.0
            examples_seen = 0
            for batch_features, batch_labels in training_loader:
                optimizer.zero_grad(set_to_none=True)
                logits = model.classifier(batch_features)
                loss = criterion(logits, batch_labels)
                loss.backward()
                optimizer.step()
                running_loss += float(loss.item()) * len(batch_labels)
                examples_seen += len(batch_labels)

            train_loss = running_loss / examples_seen
            val_loss, actual, predicted = _cached_metrics(
                model, val_features, val_labels, batch_size
            )
            metrics = _score(actual, predicted)
            epoch_metrics = {
                "epoch": float(epoch),
                "train_loss": train_loss,
                "val_loss": val_loss,
                **{f"val_{key}": value for key, value in metrics.items()},
            }
            history.append(epoch_metrics)
            mlflow.log_metric("train_loss", train_loss, step=epoch)
            mlflow.log_metric("val_loss", val_loss, step=epoch)
            for key, value in metrics.items():
                mlflow.log_metric(f"val_{key}", value, step=epoch)

            selection_key = (metrics["f1_macro"], val_loss)
            if selection_key[0] > best_key[0] or (
                np.isclose(selection_key[0], best_key[0])
                and selection_key[1] < best_key[1]
            ):
                best_key = selection_key
                best_epoch = epoch
                best_metrics = {"val_loss": val_loss, **metrics}
                best_actual = actual.copy()
                best_predicted = predicted.copy()
                best_state = {
                    key: value.detach().cpu().clone()
                    for key, value in model.state_dict().items()
                }

        duration = time.perf_counter() - start_time
        mlflow.log_metric("best_epoch", float(best_epoch))
        mlflow.log_metric("execution_duration_seconds", duration)
        mlflow.log_metrics(
            {f"best_{key}": value for key, value in best_metrics.items()}
        )

        artifact_dir = PROJECT_ROOT / "outputs" / "model_training" / run.info.run_id
        artifact_dir.mkdir(parents=True, exist_ok=True)
        if not smoke_test:
            curves_path = artifact_dir / "training_curves.png"
            report_path = artifact_dir / "validation_classification_report.txt"
            matrix_path = artifact_dir / "validation_confusion_matrix.png"
            _save_training_curves(history, curves_path)
            report_path.write_text(
                _classification_report(best_actual, best_predicted, classes),
                encoding="utf-8",
            )
            _save_confusion_matrix(
                best_actual,
                best_predicted,
                classes,
                matrix_path,
                "Validation confusion matrix",
            )
            mlflow.log_artifacts(str(artifact_dir), artifact_path="validation")

        return {
            "run_id": run.info.run_id,
            "learning_rate": learning_rate,
            "best_epoch": best_epoch,
            "best_metrics": best_metrics,
            "best_state": best_state,
            "actual": best_actual,
            "predicted": best_predicted,
            "history": history,
            "duration": duration,
        }


def _evaluate_test(
    model: nn.Module,
    test_loader: DataLoader,
) -> Tuple[Dict[str, float], np.ndarray, np.ndarray]:
    model.eval()
    actual: List[int] = []
    predicted: List[int] = []
    with torch.inference_mode():
        for images, labels in test_loader:
            logits = model(images)
            actual.extend(labels.tolist())
            predicted.extend(logits.argmax(dim=1).tolist())
    actual_array = np.asarray(actual, dtype=np.int64)
    predicted_array = np.asarray(predicted, dtype=np.int64)
    if len(actual_array) != len(test_loader.dataset):
        raise RuntimeError("Final test evaluation did not cover the complete test split.")
    return _score(actual_array, predicted_array), actual_array, predicted_array


def _save_checkpoint(
    state_dict: Dict[str, torch.Tensor],
    classes: Sequence[str],
    seed: int,
    learning_rate: float,
    best_epoch: int,
    dataset_version: str,
) -> None:
    CHECKPOINT_PATH.parent.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "model_state_dict": state_dict,
            "classes": list(classes),
            "architecture": "MobileNetV2",
            "pretrained_weights": "MobileNet_V2_Weights.IMAGENET1K_V2",
            "seed": seed,
            "learning_rate": learning_rate,
            "best_epoch": best_epoch,
            "dataset_version": dataset_version,
        },
        CHECKPOINT_PATH,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--smoke-test",
        action="store_true",
        help="Run one epoch on one train/validation batch in a separate MLflow experiment.",
    )
    args = parser.parse_args()

    config = _read_config()
    dataset_config = config["dataset"]
    training_config = config["training"]
    classes = list(dataset_config["classes"])
    if training_config["optimizer"] != "Adam":
        raise ValueError("Phase 4 experiments require the Adam optimizer.")
    if training_config["backbone"] != "mobilenet_v2":
        raise ValueError("Phase 4 training requires the MobileNetV2 backbone.")
    if not training_config["cache_features"]:
        raise ValueError("Phase 4 training requires cached backbone features.")
    if training_config["selection_metric"] != "val_macro_f1":
        raise ValueError("The model selection metric must be val_macro_f1.")
    seed = int(training_config["seed"])
    _set_seed(seed, int(training_config["cpu_threads"]))
    dataset_version = _dataset_version()
    loaders = _make_loaders(
        classes,
        int(training_config["image_size"]),
        int(training_config["batch_size"]),
        int(training_config["num_workers"]),
    )

    weights = models.MobileNet_V2_Weights.IMAGENET1K_V2
    if training_config["pretrained_weights"] != weights.name:
        raise ValueError(
            "params.yaml pretrained_weights must match "
            f"MobileNet_V2_Weights.{weights.name}."
        )
    print(f"Loading public ImageNet weights: {weights.name}")
    model = models.mobilenet_v2(weights=weights)
    for parameter in model.features.parameters():
        parameter.requires_grad = False
    model.eval()

    feature_batch_limit = 1 if args.smoke_test else None
    print("Caching deterministic training and validation features on CPU.")
    train_features, train_labels = _extract_features(
        model, loaders["train"], max_batches=feature_batch_limit
    )
    val_features, val_labels = _extract_features(
        model, loaders["val"], max_batches=feature_batch_limit
    )
    if args.smoke_test:
        training_config = {**training_config, "learning_rates": [0.001]}
        experiment_name = training_config["smoke_experiment_name"]
    else:
        experiment_name = training_config["experiment_name"]
    experiment_id = _create_experiment(experiment_name)

    results: List[Dict[str, Any]] = []
    for learning_rate in training_config["learning_rates"]:
        print(f"Training Adam classifier head (learning rate={learning_rate:g}).")
        result = _run_experiment(
            model=model,
            train_features=train_features,
            train_labels=train_labels,
            val_features=val_features,
            val_labels=val_labels,
            classes=classes,
            training_config=training_config,
            learning_rate=float(learning_rate),
            seed=seed,
            dataset_version=dataset_version,
            experiment_id=experiment_id,
            smoke_test=args.smoke_test,
        )
        results.append(result)
        print(
            f"  best epoch={result['best_epoch']}, "
            f"val macro-F1={result['best_metrics']['f1_macro']:.4f}, "
            f"duration={result['duration']:.1f}s"
        )

    if args.smoke_test:
        print("Smoke test completed; full experiments and model registration were skipped.")
        return

    selected = max(
        results,
        key=lambda item: (
            item["best_metrics"]["f1_macro"],
            -item["best_metrics"]["val_loss"],
        ),
    )
    selected_state = selected["best_state"]
    _save_checkpoint(
        selected_state,
        classes,
        seed,
        selected["learning_rate"],
        selected["best_epoch"],
        dataset_version,
    )
    print(
        f"Selected learning rate={selected['learning_rate']:g} at epoch "
        f"{selected['best_epoch']} by validation macro-F1."
    )

    bundle = load_model_bundle(CHECKPOINT_PATH, device=torch.device("cpu"))
    validation_sample = next(iter(loaders["val"]))[0][:1]
    heatmap, _, _ = bundle.gradcam.generate_heatmap(validation_sample)
    if heatmap.ndim != 2 or not np.isfinite(heatmap).all():
        raise RuntimeError("Grad-CAM smoke validation produced an invalid heatmap.")
    test_metrics, test_actual, test_predicted = _evaluate_test(
        bundle.model, loaders["test"]
    )
    print(
        "Final test metrics: "
        + json.dumps(test_metrics, sort_keys=True)
    )

    artifact_dir = (
        PROJECT_ROOT / "outputs" / "model_training" / selected["run_id"]
    )
    artifact_dir.mkdir(parents=True, exist_ok=True)
    report_path = artifact_dir / "test_classification_report.txt"
    matrix_path = artifact_dir / "test_confusion_matrix.png"
    report_path.write_text(
        _classification_report(test_actual, test_predicted, classes),
        encoding="utf-8",
    )
    _save_confusion_matrix(
        test_actual,
        test_predicted,
        classes,
        matrix_path,
        "Selected model test confusion matrix",
    )

    with mlflow.start_run(run_id=selected["run_id"]):
        mlflow.log_metrics({f"test_{key}": value for key, value in test_metrics.items()})
        mlflow.log_artifact(str(CHECKPOINT_PATH), artifact_path="checkpoint")
        mlflow.log_artifacts(str(artifact_dir), artifact_path="final_evaluation")
        registry_model = models.mobilenet_v2(weights=None)
        registry_model.classifier[1] = nn.Linear(registry_model.last_channel, len(classes))
        registry_model.load_state_dict(selected_state, strict=True)
        registry_model.eval()
        mlflow.pytorch.log_model(
            registry_model,
            artifact_path="model",
            serialization_format="pickle",
        )

    registered_model = mlflow.register_model(
        f"runs:/{selected['run_id']}/model",
        training_config["registered_model_name"],
    )
    print(
        f"Model registered as {registered_model.name} version "
        f"{registered_model.version}."
    )
    print(f"Compatible checkpoint: {CHECKPOINT_PATH}")
    print(f"Validation Grad-CAM verified (heatmap shape: {heatmap.shape}).")


if __name__ == "__main__":
    main()
