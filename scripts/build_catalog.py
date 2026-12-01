"""Builds the Fast Books sales catalogue: resources/fastbooks/catalogo/<tipo>/<id>.json + index.json.

30 market-oriented books (10 per type). Each one has a clear niche, a single audience and
level, a template, complete KDP/Etsy metadata and cover texts. Market notes per book are kept
in "nota" (shown in the app). Run: backend/.venv/Scripts/python.exe scripts/build_catalog.py
"""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "resources" / "fastbooks" / "catalogo"

COPY_SOLUTIONS = "Las soluciones están al final del libro."
INSTR_WS = "Busca las palabras de la lista en la sopa de letras. Pueden estar en horizontal, en vertical o en diagonal. Tacha cada palabra en la lista cuando la encuentres."
INSTR_SUDOKU = "Completa la cuadrícula para que cada fila, cada columna y cada bloque contengan todos los números sin repetir ninguno. Cada sudoku tiene una única solución."
INSTR_MAZE = "Encuentra el camino desde la entrada hasta la salida sin atravesar ninguna pared."
INSTR_CROSS = "Escribe en las casillas las palabras que responden a cada definición, en horizontal y en vertical."
INSTR_ARROW = "Cada casilla con definición indica con una flecha la dirección en la que se escribe la respuesta. Las palabras se cruzan entre sí."
INSTR_KAKURO = "Rellena las casillas blancas con números del 1 al 9. Cada bloque debe sumar la cifra indicada y no puede repetir números."

def instructions(title, *parts):
    return {"title": title, "text": "\n\n".join(parts)}


def book(id, type, nota, title, subtitle, description, keywords, categories, age, etsy_title, tags, fmt, plan, sections, extras=None, cover=None, seed=None):
    assert len(keywords) == 7 and all(len(k) <= 50 for k in keywords), id
    assert len(tags) == 13 and all(len(t) <= 20 for t in tags), (id, [t for t in tags if len(t) > 20])
    assert len(description) <= 4000 and len(etsy_title) <= 140, id
    doc = {
        "nitebooks": "fastbook/1",
        "type": type,
        **({"seed": seed} if seed else {}),
        "book": {
            "title": title,
            "subtitle": subtitle,
            "author": "",
            "description": description,
            "keywords": keywords,
            "categories": categories,
            "language": "Español",
            "ageRange": age,
            "paperType": "white",
            "etsy": {"title": etsy_title, "tags": tags, "description": description},
        },
        "format": {"colorMode": "bw", **fmt},
        "plan": plan,
        "sections": sections,
    }
    if extras:
        doc["extras"] = extras
    if cover:
        doc["cover"] = cover
    return id, type, nota, doc


def ws_page(theme, words):
    return {"theme": theme, "words": words}


XMAS_WS = [
    ws_page("Decoración", ["ABETO", "GUIRNALDA", "ESPUMILLON", "ESTRELLA", "BOLA", "CAMPANA", "LAZO", "VELA", "CORONA", "LUCES", "ACEBO", "MUERDAGO"]),
    ws_page("Dulces navideños", ["TURRON", "POLVORON", "MAZAPAN", "ROSCON", "MANTECADO", "PESTIÑO", "BOMBON", "CHOCOLATE", "BARQUILLO", "GALLETA", "ALMENDRA", "NUEZ"]),
    ws_page("Invierno", ["NIEVE", "COPO", "FRIO", "BUFANDA", "GUANTES", "GORRO", "HIELO", "TRINEO", "ESQUI", "ABRIGO", "CHIMENEA", "MANTA"]),
    ws_page("Fiesta", ["NOCHEBUENA", "NOCHEVIEJA", "UVAS", "CAMPANADAS", "BRINDIS", "COTILLON", "FAMILIA", "CENA", "MESA", "ALEGRIA", "BAILE", "CONFETI"]),
    ws_page("Regalos", ["REGALO", "PAQUETE", "CARTA", "DESEO", "SORPRESA", "JUGUETE", "CALCETIN", "PAPEL", "CINTA", "CAJA", "TARJETA", "ILUSION"]),
    ws_page("Tradiciones", ["VILLANCICO", "ZAMBOMBA", "PANDERETA", "CORO", "CANCION", "BELEN", "PASTOR", "ESTABLO", "CAMELLO", "RENO", "ANGEL", "LUCERO"]),
]

XMAS_WORDS = [
    "nieve\nreno\nvela\nregalo\nabeto\ngorro",
    "turrón\nestrella\nbola\nlazo\ncarta\nfrío",
    "campana\nluces\ncena\nuvas\ncoro\ntrineo",
    "bufanda\nguantes\nhielo\ncopo\nmanta\ncaja",
    "familia\ndeseo\ncinta\npapel\nfiesta\nbaile",
    "chimenea\ncorona\nacebo\nángel\ncamello\npastor",
    "polvorón\nmazapán\nroscón\ngalleta\nnuez\nbombón",
    "invierno\nabrigo\nesquí\nmontaña\nfrío\nsol",
    "villancico\nzambomba\npandereta\ncanción\nbelén\nestablo",
    "sorpresa\njuguete\ncalcetín\ntarjeta\nilusión\nalegría",
    "nochebuena\nnochevieja\ncampanadas\nbrindis\nconfeti\nmesa",
    "guirnalda\nmuérdago\nespumillón\nestrella\nvela\nluces",
]
XMAS_PHRASES = [
    "Nieva en la montaña.\nEl abeto tiene luces.",
    "Escribo mi carta.\nCantamos villancicos.",
    "Comemos turrón.\nMi gorro es rojo.",
    "Hace mucho frío.\nAbro un regalo.",
    "La estrella brilla.\nFeliz año nuevo.",
    "La familia cena junta.\nHacemos un muñeco.",
    "El reno corre rápido.\nSuena la campana.",
    "Me pongo la bufanda.\nCae un copo de nieve.",
]

C = []

