"""Writes the bundled Spanish word lists (one word per line) to resources/wordlists.
Run: backend/.venv/Scripts/python.exe scripts/build_wordlists.py
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "resources" / "wordlists"

LISTS = {
    "animales": ("Animales", "perro gato caballo vaca oveja cabra cerdo conejo gallina pato león tigre jirafa cebra elefante mono oso lobo zorro ciervo ardilla erizo tortuga rana serpiente cocodrilo delfín ballena pingüino koala canguro camello búho águila loro"),
    "animales-granja": ("Animales de granja", "vaca toro ternero oveja cordero cabra cerdo caballo yegua potro burro gallina gallo pollito pato oca pavo conejo perro gato abeja granjero establo corral pajar heno tractor huevo leche lana"),
    "insectos": ("Insectos y bichos", "mariposa abeja hormiga libélula mosquito grillo saltamontes escarabajo mariquita avispa pulga polilla cigarra luciérnaga oruga araña caracol lombriz ciempiés mantis garrapata mosca chinche termita"),
    "oceano": ("El océano", "ballena delfín tiburón pulpo calamar medusa estrella caballito cangrejo langosta gamba almeja mejillón coral alga tortuga foca morsa orca sardina atún arrecife marea ola arena concha faro barco ancla buzo"),
    "frutas": ("Frutas", "manzana pera plátano naranja mandarina limón lima fresa frambuesa mora arándano cereza ciruela melocotón albaricoque uva melón sandía piña mango papaya kiwi coco higo granada caqui níspero membrillo pomelo aguacate"),
    "verduras": ("Verduras y hortalizas", "tomate lechuga zanahoria patata cebolla ajo pimiento pepino calabacín berenjena calabaza espinaca acelga brócoli coliflor repollo puerro apio rábano remolacha alcachofa espárrago judía guisante haba maíz nabo champiñón"),
    "cocina": ("En la cocina", "cazuela sartén olla cuchara tenedor cuchillo plato vaso taza jarra botella horno nevera fregadero mantel servilleta delantal receta harina azúcar aceite vinagre sal pimienta huevo pan queso mantequilla batidora rodillo"),
    "colores": ("Colores", "rojo azul verde amarillo naranja morado violeta rosa blanco negro gris marrón beis turquesa celeste granate dorado plateado lila fucsia ocre añil esmeralda carmesí coral salmón crema caqui"),
    "cuerpo": ("El cuerpo humano", "cabeza cara frente ojo ceja pestaña nariz boca labio diente lengua oreja cuello hombro brazo codo muñeca mano dedo uña pecho espalda barriga cintura cadera pierna rodilla tobillo pie talón corazón pulmón hueso"),
    "ropa": ("Ropa y complementos", "camisa camiseta pantalón falda vestido abrigo chaqueta jersey bufanda guantes gorro sombrero calcetín zapato bota sandalia zapatilla cinturón corbata pijama bañador chándal chaleco gorra paraguas bolso mochila pañuelo"),
    "casa": ("La casa", "salón cocina dormitorio baño pasillo balcón terraza jardín garaje ventana puerta techo suelo pared escalera sofá mesa silla cama armario estantería lámpara espejo alfombra cortina cojín ducha bañera chimenea tejado"),
    "escuela": ("La escuela", "colegio clase pizarra tiza pupitre mochila estuche lápiz bolígrafo goma sacapuntas regla compás cuaderno libro maestro alumno recreo examen deberes biblioteca gimnasio patio mapa globo tijeras pegamento agenda horario"),
    "deportes": ("Deportes", "fútbol baloncesto tenis natación atletismo ciclismo voleibol balonmano golf rugby boxeo judo kárate esgrima remo vela surf esquí patinaje gimnasia hockey béisbol escalada maratón triatlón pádel bádminton"),
    "profesiones": ("Profesiones", "médico enfermera maestro bombero policía cartero cocinero panadero carpintero fontanero electricista mecánico pintor escritor músico actor periodista abogado arquitecto ingeniero veterinario dentista farmacéutico agricultor pescador piloto astronauta jardinero peluquero"),
    "transporte": ("Medios de transporte", "coche autobús tren metro tranvía avión helicóptero barco velero canoa bicicleta moto patinete camión furgoneta taxi ambulancia tractor cohete globo submarino ferri yate caravana carruaje teleférico"),
    "musica": ("Música", "guitarra piano violín flauta trompeta tambor batería arpa saxofón clarinete acordeón violonchelo contrabajo xilófono pandereta castañuelas maracas triángulo canción melodía ritmo partitura nota orquesta coro concierto director"),
    "naturaleza": ("Naturaleza", "bosque montaña río lago mar playa selva desierto pradera valle cueva volcán cascada isla árbol flor hoja raíz semilla piedra arena nube lluvia nieve viento sol luna estrella arcoíris tormenta"),
    "flores": ("Flores y plantas", "rosa margarita tulipán girasol clavel lirio orquídea amapola violeta jazmín azucena hortensia dalia lavanda romero tomillo menta helecho cactus hiedra bambú pino roble olivo palmera sauce almendro"),
    "espacio": ("El espacio", "planeta estrella galaxia cometa asteroide meteorito satélite órbita cohete astronauta telescopio nebulosa luna sol tierra marte venus júpiter saturno urano neptuno mercurio eclipse constelación universo gravedad"),
    "emociones": ("Emociones", "alegría tristeza miedo sorpresa enfado calma ternura cariño amor amistad ilusión esperanza nostalgia vergüenza orgullo envidia celos ansiedad confianza gratitud paciencia valentía curiosidad entusiasmo serenidad"),
    "navidad": ("Navidad e invierno", "árbol estrella regalo bola guirnalda vela belén pastor turrón polvorón villancico nieve muñeco bufanda chimenea calcetín trineo reno campana corona abeto acebo muérdago cena familia invierno frío"),
    "verano": ("Verano y vacaciones", "playa arena sombrilla toalla bañador crema gafas helado piscina flotador castillo cubo pala ola sol calor siesta viaje maleta excursión camping tienda linterna mochila mapa barca isla"),
}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for fid, (name, words) in LISTS.items():
        uniq = list(dict.fromkeys(words.split()))
        (OUT / f"{fid}.txt").write_text(f"# nombre: {name}\n" + "\n".join(uniq) + "\n", encoding="utf-8")
    print(f"{len(LISTS)} listas escritas en {OUT}")


if __name__ == "__main__":
    main()
