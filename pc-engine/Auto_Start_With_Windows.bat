@echo off
cd /d "%~dp0"
set "S=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\SSIRO_PC_Engine.bat"
(echo @echo off& echo cd /d "%~dp0"& echo start "SSIRO PC Engine" /min cmd /c "Start_PC_Engine.bat") > "%S%"
echo Done. PC Engine will now start automatically when Windows starts.
pause
