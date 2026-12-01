"""Handwriting worksheet content generator.

Chooses the entries of a worksheet (letters, syllables, words, phrases, numbers or
pre-writing strokes) deterministically from the seed. Layout and rendering happen in
the frontend, which knows the font metrics.
"""
from __future__ import annotations

from app.core.rng import make_rng
from app.generators.errors import GenerationError

EXERCISES = ("prewriting", "letters", "syllables", "words", "phrases", "numbers")
STROKES = ("lines", "waves", "loops", "zigzag", "spirals", "arcs")
VOWELS = "aeiou"
ALPHABET = "abcdefghijklmnñopqrstuvwxyz"
CONSONANTS = "mpslntdfbcrgvjz"


def _lines(text: str) -> list[str]:
    return [l.strip() for l in str(text or "").splitlines() if l.strip()]


def _case(items: list[str], case: str) -> list[str]:
    if case == "upper":
        return [s.upper() for s in items]
    if case == "both":
        out = []
        for s in items:
            out.append(s.lower())
            out.append(s[:1].upper() + s[1:])
        return out
    if case == "capitalized":
        return [s[:1].upper() + s[1:] for s in items]
    return [s.lower() for s in items]


def generate(params: dict, seed: int) -> dict:
    rng = make_rng(seed)
    exercise = params.get("exercise", "letters")
    if exercise not in EXERCISES:
        raise GenerationError("Tipo de ejercicio no válido.")
    content = _lines(params.get("content", ""))
    words = [w for w in params.get("words", []) if isinstance(w, str) and w.strip()]
    case = params.get("case", "lower")
    max_items = max(1, min(30, int(params.get("maxItems", 8))))
    auto = max(1, int(params.get("autoIndex", 1) or 1))
    entries: list[str] = []
    strokes: list[str] = []

    if exercise == "prewriting":
        chosen = [s for s in params.get("strokes", STROKES) if s in STROKES] or list(STROKES)
        strokes = chosen[:]
    elif exercise == "letters":
        letters = []
        for line in content:
            letters += [ch for ch in line.replace(",", " ").split() if ch]
        if not letters:
            # automatic: one letter per worksheet, following the alphabet
            letters = [ALPHABET[(auto - 1) % len(ALPHABET)]]
        entries = _case(letters, case)
    elif exercise == "syllables":
        if content:
            syl = [s for line in content for s in line.replace(",", " ").split()]
        else:
            cons = CONSONANTS[(auto - 1) % len(CONSONANTS)] if params.get("autoIndex") else rng.choice(CONSONANTS)
            syl = [cons + v for v in VOWELS]
        entries = _case(syl, case if case != "both" else "lower")
    elif exercise == "words":
        pool = content or words
        if not pool:
            raise GenerationError("Escribe palabras o elige una lista de palabras.")
        if content:
            entries = content[:max_items]
        else:
            pool = [w for w in dict.fromkeys(pool) if 2 <= len(w) <= 10]
            if not params.get("ordered"):  # the app sends least-used words first
                rng.shuffle(pool)
            entries = pool[:max_items]
        entries = _case(entries, case if case != "both" else "lower")
    elif exercise == "phrases":
        # Typed phrases win; otherwise the phrases chosen by the app (phrase bank).
        pool = content or [p.strip() for p in params.get("phrases", []) if isinstance(p, str) and p.strip()]
        if not pool:
            raise GenerationError("Escribe al menos una frase (una por línea).")
        entries = pool[:max_items]
    elif exercise == "numbers":
        entries = [s for line in content for s in line.replace(",", " ").split()] or [str(n) for n in range(10)]

    return {"exercise": exercise, "entries": entries, "strokes": strokes}
