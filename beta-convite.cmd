@echo off
cd /d "%~dp0"
set /p APELIDO=Apelido do convidado (so letras minusculas e numeros):
node tools\beta-access.mjs invite "%APELIDO%"
pause
