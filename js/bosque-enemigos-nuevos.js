/* ============================================================
   NUESTRO BOSQUE — FASE 2.5: 10 ENEMIGOS NUEVOS
   ------------------------------------------------------------
   Catálogo (NUEVOS) + IA de los diez enemigos nuevos. NO se
   amplía la paleta de 35 símbolos: en el editor se eligen con la
   propiedad «Tipo de enemigo» (subtipo) del objeto y el motor
   los crea con EN.crear(tipo, col, fila) al aplicar el modelo
   (ver bosque-motor.js → aplicarObjetos). Los mapas antiguos, 
   sin subtipo, siguen saliendo idénticos.

   Orden de carga: DESPUÉS de bosque-enemigos.js (que aporta
   EN.TIPOS, EN.registrarIA y los internos de colisión).

   Las 10 IA solo usan el motor por contrato:
     M.solido · M.moverX · M.moverY · M.chispa · M.aviso ·
     M.texto · M.danarJugador
   (por eso se pueden probar con un motor falso, sin DOM).

   Cada enemigo conserva sus stats, su hitbox y su dibujo
   propios; los 5 originales y sus 25 skins no se tocan.
   ============================================================ */
(function (root) {
  "use strict";

  const T = 32;

  /* ============================================================
     1. CATÁLOGO (vida, daño, hitbox, velocidad y comportamiento)
     ============================================================ */
  const NUEVOS = {
    arana:      { nombre: "Araña",       vida: 2, danio: 1, w: 26, h: 18, vel: 2.6,
                  patrulla: 64, alcance: 130, color: "#6b4a2f", comp: "emboscada" },
    murcielago: { nombre: "Murciélago",  vida: 1, danio: 1, w: 24, h: 18, vel: 1.5,
                  patrulla: 44, alcance: 150, color: "#7b4fa8", comp: "vuela en óvalo y picado" },
    erizo:      { nombre: "Erizo",       vida: 4, danio: 2, w: 26, h: 24, vel: 1.1, salto: 7.5,
                  alcance: 90, color: "#c9a06a", comp: "rebota sin parar" },
    ballestero: { nombre: "Ballestero",  vida: 3, danio: 1, w: 28, h: 30, vel: 0,
                  alcance: 240, color: "#8a6b3f", comp: "tirador con línea de visión" },
    espectro:   { nombre: "Espectro",    vida: 2, danio: 1, w: 24, h: 32, vel: 1.2,
                  alcance: 0, color: "#bfe9ff", comp: "atraviesa muros" },
    cangrejo:   { nombre: "Cangrejo",    vida: 3, danio: 1, w: 32, h: 22, vel: 1.9,
                  patrulla: 56, alcance: 140, color: "#d4574a", comp: "retrocede" },
    avispa:     { nombre: "Avispa",      vida: 1, danio: 1, w: 20, h: 18, vel: 2.2,
                  alcance: 170, color: "#f2c53d", comp: "zigzag errático" },
    toro:       { nombre: "Toro",        vida: 5, danio: 2, w: 40, h: 30, vel: 0.7,
                  patrulla: 72, alcance: 210, color: "#8c5a3c", comp: "embestida en ráfagas" },
    anima:      { nombre: "Ánima",       vida: 2, danio: 1, w: 22, h: 26, vel: 1.6,
                  radio: 58, alcance: 0, color: "#cfd8ff", comp: "orbita al personaje" },
    seta:       { nombre: "Seta",        vida: 3, danio: 1, w: 28, h: 24, vel: 0.8,
                  patrulla: 48, radio: 96, alcance: 0, color: "#8effa1", comp: "cura a sus aliados" }
  };

  const CLAVES = Object.keys(NUEVOS);

  // Comportamiento para el inspector (los 5 originales, por su texto)
  const BASE = {
    espiritu: "vuela y se mece", hongo: "salta cuando te acercas",
    lobo: "persigue al más cercano", sombra: "aparece a tu espalda",
    guardian: "persigue y golpea duro"
  };

  function comportamiento(tipo) {
    if (NUEVOS[tipo]) return NUEVOS[tipo].comp;
    return BASE[tipo] || "";
  }

  /* ============================================================
     2. AUXILIARES (los internos los presta bosque-enemigos.js)
     ============================================================ */
  function U() { const E = root.BOSQUE_ENEMIGOS; return (E && E._internos) || {}; }

  // Velocidad/alcance efectivos: si el editor los sobreescribió
  // en la ficha del enemigo, mandan ellos (los originales siguen
  // con su valor de catálogo: sin override no cambian nada).
  function vel(e, d) {
    return (e && typeof e.vel === "number" && isFinite(e.vel)) ? e.vel : d.vel;
  }
  function alc(e, d) {
    const a = (e && typeof e.alcance === "number" && isFinite(e.alcance)) ? e.alcance
                                                                  : (d.alcance || 0);
    return a;
  }

  function moverX(M, s, e) { M.moverX(s, e, false); }
  function moverY(M, s, e) { M.moverY(s, e); }

  function dxDe(obj, e) { return obj ? (obj.x + obj.w / 2) - (e.x + e.w / 2) : null; }
  function dyDe(obj, e) { return obj ? (obj.y + obj.h / 2) - (e.y + e.h / 2) : null; }

  // ¿Está el personaje a la vista, dentro de `r` px y a menos de
  // `alto` px de altura? (el disparo y la embestida lo usan)
  function alVista(obj, e, r, alto) {
    if (!obj) return false;
    const dx = dxDe(obj, e), dy = dyDe(obj, e);
    return Math.abs(dx) <= r && Math.abs(dy) <= (alto || 80);
  }

  // ¿Hay línea de visión libre de bloques hasta el personaje?
  function hayVista(M, s, e, obj) {
    if (!obj) return false;
    const x1 = e.x + e.w / 2, y1 = e.y + e.h / 2;
    const x2 = obj.x + obj.w / 2, y2 = obj.y + obj.h / 2;
    const dist = Math.hypot(x2 - x1, y2 - y1) || 1;
    const pasos = Math.max(1, Math.ceil(dist / 10));
    for (let i = 1; i < pasos; i++) {
      const x = x1 + (x2 - x1) * i / pasos, y = y1 + (y2 - y1) * i / pasos;
      if (M.solido(s, Math.floor(x / T), Math.floor(y / T))) return false;
    }
    return true;
  }

  // Patrulla alrededor de la celda de origen (no se cae al vacío)
  function patrulla(M, s, e, d, k) {
    const U2 = U();
    if (e.x < e.x0 - d.patrulla) e.dir = 1;
    if (e.x + e.w > e.x0 + d.patrulla) e.dir = -1;
    e.vx = e.dir * vel(e, d) * (k === undefined ? 0.45 : k);
    if (e.suelo && !U2.haySuelo(M, s, e, e.dir)) { e.vx = 0; e.dir *= -1; }
  }

  /* ============================================================
     3. LAS 10 IA
     ============================================================ */

  // Araña: patrulla despacio y cuando alguien se acerca lanza una
  // EMBESTIDA corta (ráfaga) y después descansa.
  function arana(M, s, e, d, obj) {
    const U2 = U();
    if (e.espera > 0) e.espera--;
    const cerca = alVista(obj, e, alc(e, d), 80);

    if (cerca && e.espera <= 0 && e.ciclo <= 0) {
      e.ciclo = 22;
      M.aviso(s, "¡La araña embiste!");
    }

    if (e.ciclo > 0) {                                  // ráfaga
      e.ciclo--;
      const dx = dxDe(obj, e);
      if (dx !== null) e.dir = dx > 0 ? 1 : -1;
      e.vx = e.dir * vel(e, d);
      if (e.ciclo === 0) e.espera = 55;
      if (e.suelo && !U2.haySuelo(M, s, e, e.dir)) {
        e.vx = 0; e.ciclo = 0; e.espera = 45;           // se para en el borde
      }
    } else if (cerca) {
      const dx = dxDe(obj, e);
      e.dir = dx > 0 ? 1 : -1;
      e.vx = e.dir * vel(e, d) * 0.3;
      if (e.suelo && !U2.haySuelo(M, s, e, e.dir)) { e.vx = 0; e.dir *= -1; }
    } else {
      patrulla(M, s, e, d);
    }

    moverX(M, s, e);
    moverY(M, s, e);
  }

  // Murciélago: vuela sin gravedad en un óvalo alrededor de su
  // sitio y, si alguien pasa cerca, PICADO contra él.
  function murcielago(M, s, e, d, obj) {
    const U2 = U();
    const dx = dxDe(obj, e), dy = dyDe(obj, e);

    if (e.ciclo > 0) {                                  // picado
      e.ciclo--;
      const n = Math.hypot(dx || 0, dy || 0) || 1;
      const px = e.x + (dx / n) * vel(e, d) * 2.2;
      const py = e.y + (dy / n) * vel(e, d) * 2.2;
      // eje a eje: si un eje está bloqueado, el otro sigue
      let movio = false;
      if (U2.cajaLibre(M, s, px, e.y, e.w, e.h)) { e.x = px; movio = true; }
      if (U2.cajaLibre(M, s, e.x, py, e.w, e.h)) { e.y = py; movio = true; }
      if (!movio) e.ciclo = 0;
      if (dx !== null && dx !== 0) e.dir = dx > 0 ? 1 : -1;
      e.vx = 0; e.vy = 0;
      return;
    }
    if (e.espera > 0) e.espera--;
    if (obj && e.espera <= 0 && Math.abs(dx) <= alc(e, d) && Math.abs(dy) < 60) {
      e.ciclo = 24; e.espera = 70;                      // ¡picado!
      M.chispa(s, e.x + e.w / 2, e.y + e.h / 2, "#c9a7ff", 6);
      return;
    }

    e.ang = (e.ang || 0) + 1;
    const a = e.ang / 24;
    const tx = e.x0 + Math.cos(a) * d.patrulla;
    const ty = e.y0 + Math.sin(a) * 14;
    const ddx = tx - e.x, ddy = ty - e.y;
    const n = Math.hypot(ddx, ddy) || 1;
    const px = e.x + (ddx / n) * vel(e, d);
    const py = e.y + (ddy / n) * vel(e, d);
    if (U2.cajaLibre(M, s, px, e.y, e.w, e.h)) e.x = px;
    if (U2.cajaLibre(M, s, e.x, py, e.w, e.h)) e.y = py;
    if (ddx !== 0) e.dir = ddx > 0 ? 1 : -1;
    e.vx = 0; e.vy = 0;
  }

  // Erizo: no descansa: rebota cada vez que pisa el suelo y va
  // girando hacia quien tenga cerca.
  function erizo(M, s, e, d, obj) {
    const dx = dxDe(obj, e);
    if (obj && Math.abs(dx) <= alc(e, d)) e.dir = dx > 0 ? 1 : -1;

    if (e.suelo) { e.vy = -(d.salto || 7.5); e.suelo = false; }
    e.vx = e.dir * vel(e, d);

    const antes = e.x;
    moverX(M, s, e);
    if (Math.abs(e.x - antes) < 0.05 && e.vx !== 0) { e.dir *= -1; e.vx = e.dir * vel(e, d); }
    moverY(M, s, e);
  }

  // Ballestero: no se mueve; solo dispara cuando tiene línea de
  // visión y está a tiro (recarga de 70 pasos).
  function ballestero(M, s, e, d, obj) {
    const dx = dxDe(obj, e);
    if (dx !== null) e.dir = dx > 0 ? 1 : -1;
    if (e.espera > 0) e.espera--;
    if (e.ciclo > 0) e.ciclo--;

    if (obj && e.espera <= 0 && Math.abs(dx) <= alc(e, d) && hayVista(M, s, e, obj)) {
      e.espera = 70;
      e.ciclo = 8;
      M.chispa(s, e.x + e.w / 2 + e.dir * 14, e.y + e.h / 2, "#ffd9a0", 8);
      M.texto(s, e.x + e.w / 2, e.y - 6, "¡Zas!", "#ffd9a0");
      M.danarJugador(s, obj, e);
    }
    e.vx = 0;
    moverY(M, s, e);                                   // solo gravedad
  }

  // Espectro: no le importan los muros: va en línea recta hacia
  // el personaje más cercano (y deja estela al pasar).
  function espectro(M, s, e, d, obj) {
    const tx = obj ? obj.x + obj.w / 2 - e.w / 2 : e.x0;
    const ty = obj ? obj.y + obj.h / 2 - e.h / 2 : e.y0;
    const ddx = tx - e.x, ddy = ty - e.y;
    const n = Math.hypot(ddx, ddy);
    if (n > 1) {
      e.x += (ddx / n) * vel(e, d);
      e.y += (ddy / n) * vel(e, d);
      e.dir = ddx > 0 ? 1 : -1;
    }
    e.vx = 0; e.vy = 0;
    e.ang = (e.ang || 0) + 1;
    if (e.ang % 30 === 0) M.chispa(s, e.x + e.w / 2, e.y + e.h / 2, "#bfe9ff", 5);
  }

  // Cangrejo: camina hacia ti… pero si te acercas mucho se
  // RETROCEDE (a doble velocidad) para no ser alcanzado.
  function cangrejo(M, s, e, d, obj) {
    const U2 = U();
    const dx = dxDe(obj, e), dy = dyDe(obj, e);
    if (obj && Math.abs(dx) < 56 && Math.abs(dy) < 48) {
      e.dir = dx > 0 ? -1 : 1;                         // retrocede
      e.vx = e.dir * vel(e, d) * 1.5;
      if (e.suelo && !U2.haySuelo(M, s, e, e.dir)) { e.vx = 0; e.dir *= -1; }
    } else if (obj && Math.abs(dx) <= alc(e, d)) {
      e.dir = dx > 0 ? 1 : -1;
      e.vx = e.dir * vel(e, d) * 0.6;
      if (e.suelo && !U2.haySuelo(M, s, e, e.dir)) { e.vx = 0; e.dir *= -1; }
    } else {
      patrulla(M, s, e, d);
    }
    moverX(M, s, e);
    moverY(M, s, e);
  }

  // Avispa: sin suelo, zigzag dos frecuencias (errática) y hacia
  // quien tenga cerca; si hay muro, no se mete dentro.
  function avispa(M, s, e, d, obj) {
    const U2 = U();
    e.ang = (e.ang || 0) + 1;
    const dx = dxDe(obj, e);
    const dir = obj ? (dx > 0 ? 1 : -1) : e.dir;
    const pasoX = dir * vel(e, d) * 0.8;
    const pasoY = (Math.sin(e.ang / 3) * 1.4 + Math.sin(e.ang / 7)) * vel(e, d) * 0.6;
    if (U2.cajaLibre(M, s, e.x + pasoX, e.y, e.w, e.h)) e.x += pasoX;
    if (U2.cajaLibre(M, s, e.x, e.y + pasoY, e.w, e.h)) e.y += pasoY;
    e.dir = dir;
    e.vx = pasoX; e.vy = pasoY;
  }

  // Toro: camina muy despacio y cuando está a tiro lanza una
  // EMBESTIDA (ráfaga de 26 pasos) que se corta contra un muro.
  function toro(M, s, e, d, obj) {
    const U2 = U();
    const dx = dxDe(obj, e), dy = dyDe(obj, e);
    if (e.espera > 0) e.espera--;

    if (e.ciclo > 0) {                                  // embestida
      e.ciclo--;
      e.vx = e.dir * vel(e, d) * 3.4;
      if (e.ciclo === 0) e.espera = 60;
    } else if (e.espera <= 0 && obj && Math.abs(dx) <= alc(e, d) && Math.abs(dy) < 60) {
      e.dir = dx > 0 ? 1 : -1;
      e.ciclo = 26;
      e.vx = 0;
      M.aviso(s, "¡El toro embiste!");
    } else {
      if (obj && e.espera > 0) e.dir = dx > 0 ? 1 : -1;
      if (e.x < e.x0 - d.patrulla) e.dir = 1;
      if (e.x + e.w > e.x0 + d.patrulla) e.dir = -1;
      e.vx = e.dir * vel(e, d) * 0.35;
      if (e.suelo && !U2.haySuelo(M, s, e, e.dir)) { e.vx = 0; e.dir *= -1; }
    }

    const pretendia = Math.abs(e.vx) > 0.001;
    const antes = e.x;
    moverX(M, s, e);
    if (e.ciclo > 0 && pretendia && Math.abs(e.x - antes) < 0.05) {
      e.ciclo = 0; e.espera = 50; e.dir *= -1;          // choca y se corta
    }
    moverY(M, s, e);
  }

  // Ánima: da vueltas en círculo alrededor del personaje (a un
  // radio fijo), sin tocar nunca los muros.
  function anima(M, s, e, d, obj) {
    const U2 = U();
    const radio = d.radio || 58;
    const cx = obj ? obj.x + obj.w / 2 : e.x0;
    const cy = obj ? obj.y + obj.h / 2 : e.y0;
    e.ang = (e.ang || 0) + 1;
    const a = (e.ang + e.fase) / 26;
    const tx = cx + Math.cos(a) * radio - e.w / 2;
    // óvalo (más plano que ancho): al girar por debajo se desliza
    // sobre el suelo en vez de meterse dentro
    const ty = cy + Math.sin(a) * radio * 0.65 - e.h / 2;
    const ddx = tx - e.x, ddy = ty - e.y;
    const n = Math.hypot(ddx, ddy) || 1;
    const px = e.x + (ddx / n) * vel(e, d);
    const py = e.y + (ddy / n) * vel(e, d);
    // eje a eje: si el arco baja bajo el suelo, sigue deslizándose
    if (U2.cajaLibre(M, s, px, e.y, e.w, e.h)) e.x = px;
    if (U2.cajaLibre(M, s, e.x, py, e.w, e.h)) e.y = py;
    if (ddx !== 0) e.dir = ddx > 0 ? 1 : -1;
    e.vx = 0; e.vy = 0;
    if (e.ang % 36 === 0) M.chispa(s, e.x + e.w / 2, e.y + e.h / 2, "#ffe9a8", 5);
  }

  // Seta: patrulla muy despacio y cada 90 pasos cura 1 de vida
  // al aliado herido más cercano (no se cura a sí misma).
  function seta(M, s, e, d, obj) {
    const U2 = U();
    if (e.x < e.x0 - d.patrulla) e.dir = 1;
    if (e.x + e.w > e.x0 + d.patrulla) e.dir = -1;
    e.vx = e.dir * vel(e, d) * 0.5;
    if (e.suelo && !U2.haySuelo(M, s, e, e.dir)) { e.vx = 0; e.dir *= -1; }
    moverX(M, s, e);
    moverY(M, s, e);

    e.ciclo++;
    if (e.ciclo < 90) return;
    e.ciclo = 0;
    const radio = d.radio || 96;
    const lista = s.enemigos || [];
    for (const al of lista) {
      if (!al || al === e || !al.vivo || al.vida >= al.vidaMax) continue;
      const ddx = (al.x + al.w / 2) - (e.x + e.w / 2);
      const ddy = (al.y + al.h / 2) - (e.y + e.h / 2);
      if (Math.hypot(ddx, ddy) > radio) continue;
      al.vida = Math.min(al.vidaMax, al.vida + 1);
      M.chispa(s, al.x + al.w / 2, al.y + al.h / 2, "#8effa1", 8);
      M.texto(s, al.x + al.w / 2, al.y - 6, "+1", "#8effa1");
      break;
    }
  }

  const IAS = { arana, murcielago, erizo, ballestero, espectro,
                cangrejo, avispa, toro, anima, seta };

  /* ============================================================
     4. REGISTRO (catálogo en EN.TIPOS + IA en EN.registrarIA)
     ------------------------------------------------------------
     Se hace AL CARGAR el archivo: así un mapa (o una prueba)
     que pida un tipo nuevo lo encuentra ya catalogado.
     ============================================================ */
  const EN = root.BOSQUE_ENEMIGOS;
  if (EN && EN.TIPOS) {
    for (const k of CLAVES) EN.TIPOS[k] = Object.assign({}, NUEVOS[k]);
    if (typeof EN.registrarIA === "function")
      for (const k of CLAVES) EN.registrarIA(k, IAS[k]);
  }

  root.BOSQUE_ENEMIGOS_NUEVOS = {
    NUEVOS, CLAVES, IAS, comportamiento,
    registrar: (tipo, fn) => (typeof EN !== "undefined" && EN && EN.registrarIA
      ? EN.registrarIA(tipo, fn) : false),
    _ias: IAS
  };

  if (typeof module !== "undefined" && module.exports)
    module.exports = root.BOSQUE_ENEMIGOS_NUEVOS;
})(typeof window !== "undefined" ? window : globalThis);
