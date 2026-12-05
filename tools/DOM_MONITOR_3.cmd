@echo off
title DOM MONITOR 3.0 (servidor local - pode minimizar)
chcp 65001 >nul
cd /d "C:\Users\alice\nexus-manager"
rem Painel grafico somente leitura em http://127.0.0.1:47620/ (janela dedicada do Edge). Fechar nao interrompe o trabalho.
rem Fallback no console: DOM_MONITOR_CONSOLE.cmd
node tools\dom-panel.mjs
