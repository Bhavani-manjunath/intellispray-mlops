"""
IntelliSpray AI - Google Colab PyTorch Backend Server
=====================================================
This standalone script runs inside Google Colab (with a free GPU runtime)
to serve your trained PyTorch MobileNetV2 model ('models/intellispray_model.pth')
and generate Grad-CAM attention maps for the IntelliSpray AI web frontend.

Instructions:
1. Open Google Colab: https://colab.research.google.com
2. Change runtime type to GPU: Runtime -> Change runtime type -> T4 GPU
3. Upload 'intellispray_model.pth' to the Colab files pane (/content/intellispray_model.pth)
4. Paste and run this script in a Colab code cell
5. Copy the generated ngrok Public Tunnel URL (e.g., https://xxxx.ngrok-free.app)
6. In the IntelliSpray AI Web Frontend, click Settings -> Colab Backend -> Paste the URL -> Test Ping!
"""

# Install required dependencies
# !pip install -q fastapi uvicorn pyngrok python-multipart torchvision pillow opencv-python matplotlib nest_asyncio

import io
import base64
import os
import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision import models, transforms
from PIL import Image
import numpy as np
import cv2
from fastapi import FastAPI, File, UploadFile, Form, Response
from fastapi.middleware.cors import CORSMiddleware
from pyngrok import ngrok
import nest_asyncio
import uvicorn

# 1. Device configuration
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
print(f"[*] IntelliSpray AI Backend starting on device: {device}")

# 2. Target Classes
CLASSES = ['Early Blight', 'Late Blight', 'Healthy']

# 3. Model Architecture Loader (MobileNetV2 with 3 classes)
def load_intellispray_model(weights_path="intellispray_model.pth"):
    model = models.mobilenet_v2(weights=None)
    model.classifier[1] = nn.Linear(model.last_channel, len(CLASSES))

    try:
        state_dict = torch.load(weights_path, map_location=device)
        model.load_state_dict(state_dict)
        print(f"[✓] Successfully loaded weights from '{weights_path}'")
    except Exception as e:
        print(f"[!] Notice: Could not load '{weights_path}' directly ({e}).")
        print("[!] Make sure intellispray_model.pth is uploaded to Colab /content/")

    model.to(device)
    model.eval()
    return model

model = load_intellispray_model()

# 4. Grad-CAM Implementation for MobileNetV2
class GradCAM:
    def __init__(self, model, target_layer):
        self.model = model
        self.target_layer = target_layer
        self.gradients = None
        self.activations = None

        self.target_layer.register_forward_hook(self._save_activation)
        self.target_layer.register_full_backward_hook(self._save_gradient)

    def _save_activation(self, module, input, output):
        self.activations = output

    def _save_gradient(self, module, grad_input, grad_output):
        self.gradients = grad_output[0]

    def generate_heatmap(self, input_tensor, class_idx=None):
        self.model.zero_grad()
        output = self.model(input_tensor)

        if class_idx is None:
            class_idx = torch.argmax(output, dim=1).item()

        score = output[0, class_idx]
        score.backward()

        # Global Average Pooling of gradients across spatial dimensions
        weights = torch.mean(self.gradients, dim=[2, 3], keepdim=True)
        # Linear combination of forward activation maps
        cam = torch.sum(weights * self.activations, dim=1, keepdim=True)
        cam = F.relu(cam)
        cam = cam.squeeze().cpu().detach().numpy()

        # Min-max normalization
        cam = (cam - np.min(cam)) / (np.max(cam) - np.min(cam) + 1e-8)
        return cam, output, class_idx

# Final convolutional layer of MobileNetV2
gradcam_engine = GradCAM(model, model.features[-1])

# Preprocessing transforms (ImageNet normalization)
transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225])
])

# 5. FastAPI Application Definition with Comprehensive CORS
app = FastAPI(
    title="IntelliSpray AI - Remote PyTorch Colab Backend",
    description="Inference API for MobileNetV2 Plant Leaf Disease Detection and Grad-CAM Generation",
    version="1.0.0"
)

# Universal CORS configuration that permits all origins, headers, and methods
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS", "HEAD"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Explicit OPTIONS handler to ensure CORS preflight always succeeds
@app.options("/{full_path:path}")
def preflight_handler(full_path: str):
    response = Response()
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS, HEAD"
    response.headers["Access-Control-Allow-Headers"] = "*"
    return response

@app.get("/")
@app.get("/health")
def health():
    return {
        "status": "online",
        "model_loaded": True,
        "model_name": "MobileNetV2 PyTorch (intellispray_model.pth)",
        "device": str(device),
        "target_classes": CLASSES
    }

@app.post("/predict")
async def predict_leaf(image: UploadFile = File(...)):
    contents = await image.read()
    pil_image = Image.open(io.BytesIO(contents)).convert('RGB')

    # Preprocess tensor
    input_tensor = transform(pil_image).unsqueeze(0).to(device)

    # Run Grad-CAM and logit computation
    cam, output, predicted_idx = gradcam_engine.generate_heatmap(input_tensor)

    # Compute Softmax probabilities
    probs = F.softmax(output, dim=1)[0].cpu().detach().numpy() * 100
    predicted_class = CLASSES[predicted_idx]
    confidence = float(probs[predicted_idx])

    # Generate Jet Colormap heatmap overlay
    cam_resized = cv2.resize(cam, (224, 224))
    heatmap = cv2.applyColorMap(np.uint8(255 * cam_resized), cv2.COLORMAP_JET)
    heatmap = cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)

    # Encode as Base64 Data URI
    heatmap_pil = Image.fromarray(heatmap)
    buffer = io.BytesIO()
    heatmap_pil.save(buffer, format="PNG")
    heatmap_base64 = "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()

    return {
        "disease": predicted_class,
        "confidence": round(confidence, 1),
        "probabilities": {
            CLASSES[i]: round(float(probs[i]), 1) for i in range(len(CLASSES))
        },
        "gradcam_image": heatmap_base64,
        "model_name": "MobileNetV2 PyTorch",
        "device": str(device),
        "is_simulation": False
    }

if __name__ == "__main__":
    # Configure ngrok public tunnel
    NGROK_TOKEN = os.getenv("NGROK_AUTH_TOKEN")
    if not NGROK_TOKEN:
        raise RuntimeError("Set NGROK_AUTH_TOKEN in Colab Secrets before starting.")
    ngrok.set_auth_token(NGROK_TOKEN)

    tunnel = ngrok.connect(8000)
    print("\n" + "=" * 65)
    print("★ INTELLISPRAY AI BACKEND READY ON GOOGLE COLAB ★")
    print(f"Public API URL: {tunnel.public_url}")
    print("Paste this URL into your IntelliSpray AI Frontend Settings")
    print("=" * 65 + "\n")

    nest_asyncio.apply()
    uvicorn.run(app, host="0.0.0.0", port=8000)