# =================================================================== PASATIEMPOS
C.append(book(
    "p01-sopas-letra-grande-mayores", "puzzles",
    "Nicho con más demanda en pasatiempos: letra grande para mayores (cuadrícula 12×12, 10 palabras, vocabulario fácil). Planteado como volumen 1 de una serie.",
    "Sopas de letras con letra grande para mayores", "100 sopas de letras temáticas fáciles de leer · Volumen 1",
    "Un libro pensado para leer sin esfuerzo: 100 sopas de letras con letra extragrande, cuadrículas despejadas y solo 10 palabras por página. Cada sopa tiene un tema distinto (animales, cocina, viajes, oficios, naturaleza, música…) y el vocabulario va de lo más sencillo a lo un poco más retador.\n\nIdeal para mantener la mente activa, entretener las tardes y regalar a padres, abuelos y personas con vista cansada. Las soluciones están al final.\n\n• 100 sopas de letras de 12 × 12\n• Letra grande y alto contraste\n• Una sopa por página\n• Soluciones incluidas",
    ["sopa de letras letra grande", "pasatiempos para mayores", "sopas de letras adultos mayores", "libro de pasatiempos abuelos", "estimulación cognitiva mayores", "sopa de letras fácil", "regalo para abuelos"],
    "Libros > Pasatiempos y juegos > Sopas de letras", "Adultos y mayores",
    "Sopas de letras letra grande para mayores – 100 pasatiempos imprimibles en español",
    ["sopa de letras", "letra grande", "pasatiempos", "mayores", "abuelos", "imprimible", "estimulacion", "juegos de palabras", "pdf español", "regalo abuelos", "actividades mayores", "busca palabras", "memoria"],
    {"trim": "8.5x11", "template": "letra-grande"},
    {"solutions": "end", "solutionsPerPage": 4, "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
    [{"kind": "wordsearch", "count": 100, "params": {"source": "*", "largePrint": True, "level": {"progression": [1, 2]}, "directions": {"horizontal": True, "vertical": True, "diagonal": False, "reversed": False}}}],
    {"instructions": instructions("Cómo se juega", INSTR_WS, "Las palabras solo van de izquierda a derecha y de arriba abajo, para que sean más fáciles de encontrar.", COPY_SOLUTIONS)},
    {"tagline": "100 sopas de letras", "backPoints": ["100 sopas de letras temáticas", "Letra grande, fácil de leer", "Solo horizontal y vertical", "Soluciones incluidas"]}, 101))

C.append(book(
    "p02-sudokus-letra-grande", "puzzles",
    "Sudoku en letra grande es uno de los superventas para mayores; uno por página y dificultad creciente para que sirva de fácil a difícil.",
    "Sudokus con letra grande", "120 sudokus de fácil a difícil, uno por página",
    "120 sudokus 9 × 9 con números grandes y una cuadrícula amplia en la que se escribe con comodidad. La dificultad sube poco a poco: los primeros son perfectos para empezar y los últimos piden concentración.\n\nTodos tienen solución única y se han graduado por las técnicas necesarias para resolverlos, no solo por el número de pistas.\n\n• 120 sudokus, uno por página\n• 40 fáciles, 40 medios y 40 difíciles\n• Letra grande\n• Soluciones al final",
    ["sudoku letra grande", "sudokus para mayores", "sudoku fácil a difícil", "libro de sudokus adultos", "pasatiempos de números", "sudoku 9x9", "regalo para abuelos"],
    "Libros > Pasatiempos y juegos > Sudoku", "Adultos y mayores",
    "Sudokus letra grande – 120 sudokus de fácil a difícil, uno por página (PDF imprimible)",
    ["sudoku", "letra grande", "sudokus", "pasatiempos", "mayores", "imprimible", "juegos de logica", "numeros", "pdf español", "regalo abuelos", "mente activa", "sudoku facil", "sudoku dificil"],
    {"trim": "8.5x11", "template": "letra-grande"},
    {"solutions": "end", "solutionsPerPage": 6, "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
    [{"kind": "sudoku", "count": 120, "params": {"size": 9, "largePrint": True, "difficulty": {"progression": ["easy", "medium", "hard"]}}}],
    {"instructions": instructions("Cómo se juega", INSTR_SUDOKU, "Empieza por los primeros: la dificultad aumenta a lo largo del libro.", COPY_SOLUTIONS)},
    {"tagline": "120 sudokus", "backPoints": ["120 sudokus de 9 × 9", "De fácil a difícil", "Números grandes", "Soluciones incluidas"]}, 102))

C.append(book(
    "p03-gimnasia-mental-mayores", "puzzles",
    "«Estimulación cognitiva» y pasatiempos variados para mayores: mezcla alternada para que no aburra; letra grande.",
    "Gimnasia mental para mayores", "Pasatiempos variados con letra grande: sopas de letras, sudokus, laberintos y crucigramas",
    "Un cuaderno de ejercicios para la mente con cuatro tipos de pasatiempos que se alternan página a página para no caer en la rutina: sopas de letras, sudokus, laberintos y crucigramas, todos con letra grande y dificultad suave.\n\nPerfecto para el día a día, para centros de mayores y talleres de memoria, o como regalo útil.\n\n• 30 sopas de letras\n• 30 sudokus\n• 20 laberintos\n• 12 crucigramas\n• Letra grande y soluciones al final",
    ["estimulación cognitiva mayores", "pasatiempos para mayores", "ejercicios de memoria", "libro de actividades adultos", "letra grande", "cuaderno de pasatiempos", "regalo para abuelos"],
    "Libros > Pasatiempos y juegos > Juegos de lógica", "Adultos y mayores",
    "Gimnasia mental para mayores – pasatiempos variados con letra grande (PDF imprimible)",
    ["estimulacion", "mayores", "pasatiempos", "memoria", "letra grande", "sudoku", "sopa de letras", "crucigramas", "laberintos", "imprimible", "talleres memoria", "residencias", "regalo abuelos"],
    {"trim": "8.5x11", "template": "mente-zen"},
    {"order": "interleaved", "solutions": "end", "solutionsPerPage": 4, "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
    [
        {"kind": "wordsearch", "count": 30, "params": {"source": "*", "largePrint": True, "level": 1, "directions": {"horizontal": True, "vertical": True, "diagonal": False, "reversed": False}}},
        {"kind": "sudoku", "count": 30, "params": {"size": 9, "largePrint": True, "difficulty": {"progression": ["easy", "medium"]}}},
        {"kind": "maze", "count": 20, "params": {"difficulty": {"progression": ["easy", "medium"]}, "shape": {"cycle": ["rect", "circular"]}}},
        {"kind": "crossword", "count": 12, "params": {"source": "*", "level": 1, "largePrint": True}},
    ],
    {"instructions": instructions("Cómo usar este libro", "Haz un poco cada día: unos minutos bastan. Los pasatiempos se alternan para ejercitar distintas capacidades.", INSTR_WS, INSTR_SUDOKU, INSTR_MAZE, INSTR_CROSS, COPY_SOLUTIONS)},
    {"tagline": "92 pasatiempos variados", "backPoints": ["Sopas, sudokus, laberintos y crucigramas", "Alternados para no aburrir", "Letra grande", "Soluciones incluidas"]}, 103))

C.append(book(
    "p04-autodefinidos", "puzzles",
    "El autodefinido es un clásico de quiosco en España con poca oferta en KDP; nivel medio-alto para adultos.",
    "Autodefinidos", "80 autodefinidos de dificultad media y alta para adultos",
    "El pasatiempo favorito de los quioscos, ahora en un libro: 80 autodefinidos con definiciones originales y cuadrículas bien rellenas. Empiezan con un nivel medio y terminan con retos para expertos.\n\nDefiniciones claras, sin trampas raras, y un vocabulario variado: naturaleza, historia, cocina, ciencia, viajes, deporte y mucho más.\n\n• 80 autodefinidos\n• Definiciones originales en español\n• Dificultad creciente\n• Soluciones al final",
    ["autodefinidos", "autodefinidos para adultos", "libro de autodefinidos", "pasatiempos en español", "crucigramas autodefinidos", "pasatiempos de palabras", "regalo para adultos"],
    "Libros > Pasatiempos y juegos > Crucigramas", "Adultos",
    "Autodefinidos para adultos – 80 pasatiempos en español con soluciones (PDF imprimible)",
    ["autodefinidos", "crucigramas", "pasatiempos", "adultos", "español", "imprimible", "juegos palabras", "definiciones", "pdf", "regalo", "mente activa", "vocabulario", "quiosco"],
    {"trim": "8.5x11", "template": "vintage"},
    {"solutions": "end", "solutionsPerPage": 6, "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
    [{"kind": "arrowword", "count": 80, "params": {"source": "*", "level": {"progression": [2, 3]}}}],
    {"instructions": instructions("Cómo se juega", INSTR_ARROW, COPY_SOLUTIONS)},
    {"tagline": "80 autodefinidos", "backPoints": ["80 autodefinidos", "Definiciones originales", "De nivel medio a experto", "Soluciones incluidas"]}, 104))

C.append(book(
    "p05-crucigramas-adultos", "puzzles",
    "Crucigramas en español para adultos: menos competencia que en inglés; definiciones propias y variedad temática.",
    "Crucigramas para adultos", "70 crucigramas en español con definiciones originales",
    "70 crucigramas de tamaño cómodo con definiciones claras y originales, escritas en español de España. Cada crucigrama mezcla vocabulario de muchos temas, de la cocina a la ciencia, y el nivel va subiendo a lo largo del libro.\n\nUn pasatiempo clásico para relajarse, aprender palabras nuevas y mantener la mente en forma.\n\n• 70 crucigramas\n• Definiciones originales\n• Nivel medio a avanzado\n• Soluciones al final",
    ["crucigramas en español", "crucigramas para adultos", "libro de crucigramas", "pasatiempos de palabras", "crucigramas con soluciones", "juegos de palabras adultos", "regalo para adultos"],
    "Libros > Pasatiempos y juegos > Crucigramas", "Adultos",
    "Crucigramas en español para adultos – 70 crucigramas con soluciones (PDF imprimible)",
    ["crucigramas", "español", "adultos", "pasatiempos", "imprimible", "definiciones", "juegos palabras", "vocabulario", "pdf", "regalo", "mente activa", "con soluciones", "palabras cruzadas"],
    {"trim": "8.5x11", "template": "geometrico"},
    {"solutions": "end", "solutionsPerPage": 4, "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
    [{"kind": "crossword", "count": 70, "params": {"source": "*", "level": {"progression": [2, 3]}, "maxSize": 13, "wordCount": 12}}],
    {"instructions": instructions("Cómo se juega", INSTR_CROSS, COPY_SOLUTIONS)},
    {"tagline": "70 crucigramas", "backPoints": ["70 crucigramas en español", "Definiciones originales", "Nivel medio a avanzado", "Soluciones incluidas"]}, 105))

C.append(book(
    "p06-sudoku-experto", "puzzles",
    "Público fiel de sudoku avanzado: dificultad difícil y experta, dos por página para ofrecer 150 en un libro manejable.",
    "Sudoku experto", "150 sudokus difíciles y diabólicos para jugadores avanzados",
    "Para quien los sudokus fáciles ya no son suficientes: 150 sudokus 9 × 9 de nivel difícil y experto que exigen técnicas avanzadas. Todos tienen solución única y se han graduado por las técnicas necesarias para resolverlos.\n\nDos sudokus por página, con espacio para tomar notas.\n\n• 150 sudokus difíciles y expertos\n• Solución única garantizada\n• Dos por página\n• Soluciones al final",
    ["sudoku difícil", "sudoku experto", "sudokus para adultos", "libro de sudokus", "sudoku diabólico", "juegos de lógica", "sudoku 9x9"],
    "Libros > Pasatiempos y juegos > Sudoku", "Adultos",
    "Sudoku experto – 150 sudokus difíciles y diabólicos con soluciones (PDF imprimible)",
    ["sudoku", "sudoku dificil", "sudoku experto", "logica", "adultos", "pasatiempos", "imprimible", "numeros", "pdf", "reto mental", "con soluciones", "9x9", "diabolico"],
    {"trim": "8.5x11", "template": "detective"},
    {"solutions": "end", "solutionsPerPage": 6, "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
    [{"kind": "sudoku", "count": 150, "perPage": 2, "params": {"size": 9, "difficulty": {"progression": ["hard", "expert"]}}}],
    {"instructions": instructions("Reglas", INSTR_SUDOKU, "Nivel difícil en la primera mitad y experto en la segunda.", COPY_SOLUTIONS)},
    {"tagline": "150 sudokus de nivel experto", "backPoints": ["150 sudokus 9 × 9", "Nivel difícil y experto", "Solución única", "Soluciones incluidas"]}, 106))

C.append(book(
    "p07-kakuro-y-sudoku", "puzzles",
    "Lógica numérica para quien ya domina el sudoku: el kakuro tiene poca oferta en español.",
    "Kakuro y sudoku", "100 retos de lógica numérica: 50 kakuros y 50 sudokus",
    "Si te gustan los números, este libro es para ti: 50 kakuros (las «sumas cruzadas») y 50 sudokus, de nivel medio a difícil, todos con solución única.\n\nEl kakuro combina la lógica del sudoku con un poco de cálculo mental, y es el siguiente paso perfecto para los aficionados.\n\n• 50 kakuros\n• 50 sudokus\n• Nivel medio a difícil\n• Instrucciones y soluciones",
    ["kakuro", "kakuro en español", "sudoku y kakuro", "juegos de lógica numérica", "pasatiempos de números", "libro de lógica adultos", "sumas cruzadas"],
    "Libros > Pasatiempos y juegos > Juegos de lógica", "Adultos",
    "Kakuro y sudoku – 100 retos de lógica numérica con soluciones (PDF imprimible)",
    ["kakuro", "sudoku", "logica", "numeros", "pasatiempos", "adultos", "imprimible", "sumas cruzadas", "calculo mental", "pdf", "reto", "con soluciones", "juegos mente"],
    {"trim": "8.5x11", "template": "art-deco"},
    {"solutions": "end", "solutionsPerPage": 4, "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
    [
        {"kind": "kakuro", "count": 50, "params": {"rows": 9, "cols": 9, "difficulty": {"progression": ["medium", "hard"]}}},
        {"kind": "sudoku", "count": 50, "params": {"size": 9, "difficulty": {"progression": ["medium", "hard"]}}},
    ],
    {"instructions": instructions("Reglas", INSTR_KAKURO, INSTR_SUDOKU, COPY_SOLUTIONS)},
    {"tagline": "100 retos de lógica", "backPoints": ["50 kakuros", "50 sudokus", "Nivel medio a difícil", "Soluciones incluidas"]}, 107))

C.append(book(
    "p08-laberintos-ninos-6-8", "puzzles",
    "Actividades infantiles por franja de edad (6-8 años): laberintos rectangulares y circulares de dificultad creciente.",
    "Laberintos para niños de 6 a 8 años", "80 laberintos divertidos de fácil a difícil",
    "80 laberintos para que los peques entrenen la atención, la paciencia y el trazo mientras se divierten. Empiezan muy sencillos y se van complicando poco a poco, alternando laberintos cuadrados y redondos.\n\nUn cuaderno perfecto para viajes, vacaciones y tardes de lluvia, sin pantallas.\n\n• 80 laberintos\n• Cuadrados y circulares\n• Dificultad creciente\n• Soluciones al final",
    ["laberintos para niños", "libro de laberintos", "actividades niños 6 años", "pasatiempos infantiles", "cuaderno de actividades", "laberintos 6 a 8 años", "regalo niños"],
    "Libros > Infantil > Actividades, juegos y pasatiempos", "6-8 años",
    "Laberintos para niños de 6 a 8 años – 80 laberintos imprimibles con soluciones",
    ["laberintos", "niños", "actividades", "6 años", "7 años", "8 años", "imprimible", "pasatiempos", "sin pantallas", "vacaciones", "cuaderno", "atencion", "pdf infantil"],
    {"trim": "8.5x11", "template": "marino"},
    {"solutions": "end", "solutionsPerPage": 4, "extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [{"kind": "maze", "count": 80, "params": {"difficulty": {"progression": ["easy", "medium", "hard"]}, "shape": {"cycle": ["rect", "rect", "circular"]}}}],
    None,
    {"tagline": "80 laberintos", "backPoints": ["80 laberintos", "Cuadrados y circulares", "De fácil a difícil", "Soluciones incluidas"]}, 108))

C.append(book(
    "p09-pasatiempos-de-viaje", "puzzles",
    "Formato bolsillo 6×9 para viajes y vacaciones (regalo de verano); mezcla de cuatro pasatiempos.",
    "Pasatiempos de viaje", "Libro de bolsillo con sopas de letras, sudokus, laberintos y crucigramas",
    "Un libro de pasatiempos pequeño y ligero para llevar en la mochila, en el avión o en la playa. Alterna sopas de letras, sudokus, laberintos y crucigramas para que nunca te aburras.\n\nTamaño 6 × 9 pulgadas (15 × 23 cm), ideal para viajar.\n\n• 30 sopas de letras\n• 30 sudokus\n• 16 laberintos\n• 14 crucigramas\n• Soluciones al final",
    ["pasatiempos de viaje", "libro de pasatiempos de bolsillo", "pasatiempos para vacaciones", "sopa de letras sudoku", "pasatiempos variados adultos", "regalo de verano", "libro de pasatiempos pequeño"],
    "Libros > Pasatiempos y juegos", "Adultos",
    "Pasatiempos de viaje – sopas de letras, sudokus, laberintos y crucigramas (PDF imprimible)",
    ["pasatiempos", "viaje", "vacaciones", "bolsillo", "sopa de letras", "sudoku", "crucigramas", "laberintos", "imprimible", "verano", "playa", "regalo", "pdf español"],
    {"trim": "6x9", "template": "cuaderno-de-viaje"},
    {"order": "interleaved", "solutions": "end", "solutionsPerPage": 2, "extras": ["title_page", "copyright", "blank_to_even"]},
    [
        {"kind": "wordsearch", "count": 30, "params": {"source": "*", "level": 2, "rows": 12, "cols": 12, "wordCount": 12}},
        {"kind": "sudoku", "count": 30, "params": {"size": 9, "difficulty": {"progression": ["easy", "medium", "hard"]}}},
        {"kind": "maze", "count": 16, "params": {"difficulty": "medium", "shape": {"cycle": ["rect", "circular"]}}},
        {"kind": "crossword", "count": 14, "params": {"source": "*", "level": 2, "maxSize": 11, "wordCount": 10}},
    ],
    None,
    {"layout": "split", "tagline": "90 pasatiempos para el viaje", "backPoints": ["Tamaño bolsillo 6 × 9", "4 tipos de pasatiempos", "Soluciones incluidas"]}, 109))

C.append(book(
    "p10-pasatiempos-navidad", "puzzles",
    "Temporada de Navidad (publicar 6-8 semanas antes): sopas temáticas con vocabulario navideño propio + sudokus y laberintos.",
    "Pasatiempos de Navidad", "Sopas de letras navideñas, sudokus y laberintos para toda la familia",
    "Un libro de pasatiempos para disfrutar en familia durante las fiestas: sopas de letras con palabras de Navidad (dulces, decoración, invierno, tradiciones…), sudokus para todos los niveles y laberintos.\n\nUn detalle perfecto para el amigo invisible, el calcetín o las tardes de vacaciones.\n\n• 6 sopas de letras navideñas\n• 12 sudokus de fácil a difícil\n• 10 laberintos\n• Soluciones al final",
    ["pasatiempos de navidad", "sopa de letras navidad", "regalo amigo invisible", "libro de actividades navidad", "pasatiempos en familia", "regalo de navidad barato", "sudokus navidad"],
    "Libros > Pasatiempos y juegos", "Toda la familia",
    "Pasatiempos de Navidad – sopas de letras navideñas, sudokus y laberintos (PDF imprimible)",
    ["navidad", "pasatiempos", "sopa de letras", "amigo invisible", "familia", "sudoku", "laberintos", "imprimible", "fiestas", "regalo navidad", "invierno", "actividades", "pdf"],
    {"trim": "8.5x11", "template": "navidad"},
    {"order": "interleaved", "solutions": "end", "solutionsPerPage": 4, "extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [
        {"kind": "wordsearch", "count": 6, "params": {"rows": 14, "cols": 14, "wordCount": 12}, "pages": XMAS_WS},
        {"kind": "sudoku", "count": 12, "params": {"size": 9, "difficulty": {"progression": ["easy", "medium", "hard"]}}},
        {"kind": "maze", "count": 10, "params": {"difficulty": {"progression": ["easy", "medium"]}, "shape": {"cycle": ["circular", "rect"]}}},
    ],
    None,
    {"tagline": "Pasatiempos para toda la familia", "backPoints": ["Sopas de letras navideñas", "Sudokus de fácil a difícil", "Laberintos", "Soluciones incluidas"]}, 110))

# =================================================================== CALIGRAFÍA
HW_BASE = {"fontId": "playwrite-es", "guide": "montessori"}

C.append(book(
    "h01-trazos-3-4-anos", "handwriting",
    "Preescritura (3-4 años): el primer escalón de la lectoescritura; una sola franja de edad, filas grandes.",
    "Mi primer cuaderno de trazos", "Preescritura para niños de 3 y 4 años",
    "El primer paso antes de escribir letras: líneas, ondas, bucles, zigzags, espirales y arcos para repasar con el dedo, con lápiz o con ceras. Cada ficha tiene un modelo, copias que se desvanecen poco a poco y espacio para practicar solo.\n\nFilas grandes y sin prisas, pensadas para manos pequeñas.\n\n• 30 fichas de trazos\n• Pauta amplia\n• Copias que se desvanecen\n• Ideal para 3 y 4 años",
    ["preescritura 3 años", "cuaderno de trazos", "grafomotricidad infantil", "aprender a escribir", "actividades 3 años", "cuaderno infantil", "trazos para niños"],
    "Libros > Infantil > Aprendizaje temprano", "3-4 años",
    "Cuaderno de trazos para niños de 3 y 4 años – preescritura imprimible",
    ["preescritura", "trazos", "grafomotricidad", "3 años", "4 años", "infantil", "imprimible", "montessori", "aprender escribir", "fichas", "motricidad fina", "educacion", "pdf infantil"],
    {"trim": "8.5x11", "template": "animalitos"},
    {"extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [{"kind": "handwriting", "count": 30, "params": {"exercise": "prewriting", "rowHeightPt": 72, "rowGapPt": 18, "copies": 4, "strokes": {"cycle": [["lines", "waves"], ["loops", "zigzag"], ["arcs", "spirals"], ["lines", "zigzag", "waves"], ["loops", "arcs", "spirals"]]}}}],
    None,
    {"tagline": "30 fichas de trazos", "backPoints": ["Líneas, ondas, bucles y espirales", "Filas grandes", "Copias que se desvanecen", "Para 3 y 4 años"]}))

C.append(book(
    "h02-abecedario-montessori-4-5", "handwriting",
    "Abecedario con pauta Montessori (4-5 años), el formato más buscado en caligrafía infantil; incluye la ñ.",
    "Aprendo las letras", "El abecedario en minúscula y mayúscula con pauta Montessori · 4 y 5 años",
    "Un cuaderno para aprender a escribir todas las letras del abecedario, de la a a la z, con la ñ incluida. Cada letra tiene su ficha con modelo en minúscula y en mayúscula, copias para repasar que se desvanecen y espacio para escribir solo.\n\nCon pauta Montessori de cuatro líneas y una letra escolar clara.\n\n• 27 fichas, una por letra\n• Minúscula y mayúscula\n• 3 fichas de trazos para calentar\n• Pauta Montessori",
    ["caligrafía pauta montessori", "aprender las letras", "cuaderno de caligrafía infantil", "abecedario para niños", "lectoescritura 4 años", "caligrafía 5 años", "aprender a escribir"],
    "Libros > Infantil > Aprendizaje temprano > Abecedario", "4-5 años",
    "Aprendo las letras – caligrafía del abecedario con pauta Montessori (4-5 años)",
    ["caligrafia", "montessori", "abecedario", "letras", "4 años", "5 años", "lectoescritura", "imprimible", "infantil", "fichas", "aprender escribir", "educacion", "pdf infantil"],
    {"trim": "8.5x11", "template": "arcoiris-escolar"},
    {"extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [
        {"kind": "handwriting", "count": 3, "params": {"exercise": "prewriting", "rowHeightPt": 64, "strokes": ["lines", "waves", "loops", "zigzag"]}},
        {"kind": "handwriting", "count": 27, "params": {**HW_BASE, "exercise": "letters", "case": "both", "rowHeightPt": 64, "copies": 4, "startDot": True}},
    ],
    None,
    {"tagline": "De la a a la z", "backPoints": ["Las 27 letras, con la ñ", "Minúscula y mayúscula", "Pauta Montessori", "Para 4 y 5 años"]}))

C.append(book(
    "h03-numeros-0-20", "handwriting",
    "Números (3-5 años): complemento natural del abecedario, muy buscado junto a él; una página por número.",
    "Aprendo los números", "Caligrafía de números del 0 al 20 para niños de 3 a 5 años",
    "Un cuaderno para aprender a escribir los números del 0 al 20. Cada número tiene su página con un modelo grande, copias para repasar y espacio para practicar, y antes hay unas fichas de trazos para soltar la mano.\n\nPerfecto para infantil y para reforzar en casa.\n\n• 21 fichas, del 0 al 20\n• 3 fichas de trazos\n• Pauta Montessori\n• Copias que se desvanecen",
    ["aprender los números", "caligrafía de números", "números para niños", "cuaderno infantil 4 años", "números del 0 al 20", "matemáticas infantil", "aprender a escribir números"],
    "Libros > Infantil > Aprendizaje temprano > Números", "3-5 años",
    "Aprendo los números del 0 al 20 – caligrafía de números para niños (PDF imprimible)",
    ["numeros", "caligrafia", "infantil", "3 años", "4 años", "5 años", "montessori", "imprimible", "matematicas", "fichas", "aprender", "repasar", "pdf infantil"],
    {"trim": "8.5x11", "template": "fiesta-pop"},
    {"extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [
        {"kind": "handwriting", "count": 3, "params": {"exercise": "prewriting", "rowHeightPt": 64, "strokes": ["lines", "arcs", "loops", "zigzag"]}},
        {"kind": "handwriting", "count": 21, "params": {**HW_BASE, "exercise": "numbers", "rowHeightPt": 64, "copies": 5}, "pages": [{"content": str(n), "title": f"El número {n}"} for n in range(21)]},
    ],
    None,
    {"tagline": "Del 0 al 20", "backPoints": ["Una página por número", "Fichas de trazos", "Pauta Montessori", "Para 3 a 5 años"]}))

C.append(book(
    "h04-silabas-5-6", "handwriting",
    "Lectoescritura por sílabas (5-6 años): sigue al abecedario en la progresión escolar.",
    "Sílabas directas", "Lectoescritura paso a paso: sílabas y primeras palabras · 5 y 6 años",
    "El paso siguiente después de las letras: escribir y leer sílabas. Cada ficha trabaja una consonante con las cinco vocales (ma, me, mi, mo, mu…) y al final del cuaderno se practican palabras sencillas.\n\nCon pauta Montessori y modelos para repasar.\n\n• 15 fichas de sílabas directas\n• 10 fichas de palabras fáciles\n• Pauta Montessori\n• Para 5 y 6 años",
    ["sílabas para niños", "lectoescritura 5 años", "caligrafía sílabas", "aprender a leer y escribir", "cuaderno de sílabas", "caligrafía 6 años", "método silábico"],
    "Libros > Infantil > Aprendizaje temprano > Lectura", "5-6 años",
    "Sílabas directas – lectoescritura y caligrafía para 5 y 6 años (PDF imprimible)",
    ["silabas", "lectoescritura", "caligrafia", "5 años", "6 años", "leer", "escribir", "montessori", "imprimible", "fichas", "primaria", "infantil", "pdf"],
    {"trim": "8.5x11", "template": "jardin-de-letras"},
    {"extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [
        {"kind": "handwriting", "count": 15, "params": {**HW_BASE, "exercise": "syllables", "rowHeightPt": 58, "copies": 4}},
        {"kind": "handwriting", "count": 10, "params": {**HW_BASE, "exercise": "words", "rowHeightPt": 54, "level": 1, "source": {"cycle": ["animales", "casa", "comida", "frutas-verduras", "familia-ciudad"]}}},
    ],
    None,
    {"tagline": "Paso a paso", "backPoints": ["15 fichas de sílabas", "10 fichas de palabras", "Pauta Montessori", "Para 5 y 6 años"]}))

C.append(book(
    "h05-primeras-palabras-5-7", "handwriting",
    "Vocabulario temático para escribir (5-7 años): 30 fichas con palabras de la vida diaria por temas.",
    "Mis primeras palabras", "Caligrafía de palabras por temas: animales, casa, comida, ropa y más · 5 a 7 años",
    "Un cuaderno para escribir palabras de verdad: animales, cosas de casa, frutas, ropa, el cuerpo, los transportes… Cada ficha tiene palabras de un tema con modelo, copias para repasar y espacio libre.\n\nUna forma divertida de ampliar vocabulario mientras se mejora la letra.\n\n• 30 fichas de palabras\n• 10 temas de la vida diaria\n• Vocabulario fácil\n• Pauta Montessori",
    ["caligrafía palabras niños", "cuaderno de caligrafía 6 años", "vocabulario infantil", "lectoescritura", "aprender a escribir palabras", "caligrafía primaria", "fichas de caligrafía"],
    "Libros > Infantil > Aprendizaje temprano > Lectura", "5-7 años",
    "Mis primeras palabras – caligrafía de palabras por temas para niños de 5 a 7 años",
    ["caligrafia", "palabras", "vocabulario", "5 años", "6 años", "7 años", "lectoescritura", "imprimible", "fichas", "primaria", "montessori", "infantil", "pdf"],
    {"trim": "8.5x11", "template": "pizarra-azul"},
    {"extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [{"kind": "handwriting", "count": 30, "params": {**HW_BASE, "exercise": "words", "rowHeightPt": 52, "level": 1, "source": {"cycle": ["animales", "casa", "comida", "frutas-verduras", "ropa", "cuerpo", "transporte", "familia-ciudad", "escuela", "colores-formas"]}}}],
    None,
    {"tagline": "30 fichas de palabras", "backPoints": ["10 temas de la vida diaria", "Vocabulario fácil", "Pauta Montessori", "Para 5 a 7 años"]}))

C.append(book(
    "h06-frases-6-8", "handwriting",
    "Frases cortas (6-8 años): consolidación de la escritura en primaria; frases variadas sin repetir entre libros.",
    "Frases para practicar", "Caligrafía de frases cortas para niños de 6 a 8 años",
    "Cuando ya se escriben palabras, toca unirlas en frases. Este cuaderno tiene frases cortas y cotidianas para copiar con buena letra, con un modelo, copias para repasar y una línea para escribir solo.\n\nLas frases empiezan muy cortas y se alargan poco a poco.\n\n• 30 fichas de frases\n• De cortas a medias\n• Pauta Montessori\n• Para 6 a 8 años",
    ["caligrafía frases", "cuaderno caligrafía primaria", "caligrafía 7 años", "mejorar la letra niños", "fichas de caligrafía", "escritura primaria", "lectoescritura"],
    "Libros > Infantil > Aprendizaje temprano > Escritura", "6-8 años",
    "Frases para practicar – caligrafía de frases cortas para niños de 6 a 8 años",
    ["caligrafia", "frases", "primaria", "6 años", "7 años", "8 años", "escritura", "imprimible", "fichas", "buena letra", "montessori", "repaso", "pdf"],
    {"trim": "8.5x11", "template": "montessori-natural"},
    {"extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [{"kind": "handwriting", "count": 30, "params": {**HW_BASE, "exercise": "phrases", "rowHeightPt": 48, "copies": 2, "phraseCount": 2, "phraseLevel": {"progression": [1, 2]}}}],
    None,
    {"tagline": "30 fichas de frases", "backPoints": ["Frases cortas y cotidianas", "De cortas a medias", "Pauta Montessori", "Para 6 a 8 años"]}))

C.append(book(
    "h07-mayusculas-4-6", "handwriting",
    "Mayúsculas (4-6 años): muchos colegios empiezan por la mayúscula; nicho específico con poca oferta.",
    "Escribo en mayúsculas", "Caligrafía de letras y palabras en mayúscula para 4 a 6 años",
    "Un cuaderno para aprender las letras en MAYÚSCULA, ideal para los colegios que empiezan la lectoescritura con letra de palo. Primero cada letra del abecedario, con la Ñ, y después palabras sencillas en mayúscula.\n\nModelo, copias que se desvanecen y espacio libre en cada ficha.\n\n• 27 fichas de letras mayúsculas\n• 6 fichas de palabras\n• Punto de inicio del trazo\n• Para 4 a 6 años",
    ["letras mayúsculas niños", "caligrafía mayúsculas", "letra de palo", "aprender a escribir 4 años", "abecedario mayúsculas", "lectoescritura infantil", "cuaderno de letras"],
    "Libros > Infantil > Aprendizaje temprano > Abecedario", "4-6 años",
    "Escribo en mayúsculas – caligrafía de letras y palabras en mayúscula (4-6 años)",
    ["mayusculas", "caligrafia", "letra de palo", "abecedario", "4 años", "5 años", "6 años", "imprimible", "infantil", "fichas", "lectoescritura", "aprender", "pdf"],
    {"trim": "8.5x11", "template": "granja"},
    {"extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [
        {"kind": "handwriting", "count": 27, "params": {**HW_BASE, "fontId": "andika", "exercise": "letters", "case": "upper", "rowHeightPt": 62, "startDot": True}},
        {"kind": "handwriting", "count": 6, "params": {**HW_BASE, "fontId": "andika", "exercise": "words", "case": "upper", "level": 1, "rowHeightPt": 54, "source": {"cycle": ["animales", "campo", "comida"]}}},
    ],
    None,
    {"tagline": "De la A a la Z", "backPoints": ["27 letras en mayúscula", "Palabras sencillas", "Punto de inicio del trazo", "Para 4 a 6 años"]}))

C.append(book(
    "h08-mejora-tu-letra-adultos", "handwriting",
    "Caligrafía para adultos («mejora tu letra»): micro-nicho en crecimiento; pauta doble más pequeña y frases largas.",
    "Mejora tu letra", "Cuaderno de caligrafía para adultos y adolescentes",
    "Una letra bonita y legible se puede entrenar a cualquier edad. Este cuaderno propone práctica guiada con pauta doble: primero palabras y después frases, con modelos para repasar y líneas para escribir solo.\n\nDedica diez minutos al día y notarás la diferencia: más regularidad, mejor inclinación y una escritura más relajada.\n\n• 15 fichas de palabras\n• 25 fichas de frases\n• Pauta doble\n• Para adolescentes y adultos",
    ["mejorar la letra adultos", "caligrafía para adultos", "cuaderno de caligrafía adultos", "letra bonita", "ejercicios de caligrafía", "aprender caligrafía", "regalo para adultos"],
    "Libros > Arte > Caligrafía", "Adolescentes y adultos",
    "Mejora tu letra – cuaderno de caligrafía para adultos (PDF imprimible)",
    ["caligrafia", "adultos", "mejorar letra", "letra bonita", "escritura", "imprimible", "fichas", "pauta", "practica diaria", "adolescentes", "lettering", "cuaderno", "pdf"],
    {"trim": "8.5x11", "template": "caligrafia-elegante"},
    {"extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
    [
        {"kind": "handwriting", "count": 15, "params": {"fontId": "playwrite-es", "guide": "double", "exercise": "words", "level": 3, "rowHeightPt": 38, "rowGapPt": 10, "copies": 3, "source": {"cycle": ["naturaleza", "plantas", "emociones", "musica-arte", "geografia"]}}},
        {"kind": "handwriting", "count": 25, "params": {"fontId": "playwrite-es", "guide": "double", "exercise": "phrases", "rowHeightPt": 36, "rowGapPt": 10, "copies": 2, "phraseCount": 3, "phraseLevel": {"progression": [2, 3]}}},
    ],
    {"instructions": instructions("Cómo practicar", "Siéntate con la espalda recta y apoya bien el antebrazo. Repasa primero el modelo despacio y después escribe sin guía.", "Mejor diez minutos cada día que una hora a la semana.")},
    {"tagline": "40 fichas de práctica", "backPoints": ["Palabras y frases", "Pauta doble", "Práctica guiada", "Para adolescentes y adultos"]}))

C.append(book(
    "h09-caligrafia-navidad", "handwriting",
    "Estacional de Navidad (5-7 años): vocabulario y frases navideñas escritas para el libro; publicar en octubre-noviembre.",
    "Caligrafía de Navidad", "Escribe y repasa palabras y frases navideñas · 5 a 7 años",
    "Un cuaderno de caligrafía con todo el espíritu de la Navidad: palabras de dulces, decoración, invierno y tradiciones, y frases cortas para escribir con buena letra durante las vacaciones.\n\nUn regalo útil y diferente para el calcetín o los Reyes Magos.\n\n• 12 fichas de palabras navideñas\n• 8 fichas de frases\n• Pauta Montessori\n• Para 5 a 7 años",
    ["caligrafía navidad", "cuaderno de vacaciones navidad", "regalo navidad niños", "actividades navidad niños", "caligrafía 6 años", "fichas navidad", "lectoescritura"],
    "Libros > Infantil > Actividades, juegos y pasatiempos", "5-7 años",
    "Caligrafía de Navidad – palabras y frases navideñas para niños de 5 a 7 años",
    ["navidad", "caligrafia", "niños", "vacaciones", "5 años", "6 años", "7 años", "imprimible", "fichas", "regalo navidad", "invierno", "actividades", "pdf"],
    {"trim": "8.5x11", "template": "navidad"},
    {"extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [
        {"kind": "handwriting", "count": 12, "params": {**HW_BASE, "exercise": "words", "rowHeightPt": 52, "title": "Palabras de Navidad"}, "pages": [{"content": w} for w in XMAS_WORDS]},
        {"kind": "handwriting", "count": 8, "params": {**HW_BASE, "exercise": "phrases", "rowHeightPt": 50, "copies": 2, "title": "Frases de Navidad"}, "pages": [{"content": p} for p in XMAS_PHRASES]},
    ],
    None,
    {"tagline": "Escribe la Navidad", "backPoints": ["Palabras navideñas", "Frases cortas", "Pauta Montessori", "Para 5 a 7 años"]}))

C.append(book(
    "h10-cuaderno-verano-6-7", "handwriting",
    "Cuaderno de vacaciones de verano (6-7 años): producto estacional fuerte en España; repaso completo en orden.",
    "Cuaderno de verano de caligrafía", "Repaso de letras, sílabas, palabras y frases para niños de 6 y 7 años",
    "Un cuaderno de vacaciones para no perder la buena letra en verano: un repaso ordenado del abecedario, las sílabas, las palabras y las frases, con fichas cortas que se hacen en pocos minutos al día.\n\n• 14 fichas de letras\n• 8 fichas de sílabas\n• 10 fichas de palabras\n• 8 fichas de frases\n• Pauta Montessori",
    ["cuaderno de vacaciones", "cuaderno de verano caligrafía", "repaso verano 1 primaria", "caligrafía 6 años", "actividades verano niños", "fichas de repaso", "lectoescritura"],
    "Libros > Infantil > Actividades, juegos y pasatiempos", "6-7 años",
    "Cuaderno de verano de caligrafía – repaso para niños de 6 y 7 años (PDF imprimible)",
    ["cuaderno verano", "vacaciones", "caligrafia", "repaso", "6 años", "7 años", "primaria", "imprimible", "fichas", "letras", "silabas", "frases", "pdf"],
    {"trim": "8.5x11", "template": "sol-y-verano"},
    {"extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [
        {"kind": "handwriting", "count": 14, "params": {**HW_BASE, "exercise": "letters", "case": "lower", "rowHeightPt": 52}, "pages": [{"content": p} for p in ["a b", "c d", "e f", "g h", "i j", "k l", "m n", "ñ o", "p q", "r s", "t u", "v w", "x y", "z"]]},
        {"kind": "handwriting", "count": 8, "params": {**HW_BASE, "exercise": "syllables", "rowHeightPt": 50}},
        {"kind": "handwriting", "count": 10, "params": {**HW_BASE, "exercise": "words", "level": 1, "rowHeightPt": 48, "source": {"cycle": ["mar", "tiempo-clima", "deportes", "juegos-fiestas", "naturaleza"]}}},
        {"kind": "handwriting", "count": 8, "params": {**HW_BASE, "exercise": "phrases", "rowHeightPt": 46, "copies": 2, "phraseCount": 2, "phraseLevel": 1}},
    ],
    None,
    {"tagline": "40 fichas de repaso", "backPoints": ["Letras, sílabas, palabras y frases", "Fichas cortas", "Pauta Montessori", "Para 6 y 7 años"]}))

# =================================================================== COLOREAR
MOT = ["petal", "leaf", "drop", "arc", "dots"]

C.append(book(
    "c01-mandalas-bold-easy", "coloring",
    "Tendencia «Bold & Easy» (líneas gruesas, formas grandes): la más citada para colorear en 2026; a una cara.",
    "Mandalas Bold & Easy", "Diseños grandes y sencillos con líneas gruesas para colorear sin estrés",
    "Mandalas con formas grandes y líneas gruesas, pensados para colorear rápido y sin agobios con rotuladores, ceras o lápices. Perfectos para principiantes, para personas con poca vista o pulso y para quien busca un rato de calma sin detalles diminutos.\n\nCada dibujo va impreso a una cara para que los rotuladores no traspasen.\n\n• 50 mandalas sencillos\n• Líneas gruesas\n• Impresos a una cara\n• Para adultos y principiantes",
    ["mandalas para colorear adultos", "bold and easy colorear", "libro para colorear fácil", "colorear adultos principiantes", "mandalas sencillos", "libro antiestrés", "colorear líneas gruesas"],
    "Libros > Arte > Libros para colorear para adultos", "Adultos",
    "Mandalas Bold & Easy – 50 mandalas sencillos de líneas gruesas para colorear (PDF)",
    ["mandalas", "colorear", "bold and easy", "adultos", "principiantes", "lineas gruesas", "antiestres", "imprimible", "relajacion", "pdf", "rotuladores", "sencillo", "regalo"],
    {"trim": "8.5x11", "template": "arcoiris"},
    {"singleSided": True, "extras": ["title_page", "copyright", "blank_to_even"]},
    [{"kind": "coloring", "count": 50, "params": {"source": "mandala", "lineWidthPt": 2.6, "mandala": {"axes": {"cycle": [6, 8, 10, 12]}, "layers": {"cycle": [3, 4]}, "complexity": {"cycle": [1, 2]}, "motifs": {"cycle": [["petal", "leaf"], ["drop", "arc"], ["petal", "dots"], ["leaf", "arc"]]}}}}],
    None,
    {"tagline": "50 mandalas fáciles", "backPoints": ["Formas grandes y líneas gruesas", "Ideal para principiantes", "Impresos a una cara"]}, 301))

C.append(book(
    "c02-mandalas-mayores", "coloring",
    "Colorear para mayores (estimulación y motricidad): trazo grueso, complejidad baja-media; nicho complementario de los pasatiempos letra grande.",
    "Mandalas para mayores", "Dibujos sencillos para colorear, relajarse y ejercitar la mente",
    "Mandalas de dificultad suave con líneas bien marcadas, pensados para personas mayores: ayudan a relajarse, a concentrarse y a mantener la motricidad fina, sin dibujos tan pequeños que cansen la vista.\n\nUna actividad tranquila para casa, residencias y centros de día.\n\n• 40 mandalas de dificultad suave\n• Líneas gruesas y bien marcadas\n• Impresos a una cara\n• Para mayores",
    ["libro para colorear mayores", "mandalas para mayores", "actividades para mayores", "colorear para abuelos", "estimulación cognitiva", "mandalas fáciles", "regalo para abuelos"],
    "Libros > Arte > Libros para colorear para adultos", "Mayores",
    "Mandalas para mayores – 40 dibujos sencillos para colorear (PDF imprimible)",
    ["mayores", "colorear", "mandalas", "abuelos", "residencias", "estimulacion", "motricidad", "imprimible", "relajacion", "pdf", "actividades", "sencillo", "regalo abuelos"],
    {"trim": "8.5x11", "template": "mente-zen"},
    {"singleSided": True, "extras": ["title_page", "copyright", "blank_to_even"]},
    [{"kind": "coloring", "count": 40, "params": {"source": "mandala", "lineWidthPt": 2.2, "mandala": {"axes": {"cycle": [8, 10, 12]}, "layers": {"progression": [3, 4, 5]}, "complexity": {"progression": [1, 2]}, "motifs": MOT}}}],
    None,
    {"tagline": "40 mandalas sencillos", "backPoints": ["Dificultad suave", "Líneas bien marcadas", "Impresos a una cara"]}, 302))

C.append(book(
    "c03-mandalas-experto", "coloring",
    "Mandalas para expertos (alta complejidad, línea fina): público adulto exigente; diferenciado del mandala genérico.",
    "Mandalas para expertos", "50 mandalas muy detallados para colorear con calma",
    "Para quien disfruta de los detalles: 50 mandalas complejos, con muchas capas y simetrías de hasta 24 ejes, ideales para lápices de colores de punta fina y rotuladores finos.\n\nHoras de concentración y calma. Cada dibujo va impreso a una cara.\n\n• 50 mandalas de alta complejidad\n• Hasta 24 ejes de simetría\n• Línea fina\n• Impresos a una cara",
    ["mandalas para colorear adultos", "mandalas difíciles", "libro antiestrés adultos", "mandalas detallados", "colorear para relajarse", "arteterapia", "libro de mandalas"],
    "Libros > Arte > Libros para colorear para adultos", "Adultos",
    "Mandalas para expertos – 50 mandalas muy detallados para colorear (PDF imprimible)",
    ["mandalas", "colorear", "adultos", "detallados", "dificiles", "antiestres", "arteterapia", "imprimible", "relajacion", "meditacion", "pdf", "zen", "regalo"],
    {"trim": "8.5x11", "template": "mandala-zen"},
    {"singleSided": True, "extras": ["title_page", "copyright", "blank_to_even"]},
    [{"kind": "coloring", "count": 50, "params": {"source": "mandala", "lineWidthPt": 0.8, "mandala": {"axes": {"cycle": [16, 18, 20, 24]}, "layers": {"progression": [8, 9, 10]}, "complexity": {"progression": [4, 5]}, "motifs": MOT}}}],
    None,
    {"tagline": "50 mandalas de alto detalle", "backPoints": ["Hasta 24 ejes de simetría", "Para lápices de punta fina", "Impresos a una cara"]}, 303))

C.append(book(
    "c04-mandalas-ninos", "coloring",
    "Infantil por franja de edad (6-10 años), formato cuadrado 8,5×8,5 típico de libros para niños.",
    "Mandalas para niños", "40 mandalas divertidos para colorear · de 6 a 10 años",
    "Mandalas con formas claras y espacios grandes para que los niños coloreen a gusto, se concentren y se relajen. La dificultad sube poco a poco: los primeros son muy sencillos y los últimos tienen un poco más de detalle.\n\nFormato cuadrado y dibujos a una cara.\n\n• 40 mandalas\n• De sencillos a medios\n• Líneas gruesas\n• Para 6 a 10 años",
    ["mandalas para niños", "libro para colorear niños", "colorear 6 años", "actividades niños", "mandalas infantiles", "dibujos para colorear", "regalo niños"],
    "Libros > Infantil > Actividades, juegos y pasatiempos > Libros para colorear", "6-10 años",
    "Mandalas para niños de 6 a 10 años – 40 dibujos para colorear (PDF imprimible)",
    ["mandalas", "niños", "colorear", "infantil", "6 años", "8 años", "10 años", "imprimible", "actividades", "relajacion", "pdf", "dibujos", "regalo niños"],
    {"trim": "8.5x8.5", "template": "kawaii"},
    {"singleSided": True, "extras": ["belongs_to", "title_page", "copyright", "blank_to_even"]},
    [{"kind": "coloring", "count": 40, "params": {"source": "mandala", "lineWidthPt": 2.0, "mandala": {"axes": {"cycle": [6, 8, 10]}, "layers": {"progression": [3, 4, 5]}, "complexity": {"progression": [1, 2, 3]}, "motifs": {"cycle": [["petal", "dots"], ["leaf", "drop"], MOT]}}}}],
    None,
    {"tagline": "40 mandalas para niños", "backPoints": ["De sencillos a medios", "Líneas gruesas", "Impresos a una cara"]}, 304))

C.append(book(
    "c05-corazones-zen", "coloring",
    "Regalo (San Valentín, Día de la Madre): patrones zen dentro de corazones; tema concreto y vendible.",
    "Corazones para colorear", "Patrones zen en forma de corazón para regalar y relajarse",
    "40 corazones llenos de patrones geométricos y zentangle para colorear con calma. Un regalo bonito para San Valentín, el Día de la Madre o simplemente para alguien especial.\n\nCada diseño combina un mosaico distinto (hexágonos, escamas, triángulos, círculos…) y va impreso a una cara.\n\n• 40 corazones con patrones\n• Dificultad creciente\n• Impresos a una cara\n• Ideal para regalar",
    ["libro para colorear corazones", "regalo día de la madre", "regalo san valentín", "colorear adultos relajante", "patrones zentangle", "libro antiestrés", "regalo para mujer"],
    "Libros > Arte > Libros para colorear para adultos", "Adultos",
    "Corazones para colorear – 40 patrones zen en forma de corazón (PDF imprimible)",
    ["corazones", "colorear", "san valentin", "dia de la madre", "regalo", "zentangle", "patrones", "adultos", "antiestres", "imprimible", "amor", "relajacion", "pdf"],
    {"trim": "8.5x11", "template": "dulce"},
    {"singleSided": True, "extras": ["title_page", "copyright", "blank_to_even"]},
    [{"kind": "coloring", "count": 40, "params": {"source": "pattern", "lineWidthPt": 1.2, "pattern": {"shape": "heart", "fill": "zentangle", "tiling": {"cycle": ["hexagon", "scales", "triangle", "circles", "square"]}, "density": {"progression": [2, 3, 4]}}}}],
    None,
    {"tagline": "40 corazones para colorear", "backPoints": ["Patrones zen y geométricos", "Dificultad creciente", "Impresos a una cara"]}, 305))

C.append(book(
    "c06-estrellas-geometricas", "coloring",
    "Patrones geométricos en estrellas y círculos: variante «celestial» honesta con lo que generamos (geometría, no ilustración).",
    "Estrellas y círculos para colorear", "Patrones geométricos para relajarse",
    "Mosaicos geométricos encerrados en estrellas y círculos: un libro para colorear diferente, ordenado y muy relajante. Combina hexágonos, escamas, triángulos y círculos entrelazados con rellenos zentangle.\n\nLa geometría invita a jugar con el color: degradados, colores fríos y cálidos, o una sola gama por diseño. Los primeros son amplios y sencillos; los últimos, más densos y detallados.\n\n• 40 diseños geométricos\n• Estrellas y círculos\n• Dificultad creciente\n• Impresos a una cara",
    ["patrones geométricos colorear", "libro para colorear adultos", "colorear relajante", "zentangle", "mandalas geométricos", "libro antiestrés", "regalo adultos"],
    "Libros > Arte > Libros para colorear para adultos", "Adultos",
    "Estrellas y círculos – 40 patrones geométricos para colorear (PDF imprimible)",
    ["geometrico", "patrones", "estrellas", "colorear", "adultos", "zentangle", "antiestres", "imprimible", "relajacion", "mosaicos", "pdf", "regalo", "geometria"],
    {"trim": "8.5x11", "template": "galaxia"},
    {"singleSided": True, "extras": ["title_page", "copyright", "blank_to_even"]},
    [{"kind": "coloring", "count": 40, "params": {"source": "pattern", "lineWidthPt": 1.1, "pattern": {"shape": {"cycle": ["star", "circle"]}, "fill": "zentangle", "tiling": {"cycle": ["triangle", "hexagon", "circles", "scales"]}, "density": {"progression": [2, 3, 4, 5]}}}}],
    None,
    {"tagline": "40 diseños geométricos", "backPoints": ["Estrellas y círculos", "Dificultad creciente", "Impresos a una cara"]}, 306))

C.append(book(
    "c07-navidad-colorear", "coloring",
    "Navidad (temporada fuerte): mandalas y estrellas con plantilla navideña; sin personajes con derechos.",
    "Navidad para colorear", "Mandalas y estrellas navideñas para relajarse en las fiestas",
    "Un libro para colorear en las fiestas: mandalas festivos y estrellas con patrones, para relajarse junto a la chimenea o regalar en el amigo invisible.\n\nPrueba con rojos, verdes y dorados, o crea tu propia paleta navideña. Los diseños alternan mandalas y estrellas para que cada página sea distinta, y van impresos a una cara para que los rotuladores no traspasen.\n\n• 24 mandalas\n• 10 estrellas con patrones\n• Dificultad media\n• Impresos a una cara",
    ["libro para colorear navidad", "mandalas navidad", "regalo amigo invisible", "colorear adultos navidad", "regalo navidad barato", "actividades navidad", "libro antiestrés"],
    "Libros > Arte > Libros para colorear para adultos", "Adultos y familia",
    "Navidad para colorear – mandalas y estrellas navideñas (PDF imprimible)",
    ["navidad", "colorear", "mandalas", "estrellas", "amigo invisible", "regalo navidad", "adultos", "familia", "imprimible", "fiestas", "invierno", "pdf", "relajacion"],
    {"trim": "8.5x11", "template": "navidad"},
    {"singleSided": True, "order": "interleaved", "extras": ["title_page", "copyright", "blank_to_even"]},
    [
        {"kind": "coloring", "count": 24, "params": {"source": "mandala", "lineWidthPt": 1.3, "mandala": {"axes": {"cycle": [8, 12, 16]}, "layers": {"cycle": [5, 6]}, "complexity": {"cycle": [2, 3]}, "motifs": MOT}}},
        {"kind": "coloring", "count": 10, "params": {"source": "pattern", "lineWidthPt": 1.2, "pattern": {"shape": "star", "fill": "zentangle", "tiling": {"cycle": ["hexagon", "triangle", "scales"]}, "density": 3}}},
    ],
    None,
    {"tagline": "Colorea la Navidad", "backPoints": ["24 mandalas festivos", "10 estrellas con patrones", "Impresos a una cara"]}, 307))

C.append(book(
    "c08-un-mandala-al-dia", "coloring",
    "Formato «reto diario» (60 días): concepto de hábito, más valor percibido; complejidad creciente.",
    "Un mandala al día", "60 mandalas para dos meses de calma",
    "Un pequeño ritual diario: colorea un mandala cada día durante dos meses. Los mandalas empiezan sencillos y ganan detalle semana a semana, para que el hábito crezca contigo.\n\nFormato cuadrado y dibujos a una cara.\n\n• 60 mandalas, uno por día\n• Complejidad creciente\n• Formato cuadrado 8,5 × 8,5\n• Impresos a una cara",
    ["mandalas para colorear", "reto de 60 días", "hábito de relajación", "libro antiestrés adultos", "colorear para meditar", "mindfulness", "regalo adultos"],
    "Libros > Arte > Libros para colorear para adultos", "Adultos",
    "Un mandala al día – 60 mandalas para dos meses de calma (PDF imprimible)",
    ["mandalas", "reto diario", "60 dias", "habito", "mindfulness", "colorear", "adultos", "antiestres", "meditacion", "imprimible", "relajacion", "pdf", "regalo"],
    {"trim": "8.5x8.5", "template": "bosque-magico"},
    {"singleSided": True, "extras": ["title_page", "copyright", "instructions", "blank_to_even"]},
    [{"kind": "coloring", "count": 60, "params": {"source": "mandala", "lineWidthPt": {"progression": [1.8, 1.4, 1.1]}, "mandala": {"axes": {"cycle": [8, 10, 12, 14, 16]}, "layers": {"progression": [4, 5, 6, 7, 8]}, "complexity": {"progression": [2, 3, 4]}, "motifs": MOT}}}],
    {"instructions": instructions("Tu ritual diario", "Busca cada día un momento tranquilo de unos diez minutos. Colorea el mandala del día sin prisa: no hace falta terminarlo.", "Al acabar el libro habrás creado un hábito de calma de dos meses.")},
    {"tagline": "60 días de calma", "backPoints": ["60 mandalas, uno por día", "Complejidad creciente", "Impresos a una cara"]}, 308))

C.append(book(
    "c09-mandalas-bolsillo", "coloring",
    "Bolsillo 6×9 para viajes: formato pequeño poco cubierto en colorear; dificultad media.",
    "Mandalas de bolsillo", "Libro para colorear pequeño para llevar a todas partes",
    "40 mandalas en tamaño bolsillo (15 × 23 cm) para colorear en el tren, en la playa o en la sala de espera. Dibujos de dificultad media, impresos a una cara.\n\nCabe en cualquier bolso junto a un estuche de lápices: el compañero perfecto para las vacaciones, los viajes largos o un rato de calma en cualquier sitio.\n\n• 40 mandalas\n• Tamaño 6 × 9 pulgadas\n• Dificultad media\n• Impresos a una cara",
    ["libro para colorear pequeño", "mandalas de bolsillo", "colorear de viaje", "libro antiestrés", "mandalas adultos", "regalo pequeño", "colorear vacaciones"],
    "Libros > Arte > Libros para colorear para adultos", "Adultos",
    "Mandalas de bolsillo – 40 mandalas para colorear en tamaño viaje (PDF imprimible)",
    ["mandalas", "bolsillo", "viaje", "colorear", "pequeño", "adultos", "vacaciones", "antiestres", "imprimible", "relajacion", "pdf", "regalo", "playa"],
    {"trim": "6x9", "template": "verano-feliz"},
    {"singleSided": True, "extras": ["title_page", "copyright", "blank_to_even"]},
    [{"kind": "coloring", "count": 40, "params": {"source": "mandala", "lineWidthPt": 1.2, "mandala": {"axes": {"cycle": [8, 10, 12]}, "layers": {"cycle": [4, 5, 6]}, "complexity": {"cycle": [2, 3]}, "motifs": MOT}}}],
    None,
    {"layout": "split", "tagline": "Colorea donde quieras", "backPoints": ["40 mandalas", "Tamaño bolsillo", "Impresos a una cara"]}, 309))

C.append(book(
    "c10-patrones-zentangle", "coloring",
    "Patrones zentangle a página completa: alternativa al mandala para adultos que buscan algo distinto.",
    "Patrones zentangle", "50 mosaicos geométricos a página completa para colorear",
    "50 diseños de patrones repetitivos a página completa: hexágonos, escamas, triángulos, cuadrados y círculos entrelazados, rellenos con motivos zentangle. Colorear patrones es especialmente relajante: no hay que decidir nada, solo dejarse llevar.\n\n• 50 patrones a página completa\n• 5 tipos de mosaico\n• Dificultad creciente\n• Impresos a una cara",
    ["patrones para colorear", "zentangle", "libro para colorear adultos", "mosaicos para colorear", "colorear relajante", "libro antiestrés", "geometría para colorear"],
    "Libros > Arte > Libros para colorear para adultos", "Adultos",
    "Patrones zentangle – 50 mosaicos geométricos para colorear (PDF imprimible)",
    ["zentangle", "patrones", "mosaicos", "colorear", "adultos", "geometrico", "antiestres", "imprimible", "relajacion", "pdf", "regalo", "teselados", "zen"],
    {"trim": "8.5x11", "template": "art-deco"},
    {"singleSided": True, "extras": ["title_page", "copyright", "blank_to_even"]},
    [{"kind": "coloring", "count": 50, "params": {"source": "pattern", "lineWidthPt": 1.0, "pattern": {"shape": "none", "fill": "zentangle", "tiling": {"cycle": ["hexagon", "scales", "triangle", "square", "circles"]}, "density": {"progression": [2, 3, 4, 5]}}}}],
    None,
    {"tagline": "50 patrones zen", "backPoints": ["Mosaicos a página completa", "5 tipos de mosaico", "Impresos a una cara"]}, 310))


def main():
    index = []
    folders = {"puzzles": "pasatiempos", "handwriting": "caligrafia", "coloring": "colorear"}
    for id, type, nota, doc in C:
        d = OUT / folders[type]
        d.mkdir(parents=True, exist_ok=True)
        (d / f"{id}.json").write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", "utf-8")
        index.append({"id": id, "type": type, "file": f"{folders[type]}/{id}.json", "title": doc["book"]["title"], "subtitle": doc["book"]["subtitle"], "age": doc["book"]["ageRange"], "template": doc["format"]["template"], "nota": nota})
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", "utf-8")
    counts = {t: sum(1 for x in index if x["type"] == t) for t in folders}
    print(len(index), "libros", counts)


if __name__ == "__main__":
    main()
