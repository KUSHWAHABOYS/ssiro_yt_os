@echo off
cd /d "%~dp0"
set "S=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\SSIRO_PC_Engine.bat"
(echo @echo off& echo cd /d "%~dp0"& echo start "SSIRO PC Engine" /min cmd /c "Start_PC_Engine.bat"& echo timeout /t 20 /nobreak ^>nul& echo start "" "https://kushwahaboys.github.io/ssiro_yt_os/") > "%S%"
echo Done. PC Engine and the SSIRO app now start by themselves when Windows starts.
echo Keep the app tab open: new videos then go into playlists 24x7.
pause
