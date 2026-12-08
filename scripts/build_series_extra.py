"""Builds the Fast Book JSONs (fastbook/1) of the series Hora del Sudoku, Mandalas Serenos and Dibujos de Navidad.

    python -X utf8 scripts/build_series_extra.py      # writes resources/fastbooks/series/s4-…, s5-…, s6-…

Each series has 3 volumes with the same design; the palette and the difficulty change per volume.
Generate them in NiteBooks → Fast Books (load the JSON and press «Generar»).
"""
from __future__ import annotations

import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "resources" / "fastbooks" / "series"
AUTHOR = "Nite Books"


def write(name: str, book: dict) -> None:
    kw = book["book"]["keywords"]
    assert len(kw) <= 7 and all(len(k) <= 50 for k in kw), kw
    assert len(book["book"]["description"]) <= 4000
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{name}.json").write_text(json.dumps(book, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(name)


# ------------------------------------------------------------------ s4 Hora del Sudoku (2 per page)
SUDOKU = [
    {"n": 1, "level": "de fácil a medio", "diff": ["easy", "easy", "medium"], "palette": ["#0f3d3e", "#1b998b", "#f4a259", "#e3f4f1"],
     "points": ["160 sudokus 9 × 9", "Nivel fácil y medio", "2 sudokus por página", "Soluciones al final"]},
    {"n": 2, "level": "de medio a difícil", "diff": ["medium", "medium", "hard"], "palette": ["#22223b", "#5a4fcf", "#ffb84c", "#ecebff"],
     "points": ["160 sudokus 9 × 9", "Nivel medio y difícil", "2 sudokus por página", "Soluciones al final"]},
    {"n": 3, "level": "de difícil a experto", "diff": ["hard", "hard", "expert"], "palette": ["#3d0c11", "#b3263e", "#e9b44c", "#fbe9ea"],
     "points": ["160 sudokus 9 × 9", "Nivel difícil y experto", "2 sudokus por página", "Soluciones al final"]},
]


