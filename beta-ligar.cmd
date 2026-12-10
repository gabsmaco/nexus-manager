@echo off
cd /d "%~dp0"
node tools\beta-access.mjs start && node tools\publish-test.mjs
pause
