@echo off
setlocal
title Study Sync
cd /d "%~dp0"
set "STUDY_SYNC_LAUNCH=1"
set "STUDY_SYNC_TEST_PORT="
set "STUDY_SYNC_TEST_API="
if not exist "study-site\serve.ps1" goto missing
powershell.exe -NoLogo -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0study-site\serve.ps1"
if not errorlevel 1 exit /b
echo Close any older Study Sync server, then try again.
echo If scripts are restricted, open Study Sync Portable.html in Chrome.
pause
exit /b 1
:missing
echo Please extract the entire Study-Sync ZIP before starting the app.
pause
exit /b 1
