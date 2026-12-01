"""Word search generator.

Guarantees (tested): every listed word is placed and findable, and no listed word
appears more than once in the grid (in any of the 8 directions).
"""
from __future__ import annotations

import random
from dataclasses import dataclass

from app.core.rng import make_rng
from app.core.text import FreqPicker, normalize_word
from app.generators.errors import GenerationError

ALL_DIRS = [(0, 1), (1, 0), (1, 1), (-1, 1), (0, -1), (-1, 0), (-1, -1), (1, -1)]


def allowed_dirs(d: dict) -> list[tuple[int, int]]:
    dirs: list[tuple[int, int]] = []
    if d.get("horizontal", True):
        dirs.append((0, 1))
    if d.get("vertical", True):
        dirs.append((1, 0))
    if d.get("diagonal", True):
        dirs += [(1, 1), (-1, 1)]
    if d.get("reversed", False):
        dirs += [(-dr, -dc) for dr, dc in list(dirs)]
    if not dirs:
        dirs = [(0, 1)]
    return dirs


@dataclass
class Placement:
    word: str
    row: int
    col: int
    dr: int
    dc: int

    def cells(self) -> list[tuple[int, int]]:
        return [(self.row + i * self.dr, self.col + i * self.dc) for i in range(len(self.word))]


def find_occurrences(grid: list[list[str]], word: str) -> list[frozenset]:
    """All distinct placements (as cell sets) of word in any of 8 directions."""
    rows, cols = len(grid), len(grid[0])
    found: set[frozenset] = set()
    n = len(word)
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] != word[0]:
                continue
            for dr, dc in ALL_DIRS:
                er, ec = r + (n - 1) * dr, c + (n - 1) * dc
                if not (0 <= er < rows and 0 <= ec < cols):
                    continue
                if all(grid[r + i * dr][c + i * dc] == word[i] for i in range(n)):
                    found.add(frozenset((r + i * dr, c + i * dc) for i in range(n)))
    return list(found)


def _select_words(candidates: list[str], count: int, max_len: int, rng: random.Random, reversed_ok: bool, ordered: bool = False):
    seen: dict[str, str] = {}
    for raw in candidates:
        w = normalize_word(raw)
        if 3 <= len(w) <= max_len and w not in seen:
            seen[w] = raw.strip()
    pool = list(seen.items())
    # ordered: the app sends the least-used words first (anti-repetition across books).
    if not ordered:
        rng.shuffle(pool)
    chosen: list[tuple[str, str]] = []
    skipped: list[str] = []
    for w, raw in pool:
        if len(chosen) >= count:
            break
        conflict = any(w in o or o in w or w[::-1] in o or o in w[::-1] for o, _ in chosen)
        if conflict:
            skipped.append(raw)
            continue
        chosen.append((w, raw))
    return chosen, skipped


def _try_place(rows, cols, words, dirs, rng) -> list[Placement] | None:
    grid: list[list[str | None]] = [[None] * cols for _ in range(rows)]
    placements: list[Placement] = []
    for w in sorted(words, key=len, reverse=True):
        options = []
        for dr, dc in dirs:
            for r in range(rows):
                for c in range(cols):
                    er, ec = r + (len(w) - 1) * dr, c + (len(w) - 1) * dc
                    if not (0 <= er < rows and 0 <= ec < cols):
                        continue
                    overlap = 0
                    ok = True
                    for i, ch in enumerate(w):
                        g = grid[r + i * dr][c + i * dc]
                        if g is None:
                            continue
                        if g != ch:
                            ok = False
                            break
                        overlap += 1
                    if ok and overlap < len(w):
                        options.append((overlap, rng.random(), r, c, dr, dc))
        if not options:
            return None
        # Mild preference for crossings, keep it random.
        options.sort(key=lambda o: (-min(o[0], 2) * rng.random(), o[1]))
        _, _, r, c, dr, dc = options[0]
        p = Placement(w, r, c, dr, dc)
        for (rr, cc), ch in zip(p.cells(), w):
            grid[rr][cc] = ch
        placements.append(p)
    return placements


def generate(params: dict, seed: int) -> dict:
    rng = make_rng(seed)
    rows = max(6, min(30, int(params.get("rows", 15))))
    cols = max(6, min(30, int(params.get("cols", 15))))
    count = max(1, min(60, int(params.get("wordCount", 15))))
    dirs = allowed_dirs(params.get("directions", {}))
    reversed_ok = any(d not in [(0, 1), (1, 0), (1, 1), (-1, 1)] for d in dirs)
    candidates = [w for w in params.get("words", []) if isinstance(w, str) and w.strip()]
    if not candidates:
        raise GenerationError("No hay palabras: elige una lista de palabras o escribe algunas.")

    chosen, skipped = _select_words(candidates, count, max(rows, cols), rng, reversed_ok, bool(params.get("ordered")))
    if not chosen:
        raise GenerationError("Ninguna palabra cabe en la rejilla (mínimo 3 letras).")
    warnings: list[str] = []
    if len(chosen) < count:
        warnings.append(f"Solo hay {len(chosen)} palabras válidas de las {count} pedidas.")

    words = [w for w, _ in chosen]
    picker = FreqPicker(rng)
    for attempt in range(60):
        placements = _try_place(rows, cols, words, dirs, rng)
        if placements is None:
            # Drop the longest word that is hardest to fit after a few attempts.
            if attempt % 10 == 9 and len(words) > 1:
                words = sorted(words, key=len)[:-1]
            continue
        grid = [[None] * cols for _ in range(rows)]
        for p in placements:
            for (r, c), ch in zip(p.cells(), p.word):
                grid[r][c] = ch
        empty = [(r, c) for r in range(rows) for c in range(cols) if grid[r][c] is None]
        for _ in range(80):
            for r, c in empty:
                grid[r][c] = picker()
            if all(len(find_occurrences(grid, w)) == 1 for w in words):
                break
        else:
            continue
        placed_raw = {w: raw for w, raw in chosen}
        if len(words) < len(chosen):
            warnings.append("Algunas palabras no cabían y se han descartado.")
        listed = sorted(words) if params.get("alphabetical", True) else [p.word for p in placements]
        return {
            "rows": rows,
            "cols": cols,
            "grid": grid,
            "words": listed,
            "display": {w: placed_raw[w] for w in words},
            "placements": [p.__dict__ for p in placements],
            "listColumns": int(params.get("listColumns", 3)),
            "warnings": warnings + ([f"Descartadas por contener otra palabra: {', '.join(skipped[:5])}"] if skipped else []),
        }
    raise GenerationError("No se pudo construir la sopa de letras: prueba con una rejilla mayor o menos palabras.")
