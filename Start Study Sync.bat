@echo off
title Study Sync
echo Keep this window open while you use Study Sync.
start "" http://localhost:5180
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0study-site\serve.ps1"
pause
