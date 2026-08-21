"""
JARVIS entry point.

    python main.py --serve          abre el centro de mando en el navegador
    python main.py                  modo consola
    python main.py --init-config    crea config.json con los valores por defecto

Which modules load, on which port, with or without voice, and against which
local model is all decided by config.json — no need to edit this file.
"""
from __future__ import annotations

VERSION = "0.7.6-alpha"
VERSION_NAME = "Windows final stabilization"

import argparse
import json
import shlex
import sys
import threading
import webbrowser
from pathlib import Path

from api.auth import AuthError, TokenAuth
from core.config import Config
from core.orchestrator import Orchestrator, PermissionDenied
from memory.memory_store import MemoryStore


def build_core(cfg: Config) -> Orchestrator:
    core = Orchestrator(audit_log_path=cfg.get("paths", "audit_log"))
    memory = MemoryStore(base_dir=cfg.get("paths", "memory"))
    enabled = cfg.module_enabled

    if enabled("system_monitor"):
        from modules.system_monitor import SystemMonitorModule
        core.register_module(SystemMonitorModule())

    if enabled("pc_control"):
        from modules.pc_control import PcControlModule
        core.register_module(PcControlModule())

    if enabled("voice"):
        try:
            from modules.voice.engines import Pyttsx3TTS, SpeechRecognitionSTT
            from modules.voice.voice_module import VoiceConfig, VoiceModule
            vcfg = VoiceConfig(wake_words=cfg.get("voice", "wake_words"),
                               language=cfg.get("voice", "language"))
            core.register_module(VoiceModule(SpeechRecognitionSTT(vcfg.language), Pyttsx3TTS(), vcfg))
        except Exception as exc:  # noqa: BLE001 - missing mic or libs must not stop JARVIS
            core.log.warning("Voz desactivada: %s", exc)

    if enabled("network_monitor"):
        from modules.network.scanner import ArpScanner
        from modules.network_monitor import NetworkMonitorModule
        core.register_module(NetworkMonitorModule(ArpScanner(), memory,
                                                  default_cidr=cfg.get("network", "cidr")))

    if enabled("ai_brain"):
        from modules.ai_brain.brain_module import AIBrainModule
        from modules.ai_brain.model_router import (CloudAPIModel, LocalStubModel,
                                                   ModelRouter, OllamaModel)
        local = (OllamaModel(
                    cfg.get("ai", "ollama_model"),
                    cfg.get("ai", "ollama_host"),
                    request_timeout=cfg.get("ai", "ollama_request_timeout", default=30),
                    keep_alive=cfg.get("ai", "ollama_keep_alive", default="30m"),
                 ) if cfg.get("ai", "ollama_enabled") else LocalStubModel())

        # Warm the local model before the first agent request.  On the MSI the
        # first llama3.2 plan exceeded the normal planner deadline simply
        # because Ollama was loading the model.  Cold-start gets its own,
        # larger budget; normal plans keep the tighter agent deadline.
        if isinstance(local, OllamaModel) and cfg.get("ai", "ollama_warmup", default=True):
            warm_timeout = float(cfg.get("ai", "ollama_warmup_timeout", default=45))
            core.log.info("Comprobando/precalentando Ollama (%s)…", local.model)
            if local.warmup(timeout=warm_timeout):
                core.log.info("Ollama listo y modelo precargado: %s", local.model)
            else:
                core.log.warning("Ollama no pudo precalentarse; el agente conservará el fallback por reglas")

        cloud = CloudAPIModel(enabled=bool(cfg.get("ai", "cloud_enabled", default=False)))
        router = ModelRouter(local=local, cloud=cloud, local_fallback=LocalStubModel())
        core.register_module(AIBrainModule(
            router, core,
            plan_in_cloud=cfg.get("ai", "plan_in_cloud"),
            planner_timeout=float(cfg.get("ai", "planner_timeout", default=20)),
        ))

    if enabled("soc"):
        from modules.soc.log_source import JournalctlSource, WindowsEventLogSource
        from modules.soc_module import SOCModule
        source = WindowsEventLogSource() if sys.platform == "win32" else JournalctlSource()
        core.register_module(SOCModule(source))

    if enabled("virtualization"):
        from modules.virtualization.backend import DockerBackend, HyperVBackend, VirtualBoxBackend
        from modules.virtualization.vm_module import VirtualizationModule
        backends = {"virtualbox": VirtualBoxBackend(), "docker": DockerBackend()}
        if sys.platform == "win32":
            backends["hyperv"] = HyperVBackend()
        core.register_module(VirtualizationModule(backends))

    if enabled("automation"):
        from modules.automation.workflow_engine import WorkflowEngine
        from modules.automation_module import AutomationModule
        engine = WorkflowEngine(core, approval_callback=lambda name: input(
            f"[JARVIS] ¿Autorizas el flujo crítico '{name}'? [s/N] ").strip().lower() in ("s", "si", "sí", "y"))
        core.register_module(AutomationModule(engine))

    if enabled("backup"):
        from modules.backup.backup_engine import BackupEngine
        from modules.backup.dr_plan import DisasterRecoveryPlan
        from modules.backup_module import BackupModule
        dr = DisasterRecoveryPlan()
        dr.register_service("jarvis_config", rpo_seconds=86400, rto_seconds=3600)
        core.register_module(BackupModule(BackupEngine(backup_dir=cfg.get("paths", "backups")), dr))

    if enabled("cyber_range"):
        from modules.cyber_range_module import CyberRangeModule
        core.register_module(CyberRangeModule(memory))

    if enabled("windows_admin") and sys.platform == "win32":
        from modules.windows_admin_module import WindowsAdminModule
        core.register_module(WindowsAdminModule())

    if enabled("hardware") and sys.platform == "win32":
        from modules.hardware_module import HardwareModule
        core.register_module(HardwareModule())

    if enabled("academy"):
        from modules.academy_module import AcademyModule
        core.register_module(AcademyModule(memory))

    return core


