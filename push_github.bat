@echo off
setlocal EnableExtensions
cd /d "%~dp0"
where git >nul 2>nul
if errorlevel 1 (echo [ERROR] Git not found in PATH.& pause & exit /b 1)
git rev-parse --is-inside-work-tree >nul 2>nul
if errorlevel 1 (echo [ERROR] Run this script inside the root of your Git repository.& pause & exit /b 1)
git remote get-url origin >nul 2>nul
if errorlevel 1 (echo [ERROR] No origin remote configured.& pause & exit /b 1)
for /f "delims=" %%B in ('git branch --show-current') do set "BRANCH=%%B"
if not defined BRANCH (echo [ERROR] No Git branch detected.& pause & exit /b 1)
echo [1/4] Staging ALL changes, including previously untracked data files...
git add -A
if errorlevel 1 goto :FAIL
git diff --cached --quiet
if not errorlevel 1 goto :PUSH
echo [2/4] Committing staged changes...
set "MSG=%~1"
if not defined MSG set "MSG=Fix TEF broad exposure dataset loading"
git commit -m "%MSG%"
if errorlevel 1 goto :FAIL
:PUSH
echo [3/4] Pull/rebase origin/%BRANCH%...
git pull --rebase origin "%BRANCH%"
if errorlevel 1 goto :FAIL
echo [4/4] Pushing to GitHub...
git push -u origin "%BRANCH%"
if errorlevel 1 goto :FAIL
echo [SUCCESS] Push completed. Wait for GitHub Pages deployment, then refresh exposure.html.
pause
exit /b 0
:FAIL
echo [ERROR] Git operation failed. See error above.
pause
exit /b 1
