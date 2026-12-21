@echo off
chcp 65001 >nul
title Khoi dong toan bo CSRF Lab (5 kenh)

set "SCRIPT_DIR=%~dp0"

echo Dang mo 5 cua so CSRF Lab ...
start "[1] Backend VULN 8080" "%SCRIPT_DIR%1_backend_vuln_8080.bat"
timeout /t 1 /nobreak >nul
start "[2] Backend SECURED 8081" "%SCRIPT_DIR%2_backend_secured_8081.bat"
timeout /t 1 /nobreak >nul
start "[3] Frontend VULN 3000" "%SCRIPT_DIR%3_frontend_vuln_3000.bat"
timeout /t 1 /nobreak >nul
start "[4] Frontend SECURED 3001" "%SCRIPT_DIR%4_frontend_secured_3001.bat"
timeout /t 1 /nobreak >nul
start "[5] Origin Verifier 4000" "%SCRIPT_DIR%5_origin_verifier_4000.bat"

echo.
echo Da mo xong 5 cua so:
echo   - VULNERABLE (cua so Thuong)  : http://127.0.0.1:3000
echo   - SECURED    (cua so An danh) : http://127.0.0.1:3001
echo   - Trang gui form gia (:4000)  : http://127.0.0.1:4000/local-origin-verifier.html
echo.
echo Cho Backend 8080/8081 bao "Started" (~6 giay) roi bat dau demo.
echo Khi muon tat het, chay stop_all.bat.
pause
