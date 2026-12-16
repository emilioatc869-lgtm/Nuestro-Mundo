/* ============================================================
   NUESTRO BOSQUE — FASE 2.6: CUATRO JEFES NUEVOS
   ------------------------------------------------------------
   Arquitectura universal de jefes (bosque-jefe.js): aquí solo se
   REGISTRA. Cada jefe trae su ficha (stats), sus CUATRO fases con
   transiciones y avisos, sus ataques propios, sus colisiones y su
   dibujo. Ninguno amplía los 35 símbolos: se elige con la
   propiedad «subtipo» del objeto J en el editor (mismo símbolo J).

     · Reina de Escarcha  — hielo en abanico, charcos y embestida
     · Madre Telaraña     — saltos, hilos, crías y telarañas
     · Coloso de Roca     — ondas de golpe, fragmentos y embestida
     · Fénix de Cenizas   — vuelo, picado, ascuas y renacimiento

   El Guardián del Corazón queda intacto en bosque-jefe.js.
   Lógica pura, SIN DOM: se prueba en Node (module.exports).
   El mundo (colisiones, física, chispas, textos, avisos y puntos)
   lo presta bosque-motor.js vía window.BOSQUE_MOTOR, pedido en
   cada llamada porque este archivo se carga antes que él.
   ============================================================ */
