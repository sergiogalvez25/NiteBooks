"""Contact sheet of styled mandalas, to review the engine's variety and quality.

Usage (PowerShell, from the repo root):
  backend\.venv\Scripts\python.exe scripts\mandala_sheet.py --out hoja.png
  backend\.venv\Scripts\python.exe scripts\mandala_sheet.py --style celta --complexity 4 --count 12 --out celta.png

Without --style there is one row per style; --count is the number of mandalas per row.
"""
from __future__ import annotations

import argparse
import sys
import unicodedata
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.generators.coloring.mandalas import generate, load_styles  # noqa: E402
from app.generators.coloring.mandalas.raster import render  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--style", help="style id (default: every style, one row each)")
    ap.add_argument("--complexity", type=int, nargs="+", default=[2, 3, 4])
    ap.add_argument("--count", type=int, default=5, help="mandalas per row")
    ap.add_argument("--px", type=int, default=420, help="size of each mandala")
    ap.add_argument("--line", type=float, default=1.2, help="line width (pt)")
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--out", default="mandalas.png")
    a = ap.parse_args()

    styles = {s["id"]: s for s in load_styles()}
    rows = [a.style] if a.style else list(styles)
    label_h = 26
    tiles = []
    for sid in rows:
        row = []
        for k in range(a.count):
            c = a.complexity[k % len(a.complexity)]
            out = generate({"style": sid, "complexity": c, "lineWidthPt": a.line}, a.seed * 1000 + k)
            img = render(out, a.px, line_pt=a.line)
            cell = np.full((a.px + label_h, a.px), 255, np.uint8)
            cell[label_h:] = img
            text = f"{styles[sid]['name']} - c{c} - {out['axes']} ejes"
            cv2.putText(cell, unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode(), (6, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.5, 0, 1, cv2.LINE_AA)
            row.append(np.pad(cell, 6, constant_values=230))
        tiles.append(np.hstack(row))
    cv2.imwrite(a.out, np.vstack(tiles))
    print(f"{a.out}: {len(rows)} fila(s) x {a.count}")


if __name__ == "__main__":
    main()
