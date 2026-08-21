# JARVIS 0.7.6 Alpha — Windows Final Stabilization

Asistente personal modular para Windows con monitorización, control del PC,
hardware, Wi-Fi/red, seguridad de Windows, SOC, virtualización, automatización,
copias de seguridad, Cyber Range, Academia, API local autenticada, centro de
mando web y **Agentic Brain V1**.

Esta rama incorpora lo aprendido durante la validación completa en el MSI real:
Windows 11, Ryzen 7 4800H, NVMe, Wi-Fi, Defender, Event Log, Ollama y VirtualBox.
0.7.6 cierra la estabilización automatizable de Windows antes de ampliar JARVIS
con Internet, adjuntos, memoria conversacional y voz.

## Estado de esta Alpha

- 12 módulos principales registrados.
- 235 pruebas automatizadas.
- El agente puede elegir y encadenar herramientas de observación.
- **Nunca se autoautoriza para modificar el equipo.** Las acciones que cambian
  Windows se proponen y pasan por el flujo normal de confirmación.
- IA local con Ollama opcional; si no está disponible, el agente cae a reglas.
- Nube **desactivada por defecto**. Solo se habilita con `ai.cloud_enabled=true`
  y credenciales explícitas.

## Arranque en Windows

1. Instala Python (3.12 recomendado; 3.14 ha arrancado en el MSI, pero 3.12 sigue
   siendo la referencia conservadora).
2. Descomprime el proyecto, por ejemplo en `C:\JARVIS`.
3. Ejecuta `windows\JARVIS.bat`.

El lanzador crea `config.json`, comprueba dependencias, repara el inicio
automático si está habilitado y abre el centro de mando autenticado.

También puedes ejecutar:

```text
python main.py --serve
python main.py --show-token
python main.py --diagnose-ollama
python -m pytest -q
```

Para ejecutar las pruebas instala una vez las dependencias de desarrollo con
`python -m pip install -r requirements-dev.txt`.

## Módulos principales

| Módulo | Función |
|---|---|
| `system_monitor` | CPU, RAM, discos, procesos y uptime |
| `pc_control` | Bloqueo, apagado, reinicio y control del equipo con permisos |
| `hardware` | Inventario, NVMe/SSD, almacenamiento, batería y Wi-Fi |
| `windows_admin` | Defender, Firewall, BitLocker, TPM, Secure Boot y updates |
| `network_monitor` | Inventario, gateway y descubrimiento ARP |
| `soc` | Event Log, reglas de detección, alertas y FIM |
| `virtualization` | VirtualBox, Hyper-V y Docker |
| `ai_brain` | Ollama/nube, planificación, agente y memoria semántica |
| `automation` | Workflows y triggers |
| `backup` | Backups cifrados y recuperación |
| `cyber_range` | Laboratorio defensivo con telemetría sintética |
| `academy` | Entrenamiento y repaso espaciado |
| `voice` | Implementación existente pero desactivada por defecto en esta Alpha |

## Cerebro agéntico y seguridad

El flujo es:

```text
petición → plan → herramientas → correlación → respuesta
```

El modelo puede decidir qué investigar, pero la autoridad final no pertenece al
modelo. `READ_ONLY` e `INTERNAL_WRITE` pueden ejecutarse por el agente; cualquier
acción que toque el sistema del usuario se devuelve como propuesta para que el
usuario la autorice.

Además hay límites de pasos, timeout del planificador, timeout por herramienta y
presupuesto global. Si Ollama falla o tarda demasiado, JARVIS usa el planificador
por reglas.

## Cambios clave de 0.7.6

- El inicio de sesión usa `--startup`: el servidor arranca de inmediato y la UI
  se abre con un retraso configurable, sin scripts auxiliares ni `--no-browser`.
- `encryption_status` consulta BitLocker, TPM, Secure Boot y sus fallbacks en un
  único proceso PowerShell. Una lectura incompleta deja de parecer un resultado
  correcto.
- `windows\diagnostico_administrador.bat` eleva únicamente dos comprobaciones
  de solo lectura. El API, el agente, el navegador y las automatizaciones nunca
  se ejecutan elevados.
- El SOC usa errores observables de `Get-WinEvent`; ya no deduce "acceso
  denegado" solo porque el proceso no sea administrador.
- `windows\probar_ollama.bat` mide disponibilidad, precalentamiento y una
  generación local real sin arrancar todo JARVIS.
- El token intenta aplicar una ACL real de propietario en Windows, con fallback
  compatible para perfiles administrados que bloqueen cambios de DACL.
- `disk_health` mantiene el estado básico del disco aunque Windows no entregue
  los contadores de fiabilidad; intenta rutas alternativas para temperatura y
  desgaste.
- TPM/BitLocker usan serialización estable y fallbacks CIM/WMI. Un dato
  desconocido ya no se convierte en una falsa alerta.
- `soc.ingest` devuelve cuántos eventos ha procesado.
- El Wi-Fi reintenta y fusiona snapshots cuando `netsh` devuelve una lista
  sospechosamente corta.
- Ollama se precalienta al arrancar y mantiene el modelo residente.
- `cloud_enabled=false` es un corte real de la nube.
- Los tokens no se imprimen en consola ni en access logs.
- El chat no interpreta respuestas/user input como HTML (hardening XSS).
- Sin Google Fonts: la UI no hace esa conexión externa.
- Inicio automático reparado con ruta absoluta a `pythonw.exe`.
- Gateway de Windows soportado.

## Configuración relevante

```json
{
  "ai": {
    "ollama_enabled": true,
    "ollama_model": "llama3.2",
    "ollama_warmup": true,
    "ollama_warmup_timeout": 45,
    "ollama_request_timeout": 30,
    "ollama_keep_alive": "30m",
    "planner_timeout": 20,
    "cloud_enabled": false,
    "plan_in_cloud": false
  },
  "windows": {
    "auto_start": true,
    "open_ui_on_login": true,
    "ui_delay_seconds": 8
  }
}
```

## Limitaciones conocidas

0.7.6 todavía no pretende ser el producto final. La lectura elevada de
BitLocker/Event Log es una comprobación puntual: el futuro helper persistente
con privilegios tendrá que ser un servicio pequeño, autenticado y con allowlist;
nunca el proceso completo de JARVIS. También siguen pendientes para las
siguientes fases:

- aplicación Windows nativa (`JARVIS.exe` / WebView2 / tray);
- Internet y herramientas de datos actuales;
- adjuntos y análisis de imágenes/documentos;
- generación de DOCX/PDF/XLSX y otros artefactos;
- historial de conversaciones y memoria personal controlable;
- voz manos libres / wake word / STT / TTS integrada por defecto;
- hologramas generados desde imágenes/CAD;
- Agentic Brain V2 con observar → replanificar → observar;
- cliente móvil/tablet, Maps y domótica.

Consulta `CHANGELOG.md`, `INSTALAR.md` y `GUIA_PRUEBAS_MSI_0.7.6.md` para más detalle.
