# Instalar JARVIS en tu PC

Guía para dejarlo funcionando en Windows. Unos 10 minutos.

---

## 1. Instalar Python

Descárgalo de <https://www.python.org/downloads/>

**Importante:** durante la instalación marca la casilla **"Add Python to PATH"**.
Si no la marcas, el lanzador no encontrará Python.

Para comprobar que quedó bien, abre una consola (tecla Windows → escribe `cmd`) y escribe:

```
python --version
```

Debe responder algo como `Python 3.12.x`.

---

## 2. Arrancar JARVIS

Descomprime el proyecto donde quieras (por ejemplo `C:\JARVIS`) y haz **doble clic en
`windows\JARVIS.bat`**.

La primera vez tardará un poco: crea `config.json` e instala las dependencias.
Cuando termine se abrirá solo el navegador con el centro de mando.

Si prefieres la consola en vez de la interfaz web:

```
python main.py
```

---

## 3. Que arranque solo con Windows

Doble clic en **`windows\instalar_inicio_automatico.bat`**.

0.7.6 usa la ruta absoluta de `pythonw.exe`, por lo que el arranque no depende del
PATH de una sesión nueva. Con `windows.auto_start=true` el lanzador repara el
acceso directo de forma idempotente. El servidor arranca inmediatamente y la
interfaz se abre después del retraso configurado. No hace falta ser administrador
y es reversible: para quitarlo, ejecuta `quitar_inicio_automatico.bat`.

Puedes ajustar el comportamiento sin tocar scripts:

```json
"windows": {
  "auto_start": true,
  "open_ui_on_login": true,
  "ui_delay_seconds": 8
}
```

---

## 4. Configurar qué hace JARVIS

Todo se controla desde **`config.json`**, que puedes abrir con el Bloc de notas.
No hace falta tocar código.

```json
"modules": {
  "voice": false,          ← ponlo en true para activar la voz
  "virtualization": true,
  "cyber_range": true
}
```

Si te equivocas escribiendo el JSON, JARVIS te avisará con un error claro en vez de
arrancar a medias. Y si borras una línea, se usa el valor por defecto.

### Activar la voz

La voz necesita tres librerías extra y un micrófono:

```
pip install SpeechRecognition pyttsx3 PyAudio
```

Luego pon `"voice": true` en `config.json`. Si algo falla (no hay micro, falta una
librería), JARVIS lo avisa y arranca igualmente sin voz.

### Activar la IA de verdad

Sin esto, el chat solo reconoce patrones; no conversa.

**Opción recomendada — local y gratis:**

1. Instala Ollama desde <https://ollama.com>
2. En una consola: `ollama pull llama3.2`
3. Ya está. JARVIS lo detecta solo y nada sale de tu equipo.

Ejecuta `windows\probar_ollama.bat` para comprobar el modelo y medir cuánto
tardan el precalentamiento y una respuesta real antes de abrir todo JARVIS.

Si tu portátil va justo de memoria, prueba con un modelo más pequeño
(`ollama pull llama3.2:1b`) y ponlo en `config.json` → `ai.ollama_model`.

**Opción nube (opt-in):** además de definir `ANTHROPIC_API_KEY`, debes poner
`"cloud_enabled": true` en `config.json`. Con `false`, el backend cloud queda
inutilizado aunque exista una clave en el entorno.

---

## 5. Entrar desde el móvil

**Antes de nada, entiende el riesgo:** JARVIS puede apagar tu equipo, ejecutar
comandos y parar máquinas virtuales. Exponerlo a una red es serio.

1. Instala Tailscale en el PC y en el móvil (o usa tu VPN).
2. En `config.json`, cambia el host por tu IP de Tailscale:

```json
"server": { "host": "100.92.116.50", "port": 8765, "auth_enabled": true }
```

3. Obtén tu token: doble clic en `windows\mostrar_token.bat`
4. En el móvil abre: `http://100.92.116.50:8765/?token=EL_TOKEN`

**No pongas nunca `"auth_enabled": false` con un host que no sea `127.0.0.1`.**
JARVIS se negará a arrancar si lo intentas: sería regalar el control de tu PC a
cualquiera que llegue a ese puerto.

---

## 6. Qué esperar la primera vez

Hay partes escritas contra hardware real que **nunca se han podido ejecutar durante
el desarrollo** (no había micrófono, ni red local, ni Windows, ni VirtualBox). Es
normal que den problemas al principio:

| Módulo | Qué necesita | Si falla |
|---|---|---|
| `voice` | micrófono + 3 librerías | Revisa `sr.Microphone.list_microphone_names()` |
| `network_monitor` | Scapy (se instala) + Npcap/permisos para ARP | Instala Npcap y prueba como administrador si el ARP falla |
| `virtualization` | VirtualBox / Docker instalados | Comprueba que `VBoxManage` está en el PATH |
| `soc` | Visor de eventos de Windows | Necesita PowerShell disponible; `soc.ingest` informa del número procesado |

Lo demás (monitorización, SOC, copias, automatización, laboratorio, academia) está
probado y funciona.

---

## 7. Comprobar Windows con elevación limitada

Si BitLocker, TPM, Secure Boot o el registro Security aparecen como inaccesibles,
ejecuta `windows\diagnostico_administrador.bat`. Windows mostrará el aviso UAC.

Ese lanzador **no eleva todo JARVIS**: no inicia la API, el Agentic Brain, el
navegador ni las automatizaciones. Solo permite estas lecturas cerradas:

```text
windows_admin.encryption_status
windows_eventlog.security_read
```

## 8. Comprobar que todo está sano

```
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

Deben terminar con **235 passed**.

---

## Problemas frecuentes

**"No se encuentra Python"** → no marcaste "Add Python to PATH". Reinstala Python
marcando la casilla.

**El puerto 8765 está ocupado** → cambia `server.port` en `config.json`.

**Se abre el navegador pero pone "sin núcleo"** → el servidor no arrancó. Ejecuta
`python main.py --serve` desde la consola para ver el error.

**Olvidé el token** → `windows\mostrar_token.bat`. Si quieres uno nuevo, borra
`data\api_token` y reinicia.
