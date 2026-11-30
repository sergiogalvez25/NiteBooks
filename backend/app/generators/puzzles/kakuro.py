"""Kakuro generator with unique solution.

Grid includes the first row and column (clue cells). A white cell belongs to one
horizontal and one vertical run, each of 2..max_run cells. Digits 1-9, no repeats
in a run, clues are run sums. Uniqueness is checked with a solver; ambiguous
cells are turned black (when the pattern allows) and the grid is refilled.
"""
from __future__ import annotations

import itertools
import random
from functools import lru_cache

from app.core.rng import make_rng
from app.generators.errors import GenerationError

MAX_RUN = {"easy": 4, "medium": 5, "hard": 6, "expert": 7}
BLACK_DENSITY = {"easy": 0.34, "medium": 0.28, "hard": 0.24, "expert": 0.2}


@lru_cache(maxsize=None)
def combos(length: int, total: int) -> tuple[int, ...]:
    """Bitmasks (bits 1..9) of digit sets of `length` digits summing to `total`."""
    out = []
    for c in itertools.combinations(range(1, 10), length):
        if sum(c) == total:
            m = 0
            for d in c:
                m |= 1 << d
            out.append(m)
    return tuple(out)


def find_runs(white: list[list[bool]]):
    rows, cols = len(white), len(white[0])
    runs = []  # (clue_r, clue_c, 'a'|'d', cells)
    for r in range(rows):
        c = 0
        while c < cols:
            if white[r][c]:
                s = c
                while c < cols and white[r][c]:
                    c += 1
                runs.append((r, s - 1, "a", [(r, k) for k in range(s, c)]))
            else:
                c += 1
    for c in range(cols):
        r = 0
        while r < rows:
            if white[r][c]:
                s = r
                while r < rows and white[r][c]:
                    r += 1
                runs.append((s - 1, c, "d", [(k, c) for k in range(s, r)]))
            else:
                r += 1
    return runs


def pattern_ok(white, max_run) -> bool:
    runs = find_runs(white)
    if not runs:
        return False
    if any(len(cells) < 2 or len(cells) > max_run for *_, cells in runs):
        return False
    # connectivity of white cells
    cells = [(r, c) for r in range(len(white)) for c in range(len(white[0])) if white[r][c]]
    seen = {cells[0]}
    stack = [cells[0]]
    while stack:
        r, c = stack.pop()
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nb = (r + dr, c + dc)
            if 0 <= nb[0] < len(white) and 0 <= nb[1] < len(white[0]) and white[nb[0]][nb[1]] and nb not in seen:
                seen.add(nb)
                stack.append(nb)
    return len(seen) == len(cells)


