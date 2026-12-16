/* ============================================================
   NUESTRO BOSQUE — MODELO DE NIVELES (formato 2)
   ------------------------------------------------------------
   El mapa de caracteres SIGUE siendo la fuente de verdad del
   terreno (compatibilidad total con config.js, el motor, el
   editor viejo y las 14 suites). Este módulo añade encima un
   modelo de datos versionado con:

     · capas          → 9 capas con su asignación por símbolo
     · objetos        → cada entidad del mapa con ID único,
                        tipo, posición y propiedades propias
     · adaptador      → deTexto(mapa) / aTexto(nivel): se puede
                        cargar cualquier mapa antiguo y volver a
                        escribirlo idéntico (ida y vuelta)
     · esquema        → qué propiedades admite cada tipo de
                        objeto (el inspector se amplía aquí, sin
                        tocar su código)

   Lógica pura, SIN DOM → se prueba en Node (module.exports).
   Se carga siempre (no crea nada); solo lo usa ?editor=1.
   ============================================================ */
(function (root) {
  "use strict";

  const FORMATO = 2;
  const FILAS_MIN = 13;                 // mínimo histórico (§5 del pliego)

  /* ============================================================
     1. CAPAS — 9 capas independientes (ocultar/bloquear/orden)
     ============================================================ */
  const CAPAS = [
    { id: "fondo",       nombre: "Fondo",        simbolos: [],
      nota: "parallax y clima del nivel" },
    // FASE 2.13: los 8 bloques NUEVOS viven en las capas que les
    // corresponden; NO entran en la paleta de 35 (esa sigue intacta).
    { id: "terreno",     nombre: "Terreno",      simbolos: ["#", "B", "P", "y", "t", "T", "a",
                                                            "H", "^", "!", ">"] },
    { id: "plataformas", nombre: "Plataformas",  simbolos: ["=", "u", "_", "%", "~"] },
    { id: "decoracion",  nombre: "Decoración",   simbolos: ["*"] },
    { id: "objetos",     nombre: "Objetos",      simbolos: ["m", "v", "c", "h", "s", "R", "f", "@", "&", "Z", "J"] },
    { id: "enemigos",    nombre: "Enemigos",     simbolos: ["1", "2", "3", "4", "5"] },
    { id: "mecanismos",  nombre: "Mecanismos",   simbolos: ["X", "x", "G", "g", "D", "d", "S"] },
    { id: "iluminacion", nombre: "Iluminación",  simbolos: ["o", "O"] },
    { id: "efectos",     nombre: "Efectos",      simbolos: [],
      nota: "halo de luz y clima" }
  ];
  const IDS_CAPA = CAPAS.map((c) => c.id);

  // símbolo → capa (los que no están en ninguna capa no son objetos:
  // el vacío "." es la goma)
  const CAPA_POR_SIMBOLO = Object.create(null);
  CAPAS.forEach((cp) => cp.simbolos.forEach((ch) => { CAPA_POR_SIMBOLO[ch] = cp.id; }));

  function capaDe(ch) { return CAPA_POR_SIMBOLO[ch] || null; }
  function capaDeSimbolo(ch) { return CAPA_POR_SIMBOLO[ch] || null; }
  function esObjeto(ch) { return !!CAPA_POR_SIMBOLO[ch] && ch !== "."; }

  /* ============================================================
     2. TIPOS DE OBJETO Y SUS PROPIEDADES EDITABLES
     ------------------------------------------------------------
     El inspector lee este esquema: cada campo dice cómo se
     muestra y qué rango admite. Añadir un tipo nuevo en el
     futuro es añadir una entrada aquí (y su símbolo en CAPAS).
     ============================================================ */

  // FASE 2.5: catálogo de enemigos para el desplegable «Tipo de
  // enemigo». El primero es el valor por defecto: el que mande el
  // símbolo del mapa (así los mapas antiguos no cambian). Si el
  // catálogo de enemigos aún no está cargado (pruebas en Node),
  // solo queda esa entrada por defecto.
  function opcionesSubtipo() {
    const out = [{ v: "", t: "Según símbolo (por defecto)" }];
    const cat = catalogoEnemigos();
    if (!cat) return out;
    const NV = root.BOSQUE_ENEMIGOS_NUEVOS;
    const N2 = root.BOSQUE_ENEMIGOS_212;                 // FASE 2.12.3
    const claves = ["espiritu", "hongo", "lobo", "sombra", "guardian"]
      .concat(NV && Array.isArray(NV.CLAVES) ? NV.CLAVES : [])
      .concat(N2 && Array.isArray(N2.CLAVES) ? N2.CLAVES : []);
    for (const k of claves)
      if (cat[k]) out.push({ v: k, t: (cat[k].nombre || k) +
        ((NV && NV.NUEVOS && NV.NUEVOS[k]) || (N2 && N2.NUEVOS && N2.NUEVOS[k])
          ? " (nuevo)" : "") });
    return out;
  }

  // Tipo efectivo de un objeto enemigo: el subtipo elegido en el
  // inspector si es válido; si no, el que indica su símbolo.
  function subtipoDe(obj) {
    if (!obj) return null;
    const elegido = obj.propiedades ? obj.propiedades.subtipo : null;
    const cat = catalogoEnemigos();
    if (typeof elegido === "string" && elegido && cat && cat[elegido]) return elegido;
    return simboloDeEnemigo(obj.simbolo);
  }

  // ---- FASE 2.6: jefes (misma idea que los enemigos, sin símbolo nuevo) ----

  // Catálogo de jefes para el desplegable «Tipo de jefe». El primero
  // es el valor por defecto: el que mande el símbolo J (el Guardián),
  // así los mapas antiguos no cambian. Si la arquitectura universal
  // aún no está cargada (pruebas en Node), solo queda esa entrada.
  function opcionesSubtipoJefe() {
    const out = [{ v: "", t: "Según símbolo (Guardián, por defecto)" }];
    const JEFE = root.BOSQUE_JEFE;
    if (!JEFE || !JEFE.JEFES) return out;
    const claves = typeof JEFE.claves === "function" ? JEFE.claves() : Object.keys(JEFE.JEFES);
    for (const k of claves) {
      if (k === "guardian") continue;                // ya está como defecto
      const d = JEFE.JEFES[k];
      if (d) out.push({ v: k, t: (d.nombre || k) + (d.nuevo ? " (nuevo)" : "") });
    }
    return out;
  }

  // Tipo efectivo de un objeto jefe: el subtipo elegido en el
  // inspector si está registrado; si no, el Guardián (símbolo J).
  function subtipoJefeDe(obj) {
    if (!obj) return "guardian";
    const elegido = obj.propiedades ? obj.propiedades.subtipo : null;
    const JEFE = root.BOSQUE_JEFE;
    if (typeof elegido === "string" && elegido && JEFE && JEFE.JEFES &&
        JEFE.JEFES[elegido]) return elegido;
    return "guardian";
  }

  // Ficha del jefe efectivo (para stats, nombre e info del inspector)
  function jefeDe(obj) {
    const JEFE = root.BOSQUE_JEFE;
    const id = subtipoJefeDe(obj);
    return (JEFE && JEFE.JEFES && JEFE.JEFES[id]) || null;
  }

  // Comportamiento (para la línea de info del inspector)
  function comportamientoDe(obj) {
    const sub = subtipoDe(obj);
    if (!sub) return "";
    const NV = root.BOSQUE_ENEMIGOS_NUEVOS;
    const N2 = root.BOSQUE_ENEMIGOS_212;                 // FASE 2.12.3
    if (N2 && typeof N2.comportamiento === "function" && N2.comportamiento(sub))
      return N2.comportamiento(sub);
    if (NV && typeof NV.comportamiento === "function") return NV.comportamiento(sub) || "";
    return (obj && obj.subtipoNombre) || "";
  }

  const TIPOS_OBJETO = {
    enemigo: {
      nombre: "Enemigo", simbolos: ["1", "2", "3", "4", "5"],
      props: [
        { k: "subtipo", n: "Tipo de enemigo", tipo: "lista", opciones: opcionesSubtipo },
        { k: "vida", n: "Vida", tipo: "num", min: 1, max: 99, paso: 1 },
        { k: "danio", n: "Daño por roce", tipo: "num", min: 0, max: 20, paso: 1 },
        { k: "vel", n: "Velocidad", tipo: "num", min: 0, max: 8, paso: 0.1 },
        { k: "alcance", n: "Alcance (px)", tipo: "num", min: 0, max: 600, paso: 10 }
      ],
      // El comportamiento (vagar, salto, persecución…) lo trae el
      // catálogo del enemigo elegido (FASE 2.5).
      info: (o) => { const c = comportamientoDe(o); return c ? "Comportamiento base: " + c : ""; }
    },
    coleccionable: {
      nombre: "Coleccionable", simbolos: ["m", "v", "c", "h", "s"],
      props: [{ k: "puntos", n: "Puntos", tipo: "num", min: 0, paso: 25 }]
    },
    // FASE 2.12.2: propiedades reales de dos bloques (con su
    // límite y su valor por defecto). Los mapas antiguos, sin
    // estas claves, siguen idénticos bit a bit.
    roca:      { nombre: "Roca empujable", simbolos: ["R"],
                 props: [{ k: "patrulla", n: "Patrulla (px, 0 = quieta)", tipo: "num",
                           min: 0, max: 400, paso: 4, def: 0 }] },
    planta:    { nombre: "Planta mágica", simbolos: ["f"], props: [] },
    placa:     { nombre: "Placa", simbolos: ["X", "x"], props: [] },
    compuerta: { nombre: "Compuerta", simbolos: ["G", "g"],
                 props: [{ k: "rompible", n: "Se rompe a golpes (0/1)", tipo: "num",
                           min: 0, max: 1, paso: 1, def: 0 }] },
    puerta:    { nombre: "Puerta", simbolos: ["D", "d"], props: [] },
    inicio:    { nombre: "Punto de inicio", simbolos: ["@", "&"], props: [] },
    meta:      { nombre: "Meta", simbolos: ["Z"], props: [] },
    jefe:      {
      nombre: "Jefe final", simbolos: ["J"],
      props: [
        { k: "subtipo", n: "Tipo de jefe", tipo: "lista", opciones: opcionesSubtipoJefe },
        { k: "vida", n: "Vida", tipo: "num", min: 1, paso: 1 }
      ],
      // FASE 2.6: el comportamiento y los ataques los trae el jefe
      // elegido (arquitectura universal); aquí solo se cuenta.
      info: (o) => { const d = jefeDe(o); return d && d.info ? d.info : ""; }
    },

    /* ========================================================
       FASE 2.13 — BLOQUES NUEVOS (8, con identidad propia)
       --------------------------------------------------------
       Son OBJETOS INDEPENDIENTES con ID, capa y propiedades
       propias; NO amplían la paleta de 35 símbolos (esa sigue
       siendo exactamente la misma). Cada uno tiene su símbolo,
       su colisión y su comportamiento REAL en bosque-motor.js.
       Las propiedades llevan min/max/def: el inspector pinta
       el campo con su tope y el motor SIEMPRE recorta.
       ======================================================== */
    uni:      { nombre: "Plataforma unidireccional", simbolos: ["_"],
                props: [{ k: "muros", n: "Bloquea también los laterales (0/1)",
                          tipo: "num", min: 0, max: 1, paso: 1, def: 1 }],
                info: (o) => "Se salta desde abajo y te sostiene al caer" +
                  (valorProp(o, "muros") ? " (con laterales sólidos)" : " (sin laterales)") + "." },
    impul:    { nombre: "Bloque impulsor", simbolos: [">"],
                props: [{ k: "dir", n: "Dirección (0 arriba, 1 derecha, 2 abajo, 3 izq.)",
                          tipo: "num", min: 0, max: 3, paso: 1, def: 0 },
                        { k: "fuerza", n: "Fuerza del empujón (4-20)",
                          tipo: "num", min: 4, max: 20, paso: 1, def: 12 }],
                info: () => "Al tocarlo te lanza en la dirección elegida." },
    efimera:  { nombre: "Plataforma efímera", simbolos: ["%"],
                props: [{ k: "carga", n: "Frames antes de hundirse (0-60)",
                          tipo: "num", min: 0, max: 60, paso: 1, def: 10 },
                        { k: "dur", n: "Frames desaparecida (10-300)",
                          tipo: "num", min: 10, max: 300, paso: 5, def: 90 }],
                info: (o) => "Se hunde " + valorProp(o, "carga") + " frames después de pisarla " +
                  "y vuelve " + valorProp(o, "dur") + " frames después." },
    cinta:    { nombre: "Cinta transportadora", simbolos: ["~"],
                props: [{ k: "vel", n: "Velocidad (0-6 px por paso)",
                          tipo: "num", min: 0, max: 6, paso: 0.5, def: 2 },
                        { k: "dir", n: "Dirección (-1 izquierda, 1 derecha)",
                          tipo: "num", min: -1, max: 1, paso: 1, def: 1 }],
                info: () => "Te desplaza mientras permaneces encima." },
    senal:    { nombre: "Bloque por interruptor", simbolos: ["S"],
                props: [{ k: "circ", n: "Circuito que escucha (1 o 2)",
                          tipo: "num", min: 1, max: 2, paso: 1, def: 1 },
                        { k: "modo", n: "Modo (0: abre con la señal, 1: cierra)",
                          tipo: "num", min: 0, max: 1, paso: 1, def: 0 }],
                info: (o) => "Escucha el circuito " + valorProp(o, "circ") +
                  (valorProp(o, "modo") ? ": solo es sólido CON la señal."
                                        : ": se abre al recibir la señal.") },
    hielo:    { nombre: "Bloque de hielo", simbolos: ["H"],
                props: [{ k: "rozamiento", n: "Conserva el impulso % (50-99)",
                          tipo: "num", min: 50, max: 99, paso: 1, def: 88 },
                        { k: "acel", n: "Aceleración al pisarlo % (10-100)",
                          tipo: "num", min: 10, max: 100, paso: 5, def: 45 }],
                info: () => "Sobre él te resbalas: el impulso se conserva y se acelera poco." },
    rebote:   { nombre: "Bloque de rebote", simbolos: ["^"],
                props: [{ k: "fuerza", n: "Fuerza del rebote (6-20)",
                          tipo: "num", min: 6, max: 20, paso: 1, def: 13 },
                        { k: "recarga", n: "Frames de espera (0-120)",
                          tipo: "num", min: 0, max: 120, paso: 5, def: 0 }],
                info: (o) => "Al aterrizar te impulsa hacia arriba con fuerza " +
                  valorProp(o, "fuerza") + "." },
    peligro:  { nombre: "Bloque de peligro", simbolos: ["!"],
                props: [{ k: "danio", n: "Corazones que quita (1-3)",
                          tipo: "num", min: 1, max: 3, paso: 1, def: 1 },
                        { k: "retroceso", n: "Empujón tras el golpe (0-8)",
                          tipo: "num", min: 0, max: 8, paso: 1, def: 4 }],
                info: (o) => "Al tocarlo quita " + valorProp(o, "danio") + " corazón(es)." }
  };

  // FASE 2.13: propiedades de los 8 bloques nuevos, en una tabla
  // plana (el motor las lee en tiempo de ejecución para aplicar
  // valores por defecto y recortar a sus límites).
  const BLOQUE_PROPS = Object.create(null);
  ["uni", "impul", "efimera", "cinta", "senal", "hielo", "rebote", "peligro"]
    .forEach((k) => { if (TIPOS_OBJETO[k]) BLOQUE_PROPS[k] = TIPOS_OBJETO[k].props; });

  // símbolo → clave de tipo
  const TIPO_POR_SIMBOLO = Object.create(null);
  Object.keys(TIPOS_OBJETO).forEach((clave) =>
    TIPOS_OBJETO[clave].simbolos.forEach((ch) => { TIPO_POR_SIMBOLO[ch] = clave; }));

  function tipoDe(ch) { return TIPO_POR_SIMBOLO[ch] || null; }

  /* ============================================================
     3. ADAPTADOR: mapa de texto ↔ modelo con objetos
     ------------------------------------------------------------
     FASE 2.9 — SUPERPOSICIÓN: una celda puede tener VARIOS objetos.
     El carácter de la celda sigue mandando: el objeto cuyo símbolo
     es ese carácter es la BASE (la que manda en la lógica del
     juego) y los demás son EXTRAS, con ID propia y con su `orden`
     visual (negativo = por debajo de la base, ≥ 0 = por encima).
     Pintar, reordenar, guardar o cargar nunca borran a nadie ni
     cambian la colisión ni la recogida: el orden es SOLO dibujo.
     ============================================================ */

  // Nueva ID estable: tipo-001, tipo-002… (sin colisiones en el documento)
  function crearId(tipo, contador) {
    contador[tipo] = (contador[tipo] || 0) + 1;
    return tipo + "-" + String(contador[tipo]).padStart(3, "0");
  }

  // Siguiente ID libre de un tipo (para crear un objeto a mano,
  // p. ej. al apilar un símbolo con el pincel). Devuelve ya el ID.
  function siguienteId(lista, tipo) {
    let max = 0;
    (lista || []).forEach((o) => {
      const m = /^([a-z]+)-(\d+)$/.exec((o && o.id) || "");
      if (m && m[1] === tipo) max = Math.max(max, Number(m[2]));
    });
    return crearId(tipo, { [tipo]: max });
  }

  // ¿Este objeto es la base de su celda (su símbolo es el del mapa)?
  function esBase(terreno, o) {
    const f = terreno && terreno[o.fila];
    return !!f && (f[o.col] || ".") === o.simbolo;
  }

  // Objetos agrupados por celda (conservando el orden de la lista)
  function agrupar(lista) {
    const m = new Map();
    (lista || []).forEach((o) => {
      if (!o || typeof o.col !== "number" || typeof o.fila !== "number") return;
      const k = o.col + "," + o.fila;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(o);
    });
    return m;
  }

  // La pila de dibujo de una celda: de ABAJO (primero) a ARRIBA
  // (último). Manda el `orden` y, a igualdad, el orden de la lista
  // (lo que se creó después queda encima). Nunca muta la lista.
  function pilaEn(nivel, col, fila) {
    const lista = ((nivel && nivel.objetos) || [])
      .filter((o) => o.col === col && o.fila === fila);
    const pos = new Map(lista.map((o, i) => [o, i]));
    lista.sort((a, b) => ((a.orden || 0) - (b.orden || 0)) || (pos.get(a) - pos.get(b)));
    return lista;
  }

  // La base de una celda (la que coincide con el carácter) o null.
  function baseEn(nivel, col, fila) {
    const ter = (nivel && nivel.terreno) || [];
    const f = ter[fila];
    if (!f) return null;
    const ch = f[col] || ".";
    if (ch === ".") return null;
    const todos = ((nivel && nivel.objetos) || [])
      .filter((o) => o.col === col && o.fila === fila);
    return todos.find((o) => o.simbolo === ch) || null;   // el primero de la lista
  }

  // Reordena un objeto dentro de su celda (botones del inspector):
  //   fondo → primero de la pila (el más hondo)
  //   frente→ último de la pila (el más visible)
  //   subir → un sitio hacia ARRIBA (se dibuja después: encima)
  //   bajar → un sitio hacia ABAJO (se dibuja antes: debajo)
  // Solo toca el campo `orden`: ni la física ni los objetos cambian.
  function reordenar(nivel, obj, accion) {
    if (!obj || !nivel) return false;
    const pila = pilaEn(nivel, obj.col, obj.fila);
    const i = pila.indexOf(obj);
    if (i < 0 || pila.length < 2) return false;
    let j = i;
    if (accion === "fondo") j = 0;
    else if (accion === "frente") j = pila.length - 1;
    else if (accion === "subir") j = Math.min(pila.length - 1, i + 1);
    else if (accion === "bajar") j = Math.max(0, i - 1);
    else return false;
    if (j === i) return false;
    pila.splice(i, 1);
    pila.splice(j, 0, obj);
    escribirOrden(nivel, pila);
    return true;
  }

  // Orden canónico de una pila ya colocada: la base en 0, por
  // debajo negativo y por encima positivo (idempotente).
  function escribirOrden(nivel, pila) {
    const ter = (nivel && nivel.terreno) || [];
    const f = ter[pila[0].fila] || [];
    const ch = f[pila[0].col] || ".";
    const base = ch === "." ? null : pila.find((o) => o.simbolo === ch) || null;
    const ib = base ? pila.indexOf(base) : -1;
    pila.forEach((o, k) => { o.orden = ib >= 0 ? k - ib : k + 1; });
    return pila;
  }

  // Normaliza el `orden` de todas las celdas (idempotente). En una
  // celda con un solo objeto NO se guarda `orden`, así que los
  // mapas antiguos siguen idénticos byte a byte.
  function normalizarOrden(terreno, objetos) {
    agrupar(objetos).forEach((lista, k) => {
      if (lista.length < 2) { if (lista[0].orden !== undefined) delete lista[0].orden; return; }
      const p = k.split(",");
      const col = Number(p[0]), fila = Number(p[1]);
      const apariencia = lista.slice();                 // orden de la lista (antes de ordenar)
      const pos = new Map(apariencia.map((o, i) => [o, i]));
      lista.sort((a, b) => ((a.orden || 0) - (b.orden || 0)) || (pos.get(a) - pos.get(b)));
      const f = terreno[fila] || [];
      const ch = f[col] || ".";
      const base = ch === "." ? null : apariencia.find((o) => o.simbolo === ch) || null;
      const ib = base ? lista.indexOf(base) : -1;
      lista.forEach((o, i) => { o.orden = ib >= 0 ? i - ib : i + 1; });
    });
    return objetos;
  }

  // Recorre el terreno y devuelve la lista de objetos. Conserva ID,
  // propiedades y `orden` de los que siguen en su celda (así mover
  // o deshacer no cambia las identidades) y también de los EXTRAS:
  // los objetos de una celda cuyo carácter no es el suyo se quedan
  // ahí, con su ID independiente (nadie se elimina al colocar otro).
  function derivarObjetos(terreno, previos) {
    const grupos = agrupar(previos);
    const contador = {};
    (previos || []).forEach((o) => {                    // seguir contando desde lo que había
      const m = /^([a-z]+)-(\d+)$/.exec((o && o.id) || "");
      if (m) contador[m[1]] = Math.max(contador[m[1]] || 0, Number(m[2]));
    });
    const objetos = [];
    for (let f = 0; f < terreno.length; f++) {
      const fila = terreno[f];
      for (let c = 0; c < fila.length; c++) {
        const ch = fila[c];
        if (ch === ".") continue;                       // celda vacía: sin objetos
        const lista = grupos.get(c + "," + f) || [];
        // BASE: el objeto cuyo símbolo es el carácter (si no, se crea)
        let base = lista.find((o) => o.simbolo === ch) || null;
        if (base) { base.col = c; base.fila = f; }       // sigue ahí: misma ID y propiedades
        else {
          const tipo = TIPO_POR_SIMBOLO[ch];
          if (tipo) {
            base = { id: crearId(tipo, contador), tipo, simbolo: ch, col: c, fila: f,
                     propiedades: {} };
            // FASE 2.9: lo nuevo se pinta ENCIMA de lo que ya había
            if (lista.length) {
              base.orden = lista.reduce((m, o) => Math.max(m, o.orden || 0), 0) + 1;
            }
          }
        }
        if (base) objetos.push(base);
        for (const o of lista) if (o !== base) objetos.push(o);   // los extras, tal cual
      }
    }
    return normalizarOrden(terreno, objetos);
  }

  // Cualquier mapa antiguo (o exportado) → modelo versionado.
  // FASE 2.9: además de las bases se conservan los EXTRAS guardados
  // (objetos de una celda con carácter distinto del suyo). Si falta
  // alguna base —el mapa no cuadra con lo guardado— se rederiva todo,
  // exactamente como siempre.
  function deTexto(mapa, def) {
    const filasTxt = Array.isArray(mapa) ? mapa.map((s) => String(s)) : String(mapa || "").split("\n");
    const terreno = filasTxt.map((s) => s.split(""));
    let objetos = null;
    if (def && Array.isArray(def.objetos) && def.objetos.length) {
      const grupos = agrupar(def.objetos);
      const bases = [], basesSet = new Set();
      let completo = true;
      for (let f = 0; f < terreno.length && completo; f++) {
        const fila = terreno[f];
        for (let c = 0; c < fila.length; c++) {
          const ch = fila[c];
          if (!TIPO_POR_SIMBOLO[ch]) continue;
          const base = (grupos.get(c + "," + f) || []).find((o) => o.simbolo === ch);
          if (!base) { completo = false; break; }
          bases.push(base); basesSet.add(base);
        }
      }
      if (completo) {
        const extras = def.objetos.filter((o) => o && !basesSet.has(o) &&
          terreno[o.fila] && typeof terreno[o.fila][o.col] === "string" &&
          (terreno[o.fila][o.col] || ".") !== ".");
        objetos = bases.concat(extras).map((o) => copiar(o));
        normalizarOrden(terreno, objetos);
      }
    }
    if (!objetos) objetos = derivarObjetos(terreno, null);
    return {
      formato: FORMATO,
      cols: terreno.reduce((m, f) => Math.max(m, f.length), 0),
      terreno,
      objetos,
      orden: (def && Array.isArray(def.capas) && def.capas.length === IDS_CAPA.length)
        ? def.capas.slice() : IDS_CAPA.slice(),
      // FASE 2.10.2: capa de oscuridad (opcional; null = nivel normal)
      oscuridad: normalizarOscuridad(def && def.oscuridad)
    };
  }

  // De modelo → array de strings (el bloque «mapa: [ … ]» de siempre).
  function aTexto(nivel) {
    return (nivel.terreno || []).map((f) => f.join(""));
  }

  function copiar(o) {
    const r = { id: o.id, tipo: o.tipo, simbolo: o.simbolo, col: o.col, fila: o.fila,
                propiedades: Object.assign({}, o.propiedades || {}) };
    // FASE 2.9: el orden visual viaja con el objeto (formato 2 sin
    // cambios: solo se añade un campo opcional a los superpuestos).
    if (typeof o.orden === "number") r.orden = o.orden;
    return r;
  }
  function clonarObjetos(lista) { return (lista || []).map(copiar); }

  function objetoEn(nivel, col, fila) {
    return (nivel.objetos || []).find((o) => o.col === col && o.fila === fila) || null;
  }
  function objetosEn(nivel, col, fila) {
    return (nivel.objetos || []).filter((o) => o.col === col && o.fila === fila);
  }
  function objetoPorId(nivel, id) {
    return (nivel.objetos || []).find((o) => o.id === id) || null;
  }

  /* ============================================================
     4. PROPIEDADES: valor por defecto (lo que dice el catálogo)
     ============================================================ */
  function catalogoEnemigos() {
    const EN = root.BOSQUE_ENEMIGOS;
    return (EN && EN.TIPOS) || null;
  }
  function simboloDeEnemigo(ch) {
    return { "1": "espiritu", "2": "hongo", "3": "lobo", "4": "sombra", "5": "guardian" }[ch] || null;
  }

  // Valor efectivo de una propiedad: lo guardado o, si no, el del catálogo.
  function valorProp(obj, k) {
    if (obj.propiedades && obj.propiedades[k] !== undefined) return obj.propiedades[k];
    const def = valorDefecto(obj, k);
    return def;
  }
  function valorDefecto(obj, k) {
    if (obj.tipo === "enemigo") {
      if (k === "subtipo") return "";           // desplegable: «según símbolo»
      const cat = catalogoEnemigos();
      const sub = subtipoDe(obj);               // FASE 2.5: subtipo elegido o símbolo
      if (cat && sub && cat[sub] && cat[sub][k] !== undefined) return cat[sub][k];
      if (k === "vida") return 2;
      if (k === "danio") return 1;
      if (k === "vel") return 1;
      if (k === "alcance") return 130;
    }
    if (obj.tipo === "jefe") {
      if (k === "subtipo") return "";               // desplegable: «según símbolo»
      const JEFE = root.BOSQUE_JEFE;
      // FASE 2.6: si hay un jefe elegido, sus stats mandan (vida, medidas…)
      const d = jefeDe(obj);
      if (d && d.stats && d.stats[k] !== undefined) return d.stats[k];
      if (JEFE && JEFE.TIPO && JEFE.TIPO[k] !== undefined) return JEFE.TIPO[k];
      if (k === "vida") return 10;
    }
    if (obj.tipo === "coleccionable" && k === "puntos") {
      const M = root.BOSQUE_MOTOR;
      const nom = { m: "moneda", v: "flor", c: "cristal", h: "corazon", s: "estrella" }[obj.simbolo];
      if (M && M.PTS && nom && M.PTS[nom] !== undefined) return M.PTS[nom];
      return 25;
    }
    // FASE 2.12.2/2.12.3: si la propiedad trae `def` en su ficha
    // (p. ej. «Se rompe a golpes» = 0), ese es su valor por defecto.
    const t = TIPOS_OBJETO[obj.tipo];
    const p = t && Array.isArray(t.props) ? t.props.find((x) => x.k === k) : null;
    if (p && p.def !== undefined) return p.def;
    return undefined;
  }

  // Nombre legible del objeto (para el inspector y las estadísticas)
  function nombreDe(obj) {
    if (!obj) return "";
    const t = TIPOS_OBJETO[obj.tipo];
    if (obj.tipo === "enemigo") {
      const cat = catalogoEnemigos();
      const sub = subtipoDe(obj);
      if (cat && sub && cat[sub]) return cat[sub].nombre || "Enemigo";
      return "Enemigo";
    }
    if (obj.tipo === "coleccionable") {
      return { m: "Moneda", v: "Flor", c: "Cristal", h: "Corazón", s: "Estrella" }[obj.simbolo] || "Punto";
    }
    if (obj.tipo === "jefe") {
      // FASE 2.6: nombre del jefe elegido («Reina de Escarcha», …);
      // sin elegir sigue siendo el nombre del tipo de siempre.
      const d = jefeDe(obj);
      if (d && d.nombre) return d.nombre;
      return t ? t.nombre : obj.tipo;
    }
    if (t) return t.nombre;
    // FASE 2.9: un EXTRA no-modelo (sombra, flor, bloque…) toma como
    // tipo su capa: aquí solo hace falta un nombre legible.
    const cp = CAPAS.find((c) => c.id === obj.tipo);
    return cp ? cp.nombre : (obj.tipo || "");
  }

  /* ============================================================
     5. CONEXIONES (placa → compuerta/puerta del mismo circuito)
     ============================================================ */
  // Circuitos: 1 = X→G/D   2 = x→g/d   (el motor abre por `circ`)
  function circuitoDe(simbolo) {
    if (simbolo === "X" || simbolo === "G" || simbolo === "D" || simbolo === "R") return 1;
    if (simbolo === "x" || simbolo === "g" || simbolo === "d") return 2;
    return 0;
  }
  function conexionesDe(nivel, obj) {
    if (!obj) return null;
    const circ = circuitoDe(obj.simbolo);
    if (!circ) return null;
    const placas = [], compuertas = [], puertas = [];
    (nivel.objetos || []).forEach((o) => {
      const c2 = circuitoDe(o.simbolo);
      if (c2 !== circ) return;
      if (o.simbolo === "X" || o.simbolo === "x") placas.push(o.id);
      else if (o.simbolo === "G" || o.simbolo === "g") compuertas.push(o.id);
      else if (o.simbolo === "D" || o.simbolo === "d") puertas.push(o.id);
    });
    return { circuito: circ, placas, compuertas, puertas };
  }

  /* ============================================================
     6. ESTADÍSTICAS DEL NIVEL
     ============================================================ */
  function estadisticas(nivel) {
    const est = { objs: 0, extras: 0, porTipo: {}, porCapa: {}, coleccionables: 0, enemigos: 0,
                  mecanismos: 0, celdas: 0 };
    const ter = nivel.terreno || [];
    (nivel.objetos || []).forEach((o) => {
      est.objs++;
      if (!esBase(ter, o)) est.extras++;                // FASE 2.9: superpuestos
      est.porTipo[o.tipo] = (est.porTipo[o.tipo] || 0) + 1;
      const capa = capaDe(o.simbolo);
      if (capa) est.porCapa[capa] = (est.porCapa[capa] || 0) + 1;
      if (o.tipo === "coleccionable") est.coleccionables++;
      if (o.tipo === "enemigo") est.enemigos++;
      if (o.tipo === "placa" || o.tipo === "compuerta" || o.tipo === "puerta") est.mecanismos++;
    });
    ter.forEach((fila) => fila.forEach((ch) => { if (ch !== ".") est.celdas++; }));
    est.cols = nivel.cols || 0;
    est.filas = ter.length;
    return est;
  }

  /* ============================================================
     7. PROYECTO (guardar / exportar / importar en JSON)
     ============================================================ */
  /* ============================================================
     FASE 2.10.2 — CAPA DE OSCURIDAD (modelo INDEPENDIENTE)
     ------------------------------------------------------------
     No son celdas del terreno ni caracteres físicos: es una capa
     visual aparte, opcional. Si un nivel no la tiene, `oscuridad`
     es null y el nivel se ve EXACTAMENTE igual que siempre.
       · base      0..1  oscuridad uniforme en todo el nivel
       · opacidad  0..1  cuánto tapa la máscara al compuesta
       · intensidad 0..1 multiplicador de lo pintado
       · extension  px   suavizado de los bordes de las celdas
       · celdas    {"c,f": 0..1}  zonas con intensidad propia
       · fuentes   [{c,f,radio,fuerza}]  luces que REVELAN
     ============================================================ */
  const OSC_MIN = { opacidad: 0, intensidad: 0, extension: 0, base: 0 };
  const OSC_MAX = { opacidad: 1, intensidad: 1, extension: 48, base: 1 };

  function numOs(v, def, min, max) {
    return (typeof v === "number" && isFinite(v)) ? Math.min(max, Math.max(min, v)) : def;
  }

  function copiarOscuridad(osc) {
    if (!osc || typeof osc !== "object") return null;
    const celdas = {};
    if (osc.celdas && typeof osc.celdas === "object")
      for (const k in osc.celdas) if (/^\d+,\d+$/.test(k)) celdas[k] = osc.celdas[k];
    const fuentes = Array.isArray(osc.fuentes) ? osc.fuentes.map((f) => ({
      c: f && f.c, f: f && f.f,
      radio: f && f.radio, fuerza: f && f.fuerza
    })) : [];
    return {
      opacidad: osc.opacidad, intensidad: osc.intensidad,
      extension: osc.extension, base: osc.base,
      celdas: celdas, fuentes: fuentes
    };
  }

  function normalizarOscuridad(osc) {
    if (!osc || typeof osc !== "object") return null;
    const res = {
      opacidad: numOs(osc.opacidad, 0.92, OSC_MIN.opacidad, OSC_MAX.opacidad),
      intensidad: numOs(osc.intensidad, 1, OSC_MIN.intensidad, OSC_MAX.intensidad),
      extension: numOs(osc.extension, 6, OSC_MIN.extension, OSC_MAX.extension),
      base: numOs(osc.base, 0, OSC_MIN.base, OSC_MAX.base),
      celdas: {}, fuentes: []
    };
    if (osc.celdas && typeof osc.celdas === "object") {
      for (const k in osc.celdas) {
        if (!/^\d+,\d+$/.test(k)) continue;
        const v = numOs(osc.celdas[k], 0, 0, 1);
        if (v > 0) res.celdas[k] = v;
      }
    }
    if (Array.isArray(osc.fuentes)) {
      for (const f of osc.fuentes) {
        if (!f || typeof f !== "object") continue;
        if (typeof f.c !== "number" || typeof f.f !== "number") continue;
        res.fuentes.push({ c: f.c, f: f.f,
                           radio: numOs(f.radio, 96, 8, 600),
                           fuerza: numOs(f.fuerza, 1, 0, 1) });
      }
    }
    return res;
  }

  // ¿Hay algo pintado? (para que el motor sepa si debe dibujar la capa)
  function hayOscuridad(osc) {
    return !!osc && (numOs(osc.base, 0, 0, 1) > 0 || Object.keys(osc.celdas || {}).length > 0);
  }

  function serializarProyecto(nivel, datos) {
    const out = {
      formato: FORMATO,
      tipo: "nuestra-historia/proyecto-bosque",
      fecha: new Date().toISOString(),
      nivel: datos && datos.nivel,
      nombre: datos && datos.nombre,
      mapa: aTexto(nivel),
      objetos: clonarObjetos(nivel.objetos),
      capas: (nivel.orden || IDS_CAPA).slice()
    };
    // FASE 2.10.2: la capa de oscuridad viaja con el proyecto (opcional)
    if (nivel.oscuridad) out.oscuridad = copiarOscuridad(nivel.oscuridad);
    return Object.assign(out, (datos && datos.extra) || {});
  }

  // Acepta el JSON del proyecto o directamente un bloque «mapa: [ … ]».
  function leerProyecto(txt) {
    txt = (txt || "").trim();
    if (!txt) return null;
    try {
      const j = JSON.parse(txt);
      if (j && Array.isArray(j.mapa)) {
        return {
          nombre: j.nombre || "Proyecto importado",
          nivel: typeof j.nivel === "number" ? j.nivel : null,
          def: { objetos: Array.isArray(j.objetos) ? j.objetos : null,
                 capas: Array.isArray(j.capas) ? j.capas : null,
                 oscuridad: j.oscuridad || null },        // FASE 2.10.2
          mapa: j.mapa.map(String)
        };
      }
    } catch (e) { /* no era JSON de proyecto: puede ser un mapa */ }
    return null;
  }

  /* ============================================================
     API
     ============================================================ */
  const API = {
    FORMATO, FILAS_MIN,
    CAPAS, IDS_CAPA, CAPA_POR_SIMBOLO, TIPOS_OBJETO,
    BLOQUE_PROPS,                                   // FASE 2.13: 8 bloques nuevos
    capaDe, capaDeSimbolo, esObjeto, tipoDe,
    deTexto, aTexto, derivarObjetos, clonarObjetos,
    objetoEn, objetosEn, objetoPorId, crearId, siguienteId,
    pilaEn, baseEn, reordenar, normalizarOrden,           // FASE 2.9: superposición
    valorProp, valorDefecto, nombreDe,
    opcionesSubtipoJefe, subtipoJefeDe,              // FASE 2.6: jefes
    circuitoDe, conexionesDe,
    normalizarOscuridad, copiarOscuridad, hayOscuridad,   // FASE 2.10.2: oscuridad
    estadisticas,
    serializarProyecto, leerProyecto
  };

  root.BOSQUE_NIVELES = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
