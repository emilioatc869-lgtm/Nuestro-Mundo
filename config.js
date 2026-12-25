/* ============================================================
   CONFIGURACIÓN — "Nuestra historia" (versión 2)
   ------------------------------------------------------------
   AQUÍ CAMBIAS TODO LO PERSONAL. No hace falta tocar nada más.
   Abre este archivo con el Bloc de notas o con Visual Studio Code,
   cambia lo que está entre comillas, guarda (Ctrl+S) y recarga la
   página del navegador (F5).
   ------------------------------------------------------------
   Consejo: guarda una copia de esta carpeta antes de editar.
   Cuando lo tengas todo listo, deja  mostrarPendientes: false
   para que desaparezcan las etiquetas de "pendiente".
   ============================================================ */
window.CONFIG = {

  // ================= GENERAL =================
  titulo: "Entre Nosotros",
  subtitulo: "Para ti, mi monita, con todo mi cariño",
  mostrarPendientes: false,          // true = marca lo que falta; false = versión final

  // ================= MÚSICA (nuevo) =================
  // Puedes poner varias canciones: se muestran en el botón de abajo a la derecha y
  // el botón "⏭" pasa de una a otra. Con el enlace solo ya funciona.
  // Si además dejas el mp3 en assets/ y pones "archivo", hay botón de play/pause dentro de la página.
  canciones: [
    { nombre: "Feliz Cumpleaños mmh", autor: "EmilioTC", archivo: "", enlace: "https://www.youtube.com/watch?v=iXf3ilt_aj4" },
    { nombre: "Para Ti",             autor: "EmilioTC", archivo: "", enlace: "https://www.youtube.com/watch?v=cUodcJJkXok" },
    { nombre: "Como tu no hay dos",  autor: "", archivo: "", enlace: "https://www.youtube.com/watch?v=YGoVnybamiE" }
  ],
  cancionVolumen: 0.45,              // ← volumen de fondo (0 a 1)

  // ================= PERSONAS =================
  // "apodo" es como la llamas tú (aparece en la cabecera y en las cartas).
  // "anio" = año de nacimiento (los dos son del 2008; hoy, 20-10-2026, los dos con 18 años).
  personas: {
    el:   { nombre: "Emilio", anio: 2008 },
    ella: { nombre: "Andrea", apodo: "mi monita", anio: 2008 }   // ← también le dices "mi amor"
  },

  // ================= INICIO DE LA RELACIÓN (hora de Colombia, UTC-5) =================
  inicio: { anio: 2024, mes: 8, dia: 10, hora: 20, minuto: 0 },
  zonaHoraria: -5,                   // Colombia no cambia de hora en el año

  // ================= CUMPLEAÑOS (nuevo) =================
  // Aparecen en la sección "Nuestro tiempo" como próxima fecha especial y hay aviso el día que toque.
  // quien: "ella" o "el"  ·  mes: 1-12  ·  dia: 1-31
  // nombre: si lo pones, se muestra "Cumpleaños de …" (déjalo en "" mientras tanto).
  cumpleanos: [
    { quien: "ella", nombre: "Andrea", mes: 2, dia: 9 },   // ← Andrea cumple el 9 de febrero
    { quien: "el",   nombre: "Emilio", mes: 8, dia: 8 }    // ← Emilio cumple el 8 de agosto
  ],

  // ================= FRASE DE LA PANTALLA DEL CONTADOR =================
  frase: "Empezamos un 10 de agosto de 2024. Y desde entonces, todo lo bonito me recuerda a ti.",
  fraseEsProvisional: false,

  // ================= FOTOS DEL ÁLBUM =================
  // titulo/fecha/descripcion: rellénalos cuando quieras; vacío "" se ve igual pero sin pie.
  // 'archivo' es el nombre dentro de imagenes/fotos/ (versión pequeña en imagenes/fotos/mini/).
  // 'alt' = descripción para lectores de pantalla (describe lo que se ve, no inventa historias).
  fotos: [
    // descripcion = el mensaje que se ve AL ABRIR la foto en el visor (el «pie»
    // del álbum es el titulo; alt sigue siendo la descripción para lectores de pantalla).
    { archivo: "terraza-abrazo",       w: 864,  h: 1152, titulo: "Abrazo en la terraza",         fecha: "", descripcion: "Abrazo en la terraza, de noche, con las luces de la ciudad de fondo.", alt: "Abrazo en una terraza de noche" },
    { archivo: "beso-mejilla",         w: 1051, h: 1400, titulo: "Un beso en la mejilla",        fecha: "", descripcion: "Él la besa en la mejilla mientras ella hace una cara tierna.", alt: "Un beso en la mejilla" },
    { archivo: "globos-rojos",         w: 855,  h: 1280, titulo: "Los globos rojos",             fecha: "", descripcion: "Los dos posando entre globos rojos.", alt: "Los dos junto a globos rojos" },
    { archivo: "graduacion",           w: 963,  h: 1280, titulo: "Tu graduación",                fecha: "", descripcion: "Con toga y birrete, el día de la graduación.", alt: "Los dos con toga y birrete" },
    { archivo: "navidad",              w: 1050, h: 1400, titulo: "Nuestra primera Navidad",      fecha: "", descripcion: "Sentados frente a un decorado de Navidad, sonriendo.", alt: "Los dos sentados frente a un decorado de Navidad" },
    { archivo: "calle-baile",          w: 1050, h: 1400, titulo: "Bailando en la calle",         fecha: "", descripcion: "Bailando en la calle iluminada, de noche.", alt: "Bailando en una calle iluminada" },
    { archivo: "de-la-mano",           w: 1050, h: 1400, titulo: "De la mano",                   fecha: "", descripcion: "Caminando de la mano por la calle, de noche.", alt: "Caminando de la mano por la calle de noche" },
    { archivo: "selfie-sofa",          w: 1051, h: 1400, titulo: "En el sofá",                   fecha: "", descripcion: "Selfie juntos en el sofá, sonriendo.", alt: "Selfie juntos en un sofá" },
    { archivo: "selfie-casa",          w: 960,  h: 1280, titulo: "Frente al espejo",             fecha: "", descripcion: "Selfie de los dos frente al espejo de casa.", alt: "Selfie frente al espejo en casa" },
    { archivo: "espejo",               w: 960,  h: 1280, titulo: "Otro día cualquiera",          fecha: "", descripcion: "Foto en un espejo con marco, un día cualquiera.", alt: "Foto en un espejo con marco" },
    { archivo: "hamburguesas",         w: 1051, h: 1400, titulo: "Hamburguesas",                 fecha: "", descripcion: "Comiendo hamburguesas en la mesa, los dos sonrientes.", alt: "Comiendo hamburguesas en una mesa" },
    { archivo: "terraza-vestido-azul", w: 960,  h: 1280, titulo: "La terraza de siempre",        fecha: "", descripcion: "Los dos de lejos en la terraza de siempre, de noche.", alt: "Los dos de lejos en una terraza de noche" },
    { archivo: "terraza-noche",        w: 960,  h: 1280, titulo: "Buenas noches",                fecha: "", descripcion: "Un beso en la terraza, con la ciudad iluminada de fondo.", alt: "Un beso en una terraza de noche" },
    { archivo: "mascarilla",           w: 1400, h: 788,  titulo: "Cara de mascarilla",           fecha: "", descripcion: "Selfie divertida con mascarilla facial.", alt: "Selfie divertida con mascarilla facial" },
    { archivo: "selfie-noche",         w: 492,  h: 228,  titulo: "Última foto del día",          fecha: "", descripcion: "Última foto del día: un selfie juntos de noche.", alt: "Selfie juntos de noche" },
    // 7 fotos nuevas (buscadas en Descargas, Pictures y la carpeta emi)
    { archivo: "beso-noche",     w: 1429, h: 1536, titulo: "Me besas en la mejilla", fecha: "", descripcion: "Tú me besas en la mejilla, de noche, en la calle.", alt: "Ella lo besa en la mejilla de noche, junto a un carro rojo" },
    { archivo: "beso-cerca",     w: 1280, h: 720,  titulo: "Besos de cerca",         fecha: "", descripcion: "Tú me besas en la cara, muy de cerca.", alt: "Ella lo besa en la cara, de cerca" },
    { archivo: "selfie-ella",    w: 373,  h: 228,  titulo: "Un selfie tuyo",         fecha: "", descripcion: "Un selfie tuyo, de cerca, mirando a la cámara.", alt: "Ella de cerca en un selfie" },
    { archivo: "corazon-manos",  w: 899,  h: 1599, titulo: "Corazón con las manos",  fecha: "", descripcion: "Tú haciendo un corazón con las manos, con la gorra puesta.", alt: "Él haciendo un corazón con las manos" },
    { archivo: "balcon-noche",   w: 960,  h: 1280, titulo: "Tú, esa noche",          fecha: "", descripcion: "Tú posando en el balcón, de noche, con las luces de la ciudad.", alt: "Ella posando en un balcón de noche" },
    { archivo: "juntos-cerca",   w: 1280, h: 720,  titulo: "Los dos, de cerca",      fecha: "", descripcion: "Los dos tumbados, muy cerca, sacando una foto juntos.", alt: "Los dos juntos y de cerca, tumbados" },
    { archivo: "calle-luces",    w: 747,  h: 1024, titulo: "Un paseo entre luces",   fecha: "", descripcion: "Caminando de la mano por una calle iluminada, de noche.", alt: "Un par caminando de la mano por una calle iluminada de noche" }
  ],

  // ================= "DE PEQUEÑOS" =================
  // Confirmado mirando la imagen: IZQUIERA = el niño (Emilio) · DERECHA = la niña (Andrea)
  pequenos: {
    composicion: "dos-ninos",        // imagen con las dos fotos juntas (imagenes/fotos/dos-ninos.jpg)
    nino:  { archivo: "nino",  w: 720,  h: 1096, pie: "Yo de pequeño (Emilio)" },
    nina:  { archivo: "nina",  w: 1050, h: 1400, pie: "Tú de pequeña (Andrea)" },
    titulo: "De pequeños",
    alt: "Las dos fotos de cuando éramos niños: Emilio a la izquierda y Andrea a la derecha",
    texto: "Mucho antes de conocernos ya éramos los mismos de ahora, solo que más chiquitos. Y mira dónde nos trajo la vida."
  },

  // ================= LÍNEA DEL TIEMPO =================
  // Formato: { fecha: "AAAA-MM-DD", hora: "8:00 pm", titulo: "…", texto: "…", foto: "nombre" }
  // Si "fecha" queda en "", el evento se ve igual pero con "Fecha por confirmar" (pilla el orden al final
  // hasta que pongas la fecha; en cuanto la pongas, se coloca solo en su sitio).
  historia: [
    { fecha: "2024-08-10", hora: "8:00 pm", titulo: "Nos hicimos novios", texto: "El día en que empezó nuestra historia.", foto: "" },
    { fecha: "2024", hora: "", titulo: "Nos conocimos en el colegio", texto: "En grado 10. La vi a lo lejos, con «el beta» a su lado, y sin conocerla ni siquiera le dije a mi amigo: esa va a ser mi mujer. Por casualidad acabó en mi salón. Desde que me di cuenta de que estaba ahí, la observaba mucho, empezamos a hablar y nos fuimos conociendo poco a poco.", foto: "" },
    { fecha: "2024-02-09", hora: "", titulo: "La primera vez que salimos: Domino's Pizza", texto: "Fue en su cumpleaños, el 9 de febrero de 2024. Estaba seguro de que no iba a llegar… y llegué.", foto: "" },
    { fecha: "", hora: "", titulo: "El primer beso", texto: "Su mamá la iba a regañar por llegar tarde y estaba desesperada. La besé y se calmó enseguida.", foto: "" }
  ],
  // Si prefieres casillas de "por contar" en vez de eventos ya escritos, pon aquí los títulos:
  historiaPendientes: [],

  // ================= CARTAS =================
  // desbloqueo: "aniversario" = se abre solo el día del mesversario; "" = abierta siempre
  cartas: [
    {
      titulo: "Esta es la segunda página que hago",
      desbloqueo: "",
      texto: "Hola, Andrea.\n\nTe cuento un secreto: esta es la segunda página que hago.\n\nLa primera fue hace tiempo, cuando estaba empezando a decidir qué estudiar. En medio de elegir carrera, de dudas y de presión, me acuerdo de lo mucho que me había divertido haciendo esa primera web. Recuerdo que me gustaba desvelarme cambiando cosas pequeñas que solo yo notaba, y que a pesar del estrés de esa época, crearla me hacía feliz.\n\nNo es fácil, ¿eh? Parece más sencillo de lo que es. A veces hay más frustración que otra cosa: pruebas, no funciona, vuelves a probar, y te quedas mirando la pantalla hasta que por fin cuadra.\n\nPero cuando se trata de algo que me importa, se convierte en lo mejor. Y esta vez lo hice más pensando en ti: es más divertido cuando lo que haces tiene a quién enseñárselo.\n\nAquí hay detalles que me encantan de ti, como tus rizos. Esos que se rebelan cuando hay humedad y tú te quejas de ellos… a mí me gustan muchísimo, porque son tan tuyos como tu risa.\n\nEsta página la hice pensando en nosotros dos. Gracias por ser la parte que hace que esto no sea solo una web, sino algo con sentido.\n\nCon cariño,\nEmilio"
    },
    {
      titulo: "Si algún día me olvido de todo, recuerda esto",
      desbloqueo: "",
      texto: "Si llega un día en el que no recuerdo ni mi nombre, buscaré tu cara entre mil.\n\nPorque hay cosas que el cerebro olvida y el cuerpo no: tu mano buscando la mía, tu risa cuando me rindo, el modo en que todo se calma cuando estás cerca, y esa forma tan tuya de llamarme cuando me hablas bajito.\n\nY si hay algo que sí quiero acordarme siempre, es de cómo te digo: mi amor, mi monita.\n\nSi algún día me olvido de todo, recuérdamelo tú. Estaré aquí, intentando volver a elegirte otra vez."
    },
    {
      titulo: "Para cuando tengas un mal día",
      desbloqueo: "",
      texto: "No tienes que estar bien para escribirme.\nNo tienes que tener respuestas.\nNo tienes que ser fuerte hoy.\n\nEsto es solo un recordatorio de que:\n- me gustas incluso cuando no estás de acuerdo contigo,\n- un mal día no borra lo bueno,\n- y mañana probablemente sea menos grave de lo que parece hoy.\n\nÁbrelo cuando lo necesites. No hay letra pequeña."
    },
    {
      titulo: "Para nuestro aniversario",
      desbloqueo: "aniversario",
      texto: "Hoy se cumple otro mes de nosotros.\n\nGracias por las risas tontas de las tres de la mañana, por cómo me sostienes cuando ando mal, y por seguir eligiéndome cuando no soy fácil.\n\nSi el mes pasado estuvo bueno, el que viene lo supera. Te espero en el siguiente.\n\nFeliz mesversario."
    },
    {
      titulo: "Un pequeño regalo",
      desbloqueo: "",
      texto: "No es una caja.\nEs este lugar, que es nuestro.\n\nPuedes volver cuando quieras, aunque sean las tres de la mañana y estés aburrida.\n\nGracias por existir en el mismo calendario que yo."
    }
  ],

  // ================= NUESTRO LIBRO (libro digital) =================
  // La portada nace de «titulo» y «subtitulo»; después van las páginas.
  // Dentro de la propia sección, con el botón ✏️, se escribe texto y se
  // añaden fotos página a página: lo que escribas se guarda en el
  // navegador (clave "libro-paginas-v1") y manda sobre este texto; el
  // botón «↺ Reiniciar» vuelve a este original. Cada página:
  //   { titulo: "...", texto: "..." }
  libro: {
    titulo: "Nuestro libro",
    subtitulo: "La historia de nosotros dos, contada por capítulos",
    intro: "Nuestra historia como un libro digital: pasa las hojas con ◀ ▶ o tocando los lados, y con ✏️ escribe y añade fotos en cada página.",
    paginas: [
      {
        titulo: "Cómo empezó",
        texto: "Nos conocimos en el colegio, en grado 10, en 2024.\n\nAquí empieza nuestra historia. Sigue escribiendo tú con ✏️…"
      },
      {
        titulo: "El día del bando de Zaragocilla",
        texto: "Ese día tuvimos una pelea.\n\nLo dejamos escrito aquí tal cual, porque este libro también guarda los días difíciles. Puedes ampliarlo con ✏️."
      },
      {
        titulo: "10 de agosto de 2024",
        texto: "A las 8:00 pm de ese día nos hicimos novios. Desde entonces, cada día 10 celebramos un mes más.\n\nY seguimos sumando capítulos…"
      }
    ]
  },

  // ================= MENSAJES ESPECIALES =================
  mensajeRompecabezas: "¡Lo lograste! Armaste el recuerdo pieza por pieza, como nosotros armamos esta historia.",
  mensajeFinal: "Llegaste hasta el castillo, mi princesa. Gracias por ser mi lugar favorito. Te amo.",
  mensajeSorpresaFinal: "Encontraste todas las sorpresas. Esta historia apenas empieza.",

  // ================= TEXTOS DE LAS SORPRESAS (opcional) =================
  // Claves: paseo, album, armar, maestra, pequenos, cartero, nivel1, rosas, nivel3, dia, final
  sorpresasTextos: {
    paseo: "Pasear contigo es mi plan favorito, incluso cuando no vamos a ningún lado.",
    album: "Cada foto es una prueba de que lo bueno sí pasa.",
    armar: "Piesa a pieza, como todo lo nuestro.",
    maestra: "Eres la mejor en hacerme reír sin proponértelo.",
    pequenos: "Mira cómo éramos… y mira dónde llegamos.",
    cartero: "Siempre encuentro la manera de decirte lo que siento.",
    nivel1: "Superaste el primer nivel. A la vida real le pasa lo mismo: se avanza paso a paso.",
    rosas: "Te encontré las rosas. Como encontré los motivos para quedarme.",
    nivel3: "Llegaste a la noche y no te rendiste. Así me gusta.",
    dia: "Hoy es día 10: el día que empezó todo. Feliz mesversario.",
    corazones: "Atrapaste corazones del aire. En la vida real los atrapo yo, que soy más listo.",
    quiz: "Las ocho correctas. Conoces nuestra historia mejor que nadie, y eso me emociona.",
    tesoro: "Encontraste las cinco llaves escondidas. Quedan pocas cosas por descubrir entre nosotros.",
    citas: "Viviste una cita entera hasta el final. Ojalá todas terminen como esta.",
    finales: "Conseguiste los seis finales de las citas. En ninguno me arrepiento de elegirte.",
    final: "Gracias por jugar conmigo. Esta historia apenas empieza."
  },

  // ================= PREMIOS DE CADA LOGRO (Recompensas) =================
  // Lo que se gana en la VIDA REAL al completar cada logro de la sección
  // «Recompensas». Mismas claves que sorpresasTextos; déjalo vacío (o borra
  // una línea) si un logro no lleva premio. Se edita con ?editar=1.
  sorpresasPremios: {
    paseo: "Un paseo largo, sin reloj, por nuestro lugar favorito.",
    album: "Te imprimo el álbum completo con todas estas fotos.",
    armar: "Tú eliges la próxima foto para el rompecabezas de verdad.",
    maestra: "Una tarde entera sin móviles: solo tú y yo.",
    pequenos: "Te canto la canción que te gustaba de pequeña, en vivo y sin excusas.",
    cartero: "Una carta escrita a mano, de mi puño y letra, para que la guardes.",
    nivel1: "Eliges tú la película de esta noche y yo no me quejo.",
    rosas: "Una rosa de verdad, de las que a ti te gustan.",
    nivel3: "Un día de descanso total: yo me encargo de todo.",
    dia: "El regalo que tengas ganas de pedir, sin preguntas.",
    corazones: "Un masaje de pies después de un día largo.",
    quiz: "Una cita sorpresa a ciegas: confías en mí.",
    tesoro: "Lo que haya en el cofre: una tarde de compras juntos.",
    citas: "Vivimos la cita de verdad, en el mismo lugar del juego.",
    finales: "Los seis finales los escribimos nosotros, en la vida real.",
    final: "Lo que tú quieras: hoy mandas tú."
  },

  // ================= PERSONAJES (nombres de los archivos en imagenes/personajes/) =================
  jugador: "el",
  princesa: "ella",
  // Él: Ranger (opción 1 = inicio, skin 3 del padre), Clásico (skin 1) y Rojo (skin 2).
  // Ella: Lila (opción 1 = inicio, skin 1), Verde (skin antigua de una sola imagen)
  // y Azul (skin 4). Las rutas sin ".png" cargan el set completo de 6 poses + retrato.
  // (la skin 2 de ella, la roja, queda reservada para el futuro mundo del bosque).
  skinsJugador:  [ { nombre: "Ranger", archivo: "ranger" }, { nombre: "Clásico", archivo: "" }, { nombre: "Rojo", archivo: "skins/el-2" } ],
  // FASE 2.19 (§3): la 2.ª variante femenina («Verde») queda RETIRADA de las
  // opciones seleccionables: era un PNG único (sin poses, tono de piel más
  // oscuro que el resto del reparto y sin coherencia entre animaciones). El
  // fichero imagenes/personajes/skins/ella-verde.png NO se borra y quien la
  // tenía elegida vuelve a la PRIMERA variante (migración en personajes.js).
  // La primera («Lila», set completo de 7 poses) es ahora la predeterminada.
  skinsPrincesa: [ { nombre: "Lila", archivo: "" }, { nombre: "Azul", archivo: "skins/ella-azul" } ],

  /* ============================================================
     JUEGO NUEVO 1 — ATRAPAR CORAZONES (arcade de reflejos)
     Mueve a Él y atrapa lo que cae. Los valores se pueden tocar.
     ============================================================ */
  corazones: {
    duracion: 60,                 // segundos que dura cada partida
    vidas: 3,                     // corazones oscuros que aguantas antes de terminar
    puntosGana: 500,              // puntos para desbloquear la sorpresa
    puntosBueno: 10,              // vale cada corazón rosa
    puntosRosa: 50,               // vale cada rosa (rara)
    mensajeFinal: "Atrapaste corazones como atrapas mis miradas: sin darme cuenta."
  },

  /* ============================================================
     JUEGO NUEVO 2 — QUIZ "¿CUÁNTO ME CONOCES?"
     Cambia las preguntas, las opciones y las respuestas como quieras.
     "correcta" es el número de la opción buena (empieza en 0).
     ============================================================ */
  quiz: {
    mensajePerfecto: "Todas correctas. Conoces nuestra historia mejor que nadie. Eres mi favorita.",
    mensajeNormal: "Casi, mi monita. Vuelve a intentarlo: cada respuesta te acerca un poco más.",
    preguntas: [
      {
        pregunta: "¿En qué año empezamos a ser novios?",
        opciones: ["2022", "2023", "2024", "2025"],
        correcta: 2,
        explicacion: "Empezamos el 10 de agosto de 2024, a las 8 de la noche."
      },
      {
        pregunta: "¿En qué lugar fue nuestra primera salida?",
        opciones: ["Al cine", "A Domino's Pizza", "Al parque", "A una heladería"],
        correcta: 1,
        explicacion: "Fue el 9 de febrero de 2024, en tu cumpleaños, a Domino's Pizza."
      },
      {
        pregunta: "¿Qué le dije a mi amigo la primera vez que te vi en el colegio?",
        opciones: ["Que eras mi amiga", "Que me presentara", "Que esa iba a ser mi mujer", "Nada, no dije nada"],
        correcta: 2,
        explicacion: "Sin conocerte ni siquiera le dije: esa va a ser mi mujer. Y acerté."
      },
      {
        pregunta: "¿En qué grado nos conocimos?",
        opciones: ["Grado 9", "Grado 10", "Grado 11", "En la universidad"],
        correcta: 1,
        explicacion: "En grado 10. Todo empezó ahí."
      },
      {
        pregunta: "¿Cuál es tu cumpleaños?",
        opciones: ["8 de agosto", "10 de agosto", "9 de febrero", "24 de diciembre"],
        correcta: 2,
        explicacion: "El 9 de febrero. Yo no lo olvido jamás."
      },
      {
        pregunta: "¿Cómo te llamo casi siempre?",
        opciones: ["Andrea", "mi monita", "princesa", "mi amor"],
        correcta: 1,
        explicacion: "Mi monita… y también mi amor, princesa y mil nombres más."
      },
      {
        pregunta: "¿Cuántos sobres (cartas) hay en esta página?",
        opciones: ["3", "4", "5", "7"],
        correcta: 2,
        explicacion: "Son 5 sobres; uno se abre solo el día 10 de cada mes."
      },
      {
        pregunta: "¿Qué hay al final de nuestro juego de plataformas?",
        opciones: ["Un tesoro", "El castillo y la princesa", "Un dragón", "Un premio sorpresa"],
        correcta: 1,
        explicacion: "Siempre el castillo… y tú esperándome disfrazada de princesa."
      }
    ]
  },

  /* ============================================================
     JUEGO NUEVO 3 — BÚSQUEDA DEL TESORO
     Cada acierto abre una carta. Escribe las pistas con cosas
     SOLO VOSOTROS sabéis; "respuestas" lista todas las formas
     correctas de responder (en minúsculas, sin tilde hace falta).
     "ayuda" se muestra si ella pide una pista.
     ============================================================ */
  tesoro: {
    intro: "Escondí cinco llaves por nuestra historia. Cada acierto abre una carta. ¿Te atreves?",
    mensajeFinal: "Encontraste las cinco llaves. Gracias por buscar tanto en nosotros.",
    pistas: [
      {
        titulo: "Llave 1 · Dónde empezó todo",
        texto: "No fue un lugar, fue una fecha: el día en que por fin éramos novios. ¿Qué día del mes es ese?",
        respuestas: ["10", "diez", "10 de agosto", "dia 10", "día 10"],
        ayuda: "Es el mismo día de cada mes en el que celebramos mesversario…",
        cartaTitulo: "Carta de la primera llave",
        cartaTexto: "Diez.\n\nEl día 10 de agosto de 2024, a las 8 de la noche, empezó lo mejor de mi vida.\n\nA veces pienso que ese día no pasó nada extraordinario: solo dos personas que decidieron quedarse. Y aun así, cambió todo.\n\nGracias por decir que sí."
      },
      {
        titulo: "Llave 2 · El lugar de la primera salida",
        texto: "Fue en tu cumpleaños y comimos pizza. ¿Qué cadena de pizza era?",
        respuestas: ["dominos", "domino's", "dominos pizza", "domino's pizza", "pizzas dominos"],
        ayuda: "El logo tiene un punto rojo y el nombre empieza con «Dom»…",
        cartaTitulo: "Carta de la segunda llave",
        cartaTexto: "Domino's.\n\nLlegué seguro de que no ibas a llegar… y llegaste.\n\nPedí por tu cumpleaños sin conocer casi tu apellido, y te comiste la pizza igual que te comiste toda mi atención.\n\nNunca me olvidaré de esa cara de felicidad."
      },
      {
        titulo: "Llave 3 · El grado del colegio",
        texto: "En qué grado del colegio estaba cuando te vi por primera vez y te dije a mi amigo lo que iba a pasar.",
        respuestas: ["10", "diez", "grado 10", "decimo", "décimo", "10 grado"],
        ayuda: "Es el mismo número que el día del mesversario…",
        cartaTitulo: "Carta de la tercera llave",
        cartaTexto: "Grado diez.\n\nLa vi a lo lejos, con «el beta» a tu lado, y sin conocer ni tu nombre ya sabía lo que quería.\n\nDespués acabaste en mi salón, y desde que te vi empezé a observarte, a hablarte, a descubrirte.\n\nLa vida hizo el resto."
      },
      {
        titulo: "Llave 4 · Cómo te llamo",
        texto: "¿Cuál es el apodo con el que casi siempre te llamo, con el que firmé esta página?",
        respuestas: ["mi monita", "monita", "la mona", "mona"],
        ayuda: "Empieza por «mi» y termina en «-ita»…",
        cartaTitulo: "Carta de la cuarta llave",
        cartaTexto: "Mi monita.\n\nTus rizos se rebelan con la humedad y tú te quejas de ellos… a mí me gustan muchísimo, porque son tan tuyos como tu risa.\n\nTe llamo así porque eres pequeña, tierna y fuerte a la vez, como las monas de verdad.\n\nY porque suena a mío, en el mejor sentido."
      },
      {
        titulo: "Llave 5 · El número de la suerte",
        texto: "Somos del mismo año. ¿En qué año nacimos los dos?",
        respuestas: ["2008"],
        ayuda: "Fue el año del mundial de Sudáfrica… y del nacimiento de los dos.",
        cartaTitulo: "Carta de la quinta llave",
        cartaTexto: "2008.\n\nLos dos nacimos en el mismo año, y sin embargo tardamos dieciocho en cruzarnos.\n\nImagínate todo lo que tuvimos que hacer por separado para llegar justo al mismo lugar.\n\nEsta es la parte donde empieza lo que hacemos juntos."
      }
    ]
  },

  /* ============================================================
     JUEGO NUEVO 4 — CITAS EN PIXEL ART (novela visual)
     Cada "escena" dibuja un sitio, muestra los diálogos uno a uno
     y al final ofrece "opciones" que llevan a otras escenas (ramas).
     Si una escena tiene "final", al terminarla se guarda ese final.
     "quien" puede ser: "el", "ella" o "narrador".
     "lugar" dibuja el fondo: parque · ciudad · casa · cine · playa · lluvia
     "tema" colorea el cielo: dia · tarde · noche
     ============================================================ */
  citas: {
    intro: "Cada cita puede terminar de varias maneras. ¿Cuántos finales consigues encontrar?",
    mensajeTodosFinales: "Viviste la cita de todas las maneras posibles. En todas, el final eres tú.",
    escenas: [
      {
        id: "inicio", lugar: "parque", tema: "tarde", nombreLugar: "El parque de siempre",
        dialogos: [
          { quien: "narrador", texto: "Sábado por la tarde. El parque huele a pasto y el cielo se está poniendo rosado." },
          { quien: "ella", texto: "¿Y hoy qué hacemos, Emilio? Digo… tú qué has planeado, porque yo vine sin ideas." },
          { quien: "el", texto: "Tengo tres planes. Y los tres son buenos. Elige tú, monita." }
        ],
        opciones: [
          { texto: "🍦 Ir a comer helados", ir: "helados" },
          { texto: "🎬 Llevarla al cine", ir: "cine-preparacion" },
          { texto: "🌧️ Quedarnos aquí bajo la lluvia", ir: "lluvia" }
        ]
      },
      {
        id: "helados", lugar: "ciudad", tema: "tarde", nombreLugar: "La heladería de la esquina",
        dialogos: [
          { quien: "narrador", texto: "La heladería pequeña de la esquina, la de los colores que siempre están escritos a mano." },
          { quien: "el", texto: "Yo pago. Regla de la casa: quien invita, elige el sabor." },
          { quien: "ella", texto: "Entonces tú eliges el sabor y yo te lo pruebo igual. Esa es mi regla." },
          { quien: "narrador", texto: "Ríe con la cuchara en la mano. Se le pegó chocolate en la esquina de la boca." }
        ],
        opciones: [
          { texto: "🍓 Dejar que pruebe el mío", ir: "final-compartido" },
          { texto: "😄 Decirle que tiene chocolate en la cara", ir: "final-verguenza" }
        ]
      },
      {
        id: "cine-preparacion", lugar: "ciudad", tema: "noche", nombreLugar: "La sala del cine",
        dialogos: [
          { quien: "narrador", texto: "La sala casi vacía, la de las butacas rojas y el olor a palomitas." },
          { quien: "ella", texto: "¿Compramos palomitas gigantes aunque no las terminemos?" },
          { quien: "el", texto: "Ese es exactamente el plan. Palomitas gigantes y la fila del fondo." },
          { quien: "ella", texto: "La fila del fondo, ¿por qué siempre la del fondo contigo?" },
          { quien: "el", texto: "Porque desde ahí se ve todo… y porque allí nadie nos ve." }
        ],
        opciones: [
          { texto: "🍿 Comprar las palomitas gigantes", ir: "final-cine" },
          { texto: "🤫 Contarle el chiste malo que tenía preparado", ir: "final-chiste" }
        ]
      },
      {
        id: "lluvia", lugar: "lluvia", tema: "noche", nombreLugar: "Bajo la lluvia",
        dialogos: [
          { quien: "narrador", texto: "Empieza a llover. No fuerte, sino de esa lluvia que solo moja las ganas de irse." },
          { quien: "ella", texto: "Se mojó mi pelo. Mamá me va a matar. Y encima me gusta, qué rabia." },
          { quien: "el", texto: "Entonces no nos vamos. Cinco minutos más. Solo cinco." },
          { quien: "narrador", texto: "Los cinco se convirtieron en veinte. Nadie dijo nada para irse." }
        ],
        opciones: [
          { texto: "💃 Bailar con ella en medio de la calle", ir: "final-baile" },
          { texto: "🧥 Darle mi sudadera aunque me quede corta", ir: "final-sudadera" }
        ]
      },
      {
        id: "final-compartido", lugar: "ciudad", tema: "tarde", nombreLugar: "La heladería", final: "compartido",
        dialogos: [
          { quien: "narrador", texto: "Le probé el sabor. Ella probó el mío. Terminamos con dos cucharas en el mismo vaso." },
          { quien: "ella", texto: "Esto está prohibido, ¿sabes? Compartir vaso es de parejas con mucho futuro." },
          { quien: "el", texto: "Pues anótalo: somos de futuro." }
        ]
      },
      {
        id: "final-verguenza", lugar: "ciudad", tema: "tarde", nombreLugar: "La heladería", final: "verguenza",
        dialogos: [
          { quien: "narrador", texto: "Le dije lo del chocolate. Se tapó la cara con las dos manos y se puso roja." },
          { quien: "ella", texto: "¿Por qué me lo dices ahora?! Llevas diez minutos mirándome y no me dijiste nada." },
          { quien: "el", texto: "Porque me gustaba mirarte. Pero igual te limpio yo." }
        ]
      },
      {
        id: "final-cine", lugar: "cine", tema: "noche", nombreLugar: "La sala del cine", final: "cine",
        dialogos: [
          { quien: "narrador", texto: "Película romántica. Ella se durmió en el minuto veinte, apoyada en mi hombro." },
          { quien: "el", texto: "Mejor así. La película era mala… y el hombro sigue siendo el mejor lugar de la sala." },
          { quien: "narrador", texto: "No moví el brazo en dos horas. No me arrepiento de nada." }
        ]
      },
      {
        id: "final-chiste", lugar: "cine", tema: "noche", nombreLugar: "La sala del cine", final: "chiste",
        dialogos: [
          { quien: "narrador", texto: "Conté el chiste malo. Ella se rio tanto que el de adelante nos miró." },
          { quien: "ella", texto: "Ese fue TAN malo que necesita repetirse la semana que viene." },
          { quien: "el", texto: "Anotado. Cada semana, un chiste malo. Es nuestra cita fija ahora." }
        ]
      },
      {
        id: "final-baile", lugar: "lluvia", tema: "noche", nombreLugar: "En medio de la calle", final: "baile",
        dialogos: [
          { quien: "narrador", texto: "Bailamos mal, torpe, riéndonos, en medio de la calle mojada y vacía." },
          { quien: "ella", texto: "Si alguien nos ve desde una ventana, nos toma por locos." },
          { quien: "el", texto: "Que nos tomen por locos. Yo me quedo con este momento." }
        ]
      },
      {
        id: "final-sudadera", lugar: "lluvia", tema: "noche", nombreLugar: "Bajo la lluvia", final: "sudadera",
        dialogos: [
          { quien: "narrador", texto: "Le puse mi sudadera. Me quedó a media manga y me congelé entero." },
          { quien: "ella", texto: "Ahora vas todo mojado y temblando, ¿y yo con tu sudadera caliente?" },
          { quien: "el", texto: "Tú estás abrigada. Yo tengo abrigo de sobra: es el hecho de verte abrigada." }
        ]
      }
    ],
    finales: {
      compartido: { titulo: "Final: sabor compartido", texto: "Compartieron el mismo vaso y el mismo futuro. Sigue habiendo chocolate para dos." },
      verguenza:  { titulo: "Final: la vergüenza bonita", texto: "Se avergonzó, se tapó, y terminó riéndose en mis brazos. Las mejores citas son las torpes." },
      cine:       { titulo: "Final: dos horas sin mover el brazo", texto: "Se durmió en mi hombro durante la peor película del año. La mejor función de mi vida." },
      chiste:     { titulo: "Final: el chiste de cada semana", texto: "Un chiste tan malo que se volvió cita fija. Ya van para siempre." },
      baile:      { titulo: "Final: baile bajo la lluvia", texto: "Bailaron mal y sin música, riendo más fuerte que la lluvia. No hubo mejor banda sonora." },
      sudadera:   { titulo: "Final: mi sudadera en tus hombros", texto: "Me congelé entero y ella abrigada. Cambio favorable: siempre." }
    }
  },

  /* ============================================================
     JUEGO NUEVO 5 — NUESTRO BOSQUE (aventura cooperativa en pareja)
     Etapa 1: pantallas, menú y fondo animado. Etapa 2: motor del
     juego con la escena de prueba. Etapa 3: los dos personajes,
     TAB, habilidades y cooperación. Etapa 4: enemigos, combate,
     vida, daño y muerte (los cinco niveles llegan en la 6).
     ============================================================ */
  /* ============================================================
     MUNDOS (FASE 2.18 §4) — diez mundos que organizan los niveles
     ------------------------------------------------------------
     · Cada mundo REUTILIZA un bioma que YA existe en
       js/bosque-biomas.js (de sus ocho: aurora, niebla, volcan,
       otono, pradera, cristal, marea, abismo). No se crea ni se
       cambia ningún bioma ni ningún recurso gráfico: la fase de
       imágenes llegará más adelante.
     · `niveles` solo REFERENCIA los niveles oficiales existentes
       (juego "bosque" = n del pliego; juego "mundo" = id de
       NIVELES). No se inventan, duplican ni modifican niveles.
     · Los mundos sin niveles quedan declarados con su bioma para
       cuando lleguen (ampliación compatible: datos al lado).
     ============================================================ */
  mundos: [
    { id: "bosque",     nombre: "Bosque",              bioma: "pradera",
      desc: "El bosque de siempre: senderos entre árboles, monedas y luciérnagas.",
      niveles: [ { juego: "bosque", n: 1 }, { juego: "bosque", n: 2 }, { juego: "bosque", n: 3 },
                 { juego: "bosque", n: 4 }, { juego: "bosque", n: 5 }, { juego: "bosque", n: 6 } ] },
    { id: "castillo",   nombre: "Castillo y reino",    bioma: "cristal",
      desc: "La travesía del reino hasta el castillo: de día, al atardecer y de noche.",
      niveles: [ { juego: "mundo", id: 1 }, { juego: "mundo", id: 2 }, { juego: "mundo", id: 3 } ] },
    { id: "hielo",      nombre: "Hielo y nieve",       bioma: "niebla",
      desc: "Frío, nieve y bruma blanca cruzando el sendero.", niveles: [] },
    { id: "volcan",     nombre: "Volcán",              bioma: "volcan",
      desc: "Velo caliente con brasas que suben y titilan.", niveles: [] },
    { id: "desierto",   nombre: "Desierto",            bioma: "otono",
      desc: "Luz dorada y arena caliente bajo el cielo.", niveles: [] },
    { id: "submarino",  nombre: "Submarino",           bioma: "marea",
      desc: "Ondas azules que avanzan y burbujas subiendo.", niveles: [] },
    { id: "jungla",     nombre: "Jungla tropical",     bioma: "pradera",
      desc: "Verde denso y vida escondida entre las hojas.", niveles: [] },
    { id: "islas",      nombre: "Islas flotantes",     bioma: "aurora",
      desc: "Islas en el cielo con bandas de luz polar.", niveles: [] },
    { id: "ruinas",     nombre: "Ruinas antiguas",     bioma: "abismo",
      desc: "Piedra vieja y penumbra con motas de polvo a la deriva.", niveles: [] },
    { id: "mecanico",   nombre: "Mundo mecánico",      bioma: "cristal",
      desc: "Engranajes, metal y destellos fríos.", niveles: [] }
  ],

  bosque: {
    titulo: "Juntos de Aventura",
    subtitulo: "Una aventura en pareja",
    // Los 6 niveles del pliego (§16): 1 a 5 jugables (Etapa 6) y el
    // jefe "El Guardián del Corazón" (Etapa 7, §17). El mapa del jefe
    // es una arena: suelo plano, dos plataformas para esquivar y una J
    // donde espera el jefe (no hay Z: se gana derrotándolo).
    niveles: [
      { n: 1, nombre: "El Sendero", tema: "sendero", mapa: [
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "..........................................................................................BBB...........................",
        ".....*.m*mmmmmmm...mmmmmm.............*BBB..*.....................*..........*....*.....BBBB......................*.*...",
        "..@.&..ch.2v.v2....vh.cc.1c.c1.vh.*...............................f.==.......*.............*...................*...Z....",
        "################...####################################.############..###############################..#################",
        "################...####################################.############..###############################..#################"
      ] },
      { n: 2, nombre: "El Bosque Encantado", tema: "encantado", mapa: [
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        ".........................G..............................................................................................",
        ".........................G..............................................................................................",
        ".........................G...................................................................BBB........................",
        ".*.*...mmmmmmmm.mmmmm*mmmG.......BB.................*BBB..*................................BBBB...................*.....",
        "..@.&..hc.2c.vh.vh.c3.RcXG3v.1c.BBBc*v1.2v...............................f.==*..................*..................Z....",
        "###############.############################...##################...#######..#######.#################..################",
        "###############.############################...##################...#######..#######.#################..################"
      ] },
      { n: 3, nombre: "El Bosque Nocturno", tema: "noche", mapa: [
        ".............oooooooooo......................................................oooooooooooo...............................",
        ".............oooooooooo......................................................oooooooooooo...............................",
        ".............oooooooooo......................................................oooooooooooo...............................",
        ".............oooooooooo......................................................oooooooooooo...............................",
        ".............oooooooooo......................................................oooooooooooo...............................",
        ".............oooooooooo......................................................oooooooooooo...............................",
        ".............oooooooooo......................................................oooooooooooo...............................",
        ".............oooooooooo......................................................oooooooooooo...............................",
        ".............oooooooooo.....................................BBB..............oooooooooooo...............................",
        ".*.....mmmmmmmmmmm*mmmmm.............BBB..*...............BBBB...............ooooo*oooooo........................*......",
        "..@.&..c4.hc.cvo*h4oc2o4c.s...c2.vc*2c.hc.vv.v............*..................ooooooooo*oo........................*.Z..*.",
        "#############OOOOOOOOOO####...###################...#################...#####OOOOOOOOOOOO####...########..##############",
        "#############OOOOOOOOOO####...###################...#################...#####OOOOOOOOOOOO####...########..##############"
      ] },
      { n: 4, nombre: "El Bosque de la Tormenta", tema: "tormenta", mapa: [
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        ".......mm**mmmm..mmmmmmmmmmBBmm......................*...BB..................................................*..*.......",
        "..@.&..ch.3s.v4..cc.vcPPP*v*c4.h5.53.cc.v5.hv.......PPP...*.......................................................*Z....",
        "###############..###################.########.###################...#######.#######...#######.########.#################",
        "###############..###################.########.###################...#######.#######...#######.########.#################"
      ] },
      { n: 5, nombre: "El Corazón del Bosque", tema: "corazon", mapa: [
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        "........................................................................................................................",
        ".....................................................................s..................................................",
        "...................................................................PPPPP.B..............................................",
        "...................................................................PPPPP................................................",
        "...................................................................BBBBB........................BBB.....................",
        ".*.....mmm*mmm...mmmmmmBBBmmmm*mm........*.......................*BBBBBB......................BBBB......................",
        "..@.&..c*5c.vc...cs.v5.c*5c.cc.c3....v3.5h.*cc*c3.sv.vh.3h....*....BBBBB......................*....................Z*...",
        "##############...#################...##################.######################...#####...#################...###########",
        "##############...#################...##################.######################...#####...#################...###########"
      ] },
      { n: 6, nombre: "El Guardián del Corazón", jefe: true, tema: "corazon", mapa: [
        "............................................................",
        "............................................................",
        "............................................................",
        "............................................................",
        "............................................................",
        "............................................................",
        "............................................................",
        "............................................................",
        "................BBBB..............BBBB......................",
        "........mm...........mmm.......mm...............mm..........",
        "..@.&.....c...h.........c...v.........c.....J.......h...v...",
        "############################################################",
        "############################################################"
      ] }
    ],
    // Escena de prueba de la ETAPA 5 (NO es un nivel oficial: sirve
    // para probar el motor, la cooperacion, el combate y los puntos).
    // Dibujo en texto de 13 filas, todas de 120 letras:
    //   . vacio          # suelo          B bloque de tierra
    //   P piedra         * decoracion (no es solida)
    //   @ inicio del hombre            & inicio de la princesa
    //   R roca (solo el hombre la mueve)   X placa de presion
    //   G compuerta (se abre con la roca en la placa)
    //   f planta magica (solo ella la activa)   = plataforma (aparece con f)
    //   D puerta magica (la abre el proyectil de ella)
    //   o columna oscura (fila 0)       Z meta
    //   1 espiritu   2 hongo   3 lobo magico   4 sombra   5 guardian
    //   m moneda  c cristal  v flor  h corazon  (ETAPA 5: puntos y combo)
    //   Las monedas flotan en la fila 9; el resto, en la 10 (sobre el suelo).
    // Recorrido: roca -> placa -> compuerta | oscuridad -> planta ->
    // abismo con puente -> puerta magica -> enemigos -> meta.
    // La placa esta pegada a la compuerta: la roca empujada hasta el
    // fondo de la puerta la pisa (si no, se podria atascar delante).
    escenaPrueba: {
      nombre: "Escena de prueba",
      mapa: [
        "..............................ooooooooooooo.............................................................................",
        "..............................ooooooooooooo.............................................................................",
        "..............................ooooooooooooo.............................................................................",
        "..............................ooooooooooooo.............................................................................",
        "..............................ooooooooooooo.............................................................................",
        "..............................ooooooooooooo.............................................................................",
        "........................G.....ooooooooooooo.....................................d.......................................",
        "........................G.....ooooooooooooo.....................................d.......................................",
        "........................G.....ooooooooooooo.....................................d.......................................",
        "........................Gmm.m.ooooooooooooo.mm................mm................dmm..................mm............mm...",
        "..@.&..*.*..R..........XG..1..*oo*co*ooo*vo2..BBB.3c*..*..f...........1v*..*....d....2.h*c..*.4v*...*...*.5.v.Zc.h*..*..",
        "##############################OOOOOOOOOOOOO#####################=====###################################################",
        "##############################OOOOOOOOOOOOO#####################.....###################################################",
      ]
    },
    // Textos de las pantallas (se cambian aquí, sin tocar el código).
    textos: {
      empezar: "PULSA PARA EMPEZAR",
      // Nota de la lista de niveles: una versión mientras faltan niveles
      // (proximamente) y otra cuando ya solo queda el jefe (jefeLibre).
      proximamente: "Cada nivel que terminas abre el siguiente; el jefe se abre al completar los cinco.",
      jefeLibre: "¡Los cinco niveles superados! Enfréntate al Guardián del Corazón.",
      sinRecord: "Todavía no hay récords: termina un nivel y el bosque guardará tu mejor puntuación."
    },
    // ETAPA 8 (§18 y §19): la historia que se cuenta en escenas.
    // Todo es editable con ?editar=1 (ruta libre: bosque.historia...).
    historia: {
      // Introducción (§18): se ve una sola vez, justo antes del nivel 1.
      introduccion: [
        "En un bosque que no aparece en ningún mapa...",
        "Dos almas se encontraron.",
        "Y desde entonces decidieron recorrer juntos el camino."
      ],
      // Conversación breve al terminar cada nivel, la primera vez (§18).
      // quien: "el" o "ella" — usa la skin elegida y su retrato.
      conversaciones: {
        1: [
          { quien: "ella", texto: "Empezamos por el sendero, como todo." },
          { quien: "el", texto: "Y como todo con nosotros, mejor de a dos." }
        ],
        2: [
          { quien: "ella", texto: "Mira las luciérnagas... nos siguen." },
          { quien: "el", texto: "Pues que sepan que no nos perdemos." }
        ],
        3: [
          { quien: "ella", texto: "Está oscuro, pero no me da miedo." },
          { quien: "el", texto: "Yo enciendo la luz si hace falta." }
        ],
        4: [
          { quien: "ella", texto: "La tormenta ya pasó." },
          { quien: "el", texto: "Y aquí seguimos, como siempre." }
        ],
        5: [
          { quien: "ella", texto: "El corazón del bosque vuelve a latir." },
          { quien: "el", texto: "Entonces vamos a por el Guardián." }
        ]
      },
      // Escena final (§19): tres frases progresivas... y el beso.
      final: [
        "El bosque era enorme...",
        "...pero siempre encontraron el camino...",
        "...cuando estaban juntos."
      ],
      // Cierre del final (§19): el ❤️, el FIN y sus dos botones.
      fin: {
        corazon: "❤️",
        titulo: "FIN",
        jugar: "[ JUGAR DE NUEVO ]",
        menu: "[ MENÚ PRINCIPAL ]"
      }
    },
    // Preferencias iniciales de la pantalla de Opciones (se guardan en localStorage).
    opciones: { musica: 70, efectos: 80, teclado: true, movil: false }
  }
};
