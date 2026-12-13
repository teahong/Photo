@echo off
cd /d "%~dp0"
if not exist "js\config.js" copy /y "js\config.example.js" "js\config.js" >nul
python gas\connect.py
if errorlevel 1 pause
