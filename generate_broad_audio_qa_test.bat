@echo off
cd /d "%~dp0"
py -3 tools\generate_broad_audio.py --only-qa-new --limit 8 --profiles female_normal male_normal
pause
