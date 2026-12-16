"""PyTorch MobileNetV2 model loading, preprocessing, and Grad-CAM engine."""

from __future__ import annotations

import base64
import io
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image
from torchvision import models, transforms

CANONICAL_CLASSES: List[str] = ["Early Blight", "Late Blight", "Healthy"]

CHECKPOINT_LABEL_MAP: Dict[str, str] = {
    "tomato___early_blight": "Early Blight",
    "early blight": "Early Blight",
    "early_blight": "Early Blight",
    "tomato___late_blight": "Late Blight",
    "late blight": "Late Blight",
    "late_blight": "Late Blight",
    "tomato___healthy": "Healthy",
    "healthy": "Healthy",
}

PREPROCESS_TRANSFORM = transforms.Compose(
    [
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(
            mean=[0.485, 0.456, 0.406],
            std=[0.229, 0.224, 0.225],
        ),
    ]
)


def map_checkpoint_classes(raw_classes: Optional[List[str]]) -> List[str]:
    """Map raw checkpoint class names to canonical UI display labels."""
    if not raw_classes:
        return list(CANONICAL_CLASSES)
    mapped: List[str] = []
    for label in raw_classes:
        key = str(label).strip().lower()
        mapped.append(CHECKPOINT_LABEL_MAP.get(key, str(label)))
    return mapped


def build_mobilenetv2(num_classes: int = 3) -> nn.Module:
    """Construct MobileNetV2 architecture matching the trained checkpoint."""
    model = models.mobilenet_v2(weights=None)
    model.classifier[1] = nn.Linear(model.last_channel, num_classes)
    return model


class GradCAM:
    """Gradient-weighted Class Activation Mapping for MobileNetV2."""

    def __init__(self, model: nn.Module, target_layer: nn.Module) -> None:
        self.model = model
        self.target_layer = target_layer
        self.gradients: Optional[torch.Tensor] = None
        self.activations: Optional[torch.Tensor] = None

        self._forward_handle = self.target_layer.register_forward_hook(
            self._save_activation
        )
        self._backward_handle = self.target_layer.register_full_backward_hook(
            self._save_gradient
        )

    def _save_activation(
        self, module: nn.Module, inputs: Tuple[torch.Tensor, ...], output: torch.Tensor
    ) -> None:
        self.activations = output

    def _save_gradient(
        self,
        module: nn.Module,
        grad_input: Tuple[Optional[torch.Tensor], ...],
        grad_output: Tuple[Optional[torch.Tensor], ...],
    ) -> None:
        self.gradients = grad_output[0]

    def generate_heatmap(
        self, input_tensor: torch.Tensor, class_idx: Optional[int] = None
    ) -> Tuple[np.ndarray, torch.Tensor, int]:
        """Compute normalized Grad-CAM heatmap, model logits, and predicted class index."""
        self.model.zero_grad(set_to_none=True)
        self.activations = None
        self.gradients = None

        output = self.model(input_tensor)
        if class_idx is None:
            class_idx = int(torch.argmax(output, dim=1).item())

        score = output[0, class_idx]
        score.backward()

        if self.gradients is None or self.activations is None:
            raise RuntimeError("Grad-CAM hooks did not capture activations/gradients.")

        weights = torch.mean(self.gradients, dim=(2, 3), keepdim=True)
        cam = torch.sum(weights * self.activations, dim=1, keepdim=True)
        cam = F.relu(cam).squeeze().detach().cpu().numpy()

        cam_min = float(np.min(cam))
        cam_max = float(np.max(cam))
        cam = (cam - cam_min) / (cam_max - cam_min + 1e-8)
        return cam, output.detach(), class_idx


@dataclass
class LoadedModelBundle:
    """Loaded PyTorch model, Grad-CAM engine, and checkpoint metadata."""

    model: nn.Module
    gradcam: GradCAM
    device: torch.device
    classes: List[str]
    checkpoint_classes: List[str]
    model_path: Path
    inference_lock: threading.Lock


def load_model_bundle(
    weights_path: Path, device: Optional[torch.device] = None
) -> LoadedModelBundle:
    """Load MobileNetV2 weights safely from checkpoint dict or raw state_dict."""
    resolved_path = Path(weights_path).resolve()
    if not resolved_path.is_file():
        raise FileNotFoundError(f"Model checkpoint not found at '{resolved_path}'.")

    target_device = device or torch.device(
        "cuda" if torch.cuda.is_available() else "cpu"
    )
    checkpoint = torch.load(resolved_path, map_location=target_device, weights_only=True)

    checkpoint_classes: List[str] = []
    if isinstance(checkpoint, dict) and "model_state_dict" in checkpoint:
        state_dict = checkpoint["model_state_dict"]
        raw_classes = checkpoint.get("classes")
        if isinstance(raw_classes, (list, tuple)):
            checkpoint_classes = [str(c) for c in raw_classes]
    elif isinstance(checkpoint, dict):
        state_dict = checkpoint
    else:
        raise TypeError(
            f"Unsupported checkpoint payload type: {type(checkpoint).__name__}."
        )

    classes = map_checkpoint_classes(checkpoint_classes)
    model = build_mobilenetv2(num_classes=len(classes))
    model.load_state_dict(state_dict, strict=True)
    model.to(target_device)
    model.eval()

    gradcam = GradCAM(model, model.features[-1])
    return LoadedModelBundle(
        model=model,
        gradcam=gradcam,
        device=target_device,
        classes=classes,
        checkpoint_classes=checkpoint_classes or list(classes),
        model_path=resolved_path,
        inference_lock=threading.Lock(),
    )


def _encode_rgb_png_data_uri(rgb_array: np.ndarray) -> str:
    pil_img = Image.fromarray(rgb_array.astype(np.uint8))
    buffer = io.BytesIO()
    pil_img.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def predict_pil_image(
    bundle: LoadedModelBundle, pil_image: Image.Image
) -> Dict[str, Any]:
    """Run MobileNetV2 inference and Grad-CAM generation on an RGB PIL image."""
    start_time = time.perf_counter()
    rgb_image = pil_image.convert("RGB")
    input_tensor = PREPROCESS_TRANSFORM(rgb_image).unsqueeze(0).to(bundle.device)

    with bundle.inference_lock:
        cam, output, predicted_idx = bundle.gradcam.generate_heatmap(input_tensor)

    probs = F.softmax(output, dim=1)[0].cpu().numpy() * 100.0
    predicted_class = bundle.classes[predicted_idx]
    confidence = float(probs[predicted_idx])

    cam_resized = cv2.resize(cam, (224, 224))
    heatmap_bgr = cv2.applyColorMap(np.uint8(255 * cam_resized), cv2.COLORMAP_JET)
    heatmap_rgb = cv2.cvtColor(heatmap_bgr, cv2.COLOR_BGR2RGB)

    base_resized = np.array(rgb_image.resize((224, 224)))
    overlay_rgb = cv2.addWeighted(base_resized, 0.55, heatmap_rgb, 0.45, 0)

    elapsed_ms = round((time.perf_counter() - start_time) * 1000.0, 2)

    return {
        "disease": predicted_class,
        "confidence": round(confidence, 2),
        "probabilities": {
            bundle.classes[i]: round(float(probs[i]), 2)
            for i in range(len(bundle.classes))
        },
        "gradcam_image": _encode_rgb_png_data_uri(heatmap_rgb),
        "gradcam_overlay": _encode_rgb_png_data_uri(overlay_rgb),
        "model_name": f"MobileNetV2 PyTorch ({bundle.model_path.name})",
        "device": str(bundle.device),
        "inference_time_ms": elapsed_ms,
        "is_simulation": False,
    }
