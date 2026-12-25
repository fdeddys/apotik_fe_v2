@echo off
setlocal
cd /d "%~dp0"

set "NODE_V24=C:\Users\User\AppData\Local\nvm\v24.24.0"
if exist "%NODE_V24%\node.exe" set "PATH=%NODE_V24%;%PATH%"

set "TARGET_ENV=%~1"
set "NO_PAUSE=%~2"

if not "%TARGET_ENV%"=="" goto :RUN_BUILD

echo ==================================================
echo   APOTIK FE V2 - BUILD DAN ZIP PER ENVIRONMENT
echo ==================================================
echo   1. production  (LAN - environment.prod.ts)
echo   2. cloud       (Cloud - environment.cloud.ts)
echo   3. development (Local - environment.ts)
echo ==================================================
set /p "CHOICE=Pilih environment (1/2/3): "

if "%CHOICE%"=="1" set "TARGET_ENV=production"
if "%CHOICE%"=="2" set "TARGET_ENV=cloud"
if "%CHOICE%"=="3" set "TARGET_ENV=development"

if "%TARGET_ENV%"=="" (
    echo [ERROR] Pilihan tidak valid.
    goto :FAIL
)

:RUN_BUILD
echo.
echo ==================================================
echo   Build Environment : %TARGET_ENV%
echo ==================================================
for /f "delims=" %%v in ('node -v') do echo   Node Version      : %%v
echo ==================================================
echo.

call npx ng build --configuration %TARGET_ENV%
if errorlevel 1 (
    echo.
    echo [ERROR] Build "%TARGET_ENV%" gagal!
    goto :FAIL
)

echo.
echo Menyalin launcher server on-prem (server.js dan start-server-fe.bat)...
copy /Y "%~dp0server.js" "%~dp0dist\apotik_fe_v2\browser\server.js" >nul
copy /Y "%~dp0start-server-fe.bat" "%~dp0dist\apotik_fe_v2\browser\start-server-fe.bat" >nul

for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd_HHmm"') do set "STAMP=%%i"
set "ZIP_FILE=%~dp0dist\apotik_fe_v2_%TARGET_ENV%_%STAMP%.zip"

echo.
echo Membuat arsip ZIP (sudah termasuk start-server-fe.bat)...
powershell -NoProfile -Command "$ProgressPreference = 'SilentlyContinue'; Compress-Archive -Path '%~dp0dist\apotik_fe_v2\browser\*' -DestinationPath '%ZIP_FILE%' -Force"
if errorlevel 1 (
    echo [ERROR] Gagal membuat file ZIP!
    goto :FAIL
)

echo.
echo ==================================================
echo   [SUKSES] Build dan ZIP "%TARGET_ENV%" selesai!
echo ==================================================
echo   Folder : %~dp0dist\apotik_fe_v2\browser
echo   File   : %ZIP_FILE%
echo ==================================================
echo.
if /i not "%NO_PAUSE%"=="--nopause" pause
exit /b 0

:FAIL
if /i not "%NO_PAUSE%"=="--nopause" pause
exit /b 1
