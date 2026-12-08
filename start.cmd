@echo off
cd /d "%~dp0"
set "PY=C:\Program Files\Python312\pythonw.exe"
if not exist "%PY%" set "PY=python.exe"
netstat -ano | findstr ":8123" >nul
if not errorlevel 1 goto open
start "" "%PY%" -m http.server 8123 --bind 127.0.0.1
:open
start "" "http://127.0.0.1:8123/"
