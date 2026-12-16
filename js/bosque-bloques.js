/* ============================================================
   NUESTRO BOSQUE — FASE 2.12.2: CATÁLOGO DE BLOQUES
   ------------------------------------------------------------
   Catálogo con CATEGORÍAS, miniaturas, nombres, descripciones,
   buscador, filtro y ficha con su colisión y su comportamiento
   REAL en el juego (lo que hace una celda de verdad al
   jugarla: choca, se nada, se rompe, se mueve, ilumina…).

   Reglas de la fase:
     · NO se tocan los 35 símbolos de la paleta (siguen siendo
       exactamente los mismos, con sus mismos iconos y nombres).
     · NO hay bloques de mentira: todo lo que cuenta este
       catálogo ocurre de verdad en bosque-motor.js.
     · Es SOLO lectura: el pintar/borrar sigue siendo la paleta
       de siempre (#ed-paleta) y las herramientas del editor.

   Este archivo no pinta ni modifica nada: lo usa el editor
   (panel «Catálogo») y las pruebas automáticas.
   ============================================================ */
(function (root) {
  "use strict";

  /* ============================================================
     1. CATEGORÍAS (las ocho del pliego 2.12.2 — la FASE 2.13
        REUSA las mismas ocho para sus bloques nuevos)
     ============================================================ */
  const CATEGORIAS = [
    { id: "solidos", n: "Sólidos",
      d: "Colisión total: no se pueden atravesar por ningún lado." },
    { id: "decorativos", n: "Decorativos sin colisión",
      d: "Solo dibujo: no frenan, no dañan y no se pueden pisar." },
    { id: "interactivos", n: "Interactivos",
      d: "Reaccionan al jugador: al pisarlos, tocarlos o usar magia." },
    { id: "rompibles", n: "Rompibles",
      d: "Se pueden abrir… o romper de verdad y desaparecer del mapa." },
    { id: "moviles", n: "Móviles",
      d: "Cambian de sitio solos o al empujarlos: plataformas y rocas." },
    { id: "especiales", n: "Especiales",
      d: "Marcadores de partida y enemigos: definen dónde y contra quién." },
    { id: "iluminacion", n: "Iluminación",
      d: "Trabajan con la capa de oscuridad: celdas y fuentes de luz." },
    { id: "ambientales", n: "Ambientales / efectos",
      d: "Efectos de escena (agua) y puntos de recogida con su valor." }
  ];

  /* ============================================================
     2. LOS BLOQUES
       s  símbolo (los 35 de siempre, ninguno más)
       n  nombre corto
       cat categoría
       col colisión: total | rampa | semisolido | agua | ninguna
       comp clave de comportamiento real (lo comprueba la fase)
       capa capa del editor a la que pertenece
       desc descripción de lo que hace al jugar
     ============================================================ */
  const BLOQUES = [
    // ---- sólidos ----
    { s: "#", n: "Suelo", cat: "solidos", col: "total", comp: "fijo", capa: "terreno",
      desc: "Bloque base del bosque: colisión total por los cuatro lados. El proyectil se estrella y nadie lo atraviesa." },
    { s: "B", n: "Bloque", cat: "solidos", col: "total", comp: "fijo", capa: "terreno",
      desc: "Bloque de tierra maciza. Colisión total: sirve de suelo, techo y pared." },
    { s: "P", n: "Piedra", cat: "solidos", col: "total", comp: "fijo", capa: "terreno",
      desc: "Piedra dura con colisión total. Los proyectiles y las rocas chocan con ella." },
    { s: "y", n: "Césped", cat: "solidos", col: "total", comp: "fijo", capa: "terreno",
      desc: "Sólido con hierba arriba: se pisa como el suelo y decora las plataformas verdes." },
    { s: "t", n: "Rampa que sube ↗", cat: "solidos", col: "rampa", comp: "rampa", capa: "terreno",
      desc: "Cuña a 45° que se SUBE andando. No es un sólido a secas: calcula la altura de su superficie." },
    { s: "T", n: "Rampa que baja ↘", cat: "solidos", col: "rampa", comp: "rampa", capa: "terreno",
      desc: "Cuña a 45° que se BAJA andando, sin caer. Mismo cálculo de superficie que la rampa que sube." },
    { s: "u", n: "Semisólida", cat: "solidos", col: "semisolido", comp: "semisolido", capa: "plataformas",
      desc: "Solo te frena al CAER desde arriba; saltando desde abajo la atraviesas (como en Mario). Las rocas también se apoyan en ella." },

    // ---- decorativos ----
    { s: "*", n: "Decoración", cat: "decorativos", col: "ninguna", comp: "decoracion", capa: "decoracion",
      desc: "Flores y ramas sin colisión: no se pisa, no se choca y no cambia nada al jugar." },
    { s: ".", n: "Vacío / goma", cat: "decorativos", col: "ninguna", comp: "vacio", capa: "terreno",
      desc: "Celda vacía. No es un bloque: es lo que deja la goma al borrar." },

    // ---- interactivos ----
    { s: "X", n: "Placa (circuito 1)", cat: "interactivos", col: "total", comp: "interruptor", capa: "mecanismos",
      desc: "Interruptor de presión: al pisarla abre las compuertas G y las puertas D de SU circuito. Es un interruptor real, no un adorno." },
    { s: "x", n: "Placa (circuito 2)", cat: "interactivos", col: "total", comp: "interruptor", capa: "mecanismos",
      desc: "Igual que la placa grande, pero del circuito 2: abre g y d. Los dos puzles conviven en el mismo mapa." },
    { s: "D", n: "Puerta mágica (1)", cat: "interactivos", col: "total", comp: "puerta", capa: "mecanismos",
      desc: "Se abre con la magia de Ella (la tecla K o su proyectil) o con su placa, y desaparece del mapa." },
    { s: "d", n: "Puerta (2)", cat: "interactivos", col: "total", comp: "puerta", capa: "mecanismos",
      desc: "Puerta del circuito 2: misma reacción al jugador (magia de Ella) pero con su propia placa." },
    { s: "f", n: "Planta mágica", cat: "interactivos", col: "total", comp: "planta", capa: "objetos",
      desc: "Reacciona a la magia de Ella (K) o a su proyectil: al activarse levanta sus plataformas «=» y avisa." },
    { s: "=", n: "Plataforma activable", cat: "interactivos", col: "total", comp: "plataforma", capa: "plataformas",
      desc: "Plataforma que APARECE cuando la planta mágica se activa (antes no existe: es el «desaparecer» del puzle). Colisión total cuando está activa." },
    { s: "Z", n: "Meta", cat: "interactivos", col: "total", comp: "meta", capa: "objetos",
      desc: "Fin del nivel: reacciona al jugador en cuanto toca la celda y cierra la partida." },

    // ---- rompibles ----
    { s: "G", n: "Compuerta (1)", cat: "rompibles", col: "total", comp: "compuerta", capa: "mecanismos",
      desc: "Se abre al pisar su placa… y si le activas «Se rompe a golpes» en el inspector, la magia de Ella la ROMPE y desaparece." },
    { s: "g", n: "Compuerta (2)", cat: "rompibles", col: "total", comp: "compuerta", capa: "mecanismos",
      desc: "Compuerta del circuito 2: igual de rompible que la grande, con su propia placa x." },

    // ---- móviles ----
    { s: "R", n: "Roca", cat: "moviles", col: "total", comp: "roca", capa: "objetos",
      desc: "Solo Él la empuja (y solo si está apoyada). Si le pones «Patrulla» en el inspector se desplaza sola dentro de su recorrido y sirve de PLATAFORMA MÓVIL: quien pise encima viaja con ella." },

    // ---- especiales ----
    { s: "@", n: "Inicio de Él", cat: "especiales", col: "ninguna", comp: "inicio", capa: "objetos",
      desc: "Dónde nace el hombre. Sin colisión: es una marca de partida." },
    { s: "&", n: "Inicio de Ella", cat: "especiales", col: "ninguna", comp: "inicio", capa: "objetos",
      desc: "Dónde nace la princesa. Sin colisión: es una marca de partida." },
    { s: "J", n: "Jefe final", cat: "especiales", col: "total", comp: "jefe", capa: "objetos",
      desc: "Invoca al jefe de la celda (el Guardián o el subtipo elegido en el inspector). Su hitbox sí choca." },
    { s: "1", n: "Espíritu", cat: "especiales", col: "ninguna", comp: "enemigo", capa: "enemigos",
      desc: "Enemigo que vaga y flota. Elige su tipo en el inspector (hay 20 en el catálogo de enemigos). Sin colisión de bloque: su daño es por roce." },
    { s: "2", n: "Hongo", cat: "especiales", col: "ninguna", comp: "enemigo", capa: "enemigos",
      desc: "Enemigo que salta al acercarte. Tipo configurable en el inspector." },
    { s: "3", n: "Lobo", cat: "especiales", col: "ninguna", comp: "enemigo", capa: "enemigos",
      desc: "Enemigo que persigue al personaje más cercano. Tipo configurable en el inspector." },
    { s: "4", n: "Sombra", cat: "especiales", col: "ninguna", comp: "enemigo", capa: "enemigos",
      desc: "Enemigo que aparece y desaparece (y se materializa a tu espalda). Tipo configurable en el inspector." },
    { s: "5", n: "Guardián", cat: "especiales", col: "ninguna", comp: "enemigo", capa: "enemigos",
      desc: "El más fuerte de los originales. Tipo configurable en el inspector (20 enemigos en total)." },

    // ---- iluminación ----
    { s: "o", n: "Celda oscura", cat: "iluminacion", col: "ninguna", comp: "oscuridad", capa: "iluminacion",
      desc: "Oscurece SOLO su celda (sin colisión). Pertenece a la capa de Iluminación: cualquier fuente de luz la disipa con su radio." },
    { s: "O", n: "Suelo oscuro", cat: "iluminacion", col: "total", comp: "oscuridad", capa: "iluminacion",
      desc: "Suelo oscuro de cueva: sí tiene colisión total y además oscurece su celda." },

    // ---- ambientales / efectos ----
    { s: "a", n: "Agua", cat: "ambientales", col: "agua", comp: "agua", capa: "terreno",
      desc: "Se nada dentro: gravedad mínima, flotación con W y velocidad tope. No bloquea el paso, cambia la física." },
    { s: "m", n: "Moneda +25", cat: "ambientales", col: "ninguna", comp: "recogible", capa: "objetos",
      desc: "Recogible que suma 25 puntos al tocarlo y desaparece (sin colisión: se atraviesa)." },
    { s: "v", n: "Flor +50", cat: "ambientales", col: "ninguna", comp: "recogible", capa: "objetos",
      desc: "Recogible que suma 50 puntos al tocarlo y desaparece." },
    { s: "c", n: "Cristal +100", cat: "ambientales", col: "ninguna", comp: "recogible", capa: "objetos",
      desc: "Recogible que suma 100 puntos al tocarlo y desaparece." },
    { s: "h", n: "Corazón +250", cat: "ambientales", col: "ninguna", comp: "recogible", capa: "objetos",
      desc: "Recogible que suma 250 puntos y devuelve un corazón si a alguno de los dos le falta." },
    { s: "s", n: "Estrella +500", cat: "ambientales", col: "ninguna", comp: "recogible", capa: "objetos",
      desc: "El recogible más valioso: 500 puntos al tocarlo." },

    // ---- fuente de luz (sin símbolo: se coloca con la herramienta Luz) ----
    { s: null, n: "Fuente de luz", cat: "iluminacion", col: "ninguna", comp: "luz", capa: "iluminacion",
      fuente: true,
      desc: "Luz que REVELA la oscuridad por celda. No usa símbolo: se coloca con la herramienta «Luz» (N) sobre la capa de oscuridad y su RADIO y su FUERZA se ajustan en el panel (8–400 px). Es el emisor de luz del nivel." }
  ];

  /* ============================================================
     2b. FASE 2.13 — LOS 8 BLOQUES NUEVOS (catálogo propio)
       --------------------------------------------------------
       Son OBJETOS INDEPENDIENTES con ID, símbolo y capa propios.
       NO entran en BLOQUES (los 35 de siempre siguen intactos)
       ni en la paleta: se pintan desde SU sección del catálogo.
       Cada uno tiene comportamiento REAL en bosque-motor.js.
         id    clave de tipo (bosque-niveles.js → TIPOS_OBJETO)
         s     símbolo FUERA de la paleta de 35
         props propiedades configurables CON LÍMITE (el motor
               las recorta; el inspector las pinta con su tope)
       Las pruebas de la 2.13 comprueban que estas props
       coinciden EXACTAMENTE con las de TIPOS_OBJETO.
     ============================================================ */
  const NUEVOS = [
    { id: "uni", s: "_", n: "Plataforma unidireccional", cat: "solidos",
      col: "total", comp: "unidireccional", capa: "plataformas",
      desc: "Se salta desde abajo y te sostiene al caer (como la semisólida), " +
            "pero sus lados también bloquean el paso. La prop «Bloquea también " +
            "los laterales» la apaga si la pones a 0.",
      props: [{ k: "muros", n: "Bloquea también los laterales (0/1)", min: 0, max: 1, def: 1 }] },
    { id: "impul", s: ">", n: "Bloque impulsor", cat: "interactivos",
      col: "total", comp: "impulso", capa: "terreno",
      desc: "Al tocarlo te lanza en la dirección que elijas (arriba, derecha, " +
            "abajo o izquierda) con la fuerza que le pongas: sirve de " +
            "trampolín, de empujón o de elevador.",
      props: [{ k: "dir", n: "Dirección (0 arriba, 1 derecha, 2 abajo, 3 izq.)", min: 0, max: 3, def: 0 },
              { k: "fuerza", n: "Fuerza del empujón (4-20)", min: 4, max: 20, def: 12 }] },
    { id: "efimera", s: "%", n: "Plataforma efímera", cat: "interactivos",
      col: "total", comp: "efimera", capa: "plataformas",
      desc: "Se hunde tantos frames después de pisarla como le indiques y " +
            "vuelve a aparecer tras otros tantos: un puente que se cae y se " +
            "recompone solo.",
      props: [{ k: "carga", n: "Frames antes de hundirse (0-60)", min: 0, max: 60, def: 10 },
              { k: "dur", n: "Frames desaparecida (10-300)", min: 10, max: 300, def: 90 }] },
    { id: "cinta", s: "~", n: "Cinta transportadora", cat: "interactivos",
      col: "total", comp: "cinta", capa: "plataformas",
      desc: "Te desplaza mientras permaneces encima, en la dirección y con la " +
            "velocidad que elijas: corre sin que pulses nada.",
      props: [{ k: "vel", n: "Velocidad (0-6 px por paso)", min: 0, max: 6, def: 2 },
              { k: "dir", n: "Dirección (-1 izquierda, 1 derecha)", min: -1, max: 1, def: 1 }] },
    { id: "senal", s: "S", n: "Bloque por interruptor", cat: "interactivos",
      col: "total", comp: "senal", capa: "mecanismos",
      desc: "Escucha SU circuito (1 o 2) y alterna: con «Modo 0» está sólido " +
            "hasta que llega la señal y entonces se abre; con «Modo 1» solo " +
            "es sólido CON la señal. No toca las compuertas ni las puertas.",
      props: [{ k: "circ", n: "Circuito que escucha (1 o 2)", min: 1, max: 2, def: 1 },
              { k: "modo", n: "Modo (0: abre con la señal, 1: cierra)", min: 0, max: 1, def: 0 }] },
    { id: "hielo", s: "H", n: "Bloque de hielo", cat: "solidos",
      col: "total", comp: "hielo", capa: "terreno",
      desc: "Sobre él te resbalas: el impulso se conserva (rozamiento), la " +
            "aceleración es suave (acel) y cambiar de sentido cuesta. " +
            "Colisión total por los cuatro lados.",
      props: [{ k: "rozamiento", n: "Conserva el impulso % (50-99)", min: 50, max: 99, def: 88 },
              { k: "acel", n: "Aceleración al pisarlo % (10-100)", min: 10, max: 100, def: 45 }] },
    { id: "rebote", s: "^", n: "Bloque de rebote", cat: "interactivos",
      col: "total", comp: "rebote", capa: "terreno",
      desc: "Al aterrizar encima te impulsa hacia arriba con la fuerza que " +
            "le pongas. La «recarga» deja pasar frames antes de volver a " +
            "botar.",
      props: [{ k: "fuerza", n: "Fuerza del rebote (6-20)", min: 6, max: 20, def: 13 },
              { k: "recarga", n: "Frames de espera (0-120)", min: 0, max: 120, def: 0 }] },
    { id: "peligro", s: "!", n: "Bloque de peligro", cat: "interactivos",
      col: "ninguna", comp: "peligro", capa: "terreno",
      desc: "NO tiene colisión: se atraviesa, pero al solaparse quita tantos " +
            "corazones como indiques y te empuja hacia atrás. Él puede " +
            "bloquearlo con su escudo.",
      props: [{ k: "danio", n: "Corazones que quita (1-3)", min: 1, max: 3, def: 1 },
              { k: "retroceso", n: "Empujón tras el golpe (0-8)", min: 0, max: 8, def: 4 }] }
  ];

  /* ============================================================
     3. API
     ============================================================ */
  function categorias() { return CATEGORIAS.map((c) => Object.assign({}, c)); }

  function lista(cat) {
    const out = BLOQUES.filter((b) => !cat || cat === "todas" || b.cat === cat);
    return out.map((b) => Object.assign({}, b));
  }

  // Buscador: por símbolo, por nombre o por descripción (y filtro de categoría)
  function buscar(txt, cat) {
    const t = (txt || "").trim().toLowerCase();
    return BLOQUES.filter((b) => {
      if (cat && cat !== "todas" && b.cat !== cat) return false;
      if (!t) return true;
      if (b.s && b.s.toLowerCase() === t) return true;
      return (b.n + " " + b.desc + " " + b.comp + " " + b.col)
        .toLowerCase().indexOf(t) >= 0;
    }).map((b) => Object.assign({}, b));
  }

  function ficha(simbolo) {
    const b = BLOQUES.find((x) => x.s === simbolo);
    return b ? Object.assign({}, b) : null;
  }

  function resumen() {
    const por = {};
    CATEGORIAS.forEach((c) => { por[c.id] = 0; });
    BLOQUES.forEach((b) => { por[b.cat] = (por[b.cat] || 0) + 1; });
    return {
      total: BLOQUES.length,
      conSimbolo: BLOQUES.filter((b) => b.s).length,
      categorias: CATEGORIAS.length,
      porCategoria: por
    };
  }

  // Los símbolos del catálogo (35, la paleta entera)
  function simbolos() { return BLOQUES.filter((b) => b.s).map((b) => b.s); }

  /* ============================================================
     3b. FASE 2.13 — API DE LOS BLOQUES NUEVOS
       --------------------------------------------------------
       Separada de la de siempre para NO tocar nada: los tests
       de la 2.12 siguen viendo exactamente 36 bloques, 35
       símbolos y 8 categorías. Aquí solo se leen los 8 nuevos.
     ============================================================ */
  function nuevos() { return NUEVOS.map((b) => Object.assign({}, b)); }

  // Buscador propio: por símbolo, nombre, descripción, comportamiento
  // O CATEGORÍA («interactivos», «sólidos»… también encuentran algo)
  function buscarNuevo(txt, cat) {
    const t = (txt || "").trim().toLowerCase();
    return NUEVOS.filter((b) => {
      if (cat && cat !== "todas" && b.cat !== cat) return false;
      if (!t) return true;
      if (b.s.toLowerCase() === t) return true;
      const c = CATEGORIAS.find((x) => x.id === b.cat);
      return (b.n + " " + b.desc + " " + b.comp + " " + b.col + " " +
              b.cat + " " + (c ? c.n : "")).toLowerCase().indexOf(t) >= 0;
    }).map((b) => Object.assign({}, b));
  }

  // Ficha de un bloque nuevo por ID o por símbolo
  function fichaNuevo(clave) {
    const b = NUEVOS.find((x) => x.id === clave || x.s === clave);
    return b ? Object.assign({}, b) : null;
  }

  // Resumen para el panel y las pruebas
  function resumenNuevo() {
    const por = {};
    CATEGORIAS.forEach((c) => { por[c.id] = 0; });
    NUEVOS.forEach((b) => { por[b.cat] = (por[b.cat] || 0) + 1; });
    return {
      total: NUEVOS.length,
      categorias: CATEGORIAS.length,
      simbolos: NUEVOS.map((b) => b.s),
      ids: NUEVOS.map((b) => b.id),
      porCategoria: por
    };
  }

  root.BOSQUE_BLOQUES = {
    CATEGORIAS, BLOQUES, NUEVOS,
    categorias, lista, buscar, ficha, resumen, simbolos,
    nuevos, buscarNuevo, fichaNuevo, resumenNuevo
  };

  if (typeof module === "object" && module.exports) module.exports = root.BOSQUE_BLOQUES;
})(typeof window !== "undefined" ? window : globalThis);
