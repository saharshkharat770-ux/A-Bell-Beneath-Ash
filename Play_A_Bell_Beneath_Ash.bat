@echo off
title A Bell Beneath Ash — Local Playtest Launcher
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found on PATH. Please install Node.js 20+ and try again.
  pause
  exit /b 1
)

echo Starting local game server and opening your browser...
node tools/play_local.mjs %*
if errorlevel 1 (
  echo.
  echo [ERROR] Launcher exited with code %errorlevel%.
  pause
  exit /b %errorlevel%
)
