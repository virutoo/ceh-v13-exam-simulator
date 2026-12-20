@echo off
setlocal
cd /d "%~dp0"
set "PYTHON=py -3"
%PYTHON% -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 set "PYTHON=python"
%PYTHON% -c "import sys; sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 (
 echo Install Python 3.10 or newer and enable it on PATH.
 pause
 exit /b 1
)
%PYTHON% -B serve.py %*
if errorlevel 1 (
 pause
 exit /b 1
)
