"""Spanish text helpers."""
import random
import unicodedata

# Approximate letter frequencies in Spanish (percent), Ñ kept as its own letter.
SPANISH_FREQ = {
    "A": 12.5, "E": 13.7, "O": 8.7, "S": 8.0, "R": 6.9, "N": 6.7, "I": 6.3, "D": 5.9,
    "L": 5.0, "C": 4.7, "T": 4.6, "U": 3.9, "M": 3.2, "P": 2.5, "B": 1.4, "G": 1.0,
    "V": 0.9, "Y": 0.9, "Q": 0.9, "H": 0.7, "F": 0.7, "Z": 0.5, "J": 0.4, "Ñ": 0.3,
    "X": 0.2, "K": 0.05, "W": 0.04,
}

ALPHABET = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ"


def normalize_word(word: str) -> str:
    """Uppercase, strip accents/diaeresis (keeping Ñ) and drop non-letters."""
    out = []
    for ch in word.strip().upper():
        if ch == "Ñ":
            out.append("Ñ")
            continue
        base = unicodedata.normalize("NFD", ch)
        base = "".join(c for c in base if unicodedata.category(c) != "Mn")
        if base and base in ALPHABET:
            out.append(base)
    return "".join(out)


class FreqPicker:
    """Random letters following Spanish frequencies."""

    def __init__(self, rng: random.Random):
        self.rng = rng
        self.letters = list(SPANISH_FREQ.keys())
        self.weights = list(SPANISH_FREQ.values())

    def __call__(self) -> str:
        return self.rng.choices(self.letters, weights=self.weights, k=1)[0]
