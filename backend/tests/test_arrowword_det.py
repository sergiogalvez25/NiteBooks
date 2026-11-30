from pathlib import Path

from app.generators.puzzles.arrowword import generate

CLUES = Path(__file__).resolve().parents[2] / "resources" / "clues" / "general.txt"
ENTRIES = [l for l in CLUES.read_text(encoding="utf-8").splitlines() if l.strip() and not l.startswith("#")]


def test_deterministic():
    a = generate({"rows": 8, "cols": 8, "entries": ENTRIES}, 11)
    b = generate({"rows": 8, "cols": 8, "entries": ENTRIES}, 11)
    assert a == b
