# Changelog

## [0.7.6-alpha] — "Windows final stabilization" — 2026-08-21

Última ronda automatizable antes de validar de nuevo en el MSI y cerrar la rama
0.7.x.

### Corregido
- **La interfaz sí se abre al iniciar sesión.** El acceso directo usa el nuevo
  modo `--startup`; el servidor empieza a escuchar de inmediato y un temporizador
  abre la UI después de `windows.ui_delay_seconds` sin bloquear el backend.
- **`encryption_status` deja de devolver falsos resultados completos.**
  BitLocker, TPM, Secure Boot y sus proveedores alternativos se recogen en un
  único proceso PowerShell. Los datos ausentes se marcan como incompletos.
- **El SOC observa el error real.** `Get-WinEvent` usa `-ErrorAction Stop`; una
  cuenta del grupo Lectores del registro ya no se confunde con acceso denegado
  por el simple hecho de no estar elevada.
- **ACL nativa para el token.** Windows intenta usar `icacls` y el SID del
  propietario, con fallback para perfiles que bloquean WRITE_DAC; la prueba
  dejó de depender de bits POSIX que Windows no representa.
- **Release coherente.** Código, UI, lanzadores, README, instalación y cifra de
  pruebas indican la misma versión.

### Añadido
- `windows\\diagnostico_administrador.bat`: UAC puntual con allowlist cerrada
  para cifrado y Event Log. No arranca API, agente, navegador ni automatización.
- `windows\\probar_ollama.bat`: disponibilidad, precalentamiento y generación
  local cronometrados sin iniciar el sistema completo.
- `GUIA_PRUEBAS_MSI_0.7.6.md` y `requirements-dev.txt`.
- **235 pruebas automatizadas**: 220 heredadas y 15 de esta estabilización.

## [0.7.5-alpha] — "Windows real" — 2026-08-21

Cuatro causas raíz identificadas al analizar la ejecución de 0.7.4 en el MSI.

### Corregido
- **Un proceso PowerShell por herramienta, no once.** El informe de seguridad
  lanzaba 11 `powershell.exe` y el inventario 5. Cada arranque cuesta 1-3 s en
  Windows, así que el chequeo completo gastaba más de veinte arranques y
  agotaba el presupuesto: `security_posture`, `soc.summary` y
  `network_monitor.inventory` se caían por tiempo. Las consultas nunca fueron
  lo lento.
- **Los permisos se detectan y se explican.** `Get-StorageReliabilityCounter`
  y `Get-WinEvent -LogName Security` no fallan sin privilegios: devuelven
  vacío. Por eso un NVMe sano parecía no tener sensor y el SOC informaba de
  "0 eventos" como si el equipo estuviera tranquilo. Ahora JARVIS distingue
  "no hay nada" de "no me han dejado mirar".
- **El prompt del planificador se recorta un 65 %.** Se enviaba el catálogo
  completo de 83 acciones: 5.555 caracteres, unos 1.400 tokens. En un Ryzen
  4800H sin aceleración de GPU, llama3.2 no podía leer eso dentro de ningún
  plazo razonable, de modo que el modelo local nunca llegó a planificar ni una
  vez. Ahora solo viajan las herramientas relevantes.
- **Wi-Fi: se asume el límite de Windows.** Escanear dos veces y fusionar no
  servía porque Windows limita los escaneos a uno por minuto y devuelve la
  caché. JARVIS avisa de que la lectura puede estar incompleta en vez de
  fingir un resultado.

### Notas
- 220 pruebas en verde, incluidas las 15 de 0.7.4. Al agrupar las llamadas
  cambió el punto donde se sustituyen en dos de ellas; las comprobaciones se
  mantienen intactas.
