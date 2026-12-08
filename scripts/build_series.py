"""Builds the Fast Book JSONs (fastbook/1) of the series Sopas de Letras de Colores, Mente Activa and Mini Genios.

    python -X utf8 scripts/build_series.py resources/fastbooks/series [usage.json]

Words are assigned page by page (never repeated inside a book), choosing first the ones least used in the
series and in the library (`usage.json`, by default the one in Documents/NiteBooks). The committed JSONs were
built with the library usage from before these series existed, so running it again with today's usage gives
different words: only do it to build new volumes.
"""
import json, sys
from pathlib import Path

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
AUTHOR = "Nite Books"
COPY = "© {year} {author}. Todos los derechos reservados.\n\nNinguna parte de este libro puede reproducirse ni distribuirse sin permiso del autor, salvo para uso personal.\n\nPasatiempos generados por algoritmo, sin imágenes creadas con IA."

THEME_NAMES = {
    "animales": "Animales", "comida": "Comida", "profesiones": "Profesiones", "geografia": "Geografía",
    "plantas": "Plantas", "casa": "La casa", "frutas-verduras": "Frutas y verduras", "cuerpo": "El cuerpo",
    "ropa": "Ropa", "transporte": "Transporte", "deportes": "Deportes", "musica-arte": "Música y arte",
    "mar": "El mar", "naturaleza": "Naturaleza", "juegos-fiestas": "Juegos y fiestas", "acciones": "Acciones",
    "cualidades": "Cualidades", "historia": "Historia", "ciencia": "Ciencia", "escuela": "La escuela",
    "familia-ciudad": "Familia y ciudad", "herramientas-tecnologia": "Herramientas y tecnología",
    "colores-formas": "Colores y formas", "campo": "El campo", "tiempo-clima": "Tiempo y clima",
    "lengua": "Lengua", "dinero-viajes": "Dinero y viajes", "fantasia": "Fantasía", "emociones": "Emociones",
    "cine-tv": "Cine y televisión", "espacio": "El espacio", "salud": "Salud", "calendario": "Calendario",
    "construccion": "Construcción", "general": "Palabras variadas",
}


import hashlib, unicodedata, os
from collections import Counter

REPO = Path(__file__).resolve().parents[1]
USAGE = Path(sys.argv[2]) if len(sys.argv) > 2 else Path.home() / "Documents" / "NiteBooks" / "usage.json"


def norm(w):
    out = []
    for ch in w.strip().upper():
        if ch == "Ñ":
            out.append(ch)
            continue
        b = "".join(c for c in unicodedata.normalize("NFD", ch) if unicodedata.category(c) != "Mn")
        if b.isalpha() and b.isascii():
            out.append(b)
    return "".join(out)


LIB_USE = Counter()
for pg in json.loads(USAGE.read_text(encoding="utf-8"))["pages"].values():
    LIB_USE.update(norm(w) for w in pg.get("words", []))
LEX = {}
USED = set()  # words already given to a page of these 9 books


def lex(theme):
    if theme not in LEX:
        LEX[theme] = json.loads((REPO / "resources/lexicon" / f"{theme}.json").read_text(encoding="utf-8"))["words"]
    return LEX[theme]


SERIES_USE = Counter()  # words given to pages of these 9 books


def take(theme, n, max_len, max_level, seed, book_used):
    """n words of a theme for one page: never repeated in the book; least used in these books and the library first."""
    chosen = []
    for level in range(max_level, 4):
        pool = [e for e in lex(theme) if e["l"] <= level and 3 <= len(norm(e["w"])) <= max_len and norm(e["w"]) not in book_used]
        pool.sort(key=lambda e: (SERIES_USE[norm(e["w"])], LIB_USE[norm(e["w"])], hashlib.md5(f"{seed}{e['w']}".encode()).hexdigest()))
        for e in pool:
            k = norm(e["w"])
            if len(chosen) >= n:
                break
            if k in book_used or any(k in c or c in k or k[::-1] in c or c in k[::-1] for c in map(norm, chosen)):
                continue
            chosen.append(e["w"])
            book_used.add(k)
        if len(chosen) >= n:
            break
    else:
        raise SystemExit(f"Tema {theme} sin palabras suficientes: {len(chosen)}/{n}, usadas en el libro {len(book_used)}, max_len {max_len}, nivel {max_level}")
    SERIES_USE.update(map(norm, chosen))
    return chosen


ALL_THEMES = [t["id"] for t in json.loads((REPO / "resources/lexicon/index.json").read_text(encoding="utf-8"))["themes"]]


