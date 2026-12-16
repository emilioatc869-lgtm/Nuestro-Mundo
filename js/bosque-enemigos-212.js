/* ============================================================
   NUESTRO BOSQUE — FASE 2.12.3: CINCO ENEMIGOS NUEVOS
   ------------------------------------------------------------
   Catálogo (NUEVOS) + IA de cinco enemigos más, con identidad
   propia (no son recoloreos: cada uno se mueve a su manera).

     grillo    salta hacia ti y vuelve a patrullar
     espora    estalla en área y se recupera despacio
     boyano    embiste con fuerza y descansa largo
     culebra   persigue acelerando con línea de visión
     lechuza   patrulla volando y cae en picado

   NO se amplía la paleta de 35 símbolos: se eligen con la
   propiedad «Tipo de enemigo» (subtipo), igual que los diez
   de la FASE 2.5. Los mapas antiguos salen idénticos.

   PROPIEDADES CON LÍMITES (FASE 2.12.3): además de las cuatro
   numéricas del inspector (vida, daño, velocidad y alcance),
   estos cinco leen parámetros propios que el inspector del
   catálogo permite guardar en el objeto y que el motor aplica
   RECORTRÁNDOLOS a su rango (AVANZ):

     ataque     cadencia del salto/embestida   (frames)
     recup      recuperación tras el ataque    (frames)
     patrulla   recorrido de patrulla          (px)
     reaccion   distancia de reacción          (px)
     variante   apariencia/variante del dibujo (0-3)

   Orden de carga: DESPUÉS de bosque-enemigos.js (que aporta
   EN.TIPOS, EN.registrarIA y sus internos).
   ============================================================ */
