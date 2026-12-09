@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Installing the local stem engine. Internet is required for this first setup.
  py -3.11 -m venv .venv
  if errorlevel 1 (echo Python 3.11 64-bit is required. Install it, then run this file again. & pause & exit /b 1)
  call .venv\Scripts\activate.bat
  python -m pip install --upgrade pip
  python -m pip install -r requirements.txt
)
call .venv\Scripts\activate.bat
echo Starting MKM Local AI Stem Engine at http://127.0.0.1:8765
python local_engine.py
pause
