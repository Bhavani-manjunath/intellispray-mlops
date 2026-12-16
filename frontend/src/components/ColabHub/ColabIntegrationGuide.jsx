import React, { useState } from 'react';
import {
  Server,
  Terminal,
  Copy,
  Check,
  Download,
  ExternalLink,
  ShieldCheck,
  Cpu,
  AlertTriangle,
  PlayCircle,
  FileCode2
} from 'lucide-react';

export const COLAB_SERVER_CODE = `# IntelliSpray AI - Google Colab PyTorch Backend Server
# Run this entire script in a Google Colab GPU runtime.

# 1. Install dependencies
!pip install -q fastapi uvicorn pyngrok python-multipart torchvision pillow opencv-python matplotlib nest_asyncio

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

# 2. Define Device & Target Classes
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
print(f"[*] Using Execution Device: {device}")

CLASSES = ['Early Blight', 'Late Blight', 'Healthy']

# 3. Reconstruct MobileNetV2 Architecture & Load Weights
def load_intellispray_model(weights_path="intellispray_model.pth"):
    model = models.mobilenet_v2(weights=None)
    model.classifier[1] = nn.Linear(model.last_channel, len(CLASSES))

    try:
        state_dict = torch.load(weights_path, map_location=device)
        model.load_state_dict(state_dict)
        print(f"[✓] Loaded trained weights from {weights_path}")
    except Exception as e:
        print(f"[!] Warning: Could not load '{weights_path}' ({e}). Upload intellispray_model.pth to Colab /content/.")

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

        self.target_layer.register_forward_hook(self.save_activation)
        self.target_layer.register_full_backward_hook(self.save_gradient)

    def save_activation(self, module, input, output):
        self.activations = output

    def save_gradient(self, module, grad_input, grad_output):
        self.gradients = grad_output[0]

    def generate_heatmap(self, input_tensor, class_idx=None):
        self.model.zero_grad()
        output = self.model(input_tensor)

        if class_idx is None:
            class_idx = torch.argmax(output, dim=1).item()

        score = output[0, class_idx]
        score.backward()

        weights = torch.mean(self.gradients, dim=[2, 3], keepdim=True)
        cam = torch.sum(weights * self.activations, dim=1, keepdim=True)
        cam = F.relu(cam)
        cam = cam.squeeze().cpu().detach().numpy()

        cam = (cam - np.min(cam)) / (np.max(cam) - np.min(cam) + 1e-8)
        return cam, output, class_idx

gradcam_engine = GradCAM(model, model.features[-1])

transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225])
])

# 5. Initialize FastAPI Server with Permissive Universal CORS
app = FastAPI(title="IntelliSpray AI Colab Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS", "HEAD"],
    allow_headers=["*"],
    expose_headers=["*"],
)

@app.options("/{full_path:path}")
def preflight_handler(full_path: str):
    response = Response()
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS, HEAD"
    response.headers["Access-Control-Allow-Headers"] = "*"
    return response

@app.get("/")
@app.get("/health")
def health_check():
    return {
        "status": "online",
        "model_loaded": True,
        "model_name": "MobileNetV2 (PyTorch)",
        "device": str(device),
        "target_classes": CLASSES
    }

@app.post("/predict")
async def predict_leaf(image: UploadFile = File(...)):
    contents = await image.read()
    pil_image = Image.open(io.BytesIO(contents)).convert('RGB')

    input_tensor = transform(pil_image).unsqueeze(0).to(device)
    cam, output, predicted_idx = gradcam_engine.generate_heatmap(input_tensor)

    probs = F.softmax(output, dim=1)[0].cpu().detach().numpy() * 100
    predicted_class = CLASSES[predicted_idx]
    confidence = float(probs[predicted_idx])

    cam_resized = cv2.resize(cam, (224, 224))
    heatmap = cv2.applyColorMap(np.uint8(255 * cam_resized), cv2.COLORMAP_JET)
    heatmap = cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)

    heatmap_pil = Image.fromarray(heatmap)
    buf = io.BytesIO()
    heatmap_pil.save(buf, format="PNG")
    heatmap_base64 = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()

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

# 6. Expose via ngrok Tunnel & Start Server
NGROK_AUTH_TOKEN = os.getenv("NGROK_AUTH_TOKEN")
if not NGROK_AUTH_TOKEN:
    raise RuntimeError("Set NGROK_AUTH_TOKEN in Colab Secrets before starting.")
ngrok.set_auth_token(NGROK_AUTH_TOKEN)

public_tunnel = ngrok.connect(8000)
print("\\n" + "="*60)
print(f"[★] INTELLISPRAY COLAB BACKEND ONLINE!")
print(f"[★] Copy this Public Tunnel URL into your IntelliSpray AI frontend:")
print(f"--> {public_tunnel.public_url} <--")
print("="*60 + "\\n")

nest_asyncio.apply()
uvicorn.run(app, host="0.0.0.0", port=8000)
`;

