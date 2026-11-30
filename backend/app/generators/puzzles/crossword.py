"""Free-form (non-dense) crossword generator.

Words are placed one by one, each crossing at least one placed word. Letters of
different words never touch side by side unless they cross, so every maximal run
of letters is exactly one placed word. Tested: connected grid, correct numbering,
every word has its clue.
"""
from __future__ import annotations

import random

from app.core.rng import make_rng
from app.core.text import normalize_word
from app.generators.errors import GenerationError

Grid = dict[tuple[int, int], str]


def _can_place(grid: Grid, word: str, r: int, c: int, horiz: bool) -> int:
    """Number of crossings if valid, -1 if not."""
    dr, dc = (0, 1) if horiz else (1, 0)
    if grid.get((r - dr, c - dc)) or grid.get((r + dr * len(word), c + dc * len(word))):
        return -1
    crossings = 0
    for i, ch in enumerate(word):
        rr, cc = r + dr * i, c + dc * i
        g = grid.get((rr, cc))
        if g is not None:
            if g != ch:
                return -1
            crossings += 1
            continue
        # side neighbours must be empty for a new letter
        if horiz:
            if grid.get((rr - 1, cc)) or grid.get((rr + 1, cc)):
                return -1
        else:
            if grid.get((rr, cc - 1)) or grid.get((rr, cc + 1)):
                return -1
    return crossings


def _bounds(cells) -> tuple[int, int, int, int]:
    rs = [r for r, _ in cells]
    cs = [c for _, c in cells]
    return min(rs), max(rs), min(cs), max(cs)


def _build(entries: list[tuple[str, str]], max_size: int, target: int, rng: random.Random):
    grid: Grid = {}
    placed: list[dict] = []
    first = entries[0][0]
    for i, ch in enumerate(first):
        grid[(0, i)] = ch
    placed.append({"word": first, "row": 0, "col": 0, "horiz": True})
    for word, _clue in entries[1:]:
        if len(placed) >= target:
            break
        best = None
        for (gr, gc), gch in list(grid.items()):
            for i, ch in enumerate(word):
                if ch != gch:
                    continue
                for horiz in (True, False):
                    r, c = (gr, gc - i) if horiz else (gr - i, gc)
                    x = _can_place(grid, word, r, c, horiz)
                    if x <= 0 or x == len(word):
                        continue
                    cells = list(grid.keys()) + [(r + (0 if horiz else k), c + (k if horiz else 0)) for k in range(len(word))]
                    r0, r1, c0, c1 = _bounds(cells)
                    if r1 - r0 + 1 > max_size or c1 - c0 + 1 > max_size:
                        continue
                    area = (r1 - r0 + 1) * (c1 - c0 + 1)
                    score = (x, -area, rng.random())
                    if best is None or score > best[0]:
                        best = (score, r, c, horiz)
        if best is None:
            continue
        _, r, c, horiz = best
        for k, ch in enumerate(word):
            grid[(r + (0 if horiz else k), c + (k if horiz else 0))] = ch
        placed.append({"word": word, "row": r, "col": c, "horiz": horiz})
    return grid, placed


def generate(params: dict, seed: int) -> dict:
    rng = make_rng(seed)
    max_size = max(7, min(25, int(params.get("maxSize", 13))))
    target = max(3, min(40, int(params.get("wordCount", 12))))
    raw = params.get("entries", [])
    entries: dict[str, str] = {}
    for e in raw:
        if isinstance(e, dict):
            w, clue = e.get("word", ""), e.get("clue", "")
        else:
            parts = str(e).split(";", 1)
            w, clue = parts[0], parts[1] if len(parts) > 1 else ""
        nw = normalize_word(w)
        if 3 <= len(nw) <= max_size and clue.strip() and nw not in entries:
            entries[nw] = clue.strip()
    if len(entries) < 3:
        raise GenerationError("Hacen falta al menos 3 palabras con pista (palabra;pista) en el diccionario elegido.")

    items = list(entries.items())
    best = None
    for _ in range(40):
        rng.shuffle(items)
        # longer words first, with some randomness
        order = sorted(items, key=lambda it: -(len(it[0]) + rng.random() * 3))
        grid, placed = _build(order, max_size, target, rng)
        r0, r1, c0, c1 = _bounds(grid.keys())
        score = (len(placed), -((r1 - r0 + 1) * (c1 - c0 + 1)))
        if best is None or score > best[0]:
            best = (score, grid, placed)
        if len(placed) >= target:
            break
    _, grid, placed = best
    r0, r1, c0, c1 = _bounds(grid.keys())
    rows, cols = r1 - r0 + 1, c1 - c0 + 1
    cells = [[None] * cols for _ in range(rows)]
    for (r, c), ch in grid.items():
        cells[r - r0][c - c0] = ch
    for p in placed:
        p["row"] -= r0
        p["col"] -= c0

    # Numbering: row-major over word starts.
    starts = sorted({(p["row"], p["col"]) for p in placed})
    numbers = {pos: i + 1 for i, pos in enumerate(starts)}
    across, down = [], []
    for p in placed:
        item = {"num": numbers[(p["row"], p["col"])], "row": p["row"], "col": p["col"], "word": p["word"], "clue": entries[p["word"]], "length": len(p["word"])}
        (across if p["horiz"] else down).append(item)
    across.sort(key=lambda x: x["num"])
    down.sort(key=lambda x: x["num"])
    warnings = []
    if len(placed) < target:
        warnings.append(f"Solo se pudieron cruzar {len(placed)} de las {target} palabras pedidas.")
    return {
        "rows": rows,
        "cols": cols,
        "cells": cells,
        "numbers": [{"row": r, "col": c, "num": n} for (r, c), n in sorted(numbers.items(), key=lambda kv: kv[1])],
        "across": across,
        "down": down,
        "warnings": warnings,
    }
