/* ============================================================
   NUESTRO BOSQUE — ETAPA 7: EL JEFE FINAL (pliego §17)
   ------------------------------------------------------------
   EL GUARDIÁN DEL CORAZÓN, con sus cuatro fases:

     FASE 1  ataques a distancia → él esquiva y ataca con la espada (J)
     FASE 2  crea raíces → la magia de Ella (Ñ) las rompe
     FASE 3  se vuelve más rápido → solo cae con ESPADA + MAGIA a la vez
     FASE FINAL  ataque combinado de los dos + animación especial

   Símbolo del mapa: J (fila donde pisa el suelo).
   Lógica pura, SIN DOM: se puede probar en Node (module.exports).
   El mundo (colisiones, física, avisos, daño) lo presta
   bosque-motor.js a través de window.BOSQUE_MOTOR, que se pide
   en cada llamada porque este archivo se carga antes que él.
   El dibujo está en bosque-juego.js (dibujarJefe, dibujarRaices…).
   ============================================================ */
(function (root) {
  "use strict";

  const T = 32;

  /* ============================================================
     1. FICHA DEL JEFE (vida, medidas y tiempos)
     ============================================================ */
  const TIPO = {
    nombre: "El Guardián del Corazón",
    vida: 10,                    // golpes que aguanta (los pares, en fase 3+)
    danio: 1,                    // corazones que quita al roce
    w: 64, h: 80,
    vel1: 0.7,                   // andar en las fases 1-2
    vel3: 1.7,                   // andar en las fases 3-4 (§17: "más rápido")
    proyCd1: 110,                // frames entre disparos (fase 1-2)
    proyCd3: 56,                 // frames entre disparos (fase 3-4)
    proyVida: 240,               // frames que vive un disparo
    proyVel: 3.2,
    raizCd: 165,                 // frames entre raíces (fase 2+)
    raizDur: 360,                // frames que dura una raíz sin romperla
    raizMax: 3                   // raíces a la vez
  };

  // Ventana para juntar ESPADA + MAGIA (fases 3 y final, §17)
  const VENTANA_PAR = 120;       // 2 segundos

  function motor() { return root.BOSQUE_MOTOR; }

  /* ============================================================
     2. CREAR EL JEFE (a partir de su J en el mapa)
     ============================================================ */
  // Crea al Guardián (símbolo J). El wrapper universal de la FASE 2.6
  // añade `jefeId` después: el JSON de esta ficha no cambia.
  function crear(c, f) {
    const x = c * T + (T - TIPO.w) / 2;
    const y = (f + 1) * T - TIPO.h;
    return {
      tipo: "jefe", nombre: TIPO.nombre,
      x, y, x0: x, y0: y, w: TIPO.w, h: TIPO.h,
      vx: 0, vy: 0, suelo: true, dir: -1,
      vida: TIPO.vida, vidaMax: TIPO.vida, danio: TIPO.danio,
      vivo: true, visible: true,
      golpe: 0, golpeCd: 0, muriendo: 0, t: 0,
      fase: 1, fasePrev: 0,
      ataqueCd: 90, raizCd: 150,
      ultTipo: "", ultT: -9999,  // último golpe recibido (para juntar los dos)
      combinado: 0,              // animación del ataque final (>0 en marcha)
      sacudida: 0,               // temblor de pantalla
      disparos: 0,               // cuántos proyectiles ha lanzado (pruebas)
      raicesCreadas: 0           // cuántas raíces ha creado (pruebas)
    };
  }

  /* ============================================================
     3. FASES (§17): según la vida que le quede
     ============================================================ */
  function faseDe(b) {
    if (b.combinado > 0) return 4;
    if (b.vida > 7) return 1;
    if (b.vida > 4) return 2;
    if (b.vida > 1) return 3;
    return 4;                     // la última vida: ataque combinado
  }

  /* ============================================================
     4. UN PASO DEL JEFE (60 por segundo)
     ============================================================ */
  function paso(s) {
    const M = motor();
    const b = s.jefe;
    if (!M || !b) return;

    b.t++;
    if (b.golpe > 0) b.golpe--;
    if (b.golpeCd > 0) b.golpeCd--;
    if (b.sacudida > 0) b.sacudida--;

    // las raíces y los disparos siguen su curso aunque el jefe esté en animación
    for (const q of [s.j, s.p]) if (q) q.retenido = false;   // se recalcula abajo
    actualizarRaices(s, M);
    actualizarProyJefe(s, M);
    if (!b.vivo) { if (b.muriendo > 0) b.muriendo--; return; }

    // ---- aviso al cambiar de fase (§17) ----
    b.fase = faseDe(b);
    if (b.fase !== b.fasePrev) {
      b.fasePrev = b.fase;
      if (b.fase === 2) M.aviso(s, "¡El Guardián crea raíces! Rómpelas con la magia de Ella (Ñ)");
      else if (b.fase === 3) M.aviso(s, "¡Se acelera! Espada (J) y magia (Ñ) a la vez para hacerle daño");
      else if (b.fase === 4) M.aviso(s, "¡ES EL MOMENTO! Ataque combinado: los dos juntos (J + Ñ)");
    }

    // ---- ataque combinado en marcha: animación especial (§17) ----
    if (b.combinado > 0) {
      b.combinado--;
      b.sacudida = 3;
      if (b.combinado % 10 === 0) {
        M.chispa(s, b.x + b.w / 2, b.y + b.h / 2, "#ffe98a", 6);
      }
      if (b.combinado === 0) matar(s, M);
      return;
    }

    // ---- a quién persigue (el más cercano de los que sigan en pie) ----
    let obj = null, mejorD = Infinity;
    for (const q of [s.j, s.p]) {
      if (!q || q.incapacitado || q.vida <= 0) continue;
      const dx = (q.x + q.w / 2) - (b.x + b.w / 2);
      const d2 = dx * dx;
      if (d2 < mejorD) { mejorD = d2; obj = q; }
    }

    // ---- movimiento (§17 fase 3: más rápido) ----
    const vel = b.fase >= 3 ? TIPO.vel3 : TIPO.vel1;
    if (obj) {
      const dx = (obj.x + obj.w / 2) - (b.x + b.w / 2);
      b.dir = dx > 0 ? 1 : -1;
      b.vx = Math.abs(dx) > 130 ? b.dir * vel : 0;   // no se pega encima
    } else b.vx = 0;
    M.moverX(s, b, false);
    M.moverY(s, b);
    if (b.y > s.filas * T + 80) { b.x = b.x0; b.y = b.y0; b.vx = 0; b.vy = 0; }

    // ---- ataques a distancia (fase 1 del pliego) ----
    if (b.ataqueCd > 0) b.ataqueCd--;
    if (b.ataqueCd <= 0 && obj) {
      b.ataqueCd = b.fase >= 3 ? TIPO.proyCd3 : TIPO.proyCd1;
      disparar(s, M, b, obj);
    }

    // ---- raíces (fase 2 del pliego) ----
    if (b.fase >= 2) {
      if (b.raizCd > 0) b.raizCd--;
      if (b.raizCd <= 0 && s.raices.length < TIPO.raizMax) {
        b.raizCd = TIPO.raizCd;
        crearRaiz(s, M, b);
        retener(s, M);                       // la recién creada ya retiene en su frame
      }
    }

    // ---- roce: el jefe también quita un corazón al tocar (§10) ----
    for (const q of [s.j, s.p]) {
      if (!q || q.incapacitado || q.vida <= 0) continue;
      if (M.solapa(b, q)) M.danarJugador(s, q, b);
    }
  }

  /* ============================================================
     5. ATAQUE A DISTANCIA (bola de oscuridad recta hacia el objetivo)
     ============================================================ */
  function disparar(s, M, b, obj) {
    const hx = b.dir > 0 ? b.x + b.w - 8 : b.x - 8;
    const hy = b.y + 34;
    const tx = obj.x + obj.w / 2, ty = obj.y + obj.h / 2;
    const dx = tx - hx, dy = ty - hy;
    const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
    const v = TIPO.proyVel;
    s.proyJefe.push({ x: hx, y: hy, w: 14, h: 14,
                      vx: (dx / d) * v, vy: (dy / d) * v,
                      vida: TIPO.proyVida, t: 0, danio: TIPO.danio });
    b.disparos++;
    M.chispa(s, hx + 7, hy + 7, "#7b2fb5", 6);
  }

  function actualizarProyJefe(s, M) {
    for (const b of s.proyJefe) {
      b.x += b.vx; b.y += b.vy; b.t++; b.vida--;
      if (b.t % 3 === 0) M.chispa(s, b.x + 7, b.y + 7, "#5a1f8a", 1);
      const c = Math.floor((b.x + b.w / 2) / T), f = Math.floor((b.y + b.h / 2) / T);
      if (c < 0 || c >= s.cols || f < 0 || f >= s.filas) { b.vida = 0; continue; }
      if (M.solido(s, c, f)) {
        b.vida = 0;
        M.chispa(s, b.x + 7, b.y + 7, "#7b2fb5", 6);
        continue;
      }
      for (const q of [s.j, s.p]) {
        if (!q || q.incapacitado || q.vida <= 0) continue;
        if (M.solapa(b, q)) { M.danarJugador(s, q, b); b.vida = 0; break; }
      }
    }
    s.proyJefe = s.proyJefe.filter((b) => b.vida > 0);
  }

  /* ============================================================
     6. RAÍCES (fase 2): retienen a quien pise encima y solo las
        rompe la magia de Ella (Ñ) — así hay que colaborar (§17)
     ============================================================ */
  function crearRaiz(s, M, b) {
    const q = s.activo === "p" ? s.p : s.j;      // al que controlas ahora
    if (!q || q.incapacitado || q.vida <= 0) return;
    const f = Math.floor((q.y + q.h + 4) / T);   // fila del suelo bajo sus pies
    if (f < 0 || f >= s.filas || !M.solido(s, Math.floor((q.x + q.w / 2) / T), f)) return;
    const desf = [0, 1, -1][b.raicesCreadas % 3];   // centrada; luego, a un lado
    const c = Math.floor((q.x + q.w / 2) / T) + desf;
    if (c < 0 || c >= s.cols) return;
    s.raices.push({ x: c * T, y: f * T - 44, w: T, h: 44,
                    vida: 1, t: 0, vidaT: TIPO.raizDur,
                    clave: "raiz" });              // FASE 2.15: elemento identificado
    b.raicesCreadas++;
    M.chispa(s, c * T + 16, f * T - 6, "#8fbf5a", 12);
    M.aviso(s, "¡Raíces! Rómpelas con la magia de Ella (Ñ)");
  }

  function actualizarRaices(s, M) {
    for (const r of s.raices) {
      r.t++; r.vidaT--;
      // la magia de Ella (proyectil Ñ) las rompe
      for (const b of s.proy) {
        if (b.vida > 0 && M.solapa(b, r)) {
          b.vida = 0; r.vida = 0;
          M.chispa(s, r.x + 16, r.y + 22, "#9fd36a", 14);
          M.texto(s, r.x + 16, r.y - 6, "¡Raíz rota!", "#9fd36a");
          M.aviso(s, "¡La magia ha roto la raíz!");
          break;
        }
      }
      if (r.vidaT <= 0) r.vida = 0;                // a los 6 s se marchita sola
    }
    s.raices = s.raices.filter((r) => r.vida > 0);
    retener(s, M);
  }

  // ¿A quién retiene cada raíz? Se recalcula cada frame (y al nacer una)
  function retener(s, M) {
    for (const r of s.raices) {
      if (r.vida <= 0) continue;
      for (const q of [s.j, s.p]) {
        if (q && !q.incapacitado && M.solapa(r, q)) q.retenido = true;
      }
    }
  }

  /* ============================================================
     7. DAÑO AL JEFE (del Guardián; los demás jefes tienen el suyo)
        `tipo` es "espada" (J de él) o "magia" (Ñ de ella).
        En fase 1 y 2 cada golpe cuenta; en la 3 y en la final
        solo cae si llegan ESPADA y MAGIA juntas (§17).
        Devuelve true si el golpe encajó (lo usan las pruebas).
     ============================================================ */
  function danar(s, n, dir, tipo) {
    const M = motor();
    const b = s.jefe;
    if (!M || !b || !b.vivo || b.combinado > 0) return false;
    b.fase = faseDe(b);

    // ---- fases 3 y FINAL: hace falta el par espada + magia ----
    if (b.fase >= 3) {
      const antes = b.ultTipo, t0 = b.ultT;
      b.ultTipo = tipo; b.ultT = b.t;
      const par = (tipo === "espada" && antes === "magia" && b.t - t0 <= VENTANA_PAR) ||
                  (tipo === "magia" && antes === "espada" && b.t - t0 <= VENTANA_PAR);
      if (!par) {
        b.golpe = 8;
        M.chispa(s, b.x + b.w / 2, b.y + 30, "#9fd3ff", 6);
        M.texto(s, b.x + b.w / 2, b.y - 6, "¡Resiste!", "#9fd3ff");
        M.aviso(s, b.fase === 4
          ? "¡El Guardián aguanta! Ataque combinado: J + Ñ a la vez"
          : "¡Resiste! Golpead con espada (J) y magia (Ñ) juntos");
        return false;
      }
      if (b.fase === 4) {                          // FASE FINAL (§17)
        b.combinado = 110;                         // animación especial
        b.sacudida = 3;                            // el temblor empieza ya mismo
        b.ultTipo = ""; b.ultT = -9999;
        M.aviso(s, "¡ATAQUE COMBINADO! ¡Los dos juntos!");
        M.chispa(s, b.x + b.w / 2, b.y + b.h / 2, "#ffe98a", 24);
        return true;
      }
    }

    // ---- daño normal (fases 1 y 2, y el par de la fase 3) ----
    b.vida = Math.max(0, b.vida - n);
    b.ultTipo = ""; b.ultT = -9999;                // empieza otra vez la cuenta
    b.golpe = 10;
    M.chispa(s, b.x + b.w / 2, b.y + 30, "#fff3c4", 8);
    M.texto(s, b.x + b.w / 2, b.y - 6, "-" + n, "#ffd23f");
    if (b.vida <= 0) { matar(s, M); return true; }
    if (b.fase !== faseDe(b)) b.fasePrev = 0;      // para que avise de la nueva fase
    return true;
  }

  // El proyectil de Ella también le da (y consume el proyectil)
  function proyectil(s, b) {
    const M = motor();
    if (!M || !s.jefe || !s.jefe.vivo) return false;
    if (!M.solapa(b, s.jefe)) return false;
    danar(s, 1, b.vx > 0 ? 1 : -1, "magia");
    return true;
  }

  /* ============================================================
     8. MUERTE DEL JEFE → se gana el nivel y empieza la escena final
     ============================================================ */
  function matar(s, M) {
    const b = s.jefe;
    b.vivo = false;
    b.muriendo = 90;
    b.combinado = 0;
    b.vx = 0; b.vy = 0;
    M.puntos(s, 1000, b.x + b.w / 2, b.y - 10);    // recompensa del jefe
    M.chispa(s, b.x + b.w / 2, b.y + b.h / 2, "#ffe98a", 40);
    M.chispa(s, b.x + b.w / 2, b.y + b.h / 2, "#c9a7ff", 30);
    M.aviso(s, "¡EL GUARDIÁN DEL CORAZÓN HA CAÍDO!");
    s.ganado = true;                               // §17: escena final
  }

  /* ============================================================
     9. ARQUITECTURA UNIVERSAL DE JEFES (FASE 2.6)
     ------------------------------------------------------------
     Cualquier módulo registra su jefe con `registrar({id, …})` y
     las funciones públicas dejan de mirar solo al Guardián: crean,
     actualizan, dañan y dibujan al que corresponda según
     `b.jefeId`. Si no hay registro (o el jefe no lo tiene) sigue
     mandando el Guardián → mapas antiguos y pruebas de la ETAPA 7
     intactos. Los 4 jefes nuevos viven en bosque-jefes-nuevos.js.
     ============================================================ */
  const JEFES = Object.create(null);

  // Valida la forma mínima: id + funciones de ciclo obligatorias.
  function registrar(def) {
    if (!def || typeof def.id !== "string" || !def.id) return null;
    if (typeof def.crear !== "function" || typeof def.paso !== "function" ||
        typeof def.faseDe !== "function") return null;
    JEFES[def.id] = def;
    return def;
  }

  // Definición que manda para una entidad (siempre hay una).
  function de(b) {
    if (b && typeof b.jefeId === "string" && JEFES[b.jefeId]) return JEFES[b.jefeId];
    return JEFES.guardian || null;
  }

  function claves() { return Object.keys(JEFES); }

  // ---- despacho universal (mismas firmas de siempre) ----
  function crearUniversal(c, f, subtipo) {
    const def = (typeof subtipo === "string" && JEFES[subtipo]) || JEFES.guardian;
    if (!def) return null;
    const b = def.crear(c, f);
    if (b) b.jefeId = def.id;
    return b;
  }
  function pasoUniversal(s) {
    const def = de(s && s.jefe);
    if (def) def.paso(s);
  }
  function danarUniversal(s, n, dir, tipo) {
    const def = de(s && s.jefe);
    return !!(def && typeof def.danar === "function" && def.danar(s, n, dir, tipo));
  }
  function proyectilUniversal(s, b) {
    const def = de(s && s.jefe);
    return !!(def && typeof def.proyectil === "function" && def.proyectil(s, b));
  }
  function faseDeUniversal(b) {
    const def = de(b);
    return def ? def.faseDe(b) : 1;
  }

  // ---- dibujo por jefe (bosque-skins.js los usa como respaldo) ----
  function dib(g, b) {
    const def = de(b);
    return !!(def && typeof def.dib === "function" && def.dib(g, b));
  }
  function dibProy(g, p, s) {
    const def = de(s && s.jefe);
    return !!(def && typeof def.dibProy === "function" && def.dibProy(g, p, s));
  }
  function dibZona(g, z, s) {
    const def = de(s && s.jefe);
    return !!(def && typeof def.dibZona === "function" && def.dibZona(g, z, s));
  }

  /* ============================================================
     ELEMENTOS ESPECIALES DEL GUARDIÁN (FASE 2.15)
     ------------------------------------------------------------
     Son los MISMOS dibujos que pinta bosque-juego.js en partida
     (bola de oscuridad en `dibujarProyJefe` y raíz en
     `dibujarRaices`); viven aquí como entrada `dibProy`/`dibZona`
     para que el catálogo del editor pueda previsualizarlos sin
     crear un catálogo paralelo. En partida no cambia nada: los
     proyectiles del Guardián no llevan `clave` y el motor sigue
     pintándolos con el mismo código de siempre.
     ============================================================ */
  function dibBola(g, p) {
    const cx = Math.round(p.x + p.w / 2), cy = Math.round(p.y + p.h / 2);
    g.fillStyle = "rgba(123,47,181,.45)";
    g.fillRect(cx - 9, cy - 9, 18, 18);
    g.fillStyle = "#3d1160";
    g.fillRect(cx - 6, cy - 6, 12, 12);
    g.fillStyle = "#d9b6ff";
    g.fillRect(cx - 2, cy - 2, 4, 4);
    return true;
  }
  function dibRaiz(g, z) {
    const x = Math.round(z.x), y = Math.round(z.y);
    const nace = z.t < 26;                          // recién salida: brilla
    g.fillStyle = nace ? "#8fbf5a" : "#5d4326";
    for (let i = 0; i < 4; i++) {                   // cuatro gajos que suben
      const alto = z.h - (i % 2) * 8;
      g.fillRect(x + 3 + i * 8, y + z.h - alto, 5, alto);
    }
    g.fillStyle = "#7fbf4f";                        // brotes verdes
    g.fillRect(x + 4, y + 6, 6, 6);
    g.fillRect(x + 20, y + 2, 6, 6);
    if (nace) {                                     // aviso al nacer
      g.fillStyle = "rgba(159,211,106,.5)";
      g.fillRect(x - 2, y - 5, z.w + 4, 4);
    }
    return true;
  }

  // El Guardián es la entrada «de fábrica» (idéntico a siempre).
  registrar({
    id: "guardian", nombre: TIPO.nombre, nuevo: false, fases: 4,
    TIPO,
    info: "4 fases · bolas de oscuridad, raíces y ataque combinado",
    crear, faseDe, paso, danar, proyectil,
    dibProy: dibBola, dibZona: dibRaiz            // FASE 2.15 (vista previa)
  });

  root.BOSQUE_JEFE = {
    TIPO, VENTANA_PAR, JEFES, registrar, de, claves,
    crear: crearUniversal, paso: pasoUniversal, danar: danarUniversal,
    proyectil: proyectilUniversal, faseDe: faseDeUniversal,
    dib, dibProy, dibZona,
    _internos: { disparar, crearRaiz, actualizarRaices, actualizarProyJefe, matar }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = root.BOSQUE_JEFE;
})(typeof window !== "undefined" ? window : globalThis);
