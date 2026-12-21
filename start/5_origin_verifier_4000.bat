@echo off
chcp 65001 >nul
setlocal
title [5] Origin Verifier (127.0.0.1:4000)

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"
set "LAB_DIR=%ROOT_DIR%\security-lab\csrf"

if not exist "%LAB_DIR%" (
  echo [LOI] Khong tim thay thu muc: %LAB_DIR%
  pause
  exit /b 1
)

cd /d "%LAB_DIR%"
echo Dang mo trang Origin thu hai tai: http://127.0.0.1:4000/local-origin-verifier.html
where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server 4000 --bind 127.0.0.1 --directory "%LAB_DIR%"
) else (
  where npx >nul 2>nul
  if errorlevel 1 (
    echo [LOI] Can co Python hoac Node.js (npx) trong PATH.
    pause
    exit /b 1
  )
  echo Khong thay Python, chuyen sang npx serve ...
  call npx serve -l tcp://127.0.0.1:4000 "%LAB_DIR%"
)

echo.
echo [DUNG] Origin Verifier 4000 da dung.
pause
