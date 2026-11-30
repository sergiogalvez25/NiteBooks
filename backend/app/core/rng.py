import random


def make_rng(seed: int, salt: int = 0) -> random.Random:
    """Deterministic RNG for a page seed (and an optional item salt)."""
    return random.Random((int(seed) * 1_000_003 + salt * 7_919) & 0xFFFFFFFFFFFF)


def item_seed(seed: int, index: int) -> int:
    """Seed of the index-th puzzle on a page (perPage > 1)."""
    return (int(seed) + index * 104_729) & 0x7FFFFFFF
