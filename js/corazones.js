/* ============================================================
   ATRAPAR CORAZONES — mini-juego arcade de reflejos (canvas 800x416).
   Mueve a Él por el suelo y atrapa lo que cae del cielo:
   - corazón lila: puntos    · rosa lila: muchos puntos (rara)
   - estrella: doble puntos unos segundos (con destello al recogerla)
   - corazón negro: pierde un corazón (tienes 3)
   Se juega 60 segundos (CFG.corazones). La dificultad sube sola.
   La física y el dibujo viven aquí; solo corre mientras se ve.
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$, el = APP.el;
  const PIXEL = window.PIXEL;

  const C = CFG.corazones || {};
  const VW = 800, VH = 416, SUELO_Y = 356;
  const DURACION = C.duracion || 60;
  const VIDAS = C.vidas || 3;
  const UMBRAL = C.puntosGana || 500;
  const P_BUENO = C.puntosBueno || 10;
  const P_ROSA = C.puntosRosa || 50;
  const PASO_MS = 1000 / 60;
  const RUTA_P = "imagenes/personajes/";

  const lienzo = $("#lienzo-corazones");
  if (!lienzo) return;
  const ctx = lienzo.getContext("2d");
  const FIJ = PIXEL.fijos();

  // ---------- Sonidos (WebAudio, sin archivos) ----------
  const AU = { ctx: null, on: APP.dato("sonido", true) };
  function tono(f0, f1, dur, tipo, vol, retraso) {
    const volumenGlobal = window.EN_AJUSTES && typeof window.EN_AJUSTES.volumenEfectos === "function"
      ? window.EN_AJUSTES.volumenEfectos() : 1;
    if (!AU.on || volumenGlobal <= 0) return;
    try {
      if (!AU.ctx) { const W = window.AudioContext || window.webkitAudioContext; if (W) AU.ctx = new W(); }
      const a = AU.ctx; if (!a) return;
      if (a.state === "suspended") a.resume();
      const t = a.currentTime + (retraso || 0);
      const o = a.createOscillator(), g = a.createGain();
      o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol * volumenGlobal, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* sin audio */ }
  }
  const SFX = {
    bueno: () => { tono(988, 988, 0.07, "square", 0.04); tono(1319, 1319, 0.14, "square", 0.04, 0.07); },
    rosa: () => { tono(660, 660, 0.08, "triangle", 0.06); tono(880, 880, 0.08, "triangle", 0.06, 0.08); tono(1320, 1320, 0.2, "triangle", 0.06, 0.16); },
    estrella: () => { for (let i = 0; i < 5; i++) tono(600 + i * 140, 700 + i * 140, 0.08, "square", 0.035, i * 0.07); },
    malo: () => tono(330, 70, 0.32, "sawtooth", 0.06),
    fin: () => { [523, 659, 784, 1047].forEach((f, i) => tono(f, f, 0.16, "square", 0.045, i * 0.13)); }
  };

  // ---------- Personaje (usa la misma skin elegida en el juego de plataformas) ----------
  function cargar(src) { const o = { img: new Image(), ok: false }; o.img.onload = () => { o.ok = true; }; o.img.src = src; return o; }
  function pielJugador() {
    const lista = CFG.skinsJugador || [{ nombre: "", archivo: "" }];
    const i = Math.min(APP.dato("skinJ", 0), Math.max(0, lista.length - 1));
    const a = (lista[i] && lista[i].archivo) || "";
    if (a.indexOf(".png") >= 0) return { simple: true, img: cargar(RUTA_P + a) };
    const pre = a === "" ? (CFG.jugador || "el") : a;
    return { simple: false, idle: cargar(RUTA_P + pre + "_idle.png"), caminar: cargar(RUTA_P + pre + "_caminar.png"), alto: 64 };
  }
  const piel = pielJugador();

  // ---------- Fondo prehecho (una sola vez) ----------
  const cielo = PIXEL.TEMAS.dia.cielo;
  const fondo = (function () {
    const c = document.createElement("canvas"); c.width = VW; c.height = VH;
    const g = c.getContext("2d");
    const franja = Math.ceil(VH / cielo.length);
    cielo.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * franja, VW, franja + 1); });
    // sol
    g.fillStyle = "#FFF3CC";
    for (let y = -30; y < 30; y += 4) { const w = Math.floor(Math.sqrt(900 - y * y)); g.fillRect(660 - w, 70 + y, w * 2, 4); }
    // nubes
    [[90, 40, 0], [340, 96, 1], [560, 34, 2], [740, 120, 0]].forEach(([x, y, v]) => {
      const n = PIXEL.nube("dia", v); g.drawImage(n, x, y, n.width * 3, n.height * 3);
    });
    // colinas de fondo y césped
    function colinas(color, luz, base, amp, k) {
      for (let x = 0; x < VW; x += 4) {
        const h = Math.round((base + amp * Math.sin(2 * Math.PI * x / VW * k)) / 4) * 4;
        g.fillStyle = color; g.fillRect(x, VH - h, 4, h);
        g.fillStyle = luz; g.fillRect(x, VH - h, 4, 4);
      }
    }
    colinas("#b79be3", "#cdb6f0", 92, 30, 3);
    colinas("#58d05a", "#8fe0b4", 58, 16, 5);
    return c;
  })();

  // ---------- Estado ----------
  let fase = "menu";            // menu | jugando | pausa | fin
  let s = null, rafId = 0, ultimo = 0, acum = 0;
  const K = { izq: false, der: false };

  function nuevaPartida() {
    s = {
      t: 0, restan: DURACION, puntos: 0, vidas: VIDAS, invul: 0, estrella: 0,
      j: { x: VW / 2, vx: 0, dir: 1 },
      items: [], spawn: 30, flotantes: [], destellos: [], toast: { txt: "", t: 0 }, golpe: 0
    };
  }

  function crearItem() {
    const r = Math.random();
    const pasados = DURACION - s.restan;                  // dificultad por tiempo transcurrido
    const pesaMalo = 0.18 + pasados * 0.003;              // con el tiempo caen más oscuros
    let tipo;
    if (r < pesaMalo) tipo = "malo";
    else if (r < pesaMalo + 0.06) tipo = "rosa";
    else if (r < pesaMalo + 0.09) tipo = "estrella";
    else tipo = "bueno";
    const vel = 2.1 + pasados * 0.035;
    s.items.push({
      tipo, x: 30 + Math.random() * (VW - 60), y: -30,
      vy: tipo === "estrella" ? vel * 0.8 : vel,
      sway: Math.random() * 6.28, t: 0
    });
  }

  function flotante(txt, x, y, color) { s.flotantes.push({ txt, x, y, vida: 52, color: color || "#fff9fd" }); }
  function decir(txt) { s.toast = { txt, t: 110 }; }

  // ---------- Actualización (60 pasos por segundo) ----------
  function paso() {
    s.t++;
    if (s.toast.t > 0) s.toast.t--;
    if (s.golpe > 0) s.golpe--;
    if (s.invul > 0) s.invul--;
    if (s.estrella > 0) s.estrella--;

    // reloj
    if (s.t % 60 === 0) {
      s.restan--;
      if (s.restan <= 0) { terminar("tiempo"); return; }
    }

    // movimiento del jugador
    const acel = 0.85, fric = 0.84, vmax = 6.4;
    const dir = (K.der ? 1 : 0) - (K.izq ? 1 : 0);
    if (dir) { s.j.vx += dir * acel; s.j.dir = dir; }
    else s.j.vx *= fric;
    s.j.vx = Math.max(-vmax, Math.min(vmax, s.j.vx));
    s.j.x += s.j.vx;
    if (s.j.x < 24) { s.j.x = 24; s.j.vx = 0; }
    if (s.j.x > VW - 24) { s.j.x = VW - 24; s.j.vx = 0; }

    // caída de objetos
    if (--s.spawn <= 0) { crearItem(); s.spawn = Math.max(18, 52 - (DURACION - s.restan)); }
    const jx = s.j.x, jy = SUELO_Y - 64;
    for (let i = s.items.length - 1; i >= 0; i--) {
      const it = s.items[i];
      it.t++; it.y += it.vy; it.x += Math.sin(it.t / 18 + it.sway) * 0.7;
      if (it.y > VH + 40) { s.items.splice(i, 1); continue; }
      // ¿la atrapó?
      if (Math.abs(it.x - jx) < 30 && it.y > jy - 14 && it.y < SUELO_Y + 10) {
        s.items.splice(i, 1);
        if (it.tipo === "bueno") {
          const p = s.estrella > 0 ? P_BUENO * 2 : P_BUENO;
          s.puntos += p; SFX.bueno(); flotante("+" + p, it.x, it.y);
        } else if (it.tipo === "rosa") {
          const p = s.estrella > 0 ? P_ROSA * 2 : P_ROSA;
          s.puntos += p; SFX.rosa(); flotante("+" + p, it.x, it.y, "#f4b6d2");
        } else if (it.tipo === "estrella") {
          s.estrella = 480; SFX.estrella(); decir("¡Doble puntos!");
          flotante("★ ×2", it.x, it.y, "#ffd23f");
          for (let k = 0; k < 9; k++) {   // destello de estrellas al recogerla
            const a = (k / 9) * 6.28 + Math.random() * 0.6, v = 1.5 + Math.random() * 1.7;
            s.destellos.push({ x: it.x, y: it.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.9, t: 0, vida: 34 + Math.round(Math.random() * 16), esc: 6 + Math.random() * 10, giro: Math.random() * 6.28 });
          }
        } else if (s.invul <= 0) {
          s.vidas--; s.invul = 90; s.golpe = 14; SFX.malo(); flotante("-1 ♥", it.x, it.y, "#ff4d6d");
          if (s.vidas <= 0) { terminar("vidas"); return; }
        }
      }
    }

    for (let i = s.flotantes.length - 1; i >= 0; i--) {
      const f = s.flotantes[i];
      f.vida--; f.y -= 1.3;
      if (f.vida <= 0) s.flotantes.splice(i, 1);
    }
    for (let i = s.destellos.length - 1; i >= 0; i--) {
      const d = s.destellos[i];
      d.t++; d.x += d.vx; d.y += d.vy; d.vy += 0.07; d.vx *= 0.985;
      if (d.t >= d.vida) s.destellos.splice(i, 1);
    }
  }

  // ---------- Dibujo ----------
  function dibujarJugador() {
    const p = s.j, alto = 64, ancho = 30;
    if (s.invul > 0 && Math.floor(s.invul / 4) % 2 === 0) return;   // parpadea
    ctx.save();
    ctx.translate(Math.round(p.x), SUELO_Y);
    ctx.scale(p.dir < 0 ? -1 : 1, 1);
    if (s.estrella > 0) {                                          // halo suave al tener doble puntos
      const fin = s.estrella < 120 ? Math.max(0, s.estrella / 120) : 1;
      const alfa = (0.55 + 0.25 * Math.sin(s.t / 7)) * fin;
      const halo = ctx.createRadialGradient(0, -alto / 2, 8, 0, -alto / 2, alto * 0.85);
      halo.addColorStop(0, "rgba(200,162,232," + alfa.toFixed(3) + ")");
      halo.addColorStop(0.6, "rgba(200,162,232," + (alfa * 0.45).toFixed(3) + ")");
      halo.addColorStop(1, "rgba(200,162,232,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(-alto, -alto - 20, alto * 2, alto * 2);
    }
    const mov = Math.abs(p.vx) > 0.4;
    const sp = piel.simple ? null : (mov ? piel.caminar : piel.idle);
    if (sp && sp.ok) {
      const esc = alto / sp.img.height;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(sp.img, -(sp.img.width * esc) / 2, -alto, sp.img.width * esc, alto);
      ctx.imageSmoothingEnabled = false;
    } else if (piel.simple && piel.img.ok) {
      const esc = alto / piel.img.height;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(piel.img, -(piel.img.width * esc) / 2, -alto, piel.img.width * esc, alto);
      ctx.imageSmoothingEnabled = false;
    } else {
      ctx.fillStyle = "#C8A2E8"; ctx.fillRect(-ancho / 2, -alto, ancho, alto);
    }
    ctx.restore();
  }

  function dibujar() {
    ctx.imageSmoothingEnabled = false;
    if (s.golpe > 0 && s.golpe % 4 < 2) ctx.drawImage(fondo, -4, 0); else ctx.drawImage(fondo, 0, 0);

    const SPRITES = { bueno: FIJ.corazonLila, malo: FIJ.corazonNegro, rosa: FIJ.rosa, estrella: FIJ.estrellaLila };
    for (const it of s.items) {
      const sp = SPRITES[it.tipo];
      const tam = it.tipo === "rosa" ? 40 : 34;
      const giro = Math.sin(it.t / 10) * 0.18;
      ctx.save();
      ctx.translate(Math.round(it.x), Math.round(it.y));
      ctx.rotate(giro);
      ctx.drawImage(sp, -tam / 2, -tam / 2, tam, tam);
      ctx.restore();
    }

    dibujarJugador();

    for (const d of s.destellos) {                                 // estrellitas del destello
      const k = 1 - d.t / d.vida;
      if (k <= 0) continue;
      const l = d.esc * (0.7 + 0.6 * (1 - k));
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.translate(Math.round(d.x), Math.round(d.y));
      ctx.rotate(d.giro + d.t * 0.12);
      ctx.drawImage(FIJ.estrellaLila, -l / 2, -l / 2, l, l);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "center";
    ctx.font = "700 18px Poppins, sans-serif";
    for (const f of s.flotantes) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.vida / 30));
      ctx.fillStyle = "rgba(41,26,53,0.6)"; ctx.fillText(f.txt, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color; ctx.fillText(f.txt, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    if (s.toast.t > 0) {
      ctx.globalAlpha = Math.min(1, s.toast.t / 30);
      ctx.fillStyle = "rgba(41,26,53,0.75)";
      const w = ctx.measureText(s.toast.txt).width + 40;
      ctx.fillRect(VW / 2 - w / 2, 16, w, 34);
      ctx.fillStyle = "#f4b6d2"; ctx.fillText(s.toast.txt, VW / 2, 39);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = "left";
  }

  // ---------- HUD ----------
  function actualizarHUD() {
    $("#coraz-puntos").textContent = s.puntos;
    $("#coraz-tiempo").textContent = s.restan;
    APP.$$("#coraz-vidas img").forEach((im, i) => im.classList.toggle("apagado", i >= s.vidas));
  }

  // ---------- Pantallas ----------
  const capa = $("#coraz-capa");
  function mostrarCapa(contenido) {
    capa.textContent = "";
    capa.appendChild(el("div", { clase: "caja" }, contenido));
    capa.hidden = false;
    const b = capa.querySelector("button"); if (b) b.focus();
  }
  function ocultarCapa() { capa.hidden = true; capa.textContent = ""; }
  const boton = (txt, fn, sec) => el("button", { type: "button", clase: "boton" + (sec ? " sec" : ""), texto: txt, onclick: fn });

  function terminar(motivo) {
    fase = "fin"; parar(); SFX.fin();
    guardarMejor();
    if (s.puntos >= UMBRAL) APP.marca("corazones:ganado");
    const mejor = APP.dato("mejor:corazones", 0);
    mostrarCapa([
      el("h3", { texto: motivo === "vidas" ? "¡Se acabaron los corazones!" : "¡Se acabó el tiempo!" }),
      el("p", { texto: s.puntos + " puntos en " + DURACION + " segundos." }),
      el("p", { texto: "Mejor marca: " + mejor + (s.puntos >= mejor && s.puntos > 0 ? " · ¡nueva!" : "") }),
      el("p", { clase: "mensaje-final", texto: C.mensajeFinal || "" }),
      el("div", { clase: "fila-botones", style: "margin-bottom:0" }, [boton("Otra vez", comenzar), boton("Salir", salir, true)])
    ]);
  }

  function pausar() {
    if (fase !== "jugando") return;
    fase = "pausa"; parar(); soltar();
    mostrarCapa([
      el("h3", { texto: "Pausa" }),
      el("div", { clase: "fila-botones", style: "margin-bottom:0" }, [boton("Continuar", reanudar), boton("Salir", salir, true)])
    ]);
  }
  function reanudar() { if (fase !== "pausa") return; ocultarCapa(); fase = "jugando"; arrancar(); }

  function guardarMejor() { if (s.puntos > APP.dato("mejor:corazones", 0)) APP.ponerDato("mejor:corazones", s.puntos); }
  function pintarMejor() { $("#coraz-mejor").textContent = APP.dato("mejor:corazones", 0); }

  // ---------- Bucle (uno solo, solo mientras se juega) ----------
  function frame(t) {
    rafId = requestAnimationFrame(frame);
    let dt = t - ultimo; ultimo = t;
    if (dt > 100) dt = 100;
    acum += dt;
    let n = 0;
    while (acum >= PASO_MS && n < 5) { paso(); acum -= PASO_MS; n++; if (fase !== "jugando") break; }
    if (n === 5) acum = 0;
    dibujar(); actualizarHUD();
  }
  function arrancar() {
    if (rafId || fase !== "jugando") return;
    ultimo = performance.now(); acum = 0;
    rafId = requestAnimationFrame(frame);
  }
  function parar() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } }

  function comenzar() {
    nuevaPartida(); ocultarCapa();
    $("#corazones-menu").hidden = true; $("#corazones-juego").hidden = false;
    fase = "jugando"; arrancar(); actualizarHUD();
  }
  function salir() {
    parar(); fase = "menu"; soltar(); ocultarCapa();
    $("#corazones-juego").hidden = true; $("#corazones-menu").hidden = false;
    pintarMejor();
    window.scrollTo(0, 0);
  }
  function soltar() {
    K.izq = K.der = false;
    // FASE 2.18 (§5): nada de botones táctiles pulsados al pausar/salir.
    if (window.TACTIL && TACTIL.soltar) TACTIL.soltar();
    else APP.$$("#coraz-tactil button").forEach((b) => b.classList.remove("activo"));
  }

  // ---------- Teclado y táctil ----------
  const MAPA = { ArrowLeft: "izq", a: "izq", A: "izq", ArrowRight: "der", d: "der", D: "der" };
  window.addEventListener("keydown", (e) => {
    if (APP.actual() !== "corazones" || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.key === "p" || e.key === "P" || e.key === "Escape") && (fase === "jugando" || fase === "pausa")) {
      e.preventDefault(); fase === "jugando" ? pausar() : reanudar(); return;
    }
    const k = MAPA[e.key];
    if (k && fase === "jugando") { e.preventDefault(); K[k] = true; }
  });
  window.addEventListener("keyup", (e) => { const k = MAPA[e.key]; if (k) K[k] = false; });
  window.addEventListener("blur", soltar);

  // FASE 2.18 (§5): mismos controles táctiles reutilizables (js/tactil.js).
  function conectarTactil() {
    if (window.TACTIL && TACTIL.conectar) { TACTIL.conectar($("#coraz-tactil"), { k: K }); }
    else {
      APP.$$("#coraz-tactil button").forEach((b) => {
        const k = b.dataset.k;
        const on = (e) => { e.preventDefault(); K[k] = true; b.classList.add("activo"); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } };
        const off = () => { K[k] = false; b.classList.remove("activo"); };
        b.addEventListener("pointerdown", on);
        b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off); b.addEventListener("lostpointercapture", off);
        b.addEventListener("contextmenu", (e) => e.preventDefault());
      });
    }
    // Arrastrar el dedo sobre el lienzo también mueve al personaje
    let movil = false;
    const mover = (e) => {
      if (!movil || fase !== "jugando") return;
      const r = lienzo.getBoundingClientRect();
      const x = (e.clientX - r.left) * (VW / r.width);
      if (x < s.j.x - 6) { K.izq = true; K.der = false; }
      else if (x > s.j.x + 6) { K.der = true; K.izq = false; }
      else { K.izq = K.der = false; }
    };
    lienzo.addEventListener("pointerdown", (e) => { movil = true; mover(e); });
    lienzo.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", () => { movil = false; if (fase === "jugando") { K.izq = K.der = false; } });
  }

  APP.registrar("corazones", {
    iniciar() {
      conectarTactil(); pintarMejor();
      // corazones del HUD
      const vidas = $("#coraz-vidas");
      for (let i = 0; i < VIDAS; i++) vidas.appendChild(el("img", { src: FIJ.corazon.toDataURL(), alt: "", clase: "pix" }));
      $("#coraz-jugar").addEventListener("click", comenzar);
      $("#coraz-salir").addEventListener("click", salir);
    },
    mostrar() { if (fase === "menu") pintarMejor(); else if (fase === "jugando") pausar(); },
    ocultar() { if (fase === "jugando") pausar(); parar(); soltar(); }
  });

  window.CORAZONES = { fase: () => fase, estado: () => s };   // para pruebas
})();