(function (root) {
  "use strict";

  const T = 32;

  /* ============================================================
     1. CATÁLOGO (stats, hitbox, comportamiento y límites)
     ============================================================ */
  const NUEVOS = {
    grillo:   { nombre: "Grillo",      vida: 1, danio: 1, w: 22, h: 16, vel: 2.4, salto: 9,
                patrulla: 84, alcance: 150, espera: 46, color: "#7ec850",
                comp: "salta hacia ti y vuelve a patrullar" },
    espora:   { nombre: "Espora",      vida: 3, danio: 2, w: 26, h: 26, vel: 0, salto: 0,
                patrulla: 0, alcance: 110, espera: 110, color: "#b48cff",
                comp: "estalla en área y se recupera despacio" },
    boyano:   { nombre: "Boyano",      vida: 7, danio: 2, w: 38, h: 34, vel: 0.7, salto: 0,
                patrulla: 44, alcance: 170, espera: 70, color: "#5f7d4a",
                comp: "embiste y descansa" },
    culebra:  { nombre: "Culebra",     vida: 3, danio: 1, w: 44, h: 16, vel: 1.2, salto: 0,
                patrulla: 120, alcance: 260, espera: 40, color: "#4fa86b",
                comp: "persigue acelerando con línea de visión" },
    lechuza:  { nombre: "Lechuza",     vida: 2, danio: 1, w: 26, h: 24, vel: 1.6, salto: 0,
                patrulla: 96, alcance: 200, espera: 80, color: "#c9b8ff",
                comp: "patrulla volando y da picados" }
  };

  const CLAVES = Object.keys(NUEVOS);

  /* Parámetros avanzados con LÍMITE (el motor recorta a [min,max]).
     `def` es el valor por defecto cuando el objeto no lo trae. */
  const AVANZ = {
    ataque:   { n: "Ataque (cadencia, frames)", min: 0,  max: 240, paso: 1,  def: 40 },
    recup:    { n: "Recuperación (frames)",     min: 0,  max: 300, paso: 1,  def: 70 },
    patrulla: { n: "Patrullaje (px)",           min: 0,  max: 400, paso: 4,  def: 64 },
    reaccion: { n: "Reacción (px)",             min: 0,  max: 600, paso: 10, def: 150 },
    variante: { n: "Apariencia / variante",     min: 0,  max: 3,   paso: 1,  def: 0 }
  };

  function comportamiento(tipo) {
    return NUEVOS[tipo] ? NUEVOS[tipo].comp : "";
  }

  /* ============================================================
     2. AUXILIARES (los internos los presta bosque-enemigos.js)
     ============================================================ */
  function U() { const E = root.BOSQUE_ENEMIGOS; return (E && E._internos) || {}; }

  // Valor efectivo: manda el guardado en el objeto si existe,
  // después el de la ficha del catálogo y por último el defecto.
  function par(e, d, k) {
    if (e && typeof e[k] === "number" && isFinite(e[k])) return e[k];
    if (d && typeof d[k] === "number" && isFinite(d[k])) return d[k];
    return AVANZ[k] ? AVANZ[k].def : 0;
  }
  function vel(e, d) {
    return (e && typeof e.vel === "number" && isFinite(e.vel)) ? e.vel : (d.vel || 0);
  }
  function moverX(M, s, e) { M.moverX(s, e, false); }
  function moverY(M, s, e) { M.moverY(s, e); }
  function dxDe(obj, e) { return obj ? (obj.x + obj.w / 2) - (e.x + e.w / 2) : null; }
  function dyDe(obj, e) { return obj ? (obj.y + obj.h / 2) - (e.y + e.h / 2) : null; }
  function alVista(obj, e, r, alto) {
    if (!obj) return false;
    return Math.abs(dxDe(obj, e)) <= r && Math.abs(dyDe(obj, e)) <= (alto || 80);
  }
  // ¿Hay línea de visión libre de bloques hasta el personaje?
  function hayVista(M, s, e, obj) {
    if (!obj || !M || typeof M.solido !== "function") return false;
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
  // Patrulla alrededor de la celda de origen (sin caerse al vacío)
  function patrullar(M, s, e, d, k) {
    const U2 = U();
    const rec = par(e, d, "patrulla");
    if (e.x < e.x0 - rec) e.dir = 1;
    if (e.x + e.w > e.x0 + rec) e.dir = -1;
    e.vx = e.dir * vel(e, d) * (k === undefined ? 0.5 : k);
    if (e.suelo && U2.haySuelo && !U2.haySuelo(M, s, e, e.dir)) { e.vx = 0; e.dir *= -1; }
  }

  /* ============================================================
     3. LAS 5 IA (contrato del motor: M.solido · M.moverX ·
        M.moverY · M.chispa · M.aviso · M.texto · M.danarJugador)
     ============================================================ */

  // GRILLO: patrulla ágil y, si te acercas, da un SALTO hacia ti
  // (con su cadencia: después no vuelve a saltar hasta recuperar).
  function grillo(M, s, e, d, obj) {
    const U2 = U();
    const alc = par(e, d, "reaccion");
    if (e.espera > 0) e.espera--;
    const cerca = alVista(obj, e, alc, 84);

    if (e.suelo) {
      if (!cerca) {
        patrullar(M, s, e, d, 0.75);
      } else {
        e.vx = 0;
        const dx = dxDe(obj, e);
        if (dx !== null) e.dir = dx > 0 ? 1 : -1;
        if (e.espera <= 0 && U2.haySuelo && U2.haySuelo(M, s, e, e.dir)) {
          e.vy = -(d.salto || 9);
          e.vx = e.dir * (vel(e, d) + 0.9);
          e.suelo = false;
          e.espera = par(e, d, "ataque");
        }
      }
    } else {
      e.vx = e.dir * Math.max(1.4, Math.abs(e.vx) * 0.98);
    }
    moverY(M, s, e);
    moverX(M, s, e);
  }

  // ESPORA: quieta; cuando alguien entra en su radio se infla y
  // ESTALLA (daño de área) y después tarda en recuperarse.
  function espora(M, s, e, d, obj) {
    e.vx = 0;
    if (e.espera > 0) e.espera--;
    const radio = par(e, d, "reaccion");
    const dx = dxDe(obj, e), dy = dyDe(obj, e);
    const cerca = obj && dx !== null && Math.hypot(dx, dy) <= radio;

    if (cerca && e.espera <= 0 && e.ciclo <= 0) {
      e.ciclo = 26;
      M.aviso(s, "¡La espora estalla!");
    }
    if (e.ciclo > 0) {
      e.ciclo--;
      if (e.ciclo === 20) {                             // el estallido
        M.chispa(s, e.x + e.w / 2, e.y + e.h / 2, "#e6d4ff", 20);
        M.texto(s, e.x + e.w / 2, e.y - 6, "¡Pum!", "#d9b6ff");
        const dx2 = dxDe(obj, e), dy2 = dyDe(obj, e);
        if (obj && dx2 !== null && Math.hypot(dx2, dy2) <= radio + 18)
          M.danarJugador(s, obj, e);
      }
      if (e.ciclo === 0) e.espera = par(e, d, "recup");
    }
    moverY(M, s, e);                                   // solo la gravedad
  }

  // BOYANO: patrulla despacio; si te ve, embiste con fuerza y
  // luego DESCANSA (su recuperación es larga).
  function boyano(M, s, e, d, obj) {
    const U2 = U();
    if (e.espera > 0) e.espera--;
    const cerca = alVista(obj, e, par(e, d, "reaccion"), 96);

    if (cerca && e.espera <= 0 && e.ciclo <= 0) {
      e.ciclo = par(e, d, "ataque");
      M.aviso(s, "¡El boyano embiste!");
    }
    if (e.ciclo > 0) {
      e.ciclo--;
      const dx = dxDe(obj, e);
      if (dx !== null && e.ciclo > 6) e.dir = dx > 0 ? 1 : -1;
      e.vx = e.dir * vel(e, d) * 2.1;
      if (e.ciclo === 0) e.espera = par(e, d, "recup");
      if (e.suelo && U2.haySuelo && !U2.haySuelo(M, s, e, e.dir)) {
        e.vx = 0; e.ciclo = 0; e.espera = Math.max(30, par(e, d, "recup") * 0.6);
      }
    } else {
      patrullar(M, s, e, d, 0.45);
    }
    moverY(M, s, e);
    moverX(M, s, e);
  }

  // CULEBRA: patrulla mucho; si hay LÍNEA DE VISIÓN persigue
  // acelerando y, al perderla, vuelve a su recorrido.
  function culebra(M, s, e, d, obj) {
    const U2 = U();
    const alc = par(e, d, "reaccion");
    const ve = vel(e, d);
    const dx = dxDe(obj, e);
    const veLa = obj && dx !== null && Math.abs(dx) <= alc &&
                 Math.abs(dyDe(obj, e)) <= 70 && hayVista(M, s, e, obj);

    if (veLa) {
      e.dir = dx > 0 ? 1 : -1;
      e.acel = Math.min(1, (e.acel || 0) + 0.05);       // acelera al perseguir
      e.vx = e.dir * ve * (1 + e.acel);
    } else {
      e.acel = 0;
      patrullar(M, s, e, d, 0.55);
    }
    if (e.suelo && U2.haySuelo && !U2.haySuelo(M, s, e, e.dir)) { e.vx = 0; e.dir *= -1; }
    moverY(M, s, e);
    moverX(M, s, e);
  }

  // LECHUZA: planea en su recorrido y, si pasas por debajo,
  // CAE EN PICADO y luego vuelve a su altura.
  function lechuza(M, s, e, d, obj) {
    const alc = par(e, d, "reaccion");

    if (e.ciclo > 0) {                                  // picado
      e.ciclo--;
      e.x += e.dir * 1.4;
      moverX(M, s, e);
      const abajo = Math.floor((e.y + e.h + 2) / T), izq = Math.floor((e.x + 2) / T),
            der = Math.floor((e.x + e.w - 2) / T);
      const tope = (M.solido(s, izq, abajo) || M.solido(s, der, abajo)) || e.ciclo === 0;
      if (tope) { e.ciclo = 0; e.espera = par(e, d, "recup"); }
      else e.y += 4.2;
      return;
    }
    if (e.espera > 0) {                                // se recupera: sube
      e.espera--;
      if (e.y > e.y0) e.y = Math.max(e.y0, e.y - 2.4);
      else if (e.y < e.y0) e.y = Math.min(e.y0, e.y + 2.4);
      return;
    }
    // planeo: va y viene sobre su celda de origen
    if (e.x < e.x0 - par(e, d, "patrulla")) e.dir = 1;
    if (e.x + e.w > e.x0 + par(e, d, "patrulla")) e.dir = -1;
    e.x += e.dir * vel(e, d);
    moverX(M, s, e);
    e.y = e.y0 + Math.sin((s.tiempo + e.fase) / 14) * 6;

    const dx = dxDe(obj, e);
    if (obj && dx !== null && Math.abs(dx) <= alc && obj.y > e.y + 8 &&
        Math.abs(dyDe(obj, e)) <= 140) {
      e.ciclo = 30;
      e.dir = dx > 0 ? 1 : -1;
      M.aviso(s, "¡La lechuza cae en picado!");
    }
  }

  const IAS = { grillo, espora, boyano, culebra, lechuza };

  /* ============================================================
     4. PROPIEDADES AVANZADAS CON LÍMITES
     ------------------------------------------------------------
     El motor llama a aplicar(en, p) al construir el nivel: aquí
     se guardan en la ficha del enemigo RECORTRÁNDOLOS a su
     rango (si el número no es válido, no se toca nada).
     ============================================================ */
  function aplicar(en, p) {
    if (!en || !p) return 0;
    let n = 0;
    for (const k in AVANZ) {
      const v = p[k];
      if (typeof v !== "number" || !isFinite(v)) continue;
      const l = AVANZ[k];
      en[k] = Math.max(l.min, Math.min(l.max, v));
      n++;
    }
    return n;
  }

  // Rango efectivo (para el editor y las pruebas)
  function limite(k) {
    const l = AVANZ[k];
    return l ? { min: l.min, max: l.max, paso: l.paso, def: l.def, n: l.n } : null;
  }

  /* ============================================================
     5. REGISTRO (catálogo en EN.TIPOS + IA en EN.registrarIA)
     ============================================================ */
  function registrar() {
    const EN = root.BOSQUE_ENEMIGOS;
    if (!EN || !EN.TIPOS) return false;
    for (const k of CLAVES) {
      if (!EN.TIPOS[k]) EN.TIPOS[k] = Object.assign({}, NUEVOS[k]);
    }
    if (typeof EN.registrarIA === "function")
      for (const k of CLAVES) EN.registrarIA(k, IAS[k]);
    return true;
  }
  registrar();

  root.BOSQUE_ENEMIGOS_212 = {
    NUEVOS, CLAVES, IAS, AVANZ,
    comportamiento, aplicar, limite, registrar
  };

  if (typeof module === "object" && module.exports)
    module.exports = root.BOSQUE_ENEMIGOS_212;
})(typeof window !== "undefined" ? window : globalThis);
