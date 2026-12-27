@echo off
cd /d "%~dp0"
set "PY=py -3"
py -3 -V >nul 2>&1
if errorlevel 1 set "PY=python"
%PY% -V || goto fail
%PY% setup_local.py || goto fail
%PY% server.py
if errorlevel 1 goto fail
exit /b 0
:fail
echo Check Python 3.11+, network access and port 18863.
pause
exit /b 1
