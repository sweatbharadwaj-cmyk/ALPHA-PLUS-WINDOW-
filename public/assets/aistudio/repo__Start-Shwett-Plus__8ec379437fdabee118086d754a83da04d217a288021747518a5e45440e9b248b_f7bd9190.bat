@echo off
title Shwett Plus
cd /d "%~dp0"


echo Starting Shwett Plus...
if exist "dist\win-unpacked\Shwett Plus.exe" (
    start "" "dist\win-unpacked\Shwett Plus.exe"
) else (
    npm start
)
