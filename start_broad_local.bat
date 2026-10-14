@echo off
cd /d "%~dp0"
start "" "http://localhost:8000/exposure.html"
py -3 -m http.server 8000
pause
