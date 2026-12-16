@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  set "PY=py -3"
) else (
  set "PY=python"
)
echo Starting the TEF Broad Exposure server in: %CD%
start "TEF Broad Exposure Server" cmd /k "%PY% -m http.server 8766 --bind 127.0.0.1"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8766/exposure.html"
echo If another app uses port 8766, close that app before retrying.
endlocal
