@echo off
rem DOM MONITOR launcher (read-only). Copied to the Desktop by the developer; closing this window stops nothing else.
title DOM MONITOR (console, fallback)
chcp 65001 >nul
mode con: cols=150 lines=52
cd /d "C:\Users\alice\nexus-manager"
node tools\dom-monitor.mjs
echo.
echo DOM MONITOR encerrado. Pressione uma tecla para fechar.
pause >nul
