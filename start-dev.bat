@echo off
setlocal
cd /d "%~dp0"

set "NODE_V24=C:\Users\User\AppData\Local\nvm\v24.24.0"
if exist "%NODE_V24%\node.exe" (
    set "PATH=%NODE_V24%;%PATH%"
)

echo ==================================================
echo   APOTIK FE V2 - START DEV SERVER (localhost:4200)
echo ==================================================
echo Node version:
node -v
echo.
call npm start
pause
