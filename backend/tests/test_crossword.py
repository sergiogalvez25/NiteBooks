from collections import deque
from pathlib import Path

import pytest

from app.generators.errors import GenerationError
from app.generators.puzzles.crossword import generate

CLUES = Path(__file__).resolve().parents[2] / "resources" / "clues"


def load(name):
    out = []
    for line in (CLUES / f"{name}.txt").read_text(encoding="utf-8").splitlines():
        if line.strip() and not line.startswith("#") and ";" in line:
            out.append(line)
    return out


def runs(cells):
    rows, cols = len(cells), len(cells[0])
    found = []
    for r in range(rows):
        c = 0
        while c < cols:
            if cells[r][c]:
                s = c
                while c < cols and cells[r][c]:
                    c += 1
                if c - s >= 2:
                    found.append(("A", r, s, "".join(cells[r][s:c])))
            else:
                c += 1
    for c in range(cols):
        r = 0
        while r < rows:
            if cells[r][c]:
                s = r
                while r < rows and cells[r][c]:
                    r += 1
                if r - s >= 2:
                    found.append(("D", s, c, "".join(cells[k][c] for k in range(s, r))))
            else:
                r += 1
    return found


@pytest.mark.parametrize("seed", range(1, 26))
def test_crossword_valid(seed):
    out = generate({"entries": load("general"), "maxSize": 13, "wordCount": 12}, seed)
    cells = out["cells"]
    letters = [(r, c) for r in range(out["rows"]) for c in range(out["cols"]) if cells[r][c]]
    # connected
    seen = {letters[0]}
    q = deque([letters[0]])
    while q:
        r, c = q.popleft()
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nb = (r + dr, c + dc)
            if nb in set(letters) and nb not in seen:
                seen.add(nb)
                q.append(nb)
    assert len(seen) == len(letters), "la rejilla debe estar conectada"
    # every run is exactly a placed word with its clue, horizontal or vertical
    placed = {("A", w["row"], w["col"], w["word"]) for w in out["across"]} | {("D", w["row"], w["col"], w["word"]) for w in out["down"]}
    assert set(runs(cells)) == placed
    for w in out["across"] + out["down"]:
        assert w["clue"]
    # numbering is row-major and consistent
    nums = out["numbers"]
    assert [n["num"] for n in nums] == list(range(1, len(nums) + 1))
    assert [(n["row"], n["col"]) for n in nums] == sorted((n["row"], n["col"]) for n in nums)
    pos = {(n["row"], n["col"]): n["num"] for n in nums}
    for w in out["across"] + out["down"]:
        assert pos[(w["row"], w["col"])] == w["num"]
    assert out["rows"] <= 13 and out["cols"] <= 13
    assert len(out["across"]) + len(out["down"]) >= 8


def test_too_few_words():
    with pytest.raises(GenerationError):
        generate({"entries": ["sol;Astro rey"]}, 1)
