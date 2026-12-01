import pytest

from app.core.text import normalize_word
from app.generators.errors import GenerationError
from app.generators.puzzles.wordsearch import ALL_DIRS, find_occurrences, generate

WORDS = [
    "Mariposa", "Abeja", "Hormiga", "Libélula", "Mosquito", "Grillo", "Saltamontes", "Escarabajo",
    "Araña", "Caracol", "Lombriz", "Luciérnaga", "Avispa", "Pulga", "Polilla", "Cigarra", "Ciempiés",
    "Mantis", "Oruga", "Garrapata",
]


def test_normalize():
    assert normalize_word("Libélula") == "LIBELULA"
    assert normalize_word("Araña") == "ARAÑA"
    assert normalize_word("pingüino") == "PINGUINO"
    assert normalize_word(" ca-sa ") == "CASA"


def test_ordered_prefers_the_first_candidates():
    # The app sends least-used words first: with "ordered" those are the ones used.
    out = generate({"rows": 15, "cols": 15, "wordCount": 6, "words": WORDS, "ordered": True}, 3)
    assert set(out["items"][0]["words"] if "items" in out else out["words"]) == {normalize_word(w) for w in WORDS[:6]}


@pytest.mark.parametrize("seed", range(1, 41))
def test_all_words_placed_once(seed):
    dirs = {"horizontal": True, "vertical": True, "diagonal": seed % 2 == 0, "reversed": seed % 3 == 0}
    out = generate({"rows": 15, "cols": 15, "wordCount": 14, "words": WORDS, "directions": dirs}, seed)
    grid = out["grid"]
    assert len(grid) == 15 and all(len(r) == 15 for r in grid)
    assert all(isinstance(ch, str) and len(ch) == 1 for row in grid for ch in row)
    assert len(out["words"]) == 14
    for w in out["words"]:
        occ = find_occurrences(grid, w)
        assert len(occ) == 1, f"{w} aparece {len(occ)} veces (semilla {seed})"
    # placements match the grid and respect the allowed directions
    allowed = {(0, 1), (1, 0)}
    if dirs["diagonal"]:
        allowed |= {(1, 1), (-1, 1)}
    if dirs["reversed"]:
        allowed |= {(-a, -b) for a, b in allowed}
    for p in out["placements"]:
        assert (p["dr"], p["dc"]) in allowed
        for i, ch in enumerate(p["word"]):
            assert grid[p["row"] + i * p["dr"]][p["col"] + i * p["dc"]] == ch


def test_deterministic():
    a = generate({"words": WORDS, "wordCount": 10}, 42)
    b = generate({"words": WORDS, "wordCount": 10}, 42)
    assert a["grid"] == b["grid"]
    c = generate({"words": WORDS, "wordCount": 10}, 43)
    assert a["grid"] != c["grid"]


def test_keeps_enye_and_drops_substrings():
    out = generate({"words": ["Niño", "Niña", "Sol", "Girasol", "Pequeño"], "wordCount": 5, "rows": 10, "cols": 10}, 3)
    assert "NIÑO" in out["words"] or "NIÑA" in out["words"]
    assert not ("SOL" in out["words"] and "GIRASOL" in out["words"])


def test_no_words():
    with pytest.raises(GenerationError):
        generate({"words": []}, 1)


def test_large_print_small_grid():
    out = generate({"rows": 10, "cols": 10, "wordCount": 8, "words": WORDS}, 9)
    assert len(out["words"]) >= 6
    assert len(ALL_DIRS) == 8
