@echo off
cd /d "%~dp0"
set PY=py -3
where py >nul 2>nul || set PY=python
%PY% -c "import MetaTrader5" 2>nul || %PY% -m pip install MetaTrader5
%PY% server.py %*
pause
