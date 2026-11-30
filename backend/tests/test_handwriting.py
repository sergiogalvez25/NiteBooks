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


def test_prewriting():
    out = generate({"exercise": "prewriting", "strokes": ["waves", "loops", "nope"]}, 1)
    assert out["strokes"] == ["waves", "loops"]
