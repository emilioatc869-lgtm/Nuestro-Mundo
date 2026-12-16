/* ============================================================
   NUESTROS RECUERDOS: álbum de fotos Polaroid con visor + rompecabezas (3x3, 4x4, 5x5)
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$, el = APP.el;
  const RUTA = "imagenes/fotos/";
  const fotos = (CFG.fotos || []).filter((f) => !!f.archivo); // solo las que ya tienen archivo puesto
  const P = CFG.pequenos || null;

  // Lista de imágenes para el visor: la composición de niños primero y luego las fotos
  const visor = [];
  if (P) visor.push({ archivo: P.composicion, titulo: P.titulo || "De pequeños", pie: P.texto || "", alt: P.alt });
  fotos.forEach((f, i) => visor.push({ archivo: f.archivo, titulo: f.titulo || "Recuerdo " + (i + 1), pie: [f.fecha, f.descripcion].filter(Boolean).join(" · "), alt: f.alt,
                                       ruta: "fotos." + CFG.fotos.indexOf(f) + ".titulo" }));

  // ---------- Álbum ----------
  function construirAlbum() {
    const pe = $("#pequenos");
    if (P) {
      pe.appendChild(el("h3", { texto: P.titulo || "De pequeños", style: "font-family:var(--serif);font-style:italic;font-size:1.4rem;color:var(--lavanda);margin:0" }));
      const img = el("img", { src: RUTA + P.composicion + ".jpg", alt: P.alt || "Las dos fotos de cuando éramos niños: él a la izquierda y ella a la derecha", width: 1600, height: 1000, tabindex: "0", role: "button", loading: "lazy" });
      img.addEventListener("click", () => abrirVisor(0));
      img.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirVisor(0); } });
      const txt = el("p", { texto: P.texto || "" });
      if (CFG.mostrarPendientes) txt.appendChild(APP.pend());
      pe.appendChild(img); pe.appendChild(txt);
    }
    const cont = $("#polaroids");
    fotos.forEach((f, i) => {
      const idx = i + (P ? 1 : 0);
      // Nombre accesible = SOLO el pie de foto: mientras la foto está cerrada,
      // los lectores de pantalla leen el pie (y no «abrir recuerdo N»).
      // aria-haspopup avisa de que al activarlo se abre un diálogo.
      const fig = el("button", { type: "button", clase: "polaroid", "aria-label": f.titulo || "Recuerdo " + (i + 1), "aria-haspopup": "dialog", onclick: () => abrirVisor(idx) }, [
        el("span", { clase: "cinta" }),
        el("span", { clase: "marco" }, [el("img", { src: RUTA + "mini/" + f.archivo + ".jpg", alt: f.alt || "Recuerdo " + (i + 1), loading: "lazy", decoding: "async", width: 260, height: 347 })]),
        el("span", { clase: "pie-foto", style: "display:block;padding:8px 2px 10px;font-family:var(--serif);font-style:italic;font-size:.9rem;color:var(--violeta);min-height:40px", texto: f.titulo || "Recuerdo " + (i + 1), ruta: "fotos." + CFG.fotos.indexOf(f) + ".titulo" })
      ]);
      cont.appendChild(fig);
    });
  }

  // ---------- Visor (lightbox) ----------
  let vEl = null, vIdx = 0, vPrevFoco = null;
  function abrirVisor(i) {
    vPrevFoco = document.activeElement;
    if (!vEl) {
      // aria-describedby: al abrir, el lector de pantalla anuncia también el pie
      // (título + mensaje); el figcaption lleva aria-live para que se anuncie
      // cada vez que se cambia de foto.
      vEl = el("div", { clase: "visor", role: "dialog", "aria-modal": "true", "aria-label": "Visor de fotos", "aria-describedby": "v-pie" }, [
        el("button", { type: "button", clase: "boton sec cerrar", id: "v-cerrar", texto: "Cerrar", onclick: cerrarVisor }),
        el("figure", {}, [el("img", { id: "v-img", alt: "" }), el("figcaption", { id: "v-pie", "aria-live": "polite" })]),
        el("div", { clase: "controles" }, [
          el("button", { type: "button", clase: "boton", id: "v-ant", "aria-label": "Anterior", texto: "◀", onclick: () => mover(-1) }),
          el("span", { id: "v-cuenta", style: "min-width:70px;text-align:center;font-weight:700" }),
          el("button", { type: "button", clase: "boton", id: "v-sig", "aria-label": "Siguiente", texto: "▶", onclick: () => mover(1) })
        ])
      ]);
      // deslizar con el dedo
      let x0 = null;
      vEl.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
      vEl.addEventListener("pointerup", (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 60) mover(e.clientX < x0 ? 1 : -1); x0 = null; });
      vEl.addEventListener("click", (e) => { if (e.target === vEl) cerrarVisor(); });
      document.body.appendChild(vEl);
      document.addEventListener("keydown", teclasVisor);
    }
    vEl.hidden = false;
    mostrarVisor(i);
    $("#v-cerrar").focus();
  }
  function mostrarVisor(i) {
    vIdx = (i + visor.length) % visor.length;
    const it = visor[vIdx];
    const img = $("#v-img");
    img.src = RUTA + it.archivo + ".jpg";
    img.alt = it.alt || it.titulo;
    // Pie a dos líneas: título (siempre) + mensaje (la descripcion de config);
    // el aria-live del figcaption lo anuncia al abrir y al cambiar de foto.
    const pieEl = $("#v-pie");
    pieEl.textContent = "";
    pieEl.appendChild(el("span", { clase: "v-titulo", texto: it.titulo, ruta: it.ruta || null }));
    if (it.pie) pieEl.appendChild(el("span", { clase: "v-msg", texto: it.pie }));
    $("#v-cuenta").textContent = (vIdx + 1) + " / " + visor.length;
    APP.marca("foto:" + it.archivo);
    // Precarga la siguiente
    const sig = visor[(vIdx + 1) % visor.length];
    if (sig) { const pre = new Image(); pre.src = RUTA + sig.archivo + ".jpg"; }
  }
  const mover = (d) => mostrarVisor(vIdx + d);
  function cerrarVisor() {
    if (vEl) vEl.hidden = true;
    if (vPrevFoco && vPrevFoco.focus) vPrevFoco.focus();
  }
  function teclasVisor(e) {
    if (!vEl || vEl.hidden) return;
    if (e.key === "Escape") cerrarVisor();
    else if (e.key === "ArrowLeft") mover(-1);
    else if (e.key === "ArrowRight") mover(1);
  }

  // ---------- Rompecabezas ----------
  const TODAS = [];
  if (P) TODAS.push({ archivo: P.composicion, w: 1600, h: 1000, nombre: P.titulo || "De pequeños" });
  fotos.forEach((f, i) => TODAS.push({ archivo: f.archivo, w: f.w, h: f.h, nombre: f.titulo || "Recuerdo " + (i + 1) }));
  if (P && P.nino) TODAS.push({ archivo: P.nino.archivo, w: P.nino.w, h: P.nino.h, nombre: P.nino.pie });
  if (P && P.nina) TODAS.push({ archivo: P.nina.archivo, w: P.nina.w, h: P.nina.h, nombre: P.nina.pie });

  const R = { foto: TODAS[0], n: 3, orden: [], sel: -1, movs: 0, seg: 0, iniciado: false, listo: false, timer: null, celdas: [] };

  function formato(s) { return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + s % 60; }
  function pintarTiempo() { $("#rompe-tiempo").textContent = formato(R.seg); }
  function pararTiempo() { if (R.timer) { clearInterval(R.timer); R.timer = null; } }
  function seguirTiempo() {
    pararTiempo();
    if (R.iniciado && !R.listo && APP.actual() === "recuerdos" && !document.hidden) {
      R.timer = setInterval(() => { R.seg++; pintarTiempo(); }, 1000);
    }
  }

  function estiloPieza(div, id) {
    const n = R.n, c = id % n, f = Math.floor(id / n);
    div.style.backgroundImage = "url(" + RUTA + R.foto.archivo + ".jpg)";
    div.style.backgroundSize = (n * 100) + "% " + (n * 100) + "%";
    div.style.backgroundPosition = (n > 1 ? c * 100 / (n - 1) : 0) + "% " + (n > 1 ? f * 100 / (n - 1) : 0) + "%";
  }

  function mezclar() {
    const t = R.n * R.n;
    const o = Array.from({ length: t }, (_, i) => i);
    // Mezcla aleatoria; se repite hasta que ninguna pieza quede en su sitio (cualquier orden se resuelve intercambiando)
    let aciertos = t;
    for (let intento = 0; intento < 200 && aciertos > 0; intento++) {
      for (let i = t - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = o[i]; o[i] = o[j]; o[j] = x; }
      aciertos = o.filter((v, i) => v === i).length;
    }
    return o;
  }

  function ajustarTablero() {
    const tab = $("#tablero");
    const wrap = tab.parentNode;
    const ratio = R.foto.w / R.foto.h;
    const maxAlto = Math.max(260, window.innerHeight * 0.72);
    const ancho = Math.min(wrap.clientWidth || 600, maxAlto * ratio, 760);
    tab.style.width = Math.floor(ancho) + "px";
    tab.style.aspectRatio = R.foto.w + " / " + R.foto.h;
  }

  function nuevoJuego() {
    pararTiempo();
    R.orden = mezclar(); R.sel = -1; R.movs = 0; R.seg = 0; R.iniciado = false; R.listo = false;
    $("#rompe-ok").hidden = true;
    $("#rompe-mov").textContent = "0 movimientos";
    pintarTiempo();
    $("#rompe-referencia").src = RUTA + R.foto.archivo + ".jpg";
    $("#rompe-referencia").alt = "Foto de referencia: " + R.foto.nombre;
    const tab = $("#tablero");
    tab.textContent = "";
    tab.style.gridTemplateColumns = "repeat(" + R.n + ", 1fr)";
    tab.style.gridTemplateRows = "repeat(" + R.n + ", 1fr)";
    ajustarTablero();
    R.celdas = [];
    R.orden.forEach((id, pos) => {
      const d = el("div", { clase: "pieza", "data-pos": pos, role: "button", tabindex: "0", "aria-label": "Pieza " + (pos + 1) });
      estiloPieza(d, id);
      R.celdas.push(d); tab.appendChild(d);
    });
    marcarCorrectas();
  }

  function marcarCorrectas() {
    R.celdas.forEach((d, pos) => d.classList.toggle("correcta", R.orden[pos] === pos));
  }

  function intercambiar(a, b) {
    if (a === b || R.listo) return;
    const x = R.orden[a]; R.orden[a] = R.orden[b]; R.orden[b] = x;
    estiloPieza(R.celdas[a], R.orden[a]);
    estiloPieza(R.celdas[b], R.orden[b]);
    R.movs++;
    $("#rompe-mov").textContent = R.movs + (R.movs === 1 ? " movimiento" : " movimientos");
    if (!R.iniciado) { R.iniciado = true; seguirTiempo(); }
    marcarCorrectas();
    if (R.orden.every((v, i) => v === i)) terminar();
  }

  function terminar() {
    R.listo = true; pararTiempo();
    const ok = $("#rompe-ok"); ok.hidden = false; ok.textContent = "";
    // FASE 2.11.2: el mensaje lleva su propio formato enriquecido
    const msgRom = document.createElement("span");
    ok.appendChild(msgRom);
    ok.appendChild(document.createTextNode(" "));
    msgRom.textContent = CFG.mensajeRompecabezas || "";
    if (window.EDICIONES_APP && window.EDICIONES_APP.pintar) window.EDICIONES_APP.pintar(msgRom, "mensajeRompecabezas");
    if (CFG.mostrarPendientes) ok.appendChild(APP.pend());
    ok.appendChild(el("br"));
    ok.appendChild(document.createTextNode("Tiempo " + formato(R.seg) + " · " + R.movs + " movimientos"));
    APP.marca("puzzle:" + R.n); APP.marca("puzzle:foto:" + R.foto.archivo); APP.marca("puzzle:any");
  }

  // Tocar dos piezas o arrastrar una sobre otra
  function conectarTablero() {
    const tab = $("#tablero");
    let arr = null;   // {pos, x0, y0, arrastra, fantasma}
    const posDe = (x, y) => { const e = document.elementFromPoint(x, y); const p = e && e.closest ? e.closest(".pieza") : null; return p ? +p.dataset.pos : -1; };
    function limpiarMarcas() { R.celdas.forEach((d) => d.classList.remove("destino", "arrastrando")); }

    tab.addEventListener("pointerdown", (e) => {
      if (R.listo) return;
      const pos = posDe(e.clientX, e.clientY);
      if (pos < 0) return;
      arr = { pos, x0: e.clientX, y0: e.clientY, arrastra: false, fantasma: null, id: e.pointerId };
      try { tab.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
    });
    tab.addEventListener("pointermove", (e) => {
      if (!arr || e.pointerId !== arr.id) return;
      if (!arr.arrastra && Math.hypot(e.clientX - arr.x0, e.clientY - arr.y0) > 9) {
        arr.arrastra = true;
        const orig = R.celdas[arr.pos], r = orig.getBoundingClientRect();
        const f = el("div", { clase: "fantasma" });
        f.style.width = r.width + "px"; f.style.height = r.height + "px";
        f.style.backgroundImage = orig.style.backgroundImage; f.style.backgroundSize = orig.style.backgroundSize; f.style.backgroundPosition = orig.style.backgroundPosition;
        document.body.appendChild(f); arr.fantasma = f; arr.ancho = r.width; arr.alto = r.height;
        orig.classList.add("arrastrando");
        if (R.sel >= 0) { R.celdas[R.sel].classList.remove("elegida"); R.sel = -1; }
      }
      if (arr.arrastra) {
        arr.fantasma.style.left = (e.clientX - arr.ancho / 2) + "px";
        arr.fantasma.style.top = (e.clientY - arr.alto / 2) + "px";
        R.celdas.forEach((d) => d.classList.remove("destino"));
        const t = posDe(e.clientX, e.clientY);
        if (t >= 0 && t !== arr.pos) R.celdas[t].classList.add("destino");
      }
    });
    function soltar(e) {
      if (!arr || e.pointerId !== arr.id) return;
      const a = arr; arr = null;
      if (a.fantasma) a.fantasma.remove();
      limpiarMarcas();
      if (a.arrastra) { const t = posDe(e.clientX, e.clientY); if (t >= 0) intercambiar(a.pos, t); return; }
      const pos = posDe(e.clientX, e.clientY);
      if (pos < 0) return;
      if (R.sel < 0) { R.sel = pos; R.celdas[pos].classList.add("elegida"); }
      else if (R.sel === pos) { R.celdas[pos].classList.remove("elegida"); R.sel = -1; }
      else { const s = R.sel; R.celdas[s].classList.remove("elegida"); R.sel = -1; intercambiar(s, pos); }
    }
    tab.addEventListener("pointerup", soltar);
    tab.addEventListener("pointercancel", (e) => { if (arr && arr.fantasma) arr.fantasma.remove(); arr = null; limpiarMarcas(); });
    // Con teclado: Enter/Espacio elige y cambia
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const p = e.target.closest ? e.target.closest(".pieza") : null; if (!p) return;
      e.preventDefault();
      const pos = +p.dataset.pos;
      if (R.sel < 0) { R.sel = pos; p.classList.add("elegida"); }
      else if (R.sel === pos) { p.classList.remove("elegida"); R.sel = -1; }
      else { const s = R.sel; R.celdas[s].classList.remove("elegida"); R.sel = -1; intercambiar(s, pos); }
    });
  }

  function construirRompe() {
    const fs = $("#rompe-fotos");
    TODAS.forEach((f, i) => {
      const b = el("button", { type: "button", "aria-label": "Foto: " + f.nombre, "aria-pressed": i === 0 ? "true" : "false", onclick: () => {
        R.foto = f; APP.$$("#rompe-fotos button").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); nuevoJuego();
      } }, [el("img", { src: RUTA + "mini/" + f.archivo + ".jpg", alt: "", loading: "lazy", width: 58, height: 58 })]);
      fs.appendChild(b);
    });
    const tam = $("#rompe-tamanos");
    [3, 4, 5].forEach((n) => {
      const b = el("button", { type: "button", clase: "boton sec", "aria-pressed": n === R.n ? "true" : "false", texto: n + "×" + n, onclick: () => {
        R.n = n; APP.$$("#rompe-tamanos button").forEach((x) => { const on = x === b; x.setAttribute("aria-pressed", on ? "true" : "false"); x.classList.toggle("sec", !on); }); nuevoJuego();
      } });
      if (n === R.n) b.classList.remove("sec");
      tam.appendChild(b);
    });
    $("#rompe-reiniciar").addEventListener("click", nuevoJuego);
    $("#rompe-ref").addEventListener("click", (e) => {
      const r = $("#rompe-referencia"); r.hidden = !r.hidden;
      e.currentTarget.setAttribute("aria-pressed", String(!r.hidden));
      e.currentTarget.textContent = r.hidden ? "Ver foto de referencia" : "Ocultar referencia";
    });
    conectarTablero();
    let rz = null;
    window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (R.celdas.length) ajustarTablero(); }, 150); });
  }

  // ---------- Pestañas Álbum / Rompecabezas ----------
  function pestana(cual) {
    const a = cual === "album";
    $("#tab-album").setAttribute("aria-selected", String(a)); $("#tab-rompe").setAttribute("aria-selected", String(!a));
    $("#panel-album").hidden = !a; $("#panel-rompe").hidden = a;
    if (!a) { if (!R.celdas.length) nuevoJuego(); else ajustarTablero(); seguirTiempo(); } else pararTiempo();
  }

  APP.registrar("recuerdos", {
    iniciar() {
      construirAlbum(); construirRompe();
      $("#tab-album").addEventListener("click", () => pestana("album"));
      $("#tab-rompe").addEventListener("click", () => pestana("rompe"));
      if (CFG.mostrarPendientes) {
        const h = $("#recuerdos h2"); h.appendChild(APP.pend("títulos y fechas pendientes"));
      }
    },
    mostrar() { if (!$("#panel-rompe").hidden) { if (!R.celdas.length) nuevoJuego(); ajustarTablero(); seguirTiempo(); } },
    ocultar(razon) { pararTiempo(); if (razon === "cambio" && vEl && !vEl.hidden) cerrarVisor(); }
  });
  window.RECUERDOS = { visor, TODAS, abrirVisor, estado: R, intercambiar };   // para pruebas
})();
