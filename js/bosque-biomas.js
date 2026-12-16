/* ============================================================
   NUESTRO BOSQUE — FASE 2.8: SISTEMA DE OCHO BIOMAS
   ------------------------------------------------------------
   Catálogo de 8 biomas visuales (aire de pantalla) con paleta,
   tono, oscuridad, capa ambiental animada y el efecto de la
   FASE 2.7 recomendado para cada uno.

   · UNIFICACIÓN: los 5 temas que ya existen (sendero, encantado,
     noche, tormenta, corazon) SEGUEN dibujándose en
     dibujarTema() de bosque-juego.js EXACTAMENTE igual (nada de
     sus códigos se toca: verificar-etapa6 mide sus píxeles).
     Este catálogo añade 8 biomas NUEVOS que entran por la rama
     final de dibujarTema() para cualquier tema no conocido.
   · SOLO PINTURA: velo + capa ambiental procedural; no toca
     física, IA, colisiones, hitbox, stats ni el mapa.
   · DETERMINISTA: todo sale del reloj k (= s.tiempo), sin
     Math.random: mismo k ⇒ mismo dibujo (y k = 0 ⇒ quieto, el
     criterio de movimiento reducido que ya usa dibujarTema).
   · SIN RECURSOS: no depende de PNG; si algo falla se pinta
     solo el velo (fallback) y nunca revienta el dibujo.
   · SIN DUPLICAR: la recomendación de efecto apunta al catálogo
     de BOSQUE_EFECTOS (14) en lugar de reimplementarlo.
   ============================================================ */
