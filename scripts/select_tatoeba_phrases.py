"""python -I filter_tatoeba.py <spa_sentences.tsv.bz2> <es_50k.txt> <out.json>
Selects short, clean, child-friendly Spanish sentences for handwriting practice."""
import bz2
import json
import random
import re
import sys
import unicodedata

src, freq_path, out, lex_dir = sys.argv[1:5]
import glob
LEX = set()
for fp in glob.glob(lex_dir + "/*.json"):
    if fp.endswith("index.json"):
        continue
    if any(fp.replace("\\", "/").endswith(x) for x in ("/general.json", "/acciones.json", "/cualidades.json", "/emociones.json", "/lengua.json", "/calendario.json")):
        continue
    for e in json.load(open(fp, encoding="utf-8"))["words"]:
        if len(e["w"]) >= 3:
            LEX.add(e["w"].lower())
STEM_BLOCK = ("secuestr", "terror", "asesin", "dispar", "suicid", "mat", "muer", "mor", "violen", "rob", "pele", "golpe",
              "borrach", "emborrach", "drog", "sexo", "sexual", "desnud", "beso", "bes", "amant", "embaraz", "divorc",
              "odi", "insult", "estúpid", "idiot", "imbécil", "tont", "fe", "gord", "despid", "dej", "llor", "enferm",
              "herid", "sangr", "cervez", "tequil", "licor", "whisk", "vodk", "descans", "inocen", "culpa", "funeral", "tumba", "entierr", "cuchill", "veneno", "envenen", "ahog", "quem", "incendi", "accident", "choc", "estrell", "infiel", "celos", "ligar", "cita", "casino", "apost", "loter", "guerr", "arma", "bomb", "cárcel", "prisi", "polic", "ladr", "crim", "delit", "castig")
STEM_OK = {"mate", "mates", "matemáticas", "mayor", "mora", "moreno", "morena", "feliz", "felices", "febrero", "fecha",
           "federico", "feria", "fenomenal", "festival", "fiesta", "dejar"}
# words that appear capitalized mid-sentence more than lowercase = proper names
cap, low_c = {}, {}
with bz2.open(src, "rt", encoding="utf-8") as f:
    for line in f:
        parts = line.rstrip("\n").split("\t")
        if len(parts) < 3:
            continue
        ws = re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+", parts[2])
        for w in ws[1:]:
            d = cap if w[0].isupper() else low_c
            d[w.lower()] = d.get(w.lower(), 0) + 1
NAMES = {w for w, n in cap.items() if n >= 3 and n > low_c.get(w, 0)}
print("nombres detectados:", len(NAMES))

freq = {}
with open(freq_path, encoding="utf-8") as f:
    for i, line in enumerate(f):
        w = line.split(" ")[0].strip().lower()
        if w and w not in freq:
            freq[w] = i
TOP = 12000

BLOCK = set("""
muerte muerto muerta muertos muertas morir murió muere mueren mató matar mata matan asesinar asesino asesinato
suicidio suicidarse cadáver cadáveres sangre sangra herida heridas herido disparo disparó dispara pistola
arma armas fusil bomba bombas guerra guerras soldado soldados ejército batalla violencia violento violenta
pegar pegó golpe golpeó golpear maltrato tortura secuestro secuestrado robo robar robó ladrón ladrones
policía cárcel prisión preso presa juicio crimen criminal delito drogas droga cocaína fumar fuma fumo
cigarrillo cigarrillos tabaco alcohol borracho borracha emborrachar cerveza vino whisky vodka beber bebe bebió
sexo sexual desnudo desnuda desnudos besar besó beso besos amante amantes novia novio novios casarse casó
embarazada embarazo divorcio divorciado divorció cama acostarse dormir_juntos
dios dioses diablo demonio infierno iglesia rezar biblia religión cristo jesús alá
político política políticos gobierno presidente elecciones partido votar impuestos
estúpido estúpida idiota imbécil tonto tonta tontos odio odia odiar odio feo fea gordo gorda puta mierda
coño joder maldito maldita
enfermo enferma enfermedad cáncer hospital médico dolor llorar lloró llora triste miedo pena
dinero deuda deudas banco préstamo
""".split())

BAD_CHARS = re.compile(r"[0-9\"'«»“”‘’()\[\]:;/\\&%$#@*_<>=+…—–-]")


def strip_acc(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


rows = []
seen = set()
with bz2.open(src, "rt", encoding="utf-8") as f:
    for line in f:
        parts = line.rstrip("\n").split("\t")
        if len(parts) < 3:
            continue
        sid, text = parts[0], parts[2].strip()
        text = re.sub(r"\s+", " ", text)
        if not (6 <= len(text) <= 38):
            continue
        if BAD_CHARS.search(text) or text.count(",") > 1:
            continue
        if not text.endswith((".", "!", "?")):
            continue
        if text.endswith("?") and not text.startswith("¿"):
            continue
        if text.endswith("!") and not text.startswith("¡"):
            continue
        if "?" in text[:-1] or "!" in text[:-1] or "." in text[:-1]:
            continue
        body = text.lstrip("¿¡")
        if not body[:1].isupper():
            continue
        words = re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+", body)
        if not (3 <= len(words) <= 7):
            continue
        # no proper names: capitals only at the start
        if any(w[0].isupper() for w in words[1:]):
            continue
        low = [w.lower() for w in words]
        if low[0] in NAMES or low[0] in ("no", "nunca", "nadie", "ni", "tampoco"):
            continue
        if not any(w in LEX for w in low):
            continue
        if any(w not in STEM_OK and w.startswith(STEM_BLOCK) for w in low):
            continue
        if any(w in BLOCK for w in low):
            continue
        if any(freq.get(w, 10**9) > TOP for w in low):
            continue
        key = strip_acc(body.lower())
        if key in seen:
            continue
        seen.add(key)
        rows.append((int(sid), text, len(words)))

print("candidatas:", len(rows))


def level(text, n):
    if n <= 4 and len(text) <= 22:
        return 1
    if n <= 5 and len(text) <= 30:
        return 2
    return 3


random.seed(2026)
random.shuffle(rows)
by_level = {1: [], 2: [], 3: []}
for sid, text, n in rows:
    by_level[level(text, n)].append((sid, text))
print({k: len(v) for k, v in by_level.items()})
pick = by_level[1][:900] + by_level[2][:900] + by_level[3][:900]
pick.sort()
data = [{"id": sid, "t": text, "l": level(text, len(re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+", text)))} for sid, text in pick]
with open(out, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=0)
print("seleccionadas:", len(data))
