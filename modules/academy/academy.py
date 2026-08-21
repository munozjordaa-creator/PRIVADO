"""
Integrated academy — covers design-doc functions 866-890 (módulos de
aprendizaje ASIR, flashcards, tests, seguimiento del progreso, plan de
estudio adaptativo, repaso espaciado, tutor técnico).

The spacing algorithm is a compact SM-2 variant: each card keeps an ease
factor and an interval, both adjusted by how well you answered. Cards you
get wrong come back immediately; cards you nail get pushed further out.
Progress is persisted through the same MemoryStore used since V1, so it
survives restarts without introducing another storage system.
"""
from __future__ import annotations

import time
from dataclasses import asdict, dataclass, field

from memory.memory_store import MemoryStore

PROGRESS_KEY = "academy_progress"


@dataclass
class Card:
    id: str
    topic: str
    question: str
    answer: str
    explanation: str = ""


# --- starter deck, aimed at ASIR / SOC ---------------------------------------
DECK: list[Card] = [
    Card("net-1", "redes", "¿Qué rango de direcciones cubre 192.168.0.0/16?",
         "192.168.0.0 – 192.168.255.255",
         "Es uno de los rangos privados de RFC 1918. /16 fija los dos primeros octetos."),
    Card("net-2", "redes", "¿Cuántas direcciones utilizables tiene una /29?",
         "6",
         "2^(32-29)=8 direcciones, menos la de red y la de broadcast quedan 6."),
    Card("net-3", "redes", "¿Qué hace exactamente NAT de origen?",
         "Sustituye la IP privada de origen por la pública del router",
         "Permite que varios equipos internos salgan a Internet con una sola IP pública."),
    Card("net-4", "redes", "¿Qué puerto usa DNS y sobre qué protocolo?",
         "53, sobre UDP (y TCP para respuestas grandes o transferencias de zona)",
         "UDP por rapidez; TCP cuando la respuesta supera el tamaño o hay transferencia de zona."),
    Card("lin-1", "linux", "¿Qué comando muestra los servicios systemd que han fallado?",
         "systemctl --failed",
         "Es el primer sitio donde mirar cuando algo no arranca tras un reinicio."),
    Card("lin-2", "linux", "¿Dónde se guardan los hashes de contraseña en Linux?",
         "/etc/shadow",
         "/etc/passwd es legible por todos; los hashes viven en shadow, solo para root."),
    Card("lin-3", "linux", "¿Qué significan los permisos 750 en un directorio?",
         "Propietario rwx, grupo r-x, otros sin acceso",
         "En directorios, x permite entrar; sin x no puedes atravesarlo aunque tengas r."),
    Card("win-1", "windows", "¿Qué ID de evento registra un inicio de sesión fallido en Windows?",
         "4625",
         "4624 es inicio correcto, 4625 fallido. Son la base de la detección de fuerza bruta."),
    Card("win-2", "windows", "¿Qué hace Controlled Folder Access?",
         "Impide que apps no confiables modifiquen carpetas protegidas",
         "Es la protección anti-ransomware de Defender."),
    Card("win-3", "windows", "¿Qué comando de PowerShell lista el log de seguridad?",
         "Get-WinEvent -LogName Security",
         "Con -MaxEvents y -FilterHashtable se acota por ID y por fecha."),
    Card("soc-1", "soc", "¿Qué diferencia hay entre un IOC y una TTP?",
         "El IOC es un dato observable; la TTP es el comportamiento del atacante",
         "Los IOC caducan rápido (IPs, hashes); las TTP son mucho más estables."),
    Card("soc-2", "soc", "¿Qué es un falso positivo?",
         "Una alerta que salta sin que haya actividad maliciosa real",
         "Reducirlos es clave: un SOC ahogado en ruido deja pasar lo importante."),
    Card("soc-3", "soc", "¿Qué técnica MITRE corresponde a fuerza bruta?",
         "T1110",
         "T1110.001 es concretamente password guessing."),
    Card("soc-4", "soc", "¿Cuál es el primer paso al confirmar un equipo comprometido?",
         "Contener: aislarlo de la red",
         "Antes de investigar hay que cortar la propagación, sin apagar si se quiere memoria volátil."),
    Card("seg-1", "seguridad", "¿Qué es el principio de mínimo privilegio?",
         "Dar solo los permisos imprescindibles para la tarea",
         "Limita el daño cuando una cuenta se ve comprometida."),
    Card("seg-2", "seguridad", "¿Qué protege exactamente el cifrado en reposo?",
         "Los datos almacenados si alguien accede al disco físico",
         "No protege frente a un atacante con sesión activa en el sistema."),
    Card("seg-3", "seguridad", "¿Qué es RPO frente a RTO?",
         "RPO es cuántos datos puedes perder; RTO cuánto puedes tardar en volver",
         "RPO mira hacia atrás (última copia), RTO hacia delante (tiempo de recuperación)."),
    Card("vir-1", "virtualizacion", "¿Qué es un snapshot de máquina virtual?",
         "Una foto del estado del disco (y opcionalmente memoria) en un instante",
         "No sustituye a una copia de seguridad: vive en el mismo host."),
    Card("vir-2", "virtualizacion", "¿Diferencia entre red NAT y bridge en una VM?",
         "NAT sale a través del host; bridge la conecta como un equipo más de la LAN",
         "Para laboratorios aislados interesa red interna o host-only, no bridge."),
    Card("doc-1", "docker", "¿Qué diferencia hay entre imagen y contenedor?",
         "La imagen es la plantilla; el contenedor es una instancia en ejecución",
         "De una imagen puedes lanzar muchos contenedores independientes."),
]