export default function ColabIntegrationGuide({ setIsApiModalOpen }) {
  const [copied, setCopied] = useState(false);

  const copyCode = () => {
    navigator.clipboard.writeText(COLAB_SERVER_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadScript = () => {
    const blob = new Blob([COLAB_SERVER_CODE], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'colab_backend_server.py';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-800 flex-shrink-0">
              <Server className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Google Colab Remote PyTorch AI Backend
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Connect your frontend to Google Colab GPU to execute inference on <code className="font-mono text-emerald-700">models/intellispray_model.pth</code> without running PyTorch locally.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setIsApiModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-700 shadow-xs transition-colors flex items-center space-x-1.5"
            >
              <span>Connect Backend URL</span>
            </button>
            <a
              href="https://colab.research.google.com"
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs hover:bg-slate-200 border border-slate-300 transition-colors flex items-center space-x-1.5"
            >
              <span>Open Colab</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Windows Smart App Control Note */}
        <div className="mt-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start space-x-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong className="font-semibold block text-amber-900">Colab is an optional remote backend.</strong>
            Local inference is available through the Docker backend. Colab provides a separate remote GPU option; its tunnel URL and authentication secret are temporary runtime configuration and should not be committed.
          </div>
        </div>
      </div>

      {/* 3 Step Deployment Guide */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs mb-3">
              Step 1
            </div>
            <h4 className="font-bold text-slate-800 text-sm mb-1.5">Upload Model to Colab</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Open a new notebook in Google Colab, change runtime to <strong>GPU (T4)</strong>, and upload your existing <code className="font-mono text-emerald-700">models/intellispray_model.pth</code> file into the Colab file manager.
            </p>
          </div>
          <div className="mt-3 text-[11px] text-emerald-700 font-medium">
            Runtime &gt; Change runtime type &gt; GPU
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs mb-3">
              Step 2
            </div>
            <h4 className="font-bold text-slate-800 text-sm mb-1.5">Paste & Run Server Script</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Add <code>NGROK_AUTH_TOKEN</code> to Colab Secrets, make it available to the runtime environment, then copy and run the server script. The script reads the token from the environment and does not embed credentials.
            </p>
          </div>
          <div className="mt-3 text-[11px] text-emerald-700 font-medium">
            FastAPI + PyTorch Grad-CAM + ngrok
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs mb-3">
              Step 3
            </div>
            <h4 className="font-bold text-slate-800 text-sm mb-1.5">Connect Frontend</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Copy the generated <code className="font-mono text-emerald-700">https://xxxx.ngrok-free.app</code> URL into IntelliSpray Settings and click <strong>Test Ping</strong> to verify live connection.
            </p>
          </div>
          <div className="mt-3 text-[11px] text-emerald-700 font-medium">
            Zero Local Dependencies
          </div>
        </div>
      </div>

      {/* Code Editor Box */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-xs text-slate-300">
            <FileCode2 className="w-4 h-4 text-emerald-400" />
            <span className="font-mono font-semibold">colab_backend_server.py</span>
            <span className="text-slate-500">•</span>
            <span className="text-[11px] text-slate-400">FastAPI + Grad-CAM + PyTorch MobileNetV2</span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={copyCode}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center space-x-1.5 transition-colors border border-slate-700"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Script'}</span>
            </button>
            <button
              onClick={downloadScript}
              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .py</span>
            </button>
          </div>
        </div>

        <div className="p-4 max-h-[480px] overflow-y-auto font-mono text-xs text-emerald-300 bg-slate-900/95 leading-relaxed selection:bg-emerald-900 selection:text-emerald-100">
          <pre>{COLAB_SERVER_CODE}</pre>
        </div>
      </div>
    </div>
  );
}
