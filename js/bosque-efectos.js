/* ============================================================
   NUESTRO BOSQUE — FASE 2.7: SISTEMA UNIVERSAL DE EFECTOS
   ------------------------------------------------------------
   Catálogo de 14 efectos visuales con variantes configurables
   (color, escala, densidad, dirección y duración).

   · CANALES: «motor» emite en s.particulas con el formato exacto
     del motor (lo actualiza M.paso y lo dibuja dibujarParticulas);
     «propio» simula y dibuja el módulo sin tocar el estado.
   · RELOJ: inyectado como en BOSQUE_SKINS/BOSQUE_ANIM (fijarReloj);
     en el juego recibe s.tiempo, así que los efectos envejecen al
     mismo ritmo que el mundo y las suites los miden con
     BOSQUE_JUEGO.avanzar(n) sin depender del reloj de pared.
   · PAUSA: pausar()/reanudar() congelan el tiempo efectivo (sin
     salto al reanudar); obedece además a BOSQUE_ANIM y al modo de
     movimiento reducido (mismo criterio que dibujarTema).
   · LÍMITE: nunca hay más de LIMITE partículas vivas; crear()
     devuelve null al llegar a él.
   · LIMPIEZA: limpiar() vacía todo al cambiar o reiniciar nivel.
   · FALLBACK: id desconocido -> null; sin recursos gráficos se
     dibuja proceduralmente; sin lienzo, dibujar() devuelve false.
   · SOLO VISUAL: no toca daño, vida, IA, físicas, colisiones,
     hitboxes ni el comportamiento de enemigos y jefes; no cambia
     las 25 skins, los niveles ni el dibujo Original.
   ============================================================ */
