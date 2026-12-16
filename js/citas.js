/* ============================================================
   CITAS EN PIXEL ART — mini novela visual (canvas + DOM).
   Cada escena dibuja un sitio con pixel art generado por código
   (parque, ciudad, casa, cine, playa o lluvia), muestra los
   diálogos uno a uno y al final ofrece opciones que llevan a
   otras escenas. Algunas escenas terminan en un FINAL, y los
   finales descubiertos se guardan en el navegador.
   Historia y finales: CFG.citas en config.js (todo editable).
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$, el = APP.el;
  const PIXEL = window.PIXEL;

  const CITAS = CFG.citas || {};
  const ESCENAS = Array.isArray(CITAS.escenas) ? CITAS.escenas : [];
  const FINALES = CITAS.finales || {};
  const IDS_FINALES = Object.keys(FINALES);
  if (!ESCENAS.length) return;

  const VW = 800, VH = 416, SUELO_Y = 330, BASE_PIE = 372, ALTO_P = 96;
  const RUTA_P = "imagenes/personajes/";
  const lienzo = $("#lienzo-citas");
  if (!lienzo) return;
  const ctx = lienzo.getContext("2d");

  // ---------- Imágenes de los dos ----------
  function cargar(src) { const o = { img: new Image(), ok: false }; o.img.onload = () => { o.ok = true; }; o.img.src = src; return o; }
  const pielDe = (quien) => {
    const base = quien === "ella" ? (CFG.princesa || "ella") : (CFG.jugador || "el");
    return cargar(RUTA_P + base + "_idle.png");
  };
  const imgEl = pielDe("el"), imgElla = pielDe("ella");

  // ---------- Utilidades de dibujo ----------
  function disco(g, cx, cy, r, color) {
    g.fillStyle = color;
    for (let y = -r; y < r; y += 4) { const w = Math.floor(Math.sqrt(r * r - y * y)); g.fillRect(cx - w, cy + y, w * 2, 4); }
  }
  function estrellas(g, n, semilla) {
    let sem = semilla || 7; const rnd = () => { sem = (sem * 9301 + 49297) % 233280; return sem / 233280; };
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 4 === 0 ? "#F4B6D2" : "#E6D7F2";
      const s = i % 5 === 0 ? 4 : 2;
      g.fillRect(Math.floor(rnd() * VW / 4) * 4, Math.floor(rnd() * 180 / 4) * 4, s, s);
    }
  }
  const ARBOLES = { dia: ["#1f6b34", "#3fb454", "#7de08a"], tarde: ["#3b2a6b", "#6a4aa0", "#a07fd0"], noche: ["#2a1c47", "#5a3f8c", "#8a6cc0"] };

  function cieloBase(g, tema) {
    const T = PIXEL.TEMAS[tema] || PIXEL.TEMAS.dia;
    const franja = Math.ceil(VH / T.cielo.length);
    T.cielo.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * franja, VW, franja + 1); });
    if (T.estrellas) estrellas(g, T.estrellas === true ? 60 : 14, 11);
    if (T.luna) { disco(g, 660, 76, 30, "#F3EAFB"); disco(g, 670, 68, 6, "#DCCBEF"); }
    else if (tema === "dia") { disco(g, 660, 76, 30, "#FFF3CC"); disco(g, 660, 76, 22, "#FFE9A0"); }
    else disco(g, 580, 230, 56, "#FFC48A");
    return T;
  }

  function arbol(g, x, baseY, esc, tema) {
    const [osc, medio, claro] = ARBOLES[tema] || ARBOLES.dia;
    g.fillStyle = "#6f4222"; g.fillRect(x - 6 * esc, baseY - 60 * esc, 12 * esc, 60 * esc);
    g.fillStyle = osc; disco(g, x, baseY - 74 * esc, 34 * esc, osc);
    g.fillStyle = medio; disco(g, x - 10 * esc, baseY - 84 * esc, 24 * esc, medio);
    g.fillStyle = claro; disco(g, x - 14 * esc, baseY - 92 * esc, 12 * esc, claro);
  }

  function edificios(g, tema) {
    const osc = tema === "noche" ? "#1c1130" : "#3a2550";
    const win = tema === "noche" ? "#F4B6D2" : "#E6D7F2";
    const datos = [[0, 90, 190], [100, 70, 240], [180, 110, 160], [300, 80, 220], [390, 100, 180], [500, 70, 250], [580, 120, 170], [710, 90, 230]];
    datos.forEach(([x, w, h], k) => {
      g.fillStyle = osc; g.fillRect(x, SUELO_Y - h, w, h);
      g.fillStyle = win;
      for (let yy = SUELO_Y - h + 14; yy < SUELO_Y - 16; yy += 26) {
        for (let xx = x + 10; xx < x + w - 12; xx += 22) {
          if ((xx + yy + k) % 3 !== 0) g.fillRect(xx, yy, 9, 12);
        }
      }
    });
  }

  // ---------- Cada lugar ----------
  function pintarLugar(g, tema, lugar) {
    const T = cieloBase(g, tema);
    switch (lugar) {
      case "ciudad": {
        edificios(g, tema);
        g.fillStyle = "#4a3066"; g.fillRect(0, SUELO_Y, VW, VH - SUELO_Y);
        g.fillStyle = "#6A3D91"; g.fillRect(0, SUELO_Y, VW, 6);
        g.fillStyle = "#E6D7F2";
        for (let x = 20; x < VW; x += 90) g.fillRect(x, 392, 44, 6);   // marcas de la calle
        break;
      }
      case "casa": {
        g.fillStyle = "#3a2550"; g.fillRect(0, 0, VW, VH);            // pared
        g.fillStyle = "#4a3066"; g.fillRect(0, 320, VW, 96);           // suelo
        g.fillStyle = "#7d5a3c"; g.fillRect(0, 336, VW, 80);
        disco(g, 400, 380, 90, "#8b5fb8");                             // alfombra
        // ventana con el cielo del tema
        g.fillStyle = "#291a35"; g.fillRect(70, 60, 190, 150);
        const fr = 150 / T.cielo.length;
        T.cielo.forEach((c, i) => { g.fillStyle = c; g.fillRect(76, 66 + i * fr, 178, fr + 1); });
        if (T.luna) disco(g, 210, 100, 16, "#F3EAFB"); else if (tema === "dia") disco(g, 210, 100, 16, "#FFE9A0");
        g.fillStyle = "#291a35"; g.fillRect(160, 66, 8, 138); g.fillRect(76, 130, 178, 8);
        // sofá
        g.fillStyle = "#6a3d91"; g.fillRect(560, 240, 210, 90);
        g.fillStyle = "#8b5fb8"; g.fillRect(570, 250, 90, 60); g.fillRect(670, 250, 90, 60);
        g.fillStyle = "#522f77"; g.fillRect(552, 290, 18, 70); g.fillRect(760, 290, 18, 70);
        // lámpara
        g.fillStyle = "#291a35"; g.fillRect(30, 200, 8, 140);
        g.fillStyle = "#F4B6D2"; g.fillRect(10, 170, 48, 36);
        break;
      }
      case "cine": {
        g.fillStyle = "#1c1130"; g.fillRect(0, 0, VW, VH);
        g.fillStyle = "#241640"; for (let x = 0; x < VW; x += 40) g.fillRect(x, 0, 20, 210);   // cortinas
        g.fillStyle = "#FFF9FD"; g.fillRect(140, 50, 520, 180);                                 // pantalla
        g.fillStyle = "#E6D7F2"; g.fillRect(140, 50, 520, 10);
        g.fillStyle = "rgba(230,215,242,0.25)"; g.fillRect(150, 230, 500, 40);                  // resplandor
        g.fillStyle = "#6a2c4a";                                                                // butacas
        for (let y = 300; y < VH + 30; y += 44) { g.fillRect(0, y, VW, 30); g.fillStyle = "#8c3a63"; for (let x = 20; x < VW; x += 70) g.fillRect(x, y, 44, 30); g.fillStyle = "#6a2c4a"; }
        break;
      }
      case "playa": {
        g.fillStyle = tema === "noche" ? "#2d1b52" : "#3a6ea5";
        g.fillRect(0, 250, VW, 90);
        g.fillStyle = tema === "noche" ? "#3a2266" : "#5fb3ff";
        for (let y = 262; y < 340; y += 16) g.fillRect(0, y, VW, 8);
        g.fillStyle = "#F3EAFB"; for (let x = 30; x < VW; x += 130) g.fillRect(x, 296 + (x % 3) * 8, 60, 4);
        g.fillStyle = "#e8c89a"; g.fillRect(0, 340, VW, VH - 340);
        g.fillStyle = "#d9b177"; for (let x = 10; x < VW; x += 60) g.fillRect(x, 370, 24, 4);
        break;
      }
      case "lluvia": {
        g.fillStyle = "#2a1c47"; g.fillRect(0, SUELO_Y, VW, VH - SUELO_Y);   // suelo mojado
        g.fillStyle = "#3a2860"; g.fillRect(0, SUELO_Y, VW, 6);
        arbol(g, 90, SUELO_Y, 1.1, "noche"); arbol(g, 720, SUELO_Y, 1.2, "noche");
        disco(g, 400, 392, 70, "#4a3066");                                   // charco
        disco(g, 400, 388, 46, "#6A3D91");
        g.fillStyle = "rgba(230,215,242,0.55)";                              // gotas (estáticas)
        let sem = 3; const rnd = () => { sem = (sem * 9301 + 49297) % 233280; return sem / 233280; };
        for (let i = 0; i < 90; i++) { const x = rnd() * VW, y = rnd() * SUELO_Y; g.fillRect(x, y, 2, 12); }
        break;
      }
      default: {   // parque
        g.fillStyle = T.lejos; for (let x = 0; x < VW; x += 4) { const h = 90 + Math.sin(x / 90) * 26; g.fillRect(x, SUELO_Y - h, 4, h); }
        g.fillStyle = T.cerca; g.fillRect(0, SUELO_Y, VW, VH - SUELO_Y);
        g.fillStyle = T.cercaLuz; g.fillRect(0, SUELO_Y, VW, 6);
        arbol(g, 80, SUELO_Y, 1.15, tema); arbol(g, 700, SUELO_Y, 1.05, tema);
        g.fillStyle = "#F4B6D2"; for (let x = 30; x < VW; x += 55) g.fillRect(x, SUELO_Y + 30 + (x % 4) * 8, 6, 6);
        g.fillStyle = "#C8A2E8"; for (let x = 55; x < VW; x += 70) g.fillRect(x, SUELO_Y + 52 + (x % 3) * 6, 6, 6);
        // banco
        g.fillStyle = "#6f4222"; g.fillRect(600, SUELO_Y + 46, 120, 10); g.fillRect(606, SUELO_Y + 56, 10, 28); g.fillRect(704, SUELO_Y + 56, 10, 28);
        break;
      }
    }
  }

  // ---------- Personajes ----------
  function personaje(im, x, alto, voltear, rebote, hablando) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(BASE_PIE + (rebote || 0)));
    ctx.scale(voltear ? -1 : 1, 1);
    if (hablando) { ctx.fillStyle = "rgba(244,182,210,0.35)"; ctx.fillRect(-26, -alto - 12, 52, alto + 12); }
    if (im && im.ok) {
      const esc = alto / im.img.height;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(im.img, -(im.img.width * esc) / 2, -alto, im.img.width * esc, alto);
      ctx.imageSmoothingEnabled = false;
    } else {
      ctx.fillStyle = "#C8A2E8"; ctx.fillRect(-15, -alto, 30, alto);
    }
    ctx.restore();
  }

  // ---------- Estado ----------
  let escena = null, idx = 0, t = 0, rafId = 0;
  let empezada = false;

  function buscarEscena(id) { return ESCENAS.find((e) => e.id === id) || ESCENAS[0]; }

  function dibujar() {
    ctx.imageSmoothingEnabled = false;
    pintarLugar(ctx, escena.tema || "dia", escena.lugar || "parque");
    const habla = (escena.dialogos && escena.dialogos[idx]) ? escena.dialogos[idx].quien : null;
    const reb = (k) => -Math.abs(Math.sin(t / 10 + k)) * 4;
    personaje(imgEl, 260, ALTO_P, false, reb(0), habla === "el");
    personaje(imgElla, 540, ALTO_P, true, reb(2), habla === "ella");
    // rótulo del lugar
    ctx.fillStyle = "rgba(41,26,53,0.7)";
    ctx.fillRect(10, 10, ctx.measureText(escena.nombreLugar || "").width + 24, 30);
    ctx.fillStyle = "#F4B6D2"; ctx.font = "600 15px Poppins, sans-serif";
    ctx.fillText(escena.nombreLugar || "", 22, 30);
  }

  function frame() {
    rafId = requestAnimationFrame(frame);
    t++; dibujar();
  }
  function arrancar() { if (!rafId && empezada && APP.actual() === "citas") rafId = requestAnimationFrame(frame); }
  function parar() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } }

  // ---------- Diálogos ----------
  const NOMBRES = { el: (CFG.personas && CFG.personas.el && CFG.personas.el.nombre) || "Él", ella: (CFG.personas && CFG.personas.ella && CFG.personas.ella.nombre) || "Ella", narrador: "" };

  function pintarDialogo() {
    const d = (escena.dialogos || [])[idx];
    const quien = $("#cita-quien"), texto = $("#cita-texto"), acciones = $("#cita-acciones");
    acciones.textContent = "";
    if (!d) { finDeDialogos(); return; }
    quien.textContent = NOMBRES[d.quien] || "";
    quien.className = "cita-quien " + (d.quien === "el" ? "es-el" : d.quien === "ella" ? "es-ella" : "es-narrador");
    texto.textContent = d.texto;
    acciones.appendChild(el("button", { type: "button", clase: "boton", texto: "Siguiente ▸", onclick: siguiente }));
  }

  function siguiente() {
    if (!escena) return;
    if (idx < (escena.dialogos || []).length - 1) { idx++; pintarDialogo(); }
    else finDeDialogos();
  }

  function finDeDialogos() {
    const acciones = $("#cita-acciones");
    acciones.textContent = "";
    if (escena.final) { abrirFinal(escena.final); return; }
    const ops = escena.opciones || [];
    if (!ops.length) {
      acciones.appendChild(el("button", { type: "button", clase: "boton", texto: "Volver a empezar", onclick: () => ir(ESCENAS[0].id) }));
      return;
    }
    $("#cita-quien").textContent = ""; $("#cita-texto").textContent = "¿Qué hacemos?";
    ops.forEach((o) => acciones.appendChild(el("button", { type: "button", clase: "boton sec", texto: o.texto, onclick: () => ir(o.ir) })));
  }

  function ir(id) {
    escena = buscarEscena(id);
    idx = 0;
    $("#cita-lugar-actual").textContent = escena.nombreLugar || "";
    pintarDialogo();
  }

  // ---------- Finales ----------
  let modal = null, modalFoco = null;
  function cerrarModal() { if (modal) { modal.remove(); modal = null; } if (modalFoco && modalFoco.focus) modalFoco.focus(); }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal) cerrarModal(); });

  function abrirFinal(id) {
    const f = FINALES[id];
    if (!f) return;
    const nuevo = APP.marca("cita:final:" + id);
    if (IDS_FINALES.every((k) => APP.tiene("cita:final:" + k))) APP.marca("citas:todos");
    pintarFinales();
    modalFoco = document.activeElement;
    if (modal) modal.remove();
    modal = el("div", { clase: "modal-fondo", role: "dialog", "aria-modal": "true", "aria-label": f.titulo }, [
      el("div", { clase: "modal" }, [
        el("img", { clase: "pix", src: window.PIXEL.icono(nuevo ? "corazon" : "estrella"), alt: "", style: "width:44px;margin:0 auto" }),
        el("h3", { texto: f.titulo }),
        el("p", { clase: "texto-esp", texto: f.texto }),
        el("div", { clase: "fila-botones", style: "margin-bottom:0" }, [
          el("button", { type: "button", clase: "boton", id: "cita-cerrar-final", texto: "Seguir", onclick: cerrarModal }),
          el("button", { type: "button", clase: "boton sec", texto: "Otra cita", onclick: () => { cerrarModal(); ir(ESCENAS[0].id); } })
        ])
      ])
    ]);
    modal.addEventListener("click", (e) => { if (e.target === modal) cerrarModal(); });
    document.body.appendChild(modal);
    $("#cita-cerrar-final").focus();
  }

  function pintarFinales() {
    const cont = $("#citas-finales"); cont.textContent = "";
    const n = IDS_FINALES.filter((k) => APP.tiene("cita:final:" + k)).length;
    $("#citas-progreso").textContent = "Finales encontrados: " + n + " de " + IDS_FINALES.length;
    IDS_FINALES.forEach((k) => {
      const visto = APP.tiene("cita:final:" + k);
      cont.appendChild(el("div", { clase: "cita-final " + (visto ? "visto" : "oculto") }, [
        el("img", { clase: "pix", src: window.PIXEL.icono(visto ? "corazon" : "candado"), alt: "" }),
        el("div", {}, [
          el("h3", { texto: visto ? FINALES[k].titulo : "Final oculto" }),
          el("p", { texto: visto ? FINALES[k].texto : "Todavía no llegaste a este final." })
        ])
      ]));
    });
  }

  // ---------- Inicio / salida ----------
  function empezar() {
    empezada = true;
    $("#citas-menu").hidden = true; $("#citas-juego").hidden = false;
    ir(ESCENAS[0].id);
    arrancar();
    window.scrollTo(0, 0);
  }
  function salir() {
    parar(); empezada = false; cerrarModal();
    $("#citas-juego").hidden = true; $("#citas-menu").hidden = false;
    pintarFinales();
    window.scrollTo(0, 0);
  }

  APP.registrar("citas", {
    iniciar() {
      const intro = $("#citas-intro");
      if (intro && CITAS.intro) intro.textContent = CITAS.intro;
      pintarFinales();
      $("#citas-empezar").addEventListener("click", empezar);
      $("#cita-salir").addEventListener("click", salir);
      $("#cita-reiniciar").addEventListener("click", () => ir(ESCENAS[0].id));
      document.addEventListener("keydown", (e) => {
        if (APP.actual() !== "citas" || !empezada || modal) return;
        if ((e.key === "Enter" || e.key === " ") && e.target.tagName !== "BUTTON" && e.target.tagName !== "INPUT") { e.preventDefault(); siguiente(); }
      });
    },
    mostrar() { if (empezada) arrancar(); },
    ocultar(razon) { parar(); if (razon === "cambio") cerrarModal(); }
  });

  window.CITAS = { ir, finales: () => IDS_FINALES.length };   // para pruebas
})();