TOPICS = sorted({c.topic for c in DECK})


@dataclass
class CardState:
    ease: float = 2.5
    interval_days: float = 0.0
    due: float = 0.0            # unix timestamp
    reps: int = 0
    lapses: int = 0


class Academy:
    """Spaced repetition over the deck, persisted through MemoryStore."""

    def __init__(self, memory: MemoryStore, namespace: str = "academy") -> None:
        self.memory = memory
        self.namespace = namespace
        self.cards = {c.id: c for c in DECK}

    # ---- persistence --------------------------------------------------------
    def _load(self) -> dict[str, CardState]:
        raw = self.memory.recall(self.namespace, PROGRESS_KEY, default={}) or {}
        return {k: CardState(**v) for k, v in raw.items()}

    def _save(self, states: dict[str, CardState]) -> None:
        self.memory.remember(self.namespace, PROGRESS_KEY,
                             {k: asdict(v) for k, v in states.items()})

    # ---- study loop ---------------------------------------------------------
    def due_cards(self, topic: str | None = None, now: float | None = None) -> list[Card]:
        now = now if now is not None else time.time()
        states = self._load()
        out = []
        for c in DECK:
            if topic and c.topic != topic:
                continue
            st = states.get(c.id)
            if st is None or st.due <= now:
                out.append(c)
        return out

    def next_card(self, topic: str | None = None, now: float | None = None) -> Card | None:
        due = self.due_cards(topic, now)
        return due[0] if due else None

    def grade(self, card_id: str, quality: int, now: float | None = None) -> dict:
        """
        quality: 0 = fallada, 1 = costó, 2 = bien, 3 = fácil.
        Wrong answers reset the interval so the card comes straight back.
        """
        if card_id not in self.cards:
            return {"ok": False, "message": f"No existe la tarjeta '{card_id}'."}
        quality = max(0, min(3, int(quality)))
        now = now if now is not None else time.time()
        states = self._load()
        st = states.get(card_id, CardState())

        if quality == 0:
            st.lapses += 1
            st.reps = 0
            st.interval_days = 0
            st.ease = max(1.3, st.ease - 0.2)
            st.due = now  # immediately again
        else:
            st.reps += 1
            st.ease = max(1.3, min(2.8, st.ease + (quality - 2) * 0.15))
            if st.reps == 1:
                st.interval_days = 1
            elif st.reps == 2:
                st.interval_days = 3
            else:
                st.interval_days = round(st.interval_days * st.ease, 2)
            st.due = now + st.interval_days * 86400

        states[card_id] = st
        self._save(states)
        return {"ok": True, "card": card_id, "next_review_days": st.interval_days,
                "ease": round(st.ease, 2), "reps": st.reps, "lapses": st.lapses}

    # ---- progress -----------------------------------------------------------
    def progress(self, now: float | None = None) -> dict:
        now = now if now is not None else time.time()
        states = self._load()
        seen = len(states)
        mastered = sum(1 for s in states.values() if s.reps >= 3 and s.interval_days >= 7)
        struggling = [k for k, s in states.items() if s.lapses >= 2]
        by_topic = {}
        for c in DECK:
            st = states.get(c.id)
            t = by_topic.setdefault(c.topic, {"total": 0, "studied": 0})
            t["total"] += 1
            if st:
                t["studied"] += 1
        return {
            "cards_total": len(DECK),
            "cards_seen": seen,
            "cards_mastered": mastered,
            "due_now": len(self.due_cards(now=now)),
            "struggling": struggling,
            "by_topic": by_topic,
        }

    def study_plan(self, minutes: int = 15, now: float | None = None) -> dict:
        """
        Func 888: adaptive plan. Cards you keep failing come first, then the
        ones that are due, then unseen material — as many as fit the time.
        """
        now = now if now is not None else time.time()
        states = self._load()
        due = self.due_cards(now=now)
        def rank(c: Card) -> tuple:
            st = states.get(c.id)
            lapses = st.lapses if st else 0
            unseen = 0 if st else 1
            return (-lapses, -unseen)
        ordered = sorted(due, key=rank)
        capacity = max(1, minutes * 2)   # ~30 s per card
        picked = ordered[:capacity]
        return {
            "minutes": minutes,
            "cards": [{"id": c.id, "topic": c.topic, "question": c.question} for c in picked],
            "count": len(picked),
            "topics": sorted({c.topic for c in picked}),
        }