def sudoku(v: dict) -> dict:
    n = v["n"]
    title = f"Hora del Sudoku {n}"
    desc = (f"Volumen {n} de «Hora del Sudoku», la serie de sudokus clásicos 9 × 9 para adultos. 160 sudokus {v['level']}, "
            "dos por página, con cuadrículas amplias y números claros para resolverlos con comodidad.\n\n"
            "La dificultad sube poco a poco a lo largo del libro, y las soluciones están al final para comprobar cada respuesta. "
            "Un buen compañero para el café, los viajes o las tardes tranquilas, y un regalo perfecto para quien disfruta con los números.\n\n"
            f"• 160 sudokus 9 × 9 {v['level']}\n• 2 sudokus por página\n• Interior a color\n• Soluciones al final")
    return {
        "nitebooks": "fastbook/1",
        "type": "puzzles",
        "seed": 4400 + n,
        "book": {
            "title": title,
            "subtitle": f"160 sudokus {v['level']} para adultos, 2 por página",
            "author": AUTHOR, "series": "Hora del Sudoku", "volume": str(n),
            "description": desc,
            "keywords": ["sudoku para adultos", f"sudokus {v['level']}", "libro de sudokus", "pasatiempos para adultos",
                         "sudoku 9x9 con soluciones", "regalo para amantes del sudoku", "juegos de lógica"],
            "categories": "Libros > Humor y entretenimiento > Pasatiempos y juegos > Sudoku",
            "ageRange": "Adultos",
            "language": "Español",
            "paperType": "white",
        },
        "format": {"trim": "8.5x11", "bleed": False, "template": "geometrico", "colorMode": "color",
                   "overrides": {"palette": v["palette"], "frame": {"color": v["palette"][1]}}},
        "plan": {"order": "blocks", "solutions": "end", "solutionsPerPage": 9,
                 "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
        "sections": [{"kind": "sudoku", "count": 160, "perPage": 2, "params": {"size": 9, "difficulty": {"progression": v["diff"]}}}],
        "extras": {
            "instructions": {"title": "Cómo se juega",
                             "text": "Completa cada cuadrícula para que cada fila, cada columna y cada bloque de 3 × 3 tengan los números del 1 al 9, sin repetir ninguno.\n\n"
                                     "Empieza por las filas, columnas o bloques que tengan más números. Si te atascas, apunta a lápiz los candidatos de cada casilla.\n\n"
                                     "Las soluciones están al final del libro. ¡Disfruta de tu hora del sudoku!"},
            "copyright": {"text": "© {year} {author}. Todos los derechos reservados.\n\n{title}. Sudokus generados y comprobados con NiteBooks: cada uno tiene una única solución."},
        },
        "cover": {"tagline": "160 sudokus", "backText": f"Volumen {n} de «Hora del Sudoku»: 160 sudokus clásicos 9 × 9 {v['level']}, dos por página, con soluciones.",
                  "backPoints": v["points"]},
    }


# ------------------------------------------------------------------ s5 Mandalas Serenos (B/W interior, one side)
MANDALA = [
    {"n": 1, "level": "fáciles y relajantes", "palette": ["#2b2d42", "#6d597a", "#b56576", "#f4e9f1"],
     "axes": [8, 10, 12], "layers": [4, 5, 6], "complexity": [2, 3], "lw": 1.6, "audience": "principiantes y para relajarse"},
    {"n": 2, "level": "de dificultad media", "palette": ["#0b2545", "#13315c", "#5c8dbe", "#eef4f9"],
     "axes": [12, 14, 16], "layers": [6, 7, 8], "complexity": [3, 4], "lw": 1.2, "audience": "quien ya disfruta coloreando"},
    {"n": 3, "level": "detallados para expertos", "palette": ["#3c1f0f", "#9c6644", "#ddb892", "#f6efe6"],
     "axes": [16, 18, 20, 24], "layers": [8, 9, 10], "complexity": [4, 5], "lw": 1.0, "audience": "coloristas expertos"},
]
MOTIF_SETS = [["petal", "leaf", "drop", "arc", "dots"], ["petal", "drop", "dots"], ["leaf", "arc", "dots"], ["petal", "leaf", "arc"], ["drop", "arc", "petal", "dots"]]


def mandalas(v: dict) -> dict:
    n = v["n"]
    title = f"Mandalas Serenos {n}"
    desc = (f"Volumen {n} de «Mandalas Serenos», la serie de mandalas originales para colorear. 40 mandalas {v['level']}, "
            f"pensados para {v['audience']}.\n\n"
            "Cada mandala está impreso a una sola cara, con el reverso en blanco, para que los rotuladores no traspasen y puedas recortar tus favoritos. "
            "Colorear mandalas ayuda a desconectar, a concentrarse y a relajarse después de un día largo.\n\n"
            f"• 40 mandalas originales {v['level']}\n• Impresos a una cara\n• Formato grande (21,6 × 27,9 cm)\n• Diseños distintos en cada página")
    return {
        "nitebooks": "fastbook/1",
        "type": "coloring",
        "seed": 5500 + n,
        "book": {
            "title": title,
            "subtitle": f"40 mandalas {v['level']} · Para colorear y relajarse",
            "author": AUTHOR, "series": "Mandalas Serenos", "volume": str(n),
            "description": desc,
            "keywords": ["mandalas para colorear adultos", "libro para colorear antiestrés", f"mandalas {v['level']}",
                         "colorear para relajarse", "regalo para adultos", "libro de mandalas", "arteterapia"],
            "categories": "Libros > Arte > Libros para colorear para adultos",
            "ageRange": "Adultos",
            "language": "Español",
            "paperType": "white",
        },
        "format": {"trim": "8.5x11", "bleed": False, "template": "mandala-zen", "colorMode": "bw",
                   "overrides": {"palette": v["palette"], "frame": {"color": v["palette"][0]}}},
        "plan": {"singleSided": True, "backStyle": "blank", "extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
        "sections": [{"kind": "coloring", "count": 40, "params": {
            "source": "mandala", "lineWidthPt": v["lw"],
            "mandala": {"axes": {"cycle": v["axes"]}, "layers": {"cycle": v["layers"]}, "motifs": {"cycle": MOTIF_SETS},
                        "complexity": {"progression": v["complexity"]}},
        }}],
        "extras": {"copyright": {"text": "© {year} {author}. Todos los derechos reservados.\n\n{title}. Mandalas originales generados con NiteBooks, sin inteligencia artificial."}},
        "cover": {"layout": "centered", "background": "dark", "tagline": "40 mandalas",
                  "backText": f"Volumen {n} de «Mandalas Serenos»: 40 mandalas originales {v['level']}, impresos a una cara para colorear con calma.",
                  "backPoints": ["40 mandalas originales", v["level"].capitalize(), "Impresos a una cara", "Formato grande"]},
    }


# ------------------------------------------------------------------ s6 Dibujos de Navidad (B/W interior, one side)
LABELS = {
    "tree": "El árbol de Navidad", "snowman": "El muñeco de nieve", "gifts": "Los regalos", "ornaments": "Las bolas del árbol",
    "candycane": "Los bastones de caramelo", "bells": "Las campanas", "snowflake": "El copo de nieve", "stocking": "El calcetín navideño",
    "star": "La estrella", "house": "La casita de jengibre", "wreath": "La corona de Navidad", "candles": "Las velas",
    "gingerbread": "La galleta de jengibre", "mug": "La taza de chocolate",
}
MOTIFS = list(LABELS)
XMAS = [
    {"n": 1, "age": "de 3 a 6 años", "complexity": 2, "lw": 2.6, "palette": ["#1b4332", "#c1121f", "#2d6a4f", "#fdf0d5"], "level": "formas grandes y sencillas"},
    {"n": 2, "age": "de 5 a 9 años", "complexity": 3, "lw": 2.1, "palette": ["#0d1b2a", "#1d4e89", "#c1121f", "#e8f1fb"], "level": "con más detalles y paisajes nevados"},
    {"n": 3, "age": "de 8 años en adelante", "complexity": [4, 5], "lw": 1.6, "palette": ["#283618", "#bc6c25", "#606c38", "#fefae0"], "level": "con decoraciones y fondos para los más mayores"},
]


def christmas(v: dict) -> dict:
    n = v["n"]
    rng = random.Random(6600 + n)
    a, b = MOTIFS[:], MOTIFS[:]
    rng.shuffle(a)
    rng.shuffle(b)
    if b[0] == a[-1]:
        b.reverse()
    order = a + b
    title = f"Dibujos de Navidad {n}"
    cx = {"progression": v["complexity"]} if isinstance(v["complexity"], list) else v["complexity"]
    desc = (f"Volumen {n} de «Dibujos de Navidad», la serie de dibujos navideños para colorear para niños y niñas {v['age']}. "
            f"28 dibujos originales, {v['level']}: árboles, muñecos de nieve, regalos, campanas, calcetines, casitas de jengibre, coronas y mucho más.\n\n"
            "Cada dibujo va impreso a una sola cara, con el reverso en blanco, para que las ceras y los rotuladores no traspasen y se pueda recortar para decorar la casa en Navidad. "
            "Un regalo ideal para el calendario de Adviento, el día de Navidad o los Reyes.\n\n"
            f"• 28 dibujos navideños originales\n• Para niños {v['age']}\n• Impresos a una cara\n• Formato grande (21,6 × 27,9 cm)")
    return {
        "nitebooks": "fastbook/1",
        "type": "coloring",
        "seed": 6600 + n,
        "book": {
            "title": title,
            "subtitle": f"28 dibujos navideños para colorear · Niños {v['age']}",
            "author": AUTHOR, "series": "Dibujos de Navidad", "volume": str(n),
            "description": desc,
            "keywords": ["libro para colorear navidad niños", "dibujos de navidad para colorear", f"colorear niños {v['age']}",
                         "regalo de navidad para niños", "actividades de navidad", "cuaderno para colorear", "regalo reyes magos niños"],
            "categories": "Libros > Infantil > Actividades > Libros para colorear",
            "ageRange": v["age"].replace("de ", "").replace(" a ", "-").replace(" años", " años").replace(" en adelante", "+"),
            "language": "Español",
            "paperType": "white",
        },
        "format": {"trim": "8.5x11", "bleed": False, "template": "navidad", "colorMode": "bw",
                   "overrides": {"palette": v["palette"], "frame": {"color": v["palette"][0]}}},
        "plan": {"singleSided": True, "backStyle": "blank", "extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
        "sections": [{"kind": "coloring", "count": len(order), "params": {
            "source": "christmas", "lineWidthPt": v["lw"],
            "title": {"cycle": [LABELS[m] for m in order]},
            "christmas": {"motif": {"cycle": order}, "complexity": cx, "background": True},
        }}],
        "extras": {
            "belongs_to": {"text": "Este libro de Navidad pertenece a:"},
            "copyright": {"text": "© {year} {author}. Todos los derechos reservados.\n\n{title}. Dibujos originales hechos con NiteBooks, sin inteligencia artificial."},
        },
        "cover": {"tagline": "28 dibujos para colorear",
                  "backText": f"Volumen {n} de «Dibujos de Navidad»: 28 dibujos navideños originales para colorear, para niños {v['age']}, impresos a una cara.",
                  "backPoints": ["28 dibujos de Navidad", f"Para niños {v['age']}", "Impresos a una cara", "Formato grande"]},
    }


if __name__ == "__main__":
    for v in SUDOKU:
        write(f"s4-hora-del-sudoku-vol{v['n']}", sudoku(v))
    for v in MANDALA:
        write(f"s5-mandalas-serenos-vol{v['n']}", mandalas(v))
    for v in XMAS:
        write(f"s6-dibujos-de-navidad-vol{v['n']}", christmas(v))
