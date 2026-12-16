/* ============================================================
   MOTOR DEL JUEGO (sin pantalla): física, enemigos, plataformas, puntos.
   No toca el HTML: solo calcula. El dibujo está en juego.js.
   Así se puede probar con un jugador automático y no hay bucles duplicados.
   ============================================================ */
(function (root) {
  "use strict";

  const T = 32;              // tamaño de cada cuadro del mapa (px)
  const FILAS = 13;
  const VW = 800;            // ancho de la pantalla del juego
  const VH = FILAS * T;      // alto de la pantalla (416)

  // Tipos de cuadro
  const VACIO = 0, SUELO = 1, LADRILLO = 2, REGALO = 3, PIEDRA = 4, USADO = 5, PINCHO = 6;

  // Física
  const GRAV = 0.5, SALTO = -11, V_CAMINAR = 3.0, V_CORRER = 4.6;
  const ALTO = 46, ALTO_AGACHADO = 30, ANCHO = 22;
  const CORAZONES = 3, INTENTOS = 3;
  const DESPIERTA = 560;     // distancia (px) a la que un enemigo empieza a moverse

  // ---------- Crear el estado de un nivel a partir de su mapa en texto ----------
  function crearEnemigo(tipo, c, f) {
    const base = { tipo, estado: "vivo", t: 0, dir: -1, vx: 0, vy: 0, rot: 0, suelo: false, timer: 0 };
    if (tipo === "gelatina") return Object.assign(base, { w: 30, h: 26, x: c * T + 1, y: (f + 1) * T - 26, vx: -0.8, hp: 1 });
    if (tipo === "erizo") return Object.assign(base, { w: 32, h: 30, x: c * T, y: (f + 1) * T - 30, vx: -0.6, hp: 2 });
    return Object.assign(base, { w: 28, h: 24, x: c * T + 2, y: f * T + 6, x0: c * T + 2, y0: f * T + 6, vx: -1.1, hp: 1 }); // murciélago
  }

  function crear(def) {
    const txt = def.mapa;
    const cols = Math.max.apply(null, txt.map((r) => r.length));
    const s = {
      id: def.id, cols, mundo: cols * T,
      mapa: Array.from({ length: FILAS }, () => new Array(cols).fill(VACIO)),
      regalos: {}, monedas: [], rosas: [], grandes: [], enemigos: [], items: [], banderas: [], moviles: [], decor: [],
      efectos: [], balas: [], rebotes: {}, chispas: [],
      castillo: null, princesa: null, inicio: { c: 2, f: 10 },
      j: { x: 0, y: 0, w: ANCHO, h: ALTO, vx: 0, vy: 0, suelo: true, dir: 1, agachado: false,
           invul: 0, estrella: 0, disparo: 0, enfria: 0, vida: CORAZONES, knock: 0, sobre: -1 },
      punto: { x: 0, y: 0 },
      intentos: INTENTOS, puntos: 0, nMonedas: 0, nRosas: 0, totalRosas: 0, nGrandes: 0, totalGrandes: 0, bonus: 0,
      ganado: false, derrota: false, tiempo: 0, coyote: 0, bufer: 0, saltoPrev: false,
      msg: { txt: "", t: 0 }, eventos: []
    };

    for (let f = 0; f < FILAS; f++) {
      const fila = txt[f] || "";
      for (let c = 0; c < cols; c++) {
        const ch = fila[c] || ".";
        const cx = c * T + T / 2, cy = f * T + T / 2;
        switch (ch) {
          case "#": s.mapa[f][c] = SUELO; break;
          case "B": s.mapa[f][c] = LADRILLO; break;
          case "P": s.mapa[f][c] = PIEDRA; break;
          case "^": s.mapa[f][c] = PINCHO; break;
          case "?": s.mapa[f][c] = REGALO; s.regalos[c + "," + f] = "moneda"; break;
          case "H": s.mapa[f][c] = REGALO; s.regalos[c + "," + f] = "corazon"; break;
          case "S": s.mapa[f][c] = REGALO; s.regalos[c + "," + f] = "estrella"; break;
          case "o": s.monedas.push({ x: cx, y: cy, tomada: false }); break;
          case "r": s.rosas.push({ x: cx, y: cy, tomada: false }); s.totalRosas++; break;
          case "G": s.grandes.push({ x: cx, y: cy, tomada: false }); s.totalGrandes++; break;   // moneda grande (estilo Mario)
          case "g": s.enemigos.push(crearEnemigo("gelatina", c, f)); break;
          case "e": s.enemigos.push(crearEnemigo("erizo", c, f)); break;
          case "m": s.enemigos.push(crearEnemigo("murcielago", c, f)); break;
          case "F": s.banderas.push({ x: c * T, y: (f + 1) * T, activa: false }); break;
          case "*": s.decor.push({ x: c * T, y: (f + 1) * T, v: (c * 7 + f * 3) % 3 }); break;
          case "C": s.castillo = { x: c * T, base: (f + 1) * T, w: 160, h: 192 }; break;
          case "$": s.princesa = { x: c * T + 1, w: 30, h: 58, y: (f + 1) * T - 58 }; break;
          case "@": s.inicio = { c, f }; break;
          default: break;
        }
      }
    }
    (def.moviles || []).forEach((m) => {
      const o = { x0: m.c * T, y0: m.f * T, x: m.c * T, y: m.f * T, w: (m.w || 3) * T, h: 12,
                  tipo: m.tipo || "h", rango: (m.rango || 4) * T, vel: m.vel || 1, dir: 1,
                  u: (m.fase || 0) * (m.rango || 4) * T, dx: 0, dy: 0 };
      if (o.tipo === "h") o.x = o.x0 + o.u; else o.y = o.y0 + o.u;
      s.moviles.push(o);
    });
    s.punto = { x: s.inicio.c * T, y: (s.inicio.f + 1) * T };
    reaparecer(s);
    s.j.invul = 0;
    return s;
  }

  function reaparecer(s) {
    const p = s.j;
    p.h = ALTO; p.agachado = false;
    p.x = s.punto.x + (T - p.w) / 2;
    p.y = s.punto.y - p.h;
    p.vx = 0; p.vy = 0; p.suelo = true; p.sobre = -1; p.knock = 0;
    p.invul = 60;
    s.coyote = 0; s.bufer = 0;
  }

  // ---------- Colisiones con el mapa ----------
  function solido(s, c, f) {
    if (f < 0 || f >= FILAS) return false;            // sobre el cielo y bajo el mapa no hay nada
    if (c < 0 || c >= s.cols) return true;            // paredes invisibles a los lados
    const t = s.mapa[f][c];
    return t !== VACIO && t !== PINCHO;
  }

  function chocaRect(s, x, y, w, h) {
    const c0 = Math.floor(x / T), c1 = Math.floor((x + w - 0.01) / T);
    const f0 = Math.floor(y / T), f1 = Math.floor((y + h - 0.01) / T);
    for (let f = f0; f <= f1; f++) for (let c = c0; c <= c1; c++) if (solido(s, c, f)) return true;
    return false;
  }

  function solapa(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function moverX(s, e) {
    e.x += e.vx;
    const f0 = Math.floor(e.y / T), f1 = Math.floor((e.y + e.h - 0.01) / T);
    if (e.vx > 0) {
      const c = Math.floor((e.x + e.w) / T);
      for (let f = f0; f <= f1; f++) if (solido(s, c, f)) { e.x = c * T - e.w; return true; }
    } else if (e.vx < 0) {
      const c = Math.floor(e.x / T);
      for (let f = f0; f <= f1; f++) if (solido(s, c, f)) { e.x = (c + 1) * T; return true; }
    }
    return false;
  }

  function moverY(s, e, esJugador) {
    e.y += e.vy;
    e.suelo = false;
    const c0 = Math.floor(e.x / T), c1 = Math.floor((e.x + e.w - 0.01) / T);
    if (e.vy > 0) {
      const f = Math.floor((e.y + e.h) / T);
      for (let c = c0; c <= c1; c++) if (solido(s, c, f)) { e.y = f * T - e.h; e.vy = 0; e.suelo = true; break; }
    } else if (e.vy < 0) {
      const f = Math.floor(e.y / T);
      const centro = Math.floor((e.x + e.w / 2) / T);
      let elegido = -1;
      for (let c = c0; c <= c1; c++) {
        if (solido(s, c, f) && (elegido < 0 || Math.abs(c - centro) < Math.abs(elegido - centro))) elegido = c;
      }
      if (elegido >= 0) {
        e.y = (f + 1) * T;
        e.vy = 0;
        if (esJugador) golpe(s, elegido, f);
      }
    }
  }

  // Golpear una caja de regalo desde abajo
  function golpe(s, c, f) {
    if (s.mapa[f][c] !== REGALO) return;
    s.mapa[f][c] = USADO;
    s.rebotes[c + "," + f] = 8;
    const contenido = s.regalos[c + "," + f] || "moneda";
    const cx = c * T + T / 2;
    if (contenido === "moneda") {
      s.nMonedas++; s.puntos += 100;
      s.efectos.push({ x: cx, y: f * T - 6, vida: 26 });
    } else {
      s.items.push({ tipo: contenido, x: cx, y: f * T - 16, tomado: false, nace: 0 });
    }
  }

  // ---------- Plataformas que se mueven ----------
  function moverPlataformas(s) {
    for (const m of s.moviles) {
      const ax = m.x, ay = m.y;
      m.u += m.vel * m.dir;
      if (m.u >= m.rango) { m.u = m.rango; m.dir = -1; }
      else if (m.u <= 0) { m.u = 0; m.dir = 1; }
      if (m.tipo === "h") m.x = m.x0 + m.u; else m.y = m.y0 + m.u;
      m.dx = m.x - ax; m.dy = m.y - ay;
    }
  }

  // ---------- Daño, caídas y derrota ----------
  function mensaje(s, txt) { s.msg = { txt, t: 150 }; }

  function perderCorazones(s) {
    s.intentos--;
    if (s.intentos <= 0) { s.derrota = true; s.eventos.push("derrota"); return; }
    s.j.vida = CORAZONES;
    reaparecer(s);
    mensaje(s, "¡Auch! Vuelves al último punto de control");
    s.eventos.push("perder");
  }

  function herir(s, desdeX) {
    const p = s.j;
    p.vida--;
    p.invul = 100;
    p.vy = -6;
    p.vx = (p.x + p.w / 2 < desdeX ? -1 : 1) * 3.5;
    p.knock = 12;
    p.suelo = false; p.sobre = -1;
    s.eventos.push("herir");
    if (p.vida <= 0) perderCorazones(s);
  }

  function caer(s) {
    const p = s.j;
    p.vida--;
    s.eventos.push("caida");
    if (p.vida <= 0) { perderCorazones(s); return; }
    reaparecer(s);
    mensaje(s, "¡Cuidado con el vacío!");
  }

  function matar(s, e, modo) {
    if (modo === "aplastar" && e.tipo === "gelatina") {
      e.estado = "aplastado"; e.timer = 22;
    } else {
      e.estado = "caida"; e.vy = -5; e.vx = ((s.tiempo & 1) ? -1 : 1) * 1.2; e.rot = 0;
    }
    s.nMonedas++; s.puntos += 200;
    s.efectos.push({ x: e.x + e.w / 2, y: e.y - 6, vida: 26 });
    if (modo === "estrella") {
      // Con la estrella el enemigo estalla: más puntos y un chorro de chispas
      s.puntos += 100;
      chispas(s, e.x + e.w / 2, e.y + e.h / 2, "#FFD93B", 14);
      chispas(s, e.x + e.w / 2, e.y + e.h / 2, "#F4B6D2", 8);
    }
    s.eventos.push("enemigo");
  }

  function actualizarEnemigos(s) {
    const px = s.j.x;
    for (const e of s.enemigos) {
      if (e.estado === "muerto") continue;
      // Los enemigos esperan quietos hasta que el jugador se acerca (así siempre los encuentra donde los puse)
      if (!e.despierto) { if (Math.abs(e.x - px) > DESPIERTA) continue; e.despierto = true; }
      e.t++;
      if (e.estado === "aplastado") { e.timer--; if (e.timer <= 0) e.estado = "muerto"; continue; }
      if (e.estado === "caida") {
        e.vy += 0.5; e.y += e.vy; e.x += e.vx; e.rot += 0.25;
        if (e.y > VH + 80) e.estado = "muerto";
        continue;
      }
      if (e.tipo === "murcielago") {
        e.x += e.vx;
        if (e.x < e.x0 - 96) e.vx = Math.abs(e.vx);
        if (e.x > e.x0 + 96) e.vx = -Math.abs(e.vx);
        e.y = e.y0 + Math.sin(e.t / 22) * 28;
      } else {
        e.vy = Math.min(e.vy + GRAV, 12);
        if (moverX(s, e)) e.vx = -e.vx;
        moverY(s, e, false);
        if (e.suelo) {
          // Da la vuelta al llegar al borde de una plataforma
          const cf = Math.floor((e.vx > 0 ? e.x + e.w + 2 : e.x - 2) / T);
          const ff = Math.floor((e.y + e.h + 2) / T);
          if (!solido(s, cf, ff)) e.vx = -e.vx;
        }
      }
      e.dir = e.vx > 0 ? 1 : -1;
    }
  }

  function actualizarBalas(s) {
    for (let i = s.balas.length - 1; i >= 0; i--) {
      const b = s.balas[i];
      b.x += b.vx;
      b.vida--;
      const c = Math.floor((b.x + (b.vx > 0 ? b.w : 0)) / T);
      const f = Math.floor((b.y + b.h / 2) / T);
      let borrar = b.vida <= 0 || solido(s, c, f);
      if (!borrar) {
        for (const e of s.enemigos) {
          if (e.estado === "vivo" && solapa(b, e)) {
            e.hp--;
            if (e.hp <= 0) matar(s, e, "disparo");
            borrar = true;
            break;
          }
        }
      }
      if (borrar) s.balas.splice(i, 1);
    }
  }

  // ¿Está tocando unos pinchos? (la zona peligrosa es la mitad baja del cuadro)
  function tocaPinchos(s) {
    const p = s.j;
    const x0 = p.x + 3, x1 = p.x + p.w - 3, y0 = p.y + 4, y1 = p.y + p.h;
    const c0 = Math.floor(x0 / T), c1 = Math.floor(x1 / T);
    const f0 = Math.floor(y0 / T), f1 = Math.floor((y1 - 0.01) / T);
    for (let f = f0; f <= f1; f++) {
      if (f < 0 || f >= FILAS) continue;
      for (let c = c0; c <= c1; c++) {
        if (c < 0 || c >= s.cols || s.mapa[f][c] !== PINCHO) continue;
        const hx = c * T + 5, hy = f * T + 14;
        if (x1 > hx && x0 < hx + 22 && y1 > hy && y0 < hy + 18) return true;
      }
    }
    return false;
  }

  // Pequeñas chispas que salen al recoger una moneda o una rosa (pura decoración)
  function chispas(s, x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const v = 0.8 + Math.random() * 1.4;
      s.chispas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.1, vida: 22 + Math.random() * 14, color });
    }
  }

  function ganar(s) {
    s.ganado = true;
    s.bonus = s.intentos * 500 + s.j.vida * 200;
    s.puntos += s.bonus;
    s.eventos.push("ganar");
  }

  // ============================================================
  //  UN PASO DEL JUEGO (se llama 60 veces por segundo)
  //  k = teclas: { izq, der, salto, abajo, correr, disparo }
  // ============================================================
  function paso(s, k) {
    s.tiempo++;
    const p = s.j;

    for (let i = s.efectos.length - 1; i >= 0; i--) {
      const e = s.efectos[i];
      e.vida--; e.y -= 1.6;
      if (e.vida <= 0) s.efectos.splice(i, 1);
    }
    for (let i = s.chispas.length - 1; i >= 0; i--) {
      const c = s.chispas[i];
      c.vida--; c.x += c.vx; c.y += c.vy; c.vy += 0.16;
      if (c.vida <= 0) s.chispas.splice(i, 1);
    }
    for (const clave in s.rebotes) { if (--s.rebotes[clave] <= 0) delete s.rebotes[clave]; }
    if (s.ganado || s.derrota) return;

    moverPlataformas(s);
    // Si vas sobre una plataforma móvil, te lleva con ella
    if (p.sobre >= 0 && p.suelo && s.moviles[p.sobre]) {
      const m = s.moviles[p.sobre];
      p.x = Math.max(0, Math.min(p.x + m.dx, s.mundo - p.w));
      p.y += m.dy;
    }

    if (s.msg.t > 0) s.msg.t--;
    if (p.invul > 0) p.invul--;
    if (p.estrella > 0) {
      p.estrella--;
      if (p.estrella === 0) { mensaje(s, "La estrella se apagó…"); s.eventos.push("apagar"); }
      // Rastro de chispas: se ve por dónde pasaste con la estrella puesta
      else if (s.tiempo % 5 === 0) chispas(s, p.x + p.w / 2 + (Math.random() * 26 - 13), p.y + p.h * 0.55, s.tiempo % 10 === 0 ? "#FFD93B" : "#F4B6D2", 1);
    }
    if (p.enfria > 0) p.enfria--;
    if (p.disparo > 0) p.disparo--;

    // Agacharse / levantarse
    if (k.abajo && p.suelo && !p.agachado) { p.agachado = true; p.y += ALTO - ALTO_AGACHADO; p.h = ALTO_AGACHADO; }
    if (p.agachado && !(k.abajo && p.suelo)) {
      if (!chocaRect(s, p.x, p.y - (ALTO - ALTO_AGACHADO), p.w, ALTO)) {
        p.y -= ALTO - ALTO_AGACHADO; p.h = ALTO; p.agachado = false;
      }
    }

    // Movimiento horizontal
    const dir = (k.der ? 1 : 0) - (k.izq ? 1 : 0);
    const vmax = k.correr ? V_CORRER : V_CAMINAR;
    if (p.knock > 0) {
      p.knock--;
    } else if (p.agachado) {
      p.vx *= 0.8;
      if (Math.abs(p.vx) < 0.1) p.vx = 0;
    } else {
      if (dir) { p.vx += dir * 0.55; p.dir = dir; }
      else { p.vx *= 0.78; if (Math.abs(p.vx) < 0.1) p.vx = 0; }
      p.vx = Math.max(-vmax, Math.min(vmax, p.vx));
    }

    // Salto (con un poquito de margen al borde y al presionar antes de aterrizar)
    s.coyote = p.suelo ? 7 : s.coyote - 1;
    s.bufer = (k.salto && !s.saltoPrev) ? 7 : s.bufer - 1;
    s.saltoPrev = !!k.salto;
    if (!k.salto && p.vy < -4) p.vy = -4;               // salto corto si sueltas la tecla
    if (s.bufer > 0 && s.coyote > 0 && !p.agachado) {
      p.vy = SALTO; p.suelo = false; p.sobre = -1; s.bufer = 0; s.coyote = 0;
    }
    p.vy = Math.min(p.vy + GRAV, 13);

    // Disparo
    if (k.disparo && p.enfria === 0 && s.balas.length < 3) {
      s.balas.push({ x: p.dir > 0 ? p.x + p.w : p.x - 10, y: p.y + (p.agachado ? 10 : 26), w: 12, h: 12, vx: p.dir * 7, vida: 62 });
      p.enfria = 18;
      p.disparo = 14;
    }

    const fondoAntes = p.y + p.h;
    if (moverX(s, p)) p.vx = 0;
    moverY(s, p, true);

    // Aterrizar sobre una plataforma móvil (solo se pisa por arriba)
    if (!p.suelo) {
      let sobre = -1;
      if (p.vy >= 0) {
        const fondoAhora = p.y + p.h;
        for (let i = 0; i < s.moviles.length; i++) {
          const m = s.moviles[i];
          if (p.x + p.w > m.x + 2 && p.x < m.x + m.w - 2 &&
              fondoAntes <= m.y + 6 + Math.abs(m.dy) && fondoAhora >= m.y) {
            p.y = m.y - p.h; p.vy = 0; p.suelo = true; sobre = i;
            break;
          }
        }
      }
      p.sobre = sobre;
    } else {
      p.sobre = -1;
    }

    // Caíste al vacío
    if (p.y > VH + 100) { caer(s); return; }

    // Monedas y rosas
    for (const m of s.monedas) {
      if (!m.tomada && Math.abs(p.x + p.w / 2 - m.x) < 22 && Math.abs(p.y + p.h / 2 - m.y) < 34) {
        m.tomada = true; s.nMonedas++; s.puntos += 100; s.eventos.push("moneda");
        chispas(s, m.x, m.y, "#FDE68A", 8);
      }
    }
    for (const r of s.rosas) {
      if (!r.tomada && Math.abs(p.x + p.w / 2 - r.x) < 24 && Math.abs(p.y + p.h / 2 - r.y) < 36) {
        r.tomada = true; s.nRosas++; s.puntos += 500; s.eventos.push("rosa");
        chispas(s, r.x, r.y, "#E879B8", 12);
        mensaje(s, "¡Rosa lila! " + s.nRosas + " de " + s.totalRosas);
      }
    }

    // Monedas grandes (una por nivel): 1000 puntos; el juego las apunta con vidas, tiempo y nivel
    for (const g of s.grandes) {
      if (!g.tomada && Math.abs(p.x + p.w / 2 - g.x) < 30 && Math.abs(p.y + p.h / 2 - g.y) < 44) {
        g.tomada = true; s.nGrandes++; s.puntos += 1000; s.eventos.push("monedaGrande");
        chispas(s, g.x, g.y, "#FFD93B", 20);
        chispas(s, g.x, g.y, "#FFF3B0", 12);
        mensaje(s, "¡Moneda grande! " + s.nGrandes + " de " + s.totalGrandes);
      }
    }

    // Corazones y estrellas (salen de las cajas de regalo)
    for (const it of s.items) {
      if (it.tomado) continue;
      it.nace = Math.min(it.nace + 1, 12);
      if (Math.abs(p.x + p.w / 2 - it.x) < 24 && Math.abs(p.y + p.h / 2 - it.y) < 36) {
        it.tomado = true;
        if (it.tipo === "corazon") { p.vida = Math.min(5, p.vida + 1); s.puntos += 300; mensaje(s, "¡Un corazón extra!"); }
        else {
          p.estrella = 480; s.puntos += 300; mensaje(s, "¡Estrella! Nada puede detenerte");
          // Estallido de chispas al recogerla (junto con el destello dorado del lienzo)
          chispas(s, it.x, it.y, "#FFD93B", 16);
          chispas(s, it.x, it.y, "#F4B6D2", 8);
        }
        s.eventos.push(it.tipo);
      }
    }

    // Puntos de control
    for (const b of s.banderas) {
      if (!b.activa && Math.abs(p.x + p.w / 2 - (b.x + T / 2)) < 30 && Math.abs(p.y + p.h - b.y) < 80) {
        b.activa = true;
        s.punto = { x: b.x, y: b.y };
        chispas(s, b.x + 24, b.y - 40, "#C8A2E8", 14);
        mensaje(s, "¡Punto de control!");
        s.eventos.push("bandera");
      }
    }

    actualizarEnemigos(s);
    actualizarBalas(s);

    // Choques con enemigos
    for (const e of s.enemigos) {
      if (e.estado !== "vivo" || !solapa(p, e)) continue;
      if (p.estrella > 0) { matar(s, e, "estrella"); continue; }
      const veniaDeArriba = p.vy > 0 && (p.y + p.h - p.vy) <= e.y + 12;
      if (veniaDeArriba && e.tipo !== "erizo") {
        matar(s, e, "aplastar");
        p.vy = k.salto ? -10 : -7.5;
        p.suelo = false; p.sobre = -1; s.coyote = 0;
      } else if (p.invul <= 0) {
        herir(s, e.x + e.w / 2);
        if (s.derrota) return;
      }
    }

    // Pinchos
    if (p.invul <= 0 && p.estrella <= 0 && tocaPinchos(s)) {
      herir(s, p.x + p.w / 2 - p.dir * 10);
      if (s.derrota) return;
    }

    // ¿Llegaste a la princesa? (la zona llega hacia arriba: también cuenta llegar saltando)
    const pr = s.princesa;
    if (pr && solapa(p, { x: pr.x - 6, y: pr.y - 90, w: pr.w + 12, h: pr.h + 90 })) ganar(s);
  }

  root.MOTOR = { T, FILAS, VW, VH, VACIO, SUELO, LADRILLO, REGALO, PIEDRA, USADO, PINCHO,
                 CORAZONES, INTENTOS, crear, paso, reaparecer };
  if (typeof module !== "undefined" && module.exports) module.exports = root.MOTOR;
})(typeof window !== "undefined" ? window : globalThis);
