import pytest

from app.generators.puzzles.sudoku import Geometry, count_solutions, generate, logical_grade


def valid_solution(sol, size, br, bc):
    full = set(range(1, size + 1))
    for r in sol:
        assert set(r) == full
    for c in range(size):
        assert {sol[r][c] for r in range(size)} == full
    for r0 in range(0, size, br):
        for c0 in range(0, size, bc):
            assert {sol[r0 + i][c0 + j] for i in range(br) for j in range(bc)} == full


def check(out):
    size = out["size"]
    g = Geometry(size)
    flat = [v for row in out["puzzle"] for v in row]
    assert count_solutions(g, flat) == 1, "el sudoku debe tener solución única"
    valid_solution(out["solution"], size, out["boxRows"], out["boxCols"])
    for r in range(size):
        for c in range(size):
            v = out["puzzle"][r][c]
            assert v == 0 or v == out["solution"][r][c]
    assert out["clues"] == sum(1 for v in flat if v)


@pytest.mark.parametrize("size", [4, 6, 9])
@pytest.mark.parametrize("seed", range(1, 9))
def test_unique_all_sizes(size, seed):
    check(generate({"size": size, "difficulty": "medium"}, seed))


@pytest.mark.parametrize("seed", range(1, 11))
def test_easy_is_singles_only(seed):
    out = generate({"size": 9, "difficulty": "easy"}, seed)
    check(out)
    assert out["grade"] == 1
    assert out["clues"] >= 36


@pytest.mark.parametrize("seed", range(1, 6))
def test_hard_needs_more_than_singles(seed):
    out = generate({"size": 9, "difficulty": "hard"}, seed)
    check(out)
    assert out["grade"] >= 2
    assert out["clues"] < 36


@pytest.mark.parametrize("seed", range(1, 4))
def test_expert(seed):
    out = generate({"size": 9, "difficulty": "expert"}, seed)
    check(out)
    assert out["grade"] == 3


def test_difficulty_graded_by_clues():
    easy = [generate({"size": 9, "difficulty": "easy"}, s)["clues"] for s in range(1, 5)]
    hard = [generate({"size": 9, "difficulty": "hard"}, s)["clues"] for s in range(1, 5)]
    assert min(easy) > max(hard)


def test_grader_on_known_puzzle():
    g = Geometry(9)
    # a classic easy puzzle
    p = "530070000600195000098000060800060003400803001700020006060000280000419005000080079"
    flat = [int(ch) for ch in p]
    assert count_solutions(g, flat) == 1
    assert logical_grade(g, flat) == 1


def test_deterministic():
    assert generate({"size": 9}, 5)["puzzle"] == generate({"size": 9}, 5)["puzzle"]
