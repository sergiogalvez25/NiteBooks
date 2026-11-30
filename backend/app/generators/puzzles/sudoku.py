"""Sudoku generator (4×4, 6×6, 9×9) with unique solution and graded difficulty.

Difficulty = clue count + techniques needed by a logical solver:
  grade 1: naked/hidden singles
  grade 2: + naked pairs, pointing pairs, box/line reduction
  grade 3: not solvable with the above (needs advanced techniques or trial)
easy → grade 1, many clues; medium → grade 1, fewer clues;
hard → grade 2; expert → grade 3 (only enforced on 9×9).
"""
from __future__ import annotations

import random

from app.core.rng import make_rng
from app.generators.errors import GenerationError

BOXES = {4: (2, 2), 6: (2, 3), 9: (3, 3)}

# Minimum clues per size/difficulty (removal stops there).
MIN_CLUES = {
    4: {"easy": 9, "medium": 7, "hard": 6, "expert": 5},
    6: {"easy": 18, "medium": 15, "hard": 13, "expert": 11},
    9: {"easy": 36, "medium": 30, "hard": 25, "expert": 22},
}
TARGET_GRADE = {"easy": 1, "medium": 1, "hard": 2, "expert": 3}


class Geometry:
    def __init__(self, n: int):
        self.n = n
        self.br, self.bc = BOXES[n]
        self.cells = n * n
        self.full = (1 << n) - 1
        self.units: list[list[int]] = []
        for r in range(n):
            self.units.append([r * n + c for c in range(n)])
        for c in range(n):
            self.units.append([r * n + c for r in range(n)])
        for br in range(0, n, self.br):
            for bc in range(0, n, self.bc):
                self.units.append([(br + i) * n + (bc + j) for i in range(self.br) for j in range(self.bc)])
        self.rows = self.units[:n]
        self.cols = self.units[n : 2 * n]
        self.boxes = self.units[2 * n :]
        self.peers: list[set[int]] = [set() for _ in range(self.cells)]
        self.cell_units: list[list[list[int]]] = [[] for _ in range(self.cells)]
        for u in self.units:
            for i in u:
                self.peers[i].update(u)
                self.cell_units[i].append(u)
        for i in range(self.cells):
            self.peers[i].discard(i)


def _bits(m: int) -> list[int]:
    out = []
    d = 1
    while m:
        if m & 1:
            out.append(d)
        m >>= 1
        d += 1
    return out


def _popcount(m: int) -> int:
    return bin(m).count("1")


def count_solutions(g: Geometry, grid: list[int], limit: int = 2) -> int:
    """Count solutions up to `limit` (DFS with MRV)."""
    grid = grid[:]
    n = g.n
    row_m = [0] * n
    col_m = [0] * n
    box_m = [0] * n
    box_of = [0] * g.cells
    for bi, b in enumerate(g.boxes):
        for i in b:
            box_of[i] = bi
    for i, v in enumerate(grid):
        if v:
            bit = 1 << (v - 1)
            r, c = divmod(i, n)
            if row_m[r] & bit or col_m[c] & bit or box_m[box_of[i]] & bit:
                return 0
            row_m[r] |= bit
            col_m[c] |= bit
            box_m[box_of[i]] |= bit
    empties = [i for i, v in enumerate(grid) if not v]
    count = 0

    def rec() -> bool:
        nonlocal count
        best = -1
        best_mask = 0
        best_n = 99
        for i in empties:
            if grid[i]:
                continue
            r, c = divmod(i, n)
            m = g.full & ~(row_m[r] | col_m[c] | box_m[box_of[i]])
            k = _popcount(m)
            if k < best_n:
                best, best_mask, best_n = i, m, k
                if k <= 1:
                    break
        if best < 0:
            count += 1
            return count >= limit
        if best_n == 0:
            return False
        r, c = divmod(best, n)
        b = box_of[best]
        m = best_mask
        while m:
            bit = m & -m
            m ^= bit
            grid[best] = bit.bit_length()
            row_m[r] |= bit
            col_m[c] |= bit
            box_m[b] |= bit
            if rec():
                return True
            row_m[r] ^= bit
            col_m[c] ^= bit
            box_m[b] ^= bit
            grid[best] = 0
        return False

    rec()
    return count


def full_grid(g: Geometry, rng: random.Random) -> list[int]:
    grid = [0] * g.cells
    n = g.n

    def candidates(i: int) -> list[int]:
        used = {grid[p] for p in g.peers[i]}
        cs = [d for d in range(1, n + 1) if d not in used]
        rng.shuffle(cs)
        return cs

    def rec(i: int) -> bool:
        if i == g.cells:
            return True
        for d in candidates(i):
            grid[i] = d
            if rec(i + 1):
                return True
        grid[i] = 0
        return False

    rec(0)
    return grid


