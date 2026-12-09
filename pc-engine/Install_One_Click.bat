@echo off
cd /d "%~dp0"
set "PYW="
for /f "delims=" %%i in ('where pythonw 2^>nul') do if not defined PYW set "PYW=%%i"
if not defined PYW for /f "delims=" %%i in ('py -3 -c "import sys,os;print(os.path.join(os.path.dirname(sys.executable),'pythonw.exe'))" 2^>nul') do set "PYW=%%i"
if not defined PYW (echo Python 3 not found. Install it from python.org ^(tick Add to PATH^) and run this again.& pause & exit /b)
reg add "HKCU\Software\Classes\ssiro-engine" /ve /d "URL:SSIRO Engine" /f >nul
reg add "HKCU\Software\Classes\ssiro-engine" /v "URL Protocol" /d "" /f >nul
reg add "HKCU\Software\Classes\ssiro-engine\shell\open\command" /ve /d "\"%PYW%\" \"%~dp0engine_launcher.py\" \"%%1\"" /f >nul
echo.
echo Done. Now press "Start PC Engine" in the app - it starts by itself.
echo (Chrome may ask once: tick "Always allow" and press Open.)
pause
