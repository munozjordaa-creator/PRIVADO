@echo off
REM ============================================================
REM  JARVIS 0.7.6 - diagnostico administrativo de alcance minimo
REM  Eleva solo BitLocker/TPM/Secure Boot y lectura del Event Log.
REM  No inicia la API, el agente, el navegador ni automatizaciones.
REM ============================================================
setlocal EnableExtensions
chcp 65001 >nul
set "PYTHONUTF8=1"
pushd "%~dp0.." >nul
set "JARVIS_ROOT=%CD%"
set "JARVIS_MAIN=%CD%\main.py"

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] No se encuentra Python en PATH.
    popd >nul
    pause
    exit /b 1
)

for /f "usebackq delims=" %%I in (`where python`) do if not defined PYTHON_EXE set "PYTHON_EXE=%%I"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$p=Start-Process -FilePath $env:PYTHON_EXE -ArgumentList @($env:JARVIS_MAIN,'--diagnose-windows-admin') -WorkingDirectory $env:JARVIS_ROOT -Verb RunAs -Wait -PassThru; exit $p.ExitCode"
set "RESULT=%ERRORLEVEL%"
popd >nul
echo.
if "%RESULT%"=="0" (
    echo [OK] Diagnostico administrativo completado.
) else (
    echo [AVISO] El diagnostico no pudo completar todas las lecturas.
)
pause
exit /b %RESULT%
