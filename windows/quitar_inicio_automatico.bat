@echo off
setlocal
pushd "%~dp0.." >nul
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
for %%F in ("%STARTUP%\JARVIS.lnk" "%STARTUP%\JARVIS Angel.lnk") do (
    if exist "%%~F" del /q "%%~F" >nul 2>&1
)
python -c "import json,pathlib; p=pathlib.Path('config.json'); d=json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}; d.setdefault('windows',{})['auto_start']=False; p.write_text(json.dumps(d,indent=2,ensure_ascii=False),encoding='utf-8')" >nul 2>&1
echo.
echo  [OK] JARVIS ya no arrancara automaticamente.
echo  Puedes reactivarlo con instalar_inicio_automatico.bat
echo.
popd >nul
pause