def cross_pages(pages, n, max_len, max_level, seed, exclude):
    """Crossword entries per page: never repeated in the book, at most 3 words of 10+ letters per page."""
    book_used = set(exclude)
    pool = []
    for t in ALL_THEMES:
        for e in lex(t):
            k = norm(e["w"])
            clue = (e.get("long") or e.get("short") or [""])[0].replace("\n", " ").strip()
            if 3 <= len(k) <= max_len and clue and e["l"] <= max_level:
                pool.append((k, e["w"], clue))
    pool.sort(key=lambda x: (SERIES_USE[x[0]], LIB_USE[x[0]], hashlib.md5(f"{seed}{x[1]}".encode()).hexdigest()))
    out = []
    for _ in range(pages):
        page, longs = [], 0
        for k, w, clue in pool:
            if len(page) >= n:
                break
            if k in book_used or (len(k) >= 10 and longs >= 3):
                continue
            longs += len(k) >= 10
            page.append({"word": w, "clue": clue})
            book_used.add(k)
        if len(page) < n:
            raise SystemExit("Crucigramas sin palabras suficientes")
        SERIES_USE.update(norm(e["word"]) for e in page)
        out.append({"entries": page})
    return out


def word_pages(themes, pages, n, max_len, max_level, seed):
    book_used = set()
    return [{"words": take(themes[i % len(themes)], n, max_len, max_level, seed + i, book_used)} for i in range(pages)]


def fmt(template, palette, frame_color=None):
    o = {"palette": palette, "frame": {"color": frame_color or palette[1]}}
    return {"trim": "8.5x11", "bleed": False, "template": template, "colorMode": "color", "overrides": o}


def themed(themes):
    return {"source": {"cycle": themes}, "theme": {"cycle": [THEME_NAMES[t] for t in themes]}}


def write(name, book):
    (OUT / f"{name}.json").write_text(json.dumps(book, ensure_ascii=False, indent=2), encoding="utf-8")


S3_VOLS = [
    dict(n=1, seed=3301, color="rosa y azul", pal=["#2d0a4e", "#ff006e", "#3a86ff", "#ffe5f1"],
         sud=[4, 4, 6], maze=["easy"], themes=["animales", "frutas-verduras", "colores-formas", "escuela", "juegos-fiestas"]),
    dict(n=2, seed=3302, color="naranja y turquesa", pal=["#0a2e4e", "#ff7b00", "#00b4d8", "#fff0e0"],
         sud=[4, 6, 6], maze=["easy", "medium"], themes=["mar", "espacio", "deportes", "transporte", "ropa"]),
    dict(n=3, seed=3303, color="verde y amarillo", pal=["#0b3d20", "#2bb24c", "#ffb703", "#e6f9e9"],
         sud=[6], maze=["easy", "medium"], themes=["fantasia", "casa", "cuerpo", "campo", "musica-arte"]),
]
KIDS = {v['n']: word_pages(v['themes'], 20, 8, 10, 1, v['seed']) for v in S3_VOLS}

