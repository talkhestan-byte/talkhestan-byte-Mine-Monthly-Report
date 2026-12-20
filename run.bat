@echo off
cd /d %~dp0
if not exist .venv python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
set MINE_REPORT_PORT=8090
.venv\Scripts\python.exe main.py
pause
