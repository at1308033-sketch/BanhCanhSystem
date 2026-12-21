@echo off
chcp 65001 >nul
title Dung toan bo CSRF Lab

echo Dang tim va dung cac tien trinh giu cong 3000, 3001, 4000, 8080, 8081 ...
powershell -NoProfile -Command "$ports = 3000,3001,4000,8080,8081; $pids = Get-NetTCPConnection -LocalPort $ports -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; if (-not $pids) { Write-Host 'Khong co tien trinh nao dang chay tren cac cong nay.' } else { foreach ($id in $pids) { Write-Host ('Dung PID ' + $id); Stop-Process -Id $id -Force -ErrorAction SilentlyContinue } }"

echo.
echo Hoan tat.
pause
