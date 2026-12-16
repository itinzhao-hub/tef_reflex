@echo off
cd /d "%~dp0"
py -3 tools\generate_broad_audio.py --only-v070-new --limit 3 --profiles female_normal male_normal
pause
