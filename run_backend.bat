@echo off
title IntelliSpray AI Local Backend Server
echo ===================================================
echo Starting IntelliSpray AI Local PyTorch Backend...
echo ===================================================

cd /d "%~dp0"
if exist "venv\Scripts\python.exe" (
    "venv\Scripts\python.exe" -m uvicorn src.api:app --host 127.0.0.1 --port 8000
) else (
    echo [ERROR] Python virtual environment 'venv' not found.
    exit /b 1
)

pause
