/* ============================================================
   NUESTRO BOSQUE — ETAPA 4: ENEMIGOS (catálogo y comportamiento)
   ------------------------------------------------------------
   Los cinco enemigos del pliego (§11), con sus stats, su IA,
   su animación de daño, su muerte y su pequeña recompensa:

     1  Espíritu     vaga lentamente y flota (no pisa el suelo)
     2  Hongo        salta cuando te acercas
     3  Lobo mágico  persigue al personaje más cercano
     4  Sombra       aparece y desaparece (y se materializa a tu espalda)
     5  Guardián     el más fuerte: mucha vida y 2 corazones de daño

   Lógica pura, SIN DOM: se puede probar en Node (module.exports).
   El "mundo" (colisiones, física de tiles y avisos) lo presta
   bosque-motor.js a través de window.BOSQUE_MOTOR, que se pide
   en cada llamada porque este archivo se carga antes que él.

   Símbolos del mapa: 1 2 3 4 5 en la fila donde se pisa el suelo.
   El dibujo está en bosque-juego.js (dibujarEnemigo).
   ============================================================ */
(function (root) {
  "use strict";

  const T = 32;

  /* ============================================================
     1. CATÁLOGO (pliego §11: vida, comportamiento, daño)
     ============================================================ */
  const TIPOS = {
    espiritu: {
      nombre: "Espíritu", vida: 2, danio: 1, w: 22, h: 28,
      flota: true, vel: 0.7, patrulla: 70, color: "#9fe8ff"
    },
    hongo: {
      nombre: "Hongo", vida: 2, danio: 1, w: 26, h: 26,
      vel: 0, salto: 9.5, alcance: 130, espera: 34, color: "#ff7a7a"
    },
    lobo: {
      nombre: "Lobo mágico", vida: 3, danio: 1, w: 36, h: 26,
      vel: 1.9, patrulla: 64, alcance: 240, salto: 10, color: "#9aa3c7"
    },
    sombra: {
      nombre: "Sombra", vida: 2, danio: 1, w: 24, h: 34,
      flota: true, oculto: 96, visible: 150, distancia: 118, color: "#5b3fa8"
    },
    guardian: {
      nombre: "Guardián", vida: 6, danio: 2, w: 34, h: 46,
      vel: 0.85, patrulla: 56, alcance: 180, salto: 9.5, color: "#8fa37a"
    }
  };

  // El mapa usa los dígitos 1..5 (ver config.js → bosque.escenaPrueba)
  const SIMBOLO = { "1": "espiritu", "2": "hongo", "3": "lobo", "4": "sombra", "5": "guardian" };

  function motor() { return root.BOSQUE_MOTOR; }

  /* ============================================================
     2. UTILIDADES DE COLISIÓN (usan las del motor)
     ============================================================ */
  // ¿Hay suelo un poco más allá en la dirección `dir`? (para no caerse)
  function haySuelo(M, s, e, dir) {
    const c = Math.floor((e.x + (dir > 0 ? e.w + 6 : -6)) / T);
    const f = Math.floor((e.y + e.h + 6) / T);
    return M.solido(s, c, f);
  }

  // ¿Hay un muro delante a la altura del pecho?
  function hayMuro(M, s, e, dir) {
    const c = Math.floor((e.x + (dir > 0 ? e.w + 4 : -4)) / T);
    const f = Math.floor((e.y + e.h - 10) / T);
    return M.solido(s, c, f);
  }

  // ¿Se puede ocupar esta caja sin meterte dentro de un bloque?
  function cajaLibre(M, s, x, y, w, h) {
    const c0 = Math.floor(x / T), c1 = Math.floor((x + w - 0.01) / T);
    const f0 = Math.floor(y / T), f1 = Math.floor((y + h - 0.01) / T);
    for (let f = f0; f <= f1; f++)
      for (let c = c0; c <= c1; c++) if (M.solido(s, c, f)) return false;
    return true;
  }

  // Personaje vivo más cerca (los incapacitados ya no son objetivo)
  function objetivo(s, e, alcance) {
    let mejor = null, mejorD = Infinity;
    for (const q of [s.j, s.p]) {
      if (!q || q.incapacitado) continue;
      const dx = (q.x + q.w / 2) - (e.x + e.w / 2);
      const dy = (q.y + q.h / 2) - (e.y + e.h / 2);
      const d2 = dx * dx + dy * dy;
      if (d2 < mejorD) { mejorD = d2; mejor = q; }
    }
    if (!mejor) return null;
    if (alcance > 0 && Math.sqrt(mejorD) > alcance) return null;
    return mejor;
  }

  /* ============================================================
     3. CREAR UN ENEMIGO (a partir de su símbolo en el mapa)
     ============================================================ */
  function crear(tipo, c, f) {
    const d = TIPOS[tipo] || TIPOS.espiritu;
    const x = c * T + (T - d.w) / 2;
    const y = (f + 1) * T - d.h;
    return {
      tipo, nombre: d.nombre, x, y, x0: x, y0: y, w: d.w, h: d.h,
      vx: 0, vy: 0, suelo: true, dir: (c % 2 ? -1 : 1),
      vida: d.vida, vidaMax: d.vida, danio: d.danio,
      vivo: true, visible: tipo !== "sombra",   // la sombra empieza oculta
      golpe: 0, golpeCd: 0, muriendo: 0, espera: 0, ciclo: 0,
      fase: (c * 7 + f * 13) % 60, col: c, fila: f
    };
  }

  /* ============================================================
     4. COMPORTAMIENTOS (uno por enemigo)
     ============================================================ */

  // Espíritu: flota, va y viene sin pisar el suelo y se mece.
  function espiritu(M, s, e, d) {
    if (e.x < e.x0 - d.patrulla) e.dir = 1;
    if (e.x + e.w > e.x0 + d.patrulla) e.dir = -1;
    const nx = e.x + e.dir * d.vel;
    if (cajaLibre(M, s, nx, e.y, e.w, e.h)) e.x = nx; else e.dir *= -1;
    e.y = e.y0 + Math.sin((s.tiempo + e.fase) / 18) * 5;
  }

  // Hongo: quieto, y cuando alguien se acerca da un salto hacia él.
  function hongo(M, s, e, d, obj) {
    const cerca = obj &&
      Math.abs((obj.x + obj.w / 2) - (e.x + e.w / 2)) < d.alcance &&
      Math.abs((obj.y + obj.h / 2) - (e.y + e.h / 2)) < 74;

    if (e.espera > 0) e.espera--;
    if (e.suelo) {
      e.vx = 0;
      if (cerca && e.espera <= 0 && haySuelo(M, s, e, e.dir)) {
        const dx = (obj.x + obj.w / 2) - (e.x + e.w / 2);
        e.dir = dx > 0 ? 1 : -1;
        if (haySuelo(M, s, e, e.dir)) {
          e.vy = -d.salto; e.vx = e.dir * 1.7; e.suelo = false;
          e.espera = d.espera;
        }
      } else if (!cerca) {
        // mira hacia el personaje cuando está en calma
        if (obj) { const dx = (obj.x + obj.w / 2) - (e.x + e.w / 2); e.dir = dx > 0 ? 1 : -1; }
      }
    } else {
      e.vx = e.dir * 1.7;                       // mantiene el impulso en el aire
    }
    moverY(M, s, e);
    moverX(M, s, e);
  }

  // Lobo mágico y Guardián: patrullan y persiguen (el lobo, más lejos).
  function terrestre(M, s, e, d, obj) {
    const persigue = obj && Math.abs((obj.x + obj.w / 2) - (e.x + e.w / 2)) < d.alcance &&
                     Math.abs((obj.y + obj.h / 2) - (e.y + e.h / 2)) < 78;

    if (persigue) {
      const dx = (obj.x + obj.w / 2) - (e.x + e.w / 2);
      e.dir = dx > 0 ? 1 : -1;
      e.vx = e.dir * d.vel;
    } else {
      if (e.x < e.x0 - d.patrulla) e.dir = 1;
      if (e.x + e.w > e.x0 + d.patrulla) e.dir = -1;
      e.vx = e.dir * d.vel * 0.55;
    }

    // no se tira al vacío y no insiste contra un muro
    if (e.suelo && !haySuelo(M, s, e, e.dir)) { e.vx = 0; e.dir *= -1; }
    const antes = e.x;
    moverX(M, s, e);
    if (e.vx !== 0 && Math.abs(e.x - antes) < 0.05) { e.dir *= -1; if (e.espera <= 0) e.espera = 10; }

    // salto: por muro o para alcanzar al que persigue
    if (e.suelo && e.espera <= 0) {
      const arriba = persigue && obj.y + obj.h < e.y - 16 &&
                     Math.abs((obj.x + obj.w / 2) - (e.x + e.w / 2)) < 140;
      if (hayMuro(M, s, e, e.dir) || arriba) e.vy = -(d.salto || 9);
    }
    if (e.espera > 0) e.espera--;
    moverY(M, s, e);
  }

  // Sombra: se desmaterializa y vuelve a aparecer junto a quien esté viva.
  function sombra(M, s, e, d) {
    e.ciclo++;
    const periodo = d.oculto + d.visible;
    const dentro = e.ciclo % periodo;
    const oculta = dentro < d.oculto;

    if (oculta && e.visible) {
      e.visible = false;
      M.chispa(s, e.x + e.w / 2, e.y + e.h / 2, "#5b3fa8", 8);
    } else if (!oculta && !e.visible) {
      aparecer(M, s, e, d);
      e.visible = true;
      M.chispa(s, e.x + e.w / 2, e.y + e.h / 2, "#c9a7ff", 12);
      M.aviso(s, "¡Una sombra se ha materializado a tu espalda!");
    }
    if (e.visible) e.y = e.y0 + Math.sin((s.tiempo + e.fase) / 16) * 3;
  }

  function aparecer(M, s, e, d) {
    const obj = objetivo(s, e, 0);
    if (!obj) return;                                   // nadie vivo: donde estaba
    if (e.ciclo <= d.oculto) return;                    // la primera vez, en su sitio
    const cerca = obj.x + obj.w / 2;
    const lados = [obj.dir > 0 ? 1 : -1, obj.dir > 0 ? -1 : 1];
    for (const lado of lados) {
      const nx = cerca + lado * d.distancia - e.w / 2;
      if (nx < 0 || nx + e.w > s.cols * T) continue;
      if (!cajaLibre(M, s, nx, e.y, e.w, e.h)) continue;
      e.x = nx; e.x0 = nx - d.distancia; return;
    }
  }

  function moverX(M, s, e) { M.moverX(s, e, false); }
  function moverY(M, s, e) { M.moverY(s, e); }

  /* ============================================================
     5. UN PASO DE ENEMIGO
     ============================================================ */
  // Comportamiento por tipo. Los cinco originales mantienen su
  // dispatch de siempre: espíritu/hongo/sombra con su función y
  // TODO lo demás a `terrestre` (así siguen el lobo y el
  // guardián). La FASE 2.5 registra aquí los diez enemigos
  // nuevos con registrarIA() sin tocar ni una línea suya.
  const IAS = { espiritu, hongo, sombra };

  function registrarIA(tipo, fn) {
    if (!tipo || typeof fn !== "function") return false;
    IAS[tipo] = fn;
    return true;
  }

  function paso(s, e) {
    const M = motor();
    if (!M) return;
    if (!e.vivo) { if (e.muriendo > 0) e.muriendo--; return; }

    e.t++;
    if (e.golpe > 0) e.golpe--;
    if (e.golpeCd > 0) e.golpeCd--;

    const d = TIPOS[e.tipo];
    if (!d) return;
    // Alcance efectivo: si el editor lo sobrescribió en la ficha del
    // enemigo, manda él; sin sobrescribir, el del catálogo (el de
    // siempre: los cinco originales no cambian ni un bit).
    const alcance = (typeof e.alcance === "number" && isFinite(e.alcance))
      ? e.alcance : (d.alcance || 0);
    const obj = objetivo(s, e, alcance);

    (IAS[e.tipo] || terrestre)(M, s, e, d, obj);

    // si por lo que sea acaba fuera del mapa, vuelve a su sitio
    // (ETAPA 9: el mapa puede tener más de 13 filas → s.filas)
    if (e.y > s.filas * T + 80 || e.x < -60 || e.x > s.cols * T + 60) {
      e.x = e.x0; e.y = e.y0; e.vx = 0; e.vy = 0; e.suelo = true;
    }
  }

  /* ============================================================
     6. DAÑO, MUERTE Y RECOMPENSA
     ============================================================ */
  // Devuelve true si el golpe lo mata. `dir` es la dirección del ataque.
  function danar(s, e, n, dir) {
    const M = motor();
    if (!M || !e || !e.vivo) return false;

    e.vida = Math.max(0, e.vida - n);
    e.golpe = 10;                                     // parpadeo de impacto
    M.chispa(s, e.x + e.w / 2, e.y + e.h / 2, "#fff3c4", 6);
    M.texto(s, e.x + e.w / 2, e.y - 4, "-" + n, "#ffd23f");

    if (e.vida > 0) return false;

    // ---- muerte (pliego §11) ----
    e.vivo = false;
    e.muriendo = 26;
    e.visible = true;
    s.enemigosMuertos++;
    M.chispa(s, e.x + e.w / 2, e.y + e.h / 2, "#c9a7ff", 16);
    M.aviso(s, "¡" + e.nombre + " derrotado!");
    M.soltarRecompensa(s, e.x + e.w / 2, e.y + e.h / 2);   // pequeña recompensa
    // ETAPA 5: al final, para que el aviso del COMBO x2, x3… sea el que se vea
    if (M.abatido) M.abatido(s, e);
    return true;
  }

  root.BOSQUE_ENEMIGOS = {
    TIPOS, SIMBOLO, crear, paso, danar, registrarIA,
    nombre: (tipo) => (TIPOS[tipo] ? TIPOS[tipo].nombre : tipo),
    // para Node (pruebas sin navegador)
    _internos: { espiritu, hongo, terrestre, sombra, objetivo, haySuelo, cajaLibre, hayMuro }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = root.BOSQUE_ENEMIGOS;
})(typeof window !== "undefined" ? window : globalThis);
