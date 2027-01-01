@echo off
title doda-vanta Launcher
cd /d "%~dp0"
set ELECTRON_RUN_AS_NODE=

if not exist "node_modules\electron\dist\electron.exe" (
    echo [doda-vanta] Dependencies not installed. Running npm install...
    call npm install
    if errorlevel 1 (
        echo [doda-vanta] npm install failed.
        pause
        exit /b 1
    )
)

if not exist "dist-electron\main\index.js" (
    echo [doda-vanta] First launch build...
    call npm run build
    if errorlevel 1 (
        echo [doda-vanta] Build failed.
        pause
        exit /b 1
    )
)

if not exist "dist\index.html" (
    echo [doda-vanta] Building renderer...
    call npm run build:renderer
    if errorlevel 1 (
        echo [doda-vanta] Renderer build failed.
        pause
        exit /b 1
    )
)

start "" "node_modules\electron\dist\electron.exe" .
exit /b 0
