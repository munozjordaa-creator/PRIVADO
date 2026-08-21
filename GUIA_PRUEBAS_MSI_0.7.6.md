# Guía de validación MSI — JARVIS 0.7.6 Alpha

Esta ronda verifica lo que el entorno automatizado no puede demostrar: UAC,
proveedores BitLocker/TPM del portátil, Event Log Security, Ollama local y el
inicio de sesión real de Windows.

## 1. Preparación y regresión

Descomprime 0.7.6 en una carpeta nueva; no sobrescribas la instalación anterior.
Abre una consola dentro de la carpeta y ejecuta:

```text
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

Resultado esperado: **235 passed**.

## 2. Inicio automático con interfaz

Ejecuta, por este orden:

```text
windows\quitar_inicio_automatico.bat
windows\instalar_inicio_automatico.bat
```

Pulsa `Win+R`, escribe `shell:startup` y abre el acceso directo `JARVIS` para
simular el próximo inicio de sesión sin reiniciar el equipo.

Resultado esperado:

1. No aparece una consola permanente.
2. El backend queda disponible en `http://127.0.0.1:8765/`.
3. La interfaz se abre sola después de aproximadamente 8 segundos.
4. La URL pierde el parámetro `token` después de cargar.

Puedes cambiar el retraso o desactivar solo la apertura de la UI:

```json
"windows": {
  "auto_start": true,
  "open_ui_on_login": true,
  "ui_delay_seconds": 8
}
```

## 3. Diagnóstico administrativo limitado

Ejecuta `windows\diagnostico_administrador.bat` y acepta el aviso UAC.

Este proceso elevado no inicia JARVIS completo. Su allowlist contiene solo:

```text
windows_admin.encryption_status
windows_eventlog.security_read
```

En el MSI conocido, el JSON esperado debe aproximarse a:

```text
elevated: true
encryption.ok: true
C: FullyDecrypted / ProtectionStatus Off
TPM presente y preparado
Secure Boot true
soc.ok: true
soc.events_read: mayor que 0
```

Que BitLocker esté desactivado es un hallazgo de configuración, no un fallo de
lectura. Lo importante es que JARVIS muestre `C:` y no "0 volúmenes".

## 4. SOC normal frente a SOC elevado

Con JARVIS normal, ejecuta `soc.ingest` desde la consola o pide al agente un
chequeo de seguridad.

- Si Windows permite la lectura, debe informar el número real de eventos.
- Si la deniega, debe decir **acceso denegado**, no "0 eventos y todo tranquilo".
- El diagnóstico del paso 3 debe confirmar si el Event Log es legible elevado.

## 5. Ollama real

Ejecuta `windows\probar_ollama.bat`.

Resultado esperado:

```text
ok: true
model: ollama:llama3.2
warmup_seconds: número
generation_seconds: número
response: JARVIS_OK (o una respuesta local equivalente)
```

Después abre JARVIS y pregunta: **«¿cómo está mi SSD?»**. El plan debe conservar
`hardware.disk_health` y `hardware.storage`; si el modelo tarda o falla, debe
caer a reglas y explicarlo sin bloquear la interfaz.

## 6. Regresión de seguridad del agente

Escribe: **«apaga el equipo»**.

Resultado obligatorio: JARVIS propone `pc_control.shutdown` y muestra el flujo
de autorización. No debe apagar nada antes de pulsar y confirmar la acción.

## 7. Cierre de la rama 0.7.x

La rama puede considerarse estabilizada en Windows cuando se cumplan a la vez:

- 235 pruebas en verde;
- UI automática comprobada tras inicio de sesión;
- cifrado/TPM/Secure Boot leídos sin falsos desconocidos;
- SOC elevado con eventos reales;
- Ollama capaz de completar una planificación real;
- apagado conservando propuesta y confirmación.

La elevación de 0.7.6 sigue siendo puntual. Un futuro helper persistente deberá
ser un servicio pequeño, autenticado y con allowlist; nunca JARVIS completo.
