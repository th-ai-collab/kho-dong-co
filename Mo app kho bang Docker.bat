@echo off
title Kho dong co
cd /d "%~dp0"
if not exist .env (
  echo Chua co file .env. Chep file .env.mau thanh .env roi dien theo huong dan trong do.
  pause
  exit /b 1
)
docker info >nul 2>nul
if errorlevel 1 (
  echo Docker chua chay. Mo Docker Desktop, cho bao "Engine running" roi mo lai file nay.
  pause
  exit /b 1
)
docker compose up -d --build --wait
if errorlevel 1 (
  docker compose logs --tail 5 kho
  echo Chua mo duoc app. Xem dong bao loi o tren. Neu app kho kieu cu dang chay thi dong cua so den cua no roi thu lai.
  pause
  exit /b 1
)
start "" http://localhost:4000
