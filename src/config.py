"""Application configuration loaded from environment variables and defaults."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import List

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env", override=False)


def _resolve_path(raw_path: str) -> Path:
    path = Path(raw_path)
    if not path.is_absolute():
        return (PROJECT_ROOT / path).resolve()
    return path


def _parse_origins(raw_origins: str) -> List[str]:
    items = [item.strip() for item in raw_origins.split(",") if item.strip()]
    return items or ["*"]


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the local IntelliSpray AI inference service."""

    project_root: Path
    model_path: Path
    api_host: str
    api_port: int
    cors_origins: List[str]
    log_level: str
    log_dir: Path


def get_settings() -> Settings:
    """Return resolved application settings from environment variables."""
    model_path = _resolve_path(os.getenv("MODEL_PATH", "models/intellispray_model.pth"))
    log_dir = _resolve_path(os.getenv("LOG_DIR", "logs"))
    return Settings(
        project_root=PROJECT_ROOT,
        model_path=model_path,
        api_host=os.getenv("API_HOST", "127.0.0.1"),
        api_port=int(os.getenv("API_PORT", "8000")),
        cors_origins=_parse_origins(
            os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
        ),
        log_level=os.getenv("LOG_LEVEL", "INFO").upper(),
        log_dir=log_dir,
    )