def print_help(core: Orchestrator) -> None:
    print("\nMódulos y acciones disponibles:")
    for name, module in core.modules.items():
        print(f"  {name}:")
        for act in module.list_actions():
            print(f"    - {act.name} [{act.permission.value}] — {act.description}")
    print("\nEscribe 'salir' para terminar.\n")


def console(core: Orchestrator) -> int:
    print("JARVIS en línea. Escribe 'ayuda' para ver las acciones, 'salir' para terminar.\n")
    while True:
        try:
            raw = input("jarvis> ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nHasta luego.")
            return 0
        if not raw:
            continue
        if raw in ("salir", "exit", "quit"):
            return 0
        if raw in ("ayuda", "help"):
            print_help(core)
            continue
        if "." not in raw.split(" ")[0]:
            print("Formato: modulo.accion clave=valor")
            continue

        tokens = shlex.split(raw)
        module_name, action_name = tokens[0].split(".", 1)
        kwargs = {}
        for tok in tokens[1:]:
            if "=" in tok:
                k, v = tok.split("=", 1)
                kwargs[k] = int(v) if v.isdigit() else v
        try:
            result = core.run(module_name, action_name, **kwargs)
        except PermissionDenied as exc:
            print(f"[DENEGADO] {exc}")
            continue
        print(f"[{'OK' if result.ok else 'ERROR'}] {result.message}")
        if result.data is not None:
            print(result.data)


def schedule_browser_open(url: str, delay_seconds: float = 0, *, opener=None,
                          timer_factory=None):
    """Open the UI without delaying server startup.

    At Windows login the network and default browser may still be starting, so
    the Startup shortcut uses a configurable delay.  A daemon timer lets the
    API begin listening immediately instead of sleeping before serve_forever.
    """
    opener = opener or webbrowser.open
    timer_factory = timer_factory or threading.Timer

    def open_safely() -> None:
        try:
            opener(url)
        except Exception:
            pass

    delay = max(0.0, float(delay_seconds))
    if delay == 0:
        open_safely()
        return None
    timer = timer_factory(delay, open_safely)
    timer.daemon = True
    timer.start()
    return timer


