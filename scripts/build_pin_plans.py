"""Builds the Pinterest publishing plans (pinterest/1) of the NiteBooks series.

    python scripts/build_pin_plans.py            # writes resources/publicaciones/planes/*.json

Each plan has thematic boards, several pins per volume (different images, texts and boards, as
Pinterest favours fresh pins) and a schedule rule that dates them. Links are left empty: add the
Amazon/Etsy link in Publicaciones once each book is live. Load the plans in NiteBooks →
Publicaciones → «Planes de las series» (or «Subir JSON»).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "resources" / "publicaciones" / "planes"

LIMITS = {"title": 100, "description": 500, "altText": 500, "board": 50}

IMG = {
    "cover": "Pinterest 1 Portada.png",
    "inside": "Pinterest 2 Interior.png",
    "includes": "Pinterest 3 Qué incluye.png",
    "mockup": "Montaje del libro.png",
    "page": "Página de muestra 1.png",
}

NOTE_LINK = "Añade el enlace de Amazon (o Etsy) cuando el libro esté publicado."


def check(plan: dict) -> None:
    for b in plan["boards"]:
        assert len(b["name"]) <= LIMITS["board"], b["name"]
    for p in plan["pins"]:
        for k in ("title", "description", "altText"):
            assert len(p[k]) <= LIMITS[k], (k, len(p[k]), p[k][:60])


def write(slug: str, plan: dict) -> None:
    check(plan)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{slug}.json").write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{slug}: {len(plan['boards'])} tableros, {len(plan['pins'])} pines")


def interleave(per_volume: list[list[dict]]) -> list[dict]:
    """V1 pin 1, V2 pin 1, V3 pin 1, V1 pin 2… so every volume shows up every few days."""
    out: list[dict] = []
    for i in range(max(len(v) for v in per_volume)):
        for v in per_volume:
            if i < len(v):
                out.append(v[i])
    return out


# ------------------------------------------------------------------ Mente Activa
def mente_activa() -> dict:
    serie = "Mente Activa"
    boards = [
        {"id": "serie", "name": "Mente Activa · Pasatiempos para adultos", "color": "#52796f",
         "description": "La serie Mente Activa: libros de pasatiempos variados a todo color para adultos. Sopas de letras, sudokus, crucigramas, autodefinidos, laberintos y kakuros, con tres niveles de dificultad."},
        {"id": "logica", "name": "Sudokus y juegos de lógica", "color": "#3d6a9e",
         "description": "Sudokus, kakuros y laberintos para entrenar la lógica y la concentración. Ideas de libros de pasatiempos para adultos y pasatiempos imprimibles."},
        {"id": "palabras", "name": "Crucigramas y autodefinidos en español", "color": "#b5543a",
         "description": "Crucigramas, autodefinidos y sopas de letras en español con definiciones originales. Libros de pasatiempos de palabras para todos los niveles."},
        {"id": "regalos", "name": "Regalos para amantes de los pasatiempos", "color": "#e60023",
         "description": "Ideas de regalo para quien disfruta con los pasatiempos: libros de sudokus, crucigramas y juegos de ingenio para Navidad, cumpleaños y el día del padre o de la madre."},
        {"id": "memoria", "name": "Ejercicios para la mente y la memoria", "color": "#7c3aed",
         "description": "Ejercicios para mantener la mente activa: pasatiempos variados, juegos de memoria y de lógica para adultos y mayores."},
    ]
    level = {1: "nivel fácil a medio", 2: "nivel medio", 3: "nivel medio a difícil"}
    tags = ["pasatiempos", "pasatiemposparaadultos", "sudoku", "crucigramas", "autodefinidos", "sopadeletras", "juegosdelogica"]
    vols = []
    for n in (1, 2, 3):
        book = f"{serie} {n}"
        lv = level[n]
        vols.append([
            {"board": "serie", "image": IMG["cover"], "title": f"{book}: 80 pasatiempos variados para adultos ({lv})",
             "description": f"Sopas de letras, sudokus, crucigramas, autodefinidos, laberintos y kakuros que se alternan página a página para no aburrirte nunca. Volumen {n} de la serie {serie}, {lv}, a todo color y con soluciones al final. ¡Guárdalo para tu próximo rato libre!",
             "altText": f"Portada del libro de pasatiempos {book}, 80 pasatiempos variados a color", "hashtags": tags},
            {"board": "palabras", "image": IMG["inside"], "title": f"Crucigramas, autodefinidos y sopas de letras en un solo libro · {book}",
             "description": f"Así es por dentro {book}: crucigramas con definiciones originales en español, autodefinidos, sopas de letras temáticas y mucho más. Ideal para quien disfruta con las palabras. Interior a color y soluciones incluidas.",
             "altText": f"Cuatro páginas interiores de {book}: sopa de letras, sudoku, crucigrama y autodefinido", "hashtags": ["crucigramas", "autodefinidos", "sopadeletras", "pasatiempos", "juegosdepalabras"]},
            {"board": "logica", "image": IMG["includes"], "title": f"20 sudokus, 6 kakuros y 10 laberintos para entrenar la lógica ({lv})",
             "description": f"{book} incluye 20 sudokus, 6 kakuros y 10 laberintos, además de sopas de letras, crucigramas y autodefinidos: 80 pasatiempos en total, {lv}. Perfecto para ejercitar la concentración cada día.",
             "altText": f"Portada de {book} y lista de lo que incluye", "hashtags": ["sudoku", "kakuro", "laberintos", "juegosdelogica", "pasatiempos"]},
            {"board": "regalos", "image": IMG["cover"], "title": f"Regalo para amantes de los pasatiempos: {book}",
             "description": "¿Buscas un regalo original para alguien que no suelta el lápiz? Un libro de 80 pasatiempos variados a todo color: sudokus, crucigramas, sopas de letras, autodefinidos y más. Un detalle que dura semanas.",
             "altText": f"Libro de pasatiempos {book} como idea de regalo", "hashtags": ["ideasderegalo", "regalosoriginales", "pasatiempos", "regalonavidad"]},
            {"board": "memoria", "image": IMG["mockup"], "title": f"Ejercicios para la mente: 80 pasatiempos para cada día ({book})",
             "description": f"Unos minutos al día de pasatiempos variados ayudan a mantener la mente activa. {book} alterna juegos de palabras, de números y de lógica para que cada página sea distinta. {lv.capitalize()}.",
             "altText": f"Montaje del libro {book} con dos páginas interiores", "hashtags": ["mentesana", "ejerciciosmentales", "memoria", "pasatiempos"]},
            {"board": "serie", "image": IMG["inside"], "title": f"Un vistazo al interior de {book}",
             "description": f"Mira cómo son las páginas de {book}: cuadrículas amplias, colores suaves y un pasatiempo distinto en cada página. Soluciones al final para comprobar tus respuestas.",
             "altText": f"Páginas interiores de {book}", "hashtags": tags[:5]},
        ])
    for n, v in enumerate(vols, 1):
        for p in v:
            p["book"] = f"{serie} {n}"
    intro = {"board": "serie", "book": f"{serie} 1", "image": IMG["mockup"], "title": "Mente Activa: la serie de pasatiempos que sube de nivel contigo",
             "description": "Tres volúmenes con 80 pasatiempos variados cada uno: el 1 de nivel fácil a medio, el 2 de nivel medio y el 3 de medio a difícil. Sopas de letras, sudokus, crucigramas, autodefinidos, laberintos y kakuros a todo color.",
             "altText": "Libro Mente Activa 1, primer volumen de la serie", "hashtags": tags}
    pack = {"board": "regalos", "book": f"{serie} 3", "image": IMG["mockup"], "title": "Pack de regalo: los 3 volúmenes de Mente Activa",
            "description": "Regala la serie completa: 240 pasatiempos variados en tres libros de dificultad creciente. Para quien ya lo ha resuelto todo y quiere más reto. Interior a color y soluciones incluidas.",
            "altText": "Libro Mente Activa 3, el volumen más difícil de la serie", "hashtags": ["ideasderegalo", "pasatiempos", "regalonavidad", "sudoku"]}
    # One pin a day. Gift pins before 21 December; boards and volumes alternate.
    K = {"cover": 0, "inside": 1, "includes": 2, "gift": 3, "memory": 4, "peek": 5}
    order = ["intro", (1, "cover"), (2, "gift"), "pack", (1, "inside"), (3, "gift"), (2, "cover"), (1, "gift"), (3, "includes"), (2, "inside"),
             (1, "memory"), (3, "cover"), (2, "includes"), (1, "includes"), (3, "inside"), (2, "memory"), (3, "memory"), (1, "peek"), (2, "peek"), (3, "peek")]
    pins = [intro if o == "intro" else pack if o == "pack" else vols[o[0] - 1][K[o[1]]] for o in order]
    assert len({id(p) for p in pins}) == 20
    for p in pins:
        p["notes"] = NOTE_LINK
        p["link"] = ""
    return {
        "nitebooks": "pinterest/1",
        "name": "Mente Activa (3 volúmenes)",
        "boards": boards,
        "schedule": {"start": "2026-12-14", "everyDays": 1, "times": ["19:30"]},
        "pins": pins,
    }


def pin(board, book, image, title, description, alt, tags, **extra) -> dict:
    p = {"board": board, "book": book, "image": IMG[image], "title": title, "description": description, "altText": alt, "hashtags": tags}
    p.update(extra)
    return p


def finish(pins: list[dict]) -> list[dict]:
    assert len({id(p) for p in pins}) == len(pins)
    for p in pins:
        p.setdefault("notes", NOTE_LINK)
        p["link"] = ""
    return pins


# ------------------------------------------------------------------ Dibujos de Navidad
def dibujos_navidad() -> dict:
    serie = "Dibujos de Navidad"
    boards = [
        {"id": "serie", "name": "Dibujos de Navidad para colorear", "color": "#c1121f",
         "description": "Dibujos navideños para colorear para niños: árboles de Navidad, muñecos de nieve, regalos, campanas, casitas de jengibre y coronas. La serie Dibujos de Navidad, de 3 a 12 años."},
        {"id": "actividades", "name": "Actividades de Navidad para niños", "color": "#2d6a4f",
         "description": "Ideas de actividades navideñas para niños en casa y en el cole: dibujos para colorear, manualidades sencillas y planes para las vacaciones de Navidad."},
        {"id": "regalos", "name": "Regalos de Navidad para niños", "color": "#bc6c25",
         "description": "Ideas de regalos de Navidad y Reyes para niños y niñas: libros para colorear, cuadernos de actividades y detalles para el calendario de Adviento."},
        {"id": "adviento", "name": "Calendario de Adviento: ideas y actividades", "color": "#1d4e89",
         "description": "Ideas para rellenar el calendario de Adviento: una actividad al día, dibujos para colorear, pequeños regalos y tradiciones navideñas en familia."},
    ]
    age = {1: "de 3 a 6 años", 2: "de 5 a 9 años", 3: "de 8 años en adelante"}
    tags = ["dibujosdenavidad", "colorearnavidad", "navidadniños", "actividadesnavidad", "dibujosparacolorear"]
    vols = []
    for n in (1, 2, 3):
        book = f"{serie} {n}"
        a = age[n]
        vols.append({
            "cover": pin("serie", book, "cover", f"{book}: 28 dibujos navideños para colorear para niños {a}",
                         f"Árboles de Navidad, muñecos de nieve, regalos, campanas, calcetines y casitas de jengibre: 28 dibujos originales para colorear, para niños {a}. Impresos a una cara para que no traspasen. ¡Guárdalo para estas fiestas!",
                         f"Portada del libro para colorear {book}", tags),
            "inside": pin("actividades", book, "inside", f"Dibujos de Navidad para colorear: así es por dentro {book}",
                          f"Un dibujo navideño en cada página, con su título y un paisaje nevado. Para niños {a}: perfecto para las vacaciones, las tardes de invierno o una mesa infantil en la comida de Navidad.",
                          f"Cuatro páginas interiores de {book} con dibujos navideños para colorear", ["actividadesnavidad", "niños", "colorear", "vacacionesdenavidad"]),
            "gift": pin("regalos", book, "includes", f"Regalo de Navidad para niños {a}: libro para colorear",
                        f"{book} incluye 28 dibujos navideños originales para colorear, impresos a una cara y en formato grande. Un regalo sencillo para Navidad, Reyes o el amigo invisible del cole.",
                        f"Portada de {book} y lista de lo que incluye", ["regalosniños", "regalosnavidad", "reyesmagos", "librosparacolorear"]),
            "advent": pin("adviento", book, "mockup", f"Un dibujo de Navidad al día para el calendario de Adviento ({book})",
                          "Idea para el Adviento: cada día, un dibujo navideño para colorear. Árbol, estrella, campanas, galleta de jengibre… 28 dibujos para llegar a Navidad con algo distinto cada tarde.",
                          f"Montaje del libro {book} abierto por dos dibujos", ["calendariodeadviento", "adviento", "navidadenfamilia", "colorear"]),
            "page": pin("actividades", book, "page", f"Dibujo de Navidad para colorear (de {book})",
                        f"Una de las páginas de {book}: un dibujo navideño grande y claro para colorear con ceras, lápices o rotuladores, para niños {a}.",
                        f"Página de muestra de {book}", ["dibujosparacolorear", "navidad", "niños"]),
        })
    for v, n in zip(vols, (1, 2, 3)):
        for p in v.values():
            p["book"] = f"{serie} {n}"
    intro = pin("serie", f"{serie} 2", "mockup", "Dibujos de Navidad: la serie para colorear que crece con los niños",
                "Tres volúmenes con 28 dibujos navideños cada uno: el 1 con formas grandes para los más peques (3 a 6 años), el 2 con más detalles (5 a 9) y el 3 con decoraciones y fondos para los mayores (8 años en adelante).",
                "Libro Dibujos de Navidad 2, segundo volumen de la serie", tags)
    pack = pin("regalos", f"{serie} 3", "cover", "Pack de Navidad para hermanos: los 3 libros de Dibujos de Navidad",
               "¿Varios niños en casa? Cada volumen tiene un nivel distinto, así que cada uno colorea a su medida: 84 dibujos navideños en total. Un regalo para compartir en Navidad o en Reyes.",
               "Portada de Dibujos de Navidad 3", ["regalosniños", "regalosnavidad", "hermanos", "colorear"])
    reyes = [
        pin("regalos", f"{serie} {n}", img, title, desc, f"Libro {serie} {n} como regalo de Reyes", ["reyesmagos", "regalosniños", "colorear", "navidad"],
            date=d, time="10:00", notes="Pin de Reyes (fecha fija). " + NOTE_LINK)
        for n, img, d, title, desc in [
            (1, "cover", "2026-12-27", "Regalo de Reyes para peques de 3 a 6 años: dibujos de Navidad para colorear",
             "Para los más pequeños: 28 dibujos navideños con formas grandes y sencillas, fáciles de colorear. Un detalle para los Reyes Magos que dura todas las vacaciones."),
            (2, "includes", "2026-12-30", "Regalo de Reyes para niños de 5 a 9 años: libro para colorear de Navidad",
             "28 dibujos navideños con paisajes nevados y más detalles. Para colorear en las vacaciones o llevar en el coche y en las visitas a la familia."),
            (3, "inside", "2027-01-03", "Regalo de Reyes para niños mayores: dibujos de Navidad con decoraciones",
             "Dibujos navideños con decoraciones, patrones y fondos para colorear con calma, para niños de 8 años en adelante. Un regalo de última hora para el día de Reyes."),
        ]
    ]
    later = [
        pin(b, f"{serie} {n}", img, t, d, f"Libro {serie} {n}", tags, status="idea",
            notes="Idea para la próxima temporada: prográmalo entre septiembre y octubre de 2027, cuando empiezan las búsquedas de Navidad. " + NOTE_LINK)
        for b, n, img, t, d in [
            ("serie", 1, "inside", "Dibujos de Navidad para colorear: prepara las fiestas con tiempo",
             "Empieza la cuenta atrás: dibujos navideños originales para colorear para niños de 3 a 12 años, en tres niveles."),
            ("regalos", 2, "mockup", "Ideas de regalo de Navidad para niños: un libro para colorear distinto",
             "Un regalo que no necesita pilas: 28 dibujos navideños para colorear, impresos a una cara y en formato grande."),
            ("adviento", 3, "page", "Ideas para el calendario de Adviento: un dibujo navideño al día",
             "Rellena el calendario de Adviento con algo distinto cada día: un dibujo de Navidad para colorear."),
        ]
    ]
    o = [intro, vols[0]["cover"], vols[1]["advent"], vols[2]["cover"], vols[0]["gift"], vols[1]["cover"], pack, vols[2]["inside"],
         vols[0]["advent"], vols[1]["gift"], vols[2]["advent"], vols[0]["inside"], vols[1]["inside"], vols[2]["gift"], vols[0]["page"], vols[1]["page"]]
    pins = finish(o + reyes + later + [vols[2]["page"]])
    return {"nitebooks": "pinterest/1", "name": "Dibujos de Navidad (3 volúmenes)", "boards": boards,
            "schedule": {"start": "2026-12-09", "everyDays": 1, "times": ["10:00"]}, "pins": pins}


# ------------------------------------------------------------------ Mandalas Serenos
def mandalas_serenos() -> dict:
    serie = "Mandalas Serenos"
    boards = [
        {"id": "serie", "name": "Mandalas Serenos · Mandalas para colorear", "color": "#6d597a",
         "description": "La serie Mandalas Serenos: mandalas originales para colorear para adultos, en tres niveles (fácil, medio y experto), impresos a una cara."},
        {"id": "relax", "name": "Colorear para relajarse (antiestrés)", "color": "#13315c",
         "description": "Colorear como pausa antiestrés: mandalas, patrones y libros para colorear para adultos que ayudan a desconectar, concentrarse y descansar."},
        {"id": "regalos", "name": "Regalos para quien ama colorear", "color": "#9c6644",
         "description": "Ideas de regalo para quien disfruta coloreando: libros de mandalas para adultos, cuadernos antiestrés y detalles creativos para Navidad y cumpleaños."},
    ]
    lv = {1: "fáciles y relajantes", 2: "de dificultad media", 3: "detallados para expertos"}
    tags = ["mandalas", "mandalasparacolorear", "colorearadultos", "antiestres", "arteterapia"]
    vols = []
    for n in (1, 2, 3):
        book = f"{serie} {n}"
        l = lv[n]
        vols.append({
            "cover": pin("serie", book, "cover", f"{book}: 40 mandalas {l} para colorear",
                         f"40 mandalas originales {l}, impresos a una cara para que no traspasen. Volumen {n} de la serie {serie}: un rato de calma en cada página. ¡Guárdalo para tu próxima pausa!",
                         f"Portada del libro de mandalas {book}", tags),
            "inside": pin("relax", book, "inside", f"Mandalas para colorear y relajarse: así son las páginas de {book}",
                          f"Mandalas {l} con simetrías y pétalos para colorear con lápices o rotuladores. Colorear unos minutos al día ayuda a desconectar del móvil y a relajarse.",
                          f"Cuatro mandalas interiores de {book}", ["colorearpararelajarse", "antiestres", "mandalas", "mindfulness"]),
            "gift": pin("regalos", book, "includes", f"Regalo para quien ama colorear: {book}",
                        f"{book} incluye 40 mandalas originales {l}, impresos a una cara y en formato grande. Un regalo tranquilo para Navidad, un cumpleaños o el amigo invisible.",
                        f"Portada de {book} y lista de lo que incluye", ["ideasderegalo", "regalosoriginales", "colorearadultos", "regalonavidad"]),
            "mockup": pin("relax", book, "mockup", f"Tu pausa antiestrés: mandalas {l} ({book})",
                          "Prepara un té, elige tus colores y dedica diez minutos a un mandala. Una forma sencilla de bajar el ritmo al final del día.",
                          f"Montaje del libro {book} abierto por dos mandalas", ["autocuidado", "antiestres", "mandalas", "relajacion"]),
            "page": pin("serie", book, "page", f"Mandala para colorear del libro {book}",
                        f"Una de las páginas de {book}: un mandala original {l.split(' ')[0]} para colorear a tu ritmo.",
                        f"Página de muestra de {book}: un mandala para colorear", tags[:4]),
        })
    for v, n in zip(vols, (1, 2, 3)):
        for p in v.values():
            p["book"] = f"{serie} {n}"
    intro = pin("serie", f"{serie} 1", "mockup", "Mandalas Serenos: tres niveles de mandalas para colorear",
                "Empieza con mandalas fáciles y relajantes (volumen 1), sigue con los de dificultad media (2) y termina con los más detallados (3). 120 mandalas originales en total, impresos a una cara.",
                "Libro Mandalas Serenos 1, primer volumen de la serie", tags)
    pack = pin("regalos", f"{serie} 3", "cover", "Pack de regalo: los 3 libros de Mandalas Serenos",
               "Regala la serie completa: 120 mandalas originales en tres niveles de dificultad. Para quien colorea para relajarse y siempre quiere un reto más.",
               "Portada de Mandalas Serenos 3", ["ideasderegalo", "mandalas", "regalonavidad", "colorearadultos"])
    o = [intro, vols[0]["cover"], vols[1]["gift"], pack, vols[2]["cover"], vols[0]["gift"], vols[1]["cover"], vols[2]["gift"],
         vols[0]["inside"], vols[1]["mockup"], vols[2]["inside"], vols[0]["mockup"], vols[1]["inside"], vols[2]["mockup"],
         vols[0]["page"], vols[1]["page"], vols[2]["page"]]
    return {"nitebooks": "pinterest/1", "name": "Mandalas Serenos (3 volúmenes)", "boards": boards,
            "schedule": {"start": "2026-12-10", "everyDays": 1, "times": ["13:00"]}, "pins": finish(o)}


# ------------------------------------------------------------------ Hora del Sudoku
def hora_del_sudoku() -> dict:
    serie = "Hora del Sudoku"
    boards = [
        {"id": "serie", "name": "Hora del Sudoku · Libros de sudokus", "color": "#1b998b",
         "description": "La serie Hora del Sudoku: libros de sudokus 9 × 9 para adultos, dos por página y con soluciones, en tres niveles de dificultad (fácil, difícil y experto)."},
        {"id": "logica", "name": "Sudokus y juegos de lógica", "color": "#3d6a9e",
         "description": "Sudokus, kakuros y laberintos para entrenar la lógica y la concentración. Ideas de libros de pasatiempos para adultos y pasatiempos imprimibles."},
        {"id": "regalos", "name": "Regalos para amantes de los pasatiempos", "color": "#e60023",
         "description": "Ideas de regalo para quien disfruta con los pasatiempos: libros de sudokus, crucigramas y juegos de ingenio para Navidad, cumpleaños y el día del padre o de la madre."},
        {"id": "memoria", "name": "Ejercicios para la mente y la memoria", "color": "#7c3aed",
         "description": "Ejercicios para mantener la mente activa: pasatiempos variados, juegos de memoria y de lógica para adultos y mayores."},
    ]
    lv = {1: "de fácil a medio", 2: "de medio a difícil", 3: "de difícil a experto"}
    tags = ["sudoku", "sudokus", "sudokuparaadultos", "pasatiempos", "juegosdelogica"]
    vols = []
    for n in (1, 2, 3):
        book = f"{serie} {n}"
        l = lv[n]
        vols.append({
            "cover": pin("serie", book, "cover", f"{book}: 160 sudokus {l}, 2 por página",
                         f"160 sudokus clásicos 9 × 9 {l}, con cuadrículas amplias y soluciones al final. Volumen {n} de la serie {serie}. ¡Guárdalo para tu próximo café!",
                         f"Portada del libro de sudokus {book}", tags),
            "inside": pin("logica", book, "inside", f"Así son las páginas de {book}: 2 sudokus por página",
                          f"Dos sudokus 9 × 9 por página, con números grandes y espacio para anotar candidatos. Nivel {l}; la dificultad sube poco a poco a lo largo del libro.",
                          f"Cuatro páginas interiores de {book} con sudokus", ["sudoku", "juegosdelogica", "pasatiempos", "concentracion"]),
            "gift": pin("regalos", book, "includes", f"Regalo para amantes del sudoku: {book} ({l})",
                        f"{book} incluye 160 sudokus {l} con soluciones. Un regalo práctico para quien no sale de casa sin su lápiz: Navidad, cumpleaños, el día del padre o de la madre.",
                        f"Portada de {book} y lista de lo que incluye", ["ideasderegalo", "sudoku", "regalosoriginales", "pasatiempos"]),
            "mind": pin("memoria", book, "mockup", f"Un sudoku al día para mantener la mente activa ({book})",
                        "Propósito para este año: unos minutos de lógica cada día. Los sudokus entrenan la concentración y la paciencia, y este libro trae 160 para todo el trimestre.",
                        f"Montaje del libro {book} abierto por dos páginas de sudokus", ["mentesana", "ejerciciosmentales", "sudoku", "propositos"]),
        })
    for v, n in zip(vols, (1, 2, 3)):
        for p in v.values():
            p["book"] = f"{serie} {n}"
    intro = pin("serie", f"{serie} 1", "mockup", "Hora del Sudoku: 480 sudokus en tres niveles",
                "Tres libros con 160 sudokus 9 × 9 cada uno: de fácil a medio, de medio a difícil y de difícil a experto. Dos por página y con soluciones. Elige tu nivel y sube cuando quieras.",
                "Libro Hora del Sudoku 1, primer volumen de la serie", tags)
    expert = pin("logica", f"{serie} 3", "page", "Sudokus de nivel experto: ¿te atreves?",
                 "Si los sudokus fáciles ya no te bastan, Hora del Sudoku 3 trae 160 sudokus de difícil a experto, con soluciones para comprobar tus respuestas.",
                 "Página de muestra de Hora del Sudoku 3 con sudokus difíciles", ["sudokuexperto", "sudoku", "retos", "juegosdelogica"])
    o = [intro, vols[0]["cover"], vols[1]["gift"], vols[2]["cover"], vols[0]["mind"], vols[1]["cover"], vols[2]["gift"], vols[0]["inside"],
         vols[1]["mind"], expert, vols[0]["gift"], vols[1]["inside"], vols[2]["mind"], vols[2]["inside"]]
    return {"nitebooks": "pinterest/1", "name": "Hora del Sudoku (3 volúmenes)", "boards": boards,
            "schedule": {"start": "2026-12-26", "everyDays": 1, "times": ["16:00"]}, "pins": finish(o)}


# ------------------------------------------------------------------ Libros publicados (calendario único)
def libros_publicados() -> dict:
    """Single calendar with only the books already on sale (Etsy / KDP), 2 pins a day from 11 Dec."""
    boards = [
        {"id": "mente", "name": "Mente Activa · Pasatiempos para adultos", "color": "#52796f",
         "description": "La serie Mente Activa: libros de pasatiempos variados a todo color para adultos (sopas de letras, sudokus, crucigramas, autodefinidos, laberintos y kakuros) en tres niveles."},
        {"id": "sudoku", "name": "Hora del Sudoku · Libros de sudokus", "color": "#1b998b",
         "description": "La serie Hora del Sudoku: libros de sudokus 9 × 9 para adultos, dos por página y con soluciones, de fácil a experto."},
        {"id": "genios", "name": "Mini Genios · Pasatiempos para niños", "color": "#f59e0b",
         "description": "Mini Genios: libros de pasatiempos a todo color para niños de 6 a 9 años. Laberintos, sopas de letras y sudokus sencillos para aprender jugando."},
        {"id": "mandalas", "name": "Mandalas Serenos · Mandalas para colorear", "color": "#6d597a",
         "description": "La serie Mandalas Serenos: libros de mandalas originales para colorear, impresos a una cara, de fáciles y relajantes a detallados para expertos."},
        {"id": "mayores", "name": "Pasatiempos para mayores · Letra grande", "color": "#b5543a",
         "description": "Pasatiempos fáciles de leer para personas mayores: sopas de letras con letra grande y ejercicios para mantener la mente activa. Ideas de regalo para abuelos."},
        {"id": "viaje", "name": "Pasatiempos para viajes y vacaciones", "color": "#0891b2",
         "description": "Libros de pasatiempos para llevar de viaje, a la playa o en vacaciones: formato de bolsillo, sudokus, sopas de letras y actividades para niños."},
        {"id": "regalos", "name": "Regalos para amantes de los pasatiempos", "color": "#e60023",
         "description": "Ideas de regalo para Navidad, Reyes y cumpleaños: libros de sudokus, crucigramas, pasatiempos para niños y mandalas para colorear."},
        {"id": "relax", "name": "Colorear para relajarse (antiestrés)", "color": "#7c3aed",
         "description": "Mandalas y libros para colorear antiestrés para adultos: colorear para desconectar, concentrarse y relajarse."},
    ]
    etsy = "Añade el enlace de Etsy del libro."
    kdp = "Añade el enlace de Amazon del libro."
    P = []

    def add(board, book, image, title, desc, alt, tags, note):
        P.append(pin(board, book, image, title, desc, alt, tags, notes=note))
        return P[-1]

    # --- gifts first (before Christmas and Reyes)
    gifts = []
    for n, l in ((1, "de fácil a medio"), (2, "de nivel medio"), (3, "de medio a difícil")):
        gifts.append(add("regalos", f"Mente Activa {n}", "includes", f"Regalo para mentes inquietas: Mente Activa {n}, 80 pasatiempos {l}",
                         f"Sopas de letras, sudokus, crucigramas, autodefinidos, laberintos y kakuros a todo color, {l}, con soluciones. Un regalo para Navidad o Reyes que da horas de entretenimiento.",
                         f"Portada de Mente Activa {n} y lista de lo que incluye", ["ideasderegalo", "pasatiempos", "regalosdenavidad", "crucigramas"], etsy))
    for n, l in ((1, "de fácil a medio"), (2, "de medio a difícil"), (3, "de difícil a experto")):
        gifts.append(add("regalos", f"Hora del Sudoku {n}", "includes", f"Regalo para amantes del sudoku: Hora del Sudoku {n} ({l})",
                         f"160 sudokus 9 × 9 {l}, dos por página y con soluciones. Un regalo práctico para quien no sale de casa sin su lápiz: Navidad, Reyes o cumpleaños.",
                         f"Portada de Hora del Sudoku {n} y lista de lo que incluye", ["ideasderegalo", "sudoku", "regalosoriginales", "pasatiempos"], etsy))
    for n in (1, 2, 3):
        gifts.append(add("regalos", f"Mini Genios {n}", "includes", f"Regalo para niños de 6 a 9 años: Mini Genios {n}, pasatiempos a todo color",
                         "Laberintos, sopas de letras con palabras fáciles y sudokus sencillos para aprender jugando. Un regalo de Navidad o Reyes que entretiene sin pantallas.",
                         f"Portada de Mini Genios {n} y lista de lo que incluye", ["regalosparaniños", "actividadesparaniños", "pasatiemposinfantiles", "sinpantallas"], etsy))
    for n, l in ((1, "fáciles y relajantes"), (2, "de dificultad media"), (3, "detallados para expertos")):
        gifts.append(add("regalos", f"Mandalas Serenos {n}", "includes", f"Regalo para quien ama colorear: Mandalas Serenos {n}, 40 mandalas {l}",
                         f"40 mandalas originales {l}, impresos a una cara para que los rotuladores no traspasen. Un regalo tranquilo para Navidad, Reyes o un cumpleaños.",
                         f"Portada de Mandalas Serenos {n} y lista de lo que incluye", ["regalosoriginales", "mandalas", "colorearadultos", "antiestres"], etsy))
    gifts.append(add("mayores", "Sopas de letras con letra grande para mayores", "includes", "Regalo para los abuelos: 100 sopas de letras con letra grande",
                     "Letra extragrande, cuadrículas despejadas y solo 10 palabras por página, con un tema distinto en cada sopa. Un regalo para que los mayores mantengan la mente activa.",
                     "Portada del libro de sopas de letras con letra grande y lista de lo que incluye", ["regaloparaabuelos", "sopadeletras", "letragrande", "pasatiemposparamayores"], kdp))
    gifts.append(add("viaje", "Pasatiempos de viaje2", "includes", "Pasatiempos de viaje: el libro de bolsillo para las vacaciones",
                     "90 pasatiempos en tamaño 6 × 9 (15 × 23 cm): sopas de letras, sudokus, laberintos y crucigramas, con soluciones. Pequeño y ligero para el tren, el avión o la playa.",
                     "Portada del libro Pasatiempos de viaje y lista de lo que incluye", ["pasatiemposdeviaje", "vacaciones", "sudoku", "sopadeletras"], kdp))

    # --- series intros
    intros = [
        add("mente", "Mente Activa 1", "mockup", "Mente Activa: la serie de pasatiempos que sube de nivel contigo",
            "Tres libros con 80 pasatiempos variados a todo color: de fácil a medio, de nivel medio y de medio a difícil. Empieza por el que más te apetezca.",
            "Montaje del libro Mente Activa 1 abierto", ["pasatiempos", "pasatiemposparaadultos", "crucigramas", "sudoku"], etsy),
        add("sudoku", "Hora del Sudoku 1", "mockup", "Hora del Sudoku: 480 sudokus en tres niveles",
            "Tres libros con 160 sudokus 9 × 9 cada uno, dos por página y con soluciones: de fácil a medio, de medio a difícil y de difícil a experto.",
            "Montaje del libro Hora del Sudoku 1 abierto por dos páginas de sudokus", ["sudoku", "sudokuparaadultos", "juegosdelogica", "pasatiempos"], etsy),
        add("genios", "Mini Genios 1", "mockup", "Mini Genios: pasatiempos para aprender jugando (6 a 9 años)",
            "Tres cuadernos a todo color con laberintos, sopas de letras y sudokus para niños. Cada volumen trae temas nuevos: animales, el mar, el espacio, la casa…",
            "Montaje del cuaderno Mini Genios 1 abierto", ["actividadesparaniños", "pasatiemposinfantiles", "laberintos", "aprenderjugando"], etsy),
        add("mandalas", "Mandalas Serenos 1", "mockup", "Mandalas Serenos: 120 mandalas originales en tres niveles",
            "Tres libros de 40 mandalas para colorear, de fáciles y relajantes a detallados para expertos, cada uno distinto e impresos a una cara.",
            "Montaje del libro Mandalas Serenos 1 abierto", ["mandalas", "mandalasparacolorear", "colorearadultos", "arteterapia"], etsy),
    ]

    # --- covers and interiors, every book in two more boards
    looks = []
    for n, l, extra in ((1, "nivel fácil a medio", "mayores"), (2, "nivel medio", "viaje"), (3, "nivel medio a difícil", "mente")):
        b = f"Mente Activa {n}"
        looks.append(add("mente", b, "cover", f"{b}: 80 pasatiempos variados a todo color ({l})",
                         f"Volumen {n} de Mente Activa: sopas de letras, sudokus, crucigramas, autodefinidos, laberintos y kakuros que se alternan página a página. {l.capitalize()}, con soluciones.",
                         f"Portada del libro {b}", ["pasatiempos", "pasatiemposparaadultos", "librodepasatiempos", "ejerciciosmentales"], etsy))
        looks.append(add(extra, b, "inside", f"Así es por dentro {b}: un pasatiempo distinto en cada página",
                         "Interior a todo color con cuadrículas amplias y letra clara. Ideal para entrenar la memoria, la lógica y el vocabulario sin caer en la rutina.",
                         f"Cuatro páginas interiores de {b}", ["mentesana", "crucigramas", "sopadeletras", "pasatiempos"], etsy))
    for n, l, extra in ((1, "de fácil a medio", "viaje"), (2, "de medio a difícil", "mayores"), (3, "de difícil a experto", "sudoku")):
        b = f"Hora del Sudoku {n}"
        looks.append(add("sudoku", b, "cover", f"{b}: 160 sudokus {l}, 2 por página",
                         f"160 sudokus clásicos 9 × 9 {l}, con cuadrículas amplias y soluciones al final. Volumen {n} de Hora del Sudoku. ¡Guárdalo para tu próximo café!",
                         f"Portada del libro de sudokus {b}", ["sudoku", "sudokus", "sudokuparaadultos", "juegosdelogica"], etsy))
        looks.append(add(extra, b, "inside", f"Así son las páginas de {b}: 2 sudokus por página",
                         f"Dos sudokus 9 × 9 por página, con números grandes y espacio para anotar. Nivel {l}; la dificultad sube poco a poco a lo largo del libro.",
                         f"Cuatro páginas interiores de {b} con sudokus", ["sudoku", "concentracion", "pasatiempos", "juegosdelogica"], etsy))
    for n, t, extra in ((1, "animales, frutas, colores y la escuela", "viaje"), (2, "el mar, el espacio, deportes y transporte", "genios"), (3, "fantasía, la casa, el cuerpo y el campo", "viaje")):
        b = f"Mini Genios {n}"
        looks.append(add("genios", b, "cover", f"{b}: pasatiempos a todo color para niños de 6 a 9 años",
                         f"20 laberintos, 20 sopas de letras con palabras fáciles y 16 sudokus sencillos. Temas de este volumen: {t}.",
                         f"Portada del cuaderno {b}", ["actividadesparaniños", "pasatiemposinfantiles", "laberintosparaniños", "aprenderjugando"], etsy))
        looks.append(add(extra, b, "inside", f"{b} por dentro: laberintos, sopas de letras y sudokus para niños",
                         "Páginas a todo color con dibujos claros y retos a su medida: perfectas para las vacaciones, los viajes en coche o una tarde sin pantallas.",
                         f"Cuatro páginas interiores de {b}", ["niños", "vacaciones", "sinpantallas", "actividadesparaniños"], etsy))
    for n, l in ((1, "fáciles y relajantes"), (2, "de dificultad media"), (3, "detallados para expertos")):
        b = f"Mandalas Serenos {n}"
        looks.append(add("mandalas", b, "cover", f"{b}: 40 mandalas {l} para colorear",
                         f"40 mandalas originales {l}, todos distintos: flores, lotos, estrellas, encajes y diseños geométricos. Impresos a una cara para que no traspasen.",
                         f"Portada del libro {b}", ["mandalas", "mandalasparacolorear", "libroparacolorear", "colorearadultos"], etsy))
        looks.append(add("relax", b, "inside", f"Colorear para relajarse: así son los mandalas de {b}",
                         "Colorear mandalas ayuda a desconectar y a concentrarse. Cada página es un diseño distinto, con el reverso en blanco para que uses rotuladores sin miedo.",
                         f"Cuatro mandalas para colorear del interior de {b}", ["antiestres", "colorearpararelajarse", "mandalas", "arteterapia"], etsy))
    b = "Sopas de letras con letra grande para mayores"
    looks.append(add("mayores", b, "cover", "Sopas de letras con letra grande para mayores: 100 temas distintos",
                     "Un libro para leer sin esfuerzo: letra extragrande, cuadrículas despejadas y 10 palabras por página. Animales, cocina, viajes, oficios, música…",
                     "Portada del libro de sopas de letras con letra grande", ["sopadeletras", "letragrande", "pasatiemposparamayores", "estimulacioncognitiva"], kdp))
    looks.append(add("mayores", b, "inside", "Sopas de letras fáciles de leer: así son las páginas",
                     "Cuadrículas grandes y palabras claras para que los mayores disfruten sin forzar la vista. Mantener la mente activa también puede ser un rato agradable.",
                     "Páginas interiores con sopas de letras en letra grande", ["mayores", "sopadeletras", "mentesana", "letragrande"], kdp))
    b = "Pasatiempos de viaje2"
    looks.append(add("viaje", b, "cover", "Pasatiempos de viaje: sopas de letras, sudokus, laberintos y crucigramas",
                     "Libro de bolsillo (15 × 23 cm) con 30 sopas de letras, 30 sudokus, 16 laberintos y 14 crucigramas, con soluciones. Para el avión, el tren o la playa.",
                     "Portada del libro de bolsillo Pasatiempos de viaje", ["pasatiemposdeviaje", "librodebolsillo", "vacaciones", "pasatiempos"], kdp))
    looks.append(add("viaje", b, "inside", "Pasatiempos de viaje por dentro: un reto distinto en cada página",
                     "Sopas de letras, sudokus, laberintos y crucigramas alternados para que el viaje se pase volando. Tamaño bolsillo, ligero y con soluciones.",
                     "Páginas interiores de Pasatiempos de viaje", ["viajes", "sudoku", "crucigramas", "sopadeletras"], kdp))

    # order: series intros and gifts first (Christmas), then covers and interiors mixed
    order = intros[:2] + gifts[:6] + intros[2:] + gifts[6:] + looks
    assert len(order) == len(P) and len({id(p) for p in order}) == len(P)
    for p in order:
        p["link"] = ""
    return {"nitebooks": "pinterest/1", "name": "Libros publicados (Etsy y KDP)", "boards": boards,
            "schedule": {"start": "2026-12-11", "everyDays": 1, "times": ["10:00", "20:00"]}, "pins": order}


PLANS = {"mente-activa": mente_activa, "dibujos-de-navidad": dibujos_navidad, "mandalas-serenos": mandalas_serenos, "hora-del-sudoku": hora_del_sudoku, "libros-publicados": libros_publicados}

if __name__ == "__main__":
    only = sys.argv[1:]
    for slug, fn in PLANS.items():
        if not only or slug in only:
            write(slug, fn())
