@echo off
setlocal
cd /d "%~dp0"
call "%~dp0build-env.bat" production %~1
