@echo off
chcp 65001 >nul
setlocal
title [4] Frontend SECURED (127.0.0.1:3001)

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"
set "FRONTEND_DIR=%ROOT_DIR%\frontend"

where npm >nul 2>nul
if errorlevel 1 (
  echo [LOI] Khong tim thay Node.js / npm trong PATH.
  pause
  exit /b 1
)

cd /d "%FRONTEND_DIR%"
if not exist "node_modules" (
  echo [THONG BAO] Chua co node_modules, dang chay npm install ...
  call npm install
  if errorlevel 1 (
    echo [LOI] npm install that bai.
    pause
    exit /b 1
  )
)

set "CSRF_LAB_MODE=secured"
set "PORT=3001"
set "NODE_ENV=development"
set "CSRF_LAB_BACKEND_URL=http://127.0.0.1:8081"

echo Dang khoi dong Frontend SECURED ...
echo Mo trinh duyet (cua so An danh) tai: http://127.0.0.1:3001
echo (Khong mo dia chi http://0.0.0.0:3001 tren Windows)
echo.
call npm run dev

echo.
echo [DUNG] Frontend 3001 da dung.
pause