def make_pattern(rows: int, cols: int, max_run: int, density: float, rng: random.Random):
    for _ in range(400):
        white = [[r > 0 and c > 0 for c in range(cols)] for r in range(rows)]
        interior = [(r, c) for r in range(1, rows) for c in range(1, cols)]
        rng.shuffle(interior)
        target = int(len(interior) * density)
        blacks = 0
        for r, c in interior:
            if blacks >= target:
                break
            # 180° symmetry for a classic look
            r2, c2 = rows - r, cols - c
            if not (1 <= r2 < rows and 1 <= c2 < cols):
                r2, c2 = r, c
            white[r][c] = False
            white[r2][c2] = False
            blacks += 1 if (r, c) == (r2, c2) else 2
        # fix: break long runs / remove lonely cells greedily
        for _ in range(rows * cols):
            bad = None
            for cr, cc, _d, cells in find_runs(white):
                if len(cells) > max_run:
                    bad = cells[len(cells) // 2 + rng.randrange(-1, 2) if len(cells) > 3 else len(cells) // 2]
                    break
                if len(cells) == 1:
                    bad = cells[0]
                    break
            if bad is None:
                break
            white[bad[0]][bad[1]] = False
        if pattern_ok(white, max_run):
            return white
    raise GenerationError("No se pudo crear el patrón del kakuro; prueba otro tamaño.")


def fill(white, rng: random.Random):
    rows, cols = len(white), len(white[0])
    cells = [(r, c) for r in range(rows) for c in range(cols) if white[r][c]]
    run_of: dict[tuple[int, int], list[int]] = {}
    runs = find_runs(white)
    for i, (*_, rc) in enumerate(runs):
        for cell in rc:
            run_of.setdefault(cell, []).append(i)
    used = [0] * len(runs)
    val: dict[tuple[int, int], int] = {}
    # Each run leans to low or high digits: extreme sums have few digit
    # combinations, which makes a unique solution far more likely.
    polarity = [rng.choice((-1, 1)) for _ in runs]
    budget = [20000]

    def rec(k: int) -> bool:
        if k == len(cells):
            return True
        budget[0] -= 1
        if budget[0] < 0:
            return False
        cell = cells[k]
        a, b = run_of[cell]
        lean = polarity[a] + polarity[b]
        digits = sorted(range(1, 10), key=lambda d: lean * d + rng.random() * 5)
        for d in digits:
            bit = 1 << d
            if used[a] & bit or used[b] & bit:
                continue
            used[a] |= bit
            used[b] |= bit
            val[cell] = d
            if rec(k + 1):
                return True
            used[a] ^= bit
            used[b] ^= bit
        val.pop(cell, None)
        return False

    if not rec(0):
        return None
    return val


def solve_count(white, sums: list[int], limit: int = 2, want_solutions: bool = False):
    """Count solutions (up to limit). Returns (count, solutions)."""
    runs = find_runs(white)
    cells = sorted({cell for *_, rc in runs for cell in rc})
    run_of: dict[tuple[int, int], list[int]] = {c: [] for c in cells}
    for i, (*_, rc) in enumerate(runs):
        for cell in rc:
            run_of[cell].append(i)
    run_cells = [rc for *_, rc in runs]
    allowed = []
    for i, rc in enumerate(run_cells):
        cs = combos(len(rc), sums[i])
        m = 0
        for x in cs:
            m |= x
        allowed.append((cs, m))
    val: dict[tuple[int, int], int] = {}
    used = [0] * len(runs)
    filled = [0] * len(runs)
    count = 0
    sols = []

    cache: dict[tuple[int, int], int] = {}

    def run_mask(ri: int, u: int) -> int:
        key = (ri, u)
        m = cache.get(key)
        if m is None:
            m = 0
            for x in allowed[ri][0]:
                if x & u == u:
                    m |= x & ~u
            cache[key] = m
        return m

    def cand(cell) -> int:
        m = 0x3FE
        for ri in run_of[cell]:
            m &= run_mask(ri, used[ri])
        return m

    def rec() -> bool:
        nonlocal count
        best, best_m, best_n = None, 0, 99
        for cell in cells:
            if cell in val:
                continue
            m = cand(cell)
            n = bin(m).count("1")
            if n < best_n:
                best, best_m, best_n = cell, m, n
                if n <= 1:
                    break
        if best is None:
            count += 1
            if want_solutions:
                sols.append(dict(val))
            return count >= limit
        if best_n == 0:
            return False
        m = best_m
        while m:
            bit = m & -m
            m ^= bit
            d = bit.bit_length() - 1
            val[best] = d
            ok = True
            for ri in run_of[best]:
                used[ri] |= bit
                filled[ri] += 1
            for ri in run_of[best]:
                if filled[ri] == len(run_cells[ri]):
                    if sum(val[c] for c in run_cells[ri]) != sums[ri]:
                        ok = False
            if ok and rec():
                return True
            for ri in run_of[best]:
                used[ri] ^= bit
                filled[ri] -= 1
            del val[best]
        return False

    rec()
    return count, sols


def generate(params: dict, seed: int) -> dict:
    rng = make_rng(seed)
    rows = max(5, min(14, int(params.get("rows", 8))))
    cols = max(5, min(14, int(params.get("cols", 8))))
    difficulty = params.get("difficulty", "medium")
    max_run = MAX_RUN.get(difficulty, 5)
    density = BLACK_DENSITY.get(difficulty, 0.28)
    for _ in range(60):
        white = make_pattern(rows, cols, max_run, density, rng)
        for _fix in range(25):
            val = fill(white, rng)
            if val is None:
                break
            runs = find_runs(white)
            sums = [sum(val[c] for c in rc) for *_, rc in runs]
            n, sols = solve_count(white, sums, 2, want_solutions=True)
            if n == 1:
                return _output(white, val, runs, sums, difficulty)
            # Black out a cell where two solutions differ, if the pattern stays valid.
            diff = [c for c in sols[0] if sols[0][c] != sols[1][c]] if len(sols) > 1 else []
            rng.shuffle(diff)
            changed = False
            for r, c in diff:
                white[r][c] = False
                if pattern_ok(white, max_run):
                    changed = True
                    break
                white[r][c] = True
            if not changed:
                continue
    raise GenerationError("No se pudo generar un kakuro con solución única; prueba otra semilla o tamaño.")


def _output(white, val, runs, sums, difficulty):
    rows, cols = len(white), len(white[0])
    grid: list[list] = [[None] * cols for _ in range(rows)]
    for r in range(rows):
        for c in range(cols):
            if white[r][c]:
                grid[r][c] = {"t": "w", "v": val[(r, c)]}
    for (cr, cc, d, _cells), s in zip(runs, sums):
        cell = grid[cr][cc] or {"t": "c"}
        cell["a" if d == "a" else "d"] = s
        grid[cr][cc] = cell
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] is None:
                grid[r][c] = {"t": "b"}
    return {"rows": rows, "cols": cols, "grid": grid, "difficulty": difficulty}
