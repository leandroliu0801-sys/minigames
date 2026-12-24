@echo off
setlocal
title BoardGame Hub
cd /d "%~dp0"

where node >nul 2>nul
if not errorlevel 1 goto :run

rem Node not on system PATH: probe common install locations (incl. WorkBuddy bundled Node)
set "NODE_DIR="
if exist "%USERPROFILE%\.workbuddy-ai\binaries\node\versions" for /f "delims=" %%D in ('dir /b /ad /o-d "%USERPROFILE%\.workbuddy-ai\binaries\node\versions" 2^>nul') do if not defined NODE_DIR if exist "%USERPROFILE%\.workbuddy-ai\binaries\node\versions\%%D\node.exe" set "NODE_DIR=%USERPROFILE%\.workbuddy-ai\binaries\node\versions\%%D"
if not defined NODE_DIR if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_DIR=%ProgramFiles%\nodejs"
if not defined NODE_DIR if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE_DIR=%ProgramFiles(x86)%\nodejs"
if not defined NODE_DIR if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE_DIR=%LOCALAPPDATA%\Programs\nodejs"
if not defined NODE_DIR if exist "%APPDATA%\nvm\current\node.exe" set "NODE_DIR=%APPDATA%\nvm\current"
if not defined NODE_DIR if exist "%USERPROFILE%\.volta\bin\node.exe" set "NODE_DIR=%USERPROFILE%\.volta\bin"
if not defined NODE_DIR if exist "%NVM_SYMLINK%\node.exe" set "NODE_DIR=%NVM_SYMLINK%"
if not defined NODE_DIR goto :missing

set "PATH=%NODE_DIR%;%PATH%"
echo [info] Node.js found at "%NODE_DIR%"

:run
node tools\start-public.mjs %*
if errorlevel 1 pause
exit /b 0

:missing
echo [ERROR] Node.js not found. Please install Node.js 20+ first.
echo         https://nodejs.org/
pause
exit /b 1