(function (root) {
  "use strict";

  const VERSION = "2.7";
  const LIMITE = 160;                       // partículas vivas (máximo duro)
  const ANCHO_V = 800, ALTO_V = 416;        // escenario virtual de diseño

  // ---------- Resolución perezosa (cargan en otro orden) ----------
  function assets() { return root.BOSQUE_ASSETS || null; }
  function skins() { return root.BOSQUE_SKINS || null; }
  function anim() { return root.BOSQUE_ANIM || null; }

  // ============================================================
  //  RELOJ INYECTADO + PAUSA (mismo patrón que BOSQUE_SKINS/ANIM)
  // ============================================================
  let reloj = function () { return 0; };
  let pausado = false, pausaE = 0, congelado = 0;
  let reducido = false, quieto = 0;

  function fijarReloj(fn) { if (typeof fn === "function") reloj = fn; return true; }

  function real() {
    const t = Number(reloj());
    return isFinite(t) ? t : 0;
  }
  function tiempo() {
    if (reducido) return quieto;              // movimiento reducido: quieto
    if (pausado) return pausaE;               // pausa: congelado
    const r = real();
    if (r - congelado < 0) congelado = 0;     // el reloj volvió a cero (nivel nuevo)
    return r - congelado;
  }
  function pausar() { if (!pausado) { pausaE = tiempo(); pausado = true; } return pausado; }
  function reanudar() {
    if (pausado) { congelado = real() - pausaE; pausado = false; }   // sin salto de tiempo
    return pausado;
  }
  function enPausa() { return pausado; }
  function fijarMovimientoReducido(v) {
    v = !!v;
    if (v === reducido) return reducido;
    const r = real();
    if (v) quieto = pausado ? pausaE : r - congelado;
    else if (!pausado) congelado = r - quieto;
    reducido = v;
    return reducido;
  }

  // ============================================================
  //  CATÁLOGO: LOS 14 EFECTOS (FASE 2.7)
  // ============================================================
  // canal "motor": se emiten en s.particulas (formato del motor).
  // canal "propio": el módulo las simula y dibuja él mismo.
  // env:           envuelve en los bordes (efecto continuo de fondo).
  // forma:         dibujo de cada partícula (o del efecto directo).
  const CAT = [
    { id: "chispa",     n: "Chispa",      canal: "motor",  part: 8,  dur: 45,
      v: { color: "#ffe07a", escala: 1, densidad: 1, dir: 0 } },
    { id: "estela",     n: "Estela",      canal: "motor",  part: 10, dur: 55,
      v: { color: "#9be7ff", escala: 1, densidad: 1, dir: 0 } },
    { id: "polvo",      n: "Polvo",       canal: "motor",  part: 9,  dur: 60,
      v: { color: "#d9c39a", escala: 1, densidad: 1, dir: 0 } },
    { id: "lluvia",     n: "Lluvia",      canal: "propio", part: 26, dur: 120, env: 1, forma: "rect",
      v: { color: "#9fc0ff", escala: 1, densidad: 1, dir: 0 } },
    { id: "nieve",      n: "Nieve",       canal: "propio", part: 22, dur: 170, env: 1, forma: "disc",
      v: { color: "#ffffff", escala: 1, densidad: 1, dir: 0 } },
    { id: "hojas",      n: "Hojas",       canal: "propio", part: 14, dur: 175, env: 1, forma: "rect",
      v: { color: "#7fc46a", escala: 1, densidad: 1, dir: 0 } },
    { id: "fuego",      n: "Fuego",       canal: "propio", part: 16, dur: 80,  forma: "disc",
      v: { color: "#ff9a3c", escala: 1, densidad: 1, dir: 0 } },
    { id: "humo",       n: "Humo",        canal: "propio", part: 12, dur: 120, forma: "disc",
      v: { color: "#9aa2b1", escala: 1, densidad: 1, dir: 0 } },
    { id: "luciernaga", n: "Luciérnaga",  canal: "propio", part: 7,  dur: 220, env: 1, forma: "disc",
      v: { color: "#ffe98a", escala: 1, densidad: 1, dir: 0 } },
    { id: "burbuja",    n: "Burbuja",     canal: "propio", part: 12, dur: 150, env: 1, forma: "anillo",
      v: { color: "#bfe9ff", escala: 1, densidad: 1, dir: 0 } },
    { id: "corazon",    n: "Corazón",     canal: "propio", part: 6,  dur: 150, env: 1, forma: "corazon",
      v: { color: "#ff6b9a", escala: 1, densidad: 1, dir: 0 } },
    { id: "estrella",   n: "Estrella",    canal: "propio", part: 14, dur: 200, env: 1, forma: "estrella",
      v: { color: "#fff6c9", escala: 1, densidad: 1, dir: 0 } },
    { id: "arcoiris",   n: "Arcoíris",    canal: "propio", part: 0,  dur: 160, forma: "arco",
      v: { color: "", escala: 1, densidad: 1, dir: 0 } },
    { id: "destello",   n: "Destello",    canal: "propio", part: 0,  dur: 35,  forma: "destello",
      v: { color: "#ffffff", escala: 1, densidad: 1, dir: 0 } }
  ];
  const POR_ID = Object.create(null);
  for (let i = 0; i < CAT.length; i++) POR_ID[CAT[i].id] = CAT[i];

  const LIM_V = { escala: 0.2, densidad: 0.1, dir: -1, duracion: 5 };
  const MAX_V = { escala: 3, densidad: 4, dir: 1, duracion: 600 };
  function num(v, d, min, max) {
    const n = Number(v);
    if (!isFinite(n)) return d;
    return n < min ? min : (n > max ? max : n);
  }
  function variante(c, v) {
    const b = c.v, o = (v && typeof v === "object") ? v : {};
    return {
      color: (typeof o.color === "string" && o.color) ? o.color : b.color,
      escala: num(o.escala, b.escala, LIM_V.escala, MAX_V.escala),
      densidad: num(o.densidad, b.densidad, LIM_V.densidad, MAX_V.densidad),
      dir: num(o.dir, b.dir, LIM_V.dir, MAX_V.dir),
      duracion: (o.duracion === undefined || o.duracion === null)
        ? c.dur : num(o.duracion, c.dur, LIM_V.duracion, MAX_V.duracion)
    };
  }

  // Azar con semilla por instancia: dos ejecuciones idénticas.
  function prng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ============================================================
  //  ESTADO INTERNO
  // ============================================================
  let activos = [];                 // instancias vivas
  let seq = 0;                      // handle correlativo
  let destino = null;               // estado del juego (s) para el canal motor
  const IMG = Object.create(null);  // "efectos/<id>.png" -> Image | false | true(cargando)

  function contar() {
    let n = 0;
    for (let i = 0; i < activos.length; i++) {
      const e = activos[i];
      if (e.canal === "motor") { for (let j = 0; j < e.refs.length; j++) if (e.refs[j].vida > 0) n++; }
      else n += e.ps.length;
    }
    return n;
  }

  // Pide el recurso gráfico (si existe) una sola vez; sin él se dibuja
  // proceduralmente: el efecto nunca depende de un PNG.
  function pedir(c) {
    const A = assets();
    if (!A || typeof A.imagen !== "function") return false;
    const rid = "efectos/" + c.id + ".png";
    if (IMG[rid] !== undefined) return IMG[rid] !== true;
    IMG[rid] = true;
    try {
      const p = A.imagen(rid);
      if (p && typeof p.then === "function") {
        p.then((im) => { IMG[rid] = im || false; }, () => { IMG[rid] = false; });
      } else IMG[rid] = false;
    } catch (e) { IMG[rid] = false; }
    return false;
  }

  // ============================================================
  //  PARTÍCULAS
  // ============================================================
  function motorPart(c, e) {
    const v = e.v, r = e.r, esc = v.escala;
    let vx = 0, vy = 0;
    if (c.id === "chispa") {
      const a = r() * Math.PI * 2, s = 0.6 + r() * 1.8;
      vx = Math.cos(a) * s; vy = Math.sin(a) * s - 1.0;
    } else if (c.id === "estela") {
      const a = (r() - 0.5) * 0.9 + (v.dir >= 0 ? 0 : Math.PI), s = 1.2 + r() * 1.6;
      vx = Math.cos(a) * s; vy = Math.sin(a) * s - 0.4;
    } else {                                     // polvo: nube hacia arriba
      const a = -Math.PI * (0.15 + r() * 0.7), s = 0.4 + r() * 1.0;
      vx = Math.cos(a) * s * (r() < 0.5 ? -1 : 1); vy = Math.sin(a) * s;
    }
    return { x: e.x + (r() - 0.5) * 10, y: e.y + (r() - 0.5) * 10,
             vx: vx * (0.7 + esc * 0.3), vy: vy,
             vida: Math.max(8, Math.round(e.dur * (0.6 + r() * 0.4))),
             color: v.color, t: 0 };
  }

  function propiaPart(c, e) {
    const v = e.v, r = e.r, dur = e.dur, d = v.dir;
    const p = { x: e.x, y: e.y, vx: 0, vy: 0, g: 0, t0: e.t0, vida: dur,
                col: v.color, tam: 1, fase: r() * 6.283, modo: "const",
                form: c.forma || "disc", env: !!c.env };
    switch (c.id) {
      case "lluvia":
        p.x = r() * ANCHO_V; p.y = r() * ALTO_V;
        p.vy = 3.4 + r() * 1.8; p.vx = d * 1.6 + (r() - 0.5) * 0.6; break;
      case "nieve":
        p.x = r() * ANCHO_V; p.y = r() * ALTO_V;
        p.vy = 0.5 + r() * 0.5; p.vx = d * 0.6 + (r() - 0.5) * 0.5;
        p.modo = "fade"; break;
      case "hojas":
        p.x = r() * ANCHO_V; p.y = r() * ALTO_V;
        p.vy = 0.7 + r() * 0.8; p.vx = d * 0.9 + (r() - 0.5) * 1.1;
        p.tam = 2; p.modo = "fade"; break;
      case "luciernaga":
        p.x = r() * ANCHO_V; p.y = 40 + r() * 340;
        p.vx = (r() - 0.5) * 0.5; p.vy = (r() - 0.5) * 0.4;
        p.tam = 2; p.modo = "parpadeo"; break;
      case "burbuja":
        p.x = r() * ANCHO_V; p.y = 300 + r() * 120;
        p.vy = -(0.5 + r() * 0.6); p.vx = (r() - 0.5) * 0.5;
        p.tam = 2; p.modo = "fade"; break;
      case "corazon":
        p.x = r() * ANCHO_V; p.y = 300 + r() * 130;
        p.vy = -(0.3 + r() * 0.5); p.vx = (r() - 0.5) * 0.6;
        p.tam = 2; p.modo = "fade"; break;
      case "estrella":
        p.x = r() * ANCHO_V; p.y = r() * ALTO_V;
        p.tam = 2; p.modo = "parpadeo"; break;
      case "fuego":
        p.x = e.x + (r() - 0.5) * 16; p.y = e.y + (r() - 0.5) * 8;
        p.vy = -(1.0 + r() * 1.1); p.g = -0.02; p.tam = 2;
        p.vida = Math.min(dur, 34 + r() * 34); p.modo = "fade"; break;
      case "humo":
        p.x = e.x + (r() - 0.5) * 12; p.y = e.y + (r() - 0.5) * 8;
        p.vy = -(0.5 + r() * 0.6); p.g = -0.012; p.tam = 3;
        p.modo = "fade"; break;
      default:
        p.x = e.x + (r() - 0.5) * 10; p.y = e.y + (r() - 0.5) * 10;
        p.vx = (r() - 0.5) * 2; p.vy = (r() - 0.5) * 2; p.g = 0.05;
        p.vida = Math.min(dur, 30); p.modo = "fade";
    }
    return p;
  }

  // ============================================================
  //  DIBUJO
  // ============================================================
  function disc(g, x, y, r) {
    const SK = skins();
    r = Math.max(1, Math.round(r));
    x = Math.round(x); y = Math.round(y);
    if (SK && typeof SK.disc === "function") { SK.disc(g, x, y, r); return; }
    g.fillRect(x - r, y - r, r * 2 + 1, r * 2 + 1);
  }

  const MATRIZ_CORAZON = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
  const MATRIZ_ESTRELLA = ["0001000", "0011100", "0111110", "1111111",
                           "0111110", "0011100", "0001000"];
  function pintaMatriz(g, m, x, y, u, col) {
    g.fillStyle = col;
    const h = m.length, w = m[0].length;
    const X = Math.round(x - (w * u) / 2), Y = Math.round(y - (h * u) / 2);
    for (let f = 0; f < h; f++) {
      for (let c = 0; c < w; c++) if (m[f][c] === "1") g.fillRect(X + c * u, Y + f * u, u, u);
    }
  }

  function alphaDe(p, edad) {
    if (p.modo === "parpadeo") return 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(edad * 0.18 + p.fase));
    if (p.modo === "fade") return Math.max(0, Math.min(1, Math.min((edad + 3) / 10, (p.vida - edad) / 24)));
    if (p.modo === "const") return 0.9;
    return 1;
  }

  function pintaPropia(g, e, t, sx, sy) {
    const esc = e.v.escala;
    for (let i = 0; i < e.ps.length; i++) {
      const p = e.ps[i];
      const edad = t - p.t0;
      if (edad < 0 || edad >= p.vida) continue;
      const caida = p.g ? 0.5 * p.g * edad * edad : 0;
      let px = p.x + p.vx * edad, py = p.y + p.vy * edad + caida;
      if (p.env) {                                 // envuelve en los bordes
        px = (((px + 8) % (ANCHO_V + 16)) + ANCHO_V + 16) % (ANCHO_V + 16) - 8;
        py = (((py + 8) % (ALTO_V + 16)) + ALTO_V + 16) % (ALTO_V + 16) - 8;
      }
      const X = px * sx, Y = py * sy;
      g.globalAlpha = Math.max(0, Math.min(1, alphaDe(p, edad)));
      g.fillStyle = p.col;
      const u = Math.max(1, Math.round(p.tam * esc));
      if (p.form === "rect") {
        g.fillRect(Math.round(X), Math.round(Y), Math.max(1, Math.round(u * 0.6)), u + 2);
      } else if (p.form === "anillo") {
        g.strokeStyle = p.col; g.lineWidth = 1;
        g.strokeRect(Math.round(X) - u, Math.round(Y) - u, u * 2, u * 2);
      } else if (p.form === "corazon") {
        pintaMatriz(g, MATRIZ_CORAZON, X, Y, u, p.col);
      } else if (p.form === "estrella") {
        pintaMatriz(g, MATRIZ_ESTRELLA, X, Y, u, p.col);
      } else {
        disc(g, X, Y, u);
      }
    }
    g.globalAlpha = 1;
  }

  function pintaDirecto(g, e, t, sx, sy) {
    const edad = Math.max(0, t - e.t0);
    const p = Math.max(0, Math.min(1, edad / e.dur));
    const v = e.v;
    if (e.c.forma === "arco") {
      const cols = ["#ff5f6d", "#ffc371", "#f7f97d", "#7ee8a2", "#6ec6ff", "#b48cff"];
      const cx = e.x * sx, cy = e.y * sy;
      const a = Math.max(0, Math.min(1, Math.min((p + 0.06) * 5, (1 - p) * 5)));
      g.save();
      g.lineCap = "butt";
      g.lineWidth = Math.max(2, Math.round(7 * v.escala));
      for (let i = 0; i < cols.length; i++) {
        const r = Math.max(4, (250 - i * g.lineWidth) * Math.min(sx, sy));
        g.globalAlpha = a * 0.85;
        g.strokeStyle = cols[i];
        g.beginPath();
        g.arc(cx, cy, r, Math.PI, Math.PI * 2);
        g.stroke();
      }
      g.restore();
      return true;
    }
    if (e.c.forma === "destello") {
      const R = (8 + p * 90) * v.escala, cx = e.x * sx, cy = e.y * sy;
      const a = Math.max(0, 1 - p);
      g.save();
      g.globalAlpha = a;
      g.strokeStyle = v.color || "#ffffff";
      g.lineWidth = Math.max(1, Math.round(3 * (1 - p)));
      g.strokeRect(Math.round(cx - R), Math.round(cy - R * 0.6),
                   Math.round(R * 2), Math.round(R * 1.2));
      g.fillStyle = v.color || "#ffffff";
      const c = Math.max(2, Math.round(12 * (1 - p)));
      g.fillRect(Math.round(cx - c), Math.round(cy - 1), c * 2, 3);
      g.fillRect(Math.round(cx - 1), Math.round(cy - c), 3, c * 2);
      g.restore();
      return true;
    }
    return false;
  }

  function pintaInstancia(g, e, t, sx, sy) {
    let conSprite = false;
    const img = IMG[e.rid];
    if (e.ancla && img && img !== true && typeof img === "object") {
      const w = Math.round((img.width || 32) * e.v.escala * sx);
      const h = Math.round((img.height || 32) * e.v.escala * sy);
      g.globalAlpha = 1;
      try { g.drawImage(img, Math.round(e.x * sx - w / 2), Math.round(e.y * sy - h / 2), w, h);
            conSprite = true; } catch (err) { conSprite = false; }
    }
    if (e.ps.length) pintaPropia(g, e, t, sx, sy);
    else if (!conSprite) pintaDirecto(g, e, t, sx, sy);
  }

  // ============================================================
  //  CICLO DE VIDA
  // ============================================================
  function quita(e) {
    if (e.canal !== "motor" || !e.refs.length) return;
    const arr = (destino && Array.isArray(destino.particulas)) ? destino.particulas : null;
    if (arr) {
      for (let i = 0; i < e.refs.length; i++) {
        const k = arr.indexOf(e.refs[i]);
        if (k >= 0) arr.splice(k, 1);
      }
    }
    e.refs = [];
  }

  function actualizar() {
    const t = tiempo();
    for (let i = activos.length - 1; i >= 0; i--) {
      const e = activos[i];
      if (t - e.t0 >= e.dur) { quita(e); activos.splice(i, 1); continue; }
      if (e.canal === "motor") {
        if (e.refs.length) e.refs = e.refs.filter((p) => p.vida > 0);
      } else if (e.ps.length) {
        e.ps = e.ps.filter((p) => t - p.t0 < p.vida);
      }
    }
    return activos.length;
  }

  function crear(id, x, y, v) {
    const c = POR_ID[String(id)];
    if (!c) return null;                          // id desconocido → null (sin error)
    const va = variante(c, v);
    const libre = LIMITE - contar();
    if (libre <= 0) return null;                  // límite de partículas activas
    const h = ++seq;
    const e = { h: h, id: c.id, c: c, canal: c.canal,
                x: num(x, 0, -4000, 8000), y: num(y, 0, -4000, 8000),
                t0: tiempo(), dur: va.duracion, v: va,
                ps: [], refs: [], r: prng(h * 2654435761),
                ancla: !c.env, rid: "efectos/" + c.id + ".png" };
    let n = c.part > 0 ? Math.max(1, Math.round(c.part * va.densidad)) : 0;
    n = Math.min(n, libre);
    const arr = (destino && Array.isArray(destino.particulas)) ? destino.particulas : null;
    if (e.canal === "motor" && arr) {
      for (let i = 0; i < n; i++) { const p = motorPart(c, e); arr.push(p); e.refs.push(p); }
    } else {
      if (e.canal === "motor") e.canal = "propio";   // sin estado enlazado: dibujo propio
      for (let i = 0; i < n; i++) e.ps.push(propiaPart(c, e));
    }
    activos.push(e);
    pedir(c);
    return h;
  }

  function dibujar(g) {
    if (!g || typeof g.fillRect !== "function") return false;
    actualizar();
    if (!activos.length) return false;            // no toca el lienzo
    const cv = g.canvas;
    const sx = ((cv && cv.width) || ANCHO_V) / ANCHO_V;
    const sy = ((cv && cv.height) || ALTO_V) / ALTO_V;
    const t = tiempo();
    g.save();
    g.imageSmoothingEnabled = false;
    let n = 0;
    for (let i = 0; i < activos.length; i++) {
      const e = activos[i];
      if (e.ps.length) { pintaInstancia(g, e, t, sx, sy); n++; }
      else if (e.refs.length) { n++; }            // canal motor: las dibuja el juego
      else if (pintaDirecto(g, e, t, sx, sy)) n++;
    }
    g.restore();
    return n > 0;
  }

  function duracion(x) {
    if (typeof x === "number") {
      actualizar();
      const e = activos.find((k) => k.h === x);
      return e ? e.dur : 0;
    }
    const c = POR_ID[String(x)];
    return c ? c.dur : 0;
  }

  function estado(h) {
    actualizar();
    const e = activos.find((k) => k.h === h);
    if (!e) return null;
    const edad = Math.max(0, tiempo() - e.t0);
    return { h: e.h, id: e.id, canal: e.canal, edad: edad,
             restante: Math.max(0, e.dur - edad),
             particulas: e.canal === "motor"
               ? e.refs.filter((p) => p.vida > 0).length : e.ps.length,
             v: Object.assign({}, e.v) };
  }

  function eliminar(h) {
    const i = activos.findIndex((k) => k.h === h);
    if (i < 0) return false;
    quita(activos[i]);
    activos.splice(i, 1);
    return true;
  }

  function limpiar() {
    for (let i = 0; i < activos.length; i++) quita(activos[i]);
    activos = [];
    return true;
  }

  function vincular(s) {
    destino = (s && Array.isArray(s.particulas)) ? s : null;
    return !!destino;
  }

  // ============================================================
  //  API PÚBLICA
  // ============================================================
  function catalogo() {
    return CAT.map((c) => ({ id: c.id, n: c.n, canal: c.canal, dur: c.dur,
                             env: !!c.env, forma: c.forma || "particula",
                             v: Object.assign({}, c.v) }));
  }
  function variantes(id) {
    const c = POR_ID[String(id)];
    return c ? Object.assign({}, c.v, { duracion: c.dur }) : null;
  }
  function resumen() {
    return { efectos: activos.length, particulas: contar(), limite: LIMITE,
             catalogo: CAT.length, pausado: pausado, reducido: reducido,
             vinculado: !!destino, version: VERSION };
  }

  root.BOSQUE_EFECTOS = {
    VERSION: VERSION, LIMITE: LIMITE,
    catalogo: catalogo, variantes: variantes,
    crear: crear, actualizar: actualizar, dibujar: dibujar,
    duracion: duracion, estado: estado, eliminar: eliminar, limpiar: limpiar,
    fijarReloj: fijarReloj, fijarMovimientoReducido: fijarMovimientoReducido,
    pausar: pausar, reanudar: reanudar, enPausa: enPausa, tiempo: tiempo,
    vincular: vincular, resumen: resumen
  };
})(typeof window !== "undefined" ? window : globalThis);