Formato basado en [Keep a Changelog](https://keepachangelog.com/es/).

## [0.7.4-alpha] — "Windows Stabilization" — 2026-08-21

Primera versión construida directamente a partir de la prueba completa en el
MSI con Windows 11 real. La prioridad de esta ronda no es sumar funciones sino
eliminar los fallos que aparecieron fuera del sandbox.

### Windows / hardware
- **`hardware.disk_health` ya no es todo-o-nada.** El estado de `Get-PhysicalDisk`
  se conserva aunque `Get-StorageReliabilityCounter` falle. Se prueban dos vías
  para temperatura/desgaste y, si Windows no los expone, JARVIS lo dice sin
  convertir un disco sano en un error.
- **TPM y BitLocker endurecidos.** Se fuerzan tipos estables en PowerShell y hay
  fallback CIM/WMI. Un dato no disponible queda como *desconocido*, nunca se
  transforma automáticamente en "TPM ausente".
- BitLocker reconoce tanto enums de PowerShell como valores numéricos y usa
  `FullyDecrypted`/0 % como evidencia adicional de volumen sin protección.
- `network_monitor.gateway` ya funciona también en Windows (`Get-NetRoute` +
  fallback `route print -4`).
- `scapy` pasa a instalarse con las dependencias recomendadas; en Windows el
  ARP activo puede seguir necesitando Npcap/permisos adecuados.

### SOC / Wi-Fi
- `soc.ingest` informa de **eventos procesados, alertas nuevas y total de
  alertas**, también en la interfaz.
- El escaneo Wi-Fi repite una lectura cuando Windows devuelve un snapshot
  sospechosamente vacío y fusiona ambos resultados por SSID/BSSID. Esto aborda
  el 1 → 7 redes observado en el MSI.

### IA local
- Ollama se **precalienta al arrancar** con un presupuesto separado de 45 s y
  `keep_alive`, evitando cargar el modelo dentro del plazo corto del agente.
- Timeout normal de inferencia y timeout del planificador son configurables.
- `ai.cloud_enabled=false` es ahora un **corte real**: ni siquiera se habilita
  el backend cloud aunque exista `ANTHROPIC_API_KEY`. El valor por defecto pasa
  a `false` (opt-in explícito).

### Seguridad / privacidad
- Los tokens de query se **redactan del access log** y `main.py` ya no imprime
  la URL completa con token en consola.
- El chat dejó de insertar texto variable mediante `innerHTML`: usuario, LLM,
  Windows y futuras fuentes externas se renderizan con `textContent`; las
  vistas que aún usan plantillas escapan sus valores dinámicos.
- Eliminada la carga de Google Fonts: la interfaz no hace conexiones externas
  por tipografía y usa fuentes locales del sistema.

### Inicio con Windows
- El acceso directo de Inicio apunta al **`pythonw.exe` absoluto**, no depende
  del PATH de una sesión nueva y elimina el viejo `JARVIS Angel.lnk` si existe.
- `windows.auto_start` permite activar/desactivar el comportamiento. El lanzador
  repara el acceso directo de forma idempotente cuando está activado.

### Pruebas
- **208 pruebas automatizadas en verde** después de esta ronda.
- 15 pruebas nuevas reproducen específicamente los fallos/hardening de 0.7.4.

## [0.7.3-alpha] — 2026-08-21

### Seguridad
- **La página ya no reparte el token a cualquier proceso local.** El fichero
  del token tiene permisos de solo-propietario para que ningún otro usuario
  del equipo pueda leerlo… y sin embargo un simple
  `GET http://127.0.0.1:8765/` devolvía ese mismo token dentro del HTML. El
  permiso del fichero no servía de nada. Ahora la página exige autenticación
  como cualquier otra ruta; el lanzador abre el navegador con `?token=...` y
  la interfaz lo borra de la barra de direcciones nada más cargar.
- Quien abra la dirección sin token recibe una página que explica qué hacer,
  en vez de un 401 seco.

### Corregido (documentación engañosa)
- El comentario de `tar.extractall` decía "rechaza enlaces simbólicos".
  `filter="data"` rechaza los que apuntan **fuera** del directorio de
  restauración, no todos. La garantía es "nada escapa del destino".
- El comentario de `discover_devices` decía "el escaneo es pasivo". No lo es:
  emite ARP en difusión a todo el rango. Anotado como candidato a un futuro
  nivel `ACTIVE_PROBE`, que no añado hoy por una sola acción.

## [0.7.2-alpha] — 2026-08-21

### Corregido
- **El planificador ya entra en el presupuesto de tiempo.** El plazo global
  solo se aplicaba a las herramientas: `planner.plan()` podía bloquear sin
  límite y un modelo atascado retenía la ejecución hasta dos minutos. Ahora
  tiene su propio plazo (15 s) y al agotarse cae al planificador por reglas.
- Timeout HTTP de Ollama reducido de 120 s a 45 s.
- **La ocultación de secretos en la auditoría es recursiva.** Antes solo
  miraba las claves del primer nivel, así que `{"config": {"api_key": ...}}`
  se escribía en claro.
- `tar.extractall` usa `filter="data"`: rechaza rutas absolutas, `..` y
  enlaces simbólicos dentro del archivo, de modo que una copia manipulada no
  puede escribir fuera del directorio de restauración.

## [0.7.1-alpha] — "Cerebro endurecido" — 2026-08-21

Correcciones a partir de una revisión externa del código. Los siete puntos
señalados eran correctos y están verificados en el código antes de tocarlos.

### Seguridad
- **Autorrecursión del agente cerrada.** `ai_brain.agent` y `ai_brain.plan`
  aparecían en el catálogo que recibe el propio agente, así que un plan podía
  empezar por "ejecuta el agente". Excluidas en Python, no confiando en el
  prompt.
- **Las confirmaciones caducan a los 60 s.** Una aprobación sin responder
  seguía siendo válida indefinidamente: abrir la pestaña, marcharse, y días
  después ese token aún autorizaba una acción crítica.
- **La auditoría oculta todos los secretos**, no solo `password`. Antes
  `encryption_key`, `token`, `api_key` o `authorization` se escribían en
  claro en un fichero que es justo el que uno comparte al pedir ayuda.
- **Nuevo nivel de permiso `INTERNAL_WRITE`** para lo que modifica el estado
  de JARVIS pero no la máquina. `remember_document` y `discover_devices`
  estaban etiquetadas como solo lectura y no lo eran. El agente sigue
  pudiendo ejecutarlas, pero la etiqueta ya no miente.

### Corregido
- **Timeout real por herramienta.** El límite global solo se comprobaba
  *entre* pasos, así que una sola llamada bloqueada lo ignoraba por completo.
  Verificado: una herramienta que tarda 30 s se abandona en 0,5 s.
- **La planificación usa el modelo local de forma explícita.** El prompt del
  planificador contiene el catálogo completo de lo que JARVIS puede hacer en
  tu equipo, que es una descripción bastante detallada de tu instalación.
  Ahora es una decisión documentada y configurable (`ai.plan_in_cloud`).
- **El instalador de Windows siempre ejecuta `pip install`.** Antes se lo
  saltaba si encontraba `psutil`, de modo que al actualizar desde una versión
  antigua faltaba `cryptography`.

### Pendiente reconocido
- El agente planifica una vez y ejecuta; todavía no replanifica según lo que
  encuentra. Eso sería el bucle adaptativo, y es el siguiente paso grande.

## [0.7.0-alpha] — "Cerebro agéntico" — 2026-08-21

### Añadido
- **Cerebro agéntico**: JARVIS elige, encadena y correlaciona herramientas por
  su cuenta. «Hazme un chequeo completo» ejecuta hasta nueve comprobaciones y
  responde en lenguaje natural en vez de volcar datos.
- Planificador doble: con modelo (Ollama/nube) y por reglas. El de reglas
  funciona sin IA instalada, así que el agente nunca deja de servir.
- Registro de herramientas generado desde el orquestador: un módulo nuevo
  queda disponible para el cerebro sin tocar código.
- El chat de la interfaz usa el agente, con botones para autorizar las
  acciones propuestas.

### Seguridad
- **El agente solo ejecuta acciones de solo lectura.** Todo lo que modifique
  el sistema lo propone y pasa por la confirmación humana de siempre. Se
  aplica también a LOW_RISK.
- Las herramientas inventadas por el modelo se descartan: no puede invocar
  algo que no exista.
- Los parámetros con guion bajo se eliminan del plan, para que un modelo no
  pueda colar `_pre_approved` y saltarse la confirmación.
- Límites de pasos y de tiempo: un plan malo cuesta segundos, no cuelga.

## [0.6.0-alpha] — "Windows Hardware" — 2026-08-21

### Seguridad
- **Corregida una escalada de privilegios en la API.** Al confirmar una acción,
  el servidor sustituía `confirmation_callback` por una función que aprobaba
  todo y nunca lo restauraba. Una sola confirmación web dejaba la consola y el
  motor de automatización aprobando en silencio cualquier acción crítica
  posterior; con el servidor multihilo había además condición de carrera. La
  aprobación es ahora un dato de cada llamada (`_pre_approved`), sin estado
  global.
- Los parámetros que llegan por HTTP se sanean: se descartan las claves que
  empiezan por `_`, para que nadie pueda inyectar `_pre_approved` y saltarse
  la confirmación.
- Añadida autenticación por token en toda la API (11 pruebas).
- El servidor se niega a escuchar en una dirección de red con la
  autenticación desactivada.

### Añadido
- **Hardware Center** (funciones 951-970): inventario, salud y temperatura de
  discos, desgaste de SSD, volúmenes y espacio libre.
- **Wi-Fi Command Center** (726-750): estado del enlace, redes visibles,
  saturación de canales, recomendación de canal y diagnóstico.
- **Energía** (971-985): estado y autonomía de la batería.
- **Windows Admin Center** (576-600): Defender, firewall, BitLocker, TPM,
  arranque seguro, actualizaciones y puntuación de seguridad.
- Lector real del registro de eventos de Windows, con 6 reglas de detección
  nuevas (4625, 4672, token elevado, 1102 borrado de auditoría, 7045).
- Cyber Range con 5 escenarios y Academia con repaso espaciado.
- Configuración externa en `config.json` y lanzadores para Windows.
- Soporte de Ollama para IA local real.

### Corregido
- `VBoxManage` se busca también en las rutas de instalación habituales: el
  instalador de VirtualBox no lo añade al PATH, así que JARVIS informaba de
  "sin hipervisor" en equipos llenos de máquinas virtuales.
- `requirements.txt` incluía solo `psutil`, pero `cryptography` es un import
  obligatorio del módulo de copias: instalar y arrancar fallaba.
- Las fechas de PowerShell (`/Date(1787258358375)/`) se interpretaban mal.
- El centinela 4294967295 de Defender ("nunca analizado") se leía como una
  antigüedad en días.
- El mensaje de los eventos de Windows se serializaba con los tabuladores
  escapados, de modo que la regla de "token elevado" nunca disparaba.
- En la salida de `netsh`, la línea técnica `cifrado Akm conectado` se leía
  como el cifrado real en lugar de `CCMP`.
- El centinela 71582788 de la batería se mostraba como autonomía real.
- Los IDs de copia de seguridad colisionaban si dos se creaban en el mismo
  milisegundo: una sobrescribía a la otra y se perdía silenciosamente.

### Notas
- 158 pruebas automatizadas en verde.
- Voz, escaneo ARP, VirtualBox y Docker siguen sin verificarse contra
  hardware real.
