/* ============================================================
   BOSQUE ESCENA — ETAPA 8: historia y escenas (§18 y §19)

   Tres escenas con lienzo propio (800x416, al estilo pixel)
   dentro de "Nuestro Bosque":

   - introducción (§18): se ve una sola vez, justo antes del nivel 1.
     Frases a máquina de escribir; ENTER o clic pasa a la siguiente;
     al acabar, "Después comienza el nivel".
   - conversación (§18): al terminar cada nivel (la primera vez),
     dos líneas breves con los retratos de las skins elegidas.
   - final (§19): tras vencer al jefe (o desde la lista): el bosque
     recupera su luz, la pareja llega a la colina con el castillo,
     tres frases progresivas, el beso y un iris en forma de corazón
     que se cierra sobre los labios (estilo Mario) hasta el ❤️ FIN
     con [ JUGAR DE NUEVO ] y [ MENÚ PRINCIPAL ].

   Los textos salen de config.js -> bosque.historia (editables con
   ?editar=1). Lo ya visto se guarda en localStorage ("bosque-escenas")
   para no repetir la introducción ni las conversaciones; la escena
   final siempre se puede volver a ver.

   API:  BOSQUE_ESCENA.introduccion(alFin)    -> true si la abre
         BOSQUE_ESCENA.conversacion(n, alFin) -> true si la abre
         BOSQUE_ESCENA.final()                -> abre siempre (true)
         BOSQUE_ESCENA.avanzar() / .saltar() / .parar()
         BOSQUE_ESCENA.fase() / .estado() / .vista(id)
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG;
  if (!APP || !CFG) return;
  const PJ = window.PERSONAJES;
  const H = (CFG.bosque && CFG.bosque.historia) || {};
  const CLAVE = "bosque-escenas";

  const $ = (id) => document.getElementById(id);
  const L = {
    panel: $("bp-escena"), lienzo: $("esc-lienzo"), frase: $("esc-frase"),
    caja: $("esc-caja"), retrato: $("esc-retrato"), quien: $("esc-quien"),
    texto: $("esc-texto"), aviso: $("esc-aviso"), fin: $("esc-fin"),
    finTitulo: $("esc-fin-titulo"), finCorazon: $("esc-corazon"),
    jugar: $("esc-jugar"), menu: $("esc-menu"), saltar: $("esc-saltar")
  };
  if (!L.panel || !L.lienzo) return;                 // sin panel no hay escena
  const g = L.lienzo.getContext("2d");
  g.imageSmoothingEnabled = false;

  // ---------- geometría de la escena ----------
  const ANCHO = 800, ALTO_C = 416;
  const SUELO = 372;                                 // donde apoyan los pies
  const CAJA_W = 46;                                 // ancho de referencia (el centro manda)
  const APARTADOS = { el: 330, ella: 440 };          // cara a cara, sin tocarse
  const JUNTOS = { el: 352, ella: 384 };             // juntos: el beso
  // Punto del beso: centro entre las dos bocas, a la altura de la cabeza
  const BESO = { x: Math.round((JUNTOS.el + JUNTOS.ella + CAJA_W) / 2), y: SUELO - 61 + 16 };

  // Fases de la escena final (§19)
  const FASES = ["luz", "colina", "frases", "beso", "iris", "fin"];
  const VEL_LETRA = 1.6;                             // letras por frame

  // ---------- estado de la escena activa ----------
  let tipo = "", nivel = 0, alFin = null;
  let activo = false, raf = 0, ticks = 0, relojG = 0;
  let lineas = [], fraseIdx = 0, escrito = 0;
  let faseIdx = 0, irisR = 0;
  let cerrado = false;                               // ya se llamó al cierre
  let pintadoDe = "";                                // para no repintar el mismo texto

  // Movimiento reducido: las fases pasan casi solas y sin partículas
  function reducido() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  // ---------- marcas (lo que ya se vio) ----------
  function marcas() { return APP.dato(CLAVE, null) || {}; }
  function vista(id) { return !!marcas()[id]; }
  function marcar(id) { const m = marcas(); m[id] = 1; APP.ponerDato(CLAVE, m); }

  // ---------- duraciones (frames a 60 por segundo) ----------
  function durFase(f) {
    if (reducido()) return 12;
    return { luz: 150, colina: 210, beso: 180, iris: 160, fin: Infinity }[f] || 60;
  }
  function durLinea(txt) {
    if (reducido()) return 20;
    return Math.max(110, Math.round(txt.length * VEL_LETRA) + 70);
  }

  function textoDe(i) {
    const lin = lineas[i];
    if (!lin) return "";
    return typeof lin === "string" ? lin : (lin.texto || "");
  }

  // ============================================================
  //  ABRIR / CERRAR
  // ============================================================
  function introduccion(cb) {
    const ls = H.introduccion || [];
    if (!ls.length || vista("intro")) return false;   // ya se vio: no se repite
    return abrir("intro", { lineas: ls, alFin: cb });
  }

  function conversacion(n, cb) {
    const ls = (H.conversaciones || {})[n] || [];
    if (!n || !ls.length || vista("conv-" + n)) return false;
    return abrir("conv", { nivel: n, lineas: ls, alFin: cb });
  }

  function final() { return abrir("final", { lineas: H.final || [] }); }

  function abrir(t, o) {
    if (activo || !L.panel) return false;
    tipo = t; nivel = o.nivel || 0; alFin = o.alFin || null;
    lineas = o.lineas || [];
    fraseIdx = 0; escrito = 0; ticks = 0; relojG = 0;
    faseIdx = 0; irisR = 0; cerrado = false; pintadoDe = "";
    activo = true;

    // textos fijos del cierre (§19) — salen del config.js
    const fin = H.fin || {};
    if (L.jugar && fin.jugar) L.jugar.textContent = fin.jugar;
    if (L.menu && fin.menu) L.menu.textContent = fin.menu;
    if (L.finTitulo && fin.titulo) L.finTitulo.textContent = fin.titulo;
    if (L.finCorazon && fin.corazon) L.finCorazon.textContent = fin.corazon;

    // se oculta todo lo demás y arranca el bucle de pintura
    if (window.BOSQUE) window.BOSQUE.ir("escena", false);
    L.panel.hidden = false;
    if (tipo === "final") irAFase(0);
    else pintarTexto();
    arrancar();
    return true;
  }

  function parar() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    const eraActivo = activo;
    activo = false; cerrado = false;
    tipo = ""; nivel = 0; alFin = null; lineas = [];
    fraseIdx = 0; escrito = 0; ticks = 0; faseIdx = 0; irisR = 0; pintadoDe = "";
    if (L.panel) L.panel.hidden = true;
    // si nadie nos lleva a otra pantalla (Escape o salir de la sección),
    // volvemos al menú para no dejar la caja en blanco
    if (eraActivo && window.BOSQUE && window.BOSQUE.pantalla() === "escena") {
      window.BOSQUE.ir("menu", false);
    }
  }

  // Fin de la introducción o de la conversación: se marca como vista
  // y se entrega el testigo (empezar el nivel / volver a la lista).
  function terminar() {
    if (cerrado) return;
    cerrado = true;
    if (tipo === "intro") marcar("intro");
    else if (tipo === "conv") marcar("conv-" + nivel);
    const cb = alFin;
    parar();
    if (cb) cb();
    else if (window.BOSQUE) window.BOSQUE.ir("jugar", true);
  }

  // ============================================================
  //  AVANZAR (clic, ENTER) Y SALTAR
  // ============================================================
  function avanzar() {
    if (!activo || cerrado) return;
    if (tipo === "final") {
      const f = FASES[faseIdx];
      if (f === "fin") return;                       // aquí mandan los botones
      if (f === "frases") {
        const txt = textoDe(fraseIdx);
        if (escrito < txt.length) {                  // 1º clic: termina la frase
          escrito = txt.length;
          ticks = Math.min(Math.floor(txt.length / VEL_LETRA), Math.max(0, durLinea(txt) - 1));
          repintarTexto();
          return;
        }
        fraseIdx++; ticks = 0; escrito = 0;          // 2º clic: la siguiente
        if (fraseIdx >= lineas.length) { irAFase(faseIdx + 1); return; }
        repintarTexto();
        return;
      }
      irAFase(faseIdx + 1);                          // salta luz/colina/beso/iris
      return;
    }
    // introducción y conversación
    const txt = textoDe(fraseIdx);
    if (escrito < txt.length) {
      escrito = txt.length;
      ticks = Math.min(Math.floor(txt.length / VEL_LETRA), Math.max(0, durLinea(txt) - 1));
      repintarTexto();
      return;
    }
    fraseIdx++; ticks = 0; escrito = 0;
    if (fraseIdx >= lineas.length) { terminar(); return; }
    repintarTexto();
  }

  function saltar() {
    if (!activo || cerrado) return;
    if (tipo === "final") {                          // directo al ❤️ FIN
      fraseIdx = lineas.length; escrito = 0;
      irAFase(FASES.length - 1);
      pintarDOM();
      return;
    }
    escrito = textoDe(fraseIdx).length;
    repintarTexto();
    terminar();
  }

  // ============================================================
  //  RELOJ (avance automático) Y PINTURA DEL TEXTO
  // ============================================================
  function arrancar() { if (!raf) raf = requestAnimationFrame(bucle); }

  function bucle() {
    raf = 0;
    if (!activo) return;
    if (L.panel.hidden) { parar(); return; }         // alguien nos sacó (p. ej. Escape)
    relojG++; ticks++;
    reloj();
    pintar();
    raf = requestAnimationFrame(bucle);
  }

  function reloj() {
    if (tipo === "final") {
      const f = FASES[faseIdx];
      if (f === "fin") return;
      if (f === "frases") { relojLinea(); return; }
      if (ticks >= durFase(f)) irAFase(faseIdx + 1);
      return;
    }
    relojLinea();
  }

  function relojLinea() {
    const txt = textoDe(fraseIdx);
    if (!txt) { if (tipo === "final") irAFase(faseIdx + 1); else terminar(); return; }
    escrito = reducido() ? txt.length : Math.min(txt.length, Math.floor(ticks * VEL_LETRA));
    if (escrito >= txt.length && ticks >= durLinea(txt)) {
      fraseIdx++; ticks = 0; escrito = 0;
      if (fraseIdx >= lineas.length) {
        if (tipo === "final") irAFase(faseIdx + 1);  // acaban las frases -> beso
        else { terminar(); return; }
      }
      repintarTexto();
      return;
    }
    repintarTexto();                                 // máquina de escribir
  }

  // Qué se ve en el marco según el estado
  function pintarDOM() {
    const f = tipo === "final" ? FASES[faseIdx] : "lineas";
    const enFrase = tipo === "final" ? f === "frases" : tipo === "intro";
    const enCaja = tipo === "conv";
    const enFin = tipo === "final" && f === "fin";
    if (L.frase) L.frase.hidden = !enFrase;
    if (L.caja) L.caja.hidden = !enCaja;
    if (L.fin) L.fin.hidden = !enFin;
    if (L.aviso) L.aviso.hidden = enFin;             // al FIN solo mandan los botones
    if (L.saltar) L.saltar.hidden = enFin;
  }

  function irAFase(i) {
    faseIdx = Math.min(i, FASES.length - 1);
    ticks = 0;
    if (FASES[faseIdx] === "frases") { fraseIdx = 0; escrito = 0; pintadoDe = ""; }
    pintarDOM();
  }

  function pintarTexto() {
    const txt = textoDe(fraseIdx).slice(0, escrito);
    if (tipo === "conv") {
      const lin = lineas[fraseIdx] || {};
      const esElla = lin.quien === "ella";
      if (L.quien) L.quien.textContent = esElla ? "Ella" : "Él";
      if (L.texto) L.texto.textContent = txt;
      if (L.retrato && PJ) {
        const sk = PJ.actual(esElla ? "princesa" : "hombre").sk;
        if (L.retrato.getAttribute("src") !== sk.retrato) L.retrato.src = sk.retrato;
        L.retrato.hidden = false;
      }
    } else if (L.frase) {
      L.frase.textContent = txt;
    }
    pintarDOM();
  }

  function repintarTexto() {
    const clave = tipo + ":" + fraseIdx + ":" + escrito;
    if (clave === pintadoDe) return;
    pintadoDe = clave;
    pintarTexto();
  }

  // ============================================================
  //  PINTURA DEL LIENZO
  // ============================================================
  const TEMAS = {
    intro: ["#1b2447", "#d97e52", "#f6cf9a"],       // amanecer de la introducción
    final: ["#10142e", "#e8874f", "#ffd9a0"],       // la luz que vuelve al bosque (§19)
    1: ["#2b2350", "#c86a4a", "#f0a06a"],           // sendero: atardecer
    2: ["#241a4d", "#7a5fd0", "#c9a7ff"],           // encantado: violeta
    3: ["#0b1030", "#263a72", "#5f7ab8"],           // noche: azul
    4: ["#2a2f3d", "#6d7488", "#9aa4b8"],           // tormenta: gris
    5: ["#3a0f22", "#c0334f", "#f07a92"]            // corazón: rojo
  };

  function pintar() {
    const f = tipo === "final" ? FASES[faseIdx] : "";
    if (tipo === "final" && f === "fin") {
      g.fillStyle = "#0b0d16";                      // el ❤️ FIN manda
      g.fillRect(0, 0, ANCHO, ALTO_C);
      return;
    }
    if (tipo === "final") pintarFinal(f);
    else pintarEncuentro();
  }

  // Introducción y conversaciones: los dos en el bosque (§18)
  function pintarEncuentro() {
    const tema = tipo === "intro" ? TEMAS.intro : (TEMAS[nivel] || TEMAS.intro);
    let xEl = 300, xHer = 470;
    if (tipo === "intro") {                         // se van acercando con cada frase
      const k = lineas.length > 1 ? fraseIdx / (lineas.length - 1) : 1;
      xEl = Math.round(250 + 80 * k);
      xHer = Math.round(550 - 110 * k);
    }
    pintarPaisaje(tema, 1, false);
    pintarPareja(xEl, xHer, "idle", relojG);
    pintarLuciernagas(relojG, 1);
  }

  // Escena final (§19): luz -> colina con castillo -> frases -> beso -> iris
  function pintarFinal(f) {
    const t = TEMAS.final;
    const brillo = f === "luz" ? Math.min(1, ticks / Math.max(1, durFase("luz"))) : 1;
    let xEl = APARTADOS.el, xHer = APARTADOS.ella, pose = "idle";

    if (f === "luz") {                              // aún en los bordes: llega la luz
      xEl = 170; xHer = 650;
    } else if (f === "colina") {                    // entran caminando a la colina
      const k = reducido() ? 1 : Math.min(1, ticks / Math.max(1, durFase("colina")));
      xEl = Math.round(170 + (APARTADOS.el - 170) * k);
      xHer = Math.round(650 + (APARTADOS.ella - 650) * k);
      if (!reducido()) pose = "caminar";
    } else if (f === "beso" || f === "iris") {      // se acercan y se besan
      const k = f === "iris" || reducido() ? 1 : Math.min(1, ticks / Math.max(1, durFase("beso")));
      xEl = Math.round(APARTADOS.el + (JUNTOS.el - APARTADOS.el) * k);
      xHer = Math.round(APARTADOS.ella + (JUNTOS.ella - APARTADOS.ella) * k);
      if (f === "beso" && k < 0.92 && !reducido()) pose = "caminar";
    }

    pintarPaisaje(t, brillo, true);                 // colina + castillo (§19)
    pintarPareja(xEl, xHer, pose, relojG);
    if (f === "beso" || f === "iris") pintarCorazones(relojG);

    if (f === "iris") {
      // Iris en forma de corazón (estilo Mario): se cierra centrado
      // en los labios hasta dejar un corazoncito sobre el beso.
      const cierre = reducido() ? 6 : 100;
      const k = Math.min(1, ticks / Math.max(1, cierre));
      irisR = Math.round(900 + (115 - 900) * k);
      g.fillStyle = "rgba(6,8,20," + (0.3 * k).toFixed(3) + ")";
      g.fillRect(0, 0, ANCHO, ALTO_C);
      mascaraCorazon(BESO.x, BESO.y, irisR);
    }
  }

  // Paisaje: cielo, sol/luna, colinas (o la gran colina del §19 con su
  // castillo), suelo con hierba, árboles de silueta y luciérnagas.
  function pintarPaisaje(tema, brillo, conColina) {
    const grad = g.createLinearGradient(0, 0, 0, ALTO_C);
    grad.addColorStop(0, tema[0]);
    grad.addColorStop(0.62, tema[1]);
    grad.addColorStop(1, tema[2]);
    g.fillStyle = grad;
    g.fillRect(0, 0, ANCHO, ALTO_C);

    // luna (poca luz) o sol (la luz que vuelve, §19)
    const sx = 646, sy = conColina ? 118 : 96;
    if (brillo < 0.55) {
      g.fillStyle = "#f4ead0";
      g.beginPath(); g.arc(sx, sy, 22, 0, Math.PI * 2); g.fill();
      g.fillStyle = tema[0];
      g.beginPath(); g.arc(sx + 9, sy - 6, 19, 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = "#ffe9b0";
      g.beginPath(); g.arc(sx, sy, 24, 0, Math.PI * 2); g.fill();
    }

    // estrellas mientras queda poca luz
    const oscura = 1 - Math.min(1, brillo);
    if (oscura > 0.05) {
      g.fillStyle = "rgba(255,246,214," + (0.85 * oscura).toFixed(3) + ")";
      for (let i = 0; i < 26; i++) g.fillRect((i * 149 + 37) % ANCHO, (i * 61 + 11) % 150, 2, 2);
    }

    if (conColina) {
      pintarCastillo(596, 366);                    // a lo lejos, detrás de la colina
      g.fillStyle = "#1d3a2a";                     // la colina donde se ponen los dos
      g.beginPath();
      g.moveTo(0, 372);
      g.quadraticCurveTo(400, 348, 800, 372);
      g.lineTo(800, ALTO_C); g.lineTo(0, ALTO_C); g.closePath(); g.fill();
    } else {
      g.fillStyle = "#1c2b46";                     // colinas de fondo
      g.beginPath();
      g.moveTo(0, 330); g.quadraticCurveTo(260, 250, 520, 330);
      g.quadraticCurveTo(660, 372, 800, 336);
      g.lineTo(800, ALTO_C); g.lineTo(0, ALTO_C); g.closePath(); g.fill();
    }

    g.fillStyle = "#12201a";                       // suelo
    g.fillRect(0, 376, ANCHO, ALTO_C - 376);
    g.fillStyle = "#1c3326";                       // hierba en el borde
    for (let x = 0; x < ANCHO; x += 8) g.fillRect(x, 372 + ((x * 7) % 3), 5, 5);

    pintarArboles();
  }

  // Silueta de castillo a lo lejos (§19: "Se ve el castillo a lo lejos")
  function pintarCastillo(x, y) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.fillStyle = "#2c3a5c";
    g.fillRect(0, -58, 96, 58);                    // muralla
    g.fillRect(4, -86, 24, 86);                    // torre izquierda
    g.fillRect(68, -86, 24, 86);                   // torre derecha
    g.fillRect(36, -104, 24, 104);                 // torre del centro
    for (let i = 0; i < 6; i++) g.fillRect(i * 17, -66, 9, 9);   // almenas
    g.fillRect(4, -94, 8, 8); g.fillRect(20, -94, 8, 8);
    g.fillRect(68, -94, 8, 8); g.fillRect(84, -94, 8, 8);
    g.fillRect(36, -112, 7, 8); g.fillRect(51, -112, 7, 8);
    g.fillStyle = "#e8607f";                       // bandera
    g.fillRect(47, -130, 3, 20);
    g.fillRect(50, -130, 12, 8);
    g.fillStyle = "#ffd98a";                       // ventanas encendidas
    g.fillRect(11, -74, 8, 11);
    g.fillRect(75, -74, 8, 11);
    g.fillRect(44, -92, 8, 12);
    g.fillRect(44, -40, 8, 22);                    // puerta
    g.restore();
  }

  // Árboles de silueta en los bordes (no tapan a los dos en el centro)
  const ARBOLES = [
    { x: 40, e: 1.15 }, { x: 130, e: 0.9 }, { x: 700, e: 1.05 }, { x: 775, e: 1.3 }
  ];
  function pintarArboles() {
    ARBOLES.forEach((a) => {
      const b = 376, h = 120 * a.e, w = 16 * a.e;
      const cx = Math.round(a.x), top = Math.round(b - h);
      g.fillStyle = "#0f1a22";
      g.fillRect(Math.round(cx - w / 2), Math.round(b - h * 0.55), Math.round(w), Math.round(h * 0.55));
      g.fillStyle = "#132a24";
      g.fillRect(cx - Math.round(30 * a.e), top + Math.round(28 * a.e), Math.round(60 * a.e), Math.round(34 * a.e));
      g.fillRect(cx - Math.round(22 * a.e), top + Math.round(10 * a.e), Math.round(44 * a.e), Math.round(26 * a.e));
      g.fillRect(cx - Math.round(13 * a.e), top, Math.round(26 * a.e), Math.round(18 * a.e));
    });
  }

  function pintarLuciernagas(t, brillo) {
    if (reducido()) return;                         // sin movimiento: nada de partículas
    const base = 0.25 + 0.6 * (1 - Math.min(1, brillo));
    for (let i = 0; i < 14; i++) {
      const ancho = ANCHO + 40;
      const x = (((i * 137 + t * (0.3 + (i % 3) * 0.12)) % ancho) + ancho) % ancho - 20;
      const y = 60 + ((i * 61) % 250) + Math.sin((t + i * 30) * 0.05) * 12;
      const a = base * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin((t + i * 40) * 0.08)));
      g.globalAlpha = Math.max(0, Math.min(1, a));
      g.fillStyle = "#ffe9a8";
      g.fillRect(Math.round(x), Math.round(y), 3, 3);
    }
    g.globalAlpha = 1;
  }

  // Los dos con sus skins elegidas. Él mira a la derecha y Ella a la
  // izquierda (los sprites por defecto miran a la derecha: así sale en
  // el juego, donde voltear = dir < 0).
  function pintarPareja(xEl, xHer, pose, t) {
    if (!PJ) return;
    const hi = PJ.actual("hombre"), he = PJ.actual("princesa");
    const hE = PJ.ALTO.hombre, hP = PJ.ALTO.princesa;
    PJ.dibujar(g, hi.sk.set, pose, xEl, SUELO - hE, CAJA_W, hE,
               PJ.escalaSet(hi.sk.set, hE, PJ.BASE.hombre), false, 0, t);
    PJ.dibujar(g, he.sk.set, pose, xHer, SUELO - hP, CAJA_W, hP,
               PJ.escalaSet(he.sk.set, hP, PJ.BASE.princesa), true, 0, t);
  }

  // Corazones que suben de la pareja mientras se besan (§19)
  function pintarCorazones(t) {
    for (let i = 0; i < 7; i++) {
      const ciclo = reducido() ? 0.5 : (((t * 1.1 + i * 47) % 150) / 150);
      const x = BESO.x + Math.sin(i * 2.4 + t * 0.03) * (26 + i * 9);
      const y = BESO.y - 8 - ciclo * 130;
      const a = ciclo < 0.15 ? ciclo / 0.15 : (ciclo > 0.75 ? (1 - ciclo) / 0.25 : 1);
      g.globalAlpha = Math.max(0, Math.min(1, a)) * 0.95;
      g.fillStyle = i % 2 ? "#ff6f92" : "#ffb3c6";
      corazoncito(Math.round(x), Math.round(y), 5 + (i % 3) * 2);
      g.globalAlpha = 1;
    }
  }

  // ---------- corazón (ecuación clásica) ----------
  // Puntos normalizados a [-1..1] y centrados en el bounding box,
  // así "r" es el radio del lado mayor y el centro es exacto.
  const CORAZON = (function () {
    const pts = [];
    for (let i = 0; i < 64; i++) {
      const t = (i / 64) * Math.PI * 2;
      pts.push([16 * Math.pow(Math.sin(t), 3),
                13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]);
    }
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    const minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    const may = Math.max(maxX - minX, maxY - minY);
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const k = 2 / may;                              // el lado mayor mide 2
    return pts.map((p) => [(p[0] - cx) * k, -(p[1] - cy) * k]);  // y a la inversa (canvas)
  })();

  function trazoCorazon(c, cx, cy, r) {
    c.beginPath();
    for (let i = 0; i < CORAZON.length; i++) {
      const px = cx + CORAZON[i][0] * r;
      const py = cy + CORAZON[i][1] * r;
      if (i) c.lineTo(px, py); else c.moveTo(px, py);
    }
    c.closePath();
  }

  function corazoncito(cx, cy, r) { trazoCorazon(g, cx, cy, r); g.fill(); }

  // Iris en forma de corazón (estilo Mario): recorta el lienzo con
  // "destination-in" para que solo se vea lo de dentro del corazón,
  // que se cierra centrado en los labios del beso. Se dibuja en un
  // offscreen pequeño y se reescalado SIN suavizado: bordes de píxel.
  let off = null, offG = null;
  function mascaraCorazon(cx, cy, r) {
    if (!off) {
      off = document.createElement("canvas");
      off.width = 130; off.height = 130;
      offG = off.getContext("2d");
    }
    offG.clearRect(0, 0, 130, 130);
    offG.fillStyle = "#fff";
    trazoCorazon(offG, 65, 65, 64);                // el corazón llena el offscreen
    offG.fill();
    g.save();
    g.imageSmoothingEnabled = false;
    g.globalCompositeOperation = "destination-in";
    g.drawImage(off, Math.round(cx - r), Math.round(cy - r), Math.round(r * 2), Math.round(r * 2));
    g.restore();
    g.globalCompositeOperation = "source-over";
  }

  // ============================================================
  //  ENTRADAS: clic, ENTER y los botones del cierre
  // ============================================================
  L.panel.addEventListener("click", (e) => {
    if (!activo) return;
    if (e.target === L.saltar) return;              // su botón hace suya la función
    avanzar();
  });
  if (L.saltar) L.saltar.addEventListener("click", (e) => { e.stopPropagation(); saltar(); });
  if (L.jugar) L.jugar.addEventListener("click", () => {
    if (!activo) return;
    parar();
    if (window.BOSQUE) window.BOSQUE.ir("jugar", true);
  });
  if (L.menu) L.menu.addEventListener("click", () => {
    if (!activo) return;
    parar();
    if (window.BOSQUE) window.BOSQUE.ir("menu", true);
  });
  // ENTER (o espacio) pasa; si el foco está en un botón, manda ese botón
  window.addEventListener("keydown", (e) => {
    if (!activo || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!L.panel || L.panel.hidden) return;
    if (APP.actual() !== "bosque") return;
    if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
    const t = e.target;
    if (t && (t.tagName === "BUTTON" || t.tagName === "INPUT")) return;
    e.preventDefault();
    avanzar();
  });

  // ============================================================
  //  API PARA BOSQUE.JUEGO Y PARA LAS SUITES
  // ============================================================
  function estado() {
    const f = tipo === "final" ? FASES[faseIdx] : (activo ? "lineas" : "");
    return {
      activo: activo, tipo: tipo, nivel: nivel, fase: f,
      frase: fraseIdx, lineas: lineas.length, escrito: escrito,
      texto: textoDe(fraseIdx).slice(0, escrito),
      beso: { x: BESO.x, y: BESO.y },               // dónde se besan
      corazon: { x: BESO.x, y: BESO.y, r: irisR },  // el iris, centrado en ese punto
      reducido: reducido()
    };
  }

  window.BOSQUE_ESCENA = {
    introduccion, conversacion, final,
    avanzar, saltar, parar,
    fase: () => estado().fase,
    estado, vista, marcar, CLAVE
  };
})();