(function (root) {
  "use strict";

  const VERSION = "2.8";

  // ---------- Azar con semilla fija (posiciones de la capa) ----------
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
  const R = prng(20261205);
  function nube(n, fn) {
    const a = [];
    for (let i = 0; i < n; i++) a.push(fn(i, R));
    return a;
  }

  // ============================================================
  //  LOS OCHO BIOMAS
  // ============================================================
  // velo:     velo de pantalla (rgba)
  // tono:     color dominante (para pruebas y el editor)
  // oscuro:   0..1 cuánto oscurece la escena
  // efecto:   id del catálogo de BOSQUE_EFECTOS (14) recomendado
  // v:        variantes de ese efecto
  const CAT = [
    { id: "aurora", n: "Cielo Boreal", movimiento: true,
      d: "Bandas de luz polar sobre un cielo profundo y estrellas parpadeantes.",
      velo: "rgba(6,16,40,.40)", tono: "#7ef0c0", oscuro: 0.40,
      efecto: "estrella", v: { color: "#d8fff2", escala: 1, densidad: 1, dir: 0 } },
    { id: "niebla", n: "Niebla Fría", movimiento: true,
      d: "Bruma blanca que cruza el bosque en franjas lentas.",
      velo: "rgba(206,218,228,.30)", tono: "#d6e0e6", oscuro: 0.30,
      efecto: "humo", v: { color: "#d6e0e6", escala: 1.2, densidad: 1, dir: 0 } },
    { id: "volcan", n: "Tierra de Brasas", movimiento: true,
      d: "Velo caliente con brasas que suben y titilan.",
      velo: "rgba(58,16,8,.38)", tono: "#ff8a3c", oscuro: 0.38,
      efecto: "fuego", v: { color: "#ffb054", escala: 1, densidad: 1.5, dir: 0 } },
    { id: "otono", n: "Bosque de Otoño", movimiento: true,
      d: "Luz dorada y hojas que caen girando sobre el sendero.",
      velo: "rgba(74,42,12,.22)", tono: "#e8a33c", oscuro: 0.22,
      efecto: "hojas", v: { color: "#d98a2b", escala: 1, densidad: 1, dir: 0.3 } },
    { id: "pradera", n: "Pradera Luminosa", movimiento: true,
      d: "Verde suave con luciérnagas doradas de día.",
      velo: "rgba(22,64,32,.16)", tono: "#8fe07a", oscuro: 0.16,
      efecto: "luciernaga", v: { color: "#ffe98a", escala: 1, densidad: 1, dir: 0 } },
    { id: "cristal", n: "Cuevas de Cristal", movimiento: true,
      d: "Resplandor frío en el centro y destellos que parpadean.",
      velo: "rgba(28,58,92,.24)", tono: "#8fd8ff", oscuro: 0.24,
      efecto: "destello", v: { color: "#c9f0ff", escala: 1, densidad: 1, dir: 0 } },
    { id: "marea", n: "Marea Azul", movimiento: true,
      d: "Ondas azules que avanzan y burbujas subiendo.",
      velo: "rgba(8,40,72,.30)", tono: "#5fb8ff", oscuro: 0.30,
      efecto: "burbuja", v: { color: "#bfe9ff", escala: 1, densidad: 1, dir: 0 } },
    { id: "abismo", n: "Abismo Profundo", movimiento: true,
      d: "Oscuridad casi total con motas de polvo a la deriva.",
      velo: "rgba(4,4,12,.52)", tono: "#4a4a72", oscuro: 0.52,
      efecto: "chispa", v: { color: "#8f8fd0", escala: 0.8, densidad: 0.8, dir: 0 } }
  ];
  const POR_ID = Object.create(null);
  for (let i = 0; i < CAT.length; i++) POR_ID[CAT[i].id] = CAT[i];

  // ---------- Capas procedurales (coordenadas normalizadas) ----------
  const ESTRELLAS = nube(30, (i, r) => ({ x: r(), y: r() * 0.62, f: r() * 6.283,
                                          s: 1 + ((r() * 2) | 0) }));
  const BRASAS = nube(22, (i, r) => ({ x: r(), v: 0.5 + r() * 1.4, o: r(),
                                       f: r() * 6.283, c: r() }));
  const HOJAS = nube(18, (i, r) => ({ x: r(), v: 0.7 + r() * 0.5, o: r(), f: r() * 6.283,
                                      c: r() }));
  const LUCES = nube(16, (i, r) => ({ x: r(), y: 0.15 + r() * 0.7, f: r() * 6.283,
                                      v: 0.6 + r() * 0.8 }));
  const CHISPAS_C = nube(14, (i, r) => ({ x: r(), y: r(), f: r() * 6.283, v: 0.5 + r() }));
  const BURBUJAS = nube(18, (i, r) => ({ x: r(), v: 0.4 + r() * 0.8, o: r(), f: r() * 6.283 }));
  const MOTAS = nube(34, (i, r) => ({ x: r(), y: r(), f: r() * 6.283, v: 0.2 + r() * 0.5 }));

  const HOJA_COLS = ["#d98a2b", "#c4552e", "#e8b84a", "#a8632a"];

  function parpadeo(k, f, v) {
    return 0.30 + 0.70 * (0.5 + 0.5 * Math.sin(k * 0.08 * v + f));
  }

  // ============================================================
  //  DIBUJO DE CADA BIOMA
  // ============================================================
  function pintaAurora(g, w, h, k) {
    const bandas = ["rgba(86,240,180,.30)", "rgba(120,170,255,.26)", "rgba(190,120,255,.22)"];
    for (let b = 0; b < 3; b++) {
      g.fillStyle = bandas[b];
      const y0 = h * (0.10 + b * 0.07);
      for (let x = 0; x < w; x += 6) {
        const y = y0 + Math.sin(x * 0.018 + k * 0.02 + b * 1.7) * (12 + b * 5);
        g.fillRect(x, Math.round(y), 6, 5);
      }
    }
    for (let i = 0; i < ESTRELLAS.length; i++) {
      const p = ESTRELLAS[i];
      g.globalAlpha = parpadeo(k, p.f, 1);
      g.fillStyle = "#eaf6ff";
      g.fillRect(Math.round(p.x * w), Math.round(p.y * h), p.s, p.s);
    }
    g.globalAlpha = 1;
  }

  function pintaNiebla(g, w, h, k) {
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,.13)" : "rgba(226,236,244,.11)";
      const y0 = h * (0.18 + i * 0.13) + Math.sin(k * 0.012 + i) * 7;
      const des = ((k * (0.35 + i * 0.12)) % (w + 120)) - 60;
      for (let x = -120; x < w + 120; x += 56) {
        g.fillRect(Math.round(x + des), Math.round(y0 + Math.sin(x * 0.02 + i) * 5), 44, 9);
      }
    }
    g.fillStyle = "rgba(255,255,255,.10)";
    g.fillRect(0, Math.round(h * 0.72), w, Math.round(h * 0.28));
  }

  function pintaVolcan(g, w, h, k) {
    for (let i = 0; i < BRASAS.length; i++) {
      const p = BRASAS[i];
      const y = h + 12 - (((k * p.v + p.o * (h + 40)) % (h + 40)));
      const x = p.x * w + Math.sin(k * 0.05 + p.f) * 14;
      g.globalAlpha = parpadeo(k, p.f, 1.4);
      g.fillStyle = p.c > 0.6 ? "#ffd166" : (p.c > 0.3 ? "#ff8a3c" : "#e2521c");
      g.fillRect(Math.round(x), Math.round(y), 3, 3);
    }
    g.globalAlpha = 1;
    g.fillStyle = "rgba(255,120,40,.10)";
    g.fillRect(0, Math.round(h * 0.8), w, Math.round(h * 0.2));
  }

  function pintaOtono(g, w, h, k) {
    for (let i = 0; i < HOJAS.length; i++) {
      const p = HOJAS[i];
      const y = (((k * p.v + p.o * (h + 40)) % (h + 40)) - 20);
      const x = ((p.x * (w + 40) + Math.sin(k * 0.04 + p.f) * 26) % (w + 40)) - 20;
      g.fillStyle = HOJA_COLS[(p.c * HOJA_COLS.length) | 0];
      g.fillRect(Math.round(x), Math.round(y), 4, 2);
      g.fillRect(Math.round(x) + 1, Math.round(y) + 2, 2, 2);
    }
    g.fillStyle = "rgba(255,190,90,.08)";
    g.fillRect(0, 0, w, h);
  }

  function pintaPradera(g, w, h, k) {
    for (let i = 0; i < LUCES.length; i++) {
      const p = LUCES[i];
      const x = p.x * w + Math.sin(k * 0.03 + p.f) * 16;
      const y = p.y * h + Math.cos(k * 0.024 + p.f * 1.3) * 12;
      g.globalAlpha = parpadeo(k, p.f, p.v);
      g.fillStyle = "#d9f7a8";
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 4, 4);
      g.fillStyle = "#fff6c9";
      g.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    g.globalAlpha = 1;
    g.fillStyle = "rgba(150,240,140,.07)";
    g.fillRect(0, Math.round(h * 0.6), w, Math.round(h * 0.4));
  }

  function pintaCristal(g, w, h, k) {
    const cx = w / 2, cy = h * 0.55;
    const pulso = 0.16 + 0.06 * Math.sin(k * 0.05);
    const grad = g.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.7);
    grad.addColorStop(0, "rgba(150,230,255," + pulso.toFixed(3) + ")");
    grad.addColorStop(1, "rgba(40,90,150,.06)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < CHISPAS_C.length; i++) {
      const p = CHISPAS_C[i];
      const a = parpadeo(k, p.f, p.v);
      const x = Math.round(p.x * w), y = Math.round(p.y * h);
      const s = 3 + Math.round(a * 3);
      g.globalAlpha = a;
      g.fillStyle = "#d9f4ff";
      g.fillRect(x - s, y, s * 2 + 1, 1);
      g.fillRect(x, y - s, 1, s * 2 + 1);
    }
    g.globalAlpha = 1;
  }

  function pintaMarea(g, w, h, k) {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? "rgba(120,200,255,.22)" : "rgba(70,150,230,.26)";
      const y0 = h * (0.28 + i * 0.16);
      for (let x = 0; x < w; x += 8) {
        const y = y0 + Math.sin(x * 0.03 + k * 0.05 + i * 1.7) * 6;
        g.fillRect(x, Math.round(y), 8, 3);
      }
    }
    for (let i = 0; i < BURBUJAS.length; i++) {
      const p = BURBUJAS[i];
      const y = h + 10 - (((k * p.v + p.o * (h + 30)) % (h + 30)));
      const x = p.x * w + Math.sin(k * 0.06 + p.f) * 8;
      g.globalAlpha = 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(k * 0.1 + p.f));
      g.strokeStyle = "#bfe9ff"; g.lineWidth = 1;
      g.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, 4, 4);
    }
    g.globalAlpha = 1;
  }

  function pintaAbismo(g, w, h, k) {
    for (let i = 0; i < MOTAS.length; i++) {
      const p = MOTAS[i];
      const x = ((p.x * w + k * p.v * 0.6) % (w + 20)) - 10;
      const y = p.y * h + Math.sin(k * 0.02 + p.f) * 8;
      g.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(k * 0.05 + p.f));
      g.fillStyle = "#6f6fa8";
      g.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    g.globalAlpha = 1;
    const grad = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,.55)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }

  const PINTA = {
    aurora: pintaAurora, niebla: pintaNiebla, volcan: pintaVolcan,
    otono: pintaOtono, pradera: pintaPradera, cristal: pintaCristal,
    marea: pintaMarea, abismo: pintaAbismo
  };

  // ============================================================
  //  API PÚBLICA
  // ============================================================
  function catalogo() {
    return CAT.map((b) => ({ id: b.id, n: b.n, d: b.d, velo: b.velo, tono: b.tono,
                             oscuro: b.oscuro, movimiento: b.movimiento,
                             efecto: b.efecto, v: Object.assign({}, b.v) }));
  }
  function tiene(id) { return !!POR_ID[String(id)]; }
  // ¿Tiene pintor propio? (sin él, dibujar() solo pondría el velo)
  function tieneDibujo(id) {
    const b = POR_ID[String(id)];
    return !!(b && typeof PINTA[b.id] === "function");
  }
  function obtener(id) {
    const b = POR_ID[String(id)];
    return b ? { id: b.id, n: b.n, d: b.d, velo: b.velo, tono: b.tono, oscuro: b.oscuro,
                 movimiento: b.movimiento, efecto: b.efecto, v: Object.assign({}, b.v) }
             : null;
  }
  function paleta(id) {
    const b = POR_ID[String(id)];
    return b ? { velo: b.velo, tono: b.tono, oscuro: b.oscuro } : null;
  }
  // Recomendación de efecto: apunta al catálogo de la FASE 2.7.
  function efecto(id) {
    const b = POR_ID[String(id)];
    if (!b) return null;
    const EF = root.BOSQUE_EFECTOS || null;
    if (EF && typeof EF.catalogo === "function") {
      const c = EF.catalogo();
      if (!c.some((e) => e.id === b.efecto)) return null;   // catálogo roto ⇒ null
    }
    return { id: b.efecto, v: Object.assign({}, b.v) };
  }
  function dibujar(g, id, k) {
    if (!g || typeof g.fillRect !== "function") return false;
    const b = POR_ID[String(id)];
    if (!b) return false;                          // tema ajeno ⇒ nada que pintar
    k = Number(k);
    if (!isFinite(k)) k = 0;
    const cv = g.canvas;
    const w = (cv && cv.width) || 800, h = (cv && cv.height) || 416;
    g.save();
    g.imageSmoothingEnabled = false;
    try {
      PINTA[b.id](g, w, h, k);
    } catch (e) {
      g.globalAlpha = 1;                           // fallback: solo el velo
      g.fillStyle = b.velo;
      g.fillRect(0, 0, w, h);
    }
    g.restore();
    return true;
  }
  function resumen() {
    let animados = 0;
    for (let i = 0; i < CAT.length; i++) if (CAT[i].movimiento) animados++;
    return { biomas: CAT.length, animados: animados, version: VERSION };
  }

  root.BOSQUE_BIOMAS = {
    VERSION: VERSION, BIOMAS: CAT.map((b) => b.id), NOMBRES:
      CAT.reduce((o, b) => { o[b.id] = b.n; return o; }, {}),
    catalogo: catalogo, tiene: tiene, tieneDibujo: tieneDibujo, obtener: obtener,
    paleta: paleta, efecto: efecto, dibujar: dibujar, resumen: resumen
  };
})(typeof window !== "undefined" ? window : globalThis);
