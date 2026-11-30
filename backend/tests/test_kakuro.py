import pytest

from app.generators.puzzles.kakuro import find_runs, generate, solve_count


def check(out):
    grid = out["grid"]
    rows, cols = out["rows"], out["cols"]
    white = [[grid[r][c]["t"] == "w" for c in range(cols)] for r in range(rows)]
    runs = find_runs(white)
    sums = []
    for cr, cc, d, cells in runs:
        clue = grid[cr][cc]
        assert clue["t"] == "c", "cada bloque empieza tras una casilla de pista"
        s = clue["a" if d == "a" else "d"]
        digits = [grid[r][c]["v"] for r, c in cells]
        assert len(set(digits)) == len(digits), "sin dígitos repetidos en un bloque"
        assert all(1 <= x <= 9 for x in digits)
        assert sum(digits) == s, "las sumas son correctas"
        assert 2 <= len(cells) <= 9
        sums.append(s)
    n, _ = solve_count(white, sums, 2)
    assert n == 1, "solución única"


@pytest.mark.parametrize("difficulty", ["easy", "medium", "hard"])
@pytest.mark.parametrize("seed", range(1, 11))
def test_kakuro(difficulty, seed):
    check(generate({"rows": 8, "cols": 8, "difficulty": difficulty}, seed))


@pytest.mark.parametrize("seed", range(1, 4))
def test_kakuro_sizes(seed):
    check(generate({"rows": 6, "cols": 7, "difficulty": "easy"}, seed))
    check(generate({"rows": 10, "cols": 10, "difficulty": "medium"}, seed))


def test_deterministic():
    assert generate({"rows": 7, "cols": 7}, 3)["grid"] == generate({"rows": 7, "cols": 7}, 3)["grid"]
