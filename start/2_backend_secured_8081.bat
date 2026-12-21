@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title [2] Backend SECURED (127.0.0.1:8081)

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"
set "BACKEND_DIR=%ROOT_DIR%\backend"
set "JAR_FILE=%BACKEND_DIR%\target\banhcanh-0.0.1-SNAPSHOT.jar"

call :FIND_JAVA
if not defined JAVA_EXE (
  echo [LOI] Khong tim thay Java (JDK 17 hoac 21).
  echo Hay cai JDK 17/21 va them vao PATH hoac dat bien JAVA_HOME.
  pause
  exit /b 1
)

if not exist "%JAR_FILE%" (
  echo [THONG BAO] Chua co file JAR, dang tu dong build backend ...
  call "%BACKEND_DIR%\mvnw.cmd" -f "%BACKEND_DIR%\pom.xml" -Pcsrf-lab package -DskipTests
  if errorlevel 1 (
    echo [LOI] Build backend that bai. Kiem tra ket noi mang hoac phien ban JDK.
    pause
    exit /b 1
  )
)

cd /d "%BACKEND_DIR%"
echo Java: %JAVA_EXE%
echo Dang khoi dong Backend SECURED tai http://127.0.0.1:8081 ...
"%JAVA_EXE%" -jar "%JAR_FILE%" ^
  --spring.profiles.active=csrf-lab ^
  --server.address=127.0.0.1 ^
  --server.port=8081 ^
  --csrf.lab.mode=secured ^
  --csrf.lab.cookie-same-site=Strict ^
  --csrf.lab.allowed-origins=http://127.0.0.1:3001,http://127.0.0.1:4000 ^
  "--spring.datasource.url=jdbc:h2:file:./.local/csrf-lab-secured;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE"

echo.
echo [DUNG] Backend 8081 da dung.
pause
exit /b 0

:FIND_JAVA
set "JAVA_EXE="
if defined JAVA_HOME if exist "%JAVA_HOME%\bin\java.exe" (
  set "JAVA_EXE=%JAVA_HOME%\bin\java.exe"
  goto :EOF
)
for /f "delims=" %%J in ('where java 2^>nul') do (
  set "JAVA_EXE=%%J"
  goto :EOF
)
for %%P in (
  "D:\Gradle\jdks\eclipse_adoptium-21-amd64-windows.2\bin\java.exe"
  "D:\Program Files\Android\Android Studio\jbr\bin\java.exe"
  "C:\Program Files\Android\Android Studio\jbr\bin\java.exe"
) do (
  if exist %%~P (
    set "JAVA_EXE=%%~P"
    goto :EOF
  )
)
for /d %%D in ("C:\Program Files\Eclipse Adoptium\jdk-21*" "C:\Program Files\Eclipse Adoptium\jdk-17*" "C:\Program Files\Java\jdk-21*" "C:\Program Files\Java\jdk-17*") do (
  if exist "%%~D\bin\java.exe" (
    set "JAVA_EXE=%%~D\bin\java.exe"
    goto :EOF
  )
)
goto :EOF
