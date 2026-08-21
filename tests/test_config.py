"""
Real, runnable tests for the configuration system.

A broken config must never silently change what JARVIS does — especially
the module list and the auth switch.
"""
import json
import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from core.config import DEFAULTS, Config


def tmpdir():
    return tempfile.mkdtemp(prefix="jarvis_cfg_")


def test_missing_file_falls_back_to_defaults():
    cfg = Config.load(str(Path(tmpdir()) / "no_existe.json"))
    assert cfg.get("server", "port") == 8765
    assert cfg.module_enabled("system_monitor") is True
    print("PASS: test_missing_file_falls_back_to_defaults")


def test_partial_config_merges_with_defaults():
    """Editing one value must not wipe out everything else."""
    d = tmpdir()
    try:
        p = Path(d) / "config.json"
        p.write_text(json.dumps({"server": {"port": 9999}}), encoding="utf-8")
        cfg = Config.load(str(p))

        assert cfg.get("server", "port") == 9999, "el valor editado debe aplicarse"
        assert cfg.get("server", "host") == "127.0.0.1", "el resto debe conservar el valor por defecto"
        assert cfg.get("server", "auth_enabled") is True, "la auth no puede desaparecer al editar el puerto"
        assert cfg.module_enabled("soc") is True
        print("PASS: test_partial_config_merges_with_defaults")
    finally:
        shutil.rmtree(d, ignore_errors=True)


def test_disabling_a_module_is_respected():
    d = tmpdir()
    try:
        p = Path(d) / "config.json"
        p.write_text(json.dumps({"modules": {"pc_control": False}}), encoding="utf-8")
        cfg = Config.load(str(p))
        assert cfg.module_enabled("pc_control") is False
        assert cfg.module_enabled("system_monitor") is True
        print("PASS: test_disabling_a_module_is_respected")
    finally:
        shutil.rmtree(d, ignore_errors=True)


def test_broken_json_fails_loudly():
    """A typo must produce a clear error, not a silent half-configured JARVIS."""
    d = tmpdir()
    try:
        p = Path(d) / "config.json"
        p.write_text('{"server": {"port": 8765,}}', encoding="utf-8")  # trailing comma
        try:
            Config.load(str(p))
            raise AssertionError("un config.json roto debería lanzar un error explicativo")
        except ValueError as exc:
            assert "config.json" in str(exc)
        print("PASS: test_broken_json_fails_loudly")
    finally:
        shutil.rmtree(d, ignore_errors=True)


def test_write_default_roundtrips():
    d = tmpdir()
    try:
        p = Config.write_default(str(Path(d) / "config.json"))
        assert p.exists()
        cfg = Config.load(str(p))
        assert cfg.data == DEFAULTS
        print("PASS: test_write_default_roundtrips")
    finally:
        shutil.rmtree(d, ignore_errors=True)


def test_every_module_has_a_switch():
    """A module with no entry would be silently unreachable."""
    import re
    main = (Path(__file__).resolve().parent.parent / "main.py").read_text(encoding="utf-8")
    used = set(re.findall(r'enabled\("(\w+)"\)', main))
    declared = set(DEFAULTS["modules"])
    assert used == declared, f"desajuste entre main.py y la config: {used ^ declared}"
    print(f"PASS: test_every_module_has_a_switch ({len(declared)} módulos)")


if __name__ == "__main__":
    test_missing_file_falls_back_to_defaults()
    test_partial_config_merges_with_defaults()
    test_disabling_a_module_is_respected()
    test_broken_json_fails_loudly()
    test_write_default_roundtrips()
    test_every_module_has_a_switch()
    print("\nAll config tests passed.")
