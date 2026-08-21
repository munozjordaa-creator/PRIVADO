@echo off
REM JARVIS 0.7.6 - comprueba el modelo local sin iniciar todo el sistema.
setlocal EnableExtensions
chcp 65001 >nul
set "PYTHONUTF8=1"
pushd "%~dp0.." >nul
python main.py --diagnose-ollama
set "RESULT=%ERRORLEVEL%"
popd >nul
echo.
pause
exit /b %RESULT%
