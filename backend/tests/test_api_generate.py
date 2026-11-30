import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

ROOT = Path(__file__).resolve().parents[2] / "resources"
CLUES = [l for l in (ROOT / "clues" / "general.txt").read_text(encoding="utf-8").splitlines() if l and not l.startswith("#")]
ASSETS = json.loads((ROOT / "svg-assets" / "assets.json").read_text(encoding="utf-8"))

client = TestClient(create_app())

CASES = {
    "wordsearch": {"words": ["perro", "gato", "conejo", "caballo", "oveja", "tigre", "leon"], "wordCount": 6, "rows": 10, "cols": 10},
    "sudoku": {"size": 6, "difficulty": "easy"},
    "maze": {"rows": 8, "cols": 8},
    "crossword": {"entries": CLUES, "wordCount": 8},
    "kakuro": {"rows": 6, "cols": 6, "difficulty": "easy"},
    "arrowword": {"rows": 7, "cols": 7, "entries": CLUES},
    "differences": {"count": 5, "assets": ASSETS},
}


@pytest.mark.parametrize("kind", list(CASES))
def test_generate_endpoint(kind):
    r = client.post(f"/generate/{kind}", json={"params": CASES[kind], "seed": 5, "count": 2})
    assert r.status_code == 200, r.text
    body = r.json()
    assert len(body["items"]) == 2
    assert body["items"][0] != body["items"][1], "cada puzzle de la página usa su propia semilla"
    if kind == "maze":
        assert "passages" not in body["items"][0]


def test_unknown_and_error():
    assert client.post("/generate/nope", json={}).status_code == 404
    r = client.post("/generate/wordsearch", json={"params": {"words": []}})
    assert r.status_code == 422
    assert "palabras" in r.json()["detail"]
