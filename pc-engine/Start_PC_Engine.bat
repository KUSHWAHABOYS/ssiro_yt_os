@echo off
title SSIRO PC Engine (keep open)
cd /d "%~dp0"
where py >nul 2>nul && (py -3 engine_launcher.py update & py -3 server.py & goto :end)
where python >nul 2>nul && (python engine_launcher.py update & python server.py & goto :end)
echo Python not found. Install Python 3 from python.org (tick "Add to PATH"), then run this again.
:end
pause
