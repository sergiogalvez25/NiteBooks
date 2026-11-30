from collections import deque

import pytest

from app.generators.puzzles.maze import generate


def graph(out):
    adj = {}
    for a, b in out["passages"]:
        adj.setdefault(a, set()).add(b)
        adj.setdefault(b, set()).add(a)
    return adj


def count_paths(adj, start, end, n):
    """In a tree there is exactly one simple path: check tree property + reachability."""
    edges = sum(len(v) for v in adj.values()) // 2
    assert edges == n - 1, "un laberinto perfecto es un árbol (aristas = celdas - 1)"
    seen = {start}
    q = deque([start])
    while q:
        cur = q.popleft()
        for nb in adj.get(cur, ()):
            if nb not in seen:
                seen.add(nb)
                q.append(nb)
    assert len(seen) == n, "todas las celdas son alcanzables"
    return end in seen


@pytest.mark.parametrize("algorithm", ["backtracker", "prim"])
@pytest.mark.parametrize("seed", range(1, 16))
def test_rect_unique_path(algorithm, seed):
    out = generate({"shape": "rect", "rows": 12 + seed % 5, "cols": 9 + seed % 4, "algorithm": algorithm}, seed)
    adj = graph(out)
    assert count_paths(adj, out["start"], out["end"], out["cells"])
    path = out["path"]
    assert path[0] == out["start"] and path[-1] == out["end"]
    assert len(set(path)) == len(path)
    for a, b in zip(path, path[1:]):
        assert b in adj[a], "la solución sigue pasillos abiertos"
    assert out["walls"].startswith("M") and out["solution"].startswith("M")


@pytest.mark.parametrize("algorithm", ["backtracker", "prim"])
@pytest.mark.parametrize("seed", range(1, 11))
def test_circular_unique_path(algorithm, seed):
    out = generate({"shape": "circular", "rings": 5 + seed % 6, "algorithm": algorithm}, seed)
    adj = graph(out)
    assert count_paths(adj, out["start"], out["end"], out["cells"])
    for a, b in zip(out["path"], out["path"][1:]):
        assert b in adj[a]


def test_deterministic_and_algorithms_differ():
    a = generate({"rows": 10, "cols": 10}, 7)
    b = generate({"rows": 10, "cols": 10}, 7)
    c = generate({"rows": 10, "cols": 10, "algorithm": "prim"}, 7)
    assert a["walls"] == b["walls"]
    assert a["walls"] != c["walls"]
