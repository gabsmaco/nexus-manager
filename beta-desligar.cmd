@echo off
cd /d "%~dp0"
node tools\beta-access.mjs stop && node tools\publish-test.mjs
pause
