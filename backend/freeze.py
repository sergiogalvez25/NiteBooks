"""Freeze the backend with PyInstaller.

Python 3.10.0 has a bug in `dis` that makes PyInstaller crash with
"IndexError: tuple index out of range" (fixed in 3.10.1). We patch it for this
process only; nothing in the system Python is modified.
Run: .venv\\Scripts\\python.exe freeze.py
"""
import dis
import sys

if sys.version_info[:3] == (3, 10, 0):
    _orig = dis._get_const_info  # type: ignore[attr-defined]

    def _safe(const_index, const_list):
        try:
            return _orig(const_index, const_list)
        except IndexError:
            return None, ""

    dis._get_const_info = _safe  # type: ignore[attr-defined]

import PyInstaller.__main__  # noqa: E402

PyInstaller.__main__.run(["--noconfirm", "--log-level", "WARN", "estudio-backend.spec"])
