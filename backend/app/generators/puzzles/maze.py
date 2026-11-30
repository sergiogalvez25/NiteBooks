"""Maze generator: rectangular or circular (theta), recursive backtracker or Prim.

Mazes are perfect (spanning trees), so the path between entrance and exit is unique.
Output is SVG path data in a local coordinate system (viewBox) for walls and solution.
"""
from __future__ import annotations

import math
import random
from collections import deque

from app.core.rng import make_rng
from app.generators.errors import GenerationError

UNIT = 10.0


def carve(n_cells: int, neighbors: list[list[int]], algorithm: str, rng: random.Random, start: int = 0) -> set[frozenset]:
    """Spanning tree over the cell graph; returns the set of open passages."""
    passages: set[frozenset] = set()
    visited = [False] * n_cells
    if algorithm == "prim":
        visited[start] = True
        frontier = [(start, nb) for nb in neighbors[start]]
        while frontier:
            idx = rng.randrange(len(frontier))
            frontier[idx], frontier[-1] = frontier[-1], frontier[idx]
            a, b = frontier.pop()
            if visited[b]:
                continue
            visited[b] = True
            passages.add(frozenset((a, b)))
            frontier.extend((b, nb) for nb in neighbors[b] if not visited[nb])
    else:
        stack = [start]
        visited[start] = True
        while stack:
            cur = stack[-1]
            opts = [nb for nb in neighbors[cur] if not visited[nb]]
            if not opts:
                stack.pop()
                continue
            nb = rng.choice(opts)
            visited[nb] = True
            passages.add(frozenset((cur, nb)))
            stack.append(nb)
    if not all(visited):
        raise GenerationError("El laberinto no quedó conectado.")
    return passages


def solve(n_cells: int, passages: set[frozenset], start: int, end: int) -> list[int]:
    adj: list[list[int]] = [[] for _ in range(n_cells)]
    for p in passages:
        a, b = tuple(p)
        adj[a].append(b)
        adj[b].append(a)
    prev = {start: -1}
    q = deque([start])
    while q:
        cur = q.popleft()
        if cur == end:
            break
        for nb in adj[cur]:
            if nb not in prev:
                prev[nb] = cur
                q.append(nb)
    path = [end]
    while path[-1] != start:
        path.append(prev[path[-1]])
    return path[::-1]


def _f(v: float) -> str:
    return f"{v:.2f}".rstrip("0").rstrip(".")


