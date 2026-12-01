"""KDP print specifications — backend mirror of app/src/lib/kdpSpecs.ts.

⚠️ VERIFICAR estas cifras en la guía oficial de KDP antes de publicar
(https://kdp.amazon.com/help/topic/G201834180). tests/test_kdp_specs.py
comprueba que coinciden con las del frontend.
"""

PT_PER_IN = 72

BLEED_IN = 0.125
MIN_PAGES = 24
MAX_PAGES = 828

# (min pages, max pages, gutter inches)
GUTTER_TABLE = [
    (24, 150, 0.375),
    (151, 300, 0.5),
    (301, 500, 0.625),
    (501, 700, 0.75),
    (701, 828, 0.875),
]

OUTSIDE_MIN_NO_BLEED_IN = 0.25
OUTSIDE_MIN_BLEED_IN = 0.375

PAPER_THICKNESS_IN = {"white": 0.002252, "cream": 0.0025, "color": 0.002347}

# Cover (wraparound): bleed, safe zone, spine text and barcode area
COVER_BLEED_IN = 0.125
COVER_SAFE_IN = 0.125
SPINE_TEXT_MIN_PAGES = 100
SPINE_MARGIN_IN = 0.0625
BARCODE_W_IN = 2
BARCODE_H_IN = 1.2
BARCODE_MARGIN_IN = 0.25

# Print quality minimums (briefing §15)
MIN_LINE_PT = 0.5
MIN_TEXT_PT = 7
MIN_DPI = 300


def gutter_min_in(page_count: int) -> float:
    n = max(MIN_PAGES, page_count)
    for _, hi, inches in GUTTER_TABLE:
        if n <= hi:
            return inches
    return GUTTER_TABLE[-1][2]


def outside_min_in(bleed: bool) -> float:
    return OUTSIDE_MIN_BLEED_IN if bleed else OUTSIDE_MIN_NO_BLEED_IN
