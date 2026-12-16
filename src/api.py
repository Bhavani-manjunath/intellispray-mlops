"""Local FastAPI inference server for IntelliSpray AI."""

from __future__ import annotations

import io
import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

from src.config import get_settings
from src.model_loader import CANONICAL_CLASSES, LoadedModelBundle, load_model_bundle, predict_pil_image
from src.monitoring import MonitoringStore, sha256_file

settings = get_settings()
logging.basicConfig(
    level=getattr(logging, settings.log_level, logging.INFO),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("intellispray.api")


def _monitoring_database_path() -> Path:
    configured_path = Path(
        os.getenv(
            "MONITORING_DB_PATH",
            str(settings.project_root / "monitoring_data" / "monitoring.sqlite3"),
        )
    )
    if not configured_path.is_absolute():
        return (settings.project_root / configured_path).resolve()
    return configured_path


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the canonical PyTorch MobileNetV2 model on startup."""
    app.state.monitoring_store = MonitoringStore(_monitoring_database_path())
    app.state.model_sha256 = None
    app.state.bundle = None
    app.state.load_error = None
    try:
        bundle = load_model_bundle(settings.model_path)
        app.state.bundle = bundle
        try:
            app.state.model_sha256 = await run_in_threadpool(
                sha256_file, bundle.model_path
            )
        except OSError:
            logger.exception("Could not fingerprint loaded model '%s'.", bundle.model_path)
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


async def _record_prediction_failure(request: Request) -> None:
    if getattr(request.state, "monitoring_recorded", False):
        return
    store: Optional[MonitoringStore] = getattr(
        request.app.state, "monitoring_store", None
    )
    if store is None:
        raise RuntimeError("Prediction monitoring storage is not initialized.")
    await run_in_threadpool(store.record_failure)
    request.state.monitoring_recorded = True


@app.middleware("http")
async def monitor_prediction_failures(request: Request, call_next):
    is_prediction = (
        request.method == "POST" and request.url.path.rstrip("/") == "/predict"
    )
    if not is_prediction:
        return await call_next(request)

    request.state.monitoring_recorded = False
    try:
        response = await call_next(request)
    except Exception:
        await _record_prediction_failure(request)
        raise

    if response.status_code >= 400:
        await _record_prediction_failure(request)
    return response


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
            "model_version": None,
            "model_sha256": None,
        }

    return {
        "status": "online",
        "model_loaded": True,
        "model_name": f"MobileNetV2 PyTorch ({bundle.model_path.name})",
        "model_path": str(bundle.model_path),
        "device": str(bundle.device),
        "target_classes": bundle.classes,
        "checkpoint_classes": bundle.checkpoint_classes,
        "model_version": bundle.model_path.name,
        "model_sha256": getattr(app.state, "model_sha256", None),
    }


@app.get("/monitoring")
def monitoring_summary():
    """Report privacy-minimal local prediction statistics and drift status."""
    bundle: Optional[LoadedModelBundle] = getattr(app.state, "bundle", None)
    store: Optional[MonitoringStore] = getattr(
        app.state, "monitoring_store", None
    )
    if store is None:
        raise HTTPException(
            status_code=503, detail="Monitoring storage is not initialized."
        )
    return store.summary(
        model_version=bundle.model_path.name if bundle is not None else None,
        model_sha256=getattr(app.state, "model_sha256", None),
        model_loaded=bundle is not None,
    )


@app.post("/predict")
async def predict_leaf(
    request: Request,
    image: UploadFile = File(...),
    weather: Optional[str] = Form(default=None),
):
    """Run disease prediction and Grad-CAM visualization on an uploaded leaf image."""
    try:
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
        store: Optional[MonitoringStore] = getattr(
            app.state, "monitoring_store", None
        )
        if store is None:
            raise RuntimeError("Prediction monitoring storage is not initialized.")
        await run_in_threadpool(
            store.record_success,
            str(result["disease"]),
            float(result["confidence"]),
            float(result["inference_time_ms"]),
            getattr(app.state, "model_sha256", None),
        )
        request.state.monitoring_recorded = True
        logger.info(
            "Predicted '%s' (%.2f%%) in %.2f ms",
            result["disease"],
            result["confidence"],
            result["inference_time_ms"],
        )
        return result
    except HTTPException:
        await _record_prediction_failure(request)
        raise


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "src.api:app",
        host=settings.api_host,
        port=settings.api_port,
        reload=False,
    )
