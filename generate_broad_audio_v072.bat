@echo off
cd /d "%~dp0"
py -3 tools\generate_broad_audio.py --only-v072-new
if errorlevel 1 goto fail
py -3 tools\generate_broad_audio.py --dry-run
if errorlevel 1 goto fail
echo Check full library: expected 6908 MP3, remaining: 0 before push.
pause
exit /b 0
:fail
echo ERROR - do not push yet. Correct the issue and rerun.
pause
exit /b 1
