"""Local FastAPI inference server for IntelliSpray AI."""

from __future__ import annotations

import io
import json
import logging
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError

from src.config import get_settings
from src.model_loader import CANONICAL_CLASSES, LoadedModelBundle, load_model_bundle, predict_pil_image

settings = get_settings()
logging.basicConfig(
    level=getattr(logging, settings.log_level, logging.INFO),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("intellispray.api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the canonical PyTorch MobileNetV2 model on startup."""
    app.state.bundle = None
    app.state.load_error = None
    try:
        bundle = load_model_bundle(settings.model_path)
        app.state.bundle = bundle
        logger.info(
            "Loaded model '%s' on device '%s' with classes %s",
            bundle.model_path,
            bundle.device,
            bundle.classes,
        )
    except Exception as exc:
        app.state.load_error = str(exc)
        logger.exception("Failed to load model from '%s'", settings.model_path)
    yield


app = FastAPI(
    title="IntelliSpray AI - Local PyTorch Inference API",
    description="Local FastAPI backend serving MobileNetV2 leaf disease classification and Grad-CAM.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS", "HEAD"],
    allow_headers=["*"],
    expose_headers=["*"],
)


@app.get("/")
@app.get("/health")
def health():
    """Report backend readiness and loaded model metadata."""
    bundle: Optional[LoadedModelBundle] = getattr(app.state, "bundle", None)
    load_error: Optional[str] = getattr(app.state, "load_error", None)

    if bundle is None:
        return {
            "status": "degraded",
            "model_loaded": False,
            "model_name": None,
            "model_path": str(settings.model_path),
            "device": "unavailable",
            "target_classes": CANONICAL_CLASSES,
            "error": load_error or "Model not loaded",
        }

    return {
        "status": "online",
        "model_loaded": True,
        "model_name": f"MobileNetV2 PyTorch ({bundle.model_path.name})",
        "model_path": str(bundle.model_path),
        "device": str(bundle.device),
        "target_classes": bundle.classes,
        "checkpoint_classes": bundle.checkpoint_classes,
    }


@app.post("/predict")
async def predict_leaf(
    image: UploadFile = File(...),
    weather: Optional[str] = Form(default=None),
):
    """Run disease prediction and Grad-CAM visualization on an uploaded leaf image."""
    bundle: Optional[LoadedModelBundle] = getattr(app.state, "bundle", None)
    if bundle is None:
        raise HTTPException(
            status_code=503,
            detail=getattr(app.state, "load_error", None) or "Model is not loaded.",
        )

    raw_bytes = await image.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")

    try:
        pil_image = Image.open(io.BytesIO(raw_bytes))
        pil_image.load()
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid or unsupported image file: {exc}",
        ) from exc

    if weather:
        try:
            json.loads(weather)
        except json.JSONDecodeError:
            logger.warning("Ignoring malformed weather JSON payload on /predict")

    result = predict_pil_image(bundle, pil_image)
    logger.info(
        "Predicted '%s' (%.2f%%) in %.2f ms for '%s'",
        result["disease"],
        result["confidence"],
        result["inference_time_ms"],
        image.filename or "uploaded_image",
    )
    return result


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "src.api:app",
        host=settings.api_host,
        port=settings.api_port,
        reload=False,
    )
