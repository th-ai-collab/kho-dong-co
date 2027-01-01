@echo off
title Kho dong co
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Chua cai Node.js. Tai ban LTS tai https://nodejs.org roi mo lai file nay.
  pause
  exit /b 1
)
if not exist .env (
  echo Chua co file .env. Chep file .env.mau thanh .env roi dien theo huong dan trong do.
  pause
  exit /b 1
)
if not exist node_modules\mongodb call npm install
start "" cmd /c "timeout /t 3 >nul & start http://localhost:4000"
node --disable-warning=ExperimentalWarning server/index.ts --lan
pause
