@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "js\config.js" copy /y "js\config.example.js" "js\config.js" >nul
where python >nul 2>nul
if errorlevel 1 (
  echo [오류] Python이 설치되어 있지 않습니다. README.md의 "준비물"을 보세요.
  pause
  exit /b
)
set CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe
if not exist "%CHROME%" set CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe
if not exist "%CHROME%" set CHROME=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe
set PROFILE=%LOCALAPPDATA%\PhotoBoothBrowser
start "photobooth-server" /min python -m http.server 8765 --bind 127.0.0.1
timeout /t 2 /nobreak >nul
echo 시험 모드: 일반 창으로 열고, 인쇄할 때 인쇄 설정 창이 나옵니다.
start "" "%CHROME%" --user-data-dir="%PROFILE%" --no-first-run http://localhost:8765/
