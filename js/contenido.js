/* ============================================================
   NUESTRA HISTORIA (línea del tiempo), CARTAS (sobres) y SORPRESAS (desbloqueables)
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$, el = APP.el;
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const RUTA = "imagenes/fotos/";

  // Acepta "2024" (solo año), "2024-02" (año y mes) o "2024-02-09" (completa)
  function fechaLarga(iso) {
    const s = String(iso || "");
    if (/^\d{4}$/.test(s)) return s;
    if (/^\d{4}-\d{2}$/.test(s)) { const p = s.split("-").map(Number); return MESES[p[1] - 1] + " de " + p[0]; }
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const p = s.split("-").map(Number); return p[2] + " de " + MESES[p[1] - 1] + " de " + p[0]; }
    return "";
  }
  const fechaValida = (iso) => /^\d{4}(-\d{2}(-\d{2})?)?$/.test(String(iso || ""));
  // Clave de orden cronológico: lo incompleto va a mitad del periodo y lo sin fecha, al final
  function claveOrden(e) {
    const s = String(e.fecha || "");
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if (/^\d{4}-\d{2}$/.test(s)) return s + "-00";
    if (/^\d{4}$/.test(s)) return s + "-00-00";
    return "9999-99-99";
  }
  function esDiaEspecial() {   // ¿hoy (hora de Colombia) es el día del mesversario y ya empezó la relación?
    const a = window.TIEMPO.ahoraCol();
    return a >= window.TIEMPO.inicioCol && a.getUTCDate() === CFG.inicio.dia;
  }

  // ================= LÍNEA DEL TIEMPO =================
  function construirHistoria() {
    const cont = $("#linea");
    cont.textContent = "";
    const ahora = window.TIEMPO.ahoraCol();
    const evs = (CFG.historia || []).slice().sort((a, b) => claveOrden(a).localeCompare(claveOrden(b)));
    evs.forEach((e) => {
      const conFecha = fechaValida(e.fecha);
      const completa = /^\d{4}-\d{2}-\d{2}$/.test(String(e.fecha || ""));
      const futuro = completa && new Date(e.fecha + "T00:00:00Z") > ahora;
      // FASE 2.11.2: la ruta del texto en config.js (índice REAL, no el
      // de la lista ordenada) para poder pintar su formato enriquecido.
      const ri = CFG.historia.indexOf(e);
      const art = el("article", { clase: "evento" + (futuro ? " futuro" : "") + (conFecha ? "" : " sin-fecha") }, [
        el("div", { clase: "tarjeta" }, [
          el("p", { clase: "fecha", texto: conFecha ? fechaLarga(e.fecha) + (e.hora ? " · " + e.hora : "") : "Fecha por confirmar" }),
          el("h3", { texto: e.titulo, ruta: ri >= 0 ? "historia." + ri + ".titulo" : null }),
          e.texto ? el("p", { texto: e.texto, ruta: ri >= 0 ? "historia." + ri + ".texto" : null }) : null,
          e.foto ? el("img", { src: RUTA + "mini/" + e.foto + ".jpg", alt: e.titulo, loading: "lazy" }) : null
        ])
      ]);
      cont.appendChild(art);
    });

    // Lo que viene (calculado, no inventado)
    cont.appendChild(el("p", { clase: "separador-linea", texto: "Lo que viene" }));
    window.TIEMPO.proximas(ahora, 3).forEach((p) => {
      const d = p.cuando;
      cont.appendChild(el("article", { clase: "evento futuro" }, [el("div", { clase: "tarjeta oscura" }, [
        el("p", { clase: "fecha", style: "color:var(--rosa)", texto: d.getUTCDate() + " de " + MESES[d.getUTCMonth()] + " de " + d.getUTCFullYear() }),
        el("h3", { texto: p.titulo }),
        el("p", { texto: p.detalle })
      ])]));
    });

    // Lo que falta por contar (solo se ve mientras mostrarPendientes sea true)
    if (CFG.mostrarPendientes && (CFG.historiaPendientes || []).length) {
      cont.appendChild(el("p", { clase: "separador-linea", texto: "Por contar (pendiente)" }));
      CFG.historiaPendientes.forEach((t) => {
        cont.appendChild(el("article", { clase: "evento pendiente" }, [el("div", { clase: "tarjeta" }, [
          el("p", { clase: "fecha", texto: "Fecha pendiente" }), el("h3", { texto: t }),
          el("p", { texto: "Pendiente: agrégalo en config.js → historia" })
        ])]));
      });
    }
  }

  // ================= CARTAS =================
  let papel = null, papelFoco = null;
  function abrirCarta(i) {
    const c = CFG.cartas[i];
    papelFoco = document.activeElement;
    if (papel) papel.remove();
    const texto = el("div", { clase: "texto", texto: c.texto, ruta: "cartas." + i + ".texto" });
    papel = el("div", { clase: "papel-fondo", role: "dialog", "aria-modal": "true", "aria-label": c.titulo }, [
      el("div", { clase: "papel" }, [
        el("h3", { texto: c.titulo, ruta: "cartas." + i + ".titulo" }),
        texto,
        CFG.mostrarPendientes ? el("p", {}, [APP.pend("carta provisional")]) : null,
        el("div", { clase: "fila-botones", style: "margin-bottom:0" }, [el("button", { type: "button", clase: "boton", id: "cerrar-carta", texto: "Cerrar", onclick: cerrarCarta })])
      ])
    ]);
    papel.addEventListener("click", (e) => { if (e.target === papel) cerrarCarta(); });
    document.body.appendChild(papel);
    $("#cerrar-carta").focus();
    APP.marca("carta:" + i);
    pintarSobres();
  }
  function cerrarCarta() {
    if (papel) { papel.remove(); papel = null; }
    if (papelFoco && papelFoco.focus) papelFoco.focus();
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && papel) cerrarCarta(); });

  function estaBloqueada(c) { return c.desbloqueo === "aniversario" && !esDiaEspecial(); }

  function pintarSobres() {
    const cont = $("#sobres");
    cont.textContent = "";
    CFG.cartas.forEach((c, i) => {
      const bloq = estaBloqueada(c);
      const abierta = APP.tiene("carta:" + i);
      const b = el("button", { type: "button", clase: "sobre" + (bloq ? " cerrada" : "") + (abierta ? " abierta" : ""),
        "aria-label": c.titulo + (bloq ? " (se abre el día " + CFG.inicio.dia + ")" : ""), "aria-disabled": bloq ? "true" : null,
        onclick: () => { if (bloq) APP.aviso("Esta carta se abre el día " + CFG.inicio.dia + " de cada mes"); else abrirCarta(i); } }, [
        el("img", { clase: "sello pix", src: window.PIXEL.icono(bloq ? "candado" : "corazon"), alt: "" }),
        el("span", { clase: "rotulo" }, [c.titulo, el("small", { texto: bloq ? "Se abre el día " + CFG.inicio.dia : (abierta ? "Ya la leíste" : "Toca para abrir") })])
      ]);
      cont.appendChild(b);
    });
  }

  // ================= SORPRESAS =================
  const T = (id, def) => (CFG.sorpresasTextos && CFG.sorpresasTextos[id]) || def;
  // Premio de la vida real que se gana al completar el logro (config.sorpresasPremios)
  const P = (id, def) => (CFG.sorpresasPremios && CFG.sorpresasPremios[id]) || def;
  // FASE 2.11.2: ¿por qué ruta de config.js vive este texto ya resuelto?
  // (si no está en config es un valor por defecto: entonces no hay ruta)
  function rutaSorpTexto(txt) {
    if (typeof txt !== "string" || !txt) return null;
    const st = CFG.sorpresasTextos;
    if (st) { const k = Object.keys(st).find((kk) => st[kk] === txt); if (k) return "sorpresasTextos." + k; }
    if (txt === CFG.mensajeFinal) return "mensajeFinal";
    if (txt === CFG.mensajeSorpresaFinal) return "mensajeSorpresaFinal";
    return null;
  }
  function rutaSorpPremio(txt) {
    if (typeof txt !== "string" || !txt) return null;
    const sp = CFG.sorpresasPremios;
    if (sp) { const k = Object.keys(sp).find((kk) => sp[kk] === txt); if (k) return "sorpresasPremios." + k; }
    return null;
  }
  const todasSecciones = () => APP.SECCIONES.every((s) => APP.tiene("seccion:" + s.id));
  const albumCompleto = () => window.RECUERDOS.visor.every((v) => APP.tiene("foto:" + v.archivo));
  const cartasListas = () => CFG.cartas.every((c, i) => c.desbloqueo === "aniversario" || APP.tiene("carta:" + i));
  const IDS_CITAS = Object.keys((CFG.citas && CFG.citas.finales) || {});

  const SORP = [
    { id: "paseo", titulo: "El primer paso", icono: "mando", pista: "Visita las " + APP.SECCIONES.length + " secciones de la página.", cond: todasSecciones,
      texto: T("paseo", "Recorriste todos los rincones de esta página. Gracias por tomarte el tiempo de verla."),
      premio: P("paseo", "") },
    { id: "album", titulo: "Álbum completo", icono: "camara", pista: "Abre todas las fotos del álbum, una por una.", cond: albumCompleto,
      texto: T("album", "Viste todos los recuerdos, uno por uno. Y todavía faltan muchos por vivir."),
      premio: P("album", "") },
    { id: "armar", titulo: "Manos a la obra", icono: "estrella", pista: "Arma cualquier rompecabezas.", cond: () => APP.tiene("puzzle:any"),
      texto: T("armar", "Pieza por pieza se arma todo, y eso también aplica a nosotros."),
      premio: P("armar", "") },
    { id: "maestra", titulo: "Paciencia infinita", icono: "estrella", pista: "Arma un rompecabezas de 5×5.", cond: () => APP.tiene("puzzle:5"),
      texto: T("maestra", "Veinticinco piezas y no te rendiste. Así eres."),
      premio: P("maestra", "") },
    { id: "pequenos", titulo: "De pequeños", icono: "corazon", pista: "Arma el rompecabezas de las dos fotos de niños.", cond: () => !!CFG.pequenos && APP.tiene("puzzle:foto:" + CFG.pequenos.composicion), especial: "pequenos",
      texto: T("pequenos", (CFG.pequenos && CFG.pequenos.texto) || ""),
      premio: P("pequenos", "") },
    { id: "cartero", titulo: "Lectora de cartas", icono: "sobre", pista: "Abre todas las cartas que se pueden abrir.", cond: cartasListas,
      texto: T("cartero", "Leíste todas las cartas. Cada palabra estaba pensada para ti."),
      premio: P("cartero", "") },
    { id: "nivel1", titulo: "Hasta el castillo", icono: "mando", pista: "Pasa el nivel 1 del juego.", cond: () => APP.tiene("nivel:1"),
      texto: T("nivel1", "Cruzaste el primer reino y llegaste hasta el castillo."),
      premio: P("nivel1", "") },
    { id: "rosas", titulo: "Rosas lilas", icono: "rosa", pista: "Junta todas las rosas lilas de un nivel.", cond: () => APP.tiene("rosas:any"),
      texto: T("rosas", "Juntaste todas las rosas lilas de un nivel. Ninguna se escapó."),
      premio: P("rosas", "") },
    { id: "nivel3", titulo: "Reina del castillo", icono: "corona", pista: "Pasa el nivel 3 del juego.", cond: () => APP.tiene("nivel:3"),
      texto: T("nivel3", CFG.mensajeFinal),
      premio: P("nivel3", "") },
    { id: "dia", titulo: "Día " + CFG.inicio.dia, icono: "reloj", pista: "Entra a la página un día " + CFG.inicio.dia + " (cualquier mes).", cond: () => APP.tiene("mesversario"),
      texto: T("dia", "Hoy es día " + CFG.inicio.dia + ", y eso siempre merece una celebración."),
      premio: P("dia", "") },
    { id: "corazones", titulo: "Corazones al vuelo", icono: "corazon", pista: "Consigue " + ((CFG.corazones && CFG.corazones.puntosGana) || 500) + " puntos en «Atrapar corazones».", cond: () => APP.tiene("corazones:ganado"),
      texto: T("corazones", "Atrapaste corazones del aire como si nada. En la vida real los atrapo yo."),
      premio: P("corazones", "") },
    { id: "quizcero", titulo: "Sin un fallo", icono: "estrella", pista: "Responde bien todas las preguntas del quiz «¿cuánto me conoces?».", cond: () => APP.tiene("quiz:perfecto"),
      texto: T("quiz", "Ocho de ocho. Conoces nuestra historia mejor que nadie, y eso me emociona."),
      premio: P("quiz", "") },
    { id: "tesoro", titulo: "Cazatesoros", icono: "cofre", pista: "Encuentra las cinco llaves escondidas en «Búsqueda del tesoro».", cond: () => APP.tiene("tesoro:completo"),
      texto: T("tesoro", "Encontraste las cinco llaves. Quedan pocas cosas por descubrir entre nosotros."),
      premio: P("tesoro", "") },
    { id: "cita", titulo: "Cita completada", icono: "luna", pista: "Vive una cita en pixel art hasta cualquiera de sus finales.", cond: () => IDS_CITAS.some((k) => APP.tiene("cita:final:" + k)),
      texto: T("citas", "Viviste una cita entera hasta el final. Ojalá todas terminen así."),
      premio: P("citas", "") },
    { id: "finales", titulo: "Los seis finales", icono: "regalo", pista: "Descubre los seis finales posibles de las citas en pixel art.", cond: () => IDS_CITAS.length > 0 && IDS_CITAS.every((k) => APP.tiene("cita:final:" + k)),
      texto: T("finales", "Viviste la cita de todas las maneras. En todas, el final eres tú."),
      premio: P("finales", "") }
  ];
  const FINAL = { id: "final", titulo: "Sorpresa final", icono: "regalo", pista: "Desbloquea todas las demás sorpresas.", cond: () => SORP.every((s) => APP.tiene("sorpresa:" + s.id)),
    texto: T("final", CFG.mensajeSorpresaFinal), premio: P("final", "") };
  const TODAS = SORP.concat([FINAL]);

  let modal = null, modalFoco = null;
  function cerrarModal() {
    if (modal) { modal.remove(); modal = null; }
    if (modalFoco && modalFoco.focus) modalFoco.focus();
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal) cerrarModal(); });

  function abrirSorpresa(s) {
    modalFoco = document.activeElement;
    if (modal) modal.remove();
    const cuerpo = [el("h3", { texto: s.titulo })];
    if (s.especial === "pequenos" && CFG.pequenos) {
      cuerpo.push(el("img", { clase: "grande", src: RUTA + CFG.pequenos.composicion + ".jpg", alt: CFG.pequenos.alt || "Las dos fotos de cuando éramos niños" }));
    }
    const p = el("p", { clase: "texto-esp", texto: s.texto, ruta: rutaSorpTexto(s.texto) });
    if (CFG.mostrarPendientes) p.appendChild(APP.pend());
    cuerpo.push(p);
    if (s.premio) cuerpo.push(el("p", { clase: "premio" },
      ["Premio: ", el("span", { texto: s.premio, ruta: rutaSorpPremio(s.premio) })]));
    if (s.id === "final") {
      const d = window.TIEMPO.diferencia(window.TIEMPO.inicioCol, window.TIEMPO.ahoraCol());
      cuerpo.push(el("p", { texto: "Llevamos " + d.anios + (d.anios === 1 ? " año, " : " años, ") + d.meses + (d.meses === 1 ? " mes y " : " meses y ") + d.dias + (d.dias === 1 ? " día" : " días") + " juntos." }));
    }
    cuerpo.push(el("div", { clase: "fila-botones" }, [el("button", { type: "button", clase: "boton", id: "cerrar-modal", texto: "Cerrar", onclick: cerrarModal })]));
    modal = el("div", { clase: "modal-fondo", role: "dialog", "aria-modal": "true", "aria-label": s.titulo }, [el("div", { clase: "modal" }, cuerpo)]);
    modal.addEventListener("click", (e) => { if (e.target === modal) cerrarModal(); });
    document.body.appendChild(modal);
    $("#cerrar-modal").focus();
  }

  function pintarSorpresas() {
    const cont = $("#sorp-lista");
    cont.textContent = "";
    let n = 0;
    const ganados = [];
    TODAS.forEach((s) => {
      const abierta = APP.tiene("sorpresa:" + s.id);
      if (abierta) { n++; if (s.premio) ganados.push(s); }
      // Cada tarjeta: pendiente = pista; completada = ✓ y el premio conseguido.
      const tarj = el(abierta ? "button" : "div", { type: abierta ? "button" : null, clase: "sorpresa " + (abierta ? "abierta" : "bloqueada"),
        onclick: abierta ? () => abrirSorpresa(s) : null }, [
        el("img", { clase: "pix", src: window.PIXEL.icono(abierta ? (s.icono === "corona" ? "estrella" : s.icono) : "candado"), alt: "" }),
        el("div", {}, [
          el("h3", { texto: abierta ? s.titulo : "Sorpresa secreta" }),
          abierta ? el("p", { clase: "ok", texto: "✓ Completado · Toca para verlo" }) : el("p", { texto: s.pista }),
          abierta && s.premio ? el("p", { clase: "premio" },
            ["Premio: ", el("span", { texto: s.premio, ruta: rutaSorpPremio(s.premio) })]) : null
        ])
      ]);
      cont.appendChild(tarj);
    });
    $("#sorp-progreso").textContent = n + " de " + TODAS.length + " logros completados · " + ganados.length + " premios ganados";
    // Panel «lo que ganó»: la lista de premios de la vida real conseguidos.
    const caja = $("#sorp-ganados"), lista = $("#sorp-premios");
    if (caja && lista) {
      caja.hidden = ganados.length === 0;
      lista.textContent = "";
      ganados.forEach((s) => {
        lista.appendChild(el("li", {}, [el("b", { texto: s.titulo + ": " }), el("span", { texto: s.premio, ruta: rutaSorpPremio(s.premio) })]));
      });
    }
  }

  function revisar() {
    // Se revisan en orden; la final al final, así puede abrirse en la misma pasada
    TODAS.forEach((s) => {
      if (!APP.tiene("sorpresa:" + s.id) && s.cond()) {
        APP.marca("sorpresa:" + s.id);
        APP.aviso("¡Completado! " + s.titulo + (s.premio ? " · Premio: " + s.premio : ""));
      }
    });
    if (APP.actual() === "sorpresas") pintarSorpresas();
  }

  APP.registrar("historia", { mostrar: construirHistoria });
  APP.registrar("cartas", { iniciar: pintarSobres, mostrar: pintarSobres, ocultar(r) { if (r === "cambio") cerrarCarta(); } });
  APP.registrar("sorpresas", { iniciar() { APP.alMarcar((id) => { if (id.indexOf("sorpresa:") !== 0) revisar(); }); revisar(); }, mostrar() { revisar(); pintarSorpresas(); }, ocultar(r) { if (r === "cambio") cerrarModal(); } });
  window.SORPRESAS = { TODAS, revisar };
})();
