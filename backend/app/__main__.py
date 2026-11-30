"""Entry point: python -m app --port 8765 (also used by the frozen estudio-backend.exe)."""
import argparse
import os
import sys

import uvicorn

from app.main import create_app


def main() -> None:
    # A windowed (no console) frozen build has no stdout/stderr: logging would crash.
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")
    parser = argparse.ArgumentParser(description="Estudio de Libros backend")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    uvicorn.run(create_app(), host=args.host, port=args.port, log_level="warning", log_config=None)


if __name__ == "__main__":
    main()
