from pathlib import Path

import pytest

from app.generators.puzzles.arrowword import generate, parse_entries

CLUES = Path(__file__).resolve().parents[2] / "resources" / "clues" / "general.txt"
ENTRIES = [l for l in CLUES.read_text(encoding="utf-8").splitlines() if l.strip() and not l.startswith("#")]
DICT = parse_entries(ENTRIES)


def check(out):
    R, C = out["rows"], out["cols"]
    cells = out["cells"]
    letter = lambda r, c: cells[r][c]["t"] == "letter"
    # row 0 and column 0 are clue cells; grid is complete (no empty cells)
    assert all(cells[0][c]["t"] == "clue" for c in range(C))
    assert all(cells[r][0]["t"] == "clue" for r in range(R))
    for r in range(R):
        for c in range(C):
            assert cells[r][c]["t"] in ("clue", "letter")
            if letter(r, c):
                assert len(cells[r][c]["ch"]) == 1
    defined = set()
    used = []
    for r in range(R):
        for c in range(C):
            if cells[r][c]["t"] != "clue":
                continue
            for cl in cells[r][c]["clues"]:
                dr, dc = (0, 1) if cl["dir"] == "right" else (1, 0)
                rr, cc, w = r + dr, c + dc, ""
                while 0 <= rr < R and 0 <= cc < C and letter(rr, cc):
                    w += cells[rr][cc]["ch"]
                    defined.add((cl["dir"], rr, cc))
                    rr, cc = rr + dr, cc + dc
                assert w == cl["word"], "la pista apunta a la palabra"
                assert w in DICT and DICT[w] == cl["text"], "palabra y pista del diccionario"
                used.append(w)
    assert len(used) == len(set(used)), "sin palabras repetidas"
    # every letter is covered by at least one defined word; every 2+ run is defined
    for r in range(R):
        for c in range(C):
            if not letter(r, c):
                continue
            h = ("right", r, c) in defined
            v = ("down", r, c) in defined
            assert h or v, f"letra aislada en {(r, c)}"
            run_h = (c > 0 and letter(r, c - 1)) or (c + 1 < C and letter(r, c + 1))
            run_v = (r > 0 and letter(r - 1, c)) or (r + 1 < R and letter(r + 1, c))
            assert h == run_h and v == run_v


@pytest.mark.parametrize("seed", range(1, 16))
def test_arrowword_9x8(seed):
    check(generate({"rows": 9, "cols": 8, "entries": ENTRIES}, seed))


@pytest.mark.parametrize("seed", range(1, 6))
def test_arrowword_sizes(seed):
    check(generate({"rows": 7, "cols": 7, "entries": ENTRIES}, seed))
    check(generate({"rows": 11, "cols": 9, "entries": ENTRIES}, seed))
