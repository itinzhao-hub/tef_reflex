@echo off
cd /d "%~dp0"
py -3 tools\generate_broad_audio.py --profiles female_normal male_normal --dry-run
pause
