@echo off
title Nexus AI
echo.
echo  Nexus AI -- Starting...
echo.
cd /d "%~dp0backend"
echo  [1/2] Installing/verifying dependencies...
pip install -r requirements.txt -q
echo  [2/2] Starting server at http://localhost:8000
echo.
echo  Open your browser at: http://localhost:8000/index.html
echo  API docs:             http://localhost:8000/docs
echo.
echo  Press Ctrl+C to stop the server.
echo.
python -m uvicorn main:app --reload --port 8000
