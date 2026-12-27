@echo off
cd /d "%~dp0"
py -3 tools\verify_broad_quality.py
if errorlevel 1 goto fail
py -3 tools\generate_broad_audio.py --only-v073-new
if errorlevel 1 goto fail
py -3 tools\generate_broad_audio.py --dry-run --require-complete
if errorlevel 1 goto fail
echo SUCCESS - 6908 audio targets ready.
pause
exit /b 0
:fail
echo ERROR - do not push. Check messages above and retry.
pause
exit /b 1
