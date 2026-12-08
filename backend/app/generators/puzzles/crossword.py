"""Free-form (non-dense) crossword generator.

Words are placed one by one, each crossing at least one placed word. Letters of
different words never touch side by side unless they cross, so every maximal run
of letters is exactly one placed word. Tested: connected grid, correct numbering,
every word has its clue.

Anti-repetition: each entry may carry ``uses`` (how many other pages of the library
already use the word). The generator builds from the least-used words first and only
falls back to used ones when the fresh pool cannot fill the grid, so a book does not
keep reusing the longest words of a theme. The app shows the repeats that remain.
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


def _entries(raw, max_size: int) -> dict[str, tuple[str, int]]:
    """word -> (clue, uses); keeps the least-used clue when a word repeats."""
    out: dict[str, tuple[str, int]] = {}
    for e in raw:
        uses = 0
        if isinstance(e, dict):
            w, clue = e.get("word", ""), e.get("clue", "")
            try:
                uses = max(0, int(e.get("uses", 0) or 0))
            except (TypeError, ValueError):
                uses = 0
        else:
            parts = str(e).split(";", 1)
            w, clue = parts[0], parts[1] if len(parts) > 1 else ""
        nw = normalize_word(w)
        clue = str(clue).strip()
        if 3 <= len(nw) <= max_size and clue and (nw not in out or uses < out[nw][1]):
            out[nw] = (clue, uses)
    return out


def _pool(entries: dict[str, tuple[str, int]], size: int, rng: random.Random) -> list[tuple[str, str]]:
    """The `size` least-used entries (random within a usage tier)."""
    ranked = sorted(entries.items(), key=lambda it: (it[1][1], rng.random()))
    return [(w, cu[0]) for w, cu in ranked[:size]]


def mark_used(raw: list, result: dict) -> list:
    """Entries with `uses` bumped for the words `result` placed (several puzzles per page)."""
    placed = {w["word"] for w in result.get("across", []) + result.get("down", [])}
    out = []
    for e in raw:
        if isinstance(e, dict):
            w, clue, uses = e.get("word", ""), e.get("clue", ""), e.get("uses", 0)
        else:
            parts = str(e).split(";", 1)
            w, clue, uses = parts[0], parts[1] if len(parts) > 1 else "", 0
        try:
            uses = int(uses or 0)
        except (TypeError, ValueError):
            uses = 0
        out.append({"word": w, "clue": clue, "uses": uses + (1 if normalize_word(w) in placed else 0)})
    return out


def generate(params: dict, seed: int) -> dict:
    rng = make_rng(seed)
    max_size = max(7, min(25, int(params.get("maxSize", 13))))
    target = max(3, min(40, int(params.get("wordCount", 12))))
    entries = _entries(params.get("entries", []), max_size)
    if len(entries) < 3:
        raise GenerationError("Hacen falta al menos 3 palabras con pista (palabra;pista) en el diccionario elegido.")
    uses = {w: cu[1] for w, cu in entries.items()}

    best = None
    size = max(target * 3, 30)
    attempt = 0
    while attempt < 60:
        pool = _pool(entries, size, rng)
        for _ in range(12):
            attempt += 1
            # longer words first (they make the skeleton), with some randomness;
            # already used words go last
            order = sorted(pool, key=lambda it: 8 * min(uses[it[0]], 3) - len(it[0]) - rng.random() * 3)
            grid, placed = _build(order, max_size, target, rng)
            r0, r1, c0, c1 = _bounds(grid.keys())
            reused = sum(1 for p in placed if uses[p["word"]] > 0)
            score = (len(placed), -reused, -((r1 - r0 + 1) * (c1 - c0 + 1)))
            if best is None or score > best[0]:
                best = (score, grid, placed)
            if len(placed) >= target:
                break
        if best[0][0] >= target or size >= len(entries):
            break
        size *= 2  # not enough crossings among the fresh words: widen the pool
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
        item = {"num": numbers[(p["row"], p["col"])], "row": p["row"], "col": p["col"], "word": p["word"], "clue": entries[p["word"]][0], "length": len(p["word"])}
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
