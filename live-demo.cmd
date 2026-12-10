@echo off
rem NEXUS Live Demo: builds, installs the local runner once, opens a visible browser and plays the game.
rem Local only (127.0.0.1), isolated test save, never touches production. Close the window or press Ctrl+C to stop.
cd /d "%~dp0"
node build.mjs || goto :fail
if not exist "live-demo\node_modules\playwright-core" (
  echo Instalando playwright-core ^(uma vez, sem baixar navegadores^)...
  call npm install --prefix live-demo --no-audit --no-fund || goto :fail
)
node live-demo\run.mjs --autostart %*
goto :eof
:fail
echo Falha ao preparar a demonstracao.
pause
