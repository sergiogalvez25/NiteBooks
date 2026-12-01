import pytest

from app.generators.errors import GenerationError
from app.generators.handwriting.worksheet import generate


def test_letters_cases():
    assert generate({"exercise": "letters", "content": "a b\nc", "case": "lower"}, 1)["entries"] == ["a", "b", "c"]
    assert generate({"exercise": "letters", "content": "a", "case": "upper"}, 1)["entries"] == ["A"]
    assert generate({"exercise": "letters", "content": "m", "case": "both"}, 1)["entries"] == ["m", "M"]


def test_letters_auto_follow_alphabet():
    assert generate({"exercise": "letters", "content": "", "autoIndex": 1}, 1)["entries"] == ["a"]
    assert generate({"exercise": "letters", "content": "", "autoIndex": 15}, 1)["entries"] == ["ñ"]
    assert generate({"exercise": "letters", "content": "", "autoIndex": 28, "case": "both"}, 1)["entries"] == ["a", "A"]


def test_syllables_auto_are_deterministic():
    a = generate({"exercise": "syllables", "content": ""}, 7)["entries"]
    b = generate({"exercise": "syllables", "content": ""}, 7)["entries"]
    assert a == b and len(a) == 5 and all(len(s) == 2 for s in a)


def test_words_from_list():
    out = generate({"exercise": "words", "words": ["casa", "perro", "sol", "luna", "mesa"], "maxItems": 3}, 3)
    assert len(out["entries"]) == 3
    assert set(out["entries"]) <= {"casa", "perro", "sol", "luna", "mesa"}


def test_phrases_and_numbers():
    assert generate({"exercise": "phrases", "content": "Mi mamá me mima.\nEl sol brilla."}, 1)["entries"] == ["Mi mamá me mima.", "El sol brilla."]
    assert generate({"exercise": "numbers", "content": ""}, 1)["entries"] == [str(n) for n in range(10)]
    with pytest.raises(GenerationError):
        generate({"exercise": "phrases", "content": ""}, 1)


def test_ordered_words_keep_the_app_order():
    words = ["sol", "luna", "mar", "flor", "casa", "gato"]
    assert generate({"exercise": "words", "words": words, "ordered": True, "maxItems": 3}, 5)["entries"] == ["sol", "luna", "mar"]


def test_phrases_from_bank_and_typed_win():
    bank = ["El gato duerme.", "Las abejas hacen miel.", "Hoy hace sol."]
    assert generate({"exercise": "phrases", "content": "", "phrases": bank, "maxItems": 2}, 1)["entries"] == bank[:2]
    assert generate({"exercise": "phrases", "content": "Mi frase.", "phrases": bank}, 1)["entries"] == ["Mi frase."]


def test_bundled_phrase_bank_is_clean():
    import json
    from pathlib import Path

    doc = json.loads((Path(__file__).resolve().parents[2] / "resources" / "phrases" / "tatoeba-es.json").read_text("utf-8"))
    assert doc["license"] == "CC BY 2.0 FR" and "Tatoeba" in doc["attribution"]
    phrases = doc["phrases"]
    assert len(phrases) >= 2000
    assert len({p["id"] for p in phrases}) == len(phrases)
    assert {p["l"] for p in phrases} == {1, 2, 3}
    for p in phrases:
        assert 6 <= len(p["t"]) <= 38 and p["t"][-1] in ".!?" and not any(c.isdigit() for c in p["t"])


def test_prewriting():
    out = generate({"exercise": "prewriting", "strokes": ["waves", "loops", "nope"]}, 1)
    assert out["strokes"] == ["waves", "loops"]
