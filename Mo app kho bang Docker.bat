@echo off
title Kho dong co
cd /d "%~dp0"
docker info >nul 2>nul
if errorlevel 1 (
  echo Docker chua chay. Mo Docker Desktop, cho bao "Engine running" roi mo lai file nay.
  pause
  exit /b 1
)
docker compose up -d --build --wait
if errorlevel 1 (
  echo Chua mo duoc app. Neu app kho kieu cu dang chay thi dong cua so den cua no roi thu lai.
  pause
  exit /b 1
)
start "" http://localhost:4000
