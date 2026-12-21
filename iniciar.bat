@echo off
title Escritorio Claude
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Falta o Node.js. Instala a versao LTS em https://nodejs.org e volta a abrir este ficheiro.
  echo.
  pause
  exit /b 1
)
start "" http://localhost:4321
node server.js
pause
