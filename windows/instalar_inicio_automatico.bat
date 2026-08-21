@echo off
REM ============================================================
REM  JARVIS 0.7.6 - inicio automatico con interfaz configurable
REM  Crea un acceso directo que apunta al pythonw.exe ABSOLUTO.
REM  No depende del PATH de la sesion de inicio de Windows.
REM  Uso: instalar_inicio_automatico.bat [/silent]
REM ============================================================
setlocal EnableExtensions
set "SILENT=0"
if /I "%~1"=="/silent" set "SILENT=1"

pushd "%~dp0.." >nul
set "JARVIS_ROOT=%CD%"
set "JARVIS_MAIN=%CD%\main.py"

where python >nul 2>&1
if errorlevel 1 (
    if "%SILENT%"=="0" echo [ERROR] No se encuentra Python en PATH.
    popd >nul
    exit /b 1
)

for /f "usebackq delims=" %%I in (`python -c "import pathlib,sys; p=pathlib.Path(sys.executable); w=p.with_name('pythonw.exe'); print(w if w.exists() else p)"`) do set "PYTHONW=%%I"
if not defined PYTHONW (
    if "%SILENT%"=="0" echo [ERROR] No se pudo localizar pythonw.exe.
    popd >nul
    exit /b 1
)

set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "DESTINO=%STARTUP%\JARVIS.lnk"
set "ANTIGUO=%STARTUP%\JARVIS Angel.lnk"

REM Elimina el enlace de versiones antiguas que podia apuntar a otra ruta.
if exist "%ANTIGUO%" del /q "%ANTIGUO%" >nul 2>&1

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$s=(New-Object -COM WScript.Shell).CreateShortcut($env:DESTINO);" ^
  "$s.TargetPath=$env:PYTHONW;" ^
  "$s.Arguments='\"'+$env:JARVIS_MAIN+'\" --startup';" ^
  "$s.WorkingDirectory=$env:JARVIS_ROOT;" ^
  "$s.Description='JARVIS Personal Intelligence 0.7.6';" ^
  "$s.WindowStyle=7;" ^
  "$s.Save()"

if errorlevel 1 goto :error
if not exist "%DESTINO%" goto :error

REM Mantiene config.json coherente si el usuario ejecuta este instalador a mano.
python -c "import json,pathlib; p=pathlib.Path('config.json'); d=json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}; d.setdefault('windows',{})['auto_start']=True; p.write_text(json.dumps(d,indent=2,ensure_ascii=False),encoding='utf-8')" >nul 2>&1

if "%SILENT%"=="0" (
    echo.
    echo  [OK] JARVIS y su interfaz arrancaran al iniciar Windows.
    echo  Python: %PYTHONW%
    echo  Inicio: %DESTINO%
    echo.
    pause
)
popd >nul
exit /b 0

:error
if "%SILENT%"=="0" (
    echo.
    echo  [ERROR] No se pudo crear el inicio automatico.
    echo.
    pause
)
popd >nul
exit /b 1
