"""Arrowword (autodefinido) generator.

Layout: row 0 and column 0 are clue cells. Interior cells are letters or clue cells.
A clue cell defines the across word starting at its right and/or the down word
starting below it (a cell that ends up defining nothing is drawn as a solid block).
Rules (tested):
  * every maximal run of 2+ letters, in both directions, is a dictionary word and
    is defined by the clue cell just before it;
  * no letter is isolated in both directions (the grid is complete);
  * no word is repeated.
Filled row-major with backtracking over a prefix trie, with incremental checks.
"""
from __future__ import annotations

import random

from app.core.rng import make_rng
from app.core.text import normalize_word
from app.generators.errors import GenerationError

CLUE = "#"


class Trie:
    __slots__ = ("children", "word")

    def __init__(self) -> None:
        self.children: dict[str, Trie] = {}
        self.word = False

    def add(self, w: str) -> None:
        node = self
        for ch in w:
            node = node.children.setdefault(ch, Trie())
        node.word = True

    def node(self, prefix: str):
        node = self
        for ch in prefix:
            node = node.children.get(ch)
            if node is None:
                return None
        return node


def parse_entries(raw) -> dict[str, str]:
    out: dict[str, str] = {}
    for e in raw:
        if isinstance(e, dict):
            w, clue = e.get("word", ""), e.get("clue", "")
        else:
            parts = str(e).split(";", 1)
            w, clue = parts[0], parts[1] if len(parts) > 1 else ""
        nw = normalize_word(w)
        if len(nw) >= 2 and clue.strip() and nw not in out:
            out[nw] = clue.strip()
    return out


class Filler:
    def __init__(self, rows: int, cols: int, words: dict[str, str], rng: random.Random, clue_bias: float):
        self.R, self.C = rows, cols
        self.rng = rng
        self.trie = Trie()
        for w in words:
            if len(w) <= max(rows, cols) - 1:
                self.trie.add(w)
        self.g = [[CLUE if r == 0 or c == 0 else None for c in range(cols)] for r in range(rows)]
        self.used: set[str] = set()
        self.forced: dict[tuple[int, int], int] = {}
        self.nodes = 0
        self.max_nodes = 25000
        self.clue_bias = clue_bias
        self.cells = [(r, c) for r in range(1, rows) for c in range(1, cols)]

    # --- helpers -------------------------------------------------------
    def left(self, r: int, c: int) -> str:
        k = c - 1
        s = []
        while self.g[r][k] != CLUE:
            s.append(self.g[r][k])
            k -= 1
        return "".join(reversed(s))

    def up(self, r: int, c: int) -> str:
        k = r - 1
        s = []
        while self.g[k][c] != CLUE:
            s.append(self.g[k][c])
            k -= 1
        return "".join(reversed(s))

    def is_new_word(self, w: str) -> bool:
        n = self.trie.node(w)
        return n is not None and n.word and w not in self.used

    def force(self, cell) -> None:
        self.forced[cell] = self.forced.get(cell, 0) + 1

    def unforce(self, cell) -> None:
        self.forced[cell] -= 1
        if not self.forced[cell]:
            del self.forced[cell]

    # --- search --------------------------------------------------------
    def fill(self) -> bool:
        return self.rec(0)

    def rec(self, k: int) -> bool:
        if k == len(self.cells):
            return True
        self.nodes += 1
        if self.nodes > self.max_nodes:
            return False
        r, c = self.cells[k]
        L, U = self.left(r, c), self.up(r, c)
        last_c, last_r = c == self.C - 1, r == self.R - 1
        ln, un = self.trie.node(L), self.trie.node(U)
        letters: list[str] = []
        if ln is not None and un is not None:
            letters = [ch for ch in ln.children if ch in un.children]
            self.rng.shuffle(letters)
        opts: list[str] = letters
        clue_allowed = (r, c) not in self.forced and not (last_r and last_c) and not (L == "" and U == "")
        if clue_allowed:
            # probability of trying the clue first grows with the run lengths
            p = self.clue_bias + 0.12 * max(len(L), len(U))
            pos = 0 if self.rng.random() < p else min(len(opts), 1 + int(self.rng.random() * 2))
            opts = opts[:pos] + [CLUE] + opts[pos:]
        for ch in opts:
            if ch == CLUE:
                if self.try_clue(r, c, L, U, k):
                    return True
            elif self.try_letter(r, c, ch, L, U, last_r, last_c, k):
                return True
        return False

    def try_clue(self, r, c, L, U, k) -> bool:
        added = []
        for w in (L, U):
            if len(w) >= 2:
                if not self.is_new_word(w) or w in added:
                    return False
                added.append(w)
        forced_now = []
        # letter to the left closes an across run of length 1 → needs a vertical word
        if len(L) == 1:
            if self.g[r - 1][c - 1] == CLUE:  # nothing above: must continue below
                if r + 1 >= self.R:
                    return False
                forced_now.append((r + 1, c - 1))
        # letter above closes a down run of length 1 → its across run must be 2+
        if len(U) == 1:
            ra = r - 1
            h = (self.g[ra][c - 1] != CLUE) or (c + 1 < self.C and self.g[ra][c + 1] != CLUE)
            if not h:
                return False
        self.g[r][c] = CLUE
        self.used.update(added)
        for f in forced_now:
            self.force(f)
        ok = self.rec(k + 1)
        if not ok:
            for f in forced_now:
                self.unforce(f)
            self.used.difference_update(added)
            self.g[r][c] = None
        return ok

    def try_letter(self, r, c, ch, L, U, last_r, last_c, k) -> bool:
        nl, nu = L + ch, U + ch
        added = []
        forced_now = []
        if last_c:
            if len(nl) >= 2:
                if not self.is_new_word(nl):
                    return False
                added.append(nl)
        if last_r:
            if len(nu) >= 2:
                if not self.is_new_word(nu) or nu in added:
                    return False
                added.append(nu)
        # isolation checks at the edges
        if last_c and len(nl) == 1:
            # across run is just this letter: need a vertical word
            if len(nu) == 1:
                if last_r:
                    return False
                forced_now.append((r + 1, c))
        if last_r and len(nu) == 1 and len(nl) == 1 and not last_c:
            forced_now.append((r, c + 1))
        self.g[r][c] = ch
        self.used.update(added)
        for f in forced_now:
            self.force(f)
        ok = self.rec(k + 1)
        if not ok:
            for f in forced_now:
                self.unforce(f)
            self.used.difference_update(added)
            self.g[r][c] = None
        return ok


