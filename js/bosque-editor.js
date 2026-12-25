/* ============================================================
   EDITOR DE NIVELES 2.0 — opción A
   ------------------------------------------------------------
   Se abre en la propia página con:  index.html?editor=1
   (sin ese parámetro este archivo no toca absolutamente nada).

   Para qué sirve: pintar los mapas de "Nuestro Bosque" a mano,
   como en Mario Maker: eliges nivel, pones símbolos con el ratón
   y lo pruebas al instante. Usa exactamente los mismos símbolos
   que lee el motor (js/bosque-motor.js), así que lo que ves aquí
   es lo que hay en config.js.

   QUÉ TRAE LA VERSIÓN 2.0 (Etapa 10, FASE 1):
     · Barra superior: nombre de proyecto, nivel, guardar,
       deshacer, rehacer, probar, exportar/importar y ajustes.
     · Paleta con buscador + 6 herramientas con iconos SVG:
       pincel, goma, selección, relleno, línea y rectángulo.
     · Selección de objetos con ID: mover, duplicar, copiar,
       pegar y borrar (varios a la vez con la marquesina).
     · Inspector con las propiedades REALES de cada objeto
       (vida, daño, velocidad, puntos…) que el motor aplica.
     · 9 capas independientes: ocultar, bloquear y reordenar.
     · Zoom (rueda con Ctrl, botones, «Ajustar») + minimapa.
     · Deshacer/rehacer avanzado: todo es un comando (pintar,
       mover, propiedades, filas, importar…), no solo celdas.
     · Guardado automático por nivel (borradores) + proyectos
       con nombre en localStorage y exportación a JSON.
     · Diseño adaptable: en pantallas estrechas los paneles
       laterales pasan a ser cajones con su botón.

   Módulos de apoyo (todos con el mismo guardia ?editor=1):
     js/bosque-niveles.js        → modelo, capas, objetos con ID
     js/bosque-editor-herr.js    → herramientas + historial
     js/bosque-editor-guardado.js→ borradores y proyectos
     css/bosque-editor.css       → estilos (antes inline)

   Lo de siempre sigue intacto: mismos IDs, misma API
   (ED_NIVELES), mismos símbolos, mismo dibujo que el juego.
   ============================================================ */
