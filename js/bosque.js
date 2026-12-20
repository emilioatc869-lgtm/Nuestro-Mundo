/* ============================================================
   NUESTRO BOSQUE — ETAPAS 1-4
   ETAPA 1: fondo de bosque mágico animado + navegación entre
   pantallas: inicio → menú → jugar / opciones / récords.
   ETAPA 2: pantalla "motor" con la escena de prueba (el bucle
   y el dibujo están en bosque-juego.js; la física, en
   bosque-motor.js).
   ETAPA 3: la escena pasa a ser de COOPERACIÓN: los dos
   personajes con sus skins (módulo compartido personajes.js),
   cambio con TAB, habilidades de cada uno y un puzzle de roca,
   planta, puerta y zona oscura.
   ETAPA 4: la misma escena gana ENEMIGOS, combate, 3 corazones
   por personaje, daño, muerte y revivir (la IA está en
   bosque-enemigos.js y las reglas, en bosque-motor.js).
   - El fondo vive en dos canvases: "bosque-fondo" (cielo, luna,
     colinas, río, cristales, ruinas…) es estático y solo se
     redibuja al cambiar de tamaño; "bosque-arboles" tiene los
     árboles de primer plano y se mece con CSS (viento).
   - Luciérnagas, hojas y partículas son elementos DOM con
     animación CSS: solo corren mientras la sección está visible.
   - Preferencias y récords se guardan con APP.dato/ponerDato
     (localStorage). Los niveles oficiales llegan en la Etapa 6.
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$, $$ = APP.$$;
  const JUEGO = window.BOSQUE_JUEGO;               // motor de presentación (Etapas 3-4)
  const C = CFG.bosque || {};
  const TEX = C.textos || {};

  const caja = $("#bosque-caja");
  const fondo = $("#bosque-fondo");
  const arboles = $("#bosque-arboles");
  const seres = $("#bosque-seres");
  if (!caja || !fondo || !arboles || !seres) return;   // sin HTML no hacemos nada

  // ============================================================
  //  1. PANTALLAS: inicio, menú, jugar, motor, opciones, récords
  // ============================================================
  const PANTALLAS = ["inicio", "menu", "jugar", "motor", "opciones", "record", "escena"];
  let actual = "inicio";
  let nivelElegido = 0;                 // ETAPA 6: 0 = escena de prueba, 1..5 = nivel
  let ultimoNivel = 0;                  // ETAPA 8: nivel del último resultado

  // ETAPA 6: entrar a un nivel oficial (o a la escena de prueba con 0);
  // ETAPA 7: el 6 es el jefe final (§17).
  // ETAPA 8 (§18): la introducción se ve una sola vez, antes del nivel 1.
  // FASE 2.14 (§2/§6): `op.probar` marca que se viene de «▶ Probar»,
  // para que el chip diga SIEMPRE qué nivel se está probando o jugando.
  function jugarNivel(n, op) {
    // FASE 2.14 (§2): «▶ Probar» (op.probar) NUNCA se corta con la
    // introducción de historia: el editor necesita ver SU versión al
    // momento y repetir la prueba sin escenas de por medio. Jugar el
    // nivel 1 desde la lista sigue enseñando la intro una sola vez.
    const probando = !!(op && op.probar);
    if ((n || 0) === 1 && !probando && window.BOSQUE_ESCENA &&
        BOSQUE_ESCENA.introduccion(() => jugarNivel(1, op))) return;
    nivelElegido = n || 0;
    const panel = $("#bp-completado");
    if (panel) panel.hidden = true;
    const chip = $("#bp-chip-escena");
    if (chip) {
      const lista = (C.niveles || []).concat(Array.isArray(C.nivelesUsuario) ? C.nivelesUsuario : []);
      const niv = lista.find((x) => x.n === nivelElegido);
      if (nivelElegido > 0 && niv) {
        // FASE 2.14 (§6): siempre se ve el nombre del nivel; los
        // propios se marcan como tales y un mapa sin inicio se avisa.
        const propio = Array.isArray(C.nivelesUsuario) && C.nivelesUsuario.indexOf(niv) >= 0;
        const mapa = Array.isArray(niv.mapa) ? niv.mapa.join("\n") : String(niv.mapa || "");
        const marca = (op && op.probar) ? "🧪 PROBANDO · "
          : (niv.jefe ? "★ JEFE · " : (propio ? "🎨 PROPIO · " : "🎮 NIVEL " + nivelElegido + " · "));
        chip.textContent = marca + niv.nombre.toUpperCase() +
          (mapa.indexOf("@") < 0 ? " · MAPA VACÍO" : "");
      } else {
        chip.textContent = "🧪 ESCENA DE PRUEBA";
      }
    }
    irPantalla("motor", true);
  }

  function irPantalla(id, enfocar) {
    if (PANTALLAS.indexOf(id) < 0) return;
    const anterior = actual;
    // FASE 2.12.4: cambiar de pantalla cierra la pausa (y con ella
    // el menú); la partida se apaga más abajo con JUEGO.parar().
    if (id !== "motor" && pausaAbierta) cerrarPausa(false);
    actual = id;
    PANTALLAS.forEach((p) => {
      const e = $("#bp-" + p);
      if (e) e.hidden = p !== id;
    });
    // El motor solo corre dentro de su pantalla (Etapas 3-6)
    if (id === "jugar") pintarNiveles();           // ETAPA 6: lista siempre al día
    if (JUEGO) {
      const panel = $("#bp-completado");
      if (id === "motor") {
        if (panel) panel.hidden = true;          // ETAPA 6: se cierra al volver a jugar
        JUEGO.empezar(nivelElegido);
      } else if (anterior === "motor") {
        if (panel) panel.hidden = true;          // ETAPA 6: nada de panel al salir
        JUEGO.parar();
      }
    }
    if (enfocar) {
      const pantalla = $("#bp-" + id);
      const primer = pantalla && pantalla.querySelector("button, input");
      if (primer) primer.focus({ preventScroll: true });
    }
  }

  // ============================================================
  //  2. PREFERENCIAS (Opciones) y RÉCORDS
  // ============================================================
  function conectarOpciones() {
    const musica = $("#bp-musica"), efectos = $("#bp-efectos");
    const teclado = $("#bp-teclado"), movil = $("#bp-movil");
    if (!musica || !efectos || !teclado || !movil) return;
    const def = { musica: 70, efectos: 80, teclado: true, movil: false };
    const o = Object.assign({}, def, C.opciones || {}, APP.dato("bosque-opciones", null) || {});

    musica.value = o.musica; $("#bp-musica-val").textContent = o.musica;
    efectos.value = o.efectos; $("#bp-efectos-val").textContent = o.efectos;
    teclado.checked = !!o.teclado; movil.checked = !!o.movil;

    function guardar() {
      // FASE 2.12.4: se conservan también las preferencias del menú
      // de pausa (música/efectos on-off) que viven en el mismo dato.
      APP.ponerDato("bosque-opciones", Object.assign(opciones(), {
        musica: Number(musica.value), efectos: Number(efectos.value),
        teclado: teclado.checked, movil: movil.checked
      }));
    }
    musica.addEventListener("input", () => { $("#bp-musica-val").textContent = musica.value; guardar(); });
    efectos.addEventListener("input", () => { $("#bp-efectos-val").textContent = efectos.value; guardar(); });
    teclado.addEventListener("change", guardar);
    movil.addEventListener("change", guardar);
  }

  function pintarRecords() {
    const filas = $("#bp-record-filas"), nota = $("#bp-nota-record"), totalEl = $("#bp-record-total");
    if (!filas || !nota || !totalEl) return;
    const rec = APP.dato("bosque-records", null) || {};
    filas.textContent = "";
    let total = 0, hay = false;
    (C.niveles || []).forEach((n) => {
      const v = rec[n.n];
      const tiene = typeof v === "number" && v > 0;
      if (tiene) { total += v; hay = true; }
      filas.appendChild(APP.el("tr", {}, [
        APP.el("th", { scope: "row", texto: (n.jefe ? "Jefe" : "Nivel " + n.n) + " · " + n.nombre }),
        APP.el("td", { texto: tiene ? v.toLocaleString("es-ES") : "—" })
      ]));
    });
    totalEl.textContent = hay ? total.toLocaleString("es-ES") : "—";
    nota.textContent = hay ? "" : (TEX.sinRecord || "");
    // FASE 2.11.2: formato enriquecido del texto (si lo tiene)
    if (!hay && window.EDICIONES_APP && window.EDICIONES_APP.pintar) window.EDICIONES_APP.pintar(nota, "bosque.textos.sinRecord");
    nota.hidden = !nota.textContent && !nota.children.length;
  }

  // ============================================================
  //  2b. ETAPA 6: NIVELES DESBLOQUEABLES Y PANTALLA DE RESULTADO
  // ============================================================
  function nivelMax() { return Math.max(1, Number(APP.dato("bosque-nivel-max", 1)) || 1); }
  function desbloquear(n) { if (n > nivelMax()) APP.ponerDato("bosque-nivel-max", n); }

  // FASE 2.18 (§4): mundo oficial al que pertenece un nivel del bosque
  // (solo LEE CONFIG.mundos: ni los niveles ni los biomas se tocan).
  const mundoDeBosque = (n) => ((window.CONFIG && CONFIG.mundos) || []).find((m) =>
    (m.niveles || []).some((r) => r.juego === "bosque" && r.n === n)) || null;
  function pintarNiveles() {
    const cajaN = $("#bp-niveles"), nota = $("#bp-nota-jugar");
    if (!cajaN || !nota) return;
    cajaN.textContent = "";
    const max = nivelMax();
    const rec = APP.dato("bosque-records", null) || {};
    (C.niveles || []).forEach((n) => {
      const libre = n.n <= max;
      // Etapa 6: niveles 1-5 · Etapa 7: el jefe (6) se abre al completarlos
      const jugable = libre;
      const hijos = [
        APP.el("span", { clase: "num", texto: n.jefe ? "★" : String(n.n) }),
        APP.el("span", { clase: "nom", texto: n.nombre })
      ];
      // FASE 2.18 (§4): la etiqueta de su mundo (solo niveles oficiales
      // clasificados en CONFIG.mundos; los propios no llevan).
      const mundoOficial = mundoDeBosque(n.n);
      if (mundoOficial) hijos.push(APP.el("span", { clase: "mundo-badge", texto: mundoOficial.nombre }));
      if (jugable && typeof rec[n.n] === "number" && rec[n.n] > 0) {
        hijos.push(APP.el("span", { clase: "rec", texto: "🏆 " + rec[n.n].toLocaleString("es-ES") }));
      }
      if (!libre) hijos.push(APP.icono("candado", "candado"));
      const fila = APP.el("div", {
        clase: "bp-nivel" + (n.jefe ? " jefe" : "") + (libre ? "" : " bloqueado")
      }, hijos);
      if (jugable) {
        const btn = APP.el("button", { clase: "bp-boton bp-oro", type: "button",
                                       texto: n.jefe ? "▶ ENFRENTAR" : "▶ JUGAR" });
        btn.addEventListener("click", () => jugarNivel(n.n));
        fila.appendChild(btn);
      }
      cajaN.appendChild(fila);
    });
    // FASE 2.14 (§1): los niveles CREADOS por el usuario se listan
    // DESPUÉS de los 6 oficiales (nunca los sustituyen ni ocupan su
    // sitio) y SIEMPRE se pueden jugar: no dependen del candado de la
    // historia. Se repintan aquí, así que tras cerrar y reabrir la
    // página siguen estando.
    const propios = Array.isArray(C.nivelesUsuario) ? C.nivelesUsuario.slice() : [];
    propios.sort((a, b) => (Number(a.n) || 0) - (Number(b.n) || 0));
    propios.forEach((n) => {
      const hijos = [
        APP.el("span", { clase: "num", texto: "＋" }),
        APP.el("span", { clase: "nom", texto: n.nombre || ("Nivel " + n.n) })
      ];
      if (typeof rec[n.n] === "number" && rec[n.n] > 0) {
        hijos.push(APP.el("span", { clase: "rec", texto: "🏆 " + rec[n.n].toLocaleString("es-ES") }));
      }
      const fila = APP.el("div", { clase: "bp-nivel propio" }, hijos);
      const btn = APP.el("button", { clase: "bp-boton bp-oro", type: "button", texto: "▶ JUGAR" });
      btn.addEventListener("click", () => jugarNivel(n.n));
      fila.appendChild(btn);
      cajaN.appendChild(fila);
    });
    // nota según el avance: aún faltan niveles, o el jefe ya está a la vista
    nota.textContent = max >= 6 ? (TEX.jefeLibre || "") : (TEX.proximamente || "");
    // FASE 2.11.2: formato enriquecido de la nota (si lo tiene)
    if (window.EDICIONES_APP && window.EDICIONES_APP.pintar) {
      window.EDICIONES_APP.pintar(nota, max >= 6 ? "bosque.textos.jefeLibre" : "bosque.textos.proximamente");
    }
    // ETAPA 8 (§19): con el jefe vencido se puede volver a ver el final
    if (typeof rec[6] === "number" && rec[6] > 0 && window.BOSQUE_ESCENA) {
      const btnFin = APP.el("button", {
        clase: "bp-boton bp-lila", type: "button", texto: "▶ VER LA ESCENA FINAL"
      });
      btnFin.addEventListener("click", () => BOSQUE_ESCENA.final());
      cajaN.appendChild(APP.el("div", { clase: "bp-escena-fila" }, [btnFin]));
    }
  }

  // ETAPA 6: "¡NIVEL COMPLETADO!" (pliego §20): puntuación, objetos,
  // tiempo, estrellas, bonus (§14), récord (§23) y desbloqueo del siguiente.
  function mostrarResultado(r) {
    const panel = $("#bp-completado");
    if (!panel || !r) return;
    ultimoNivel = r.nivel;                        // ETAPA 8: para el [CONTINUAR]
    const $t = (id) => $("#" + id);
    const esJefe = r.nivel === 6;                    // ETAPA 7: el jefe final (§17)
    if ($t("bp-comp-titulo")) {
      $t("bp-comp-titulo").textContent = esJefe ? "¡JEFE DERROTADO!" : "¡NIVEL COMPLETADO!";
    }
    if ($t("bp-comp-nombre")) {
      $t("bp-comp-nombre").textContent =
        (esJefe ? "★ JEFE · " : "Nivel " + r.nivel + " · ") + r.nombre;
    }
    if ($t("bp-comp-puntos")) $t("bp-comp-puntos").textContent = r.puntos.toLocaleString("es-ES");
    if ($t("bp-comp-cristales")) $t("bp-comp-cristales").textContent = r.recogidos.cristal + "/" + r.totales.cristal;
    if ($t("bp-comp-corazones")) $t("bp-comp-corazones").textContent = r.recogidos.corazon + "/" + r.totales.corazon;
    if ($t("bp-comp-monedas")) $t("bp-comp-monedas").textContent = r.recogidos.moneda + "/" + r.totales.moneda;
    if ($t("bp-comp-tiempo")) {
      $t("bp-comp-tiempo").textContent =
        String(Math.floor(r.tiempo / 60)).padStart(2, "0") + ":" + String(r.tiempo % 60).padStart(2, "0");
    }
    if ($t("bp-comp-estrellas")) {
      $t("bp-comp-estrellas").textContent = "⭐".repeat(r.estrellas) + "☆".repeat(5 - r.estrellas);
    }
    const ul = $t("bp-comp-bonus");
    if (ul) {
      ul.textContent = "";
      ul.appendChild(APP.el("li", { texto: "Puntos de la partida: " + r.base.toLocaleString("es-ES") }));
      r.bonus.forEach((b) => ul.appendChild(APP.el("li", { texto: b.txt + " · +" + b.pts })));
      if (!r.bonus.length) ul.appendChild(APP.el("li", { texto: "Esta vez sin bonus: inténtalo otra vez" }));
    }

    // Los dos celebrando con sus retratos (§20)
    const PJ = window.PERSONAJES;
    if (PJ) {
      const hi = $t("bp-comp-hip"), he = $t("bp-comp-hella");
      if (hi) hi.src = PJ.actual("hombre").sk.retrato;
      if (he) he.src = PJ.actual("princesa").sk.retrato;
    }

    // ETAPA 7: línea final del §17 (después empieza la escena final)
    const finEl = $t("bp-comp-final");
    if (finEl) {
      finEl.hidden = !esJefe;
      if (esJefe) finEl.textContent =
        "El Guardián cae y el corazón del bosque vuelve a latir… Comienza la escena final.";
    }

    // Récord de este nivel (§23) y desbloqueo del siguiente
    const rec = APP.dato("bosque-records", null) || {};
    const antes = typeof rec[r.nivel] === "number" ? rec[r.nivel] : 0;
    const nuevo = r.puntos > antes;
    if (nuevo) { rec[r.nivel] = r.puntos; APP.ponerDato("bosque-records", rec); }
    if ($t("bp-comp-record")) {
      $t("bp-comp-record").textContent = nuevo
        ? "¡NUEVO RÉCORD!" + (antes ? " (antes " + antes.toLocaleString("es-ES") + ")" : "")
        : "Récord: " + antes.toLocaleString("es-ES");
    }
    // ETAPA 7: tras el nivel 5 se abre el jefe (6); el 6 no desbloquea nada
    if (r.nivel >= 1 && r.nivel < 6) desbloquear(r.nivel + 1);
    pintarNiveles();
    pintarRecords();

    panel.hidden = false;
    const btn = $("#bp-comp-seguir");
    if (btn) btn.focus({ preventScroll: true });
  }

  // ============================================================
  //  3. SERES DEL BOSQUE: luciérnagas, hojas y partículas (DOM)
  // ============================================================
  function crearSeres() {
    seres.textContent = "";

    // Luciérnagas doradas que revolotean
    for (let i = 0; i < 16; i++) {
      const l = APP.el("div", { clase: "bp-lucierna" });
      l.style.left = (4 + Math.random() * 92).toFixed(2) + "%";
      l.style.top = (12 + Math.random() * 72).toFixed(2) + "%";
      l.style.setProperty("--bp-d", (7 + Math.random() * 8).toFixed(1) + "s");
      l.style.setProperty("--bp-t", (-Math.random() * 12).toFixed(1) + "s");
      seres.appendChild(l);
    }

    // Hojas que caen (usan el icono pixel "hoja" de sprites.js)
    const srcHoja = window.PIXEL.icono("hoja");
    for (let i = 0; i < 8; i++) {
      const h = APP.el("img", { clase: "bp-hoja", src: srcHoja, alt: "", draggable: "false" });
      h.style.left = (2 + Math.random() * 94).toFixed(2) + "%";
      h.style.setProperty("--bp-d", (11 + Math.random() * 9).toFixed(1) + "s");
      h.style.setProperty("--bp-t", (-Math.random() * 20).toFixed(1) + "s");
      seres.appendChild(h);
    }

    // Partículas mágicas que suben desde el suelo
    const colores = ["#c9a7ff", "#f4b6d2", "#ffd98a"];
    for (let i = 0; i < 14; i++) {
      const c = colores[i % colores.length];
      const p = APP.el("div", { clase: "bp-particula" });
      p.style.left = (5 + Math.random() * 90).toFixed(2) + "%";
      p.style.top = (52 + Math.random() * 42).toFixed(2) + "%";
      p.style.setProperty("--c", c);
      p.style.setProperty("--bp-d", (6 + Math.random() * 6).toFixed(1) + "s");
      p.style.setProperty("--bp-t", (-Math.random() * 8).toFixed(1) + "s");
      seres.appendChild(p);
    }
  }

  // ============================================================
  //  4. DIBUJO DEL FONDO (pixel art procedural, a media resolución)
  // ============================================================
  const PAL = {
    cielo: ["#0a0e24", "#121538", "#1a1c4a", "#252260", "#332a72", "#413486", "#4f3f93"],
    estrellas: ["#ffffff", "#cfe6ff", "#ffd9f0"],
    luna: "#efe8ff", lunaSombra: "#d8caf4", lunaHalo: "rgba(240,232,255,.15)",
    colinaLejana: "#132c46", arboleda: "#0e2338", colinaCerca: "#0f3a2b",
    tierra: "#2c1c33", tierraLuz: "#3d2a45",
    cesped: "#1e7a4a", cespedLuz: "#33a866",
    rio: "#173f77", rioLuz: "#2f6fb8", rioBrillo: "#7fd0ff",
    piedra: "#4a4a68", piedraSombra: "#3a3a58", musgo: "#2f7a4a",
    tronco: "#241a2e", troncoLuz: "#31233c",
    copa: "#123f2a", copaLuz: "#1d6144", copaSombra: "#0f3524",
    cristal: "#c9a7ff", cristalLuz: "#efe6ff",
    arbusto: "#0a2419"
  };

  let W = 0, H = 0;                      // tamaño del canvas a "media resolución"

  // Azar con semilla fija: al redimensionar el bosque sale idéntico
  function semilla(n) { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  // Disco de píxeles (renglón por renglón: círculos nítidos)
  function disc(g, cx, cy, r) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    for (let y = -r; y <= r; y++) {
      const ancho = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
      g.fillRect(cx - ancho, cy + y, ancho * 2 + 1, 1);
    }
  }

  function alturaOnda(x, base, amp, fase) {
    return base + Math.sin(x / (W / 3.2) + fase) * amp + Math.sin(x / (W / 7) + fase * 2) * amp * 0.4;
  }
  function colina(g, base, amp, fase, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 3) g.lineTo(x, alturaOnda(x, base, amp, fase));
    g.lineTo(W, H);
    g.closePath();
    g.fill();
  }

  // Cristal en forma de astilla (punta arriba, ancho abajo)
  function cristal(g, x, y, alto, color, luz) {
    const ancho = Math.max(2, Math.round(alto / 3));
    g.fillStyle = color;
    for (let i = 0; i < alto; i++) {
      const t = i / Math.max(1, alto - 1);
      const w = Math.max(0, Math.round(ancho * (0.25 + 0.75 * t)));
      g.fillRect(x - w, y + i, w * 2 + 1, 1);
    }
    g.fillStyle = luz;
    g.fillRect(x, y + 2, 1, Math.max(2, Math.round(alto * 0.45)));
    g.fillRect(x + 1, y + 3, 1, Math.max(1, Math.round(alto * 0.25)));
  }

  function dibujarFondo() {
    const g = fondo.getContext("2d");
    g.imageSmoothingEnabled = false;
    const rnd = semilla(20261106);
    const horizonte = Math.round(H * 0.70);

    // 1) Cielo por franjas: azul nocturno → violeta
    const franja = Math.max(1, Math.round(horizonte / PAL.cielo.length));
    PAL.cielo.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * franja, W, franja + 1); });

    // 2) Estrellas
    for (let i = 0; i < 60; i++) {
      const x = Math.floor(rnd() * W);
      const y = Math.floor(rnd() * horizonte * 0.92);
      const t = rnd();
      g.fillStyle = PAL.estrellas[t > 0.85 ? 2 : t > 0.6 ? 1 : 0];
      const s = t > 0.92 ? 2 : 1;
      g.fillRect(x, y, s, s);
    }

    // 3) Luna lila con halo y cráteres (arriba a la derecha)
    const mx = Math.round(W * 0.80), my = Math.round(H * 0.16);
    const r = Math.max(7, Math.round(H * 0.075));
    g.fillStyle = PAL.lunaHalo; disc(g, mx, my, Math.round(r * 2));
    g.fillStyle = PAL.luna; disc(g, mx, my, r);
    g.fillStyle = PAL.lunaSombra;
    disc(g, mx - Math.round(r * 0.3), my - Math.round(r * 0.15), Math.max(2, Math.round(r * 0.24)));
    disc(g, mx + Math.round(r * 0.25), my + Math.round(r * 0.3), Math.max(1, Math.round(r * 0.17)));

    // 4) Colinas: lejana (azul) con su arbolada en silueta, y cercana (verde)
    const b1 = horizonte - Math.round(H * 0.085), a1 = Math.round(H * 0.04), f1 = 0.4;
    colina(g, b1, a1, f1, PAL.colinaLejana);
    g.fillStyle = PAL.arboleda;
    const paso = Math.max(9, Math.round(W / 15));
    for (let x = Math.round(paso / 2); x < W; x += paso) {
      const y = alturaOnda(x, b1, a1, f1);
      const rr = Math.max(3, Math.round(H * 0.022 + ((x * 13) % 5)));
      g.fillRect(x - 1, y - 2, 2, 5);
      disc(g, x, y - rr, rr);
    }
    colina(g, horizonte - Math.round(H * 0.03), Math.round(H * 0.025), 2.3, PAL.colinaCerca);

    // 5) Suelo: tierra, césped y briznas
    g.fillStyle = PAL.tierra; g.fillRect(0, horizonte, W, H - horizonte);
    g.fillStyle = PAL.tierraLuz;
    for (let i = 0; i < Math.round(W / 6); i++) {
      g.fillRect(Math.floor(rnd() * W), horizonte + 8 + Math.floor(rnd() * Math.max(1, H - horizonte - 10)), 2, 1);
    }
    g.fillStyle = PAL.cesped; g.fillRect(0, horizonte, W, 5);
    g.fillStyle = PAL.cespedLuz; g.fillRect(0, horizonte, W, 2);
    for (let x = 0; x < W; x += 4) {
      const h = 2 + ((x * 37) % 4);
      g.fillStyle = ((x >> 2) % 2) ? PAL.cespedLuz : PAL.cesped;
      g.fillRect(x, horizonte - h, 2, h);
    }

    // 6) Río con brillos
    const ry = horizonte + Math.round((H - horizonte) * 0.45);
    const rh = Math.max(5, Math.round(H * 0.035));
    g.fillStyle = PAL.rio; g.fillRect(0, ry, W, rh);
    g.fillStyle = PAL.rioLuz; g.fillRect(0, ry, W, 2);
    g.fillStyle = PAL.rioBrillo;
    for (let x = 0; x < W; x += 9) {
      g.fillRect(x + ((x * 7) % 5), ry + 3 + ((x >> 1) % Math.max(1, rh - 4)), 4, 1);
    }
    // piedras a la orilla
    g.fillStyle = PAL.piedra;
    g.fillRect(Math.round(W * 0.35), ry - 3, 6, 4);
    g.fillRect(Math.round(W * 0.62), ry + rh - 4, 8, 4);
    g.fillStyle = PAL.piedraSombra;
    g.fillRect(Math.round(W * 0.35), ry, 6, 1);
    g.fillRect(Math.round(W * 0.62), ry + rh - 1, 8, 1);

    // 7) Ruinas musgosas a la izquierda
    const rx = Math.round(W * 0.17), baseR = horizonte + 6;
    const h1 = Math.round(H * 0.17), h2 = Math.round(H * 0.11);
    g.fillStyle = PAL.piedra;
    g.fillRect(rx, baseR - h1, 7, h1);
    g.fillRect(rx + 14, baseR - h2, 7, h2);
    g.fillRect(rx - 2, baseR - h1 - 5, 11, 5);      // dintel roto
    g.fillStyle = PAL.piedraSombra;
    g.fillRect(rx + 5, baseR - h1, 2, h1);
    g.fillRect(rx + 18, baseR - h2, 2, h2);
    g.fillStyle = PAL.musgo;
    g.fillRect(rx - 2, baseR - h1 - 5, 11, 2);
    g.fillRect(rx + 14, baseR - h2 - 2, 7, 2);

    // 8) Cristales con brillo (tres grupos)
    [[0.30, 0.060], [0.56, 0.075], [0.88, 0.090]].forEach(([fx, fa]) => {
      const x = Math.round(W * fx), alto = Math.round(H * fa);
      g.fillStyle = "rgba(174,140,255,.20)";
      disc(g, x, horizonte + Math.round(alto * 0.9), Math.round(alto * 1.4));
      cristal(g, x, horizonte + 4, alto, PAL.cristal, PAL.cristalLuz);
    });

    // 9) Hongos rosados y flores diminutas
    [[0.42, 1], [0.70, -1], [0.96, 1]].forEach(([fx, dir]) => {
      const x = Math.round(W * fx), y = horizonte + 3;
      g.fillStyle = "#e8dcc8"; g.fillRect(x, y - 4, 3, 4);
      g.fillStyle = "#f4b6d2"; g.fillRect(x - 2, y - 7, 7, 3); g.fillRect(x - 1, y - 8, 5, 1);
      g.fillStyle = "#fff0f7"; g.fillRect(x, y - 6, 1, 1); g.fillRect(x + 3, y - 7, 1, 1);
      if (dir < 0) g.fillRect(x + 5, y - 5, 1, 1);
    });
    for (let i = 0; i < 12; i++) {
      const x = Math.floor(rnd() * W), y = horizonte - 1 - Math.floor(rnd() * 3);
      g.fillStyle = PAL.cespedLuz; g.fillRect(x, y + 1, 1, 2);
      g.fillStyle = [PAL.cristal, "#f4b6d2", "#ffd23f"][i % 3];
      g.fillRect(x - 1, y - 1, 3, 2);
    }

    // 10) Arbustos oscuros en las esquinas (primer plano)
    g.fillStyle = PAL.arbusto;
    disc(g, Math.round(W * 0.04), H + Math.round(H * 0.05), Math.round(H * 0.11));
    disc(g, Math.round(W * 0.13), H + Math.round(H * 0.08), Math.round(H * 0.08));
    disc(g, Math.round(W * 0.90), H + Math.round(H * 0.07), Math.round(H * 0.12));
    disc(g, Math.round(W * 0.99), H + Math.round(H * 0.03), Math.round(H * 0.09));
  }

  // Árbol grande: tronco, rama y copa con brillo de luna recortado dentro
  function arbol(g, x, base, alto, dir) {
    const rt = Math.max(3, Math.round(alto * 0.055));
    const rc = Math.max(8, Math.round(alto * 0.30));
    const cy = base - alto;

    g.fillStyle = PAL.tronco;
    g.fillRect(x - rt, cy, rt * 2, base - cy);
    g.fillStyle = PAL.troncoLuz;
    g.fillRect(x - rt, cy, Math.max(1, rt - 1), base - cy);
    // rama lateral
    const ry = cy + Math.round(alto * 0.30), lr = Math.round(alto * 0.22);
    g.fillStyle = PAL.tronco;
    g.fillRect(dir > 0 ? x + rt : x - rt - lr, ry, lr, Math.max(2, rt - 1));

    // copa: tres masas oscuras
    const discos = [
      [x, cy, rc],
      [x - Math.round(rc * 0.95), cy + Math.round(rc * 0.55), Math.round(rc * 0.70)],
      [x + Math.round(rc * 0.95), cy + Math.round(rc * 0.50), Math.round(rc * 0.66)]
    ];
    g.fillStyle = PAL.copa;
    discos.forEach((d) => disc(g, d[0], d[1], d[2]));

    // brillo de la luna solo dentro de la silueta de la copa
    g.save();
    g.beginPath();
    discos.forEach((d) => { g.moveTo(d[0] + d[2], d[1]); g.arc(d[0], d[1], d[2], 0, Math.PI * 2); });
    g.clip();
    g.fillStyle = PAL.copaLuz;
    disc(g, x + Math.round(rc * 0.40), cy - Math.round(rc * 0.50), Math.round(rc * 0.70));
    g.restore();

    // hojas colgando del lado de la rama
    g.fillStyle = PAL.copaSombra;
    disc(g, x + dir * Math.round(rc * 1.5), cy + Math.round(rc * 0.95), Math.round(rc * 0.40));
  }

  function dibujarArboles() {
    const g = arboles.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    arbol(g, Math.round(W * 0.10), H + 2, Math.round(H * 0.66), 1);
    arbol(g, Math.round(W * 0.93), H + 2, Math.round(H * 0.76), -1);
    // guirnaldas de hojas que cuelgan del borde superior
    g.fillStyle = PAL.copaSombra;
    [[0.03, 0.03, 0.10], [0.16, -0.02, 0.07], [0.84, -0.02, 0.08], [0.97, 0.04, 0.11]].forEach(([fx, fy, fr]) => {
      disc(g, Math.round(W * fx), Math.round(H * fy), Math.max(4, Math.round(H * fr)));
    });
  }

  // Tamaño de canvas = caja / 2 (píxeles gordos) y redibujo si cambió
  function medir() {
    const r = caja.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const w = Math.max(240, Math.round(r.width / 2));
    const h = Math.max(180, Math.round(r.height / 2));
    if (w === W && h === H) return false;
    W = w; H = h;
    fondo.width = W; fondo.height = H;
    arboles.width = W; arboles.height = H;
    return true;
  }
  function repintar() {
    if (!medir()) return;
    dibujarFondo();
    dibujarArboles();
  }

  // ============================================================
  //  4b. FASE 2.12.4 — PAUSA REAL Y PANTALLA COMPLETA
  // ------------------------------------------------------------
  // · La pausa la abre el botón DISCRETO ⏸ (o la tecla P). Escape
  //   sigue siendo «salir al menú del Bosque» (contrato de la
  //   Etapa 4), y cierra el menú de pausa si está abierto.
  // · Al pausar, el motor deja de simular y de pintar (se cancela
  //   el requestAnimationFrame), las animaciones y los efectos se
  //   congelan, la música se detiene y se SUELTA cualquier tecla
  //   pulsada (nada de «teclas fantasma» al volver).
  // · Al continuar, el reloj arranca de cero: no hay saltos.
  // · Pantalla completa con Fullscreen API y, si el navegador no
  //   la permite, un modo inmersivo equivalente con CSS.
  // ============================================================
  let pausaAbierta = false;
  let inmersivo = false;                 // fallback sin Fullscreen API
  let accionPendiente = null;            // qué estaba por confirmar

  const JG = () => window.BOSQUE_JUEGO || null;
  const MU = () => window.MUSICA || null;
  const EFX = () => window.BOSQUE_EFECTOS || null;

  // ---- preferencias compartidas con la pantalla de Opciones ----
  function opciones() {
    const def = { musica: 70, efectos: 80, teclado: true, movil: false,
                  musicaOn: true, efectosOn: true };
    return Object.assign({}, def, C.opciones || {}, APP.dato("bosque-opciones", null) || {});
  }
  function guardarOpciones(parcial) {
    const o = Object.assign(opciones(), parcial || {});
    APP.ponerDato("bosque-opciones", o);
    return o;
  }
  // El menú de pausa y la pantalla de Opciones comparten MISMOS
  // valores: lo que cambie en uno se ve en el otro.
  function sincronizarOpciones(o) {
    const m = $("#bp-musica"), e = $("#bp-efectos");
    if (m) { m.value = o.musica; const v = $("#bp-musica-val"); if (v) v.textContent = o.musica; }
    if (e) { e.value = o.efectos; const v = $("#bp-efectos-val"); if (v) v.textContent = o.efectos; }
  }

  function hayPausa() { return pausaAbierta; }
  function enPantallaCompleta() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function modoInmersivo() { return enPantallaCompleta() || inmersivo; }

  // ---- los efectos siguen la preferencia «Efectos: sí/no» ----
  function aplicarEfectos() {
    const ef = EFX();
    if (!ef) return;
    if (opciones().efectosOn) { if (ef.reanudar) ef.reanudar(); }
    else if (ef.pausar) ef.pausar();
  }

  function refrescarPausa() {
    const o = opciones();
    const bm = $("#pz-musica"), be = $("#pz-efectos");
    if (bm) {
      bm.textContent = "♪ Música: " + (o.musicaOn ? "sí" : "no");
      bm.setAttribute("aria-pressed", String(!!o.musicaOn));
    }
    if (be) {
      be.textContent = "✨ Efectos: " + (o.efectosOn ? "sí" : "no");
      be.setAttribute("aria-pressed", String(!!o.efectosOn));
    }
    const sm = $("#pz-musica-vol"), se = $("#pz-efectos-vol");
    if (sm) { sm.value = o.musica; const v = $("#pz-musica-vol-val"); if (v) v.textContent = o.musica; }
    if (se) { se.value = o.efectos; const v = $("#pz-efectos-vol-val"); if (v) v.textContent = o.efectos; }
  }

  function ocultarConfirmacion() {
    accionPendiente = null;
    const c = $("#pz-confirmar");
    if (c) c.hidden = true;
  }

  function abrirPausa() {
    if (actual !== "motor" || pausaAbierta) return false;
    const j = JG();
    if (!j || !j.pausar || !j.pausar()) return false;    // parada REAL del bucle
    pausaAbierta = true;
    const menu = $("#bp-pausa-menu");
    if (menu) menu.hidden = false;
    const btn = $("#bp-pausa");
    if (btn) btn.setAttribute("aria-pressed", "true");
    const mu = MU();
    if (mu && mu.pausar) mu.pausar();                    // la música también para
    ocultarConfirmacion();
    const ctr = $("#pz-controles-caja");
    if (ctr) ctr.hidden = true;
    const bc = $("#pz-controles");
    if (bc) bc.setAttribute("aria-expanded", "false");
    refrescarPausa();
    const seguir = $("#pz-continuar");
    if (seguir) seguir.focus({ preventScroll: true });
    return true;
  }

  function cerrarPausa(reanudar) {
    if (!pausaAbierta) return false;
    pausaAbierta = false;
    const menu = $("#bp-pausa-menu");
    if (menu) menu.hidden = true;
    const btn = $("#bp-pausa");
    if (btn) btn.setAttribute("aria-pressed", "false");
    ocultarConfirmacion();
    if (reanudar !== false) {
      const j = JG();
      if (j && j.reanudar) j.reanudar();                 // reloj a cero: sin saltos
      aplicarEfectos();                                  // respeta «Efectos: no»
      const mu = MU();
      if (mu && mu.reanudar && opciones().musicaOn) mu.reanudar();
      const b = $("#bp-pausa");
      if (b) b.focus({ preventScroll: true });
    }
    return true;
  }

  function alternarPausa() { return pausaAbierta ? cerrarPausa(true) : abrirPausa(); }

  // ---- acciones del menú de pausa (con confirmación si hay progreso) ----
  function ejecutarAccion(a) {
    if (!a) return;
    const j = JG();
    if (a === "reiniciar") {
      cerrarPausa(false);
      if (j) j.empezar(j.nivel());                      // nivel nuevo, de cero
      return;
    }
    if (a === "bosque") { cerrarPausa(false); salirPantallaCompleta(); irPantalla("menu", true); return; }
    if (a === "principal") {
      cerrarPausa(false); salirPantallaCompleta();      // la salida APAGA la partida
      APP.ir("tiempo");
    }
  }
  function pedirConfirmacion(a, texto) {
    const j = JG();
    if (!j || !j.progreso || !j.progreso()) { ejecutarAccion(a); return false; }
    accionPendiente = a;
    const c = $("#pz-confirmar"), t = $("#pz-confirmar-texto");
    if (t) t.textContent = texto;
    if (c) {
      c.hidden = false;
      const si = $("#pz-si");
      if (si) si.focus({ preventScroll: true });
    }
    return true;
  }

  // ---- música y efectos desde el menú de pausa ----
  function alternarMusicaPausa() {
    const on = !opciones().musicaOn;
    guardarOpciones({ musicaOn: on });
    const mu = MU();
    if (on) { if (mu && mu.reanudar) mu.reanudar(); }
    else {
      if (mu && mu.pausar) mu.pausar();
      if (mu) mu._pausada = false;                      // «no» manda: no reanuda al continuar
    }
    refrescarPausa();
  }
  function alternarEfectosPausa() {
    guardarOpciones({ efectosOn: !opciones().efectosOn });
    refrescarPausa();                                   // mientras hay pausa, todo congelado
  }
  function volumenMusica(v) {
    const o = guardarOpciones({ musica: v });
    const mu = MU();
    if (mu && mu.volumen) mu.volumen(o.musica / 100);   // en caliente
    sincronizarOpciones(o);
    const lbl = $("#pz-musica-vol-val");
    if (lbl) lbl.textContent = o.musica;
  }
  function volumenEfectos(v) {
    const o = guardarOpciones({ efectos: v });
    sincronizarOpciones(o);
    const lbl = $("#pz-efectos-vol-val");
    if (lbl) lbl.textContent = o.efectos;
  }

  // ---- PANTALLA COMPLETA (Fullscreen API + fallback inmersivo) ----
  function pintarBotonPantalla() {
    const b = $("#bp-pantalla");
    if (!b) return;
    const activo = modoInmersivo();
    b.setAttribute("aria-pressed", String(activo));
    b.title = activo ? "Salir de pantalla completa" : "Pantalla completa";
    b.setAttribute("aria-label", b.title);
  }
  function entrarInmersivo() {
    if (inmersivo) return;
    inmersivo = true;
    document.body.classList.add("bp-inmersivo");         // solo juego + HUD
    pintarBotonPantalla();
  }
  function salirInmersivo() {
    if (!inmersivo) return;
    inmersivo = false;
    document.body.classList.remove("bp-inmersivo");
    pintarBotonPantalla();
  }
  function salirPantallaCompleta() {
    salirInmersivo();
    const el = document.fullscreenElement || document.webkitFullscreenElement;
    if (el) {
      try {
        const sal = document.exitFullscreen || document.webkitExitFullscreen;
        if (sal) sal.call(document);
      } catch (e) { /* sin permiso */ }
    }
    pintarBotonPantalla();
  }
  function alternarPantallaCompleta() {
    if (modoInmersivo()) { salirPantallaCompleta(); return true; }
    const el = $("#bp-motor");
    if (!el) { entrarInmersivo(); return true; }
    const pedir = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!pedir) { entrarInmersivo(); return true; }      // sin API → inmersivo
    let r = null;
    try { r = pedir.call(el); } catch (e) { entrarInmersivo(); return true; }
    if (r && typeof r.then === "function") {
      r.then(() => pintarBotonPantalla())
       .catch(() => entrarInmersivo());                  // denegado → inmersivo
    } else pintarBotonPantalla();
    return true;
  }
  ["fullscreenchange", "webkitfullscreenchange"].forEach((ev) => {
    document.addEventListener(ev, () => {
      if (!enPantallaCompleta()) salirInmersivo();       // Esc del navegador
      pintarBotonPantalla();
    });
  });

  // ============================================================
  //  5. CONEXIONES: botones, teclado y ciclo de vida
  // ============================================================
  const TECLAS_SIN_EMPEZAR = {
    Tab: 1, Shift: 1, Control: 1, Alt: 1, Meta: 1, Dead: 1,
    CapsLock: 1, NumLock: 1, ScrollLock: 1, Pause: 1, ContextMenu: 1, PrintScreen: 1
  };

  APP.registrar("bosque", {
    iniciar() {
      // Botones con data-bp → van a su pantalla
      // (ETAPA 6: "motor" a secas significa la escena de prueba)
      $$("[data-bp]").forEach((b) => b.addEventListener("click", () => {
        if (b.dataset.bp === "motor") { jugarNivel(0); return; }
        irPantalla(b.dataset.bp, true);
      }));
      // ETAPA 6: [CONTINUAR] de la pantalla de "nivel completado" (§20)
      // ETAPA 8 (§18-§19): antes de volver a la lista pasa la conversación
      // del nivel (o la escena final si fue el jefe).
      const seguir = $("#bp-comp-seguir");
      if (seguir) seguir.addEventListener("click", () => {
        const E = window.BOSQUE_ESCENA;
        let escena = false;
        if (E) {
          escena = ultimoNivel === 6
            ? E.final()
            : E.conversacion(ultimoNivel, () => irPantalla("jugar", true));
        }
        if (!escena) irPantalla("jugar", true);
      });
      // Pantalla de inicio: el botón o tocar/clicar en cualquier parte
      const empezar = $("#bp-empezar");
      if (empezar) empezar.addEventListener("click", () => irPantalla("menu", true));
      const inicio = $("#bp-inicio");
      if (inicio) inicio.addEventListener("click", () => irPantalla("menu", true));

      // Motor del juego (Etapas 3-4): se le entrega su canvas
      const lienzo = $("#bosque-lienzo");
      if (lienzo && JUEGO) JUEGO.conectar(lienzo);

      // ---- FASE 2.12.4: botones discretos + menú de pausa ----
      const pB = $("#bp-pausa");
      if (pB) pB.addEventListener("click", () => alternarPausa());
      const pP = $("#bp-pantalla");
      if (pP) pP.addEventListener("click", () => alternarPantallaCompleta());
      const al = (id, fn) => { const e = $(id); if (e) e.addEventListener("click", fn); };
      al("#pz-continuar", () => cerrarPausa(true));
      al("#pz-musica", alternarMusicaPausa);
      al("#pz-efectos", alternarEfectosPausa);
      al("#pz-controles", () => {
        const c = $("#pz-controles-caja"), b = $("#pz-controles");
        if (!c) return;
        c.hidden = !c.hidden;
        if (b) b.setAttribute("aria-expanded", String(!c.hidden));
      });
      al("#pz-reiniciar", () => pedirConfirmacion("reiniciar",
        "¿Reiniciar el nivel? Se pierde el progreso de esta partida."));
      al("#pz-bosque", () => pedirConfirmacion("bosque",
        "¿Salir al menú del Bosque? Se pierde el progreso de esta partida."));
      al("#pz-principal", () => pedirConfirmacion("principal",
        "¿Salir al menú principal? Se pierde el progreso de esta partida."));
      al("#pz-si", () => { const a = accionPendiente; ocultarConfirmacion(); ejecutarAccion(a); });
      al("#pz-no", ocultarConfirmacion);
      const zm = $("#pz-musica-vol"), ze = $("#pz-efectos-vol");
      if (zm) zm.addEventListener("input", () => volumenMusica(Number(zm.value)));
      if (ze) ze.addEventListener("input", () => volumenEfectos(Number(ze.value)));
      refrescarPausa();
      pintarBotonPantalla();

      // Teclado: cualquier tecla empieza; Escape vuelve al menú
      // FASE 2.12.4: P (o Pause) pausa; Escape cierra la pausa o
      // sale de la pantalla completa antes de irse al menú.
      window.addEventListener("keydown", (e) => {
        if (APP.actual() !== "bosque" || e.ctrlKey || e.metaKey || e.altKey) return;
        if (actual === "inicio") {
          if (TECLAS_SIN_EMPEZAR[e.key] || /^F\d{1,2}$/.test(e.key)) return;  // no secuestramos F5, Tab…
          e.preventDefault();
          irPantalla("menu", true);
          return;
        }
        if (actual === "motor") {
          if (e.key === "p" || e.key === "P" || e.key === "Pause") {
            e.preventDefault();
            alternarPausa();
            return;
          }
          if (e.key === "Escape") {
            e.preventDefault();
            if (pausaAbierta) { cerrarPausa(true); return; }   // Esc = continuar
            if (modoInmersivo()) { salirPantallaCompleta(); return; }  // 1ª Esc = salir de PC
          }
        }
        if (e.key === "Escape" && actual !== "menu") { e.preventDefault(); irPantalla("menu", true); }
      });

      conectarOpciones();
      pintarNiveles();
      pintarRecords();
      crearSeres();
      irPantalla("inicio", false);

      // El fondo se redibuja si la caja cambia de tamaño
      if (window.ResizeObserver) new ResizeObserver(() => repintar()).observe(caja);
      else window.addEventListener("resize", repintar);
      repintar();
    },
    mostrar() {
      repintar();
      // Si estamos en la pantalla del motor (volver de otra sección
      // o de la pestaña), el bucle se retoma donde estaba.
      // FASE 2.12.4: con el menú de pausa abierto NO se arranca:
      // la pausa sigue mandando hasta que se pulse Continuar.
      if (actual === "motor" && !pausaAbierta && JUEGO) JUEGO.empezar();
      if (actual === "motor") aplicarEfectos();
    },
    ocultar(motivo) {
      // FASE 2.12.4: al cambiar de sección se cierra la pausa y la
      // partida se apaga; si solo se esconde la pestaña, la pausa
      // se mantiene (el bucle ya está detenido, no hay nada que parar).
      if (JUEGO) {
        if (pausaAbierta && motivo !== "oculta") cerrarPausa(false);
        if (!pausaAbierta) JUEGO.parar();               // al salir de la sección o esconder la pestaña
      }
      if (window.BOSQUE_ESCENA) BOSQUE_ESCENA.parar();   // ETAPA 8: la escena se corta
    }
  });

  // Para pruebas desde la consola
  window.BOSQUE = {
    ir: irPantalla,
    pantalla: () => actual,
    jugarNivel,                          // ETAPA 6: empieza un nivel oficial
    resultado: mostrarResultado,         // ETAPA 6: lo llama el motor al llegar a la meta
    // ---- FASE 2.12.4: pausa y pantalla completa ----
    pausaAbierta: () => pausaAbierta,
    abrirPausa, cerrarPausa, alternarPausa,
    modoInmersivo: () => modoInmersivo(),
    enPantallaCompleta,
    alternarPantallaCompleta, salirPantallaCompleta,
    opciones                             // preferencias compartidas (Opciones + pausa)
  };
})();