(function (root) {
  "use strict";

  const T = 32;

  function motor() { return root.BOSQUE_MOTOR; }

  /* ============================================================
     1. HELPERS COMPARTIDOS (física, ataques, fases, dibujo)
     ============================================================ */

  // Personaje vivo más cerca (los incapacitados no son objetivo)
  function objetivo(s, b) {
    let mejor = null, mejorD = Infinity;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    for (const q of [s.j, s.p]) {
      if (!q || q.incapacitado || q.vida <= 0) continue;
      const dx = (q.x + q.w / 2) - cx, dy = (q.y + q.h / 2) - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < mejorD) { mejorD = d2; mejor = q; }
    }
    return mejor;
  }

  // Celda vacía CON suelo debajo (para crías y zonas)
  function celdaPiso(s, M, c, f) {
    if (c < 0 || c >= s.cols || f < 0 || f + 1 >= s.filas) return false;
    return !M.solido(s, c, f) && M.solido(s, c, f + 1);
  }

  // Proyectil propio del jefe: vive en s.proyJefe (como los del
  // Guardián) con su `clave` para que el dibujo lo distinga.
  function disparar(s, b, obj, op) {
    const M = motor();
    const hx = op.centro ? Math.round(b.x + b.w / 2 - 6)
                         : (b.dir > 0 ? b.x + b.w - 8 : b.x - 8);
    const hy = b.y + b.h * (op.altura === undefined ? 0.45 : op.altura);
    const tx = obj.x + obj.w / 2, ty = obj.y + obj.h / 2;
    const dx = tx - hx, dy = ty - hy;
    const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
    const v = op.v || 3.2;
    let vx = (dx / d) * v, vy = (dy / d) * v;
    if (op.desvio) {                                 // abanico
      const a = op.desvio, c = Math.cos(a), sn = Math.sin(a);
      const rx = vx * c - vy * sn, ry = vx * sn + vy * c;
      vx = rx; vy = ry;
    }
    const tam = op.tam || 12;
    s.proyJefe.push({ x: hx, y: hy, w: tam, h: tam, vx, vy,
                      vida: op.vida || 240, t: 0, danio: b.danio,
                      clave: op.clave || "proy", color: op.color || "#ffffff",
                      gravedad: op.gravedad || 0 });
    b.disparos++;
    M.chispa(s, hx + tam / 2, hy + tam / 2, op.color || "#ffffff", 6);
  }

  // Mueve los proyectiles del jefe: muros fuera, jugadores mal.
  function actualizarProy(s, M) {
    for (const p of s.proyJefe) {
      p.x += p.vx; p.y += p.vy; p.t++; p.vida--;
      if (p.gravedad) p.vy += p.gravedad;
      if (p.t % 3 === 0) M.chispa(s, p.x + p.w / 2, p.y + p.h / 2, p.color || "#ffffff", 1);
      const c = Math.floor((p.x + p.w / 2) / T), f = Math.floor((p.y + p.h / 2) / T);
      if (c < 0 || c >= s.cols || f < 0 || f >= s.filas) { p.vida = 0; continue; }
      if (M.solido(s, c, f)) {
        p.vida = 0;
        M.chispa(s, p.x + p.w / 2, p.y + p.h / 2, p.color || "#ffffff", 5);
        continue;
      }
      for (const q of [s.j, s.p]) {
        if (!q || q.incapacitado || q.vida <= 0) continue;
        if (M.solapa(p, q)) { M.danarJugador(s, q, p); p.vida = 0; break; }
      }
    }
    s.proyJefe = s.proyJefe.filter((p) => p.vida > 0);
  }

  // Zona del suelo del jefe (charco, telaraña…): vive en b.zonas
  function zona(s, b, x, y, w, h, op) {
    b.zonas.push({ x, y, w, h, t: 0, vida: 1,
                   vidaT: (op && op.dur) || 260,
                   clave: (op && op.clave) || "zona",
                   reten: !!(op && op.reten),
                   danio: (op && op.danio) || 0 });
  }

  function actualizarZonas(s, M, b) {
    for (const z of b.zonas) {
      z.t++; z.vidaT--;
      if (z.reten || z.danio) {
        for (const q of [s.j, s.p]) {
          if (!q || q.incapacitado || q.vida <= 0 || !M.solapa(z, q)) continue;
          if (z.reten) q.retenido = true;
          if (z.danio) M.danarJugador(s, q, z);
        }
      }
      if (z.vidaT <= 0) z.vida = 0;
    }
    b.zonas = b.zonas.filter((z) => z.vida > 0);
  }

  // El roce con el jefe quita corazones (igual que el Guardián)
  function contacto(s, M, b) {
    for (const q of [s.j, s.p]) {
      if (!q || q.incapacitado || q.vida <= 0) continue;
      if (M.solapa(b, q)) M.danarJugador(s, q, b);
    }
  }

  // Ficha base común de cualquier jefe nuevo (misma forma que el
  // Guardián: `combinado: 0` es imprescindible para que la espada
  // del motor lo alcance).
  function base(id, st, c, f) {
    const x = c * T + (T - st.w) / 2;
    const y = (f + 1) * T - st.h;
    return {
      tipo: "jefe", jefeId: id, nombre: st.nombre,
      x, y, x0: x, y0: y, w: st.w, h: st.h,
      vx: 0, vy: 0, suelo: true, dir: -1,
      vida: st.vida, vidaMax: st.vida, danio: st.danio,
      vivo: true, visible: true,
      golpe: 0, golpeCd: 0, muriendo: 0, t: 0,
      fase: 1, fasePrev: 0,
      ataqueCd: 90, combinado: 0, sacudida: 0,
      disparos: 0, zonas: []
    };
  }

  // Derrota del jefe: recompensa + aviso + nivel superado
  function matarComun(s, M, b, st) {
    b.vivo = false;
    b.muriendo = 90;
    b.combinado = 0;
    b.vx = 0; b.vy = 0;
    M.puntos(s, st.puntos || 800, b.x + b.w / 2, b.y - 10);
    M.chispa(s, b.x + b.w / 2, b.y + b.h / 2, "#ffe98a", 40);
    M.chispa(s, b.x + b.w / 2, b.y + b.h / 2, st.color || "#ffffff", 30);
    M.aviso(s, st.mensaje || "¡JEFE DERROTADO!");
    s.ganado = true;
  }

  // Daño estándar: destello, número flotante, muerte o transición.
  // `cfg` puede añadir: invulnerable(b), avisoInv, alMorir(b,s),
  // faseDe(b), puntos, color y mensaje.
  function danarComun(s, n, tipo, cfg) {
    const M = motor();
    const b = s.jefe;
    if (!M || !b || !b.vivo || b.combinado > 0) return false;
    if (cfg.invulnerable && cfg.invulnerable(b)) {
      b.golpe = 8;
      M.chispa(s, b.x + b.w / 2, b.y + 30, "#cfe3ff", 6);
      M.texto(s, b.x + b.w / 2, b.y - 6, "¡Resiste!", "#cfe3ff");
      M.aviso(s, cfg.avisoInv || "¡Resiste!");
      return false;
    }
    b.vida = Math.max(0, b.vida - n);
    b.golpe = 10;
    M.chispa(s, b.x + b.w / 2, b.y + 30, "#fff3c4", 8);
    M.texto(s, b.x + b.w / 2, b.y - 6, "-" + n, "#ffd23f");
    if (b.vida <= 0) {
      if (cfg.alMorir && cfg.alMorir(b, s)) return true;   // revive u otro truco
      matarComun(s, M, b, cfg);
      return true;
    }
    if (cfg.faseDe && b.fase !== cfg.faseDe(b)) b.fasePrev = 0;   // aviso al cambiar
    return true;
  }

  // La magia de Ella (Ñ) también da a estos jefes
  function proyectilComun(s, b, danar) {
    const M = motor();
    const jb = s.jefe;
    if (!M || !jb || !jb.vivo) return false;
    if (!M.solapa(b, jb)) return false;
    danar(s, 1, b.vx > 0 ? 1 : -1, "magia");
    return true;
  }

  // Persecución a pie: solo calcula `vx` (el paso hace UN movimiento
  // por frame al final, así la embestida y el salto no se pisan).
  function perseguir(s, M, b, st) {
    const obj = objetivo(s, b);
    if (obj) {
      const dx = (obj.x + obj.w / 2) - (b.x + b.w / 2);
      b.dir = dx > 0 ? 1 : -1;
      const vel = b.fase >= 3 ? st.vel3 : st.vel1;
      b.vx = Math.abs(dx) > (st.parar || 130) ? b.dir * vel : 0;
    } else b.vx = 0;
  }

  // Un solo movimiento por frame (caída incluida) + red de seguridad
  function moverJefe(s, M, b) {
    M.moverX(s, b, false);
    M.moverY(s, b);
    if (b.y > s.filas * T + 80) { b.x = b.x0; b.y = b.y0; b.vx = 0; b.vy = 0; }
  }

  // Cabecera común de cada paso: relojes, efectos y fases
  function empezarPaso(s, M, b, faseDe, avisos) {
    b.t++;
    if (b.golpe > 0) b.golpe--;
    if (b.golpeCd > 0) b.golpeCd--;
    if (b.sacudida > 0) b.sacudida--;
    for (const q of [s.j, s.p]) if (q) q.retenido = false;   // se recalcula abajo
    actualizarProy(s, M);
    actualizarZonas(s, M, b);
    if (!b.vivo) { if (b.muriendo > 0) b.muriendo--; return false; }
    b.fase = faseDe(b);
    if (b.fase !== b.fasePrev) {
      b.fasePrev = b.fase;
      const txt = avisos[b.fase];
      if (txt) M.aviso(s, txt);
    }
    return true;
  }

  /* ============================================================
     2. LA REINA DE ESCARCHA (hielo, charcos y embestida)
     ============================================================ */
  const ESCARCHA = {
    id: "escarcha", nombre: "Reina de Escarcha", nuevo: true, fases: 4,
    vida: 12, danio: 1, w: 56, h: 76, vel1: 0.8, vel3: 1.7, parar: 120,
    proyCd1: 100, proyCd3: 54, puntos: 800, color: "#a8e6ff",
    info: "4 fases · hielo en abanico, charcos resbaladizos y embestida helada",
    mensaje: "¡LA REINA DE ESCARCHA SE HA QUEBRADO!",
    avisos: { 2: "¡La Reina de Escarcha congela el suelo con charcos!",
              3: "¡Se acelera! Esquiva su embestida helada",
              4: "¡VENTISCA! Abanico de hielo por todas partes" }
  };
  function escarchaFase(b) {
    if (b.vida > 9) return 1;
    if (b.vida > 6) return 2;
    if (b.vida > 3) return 3;
    return 4;
  }
  function escarchaPaso(s) {
    const M = motor(), b = s.jefe;
    if (!M || !b) return;
    if (!empezarPaso(s, M, b, escarchaFase, ESCARCHA.avisos)) return;
    const obj = objetivo(s, b);

    // embestida helada (fase 3+): mientras embiste avanza siempre
    if (b.cargando > 0) {
      b.cargando--;
      b.vx = b.dir * 4.2;
      if (b.cargando % 8 === 0) M.chispa(s, b.x + b.w / 2, b.y + b.h - 6, "#bfe9ff", 4);
    } else {
      if (b.fase >= 3 && obj) {
        if (b.cargaCd > 0) b.cargaCd--;
        const dx = Math.abs((obj.x + obj.w / 2) - (b.x + b.w / 2));
        if (b.cargaCd <= 0 && dx < 260 && dx > 60) { b.cargando = 42; b.cargaCd = 210; }
      }
      if (b.cargando > 0) b.vx = b.dir * 4.2;       // frame de arranque
      else perseguir(s, M, b, ESCARCHA);
    }
    moverJefe(s, M, b);

    // disparos de hielo (1, 2 o 3 en abanico según la fase)
    if (b.ataqueCd > 0) b.ataqueCd--;
    if (b.ataqueCd <= 0 && obj) {
      b.ataqueCd = b.fase >= 3 ? ESCARCHA.proyCd3 : ESCARCHA.proyCd1;
      const n = b.fase === 4 ? 3 : (b.fase === 2 ? 2 : 1);
      for (let i = 0; i < n; i++)
        disparar(s, b, obj, { clave: "hielo", v: 3.4, tam: 12,
                              color: "#a8e6ff", desvio: (i - (n - 1) / 2) * 0.3 });
    }

    // charcos que retienen (fase 2+)
    if (b.fase >= 2 && obj) {
      if (b.charcoCd > 0) b.charcoCd--;
      if (b.charcoCd <= 0 && b.zonas.length < 3) {
        b.charcoCd = 170;
        const f = Math.floor((obj.y + obj.h + 4) / T);
        const c = Math.floor((obj.x + obj.w / 2) / T);
        if (celdaPiso(s, M, c, f)) {
          zona(s, b, c * T - 12, f * T - 6, 56, 12,
               { clave: "charco", reten: true, dur: 300 });
          M.chispa(s, c * T + 16, f * T, "#bfe9ff", 8);
          M.aviso(s, "¡Charco de hielo! Te resbala al pisarlo");
        } else b.charcoCd = 60;
      }
    }
    contacto(s, M, b);
  }

  function escarchaDib(g, b) {
    const x = Math.round(b.x), y = Math.round(b.y);
    const flash = b.vivo && b.golpe > 0 && b.golpe % 4 < 2;
    const p = (c) => (flash ? "#ffffff" : c);
    const tem = b.cargando > 0 ? Math.round(Math.sin(b.t / 2) * 2) : 0;
    const cx = Math.round(x + b.w / 2) + tem;
    g.save();
    if (b.vivo && b.fase >= 3) {                     // aura glacial
      g.globalAlpha = 0.22 + Math.sin(b.t / 7) * 0.08;
      g.fillStyle = "#9fd8ff";
      g.fillRect(x - 6, y - 6, b.w + 12, b.h + 12);
      g.globalAlpha = 1;
    }
    g.fillStyle = p("#7fc4e8");                      // vesta de hielo
    for (let i = 0; i < 6; i++) {
      const w = 14 + i * 7;
      g.fillRect(Math.round(cx - w / 2), y + 32 + i * 7, w, 8);
    }
    g.fillStyle = p("#bfe6ff");
    for (let i = 0; i < 6; i += 2) g.fillRect(cx - 2, y + 34 + i * 7, 4, 5);
    g.fillStyle = p("#a8dcf5");                      // torso
    g.fillRect(cx - 10, y + 18, 20, 16);
    g.fillStyle = p("#e9f7ff");                      // cabeza
    g.fillRect(cx - 8, y + 5, 16, 14);
    g.fillStyle = p("#d9f2ff");                      // corona
    g.fillRect(cx - 10, y - 1, 4, 6);
    g.fillRect(cx - 2, y - 3, 4, 8);
    g.fillRect(cx + 6, y - 1, 4, 6);
    g.fillStyle = flash ? "#ffffff" : "#1c4f70";     // ojos
    g.fillRect(cx - 5, y + 10, 3, 3);
    g.fillRect(cx + 2, y + 10, 3, 3);
    g.restore();
    if (!b.vivo && b.muriendo > 0) {                 // al caer: se apaga en oro
      g.globalAlpha = Math.max(0, b.muriendo / 90);
      g.fillStyle = "#ffe98a";
      g.fillRect(x, y, b.w, b.h);
      g.globalAlpha = 1;
    }
  }

  /* ============================================================
     3. LA MADRE TELARAÑA (saltos, hilos, crías y telarañas)
     ============================================================ */
  const MATRIARCA = {
    id: "matriarca", nombre: "Madre Telaraña", nuevo: true, fases: 4,
    vida: 11, danio: 1, w: 60, h: 54, vel1: 1.0, vel3: 1.9, parar: 90,
    proyCd1: 96, proyCd3: 56, puntos: 900, color: "#d9b6ff",
    info: "4 fases · saltos, hilos, crías araña y telarañas que retienen",
    mensaje: "¡LA MADRE TELARAÑA HA CAÍDO!",
    avisos: { 2: "¡La Madre Telaraña llama a sus crías!",
              3: "¡Te envuelve en telaraña! Muévete para liberarte",
              4: "¡Salta y muerde! No deja de lanzar hilos" }
  };
  function matriarcaFase(b) {
    if (b.vida > 8) return 1;
    if (b.vida > 5) return 2;
    if (b.vida > 2) return 3;
    return 4;
  }
  // Crías araña (usa el catálogo de enemigos, sin tocarlo)
  function criar(s, M, b, n) {
    const EN = root.BOSQUE_ENEMIGOS;
    if (!EN || typeof EN.crear !== "function") return 0;
    let cuantas = 0;
    const f = Math.floor((b.y + b.h - 1) / T);
    const colBase = Math.floor((b.x + b.w / 2) / T);
    for (let i = 0; i < n && s.enemigos.length < 6; i++) {
      const c = i % 2 === 0 ? colBase - 1 : colBase + 1;
      if (!celdaPiso(s, M, c, f)) continue;
      const e = EN.crear("arana", c, f);
      if (e) {
        s.enemigos.push(e);
        cuantas++;
        M.chispa(s, e.x + e.w / 2, e.y + e.h / 2, "#d9b6ff", 10);
      }
    }
    if (cuantas) {
      M.texto(s, b.x + b.w / 2, b.y - 8, "+" + cuantas + " crías", "#d9b6ff");
      M.aviso(s, "¡La Madre Telaraña llama a sus crías!");
    }
    return cuantas;
  }
  function matriarcaPaso(s) {
    const M = motor(), b = s.jefe;
    if (!M || !b) return;
    if (!empezarPaso(s, M, b, matriarcaFase, MATRIARCA.avisos)) return;
    const obj = objetivo(s, b);

    // salto hacia el objetivo
    if (obj) {
      const dx = (obj.x + obj.w / 2) - (b.x + b.w / 2);
      b.dir = dx > 0 ? 1 : -1;
      const d = Math.abs(dx);
      if (b.saltoCd > 0) b.saltoCd--;
      if (b.saltoCd <= 0 && b.suelo && d > 110 && d < 320) {
        b.saltoCd = 130;
        b.vy = -9;
        b.vx = b.dir * 2.8;
        M.chispa(s, b.x + b.w / 2, b.y + b.h, "#e8d9ff", 6);
      } else if (b.suelo) {
        const vel = b.fase >= 3 ? MATRIARCA.vel3 : MATRIARCA.vel1;
        b.vx = d > MATRIARCA.parar ? b.dir * vel : 0;
      }
    } else if (b.suelo) b.vx = 0;
    moverJefe(s, M, b);

    // hilos (siempre)
    if (b.ataqueCd > 0) b.ataqueCd--;
    if (b.ataqueCd <= 0 && obj) {
      b.ataqueCd = b.fase >= 3 ? MATRIARCA.proyCd3 : MATRIARCA.proyCd1;
      disparar(s, b, obj, { clave: "hilo", v: 3.8, tam: 10,
                            color: "#f2ecff", altura: 0.5 });
    }

    // crías (fase 2+): 1 y en la 4 salen de dos en dos
    if (b.fase >= 2) {
      if (b.criaCd > 0) b.criaCd--;
      if (b.criaCd <= 0) { b.criaCd = 190; criar(s, M, b, b.fase >= 4 ? 2 : 1); }
    }

    // telarañas que retienen (fase 3+)
    if (b.fase >= 3 && obj) {
      if (b.telaraCd > 0) b.telaraCd--;
      if (b.telaraCd <= 0 && b.zonas.length < 2) {
        b.telaraCd = 200;
        const f = Math.floor((obj.y + obj.h + 4) / T);
        const c = Math.floor((obj.x + obj.w / 2) / T);
        if (celdaPiso(s, M, c, f)) {
          zona(s, b, c * T - 10, f * T - 4, 52, 10,
               { clave: "telaraña", reten: true, dur: 360 });
          M.aviso(s, "¡Telaraña en el suelo! Libérate moviéndote");
        } else b.telaraCd = 60;
      }
    }
    contacto(s, M, b);
  }

  function matriarcaDib(g, b) {
    const x = Math.round(b.x), y = Math.round(b.y);
    const flash = b.vivo && b.golpe > 0 && b.golpe % 4 < 2;
    const p = (c) => (flash ? "#ffffff" : c);
    const cx = Math.round(x + b.w / 2), cy = Math.round(y + b.h / 2);
    g.save();
    if (b.vivo && b.fase >= 3) {                     // aura de seda
      g.globalAlpha = 0.2 + Math.sin(b.t / 8) * 0.07;
      g.fillStyle = "#e8d9ff";
      g.fillRect(x - 5, y - 5, b.w + 10, b.h + 10);
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 4; i++) {                    // 8 patas
      const a = Math.round(Math.sin((b.t + i * 9) / 6) * 3);
      g.fillStyle = p("#3a2b4d");
      g.fillRect(x - 8 + i * 3, cy - 8 + i * 5 + a, 10, 3);
      g.fillRect(x + b.w - 2 - i * 3, cy - 8 + i * 5 - a, 10, 3);
    }
    g.fillStyle = p("#5b4a7a");                      // abdomen
    g.fillRect(cx - 16, cy - 4, 32, 22);
    g.fillStyle = p("#7a66a0");
    g.fillRect(cx - 10, cy + 2, 20, 12);
    g.fillStyle = p("#4a3a63");                      // tórax
    g.fillRect(cx - 9, y + 6, 18, 14);
    g.fillStyle = p("#d9b6ff");                      // marcas
    g.fillRect(cx - 3, cy + 4, 6, 6);
    if (b.fase >= 2) {                               // saco de huevos
      g.fillStyle = p("#efe6ff");
      g.fillRect(cx + 12, cy + 6, 10, 12);
      g.fillStyle = p("#b79fe0");
      g.fillRect(cx + 15, cy + 9, 4, 6);
    }
    g.fillStyle = flash ? "#ffffff" : "#ff5a5a";     // ojos
    g.fillRect(cx - 7, y + 10, 4, 4);
    g.fillRect(cx + 3, y + 10, 4, 4);
    g.restore();
    if (!b.vivo && b.muriendo > 0) {
      g.globalAlpha = Math.max(0, b.muriendo / 90);
      g.fillStyle = "#ffe98a";
      g.fillRect(x, y, b.w, b.h);
      g.globalAlpha = 1;
    }
  }

  /* ============================================================
     4. EL COLOSO DE ROCA (ondas, fragmentos y embestida)
     ============================================================ */
  const COLOSO = {
    id: "coloso", nombre: "Coloso de Roca", nuevo: true, fases: 4,
    vida: 15, danio: 2, w: 72, h: 88, vel1: 0.5, vel3: 1.1, parar: 150,
    proyCd1: 120, proyCd3: 70, puntos: 1200, color: "#e0b070",
    info: "4 fases · ondas de golpe, fragmentos con parábola y embestida rocosa",
    mensaje: "¡EL COLOSO DE ROCA SE HA HECHO ASTILLAS!",
    avisos: { 2: "¡El Coloso de Roca lanza fragmentos!",
              3: "¡Embiste como una avalancha! Aguanta el embestón",
              4: "¡Lluvia de fragmentos! Muévete" }
  };
  function colosoFase(b) {
    if (b.vida > 11) return 1;
    if (b.vida > 7) return 2;
    if (b.vida > 3) return 3;
    return 4;
  }
  function colosoPaso(s) {
    const M = motor(), b = s.jefe;
    if (!M || !b) return;
    if (!empezarPaso(s, M, b, colosoFase, COLOSO.avisos)) return;
    const obj = objetivo(s, b);

    // embestida (fase 3+): mientras carga es DURÍSIMO (invulnerable)
    if (b.cargando > 0) {
      b.cargando--;
      b.vx = b.dir * 4.6;
      if (b.cargando % 6 === 0) {
        b.sacudida = 4;
        M.chispa(s, b.x + b.w / 2, b.y + b.h - 6, "#e0b070", 5);
      }
    } else {
      if (b.fase >= 3 && obj) {
        if (b.cargaCd > 0) b.cargaCd--;
        const dx = Math.abs((obj.x + obj.w / 2) - (b.x + b.w / 2));
        if (b.cargaCd <= 0 && dx < 320 && dx > 70) {
          b.cargando = 50; b.cargaCd = 230; b.sacudida = 5;
          M.aviso(s, "¡El Coloso embiste! Aguanta el embestón");
        }
      }
      if (b.cargando > 0) b.vx = b.dir * 4.6;       // frame de arranque
      else perseguir(s, M, b, COLOSO);
    }
    moverJefe(s, M, b);

    // golpe de tierra: ondas hacia los dos lados (fase 1 en adelante)
    if (b.ondaCd > 0) b.ondaCd--;
    if (b.ondaCd <= 0 && obj) {
      b.ondaCd = b.fase >= 3 ? 96 : 140;
      b.sacudida = 5;
      M.aviso(s, "¡El Coloso golpea el suelo!");
      for (const dir of [-1, 1]) {
        s.proyJefe.push({ x: b.x + b.w / 2 + dir * (b.w / 2) - 8, y: b.y + b.h - 18,
                          w: 16, h: 16, vx: dir * 3.6, vy: 0, vida: 150, t: 0,
                          danio: b.danio, clave: "onda", color: "#e0b070",
                          gravedad: 0 });
        b.disparos++;
      }
      M.chispa(s, b.x + b.w / 2, b.y + b.h - 6, "#e0b070", 12);
    }

    // fragmentos con parábola (fase 2+)
    if (b.fase >= 2 && obj) {
      if (b.fragCd > 0) b.fragCd--;
      if (b.fragCd <= 0) {
        b.fragCd = b.fase >= 4 ? 90 : 140;
        disparar(s, b, obj, { clave: "fragmento", v: 3.6, tam: 14,
                              color: "#c9a06a", gravedad: 0.2,
                              altura: 0.15, centro: true });
      }
    }

    // lluvia de fragmentos (fase 4)
    if (b.fase >= 4 && obj) {
      if (b.lluviaCd > 0) b.lluviaCd--;
      if (b.lluviaCd <= 0) {
        b.lluviaCd = 150;
        for (let i = 0; i < 3; i++) {
          const px = obj.x + obj.w / 2 + (i - 1) * 46;
          s.proyJefe.push({ x: px, y: Math.max(8, obj.y - 230 - i * 26),
                            w: 14, h: 14, vx: 0, vy: 1.4, vida: 300, t: 0,
                            danio: b.danio, clave: "fragmento", color: "#c9a06a",
                            gravedad: 0.16 });
          b.disparos++;
        }
        M.aviso(s, "¡Lluvia de fragmentos! Muévete");
      }
    }
    contacto(s, M, b);
  }

  function colosoDib(g, b) {
    const x = Math.round(b.x), y = Math.round(b.y);
    const flash = b.vivo && b.golpe > 0 && b.golpe % 4 < 2;
    const p = (c) => (flash ? "#ffffff" : c);
    const tem = b.cargando > 0 ? Math.round(Math.sin(b.t / 2) * 3) : 0;
    const cx = Math.round(x + b.w / 2) + tem;
    g.save();
    if (b.vivo && b.fase >= 3) {                     // grietas al rojo vivo
      g.globalAlpha = 0.18 + Math.sin(b.t / 7) * 0.07;
      g.fillStyle = "#ff9a4d";
      g.fillRect(x - 5, y - 5, b.w + 10, b.h + 10);
      g.globalAlpha = 1;
    }
    g.fillStyle = p("#6f6459");                      // piernas
    g.fillRect(cx - 22, y + b.h - 24, 18, 24);
    g.fillRect(cx + 4, y + b.h - 24, 18, 24);
    g.fillStyle = p("#8a7d6e");                      // cuerpo (roca)
    g.fillRect(cx - 28, y + 16, 56, b.h - 42);
    g.fillStyle = p("#79705f");
    g.fillRect(cx - 24, y + 22, 48, b.h - 54);
    g.fillStyle = p("#a3957f");                      // hombros
    g.fillRect(cx - 34, y + 18, 12, 26);
    g.fillRect(cx + 22, y + 18, 12, 26);
    g.fillStyle = p("#5d5449");                      // grietas
    g.fillRect(cx - 8, y + 26, 4, 20);
    g.fillRect(cx + 10, y + 40, 4, 14);
    if (b.fase >= 3) {                               // brillo interior
      g.fillStyle = flash ? "#ffffff" : "#ff9a4d";
      g.fillRect(cx - 6, y + 30, 3, 12);
      g.fillRect(cx + 11, y + 44, 3, 8);
    }
    g.fillStyle = p("#6f6459");                      // cabeza
    g.fillRect(cx - 14, y, 28, 18);
    g.fillStyle = flash ? "#ffffff" : (b.fase >= 3 ? "#ff9a4d" : "#ffd23f");
    g.fillRect(cx - 9, y + 6, 5, 5);
    g.fillRect(cx + 4, y + 6, 5, 5);
    g.restore();
    if (!b.vivo && b.muriendo > 0) {
      g.globalAlpha = Math.max(0, b.muriendo / 90);
      g.fillStyle = "#ffe98a";
      g.fillRect(x, y, b.w, b.h);
      g.globalAlpha = 1;
    }
  }

  /* ============================================================
     5. EL FÉNIX DE CENIZAS (vuelo, picado, ascuas y renacer)
     ============================================================ */
  const FENIX = {
    id: "fenix", nombre: "Fénix de Cenizas", nuevo: true, fases: 4,
    vida: 9, danio: 1, w: 52, h: 60, puntos: 1000, color: "#ffb347",
    info: "4 fases · vuelo, picado, ascuas y renacimiento (una sola vez)",
    mensaje: "¡EL FÉNIX SE APAGA POR ÚLTIMA VEZ!",
    avisos: { 2: "¡El Fénix lanza picados desde el aire!",
              3: "¡Arde más fuerte! Cuidado con las brasas",
              4: "¡ASCUAS! Caen desde arriba, muévete" }
  };
  function fenixFase(b) {
    if (b.renacido) return 4;                        // tras renacer: fase final
    if (b.vida > 7) return 1;
    if (b.vida > 4) return 2;
    if (b.vida > 1) return 3;
    return 4;
  }
  function fenixDanar(s, n, dir, tipo) {
    const M = motor(), b = s.jefe;
    if (!M || !b || !b.vivo || b.combinado > 0) return false;
    b.vida = Math.max(0, b.vida - n);
    b.golpe = 10;
    M.chispa(s, b.x + b.w / 2, b.y + 30, "#fff3c4", 8);
    M.texto(s, b.x + b.w / 2, b.y - 6, "-" + n, "#ffd23f");
    if (b.vida <= 0 && !b.renacido) {                // RENACE una sola vez
      b.renacido = true;
      b.vida = 3;
      b.sacudida = 5;
      M.chispa(s, b.x + b.w / 2, b.y + b.h / 2, "#ffb347", 30);
      M.chispa(s, b.x + b.w / 2, b.y + b.h / 2, "#ffe98a", 20);
      M.texto(s, b.x + b.w / 2, b.y - 14, "¡RENACE!", "#ffb347");
      M.aviso(s, "¡El Fénix renace de las cenizas! Ya no podrá volver a caer");
      return true;
    }
    if (b.vida <= 0) { matarComun(s, M, b, FENIX); return true; }
    if (b.fase !== fenixFase(b)) b.fasePrev = 0;
    return true;
  }
  function fenixPaso(s) {
    const M = motor(), b = s.jefe;
    if (!M || !b) return;
    if (!empezarPaso(s, M, b, fenixFase, FENIX.avisos)) return;
    const obj = objetivo(s, b);

    // vuelo: revolotea o picada sobre el objetivo
    if (obj) {
      const dx = (obj.x + obj.w / 2) - (b.x + b.w / 2);
      b.dir = dx > 0 ? 1 : -1;
      if (b.picado > 0) {
        b.picado--;
        b.vx = b.dir * 4.6;
        b.vy = 3.4;                                 // cae encima
        if (b.picado === 0) b.vy = -2.5;            // se recupera
        if (b.picado % 7 === 0) M.chispa(s, b.x + b.w / 2, b.y + b.h, "#ffb347", 4);
      } else {
        if (b.picadoCd > 0) b.picadoCd--;
        const dxA = Math.abs(dx), dy = (obj.y + obj.h / 2) - (b.y + b.h / 2);
        if (b.fase >= 2 && b.picadoCd <= 0 && dxA < 240 && dy > 40) {
          b.picado = 42; b.picadoCd = 200;
          M.aviso(s, "¡El Fénix lanza un picado!");
        } else {
          const vel = b.fase >= 3 ? 1.7 : 1.0;
          b.vx = dxA > 150 ? b.dir * vel : 0;
          // plana por ENCIMA del objetivo: la gravedad que añade
          // moverY se compensa con este vy (va y viene suave)
          b.vy = Math.max(-2.6, Math.min(2.6,
                   ((obj.y - 70) - b.y) * 0.08 + Math.sin(b.t / 26) * 0.9));
        }
      }
    } else {
      b.vx = 0;
      b.vy = Math.max(-2, Math.min(2,
               (b.y0 - b.y) * 0.06 + Math.sin(b.t / 26) * 0.9));
    }
    moverJefe(s, M, b);

    // plumas de fuego
    if (b.ataqueCd > 0) b.ataqueCd--;
    if (b.ataqueCd <= 0 && obj) {
      b.ataqueCd = b.fase >= 3 ? 66 : 104;
      const n = b.fase === 4 ? 2 : 1;
      for (let i = 0; i < n; i++)
        disparar(s, b, obj, { clave: "pluma", v: 3.6, tam: 10,
                              color: "#ffb347", altura: 0.5,
                              desvio: (i - (n - 1) / 2) * 0.22 });
    }

    // ascuas que caen (fase 4; deriva determinista, sin random)
    if (b.fase >= 4 && obj) {
      if (b.ascuaCd > 0) b.ascuaCd--;
      if (b.ascuaCd <= 0) {
        b.ascuaCd = 120;
        for (let i = 0; i < 3; i++) {
          const px = obj.x + obj.w / 2 + (i - 1) * 54;
          s.proyJefe.push({ x: px, y: Math.max(8, obj.y - 220 - i * 30),
                            w: 10, h: 10,
                            vx: (((b.t + i * 7) % 10) - 5) * 0.12, vy: 1.2,
                            vida: 300, t: 0, danio: b.danio,
                            clave: "ascua", color: "#ff8a3c", gravedad: 0.1 });
          b.disparos++;
        }
        M.aviso(s, "¡Caen ascuas! Muévete");
      }
    }
    contacto(s, M, b);
  }

  function fenixDib(g, b) {
    const x = Math.round(b.x), y = Math.round(b.y);
    const flash = b.vivo && b.golpe > 0 && b.golpe % 4 < 2;
    const p = (c) => (flash ? "#ffffff" : c);
    const cx = Math.round(x + b.w / 2), cy = Math.round(y + b.h / 2);
    const ala = Math.round(Math.sin(b.t / 5) * 6);   // aleteo
    g.save();
    if (b.vivo && (b.fase >= 3 || b.renacido)) {     // aura de brasa
      g.globalAlpha = 0.22 + Math.sin(b.t / 6) * 0.08;
      g.fillStyle = b.renacido ? "#ffd23f" : "#ff8a3c";
      g.fillRect(x - 6, y - 6, b.w + 12, b.h + 12);
      g.globalAlpha = 1;
    }
    g.fillStyle = p("#ff8a3c");                      // alas
    g.fillRect(cx - 30, cy - 10 + ala, 24, 8);
    g.fillRect(cx + 6, cy - 10 - ala, 24, 8);
    g.fillStyle = p("#ffb347");
    g.fillRect(cx - 26, cy - 2 + ala, 18, 7);
    g.fillRect(cx + 8, cy - 2 - ala, 18, 7);
    g.fillStyle = p("#ff8a3c");                      // cola de fuego
    g.fillRect(cx - 6, cy + 12, 12, 14);
    g.fillStyle = p("#ffd23f");
    g.fillRect(cx - 4, cy + 14, 8, 12);
    g.fillStyle = p("#ffb347");                      // cuerpo
    g.fillRect(cx - 11, cy - 12, 22, 26);
    g.fillStyle = p("#ffe98a");
    g.fillRect(cx - 7, cy - 8, 14, 16);
    g.fillStyle = p("#ff8a3c");                      // cabeza y pico
    g.fillRect(cx - 7, cy - 20, 14, 10);
    g.fillStyle = p("#ffd23f");
    g.fillRect(cx + (b.dir > 0 ? 6 : -10), cy - 17, 4, 4);
    g.fillStyle = flash ? "#ffffff" : "#5a1f12";     // ojo
    g.fillRect(cx + (b.dir > 0 ? 1 : -5), cy - 18, 3, 3);
    g.restore();
    if (!b.vivo && b.muriendo > 0) {
      g.globalAlpha = Math.max(0, b.muriendo / 90);
      g.fillStyle = "#ffe98a";
      g.fillRect(x, y, b.w, b.h);
      g.globalAlpha = 1;
    }
  }

  /* ============================================================
     6. DIBUJO DE ATAQUES Y ZONAS (compartido por los 4)
     ============================================================ */
  function dibProyComun(g, p) {
    const x = Math.round(p.x), y = Math.round(p.y);
    const k = p.clave;
    if (k === "hielo") {
      g.fillStyle = "rgba(168,230,255,.45)";
      g.fillRect(x - 2, y - 2, p.w + 4, p.h + 4);
      g.fillStyle = "#7fc4e8"; g.fillRect(x + 2, y, p.w - 4, p.h);
      g.fillStyle = "#e9f7ff"; g.fillRect(x + Math.round(p.w / 2) - 2, y + 2, 4, 4);
      return true;
    }
    if (k === "hilo") {
      g.fillStyle = "#f2ecff"; g.fillRect(x, y + Math.round(p.h / 2) - 1, p.w, 3);
      g.fillStyle = "rgba(242,236,255,.5)"; g.fillRect(x - 4, y + Math.round(p.h / 2), 4, 2);
      return true;
    }
    if (k === "fragmento") {
      g.fillStyle = "#8a6a3a"; g.fillRect(x, y, p.w, p.h);
      g.fillStyle = "#c9a06a"; g.fillRect(x + 2, y + 2, p.w - 4, p.h - 5);
      g.fillStyle = "#6e5230";
      g.fillRect(x + 3, y + 5, 3, 3);
      g.fillRect(x + p.w - 6, y + p.h - 7, 3, 3);
      return true;
    }
    if (k === "onda") {
      g.fillStyle = "rgba(224,176,112,.55)"; g.fillRect(x, y + 6, p.w, p.h - 6);
      g.fillStyle = "#e0b070"; g.fillRect(x + 2, y + 2, p.w - 4, 7);
      g.fillStyle = "#f6dfc0"; g.fillRect(x + 5, y, p.w - 10, 3);
      return true;
    }
    if (k === "pluma") {
      g.fillStyle = "#ffb347"; g.fillRect(x + 2, y, 4, p.h);
      g.fillStyle = "#ffe98a"; g.fillRect(x, y + 2, 3, p.h - 4);
      g.fillStyle = "rgba(255,138,60,.5)"; g.fillRect(x - 3, y + 3, 3, 3);
      return true;
    }
    if (k === "ascua") {
      g.fillStyle = "rgba(255,138,60,.4)"; g.fillRect(x - 2, y - 2, p.w + 4, p.h + 4);
      g.fillStyle = "#ff8a3c"; g.fillRect(x, y, p.w, p.h);
      g.fillStyle = "#ffe98a"; g.fillRect(x + 2, y + 2, Math.max(2, p.w - 4), Math.max(2, p.h - 4));
      return true;
    }
    return false;
  }

  function dibZonaComun(g, z) {
    const x = Math.round(z.x), y = Math.round(z.y);
    const nueva = z.t < 26;
    if (z.clave === "charco") {
      g.fillStyle = nueva ? "rgba(191,233,255,.75)" : "rgba(159,216,255,.55)";
      g.fillRect(x, y, z.w, z.h);
      g.fillStyle = "rgba(233,247,255,.9)";
      for (let i = 4; i < z.w - 4; i += 14)
        g.fillRect(x + i, y + 3 + (((z.t + i) % 6 < 3) ? 0 : 2), 5, 2);
      return true;
    }
    if (z.clave === "telaraña") {
      g.fillStyle = nueva ? "rgba(255,255,255,.85)" : "rgba(242,236,255,.7)";
      g.fillRect(x, y + z.h - 3, z.w, 3);
      for (let i = 0; i < z.w; i += 10) {
        g.fillRect(x + i, y, 2, z.h);
        g.fillRect(x + i - 3, y + Math.round(z.h / 2) - 1, 8, 2);
      }
      return true;
    }
    return false;
  }

  /* ============================================================
     7. REGISTRO EN LA ARQUITECTURA UNIVERSAL (bosque-jefe.js)
     ============================================================ */
  const NUEVOS = {
    escarcha: {
      id: "escarcha",
      nombre: ESCARCHA.nombre, nuevo: true, fases: 4, info: ESCARCHA.info,
      puntos: ESCARCHA.puntos, color: ESCARCHA.color, mensaje: ESCARCHA.mensaje,
      stats: { vida: ESCARCHA.vida, danio: ESCARCHA.danio, w: ESCARCHA.w, h: ESCARCHA.h },
      crear(c, f) {
        const b = base("escarcha", ESCARCHA, c, f);
        b.cargando = 0; b.cargaCd = 120; b.charcoCd = 90;
        return b;
      },
      faseDe: escarchaFase, paso: escarchaPaso,
      danar(s, n, dir, tipo) {
        return danarComun(s, n, tipo, { faseDe: escarchaFase, puntos: ESCARCHA.puntos,
                                        color: ESCARCHA.color, mensaje: ESCARCHA.mensaje });
      },
      proyectil(s, b) { return proyectilComun(s, b, NUEVOS.escarcha.danar); },
      dib: escarchaDib, dibProy: dibProyComun, dibZona: dibZonaComun
    },
    matriarca: {
      id: "matriarca",
      nombre: MATRIARCA.nombre, nuevo: true, fases: 4, info: MATRIARCA.info,
      puntos: MATRIARCA.puntos, color: MATRIARCA.color, mensaje: MATRIARCA.mensaje,
      stats: { vida: MATRIARCA.vida, danio: MATRIARCA.danio, w: MATRIARCA.w, h: MATRIARCA.h },
      crear(c, f) {
        const b = base("matriarca", MATRIARCA, c, f);
        b.criaCd = 90; b.saltoCd = 60; b.telaraCd = 150;
        return b;
      },
      faseDe: matriarcaFase, paso: matriarcaPaso,
      danar(s, n, dir, tipo) {
        return danarComun(s, n, tipo, { faseDe: matriarcaFase, puntos: MATRIARCA.puntos,
                                        color: MATRIARCA.color, mensaje: MATRIARCA.mensaje });
      },
      proyectil(s, b) { return proyectilComun(s, b, NUEVOS.matriarca.danar); },
      dib: matriarcaDib, dibProy: dibProyComun, dibZona: dibZonaComun
    },
    coloso: {
      id: "coloso",
      nombre: COLOSO.nombre, nuevo: true, fases: 4, info: COLOSO.info,
      puntos: COLOSO.puntos, color: COLOSO.color, mensaje: COLOSO.mensaje,
      stats: { vida: COLOSO.vida, danio: COLOSO.danio, w: COLOSO.w, h: COLOSO.h },
      crear(c, f) {
        const b = base("coloso", COLOSO, c, f);
        b.cargando = 0; b.cargaCd = 160; b.ondaCd = 60;
        b.fragCd = 80; b.lluviaCd = 120;
        return b;
      },
      faseDe: colosoFase, paso: colosoPaso,
      // Mientras embiste es invulnerable: hay que golpearlo al pasar.
      danar(s, n, dir, tipo) {
        return danarComun(s, n, tipo, {
          faseDe: colosoFase, puntos: COLOSO.puntos, color: COLOSO.color,
          mensaje: COLOSO.mensaje,
          invulnerable: (b) => b.cargando > 0,
          avisoInv: "¡La roca resiste cuando embiste! Golpea cuando pase"
        });
      },
      proyectil(s, b) { return proyectilComun(s, b, NUEVOS.coloso.danar); },
      dib: colosoDib, dibProy: dibProyComun, dibZona: dibZonaComun
    },
    fenix: {
      id: "fenix",
      nombre: FENIX.nombre, nuevo: true, fases: 4, info: FENIX.info,
      puntos: FENIX.puntos, color: FENIX.color, mensaje: FENIX.mensaje,
      stats: { vida: FENIX.vida, danio: FENIX.danio, w: FENIX.w, h: FENIX.h },
      crear(c, f) {
        const b = base("fenix", FENIX, c, f);
        b.renacido = false; b.picado = 0; b.picadoCd = 120; b.ascuaCd = 100;
        return b;
      },
      faseDe: fenixFase, paso: fenixPaso, danar: fenixDanar,
      proyectil(s, b) { return proyectilComun(s, b, fenixDanar); },
      dib: fenixDib, dibProy: dibProyComun, dibZona: dibZonaComun
    }
  };

  const CLAVES = ["escarcha", "matriarca", "coloso", "fenix"];

  // Se registra al cargar (bosque-jefe.js ya está, ver index.html).
  function registrar() {
    const JEFE = root.BOSQUE_JEFE;
    if (!JEFE || typeof JEFE.registrar !== "function") return 0;
    let n = 0;
    for (const k of CLAVES) if (JEFE.registrar(NUEVOS[k])) n++;
    return n;
  }
  registrar();

  root.BOSQUE_JEFES_NUEVOS = {
    NUEVOS, CLAVES, registrar,
    _internos: { base, objetivo, disparar, actualizarProy, zona, actualizarZonas,
                 contacto, celdaPiso, matarComun, danarComun, proyectilComun,
                 perseguir, empezarPaso, criar, dibProyComun, dibZonaComun }
  };

  if (typeof module !== "undefined" && module.exports)
    module.exports = root.BOSQUE_JEFES_NUEVOS;
})(typeof window !== "undefined" ? window : globalThis);