def rect_maze(rows: int, cols: int, algorithm: str, rng: random.Random) -> dict:
    n = rows * cols
    neighbors: list[list[int]] = [[] for _ in range(n)]
    for r in range(rows):
        for c in range(cols):
            i = r * cols + c
            if r > 0:
                neighbors[i].append(i - cols)
            if r < rows - 1:
                neighbors[i].append(i + cols)
            if c > 0:
                neighbors[i].append(i - 1)
            if c < cols - 1:
                neighbors[i].append(i + 1)
    passages = carve(n, neighbors, algorithm, rng, rng.randrange(n))
    entry_c = rng.randrange(cols)
    exit_c = rng.randrange(cols)
    start, end = entry_c, (rows - 1) * cols + exit_c
    path = solve(n, passages, start, end)

    d: list[str] = []
    W, H = cols * UNIT, rows * UNIT
    # Outer border with gaps at entrance (top) and exit (bottom).
    d.append(f"M0 0H{_f(entry_c * UNIT)}M{_f((entry_c + 1) * UNIT)} 0H{_f(W)}V{_f(H)}")
    d.append(f"H{_f((exit_c + 1) * UNIT)}M{_f(exit_c * UNIT)} {_f(H)}H0V0")
    for r in range(rows):
        for c in range(cols):
            i = r * cols + c
            x, y = c * UNIT, r * UNIT
            if c < cols - 1 and frozenset((i, i + 1)) not in passages:
                d.append(f"M{_f(x + UNIT)} {_f(y)}V{_f(y + UNIT)}")
            if r < rows - 1 and frozenset((i, i + cols)) not in passages:
                d.append(f"M{_f(x)} {_f(y + UNIT)}H{_f(x + UNIT)}")
    pts = [((i % cols + 0.5) * UNIT, (i // cols + 0.5) * UNIT) for i in path]
    sol = f"M{_f(pts[0][0])} {_f(-UNIT * 0.6)}" + "".join(f"L{_f(x)} {_f(y)}" for x, y in pts) + f"L{_f(pts[-1][0])} {_f(H + UNIT * 0.6)}"
    return {
        "shape": "rect",
        "rows": rows,
        "cols": cols,
        "viewBox": [0, -UNIT, W, H + 2 * UNIT],
        "walls": "".join(d),
        "solution": sol,
        "entrance": {"x": (entry_c + 0.5) * UNIT, "y": -UNIT * 0.15, "dir": "down"},
        "exit": {"x": (exit_c + 0.5) * UNIT, "y": H + UNIT * 0.15, "dir": "down"},
        "cells": n,
        "passages": [sorted(p) for p in passages],
        "path": path,
        "start": start,
        "end": end,
    }


def circular_maze(rings: int, algorithm: str, rng: random.Random) -> dict:
    """Theta maze. Ring 0 is the centre cell; ring k has counts[k] cells."""
    counts = [1]
    for k in range(1, rings + 1):
        prev = counts[-1] if k > 1 else 6
        circumference = 2 * math.pi * k
        cnt = prev if k > 1 else 6
        while circumference / cnt > 1.8:
            cnt *= 2
        counts.append(cnt)
    offsets = [0]
    for c in counts[:-1]:
        offsets.append(offsets[-1] + c)
    n = offsets[-1] + counts[-1]

    def idx(k: int, j: int) -> int:
        return offsets[k] + (j % counts[k])

    neighbors: list[list[int]] = [[] for _ in range(n)]

    def link(a: int, b: int) -> None:
        if b not in neighbors[a]:
            neighbors[a].append(b)
            neighbors[b].append(a)

    for k in range(1, rings + 1):
        for j in range(counts[k]):
            a = idx(k, j)
            link(a, idx(k, j + 1))
            if k == 1:
                link(a, 0)
            else:
                ratio = counts[k] // counts[k - 1]
                link(a, idx(k - 1, j // ratio))
    passages = carve(n, neighbors, algorithm, rng, 0)
    exit_j = rng.randrange(counts[rings])
    end = idx(rings, exit_j)
    path = solve(n, passages, 0, end)

    R = (rings + 1) * UNIT
    cx = cy = R
    d: list[str] = []

    def pol(r: float, a: float) -> tuple[float, float]:
        return cx + r * math.cos(a), cy + r * math.sin(a)

    def arc(r: float, a0: float, a1: float) -> str:
        x0, y0 = pol(r, a0)
        x1, y1 = pol(r, a1)
        large = 1 if a1 - a0 > math.pi else 0
        return f"M{_f(x0)} {_f(y0)}A{_f(r)} {_f(r)} 0 {large} 1 {_f(x1)} {_f(y1)}"

    for k in range(1, rings + 1):
        cnt = counts[k]
        step = 2 * math.pi / cnt
        r_in, r_out = k * UNIT, (k + 1) * UNIT
        for j in range(cnt):
            a0, a1 = j * step, (j + 1) * step
            a = idx(k, j)
            inner = 0 if k == 1 else idx(k - 1, j // (cnt // counts[k - 1]))
            if frozenset((a, inner)) not in passages:
                d.append(arc(r_in, a0, a1))
            if frozenset((a, idx(k, j + 1))) not in passages:
                x0, y0 = pol(r_in, a1)
                x1, y1 = pol(r_out, a1)
                d.append(f"M{_f(x0)} {_f(y0)}L{_f(x1)} {_f(y1)}")
            if k == rings and j != exit_j:
                d.append(arc(r_out, a0, a1))

    def center(i: int) -> tuple[float, float, int, int]:
        if i == 0:
            return cx, cy, 0, 0
        k = next(k for k in range(rings, 0, -1) if i >= offsets[k])
        j = i - offsets[k]
        a = (j + 0.5) * 2 * math.pi / counts[k]
        x, y = pol((k + 0.5) * UNIT, a)
        return x, y, k, j

    sol_parts = [f"M{_f(cx)} {_f(cy)}"]
    for prev_i, i in zip(path, path[1:]):
        _, _, k0, _ = center(prev_i)
        x, y, k, j = center(i)
        if k0 == k and k > 0:
            r = (k + 0.5) * UNIT
            # same ring: short arc; sweep depends on direction
            pj = prev_i - offsets[k]
            forward = (j - pj) % counts[k] == 1
            sol_parts.append(f"A{_f(r)} {_f(r)} 0 0 {1 if forward else 0} {_f(x)} {_f(y)}")
        else:
            sol_parts.append(f"L{_f(x)} {_f(y)}")
    ex, ey = pol(R + UNIT * 0.7, (exit_j + 0.5) * 2 * math.pi / counts[rings])
    sol_parts.append(f"L{_f(ex)} {_f(ey)}")
    return {
        "shape": "circular",
        "rings": rings,
        "viewBox": [-UNIT, -UNIT, 2 * R + 2 * UNIT, 2 * R + 2 * UNIT],
        "walls": "".join(d),
        "solution": "".join(sol_parts),
        "entrance": {"x": cx, "y": cy, "dir": "center"},
        "exit": {"x": ex, "y": ey, "dir": "out"},
        "cells": n,
        "passages": [sorted(p) for p in passages],
        "path": path,
        "start": 0,
        "end": end,
        "neighbors": neighbors,
    }


def generate(params: dict, seed: int) -> dict:
    rng = make_rng(seed)
    algorithm = "prim" if params.get("algorithm") == "prim" else "backtracker"
    if params.get("shape") == "circular":
        rings = max(3, min(30, int(params.get("rings", 10))))
        out = circular_maze(rings, algorithm, rng)
    else:
        rows = max(4, min(80, int(params.get("rows", 18))))
        cols = max(4, min(80, int(params.get("cols", 14))))
        out = rect_maze(rows, cols, algorithm, rng)
    out["algorithm"] = algorithm
    out.pop("neighbors", None)
    return out