def extract(grid: list[list[str]], words: dict[str, str]):
    R, C = len(grid), len(grid[0])
    clues: dict[tuple[int, int], list[dict]] = {}
    entries = []
    for r in range(R):
        for c in range(C):
            if grid[r][c] != CLUE:
                continue
            if c + 1 < C and grid[r][c + 1] != CLUE:
                k = c + 1
                while k < C and grid[r][k] != CLUE:
                    k += 1
                w = "".join(grid[r][c + 1 : k])
                if len(w) >= 2:
                    clues.setdefault((r, c), []).append({"dir": "right", "word": w, "text": words[w]})
                    entries.append(w)
            if r + 1 < R and grid[r + 1][c] != CLUE:
                k = r + 1
                while k < R and grid[k][c] != CLUE:
                    k += 1
                w = "".join(grid[j][c] for j in range(r + 1, k))
                if len(w) >= 2:
                    clues.setdefault((r, c), []).append({"dir": "down", "word": w, "text": words[w]})
                    entries.append(w)
    cells = []
    for r in range(R):
        row = []
        for c in range(C):
            if grid[r][c] == CLUE:
                row.append({"t": "clue", "clues": clues.get((r, c), [])})
            else:
                row.append({"t": "letter", "ch": grid[r][c]})
        cells.append(row)
    return cells, entries


def generate(params: dict, seed: int) -> dict:
    rows = max(5, min(14, int(params.get("rows", 9))))
    cols = max(5, min(14, int(params.get("cols", 8))))
    words = parse_entries(params.get("entries", []))
    if len(words) < 40:
        raise GenerationError("El autodefinido necesita un diccionario de pistas amplio (al menos 40 palabras, muchas cortas).")
    rng = make_rng(seed)
    best = None
    found = 0
    for attempt in range(200):
        f = Filler(rows, cols, words, random.Random(rng.random()), 0.06 + (attempt % 5) * 0.04)
        if f.fill():
            cells, entries = extract(f.g, words)
            blocks = sum(1 for row in cells for x in row if x["t"] == "clue" and not x["clues"]) - 1
            if best is None or blocks < best[0]:
                best = (blocks, cells, entries)
            found += 1
            # Deterministic: never stop on wall-clock time.
            if found >= 3:
                break
    if best:
        return {"rows": rows, "cols": cols, "cells": best[1], "words": best[2]}
    raise GenerationError("No se pudo rellenar el autodefinido con este diccionario; prueba un tamaño menor o un diccionario más amplio.")