def logical_grade(g: Geometry, grid: list[int]) -> int:
    """1 = singles suffice, 2 = needs pairs/pointing, 3 = unsolved by these techniques."""
    n = g.n
    cand = [0] * g.cells
    values = grid[:]
    for i in range(g.cells):
        if values[i]:
            cand[i] = 1 << (values[i] - 1)
        else:
            m = g.full
            for p in g.peers[i]:
                if values[p]:
                    m &= ~(1 << (values[p] - 1))
            cand[i] = m

    def assign(i: int, d: int) -> None:
        values[i] = d
        bit = 1 << (d - 1)
        cand[i] = bit
        for p in g.peers[i]:
            if not values[p]:
                cand[p] &= ~bit

    def singles() -> bool:
        progress = False
        changed = True
        while changed:
            changed = False
            for i in range(g.cells):
                if not values[i]:
                    if cand[i] == 0:
                        return progress
                    if cand[i] & (cand[i] - 1) == 0:
                        assign(i, cand[i].bit_length())
                        changed = progress = True
            for u in g.units:
                for d in range(1, n + 1):
                    bit = 1 << (d - 1)
                    if any(values[i] == d for i in u):
                        continue
                    spots = [i for i in u if not values[i] and cand[i] & bit]
                    if len(spots) == 1:
                        assign(spots[0], d)
                        changed = progress = True
        return progress

    def pairs_and_pointing() -> bool:
        progress = False
        # naked pairs
        for u in g.units:
            twos: dict[int, list[int]] = {}
            for i in u:
                if not values[i] and _popcount(cand[i]) == 2:
                    twos.setdefault(cand[i], []).append(i)
            for m, cells in twos.items():
                if len(cells) == 2:
                    for i in u:
                        if i not in cells and not values[i] and cand[i] & m:
                            cand[i] &= ~m
                            progress = True
        # pointing (box → line) and box/line reduction (line → box)
        for b in g.boxes:
            bset = set(b)
            for d in range(1, n + 1):
                bit = 1 << (d - 1)
                spots = [i for i in b if not values[i] and cand[i] & bit]
                if len(spots) < 2:
                    continue
                rows = {i // n for i in spots}
                cols = {i % n for i in spots}
                if len(rows) == 1:
                    for i in g.rows[rows.pop()]:
                        if i not in bset and not values[i] and cand[i] & bit:
                            cand[i] &= ~bit
                            progress = True
                if len(cols) == 1:
                    for i in g.cols[cols.pop()]:
                        if i not in bset and not values[i] and cand[i] & bit:
                            cand[i] &= ~bit
                            progress = True
        for line in g.rows + g.cols:
            for d in range(1, n + 1):
                bit = 1 << (d - 1)
                spots = [i for i in line if not values[i] and cand[i] & bit]
                if len(spots) < 2:
                    continue
                boxes = {next(bi for bi, b in enumerate(g.boxes) if i in b) for i in spots}
                if len(boxes) == 1:
                    lset = set(line)
                    for i in g.boxes[boxes.pop()]:
                        if i not in lset and not values[i] and cand[i] & bit:
                            cand[i] &= ~bit
                            progress = True
        return progress

    grade = 1
    while True:
        singles()
        if all(values):
            return grade
        if any(not values[i] and cand[i] == 0 for i in range(g.cells)):
            return 3
        if pairs_and_pointing():
            grade = 2
            continue
        return 3


def _to_rows(g: Geometry, flat: list[int]) -> list[list[int]]:
    return [flat[r * g.n : (r + 1) * g.n] for r in range(g.n)]


def generate(params: dict, seed: int) -> dict:
    size = int(params.get("size", 9))
    if size not in BOXES:
        raise GenerationError("Tamaño de sudoku no válido (4, 6 o 9).")
    difficulty = params.get("difficulty", "medium")
    if difficulty not in TARGET_GRADE:
        difficulty = "medium"
    g = Geometry(size)
    rng = make_rng(seed)
    min_clues = MIN_CLUES[size][difficulty]
    target = TARGET_GRADE[difficulty] if size == 9 else 1
    max_grade = target
    best = None
    for attempt in range(40 if size == 9 else 10):
        solution = full_grid(g, rng)
        puzzle = solution[:]
        order = list(range(g.cells))
        rng.shuffle(order)
        clues = g.cells
        for i in order:
            if clues <= min_clues:
                break
            keep = puzzle[i]
            puzzle[i] = 0
            if count_solutions(g, puzzle) != 1 or (max_grade < 3 and logical_grade(g, puzzle) > max_grade):
                puzzle[i] = keep
            else:
                clues -= 1
        grade = logical_grade(g, puzzle)
        candidate = (abs(grade - target), clues, puzzle, solution, grade)
        if best is None or candidate[:2] < best[:2]:
            best = candidate
        if grade == target and (difficulty not in ("easy",) or clues >= min_clues):
            break
    _, clues, puzzle, solution, grade = best
    warnings = []
    if size == 9 and grade != target:
        warnings.append("No se alcanzó exactamente la dificultad pedida; se usa la más cercana.")
    return {
        "size": size,
        "boxRows": g.br,
        "boxCols": g.bc,
        "puzzle": _to_rows(g, puzzle),
        "solution": _to_rows(g, solution),
        "clues": clues,
        "difficulty": difficulty,
        "grade": grade,
        "warnings": warnings,
    }