def configure_console_encoding() -> None:
    """Keep Spanish diagnostics readable in redirected Windows consoles."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if reconfigure is not None:
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except (OSError, ValueError):
                pass


def main() -> int:
    configure_console_encoding()
    parser = argparse.ArgumentParser(description=f"JARVIS {VERSION} — Personal Intelligence")
    parser.add_argument("--version", action="version", version=f"JARVIS {VERSION} ({VERSION_NAME})")
    parser.add_argument("--serve", action="store_true", help="Abrir el centro de mando web")
    parser.add_argument("--startup", action="store_true",
                        help="Inicio de sesión de Windows: servidor y UI según configuración")
    parser.add_argument("--config", default="config.json", help="Ruta del fichero de configuración")
    parser.add_argument("--init-config", action="store_true", help="Crear config.json por defecto y salir")
    parser.add_argument("--no-browser", action="store_true", help="No abrir el navegador automáticamente")
    parser.add_argument("--show-token", action="store_true", help="Mostrar el token de acceso y salir")
    parser.add_argument("--diagnose-windows-admin", action="store_true",
                        help="Diagnóstico elevado y limitado de cifrado/Event Log")
    parser.add_argument("--diagnose-ollama", action="store_true",
                        help="Comprobar el modelo local configurado y salir")
    args = parser.parse_args()

    if args.init_config:
        p = Config.write_default(args.config)
        print(f"Creado {p}. Edítalo y vuelve a lanzar JARVIS.")
        return 0

    cfg = Config.load(args.config)

    if args.show_token:
        auth = TokenAuth(token_path=cfg.get("server", "token_path"))
        print(auth.token)
        return 0

    if args.diagnose_windows_admin:
        from modules.diagnostics import collect_windows_admin_diagnostics
        result = collect_windows_admin_diagnostics()
        print(json.dumps(result, indent=2, ensure_ascii=False, default=str))
        return 0 if result.get("ok") else 2

    if args.diagnose_ollama:
        from modules.diagnostics import collect_ollama_diagnostics
        result = collect_ollama_diagnostics(cfg)
        print(json.dumps(result, indent=2, ensure_ascii=False, default=str))
        return 0 if result.get("ok") else 2

    core = build_core(cfg)
    print(f"Módulos cargados: {', '.join(core.list_modules())}")

    if not (args.serve or args.startup):
        return console(core)

    from api.server import run_api_server
    host = cfg.get("server", "host")
    port = cfg.get("server", "port")
    auth = TokenAuth(token_path=cfg.get("server", "token_path"),
                     enabled=cfg.get("server", "auth_enabled"))
    try:
        server = run_api_server(core, host=host, port=port, auth=auth)
    except AuthError as exc:
        print(f"\n[SEGURIDAD] {exc}\n")
        return 1

    base_url = f"http://{'127.0.0.1' if host == '0.0.0.0' else host}:{port}/"
    url = base_url + (f"?token={auth.token}" if auth.enabled else "")
    print(f"\nCentro de mando: {base_url}")
    if auth.enabled:
        print("Acceso protegido: el token se ha omitido de la consola. Usa --show-token si lo necesitas.")
    print("Ctrl+C para detener.\n")
    open_ui = not args.no_browser and (
        not args.startup or cfg.get("windows", "open_ui_on_login", default=True)
    )
    if open_ui:
        delay = (float(cfg.get("windows", "ui_delay_seconds", default=8))
                 if args.startup else 0)
        schedule_browser_open(url, delay)
        if delay:
            print(f"La interfaz se abrirá en {delay:g}s.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nDeteniendo JARVIS.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
