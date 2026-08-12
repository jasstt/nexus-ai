@echo off
title Nexus AI
echo.
echo  ✦  Starting Nexus AI...
echo.
cd /d "%~dp0backend"
echo  [1/2] Installing dependencies...
pip install -r requirements.txt -q
echo  [2/2] Starting server at http://localhost:8000
echo.
echo  Open your browser: http://localhost:8000/index.html
echo  API docs:          http://localhost:8000/docs
echo.
echo  Press Ctrl+C to stop.
echo.
uvicorn main:app --reload --port 8000