# ---------------------------------------------------------------- Serie 1
S1 = "Sopas de Letras de Colores"
S1_VOLS = [
    dict(n=1, seed=3101, sub="80 sopas de letras temáticas con letra grande", color="rojo coral y azul marino",
         pal=["#1d3557", "#e63946", "#f4a261", "#a8dadc"],
         themes=["animales", "comida", "profesiones", "geografia", "plantas", "casa", "frutas-verduras", "cuerpo",
                 "ropa", "transporte", "deportes", "musica-arte", "naturaleza", "juegos-fiestas", "escuela",
                 "colores-formas", "acciones", "cualidades", "general", "general"]),
    dict(n=2, seed=3102, sub="80 sopas de letras temáticas con letra grande", color="verde esmeralda y mostaza",
         pal=["#073b3a", "#0b8a6e", "#f2c14e", "#cdeee3"],
         themes=["animales", "comida", "profesiones", "acciones", "cualidades", "geografia", "plantas", "historia",
                 "ciencia", "familia-ciudad", "herramientas-tecnologia", "campo", "lengua", "casa", "cuerpo",
                 "ropa", "frutas-verduras", "transporte", "general", "general"]),
    dict(n=3, seed=3103, sub="80 sopas de letras temáticas con letra grande", color="violeta y ámbar",
         pal=["#2d0a4e", "#8338ec", "#ffbe0b", "#e8dcff"],
         themes=["animales", "mar", "profesiones", "fantasia", "comida", "emociones", "acciones", "transporte",
                 "cualidades", "familia-ciudad", "geografia", "juegos-fiestas", "plantas", "herramientas-tecnologia", "historia",
                 "profesiones", "cuerpo", "ciencia", "general", "general"]),
]
for v in S1_VOLS:
    names = ", ".join([THEME_NAMES[t].lower() for t in dict.fromkeys(v["themes"]) if t != "general"][:8])
    desc = (f"El volumen {v['n']} de la serie «{S1}»: 80 sopas de letras temáticas con letra grande y cuadrícula "
            f"de 12×12, pensadas para leer sin forzar la vista. Cada página tiene un tema distinto ({names} y más) "
            f"y un interior a todo color en tonos {v['color']}.\n\n"
            "Las palabras están en horizontal y en vertical, sin diagonales ni al revés, para disfrutar sin frustrarse. "
            "Ideal para mayores, para ejercitar la memoria cada día o como regalo.\n\n"
            "• 80 sopas de letras, una por página\n• Letra grande y 10 palabras por sopa\n"
            "• Interior a color\n• Soluciones al final")
    write(f"s1-sopas-de-colores-vol{v['n']}", {
        "nitebooks": "fastbook/1", "type": "puzzles", "seed": v["seed"],
        "book": {
            "title": f"{S1} {v['n']}", "subtitle": v["sub"], "author": AUTHOR, "series": S1, "volume": str(v["n"]),
            "description": desc,
            "keywords": ["sopa de letras letra grande", "sopas de letras para mayores", "pasatiempos para mayores",
                         "libro de sopas de letras a color", "estimulación cognitiva", "regalo para abuelos",
                         "pasatiempos en español"],
            "categories": "Libros > Pasatiempos y juegos > Sopas de letras", "language": "Español",
            "ageRange": "Adultos y mayores", "paperType": "white",
            "etsy": {"title": f"{S1} {v['n']} – 80 sopas de letras con letra grande a color (PDF imprimible)",
                     "tags": ["sopa de letras", "letra grande", "mayores", "pasatiempos", "imprimible", "a color",
                              "memoria", "regalo abuelos", "residencias", "en español", "actividades",
                              "talleres memoria", "busca palabras"]},
        },
        "format": fmt("sopa-de-colores", v["pal"]),
        "plan": {"order": "blocks", "solutions": "end", "solutionsPerPage": 4,
                 "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
        "sections": [{"kind": "wordsearch", "count": 80, "params": {
            **themed(v["themes"]), "largePrint": True, "level": 3,
            "directions": {"horizontal": True, "vertical": True, "diagonal": False, "reversed": False}},
            "pages": word_pages(v["themes"], 80, 10, 12, 2, v["seed"])}],
        "extras": {
            "instructions": {"title": "Cómo se juega", "text":
                "Busca en la cuadrícula las palabras de la lista. Están en horizontal (de izquierda a derecha) "
                "o en vertical (de arriba abajo).\n\nRodea cada palabra en la cuadrícula y táchala en la lista "
                "cuando la encuentres.\n\nCada sopa tiene un tema distinto. Las soluciones están al final del libro."},
            "copyright": {"text": COPY},
        },
        "cover": {"tagline": "80 sopas de letras · Letra grande",
                  "backText": f"Volumen {v['n']} de «{S1}»: 80 sopas de letras temáticas con letra grande, "
                              "cómodas de leer y a todo color. Un tema distinto en cada página para ejercitar "
                              "la memoria y disfrutar un rato cada día.",
                  "backPoints": ["80 sopas temáticas, una por página", "Letra grande y cuadrícula 12×12",
                                 "Interior a todo color", "Soluciones incluidas"],
                  "spineText": f"{S1} · Vol. {v['n']}"},
    })

# ---------------------------------------------------------------- Serie 2
S2 = "Mente Activa"
S2_VOLS = [
    dict(n=1, seed=3201, level="Nivel fácil a medio", color="verde salvia",
         pal=["#2f3e46", "#52796f", "#84a98c", "#cad2c5"],
         sud=["easy", "medium"], maze=["easy", "medium"], kak=["easy"], lv=1, ar=1,
         themes=["animales", "comida", "geografia", "plantas", "casa", "mar", "espacio", "salud", "calendario", "emociones"]),
    dict(n=2, seed=3202, level="Nivel medio", color="azul océano",
         pal=["#1b2a41", "#3d6a9e", "#8fb3d9", "#d6e4f2"],
         sud=["medium"], maze=["medium"], kak=["easy", "medium"], lv=2, ar=2,
         themes=["profesiones", "historia", "ciencia", "naturaleza", "transporte", "cine-tv", "fantasia", "construccion", "tiempo-clima", "dinero-viajes"]),
    dict(n=3, seed=3203, level="Nivel medio a difícil", color="terracota",
         pal=["#3b2320", "#b5543a", "#e0a370", "#f3e0d2"],
         sud=["medium", "hard"], maze=["medium", "hard"], kak=["medium", "hard"], lv=3, ar=3,
         themes=["cualidades", "acciones", "musica-arte", "deportes", "herramientas-tecnologia", "lengua", "familia-ciudad", "campo", "ropa", "cuerpo"]),
]
for v in S2_VOLS:
    desc = (f"Volumen {v['n']} de «{S2}» ({v['level'].lower()}): 80 pasatiempos variados que se alternan página a "
            "página para entrenar la memoria, la lógica y el vocabulario sin caer en la rutina. Interior a todo "
            f"color en tonos {v['color']}.\n\n"
            "• 20 sopas de letras temáticas\n• 20 sudokus\n• 12 crucigramas\n• 12 autodefinidos\n"
            "• 10 laberintos\n• 6 kakuros\n• Soluciones al final\n\n"
            "Cada volumen de la serie sube un poco la dificultad: empieza por el 1 o elige tu nivel.")
    write(f"s2-mente-activa-vol{v['n']}", {
        "nitebooks": "fastbook/1", "type": "puzzles", "seed": v["seed"],
        "book": {
            "title": f"{S2} {v['n']}", "subtitle": f"80 pasatiempos variados para entrenar la mente · {v['level']}",
            "author": AUTHOR, "series": S2, "volume": str(v["n"]), "description": desc,
            "keywords": ["pasatiempos variados adultos", "libro de pasatiempos a color", "crucigramas y autodefinidos",
                         "sudoku y sopa de letras", "ejercicios para la mente", "juegos de lógica", "regalo original"],
            "categories": "Libros > Pasatiempos y juegos > Juegos de lógica", "language": "Español",
            "ageRange": "Adultos", "paperType": "white",
            "etsy": {"title": f"{S2} {v['n']} – 80 pasatiempos variados a color: sudokus, crucigramas y más (PDF)",
                     "tags": ["pasatiempos", "sudoku", "crucigramas", "autodefinidos", "sopa de letras", "laberintos",
                              "kakuro", "imprimible", "a color", "adultos", "logica", "en español", "mente activa"]},
        },
        "format": fmt("mente-zen", v["pal"], v["pal"][0]),
        "plan": {"order": "interleaved", "solutions": "end", "solutionsPerPage": 4,
                 "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
        "sections": [
            {"kind": "wordsearch", "count": 20, "params": {
                **themed(v["themes"]), "level": v["lv"], "rows": 15, "cols": 15, "wordCount": 15,
                "directions": {"horizontal": True, "vertical": True, "diagonal": True, "reversed": v["n"] == 3}},
             "pages": (ws := word_pages(v["themes"], 20, 15, 15, v["lv"], v["seed"]))},
            {"kind": "sudoku", "count": 20, "params": {"size": 9, "difficulty": {"progression": v["sud"]}}},
            {"kind": "crossword", "count": 12, "params": {"source": "*", "level": v["lv"]},
             "pages": cross_pages(12, 24, 13, v["lv"], v["seed"], {norm(w) for p in ws for w in p["words"]})},
            {"kind": "arrowword", "count": 12, "params": {"source": "*", "level": v["ar"]}},
            {"kind": "maze", "count": 10, "params": {"difficulty": {"progression": v["maze"]},
                                                     "shape": {"cycle": ["rect", "circular"]}}},
            {"kind": "kakuro", "count": 6, "params": {"difficulty": {"progression": v["kak"]}}},
        ],
        "extras": {
            "instructions": {"title": "Cómo se juega", "text":
                "Sopas de letras: busca las palabras de la lista en la cuadrícula.\n\n"
                "Sudokus: completa cada fila, columna y bloque de 3×3 con los números del 1 al 9 sin repetir.\n\n"
                "Crucigramas: escribe en las casillas las palabras que responden a cada definición.\n\n"
                "Autodefinidos: las definiciones están dentro de la cuadrícula; la flecha indica hacia dónde va la respuesta.\n\n"
                "Laberintos: encuentra el camino de la entrada a la salida.\n\n"
                "Kakuros: rellena las casillas con números del 1 al 9 para que sumen la cifra indicada, sin repetir en cada tramo.\n\n"
                "Las soluciones están al final del libro."},
            "copyright": {"text": COPY},
        },
        "cover": {"tagline": "80 pasatiempos",
                  "backText": f"Volumen {v['n']} de «{S2}» ({v['level'].lower()}): 80 pasatiempos variados que se "
                              "alternan página a página para entrenar la memoria, la lógica y el vocabulario. "
                              "Cada volumen de la serie sube un poco la dificultad.",
                  "backPoints": ["Sopas, sudokus, crucigramas, autodefinidos, laberintos y kakuros",
                                 "Alternados para no aburrir", "Interior a todo color", "Soluciones incluidas"],
                  "spineText": f"{S2} · Vol. {v['n']}"},
    })

# ---------------------------------------------------------------- Serie 3
S3 = "Mini Genios"
for v in S3_VOLS:
    names = ", ".join(THEME_NAMES[t].lower() for t in v["themes"])
    desc = (f"Volumen {v['n']} de «{S3}», la serie de pasatiempos a todo color para niños y niñas de 6 a 9 años. "
            "Laberintos, sopas de letras y sudokus sencillos para aprender jugando: atención, lógica, "
            "vocabulario y paciencia.\n\n"
            f"Temas de este volumen: {names}.\n\n"
            "• 20 laberintos\n• 20 sopas de letras con palabras fáciles\n• 16 sudokus para niños\n"
            "• Interior a todo color\n• Soluciones al final para comprobar\n\n"
            "Perfecto para vacaciones, viajes, tardes de lluvia o como regalo.")
    write(f"s3-mini-genios-vol{v['n']}", {
        "nitebooks": "fastbook/1", "type": "puzzles", "seed": v["seed"],
        "book": {
            "title": f"{S3} {v['n']}", "subtitle": "Pasatiempos a todo color para niños de 6 a 9 años",
            "author": AUTHOR, "series": S3, "volume": str(v["n"]), "description": desc,
            "keywords": ["pasatiempos para niños", "libro de actividades niños 6 años", "laberintos para niños",
                         "sopa de letras niños", "sudoku para niños", "cuaderno de vacaciones", "regalo niños 7 8 años"],
            "categories": "Libros > Infantil > Actividades, manualidades y juegos", "language": "Español",
            "ageRange": "6-9 años", "paperType": "white",
            "etsy": {"title": f"{S3} {v['n']} – pasatiempos para niños de 6 a 9 años a color (PDF imprimible)",
                     "tags": ["pasatiempos niños", "laberintos", "sopa de letras", "sudoku niños", "imprimible",
                              "actividades", "a color", "vacaciones", "6 a 9 años", "en español", "homeschool",
                              "cuaderno", "regalo niños"]},
        },
        "format": fmt("fiesta-pop", v["pal"]),
        "plan": {"order": "interleaved", "solutions": "end", "solutionsPerPage": 4,
                 "extras": ["belongs_to", "title_page", "copyright", "instructions", "blank_to_even"]},
        "sections": [
            {"kind": "maze", "count": 20, "params": {"difficulty": {"progression": v["maze"]},
                                                     "shape": {"cycle": ["rect", "circular"]}}},
            {"kind": "wordsearch", "count": 20, "params": {
                **themed(v["themes"]), "level": 1, "rows": 10, "cols": 10, "wordCount": 8, "listColumns": 2,
                "directions": {"horizontal": True, "vertical": True, "diagonal": False, "reversed": False}},
             "pages": KIDS[v["n"]]},
            {"kind": "sudoku", "count": 16, "params": {"size": {"progression": v["sud"]}, "difficulty": "easy",
                                                       "largePrint": True}},
        ],
        "extras": {
            "instructions": {"title": "¿Cómo se juega?", "text":
                "Laberintos: busca el camino desde la entrada hasta la salida sin cruzar ninguna pared.\n\n"
                "Sopas de letras: encuentra las palabras de la lista. Están escondidas de izquierda a derecha "
                "o de arriba abajo.\n\n"
                "Sudokus: completa la cuadrícula para que cada fila, cada columna y cada bloque tengan todos los "
                "números, sin repetir ninguno.\n\nSi te atascas, las soluciones están al final. ¡Tú puedes!"},
            "belongs_to": {"text": "Este libro de Mini Genios pertenece a:"},
            "copyright": {"text": COPY},
        },
        "cover": {"tagline": "56 pasatiempos para niños",
                  "backText": f"Volumen {v['n']} de «{S3}»: laberintos, sopas de letras y sudokus a todo color "
                              "para niños y niñas de 6 a 9 años. Aprender jugando: atención, lógica, vocabulario "
                              "y paciencia.",
                  "backPoints": ["20 laberintos", "20 sopas de letras fáciles", "16 sudokus para niños",
                                 "Interior a todo color y soluciones"]},
    })
print("ok", sorted(p.name for p in OUT.glob("*.json")))
