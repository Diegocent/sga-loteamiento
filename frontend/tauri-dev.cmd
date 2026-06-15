@echo off
set "PATH=C:\Program Files\nodejs;%USERPROFILE%\.cargo\bin;%LOCALAPPDATA%\Programs\Python\Python312;%LOCALAPPDATA%\Programs\Python\Python312\Scripts;%PATH%"
set PY_PYTHON=3.12
cd /d "%~dp0"
echo Node: && node --version && echo npm: && npm.cmd --version && echo Python: && python --version
npm.cmd run tauri:dev