(function () {
  "use strict";

  // Sin ?editor=1 este archivo se retira sin crear nada.
  // El parámetro se acepta en la consulta O dentro del ancla
  // (#seccion?editor=1), así que funciona aunque se añada al final
  // de una dirección con #. También lo lleva el botón ✎ de la página.
  if (!/(?:\?|&|#)editor=1(?:&|#|$)/.test(location.search + "&" + location.hash)) return;

  const CFG = window.CONFIG;
  if (!CFG || !CFG.bosque || !document.body) return;

  const T = (window.BOSQUE_MOTOR && window.BOSQUE_MOTOR.T) || 32;   // celdas del mismo tamaño que en el juego
  const JUEGO = window.BOSQUE_JUEGO;      // el dibujo real (bosque-juego.js se carga antes)
  const FILAS = 13;                  // filas MÍNIMAS de todo mapa (§5 del pliego)
  const NIV = window.BOSQUE_NIVELES;  // modelo versionado (Etapa 10)
  const HERR = window.ED_HERR;        // herramientas + historial de comandos
  const GUARD = window.ED_GUARDADO;   // borradores y proyectos

  // ------------------------------------------------------------
  // La paleta: los mismos símbolos que interpreta el motor.
  // Cada uno lleva su miniatura dibujada con el juego (pintarIcono).
  // ------------------------------------------------------------
  const PALETA = [
    { s: ".", n: "Vacío / goma" },
    { cab: "Terreno" },
    { s: "#", n: "Suelo" }, { s: "B", n: "Bloque" }, { s: "P", n: "Piedra" },
    { s: "y", n: "Césped (sólido)" }, { s: "=", n: "Plataforma activable" },
    { s: "*", n: "Decoración" },
    { s: "t", n: "Rampa que sube ↗" }, { s: "T", n: "Rampa que baja ↘" },
    { s: "u", n: "Semisólida (se salta)" },
    { s: "a", n: "Agua (se nada)" },
    { cab: "Oscuridad (por celda)" },
    { s: "o", n: "Celda oscura" }, { s: "O", n: "Suelo oscuro" },
    { cab: "Inicio y meta" },
    { s: "@", n: "Inicio de Él" }, { s: "&", n: "Inicio de Ella" },
    { s: "Z", n: "Meta" }, { s: "J", n: "Jefe final" },
    { cab: "Puzles · circuito 1" },
    { s: "X", n: "Placa (abre G y D)" }, { s: "G", n: "Compuerta" },
    { s: "D", n: "Puerta mágica" }, { s: "R", n: "Roca (la empuja Él)" },
    { cab: "Puzles · circuito 2" },
    { s: "x", n: "Placa (abre g y d)" }, { s: "g", n: "Compuerta" },
    { s: "d", n: "Puerta" },
    { cab: "Planta" },
    { s: "f", n: "Planta mágica" },
    { cab: "Enemigos" },
    { s: "1", n: "Espíritu" }, { s: "2", n: "Hongo" }, { s: "3", n: "Lobo" },
    { s: "4", n: "Sombra" }, { s: "5", n: "Guardián" },
    { cab: "Puntos" },
    { s: "m", n: "Moneda +25" }, { s: "v", n: "Flor +50" },
    { s: "c", n: "Cristal +100" }, { s: "h", n: "Corazón +250" },
    { s: "s", n: "Estrella +500" }
  ];

  // ============================================================
  // FASE 2.18 (§3) — PALETA DE "NUESTRO MUNDO"
  // ------------------------------------------------------------
  // Los 19 símbolos que interpreta js/motor.js (mismo lenguaje que
  // la cabecera de js/niveles.js). Al elegir el modo Mundo se usa
  // ESTA lista; la del Bosque queda intacta y se recupera al volver.
  // ============================================================
  const PALETA_MUNDO = [
    { s: ".", n: "Vacío / goma" },
    { cab: "Terreno" },
    { s: "#", n: "Suelo" }, { s: "B", n: "Ladrillo" }, { s: "P", n: "Piedra" },
    { s: "^", n: "Pinchos (duelen)" },
    { cab: "Cajas" },
    { s: "?", n: "Caja con moneda" }, { s: "H", n: "Caja con corazón" },
    { s: "S", n: "Caja con estrella" },
    { cab: "Puntos" },
    { s: "o", n: "Moneda" }, { s: "r", n: "Rosa lila (500)" },
    { s: "G", n: "Moneda grande" }, { s: "*", n: "Decoración" },
    { cab: "Enemigos" },
    { s: "g", n: "Gelatina (se aplasta)" }, { s: "e", n: "Erizo (hay que dispararle)" },
    { s: "m", n: "Murciélago (vuela)" },
    { cab: "Recorrido" },
    { s: "F", n: "Bandera (punto de control)" }, { s: "@", n: "Salida del jugador" },
    { s: "C", n: "Castillo (llegada)" }, { s: "$", n: "Princesa" }
  ];
  // Los símbolos VÁLIDOS en Mundo (para no pegar bloques del Bosque)
  const SIMS_MUNDO = new Set(PALETA_MUNDO.filter((p) => p.s).map((p) => p.s));

  // Las 6 herramientas de edición (iconos SVG, sin emojis)
  const HERRAMIENTAS = [
    { id: "pincel", n: "Pincel", t: "B", svg: '<path d="M3.2 13.2c2.1 0 3.3-1.2 3.3-3.1 0-1.1-1-2.1-2.1-2.1S2.3 8.9 2.3 10c0 1.9.3 3.2.9 3.2z" fill="currentColor"/><path d="M6.4 8.6l6-6 2 2-6 6z" fill="currentColor"/>' },
    { id: "goma", n: "Goma", t: "E", svg: '<path d="M6.2 12.6l-3-3a1.4 1.4 0 010-2l5-5a1.4 1.4 0 012 0l3.4 3.4a1.4 1.4 0 010 2l-4.4 4.6z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 13.4h10" stroke="currentColor" stroke-width="1.6"/>' },
    { id: "seleccion", n: "Selección", t: "V", svg: '<rect x="2.5" y="3.5" width="11" height="9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2"/>' },
    { id: "relleno", n: "Relleno", t: "G", svg: '<path d="M7.2 2.6l5 5-4.6 4.6a1.4 1.4 0 01-2 0L2.6 9.2a1.4 1.4 0 010-2z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M13.4 10.6c.9 1.3 1.3 2.1 1.3 2.6a1.3 1.3 0 11-2.6 0c0-.5.4-1.3 1.3-2.6z" fill="currentColor"/>' },
    { id: "linea", n: "Línea", t: "L", svg: '<path d="M3 13L13 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="3.4" cy="12.6" r="1.6" fill="currentColor"/><circle cx="12.6" cy="3.4" r="1.6" fill="currentColor"/>' },
    { id: "rect", n: "Rectángulo", t: "U", svg: '<rect x="2.5" y="4.5" width="11" height="7" fill="none" stroke="currentColor" stroke-width="1.6"/>' },
    // FASE 2.10.2: pintar/borrar la CAPA DE OSCURIDAD y colocar luces
    // FASE 2.10.2: las herramientas de la capa de oscuridad viven en su
    // PROPIO grupo («ed-herr-osc», dentro del panel «Oscuridad»): la
    // barra principal sigue teniendo exactamente sus 6 herramientas.
    { id: "oscuridad", n: "Oscuridad", t: "O", osc: true, svg: '<path d="M13.6 9.9A5.7 5.7 0 016.1 2.4a5.7 5.7 0 107.5 7.5z" fill="currentColor"/>' },
    { id: "rellenoOsc", n: "Rellenar", t: "F", osc: true, svg: '<path d="M7.2 2.6l5 5-4.6 4.6a1.4 1.4 0 01-2 0L2.6 9.2a1.4 1.4 0 010-2z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M13.4 10.6c.9 1.3 1.3 2.1 1.3 2.6a1.3 1.3 0 11-2.6 0c0-.5.4-1.3 1.3-2.6z" fill="currentColor"/>' },
    { id: "luz", n: "Luz", t: "N", osc: true, svg: '<circle cx="8" cy="8" r="2.9" fill="currentColor"/><path d="M8 1.4v1.9M8 12.7v1.9M1.4 8h1.9M12.7 8h1.9M3.4 3.4l1.3 1.3M11.3 11.3l1.3 1.3M12.6 3.4l-1.3 1.3M4.7 11.3l-1.3 1.3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>' }
  ];

  // Colores del minimapa por símbolo (para verlo de un vistazo)
  const COLOR_MIN = {
    "#": "#6b4a2f", "B": "#8a5a34", "P": "#7d7f8c", "y": "#3f7d3a", "=": "#c9a227",
    "*": "#59b45c", "t": "#6b4a2f", "T": "#6b4a2f", "u": "#a0a4b8", "a": "#2f6fb0",
    "o": "#0a0d1c", "O": "#1b2033", "@": "#7fd0ff", "&": "#ff9ecb", "Z": "#ffd23f",
    "J": "#ff5a6a", "X": "#d8b64a", "G": "#9aa4c7", "D": "#b48cff", "R": "#8b8fa8",
    "x": "#d8b64a", "g": "#9aa4c7", "d": "#b48cff", "f": "#6ee7a0",
    "1": "#9fd0ff", "2": "#ff9f6b", "3": "#d0d4e6", "4": "#8f9bd8", "5": "#ffcf6b",
    "m": "#ffd23f", "v": "#ff8fa3", "c": "#7fe3ff", "h": "#ff8fa3", "s": "#fff1a8",
    // FASE 2.13: los 8 bloques nuevos (para que el minimapa los distinga)
    "_": "#cfa062", ">": "#ff9a3c", "%": "#c7ab74", "~": "#8d97ad",
    "S": "#3ce0d2", "H": "#8fd0f7", "^": "#a8b4cc", "!": "#ff4d5e",
    // FASE 2.18 (§3): colores de los SÍMBOLOS de "Nuestro Mundo"
    // (solo se AÑADEN colores: los del Bosque no cambian y los símbolos
    //  que ya estaban aquí se quedan con su color de siempre)
    "?": "#f0c14b", "r": "#f78fd0", "e": "#b9c0d4", "F": "#a78bfa",
    "C": "#d9c7a3", "$": "#ffb3c7"
  };

  // ------------------------------------------------------------
  // Estado del editor
  // ------------------------------------------------------------
  let niv = 1;                       // 0 = escena de prueba, 1..6 niveles
  // ============================================================
  // FASE 2.18 (§3) — MODO MUNDO: editar niveles de "Nuestro Mundo"
  // ------------------------------------------------------------
  // El editor sigue siendo UNO SOLO. `modo` decide sobre qué juego
  // trabaja: "bosque" (por defecto, tal siempre) o "mundo". Los
  // niveles OFICIALES de Mundo (window.NIVELES) solo se LEE: si se
  // editan, al guardar se crea una copia propia. Esos 3 oficiales
  // nunca se mutan y `window.NIVELES` sigue teniendo exactamente 3.
  let modo = "bosque";
  let selBosque = "#";               // símbolo elegido en el Bosque (se restaura al volver)
  const CLAVE_MUNDO = "entre-nosotros-mundo-niveles-v1";   // niveles propios de Mundo
  let mundoPropios = leerMundoPropios();     // [{ n, nombre, tema, mapa }]
  function esMundo() { return modo === "mundo"; }
  function oficialesMundo() { return Array.isArray(window.NIVELES) ? window.NIVELES : []; }
  function leerMundoPropios() {
    try {
      const t = window.localStorage.getItem(CLAVE_MUNDO);
      const v = t ? JSON.parse(t) : [];
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function guardarMundoPropios(lista) {
    try { window.localStorage.setItem(CLAVE_MUNDO, JSON.stringify(lista || [])); return true; }
    catch (e) { return false; }
  }
  // El tema con el que se dibuja/juega un nivel de Mundo (por defecto "dia")
  function temaMundo() {
    const t = def() && def().tema;
    return (t && window.PIXEL && PIXEL.TEMAS && PIXEL.TEMAS[t]) ? t : "dia";
  }
  // El dibujante del juego activo: el de Mundo o el del Bosque
  function dibujador() { return esMundo() ? window.JUEGO : JUEGO; }
  // Los objetos de un mapa de Mundo: UN objeto por celda ocupada
  // (el motor de Mundo interpreta UN carácter por celda: no hay apilado).
  function derivarMundo(terreno, previos) {
    const grupos = new Map();
    (previos || []).forEach((o) => {
      if (!o) return;
      const k = o.col + "," + o.fila;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(o);
    });
    const contador = {};
    (previos || []).forEach((o) => {
      const m = /^([a-z]+)-(\d+)$/.exec((o && o.id) || "");
      if (m) contador[m[1]] = Math.max(contador[m[1]] || 0, Number(m[2]));
    });
    const out = [];
    for (let f = 0; f < terreno.length; f++) {
      const fila = terreno[f];
      for (let c = 0; c < fila.length; c++) {
        const ch = fila[c];
        if (ch === ".") continue;
        const lista = grupos.get(c + "," + f) || [];
        let base = lista.find((o) => o.simbolo === ch) || null;
        if (base) { base.col = c; base.fila = f; delete base.orden; }   // misma ID y propiedades
        else {
          const n = (contador.mundo || 0) + 1; contador.mundo = n;
          base = { id: "mundo-" + String(n).padStart(3, "0"), tipo: "mundo",
                   simbolo: ch, col: c, fila: f, propiedades: {} };
        }
        out.push(base);
      }
    }
    return out;
  }
  let filas = [];                    // terreno en edición: arrays de letras (fuente de verdad)
  let objetos = [];                  // objetos con ID único, tipo, celda y propiedades
  let ordenCapas = NIV.IDS_CAPA.slice();  // orden de dibujo (9 capas)
  const ocultas = new Set();         // capas apagadas (vista)
  const bloqueadas = new Set();      // capas bloqueadas (no se editan)
  let original = [];                 // cómo estaba al cargar (para ↺ Revertir)
  let originalObjetos = null;        // FASE 2.11.1: objetos/capas guardados
  let originalCapas = null;          // (para revertir SIN perderlos)
  let cols = 0;
  let sel = "#";                     // símbolo del pincel
  let herramienta = "pincel";        // pincel | goma | seleccion | relleno | linea | rect
  // ---- FASE 2.10.2: CAPA DE OSCURIDAD (independiente del terreno) ----
  // No son celdas del mapa ni caracteres físicos: es una capa visual
  // aparte. `null` = nivel normal (no se dibuja NADA, se ve igual).
  let oscuridad = null;              // { base, opacidad, intensidad, extension, celdas, fuentes }
  let oscuridadOriginal = null;      // cómo estaba al cargar (para ↺ Revertir)
  let oscValor = 0.8;                // intensidad que pinta la herramienta
  let oscRadio = 128;                // radio (px) de la próxima fuente de luz
  let oscFuerza = 1;                 // fuerza 0..1 de la próxima fuente
  let oscVer = true;                 // FASE 2.12.1: ¿se MUESTRA en el lienzo? (vista)
  let seleccion = [];                // objetos seleccionados (referencias)
  let portapapeles = [];             // objetos copiados (con sus propiedades)
  let pintando = false;              // arrastre de pintado en marcha
  let hist = null;                   // historial de comandos (deshacer + rehacer)
  let zoom = 1;                      // escala del lienzo (1 = 100 %)
  let cuadricula = true;             // mostrar la rejilla
  let autoGuardar = true;            // borradores automáticos
  let nombreProyecto = "Mi nivel";
  let exportado = false;             // ¿se ha guardado/exportado el proyecto?
  let avisoCapa = false;             // para no repetir el aviso de capa bloqueada
  let ultimosObjs = -1, ultimosSel = -1;   // qué mostró el inspector (para no reescribirlo sin cambios)

  // arrastres de las herramientas
  let marquesina = null;             // {c1,f1,c2,f2} mientras se selecciona
  let selModo = null;                // "pendiente" | "marquesina" | "mover"
  let selOrigen = null;              // celda donde empezó el arrastre de mover
  let moverHasta = null;             // celda bajo el ratón al mover
  let clicLimpio = false;            // la marquesina no se ha movido todavía
  let marquesinaModo = null;         // FASE 2.17: "new" | "add" | "quit" (marquesina)
  let selAccion = null;              // FASE 2.19 (§4): qué haría un clic suelto
  let geom = null;                   // {c1,f1,c2,f2} de línea/rectángulo en curso

  let panel, paleta, lienzo, selNiv, estadoEl, salida, btnVolver;
  let selJuego = null;                 // FASE 2.18 (§3): select «Juego» de la barra
  let base = null;                   // lienzo aparte: dibujo del juego + rejilla
  let baseSucia = true;              // hay que regenerar la base (el mapa cambió)
  let hover = null;                  // celda bajo el ratón (recuadro para apuntar)
  let pintaPend = false;             // pintado pedido para el próximo fotograma
  let borradorT = 0;                 // temporizador del guardado automático

  // Definición del nivel en config.js (0 → escena de prueba).
  // FASE 2.11.1: también busca entre los niveles CREADOS por el
  // usuario (CFG.bosque.nivelesUsuario, n ≥ 7). Los 6 oficiales
  // siguen siendo los primeros y nunca se sustituyen.
  // FASE 2.18 (§3): en MODO MUNDO leen de OTRO sitio (los 3
  // oficiales de window.NIVELES + los propios en localStorage).
  function leerPropios() {
    if (esMundo()) return mundoPropios;
    const b = CFG.bosque || {};
    return Array.isArray(b.nivelesUsuario) ? b.nivelesUsuario : [];
  }
  function listaPropia() {
    if (esMundo()) {
      if (!Array.isArray(mundoPropios)) mundoPropios = [];
      return mundoPropios;
    }
    const b = CFG.bosque;
    if (!Array.isArray(b.nivelesUsuario)) b.nivelesUsuario = [];
    return b.nivelesUsuario;
  }
  function buscarDef(n) {
    n = Number(n);
    if (!isFinite(n)) return null;
    if (esMundo()) {
      const of = oficialesMundo();
      if (n >= 0 && n < of.length) return of[n] || null;     // oficial: SOLO se lee
      return mundoPropios.find((x) => Number(x.n) === n) || null;
    }
    if (n === 0) return CFG.bosque.escenaPrueba || null;
    const of2 = (CFG.bosque.niveles || []).find((x) => x.n === n);
    if (of2) return of2;
    return leerPropios().find((x) => x.n === n) || null;
  }
  // Los originales (escena + los 6 oficiales) están PROTEGIDOS:
  // la gestión de niveles no los crea, renombra, duplica ni borra.
  // FASE 2.18 (§3): en Mundo, los oficiales son los 3 de window.NIVELES.
  function esOriginal(n) {
    if (esMundo()) { const k = oficialesMundo().length; return Number(n) >= 0 && Number(n) < k; }
    return Number(n) >= 0 && Number(n) <= 6;
  }

  function def() {
    if (esMundo()) {
      const d = buscarDef(niv);
      if (d) return d;
      return oficialesMundo()[0] || {};
    }
    if (niv > 0) {
      const d = buscarDef(niv);
      if (d) return d;
    }
    return CFG.bosque.escenaPrueba || {};
  }

  function serializar() { return filas.map((f) => f.join("")); }
  function sucio() {
    if (serializar().join("\n") !== (def().mapa || []).join("\n")) return true;
    // FASE 2.10.2: pintar oscuridad también es un cambio del documento
    if (!NIV) return false;
    return JSON.stringify(capaActiva()) !== JSON.stringify(capaAplicada());
  }

  // Vista «modelo» del nivel para las funciones de bosque-niveles.js
  function nivel() {
    return { terreno: filas, objetos: objetos, cols: cols, orden: ordenCapas,
             // FASE 2.10.2: la capa de oscuridad viaja con el nivel
             oscuridad: capaActiva() };
  }

  // Asegura que la capa exista lista para pintar (la crea bajo demanda)
  function capaOscuridad() {
    if (!oscuridad) {
      oscuridad = { base: 0, opacidad: 0.92, intensidad: 1, extension: 6,
                    celdas: {}, fuentes: [] };
    }
    return oscuridad;
  }

  // La capa TAL COMO SE GUARDA: null si no pinta nada (así los niveles
  // sin capa siguen siendo EXACTAMENTE iguales y no se les añade nada).
  function capaActiva() {
    if (!NIV || !oscuridad || !NIV.hayOscuridad(oscuridad)) return null;
    return NIV.copiarOscuridad(oscuridad);
  }

  // La capa que trae el documento (config.js / proyecto importado)
  function capaAplicada() {
    if (!NIV) return null;
    const b = NIV.normalizarOscuridad(def().oscuridad);
    return (b && NIV.hayOscuridad(b)) ? NIV.copiarOscuridad(b) : null;
  }

  function hayCapaOscuridad() { return !!capaActiva(); }

  // Refresca el panel de la capa + el lienzo
  function refrescarOscuridad() {
    const caja = document.getElementById("ed-oscuridad");
    if (caja) {
      caja.hidden = false;
      const n = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      n("ed-osc-base", oscuridad ? Math.round((oscuridad.base || 0) * 100) : 0);
      n("ed-osc-opac", oscuridad ? Math.round((oscuridad.opacidad || 0) * 100) : 92);
      n("ed-osc-inte", oscuridad ? Math.round((oscuridad.intensidad || 0) * 100) : 100);
      n("ed-osc-ext", oscuridad ? Math.round(oscuridad.extension || 0) : 6);
      n("ed-osc-valor", Math.round(oscValor * 100));
      n("ed-osc-radio", oscRadio);
      n("ed-osc-fuerza", Math.round(oscurFuerzaSafe() * 100));
      const info = document.getElementById("ed-osc-info");
      if (info) {
        const cel = oscuridad ? Object.keys(oscuridad.celdas || {}).length : 0;
        const fu = oscuridad ? (oscuridad.fuentes || []).length : 0;
        const activa = capaActiva();
        info.textContent = activa
          ? cel + " celda" + (cel === 1 ? "" : "s") + " oscura" + (cel === 1 ? "" : "s") +
            " · " + fu + " fuente" + (fu === 1 ? "" : "s") + " de luz"
          : "Sin capa: el nivel se ve exactamente igual que siempre.";
      }
      // FASE 2.16 (R3): el checkbox refleja que la capa EXISTE (igual que su
      // propio listener, que la crea al marcarla). Si se sincronizara con
      // capaActiva(), una capa recién creada (aún sin pintar) devolvería null
      // y el checkbox se desmarcaría solo justo al activarlo.
      const chk = document.getElementById("ed-osc-on");
      if (chk) chk.checked = !!oscuridad;
    }
    baseSucia = true; pedirPintar();
  }
  function oscurFuerzaSafe() { return Math.min(1, Math.max(0, oscFuerza)); }

  // Reconcilia la lista de objetos con el terreno conservando las
  // ID de las que siguen en su celda (así deshacer/mover no cambia
  // identidades). Después REVINCULA la selección: si el array cambió
  // de referencias, el inspector y el borrado trabajarían con datos
  // obsoletos.
  function sincronizar() {
    // FASE 2.18 (§3): en Mundo el modelo se deriva del mapa con las
    // reglas de Mundo (un objeto por celda; sin capas ni apilado).
    if (esMundo()) {
      const ids = seleccion.map((o) => o.id);
      objetos = derivarMundo(filas, objetos);
      const porId = new Map(objetos.map((o) => [o.id, o]));
      seleccion = ids.map((id) => porId.get(id)).filter(Boolean);
      return;
    }
    if (!NIV) return;
    const ids = seleccion.map((o) => o.id);
    objetos = NIV.derivarObjetos(filas, objetos);
    const porId = new Map(objetos.map((o) => [o.id, o]));
    seleccion = ids.map((id) => porId.get(id)).filter(Boolean);
  }

  // Instantánea del documento para deshacer/rehacer
  // (el orden de capas NO va aquí: es vista, no documento)
  function sacar() {
    return { m: serializar(), o: NIV.clonarObjetos(objetos),
             // FASE 2.10.2: la capa de oscuridad también se deshace
             os: capaActiva() };
  }
  function poner(snap) {
    filas = snap.m.map((f) => f.split(""));
    cols = filas.reduce((m, f) => Math.max(m, f.length), 0);
    if (!cols) cols = 40;
    filas.forEach((f) => { while (f.length < cols) f.push("."); });
    objetos = NIV.clonarObjetos(snap.o);
    if ("os" in snap) {
      oscuridad = NIV.normalizarOscuridad(snap.os) || null;
      refrescarOscuridad();
    }
    if (seleccion.length) {
      // revincular: tras restaurar, las referencias viejas ya no
      // son las del array (otro mapa, otras instancias)
      const ids = seleccion.map((o) => o.id);
      const porId = new Map(objetos.map((o) => [o.id, o]));
      seleccion = ids.map((id) => porId.get(id)).filter(Boolean);
    }
    ajustarLienzo();
    refrescarInspector();
    refrescarCapas();
  }

  // ------------------------------------------------------------
  // Cargar / dibujar
  // ------------------------------------------------------------
  // Carga el nivel actual. Con `snap` (FASE 2.11.1) restaura el
  // documento que había quedado GUARDADO en ese nivel al salir de
  // él: así cada nivel conserva por sí solo su mapa, sus objetos,
  // sus capas y su capa de oscuridad.
  function cargar(snap) {
    const mapa = snap ? snap.m : (def().mapa || []).slice();
    filas = mapa.map((f) => String(f).split(""));
    if (!filas.length) { for (let i = 0; i < FILAS; i++) filas.push([]); }
    cols = filas.reduce((m, f) => Math.max(m, f.length), 0);
    if (!cols) cols = 40;
    filas.forEach((f) => { while (f.length < cols) f.push("."); });
    original = (Array.isArray(def().mapa) && def().mapa.length)
      ? def().mapa.slice()                        // el "antes" en formato config.js
      : filas.map((f) => f.join(""));             // (nivel sin mapa aún)
    // FASE 2.11.1: «↺ Revertir» vuelve al documento GUARDADO del
    // nivel (objetos, capas y oscuridad incluidos), no a null.
    originalObjetos = def().objetos ? NIV.clonarObjetos(def().objetos) : null;
    originalCapas = (Array.isArray(def().capas) && def().capas.length === NIV.IDS_CAPA.length)
      ? def().capas.slice() : null;
    objetos = snap ? NIV.clonarObjetos(snap.o)
                   : (esMundo() ? derivarMundo(filas, null) : NIV.derivarObjetos(filas, null));
    seleccion = [];
    if (snap && Array.isArray(snap.orden) && snap.orden.length === NIV.IDS_CAPA.length) {
      ordenCapas = snap.orden.slice();
    } else {
      ordenCapas = NIV.IDS_CAPA.slice();
    }
    // FASE 2.10.2: la capa de oscuridad del nivel (null = sin capa)
    oscuridad = snap ? (NIV.normalizarOscuridad(snap.os) || null)
                     : (NIV.normalizarOscuridad(def().oscuridad) || null);
    if (esMundo()) oscuridad = null;             // FASE 2.18 (§3): Mundo no tiene capa
    oscuridadOriginal = NIV.copiarOscuridad(oscuridad);
    hist.limpiar();
    ajustarLienzo();
    refrescarInspector(); refrescarCapas();
    if (!esMundo()) refrescarOscuridad();     // FASE 2.18 (§3): en Mundo ese panel está oculto
    avisarBorrador();
  }

  // Ajusta el tamaño NATIVO del lienzo (32 px por celda) y su
  // escala CSS (el zoom no cambia la resolución, solo el tamaño
  // en pantalla: así getBoundingClientRect sigue midiendo bien)
  function ajustarLienzo() {
    lienzo.width = cols * T;
    lienzo.height = filas.length * T;
    aplicarZoom();
    baseSucia = true;
    pintarLienzo(); actualizarEstado();
  }

  function aplicarZoom() {
    lienzo.style.width = Math.round(cols * T * zoom) + "px";
    lienzo.style.height = Math.round(filas.length * T * zoom) + "px";
    const z = document.getElementById("ed-zoom-txt");
    if (z) z.textContent = Math.round(zoom * 100) + "%";
    pintarMinimapa();
  }

  function fijarZoom(z) {
    zoom = Math.max(0.25, Math.min(4, z));
    aplicarZoom();
    return zoom;
  }

  // El lienzo visible: pega la base (mapa ya dibujado) y añade lo
  // que es del MUNDO DE EDICIÓN: selección, marquesina, fantasmas
  // de línea/rectángulo y el recuadro de la celda señalada.
  function pintarLienzo() {
    if (baseSucia) { pintarBase(); baseSucia = false; }
    const ctx = lienzo.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(base, 0, 0);

    // ---- FASE 2.10.2: CAPA DE OSCURIDAD (solo edición) ----
    // Se pinta AQUÍ, encima del mapa y debajo de la selección: es una
    // capa visual independiente del terreno, así que el editor la
    // muestra como tal (con su intensidad por celda y sus luces).
    // FASE 2.12.1: `oscVer` solo OCULTA la capa en el lienzo (para
    // comparar); el documento no se toca.
    if (oscuridad && oscVer) {
      ctx.save();
      const inte = Math.min(1, Math.max(0, oscuridad.intensidad || 1));
      const baseV = Math.min(0.7, (oscuridad.base || 0) * inte);
      if (baseV > 0) {
        ctx.fillStyle = "rgba(6,8,20," + baseV.toFixed(3) + ")";
        ctx.fillRect(0, 0, lienzo.width, lienzo.height);
      }
      const cel = oscuridad.celdas || {};
      for (const k in cel) {
        const pp = k.split(",");
        const cc = Number(pp[0]), ff = Number(pp[1]);
        if (!isFinite(cc) || !isFinite(ff)) continue;
        if (cc < 0 || ff < 0 || cc >= cols || ff >= filas.length) continue;
        const v = Math.min(1, Math.max(0, cel[k])) * inte;
        if (v <= 0) continue;
        const x = cc * T, y = ff * T;
        ctx.fillStyle = "rgba(6,8,20," + Math.min(0.92, v).toFixed(3) + ")";
        ctx.fillRect(x, y, T, T);
        ctx.strokeStyle = "rgba(122,164,255,.6)";        // se distingue del «o»
        ctx.lineWidth = 1;
        ctx.strokeRect(x + .5, y + .5, T - 1, T - 1);
        if (v < 0.99 && zoom >= 1) {                     // la intensidad, en nº
          ctx.fillStyle = "rgba(186,214,255,.95)";
          ctx.font = "bold 9px monospace";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(Math.round(v * 100)), x + T / 2, y + T / 2);
        }
      }
      for (const fu of (oscuridad.fuentes || [])) {      // fuentes de luz
        if (!fu || !isFinite(fu.c) || !isFinite(fu.f)) continue;
        const cx = fu.c * T + T / 2, cy = fu.f * T + T / 2;
        const r = Math.max(8, fu.radio || 96);
        const g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g2.addColorStop(0, "rgba(255,236,150,.45)");
        g2.addColorStop(0.6, "rgba(255,220,120,.16)");
        g2.addColorStop(1, "rgba(255,220,120,0)");
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,236,150,.9)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#ffe08a";
        ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // selección: contorno verde alrededor de cada objeto elegido.
    // FASE 2.9: si la celda tiene VARIOS objetos se dibuja además
    // un badge «n/m» con su sitio en la pila y el activo con otro
    // color, para distinguirlos aunque ocupen la misma celda.
    if (seleccion.length) {
      ctx.save();
      ctx.lineWidth = 2;
      ctx.font = "bold 11px monospace";
      ctx.textBaseline = "top";
      seleccion.forEach((o, idx) => {
        if (o.fila >= 0 && o.fila < filas.length && o.col >= 0 && o.col < cols) {
          const pila = pilaDe(o.col, o.fila);
          const activo = seleccion.length && idx === 0;
          ctx.strokeStyle = activo ? "#ffe08a" : "#9fe6a0";
          ctx.strokeRect(o.col * T + 2, o.fila * T + 2, T - 4, T - 4);
          if (pila.length > 1) {
            const i = pila.findIndex((x) => x.id === o.id);
            const txt = (i + 1) + "/" + pila.length;
            const ancho = ctx.measureText(txt).width + 6;
            const bx = o.col * T + T - ancho - 3, by = o.fila * T + 3;
            ctx.fillStyle = "rgba(8,10,18,.88)";
            ctx.fillRect(bx, by, ancho, 13);
            ctx.strokeStyle = activo ? "#ffe08a" : "#9fe6a0";
            ctx.lineWidth = 1;
            ctx.strokeRect(bx + .5, by + .5, ancho - 1, 12);
            ctx.fillStyle = activo ? "#ffe08a" : "#9fe6a0";
            ctx.fillText(txt, bx + 3, by + 1);
            ctx.lineWidth = 2;
          }
        }
      });
      ctx.restore();
    }
    // fantasma de lo que se movería al soltar
    if (selModo === "mover" && selOrigen && moverHasta) {
      const dc = moverHasta.c - selOrigen.c, df = moverHasta.f - selOrigen.f;
      ctx.fillStyle = "rgba(159,230,160,.35)";
      ctx.strokeStyle = "rgba(159,230,160,.9)";
      ctx.lineWidth = 1;
      seleccion.forEach((o) => {
        const x = (o.col + dc) * T, y = (o.fila + df) * T;
        if (x >= 0 && y >= 0 && x + T <= lienzo.width && y + T <= lienzo.height) {
          ctx.fillRect(x, y, T, T); ctx.strokeRect(x + 1, y + 1, T - 2, T - 2);
        }
      });
    }
    // marquesina de selección múltiple (FASE 2.19 §4: solo mientras
    // se arrastra de verdad; el recuadro lleva recuento visible)
    if (marquesina && selModo === "marquesina") {
      const a = Math.min(marquesina.c1, marquesina.c2), b = Math.max(marquesina.c1, marquesina.c2);
      const t = Math.min(marquesina.f1, marquesina.f2), u = Math.max(marquesina.f1, marquesina.f2);
      // FASE 2.17: verde = añade, rojo = quita, amarillo = reemplaza
      const tono = marquesinaModo === "add" ? "rgba(120,235,150,.95)"
        : marquesinaModo === "quit" ? "rgba(255,120,120,.95)"
        : "rgba(255,235,120,.95)";
      ctx.save();
      ctx.strokeStyle = tono;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(a * T + 1, t * T + 1, (b - a + 1) * T - 2, (u - t + 1) * T - 2);
      ctx.setLineDash([]);
      // FASE 2.19 (§4): cuántos objetos (también los apilados) hay dentro
      const n = cuentaMarquesina(marquesina);
      const txt = (marquesinaModo === "add" ? "+" : marquesinaModo === "quit" ? "−" : "") + n;
      ctx.font = "bold 12px monospace";
      ctx.textBaseline = "top";
      const ancho = ctx.measureText(txt).width + 8;
      const bx = Math.max(2, Math.min(a * T + 2, lienzo.width - ancho - 2));
      const by = Math.max(2, t * T - 16);
      ctx.fillStyle = "rgba(8,10,18,.9)";
      ctx.fillRect(bx, by, ancho, 15);
      ctx.strokeStyle = tono; ctx.lineWidth = 1;
      ctx.strokeRect(bx + .5, by + .5, ancho - 1, 14);
      ctx.fillStyle = tono;
      ctx.fillText(txt, bx + 4, by + 1);
      ctx.restore();
    }
    // fantasma de la línea / rectángulo que se está trazando
    if (geom) {
      ctx.strokeStyle = "rgba(127,208,255,.95)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      if (herramienta === "linea") {
        ctx.beginPath();
        ctx.moveTo(geom.c1 * T + T / 2, geom.f1 * T + T / 2);
        ctx.lineTo(geom.c2 * T + T / 2, geom.f2 * T + T / 2);
        ctx.stroke();
      } else {
        const a = Math.min(geom.c1, geom.c2), b = Math.max(geom.c1, geom.c2);
        const t = Math.min(geom.f1, geom.f2), u = Math.max(geom.f1, geom.f2);
        ctx.strokeRect(a * T + 1, t * T + 1, (b - a + 1) * T - 2, (u - t + 1) * T - 2);
      }
      ctx.setLineDash([]);
    }
    // amarillo: la celda que vas a tocar
    if (hover && hover.c >= 0 && hover.c < cols && hover.f >= 0 && hover.f < filas.length) {
      ctx.strokeStyle = "rgba(255,235,120,.95)";
      ctx.lineWidth = 2;
      ctx.strokeRect(hover.c * T + 1, hover.f * T + 1, T - 2, T - 2);
    }
  }

  // La base: el mapa con EL MISMO DIBUJO QUE EL JUEGO (bloques,
  // enemigos, puntos, jefe, personajes…) + la rejilla por encima.
  // ETAPA 10: se pinta POR CAPAS (se puede apagar cualquier una).
  function pintarBase() {
    if (!base) base = document.createElement("canvas");
    if (base.width !== lienzo.width || base.height !== lienzo.height) {
      base.width = lienzo.width; base.height = lienzo.height;
    }
    const g = base.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, base.width, base.height);
    const dib = dibujador();
    if (dib && dib.pintarPreview) {
      const ocultas2 = {};
      ocultas.forEach((id) => { ocultas2[id] = true; });
      dib.pintarPreview(g, serializar(), {
        tema: (esMundo() ? temaMundo() : (def().tema || "")), ancho: base.width,
        // FASE 2.5: el modelo (con el subtipo de cada enemigo)
        // para que la vista previa del editor pinte lo que se juega.
        objetos: (!esMundo() && NIV) ? NIV.clonarObjetos(objetos) : null,
        capas: { orden: ordenCapas.slice(), ocultas: ocultas2 }
      });
    }
    if (cuadricula) {
      g.strokeStyle = "rgba(255,255,255,.07)";            // rejilla suave
      g.lineWidth = 1;
      for (let c = 0; c <= cols; c++) {
        g.beginPath(); g.moveTo(c * T + .5, 0); g.lineTo(c * T + .5, base.height); g.stroke();
      }
      for (let f = 0; f <= filas.length; f++) {
        g.beginPath(); g.moveTo(0, f * T + .5); g.lineTo(base.width, f * T + .5); g.stroke();
      }
    }
  }

  // Al arrastrar el mapa cambia muchas veces por segundo: conviene
  // esperar al próximo fotograma en vez de redibujar en cada celda.
  function pedirPintar() {
    if (pintaPend) return;
    pintaPend = true;
    requestAnimationFrame(() => { pintaPend = false; pintarLienzo(); });
  }

  // ------------------------------------------------------------
  // Minimapa: todo el nivel en pequeño + rectángulo de la vista
  // ------------------------------------------------------------
  function pintarMinimapa() {
    const mm = document.getElementById("ed-minimapa");
    if (!mm || !cols || !filas.length) return;
    const g = mm.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#0b0d16";
    g.fillRect(0, 0, mm.width, mm.height);
    const esc = Math.min(mm.width / cols, mm.height / filas.length);
    const ox = (mm.width - cols * esc) / 2, oy = (mm.height - filas.length * esc) / 2;
    for (let f = 0; f < filas.length; f++) {
      const fila = filas[f];
      for (let c = 0; c < fila.length; c++) {
        const ch = fila[c];
        if (ch === ".") continue;
        g.fillStyle = COLOR_MIN[ch] || "#3a4470";
        g.fillRect(ox + c * esc, oy + f * esc, Math.max(1, esc), Math.max(1, esc));
      }
    }
    // rectángulo de lo que se ve en el lienzo
    const cont = document.getElementById("ed-lienzo-c");
    if (cont && esc > 0) {
      const px = T * zoom;
      const sx = cont.scrollLeft / px, sy = cont.scrollTop / px;
      const sw = cont.clientWidth / px, sh = cont.clientHeight / px;
      g.strokeStyle = "#9fe6a0";
      g.lineWidth = 1;
      g.strokeRect(ox + sx * esc, oy + sy * esc,
                   Math.min(cols - sx, sw) * esc, Math.min(filas.length - sy, sh) * esc);
    }
  }

  // Clic en el minimapa → centrar el lienzo ahí
  function centrarEnMinimapa(ev) {
    const mm = document.getElementById("ed-minimapa");
    const cont = document.getElementById("ed-lienzo-c");
    if (!mm || !cont || !cols || !filas.length) return;
    const r = mm.getBoundingClientRect();
    const kx = mm.width / r.width, ky = mm.height / r.height;
    const mx = (ev.clientX - r.left) * kx, my = (ev.clientY - r.top) * ky;
    const esc = Math.min(mm.width / cols, mm.height / filas.length);
    const ox = (mm.width - cols * esc) / 2, oy = (mm.height - filas.length * esc) / 2;
    const c = (mx - ox) / esc, f = (my - oy) / esc;
    const px = T * zoom;
    cont.scrollLeft = Math.max(0, c * px - cont.clientWidth / 2);
    cont.scrollTop = Math.max(0, f * px - cont.clientHeight / 2);
    pintarMinimapa();
  }
  // ------------------------------------------------------------
  // Miniaturas de la paleta (igual que siempre: dibujo del juego)
  // ------------------------------------------------------------
  function pintarIcono(cv, sim) {
    const g = cv.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    if (sim === ".") {                                    // la goma no existe en el juego
      g.strokeStyle = "rgba(255,255,255,.4)";
      g.lineWidth = 2;
      g.setLineDash([5, 4]);
      g.strokeRect(14, 22, cv.width - 28, cv.height - 44);
      g.setLineDash([]);
      return;
    }
    const dib = dibujador();
    if (dib && dib.pintarPreview) {
      // FASE 2.18 (§3): en Mundo la miniatura se dibuja con el juego
      // de Mundo y con `icono: true` para que nada se salga del cuadro.
      // En Bosque la llamada queda EXACTAMENTE igual que siempre.
      const op = esMundo() ? { ancho: cv.width, icono: true, tema: temaMundo() }
                           : { ancho: cv.width };
      dib.pintarPreview(g, ["...", "." + sim + "."], op);
    }
  }

  function pintarPaleta() {
    paleta.innerHTML = "";
    (esMundo() ? PALETA_MUNDO : PALETA).forEach((p) => {
      if (p.cab) {
        const h = document.createElement("div");
        h.className = "ed-cab-paleta";
        h.dataset.cab = p.cab;
        h.textContent = p.cab;
        paleta.appendChild(h);
        return;
      }
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ed-sym" + (sel === p.s ? " on" : "");
      b.dataset.sym = p.s;
      b.dataset.nom = p.n.toLowerCase();
      b.title = p.s + " — " + p.n;
      const ic = document.createElement("canvas");         // el dibujo del juego
      ic.width = 64; ic.height = 64;
      ic.className = "ed-ico";
      pintarIcono(ic, p.s);
      const nom = document.createElement("span");
      nom.textContent = p.n;
      const letra = document.createElement("b");           // la letra, para leer config.js
      letra.textContent = p.s;
      b.appendChild(ic); b.appendChild(nom); b.appendChild(letra);
      b.addEventListener("click", () => { sel = p.s; marcarPaleta(); });
      paleta.appendChild(b);
    });
  }

  // Solo cambiar qué botón aparece elegido (sin rehacer las miniaturas)
  function marcarPaleta() {
    paleta.querySelectorAll(".ed-sym").forEach((x) =>
      x.classList.toggle("on", x.dataset.sym === sel));
  }

  // Buscador de la paleta: filtra por letra o por nombre
  function filtrarPaleta(txt) {
    txt = (txt || "").trim().toLowerCase();
    let visibles = 0;
    paleta.querySelectorAll(".ed-sym").forEach((b) => {
      const si = !txt || b.dataset.sym === txt || b.dataset.nom.indexOf(txt) >= 0 ||
        b.dataset.sym.charCodeAt(0) === txt.charCodeAt(0);
      b.hidden = !si;
      if (si) visibles++;
    });
    // los títulos de categoría se van si no queda nada debajo
    const hijos = Array.from(paleta.children);
    hijos.forEach((el) => {
      if (!el.classList.contains("ed-cab-paleta")) return;
      let hay = false;
      for (let i = hijos.indexOf(el) + 1; i < hijos.length; i++) {
        if (hijos[i].classList.contains("ed-cab-paleta")) break;
        if (hijos[i].classList.contains("ed-sym") && !hijos[i].hidden) hay = true;
      }
      el.hidden = !!txt && !hay;
    });
    const av = document.getElementById("ed-busca-aviso");
    if (av) av.textContent = txt && !visibles ? "Sin resultados para «" + txt + "»" : "";
    return visibles;
  }

  // ------------------------------------------------------------
  // Herramienta actual
  // ------------------------------------------------------------
  function fijarHerramienta(h) {
    if (!HERRAMIENTAS.some((x) => x.id === h)) return herramienta;
    // FASE 2.18 (§3): la capa de oscuridad es del Bosque; en Mundo no.
    if (esMundo()) {
      const solo = HERRAMIENTAS.find((x) => x.id === h);
      if (solo && solo.osc) {
        mostrar("ed-estado ed-aviso", "🔒 la oscuridad es una capa del Bosque: vuelve a «Bosque» para usarla");
        return herramienta;
      }
    }
    herramienta = h;
    marquesina = null; marquesinaModo = null; selModo = null; geom = null;
    selAccion = null; selOrigen = null; moverHasta = null;   // FASE 2.19 (§4)
    document.querySelectorAll("#ed-herr button, #ed-herr-osc button").forEach((b) =>
      b.classList.toggle("on", b.dataset.her === h));
    lienzo.style.cursor = (h === "seleccion") ? "pointer" : "crosshair";
    pedirPintar();
    return herramienta;
  }

  // ------------------------------------------------------------
  // Pintar una celda (UN comando por arrastre)
  // ------------------------------------------------------------
  // ¿Se puede tocar esa celda? Las capas ocultas o bloqueadas no
  // se editan (ni se pintan ni se borran).
  function capaPermite(c, f, ch) {
    if (esMundo()) return true;              // FASE 2.18 (§3): Mundo no tiene capas
    if (!NIV) return true;
    const nueva = NIV.capaDe(ch);
    if (nueva && (ocultas.has(nueva) || bloqueadas.has(nueva))) return false;
    const vieja = NIV.capaDe((filas[f] && filas[f][c]) || ".");
    if (vieja && (ocultas.has(vieja) || bloqueadas.has(vieja))) return false;
    return true;
  }

  function avisarCapa() {
    if (avisoCapa) return;
    avisoCapa = true;
    mostrar("ed-estado ed-aviso", "🔒 esa capa está oculta o bloqueada (mira «Capas»)");
    // FASE 2.16 (R1): al cumplirse el plazo se refresca el estado, para que el
    // aviso no se quede colgado cuando ya no corresponde.
    setTimeout(() => { avisoCapa = false; actualizarEstado(); }, 1600);
  }

  function pintarCelda(c, f, ch) {
    if (f < 0 || f >= filas.length || c < 0 || c >= cols) return;
    const actual = (filas[f][c] || ".");
    if (actual === ch) return;
    if (!capaPermite(c, f, ch)) { avisarCapa(); return; }
    // ---- FASE 2.18 (§3): MODO MUNDO ----
    // El motor de Mundo lee UN carácter por celda: no hay apilado ni
    // capas. Se pinta y se vuelve a derivar el modelo, igual que antes.
    if (esMundo()) {
      hist.empezar("pintar " + (ch === "." ? "borrar" : ch));
      filas[f][c] = ch;
      sincronizar();
      baseSucia = true;
      if (objetos.length !== ultimosObjs || seleccion.length !== ultimosSel) refrescarInspector();
      pedirPintar(); actualizarEstado();
      return;
    }
    // ---- FASE 2.9: APILAR EN VEZ DE PISAR ----
    // · goma (".") → se va el carácter Y todos los objetos de la celda.
    // · símbolo MODELO (moneda, enemigo, placa…) → gana el carácter
    //   (como siempre): el de antes queda como extra debajo.
    // · símbolo NO modelo (sombra, flor, bloque…) sobre un carácter
    //   MODELO → el carácter NO cambia (la lógica sigue mandando el
    //   de siempre) y el nuevo queda de EXTRA, con ID propia y con
    //   su `orden` por encima. Pintar el mismo ya apilado = nada.
    // · el resto (sobre "." o sobre otro no-modelo) → como siempre.
    const esModelo = (s) => !!(NIV && NIV.tipoDe(s));
    if (ch !== "." && actual !== "." && !esModelo(ch) && esModelo(actual)) {
      const pila = NIV.objetosEn(nivel(), c, f);
      if (pila.some((o) => o.simbolo === ch)) return;      // ya está apilado: no-op
      const tipo = NIV.capaDe(ch);
      if (!tipo) return;
      const encima = pila.reduce((m, o) => Math.max(m, o.orden || 0), 0);
      const nuevo = { id: NIV.siguienteId(objetos, tipo), tipo, simbolo: ch,
                      col: c, fila: f, propiedades: {}, orden: encima + 1 };
      hist.empezar("apilar " + ch);
      objetos.push(nuevo);
      sincronizar();
      baseSucia = true;
      if (objetos.length !== ultimosObjs || seleccion.length !== ultimosSel) refrescarInspector();
      pedirPintar(); actualizarEstado();
      return;
    }
    hist.empezar("pintar " + (ch === "." ? "borrar" : ch));   // el primer cambio abre el comando
    filas[f][c] = ch;
    sincronizar();
    baseSucia = true;
    // pintar puede meter o sacar objetos del mapa: si el inspector
    // quedó desfasado, se refresca (solo cuando algo cambió de verdad)
    if (objetos.length !== ultimosObjs || seleccion.length !== ultimosSel) refrescarInspector();
    pedirPintar(); actualizarEstado();
  }

  // ---- FASE 2.10.2: PINTAR / BORRAR LA CAPA DE OSCURIDAD ----
  // Esto NO toca el terreno: es una capa visual aparte. La pintura
  // es solo pintura (el motor ni se entera), y se deshace igual.
  function pintarOscuridad(c, f, v) {
    if (f < 0 || f >= filas.length || c < 0 || c >= cols) return;
    const val = Math.min(1, Math.max(0, v));
    const k = c + "," + f;
    const cap = oscuridad;
    const hay = !!(cap && cap.celdas &&
                   Object.prototype.hasOwnProperty.call(cap.celdas, k));
    if (val > 0) {
      if (hay && cap.celdas[k] === val) return;         // ya estaba así
      hist.empezar("pintar oscuridad");                 // ANTES de cambiar
      capaOscuridad().celdas[k] = val;
    } else {
      if (!hay) return;                                 // no había nada
      hist.empezar("borrar oscuridad");
      delete cap.celdas[k];
    }
    baseSucia = true;
    pedirPintar(); actualizarEstado(); refrescarOscuridad();
  }

  // ---- FASE 2.12.1: RELLENAR la capa (zona contigua) ----
  // Rellena con `v` todas las celdas CONTIGUAS que tenían el mismo
  // valor (o ninguno). NO toca el terreno: es la misma capa visual.
  function rellenarOscuridad(c, f, v) {
    if (f < 0 || f >= filas.length || c < 0 || c >= cols) return 0;
    const val = Math.min(1, Math.max(0, v));
    const k0 = c + "," + f;
    const previo = oscuridad ? (oscuridad.celdas || null) : null;
    const origen = (previo && Object.prototype.hasOwnProperty.call(previo, k0))
      ? previo[k0] : 0;
    if (origen === val) return 0;
    let n = 0;
    hist.ejecutar("rellenar oscuridad", () => {       // UN comando (deshacible)
      const cap = capaOscuridad();
      const celdas = cap.celdas;
      const hay = (k) => Object.prototype.hasOwnProperty.call(celdas, k);
      const cola = [[c, f]];
      const vistos = new Set([k0]);
      while (cola.length) {
        const p = cola.pop();
        const k = p[0] + "," + p[1];
        const actual = hay(k) ? celdas[k] : 0;
        if (actual !== origen) continue;
        if (val > 0) celdas[k] = val; else delete celdas[k];
        n++;
        const vecinos = [[p[0] + 1, p[1]], [p[0] - 1, p[1]],
                         [p[0], p[1] + 1], [p[0], p[1] - 1]];
        for (const q of vecinos) {
          if (q[0] < 0 || q[1] < 0 || q[0] >= cols || q[1] >= filas.length) continue;
          const kq = q[0] + "," + q[1];
          if (vistos.has(kq)) continue;
          vistos.add(kq);
          cola.push(q);
        }
      }
    });
    if (!n) return 0;
    baseSucia = true;
    pedirPintar(); actualizarEstado(); refrescarOscuridad();
    return n;
  }

  // ---- FASE 2.10.2: FUENTES DE LUZ (clic = colocar / quitar) ----
  function colocarFuente(c, f) {
    if (f < 0 || f >= filas.length || c < 0 || c >= cols) return;
    const cap = capaOscuridad();
    cap.fuentes = cap.fuentes || [];
    const i = cap.fuentes.findIndex((x) => x.c === c && x.f === f);
    hist.empezar(i >= 0 ? "quitar luz" : "poner luz");
    if (i >= 0) cap.fuentes.splice(i, 1);
    else cap.fuentes.push({ c: c, f: f, radio: oscRadio, fuerza: oscurFuerzaSafe() });
    baseSucia = true;
    pedirPintar(); actualizarEstado(); refrescarOscuridad();
  }

  // Cambiar un ajuste global de la capa (base/opacidad/intensidad/extensión)
  function ajustarOscuridad(campo, valor) {
    const cap = capaOscuridad();
    if (cap[campo] === valor) return;
    hist.empezar("ajustar oscuridad");            // un arrastre = un comando
    cap[campo] = valor;
    baseSucia = true;
    pedirPintar(); actualizarEstado(); refrescarOscuridad();
  }

  // Borra TODA la capa (vuelve el nivel a «sin capa»)
  function borrarOscuridad() {
    if (!oscuridad) return false;
    hist.ejecutar("borrar toda la oscuridad", () => { oscuridad = null; });
    baseSucia = true;
    pedirPintar(); actualizarEstado(); refrescarOscuridad();
    mostrar("ed-estado ed-bien", "🌙 capa de oscuridad borrada (el nivel se ve como siempre)");
    return true;
  }

  function deshacer() {
    if (!hist.deshacer()) {
      mostrar("ed-estado ed-aviso", "↶ no hay nada que deshacer");
      return false;
    }
    mostrar("ed-estado ed-bien", "↶ deshecho · " + (hist.ultimo() || "edición"));
    return true;
  }

  function rehacer() {
    if (!hist.rehacer()) {
      mostrar("ed-estado ed-aviso", "↷ no hay nada que rehacer");
      return false;
    }
    mostrar("ed-estado ed-bien", "↷ rehecho · " + (hist.ultimo() || "edición"));
    return true;
  }

  // ------------------------------------------------------------
  // Validación (igual que el generador, pero avisando antes de jugar)
  // ------------------------------------------------------------
  function validar() {
    // ---- FASE 2.18 (§3): MODO MUNDO ----
    // Reglas del motor de Mundo (js/motor.js): hace falta la salida
    // (@); el castillo y la princesa son la meta (aviso, no bloqueo).
    if (esMundo()) {
      const bloqueoM = [], avisoM = [];
      if (filas.length < FILAS) bloqueoM.push("hacen falta al menos " + FILAS + " filas (hay " + filas.length + ")");
      const l0m = filas.length ? filas[0].length : 0;
      if (filas.some((f) => f.length !== l0m)) avisoM.push("filas de distinta longitud");
      const tm = filas.map((f) => f.join("")).join("\n");
      if (tm.indexOf("@") < 0) bloqueoM.push("falta la salida del jugador (@)");
      if (tm.indexOf("$") < 0) avisoM.push("falta la princesa ($): no se podrá ganar");
      if (tm.indexOf("C") < 0) avisoM.push("falta el castillo (C): no se podrá ganar");
      return { bloqueo: bloqueoM, aviso: avisoM };
    }
    const bloqueo = [], aviso = [];
    if (filas.length < FILAS) bloqueo.push("hacen falta al menos " + FILAS + " filas (hay " + filas.length + ")");
    const l0 = filas.length ? filas[0].length : 0;
    if (filas.some((f) => f.length !== l0)) aviso.push("filas de distinta longitud");
    const txt = filas.map((f) => f.join("")).join("\n");
    if (txt.indexOf("@") < 0) bloqueo.push("falta el inicio de Él (@)");
    if (txt.indexOf("&") < 0) bloqueo.push("falta el inicio de Ella (&)");
    const d = def();
    if (d.jefe) { if (txt.indexOf("J") < 0) aviso.push("falta el jefe (J): no se podrá ganar"); }
    else if (txt.indexOf("Z") < 0) aviso.push("falta la meta (Z): no se podrá ganar");
    if (!d.jefe && txt.indexOf("J") >= 0) aviso.push("hay una J en un nivel que no es de jefe");
    return { bloqueo, aviso };
  }

  function mostrar(clase, txt) { estadoEl.className = clase; estadoEl.textContent = txt; }

  // FASE 2.14 (§1): un mapa TOTALMENTE vacío (cero símbolos) tiene
  // configuración VÁLIDA y se puede probar: es el mapa de un nivel
  // recién creado o borrado entero. El motor ya trae puntos de
  // inicio de respaldo, así que la partida arranca sin problema.
  function mapaVacioTotal() {
    return filas.length >= FILAS &&
           filas.every((f) => f.length > 0 && f.every((c) => c === "."));
  }

  function actualizarEstado() {
    const v = validar();
    // FASE 2.16 (R1): mientras dure el aviso de capa oculta/bloqueada no se
    // pisa el texto. Si no, el «mouseup» lo cambiaría por «✔ listo» a los
    // pocos milisegundos y el usuario no llegaría a leer por qué no se pintó.
    if (!avisoCapa) {
      if (v.bloqueo.length) {
        // El vacío NO es un error (se puede probar): solo avisa.
        if (mapaVacioTotal()) {
          mostrar("ed-estado ed-aviso", esMundo()
            ? "⚠ mapa vacío · se puede probar; falta la salida (@) y la meta ($ y C)"
            : "⚠ mapa vacío · se puede probar; falta el inicio (@ y &) y la meta (Z)");
        } else {
          mostrar("ed-estado ed-mal", "✖ " + v.bloqueo.join(" · "));
        }
      }
      else if (v.aviso.length) mostrar("ed-estado ed-aviso", "⚠ " + v.aviso.join(" · "));
      else if (sucio()) mostrar("ed-estado ed-aviso", "✎ cambios sin aplicar · " + cols + "×" + filas.length);
      else mostrar("ed-estado ed-bien", "✔ listo · " + cols + "×" + filas.length);
    }

    // botones de deshacer/rehacer y estadísticas (baratos)
    const bD = document.getElementById("ed-deshacer"), bR = document.getElementById("ed-rehacer");
    if (bD) bD.disabled = !hist || !hist.puedeDeshacer();
    if (bR) bR.disabled = !hist || !hist.puedeRehacer();
    // FASE 2.16 (R2): «− Quita la última fila» se detiene en el MÍNIMO de 13
    // que promete la nota del editor (y que exige validar()).
    const bF = document.getElementById("ed-fila-menos");
    if (bF) bF.disabled = filas.length <= FILAS;
    refrescarStats();
    programarGuardado();
  }

  // ------------------------------------------------------------
  // Acciones de siempre
  // ------------------------------------------------------------
  // Guarda en config (en memoria) el mapa Y su modelo de objetos,
  // para que «▶ Probar» aplique las propiedades del inspector.
  function aplicarConfig() {
    // FASE 2.18 (§3): un nivel OFICIAL de Mundo jamás se muta.
    if (esMundo()) {
      if (esOriginal(niv)) return false;
      def().mapa = serializar();
      return true;
    }
    def().mapa = serializar();
    if (NIV) {
      def().objetos = NIV.clonarObjetos(objetos);
      def().capas = ordenCapas.slice();
      // FASE 2.10.2: la capa de oscuridad (si no pinta nada, no se
      // añade NADA: los niveles originales siguen idénticos)
      const cap = capaActiva();
      if (cap) def().oscuridad = cap;
      else delete def().oscuridad;
    }
    return true;
  }

  // ---- FASE 2.18 (§3): PROBAR un nivel de MUNDO en "Nuestro Mundo" ----
  // Nunca se escribe en window.NIVELES: si lo que se ve difiere del
  // oficial, se juega una COPIA con el mapa de la pantalla. Un nivel
  // propio se guarda y se juega tal cual.
  function probarMundo() {
    const v = validar();
    const vacio = v.bloqueo.length > 0 && mapaVacioTotal();
    if (v.bloqueo.length && !vacio) { actualizarEstado(); return false; }
    const mapa = serializar();
    let defProbar = null;
    if (esOriginal(niv)) {
      const d = buscarDef(niv) || {};
      const igual = Array.isArray(d.mapa) && d.mapa.join("\n") === mapa.join("\n");
      if (!igual) {
        defProbar = { id: "copia-" + niv, nombre: (d.nombre || "Nivel") + " (copia de prueba)",
                      tema: temaMundo(), mapa: mapa.slice() };
      }
    } else {
      aplicarConfig();                       // nivel propio: queda al día en su lista
      guardarMundoPropios(mundoPropios);
      const d = buscarDef(niv) || {};
      defProbar = { id: "propio-" + niv, nombre: d.nombre || ("Nivel " + niv),
                    tema: temaMundo(), mapa: mapa.slice() };
    }
    panel.hidden = true;
    btnVolver.hidden = false;
    if (window.APP && window.APP.ir) window.APP.ir("mundo");
    window.JUEGO.iniciarNivel(niv, defProbar);
    return true;
  }

  function probar() {
    if (esMundo()) return probarMundo();
    const v = validar();
    // FASE 2.14 (§2): un mapa VACÍO se puede probar (nuevo o sin
    // entradas); con contenido y sin @/& sigue bloqueado de siempre.
    const vacio = v.bloqueo.length > 0 && mapaVacioTotal();
    if (v.bloqueo.length && !vacio) { actualizarEstado(); return false; }
    aplicarConfig();                       // config.js (en memoria) queda como está ahora
    panel.hidden = true;
    btnVolver.hidden = false;
    if (window.APP && window.APP.ir) window.APP.ir("bosque");
    // FASE 2.14 (§6): el chip del juego dice QUÉ se está probando.
    window.BOSQUE.jugarNivel(niv, { probar: true });
    return true;
  }

  function mapaTxt() {
    return "mapa: [\n" + serializar().map((f) => '  "' + f + '"').join(",\n") + "\n]";
  }

  function copiar() {
    salida.value = mapaTxt();
    salida.focus(); salida.select();
    try { document.execCommand("copy"); } catch (e) { /* sin portapapeles */ }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(salida.value).catch(() => {});   // puede fallar en file://
    }
    mostrar("ed-estado ed-bien", "⧉ mapa en el cuadro y copiado");
  }

  function descargar() {
    try {
      const blob = new Blob([mapaTxt()], { type: "text/plain" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "nivel-" + niv + ".mapa.txt";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      mostrar("ed-estado ed-bien", "⭳ descargado nivel " + niv);
    } catch (e) { mostrar("ed-estado ed-mal", "✖ no se pudo descargar: copia el cuadro"); }
  }

  /* Acepta: el fragmento «mapa: [ … ]», un array JSON o 13 líneas de símbolos */
  function leerMapa(txt) {
    txt = (txt || "").trim();
    if (!txt) return null;
    const conComillas = txt.match(/"[^"\r\n]*"/g);
    if (conComillas && conComillas.length >= 10) {
      const ls = conComillas.map((s) => s.slice(1, -1).replace(/\s+/g, "")).filter((s) => s.length);
      if (ls.length) return ls;
    }
    if (txt[0] === "[") {
      try {
        const a = JSON.parse(txt.replace(/,\s*\]$/, "]"));
        if (Array.isArray(a)) return a.map((s) => String(s).replace(/\s+/g, ""));
      } catch (e) { /* no era JSON */ }
    }
    const ls = txt.split(/\r?\n/).map((s) => s.trim())
      .filter((s) => s && /^[.#BPRXGDZfoO=*@&J1-5mcvhsaytTuxdg]+$/.test(s));
    return ls.length ? ls : null;
  }

  function importar(txt) {
    const ls = leerMapa(txt);
    if (!ls) { mostrar("ed-estado ed-mal", "✖ no entiendo ese mapa (" + FILAS + "+ líneas o fragmento «mapa: [ … ]»)"); return false; }
    if (ls.length < FILAS) { mostrar("ed-estado ed-mal", "✖ necesita al menos " + FILAS + " filas (hay " + ls.length + ")"); return false; }
    hist.ejecutar("importar mapa", () => {
      filas = ls.map((l) => l.split(""));
      cols = filas.reduce((m, f) => Math.max(m, f.length), 0);
      filas.forEach((f) => { while (f.length < cols) f.push("."); });
      sincronizar();
    });
    seleccion = [];
    ajustarLienzo();
    refrescarInspector();
    mostrar("ed-estado ed-bien", "⬆ mapa importado · " + cols + "×" + filas.length);
    return true;
  }

  function revertir() {
    filas = original.map((s) => s.split(""));
    cols = filas.reduce((m, f) => Math.max(m, f.length), 0);
    if (!cols) cols = 40;
    filas.forEach((f) => { while (f.length < cols) f.push("."); });
    // FASE 2.18 (§3): un nivel OFICIAL de Mundo jamás se escribe
    if (!esMundo() || !esOriginal(niv)) def().mapa = original.slice();   // también se deshace lo aplicado en config
    // FASE 2.11.1: se devuelven los objetos y las capas GUARDADOS del
    // nivel (si el archivo no los traía, la clave desaparece: los 6
    // niveles originales vuelven a quedarse exactamente como estaban).
    if (originalObjetos) def().objetos = NIV.clonarObjetos(originalObjetos);
    else delete def().objetos;
    if (originalCapas) def().capas = originalCapas.slice();
    else delete def().capas;
    delete def().oscuridad;                 // FASE 2.10.2: la capa vuelve a la del archivo
    if (oscuridadOriginal) def().oscuridad = NIV.copiarOscuridad(oscuridadOriginal);
    objetos = esMundo() ? derivarMundo(filas, null)
             : (originalObjetos ? NIV.clonarObjetos(originalObjetos) : NIV.derivarObjetos(filas, null));
    if (originalCapas) ordenCapas = originalCapas.slice();
    oscuridad = esMundo() ? null : (NIV.normalizarOscuridad(oscuridadOriginal) || null);
    seleccion = [];
    hist.limpiar();
    ajustarLienzo();
    refrescarInspector(); refrescarCapas();
    if (!esMundo()) refrescarOscuridad();     // FASE 2.18 (§3): en Mundo ese panel está oculto
    avisarBorrador();
    mostrar("ed-estado ed-bien", "↺ revertido al mapa del archivo");
    return true;
  }

  // ------------------------------------------------------------
  // ETAPA 9: crecer en vertical (cuevas hacia arriba o hacia abajo)
  // ------------------------------------------------------------
  function filaNueva() { return new Array(cols).fill("."); }
  function filaArriba() { hist.ejecutar("fila arriba", () => filas.unshift(filaNueva())); ajustarLienzo(); }
  function filaAbajo() { hist.ejecutar("fila abajo", () => filas.push(filaNueva())); ajustarLienzo(); }
  function quitarFila() {
    // FASE 2.16 (R2): mínimo 13 filas, igual que la nota del editor («+ Fila
    // arriba / abajo» hace cuevas, mínimo 13) y lo que exige validar().
    if (filas.length <= FILAS) return false;
    hist.ejecutar("quitar fila", () => filas.pop());
    ajustarLienzo();
    return true;
  }
  // ------------------------------------------------------------
  // ETAPA 10: SELECCIÓN DE OBJETOS (herramienta Selección)
  // ------------------------------------------------------------
  // FASE 2.9: una celda puede tener VARIOS objetos. `objetoEn`
  // devuelve el de ENCIMA (el que se ve) y un clic sobre el ya
  // elegido hace CICLAR por la pila (encima → siguiente → … → la
  // primera), así se puede elegir cualquiera de los superpuestos.
  function pilaDe(c, f) { return NIV ? NIV.pilaEn(nivel(), c, f) : []; }
  function objetoEn(c, f) {
    if (!NIV) return null;
    const p = NIV.objetosEn(nivel(), c, f);
    return p.length ? NIV.pilaEn(nivel(), c, f)[p.length - 1] : null;
  }
  // El siguiente de la pila tras el actual (con vuelta al primero)
  function siguienteEn(pila, actual) {
    if (!pila.length) return null;
    const i = pila.findIndex((x) => x.id === (actual && actual.id));
    return pila[(i + 1) % pila.length];
  }

  function fijarSeleccion(lista) {
    seleccion = Array.isArray(lista) ? lista.slice() : [];
    refrescarInspector();
    pedirPintar();
  }

  // FASE 2.19 (§4): recuento de la marquesina en la barra de estado,
  // con lo que va a pasar al soltar (reemplazar, añadir o quitar).
  function cuentaMarquesina(m) {
    const a = Math.min(m.c1, m.c2), b = Math.max(m.c1, m.c2);
    const t = Math.min(m.f1, m.f2), u = Math.max(m.f1, m.f2);
    return HERR.seleccionarRect(objetos, a, t, b, u).length;
  }
  function avisoMarquesina() {
    if (selModo !== "marquesina" || !marquesina) return;
    const n = cuentaMarquesina(marquesina);
    mostrar("ed-estado ed-aviso", "▭ marquesina: " + n +
      (n === 1 ? " objeto" : " objetos") +
      (marquesinaModo === "add" ? " · se AÑADEN a la selección"
        : marquesinaModo === "quit" ? " · se QUITAN de la selección"
        : " · se REEMPLAZA la selección"));
  }

  /* ============================================================
     FASE 2.19 (§4) — SELECCIÓN RECTANGULAR REAL
     ------------------------------------------------------------
     El ratón ya decide al ARRASTRAR, no al pulsar: el arrastre
     empieza en CUALQUIER celda —vacía o ocupada— y levanta la
     marquesina. Un clic suelto conserva el significado de siempre
     (elegir, añadir con modificador, quitar, ciclo por la pila o
     vaciar), y arrastrar desde una celda cuyo objeto YA está
     elegido sigue moviendo el grupo (§5). La marquesina lleva
     recuento visible de lo que abarca (también lo apilado).
     ============================================================ */
  function iniciarSeleccion(p, e) {
    const pila = pilaDe(p.c, p.f);
    const obj = pila.length ? pila[pila.length - 1] : null;
    const mod = !!(e.shiftKey || e.ctrlKey || e.metaKey);   // FASE 2.17
    selOrigen = p; moverHasta = p;
    selModo = "pendiente"; clicLimpio = true;
    marquesina = { c1: p.c, f1: p.f, c2: p.c, f2: p.f };
    marquesinaModo = (e.ctrlKey || e.metaKey) ? "quit" : (e.shiftKey ? "add" : "new");
    // FASE 2.17: con modificador, clic sobre un ya elegido → QUITARLO
    if (obj && mod && seleccion.some((x) => x.id === obj.id)) selAccion = "quitar";
    else if (obj && seleccion.length === 1 && seleccion[0].id === obj.id && pila.length > 1) selAccion = "ciclo";
    else if (obj && seleccion.some((x) => x.id === obj.id)) selAccion = "mover";
    else if (obj) selAccion = mod ? "anadir" : "elegir";
    else selAccion = mod ? "nada" : "vacio";
    pedirPintar();
  }

  function moverSeleccion(p, e) {
    // FASE 2.19 (§4): el arrastre acaba de empezar → marquesina (o
    // mover el grupo si el arranque era un objeto ya elegido).
    if (selModo === "pendiente" && selOrigen &&
        (p.c !== selOrigen.c || p.f !== selOrigen.f)) {
      if (selAccion === "mover" || selAccion === "ciclo") { selModo = "mover"; moverHasta = p; return; }
      selModo = "marquesina"; clicLimpio = false;           // sigue abajo: rectángulo real
    }
    if (selModo === "marquesina" && marquesina) {
      if (e) {                                   // FASE 2.17: el modificador decide sumar/quitar
        const m = (e.ctrlKey || e.metaKey) ? "quit" : (e.shiftKey ? "add" : "new");
        if (m !== marquesinaModo) { marquesinaModo = m; avisoMarquesina(); pedirPintar(); }
      }
      if (marquesina.c2 !== p.c || marquesina.f2 !== p.f) {
        clicLimpio = false;
        marquesina.c2 = p.c; marquesina.f2 = p.f;
        avisoMarquesina();
        pedirPintar();
      }
    } else if (selModo === "mover") {
      moverHasta = p;
      pedirPintar();
    }
  }

  function finalizarSeleccion(p, e) {
    // FASE 2.19 (§4): clic suelto (sin cambiar de celda) → el
    // significado de siempre; el recuadro no llega a dibujarse.
    if (selModo === "pendiente") {
      const q = selOrigen || p;
      const pila = pilaDe(q.c, q.f);
      const obj = pila.length ? pila[pila.length - 1] : null;
      const acc = selAccion;
      selModo = null; selOrigen = null; moverHasta = null;
      marquesina = null; marquesinaModo = null; selAccion = null; clicLimpio = true;
      if (acc === "ciclo") {
        const sig = obj ? siguienteEn(pila, seleccion[0]) : null;   // FASE 2.9
        if (sig) fijarSeleccion([sig]);
        pedirPintar();
        return;
      }
      if (acc === "quitar") {
        if (obj) fijarSeleccion(seleccion.filter((x) => x.id !== obj.id));
        pedirPintar();
        return;
      }
      if (acc === "anadir") {
        if (obj && !seleccion.some((x) => x.id === obj.id)) fijarSeleccion(seleccion.concat([obj]));
        pedirPintar();
        return;
      }
      if (acc === "elegir") { fijarSeleccion(obj ? [obj] : []); pedirPintar(); return; }
      if (acc === "vacio") {
        if (seleccion.length) fijarSeleccion([]);            // hueco: se vacía, sin errores
        pedirPintar();
        return;
      }
      pedirPintar();                                         // "mover" o "nada": no toca nada
      return;
    }
    if (selModo === "marquesina" && marquesina) {
      if (!clicLimpio) {
        const elegidos = HERR.seleccionarRect(objetos, marquesina.c1, marquesina.f1, p.c, p.f);
        // FASE 2.17: Shift AÑADE al actual, Ctrl/Meta QUITA; sin modificador, reemplaza
        const modo = e ? ((e.ctrlKey || e.metaKey) ? "quit" : (e.shiftKey ? "add" : "new"))
          : (marquesinaModo || "new");
        if (modo === "quit") {
          const fuera = new Set(elegidos.map((o) => o.id));
          fijarSeleccion(seleccion.filter((o) => !fuera.has(o.id)));
        } else if (modo === "add") {
          const ya = new Set(seleccion.map((o) => o.id));
          fijarSeleccion(seleccion.concat(elegidos.filter((o) => !ya.has(o.id))));
        } else {
          fijarSeleccion(elegidos);                           // área vacía = selección vacía
        }
        mostrar("ed-estado ed-bien", "▭ " + elegidos.length +
          (elegidos.length === 1 ? " objeto(s) en la marquesina" : " objetos en la marquesina") +
          (seleccion.length ? " · " + seleccion.length + " elegidos" : ""));
      }
      marquesina = null; marquesinaModo = null; selModo = null;
      selOrigen = null; moverHasta = null; selAccion = null; clicLimpio = true;
      pedirPintar();
      return;
    }
    if (selModo === "mover" && selOrigen) {
      const dc = p.c - selOrigen.c, df = p.f - selOrigen.f;
      if ((dc || df) && seleccion.length) {
        const antes = hist.cuantos();
        hist.ejecutar("mover " + seleccion.length + " objeto(s)", () =>
          HERR.moverVarios(filas, objetos, seleccion, dc, df));
        if (hist.cuantos() === antes) {
          mostrar("ed-estado ed-aviso", "✖ no cabe ahí: hay algo ocupando el destino");
        } else {
          sincronizar();
        }
      }
      selModo = null; selOrigen = null; moverHasta = null;
      marquesina = null; marquesinaModo = null; selAccion = null;
      baseSucia = true;
      refrescarInspector(); pintarLienzo(); actualizarEstado();
    }
  }

  // Mover un objeto a una celda concreta (inspector o API)
  function moverA(nc, nf) {
    const o = seleccion[0];
    if (!o) return false;
    nc = Math.max(0, Math.min(cols - 1, Math.round(Number(nc))));
    nf = Math.max(0, Math.min(filas.length - 1, Math.round(Number(nf))));
    // FASE 2.18 (§3): en Mundo cada celda es UN bloque: si está ocupada
    // por otro, no se mueve (así nunca se pierde un bloque al apilar).
    if (esMundo() && (nc !== o.col || nf !== o.fila) &&
        (filas[nf][nc] || ".") !== "." && (filas[nf][nc] || ".") !== o.simbolo) {
      mostrar("ed-estado ed-aviso", "✖ esa celda está ocupada: en Mundo cada celda es un solo bloque");
      refrescarInspector();
      return false;
    }
    const antes = hist.cuantos();
    hist.ejecutar("mover objeto", () => HERR.moverObjeto(filas, objetos, o, nc, nf));
    if (hist.cuantos() === antes) {
      mostrar("ed-estado ed-aviso", "✖ esa celda está ocupada (y la capa debe estar libre)");
      refrescarInspector();
      return false;
    }
    sincronizar();
    baseSucia = true; refrescarInspector(); pintarLienzo(); actualizarEstado();
    return true;
  }

  function borrarSeleccion() {
    if (!seleccion.length) return false;
    const n = seleccion.length;
    hist.ejecutar("borrar " + n + " objeto(s)", () => {
      seleccion.slice().forEach((o) => HERR.borrarObjeto(filas, objetos, o));
    });
    seleccion = [];
    sincronizar();
    baseSucia = true; refrescarInspector(); pintarLienzo(); actualizarEstado();
    mostrar("ed-estado ed-bien", "🗑 borrados " + n + " objeto(s) · puedes deshacerlo");
    return true;
  }

  function duplicarSeleccion() {
    if (!seleccion.length) return false;
    const originales = seleccion.slice();
    const nuevos = [];
    hist.ejecutar("duplicar " + originales.length + " objeto(s)", () => {
      originales.forEach((o) => {
        const pos = HERR.buscarLibre(filas, o.col, o.fila);
        if (pos) {
          const n = HERR.duplicarObjeto(filas, objetos, o, pos.c, pos.f);
          if (n) nuevos.push(n);
        }
      });
    });
    if (!nuevos.length) { mostrar("ed-estado ed-aviso", "✖ no hay hueco para duplicar"); return false; }
    seleccion = nuevos;
    sincronizar();
    baseSucia = true; refrescarInspector(); pintarLienzo(); actualizarEstado();
    mostrar("ed-estado ed-bien", "＋ duplicados " + nuevos.length + " objeto(s) (ID nuevas)");
    return true;
  }

  function copiarSeleccion() {
    if (!seleccion.length) return false;
    portapapeles = NIV.clonarObjetos(seleccion);
    mostrar("ed-estado ed-bien", "⧉ " + portapapeles.length + " objeto(s) copiados (con sus propiedades)");
    return true;
  }

  function pegarPortapapeles() {
    if (!portapapeles.length) { mostrar("ed-estado ed-aviso", "📋 no hay nada copiado"); return false; }
    const destino = hover && hover.c >= 0 && hover.f >= 0 ? hover
      : { c: Math.floor(cols / 2), f: Math.floor(filas.length / 2) };
    const antes = hist.cuantos();
    let puestos = [];
    let sinCapa = 0;                                   // FASE 2.17: capa oculta/bloqueada
    hist.ejecutar("pegar objetos", () => {
      puestos = HERR.pegarObjetos(filas, objetos, portapapeles, destino.c, destino.f,
        (nc, nf, o) => {
          const ok = capaPermite(nc, nf, o.simbolo) &&
                     // FASE 2.18 (§3): en Mundo no hay apilado: solo celda
                     // libre, y solo símbolos del juego de Mundo
                     (!esMundo() || ((filas[nf][nc] || ".") === "." && SIMS_MUNDO.has(o.simbolo)));
          if (!ok) sinCapa++;
          return ok;
        });
    });
    if (!puestos.length) {
      mostrar("ed-estado ed-aviso", sinCapa
        ? (esMundo()
            ? "✖ no se puede pegar: esas celdas están ocupadas (en Mundo cada celda es un bloque)"
            : "✖ no se puede pegar: la capa de esos objetos está oculta o bloqueada")
        : "✖ no hay hueco libre ahí (prueba en otra celda)");
      return false;
    }
    seleccion = puestos;
    sincronizar();
    baseSucia = true; refrescarInspector(); pintarLienzo(); actualizarEstado();
    mostrar("ed-estado ed-bien", "📋 pegados " + puestos.length + " objeto(s)" +
      (sinCapa ? " · " + sinCapa + " omitidos (capa oculta o bloqueada)" : ""));
    return true;
  }

  // ------------------------------------------------------------
  // FASE 2.17: VOLTEAR la selección (espejo horizontal o vertical)
  // ------------------------------------------------------------
  // Espejo de las celdas dentro del rectángulo del grupo + la
  // propiedad `dir` cuando el objeto es compatible (impul: 0↔2 y
  // 1↔3; cinta: -1↔1 solo en horizontal). Si el destino ya tiene
  // a alguien que NO se mueve, el objeto queda APILADO encima
  // (regla FASE 2.9) y se avisa. Todo en UNA acción de deshacer.
  const VOLTEO_DIR = {
    impul: { h: (v) => (v === 1 ? 3 : v === 3 ? 1 : v),
             v: (v) => (v === 0 ? 2 : v === 2 ? 0 : v) },
    cinta: { h: (v) => (v === -1 ? 1 : v === 1 ? -1 : v), v: null }
  };

  function voltearSeleccion(sentido) {
    if (!seleccion.length) {
      mostrar("ed-estado ed-aviso", "✋ selección vacía: elige objetos antes de voltear");
      return false;
    }
    const h = sentido !== "v";
    let cMin = Infinity, cMax = -Infinity, fMin = Infinity, fMax = -Infinity;
    for (const o of seleccion) {
      if (o.col < cMin) cMin = o.col;
      if (o.col > cMax) cMax = o.col;
      if (o.fila < fMin) fMin = o.fila;
      if (o.fila > fMax) fMax = o.fila;
    }
    const elegidos = new Set(seleccion.map((o) => o.id));
    // ---- FASE 2.18 (§3): MODO MUNDO ----
    // Cada celda es UN bloque (no hay apilado), así que el espejo se
    // calcula sobre una copia del mapa: se vacían las celdas del grupo
    // y se reescriben en su sitio reflejado. Si un destino está ocupado
    // por algo que NO está seleccionado, ese bloque no se mueve.
    if (esMundo()) {
      // celdas que NO pertenecen a la selección: no se pueden pisar
      const mias = new Set(seleccion.map((o) => o.col + "," + o.fila));
      const ajenas = new Set();
      objetos.forEach((o) => {
        const k = o.col + "," + o.fila;
        if (!mias.has(k)) ajenas.add(k);
      });
      const destino = (o) => ({ c: h ? cMin + cMax - o.col : o.col,
                                f: h ? o.fila : fMin + fMax - o.fila });
      const cabe = (p) => p.f >= 0 && p.f < filas.length && p.c >= 0 && p.c < cols &&
                          !ajenas.has(p.c + "," + p.f);
      // Se queda quien no cabe (fuera del mapa o celda ajena) o a quien
      // se le cruzaría el destino con un compañero que también se queda.
      // Se itera hasta que nadie más cambia de idea.
      const queda = new Set();
      seleccion.forEach((o) => { const p = destino(o); if (!cabe(p)) queda.add(o); });
      let hay = true;
      while (hay) {
        hay = false;
        for (const o of seleccion) {
          if (queda.has(o)) continue;
          const p = destino(o);
          if (seleccion.some((x) => x !== o && queda.has(x) && x.col === p.c && x.fila === p.f)) {
            queda.add(o); hay = true;
          }
        }
      }
      const antesM = hist.cuantos();
      let quietos = 0;
      hist.ejecutar("voltear " + (h ? "horizontal" : "vertical"), () => {
        const tmp = filas.map((f) => f.slice());
        seleccion.forEach((o) => { tmp[o.fila][o.col] = "."; });
        seleccion.forEach((o) => {
          const p = destino(o);
          if (queda.has(o)) { tmp[o.fila][o.col] = o.simbolo; return; }   // se queda donde estaba
          tmp[p.f][p.c] = o.simbolo;
          o.col = p.c; o.fila = p.f;
        });
        filas = tmp;
        quietos = queda.size;
      });
      if (hist.cuantos() === antesM) {
        mostrar("ed-estado ed-aviso", "↔ nada que voltear ahí");
        return false;
      }
      sincronizar();
      baseSucia = true; refrescarInspector(); pintarLienzo(); actualizarEstado();
      mostrar("ed-estado ed-bien",
        (h ? "↔" : "↕") + " grupo volteado en " + (h ? "horizontal" : "vertical") +
        (quietos ? " · " + quietos + " celda(s) ocupadas: esos bloques se quedan donde estaban" : ""));
      return true;
    }
    const antes = hist.cuantos();
    let choques = 0, dirs = 0;
    hist.ejecutar("voltear " + (h ? "horizontal" : "vertical"), () => {
      // 1) la dirección no depende de la posición: se voltea primero
      for (const o of seleccion) {
        const fn = VOLTEO_DIR[o.tipo] && VOLTEO_DIR[o.tipo][h ? "h" : "v"];
        if (!fn || !o.propiedades) continue;
        const v = NIV.valorProp(o, "dir");
        const nv = fn(v);
        if (nv !== v) { o.propiedades.dir = nv; dirs++; }
      }
      // 2) espejo de celdas: la base del grupo se mueve primero para
      //    conservar su sitio en la pila del destino
      const movidos = seleccion.slice().sort((a, b) => (a.orden || 0) - (b.orden || 0));
      for (const o of movidos) {
        const nc = h ? cMin + cMax - o.col : o.col;
        const nf = h ? o.fila : fMin + fMax - o.fila;
        const ajenos = objetos.some((x) => x.col === nc && x.fila === nf && !elegidos.has(x.id));
        if (ajenos) choques++;
        HERR.moverObjeto(filas, objetos, o, nc, nf);
      }
    });
    if (hist.cuantos() === antes) {
      mostrar("ed-estado ed-aviso", "↔ nada que voltear ahí");
      return false;
    }
    sincronizar();
    baseSucia = true; refrescarInspector(); pintarLienzo(); actualizarEstado();
    mostrar("ed-estado ed-bien",
      (h ? "↔" : "↕") + " grupo volteado en " + (h ? "horizontal" : "vertical") +
      (dirs ? " · dir de " + dirs + " invertida" : "") +
      (choques ? " · " + choques + " chocaban: se han apilado ENCIMA (ordena a mano si quieres)" : ""));
    return true;
  }

  // ------------------------------------------------------------
  // FASE 2.19 (§5): GIRAR la selección 90° (sentido horario)
  // ------------------------------------------------------------
  // Solo los tipos con una orientación de 4 posiciones (`dir` de 0
  // a 3: 0↑ 1→ 2↓ 3←) se pueden girar; aquí es el bloque impulsor.
  // La cinta solo admite dirección horizontal y el resto no se
  // orienta, así que si ALGUNO de los elegidos no admite el giro NO
  // se cambia NADA: se avisa en vez de dejar el grupo a medias (§5).
  // El rectángulo del grupo gira 90° sobre su centro DENTRO de la
  // cuadrícula y `dir` avanza un paso. Si el giro saldría del mapa
  // tampoco se toca nada; si el destino ya tiene a alguien que no
  // se mueve, se apila ENCIMA (regla 2.9) y se avisa. UNA sola
  // acción de deshacer/rehacer.
  function giraDir4(v) { return ((Math.round(v) % 4) + 4) % 4; }
  function tipoGira(o) {
    const def = NIV.TIPOS_OBJETO[o.tipo];
    const p = def && def.props && def.props.find((x) => x.k === "dir");
    return !!(p && p.min === 0 && p.max === 3);              // 4 direcciones reales
  }

  function girarSeleccion() {
    if (!seleccion.length) {
      mostrar("ed-estado ed-aviso", "✋ selección vacía: elige objetos antes de girar");
      return false;
    }
    const malos = seleccion.filter((o) => !tipoGira(o));
    if (malos.length) {
      const tipos = Array.from(new Set(malos.map((o) => NIV.nombreDe(o) || o.tipo)));
      mostrar("ed-estado ed-aviso", "✖ " + malos.length + " de " + seleccion.length +
        " objeto(s) no se pueden girar (" + tipos.join(", ") + ") · NO se ha cambiado nada");
      return false;
    }
    let cMin = Infinity, cMax = -Infinity, fMin = Infinity, fMax = -Infinity;
    for (const o of seleccion) {
      if (o.col < cMin) cMin = o.col;
      if (o.col > cMax) cMax = o.col;
      if (o.fila < fMin) fMin = o.fila;
      if (o.fila > fMax) fMax = o.fila;
    }
    // 90° horario sobre el centro del rectángulo (siempre celdas enteras)
    const destino = (o) => ({ c: cMin + (fMax - o.fila), f: fMin + (o.col - cMin) });
    // Fuera del mapa: no se toca NADA (así no hay cambios a medias)
    const fuera = seleccion.filter((o) => { const p = destino(o);
      return p.c < 0 || p.c >= cols || p.f < 0 || p.f >= filas.length; });
    if (fuera.length) {
      mostrar("ed-estado ed-aviso", "✖ el giro saldría del mapa (" + fuera.length +
        " celda(s)) · muévelo hacia el centro y vuelve a girar");
      return false;
    }
    const elegidos = new Set(seleccion.map((o) => o.id));

    // ---- FASE 2.18 (§3): MODO MUNDO (una celda = un bloque) ----
    if (esMundo()) {
      const mias = new Set(seleccion.map((o) => o.col + "," + o.fila));
      const ajenas = new Set();
      objetos.forEach((o) => { const k = o.col + "," + o.fila; if (!mias.has(k)) ajenas.add(k); });
      const cabe = (p) => p.c >= 0 && p.c < cols && p.f >= 0 && p.f < filas.length &&
                          !ajenas.has(p.c + "," + p.f);
      const queda = new Set();
      seleccion.forEach((o) => { const p = destino(o); if (!cabe(p)) queda.add(o); });
      let hay = true;
      while (hay) {
        hay = false;
        for (const o of seleccion) {
          if (queda.has(o)) continue;
          const p = destino(o);
          if (seleccion.some((x) => x !== o && queda.has(x) && x.col === p.c && x.fila === p.f)) {
            queda.add(o); hay = true;
          }
        }
      }
      const antesM = hist.cuantos();
      let quietos = 0;
      hist.ejecutar("girar 90°", () => {
        const tmp = filas.map((f) => f.slice());
        seleccion.forEach((o) => { tmp[o.fila][o.col] = "."; });
        seleccion.forEach((o) => {
          const p = destino(o);
          if (queda.has(o)) { tmp[o.fila][o.col] = o.simbolo; return; }
          tmp[p.f][p.c] = o.simbolo;
          o.col = p.c; o.fila = p.f;
        });
        filas = tmp;
        quietos = queda.size;
      });
      if (hist.cuantos() === antesM) {
        mostrar("ed-estado ed-aviso", "⟳ nada que girar ahí");
        return false;
      }
      sincronizar();
      baseSucia = true; refrescarInspector(); pintarLienzo(); actualizarEstado();
      mostrar("ed-estado ed-bien", "⟳ grupo girado 90°" +
        (quietos ? " · " + quietos + " celda(s) ocupadas: esos bloques se quedan donde estaban" : ""));
      return true;
    }

    const antes = hist.cuantos();
    let choques = 0, dirs = 0;
    hist.ejecutar("girar 90°", () => {
      // 1) la orientación no depende de la posición: se gira primero
      for (const o of seleccion) {
        const v = NIV.valorProp(o, "dir");
        const nv = giraDir4(v + 1);                          // 90° = un paso más
        if (nv !== v) { o.propiedades = o.propiedades || {}; o.propiedades.dir = nv; dirs++; }
      }
      // 2) celdas: la base del grupo se mueve primero para conservar
      //    su sitio en la pila del destino (misma regla que voltear)
      const movidos = seleccion.slice().sort((a, b) => (a.orden || 0) - (b.orden || 0));
      for (const o of movidos) {
        const p = destino(o);
        const ajenos = objetos.some((x) => x.col === p.c && x.fila === p.f && !elegidos.has(x.id));
        if (ajenos) choques++;
        HERR.moverObjeto(filas, objetos, o, p.c, p.f);
      }
    });
    if (hist.cuantos() === antes) {
      mostrar("ed-estado ed-aviso", "⟳ nada que girar ahí");
      return false;
    }
    sincronizar();
    baseSucia = true; refrescarInspector(); pintarLienzo(); actualizarEstado();
    mostrar("ed-estado ed-bien", "⟳ grupo girado 90° (horario)" +
      (dirs ? " · dir de " + dirs + " girada" : "") +
      (choques ? " · " + choques + " chocaban: se han apilado ENCIMA (ordena a mano si quieres)" : ""));
    return true;
  }

  // ------------------------------------------------------------
  // ETAPA 10: CAPAS (ocultar / bloquear / reordenar)
  // ------------------------------------------------------------
  function refrescarCapas() {
    const caja = document.getElementById("ed-capas");
    if (!caja || !NIV) return;
    caja.innerHTML = "";
    ordenCapas.forEach((id, i) => {
      const d = NIV.CAPAS.find((c) => c.id === id);
      if (!d) return;
      const filaEl = document.createElement("div");
      filaEl.className = "ed-capa" + (ocultas.has(id) ? " off" : "") + (bloqueadas.has(id) ? " lock" : "");
      filaEl.dataset.capa = id;
      filaEl.innerHTML =
        '<button type="button" data-acc="ojo" data-capa="' + id + '" class="' + (ocultas.has(id) ? "" : "on") +
          '" title="Mostrar / ocultar la capa">' + (ocultas.has(id) ? "○" : "●") + "</button>" +
        '<button type="button" data-acc="cand" data-capa="' + id + '" class="' + (bloqueadas.has(id) ? "on" : "") +
          '" title="Bloquear / desbloquear la edición">' + (bloqueadas.has(id) ? "■" : "□") + "</button>" +
        '<span class="nom">' + d.nombre +
          (d.simbolos.length ? " <code>" + d.simbolos.join("") + "</code>" : " <i>(visual)</i>") + "</span>" +
        '<span class="ed-capas-orden">' +
          '<button type="button" data-acc="subir" data-capa="' + id + '" title="Subir la capa"' +
            (i === 0 ? " disabled" : "") + ">▲</button>" +
          '<button type="button" data-acc="bajar" data-capa="' + id + '" title="Bajar la capa"' +
            (i === ordenCapas.length - 1 ? " disabled" : "") + ">▼</button>" +
        "</span>";
      caja.appendChild(filaEl);
    });
  }

  function accionCapa(acc, id) {
    if (acc === "ojo") { ocultas.has(id) ? ocultas.delete(id) : ocultas.add(id); }
    else if (acc === "cand") { bloqueadas.has(id) ? bloqueadas.delete(id) : bloqueadas.add(id); }
    else if (acc === "subir" || acc === "bajar") {
      const i = ordenCapas.indexOf(id);
      const j = acc === "subir" ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= ordenCapas.length) return;
      const n = ordenCapas.slice();
      const tmp = n[i]; n[i] = n[j]; n[j] = tmp;
      ordenCapas = n;
    } else return;
    baseSucia = true;
    refrescarCapas(); pintarLienzo(); actualizarEstado();
  }

  // ------------------------------------------------------------
  // ETAPA 10: INSPECTOR (propiedades reales de cada objeto)
  // ------------------------------------------------------------
  function contarSimbolo(s) { return serializar().join("").split(s).length - 1; }

  // FASE 2.9: reordenar un objeto dentro de su celda.
  // Solo toca el campo `orden` (dibujo): ni la física ni las
  // propiedades ni la colisión se enteran. Todo es deshacible.
  function reordenarObjeto(o, accion) {
    if (!NIV || !o) return false;
    const antes = hist.cuantos();
    hist.ejecutar("orden " + accion + " de " + o.id, () => {
      if (!NIV.reordenar(nivel(), o, accion)) return;
      sincronizar();
    });
    if (hist.cuantos() === antes) {
      mostrar("ed-estado ed-aviso", "✖ no hay más sitio en esa dirección");
      refrescarInspector();
      return false;
    }
    baseSucia = true; refrescarInspector(); pintarLienzo(); actualizarEstado();
    mostrar("ed-estado ed-bien", "↕ " + accion + " · " + o.id + " (solo dibujo)");
    return true;
  }
  function reordenarSeleccion(accion) {
    if (!seleccion.length) return false;
    return reordenarObjeto(seleccion[0], accion);
  }

  function refrescarInspector() {
    if (!esMundo()) refrescarCatalogo();           // FASE 2.12.3: props avanzadas
    const caja = document.getElementById("ed-inspector");
    if (!caja || !NIV) return;
    ultimosObjs = objetos.length;            // deja constancia de lo que
    ultimosSel = seleccion.length;           // queda reflejado en el panel
    if (!seleccion.length) {
      // FASE 2.18 (§3): en Mundo no hay puzles ni capas: resumen directo
      if (esMundo()) {
        caja.innerHTML =
          '<p class="ed-mini">Ningún objeto seleccionado. Elige la herramienta <b>Selección</b> (V) y haz clic ' +
          "sobre un bloque, una moneda, un enemigo, la princesa…</p>" +
          '<p class="ed-mini">Nivel: <b>' + cols + "×" + filas.length + "</b> · bloques en el mapa: <b>" +
          objetos.length + "</b></p>";
        return;
      }
      const est = NIV.estadisticas(nivel());
      caja.innerHTML =
        '<p class="ed-mini">Ningún objeto seleccionado. Elige la herramienta <b>Selección</b> (V) y haz clic ' +
        "sobre un enemigo, un punto, una placa, el jefe…</p>" +
        '<p class="ed-mini">Nivel: <b>' + cols + "×" + filas.length + "</b> · objetos en el mapa: <b>" +
        est.objs + "</b></p>" +
        '<p class="ed-mini">Puzles: circuito 1 — <b>' + contarSimbolo("X") + "</b> placa(s), " +
        contarSimbolo("G") + " compuerta(s), " + contarSimbolo("D") + " puerta(s) · circuito 2 — <b>" +
        contarSimbolo("x") + "</b> placa(s), " + contarSimbolo("g") + " compuerta(s), " +
        contarSimbolo("d") + " puerta(s)</p>";
      return;
    }
    const o = seleccion[0];
    const t = NIV.TIPOS_OBJETO[o.tipo] || { props: [] };
    let h = "";
    if (seleccion.length > 1) {
      h += '<p class="ed-mini"><b>' + seleccion.length +
        "</b> objetos seleccionados. El inspector edita el primero; mover/duplicar/borrar actúan sobre todos.</p>";
    }
    h += '<div class="ed-campo2"><label>ID</label><span class="ed-ins-id">' + o.id + "</span></div>";
    h += '<div class="ed-campo2"><label>Tipo</label><span class="ed-fijo">' +
      (esMundo() ? "Bloque de Mundo" : NIV.nombreDe(o)) + "</span></div>";
    h += '<div class="ed-campo2"><label>Símbolo</label><span class="ed-fijo">' + o.simbolo + "</span></div>";
    // ---- FASE 2.9: ORDEN VISUAL (solo dibujo; nada de física) ----
    const pila = NIV.pilaEn(nivel(), o.col, o.fila);
    const iOrd = pila.findIndex((x) => x.id === o.id);
    const nPila = pila.length;
    const sitio = nPila < 2 ? "único en la celda"
      : (iOrd === nPila - 1 ? "encima de todo" : iOrd === 0 ? "al fondo" : "en medio");
    h += '<div class="ed-campo2"><label>Orden</label><span class="ed-fijo">' +
      (iOrd < 0 ? "—" : (iOrd + 1) + "/" + nPila + " · " + sitio) + "</span></div>";
    h += '<div class="ed-campo2"><label>Capa</label><span class="ed-fijo">' +
      (esMundo() ? "mundo" : (NIV.capaDe(o.simbolo) || "—")) + "</span></div>";
    h += '<div class="ed-campo2"><label>Columna</label><input type="number" id="ed-ins-col" min="0" max="' +
      (cols - 1) + '" value="' + o.col + '"></div>';
    h += '<div class="ed-campo2"><label>Fila</label><input type="number" id="ed-ins-fila" min="0" max="' +
      (filas.length - 1) + '" value="' + o.fila + '"></div>';
    (t.props || []).forEach((p) => {
      const v = NIV.valorProp(o, p.k);
      if (p.tipo === "lista") {
        // FASE 2.5: desplegable (p. ej. el tipo de enemigo)
        const ops = (typeof p.opciones === "function" ? p.opciones(o) : (p.opciones || []));
        h += '<div class="ed-campo2"><label>' + p.n + '</label><select data-prop="' + p.k +
          '" title="Se aplica al probar el nivel">' + ops.map((op) =>
            '<option value="' + String(op.v).replace(/"/g, "&quot;") + '"' +
            (String(v) === String(op.v) ? " selected" : "") + ">" +
            String(op.t).replace(/</g, "&lt;") + "</option>").join("") + "</select></div>";
      } else {
        h += '<div class="ed-campo2"><label>' + p.n + '</label><input type="number" data-prop="' + p.k +
          '" step="' + (p.paso || 1) + '" min="' + (p.min || 0) +
          // FASE 2.12.3: las propiedades con LÍMITE llevan su tope
          (p.max !== undefined ? '" max="' + p.max : "") +
          '" value="' + v + '" title="Se aplica al probar el nivel"></div>';
      }
    });
    const con = esMundo() ? null : NIV.conexionesDe(nivel(), o);   // FASE 2.18 (§3): Mundo no tiene circuitos
    if (con) {
      h += '<p class="ed-mini">Circuito ' + con.circuito + ": <b>" + con.placas.length + "</b> placa(s) → <b>" +
        con.compuertas.length + "</b> compuerta(s) y <b>" + con.puertas.length + "</b> puerta(s)</p>";
    }
    // ---- FASE 2.9: botones de ORDEN VISUAL (solo cambia el dibujo) ----
    if (nPila > 1) {
      h += '<div class="ed-fila-btn" id="ed-ord-btns">' +
        '<button type="button" class="ed-btn" data-ord="fondo" title="Enviar al fondo de la pila">⇤ Fondo</button>' +
        '<button type="button" class="ed-btn" data-ord="bajar" title="Bajar un nivel de dibujo">▼ Bajar</button>' +
        '<button type="button" class="ed-btn" data-ord="subir" title="Subir un nivel de dibujo">▲ Subir</button>' +
        '<button type="button" class="ed-btn" data-ord="frente" title="Traer al frente de la pila">⇥ Frente</button>' +
        "</div>";
    }
    if (!esMundo()) {
      h += '<p class="ed-mini">El orden es SOLO visual: no cambia la colisión, ' +
        "la recogida ni las propiedades (ocultar una moneda no la borra ni la desactiva).</p>";
    }
    if (t.info) { const i = t.info(o); if (i) h += '<p class="ed-mini">' + i + "</p>"; }
    if ((t.props || []).length) {
      h += '<p class="ed-mini">Las propiedades se guardan con el proyecto y el motor las aplica al probar.</p>';
    }
    caja.innerHTML = h;

    // FASE 2.9: botones de orden visual → comando de historial
    caja.querySelectorAll("[data-ord]").forEach((b) =>
      b.addEventListener("click", () => reordenarSeleccion(b.dataset.ord)));

    const inC = caja.querySelector("#ed-ins-col"), inF = caja.querySelector("#ed-ins-fila");
    if (inC) inC.addEventListener("change", () => moverA(Number(inC.value), o.fila));
    if (inF) inF.addEventListener("change", () => moverA(o.col, Number(inF.value)));
    caja.querySelectorAll("[data-prop]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const k = inp.dataset.prop;
        const esLista = inp.tagName === "SELECT";          // FASE 2.5: desplegable
        let val = esLista ? String(inp.value) : Number(inp.value);
        if (!esLista && !isFinite(val)) { refrescarInspector(); return; }
        // FASE 2.13: recorte a los LÍMITES de la ficha de la
        // propiedad (si la tiene): el valor guardado nunca sale
        // fuera de rango (el motor también recorta, por si acaso).
        if (!esLista) {
          const defs = ((NIV.TIPOS_OBJETO[o.tipo] || {}).props) || [];
          const d = defs.find((x) => x.k === k);
          if (d && (d.min !== undefined || d.max !== undefined)) {
            const lo = d.min !== undefined ? d.min : -Infinity;
            const hi = d.max !== undefined ? d.max : Infinity;
            const rec = Math.max(lo, Math.min(hi, val));
            if (rec !== val) { val = rec; inp.value = String(rec); }
          }
        }
        const porDefecto = esLista && val === "";          // «según símbolo»: no se guarda
        hist.ejecutar("cambiar " + k + " de " + o.id, () => {
          seleccion.filter((x) => x.tipo === o.tipo).forEach((x) => {
            x.propiedades = x.propiedades || {};
            if (porDefecto) delete x.propiedades[k];
            else x.propiedades[k] = val;
          });
        });
        baseSucia = true; pintarLienzo(); actualizarEstado();
        mostrar("ed-estado ed-bien", "✎ " + k + " = " +
                (porDefecto ? "(por defecto)" : val) + " en " + o.id);
        if (esLista) refrescarInspector();                 // cambia el nombre del tipo
      });
    });
  }

  // ------------------------------------------------------------
  // ETAPA 10: ESTADÍSTICAS (y estado del proyecto)
  // ------------------------------------------------------------
  function refrescarStats() {
    const el = document.getElementById("ed-stats");
    if (!el || !NIV) return;
    const e = NIV.estadisticas(nivel());
    const partes = Object.keys(e.porTipo).sort().map((k) =>
      (NIV.TIPOS_OBJETO[k] ? NIV.TIPOS_OBJETO[k].nombre : k) + ": " + e.porTipo[k]);
    el.innerHTML =
      "<div>Mapa: <b>" + cols + "×" + filas.length + "</b> · celdas ocupadas: <b>" + e.celdas + "</b></div>" +
      "<div>Objetos: <b>" + e.objs + "</b>" + (partes.length ? " (" + partes.join(", ") + ")" : "") +
        (e.extras ? " · superpuestos: <b>" + e.extras + "</b>" : "") + "</div>" +
      "<div>Coleccionables: <b>" + e.coleccionables + "</b> · enemigos: <b>" + e.enemigos +
        "</b> · mecanismos: <b>" + e.mecanismos + "</b></div>" +
      (esMundo()
        ? "<div>Nivel <b>" + niv + "</b> — " +
            (esOriginal(niv) ? "oficial (solo lectura: guardar crea una copia)" : "propio ✓") + "</div>" +
          "<div>Borrador de este nivel: — (los borradores son del Bosque)</div>"
        : "<div>Proyecto <b>" + (nombreProyecto || "(sin nombre)") + "</b> — " +
            (exportado ? "guardado ✓" : "sin exportar") + "</div>" +
          "<div>Borrador de este nivel: " + (GUARD && GUARD.leerBorrador(niv) ? "hay ✓" : "—") + "</div>");
    refrescarSistemas();                       // FASE 2.9: panel de los 7 sistemas
  }

  /* ============================================================
     FASE 2.9 — INTEGRACIÓN DE LOS 7 SISTEMAS EN EL EDITOR
     ------------------------------------------------------------
     Nada de catálogos ni sistemas paralelos: aquí solo se
     REUTILIZAN las APIs que cada módulo ya expone (resumen(),
     informe(), claves(), TIPOS…). Si un módulo no está cargado,
     su línea sale como «—» sin romper nada.
     ============================================================ */
  function sistemas() {
    const r = {};
    const llama = (fn) => { try { return fn(); } catch (e) { return null; } };
    const SK = window.BOSQUE_SKINS;
    r.skins = (SK && SK.resumen) ? llama(SK.resumen) : null;
    const AS = window.BOSQUE_ASSETS;
    r.assets = (AS && AS.resumen) ? llama(AS.resumen) : null;
    r.assetsInforme = (AS && AS.informe) ? (llama(AS.informe) || "") : "";
    const AN = window.BOSQUE_ANIM;
    r.anim = (AN && AN.resumen) ? llama(AN.resumen) : null;
    const EN = window.BOSQUE_ENEMIGOS;
    r.enemigos = (EN && EN.TIPOS) ? { tipos: Object.keys(EN.TIPOS).length } : null;
    const JB = window.BOSQUE_JEFE;
    r.jefe = (JB && JB.claves) ? llama(() => ({ jefes: JB.claves().length })) : null;
    const EF = window.BOSQUE_EFECTOS;
    r.efectos = (EF && EF.resumen) ? llama(EF.resumen) : null;
    const BI = window.BOSQUE_BIOMAS;
    r.biomas = (BI && BI.resumen) ? llama(BI.resumen) : null;
    return r;
  }

  function refrescarSistemas() {
    const el = document.getElementById("ed-sistemas");
    if (!el) return;
    const s = sistemas();
    const num = (o, k, suf) => (o && typeof o[k] === "number") ? o[k] + (suf || "") : "—";
    const filas = [
      ["Skins (2.1)", s.skins ? num(s.skins, "familias", " familias") + " · " +
        num(s.skins, "oficiales", " oficiales") + " · " + num(s.skins, "custom", " propias") : "—"],
      ["Recursos (2.2)", s.assets ? num(s.assets, "total", " PNG") + " · " +
        num(s.assets, "bytes", " B") + " · modo " + (s.assets.modo || "?") : "—"],
      ["Animación (2.3)", s.anim ? num(s.anim, "estados", " estados") + " · " +
        num(s.anim, "configuradas", " configuradas") : "—"],
      ["Enemigos (2.5)", s.enemigos ? num(s.enemigos, "tipos", " tipos") : "—"],
      ["Jefes (2.6)", s.jefe ? num(s.jefe, "jefes", " jefes") : "—"],
      ["Efectos (2.7)", s.efectos ? num(s.efectos, "catalogo", " efectos") + " · " +
        num(s.efectos, "particulas", " partículas") : "—"],
      ["Biomas (2.8)", s.biomas ? num(s.biomas, "biomas", " biomas") + " · " +
        num(s.biomas, "animados", " animados") : "—"]
    ];
    el.innerHTML = filas.map((x) =>
      '<div class="ed-campo2"><label>' + x[0] + '</label><span class="ed-fijo">' + x[1] + "</span></div>").join("") +
      (s.assetsInforme ? '<p class="ed-mini">' + s.assetsInforme + "</p>" : "");
  }
  // ------------------------------------------------------------
  // FASE 2.11.1 — GESTIÓN DE NIVELES (crear, renombrar, duplicar…)
  // ------------------------------------------------------------
  // · Los 6 niveles OFICIALES (y la escena 0) están protegidos:
  //   aquí solo se leen; la gestión trabaja sobre los niveles
  //   CREADOS por el usuario (CFG.bosque.nivelesUsuario, n ≥ 7).
  // · Cada nivel guarda por sí solo su mapa, objetos, capas, tema
  //   y capa de oscuridad: cambiar de nivel no pierde nada.
  // · El documento en curso se recoge al salir («docs») y se
  //   restaura al volver, además de guardarse en localStorage.
  const docs = new Map();                 // n → documento pendiente de ese nivel
  // FASE 2.18 (§3): las claves llevan el MODO, así un nivel 1 del
  // Bosque y un nivel 1 de Mundo nunca comparten documento.
  function docKey(n) { return modo + ":" + n; }

  function snapDoc() {
    return { m: serializar(), o: NIV.clonarObjetos(objetos),
             os: capaActiva(), orden: ordenCapas.slice() };
  }

  function siguienteN() {
    // FASE 2.18 (§3): en Mundo los oficiales ocupan 0..2 (nunca se
    // reutilizan sus números) y los propios siguen a partir de 3.
    let m = esMundo() ? (oficialesMundo().length - 1) : 6;
    if (!esMundo()) (CFG.bosque.niveles || []).forEach((x) => { m = Math.max(m, Number(x.n) || 0); });
    leerPropios().forEach((x) => { m = Math.max(m, Number(x.n) || 0); });
    return m + 1;
  }

  // La lista COMPLETA de niveles para el selector y el panel
  function listaNiveles() {
    if (esMundo()) {
      const out = oficialesMundo().map((x, i) =>
        ({ n: i, nombre: x.nombre || ("Nivel " + (i + 1)), original: true, tema: x.tema }));
      mundoPropios.forEach((x) =>
        out.push({ n: Number(x.n), nombre: x.nombre || ("Nivel " + x.n), original: false, tema: x.tema }));
      return out.sort((a, b) => a.n - b.n);
    }
    const out2 = [{ n: 0, nombre: CFG.bosque.escenaPrueba ? (CFG.bosque.escenaPrueba.nombre || "Escena de prueba") : "Escena de prueba",
                   original: true }];
    (CFG.bosque.niveles || []).forEach((x) =>
      out2.push({ n: x.n, nombre: x.nombre || ("Nivel " + x.n), original: true, tema: x.tema, jefe: !!x.jefe }));
    leerPropios().forEach((x) =>
      out2.push({ n: x.n, nombre: x.nombre || ("Nivel " + x.n), original: false, tema: x.tema, jefe: !!x.jefe }));
    return out2.sort((a, b) => a.n - b.n);
  }

  function etiquetaNivel(x) {
    // FASE 2.18 (§3): en Mundo no hay escena 0 ni jefes: solo oficial/propio
    if (esMundo()) {
      return (x.original ? "Nivel " + x.n + " — " : "＋ Nivel " + x.n + " — ") + x.nombre;
    }
    if (x.n === 0) return "🧪 " + x.nombre;
    const pre = x.jefe ? "★ Nivel " + x.n + " — " : (x.original ? "Nivel " + x.n + " — " : "＋ Nivel " + x.n + " — ");
    return pre + x.nombre;
  }

  // Navegación: al salir se guarda el documento en SU nivel
  function irANivel(n) {
    n = Number(n);
    if (!isFinite(n)) return false;
    if (n === niv) { if (selNiv) selNiv.value = String(niv); return true; }
    sincronizarNivelPropio();                 // el nivel propio queda al día al salir
    docs.set(docKey(niv), snapDoc());         // guardado independiente por nivel
    niv = n;
    if (selNiv) selNiv.value = String(niv);
    cargar(docs.get(docKey(niv)) || null);
    refrescarListaNiveles();
    return true;
  }

  // Sincroniza el documento en curso con su propio nivel (nunca
  // con los 6 oficiales: esos solo se tocan con «▶ Probar»).
  function sincronizarNivelPropio() {
    if (esOriginal(niv)) return false;
    const d = buscarDef(niv);
    if (!d) return false;
    d.mapa = serializar();
    // FASE 2.18 (§3): los niveles de Mundo guardan SOLO su mapa
    // (capas, objetos y oscuridad son del Bosque).
    if (!esMundo()) {
      d.objetos = NIV.clonarObjetos(objetos);
      d.capas = ordenCapas.slice();
      const cap = capaActiva();
      if (cap) d.oscuridad = cap; else delete d.oscuridad;
    }
    if (!esOriginal(niv)) guardarNiveles();
    return true;
  }
  function guardarNiveles() {
    // FASE 2.18 (§3): los niveles propios de Mundo viven en SU clave
    if (esMundo()) { guardarMundoPropios(mundoPropios); return; }
    if (GUARD) GUARD.guardarNivelesUsuario(leerPropios());
  }

  function mapaVacio() {
    const fs = [];
    for (let i = 0; i < FILAS; i++) fs.push(".".repeat(40));
    return fs;
  }

  // Crear un nivel nuevo (vacío) con nombre ya al crearlo
  function crearNivel(nombre) {
    const n = siguienteN();
    const nm = String(nombre == null ? "" : nombre).trim() || ("Nivel " + n);
    listaPropia().push({ n: n, nombre: nm, tema: "", mapa: mapaVacio() });
    guardarNiveles();
    docs.delete(docKey(n));
    refrescarListaNiveles();
    irANivel(n);
    mostrar("ed-estado ed-bien", "＋ nivel «" + nm + "» creado (Nivel " + n + ") · " + cols + "×" + filas.length);
    return n;
  }

  // El contenido COMPLETO de un nivel, sea el actual, un oficial o uno propio
  function docNivel(n) {
    n = Number(n);
    const d = buscarDef(n);
    if (n === niv && d) {
      return { nombre: d.nombre, tema: d.tema, jefe: d.jefe,
               mapa: serializar(), objetos: NIV.clonarObjetos(objetos),
               capas: ordenCapas.slice(), oscuridad: capaActiva() };
    }
    const s = docs.get(docKey(n));
    if (s && d) {
      return { nombre: d.nombre, tema: d.tema, jefe: d.jefe,
               mapa: s.m.slice(), objetos: NIV.clonarObjetos(s.o),
               capas: s.orden.slice(), oscuridad: s.os };
    }
    if (!d) return null;
    return { nombre: d.nombre, tema: d.tema, jefe: d.jefe,
             mapa: (d.mapa || []).slice(),
             objetos: d.objetos ? NIV.clonarObjetos(d.objetos) : null,
             capas: (Array.isArray(d.capas) && d.capas.length) ? d.capas.slice() : null,
             oscuridad: d.oscuridad ? NIV.copiarOscuridad(d.oscuridad) : null };
  }

  // Duplicar un nivel existente como plantilla (el original no cambia)
  function duplicarNivel(nOrigen, nombre) {
    const orig = nOrigen == null ? niv : Number(nOrigen);
    const src = docNivel(orig);
    if (!src || !src.mapa || !src.mapa.length) return 0;
    const n = siguienteN();
    const nm = String(nombre == null ? "" : nombre).trim() ||
               ("Copia de " + (src.nombre || ("nivel " + orig)));
    const lvl = { n: n, nombre: nm, mapa: src.mapa.slice() };
    if (src.tema) lvl.tema = src.tema;
    if (src.jefe && !esMundo()) lvl.jefe = true;
    // FASE 2.18 (§3): un nivel de Mundo guarda SOLO mapa, nombre y tema
    if (!esMundo() && src.objetos && src.objetos.length) lvl.objetos = NIV.clonarObjetos(src.objetos);
    if (!esMundo() && src.capas) lvl.capas = src.capas.slice();
    if (!esMundo() && src.oscuridad) lvl.oscuridad = NIV.copiarOscuridad(src.oscuridad);
    listaPropia().push(lvl);
    guardarNiveles();
    docs.delete(docKey(n));
    refrescarListaNiveles();
    irANivel(n);
    mostrar("ed-estado ed-bien", "⧉ nivel " + orig + " duplicado → Nivel " + n + " «" + nm + "»");
    return n;
  }

  // Renombrar (solo niveles propios: los oficiales están protegidos)
  function renombrarNivel(n, nombre) {
    n = Number(n);
    if (esOriginal(n)) return false;
    const d = buscarDef(n);
    const nm = String(nombre == null ? "" : nombre).trim();
    if (!d || !nm) return false;
    d.nombre = nm.slice(0, 60);
    if (!esOriginal(n)) guardarNiveles();      // FASE 2.18: vale también para los propios de Mundo
    refrescarListaNiveles();
    mostrar("ed-estado ed-bien", "✎ nivel " + n + " renombrado a «" + d.nombre + "»");
    return true;
  }

  // Borrar un nivel propio (nunca uno oficial)
  function borrarNivel(n) {
    n = Number(n);
    if (esOriginal(n)) return false;
    const lista = listaPropia();
    const i = lista.findIndex((x) => x.n === n);
    if (i < 0) return false;
    lista.splice(i, 1);
    guardarNiveles();
    docs.delete(docKey(n));
    if (!esMundo() && GUARD) GUARD.borrarBorrador(n);     // FASE 2.18: los borradores son del Bosque
    if (niv === n) {
      niv = esMundo() ? 0 : 1;
      if (selNiv) selNiv.value = String(niv);
      cargar(null);
    }
    refrescarListaNiveles();
    mostrar("ed-estado ed-bien", "🗑 nivel " + n + " borrado");
    return true;
  }

  // Refresca el selector Y el panel de lista de niveles
  function refrescarListaNiveles() {
    const lista = listaNiveles();
    if (selNiv) {
      const actual = String(niv);
      selNiv.textContent = "";
      lista.forEach((x) => selNiv.appendChild(new Option(etiquetaNivel(x), String(x.n))));
      selNiv.value = lista.some((x) => String(x.n) === actual) ? actual : "0";
    }
    const caja = document.getElementById("ed-niv-lista");
    if (!caja) return;
    caja.textContent = "";
    lista.forEach((x) => {
      const fila = document.createElement("div");
      fila.className = "ed-niv-fila";
      fila.dataset.n = String(x.n);
      const num = document.createElement("span");
      num.className = "ed-niv-num";
      num.textContent = String(x.n);
      const nom = document.createElement("input");
      nom.type = "text"; nom.className = "ed-niv-nom"; nom.value = x.nombre;
      nom.dataset.n = String(x.n);
      nom.disabled = x.original;
      nom.title = x.original
        ? (esMundo() ? "Los niveles oficiales de Mundo no se pueden renombrar"
                     : "Los niveles oficiales (0-6) no se pueden renombrar")
        : "Nombre del nivel " + x.n + " (pulsa Intro para guardar)";
      nom.addEventListener("change", () => { renombrarNivel(Number(nom.dataset.n), nom.value); });
      fila.appendChild(num); fila.appendChild(nom);
      const ir = document.createElement("button");
      ir.type = "button"; ir.className = "ed-btn"; ir.dataset.acc = "ir"; ir.dataset.n = String(x.n);
      ir.textContent = "Ir"; ir.title = "Editar este nivel";
      fila.appendChild(ir);
      if (!x.original) {
        const dup = document.createElement("button");
        dup.type = "button"; dup.className = "ed-btn"; dup.dataset.acc = "dup"; dup.dataset.n = String(x.n);
        dup.textContent = "⧉"; dup.title = "Duplicar este nivel como plantilla";
        fila.appendChild(dup);
        const del = document.createElement("button");
        del.type = "button"; del.className = "ed-btn ed-peligro"; del.dataset.acc = "del"; del.dataset.n = String(x.n);
        del.textContent = "🗑"; del.title = "Borrar este nivel";
        fila.appendChild(del);
      } else {
        const av = document.createElement("span");
        av.className = "ed-niv-candado";
        av.textContent = "oficial";
        av.title = "Nivel oficial: se puede editar su mapa, pero la gestión no lo toca";
        fila.appendChild(av);
      }
      caja.appendChild(fila);
    });
    const cuantos = document.getElementById("ed-niv-cuenta");
    if (cuantos) {
      const np = leerPropios().length;
      cuantos.textContent = (esMundo() ? oficialesMundo().length : (6 + 1)) + " oficiales · " + np + " propios";
    }
  }

  // ------------------------------------------------------------
  // FASE 2.18 (§3) — UN SOLO EDITOR PARA DOS JUEGOS
  // ------------------------------------------------------------
  // «Bosque» (por defecto, tal siempre) y «Nuestro Mundo». El
  // cambio es del TODO reversible: cada modo guarda sus documentos
  // aparte (docKey) y al volver el Bosque queda idéntico a como se
  // dejó. Los 3 niveles oficiales de Mundo solo se LEEN.
  const ultimosN = { bosque: 1, mundo: 0 };   // último nivel visitado en cada modo

  // Muestra/oculta lo que SOLO existe en el Bosque (catálogo, capas,
  // oscuridad, sistemas y el proyecto JSON). Niveles, Inspector,
  // Estadísticas y el lienzo son de los dos modos.
  function aplicarModoUI() {
    const m = esMundo();
    const oculta = (ids, si) => ids.forEach((id) => {
      const e = document.getElementById(id);
      if (e) e.hidden = si;
    });
    oculta(["ed-h3-cat", "ed-cat", "ed-h3-osc", "ed-oscuridad",
            "ed-h3-capas", "ed-capas", "ed-h3-sistemas", "ed-sistemas",
            "ed-h3-proy", "ed-proy-salida", "ed-proy-acciones",
            "ed-export", "ed-import", "ed-config"], m);
    const g = document.getElementById("ed-guardar");
    if (g) {
      g.title = m ? "Guardar el NIVEL en este navegador (los oficiales se protegen creando una copia)"
                  : "Guardar el proyecto con nombre en este navegador";
      g.textContent = m ? "⤓ Guardar nivel" : "⤓ Guardar";
    }
    if (selJuego) selJuego.value = m ? "mundo" : "bosque";
  }

  function cambiarJuego(m) {
    m = (m === "mundo") ? "mundo" : "bosque";
    if (m === modo) { if (selJuego) selJuego.value = modo; return; }
    // 1) el documento en curso se guarda EN SU MODO (nada se pierde)
    sincronizarNivelPropio();
    docs.set(docKey(niv), snapDoc());
    ultimosN[modo] = niv;
    // 2) se cambia de juego
    modo = m;
    niv = ultimosN[m] || 0;
    if (!esMundo() && !niv) niv = 1;
    hist.limpiar();
    portapapeles = [];                    // los símbolos no cruzan de juego
    marquesina = null; marquesinaModo = null; selModo = null; geom = null; avisoCapa = false;
    selAccion = null; selOrigen = null; moverHasta = null;   // FASE 2.19 (§4)
    if (esMundo()) { selBosque = sel; sel = "@"; }       // atajo útil en Mundo
    else sel = selBosque || "#";
    const he = HERRAMIENTAS.find((x) => x.id === herramienta);
    if (esMundo() && he && he.osc) fijarHerramienta("pincel");
    aplicarModoUI();
    pintarPaleta();
    marcarPaleta();
    refrescarListaNiveles();
    if (selNiv) selNiv.value = String(niv);
    cargar(null);
    aplicarModoUI();                          // (tras cargar: nada lo reabre)
    avisarBorrador();
    refrescarStats();
    actualizarEstado();
    mostrar("ed-estado ed-bien", esMundo()
      ? "🎮 modo Mundo · «Nuestro Mundo» (los 3 oficiales son de solo lectura)"
      : "🌳 modo Bosque · todo como siempre");
    pedirPintar();
  }

  // Acciones del panel de niveles (delegación de clics)
  function accionNivel(acc, n) {
    n = Number(n);
    if (acc === "ir") { irANivel(n); return true; }
    if (acc === "dup") { duplicarNivel(n); return true; }
    if (acc === "del") { borrarNivel(n); return true; }
    return false;
  }

  // ------------------------------------------------------------
  // ETAPA 10: GUARDADO (borradores automáticos + proyectos)
  // ------------------------------------------------------------
  // Aviso de cambios: se guarda SOLO en este navegador (localStorage),
  // sin diálogos que bloqueen. Si cierras la pestaña, al volver
  // está el borrador y se ofrece «Recuperar / Descartar».
  function programarGuardado() {
    // FASE 2.18 (§3): en Mundo no hay borradores de proyecto (son del
    // Bosque); lo que se guarda solo es el NIVEL PROPIO, y los oficiales
    // nunca se escriben.
    if (esMundo()) {
      if (!autoGuardar || !sucio()) return;
      clearTimeout(borradorT);
      borradorT = setTimeout(() => { sincronizarNivelPropio(); }, 700);
      return;
    }
    if (!autoGuardar || !GUARD || !sucio()) return;
    clearTimeout(borradorT);
    borradorT = setTimeout(guardarBorrador, 700);
  }

  function guardarBorrador() {
    clearTimeout(borradorT);
    // FASE 2.18 (§3): en Mundo «guardar» = guardar el nivel propio
    if (esMundo()) { sincronizarNivelPropio(); return false; }
    if (!GUARD || !autoGuardar || !sucio()) return false;
    sincronizarNivelPropio();                   // FASE 2.11.1: nivel propio al día
    return GUARD.guardarBorrador(niv, {
      mapa: serializar(),
      objetos: NIV.clonarObjetos(objetos),
      capas: ordenCapas.slice(),
      oscuridad: capaActiva(),                        // FASE 2.10.2
      nombre: nombreProyecto
    });
  }

  function avisarBorrador() {
    const caja = document.getElementById("ed-borrador");
    if (!caja) return;
    if (esMundo()) { caja.hidden = true; return; }     // FASE 2.18: los borradores son del Bosque
    if (!GUARD) return;
    const b = GUARD.leerBorrador(niv);
    const actual = serializar().join("\n");
    let distinto = !!(b && Array.isArray(b.mapa) && b.mapa.join("\n") !== actual);
    // FASE 2.10.2: un borrador que solo cambió la oscuridad también cuenta
    if (!distinto && b && NIV) {
      const bd = NIV.normalizarOscuridad(b.oscuridad);
      const bAct = (bd && NIV.hayOscuridad(bd)) ? NIV.copiarOscuridad(bd) : null;
      distinto = JSON.stringify(bAct) !== JSON.stringify(capaActiva());
    }
    if (!b || !Array.isArray(b.mapa) || !distinto) { caja.hidden = true; return; }
    let cuando = "";
    if (b.fecha) {
      const f = new Date(b.fecha);
      cuando = " (" + f.toLocaleDateString() + " " + f.toLocaleTimeString() + ")";
    }
    document.getElementById("ed-borrador-txt").textContent =
      "Hay un borrador de este nivel guardado automáticamente" + cuando +
      ". No se ha perdido nada: recúperalo o descártalo.";
    caja.hidden = false;
  }

  function recuperarBorrador() {
    if (esMundo()) return false;               // FASE 2.18: sin borradores en Mundo
    const b = GUARD && GUARD.leerBorrador(niv);
    if (!b || !Array.isArray(b.mapa) || b.mapa.length < 1) return false;
    hist.ejecutar("recuperar borrador", () => {
      filas = b.mapa.map((s) => String(s).split(""));
      cols = filas.reduce((m, f) => Math.max(m, f.length), 0);
      if (!cols) cols = 40;
      filas.forEach((f) => { while (f.length < cols) f.push("."); });
      if (Array.isArray(b.objetos)) objetos = NIV.clonarObjetos(b.objetos);
      if (Array.isArray(b.capas) && b.capas.length === NIV.IDS_CAPA.length) ordenCapas = b.capas.slice();
      // FASE 2.10.2: la capa de oscuridad del borrador
      oscuridad = NIV.normalizarOscuridad(b.oscuridad) || null;
      if (typeof b.nombre === "string" && b.nombre) {
        nombreProyecto = b.nombre;
        const inp = document.getElementById("ed-nombre");
        if (inp) inp.value = nombreProyecto;
      }
      sincronizar();
    });
    seleccion = [];
    ajustarLienzo();
    refrescarInspector(); refrescarCapas(); refrescarOscuridad(); avisarBorrador();
    mostrar("ed-estado ed-bien", "⤴ borrador recuperado · puedes deshacerlo");
    return true;
  }

  function descartarBorrador() {
    if (esMundo()) return false;               // FASE 2.18: sin borradores en Mundo
    if (GUARD) GUARD.borrarBorrador(niv);
    avisarBorrador();
    refrescarStats();
    mostrar("ed-estado ed-bien", "🗑 borrador descartado (el mapa del archivo sigue intacto)");
    return true;
  }

  // Proyectos con nombre (para cambiar de mapa sin tocar config.js)
  // FASE 2.11.1: el proyecto lleva TODOS los niveles propios del
  // proyecto junto al nivel actual (los oficiales no se copian:
  // siguen siendo los de config.js y no se tocan).
  function proyectoActual() {
    sincronizarNivelPropio();
    const out = NIV.serializarProyecto(nivel(), { nivel: niv, nombre: nombreProyecto });
    const propios = leerPropios();
    if (propios.length) out.niveles = JSON.parse(JSON.stringify(propios));
    return out;
  }

  // ---- FASE 2.18 (§3): el botón «💾 Guardar» en MODO MUNDO ----
  // Guarda el NIVEL, no un proyecto del Bosque. Si lo que hay es un
  // nivel OFICIAL, se crea una copia propia (el oficial no se toca)
  // y a partir de ahí se sigue editando la copia.
  function guardarMundoNivel() {
    if (esOriginal(niv)) {
      if (!sucio()) {
        mostrar("ed-estado ed-bien", "✔ nivel oficial sin cambios: no se modifica nada");
        return true;
      }
      const d = buscarDef(niv) || {};
      const n = siguienteN();
      const nm = String((d.nombre || ("Nivel " + n)) + " (copia)").slice(0, 60);
      listaPropia().push({ n: n, nombre: nm, tema: temaMundo(), mapa: serializar().slice() });
      guardarMundoPropios(mundoPropios);
      docs.delete(docKey(n));
      refrescarListaNiveles();
      irANivel(n);
      mostrar("ed-estado ed-bien", "💾 el nivel oficial está protegido: se ha creado la copia «" +
              nm + "» (Nivel " + n + ") y se edita ahora");
      return true;
    }
    if (!sincronizarNivelPropio()) {
      mostrar("ed-estado ed-mal", "✖ no se pudo guardar ese nivel");
      return false;
    }
    guardarMundoPropios(mundoPropios);
    refrescarStats();
    mostrar("ed-estado ed-bien", "💾 nivel guardado en este navegador · " + cols + "×" + filas.length);
    return true;
  }

  function guardarProyecto() {
    if (esMundo()) return guardarMundoNivel();  // FASE 2.18 (§3)
    if (!GUARD) return false;
    if (!String(nombreProyecto || "").trim()) {
      mostrar("ed-estado ed-mal", "✖ ponle un nombre al proyecto (arriba, a la izquierda)");
      return false;
    }
    const ok = GUARD.guardarProyecto(nombreProyecto, proyectoActual());
    if (ok) {
      exportado = true;
      guardarBorrador();
      guardarNiveles();                       // FASE 2.11.1: niveles propios aparte
      refrescarStats();
      mostrar("ed-estado ed-bien", "💾 proyecto «" + nombreProyecto + "» guardado en este navegador");
    } else {
      mostrar("ed-estado ed-mal", "✖ no se pudo guardar (¿cuota del navegador llena?)");
    }
    return ok;
  }

  function exportarProyecto() {
    const t = GUARD ? GUARD.exportarTexto(proyectoActual()) : null;
    const ta = document.getElementById("ed-proy-salida");
    if (!t || !ta) return null;
    ta.value = t;
    exportado = true;
    refrescarStats();
    mostrar("ed-estado ed-bien", "⬆ proyecto JSON en el cuadro de la derecha (cópialo o descárgalo)");
    return t;
  }

  function descargarProyecto() {
    const ta = document.getElementById("ed-proy-salida");
    const t = (ta && ta.value.trim()) || exportarProyecto();
    if (!t) return false;
    try {
      const blob = new Blob([t], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = String(nombreProyecto || "proyecto").replace(/[^\w\- ]+/g, "").trim() + ".bosque.json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      mostrar("ed-estado ed-bien", "⭳ proyecto descargado como " + a.download);
      return true;
    } catch (e) {
      mostrar("ed-estado ed-mal", "✖ no se pudo descargar: copia el cuadro de la derecha");
      return false;
    }
  }

  // Un nivel propio del JSON importado, ya normalizado y con n ≥ 7
  // (nunca puede colisionar ni sustituir a los 6 oficiales).
  function normalizarNivelPropio(x) {
    if (!x || typeof x !== "object") return null;
    const mapa = Array.isArray(x.mapa) ? x.mapa.map(String).filter((s) => s.length) : null;
    if (!mapa || !mapa.length) return null;
    const out = { n: 0,
                  nombre: String(x.nombre || "Nivel importado").slice(0, 60),
                  tema: typeof x.tema === "string" ? x.tema : "",
                  mapa: mapa };
    if (x.jefe) out.jefe = true;
    if (Array.isArray(x.objetos) && x.objetos.length) out.objetos = NIV.clonarObjetos(x.objetos);
    if (Array.isArray(x.capas) && x.capas.length === NIV.IDS_CAPA.length) out.capas = x.capas.slice();
    if (x.oscuridad) { const o = NIV.normalizarOscuridad(x.oscuridad); if (o) out.oscuridad = o; }
    const n = Number(x.n);
    out.n = isFinite(n) && n > 6 ? n : 0;
    return out;
  }

  function importarProyecto(txt) {
    const j = GUARD && GUARD.importarTexto(txt);
    if (!j) {
      mostrar("ed-estado ed-mal", "✖ eso no es un proyecto JSON (esperaba {\"mapa\": [ … ]})");
      return false;
    }
    // FASE 2.11.1: todos los niveles propios del proyecto (si los trae).
    let hayPropios = false, destino = null;
    if (Array.isArray(j.niveles)) {
      const usados = new Set();
      const nuevos = [];
      j.niveles.forEach((x) => {
        const l = normalizarNivelPropio(x);
        if (!l) return;
        if (!l.n || usados.has(l.n)) {          // n ≥ 7: nunca pisa a los oficiales
          let n = 7;
          while (usados.has(n)) n++;
          l.n = n;
        }
        usados.add(l.n);
        nuevos.push(l);
      });
      CFG.bosque.nivelesUsuario = nuevos;
      guardarNiveles();
      docs.clear();
      hayPropios = true;
      if (typeof j.nivel === "number" && nuevos.some((x) => x.n === j.nivel)) destino = j.nivel;
    }
    const modelo = NIV.deTexto(j.mapa.map(String),
      { objetos: j.objetos || null, capas: j.capas || null,
        // FASE 2.10.2: la capa de oscuridad del proyecto importado
        oscuridad: j.oscuridad || null });
    hist.ejecutar("importar proyecto", () => {
      filas = modelo.terreno;
      cols = filas.reduce((m, f) => Math.max(m, f.length), 0);
      if (!cols) cols = 40;
      filas.forEach((f) => { while (f.length < cols) f.push("."); });
      objetos = NIV.clonarObjetos(modelo.objetos);
      oscuridad = modelo.oscuridad || null;
      if (Array.isArray(modelo.orden) && modelo.orden.length === NIV.IDS_CAPA.length) {
        ordenCapas = modelo.orden.slice();
      }
      if (j.nombre) nombreProyecto = j.nombre;
    });
    seleccion = [];
    const inp = document.getElementById("ed-nombre");
    if (inp) inp.value = nombreProyecto;
    if (hayPropios) {
      // Se entra en el nivel del proyecto si es uno propio; si no,
      // el contenido importado queda en el nivel actual SIN tocar
      // todavía ningún nivel oficial (eso solo ocurre con «▶ Probar»).
      if (destino != null) { niv = destino; if (selNiv) selNiv.value = String(destino); }
      else if (!buscarDef(niv)) { niv = 1; if (selNiv) selNiv.value = "1"; }
      refrescarListaNiveles();
    }
    ajustarLienzo();
    refrescarInspector(); refrescarCapas(); refrescarOscuridad();
    mostrar("ed-estado ed-bien",
      "⬇ proyecto «" + nombreProyecto + "» importado · " + cols + "×" + filas.length +
      (hayPropios ? " · " + leerPropios().length + " niveles propios" : ""));
    return true;
  }

  function cargarProyecto(nombre) {
    const j = GUARD && GUARD.leerProyecto(nombre);
    if (!j) return false;
    return importarProyecto(GUARD.exportarTexto(j));
  }

  // ------------------------------------------------------------
  // Modal de configuración
  // ------------------------------------------------------------
  function abrirConfig(si) {
    const m = document.getElementById("ed-conf");
    if (!m) return;
    if (si === undefined) si = m.hidden;
    if (si) refrescarListasConfig();
    m.hidden = !si;
  }

  function refrescarListasConfig() {
    const lp = document.getElementById("ed-conf-proys");
    const lb = document.getElementById("ed-conf-borrs");
    if (lp && GUARD) {
      const nombres = GUARD.nombresProyectos();
      lp.innerHTML = nombres.length ? "" : "<div>(ningún proyecto guardado)</div>";
      nombres.forEach((nom) => {
        const d = document.createElement("div");
        const s = document.createElement("span");
        s.textContent = nom;
        const b1 = document.createElement("button");
        b1.type = "button"; b1.className = "ed-btn"; b1.textContent = "Cargar";
        b1.addEventListener("click", () => { cargarProyecto(nom); abrirConfig(false); });
        const b2 = document.createElement("button");
        b2.type = "button"; b2.className = "ed-btn ed-peligro"; b2.textContent = "Borrar";
        b2.addEventListener("click", () => { GUARD.borrarProyecto(nom); refrescarListasConfig(); });
        d.appendChild(s); d.appendChild(b1); d.appendChild(b2);
        lp.appendChild(d);
      });
    }
    if (lb && GUARD) {
      const lista = GUARD.listarBorradores();
      lb.innerHTML = lista.length ? "" : "<div>(ningún borrador)</div>";
      lista.forEach((b) => {
        const d = document.createElement("div");
        const s = document.createElement("span");
        s.textContent = "Nivel " + b.n + " · " + b.filas + " filas · " +
          (b.fecha ? new Date(b.fecha).toLocaleString() : "");
        const b1 = document.createElement("button");
        b1.type = "button"; b1.className = "ed-btn"; b1.textContent = "Ir";
        b1.addEventListener("click", () => {
          selNiv.value = String(b.n);
          niv = b.n;
          cargar();
          abrirConfig(false);
        });
        const b2 = document.createElement("button");
        b2.type = "button"; b2.className = "ed-btn ed-peligro"; b2.textContent = "Borrar";
        b2.addEventListener("click", () => { GUARD.borrarBorrador(b.n); refrescarListasConfig(); avisarBorrador(); });
        d.appendChild(s); d.appendChild(b1); d.appendChild(b2);
        lb.appendChild(d);
      });
    }
  }
  // ------------------------------------------------------------
  // DOM — la maqueta de 3 columnas (barra + izq + centro + der)
  // ------------------------------------------------------------
  /* ============================================================
     FASE 2.12.2 / 2.12.3 — CATÁLOGO DEL EDITOR
     ------------------------------------------------------------
     Dos pestañas en el panel derecho:
       · Bloques:  categorías, buscador, miniaturas, colisión y
         comportamiento REAL de cada símbolo (mismos 35 de
         siempre; aquí no se pinta: se elige para la paleta).
       · Enemigos: los 20 (5 originales + 10 de la 2.5 + 5 de
         la 2.12.3) con su dibujo, sus stats, su IA y sus
         propiedades con LÍMITE.
     ============================================================ */
  let catModo = "bloques";                 // pestaña visible
  let catFiltro = "todas";                 // categoría de bloques
  let catSel = null;                       // símbolo de la ficha abierta
  let cateSel = null;                      // clave del enemigo abierto
  let cateFiltro = "todos";                // FASE 2.15: categoría de enemigos

  function BL() { return window.BOSQUE_BLOQUES || null; }
  function N2() { return window.BOSQUE_ENEMIGOS_212 || null; }
  function NV() { return window.BOSQUE_ENEMIGOS_NUEVOS || null; }

  // Orden oficial del catálogo de enemigos: los 5 originales,
  // los 10 de la FASE 2.5 y los 5 de la FASE 2.12.3.
  function clavesEnemigos() {
    const EN = window.BOSQUE_ENEMIGOS;
    if (!EN) return [];
    const nv = NV(), n2 = N2();
    return ["espiritu", "hongo", "lobo", "sombra", "guardian"]
      .concat(nv && Array.isArray(nv.CLAVES) ? nv.CLAVES : [])
      .concat(n2 && Array.isArray(n2.CLAVES) ? n2.CLAVES : [])
      .filter((k) => !!EN.TIPOS[k]);
  }
  function origenDe(k) {
    const nv = NV(), n2 = N2();
    if (n2 && n2.CLAVES.indexOf(k) >= 0) return "Nuevo (FASE 2.12.3)";
    if (nv && nv.CLAVES.indexOf(k) >= 0) return "Nuevo (FASE 2.5)";
    return "Original";
  }
  function comportamientoDeEnemigo(k) {
    const n2 = N2(), nv = NV();
    if (n2 && n2.comportamiento(k)) return n2.comportamiento(k);
    if (nv && nv.comportamiento(k)) return nv.comportamiento(k);
    const M = window.BOSQUE_MOTOR;
    return (M && M.MSJ && M.MSJ[k]) ? "" : "";
  }

  // Icono propio para la fuente de luz (no tiene símbolo)
  function pintarIconoLuz(cv) {
    const g = cv.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    const cx = cv.width / 2, cy = cv.height / 2, r = cv.width * 0.22;
    g.fillStyle = "#ffe9a8";
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#ffd23f"; g.lineWidth = Math.max(2, cv.width / 16);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3));
      g.lineTo(cx + Math.cos(a) * (r + 9), cy + Math.sin(a) * (r + 9));
      g.stroke();
    }
  }

  function conectarCatalogo() {
    const raiz = document.getElementById("ed-cat");
    if (!raiz || raiz.dataset.listo === "1") return;
    raiz.dataset.listo = "1";
    raiz.querySelectorAll("[data-cat-tab]").forEach((b) =>
      b.addEventListener("click", () => fijarCatTab(b.dataset.catTab)));
    const a = document.getElementById("ed-cat-busca");
    if (a) a.addEventListener("input", () => { pintarCatBloques(); pintarCat2(); });  // FASE 2.13: un buscador, dos listas
    const b = document.getElementById("ed-cate-busca");
    if (b) b.addEventListener("input", pintarCatEnemigos);
    // ---- FASE 2.15: buscadores de las dos secciones nuevas ----
    const cj = document.getElementById("ed-catj-busca");
    if (cj) cj.addEventListener("input", pintarCatj);
    const cl = document.getElementById("ed-catel-busca");
    if (cl) cl.addEventListener("input", pintarCatel);
    pintarCatCategorias();
    pintarCatBloques();
    pintarCatEnemigosCategorias();              // FASE 2.15 §5
    pintarCatEnemigos();
    pintarCat2Categorias();                     // FASE 2.13
    pintarCat2();
    pintarCatjCategorias();                     // FASE 2.15
    pintarCatj();
    pintarCatelCategorias();                    // FASE 2.15
    pintarCatel();
    fijarCatTab(catModo);
  }

  // FASE 2.15: CUATRO secciones visibles (§5): Bloques, Enemigos,
  // Jefes y Elementos especiales. Solo se pinta la visible, así que
  // el panel no satura la pantalla.
  const CAT_TABS = ["bloques", "enemigos", "jefes", "elementos"];
  const CAT_PANELES = { bloques: "ed-cat-bloques", enemigos: "ed-cat-enemigos",
                        jefes: "ed-catj", elementos: "ed-catel" };

  function fijarCatTab(tab) {
    catModo = CAT_TABS.indexOf(tab) >= 0 ? tab : "bloques";
    document.querySelectorAll("[data-cat-tab]").forEach((b) =>
      b.classList.toggle("on", b.dataset.catTab === catModo));
    Object.keys(CAT_PANELES).forEach((k) => {
      const x = document.getElementById(CAT_PANELES[k]);
      if (x) x.hidden = catModo !== k;
    });
    const c = document.getElementById("ed-cat-cuenta");
    if (!c) return;
    if (catModo === "bloques") c.textContent = "(35 símbolos)";
    else if (catModo === "enemigos") c.textContent = "(" + clavesEnemigos().length + " enemigos)";
    else if (catModo === "jefes") c.textContent = "(" + clavesJefes().length + " jefes)";
    else c.textContent = "(" + listaElementos().length + " elementos)";
  }

  // ---- BLOQUES: categorías, lista y ficha ----
  function pintarCatCategorias() {
    const caja = document.getElementById("ed-cat-cats");
    const B = BL(); if (!caja || !B) return;
    const cats = [{ id: "todas", n: "Todas", d: "Todo el catálogo" }].concat(B.categorias());
    caja.innerHTML = "";
    cats.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ed-chip" + (catFiltro === c.id ? " on" : "");
      b.dataset.cat = c.id;
      b.textContent = c.n;
      b.title = c.d || "";
      b.addEventListener("click", () => { catFiltro = c.id; pintarCatCategorias(); pintarCatBloques(); });
      caja.appendChild(b);
    });
  }

  function pintarCatBloques() {
    const caja = document.getElementById("ed-cat-lista");
    const B = BL(); if (!caja || !B) return;
    const inp = document.getElementById("ed-cat-busca");
    const lista = B.buscar(inp ? inp.value : "", catFiltro);
    caja.innerHTML = "";
    if (!lista.length) {
      caja.innerHTML = '<p class="ed-mini">Sin resultados.</p>';
      return;
    }
    lista.forEach((b) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "ed-cat-item" + (catSel === b.s && catSel !== null ? " on" : "");
      el.dataset.sym = b.s === null ? "luz" : b.s;
      el.setAttribute("role", "option");
      const ic = document.createElement("canvas");
      ic.width = 44; ic.height = 44; ic.className = "ed-ico";
      if (b.s === null) pintarIconoLuz(ic); else pintarIcono(ic, b.s);
      const cajaTxt = document.createElement("span");
      const nom = document.createElement("b");
      nom.textContent = b.n;
      const cat = document.createElement("small");
      cat.textContent = (B.categorias().find((c) => c.id === b.cat) || {}).n || b.cat;
      cajaTxt.appendChild(nom); cajaTxt.appendChild(cat);
      el.appendChild(ic); el.appendChild(cajaTxt);
      el.title = b.n + " — " + b.desc;
      el.addEventListener("click", () => { catSel = b.s; pintarCatBloques(); fichaBloque(b); });
      caja.appendChild(el);
    });
  }

  function fichaBloque(b) {
    const caja = document.getElementById("ed-cat-det");
    const B = BL(); if (!caja || !B || !b) return;
    const cat = (B.categorias().find((c) => c.id === b.cat) || {});
    const COL = { total: "Colisión total", rampa: "Rampa (se sube y se baja)",
                  semisolido: "Semisólida (solo al caer)", agua: "Sin colisión: se nada",
                  ninguna: "Sin colisión" };
    let h = '<div class="ed-cat-ficha"><canvas width="64" height="64" id="ed-cat-ico"></canvas><div>';
    h += "<b>" + b.n + "</b> " + (b.s === null ? '<span class="ed-simbolo">sin símbolo</span>'
         : '<span class="ed-simbolo">' + b.s + "</span>") +
         '<br><small>' + (cat.n || b.cat) + "</small>";
    h += "</div></div>";
    h += '<p class="ed-mini"><b>Colisión:</b> ' + (COL[b.col] || b.col) +
         " · <b>Comportamiento:</b> " + b.comp + " · <b>Capa:</b> " + b.capa + "</p>";
    h += "<p>" + b.desc + "</p>";
    if (b.s === null)
      h += '<div class="ed-fila-btn"><button type="button" class="ed-btn ed-ok" id="ed-cat-usar-luz">💡 Usar la herramienta Luz</button></div>';
    else
      h += '<div class="ed-fila-btn"><button type="button" class="ed-btn ed-ok" id="ed-cat-pintar">✎ Pintar con «' + b.s + "»</button></div>";
    caja.innerHTML = h;
    const ic = document.getElementById("ed-cat-ico");
    if (ic) { if (b.s === null) pintarIconoLuz(ic); else pintarIcono(ic, b.s); }
    const bp = document.getElementById("ed-cat-pintar");
    if (bp) bp.addEventListener("click", () => elegirParaPintar(b.s));
    const bl = document.getElementById("ed-cat-usar-luz");
    if (bl) bl.addEventListener("click", () => {
      fijarHerramienta("luz");
      mostrar("ed-estado ed-bien", "💡 Herramienta Luz activa: clic para colocar la fuente");
    });
  }

  function elegirParaPintar(s) {
    if (typeof s !== "string" || s.length !== 1) return false;
    sel = s; marcarPaleta();
    const inp = document.getElementById("ed-busca");
    const btn = paleta.querySelector('.ed-sym[data-sym="' + s + '"]');
    if (btn && btn.hidden) { if (inp) inp.value = ""; filtrarPaleta(""); }
    mostrar("ed-estado ed-bien", "✎ «" + s + "» elegido en la paleta");
    return true;
  }

  /* ============================================================
     FASE 2.13 — SECCIÓN DE LOS 8 BLOQUES NUEVOS EN EL CATÁLOGO
     ------------------------------------------------------------
     Contenedores PROPIOS (#ed-cat2-*): los contratos de la 2.12
     siguen midiendo #ed-cat-lista / #ed-cat-cats y no cambian ni
     un número. El MISMO buscador (#ed-cat-busca) filtra las dos
     listas, y «Pintar» reutiliza elegirParaPintar de siempre.
     ============================================================ */
  let cat2Filtro = "todas";                 // chips propios (no tocan catFiltro)
  let cat2Sel = null;                       // id del bloque nuevo elegido

  function BL2() { return window.BOSQUE_BLOQUES; }

  function pintarCat2Categorias() {
    const caja = document.getElementById("ed-cat2-cats");
    const B = BL2(); if (!caja || !B || !B.resumenNuevo) return;
    const res = B.resumenNuevo();
    const cats = [{ id: "todas", n: "Todas", d: "Los " + res.total + " bloques nuevos" }]
      .concat(B.categorias().filter((c) => res.porCategoria[c.id] > 0));
    caja.innerHTML = "";
    cats.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ed-chip" + (cat2Filtro === c.id ? " on" : "");
      b.dataset.cat2 = c.id;
      b.textContent = c.n;
      b.title = c.d || "";
      b.addEventListener("click", () => { cat2Filtro = c.id; pintarCat2Categorias(); pintarCat2(); });
      caja.appendChild(b);
    });
  }

  function pintarCat2() {
    const caja = document.getElementById("ed-cat2-lista");
    const B = BL2(); if (!caja || !B || !B.buscarNuevo) return;
    const inp = document.getElementById("ed-cat-busca");
    const lista = B.buscarNuevo(inp ? inp.value : "", cat2Filtro);
    const cuenta = document.getElementById("ed-cat2-cuenta");
    if (cuenta) cuenta.textContent = "(" + lista.length + " de " + B.resumenNuevo().total + ")";
    caja.innerHTML = "";
    if (!lista.length) { caja.innerHTML = '<p class="ed-mini">Sin resultados.</p>'; return; }
    lista.forEach((b) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "ed-cat-item" + (cat2Sel === b.id ? " on" : "");
      el.dataset.nuevo = b.id;
      el.setAttribute("role", "option");
      const ic = document.createElement("canvas");
      ic.width = 44; ic.height = 44; ic.className = "ed-ico";
      pintarIcono(ic, b.s);                      // el MISMO dibujo del juego
      const cajaTxt = document.createElement("span");
      const nom = document.createElement("b");
      nom.textContent = b.n;
      const cat = document.createElement("small");
      cat.textContent = (B.categorias().find((c) => c.id === b.cat) || {}).n || b.cat;
      cajaTxt.appendChild(nom); cajaTxt.appendChild(cat);
      el.appendChild(ic); el.appendChild(cajaTxt);
      el.title = b.n + " — " + b.desc;
      el.addEventListener("click", () => { cat2Sel = b.id; pintarCat2(); fichaNuevo2(b); });
      caja.appendChild(el);
    });
  }

  function fichaNuevo2(b) {
    const caja = document.getElementById("ed-cat2-det");
    const B = BL2(); if (!caja || !B || !b) return;
    const cat = (B.categorias().find((c) => c.id === b.cat) || {});
    const COL = { total: "Colisión total", ninguna: "Sin colisión: se atraviesa" };
    let h = '<div class="ed-cat-ficha"><canvas width="64" height="64" id="ed-cat2-ico"></canvas><div>';
    h += "<b>" + b.n + '</b> <span class="ed-simbolo">' + b.s + "</span>" +
         "<br><small>" + (cat.n || b.cat) + " · ID: <code>" + b.id + "</code></small>";
    h += "</div></div>";
    h += '<p class="ed-mini"><b>Colisión:</b> ' + (COL[b.col] || b.col) +
         " · <b>Comportamiento:</b> " + b.comp + " · <b>Capa:</b> " + b.capa + "</p>";
    h += "<p>" + b.desc + "</p>";
    h += '<p class="ed-mini"><b>Propiedades con límite:</b><br>' +
      b.props.map((p) => "· " + p.n + " — de " + p.min + " a " + p.max +
        " (defecto " + p.def + ")").join("<br>") + "</p>";
    h += '<p class="ed-mini">Se pintan igual que cualquier bloque: «✎ Pintar» y clic en el lienzo. ' +
      "Las propiedades se ajustan en el inspector con su tope.</p>";
    h += '<div class="ed-fila-btn"><button type="button" class="ed-btn ed-ok" id="ed-cat2-pintar">✎ Pintar con «' +
      b.s + "»</button></div>";
    caja.innerHTML = h;
    const ic = document.getElementById("ed-cat2-ico");
    if (ic) pintarIcono(ic, b.s);
    const bp = document.getElementById("ed-cat2-pintar");
    if (bp) bp.addEventListener("click", () => {
      elegirParaPintar(b.s);
      mostrar("ed-estado ed-bien", "✎ «" + b.s + "» — " + b.n + " listo para pintar");
    });
  }

  // ---- ENEMIGOS: categorías, lista, ficha y propiedades con límite ----
  // FASE 2.15 §2/§5: las 4 categorías por ORIGEN (todos, originales,
  // los 10 de la 2.5 y los 5 de la 2.12). Se leen de sus registros.
  function categoriasEnemigos() {
    const nv = NV(), n2 = N2();
    return [{ id: "todos", n: "Todos", d: "Los 20 enemigos del juego" },
            { id: "originales", n: "Originales", d: "Los 5 de la ETAPA 4" },
            { id: "nuevos25", n: "FASE 2.5", d: "Los 10 nuevos de la 2.5" },
            { id: "nuevos212", n: "FASE 2.12", d: "Los 5 nuevos de la 2.12.3" }]
      .map((c) => Object.assign({}, c, { n: c.n, d: c.d,
        clave: c.id === "nuevos25" ? (nv && nv.CLAVES) || []
             : c.id === "nuevos212" ? (n2 && n2.CLAVES) || [] : null }));
  }
  function enemigoPasaCategoria(k) {
    if (cateFiltro === "todos") return true;
    const nv = NV(), n2 = N2();
    if (cateFiltro === "originales") return origenDe(k) === "Original";
    if (cateFiltro === "nuevos25") return !!(nv && nv.CLAVES.indexOf(k) >= 0);
    if (cateFiltro === "nuevos212") return !!(n2 && n2.CLAVES.indexOf(k) >= 0);
    return true;
  }
  function pintarCatEnemigosCategorias() {
    const caja = document.getElementById("ed-cate-cats");
    if (!caja) return;
    caja.innerHTML = "";
    categoriasEnemigos().forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ed-chip" + (cateFiltro === c.id ? " on" : "");
      b.dataset.cate = c.id;
      b.textContent = c.n;
      b.title = c.d || ("Filtrar por " + c.n.toLowerCase());
      b.addEventListener("click", () => {
        cateFiltro = c.id; pintarCatEnemigosCategorias(); pintarCatEnemigos();
      });
      caja.appendChild(b);
    });
  }
  function pintarCatEnemigos() {
    const caja = document.getElementById("ed-cate-lista");
    const EN = window.BOSQUE_ENEMIGOS, SK = window.BOSQUE_SKINS;
    if (!caja || !EN) return;
    const inp = document.getElementById("ed-cate-busca");
    const txt = (inp ? inp.value : "").trim().toLowerCase();
    const claves = clavesEnemigos().filter((k) => {
      if (!enemigoPasaCategoria(k)) return false;
      if (!txt) return true;
      const d = EN.TIPOS[k] || {};
      return (k + " " + (d.nombre || "") + " " + comportamientoDeEnemigo(k) + " " +
              (HAB_ESPECIALES[k] || ""))
        .toLowerCase().indexOf(txt) >= 0;
    });
    caja.innerHTML = "";
    if (!claves.length) { caja.innerHTML = '<p class="ed-mini">Sin resultados.</p>'; return; }
    claves.forEach((k) => {
      const d = EN.TIPOS[k];
      const el = document.createElement("button");
      el.type = "button";
      el.className = "ed-cat-item" + (cateSel === k ? " on" : "");
      el.dataset.tipo = k;
      el.setAttribute("role", "option");
      const ic = document.createElement("canvas");
      ic.width = 44; ic.height = 44; ic.className = "ed-ico";
      if (SK && typeof SK.previsualizar === "function") SK.previsualizar("enemigo", k, "original", ic);
      const cajaTxt = document.createElement("span");
      const nom = document.createElement("b");
      nom.textContent = (d && d.nombre) || k;
      const sub = document.createElement("small");
      // FASE 2.15 §2: vida, daño, velocidad Y comportamiento en la
      // propia fila (se ve todo sin abrir la ficha; los 5 originales
      // también tienen su descripción de IA).
      sub.textContent = "vida " + (d ? d.vida : "?") + " · daño " + (d ? d.danio : "?") +
                        " · vel " + (d && d.vel !== undefined ? d.vel : "—") +
                        " · " + ((HAB_ESPECIALES[k] || comportamientoDeEnemigo(k) || origenDe(k))
                          .replace(/\.$/, ""));
      cajaTxt.appendChild(nom); cajaTxt.appendChild(sub);
      el.appendChild(ic); el.appendChild(cajaTxt);
      el.title = (d && d.nombre || k) + " — " + (HAB_ESPECIALES[k] || comportamientoDeEnemigo(k));
      el.addEventListener("click", () => { cateSel = k; pintarCatEnemigos(); fichaEnemigo(k); });
      caja.appendChild(el);
    });
  }

  // Habilidades especiales de un enemigo: se LEEN de su IA y de su
  // ficha real (nada inventado ni duplicado). Los signos describen
  // lo que su comportamiento ya hace en partida.
  const HAB_ESPECIALES = {
    espiritu: "Flota y se mece sin tocar el suelo.",
    hongo: "Espera quieto y salta al verte cerca.",
    lobo: "Persigue al personaje más cercano.",
    sombra: "Se oculta y reaparece a tu espalda.",
    guardian: "Persigue, golpea fuerte y tiene más vida.",
    arana: "Emboscada: acecha y ataca de cerca.",
    murcielago: "Vuela en óvalo y hace picados.",
    erizo: "Rebota sin parar por la pantalla.",
    ballestero: "Tirador: dispara si tiene línea de visión.",
    espectro: "Atraviesa muros: solo lo frena la espada.",
    cangrejo: "Retrocede cuando lo atacas.",
    avispa: "Zigzag errático: difícil de acertar.",
    toro: "Embiste en ráfagas y descansa.",
    anima: "Orbita al personaje sin pisar el suelo.",
    seta: "Cura a los aliados que tiene cerca.",
    grillo: "Salta hacia ti y vuelve a patrullar.",
    espora: "Estalla en área y se recupera despacio.",
    boyano: "Embiste y descansa entre embestidas.",
    culebra: "Persigue acelerando con línea de visión.",
    lechuza: "Patrulla volando y da picados."
  };

  function varianteDe(o) {
    if (!o || o.tipo !== "enemigo") return 0;
    const v = o.propiedades && o.propiedades.variante;
    return (typeof v === "number" && isFinite(v)) ? v : 0;
  }

  function fichaEnemigo(k) {
    const caja = document.getElementById("ed-cate-det");
    const EN = window.BOSQUE_ENEMIGOS, SK = window.BOSQUE_SKINS;
    const d = EN && EN.TIPOS[k]; if (!caja || !d) return;
    const n2 = N2();
    const lim = n2 && n2.AVANZ;
    const o = seleccion[0] && seleccion[0].tipo === "enemigo" ? seleccion[0] : null;
    const hab = HAB_ESPECIALES[k] || comportamientoDeEnemigo(k) || "";
    const skins = (SK && typeof SK.lista === "function") ? SK.lista("enemigo", k) : [];
    let h = '<div class="ed-cat-ficha"><canvas width="88" height="88" id="ed-cate-ico"></canvas><div>';
    h += "<b>" + d.nombre + "</b> <small>" + origenDe(k) + "</small>";
    h += '<p class="ed-mini">Vida ' + d.vida + " · daño " + d.danio +
         " · velocidad " + (d.vel === undefined ? "—" : d.vel) +
         " · alcance " + (d.alcance || 0) + " px<br>Hitbox " + d.w + "×" + d.h +
         (d.patrulla ? " · patrulla " + d.patrulla + " px" : "") +
         (d.salto ? " · salto " + d.salto : "") + "</p></div></div>";
    h += "<p><b>Descripción:</b> " + (comportamientoDeEnemigo(k) || "sin descripción") + ".</p>";
    h += "<p><b>Habilidades especiales:</b> " + hab + "</p>";
    h += '<p class="ed-mini"><b>Apariencia:</b> skin «' +
         ((skins[0] && skins[0].nombre) || "Original") + "»" +
         (skins.length > 1 ? " y " + (skins.length - 1) + " variantes más" : "") +
         (lim && lim.variante ? " · variante de dibujo 0–3 (prop «variante»)" : "") +
         ". La apariencia no cambia vida, daño, IA ni hitbox.</p>";
    if (lim) h += '<p class="ed-mini">Propiedades con límite: ' +
      Object.keys(lim).map((kk) => kk + " (" + lim[kk].min + "–" + lim[kk].max + ")").join(", ") + ".</p>";
    h += '<div class="ed-fila-btn">' +
         '<button type="button" class="ed-btn ed-ok" id="ed-cate-colocar">✦ Colocar este enemigo</button>' +
         '<button type="button" class="ed-btn" id="ed-cate-elegir"' +
         (o ? "" : " disabled") + '>✎ Dar este tipo al enemigo elegido</button></div>';
    h += '<p class="ed-mini">«Colocar» lo deja en una celda libre y SELECCIONADO: muévelo, ' +
         "duplicalo (Ctrl+D), éditalo o bórralo (Supr). El tipo viaja en el proyecto exportado.</p>";
    caja.innerHTML = h;
    const ic = document.getElementById("ed-cate-ico");
    if (ic && SK && typeof SK.previsualizar === "function") SK.previsualizar("enemigo", k, "original", ic);
    const bc = document.getElementById("ed-cate-colocar");
    if (bc) bc.addEventListener("click", () => colocarEnemigoEnMapa(k));
    const be = document.getElementById("ed-cate-elegir");
    if (be) be.addEventListener("click", () => {
      const sel = seleccion[0];
      if (!sel || sel.tipo !== "enemigo") return;
      window.ED_NIVELES.ponerPropiedad("subtipo", k);
      refrescarInspector();
      mostrar("ed-estado ed-bien", "✎ Tipo de enemigo = " + (EN.TIPOS[k].nombre || k));
    });
    pintarPropsAvanzadas();
  }

  // Tipo efectivo de un objeto-enemigo (subtipo o el del símbolo)
  function subtipoEfectivo(o) {
    if (!o || o.tipo !== "enemigo") return null;
    const EN = window.BOSQUE_ENEMIGOS;
    const sub = NIV.valorProp(o, "subtipo");
    if (sub && EN && EN.TIPOS[sub]) return sub;
    return { "1": "espiritu", "2": "hongo", "3": "lobo", "4": "sombra", "5": "guardian" }[o.simbolo] || null;
  }

  // Propiedades avanzadas CON LÍMITE del enemigo elegido
  function pintarPropsAvanzadas() {
    const caja = document.getElementById("ed-cate-props");
    const n2 = N2(); if (!caja) return;
    const o = seleccion[0];
    const sub = subtipoEfectivo(o);
    if (!o || o.tipo !== "enemigo") {
      caja.innerHTML = '<p class="ed-mini">Elige un enemigo del mapa (herramienta Selección) ' +
        "para ver aquí SUS propiedades: las de siempre (vida, daño, velocidad y alcance) " +
        "y, si es uno de los cinco de la 2.12.3, las avanzadas con su límite.</p>";
      return;
    }
    // ---- FASE 2.15 §2: props por INSTANCIA de cualquier enemigo ----
    let h = "";
    const tipo = (NIV.TIPOS_OBJETO && NIV.TIPOS_OBJETO.enemigo) || { props: [] };
    const genericas = (tipo.props || []).filter((p) => p.k !== "subtipo");
    if (genericas.length) {
      h += '<p class="ed-mini"><b>Propiedades de este enemigo</b> (por instancia; viajan al exportar):</p>';
      genericas.forEach((p) => {
        const v = NIV.valorProp(o, p.k);
        h += '<div class="ed-campo2"><label>' + p.n + '</label><input type="number" data-gp="' + p.k +
          '" min="' + p.min + '" max="' + p.max + '" step="' + p.paso + '" value="' + v +
          '" title="Límite: de ' + p.min + " a " + p.max + '"></div>';
      });
    }
    // ---- FASE 2.12.3: las avanzadas SOLO de los cinco nuevos ----
    if (n2 && n2.CLAVES.indexOf(sub) >= 0) {
      h += '<p class="ed-mini"><b>Propiedades avanzadas de este ' + (n2.NUEVOS[sub] || {}).nombre +
        "</b> (se guardan con el nivel):</p>";
      Object.keys(n2.AVANZ).forEach((k) => {
        const l = n2.AVANZ[k];
        const v = (o.propiedades && o.propiedades[k] !== undefined) ? o.propiedades[k] : l.def;
        h += '<div class="ed-campo2"><label>' + l.n + '</label><input type="number" data-av="' + k +
          '" min="' + l.min + '" max="' + l.max + '" step="' + l.paso + '" value="' + v +
          '" title="Límite: de ' + l.min + " a " + l.max + '"></div>';
      });
    } else {
      h += '<p class="ed-mini">Este tipo no usa las 5 propiedades avanzadas de la FASE 2.12.3 ' +
        "(ataque, recup, patrulla, reacción y variante): son de esos cinco.</p>";
    }
    caja.innerHTML = h;
    caja.querySelectorAll("[data-av]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const k = inp.dataset.av, l = n2.AVANZ[k];
        let v = Number(inp.value);
        if (!isFinite(v)) { pintarPropsAvanzadas(); return; }
        v = Math.max(l.min, Math.min(l.max, v));
        window.ED_NIVELES.ponerPropiedad(k, v);
        pintarPropsAvanzadas();
        mostrar("ed-estado ed-bien", "✎ " + l.n + " = " + v);
      });
    });
    caja.querySelectorAll("[data-gp]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const k = inp.dataset.gp;
        const p = genericas.find((x) => x.k === k);
        let v = Number(inp.value);
        if (!isFinite(v) || !p) { pintarPropsAvanzadas(); return; }
        v = Math.max(p.min, Math.min(p.max, v));
        window.ED_NIVELES.ponerPropiedad(k, v);
        pintarPropsAvanzadas();
        mostrar("ed-estado ed-bien", "✎ " + p.n + " = " + v);
      });
    });
  }

  /* ============================================================
     FASE 2.15 §3 + §4 — SECCIONES «JEFES» Y «ELEMENTOS ESPECIALES»
     ------------------------------------------------------------
     · Jefes: los 5 que hay en BOSQUE_JEFE (Guardián + los 4 de la
       FASE 2.6), leídos SIEMPRE del registro: miniatura real,
       habilidades, vida/daño, fases y colocación con el símbolo J.
       No hay ningún catálogo paralelo de jefes.
     · Elementos: es una VISTA de la relación elemento → jefe (o →
       BOSQUE_EFECTOS). No guarda stats, IA ni dibujo: solo agrupa
       lo que ya viven en sus dueños, y por eso NINGUNO se
       convierte en bloque independiente (§4).
     ============================================================ */
  let catjFiltro = "todos";                    // chips de la sección Jefes
  let catjSel = null;                          // clave del jefe abierto
  let catelFiltro = "todos";                   // chips de Elementos
  let catelSel = null;                         // id del elemento abierto

  function JB() { return window.BOSQUE_JEFE || null; }
  function EFE() { return window.BOSQUE_EFECTOS || null; }

  // Los 5 jefes en el orden del registro universal
  function clavesJefes() {
    const J = JB();
    if (!J || typeof J.claves !== "function") return [];
    return J.claves().filter((k) => !!(J.JEFES && J.JEFES[k]));
  }
  function fichaJefeDe(k) { const J = JB(); return (J && J.JEFES && J.JEFES[k]) || null; }
  // Stats reales: los nuevos las traen en `stats`, el Guardián en `TIPO`
  function statsJefe(d) {
    const t = (d && (d.stats || d.TIPO)) || {};
    return { vida: t.vida, danio: t.danio, w: t.w, h: t.h };
  }

  // Miniatura de un jefe a cualquier tamaño: se pinta a tamaño
  // natural en un lienzo aparte y se REESCALA, así el Guardián
  // (64×80) y los 4 nuevos (más grandes) se ven enteros en el
  // hueco de 44×44 de la lista y en el de 96×96 de la ficha.
  function iconoJefe(cv, clave) {
    const SK = window.BOSQUE_SKINS;
    if (!cv || !SK || typeof SK.previsualizar !== "function") return false;
    const st = statsJefe(fichaJefeDe(clave));
    const w = Math.max(8, st.w || 64), h = Math.max(8, st.h || 80);
    const tmp = document.createElement("canvas");
    tmp.width = w; tmp.height = h;
    if (!SK.previsualizar("jefe", clave, "original", tmp)) return false;
    const g = cv.getContext("2d");
    if (!g) return false;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    const esc = Math.min(cv.width / w, cv.height / h);
    const dw = Math.round(w * esc), dh = Math.round(h * esc);
    try { g.drawImage(tmp, 0, 0, w, h, Math.round((cv.width - dw) / 2),
                      Math.round((cv.height - dh) / 2), dw, dh); } catch (e) { return false; }
    return true;
  }

  // ------------------------------------------------------------
  // COLOCAR desde el catálogo (enemigos y jefes)
  // ------------------------------------------------------------
  // Abre la capa del símbolo si el usuario la había ocultado o
  // bloqueado: el catálogo tiene que poder colocar igualmente.
  function desbloquearCapaDe(ch) {
    if (!NIV) return false;
    const id = NIV.capaDe(ch);
    if (!id) return false;
    const estaba = ocultas.has(id) || bloqueadas.has(id);
    ocultas.delete(id); bloqueadas.delete(id);
    if (estaba) refrescarCapas();
    return estaba;
  }

  // Primera celda vacía CON SUELO debajo (o, si no la hay, la
  // primera vacía). `derecha` elige el extremo: los jefes van hacia
  // el final del nivel y los enemigos desde el principio.
  function celdaSuelo(derecha) {
    const B = BL();
    const map = serializar();
    const solido = (ch) => {
      if (!ch || ch === ".") return false;
      const f = (B && typeof B.ficha === "function") ? B.ficha(ch) : null;
      return !!(f && f.col === "total");
    };
    const cs = [];
    for (let c = 1; c < cols - 1; c++) cs.push(c);
    if (derecha) cs.reverse();
    for (let f = filas.length - 2; f >= 1; f--)
      for (const c of cs) if (map[f][c] === "." && solido(map[f + 1][c])) return { c: c, f: f };
    for (let f = filas.length - 2; f >= 1; f--)
      for (const c of cs) if (map[f][c] === ".") return { c: c, f: f };
    return null;
  }

  // Pinta el símbolo en una celda libre, le guarda el subtipo,
  // lo SELECCIONA y deja el inspector listo para moverlo,
  // duplicarlo, borrarlo o cambiarle las props al instante.
  function colocarDesdeCatalogo(simbolo, subtipo, derecha) {
    if (!NIV) return null;
    const celda = celdaSuelo(derecha);
    if (!celda) {
      mostrar("ed-estado ed-mal", "✖ no hay celda libre: borra algo o añade filas");
      return null;
    }
    const movida = desbloquearCapaDe(simbolo);
    hist.cerrar();
    pintarCelda(celda.c, celda.f, simbolo);
    hist.cerrar();
    const pila = NIV.objetosEn(nivel(), celda.c, celda.f);
    const o = pila.filter((x) => x.simbolo === simbolo).pop() || null;
    if (!o) {
      mostrar("ed-estado ed-mal", "✖ esa celda no admite «" + simbolo + "»");
      return null;
    }
    if (subtipo) {
      hist.ejecutar("colocar " + subtipo, () => {
        o.propiedades = o.propiedades || {};
        o.propiedades.subtipo = subtipo;
      });
      baseSucia = true;
    }
    fijarSeleccion([o]);
    actualizarEstado();
    mostrar(movida ? "ed-estado ed-aviso" : "ed-estado ed-bien",
            (movida ? "🔓 capa abierta · " : "") + "✦ colocado en (" + celda.c + ", " + celda.f +
            ") · muévelo con la herramienta Selección");
    return o;
  }

  // Símbolo del mapa para cada enemigo (los 5 originales tienen el
  // suyo; el resto usa el 1 + su «subtipo», igual que siempre)
  const SIMB_ENEMIGO = { espiritu: "1", hongo: "2", lobo: "3", sombra: "4", guardian: "5" };

  function colocarEnemigoEnMapa(clave) {
    const EN = window.BOSQUE_ENEMIGOS;
    if (!EN || !EN.TIPOS || !EN.TIPOS[clave]) {
      mostrar("ed-estado ed-mal", "✖ ese enemigo no está en el catálogo");
      return null;
    }
    return colocarDesdeCatalogo(SIMB_ENEMIGO[clave] || "1", clave, false);
  }

  function colocarJefeEnMapa(clave) {
    const fj = fichaJefeDe(clave);
    if (!fj) {
      mostrar("ed-estado ed-mal", "✖ ese jefe no está registrado");
      return null;
    }
    const o = colocarDesdeCatalogo("J", fj.id, true);
    if (!o) return null;
    // Un nivel con J SIN la bandera «jefe» no llegaría a crearlo
    // (y la validación lo avisaría): se enciende aquí mismo.
    const d = def();
    if (d && !d.jefe) { d.jefe = true; baseSucia = true; }
    actualizarEstado();
    return o;
  }

  // ------------------------------------------------------------
  // §3 — LISTA Y FICHA DE LOS 5 JEFES
  // ------------------------------------------------------------
  function pintarCatjCategorias() {
    const caja = document.getElementById("ed-catj-cats");
    if (!caja) return;
    const cats = [{ id: "todos", n: "Todos", d: "Los 5 jefes del juego" },
                  { id: "originales", n: "Original", d: "El Guardián del Corazón (ETAPA 7)" },
                  { id: "nuevos", n: "Nuevos", d: "Los 4 de la FASE 2.6" }];
    caja.innerHTML = "";
    cats.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ed-chip" + (catjFiltro === c.id ? " on" : "");
      b.dataset.catj = c.id;
      b.textContent = c.n;
      b.title = c.d || "";
      b.addEventListener("click", () => { catjFiltro = c.id; pintarCatjCategorias(); pintarCatj(); });
      caja.appendChild(b);
    });
  }

  function clavesJefesFiltradas() {
    const inp = document.getElementById("ed-catj-busca");
    const txt = (inp ? inp.value : "").trim().toLowerCase();
    return clavesJefes().filter((k) => {
      const d = fichaJefeDe(k);
      if (!d) return false;
      if (catjFiltro === "originales" && d.nuevo) return false;
      if (catjFiltro === "nuevos" && !d.nuevo) return false;
      if (!txt) return true;
      const st = statsJefe(d);
      return (k + " " + (d.nombre || "") + " " + (d.info || "") + " " +
              (d.fases || 4) + " fases vida " + st.vida).toLowerCase().indexOf(txt) >= 0;
    });
  }

  function pintarCatj() {
    const caja = document.getElementById("ed-catj-lista");
    if (!caja) return;
    const claves = clavesJefesFiltradas();
    caja.innerHTML = "";
    if (!claves.length) { caja.innerHTML = '<p class="ed-mini">Sin resultados.</p>'; return; }
    claves.forEach((k) => {
      const d = fichaJefeDe(k);
      const st = statsJefe(d);
      const el = document.createElement("button");
      el.type = "button";
      el.className = "ed-cat-item" + (catjSel === k ? " on" : "");
      el.dataset.jefe = k;
      el.setAttribute("role", "option");
      const ic = document.createElement("canvas");
      ic.width = 44; ic.height = 44; ic.className = "ed-ico";
      iconoJefe(ic, k);
      const cajaTxt = document.createElement("span");
      const nom = document.createElement("b");
      nom.textContent = d.nombre || k;
      const sub = document.createElement("small");
      sub.textContent = (d.fases || 4) + " fases · vida " + (st.vida || "?") +
                        " · " + (d.nuevo ? "nuevo" : "original");
      cajaTxt.appendChild(nom); cajaTxt.appendChild(sub);
      el.appendChild(ic); el.appendChild(cajaTxt);
      el.title = (d.nombre || k) + " — " + (d.info || "");
      el.addEventListener("click", () => { catjSel = k; pintarCatj(); fichaJefe(k); });
      caja.appendChild(el);
    });
  }

  function fichaJefe(k) {
    const caja = document.getElementById("ed-catj-det");
    const d = fichaJefeDe(k);
    if (!caja || !d) return;
    const st = statsJefe(d);
    const elems = listaElementos().filter((e) => e.jefe === k);
    let h = '<div class="ed-cat-ficha"><canvas width="96" height="96" id="ed-catj-ico"></canvas><div>';
    h += "<b>" + (d.nombre || k) + '</b> <span class="ed-simbolo">J</span><br>';
    h += "<small>" + (d.nuevo ? "Jefe nuevo (FASE 2.6)" : "Original (ETAPA 7)") +
         " · " + (d.fases || 4) + " fases</small>";
    h += '<p class="ed-mini">Vida ' + st.vida + " · daño " + st.danio +
         " · hitbox " + st.w + "×" + st.h +
         (d.puntos ? " · " + d.puntos + " puntos" : "") + "</p></div></div>";
    h += "<p><b>Habilidades:</b> " + (d.info || "sin descripción") + "</p>";
    h += '<p class="ed-mini"><b>Fases:</b> ' + (d.fases || 4) +
         " · bajan con la vida y cambian su ataque y su velocidad" +
         (d.nuevo ? "" : " (en la final usa el ataque combinado J + Ñ)") +
         (d.mensaje ? '<br><b>Al caer:</b> "' + d.mensaje + '"' : "") + "</p>";
    if (elems.length)
      h += '<p class="ed-mini"><b>Sus elementos:</b> ' + elems.map((e) => e.n).join(" · ") + "</p>";
    h += '<div class="ed-fila-btn">' +
         '<button type="button" class="ed-btn ed-ok" id="ed-catj-colocar">✦ Colocar este jefe</button>' +
         '<button type="button" class="ed-btn" id="ed-catj-elem">Ver sus elementos</button>' +
         "</div>";
    h += '<p class="ed-mini">Se coloca con el símbolo <b>J</b> en una celda libre, se le guarda el ' +
         "tipo («subtipo») y queda seleccionado: muévelo, duplicalo o cámbiale la vida.</p>";
    caja.innerHTML = h;
    const ic = document.getElementById("ed-catj-ico");
    if (ic) iconoJefe(ic, k);
    const bc = document.getElementById("ed-catj-colocar");
    if (bc) bc.addEventListener("click", () => colocarJefeEnMapa(k));
    const be = document.getElementById("ed-catj-elem");
    if (be) be.addEventListener("click", () => {
      const inp = document.getElementById("ed-catel-busca");
      if (inp) inp.value = d.nombre || k;
      fijarCatTab("elementos");
      pintarCatel();
    });
  }

  // ------------------------------------------------------------
  // §4 — VISTA DE LOS ELEMENTOS ESPECIALES (relación, sin bloques)
  // ------------------------------------------------------------
  // Cada elemento se genera EN PARTIDA desde su jefe (o desde
  // BOSQUE_EFECTOS). Aquí solo se agrupa y se relaciona: ni stats,
  // ni IA, ni dibujo propios, y jamás un símbolo de mapa.
  const ELEMENTOS_JEFE = [
    { id: "bola", n: "Bola de oscuridad", tipo: "proyectil", jefe: "guardian",
      desc: "Proyectil recto del Guardián en todas las fases: quita un corazón al rozarte." },
    { id: "raiz", n: "Raíz", tipo: "zona", jefe: "guardian",
      desc: "Nace bajo tus pies en la fase 2 y te retiene; solo la rompe la magia de Ella (Ñ)." },
    { id: "hielo", n: "Hielo en abanico", tipo: "proyectil", jefe: "escarcha",
      desc: "Proyectiles de la Reina de Escarcha: dañan al chocar y encajan con sus charcos." },
    { id: "charco", n: "Charco helado", tipo: "zona", jefe: "escarcha",
      desc: "Zona resbaladiza que deja en el suelo y que RETIENE los pies mientras dura." },
    { id: "hilo", n: "Hilo de telaraña", tipo: "proyectil", jefe: "matriarca",
      desc: "Proyectil de la Matriarca: va en línea y retiene a quien lo choca." },
    { id: "telaraña", n: "Telaraña", tipo: "zona", jefe: "matriarca",
      desc: "Telaraña atrapante en el suelo: frena a quien la pisa." },
    { id: "crias", n: "Crías araña", tipo: "invocacion", jefe: "matriarca",
      desc: "Invoca arañas del catálogo EXISTENTE (BOSQUE_ENEMIGOS.crear('arana')): " +
            "no crea tipos de enemigo nuevos ni toca su IA." },
    { id: "onda", n: "Onda de golpe", tipo: "proyectil", jefe: "coloso",
      desc: "Onda que recorre el suelo cuando el Coloso golpea el suelo." },
    { id: "fragmento", n: "Fragmentos de roca", tipo: "proyectil", jefe: "coloso",
      desc: "Esquirlas con parábola que caen desde el techo." },
    { id: "pluma", n: "Pluma ardiente", tipo: "proyectil", jefe: "fenix",
      desc: "Proyectil del Fénix mientras vuela." },
    { id: "ascua", n: "Ascua", tipo: "proyectil", jefe: "fenix",
      desc: "Brasa que deja al picar y al renacer." }
  ];
  const CAT_ELEMS = [
    { id: "todos", n: "Todos" }, { id: "proyectil", n: "Proyectiles" },
    { id: "zona", n: "Zonas" }, { id: "invocacion", n: "Invocaciones" },
    { id: "efecto", n: "Efectos" }
  ];
  const TIPO_ELEM = { proyectil: "proyectil", zona: "zona",
                      invocacion: "invocación", efecto: "efecto" };
  const ORD_ELEM = { proyectil: 0, zona: 1, invocacion: 2, efecto: 3 };

  // Elementos de jefe (de la tabla de arriba) + los 14 efectos de
  // BOSQUE_EFECTOS, leídos de SU catálogo en vivo.
  function listaElementos() {
    const out = ELEMENTOS_JEFE.map((e) => Object.assign({}, e));
    const E = EFE();
    if (E && typeof E.catalogo === "function") {
      E.catalogo().forEach((c) => out.push({
        id: "efecto/" + c.id, n: c.n, tipo: "efecto", jefe: null,
        efecto: c.id, canal: c.canal, dur: c.dur, forma: c.forma,
        color: (c.v && c.v.color) || "#ffe07a",
        desc: "Efecto de partículas de BOSQUE_EFECTOS (canal " + c.canal + ", " + c.dur +
              " centésimas). Aparece y desaparece con quien lo llama: " +
              "aparición, desaparición, avisos y ambiente."
      }));
    }
    out.sort((a, b) => (ORD_ELEM[a.tipo] || 0) - (ORD_ELEM[b.tipo] || 0));
    return out;
  }
  function nombreJefe(k) { const d = fichaJefeDe(k); return d ? (d.nombre || k) : k; }

  function pintarCatelCategorias() {
    const caja = document.getElementById("ed-catel-cats");
    if (!caja) return;
    caja.innerHTML = "";
    CAT_ELEMS.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ed-chip" + (catelFiltro === c.id ? " on" : "");
      b.dataset.catel = c.id;
      b.textContent = c.n;
      b.title = "Filtrar por " + c.n.toLowerCase();
      b.addEventListener("click", () => { catelFiltro = c.id; pintarCatelCategorias(); pintarCatel(); });
      caja.appendChild(b);
    });
  }

  function elementosFiltrados() {
    const inp = document.getElementById("ed-catel-busca");
    const txt = (inp ? inp.value : "").trim().toLowerCase();
    return listaElementos().filter((e) => {
      if (catelFiltro !== "todos" && e.tipo !== catelFiltro) return false;
      if (!txt) return true;
      const dueno = e.jefe ? nombreJefe(e.jefe) : "";
      return (e.n + " " + e.desc + " " + e.tipo + " " + dueno + " " + (e.efecto || ""))
        .toLowerCase().indexOf(txt) >= 0;
    });
  }

  // Miniatura del elemento: SIEMPRE el dibujo real de su dueño
  // (JB.dibProy / JB.dibZona / skin de la araña) y, para los
  // efectos, una leyenda con SU color y SU forma.
  function pintarIconoElemento(cv, e) {
    const g = cv.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    const J = JB();
    if (e.jefe && J && typeof J.crear === "function") {
      const st = { jefe: J.crear(0, 0, e.jefe) };
      let ok = false;
      if (e.tipo === "zona")
        ok = J.dibZona(g, { x: 4, y: 14, w: 36, h: 16, t: 60, clave: e.id }, st);
      else if (e.tipo === "proyectil")
        ok = J.dibProy(g, { x: 12, y: 14, w: 20, h: 16, clave: e.id }, st);
      if (ok) return;
    }
    if (e.tipo === "invocacion") {
      const SK = window.BOSQUE_SKINS;
      if (SK && typeof SK.previsualizar === "function" &&
          SK.previsualizar("enemigo", "arana", "original", cv)) return;
    }
    const cx = cv.width / 2, cy = cv.height / 2;
    const col = e.color || "#ffe07a";
    g.fillStyle = col; g.strokeStyle = col;
    const f = e.forma || "particula";
    if (f === "rect") { g.fillRect(cx - 3, cy - 10, 6, 20); g.fillRect(cx - 10, cy - 3, 20, 6); }
    else if (f === "disc") { g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.fill(); }
    else if (f === "anillo") { g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.stroke(); }
    else if (f === "corazon") {
      g.beginPath(); g.moveTo(cx, cy + 9);
      g.bezierCurveTo(cx - 12, cy - 1, cx - 6, cy - 10, cx, cy - 4);
      g.bezierCurveTo(cx + 6, cy - 10, cx + 12, cy - 1, cx, cy + 9);
      g.closePath(); g.fill();
    } else if (f === "estrella") {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 4 : 11;
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath(); g.fill();
    } else if (f === "arco") {
      g.lineWidth = 3;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(cx, cy + 7, 4 + i * 4, Math.PI, 0); g.stroke(); }
    } else if (f === "destello") {
      g.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4);
        g.lineTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13);
        g.stroke();
      }
    } else g.fillRect(cx - 5, cy - 5, 10, 10);
  }

  function pintarCatel() {
    const caja = document.getElementById("ed-catel-lista");
    if (!caja) return;
    const lista = elementosFiltrados();
    caja.innerHTML = "";
    if (!lista.length) { caja.innerHTML = '<p class="ed-mini">Sin resultados.</p>'; return; }
    let grupo = null;
    lista.forEach((e) => {
      if (e.tipo !== grupo) {
        grupo = e.tipo;
        const g = document.createElement("div");
        g.className = "ed-cat-grupo";
        g.textContent = (CAT_ELEMS.find((c) => c.id === e.tipo) || {}).n || e.tipo;
        caja.appendChild(g);
      }
      const el = document.createElement("button");
      el.type = "button";
      el.className = "ed-cat-item ed-cat-elem" + (catelSel === e.id ? " on" : "");
      el.dataset.elem = e.id;
      el.setAttribute("role", "option");
      const ic = document.createElement("canvas");
      ic.width = 44; ic.height = 44; ic.className = "ed-ico";
      pintarIconoElemento(ic, e);
      const cajaTxt = document.createElement("span");
      const nom = document.createElement("b");
      nom.textContent = e.n;
      const sub = document.createElement("small");
      sub.textContent = e.jefe ? ("de " + nombreJefe(e.jefe)) : "BOSQUE_EFECTOS";
      cajaTxt.appendChild(nom); cajaTxt.appendChild(sub);
      el.appendChild(ic); el.appendChild(cajaTxt);
      el.title = e.n + " — " + (e.jefe ? nombreJefe(e.jefe) : "efectos de partículas");
      el.addEventListener("click", () => { catelSel = e.id; pintarCatel(); fichaElemento(e); });
      caja.appendChild(el);
    });
  }

  function fichaElemento(e) {
    const caja = document.getElementById("ed-catel-det");
    if (!caja || !e) return;
    const dueno = e.jefe ? fichaJefeDe(e.jefe) : null;
    const nomDueno = dueno ? (dueno.nombre || e.jefe) : "";
    let h = '<div class="ed-cat-ficha"><canvas width="96" height="96" id="ed-catel-ico"></canvas><div>';
    h += "<b>" + e.n + '</b> <span class="ed-simbolo">' + (TIPO_ELEM[e.tipo] || e.tipo) + "</span><br>";
    h += "<small>" + (dueno ? "Pertenece a: " + nomDueno
                            : "Pertenece a: BOSQUE_EFECTOS (14 efectos)") + "</small>";
    if (e.tipo === "efecto")
      h += '<p class="ed-mini">Canal ' + e.canal + " · duración " + e.dur +
           " cs · forma " + e.forma + "</p>";
    h += "</div></div>";
    h += "<p>" + e.desc + "</p>";
    h += '<p class="ed-mini"><b>NO es un bloque</b> ni un objeto del mapa: se genera en partida desde ' +
         (dueno ? "su jefe (" + nomDueno + ")" : "BOSQUE_EFECTOS") +
         " y se dibuja con SU código. Por eso vive aquí, organizado por relación.</p>";
    h += '<div class="ed-fila-btn">';
    if (dueno) {
      h += '<button type="button" class="ed-btn ed-ok" id="ed-catel-verjefe">★ Ver la ficha del jefe</button>' +
           '<button type="button" class="ed-btn" id="ed-catel-colocar">✦ Colocar a ' + nomDueno + "</button>";
    } else {
      h += '<button type="button" class="ed-btn" id="ed-catel-verefe">Ver solo los efectos</button>';
    }
    h += "</div>";
    caja.innerHTML = h;
    const ic = document.getElementById("ed-catel-ico");
    if (ic) pintarIconoElemento(ic, e);
    const bv = document.getElementById("ed-catel-verjefe");
    if (bv) bv.addEventListener("click", () => {
      catjSel = e.jefe;
      fijarCatTab("jefes");
      pintarCatj();
      fichaJefe(e.jefe);
    });
    const bc = document.getElementById("ed-catel-colocar");
    if (bc) bc.addEventListener("click", () => colocarJefeEnMapa(e.jefe));
    const be = document.getElementById("ed-catel-verefe");
    if (be) be.addEventListener("click", () => {
      catelFiltro = "efecto";
      const inp = document.getElementById("ed-catel-busca");
      if (inp) inp.value = "";
      pintarCatelCategorias();
      pintarCatel();
    });
  }

  function refrescarCatalogo() {
    if (catModo === "enemigos") pintarCatEnemigos();
    else if (catModo === "jefes") pintarCatj();          // FASE 2.15
    else if (catModo === "elementos") pintarCatel();     // FASE 2.15
    else pintarCatBloques();
    pintarCat2();                                // FASE 2.13
    pintarPropsAvanzadas();
  }

  /* ============================================================
     FASE 2.10 — CONSTRUCCIÓN DEL EDITOR
     ============================================================ */
  function construir() {
    // FASE 2.10.2: la barra principal conserva SUS 6 herramientas; las
    // de la capa de oscuridad van en un grupo aparte dentro de su panel.
    const botonesDe = (lista) => lista.map((h) =>
      '<button type="button" data-her="' + h.id + '" title="' + h.n + " (" + h.t + ')">' +
        '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" focusable="false">' +
        h.svg + "</svg> " + h.n + "</button>").join("");
    const herrBotones = botonesDe(HERRAMIENTAS.filter((h) => !h.osc));
    const herrOscBotones = botonesDe(HERRAMIENTAS.filter((h) => h.osc));

    const caja = document.createElement("div");
    caja.innerHTML =
      '<div class="ed-panel" id="ed-niveles">' +

      // ---------- barra superior ----------
      '<div class="ed-barra">' +
      '  <span class="ed-tit">EDITOR DE NIVELES 2.0</span>' +
      // ---- FASE 2.18 (§3): el MISMO editor para los DOS juegos ----
      '  <label class="ed-campo" id="ed-juego-campo" title="Qué juego se edita (el editor es siempre el mismo)">' +
      'Juego <select id="ed-juego">' +
      '<option value="bosque">Bosque</option>' +
      '<option value="mundo">Nuestro Mundo</option>' +
      "</select></label>" +
      '  <button type="button" id="ed-toggle-izq" class="ed-btn ed-solo-mini" title="Mostrar la paleta">☰</button>' +
      '  <input type="text" id="ed-nombre" class="ed-inp" value="Mi nivel" title="Nombre del proyecto">' +
      '  <label class="ed-campo">Nivel <select id="ed-nivel"></select></label>' +
      '  <span id="ed-estado" class="ed-estado ed-bien">…</span>' +
      '  <span class="ed-sep"></span>' +
      '  <button type="button" id="ed-guardar" class="ed-btn" title="Guardar el proyecto con nombre en este navegador">⤓ Guardar</button>' +
      '  <button type="button" id="ed-deshacer" class="ed-btn">↶ Deshacer</button>' +
      '  <button type="button" id="ed-rehacer" class="ed-btn">↷ Rehacer</button>' +
      '  <button type="button" id="ed-probar" class="ed-btn ed-ok">▶ Probar</button>' +
      '  <button type="button" id="ed-export" class="ed-btn" title="Exportar el proyecto completo como JSON">⤒ Exportar</button>' +
      '  <button type="button" id="ed-import" class="ed-btn" title="Importar un proyecto JSON desde el cuadro de la derecha">⤓ Importar</button>' +
      '  <button type="button" id="ed-config" class="ed-btn">⚙ Config</button>' +
      '  <span style="flex:1"></span>' +
      '  <button type="button" id="ed-toggle-der" class="ed-btn ed-solo-mini" title="Mostrar inspector y capas">☰</button>' +
      '  <button type="button" id="ed-salir" class="ed-btn ed-peligro">✕ Salir</button>' +
      "</div>" +

      '<div class="ed-cuerpo">' +

      // ---------- izquierda: herramientas + buscador + paleta ----------
      '<aside class="ed-izq" id="ed-izq">' +
      '  <input type="search" id="ed-busca" class="ed-busca" placeholder="Buscar símbolo o nombre…" autocomplete="off">' +
      '  <div id="ed-busca-aviso" class="ed-mini" style="padding:0 8px"></div>' +
      '  <div class="ed-herr" id="ed-herr" role="toolbar" aria-label="Herramientas">' + herrBotones + "</div>" +
      '  <div class="ed-paleta" id="ed-paleta" aria-label="Símbolos"></div>' +
      "</aside>" +

      // ---------- centro: zoom + lienzo + acciones de mapa ----------
      '<main class="ed-zona">' +
      '  <div class="ed-zoomb">' +
      '    <button type="button" id="ed-zoom-menos" class="ed-btn" title="Alejar">−</button>' +
      '    <span id="ed-zoom-txt">100%</span>' +
      '    <button type="button" id="ed-zoom-mas" class="ed-btn" title="Acercar">+</button>' +
      '    <button type="button" id="ed-zoom-100" class="ed-btn">100%</button>' +
      '    <button type="button" id="ed-zoom-ajustar" class="ed-btn" title="Ajustar el mapa a la ventana">Ajustar</button>' +
      '    <button type="button" id="ed-cuadricula" class="ed-btn on">Rejilla</button>' +
      '    <span style="flex:1"></span>' +
      '    <canvas id="ed-minimapa" width="210" height="74" title="Minimapa: clic para centrar el mapa"></canvas>' +
      "  </div>" +
      '  <div class="ed-lienzo-c" id="ed-lienzo-c"><canvas id="ed-lienzo"></canvas></div>' +
      '  <div class="ed-acciones">' +
      '    <button type="button" id="ed-copiar" class="ed-btn">⧉ Copiar mapa</button>' +
      '    <button type="button" id="ed-descargar" class="ed-btn">⭳ Descargar mapa</button>' +
      '    <button type="button" id="ed-importar" class="ed-btn">⬆ Importar del cuadro</button>' +
      '    <button type="button" id="ed-fila-arriba" class="ed-btn">＋ Fila arriba</button>' +
      '    <button type="button" id="ed-fila-abajo" class="ed-btn">＋ Fila abajo</button>' +
      '    <button type="button" id="ed-fila-menos" class="ed-btn">－ Quita la última fila</button>' +
      '    <button type="button" id="ed-revertir" class="ed-btn">↺ Revertir</button>' +
      "  </div>" +
      '  <textarea id="ed-salida" spellcheck="false" placeholder="Aquí sale tu mapa (bloque «mapa: [ … ]» de config.js). También puedes pegar aquí un mapa y pulsar «⬆ Importar del cuadro»."></textarea>' +
      '  <p class="ed-nota">Pinta con clic izquierdo (clic derecho = borrar). «▶ Probar» juega justo lo que ves; ' +
      "«⧉ Copiar» o «⭳ Descargar» te lo dan para pegarlo en config.js. " +
      "Un mapa puede tener más de 13 filas: «＋ Fila arriba / abajo» hace cuevas (mínimo 13). " +
      "Todo lo que edites se deshace con ↶ (Ctrl+Z) y se rehace con ↷ (Ctrl+Mayús+Z); " +
      "además se guarda un borrador automático por nivel.</p>" +
      "</main>" +

      // ---------- derecha: aviso + inspector + capas + datos ----------
      '<aside class="ed-der" id="ed-der">' +
      '  <div class="ed-borr" id="ed-borrador" hidden>' +
      '    <span id="ed-borrador-txt"></span>' +
      '    <div class="ed-fila-btn">' +
      '      <button type="button" id="ed-borr-recuperar" class="ed-btn ed-ok">⤴ Recuperar</button>' +
      '      <button type="button" id="ed-borr-descartar" class="ed-btn ed-peligro">🗑 Descartar</button>' +
      "    </div>" +
      "  </div>" +
      "  <h3>Niveles <span id=\"ed-niv-cuenta\" class=\"ed-mini\"></span></h3>" +
      '  <div id="ed-niv-lista" class="ed-niv-lista" aria-label="Lista de niveles"></div>' +
      '  <div class="ed-fila-btn">' +
      '    <input type="text" id="ed-niv-nuevo-nom" class="ed-inp" placeholder="Nombre del nuevo nivel" aria-label="Nombre del nuevo nivel">' +
      '    <button type="button" id="ed-niv-nuevo" class="ed-btn ed-ok" title="Crear un nivel nuevo y vacío con ese nombre">＋ Crear</button>' +
      '    <button type="button" id="ed-niv-dup" class="ed-btn" title="Duplicar el nivel actual como plantilla">⧉ Duplicar</button>' +
      "  </div>" +
      "  <h3>Inspector</h3>" +
      '  <div id="ed-inspector"></div>' +
      '  <div class="ed-fila-btn">' +
      '    <button type="button" id="ed-copiar-obj" class="ed-btn" title="Copiar los objetos seleccionados">⧉ Copiar</button>' +
      '    <button type="button" id="ed-pegar-obj" class="ed-btn" title="Pegar donde está el ratón">⤓ Pegar</button>' +
      '    <button type="button" id="ed-ins-duplicar" class="ed-btn">＋ Duplicar</button>' +
      '    <button type="button" id="ed-ins-borrar" class="ed-btn ed-peligro">✖ Borrar</button>' +
      "  </div>" +
      // ---- FASE 2.17: voltear la selección (grupo) ----
      '  <div class="ed-fila-btn">' +
      '    <button type="button" id="ed-voltear-h" class="ed-btn" title="Voltear la selección en horizontal (tecla X)">⇋ Voltear H</button>' +
      '    <button type="button" id="ed-voltear-v" class="ed-btn" title="Voltear la selección en vertical (tecla Y)">⇅ Voltear V</button>' +
      '    <button type="button" id="ed-girar" class="ed-btn" title="Girar la selección 90° en sentido horario (tecla R)">⟳ Girar 90°</button>' +
      "  </div>" +
      // ---- FASE 2.12.2/2.12.3/2.15: CATÁLOGO (4 secciones) ----
      '  <h3 id="ed-h3-cat">Catálogo <span id="ed-cat-cuenta" class="ed-mini"></span></h3>' +
      '  <div id="ed-cat">' +
      '    <div class="ed-cat-tabs">' +
      '      <button type="button" class="ed-btn on" data-cat-tab="bloques">Bloques</button>' +
      '      <button type="button" class="ed-btn" data-cat-tab="enemigos">Enemigos</button>' +
      // ---- FASE 2.15: las DOS secciones nuevas (§3 y §4) ----
      '      <button type="button" class="ed-btn" data-cat-tab="jefes">Jefes</button>' +
      '      <button type="button" class="ed-btn" data-cat-tab="elementos">Elementos</button>' +
      "    </div>" +
      '    <div id="ed-cat-bloques">' +
      '      <input type="search" id="ed-cat-busca" class="ed-busca" placeholder="Buscar bloque, símbolo o comportamiento…" autocomplete="off">' +
      '      <div id="ed-cat-cats" class="ed-cat-cats" role="group" aria-label="Categorías"></div>' +
      '      <div id="ed-cat-lista" class="ed-cat-lista" role="listbox" aria-label="Bloques"></div>' +
      '      <div id="ed-cat-det" class="ed-cat-det">Elige un bloque para ver su ficha: miniatura, colisión y qué hace al jugarlo.</div>' +
      // ---- FASE 2.13: SECCIÓN PROPIA DE LOS 8 BLOQUES NUEVOS ----
      // (contenedores distintos: los contratos de la 2.12 siguen
      //  midiendo SOLO #ed-cat-lista y #ed-cat-cats)
      '      <div id="ed-cat2">' +
      '        <h4 id="ed-cat2-tit">Expansión 2.13 · 8 bloques nuevos <span id="ed-cat2-cuenta" class="ed-mini"></span></h4>' +
      '        <div id="ed-cat2-cats" class="ed-cat-cats" role="group" aria-label="Categorías de los bloques nuevos"></div>' +
      '        <div id="ed-cat2-lista" class="ed-cat-lista" role="listbox" aria-label="Bloques nuevos"></div>' +
      '        <div id="ed-cat2-det" class="ed-cat-det">Elige un bloque nuevo: miniatura, colisión, comportamiento real y sus propiedades con límite.</div>' +
      "      </div>" +
      "    </div>" +
      '    <div id="ed-cat-enemigos" hidden>' +
      '      <input type="search" id="ed-cate-busca" class="ed-busca" placeholder="Buscar enemigo o comportamiento…" autocomplete="off">' +
      '      <div id="ed-cate-cats" class="ed-cat-cats" role="group" aria-label="Categorías de enemigos"></div>' +
      '      <div id="ed-cate-lista" class="ed-cat-lista" role="listbox" aria-label="Enemigos"></div>' +
      '      <div id="ed-cate-det" class="ed-cat-det">Elige un enemigo para ver su ficha: dibujo, stats, IA y propiedades.</div>' +
      '      <div id="ed-cate-props"></div>' +
      "    </div>" +
      // ---- FASE 2.15 §3: SECCIÓN INDEPENDIENTE «JEFES» (los 5) ----
      '    <div id="ed-catj" hidden>' +
      '      <input type="search" id="ed-catj-busca" class="ed-busca" placeholder="Buscar jefe, fase o habilidad…" autocomplete="off">' +
      '      <div id="ed-catj-cats" class="ed-cat-cats" role="group" aria-label="Categorías de jefes"></div>' +
      '      <div id="ed-catj-lista" class="ed-cat-lista" role="listbox" aria-label="Jefes"></div>' +
      '      <div id="ed-catj-det" class="ed-cat-det">Elige un jefe para ver su ficha: miniatura, habilidades, vida/daño, fases y sus elementos.</div>' +
      "    </div>" +
      // ---- FASE 2.15 §4: ELEMENTOS ESPECIALES (relación, sin bloques) ----
      '    <div id="ed-catel" hidden>' +
      '      <input type="search" id="ed-catel-busca" class="ed-busca" placeholder="Buscar elemento, jefe o efecto…" autocomplete="off">' +
      '      <div id="ed-catel-cats" class="ed-cat-cats" role="group" aria-label="Categorías de elementos"></div>' +
      '      <div id="ed-catel-lista" class="ed-cat-lista" role="listbox" aria-label="Elementos especiales"></div>' +
      '      <div id="ed-catel-det" class="ed-cat-det">Elige un elemento para ver a quién pertenece (jefe o enemigo) y su vista previa. Ninguno es un bloque: se generan en partida.</div>' +
      "    </div>" +
      "  </div>" +
      '  <h3 id="ed-h3-osc">Oscuridad (capa 2)</h3>' +
      '  <div id="ed-oscuridad">' +
      '    <div class="ed-herr" id="ed-herr-osc" role="toolbar" aria-label="Herramientas de la capa de oscuridad">' + herrOscBotones + "</div>" +
      '    <div class="ed-campo2"><label>Capa de oscuridad</label><input type="checkbox" id="ed-osc-on"></div>' +
      '    <div class="ed-campo2"><label>Ver la capa en el lienzo (comparar)</label><input type="checkbox" id="ed-osc-ver" checked></div>' +
      '    <div class="ed-campo2"><label>Base (tinte general)</label><input type="range" id="ed-osc-base" min="0" max="100" value="0"></div>' +
      '    <div class="ed-campo2"><label>Opacidad</label><input type="range" id="ed-osc-opac" min="0" max="100" value="92"></div>' +
      '    <div class="ed-campo2"><label>Intensidad</label><input type="range" id="ed-osc-inte" min="0" max="100" value="100"></div>' +
      '    <div class="ed-campo2"><label>Suavizado (px)</label><input type="range" id="ed-osc-ext" min="0" max="48" value="6"></div>' +
      '    <div class="ed-campo2"><label>Intensidad del pincel</label><input type="range" id="ed-osc-valor" min="5" max="100" value="80"></div>' +
      '    <div class="ed-campo2"><label>Radio de la luz (px)</label><input type="range" id="ed-osc-radio" min="8" max="400" step="8" value="128"></div>' +
      '    <div class="ed-campo2"><label>Fuerza de la luz</label><input type="range" id="ed-osc-fuerza" min="0" max="100" value="100"></div>' +
      '    <div class="ed-mini" id="ed-osc-info">Sin capa: el nivel se ve exactamente igual que siempre.</div>' +
      '    <p class="ed-mini">Herramientas «Oscuridad» (O) y «Luz» (N): pinta con clic izquierdo y borra con clic derecho.</p>' +
      '    <div class="ed-fila-btn"><button type="button" id="ed-osc-borrar" class="ed-btn ed-peligro">🗑 Borrar la capa</button></div>' +
      "  </div>" +
      '  <h3 id="ed-h3-capas">Capas (9)</h3>' +
      '  <div id="ed-capas"></div>' +
      "  <h3>Estadísticas</h3>" +
      '  <div id="ed-stats" class="ed-stats"></div>' +
      '  <h3 id="ed-h3-sistemas">Sistemas conectados (7)</h3>' +
      '  <div id="ed-sistemas" class="ed-stats"></div>' +
      '  <h3 id="ed-h3-proy">Proyecto (JSON)</h3>' +
      '  <textarea id="ed-proy-salida" spellcheck="false" placeholder="Aquí sale el proyecto completo (mapa + objetos + capas) al pulsar «⤒ Exportar». Pega aquí un proyecto y pulsa «⤓ Importar» de la barra para cargarlo."></textarea>' +
      '  <div class="ed-fila-btn" id="ed-proy-acciones">' +
      '    <button type="button" id="ed-export-arch" class="ed-btn">⭳ Descargar .json</button>' +
      '    <button type="button" id="ed-borr-todo" class="ed-btn">Borrar borradores</button>' +
      "  </div>" +
      "</aside>" +

      "</div>" +   // .ed-cuerpo

      // ---------- modal de configuración (dentro del panel) ----------
      '<div class="ed-modal" id="ed-conf" hidden>' +
      '  <div class="ed-caja">' +
      "    <h2>⚙ Configuración del editor</h2>" +
      '    <div class="ed-campo2"><label>Nombre del proyecto</label><input type="text" id="ed-conf-nombre" value="Mi nivel"></div>' +
      '    <div class="ed-campo2"><label>Guardar borradores automáticamente</label><input type="checkbox" id="ed-conf-auto" checked></div>' +
      '    <div class="ed-campo2"><label>Mostrar la rejilla</label><input type="checkbox" id="ed-conf-grid" checked></div>' +
      '    <div class="ed-campo2"><label>Zoom</label><select id="ed-conf-zoom">' +
      '<option value="0.5">50%</option><option value="0.75">75%</option><option value="1" selected>100%</option>' +
      '<option value="1.5">150%</option><option value="2">200%</option><option value="3">300%</option>' +
      "</select></div>" +
      "    <h3>Proyectos guardados en este navegador</h3>" +
      '    <div class="ed-lista" id="ed-conf-proys"></div>' +
      "    <h3>Borradores automáticos</h3>" +
      '    <div class="ed-lista" id="ed-conf-borrs"></div>' +
      '    <div class="ed-fila-btn">' +
      '      <button type="button" id="ed-conf-borrar-borrs" class="ed-btn ed-peligro">Borrar todos los borradores</button>' +
      '      <button type="button" id="ed-conf-cerrar" class="ed-btn ed-ok">Cerrar</button>' +
      "    </div>" +
      "  </div>" +
      "</div>" +

      "</div>" +   // .ed-panel
      '<button type="button" id="ed-volver" class="ed-volver" hidden>◀ Volver al editor</button>';
    document.body.appendChild(caja);

    panel = document.getElementById("ed-niveles");
    paleta = document.getElementById("ed-paleta");
    lienzo = document.getElementById("ed-lienzo");
    selNiv = document.getElementById("ed-nivel");
    estadoEl = document.getElementById("ed-estado");
    salida = document.getElementById("ed-salida");
    btnVolver = document.getElementById("ed-volver");

    // selector de nivel: escena + los oficiales + los propios
    // (FASE 2.11.1: la lista se refresca con refrescarListaNiveles)
    refrescarListaNiveles();
    selNiv.addEventListener("change", () => irANivel(Number(selNiv.value)));

    // ---- FASE 2.18 (§3): el mismo editor para el Bosque y Mundo ----
    selJuego = document.getElementById("ed-juego");
    if (selJuego) {
      selJuego.value = modo;
      selJuego.addEventListener("change", () => cambiarJuego(selJuego.value));
    }
    aplicarModoUI();

    // panel de gestión de niveles (FASE 2.11.1)
    document.getElementById("ed-niv-nuevo").addEventListener("click", () => {
      const inp = document.getElementById("ed-niv-nuevo-nom");
      crearNivel(inp ? inp.value : "");
      if (inp) inp.value = "";
    });
    document.getElementById("ed-niv-nuevo-nom").addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); document.getElementById("ed-niv-nuevo").click(); }
    });
    document.getElementById("ed-niv-dup").addEventListener("click", () => duplicarNivel(niv));
    document.getElementById("ed-niv-lista").addEventListener("click", (e) => {
      const b = e.target.closest ? e.target.closest("button[data-acc]") : null;
      if (b) accionNivel(b.dataset.acc, b.dataset.n);
    });

    // nombre del proyecto (arriba y en el modal van siempre a la par)
    const nom = document.getElementById("ed-nombre");
    const nomC = document.getElementById("ed-conf-nombre");
    nom.addEventListener("input", () => fijarNombre(nom.value));
    nomC.addEventListener("input", () => fijarNombre(nomC.value));

    // FASE 2.12.2/2.12.3: catálogo de bloques y de enemigos
    conectarCatalogo();
  }

  // Fija el nombre del proyecto en el estado y en los dos campos
  function fijarNombre(v) {
    nombreProyecto = v;
    const a = document.getElementById("ed-nombre");
    const b = document.getElementById("ed-conf-nombre");
    if (a && a.value !== v) a.value = v;
    if (b && b.value !== v) b.value = v;
    refrescarStats();
  }
  // ------------------------------------------------------------
  // Eventos
  // ------------------------------------------------------------
  function celdaDe(ev) {
    const r = lienzo.getBoundingClientRect();
    const tcx = cols ? r.width / cols : T;
    const tcy = filas.length ? r.height / filas.length : T;
    return { c: Math.floor((ev.clientX - r.left) / tcx), f: Math.floor((ev.clientY - r.top) / tcy) };
  }
  function clampP(p) {
    return { c: Math.max(0, Math.min(cols - 1, p.c)), f: Math.max(0, Math.min(filas.length - 1, p.f)) };
  }

  function conectar() {
    // --- ratón sobre el lienzo ---
    lienzo.addEventListener("contextmenu", (e) => e.preventDefault());
    lienzo.addEventListener("mousedown", (e) => {
      e.preventDefault();
      const p = celdaDe(e);

      // Selección: clic sobre objeto = elegirlo; arrastrar = mover
      // (si ya estaba elegido) o marquesina (si no).
      if (herramienta === "seleccion") {
        if (e.button === 2) {                      // clic derecho = borrar ese objeto
          const obj = objetoEn(p.c, p.f);
          if (obj) { fijarSeleccion([obj]); borrarSeleccion(); }
          return;
        }
        iniciarSeleccion(p, e);
        return;
      }
      if (e.button === 2) {                        // clic derecho = borrar siempre
        hist.cerrar();
        if (herramienta === "oscuridad") {          // FASE 2.10.2
          pintando = true; pintarOscuridad(p.c, p.f, 0); return;
        }
        if (herramienta === "luz") { colocarFuente(p.c, p.f); return; }
        if (herramienta === "rellenoOsc") { rellenarOscuridad(p.c, p.f, 0); return; }
        pintarCelda(p.c, p.f, ".");
        return;
      }
      hist.cerrar();                               // cierra un trazo anterior colgado

      // ---- FASE 2.10.2: CAPA DE OSCURIDAD Y FUENTES DE LUZ ----
      // Pintar/borrar oscuridad NO toca el terreno: es otra capa.
      if (herramienta === "oscuridad") {
        pintando = true;                           // un arrastre = un comando
        pintarOscuridad(p.c, p.f, oscValor);
        return;
      }
      if (herramienta === "luz") { colocarFuente(p.c, p.f); return; }
      if (herramienta === "rellenoOsc") { rellenarOscuridad(p.c, p.f, oscValor); return; }

      if (herramienta === "goma") { pintarCelda(p.c, p.f, "."); return; }

      if (herramienta === "relleno") {
        if (!capaPermite(p.c, p.f, sel)) { avisarCapa(); return; }
        hist.ejecutar("relleno " + sel, () => {
          HERR.rellenar(filas, p.c, p.f, sel, (c, f) => capaPermite(c, f, sel));
          sincronizar();
        });
        baseSucia = true; pintarLienzo(); actualizarEstado();
        return;
      }

      if (herramienta === "linea" || herramienta === "rect") {
        geom = { c1: p.c, f1: p.f, c2: p.c, f2: p.f };
        pedirPintar();
        return;
      }

      pintando = true;                             // pincel (o goma con el botón derecho)
      pintarCelda(p.c, p.f, sel);
    });

    window.addEventListener("mouseup", (e) => {
      if (herramienta === "seleccion") {
        if (selModo) finalizarSeleccion(clampP(celdaDe(e)), e);
        return;
      }
      if (pintando) { pintando = false; hist.cerrar(); actualizarEstado(); }
      if (geom) {
        const g0 = geom;
        geom = null;
        const p = clampP(celdaDe(e));
        const valida = (c, f, ch) => capaPermite(c, f, ch);
        if (herramienta === "linea") {
          if (capaPermite(g0.c1, g0.f1, sel)) {
            hist.ejecutar("línea " + sel, () => {
              HERR.linea(filas, g0.c1, g0.f1, p.c, p.f, sel, valida);
              sincronizar();
            });
          } else avisarCapa();
        } else {
          if (capaPermite(g0.c1, g0.f1, sel)) {
            hist.ejecutar("rectángulo " + sel, () => {
              HERR.rectangulo(filas, g0.c1, g0.f1, p.c, p.f, sel, false, valida);
              sincronizar();
            });
          } else avisarCapa();
        }
        baseSucia = true; pintarLienzo(); actualizarEstado();
      }
    });

    lienzo.addEventListener("mousemove", (e) => {
      const p = celdaDe(e);
      if (!hover || hover.c !== p.c || hover.f !== p.f) { hover = p; pedirPintar(); }
      if (herramienta === "seleccion") { moverSeleccion(p, e); return; }
      if (herramienta === "luz") return;           // FASE 2.10.2: una luz por clic
      if (herramienta === "rellenoOsc") return;    // FASE 2.12.1: un clic, un relleno
      if (geom) { geom.c2 = p.c; geom.f2 = p.f; pedirPintar(); return; }
      if (!pintando) return;
      // FASE 2.10.2: el arrastre continúa pintando (o borrando) la capa
      if (herramienta === "oscuridad") {
        pintarOscuridad(p.c, p.f, (e.buttons & 2) ? 0 : oscValor);
        return;
      }
      pintarCelda(p.c, p.f, (e.buttons & 2) ? "." : sel);
    });

    lienzo.addEventListener("mouseleave", () => {          // al salir, el recuadro se va
      if (hover) { hover = null; pedirPintar(); }
    });

    // --- zoom con la rueda (Ctrl) y vista del minimapa ---
    const cont = document.getElementById("ed-lienzo-c");
    cont.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey) return;       // sin Ctrl: scroll normal del mapa
      e.preventDefault();
      fijarZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
    }, { passive: false });
    cont.addEventListener("scroll", () => pintarMinimapa());
    document.getElementById("ed-minimapa").addEventListener("click", centrarEnMinimapa);
    window.addEventListener("resize", () => pintarMinimapa());

    // --- buscador y herramientas de la izquierda ---
    document.getElementById("ed-busca").addEventListener("input", (e) => filtrarPaleta(e.target.value));
    document.getElementById("ed-herr").addEventListener("click", (e) => {
      const b = e.target.closest ? e.target.closest("button[data-her]") : null;
      if (b) fijarHerramienta(b.dataset.her);
    });
    // FASE 2.10.2: las herramientas de la capa de oscuridad (grupo propio)
    document.getElementById("ed-herr-osc").addEventListener("click", (e) => {
      const b = e.target.closest ? e.target.closest("button[data-her]") : null;
      if (b) fijarHerramienta(b.dataset.her);
    });

    // --- capas de la derecha ---
    document.getElementById("ed-capas").addEventListener("click", (e) => {
      const b = e.target.closest ? e.target.closest("button[data-acc]") : null;
      if (b) accionCapa(b.dataset.acc, b.dataset.capa);
    });

    // --- botones de SIEMPRE (los mismos IDs de siempre) ---
    document.getElementById("ed-probar").addEventListener("click", probar);
    document.getElementById("ed-copiar").addEventListener("click", copiar);
    document.getElementById("ed-descargar").addEventListener("click", descargar);
    document.getElementById("ed-importar").addEventListener("click", () => importar(salida.value));
    document.getElementById("ed-fila-arriba").addEventListener("click", filaArriba);
    document.getElementById("ed-fila-abajo").addEventListener("click", filaAbajo);
    document.getElementById("ed-fila-menos").addEventListener("click", quitarFila);
    document.getElementById("ed-deshacer").addEventListener("click", deshacer);
    document.getElementById("ed-rehacer").addEventListener("click", rehacer);
    document.getElementById("ed-revertir").addEventListener("click", revertir);
    document.getElementById("ed-salir").addEventListener("click", () => {
      // FASE 2.18 (§3): en Mundo «salir» guarda el NIVEL (no hay borradores)
      if (esMundo()) sincronizarNivelPropio();
      else guardarBorrador();                       // al salir, NADA se pierde
      location.href = location.pathname;
    });
    btnVolver.addEventListener("click", () => {
      // FASE 2.18 (§3): cada juego se detiene con el SUYO
      if (esMundo()) { if (window.JUEGO && window.JUEGO.salir) window.JUEGO.salir(); }
      else if (window.BOSQUE_JUEGO && window.BOSQUE_JUEGO.parar) window.BOSQUE_JUEGO.parar();  // el teclado queda libre
      btnVolver.hidden = true;
      panel.hidden = false;
      actualizarEstado();
    });

    // --- barra superior: guardar / exportar / importar / config ---
    document.getElementById("ed-guardar").addEventListener("click", guardarProyecto);
    document.getElementById("ed-export").addEventListener("click", exportarProyecto);
    document.getElementById("ed-import").addEventListener("click", () =>
      importarProyecto(document.getElementById("ed-proy-salida").value));
    document.getElementById("ed-config").addEventListener("click", () => abrirConfig());
    document.getElementById("ed-export-arch").addEventListener("click", descargarProyecto);
    document.getElementById("ed-borr-todo").addEventListener("click", () => {
      if (GUARD) GUARD.borrarTodosBorradores();
      refrescarListasConfig(); avisarBorrador(); refrescarStats();
      mostrar("ed-estado ed-bien", "🗑 borradores borrados");
    });

    // --- objetos del inspector ---
    document.getElementById("ed-copiar-obj").addEventListener("click", copiarSeleccion);
    document.getElementById("ed-pegar-obj").addEventListener("click", pegarPortapapeles);
    document.getElementById("ed-ins-duplicar").addEventListener("click", duplicarSeleccion);
    document.getElementById("ed-ins-borrar").addEventListener("click", borrarSeleccion);
    // FASE 2.17: voltear la selección (grupo)
    document.getElementById("ed-voltear-h").addEventListener("click", () => voltearSeleccion("h"));
    document.getElementById("ed-voltear-v").addEventListener("click", () => voltearSeleccion("v"));
    // FASE 2.19 (§5): girar 90° el grupo (solo tipos con 4 direcciones)
    document.getElementById("ed-girar").addEventListener("click", girarSeleccion);

    // --- FASE 2.10.2: panel de la CAPA DE OSCURIDAD ---
    const oscEsc = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", () => fn(el));
    };
    oscEsc("ed-osc-base",   (el) => ajustarOscuridad("base", (+el.value) / 100));
    oscEsc("ed-osc-opac",   (el) => ajustarOscuridad("opacidad", (+el.value) / 100));
    oscEsc("ed-osc-inte",   (el) => ajustarOscuridad("intensidad", (+el.value) / 100));
    oscEsc("ed-osc-ext",    (el) => ajustarOscuridad("extension", +el.value));
    oscEsc("ed-osc-valor",  (el) => { oscValor = Math.min(1, Math.max(0.05, (+el.value) / 100)); refrescarOscuridad(); });
    oscEsc("ed-osc-radio",  (el) => { oscRadio = Math.max(8, +el.value); refrescarOscuridad(); });
    oscEsc("ed-osc-fuerza", (el) => { oscFuerza = Math.min(1, Math.max(0, (+el.value) / 100)); refrescarOscuridad(); });
    const oscOn = document.getElementById("ed-osc-on");
    if (oscOn) oscOn.addEventListener("change", () => {
      hist.ejecutar(oscOn.checked ? "activar oscuridad" : "desactivar oscuridad", () => {
        if (oscOn.checked) capaOscuridad(); else oscuridad = null;
      });
      baseSucia = true; pedirPintar(); actualizarEstado(); refrescarOscuridad();
    });
    const oscBor = document.getElementById("ed-osc-borrar");
    if (oscBor) oscBor.addEventListener("click", borrarOscuridad);
    // FASE 2.12.1: ocultar la capa SOLO para comparar (no cambia el documento)
    const oscVerEl = document.getElementById("ed-osc-ver");
    if (oscVerEl) oscVerEl.addEventListener("change", () => {
      oscVer = !!oscVerEl.checked;
      pedirPintar();
      mostrar("ed-estado ed-bien", oscVer ? "🌙 capa visible en el lienzo"
                                           : "👁 capa oculta (el nivel se ve sin ella)");
    });

    // --- aviso de borrador ---
    document.getElementById("ed-borr-recuperar").addEventListener("click", recuperarBorrador);
    document.getElementById("ed-borr-descartar").addEventListener("click", descartarBorrador);

    // --- zoom y rejilla ---
    document.getElementById("ed-zoom-menos").addEventListener("click", () => fijarZoom(zoom / 1.25));
    document.getElementById("ed-zoom-mas").addEventListener("click", () => fijarZoom(zoom * 1.25));
    document.getElementById("ed-zoom-100").addEventListener("click", () => fijarZoom(1));
    document.getElementById("ed-zoom-ajustar").addEventListener("click", () => {
      const c = document.getElementById("ed-lienzo-c");
      const z = Math.min(c.clientWidth / Math.max(1, cols * T),
                         c.clientHeight / Math.max(1, filas.length * T));
      fijarZoom(z);
    });
    document.getElementById("ed-cuadricula").addEventListener("click", (e) => {
      cuadricula = !cuadricula;
      e.currentTarget.classList.toggle("on", cuadricula);
      baseSucia = true; pintarLienzo();
    });

    // --- modal de configuración ---
    const modal = document.getElementById("ed-conf");
    document.getElementById("ed-conf-cerrar").addEventListener("click", () => abrirConfig(false));
    modal.addEventListener("click", (e) => { if (e.target === modal) abrirConfig(false); });
    document.getElementById("ed-conf-auto").addEventListener("change", (e) => {
      autoGuardar = e.target.checked;
      if (autoGuardar) programarGuardado();
    });
    document.getElementById("ed-conf-grid").addEventListener("change", (e) => {
      cuadricula = e.target.checked;
      document.getElementById("ed-cuadricula").classList.toggle("on", cuadricula);
      baseSucia = true; pintarLienzo();
    });
    document.getElementById("ed-conf-zoom").addEventListener("change", (e) => fijarZoom(Number(e.target.value)));
    document.getElementById("ed-conf-borrar-borrs").addEventListener("click", () => {
      if (GUARD) GUARD.borrarTodosBorradores();
      refrescarListasConfig(); avisarBorrador(); refrescarStats();
      mostrar("ed-estado ed-bien", "🗑 borradores borrados");
    });

    // --- cajones laterales en pantallas estrechas ---
    document.getElementById("ed-toggle-izq").addEventListener("click", () =>
      document.getElementById("ed-izq").classList.toggle("on"));
    document.getElementById("ed-toggle-der").addEventListener("click", () =>
      document.getElementById("ed-der").classList.toggle("on"));

    // --- teclado (solo con el editor abierto y sin escribir en un campo) ---
    window.addEventListener("keydown", (e) => {
      if (!panel || panel.hidden) return;
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      const k = String(e.key || "").toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (e.altKey) return;
        if (k === "z") { e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); return; }
        if (k === "y") { e.preventDefault(); rehacer(); return; }
        if (k === "s") { e.preventDefault(); guardarProyecto(); return; }
        return;
      }
      if (e.altKey) return;
      const teclas = { v: "seleccion", b: "pincel", e: "goma", g: "relleno",
                       l: "linea", u: "rect",
                       o: "oscuridad", n: "luz" };   // FASE 2.10.2
      if (teclas[k]) { e.preventDefault(); fijarHerramienta(teclas[k]); return; }
      // FASE 2.17: voltear la selección (X = horizontal, Y = vertical)
      if (k === "x" || k === "y") {
        if (seleccion.length) { e.preventDefault(); voltearSeleccion(k === "x" ? "h" : "v"); }
        return;
      }
      // FASE 2.19 (§5): girar 90° la selección (R)
      if (k === "r") {
        if (seleccion.length) { e.preventDefault(); girarSeleccion(); }
        return;
      }
      if (k === "delete" || k === "backspace") {
        if (seleccion.length) { e.preventDefault(); borrarSeleccion(); }
        return;
      }
      if (k === "escape") {
        if (seleccion.length) fijarSeleccion([]);
        abrirConfig(false);
      }
    });
  }

  // ------------------------------------------------------------
  // Arranque
  // ------------------------------------------------------------
  construir();
  hist = HERR.crearHistorial({ limite: 100, sacar: sacar, poner: poner });
  // FASE 2.11.1: se recuperan los niveles creados en este navegador
  try {
    if (GUARD) {
      const propios = GUARD.leerNivelesUsuario();
      if (Array.isArray(propios) && propios.length) CFG.bosque.nivelesUsuario = propios;
    }
  } catch (e) { /* sin almacenamiento: se empieza con los oficiales */ }
  pintarPaleta();
  cargar();
  fijarHerramienta("pincel");
  conectar();

  // ------------------------------------------------------------
  // API para las pruebas automáticas y para ampliar el editor
  // (los nombres viejos de la Etapa 9 siguen intactos)
  // ------------------------------------------------------------
  window.ED_NIVELES = {
    // ---- API original (no se puede romper) ----
    abierto: () => !!panel && !panel.hidden,
    nivel: () => niv,
    cols: () => cols,
    filas: () => serializar(),
    simbolo: () => sel,
    elegirSimbolo: (s) => { if (typeof s === "string" && s.length === 1) { sel = s; marcarPaleta(); return true; } return false; },
    pintar: (c, f, ch) => { hist.cerrar(); pintarCelda(c, f, ch); hist.cerrar(); },   // acción suelta
    validar,
    mapaTxt,
    importar: (txt) => importar(txt),
    probar,
    deshacer,
    revertir,
    nFilas: () => filas.length,
    minFilas: () => FILAS,
    filaArriba,
    filaAbajo,
    quitarFila,

    // ---- ETAPA 10: deshacer/rehacer avanzado ----
    rehacer,
    puedeDeshacer: () => !!hist && hist.puedeDeshacer(),
    puedeRehacer: () => !!hist && hist.puedeRehacer(),
    historial: () => (hist ? hist.cuantos() : 0),

    // ---- ETAPA 10: objetos con ID, selección y propiedades ----
    objetos: () => NIV.clonarObjetos(objetos),
    seleccion: () => seleccion.map((o) => o.id),
    seleccionar: (ids) => {
      const busca = Array.isArray(ids) ? ids : [ids];
      fijarSeleccion(busca.map((id) => NIV.objetoPorId(nivel(), id)).filter(Boolean));
      return seleccion.length;
    },
    objeto: (id) => { const o = NIV.objetoPorId(nivel(), id); return o ? JSON.parse(JSON.stringify(o)) : null; },
    moverA,
    duplicarSeleccion,
    borrarSeleccion,
    copiarSeleccion,
    pegarPortapapeles,
    voltear: voltearSeleccion,               // FASE 2.17
    girar: girarSeleccion,                   // FASE 2.19 (§5)
    tipoGira: (id) => { const o = NIV.objetoPorId(nivel(), id); return !!o && tipoGira(o); },

    // ---- FASE 2.18 (§3): MODO MUNDO (el mismo editor) ----
    modo: () => modo,
    esMundo,
    cambiarJuego,
    aplicarModoUI,
    nivelesMundo: () => listaNiveles().map((x) =>
      ({ n: x.n, nombre: x.nombre, original: !!x.original, tema: x.tema })),
    paletaMundo: () => PALETA_MUNDO.filter((p) => !p.cab).map((p) => p.s),
    propiosMundo: () => mundoPropios.map((x) =>
      ({ n: x.n, nombre: x.nombre, tema: x.tema })),
    guardarMundoNivel,
    oficialMundo: (n) => {
      const of = oficialesMundo();
      n = Number(n);
      return (n >= 0 && n < of.length) ? JSON.parse(JSON.stringify(of[n])) : null;
    },
    contarMundo: (ch) => {
      let t = 0;
      for (const f of filas) for (const c of f) if (c === ch) t++;
      return t;
    },
    estadisticas: () => NIV.estadisticas(nivel()),
    inspector: () => {
      const o = seleccion[0];
      if (!o) return null;
      const t = NIV.TIPOS_OBJETO[o.tipo] || { props: [] };
      const props = {};
      (t.props || []).forEach((p) => { props[p.k] = NIV.valorProp(o, p.k); });
      return { id: o.id, tipo: o.tipo, nombre: NIV.nombreDe(o), simbolo: o.simbolo,
               capa: NIV.capaDe(o.simbolo), col: o.col, fila: o.fila, propiedades: props,
               conexiones: NIV.conexionesDe(nivel(), o) };
    },
    ponerPropiedad: (clave, valor) => {
      if (!seleccion.length) return false;
      hist.ejecutar("cambiar " + clave, () => {
        seleccion.forEach((x) => {
          x.propiedades = x.propiedades || {};
          x.propiedades[clave] = valor;
        });
      });
      baseSucia = true; pintarLienzo(); actualizarEstado();
      return true;
    },

    // ---- ETAPA 10: capas ----
    capas: () => ({ orden: ordenCapas.slice(), ocultas: Array.from(ocultas), bloqueadas: Array.from(bloqueadas) }),
    ocultarCapa: (id, si) => { if (si) ocultas.add(id); else ocultas.delete(id); baseSucia = true; refrescarCapas(); pintarLienzo(); return ocultas.has(id); },
    bloquearCapa: (id, si) => { if (si) bloqueadas.add(id); else bloqueadas.delete(id); refrescarCapas(); return bloqueadas.has(id); },
    moverCapa: (id, dir) => { accionCapa(dir < 0 ? "subir" : "bajar", id); return ordenCapas.indexOf(id); },
    capaDe: (ch) => NIV.capaDe(ch),

    // ---- ETAPA 10: herramientas, zoom y minimapa ----
    herramienta: (h) => fijarHerramienta(h),
    herramientaActual: () => herramienta,
    zoom: (z) => (z === undefined ? zoom : fijarZoom(z)),
    zoomActual: () => zoom,
    rejilla: (si) => {
      if (si !== undefined) {
        cuadricula = !!si;
        const b = document.getElementById("ed-cuadricula");
        if (b) b.classList.toggle("on", cuadricula);
        baseSucia = true; pintarLienzo();
      }
      return cuadricula;
    },

    // ---- ETAPA 10: guardado (borradores y proyectos) ----
    nombre: (n) => { if (n !== undefined) fijarNombre(String(n)); return nombreProyecto; },
    guardarProyecto,
    cargarProyecto,
    exportarProyecto,
    importarProyecto: (txt) => importarProyecto(txt),
    guardarBorrador,
    recuperarBorrador,
    descartarBorrador,
    borradores: () => (GUARD ? GUARD.listarBorradores() : []),
    borrarTodosBorradores: () => { if (GUARD) GUARD.borrarTodosBorradores(); avisarBorrador(); refrescarStats(); },
    proyectos: () => (GUARD ? GUARD.nombresProyectos() : []),
    hayBorrador: () => !!(GUARD && GUARD.leerBorrador(niv)),
    autoGuardar: (si) => { if (si !== undefined) autoGuardar = !!si; return autoGuardar; },

    // ---- FASE 2.11.1: gestión de niveles ----
    niveles: () => listaNiveles().map((x) => Object.assign({}, x)),
    nivelesPropios: () => JSON.parse(JSON.stringify(leerPropios())),
    irANivel: (n) => irANivel(n),
    nuevoNivel: (nombre) => crearNivel(nombre),
    crearNivel: (nombre) => crearNivel(nombre),
    renombrarNivel: (n, nombre) => renombrarNivel(n, nombre),
    duplicarNivel: (n, nombre) => duplicarNivel(n, nombre),
    borrarNivel: (n) => borrarNivel(n),
    esNivelOriginal: (n) => esOriginal(n),
    siguienteNivel: () => siguienteN(),
    nivelesGuardados: () => (GUARD ? GUARD.leerNivelesUsuario() : []),

    // ---- FASE 2.9: superposición, orden visual y sistemas ----
    objetosEn: (c, f) => NIV.objetosEn(nivel(), c, f).map((o) => Object.assign({}, o)),
    pila: (c, f) => NIV.pilaEn(nivel(), c, f).map((o) => Object.assign({}, o)),
    // Sitio del objeto en su pila: {i, n, sitio} o null si la celda tiene <2
    orden: (id) => {
      const o = NIV.objetoPorId(nivel(), id);
      if (!o) return null;
      const pila = NIV.pilaEn(nivel(), o.col, o.fila);
      const i = pila.findIndex((x) => x.id === id);
      if (i < 0) return null;
      return { i: i, n: pila.length,
               sitio: pila.length < 2 ? "unico"
                 : i === pila.length - 1 ? "encima" : i === 0 ? "fondo" : "medio" };
    },
    // Reordenar (solo dibujo): accion = fondo|frente|subir|bajar
    reordenar: (id, accion) => {
      const o = NIV.objetoPorId(nivel(), id);
      if (!o) return false;
      return reordenarObjeto(o, accion);
    },
    // Clic sobre la celda del objeto: ciclo al siguiente superpuesto
    seleccionarSiguiente: (id) => {
      const o = NIV.objetoPorId(nivel(), id);
      if (!o) return null;
      const sig = siguienteEn(NIV.pilaEn(nivel(), o.col, o.fila), o);
      if (sig) fijarSeleccion([sig]);
      return sig ? sig.id : null;
    },
    // Resumen de los 7 sistemas integrados (reutiliza sus APIs)
    sistemas,
    refrescarSistemas,
    // ¿La celda tiene varios objetos? (para pruebas de superposición)
    apilada: (c, f) => NIV.objetosEn(nivel(), c, f).length,

    // ---- FASE 2.12.2/2.12.3/2.15: CATÁLOGO (4 secciones) ----
    catalogo: () => ({
      modo: catModo, categoria: catFiltro,
      bloque: catSel, enemigo: cateSel,
      chipsEnemigos: document.querySelectorAll("#ed-cate-cats .ed-chip").length,
      categoriaEnemigo: cateFiltro,
      bloques: BL() ? BL().resumen() : null,
      enemigos: clavesEnemigos(),
      pestañas: Array.from(document.querySelectorAll("[data-cat-tab]")).map((b) => b.dataset.catTab),
      entradasBloques: document.querySelectorAll("#ed-cat-lista .ed-cat-item").length,
      entradasEnemigos: document.querySelectorAll("#ed-cate-lista .ed-cat-item").length,
      // ---- FASE 2.13: SECCIÓN PROPIA DE LOS 8 BLOQUES NUEVOS ----
      nuevos: BL2() && BL2().resumenNuevo ? BL2().resumenNuevo() : null,
      entradasNuevos: document.querySelectorAll("#ed-cat2-lista .ed-cat-item").length,
      chipsNuevos: document.querySelectorAll("#ed-cat2-cats .ed-chip").length,
      categoriaNuevo: cat2Filtro, nuevo: cat2Sel,
      // ---- FASE 2.15: SECCIONES «JEFES» Y «ELEMENTOS ESPECIALES」 ----
      jefes: clavesJefes(),
      entradasJefes: document.querySelectorAll("#ed-catj-lista .ed-cat-item").length,
      chipsJefes: document.querySelectorAll("#ed-catj-cats .ed-chip").length,
      jefe: catjSel, categoriaJefe: catjFiltro,
      elementos: listaElementos().length,
      entradasElementos: document.querySelectorAll("#ed-catel-lista .ed-cat-item").length,
      chipsElementos: document.querySelectorAll("#ed-catel-cats .ed-chip").length,
      elemento: catelSel, categoriaElemento: catelFiltro,
      // visibilidad REAL de los 4 paneles (§5: tienen que verse)
      paneles: Object.keys(CAT_PANELES).map((k) => {
        const x = document.getElementById(CAT_PANELES[k]);
        return { id: k, oculto: !x || !!x.hidden };
      })
    }),
    // Cambiar de pestaña / categoría del catálogo (para pruebas)
    catalogoTab: (t) => { fijarCatTab(t); return catModo; },
    catalogoCategoria: (c) => {
      const B = BL();
      if (!B || (c !== "todas" && !B.categorias().some((x) => x.id === c))) return false;
      catFiltro = c; pintarCatCategorias(); pintarCatBloques(); return true;
    },
    catalogoBusca: (txt, enemigos) => {
      const id = enemigos ? "ed-cate-busca" : "ed-cat-busca";
      const inp = document.getElementById(id);
      if (!inp) return 0;
      inp.value = txt == null ? "" : String(txt);
      if (enemigos) pintarCatEnemigos(); else { pintarCatBloques(); pintarCat2(); }
      return document.querySelectorAll((enemigos ? "#ed-cate-lista" : "#ed-cat-lista") +
                                      " .ed-cat-item").length;
    },
    catalogoFicha: (sim) => {
      const b = BL() && BL().ficha(sim);
      if (b) { catSel = b.s; fichaBloque(b); return b; }
      // FASE 2.13: un símbolo de los nuevos abre SU ficha
      const n = BL2() && BL2().fichaNuevo ? BL2().fichaNuevo(sim) : null;
      if (n) { cat2Sel = n.id; pintarCat2(); fichaNuevo2(n); }
      return n;
    },
    catalogoFichaEnemigo: (k) => { if (clavesEnemigos().indexOf(k) >= 0) { cateSel = k; fichaEnemigo(k); } return cateSel; },
    // FASE 2.15 §5: filtro por categoría de la sección Enemigos
    catalogoCategoriaEnemigo: (c) => {
      if (!categoriasEnemigos().some((x) => x.id === c)) return false;
      cateFiltro = c; pintarCatEnemigosCategorias(); pintarCatEnemigos(); return true;
    },
    // ---- FASE 2.13: pruebas de la sección de bloques nuevos ----
    catalogoCategoriaNuevo: (c) => {
      const B = BL2();
      if (!B || (c !== "todas" && !B.categorias().some((x) => x.id === c))) return false;
      cat2Filtro = c; pintarCat2Categorias(); pintarCat2(); return true;
    },
    catalogoFichaNuevo: (clave) => {
      const b = BL2() && BL2().fichaNuevo ? BL2().fichaNuevo(clave) : null;
      if (b) { cat2Sel = b.id; pintarCat2(); fichaNuevo2(b); }
      return b;
    },

    // ---- FASE 2.15: sección «Jefes» (los 5, leídos del registro) ----
    catalogoJefes: () => clavesJefes(),
    catalogoCategoriaJefe: (c) => {
      const cats = ["todos", "originales", "nuevos"];
      if (cats.indexOf(c) < 0) return false;
      catjFiltro = c; pintarCatjCategorias(); pintarCatj(); return true;
    },
    catalogoFichaJefe: (k) => {
      if (clavesJefes().indexOf(k) < 0) return null;
      catjSel = k; pintarCatj(); fichaJefe(k); return k;
    },
    // Colocar un jefe / un enemigo en el mapa desde el catálogo
    colocarJefe: (k) => colocarJefeEnMapa(k),
    colocarEnemigo: (k) => colocarEnemigoEnMapa(k),

    // ---- FASE 2.15: sección «Elementos especiales» (§4, sin bloques) ----
    catalogoElementos: () => listaElementos(),
    catalogoCategoriaElemento: (c) => {
      const ids = CAT_ELEMS.map((x) => x.id);
      if (ids.indexOf(c) < 0) return false;
      catelFiltro = c; pintarCatelCategorias(); pintarCatel(); return true;
    },
    catalogoFichaElemento: (id) => {
      const e = listaElementos().find((x) => x.id === id);
      if (!e) return null;
      catelSel = e.id; pintarCatel(); fichaElemento(e); return e;
    },
    // Buscador genérico: `donde` = "bloques" | "enemigos" | "jefes" | "elementos"
    // (el segundo argumento booleano antiguo sigue valiendo: true = enemigos)
    catalogoBuscar: (txt, donde) => {
      const t = donde === true ? "enemigos" : (donde || "bloques");
      const mapa = { bloques: ["ed-cat-busca", () => { pintarCatBloques(); pintarCat2(); }, "#ed-cat-lista"],
                     enemigos: ["ed-cate-busca", pintarCatEnemigos, "#ed-cate-lista"],
                     jefes: ["ed-catj-busca", pintarCatj, "#ed-catj-lista"],
                     elementos: ["ed-catel-busca", pintarCatel, "#ed-catel-lista"] };
      const m = mapa[t];
      if (!m) return -1;
      const inp = document.getElementById(m[0]);
      if (!inp) return -1;
      inp.value = txt == null ? "" : String(txt);
      m[1]();
      return document.querySelectorAll(m[2] + " .ed-cat-item").length;
    },

    // ---- FASE 2.10.2: CAPA DE OSCURIDAD (solo dibujo) ----
    // Copia de la capa tal como se guarda (null = nivel normal)
    oscuridad: () => NIV.copiarOscuridad(capaActiva()),
    hayOscuridad: () => !!capaActiva(),
    // Pintar/borrar una celda de la capa (NO toca el terreno)
    pintarOscuridadCapa: (c, f, v) => { hist.cerrar(); pintarOscuridad(c, f, v); hist.cerrar(); return capaActiva(); },
    // FASE 2.12.1: rellenar una zona contigua de la capa (deshacible)
    rellenarOscuridad: (c, f, v) => { hist.cerrar(); const n = rellenarOscuridad(c, f, v); hist.cerrar(); return n; },
    // FASE 2.12.1: ¿se muestra la capa en el lienzo? (solo vista)
    verOscuridad: (v) => {
      if (typeof v === "boolean") { oscVer = v;
        const el = document.getElementById("ed-osc-ver");
        if (el) el.checked = v; pedirPintar(); }
      return oscVer;
    },
    // Fuentes de luz: colocar / quitar (radio y fuerza configurables)
    colocarFuente: (c, f) => { hist.cerrar(); colocarFuente(c, f); hist.cerrar(); return capaActiva(); },
    quitarFuente: (c, f) => {
      if (!oscuridad) return false;
      const i = (oscuridad.fuentes || []).findIndex((x) => x.c === c && x.f === f);
      if (i < 0) return false;
      hist.ejecutar("quitar luz", () => oscuridad.fuentes.splice(i, 1));
      baseSucia = true; pedirPintar(); refrescarOscuridad();
      return true;
    },
    ajustarOscuridad: (campo, valor) => { ajustarOscuridad(campo, valor); return capaActiva(); },
    borrarOscuridad,
    // Detalle para las pruebas
    celdasOscuridad: () => (oscuridad ? Object.assign({}, oscuridad.celdas) : {}),
    fuentesOscuridad: () => (oscuridad ? JSON.parse(JSON.stringify(oscuridad.fuentes || [])) : []),
    ajustesOscuridad: () => {
      const a = capaActiva();
      return a ? { base: a.base, opacidad: a.opacidad,
                   intensidad: a.intensidad, extension: a.extension } : null;
    },
    // El documento completo (lo que se exporta / se juega)
    nivelDocumento: () => JSON.parse(JSON.stringify(nivel()))
  };
})();
