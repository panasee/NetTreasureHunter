@echo off
setlocal
cd /d "%~dp0"
rem Explorer has only condabin on PATH on this PC, unlike the activated shell.
set "ITH_PY=python"
if exist "%ProgramData%\miniconda3\python.exe" set "ITH_PY=%ProgramData%\miniconda3\python.exe"
"%ITH_PY%" -B -X utf8 build.py --serve --open
if errorlevel 1 pause
