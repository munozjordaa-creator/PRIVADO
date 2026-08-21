@echo off
cd /d "%~dp0.."
echo.
echo  Token de acceso de JARVIS (para entrar desde el movil):
echo.
python main.py --show-token
echo.
echo  Uso: http://TU-IP-TAILSCALE:8765/?token=EL_TOKEN_DE_ARRIBA
echo.
pause
