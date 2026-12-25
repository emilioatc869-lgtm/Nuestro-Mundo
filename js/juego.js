/* ============================================================
   NUESTRO MUNDO: pantalla, controles, niveles y escena final del juego.
   La física vive en motor.js; los niveles (dibujos en texto) en niveles.js.
   - UN solo bucle (requestAnimationFrame) que existe solo mientras se juega y la pestaña se ve.
   - Los fondos se dibujan UNA vez por escenario (fondos prehechos), no en cada fotograma.
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$, el = APP.el;
  const M = window.MOTOR, PIXEL = window.PIXEL, NIVELES = window.NIVELES;
  const VW = M.VW, VH = M.VH, T = M.T, FILAS = M.FILAS;
  const PASO_MS = 1000 / 60;

  const lienzo = $("#lienzo");
  const ctx = lienzo.getContext("2d");

  // ---------- Imágenes de los personajes y sus skins ----------
  // Las skins viven en personajes.js (módulo compartido con "Nuestro
  // Bosque"): mismo cargador, misma elección guardada y mismo dibujo.
  const PJ = window.PERSONAJES;
  const SKINS_J = PJ.lista("hombre"), SKINS_P = PJ.lista("princesa");
  let skinJ = PJ.indice("hombre"), skinP = PJ.indice("princesa");
  const ALTO_J = PJ.ALTO.hombre, ALTO_P = PJ.ALTO.princesa;    // alto en pantalla del sprite en reposo
  const BASE_J = PJ.BASE.hombre, BASE_P = PJ.BASE.princesa;    // altura de referencia del archivo
  const escalaSet = PJ.escalaSet;   // se calcula con la altura real del PNG cargado

  // ---------- Sprites pixel art y fondos prehechos ----------
  const FIJ = PIXEL.fijos();
  const tilesTema = {}, fondos = {}, castillos = {};

  // ============================================================
  //  FASE 2.19.1 (§1) — VENTANA LÓGICA ADAPTATIVA DEL LIENZO
  // ------------------------------------------------------------
  // El lienzo ocupa TODO el hueco que le deja la pantalla (sin
  // marco ni tope de ancho). La cámara trabaja sobre una ventana
  // medida en unidades del mundo: como mínimo la de siempre
  // (800×416) y, si el hueco es más ancho, se ensancha (se ve
  // MÁS mundo, nunca menos). El nivel queda anclado ABAJO, así
  // que el cielo crece hacia arriba. El backing mide exactamente
  // esa ventana: 1 px del canvas = 1 unidad del mundo y el
  // dibujo se escala al tamaño de su propia caja sin deformarse.
  // ============================================================
  const L_VW = VW, L_VH = VH;
  const med = { bw: L_VW, bh: L_VH, esc: 1, vy0: 0, pend: true };
  function disco(g, cx, cy, r, color) {
    g.fillStyle = color;
    for (let y = -r; y < r; y += 4) { const w = Math.floor(Math.sqrt(r * r - y * y)); g.fillRect(cx - w, cy + y, w * 2, 4); }
  }
  function lienzoNuevo(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.imageSmoothingEnabled = false; return [c, g]; }
  function colinas(color, luz, base, amp, k1, k2, fase, alto) {
    // Medidas del TAMAÑO del lienzo: el terreno se apoya en el suelo
    // del dibujo, sea cual sea la altura de la ventana.
    const H = Math.max(L_VH, Math.round(alto || L_VH)), W = Math.max(1600, med.bw);
    const [c, g] = lienzoNuevo(W, H);
    for (let x = 0; x < W; x += 4) {
      const h = Math.round((base + amp * (Math.sin(2 * Math.PI * x / W * k1 + fase) * 0.6 + Math.sin(2 * Math.PI * x / W * k2 + fase * 2) * 0.4)) / 4) * 4;
      g.fillStyle = color; g.fillRect(x, H - h, 4, h);
      g.fillStyle = luz; g.fillRect(x, H - h, 4, 4);
    }
    return c;
  }
  // Posiciones de las estrellas del cielo: la misma semilla las dibuja en el
  // fondo y en el titileo del dibujo, así que parpadean en su sitio (sin saltos).
  // Se generan sobre el TAMAÑO REAL del lienzo (med.bw × med.bh), que es el
  // mismo que lee verificar-mundo.js, así que las posiciones coinciden siempre.
  const cacheEstrellas = {};
  function estrellasCielo(tema) {
    if (cacheEstrellas[tema]) return cacheEstrellas[tema];
    const t = PIXEL.TEMAS[tema], lista = [];
    if (t.estrellas) {
      let sem = 7; const rnd = () => { sem = (sem * 9301 + 49297) % 233280; return sem / 233280; };
      const n = t.estrellas === true ? 70 : 18;
      for (let i = 0; i < n; i++) lista.push({
        x: Math.floor(rnd() * med.bw / 4) * 4, y: Math.floor(rnd() * med.bh * 0.55 / 4) * 4,
        rosa: i % 4 === 0, grande: i % 5 === 0
      });
    }
    return (cacheEstrellas[tema] = lista);
  }
  function crearFondo(tema) {
    const t = PIXEL.TEMAS[tema], W = med.bw, H = med.bh;
    const [sky, g] = lienzoNuevo(W, H);
    const franja = Math.ceil(H / t.cielo.length);
    t.cielo.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * franja, W, franja + 1); });
    estrellasCielo(tema).forEach((e) => {
      g.fillStyle = e.rosa ? "#F4B6D2" : "#E6D7F2";
      g.fillRect(e.x, e.y, e.grande ? 4 : 2, e.grande ? 4 : 2);
    });
    const [astro, ga] = lienzoNuevo(W, H);
    if (t.luna) { disco(ga, 650, 84, 34, "#F3EAFB"); disco(ga, 662, 76, 7, "#DCCBEF"); disco(ga, 640, 100, 5, "#DCCBEF"); }
    else if (tema === "dia") { disco(ga, 650, 84, 34, "#FFF3CC"); disco(ga, 650, 84, 26, "#FFE9A0"); }
    else { disco(ga, 560, 250, 64, "#FFC48A"); disco(ga, 560, 250, 50, "#FFD9A8"); }
    const nubes = lienzoNuevo(2400, 200);
    const pos = [[40, 30, 0], [330, 90, 1], [610, 20, 2], [900, 80, 0], [1200, 40, 1], [1500, 100, 2], [1780, 30, 0], [2080, 84, 1]];
    pos.forEach(([x, y, v]) => { const n = PIXEL.nube(tema, v); nubes[1].drawImage(n, x, y, n.width * 4, n.height * 4); });
    return { cielo: sky, astro, nubes: nubes[0],
             lejos: colinas(t.lejos, t.lejosLuz, 150, 54, 2, 5, 0.8, H),
             cerca: colinas(t.cerca, t.cercaLuz, 84, 34, 3, 7, 2.1, H) };
  }
  function recursosTema(tema) {
    if (!tilesTema[tema]) tilesTema[tema] = PIXEL.tilesDeTema(tema);
    // Cada recurso se crea solo si falta: si la ventana cambia de
    // tamaño se borran los fondos y vuelven a medir lo que toca.
    if (!fondos[tema]) fondos[tema] = crearFondo(tema);
    if (!castillos[tema]) castillos[tema] = PIXEL.castillo(tema);
    return { tiles: tilesTema[tema], fondo: fondos[tema], castillo: castillos[tema] };
  }

  // ---------- Medida del hueco y sus consecuencias ----------
  function refrescarFondo() {
    // Fondos y estrellas se generan AL TAMAÑO del lienzo: al cambiar
    // la ventana se rehacen con la misma receta y otra medida.
    Object.keys(fondos).forEach((k) => delete fondos[k]);
    Object.keys(cacheEstrellas).forEach((k) => delete cacheEstrellas[k]);
    if (rec && tema) rec.fondo = recursosTema(tema).fondo;
  }
  // Devuelve true si el tamaño del dibujo ha cambiado. Mide la caja
  // REAL del lienzo (la que le deja la maqueta) y de ella sale la
  // ventana lógica: esc = px de pantalla por unidad del mundo, sin
  // pasar de 1.6 (los sprites no se agrandan sin control) y sin
  // dejar nunca de mostrar el alto completo del nivel.
  function medir() {
    const cv = document.getElementById("lienzo");
    if (!cv) return false;
    const r = cv.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (w < 40 || h < 40) { med.pend = false; return false; }   // aún no maquetado
    const esc = Math.min(1.6, Math.min(w / L_VW, h / L_VH));
    const bw = Math.round(w / esc), bh = Math.round(h / esc);
    const cambia = bw !== med.bw || bh !== med.bh;
    med.pend = false;
    med.esc = esc; med.bw = bw; med.bh = bh; med.vy0 = Math.max(0, bh - L_VH);
    if (cv.width !== bw) cv.width = bw;
    if (cv.height !== bh) cv.height = bh;
    if (cambia) refrescarFondo();
    return cambia;
  }


  // ---------- Sonidos sencillos (WebAudio, sin archivos; se pueden apagar) ----------
  const AU = { ctx: null, on: APP.dato("sonido", true) };
  function contextoAudio() {
    if (AU.ctx) return AU.ctx;
    try { const C = window.AudioContext || window.webkitAudioContext; if (C) AU.ctx = new C(); } catch (e) { AU.ctx = null; }
    return AU.ctx;
  }
  function tono(f0, f1, dur, tipo, vol, retraso) {
    const volumenGlobal = window.EN_AJUSTES && typeof window.EN_AJUSTES.volumenEfectos === "function"
      ? window.EN_AJUSTES.volumenEfectos() : 1;
    if (!AU.on || volumenGlobal <= 0) return;
    const a = contextoAudio(); if (!a) return;
    if (a.state === "suspended") { try { a.resume(); } catch (e) { /* ok */ } }
    const t = a.currentTime + (retraso || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol * volumenGlobal, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const SFX = {
    salto: () => tono(320, 640, 0.14, "square", 0.04),
    disparo: () => tono(900, 300, 0.1, "square", 0.035),
    moneda: () => { tono(988, 988, 0.07, "square", 0.04); tono(1319, 1319, 0.14, "square", 0.04, 0.07); },
    monedaGrande: () => { [784, 988, 1319, 1568].forEach((f, i) => tono(f, f, 0.12, "square", 0.045, i * 0.09)); },   // fanfarria de moneda grande
    enemigo: () => tono(180, 520, 0.14, "square", 0.05),
    herir: () => tono(330, 70, 0.32, "sawtooth", 0.06),
    caida: () => tono(500, 60, 0.45, "triangle", 0.07),
    rosa: () => { tono(660, 660, 0.08, "triangle", 0.06); tono(880, 880, 0.08, "triangle", 0.06, 0.08); tono(1320, 1320, 0.2, "triangle", 0.06, 0.16); },
    corazon: () => { tono(520, 780, 0.12, "triangle", 0.06); tono(780, 1040, 0.16, "triangle", 0.06, 0.12); },
    estrella: () => { for (let i = 0; i < 5; i++) tono(600 + i * 140, 700 + i * 140, 0.08, "square", 0.035, i * 0.07); },
    apagar: () => tono(640, 170, 0.32, "triangle", 0.05),   // la estrella se acaba
    bandera: () => { tono(523, 523, 0.1, "triangle", 0.06); tono(784, 784, 0.18, "triangle", 0.06, 0.1); },
    perder: () => { tono(400, 200, 0.2, "sawtooth", 0.06); tono(300, 100, 0.35, "sawtooth", 0.06, 0.2); },
    derrota: () => { [392, 330, 262, 196].forEach((f, i) => tono(f, f * 0.95, 0.22, "triangle", 0.07, i * 0.2)); },
    ganar: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tono(f, f, i > 3 ? 0.3 : 0.14, "square", 0.045, i * 0.14)); }
  };
  function pintarBotonSonido() { const b = $("#juego-sonido"); if (b) { b.textContent = "Sonido: " + (AU.on ? "sí" : "no"); b.setAttribute("aria-pressed", String(AU.on)); } }

  // ---------- Estado de la partida ----------
  const K = { izq: false, der: false, salto: false, abajo: false, correr: false, disparo: false };
  let idx = 0, s = null, rec = null, tema = "dia", fase = "menu";   // fase: menu | listo | jugando | pausa | fin
  let rafId = 0, ultimo = 0, acum = 0, cam = 0, finT = 0;
  let skinsHechos = false;

  // ---------- FASE 2.18 (§3): PROBAR un nivel del editor de Mundo ----------
  // `prop` es el documento que se está probando cuando NO es uno de los
  // 3 oficiales de `window.NIVELES` (que siguen intactos y con exactamente
  // 3 entradas). Nada de progreso, mejores marcas ni monedas grandes se
  // apunta con un nivel propio: solo se juega.
  let prop = null;
  // La definición que se está jugando (la propia si la hay; si no, la oficial)
  function defJugada() { return prop || NIVELES[idx] || NIVELES[0]; }
  // Reiniciar el nivel QUE SE ESTÁ JUGANDO (el propio sigue siendo el propio)
  function reiniciar() { return prop ? iniciarNivel(idx, prop) : iniciarNivel(idx); }

  // ---------- Dibujo ----------
  function tira(c, factor, y) {
    const x = -Math.round((cam * factor) % c.width);   // enteros: el fondo no tiembla al desplazarse
    // Se repite hasta cubrir todo el ancho del dibujo (que ya no es
    // siempre 800: en pantalla ancha la ventana lógica se ensancha).
    for (let i = 0; x + i * c.width < med.bw; i++) ctx.drawImage(c, x + i * c.width, y);
  }

  function personaje(set, pose, x, y, w, h, escala, voltear, extraSalto) {
    // El dibujo vive en personajes.js (compartido con el Bosque);
    // aquí solo pasamos la animación de esta partida (s.tiempo).
    PJ.dibujar(ctx, set, pose, x, y, w, h, escala, voltear, extraSalto, s.tiempo);
  }

  function poseJugador(p) {
    if (p.disparo > 0) return "disparar";
    if (!p.suelo) return "saltar";
    if (p.agachado) return "agachar";
    const v = Math.abs(p.vx);
    if (v > 0.3) {
      if (v > 3.6) return "correr";                 // al correr se mantiene su pose (antes parpadeaba con "caminar")
      const ciclo = Math.floor(s.tiempo / 8) % 2;
      return ciclo ? "caminar" : "idle";
    }
    return "idle";
  }

  // ---------- Estrella: halo pulsante y estrellitas que orbitan al jugador ----------
  function auraEstrella(p) {
    const pulso = 0.5 + 0.5 * Math.sin(s.tiempo / 5);                 // respiración del halo
    const casiAcaba = p.estrella < 90 && Math.floor(p.estrella / 6) % 2 === 0;   // parpadea al acabarse
    const cx = Math.round(p.x + p.w / 2), cy = Math.round(p.y + p.h / 2);
    const r = 30 + pulso * 7;                                         // radio que respira
    ctx.save();
    // resplandor suave (antes eran dos rectángulos y parecía una puerta a sus espaldas)
    ctx.globalAlpha = (casiAcaba ? 0.3 + pulso * 0.2 : 0.45 + pulso * 0.3);
    const halo = ctx.createRadialGradient(cx, cy, 3, cx, cy, r);
    halo.addColorStop(0, "rgba(255, 245, 190, 0.95)");
    halo.addColorStop(0.5, "rgba(255, 217, 59, 0.5)");
    halo.addColorStop(1, "rgba(255, 217, 59, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    // aro fino alrededor del jugador, también al ritmo del pulso
    ctx.globalAlpha = casiAcaba ? 0.35 : 0.55 + pulso * 0.3;
    ctx.strokeStyle = "#FFF3B0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  function estrellitasOrbitan(p) {
    for (let i = 0; i < 2; i++) {
      const a = s.tiempo / 7 + i * Math.PI;
      ctx.drawImage(FIJ.estrella,
        Math.round(p.x + p.w / 2 + Math.cos(a) * 26 - 8),
        Math.round(p.y + p.h / 2 + Math.sin(a) * 20 - 8), 16, 16);
    }
  }

  /* ============================================================
     FASE 2.18 (§3) — VISTA PREVIA PARA EL EDITOR DE NIVELES
     ------------------------------------------------------------
     Dibuja un mapa de texto TAL COMO SE JUEGA (bloques, monedas,
     enemigos, banderas, castillo, princesa) sobre el contexto que
     le pasen, sin tocar la partida en curso ni el estado global.
     La usa el editor de niveles de "Nuestro Mundo" (mismo
     contrato que BOSQUE_JUEGO.pintarPreview para el Bosque).
     ============================================================ */
  function pintarPreview(g, mapa, op) {
    if (!g || !g.canvas) return;
    op = op || {};
    const W = g.canvas.width;
    const txt = Array.isArray(mapa) ? mapa.map(String) : String(mapa || "").split("\n");
    const tem = (op.tema && PIXEL.TEMAS && PIXEL.TEMAS[op.tema]) ? op.tema : "dia";
    let R = null;
    try { R = recursosTema(tem); } catch (e) { R = null; }
    if (!R) return;
    g.imageSmoothingEnabled = false;
    // Cielo repetido: los mapas de Mundo son mucho más anchos que la pantalla
    const cielo = R.fondo && R.fondo.cielo;
    if (cielo && cielo.width) {
      for (let x = 0; x < W; x += cielo.width) g.drawImage(cielo, x, 0);
    }
    let st = null;
    try { st = M.crear({ mapa: txt, tema: tem, nombre: "Vista previa" }); } catch (e) { st = null; }
    if (!st) return;
    const S = R.tiles;
    const icono = !!op.icono;                     // miniatura de la paleta: nada se sale
    const yDe = (v) => (icono ? Math.max(0, v) : v);

    // Decoración y castillo (detrás del mapa)
    for (const d of st.decor) {
      const sp = S.decor && S.decor[d.v];
      if (sp) g.drawImage(sp, d.x, yDe(d.y - sp.height * 2), sp.width * 2, sp.height * 2);
    }
    if (st.castillo && R.castillo) {
      g.drawImage(R.castillo, st.castillo.x, yDe(st.castillo.base - 192));
    }

    // Mapa: bloques (mismo dibujo que en partida)
    for (let f = 0; f < FILAS; f++) {
      const fila = st.mapa[f];
      if (!fila) continue;
      for (let c = 0; c < fila.length; c++) {
        const t = fila[c];
        if (t === M.VACIO) continue;
        let sp;
        if (t === M.SUELO) sp = (f > 0 && st.mapa[f - 1][c] === M.SUELO) ? S.tierra : S.pasto;
        else if (t === M.LADRILLO) sp = S.ladrillo;
        else if (t === M.PIEDRA) sp = S.piedra;
        else if (t === M.REGALO) sp = S.regalo;
        else if (t === M.USADO) sp = S.regaloUsado;
        else sp = S.pincho;
        if (sp) g.drawImage(sp, c * T, f * T, T, T);
      }
    }

    // Plataformas móviles
    for (const m of st.moviles) {
      let spr = null;
      try { spr = PIXEL.plataforma(m.w); } catch (e) { spr = null; }
      if (spr) g.drawImage(spr, Math.round(m.x), Math.round(m.y));
    }

    // Monedas, rosas y monedas grandes
    for (const m of st.monedas) if (!m.tomada) g.drawImage(FIJ.moneda, m.x - 16, m.y - 16, 32, 32);
    for (const r of st.rosas) if (!r.tomada) g.drawImage(FIJ.rosa, r.x - 16, r.y - 16, 32, 32);
    for (const gg of st.grandes) if (!gg.tomada) g.drawImage(FIJ.moneda, Math.round(gg.x) - 24, Math.round(gg.y - 24), 48, 48);

    // Banderas de punto de control (dibujo simple, sin animación)
    for (const b of st.banderas) {
      g.fillStyle = "#E6D7F2"; g.fillRect(b.x + 14, b.y - 56, 4, 56);
      g.fillStyle = "#291A35"; g.fillRect(b.x + 12, b.y - 58, 8, 4);
      g.fillStyle = "#6A3D91"; g.fillRect(b.x + 18, b.y - 32, 22, 16);
    }

    // Enemigos (pose inicial de cada uno)
    for (const e of st.enemigos) {
      if (e.estado === "muerto") continue;
      const fr = Math.floor(e.t / 12) % 2, SZ = 40;
      let sp, top;
      if (e.tipo === "gelatina") { sp = fr ? FIJ.gelatinaB : FIJ.gelatinaA; top = e.y + e.h - SZ; }
      else if (e.tipo === "erizo") { sp = fr ? FIJ.erizoB : FIJ.erizoA; top = e.y + e.h - SZ + 5; }
      else { sp = fr ? FIJ.murcielagoB : FIJ.murcielagoA; top = e.y - 5; }
      if (sp) g.drawImage(sp, Math.round(e.x + e.w / 2) - SZ / 2, Math.round(top) - SZ / 2, SZ, SZ);
    }

    // Princesa (la meta) y el punto de salida del jugador
    const pr = st.princesa;
    if (pr && PJ && PJ.dibujar) {
      try {
        PJ.dibujar(g, SKINS_P[skinP].set, "idle", pr.x, Math.max(0, pr.y), pr.w, pr.h,
                   escalaSet(SKINS_P[skinP].set, ALTO_P, BASE_P), true, 0, 0);
      } catch (e) { /* sin retrato cargado: se queda el mapa */ }
    }
    const ini = st.inicio;
    if (ini && PJ && PJ.dibujar) {
      try {
        const px = ini.c * T + (T - 22) / 2, py = (ini.f + 1) * T - 46;
        PJ.dibujar(g, SKINS_J[skinJ].set, "idle", px, py, 22, 46,
                   escalaSet(SKINS_J[skinJ].set, ALTO_J, BASE_J), false, 0, 0);
      } catch (e) { /* nada */ }
    }
  }

  function dibujar() {
    if (med.pend) medir();               // la ventana puede haber cambiado (resize, orientación, pantalla completa)
    const p = s.j, S = rec.tiles;
    ctx.imageSmoothingEnabled = false;
    // Cámara suave (la ventana lógica mide med.bw unidades de mundo)
    const VWv = med.bw;
    const objetivo = Math.max(0, Math.min(s.mundo - VWv, p.x + p.w / 2 - VWv / 2 + p.dir * 36));
    cam += (objetivo - cam) * 0.14;
    if (Math.abs(objetivo - cam) < 0.4) cam = objetivo;
    const camX = Math.round(cam);

    // Fondos con paralaje
    ctx.drawImage(rec.fondo.cielo, 0, 0);
    // Las estrellas del cielo titilan suavemente (mismas posiciones que el fondo)
    const ests = estrellasCielo(tema);
    if (ests.length) {
      for (let i = 0; i < ests.length; i++) {
        const tw = Math.sin(s.tiempo / 34 + i * 1.7);
        if (tw <= 0.2) continue;
        const e = ests[i];
        ctx.globalAlpha = Math.min(0.85, tw);
        ctx.fillStyle = e.rosa ? "#F4B6D2" : "#FFF9FD";
        ctx.fillRect(e.x, e.y, e.grande ? 4 : 2, e.grande ? 4 : 2);
      }
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(rec.fondo.astro, 0, 0);
    tira(rec.fondo.nubes, 0.12, 20);
    tira(rec.fondo.lejos, 0.22, 0);
    tira(rec.fondo.cerca, 0.45, 0);

    ctx.save();
    ctx.translate(-camX, med.vy0);       // el nivel queda anclado abajo: el cielo crece arriba
    const c0 = Math.max(0, Math.floor(camX / T)), c1 = Math.min(s.cols - 1, Math.floor((camX + VWv) / T));

    // Decoración y castillo (detrás)
    for (const d of s.decor) {
      if (d.x < camX - 64 || d.x > camX + VWv + 32) continue;
      const sp = S.decor[d.v];
      ctx.drawImage(sp, d.x, d.y - sp.height * 2, sp.width * 2, sp.height * 2);
    }
    if (s.castillo) ctx.drawImage(rec.castillo, s.castillo.x, s.castillo.base - 192);

    // Mapa
    for (let f = 0; f < FILAS; f++) {
      for (let c = c0; c <= c1; c++) {
        const t = s.mapa[f][c];
        if (t === M.VACIO) continue;
        let sp;
        if (t === M.SUELO) sp = (f > 0 && s.mapa[f - 1][c] === M.SUELO) ? S.tierra : S.pasto;
        else if (t === M.LADRILLO) sp = S.ladrillo;
        else if (t === M.PIEDRA) sp = S.piedra;
        else if (t === M.REGALO) sp = S.regalo;
        else if (t === M.USADO) sp = S.regaloUsado;
        else sp = S.pincho;
        let dy = 0;
        const rb = s.rebotes[c + "," + f];
        if (rb) dy = -Math.round(Math.sin((8 - rb) / 8 * Math.PI) * 8);
        ctx.drawImage(sp, c * T, f * T + dy, T, T);
      }
    }

    // Plataformas móviles
    for (const m of s.moviles) { if (m.x + m.w < camX || m.x > camX + VWv) continue; ctx.drawImage(m.sprite || (m.sprite = PIXEL.plataforma(m.w)), Math.round(m.x), Math.round(m.y)); }

    // Monedas y rosas
    for (const m of s.monedas) if (!m.tomada && m.x > camX - 20 && m.x < camX + VWv + 20) ctx.drawImage(FIJ.moneda, m.x - 16, m.y - 16, 32, 32);
    for (const r of s.rosas) if (!r.tomada && r.x > camX - 20 && r.x < camX + VWv + 20) ctx.drawImage(FIJ.rosa, r.x - 16, r.y - 16, 32, 32);
    // Monedas grandes: doble de grandes, flotan y con halo que respira (se ven desde lejos)
    for (const g of s.grandes) {
      if (g.tomada || g.x < camX - 48 || g.x > camX + VWv + 48) continue;
      const flot = Math.sin(s.tiempo / 12 + g.x / 60) * 4;
      const pulso = 0.5 + 0.5 * Math.sin(s.tiempo / 8);
      ctx.save();
      ctx.globalAlpha = 0.22 + pulso * 0.2;
      ctx.fillStyle = "#FFD93B";
      ctx.beginPath();
      ctx.arc(Math.round(g.x), Math.round(g.y + flot), 30 + pulso * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.drawImage(FIJ.moneda, Math.round(g.x) - 32, Math.round(g.y - 32 + flot), 64, 64);
      ctx.restore();
    }
    for (const it of s.items) if (!it.tomado) ctx.drawImage(FIJ[it.tipo], it.x - 16, it.y - 16 + (12 - it.nace) * 1.5, 32, 32);

    // Banderas de punto de control (el tejido ondea suavemente)
    for (const b of s.banderas) {
      ctx.fillStyle = "#E6D7F2"; ctx.fillRect(b.x + 14, b.y - 56, 4, 56);
      ctx.fillStyle = "#291A35"; ctx.fillRect(b.x + 12, b.y - 58, 8, 4);
      ctx.fillStyle = b.activa ? "#F4B6D2" : "#6A3D91";
      const fy = b.activa ? b.y - 54 : b.y - 30;
      const o = Math.sin(s.tiempo / 9 + b.x / 40) * (b.activa ? 3 : 1.5);
      ctx.beginPath();
      ctx.moveTo(b.x + 18, fy);
      ctx.lineTo(b.x + 40, fy + o * 0.4);
      ctx.lineTo(b.x + 40, fy + 8 + o);
      ctx.lineTo(b.x + 32, fy + 8);
      ctx.lineTo(b.x + 32, fy + 16 + o * 0.6);
      ctx.lineTo(b.x + 24, fy + 16);
      ctx.lineTo(b.x + 24, fy + 20 + o * 0.3);
      ctx.lineTo(b.x + 18, fy + 20);
      ctx.closePath();
      ctx.fill();
    }

    // Enemigos
    for (const e of s.enemigos) {
      if (e.estado === "muerto" || e.x < camX - 40 || e.x > camX + VWv + 40) continue;
      const fr = Math.floor(e.t / 12) % 2, SZ = 40;
      let sp, top;
      if (e.tipo === "gelatina") { sp = e.estado === "aplastado" ? FIJ.gelatinaPlana : (fr ? FIJ.gelatinaB : FIJ.gelatinaA); top = e.y + e.h - SZ; }
      else if (e.tipo === "erizo") { sp = fr ? FIJ.erizoB : FIJ.erizoA; top = e.y + e.h - SZ + 5; }
      else { sp = fr ? FIJ.murcielagoB : FIJ.murcielagoA; top = e.y - 5; }
      ctx.save();
      ctx.translate(Math.round(e.x + e.w / 2), Math.round(top + SZ / 2));
      if (e.estado === "caida") ctx.rotate(e.rot);
      if (e.tipo === "erizo" && e.dir < 0) ctx.scale(-1, 1);
      ctx.drawImage(sp, -SZ / 2, -SZ / 2, SZ, SZ);
      ctx.restore();
    }

    // Princesa
    const pr = s.princesa;
    if (pr) {
      const baile = s.ganado ? -Math.abs(Math.sin(s.tiempo / 6)) * 8 : 0;
      personaje(SKINS_P[skinP].set, "idle", pr.x, pr.y, pr.w, pr.h, escalaSet(SKINS_P[skinP].set, ALTO_P, BASE_P), true, baile);
    }

    // Disparos (círculos lilas, sin degradados)
    for (const b of s.balas) {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      ctx.fillStyle = "rgba(200,162,232,0.45)"; ctx.fillRect(cx - Math.sign(b.vx) * 14 - 5, cy - 3, 10, 6);
      ctx.fillStyle = "#C8A2E8"; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 6.2832); ctx.fill();
      ctx.fillStyle = "#FFF9FD"; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, 6.2832); ctx.fill();
    }

    // Jugador (parpadea al recibir daño; con la estrella: halo + estrellitas)
    if (!(p.invul > 0 && p.estrella === 0 && Math.floor(p.invul / 4) % 2 === 0)) {
      if (p.estrella > 0) auraEstrella(p);
      const baileJ = s.ganado ? -Math.abs(Math.sin(s.tiempo / 6 + 1)) * 8 : 0;
      personaje(SKINS_J[skinJ].set, s.ganado ? "idle" : poseJugador(p), p.x, p.y, p.w, p.h, escalaSet(SKINS_J[skinJ].set, ALTO_J, BASE_J), s.ganado ? false : p.dir < 0, baileJ);
      if (p.estrella > 0) estrellitasOrbitan(p);
    }

    // Monedas que suben al golpear o vencer
    for (const e of s.efectos) { ctx.globalAlpha = Math.max(0, e.vida / 26); ctx.drawImage(FIJ.moneda, e.x - 10, e.y - 10, 20, 20); }
    ctx.globalAlpha = 1;

    // Chispas al recoger monedas, rosas o activar un punto de control
    for (const c of s.chispas) {
      if (c.x < camX - 20 || c.x > camX + VWv + 20) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, c.vida / 20));
      ctx.fillStyle = c.color;
      const tam = c.vida > 16 ? 4 : 2;
      ctx.fillRect(Math.round(c.x) - tam / 2, Math.round(c.y) - tam / 2, tam, tam);
    }
    ctx.globalAlpha = 1;

    // Corazones de la escena final (estáticos, suben un poco con el tiempo de la escena)
    if (s.ganado && pr) {
      const k = Math.min(1, finT / 40);
      const cx = pr.x - 10;
      [[-14, 0], [10, -14], [34, 2]].forEach(([dx, dy]) => { ctx.globalAlpha = k; ctx.drawImage(FIJ.corazonRosa, cx + dx, pr.y - 64 + dy - k * 20, 24, 24); });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // ---------- HUD (HTML, solo se toca cuando cambia algo) ----------
  const hudCache = {};
  function construirHUD() {
    const h = $("#hud"); h.textContent = "";
    const corazones = el("div", { clase: "grupo", id: "h-vida", "aria-label": "Vida" });
    for (let i = 0; i < 5; i++) { const im = el("img", { src: FIJ.corazon.toDataURL(), alt: "", clase: "pix" }); corazones.appendChild(im); }
    h.appendChild(corazones);
    h.appendChild(el("div", { clase: "grupo" }, [el("span", { id: "h-intentos", texto: "" })]));
    h.appendChild(el("div", { clase: "grupo" }, [el("img", { src: FIJ.moneda.toDataURL(), alt: "Monedas", clase: "pix" }), el("span", { id: "h-monedas", texto: "0" })]));
    h.appendChild(el("div", { clase: "grupo" }, [el("img", { src: FIJ.rosa.toDataURL(), alt: "Rosas", clase: "pix" }), el("span", { id: "h-rosas", texto: "0" })]));
    h.appendChild(el("div", { clase: "grupo" }, [el("span", { id: "h-puntos", texto: "0" }), el("span", { texto: "pts" })]));
    // Barra de estrella (poder): solo se ve mientras dura (la muestra actualizarHUD)
    h.appendChild(el("div", { clase: "grupo grupo-estrella", id: "h-estrella", hidden: true, "aria-label": "Tiempo de estrella" }, [
      el("img", { src: FIJ.estrella.toDataURL(), alt: "Estrella", clase: "pix" }),
      el("div", { clase: "barra barra-estrella" }, [el("i", { id: "h-estrella-b" })])
    ]));
    h.appendChild(el("div", { clase: "grupo", "aria-label": "Avance hacia el castillo" }, [el("div", { clase: "barra" }, [el("i", { id: "h-barra" })])]));
    Object.keys(hudCache).forEach((k) => delete hudCache[k]);
  }
  function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; const e = document.getElementById(id); if (e) e.textContent = v; } }
  function actualizarHUD() {
    const p = s.j;
    if (hudCache.vida !== p.vida) { hudCache.vida = p.vida; $$h().forEach((im, i) => im.classList.toggle("apagado", i >= p.vida)); }
    setTxt("h-intentos", "Intentos " + s.intentos);
    setTxt("h-monedas", String(s.nMonedas));
    setTxt("h-rosas", s.nRosas + "/" + s.totalRosas);
    setTxt("h-puntos", String(s.puntos));
    // Barra de estrella: porcentaje del tiempo que queda del poder
    const gEst = document.getElementById("h-estrella");
    if (gEst) {
      const ver = p.estrella > 0;
      if (hudCache.estVer !== ver) { hudCache.estVer = ver; gEst.hidden = !ver; if (!ver) hudCache.estPc = -1; }
      if (ver) {
        const pcE = Math.max(0, Math.min(100, Math.round(p.estrella / 480 * 100)));
        if (hudCache.estPc !== pcE) { hudCache.estPc = pcE; document.getElementById("h-estrella-b").style.width = pcE + "%"; }
      }
    }
    const pc = s.princesa ? Math.max(0, Math.min(100, Math.round(p.x / s.princesa.x * 100))) : 0;
    if (hudCache.barra !== pc) { hudCache.barra = pc; document.getElementById("h-barra").style.width = pc + "%"; }
    // Mensajes breves
    const toast = $("#toast-juego");
    const txt = s.msg.t > 0 ? s.msg.txt : "";
    if (hudCache.toast !== txt) { hudCache.toast = txt; toast.hidden = !txt; toast.textContent = txt; }
  }
  const $$h = () => APP.$$("#h-vida img");

  // ---------- Bucle de juego (uno solo) ----------
  function procesarEventos() {
    const ev = s.eventos; if (!ev.length) return;
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      if (SFX[e]) SFX[e]();
      if (e === "herir" || e === "caida" || e === "perder") destello();
      if (e === "estrella") destello("brillo");   // destello dorado al recoger la estrella
      if (e === "monedaGrande") { destello("brillo"); guardarGrande(); }   // oro al instante y se apunta la marca
      if (e === "rosa" && s.totalRosas > 0 && s.nRosas === s.totalRosas) APP.marca("rosas:any");
      else if (e === "ganar") { if (!prop) APP.marca("nivel:" + NIVELES[idx].id); finT = 0; guardarMejor(); }
    }
    ev.length = 0;
  }
  function guardarMejor() {
    if (prop) return;                        // FASE 2.18 (§3): un nivel de prueba no puntúa
    const k = "mejor:" + NIVELES[idx].id;
    if (s.puntos > APP.dato(k, 0)) APP.ponerDato(k, s.puntos);
  }
  // La moneda grande queda apuntada la primera vez: con las vidas, el tiempo y el nivel
  function guardarGrande() {
    if (prop) return;                        // FASE 2.18 (§3): un nivel de prueba no puntúa
    const k = "grande:" + NIVELES[idx].id;
    if (!APP.dato(k, null)) APP.ponerDato(k, { vidas: s.intentos, tiempo: s.tiempo, fecha: Date.now() });
  }

  let destelloT = 0;
  function destello(clase) {
    // "golpe" = borde rosa al recibir daño; "brillo" = destello dorado con la estrella
    const w = $(".lienzo-wrap"), c = clase || "golpe";
    w.classList.remove("golpe", "brillo");
    void w.offsetWidth;                      // fuerza el reinicio de la animación CSS
    w.classList.add(c);
    clearTimeout(destelloT); destelloT = setTimeout(() => w.classList.remove(c), c === "brillo" ? 400 : 220);
  }
  // Pequeñas chispas de polvo al aterrizar (pura coreografía)
  function polvoAterrizaje(p) {
    for (let i = 0; i < 5; i++) {
      s.chispas.push({ x: p.x + p.w / 2 + (Math.random() * 22 - 11), y: p.y + p.h - 3,
                       vx: (Math.random() - 0.5) * 2.6, vy: -Math.random() * 0.9,
                       vida: 14 + Math.random() * 8, color: "#E6D7F2" });
    }
  }
  function paso() {
    const p = s.j, estabaEnSuelo = p.suelo, balas0 = s.balas.length;
    MOTOR_paso();
    if (estabaEnSuelo && !p.suelo && p.vy < -9 && !s.eventos.length) SFX.salto();
    if (s.balas.length > balas0) SFX.disparo();
    if (!estabaEnSuelo && p.suelo && !s.derrota) polvoAterrizaje(p);   // polvo al aterrizar
    procesarEventos();
  }
  function MOTOR_paso() { M.paso(s, K); }

  function frame(t) {
    rafId = requestAnimationFrame(frame);
    let dt = t - ultimo; ultimo = t;
    if (dt > 100) dt = 100;                       // tras una pausa larga no "recupera" el tiempo perdido
    acum += dt;
    let n = 0;
    while (acum >= PASO_MS && n < 5) {
      paso(); acum -= PASO_MS; n++;
      if (s.ganado) finT++;
      if (fase !== "jugando") break;
    }
    if (n === 5) acum = 0;
    dibujar();
    actualizarHUD();
    if (s.derrota && fase === "jugando") { fase = "fin"; parar(); mostrarDerrota(); }
    else if (s.ganado && finT > 110 && fase === "jugando") { fase = "fin"; parar(); mostrarVictoria(); }
  }
  function arrancar() {
    if (rafId || fase !== "jugando") return;
    ultimo = performance.now(); acum = 0;
    rafId = requestAnimationFrame(frame);
  }
  function parar() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } }

  function soltarTeclas() {
    for (const k in K) K[k] = false;
    // FASE 2.18 (§5): también se limpian los botones táctiles (dedos e
    // interruptores) para que ninguno se quede «pulsado» tras la pausa.
    if (window.TACTIL && TACTIL.soltar) TACTIL.soltar();
    else APP.$$("#tactil button").forEach((b) => b.classList.remove("activo"));
  }

  // ---------- Pantallas encima del juego ----------
  const capa = $("#capa");
  function mostrarCapa(contenido) { capa.textContent = ""; const caja = el("div", { clase: "caja" }, contenido); capa.appendChild(caja); capa.hidden = false; const b = caja.querySelector("button"); if (b) b.focus(); }
  function ocultarCapa() { capa.hidden = true; capa.textContent = ""; }
  const boton = (txt, fn, sec) => el("button", { type: "button", clase: "boton" + (sec ? " sec" : ""), texto: txt, onclick: fn });
  const retratos = () => el("div", { clase: "retratos" }, [
    el("img", { src: SKINS_J[skinJ].retrato, alt: "Él", clase: SKINS_J[skinJ].set.simple ? "pix" : "" }),
    el("img", { clase: "corazon pix", src: FIJ.corazonRosa.toDataURL(), alt: "" }),
    el("img", { src: SKINS_P[skinP].retrato, alt: "Ella", clase: SKINS_P[skinP].set.simple ? "pix" : "" })
  ]);

  function pantallaListo() {
    const d = defJugada();
    mostrarCapa([
      el("h3", { texto: prop ? ("Probar: " + (d.nombre || "Nivel propio")) : ("Nivel " + d.id + ": " + d.nombre) }),
      el("p", { texto: "Llega al castillo y encuentra a la princesa. Cuidado con los huecos, los pinchos y los enemigos." }),
      el("p", { texto: "Tienes 3 intentos y 3 corazones por intento." }),
      el("div", { clase: "fila-botones" }, [boton("¡Jugar!", comenzar), boton("Elegir nivel", salir, true)])
    ]);
  }
  function comenzar() { ocultarCapa(); fase = "jugando"; arrancar(); }

  // ============================================================
  //  FASE 2.19 (§2) — PANTALLA COMPLETA DEL JUEGO
  //  · Dentro de pantalla completa (o de la vista ampliada de
  //    respaldo) la barra inferior se oculta y de ella solo
  //    sobrevive «Pausa», discreto y superpuesto. Todo lo que esa
  //    barra dejaba (sonido, elegir nivel, modo celular…) vive
  //    ahora DENTRO de la pausa: configuración, sonido, controles,
  //    reanudar y salir.
  //  · <Esc> en pantalla completa es del navegador (sale de
  //    pantalla completa) y NO pausa: igual que en la vista
  //    ampliada. La pausa sigue con «P» o con el botón discreto.
  // ============================================================
  function hayPantallaJuego() {
    const j = document.getElementById("juego");
    const fs = document.fullscreenElement || document.webkitFullscreenElement;
    return !!((fs && fs === j) || (window.PANTALLA && PANTALLA.ampliado()));
  }
  function salirPantallaJuego() { if (hayPantallaJuego() && window.PANTALLA) PANTALLA.salir(); }
  let refrescarJBtn = function () {};   // se conecta en iniciar() (FASE 2.19 §2)

  function abrirAjustes() {
    const d = document.getElementById("en-ajustes-dialog");
    if (!d || d.open) return;
    if (typeof d.showModal === "function") { try { d.showModal(); return; } catch (e) { /* seguir */ } }
    d.setAttribute("open", "");
  }

  function listaControles() {
    const k = (t) => el("kbd", { texto: t });
    const li = (partes) => el("li", {}, partes);
    return el("ul", { clase: "controles-ayuda" }, [
      li([k("←"), " ", k("→"), " mover"]),
      li([k("↑"), " o ", k("Espacio"), " saltar"]),
      li([k("↓"), " agacharse"]),
      li([k("Shift"), " correr"]),
      li([k("X"), " disparar"]),
      li([k("P"), " o ", k("Escape"), " pausa"])
    ]);
  }

  function pausar() {
    if (fase !== "jugando") return;
    fase = "pausa"; parar(); soltarTeclas();
    const cajaCtr = el("div", { clase: "controles-caja", hidden: true }, [listaControles()]);
    const bCtr = boton("Controles", () => {
      cajaCtr.hidden = !cajaCtr.hidden;
      bCtr.setAttribute("aria-expanded", String(!cajaCtr.hidden));
    }, true);
    bCtr.setAttribute("aria-expanded", "false");
    const bSon = boton("Sonido: " + (AU.on ? "sí" : "no"), () => {
      AU.on = !AU.on; APP.ponerDato("sonido", AU.on); pintarBotonSonido();
      bSon.textContent = "Sonido: " + (AU.on ? "sí" : "no");
      bSon.setAttribute("aria-pressed", String(AU.on));
      if (AU.on) SFX.moneda();
    }, true);
    bSon.setAttribute("aria-pressed", String(AU.on));
    mostrarCapa([
      el("h3", { texto: "Pausa" }),
      el("div", { clase: "fila-botones" }, [
        boton("Continuar", reanudar),
        bSon,
        bCtr,
        boton("Configuración", abrirAjustes, true),
        boton("Reiniciar nivel", reiniciar, true),
        boton("Elegir nivel", salir, true),
        hayPantallaJuego() ? boton("Salir de pantalla completa", () => { salirPantallaJuego(); reanudar(); }, true) : null
      ]),
      cajaCtr
    ]);
    refrescarJBtn();
  }
  function reanudar() { if (fase !== "pausa") return; ocultarCapa(); fase = "jugando"; arrancar(); refrescarJBtn(); }

  function mostrarDerrota() {
    soltarTeclas();
    mostrarCapa([
      el("h3", { texto: "Se acabaron los intentos" }),
      el("p", { texto: "No pasa nada, todos los reinos se cruzan a la segunda… o a la tercera." }),
      el("div", { clase: "fila-botones" }, [boton("Intentar de nuevo", reiniciar), boton("Elegir nivel", salir, true)])
    ]);
  }

  function mostrarVictoria() {
    soltarTeclas();
    const d = defJugada(), propio = !!prop;
    // FASE 2.18 (§3): un nivel probado desde el editor NO avanza la ruta
    // (ni "siguiente nivel" ni el mensaje final de los 3 oficiales).
    const ultimoNivel = !propio && idx === NIVELES.length - 1;
    const msgFinal = el("p", { clase: "mensaje-final",
      texto: ultimoNivel ? CFG.mensajeFinal : "¡Un reino menos! El siguiente es más difícil.",
      ruta: ultimoNivel ? "mensajeFinal" : null });
    if (ultimoNivel && CFG.mostrarPendientes) msgFinal.appendChild(APP.pend());
    const nuevo = !propio && s.puntos > 0 && s.puntos >= APP.dato("mejor:" + d.id, 0);
    mostrarCapa([
      el("h3", { texto: ultimoNivel ? "¡Llegaste hasta ella!"
        : (propio ? "¡Nivel superado!" : "¡Nivel " + d.id + " superado!") }),
      retratos(),
      msgFinal,
      el("p", { texto: s.puntos + " puntos · " + s.nMonedas + " monedas · rosas " + s.nRosas + "/" + s.totalRosas + (s.totalGrandes ? " · monedas grandes " + s.nGrandes + "/" + s.totalGrandes : "") + (nuevo ? " · ¡mejor marca!" : "") }),
      el("div", { clase: "fila-botones" }, [
        (propio || ultimoNivel) ? null : boton("Siguiente nivel", () => iniciarNivel(idx + 1)),
        boton("Jugar otra vez", reiniciar, !ultimoNivel),
        boton("Elegir nivel", salir, true)
      ])
    ]);
  }

  // ---------- Menú de niveles y skins ----------
  // FASE 2.18 (§4): mundo oficial al que pertenece el nivel (solo
  // LEE CONFIG.mundos; los niveles y los biomas no se tocan).
  const mundoDe = (id) => ((window.CONFIG && CONFIG.mundos) || []).find((m) =>
    (m.niveles || []).some((r) => r.juego === "mundo" && r.id === id)) || null;
  const nivelAbierto = (i) => i === 0 || APP.tiene("nivel:" + NIVELES[i - 1].id);
  function pintarNiveles() {
    const cont = $("#niveles"); cont.textContent = "";
    NIVELES.forEach((d, i) => {
      const t = PIXEL.TEMAS[d.tema], abierto = nivelAbierto(i);
      const grad = "linear-gradient(" + t.cielo.map((c, k) => c + " " + (k * 100 / t.cielo.length) + "% " + ((k + 1) * 100 / t.cielo.length) + "%").join(",") + ")";
      const mejor = APP.dato("mejor:" + d.id, 0);
      const b = el("button", { type: "button", clase: "nivel-card", disabled: abierto ? null : "disabled", onclick: () => iniciarNivel(i) }, [
        el("div", { clase: "tira", style: "background:" + grad }),
        el("div", { clase: "cuerpo" }, [
          el("h3", { texto: "Nivel " + d.id + ": " + d.nombre }),
          // FASE 2.18 (§4): etiqueta del mundo (solo si el nivel está
          // clasificado en CONFIG.mundos; si no, la tarjeta queda igual).
          ...(mundoDe(d.id) ? [el("span", { clase: "mundo-badge", texto: mundoDe(d.id).nombre })] : []),
          el("p", { clase: "estrellas-dif", texto: "★".repeat(d.dificultad) + "☆".repeat(3 - d.dificultad), "aria-label": "Dificultad " + d.dificultad + " de 3" }),
          el("p", { texto: abierto ? (APP.tiene("nivel:" + d.id) ? "Superado" + (mejor ? " · mejor: " + mejor : "") : "Por jugar") : "Pasa el nivel " + NIVELES[i - 1].id + " para abrirlo" })
        ])
      ]);
      cont.appendChild(b);
    });
  }
  // Panel de monedas grandes del menú: cada una queda apuntada con vidas, tiempo y nivel
  const formateaTiempo = (frames) => { const seg = Math.round(frames * PASO_MS / 1000); return Math.floor(seg / 60) + ":" + String(seg % 60).padStart(2, "0"); };
  function pintarGrandes() {
    const ul = $("#grandes-lista"); if (!ul) return;
    ul.textContent = "";
    NIVELES.forEach((d) => {
      const r = APP.dato("grande:" + d.id, null);
      ul.appendChild(el("li", { clase: r ? "hecha" : "", texto: (r ? "✓ " : "○ ") + "Nivel " + d.id + (r
        ? " · " + r.vidas + " intentos · " + formateaTiempo(r.tiempo) + " · " + new Date(r.fecha).toLocaleDateString("es")
        : ": por conseguir") }));
    });
  }
  function pintarSkins() {
    [["skins-j", SKINS_J, () => skinJ, (i) => { skinJ = i; APP.ponerDato("skinJ", i); }], ["skins-p", SKINS_P, () => skinP, (i) => { skinP = i; APP.ponerDato("skinP", i); }]].forEach(([id, lista, get, set]) => {
      const cont = $("#" + id); cont.textContent = "";
      lista.forEach((sk, i) => {
        const b = el("button", { type: "button", clase: "skin-op", "aria-label": "Aspecto " + sk.nombre, "aria-pressed": i === get() ? "true" : "false", onclick: () => { set(i); pintarSkins(); } },
          [el("img", { src: sk.mini, alt: sk.nombre, clase: sk.set.simple ? "pix" : "" })]);
        cont.appendChild(b);
      });
    });
  }

  // FASE 2.18 (§3): segundo parámetro opcional con un documento PROPIO
  // (lo que se está editando en el editor de niveles de Mundo). Sin él,
  // todo funciona exactamente igual que siempre con los 3 oficiales.
  function iniciarNivel(i, defPropio) {
    idx = i;
    prop = defPropio || null;
    const def = defPropio || NIVELES[i] || NIVELES[0];
    tema = def.tema; rec = recursosTema(tema);
    s = M.crear(def);
    // FASE 2.19.1 (§1): el juego pasa a ocupar toda la ventana; la
    // maqueta cambia, así que se vuelve a medir el hueco antes de
    // dibujar (el nivel se ancla abajo y la cámara usa esa medida).
    document.body.classList.add("en-juego");
    finT = 0; fase = "listo"; parar(); soltarTeclas(); ocultarCapa();
    if (MUS()) MUS().pausar();
    $("#mundo-menu").hidden = true; $("#juego").hidden = false;
    med.pend = true; medir();            // ya con la caja real de #juego visible
    cam = Math.max(0, Math.min(s.mundo - med.bw, s.j.x - med.bw / 2));
    construirHUD(); actualizarHUD();
    dibujar();
    pantallaListo();
  }
  function salir() {
    salirPantallaJuego();                 // FASE 2.19: nada de pantalla completa «colgada»
    parar(); fase = "menu"; soltarTeclas(); ocultarCapa();
    prop = null;
    document.body.classList.remove("en-juego");   // FASE 2.19.1: vuelve la página normal
    if (MUS()) MUS().reanudar();
    $("#juego").hidden = true; $("#mundo-menu").hidden = false;
    pintarNiveles(); pintarSkins(); pintarGrandes();
    window.scrollTo(0, 0);
  }

  // ---------- Teclado y botones táctiles ----------
  const MAPA = { ArrowLeft: "izq", a: "izq", A: "izq", ArrowRight: "der", d: "der", D: "der", ArrowUp: "salto", w: "salto", W: "salto", " ": "salto", ArrowDown: "abajo", s: "abajo", S: "abajo", Shift: "correr", x: "disparo", X: "disparo", z: "disparo", Z: "disparo", k: "disparo", K: "disparo" };
  function activo() { return APP.actual() === "mundo" && fase === "jugando"; }
  window.addEventListener("keydown", (e) => {
    if (!(APP.actual() === "mundo") || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.key === "p" || e.key === "P" || e.key === "Escape") && (fase === "jugando" || fase === "pausa")) {
      // FASE 2.19 (§2): en pantalla completa <Esc> es del navegador
      // (sale de pantalla completa) y NO pausa, igual que en la vista
      // ampliada. Para pausar está «P» o el botón discreto de pausa.
      if (e.key === "Escape" && hayPantallaJuego()) return;
      e.preventDefault(); if (fase === "jugando") pausar(); else reanudar(); return;
    }
    const k = MAPA[e.key];
    if (k && fase === "jugando") { e.preventDefault(); K[k] = true; }
  });
  window.addEventListener("keyup", (e) => { const k = MAPA[e.key]; if (k) K[k] = false; });
  window.addEventListener("blur", soltarTeclas);

  // FASE 2.18 (§5): los controles táctiles viven en js/tactil.js y son
  // los MISMOS de siempre (data-k → K); aquí solo se conectan.
  function conectarTactil() {
    if (window.TACTIL && TACTIL.conectar) { TACTIL.conectar($("#tactil"), { k: K }); return; }
    APP.$$("#tactil button").forEach((b) => {
      const k = b.dataset.k;
      const on = (e) => { e.preventDefault(); K[k] = true; b.classList.add("activo"); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } };
      const off = () => { K[k] = false; b.classList.remove("activo"); };
      b.addEventListener("pointerdown", on);
      b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off); b.addEventListener("lostpointercapture", off);
      b.addEventListener("contextmenu", (e) => e.preventDefault());
    });
  }

  APP.registrar("mundo", {
    iniciar() {
      pintarNiveles(); pintarSkins(); pintarGrandes(); conectarTactil();
      $("#juego-pausa").addEventListener("click", () => { if (fase === "jugando") pausar(); else if (fase === "pausa") reanudar(); });
      // FASE 2.19 (§2): botón discreto de pausa superpuesto. Solo se
      // muestra cuando el JUEGO está a pantalla completa (o en la vista
      // ampliada de respaldo), que es cuando la barra inferior se oculta.
      const jb = $("#j-btn-pausa");
      refrescarJBtn = () => {
        // FASE 2.19.1 (§1/§3): el botón discreto de pausa se ve SIEMPRE
        // que se juega (en ventana ya no existe la barra inferior), y la
        // clase `en-fs` marca pantalla completa o vista ampliada: en ese
        // caso el escenario vuelve a su proporción de siempre (1.923) y
        // se retira el botón ⛶, cuya salida vive dentro de la pausa.
        const enJ = document.body.classList.contains("en-juego");
        const fs = hayPantallaJuego();
        document.body.classList.toggle("en-fs", fs);
        if (!jb) return;
        const ver = fs || enJ;
        jb.hidden = !ver;
        jb.setAttribute("aria-expanded", String(ver && fase === "pausa"));
      };
      if (jb) jb.addEventListener("click", () => { if (fase === "jugando") pausar(); else if (fase === "pausa") reanudar(); });
      document.addEventListener("fullscreenchange", refrescarJBtn);
      document.addEventListener("webkitfullscreenchange", refrescarJBtn);
      // La vista ampliada no dispara fullscreenchange: se observa la clase.
      if (window.MutationObserver) {
        new MutationObserver(refrescarJBtn).observe(document.body, { attributes: true, attributeFilter: ["class"] });
      }
      // FASE 2.19.1 (§1): si el hueco cambia (resize, orientación,
      // pantalla completa) se vuelve a medir la ventana lógica en el
      // siguiente dibujo; así los fondos y las estrellas se rehacen a
      // la medida justa y el escenario sigue llenando la pantalla.
      if (window.ResizeObserver && $("#lienzo")) {
        const ro = new ResizeObserver(() => { med.pend = true; });
        ro.observe($("#lienzo"));
        med.ro = ro;
      }
      refrescarJBtn();
      $("#juego-salir").addEventListener("click", salir);
      pintarBotonSonido();
      $("#juego-sonido").addEventListener("click", () => { AU.on = !AU.on; APP.ponerDato("sonido", AU.on); pintarBotonSonido(); if (AU.on) SFX.moneda(); });
    },
    mostrar() {
      if (fase === "menu") { pintarNiveles(); pintarSkins(); pintarGrandes(); }
      else {
        // FASE 2.19.1: se vuelve de otra sección con la partida viva:
        // el juego recupera toda la ventana (luego queda en pausa).
        document.body.classList.add("en-juego"); med.pend = true;
        if (fase === "jugando") pausar();      // al volver, queda en pausa hasta que ella decida continuar
      }
    },
    ocultar() { salirPantallaJuego(); document.body.classList.remove("en-juego"); if (fase === "jugando") pausar(); parar(); soltarKeys(); if (MUS()) MUS().reanudar(); }
  });

  // Si hay música sonando, se pausa mientras se está en el mundo del juego
  const MUS = () => window.MUSICA;
  function soltarKeys() { soltarTeclas(); }

  window.JUEGO = { iniciarNivel, salir, comenzar, K, estado: () => s, fase: () => fase, bucleActivo: () => !!rafId, pausar, reanudar,
                   // FASE 2.18 (§3): vista previa de mapas para el editor de niveles
                   pintarPreview,
                   // FASE 2.19.1 (§1): ventana lógica con la que se dibuja (para pruebas)
                   medida: () => ({ bw: med.bw, bh: med.bh, esc: med.esc, vy0: med.vy0 }),
                   // La definición que se está jugando (oficial o propia del editor)
                   jugando: () => defJugada(), esPropio: () => !!prop };   // para pruebas
})();
