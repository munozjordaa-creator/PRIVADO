@echo off
REM ============================================================
REM  JARVIS - lanzador para Windows
REM  Doble clic aqui para abrir el centro de mando.
REM ============================================================
cd /d "%~dp0.."

where python >nul 2>&1
if errorlevel 1 (
    echo.
    echo  [ERROR] No se encuentra Python.
    echo  Instalalo desde https://www.python.org/downloads/
    echo  IMPORTANTE: marca "Add Python to PATH" durante la instalacion.
    echo.
    pause
    exit /b 1
)

if not exist "config.json" (
    echo  Primera ejecucion: creando config.json...
    python main.py --init-config
)

REM Siempre, sin comprobar. Antes solo miraba si psutil existia, asi que al
REM actualizar desde una version antigua se saltaba la instalacion y faltaban
REM las dependencias nuevas (cryptography). pip no reinstala lo que ya esta.
echo  Comprobando dependencias...
python -m pip install --quiet --disable-pip-version-check -r requirements.txt
if errorlevel 1 (
    echo.
    echo  [AVISO] No se pudieron instalar todas las dependencias.
    echo  JARVIS intentara arrancar igualmente.
    echo.
)

REM Repara/actualiza el acceso directo de Inicio si la configuracion lo pide.
set "JARVIS_AUTOSTART=0"
for /f "usebackq delims=" %%I in (`python -c "from core.config import Config; print(1 if Config.load().get('windows','auto_start',default=True) else 0)"`) do set "JARVIS_AUTOSTART=%%I"
if "%JARVIS_AUTOSTART%"=="1" call "%~dp0instalar_inicio_automatico.bat" /silent

echo.
echo  Iniciando JARVIS...
echo.
python main.py --serve
pause
