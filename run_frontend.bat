@echo off
title IntelliSpray AI Frontend Server
echo ===================================================
echo Starting IntelliSpray AI Frontend Dev Server...
echo ===================================================

cd /d "%~dp0frontend"
where pnpm >nul 2>nul
if %errorlevel%==0 (
    call pnpm run dev
) else (
    call npm run dev
)

pause
