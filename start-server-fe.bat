@echo off
setlocal
cd /d "%~dp0"

set "NODE_V24=C:\Users\User\AppData\Local\nvm\v24.24.0"
if exist "%NODE_V24%\node.exe" (
    set "PATH=%NODE_V24%;%PATH%"
)

:: Ubah PORT sesuai kebutuhan on-prem (default 4200, bisa ganti ke 80 atau 8080)
if "%PORT%"=="" set "PORT=4200"

node "%~dp0server.js"
if errorlevel 1 (
    echo.
    echo [ERROR] Server gagal dijalankan. Pastikan sudah build (build-prod.bat) dan Node tersedia.
    pause
)
