/* ============================================================
   NUESTRO BOSQUE — ETAPA 4-5: PRESENTACIÓN DEL MOTOR
   Pinta lo que calcula bosque-motor.js y le pasa el teclado.
   - UN solo bucle (requestAnimationFrame a 60 pasos) que corre
     solo mientras la pantalla "motor" está activa: empezar()
     lo arranca y parar() lo detiene (salir de la pantalla,
     cambiar de sección u ocultar la pestaña).
   - El fondo (cielo, luna, colinas) se dibuja una vez en dos
     canvas fuera de pantalla y luego hace paralaje.
   - ETAPA 3: los dos personajes se dibujan con SUS SKINS
     (módulo compartido personajes.js, mismas que en "Nuestro
     mundo"), hay cambio con TAB, habilidades, rocas, plantas,
     puertas, zona oscura y meta.
   - ETAPA 4: los cinco enemigos del pliego con su animación,
     los 3 corazones de cada uno arriba, el destello de impacto,
     los números de daño, las chispas, la esencia que sueltan al
     morir y el aviso para levantar al compañero caído.
   - ETAPA 5: la espada en la mano de él (barre al atacar), las
     motas al andar, los coleccionables del mapa y el marcador
     de puntos con el combo arriba a la derecha.
   ============================================================ */
(function () {
  "use strict";
  const M = window.BOSQUE_MOTOR;
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$;
  const PJ = window.PERSONAJES;
  const SK = window.BOSQUE_SKINS;                  // FASE 2.1: apariencia (dibujos + skins)
  const AN = window.BOSQUE_ANIM || null;           // FASE 2.3: animación universal (opcional)
  const EF = window.BOSQUE_EFECTOS || null;        // FASE 2.7: efectos visuales (opcional)
  const BI = window.BOSQUE_BIOMAS || null;         // FASE 2.8: ocho biomas (opcional)
  if (!M || !PJ || !SK) return;                    // sin motor no hay nada que mostrar

  const VW = M.VW, VH = M.VH, T = M.T;
  const PASO_MS = 1000 / 60;
  const LUZ = M.ALCANCE_LUZ;

  let ctx = null, lienzo = null;                   // canvas de la pantalla
  let s = null;                                    // estado (lo crea bosque-motor)
  SK.fijarReloj(() => (s ? s.tiempo : 0));         // FASE 2.1: animación con el tiempo real
  if (AN) AN.fijarReloj(() => (s ? s.tiempo : 0)); // FASE 2.3: mismo reloj para los 12 estados
  if (EF) {                                        // FASE 2.7: mismos efectos con el reloj del juego
    EF.fijarReloj(() => (s ? s.tiempo : 0));
    EF.vincular(s);                                 // s.particulas del nivel en curso
  }
  let nivelActual = 0, avisado = false;            // ETAPA 6: 0 = escena de prueba
  let corriendo = false, raf = 0, ultimo = 0, acum = 0;
  const K = { izq: false, der: false, salto: false, accion1: false, accion2: false, cambio: false,
               orden: false };                   // ETAPA 9: Q (espera/llama al compañero)
  const TECLAS = {};                               // teclas físicas pulsadas (código -> bool)
  let capaOscura = null, gOscura = null;           // capa de zona oscura
  let chipActivo = null, chipAyuda = null, ultimoChip = "";

  // Paleta de la escena (misma familia que el fondo del bosque)
  const PAL = {
    tierra: "#2c1c33", tierraLuz: "#3d2a45", tierraBrillo: "#553f66",
    cesped: "#1e7a4a", cespedLuz: "#33a866",
    piedra: "#4a4a68", piedraSombra: "#3a3a58", piedraLuz: "#5d5d80",
    bloqueBorde: "#241a2e", musgo: "#2f7a4a",
    magia: "#c9a7ff", magiaClaro: "#efe4ff", magiaFondo: "#5b3fa8",
    oro: "#ffd23f", oroSombra: "#a86b00",
    flores: ["#f4b6d2", "#c9a7ff", "#ffd98a"]
  };

  // Azar con semilla fija: el fondo sale idéntico en cada carga
  function semilla(n) { let x = n; return () => (x = (x * 16807) % 2147483647) / 2147483647; }

  // ============================================================
  //  1. FONDO ESTÁTICO (dos capas para el paralaje)
  // ============================================================
  let capaCielo = null, capaColinas = null;

  function onda(x, fase) {
    return Math.sin(x * Math.PI * 2 * 3 / VW + fase) * 10
         + Math.sin(x * Math.PI * 2 * 7 / VW + fase * 2) * 4;
  }
  function disc(g, cx, cy, r) {                    // disco de píxeles (círculos nítidos)
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    for (let y = -r; y <= r; y++) {
      const ancho = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
      g.fillRect(cx - ancho, cy + y, ancho * 2 + 1, 1);
    }
  }

  function crearCapas() {
    const H = 352;                                // horizonte = borde superior del suelo

    // --- Capa A: cielo, estrellas, luna y colina lejana ---
    capaCielo = document.createElement("canvas");
    capaCielo.width = VW; capaCielo.height = VH;
    const a = capaCielo.getContext("2d");
    a.imageSmoothingEnabled = false;

    const franjas = ["#0a0e24", "#121538", "#1a1c4a", "#252260", "#332a72", "#413486", "#4f3f93"];
    const alto = Math.ceil(H / franjas.length);
    franjas.forEach((c, i) => { a.fillStyle = c; a.fillRect(0, i * alto, VW, alto + 1); });

    const rnd = semilla(98765);
    for (let i = 0; i < 70; i++) {                // estrellas
      const x = Math.floor(rnd() * VW), y = Math.floor(rnd() * (H - 60));
      a.fillStyle = rnd() > 0.7 ? "#ffd9f0" : "#cfe6ff";
      a.fillRect(x, y, 1, 1);
    }

    const lunaX = Math.round(VW * 0.78), lunaY = 66;   // luna lila
    a.fillStyle = "rgba(240,232,255,.15)"; disc(a, lunaX, lunaY, 34);
    a.fillStyle = "#efe8ff"; disc(a, lunaX, lunaY, 17);
    a.fillStyle = "#d8caf4";
    disc(a, lunaX - 5, lunaY - 3, 4); disc(a, lunaX + 4, lunaY + 5, 3);

    // colina lejana (azul) con arbolada en silueta
    a.fillStyle = "#132c46";
    a.beginPath(); a.moveTo(0, VH);
    for (let x = 0; x <= VW; x += 3) a.lineTo(x, H - 14 + onda(x, 0.4));
    a.lineTo(VW, VH); a.closePath(); a.fill();
    a.fillStyle = "#0e2338";
    for (let i = 0; i < 10; i++) {
      const x = Math.round(i * VW / 10 + 18);
      const y = H - 14 + onda(x, 0.4);
      a.fillRect(x - 1, y - 8, 2, 9);
      disc(a, x, y - 14, 7);
    }

    // --- Capa B: colina cercana + tierra del fondo de los huecos ---
    capaColinas = document.createElement("canvas");
    capaColinas.width = VW; capaColinas.height = VH;
    const b = capaColinas.getContext("2d");
    b.imageSmoothingEnabled = false;

    b.fillStyle = PAL.tierra;
    b.fillRect(0, H, VW, VH - H);
    for (let i = 0; i < 60; i++) {
      b.fillStyle = PAL.tierraLuz;
      b.fillRect(Math.floor(rnd() * VW), H + 6 + Math.floor(rnd() * (VH - H - 8)), 2, 1);
    }

    b.fillStyle = "#0f3a2b";
    b.beginPath(); b.moveTo(0, VH);
    for (let x = 0; x <= VW; x += 3) b.lineTo(x, H - 4 + onda(x, 2.3));
    b.lineTo(VW, VH); b.closePath(); b.fill();
    b.fillStyle = "#0a2419";
    for (let i = 0; i < 8; i++) {
      const x = Math.round(i * VW / 8 + 40);
      const y = H - 4 + onda(x, 2.3);
      disc(b, x, y + 6, 9);
    }

    // capa auxiliar para la zona oscura (se reutiliza en cada fotograma)
    capaOscura = document.createElement("canvas");
    capaOscura.width = VW; capaOscura.height = VH;
    gOscura = capaOscura.getContext("2d");
  }

  // ============================================================
  //  2. DIBUJO DEL MUNDO
  // ============================================================
  function dibujarCuadro(g, t, c, f) {
    const x = c * T, y = f * T;
    const arriba = f > 0 ? s.mapa[f - 1][c] : M.SUELO;

    if (t === M.SUELO || t === M.OSCURA) {        // ('O' = suelo oscuro, se pinta igual)
      g.fillStyle = PAL.tierra; g.fillRect(x, y, T, T);
      const h = (c * 7 + f * 13) % 5;
      g.fillStyle = PAL.tierraLuz;
      g.fillRect(x + 4 + h * 4, y + 14 + (h * 3) % 8, 3, 2);
      g.fillRect(x + 22 - h * 3, y + 24, 2, 2);
      if (arriba !== M.SUELO && arriba !== M.OSCURA) {
        g.fillStyle = PAL.cesped; g.fillRect(x, y, T, 6);
        g.fillStyle = PAL.cespedLuz; g.fillRect(x, y, T, 2);
        for (let i = 0; i < 4; i++) {
          const bx = x + 2 + i * 8 + ((c + i) % 3);
          const bh = 3 + ((c * 5 + i * 7) % 4);
          g.fillStyle = i % 2 ? PAL.cespedLuz : PAL.cesped;
          g.fillRect(bx, y - bh, 2, bh);
        }
      }
    } else if (t === M.BLOQUE) {
      g.fillStyle = PAL.tierraLuz; g.fillRect(x, y, T, T);
      g.fillStyle = PAL.bloqueBorde;
      g.fillRect(x, y, T, 2); g.fillRect(x, y + T - 2, T, 2);
      g.fillRect(x, y, 2, T); g.fillRect(x + T - 2, y, 2, T);
      g.fillStyle = PAL.tierraBrillo; g.fillRect(x + 5, y + 7, 9, 3);
      if (arriba !== M.BLOQUE) { g.fillStyle = PAL.musgo; g.fillRect(x + 2, y + 2, T - 4, 3); }
    } else if (t === M.PIEDRA) {
      g.fillStyle = PAL.piedra; g.fillRect(x, y, T, T);
      g.fillStyle = PAL.piedraSombra;
      g.fillRect(x, y + T - 2, T, 2); g.fillRect(x + T - 2, y, 2, T);
      g.fillStyle = PAL.piedraLuz; g.fillRect(x + 2, y + 2, 8, 2);
      g.fillStyle = PAL.piedraSombra;
      g.fillRect(x + 15, y + 9, 2, 9); g.fillRect(x + 17, y + 16, 6, 2);

    // ---- ETAPA 3 ----
    } else if (t === M.PLATACT) {                  // puente mágico ya activo
      g.fillStyle = PAL.magiaFondo; g.fillRect(x, y, T, T);
      g.fillStyle = PAL.magia; g.fillRect(x, y, T, 5);
      g.fillStyle = PAL.magiaClaro; g.fillRect(x + 3, y + 2, 6, 2);
      for (let i = 0; i < 3; i++) { g.fillStyle = i % 2 ? PAL.magiaFondo : "#4a3190"; g.fillRect(x + i * 11, y + 8, 9, T - 8); }
      g.fillStyle = "rgba(239,228,255,.75)"; g.fillRect(x, y, T, 2);
    } else if (t === M.PLATAFORMA) {               // sitio donde APARECERÁ
      g.strokeStyle = "rgba(201,167,255,.45)"; g.lineWidth = 2;
      g.setLineDash([5, 5]); g.strokeRect(x + 2, y + 8, T - 4, T - 10); g.setLineDash([]);
      g.fillStyle = "rgba(201,167,255,.14)"; g.fillRect(x + 2, y + 8, T - 4, T - 10);
    } else if (t === M.PUERTA) {                   // puerta mágica (la abre ella)
      g.fillStyle = "#2a1b4d"; g.fillRect(x + 2, y, T - 4, T);
      g.fillStyle = PAL.magiaFondo; g.fillRect(x + 5, y, T - 10, T);
      g.fillStyle = PAL.magia;
      for (let i = 0; i < 4; i++) g.fillRect(x + 9, y + 4 + i * 8, 4, 4);
      g.fillStyle = PAL.magiaClaro; g.fillRect(x + 10, y + 12, 2, 2);
    } else if (t === M.COMPUERTA) {                // compuerta pesada (la abre la roca)
      g.fillStyle = "#232338"; g.fillRect(x + 1, y, T - 2, T);
      g.fillStyle = "#4c4c6e"; g.fillRect(x + 5, y, 5, T); g.fillRect(x + 19, y, 5, T);
      g.fillStyle = "#6a6a92"; g.fillRect(x + 5, y, 2, T); g.fillRect(x + 19, y, 2, T);
      g.fillStyle = PAL.oro; g.fillRect(x + 13, y + 13, 6, 6);
      g.fillStyle = PAL.oroSombra; g.fillRect(x + 15, y + 15, 2, 2);
    } else if (t === M.PLACA) {                    // placa de presión en el suelo
      g.fillStyle = "#3a3a58"; g.fillRect(x + 2, y + 24, T - 4, 8);
      g.fillStyle = s.placaActiva ? PAL.oro : "#8d8db4";
      g.fillRect(x + 4, y + 26, T - 8, 4);
      if (s.placaActiva) { g.fillStyle = "rgba(255,210,63,.4)"; g.fillRect(x + 2, y + 22, T - 4, 10); }
    // ---- ETAPA 9: bloques nuevos del editor ----
    } else if (t === M.CESPED) {                  // bloque de hierba (sólido)
      g.fillStyle = "#156b3e"; g.fillRect(x, y, T, T);
      g.fillStyle = PAL.cesped; g.fillRect(x + 1, y + 1, T - 2, T - 2);
      g.fillStyle = PAL.cespedLuz; g.fillRect(x + 1, y + 1, T - 2, 4);
      for (let i = 0; i < 3; i++) {
        const bx = x + 5 + i * 9, bh = 5 + ((c * 3 + i * 5) % 6);
        g.fillStyle = i % 2 ? PAL.cespedLuz : "#105834";
        g.fillRect(bx, y + 9 + (i * 7) % 12, 3, bh);
      }
      g.fillStyle = "#0e5a33"; g.fillRect(x + 1, y + T - 3, T - 2, 2);
    } else if (t === M.AGUA) {                    // agua: se nada dentro
      const hayEncima = f > 0 && s.mapa[f - 1][c] === M.AGUA;
      g.fillStyle = "rgba(34,104,182,.68)"; g.fillRect(x, y, T, T);
      g.fillStyle = "rgba(140,214,255,.30)";
      g.fillRect(x, y + 15 + Math.round(Math.sin((s.tiempo + c * 9) / 15) * 3), T, 5);
      if (!hayEncima) {                           // superficie con su oleaje
        const ol = Math.round(Math.sin((s.tiempo + c * 11) / 13) * 2);
        g.fillStyle = "rgba(206,240,255,.85)"; g.fillRect(x, y + 2 + ol, T, 3);
        g.fillStyle = "rgba(255,255,255,.55)";
        g.fillRect(x + ((c * 7 + Math.floor(s.tiempo / 4)) % 22), y + ol, 7, 2);
      }
    } else if (t === M.RAMPA_S || t === M.RAMPA_B) {   // cuña que se sube/baja
      const sube = t === M.RAMPA_S;
      g.fillStyle = PAL.tierra;                   // masa de tierra del triángulo
      g.beginPath();
      if (sube) { g.moveTo(x, y + T); g.lineTo(x + T, y + T); g.lineTo(x + T, y); }
      else { g.moveTo(x, y); g.lineTo(x, y + T); g.lineTo(x + T, y + T); }
      g.closePath(); g.fill();
      g.fillStyle = PAL.tierraLuz;
      for (let i = 1; i < 4; i++) {
        const px = x + i * 7, py = sube ? y + T - (px - x) * 0.5 : y + (px - x) * 0.5;
        g.fillRect(Math.round(px), Math.round(py + 4), 3, 2);
      }
      g.strokeStyle = PAL.cesped; g.lineWidth = 4;  // hierba por la que andas
      g.beginPath();
      if (sube) { g.moveTo(x, y + T - 2); g.lineTo(x + T, y - 2); }
      else { g.moveTo(x, y - 2); g.lineTo(x + T, y + T - 2); }
      g.stroke();
      g.strokeStyle = PAL.cespedLuz; g.lineWidth = 2;
      g.stroke();
    } else if (t === M.PLATA_UNI) {               // semisólida: solo frena al caer
      g.fillStyle = "#5b3d26"; g.fillRect(x, y, T, 6);
      g.fillStyle = "#a3743f"; g.fillRect(x, y, T, 4);
      g.fillStyle = "#cfa062"; g.fillRect(x, y, T, 1);
      g.fillStyle = "#3f2a19";
      g.fillRect(x + 4, y + 3, 3, 3); g.fillRect(x + T - 7, y + 3, 3, 3);
      g.fillRect(x + 14, y + 5, 4, 2);
    } else if (t === M.PUERTA2) {                 // puerta del circuito 2
      g.fillStyle = "#0f3138"; g.fillRect(x + 2, y, T - 4, T);
      g.fillStyle = "#1d6b70"; g.fillRect(x + 5, y, T - 10, T);
      g.fillStyle = "#3ce0d2";
      for (let i = 0; i < 4; i++) g.fillRect(x + 9, y + 4 + i * 8, 4, 4);
      g.fillStyle = "#d8fffb"; g.fillRect(x + 10, y + 12, 2, 2);
    } else if (t === M.COMPUERTA2) {              // compuerta del circuito 2
      g.fillStyle = "#1a3236"; g.fillRect(x + 1, y, T - 2, T);
      g.fillStyle = "#2e777a"; g.fillRect(x + 5, y, 5, T); g.fillRect(x + 19, y, 5, T);
      g.fillStyle = "#46a3a5"; g.fillRect(x + 5, y, 2, T); g.fillRect(x + 19, y, 2, T);
      g.fillStyle = "#3ce0d2"; g.fillRect(x + 13, y + 13, 6, 6);
      g.fillStyle = "#0e4a4e"; g.fillRect(x + 15, y + 15, 2, 2);
    } else if (t === M.PLACA2) {                  // placa del circuito 2
      g.fillStyle = "#21474e"; g.fillRect(x + 2, y + 24, T - 4, 8);
      g.fillStyle = s.placa2Activa ? "#3ce0d2" : "#79a9ad";
      g.fillRect(x + 4, y + 26, T - 8, 4);
      if (s.placa2Activa) { g.fillStyle = "rgba(60,224,210,.4)"; g.fillRect(x + 2, y + 22, T - 4, 10); }
    } else if (t === M.PLANTA) {                   // planta mágica (solo ella)
      const flor = s.plantas.find((p) => p.c === c && p.f === f);
      const on = flor && flor.activada;
      g.fillStyle = PAL.cesped; g.fillRect(x + 15, y + 14, 2, 18);
      g.fillStyle = PAL.cespedLuz; g.fillRect(x + 12, y + 22, 4, 3); g.fillRect(x + 17, y + 26, 4, 3);
      g.fillStyle = on ? PAL.magiaClaro : PAL.magia;
      disc(g, x + 16, y + 11, 8);
      g.fillStyle = on ? PAL.oro : PAL.magiaFondo;
      disc(g, x + 16, y + 11, 4);
      g.fillStyle = "rgba(239,228,255,.35)"; disc(g, x + 16, y + 11, 11);
      g.fillStyle = PAL.cesped; g.fillRect(x + 8, y + 30, 16, 2);
    } else if (t === M.META) {                    // meta
      const pulso = 0.5 + 0.5 * Math.sin(s.tiempo / 12);
      g.fillStyle = "rgba(255,210,63," + (0.18 + 0.22 * pulso).toFixed(3) + ")";
      g.fillRect(x - 4, 0, T + 8, VH);
      g.fillStyle = PAL.oroSombra; g.fillRect(x + 14, y + 6, 4, 26);
      g.fillStyle = PAL.oro; g.fillRect(x + 18, y + 6, 14, 10);
      g.fillStyle = "#fff6d0"; g.fillRect(x + 20, y + 8, 6, 3);

    /* ========================================================
       FASE 2.13 — LOS 8 BLOQUES NUEVOS (10 cuadros, pixel art
       propio: cada uno se distingue de un vistazo y de sus
       estados; nada de reutilizar el dibujo de otro bloque)
       ======================================================== */
    } else if (t === M.B_UNI) {                   // _ plataforma unidireccional
      const b = s.bloquesIdx && s.bloquesIdx.get(c + "," + f);
      const muros = !b || (b.props && b.props.muros !== 0);
      g.fillStyle = "#4a3320"; g.fillRect(x, y, T, 12);
      g.fillStyle = "#a3743f"; g.fillRect(x, y, T, 9);
      g.fillStyle = "#cfa062"; g.fillRect(x, y, T, 3);
      g.fillStyle = "#7a5730";
      g.fillRect(x + 6, y + 5, 4, 2); g.fillRect(x + 22, y + 5, 4, 2);
      if (muros) {                                 // laterales que bloquean
        g.fillStyle = "#6b4a2f";
        g.fillRect(x, y, 4, 17); g.fillRect(x + T - 4, y, 4, 17);
        g.fillStyle = "#a3743f";
        g.fillRect(x, y, 2, 17); g.fillRect(x + T - 2, y, 2, 17);
      }
      g.fillStyle = "rgba(163,116,63,.85)";        // chevrons: se pasa subiendo
      for (const bx of [x + 9, x + 19]) {
        g.beginPath();
        g.moveTo(bx, y + 25); g.lineTo(bx + 5, y + 19); g.lineTo(bx + 10, y + 25);
        g.lineTo(bx + 7, y + 25); g.lineTo(bx + 5, y + 22); g.lineTo(bx + 3, y + 25);
        g.closePath(); g.fill();
      }
    } else if (t === M.B_IMPUL) {                 // > bloque impulsor
      const b = s.bloquesIdx && s.bloquesIdx.get(c + "," + f);
      const dir = b && b.props ? (b.props.dir | 0) : 0;
      const pulso = 0.6 + 0.4 * Math.sin(s.tiempo / 7);
      g.fillStyle = "#2b2b40"; g.fillRect(x, y, T, T);
      g.fillStyle = "#4c4c72"; g.fillRect(x + 2, y + 2, T - 4, T - 4);
      g.fillStyle = "#3a3a58"; g.fillRect(x + 5, y + 5, T - 10, T - 10);
      g.fillStyle = "rgba(255,150,60," + pulso.toFixed(3) + ")";
      g.fillRect(x + 6, y + 6, T - 12, 3);
      const cx = x + 16, cy = y + 17, r = 8;       // chevrons hacia «dir»
      const apunta = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir] || [0, -1];
      g.save();
      g.translate(cx, cy);
      g.rotate(Math.atan2(apunta[1], apunta[0]) + Math.PI / 2);
      g.fillStyle = "#ff9a3c";
      for (let i = 0; i < 2; i++) {
        const off = i * 6 - 3;
        g.beginPath();
        g.moveTo(-7, off + 4); g.lineTo(0, off - 3); g.lineTo(7, off + 4);
        g.lineTo(4, off + 4); g.lineTo(0, off); g.lineTo(-4, off + 4);
        g.closePath(); g.fill();
      }
      g.restore();
      g.fillStyle = "#ffd9a0"; g.fillRect(x + 4, y + T - 6, T - 8, 2);
    } else if (t === M.B_EFI) {                   // % plataforma efímera
      const st = s.efimeras && s.efimeras[c + "," + f];
      g.fillStyle = "#6b5637"; g.fillRect(x, y, T, T);
      g.fillStyle = "#a58b58"; g.fillRect(x + 1, y + 1, T - 2, 14);
      g.fillStyle = "#c7ab74"; g.fillRect(x + 1, y + 1, T - 2, 4);
      g.strokeStyle = "#4a3b25"; g.lineWidth = 1;  // grietas
      g.beginPath();
      g.moveTo(x + 7, y + 4); g.lineTo(x + 11, y + 11); g.lineTo(x + 9, y + 18);
      g.moveTo(x + 21, y + 3); g.lineTo(x + 18, y + 10); g.lineTo(x + 22, y + 16);
      g.stroke();
      const carg = st && st.fase === 1 ? Math.max(1, st.carga || 1) : 0;
      const luces = st && st.fase === 1
        ? Math.max(0, Math.min(3, Math.ceil(st.t / (carg / 3)))) : 0;
      for (let i = 0; i < 3; i++) {               // cuenta atrás: 3 luces
        g.fillStyle = st && st.fase === 1
          ? (i < luces ? "#ffcf6b" : "#6b5637") : "#8a7349";
        g.fillRect(x + 6 + i * 8, y + 21, 5, 5);
      }
      g.fillStyle = "rgba(74,59,37,.9)"; g.fillRect(x + 1, y + T - 3, T - 2, 2);
    } else if (t === M.B_EFI_OC) {                // % hundida (fantasma)
      g.fillStyle = "rgba(199,171,116,.10)"; g.fillRect(x + 1, y + 1, T - 2, T - 2);
      g.strokeStyle = "rgba(199,171,116,.55)"; g.lineWidth = 2;
      g.setLineDash([4, 4]); g.strokeRect(x + 3, y + 3, T - 6, T - 6);
      g.setLineDash([]);
      g.fillStyle = "rgba(199,171,116,.5)";
      for (let i = 0; i < 3; i++) g.fillRect(x + 6 + i * 8, y + 14, 5, 5);
    } else if (t === M.B_CINTA) {                 // ~ cinta transportadora
      const b = s.bloquesIdx && s.bloquesIdx.get(c + "," + f);
      const izq = b && b.props && b.props.dir < 0;
      g.fillStyle = "#2f3440"; g.fillRect(x, y, T, T);
      g.fillStyle = "#454c5e"; g.fillRect(x, y + 3, T, T - 6);
      g.fillStyle = "#5b6478"; g.fillRect(x, y + 4, T, 3);
      for (const rx of [x + 7, x + 25]) {          // rodillos
        g.fillStyle = "#8d97ad"; g.beginPath(); g.arc(rx, y + 16, 6, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#2f3440"; g.beginPath(); g.arc(rx, y + 16, 2, 0, Math.PI * 2); g.fill();
      }
      const des = ((s.tiempo * (izq ? -2 : 2)) % 16 + 16) % 16;
      g.fillStyle = "#c9d2e6";                    // flechas en marcha
      for (let i = -1; i < 3; i++) {
        const bx = x + des + i * 16;
        if (bx < x + 2 || bx > x + T - 10) continue;
        g.beginPath();
        if (!izq) { g.moveTo(bx, y + 12); g.lineTo(bx + 7, y + 16); g.lineTo(bx, y + 20); }
        else { g.moveTo(bx + 7, y + 12); g.lineTo(bx, y + 16); g.lineTo(bx + 7, y + 20); }
        g.closePath(); g.fill();
      }
    } else if (t === M.B_SENAL) {                 // S señal (cerrado)
      g.fillStyle = "#232338"; g.fillRect(x + 1, y, T - 2, T);
      g.fillStyle = "#4c4c6e"; g.fillRect(x + 5, y, 4, T); g.fillRect(x + 15, y, 4, T);
      g.fillStyle = "#232338"; g.fillRect(x + 7, y + 10, 8, 5);
      g.fillStyle = "#6a6a92"; g.fillRect(x + 5, y, 2, T); g.fillRect(x + 15, y, 2, T);
      g.fillStyle = "#8d8db4"; g.fillRect(x + 3, y + 4, 26, 3);
      g.fillStyle = "#3a3a58"; g.fillRect(x + 21, y + 6, 7, 7);
      g.fillStyle = "#ff5a6a"; g.fillRect(x + 23, y + 8, 3, 3);   // luz: SIN señal
    } else if (t === M.B_SENAL_ABI) {             // S señal (abierto)
      g.fillStyle = "#232338"; g.fillRect(x + 1, y, T - 2, 5); g.fillRect(x + 1, y + T - 5, T - 2, 5);
      g.fillStyle = "#4c4c6e"; g.fillRect(x + 5, y, 4, 5); g.fillRect(x + 15, y + T - 5, 4, 5);
      g.fillStyle = "rgba(60,224,210,.16)"; g.fillRect(x + 3, y + 6, T - 6, T - 12);
      g.fillStyle = "#3ce0d2";                    // campo de energía abierto
      for (let i = 0; i < 4; i++)
        g.fillRect(x + 5, y + 9 + i * 6 + Math.round(Math.sin((s.tiempo + i * 7) / 9)), T - 10, 2);
      g.fillStyle = "#21474e"; g.fillRect(x + 21, y + 6, 7, 7);
      g.fillStyle = "#3ce0d2"; g.fillRect(x + 23, y + 8, 3, 3);   // luz: CON señal
    } else if (t === M.B_HIELO) {                 // H bloque de hielo
      g.fillStyle = "#5aa8dd"; g.fillRect(x, y, T, T);
      g.fillStyle = "#8fd0f7"; g.fillRect(x + 2, y + 2, T - 4, T - 4);
      g.fillStyle = "#bfe8ff"; g.fillRect(x + 2, y + 2, T - 4, 6);
      g.fillStyle = "#e9f8ff"; g.fillRect(x + 4, y + 4, 9, 3);
      g.fillStyle = "#6dbbe8";                    // grietas interiores
      g.fillRect(x + 12, y + 9, 2, 12); g.fillRect(x + 9, y + 17, 8, 2);
      g.fillRect(x + 19, y + 12, 2, 9); g.fillRect(x + 16, y + 19, 7, 2);
      g.fillStyle = "#4b93c9"; g.fillRect(x, y + T - 3, T, 3); g.fillRect(x + T - 3, y, 3, T);
    } else if (t === M.B_REBOTE) {                // ^ bloque de rebote
      g.fillStyle = "#2b2b40"; g.fillRect(x, y + 2, T, 6);     // placa superior
      g.fillStyle = "#5b6478"; g.fillRect(x, y + 2, T, 3);
      g.fillStyle = "#8d97ad";                    // muelle (zigzag)
      for (let i = 0; i < 4; i++) {
        const yy = y + 9 + i * 5;
        g.fillRect(x + 8 + (i % 2 ? 8 : 0), yy, 8, 3);
        g.fillRect(x + 8, yy + 3, 2, 2); g.fillRect(x + 22, yy + 3, 2, 2);
      }
      g.fillStyle = "#2b2b40"; g.fillRect(x, y + T - 6, T, 6);  // placa inferior
      g.fillStyle = "#4c4c72"; g.fillRect(x, y + T - 6, T, 2);
      g.fillStyle = "#ff9a3c";                    // resorte vivo
      const br = Math.round(2 + 2 * Math.sin(s.tiempo / 6));
      g.fillRect(x + 14, y + 14, 4, br + 4);
    } else if (t === M.B_PELIGRO) {               // ! bloque de peligro
      const pulso = 0.55 + 0.45 * Math.sin(s.tiempo / 8);
      g.fillStyle = "rgba(140,20,30," + (0.35 * pulso).toFixed(3) + ")";
      g.fillRect(x - 2, y - 2, T + 4, T + 4);
      g.fillStyle = "#3a1420"; g.fillRect(x, y + 20, T, 12);
      g.fillStyle = "#5c1e2c"; g.fillRect(x, y + 20, T, 4);
      for (let i = 0; i < 4; i++) {               // pinchos
        const bx = x + 1 + i * 8;
        g.fillStyle = i % 2 ? "#ff4d5e" : "#ff8b8b";
        g.beginPath();
        g.moveTo(bx, y + 20); g.lineTo(bx + 4, y + 4 + (i % 2) * 3); g.lineTo(bx + 8, y + 20);
        g.closePath(); g.fill();
        g.fillStyle = "#ffd9dc"; g.fillRect(bx + 3, y + 7 + (i % 2) * 3, 2, 3);
      }
      g.fillStyle = "rgba(255,210,63," + (0.5 * pulso).toFixed(3) + ")";
      g.fillRect(x + 4, y + 26, T - 8, 2);        // franja de aviso
    }
  }

  function dibujarFlor(g, d) {
    const x = d.x, y = d.y;
    g.fillStyle = PAL.cesped;
    g.fillRect(x + 15, y - 10, 2, 10);
    g.fillRect(x + 12, y - 7, 3, 2); g.fillRect(x + 17, y - 9, 3, 2);
    g.fillStyle = PAL.flores[d.v];
    g.fillRect(x + 13, y - 14, 6, 5);
    g.fillRect(x + 14, y - 15, 4, 1);
    g.fillStyle = "#fff0f7";
    g.fillRect(x + 15, y - 13, 2, 2);
  }

  function dibujarRoca(g, r) {
    const x = Math.round(r.x), y = Math.round(r.y);
    g.fillStyle = "#3b3b57"; g.fillRect(x, y, r.w, r.h);
    g.fillStyle = "#56567a"; g.fillRect(x + 2, y + 2, r.w - 4, r.h - 6);
    g.fillStyle = "#6f6f96"; g.fillRect(x + 4, y + 4, 10, 4);
    g.fillStyle = "#2b2b44";
    g.fillRect(x + 14, y + 12, 3, 12); g.fillRect(x + 6, y + 20, 8, 3);
    g.fillStyle = "#46466a"; g.fillRect(x, y + r.h - 3, r.w, 3);
    g.fillStyle = "#7ea86a"; g.fillRect(x + 3, y + 1, 7, 3);  // musguito
  }

  // ---------- Personajes con sus skins ----------
  // La daga de él (pliego §12): hoja CORTA con gavilanes anchos, para que se
  // lea como daga y no como espada larga. Y solo se saca cuando va a usarla:
  // no está en la mano en reposo, aparece mientras dura el tajo (s.ataque > 0)
  // y vuelve a guardarse al terminar. Se dibuja sobre el sprite.
  function dibujarEspada(g, e, activa) {
    if (!activa || s.ataque <= 0) return;         // en reposo no la lleva
    const mira = e.dir > 0 ? 1 : -1;
    const t = 1 - s.ataque / M.DUR_ATAQUE;        // 0 al empezar, 1 al terminar
    const ang = -0.45 + t * 2.3;                  // la saca y barre hasta abajo
    g.save();
    g.translate(Math.round(e.x + e.w / 2 + mira * 7), Math.round(e.y + 17));
    g.scale(mira, 1);
    g.rotate(ang);
    // hoja de 21 px (corta) con punta en triángulo
    g.fillStyle = "#e9f1ff"; g.fillRect(0, -22, 5, 16);            // hoja
    g.beginPath(); g.moveTo(0, -22); g.lineTo(2.5, -27); g.lineTo(5, -22);
    g.closePath(); g.fill();                                       // punta
    g.fillStyle = "#ffffff"; g.fillRect(1, -22, 1, 16);            // brillo
    g.fillStyle = "#93a9cf"; g.fillRect(4, -22, 1, 16);            // filo
    g.fillStyle = "#c7d6f2"; g.fillRect(0, -7, 5, 2);              // base
    g.fillStyle = "#ffd23f"; g.fillRect(-3, -6, 11, 4);            // gavilanes anchos
    g.fillStyle = "#7a4b2a"; g.fillRect(1, -2, 3, 7);              // mango corto
    g.fillStyle = "#ffd23f"; g.fillRect(0, 5, 5, 3);               // pomo
    g.restore();
  }

  function poseDe(s, e, esElActivo) {
    if (esElActivo) {
      if (s.activo === "h" && s.ataque > 0) return "disparar";
      if (s.activo === "p" && (s.magiaCd > 10 || s.naturalCd > 16)) return "disparar";
    }
    if (!e.suelo) return "saltar";
    if (Math.abs(e.vx) > 0.3) return "caminar";
    return "idle";
  }

  function dibujarPersonaje(g, tipo, e, esElActivo) {
    const sk = PJ.actual(tipo).sk;
    const escala = PJ.escalaSet(sk.set, PJ.ALTO[tipo], PJ.BASE[tipo]);
    const pose = poseDe(s, e, esElActivo);

    // sombra
    g.fillStyle = "rgba(10,14,36,.35)";
    g.fillRect(Math.round(e.x) + 2, Math.round(e.y) + e.h - 3, 18, 4);

    // halo del que controlas (para no perderlo de vista)
    if (esElActivo) {
      g.strokeStyle = tipo === "hombre" ? "rgba(255,210,63,.55)" : "rgba(239,228,255,.55)";
      g.lineWidth = 1;
      g.strokeRect(Math.round(e.x) - 3.5, Math.round(e.y) - 3.5, e.w + 7, e.h + 7);
    }

    // ETAPA 4: parpadea mientras es invulnerable; tumbado si está caído
    const alfa0 = g.globalAlpha;
    if (e.incapacitado) g.globalAlpha = 0.55;
    else if (e.inv > 0 && Math.floor(s.tiempo / 5) % 2 === 0) g.globalAlpha = 0.4;

    // Un caído no se queda de pie: se gira 90º y descansa en el suelo
    // (el centro baja (h-w)/2 para que las "espaldas" toquen el suelo)
    const tumbado = e.incapacitado;
    if (tumbado) {
      g.save();
      g.translate(e.x + e.w / 2, e.y + e.h / 2 + (e.h - e.w) / 2);
      g.rotate(-Math.PI / 2);
      g.translate(-(e.x + e.w / 2), -(e.y + e.h / 2));
    }

    // FASE 2.3: si hay animación configurada para este personaje se dibuja el
    // fotograma correspondiente; si no, se conserva EXACTAMENTE el dibujo original.
    const animada = AN && AN.dibujar(g, e, s, "personaje:" + tipo);
    if (!animada) PJ.dibujar(g, sk.set, pose, e.x, e.y, e.w, e.h, escala, e.dir < 0, 0, s.tiempo);

    if (tumbado) g.restore();
    g.globalAlpha = alfa0;

    // la daga de él (etapa 5): solo sale mientras va a usarla (tajo)
    if (tipo === "hombre" && !e.incapacitado) dibujarEspada(g, e, esElActivo);

    // ---- accesorios de habilidad ----
    const ex = Math.round(e.x), ey = Math.round(e.y);
    if (tipo === "hombre" && esElActivo) {
      if (s.ataque > 0) {
        // arco de la espada: de arriba abajo por delante
        const t = 1 - s.ataque / M.DUR_ATAQUE;               // 0 -> 1
        const a0 = -1.5 + t * 2.1, rad = 26;
        g.strokeStyle = "rgba(255,246,208,.85)"; g.lineWidth = 3;
        g.beginPath();
        g.arc(e.dir > 0 ? ex + e.w : ex, ey + 24, rad, e.dir > 0 ? a0 : Math.PI - a0, e.dir > 0 ? a0 + 1.2 : Math.PI - a0 + 1.2);
        g.stroke();
        g.strokeStyle = "rgba(255,210,63,.5)"; g.lineWidth = 6;
        g.beginPath();
        g.arc(e.dir > 0 ? ex + e.w : ex, ey + 24, rad, e.dir > 0 ? a0 : Math.PI - a0, e.dir > 0 ? a0 + 1.2 : Math.PI - a0 + 1.2);
        g.stroke();
      }
      if (s.defendiendo) {                                  // escudo
        const sx = e.dir > 0 ? ex + e.w + 2 : ex - 9;
        g.fillStyle = "#2b3d63"; g.fillRect(sx, ey + 12, 7, 22);
        g.fillStyle = "#5b7ec2"; g.fillRect(sx + 1, ey + 13, 5, 20);
        g.fillStyle = PAL.oro; g.fillRect(sx + 2, ey + 21, 3, 4);
      }
    }
    if (tipo === "princesa") {                              // aura de luz
      const r = 10 + Math.sin(s.tiempo / 14) * 2;
      g.fillStyle = "rgba(255,241,196,.22)";
      disc(g, e.x + e.w / 2, e.y + e.h / 2, 26 + r);
      if (esElActivo && s.naturalCd > 16) {                 // chispas al usar la magia natural
        for (let i = 0; i < 5; i++) {
          const a = s.tiempo / 3 + i * 1.25, rr = 20 + i * 4;
          g.fillStyle = "rgba(239,228,255,.75)";
          g.fillRect(Math.round(e.x + e.w / 2 + Math.cos(a) * rr), Math.round(e.y + 18 + Math.sin(a) * rr), 2, 2);
        }
      }
      // ETAPA 6: "acción" de ella — orbe brillante en la mano mientras se
      // recarga el proyectil (su skin no tiene pose de ataque distinta, así
      // que el gesto de usar la magia se ve con este efecto).
      if (s.magiaCd > 0) {
        const mx = Math.round(e.dir > 0 ? e.x + e.w - 3 : e.x + 1);
        const my = Math.round(e.y + 15);
        const rr = 3 + Math.min(7, s.magiaCd / 3);
        g.fillStyle = "rgba(159,216,255,.35)"; disc(g, mx + 3, my + 3, rr + 3);
        g.fillStyle = "#cfe4ff"; disc(g, mx + 3, my + 3, rr);
        g.fillStyle = "#ffffff"; g.fillRect(mx + 2, my + 2, 3, 3);
      }
    }

    // ETAPA 4: si está en el suelo, sale el aviso de ayuda (barra al levantarlo)
    if (e.incapacitado) dibujarCaido(g, e);
  }

  // ETAPA 9: burbuja de "espera ahí" sobre el compañero (tecla Q)
  function burbujaEspera(g, e) {
    const cx = Math.round(e.x + e.w / 2), cy = Math.round(e.y - 15);
    g.fillStyle = "rgba(16,20,38,.92)";
    g.fillRect(cx - 13, cy - 9, 26, 16);
    g.beginPath(); g.moveTo(cx - 5, cy + 6); g.lineTo(cx + 3, cy + 6); g.lineTo(cx - 1, cy + 12);
    g.closePath(); g.fill();
    g.fillStyle = "#f3ecff";
    for (let i = 0; i < 3; i++) g.fillRect(cx - 8 + i * 6, cy - 3, 3, 3);
    g.strokeStyle = "rgba(243,236,255,.65)"; g.lineWidth = 1;
    g.strokeRect(cx - 12.5, cy - 8.5, 25, 15);
  }

  function dibujarProyectiles(g) {
    for (const b of s.proy) {
      const x = Math.round(b.x), y = Math.round(b.y);
      g.fillStyle = "rgba(201,167,255,.35)"; g.fillRect(x - b.vx * 2, y + 2, 14, 8);
      g.fillStyle = PAL.magia; g.fillRect(x, y, b.w, b.h);
      g.fillStyle = PAL.magiaClaro; g.fillRect(x + 3, y + 3, 5, 5);
      g.fillStyle = "#ffffff"; g.fillRect(x + 4, y + 4, 2, 2);
    }
  }

  // ============================================================
  //  ETAPA 4: ENEMIGOS Y EFECTOS DE COMBATE
  // ============================================================
  // FASE 2.1: el dibujo de los enemigos (girar, PINTA y
  // pintarEnemigo) vive ahora en bosque-skins.js (BOSQUE_SKINS),
  // con separación apariencia/lógica. El código se movió SIN
  // cambios: lo verifica el hash dorado de verificar-fase2.js.

  function dibujarEnemigos(g, camX) {
    for (const en of s.enemigos) {
      if (en.vivo && !en.visible) continue;           // la sombra, mientras no aparece
      if (!en.vivo && en.muriendo <= 0) continue;
      if (en.x + en.w < camX - 48 || en.x > camX + VW + 48) continue;
      // FASE 2.3: animación si está configurada; si no, el dibujo original.
      if (!(AN && AN.dibujar(g, en, s, "enemigo:" + en.tipo))) SK.pintarEnemigo(g, en);
      // barra de vida (solo si le han pegado)
      if (en.vivo && en.vida < en.vidaMax) {
        const bw = Math.max(22, en.w), bx = Math.round(en.x + en.w / 2 - bw / 2);
        const by = Math.round(en.y) - 9;
        g.fillStyle = "rgba(10,14,36,.85)"; g.fillRect(bx - 1, by - 1, bw + 2, 5);
        g.fillStyle = "#3a3a58"; g.fillRect(bx, by, bw, 3);
        g.fillStyle = en.vida / en.vidaMax > 0.5 ? "#7ee08a"
                    : en.vida / en.vidaMax > 0.25 ? "#ffd23f" : "#ff6b6b";
        g.fillRect(bx, by, Math.max(1, Math.round(bw * en.vida / en.vidaMax)), 3);
      }
    }
  }

  // ============================================================
  //  ETAPA 7: EL JEFE — EL GUARDIÁN DEL CORAZÓN (pliego §17)
  //  FASE 2.1: el dibujo del cuerpo vive en bosque-skins.js
  //  (BOSQUE_SKINS.pintarJefe); aquí queda el recorte de cámara.
  // ============================================================
  function dibujarJefe(g, camX) {
    const b = s.jefe;
    if (!b) return;
    if (b.x + b.w < camX - 80 || b.x > camX + VW + 80) return;
    // FASE 2.3: animación del jefe si está configurada; si no, su dibujo original.
    // FASE 2.6: cada jefe tiene su clave de animación (el Guardián sigue en "jefe").
    const claveAnim = b.jefeId && b.jefeId !== "guardian" ? b.jefeId : "jefe";
    if (!(AN && AN.dibujar(g, b, s, claveAnim))) SK.pintarJefe(g, b);
  }

  // Las raíces que crea en la fase 2: suben del suelo y retienen.
  // FASE 2.15: el dibujo vive en BOSQUE_JEFE.dibZona (entrada
  // `dibZona` del Guardián) para que el catálogo del editor pinte
  // EXACTAMENTE lo mismo que aquí sin duplicar ni una línea.
  function dibujarRaices(g, camX) {
    const JB = window.BOSQUE_JEFE;
    for (const r of s.raices) {
      if (r.x + r.w < camX - 40 || r.x > camX + VW + 40) continue;
      if (JB && typeof JB.dibZona === "function" && JB.dibZona(g, r, s)) continue;
      const x = Math.round(r.x), y = Math.round(r.y);
      const nace = r.t < 26;                          // recién salida: brilla
      g.fillStyle = nace ? "#8fbf5a" : "#5d4326";
      for (let i = 0; i < 4; i++) {                   // cuatro gajos que suben
        const alto = r.h - (i % 2) * 8;
        g.fillRect(x + 3 + i * 8, y + r.h - alto, 5, alto);
      }
      g.fillStyle = "#7fbf4f";                        // brotes verdes
      g.fillRect(x + 4, y + 6, 6, 6);
      g.fillRect(x + 20, y + 2, 6, 6);
      if (nace) {                                     // aviso al nacer
        g.fillStyle = "rgba(159,211,106,.5)";
        g.fillRect(x - 2, y - 5, r.w + 4, 4);
      }
    }
  }

  // Bolas de oscuridad que lanza el jefe (fase 1 del pliego)
  // FASE 2.6: los jefes nuevos llevan su propio dibujo de proyectil
  // (JB.dibProy con `p.clave`).
  // FASE 2.15: el Guardián TAMBIÉN pasa por JB.dibProy (su entrada
  // `dibProy` dibuja la misma bola de siempre, píxel a píxel): así
  // el editor previsualiza sus elementos con el código real.
  function dibujarProyJefe(g, camX) {
    const JB = window.BOSQUE_JEFE;
    for (const b of s.proyJefe) {
      if (b.x + b.w < camX - 30 || b.x > camX + VW + 30) continue;
      if (JB && typeof JB.dibProy === "function" && JB.dibProy(g, b, s)) continue;
      const cx = Math.round(b.x + b.w / 2), cy = Math.round(b.y + b.h / 2);
      g.fillStyle = "rgba(123,47,181,.45)";
      g.fillRect(cx - 9, cy - 9, 18, 18);
      g.fillStyle = "#3d1160";
      g.fillRect(cx - 6, cy - 6, 12, 12);
      g.fillStyle = "#d9b6ff";
      g.fillRect(cx - 2, cy - 2, 4, 4);
    }
  }

  // FASE 2.6: zonas del suelo de los jefes nuevos (charcos helados,
  // telarañas…). viven en b.zonas; el Guardián no tiene (usa raíces).
  function dibujarZonasJefe(g, camX) {
    const b = s.jefe;
    if (!b || !Array.isArray(b.zonas) || !b.zonas.length) return;
    const JB = window.BOSQUE_JEFE;
    for (const z of b.zonas) {
      if (z.x + z.w < camX - 40 || z.x > camX + VW + 40) continue;
      if (JB && typeof JB.dibZona === "function" && JB.dibZona(g, z, s)) continue;
      g.fillStyle = "rgba(159,216,255,.5)";
      g.fillRect(Math.round(z.x), Math.round(z.y), z.w, z.h);
    }
  }

  // Ataque combinado (fase final): haz de él + haz de ella sobre el jefe
  function dibujarAtaqueCombinado(g) {
    const b = s.jefe;
    if (!b || b.combinado <= 0) return;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    for (const par of [[s.j, "#ffd23f"], [s.p, "#9b6bff"]]) {
      const q = par[0];
      g.strokeStyle = par[1];
      g.lineWidth = 3 + Math.sin(s.tiempo / 3) * 2;
      g.globalAlpha = 0.8;
      g.beginPath();
      g.moveTo(Math.round(q.x + q.w / 2), Math.round(q.y + 16));
      g.lineTo(Math.round(cx), Math.round(cy));
      g.stroke();
      g.globalAlpha = 1;
    }
    g.lineWidth = 1;
    if (b.combinado % 6 < 3) {                        // destellos blancos
      g.fillStyle = "rgba(255,255,255,.45)";
      g.fillRect(cx - 44, cy - 44, 88, 88);
    }
  }

  // Barra de vida del jefe: centro superior, bajo el cronómetro (§17)
  function dibujarJefeVida(g) {
    const b = s.jefe;
    if (!b || !b.vivo) return;
    const w = 300, h = 12, x = Math.round((VW - w) / 2), y = 46;
    g.font = "bold 10px system-ui, sans-serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    const etiqueta = (b.nombre || "GUARDIÁN DEL CORAZÓN").toUpperCase() +
                     " · FASE " + b.fase;
    const ancho = Math.ceil(g.measureText(etiqueta).width);
    g.fillStyle = "rgba(10,14,36,.75)";              // fondo del rótulo
    g.fillRect(Math.round(VW / 2 - ancho / 2) - 5, y - 14, ancho + 10, 13);
    g.fillStyle = "#e9e4ff";
    g.fillText(etiqueta, VW / 2, y - 7);
    g.fillStyle = "rgba(10,14,36,.72)";
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle = "#2a1830";
    g.fillRect(x, y, w, h);
    const p = Math.max(0, Math.min(1, b.vida / b.vidaMax));
    g.fillStyle = b.fase >= 4 ? "#ffd23f" : b.fase >= 3 ? "#ff5b6e" : "#c0392b";
    g.fillRect(x, y, Math.round(w * p), h);
    g.fillStyle = "rgba(10,14,36,.85)";               // divisiones de fase
    for (let i = 1; i < 4; i++) g.fillRect(x + Math.round(w * i / 4), y, 2, h);
    g.textAlign = "left"; g.textBaseline = "alphabetic";
  }

  // Recompensa del enemigo: un corazoncito que flota en el suelo
  function dibujarEsencias(g) {
    for (const es of s.esencias) {
      const x = Math.round(es.x), y = Math.round(es.y);
      const alfa = es.vida < 100 && Math.floor(es.vida / 6) % 2 === 0 ? 0.35 : 1;
      const pulso = (0.6 + 0.4 * Math.sin(es.t / 8)).toFixed(2);
      g.globalAlpha = alfa;
      g.fillStyle = "rgba(255,143,163," + (0.28 * pulso).toFixed(3) + ")";
      disc(g, x + 6, y + 6, 11);
      g.fillStyle = "#ff8fa3";
      g.fillRect(x + 2, y + 3, 4, 4); g.fillRect(x + 7, y + 3, 4, 4);
      g.fillRect(x + 3, y + 6, 8, 3); g.fillRect(x + 5, y + 9, 4, 2);
      g.fillStyle = "#ffe1e8"; g.fillRect(x + 3, y + 4, 2, 2);
      g.globalAlpha = 1;
    }
  }

  // ============================================================
  //  ETAPA 5: MONEDAS, CRISTALES, FLORES, CORAZONES Y PUNTOS
  // ============================================================
  function dibujarColeccionables(g) {
    for (const it of s.coleccionables) {
      const x = Math.round(it.x), y = Math.round(it.y);
      const yy = y + Math.round(Math.sin((it.t + it.c * 7) / 12) * 2);   // flotan
      if (it.tipo === "moneda") {
        const giro = Math.abs(Math.cos(it.t / 10));          // gira sobre sí misma
        g.fillStyle = "#a8741a"; g.fillRect(x + 7 - 6 * giro, yy, 12 * giro, 14);
        g.fillStyle = "#ffd23f"; g.fillRect(x + 7 - 5 * giro, yy + 1, 10 * giro, 12);
        g.fillStyle = "#fff3c4"; g.fillRect(x + 7 - 3 * giro, yy + 3, 3 * giro, 7);
      } else if (it.tipo === "cristal") {
        const pulso = (0.3 + 0.25 * Math.sin(it.t / 6)).toFixed(2);
        g.fillStyle = "rgba(155,232,255," + pulso + ")";
        g.fillRect(x - 2, yy - 2, 18, 18);
        g.fillStyle = "#7fdcf5";
        g.beginPath();
        g.moveTo(x + 7, yy); g.lineTo(x + 14, yy + 6);
        g.lineTo(x + 7, yy + 14); g.lineTo(x, yy + 6);
        g.closePath(); g.fill();
        g.fillStyle = "#e6fbff"; g.fillRect(x + 6, yy + 2, 2, 6);
      } else if (it.tipo === "flor") {
        const sway = Math.round(Math.sin(it.t / 14));
        g.fillStyle = "#4f9b5f"; g.fillRect(x + 6 + sway, yy + 7, 2, 7);   // tallo
        g.fillStyle = "#ff9ecb";
        g.fillRect(x + 5 + sway, yy, 4, 4); g.fillRect(x + 5 + sway, yy + 8, 4, 4);
        g.fillRect(x + 1 + sway, yy + 4, 4, 4); g.fillRect(x + 9 + sway, yy + 4, 4, 4);
        g.fillStyle = "#ffd23f"; g.fillRect(x + 5 + sway, yy + 4, 4, 4);
      } else if (it.tipo === "estrella") {
        // FASE 2.10.3: la estrella tenía rama propia. Antes no existía y
        // caía en el `else` genérico, que dibujaba un CORAZÓN: por eso la
        // tarjeta «Estrella +500» salía idéntica a «Corazón +250».
        const brillo = 0.30 + 0.16 * Math.sin(it.t / 6);
        g.fillStyle = "rgba(255,233,163," + brillo.toFixed(2) + ")";
        g.fillRect(x - 3, yy - 3, 20, 20);
        pintarEstrella(g, x, yy, "#ffe9a3", 2);
        g.fillStyle = "#fffdf0"; g.fillRect(x + 4, yy + 3, 2, 2);
      } else if (it.tipo === "corazon") {
        // el corazón, ahora EXPLÍCITO (ya no es el cajón de sastre)
        const late = 1 + Math.round(Math.sin(it.t / 8));     // late un poco
        g.fillStyle = "rgba(255,95,126,.22)";
        g.fillRect(x - 3, yy - 3, 20 * late, 20 * late);
        pintarCorazon(g, x, yy + 1, "#ff5f7e", 2);
        g.fillStyle = "#ffd9e0"; g.fillRect(x + 2, yy + 3, 2, 2);
      } else {
        // Respaldo neutral: NUNCA un corazón, para que ningún tipo de
        // recompensa vuelva a disfrazarse de corazón por falta de rama.
        g.fillStyle = "rgba(200,210,235,.55)";
        g.fillRect(x + 5, yy + 3, 6, 6);
        g.fillStyle = "#eef2ff"; g.fillRect(x + 7, yy + 5, 2, 2);
      }
    }
  }

  // Marcador arriba a la derecha: puntos y combo (pliego §12)
  function dibujarPuntos(g) {
    const txt = String(Math.min(999999, s.puntos)).padStart(5, "0");
    const enCombo = s.combo > 1 && (s.tiempo - s.ultimoAbatido) <= M.COMBO_VENTANA;
    const w = 132, h = enCombo ? 46 : 28, x = VW - w - 8, y = 8;
    g.fillStyle = "rgba(10,14,36,.62)"; g.fillRect(x, y, w, h);
    g.strokeStyle = "rgba(201,167,255,.4)"; g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.textBaseline = "middle"; g.textAlign = "left";
    g.font = "bold 11px system-ui, sans-serif";
    g.fillStyle = "#a89ecf"; g.fillText("PUNTOS", x + 9, y + 14);
    g.font = "bold 16px ui-monospace, monospace"; g.textAlign = "right";
    g.fillStyle = "#ffd23f"; g.fillText(txt, x + w - 9, y + 14);
    if (enCombo) {
      g.textAlign = "left"; g.font = "bold 12px system-ui, sans-serif";
      g.fillStyle = "#ff8fa3"; g.fillText("COMBO x" + s.combo, x + 9, y + 33);
      g.textAlign = "right"; g.fillStyle = "#ffd23f";
      g.fillText("+" + (M.PTS_ENEMIGO || 100) * s.combo, x + w - 9, y + 33);
    }
    g.textBaseline = "alphabetic"; g.textAlign = "left";
  }

  // ETAPA 6: cronómetro del nivel (pliego §15) — se dibuja en el centro
  function dibujarTiempo(g) {
    const seg = Math.floor(s.tiempo / 60);
    const txt = String(Math.floor(seg / 60)).padStart(2, "0") + ":" + String(seg % 60).padStart(2, "0");
    const w = 74, x = Math.round((VW - w) / 2), y = 8, h = 24;
    g.fillStyle = "rgba(10,14,36,.62)"; g.fillRect(x, y, w, h);
    g.strokeStyle = "rgba(201,167,255,.4)"; g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.textBaseline = "middle"; g.textAlign = "left";
    g.font = "bold 12px system-ui, sans-serif";
    g.fillStyle = "#a89ecf"; g.fillText("⏱", x + 8, y + h / 2 + 1);
    g.font = "bold 14px ui-monospace, monospace"; g.textAlign = "right";
    g.fillStyle = "#e9e4ff"; g.fillText(txt, x + w - 8, y + h / 2 + 1);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
  }

  // Chispas y números de daño (en coordenadas del mundo)
  function dibujarParticulas(g) {
    for (const p of s.particulas) {
      g.globalAlpha = Math.min(1, p.vida / 14);
      g.fillStyle = p.color;
      g.fillRect(Math.round(p.x), Math.round(p.y), 3, 3);
    }
    g.globalAlpha = 1;
  }

  function dibujarTextos(g) {
    g.font = "bold 14px system-ui, sans-serif";
    g.textAlign = "center";
    for (const t of s.textos) {
      g.globalAlpha = Math.min(1, t.vida / 16);
      g.fillStyle = "rgba(10,14,36,.85)";
      g.fillText(t.txt, Math.round(t.x) + 1, Math.round(t.y) + 1);
      g.fillStyle = t.color;
      g.fillText(t.txt, Math.round(t.x), Math.round(t.y));
    }
    g.globalAlpha = 1;
    g.textAlign = "left"; g.textBaseline = "alphabetic";
  }

  // Aviso de personaje caído + barra de cuando lo están levantando
  function dibujarCaido(g, e) {
    const cx = Math.round(e.x + e.w / 2), y = Math.round(e.y);
    const t = s.reviviendo > 0 ? "levantando…" : "PULSA K";
    g.font = "bold 11px system-ui, sans-serif";
    const w = Math.ceil(g.measureText(t).width) + 12;
    const parpadea = Math.floor(s.tiempo / 14) % 2 === 0;
    g.globalAlpha = parpadea ? 1 : 0.6;
    g.fillStyle = "rgba(16,12,32,.9)";
    g.fillRect(cx - w / 2, y - 44, w, 16);
    g.strokeStyle = "#ff6b6b"; g.lineWidth = 1;
    g.strokeRect(cx - w / 2 + 0.5, y - 43.5, w - 1, 15);
    g.fillStyle = "#ffd7d7";
    g.textAlign = "center";
    g.fillText(t, cx, y - 32);
    g.textAlign = "left";
    g.globalAlpha = 1;
    if (s.reviviendo > 0) {                          // barra de progreso
      g.fillStyle = "rgba(10,14,36,.9)"; g.fillRect(cx - 23, y - 52, 46, 7);
      g.fillStyle = "#ffd23f"; g.fillRect(cx - 22, y - 51, 44 * s.reviviendo, 5);
      g.strokeStyle = "#4f3f93"; g.strokeRect(cx - 23.5, y - 52.5, 46, 7);
    }
  }

  // Barra de vida arriba a la izquierda (pliego §5): 3 corazones por personaje
  const CORAZON = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
  // FASE 2.10.3: la estrella tenía dibujo PROPIO (antes caía en el `else`
  // del corazón y se pintaba como un corazón más). 7×7, mismo estilo.
  const ESTRELLA = ["...X...", "..XXX..", "XXXXXXX", ".XXXXX.", "..XXX..",
                    "..X.X..", ".X...X."];

  function pintarCorazon(g, x, y, color, esc) {
    g.fillStyle = color;
    for (let f = 0; f < CORAZON.length; f++)
      for (let c = 0; c < 7; c++)
        if (CORAZON[f][c] === "X") g.fillRect(x + c * esc, y + f * esc, esc, esc);
  }

  function pintarEstrella(g, x, y, color, esc) {
    g.fillStyle = color;
    for (let f = 0; f < ESTRELLA.length; f++)
      for (let c = 0; c < 7; c++)
        if (ESTRELLA[f][c] === "X") g.fillRect(x + c * esc, y + f * esc, esc, esc);
  }

  function dibujarCorazones(g) {
    const filas = [
      { txt: "ÉL", e: s.j, activo: s.activo === "h" },
      { txt: "ELLA", e: s.p, activo: s.activo === "p" }
    ];
    g.fillStyle = "rgba(10,14,36,.62)";
    g.fillRect(6, 6, 96, 46);
    g.strokeStyle = "rgba(201,167,255,.4)"; g.lineWidth = 1;
    g.strokeRect(6.5, 6.5, 95, 45);
    g.font = "bold 10px system-ui, sans-serif";
    g.textBaseline = "middle";

    filas.forEach((f, i) => {
      const y = 12 + i * 18;
      const caido = f.e.incapacitado;
      g.fillStyle = caido ? "#ff6b6b" : f.activo ? "#ffd23f" : "#a89ecf";
      g.fillText(f.txt, 12, y + 6);
      for (let h = 0; h < M.VIDAMAX; h++) {
        const x = 40 + h * 18;
        pintarCorazon(g, x, y, h < f.e.vida ? "#ff5f7e" : "#3a2a4a", 2);
        if (h < f.e.vida && f.e.inv > 0 && Math.floor(s.tiempo / 4) % 2 === 0) {
          g.fillStyle = "rgba(255,255,255,.75)";
          g.fillRect(x, y, 14, 12); g.fillStyle = "#ff5f7e";
        }
      }
      if (caido) {                                    // aspa sobre la fila
        g.fillStyle = "#ff4d4d";
        g.fillRect(40, y + 4, 52, 3);
        g.fillRect(58, y - 1, 3, 12);
      }
    });
    g.textBaseline = "alphabetic";
  }

  // ---------- Zona oscura: se pinta aparte y se le hace un agujero ----------
  // ETAPA 9: se oscurece CELDA A CELDA (s.oscuras = [[c,f],…]); antes se
  // rellenaba la columna entera y en el mapa ya no se podía pintar cuevas.
  function dibujarOscuridad(g, camX, camY, op) {
    camY = camY || 0;
    op = op || {};
    if (!s.oscuras || !s.oscuras.length) return;
    gOscura.clearRect(0, 0, VW, VH);
    gOscura.fillStyle = "rgba(6,8,20,.93)";
    for (const cel of s.oscuras) {
      const x = cel[0] * T - camX, y = cel[1] * T - camY;
      if (x <= -T || x >= VW || y <= -T || y >= VH) continue;   // fuera de pantalla
      gOscura.fillRect(Math.round(x), Math.round(y), T + 1, T + 1);
    }
    // agujero alrededor de la princesa (su luz) — la capa «Efectos»
    // puede apagarlo (oscuridad sin halo) en la vista previa del editor
    if (!op.sinHalo) {
      const pr = s.p;
      const lx = Math.round(pr.x + pr.w / 2 - camX), ly = Math.round(pr.y + pr.h / 2 - camY);
      const grad = gOscura.createRadialGradient(lx, ly, 10, lx, ly, LUZ);
      grad.addColorStop(0, "rgba(0,0,0,1)");
      grad.addColorStop(0.55, "rgba(0,0,0,.92)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      gOscura.globalCompositeOperation = "destination-out";
      gOscura.fillStyle = grad;
      gOscura.fillRect(lx - LUZ, ly - LUZ, LUZ * 2, LUZ * 2);
      gOscura.globalCompositeOperation = "source-over";
    }
    g.drawImage(capaOscura, 0, 0);
  }

  /* ============================================================
     FASE 2.10.2 — CAPA DE OSCURIDAD INDEPENDIENTE (solo pintura)
     ------------------------------------------------------------
     Se dibuja SOBRE el escenario ya pintado, en coordenadas de
     pantalla (fuera del translate). Es un modelo PROPIO
     (`oscuridadNivel`): ni celdas del terreno, ni caracteres
     físicos, ni bloques del motor. Las zonas de luz REVELAN el
     escenario original (no lo sustituyen por otro fondo). El HUD
     se pinta DESPUÉS, así que queda fuera de la máscara. No toca
     física, colisiones, hitboxes ni IA.

     FASE 2.12.1 — MISMO DIBUJO SIN LAG:
     · se pinta CELDA A CELDA sobre la cuadrícula de32 px (la
       misma rejilla pixel art de siempre, sin blur ni bordes
       difuminados);
     · solo se recorren las celdas VISIBLES (rango de cámara);
     · el valor de cada celda se guarda en CACHÉ y solo se
       recalcula si cambia la capa (ni un objeto nuevo por frame);
     · sin `filter`, sin degradados radiales, sin máscara del
       tamaño de la pantalla, sin `clearRect` gigante, sin
       partículas y sin reconstruir el escenario;
     · los rellenos se agrupan por cubeta de alfa: se cambia el
       `fillStyle` como mucho 31 veces por fotograma.
     ============================================================ */
  const OSC_ALFAS = [];                     // "rgba(6,8,20,0.032)" …
  const OSC_CUB = [];                       // cubetas reutilizables
  for (let i = 0; i < 32; i++) {
    OSC_ALFAS.push("rgba(6,8,20," + (i / 31).toFixed(3) + ")");
    OSC_CUB.push([]);
  }
  let oscCacheOsc = null, oscCacheClave = "", oscCacheMap = null;
  let oscCacheReconstr = 0, oscCacheEntradas = 0, oscCacheFallos = 0;

  // Luz de una fuente EN EL CENTRO de la celda (c,f). Mismo perfil
  // que el degradado original (0 → fuerza, 0,6 → 72 %, 1 → 0); la
  // extensión alarga la cola del haz en lugar de aplicar blur.
  function luzCelda(cx, cy, c, f, radio, fuerza, ext) {
    if (!(radio > 0) || !(fuerza > 0)) return 0;
    const dx = c * T + T / 2 - cx, dy = f * T + T / 2 - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d >= radio) return 0;
    const t = d / radio;
    let v = t < 0.6 ? (1 - 0.28 * (t / 0.6)) : (0.72 * (1 - (t - 0.6) / 0.4));
    if (ext > 0) v = Math.pow(v, 1 + ext / 24);      // «suavizado» sin blur
    return v * Math.min(1, Math.max(0, fuerza));
  }

  // Oscuridad ESTÁTICA de una celda (base + pintura + fuentes
  // fijas), ya con la opacidad aplicada. Con caché por celda.
  function oscuridadCelda(c, f, osc, op, inte, ext) {
    const clave = op + "/" + inte + "/" + ext;
    if (osc !== oscCacheOsc || clave !== oscCacheClave) {
      oscCacheOsc = osc; oscCacheClave = clave;
      oscCacheMap = new Map(); oscCacheEntradas = 0;
      oscCacheReconstr++;
    }
    const k = c + "," + f;
    const guardado = oscCacheMap.get(k);
    if (guardado !== undefined) return guardado;
    let a = 0;
    const celdas = osc.celdas;
    const v = celdas ? celdas[k] : 0;
    const aBase = Math.min(1, Math.max(0, osc.base)) * inte;
    const aCel = v ? Math.min(1, Math.max(0, v)) * inte : 0;
    a = aBase + aCel * (1 - aBase);                  // source-over
    if (a > 0) {
      const fuentes = osc.fuentes;
      for (let i = 0; i < fuentes.length; i++) {
        const fu = fuentes[i];
        if (!fu || typeof fu.c !== "number" || typeof fu.f !== "number") continue;
        const L = luzCelda(fu.c * T + T / 2, fu.f * T + T / 2, c, f,
                           fu.radio, fu.fuerza, ext);
        if (L > 0) a *= (1 - L);                     // la luz revela
      }
    }
    a = Math.min(1, Math.max(0, a * op));
    if (a < 0.004) a = 0;
    oscCacheMap.set(k, a);
    oscCacheEntradas++;
    if (oscCacheEntradas > 200000) {                 // red de seguridad
      oscCacheMap.clear(); oscCacheEntradas = 0; oscCacheFallos++;
    }
    return a;
  }

  function dibujarCapaOscuridad(g, camX, camY) {
    const osc = oscuridadNivel;
    if (!osc) return;
    const NIVP = window.BOSQUE_NIVELES;
    if (NIVP && NIVP.hayOscuridad && !NIVP.hayOscuridad(osc)) return;  // sin pintura
    camY = camY || 0;
    const op = Math.min(1, Math.max(0, osc.opacidad));
    if (op <= 0) return;
    const inte = Math.min(1, Math.max(0, osc.intensidad));
    const ext = Math.max(0, Math.min(48, osc.extension || 0));

    // Solo las celdas que se ven (rango de cámara, +1 por el redondeo)
    const c0 = Math.floor(camX / T), c1 = Math.ceil((camX + VW) / T);
    const f0 = Math.floor(camY / T), f1 = Math.ceil((camY + VH) / T);

    // La única fuente que se mueve es la luz de la princesa: se
    // aplica al final, sobre el valor cacheado de la celda.
    const pr = (s && s.p) ? s.p : null;
    const px = pr ? (pr.x + pr.w / 2) : 0;
    const py = pr ? (pr.y + pr.h / 2) : 0;

    for (let i = 0; i < OSC_CUB.length; i++) OSC_CUB[i].length = 0;
    for (let f = f0; f < f1; f++) {
      for (let c = c0; c < c1; c++) {
        let a = oscuridadCelda(c, f, osc, op, inte, ext);
        if (a <= 0.004) continue;
        if (pr) {
          const L = luzCelda(px, py, c, f, LUZ, 1, ext);
          if (L > 0) { a *= (1 - L); if (a < 0.004) continue; }
        }
        let q = Math.round(a * 31);
        if (q < 1) q = 1; else if (q > 31) q = 31;
        OSC_CUB[q].push(c, f);
      }
    }
    for (let q = 1; q < 32; q++) {
      const cub = OSC_CUB[q];
      if (!cub.length) continue;
      g.fillStyle = OSC_ALFAS[q];
      for (let i = 0; i < cub.length; i += 2) {
        g.fillRect(Math.round(cub[i] * T - camX),
                   Math.round(cub[i + 1] * T - camY), T, T);
      }
    }
  }

  // Diagnóstico de la 2.12.1: la caché solo se reconstruye si
  // cambia la capa (nunca por fotograma).
  function infoOscuridad() {
    return { reconstrucciones: oscCacheReconstr, entradas: oscCacheEntradas,
             vaciados: oscCacheFallos,
             celdas: oscCacheMap ? oscCacheMap.size : 0 };
  }

  /* ETAPA 10 — capas del editor 2.0: a qué capa pertenece cada
     tipo de celda (para poder ocultar/reordenar en la vista previa). */
  let capaTipoCache = null;
  function capaDeTipo(t) {
    if (!capaTipoCache) {
      const m = {};
      [M.SUELO, M.BLOQUE, M.PIEDRA, M.CESPED, M.AGUA, M.RAMPA_S, M.RAMPA_B]
        .forEach((x) => { m[x] = "terreno"; });
      [M.PLATAFORMA, M.PLATA_UNI].forEach((x) => { m[x] = "plataformas"; });
      // ---- FASE 2.13: los 8 bloques nuevos van a SUS capas ----
      [M.B_UNI, M.B_CINTA, M.B_EFI, M.B_EFI_OC]
        .forEach((x) => { m[x] = "plataformas"; });
      [M.B_IMPUL, M.B_HIELO, M.B_REBOTE, M.B_PELIGRO]
        .forEach((x) => { m[x] = "terreno"; });
      [M.B_SENAL, M.B_SENAL_ABI].forEach((x) => { m[x] = "mecanismos"; });
      [M.META, M.PLANTA].forEach((x) => { m[x] = "objetos"; });
      [M.PLACA, M.PLACA2, M.COMPUERTA, M.COMPUERTA2, M.PUERTA, M.PUERTA2]
        .forEach((x) => { m[x] = "mecanismos"; });
      m[M.OSCURA] = "iluminacion";
      capaTipoCache = m;
    }
    return capaTipoCache[t] || "terreno";
  }

  // ---------- Aire de cada nivel (ETAPA 6, pliego §16) ----------
  // Solo pintura encima del mundo: la física y los enemigos no cambian.
  //   sendero   -> tal cual (el atardecer del fondo ya vale)
  //   encantado -> velo violeta y luciérnagas flotando
  //   noche     -> velo azul oscuro (la oscuridad de las columnas "o" va aparte)
  //   tormenta  -> cielo gris, lluvia diagonal y relámpago ocasional
  //   corazon   -> resplandor rojo que late con el tiempo
  const SIN_MOVIMIENTO = !!(window.matchMedia &&
                            window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (EF) EF.fijarMovimientoReducido(SIN_MOVIMIENTO);   // FASE 2.7: como dibujarTema

  function dibujarLuciernagas(g, k) {
    for (let i = 0; i < 14; i++) {
      const ancho = VW + 40;
      const x = (((i * 137 + k * (0.3 + (i % 3) * 0.12)) % ancho) + ancho) % ancho - 20;
      const y = 60 + ((i * 61) % 250) + Math.sin((k + i * 30) * 0.05) * 12;
      const alfa = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin((k + i * 40) * 0.08));
      g.globalAlpha = alfa * 0.3;
      g.fillStyle = "#b98cff";
      g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 6, 6);
      g.globalAlpha = alfa;
      g.fillStyle = "#efe4ff";
      g.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    g.globalAlpha = 1;
  }

  function dibujarLluvia(g, k) {
    const ancho = VW + 60, alto = VH + 40;
    g.strokeStyle = "rgba(185,208,255,.55)";
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < 70; i++) {
      const x = (((i * 97 - k * 6) % ancho) + ancho) % ancho - 30;
      const y = (((i * 53 + k * 11) % alto) + alto) % alto - 20;
      g.moveTo(Math.round(x), Math.round(y));
      g.lineTo(Math.round(x) - 4, Math.round(y) + 12);
    }
    g.stroke();
  }

  function dibujarTema(g) {
    if (!s || !s.tema || s.tema === "sendero") return;
    const k = SIN_MOVIMIENTO ? 0 : s.tiempo;      // con movimiento reducido, quieto
    if (s.tema === "noche") {
      g.fillStyle = "rgba(3,4,18,.40)";
      g.fillRect(0, 0, VW, VH);
    } else if (s.tema === "encantado") {
      g.fillStyle = "rgba(88,46,164,.16)";
      g.fillRect(0, 0, VW, VH);
      dibujarLuciernagas(g, k);
    } else if (s.tema === "tormenta") {
      g.fillStyle = "rgba(28,32,54,.32)";
      g.fillRect(0, 0, VW, VH);
      dibujarLluvia(g, k);
      const ciclo = k % 420;                     // destello cada ~7 segundos
      if (ciclo < 6) {
        g.fillStyle = "rgba(255,255,255," + (0.45 - ciclo * 0.06).toFixed(2) + ")";
        g.fillRect(0, 0, VW, VH);
      }
    } else if (s.tema === "corazon") {
      const latido = 0.14 + 0.06 * Math.sin(k * 0.06);
      const grad = g.createRadialGradient(VW / 2, VH / 2, 40, VW / 2, VH / 2, VW * 0.72);
      grad.addColorStop(0, "rgba(196,42,84," + (latido + 0.10).toFixed(3) + ")");
      grad.addColorStop(1, "rgba(120,10,50,.10)");
      g.fillStyle = grad;
      g.fillRect(0, 0, VW, VH);
    } else if (BI && BI.tiene(s.tema)) {
      BI.dibujar(g, s.tema, k);                   // FASE 2.8: los 8 biomas nuevos
    }                                              // (los 5 de arriba no se tocan)
  }

  // ---------- Aviso flotante ----------
  function dibujarAviso(g) {
    if (!s.aviso || s.avisoT <= 0) return;
    const alfa = Math.min(1, s.avisoT / 26);
    g.font = "bold 13px system-ui, sans-serif";
    const w = Math.min(500, Math.ceil(g.measureText(s.aviso).width) + 26);
    const x = Math.round((VW - w) / 2), y = 12;
    g.globalAlpha = alfa;
    g.fillStyle = "rgba(16,12,32,.86)";
    g.fillRect(x, y, w, 26);
    g.strokeStyle = PAL.magia; g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, 25);
    g.fillStyle = "#f3ecff";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(s.aviso, VW / 2, y + 13);
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    g.globalAlpha = 1;
  }

  function dibujar() {
    const g = ctx;
    g.imageSmoothingEnabled = false;

    // Capas de fondo con paralaje (dos copias para cruzar el borde).
    // ETAPA 9: con mapas altos el fondo también sube/baja (paralaje
    // vertical) y se tesela para que no queden huecos.
    const camY = Math.round(s.camY || 0);
    const f1 = -Math.round((s.cam * 0.12) % VW);
    const yCielo = -Math.round(camY * 0.28);
    for (let yy = yCielo % VH; yy < VH; yy += VH) {
      g.drawImage(capaCielo, f1, yy); g.drawImage(capaCielo, f1 + VW, yy);
    }
    const f2 = -Math.round((s.cam * 0.35) % VW);
    const yCol = -Math.round(camY * 0.45);
    for (let yy = yCol % VH; yy < VH; yy += VH) {
      g.drawImage(capaColinas, f2, yy); g.drawImage(capaColinas, f2 + VW, yy);
    }

    const camX = Math.round(s.cam);
    g.save();
    // ETAPA 7: temblor mientras dura el ataque combinado del jefe
    if (s.jefe && s.jefe.sacudida > 0) {
      g.translate(((s.tiempo * 7) % 5) - 2, ((s.tiempo * 5) % 5) - 2);
    }
    g.translate(-camX, -camY);
    const c0 = Math.max(0, Math.floor(camX / T));
    const c1 = Math.min(s.cols - 1, Math.floor((camX + VW) / T));
    const fA = Math.max(0, Math.floor(camY / T));
    const fB = Math.min(s.filas - 1, Math.floor((camY + VH) / T));
    // FASE 2.10.1: extras con orden < 0 → POR DEBAJO del terreno
    // (mismo sitio y mismo orden que en la vista previa del editor)
    pintarExtrasMundo(g, extrasJuego.detras, c0, c1, fA, fB);
    for (let f = fA; f <= fB; f++) {
      for (let c = c0; c <= c1; c++) {
        const t = s.mapa[f][c];
        if (t !== M.VACIO) dibujarCuadro(g, t, c, f);
      }
    }
    for (const d of s.decor) {
      if (d.x < camX - 32 || d.x > camX + VW + 32) continue;
      dibujarFlor(g, d);
    }
    for (const r of s.rocas) {
      if (r.x + r.w < camX - 32 || r.x > camX + VW + 32) continue;
      dibujarRoca(g, r);
    }
    dibujarColeccionables(g);                     // ETAPA 5: monedas, cristales…
    dibujarEsencias(g);
    dibujarProyectiles(g);
    dibujarEnemigos(g, camX);
    dibujarJefe(g, camX);                          // ETAPA 7: el Guardián

    // FASE 2.10.1: extras con orden ≥ 0 → POR ENCIMA de enemigos/jefe
    // pero POR DEBAJO de los personajes (igual que en la vista previa).
    // Así una sombra puede tapar una moneda y la moneda sigue recogible:
    // esto es SOLO pintura, la lógica no se entera.
    pintarExtrasMundo(g, extrasJuego.encima, c0, c1, fA, fB);

    // primero el que acompaña, después el que controlas (queda encima)
    const otro = M.personajeOtro(s), act = M.personajeActivo(s);
    dibujarPersonaje(g, s.activo === "h" ? "princesa" : "hombre", otro, false);
    dibujarPersonaje(g, s.activo === "h" ? "hombre" : "princesa", act, true);

    // ETAPA 9: burbuja "…" sobre el compañero cuando le has mandado esperar
    if (s.esperando && !otro.incapacitado) burbujaEspera(g, otro);

    dibujarRaices(g, camX);                        // ETAPA 7: cubren los pies
    dibujarZonasJefe(g, camX);                     // FASE 2.6: charcos/telarañas
    dibujarProyJefe(g, camX);                      // ETAPA 7: bolas de oscuridad
    if (s.jefe && s.jefe.combinado > 0) dibujarAtaqueCombinado(g);

    dibujarParticulas(g);                         // chispas y números de daño
    dibujarTextos(g);

    g.restore();

    // la oscuridad se calcula ya en coordenadas de pantalla: fuera del translate
    dibujarOscuridad(g, camX, camY);
    dibujarTema(g);                              // ETAPA 6: aire del nivel (§16)
    if (EF) EF.dibujar(g);                       // FASE 2.7: efectos universales (solo pintura)
    // FASE 2.10.2: la capa de oscuridad va ya sobre TODO el escenario
    // (fondo, terreno, personajes, aire y efectos), pero JUSTO ANTES del
    // HUD: así la interfaz queda fuera de la máscara y siempre legible.
    dibujarCapaOscuridad(g, camX, camY);

    dibujarCorazones(g);                          // ETAPA 4: la vida, siempre visible
    dibujarPuntos(g);                             // ETAPA 5: marcador y combo
    dibujarTiempo(g);                             // ETAPA 6: cronómetro (§15)
    dibujarJefeVida(g);                           // ETAPA 7: barra del jefe (§17)
    dibujarAviso(g);
    sincronizarChips();
  }

  // ============================================================
  //  3. ENTRADA (teclado) Y BUCLE
  // ============================================================
  // El MOTOR solo recibe intenciones; aquí se traduce según quién
  // mande ahora (pliego §9):
  //   él    -> A/D mover, W saltar, J ataque,  K defensa
  //   ella  -> ←/→ mover, ↑ saltar, Ñ magia,  K magia natural
  //   TAB   -> cambia de personaje   (Espacio también salta)
  function traducir() {
    const activo = s ? s.activo : "h";
    K.izq = !!(TECLAS.KeyA || TECLAS.ArrowLeft);
    K.der = !!(TECLAS.KeyD || TECLAS.ArrowRight);
    K.salto = !!(TECLAS.KeyW || TECLAS.ArrowUp || TECLAS.Space);
    K.cambio = !!TECLAS.Tab;
    K.orden = !!TECLAS.KeyQ;                    // ETAPA 9: "espera ahí" / "ven conmigo"
    // La magia de ella ya no va con L: se usa Ñ (en el teclado español
    // esa tecla llega como "Semicolon"; "KeyN" queda por si acaso).
    K.accion1 = activo === "h" ? !!TECLAS.KeyJ
                               : !!(TECLAS.Semicolon || TECLAS.KeyN);
    K.accion2 = !!TECLAS.KeyK;
  }

  function alPulsar(e) {
    if (!corriendo || e.ctrlKey || e.metaKey || e.altKey) return;
    if (["Tab", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) >= 0) e.preventDefault();
    TECLAS[e.code] = true;
  }
  function alSoltar(e) { TECLAS[e.code] = false; }
  function soltarTodo() { for (const k in TECLAS) TECLAS[k] = false; traducir(); }

  function bucle(t) {
    if (!corriendo) return;
    raf = requestAnimationFrame(bucle);
    if (!ultimo) ultimo = t;
    let dt = t - ultimo; ultimo = t;
    if (dt > 100) dt = 100;                        // tras dormir la pestaña no "recupera" el tiempo
    acum += dt;
    let n = 0;
    traducir();
    while (acum >= PASO_MS && n < 5) { M.paso(s, K); acum -= PASO_MS; n++; }
    if (n === 5) acum = 0;

    // ETAPA 6: nivel terminado (§20) — se corta el mando y se avisa una sola vez
    if (s.ganado) {
      K.izq = K.der = K.salto = K.accion1 = K.accion2 = K.cambio = K.orden = false;
      if (!avisado && nivelActual > 0) {
        avisado = true;
        const B = window.BOSQUE;
        if (B && typeof B.resultado === "function") B.resultado(resultado());
      }
    }
    dibujar();
  }

  // ============================================================
  //  4. CICLO DE VIDA (lo llaman las pantallas de bosque.js)
  // ============================================================
  // ETAPA 6: la escena de prueba (0) o el mapa de un nivel oficial (1..5).
  // FASE 2.11.1: también los niveles CREADOS en el editor
  // (CFG.bosque.nivelesUsuario, n ≥ 7): «▶ Probar» los juega igual.
  function defEscena(n) {
    const b = CFG.bosque || {};
    if (n > 0) {
      const niv = (b.niveles || []).find((x) => x.n === n) ||
                  (Array.isArray(b.nivelesUsuario) ? b.nivelesUsuario.find((x) => x.n === n) : null);
      if (niv && niv.mapa) return { nombre: niv.nombre, mapa: niv.mapa, tema: niv.tema,
                                    jefe: !!niv.jefe,        // ETAPA 7
                                    // FASE 2.5: el modelo con el subtipo de cada
                                    // enemigo (lo escribe el editor al aplicar).
                                    // Sin modelo, el nivel sale exactamente igual.
                                    objetos: Array.isArray(niv.objetos) && niv.objetos.length
                                      ? niv.objetos : null,
                                    // FASE 2.14 (§1): el ORDEN DE CAPAS del nivel
                                    // también viaja a la partida, para que el orden
                                    // visual sea el mismo que en el editor.
                                    capas: Array.isArray(niv.capas) && niv.capas.length
                                      ? niv.capas : null,
                                    // FASE 2.10.2: capa de oscuridad (opcional).
                                    // Sin ella, el nivel se ve EXACTAMENTE igual.
                                    oscuridad: niv.oscuridad || null };
    }
    return b.escenaPrueba || {};
  }

  // ETAPA 6: resumen del nivel para la pantalla "nivel completado" (§20)
  // Los bonus son los del pliego §14 y cada uno da una estrella (§15).
  function resultado() {
    const seg = Math.max(1, Math.round(s.tiempo / 60));
    const bonus = [];
    if (seg <= M.PAR_TIEMPO) bonus.push({ txt: "Terminar rápido", pts: 500 });
    if (s.danios === 0 && s.muertes === 0) bonus.push({ txt: "Sin recibir daño", pts: 500 });
    if (s.totales.cristal > 0 && s.recogidos.cristal >= s.totales.cristal) {
      bonus.push({ txt: "Todos los cristales", pts: 500 });
    }
    if (s.comboMax >= 3) bonus.push({ txt: "Combo x" + s.comboMax, pts: 500 });
    const extra = bonus.reduce((a, b) => a + b.pts, 0);
    return {
      nivel: nivelActual, nombre: s.nombre,
      base: s.puntos, extra, puntos: s.puntos + extra, bonus,
      estrellas: Math.min(5, 1 + bonus.length),      // 1 por completar + bonus
      tiempo: seg,
      recogidos: Object.assign({}, s.recogidos),
      totales: Object.assign({}, s.totales),
      comboMax: s.comboMax, enemigos: s.enemigosMuertos, muertes: s.muertes
    };
  }

  function sincronizarChips() {
    if (!chipActivo || !chipAyuda) {
      chipActivo = $("#bp-activo"); chipAyuda = $("#bp-ayuda");
      ultimoChip = "";
    }
    const txt = s.activo === "h"
      ? "controlando: 👦 ÉL"
      : "controlando: 👧 ELLA";
    if (!chipActivo || !chipAyuda) return;          // aún no están en la página
    if (txt === ultimoChip) return;
    ultimoChip = txt;
    chipActivo.textContent = txt;
    chipActivo.dataset.quien = s.activo;
    chipAyuda.textContent = s.activo === "h"
      ? "TAB cambia · A/D mover · W saltar · J ataque · K defensa · Esc salir"
      : "TAB cambia · ←/→ mover · ↑ saltar · Ñ magia · K activar · Esc salir";
  }

  function conectar(canvas) {
    if (!canvas || lienzo) return;
    lienzo = canvas;
    ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    crearCapas();
    window.addEventListener("keydown", alPulsar);
    window.addEventListener("keyup", alSoltar);
    window.addEventListener("blur", soltarTodo);
  }

  // ETAPA 6: n = nivel oficial (1..5) para empezar partida nueva;
  // sin n se retoma la partida que había (volver a la pantalla, pestaña…).
  // ============================================================
  //  VISTA PREVIA PARA EL EDITOR (index.html?editor=1)
  // ============================================================
  // Dibuja CUALQUIER mapa con el mismo dibujo que el juego:
  // monta un estado provisional con M.crear, pinta el mundo con
  // las funciones de siempre (cuadros, flores, rocas, puntos,
  // enemigos, jefe, personajes, oscuridad y aire del nivel) y
  // devuelve el estado anterior. Todo es síncrono: la partida
  // que haya en marcha no se entera de nada.
  //   op.cam   → desplazamiento de cámara (por defecto 0)
  //   op.ancho → ancho a cubrir en px (por defecto el visible VW)
  //   op.capas → ETAPA 10 (editor 2.0): {orden:[…], ocultas:{id:true}}
  //              para ocultar/reordenar capas en la vista previa.
  //              SIN op.capas se pinta EXACTAMENTE igual que siempre.
  //   op.objetos → FASE 2.9: el modelo de la celda; los EXTRAS (un
  //              objeto cuyo símbolo no es el carácter de su celda)
  //              se dibujan aquí, por debajo o por encima según su
  //              `orden`. La lógica no se entera: sigue mandando el
  //              carácter del mapa (física, colisión y recogida).
  // ============================================================
  //  FASE 2.9 — SPRITE DE UN SÍMBOLO APILADO (cacheado)
  // ------------------------------------------------------------
  // Cada símbolo extra se pinta una vez en un lienzo de T×3T con
  // la celda en el centro, usando el MISMO pintarPreview (así el
  // dibujo es idéntico al del mapa normal). Se cachea todo lo que
  // no depende de skins ni de animación; los símbolos modelo (que
  // sí dependen) se pintan en frío en cada repintado.
  const SPRITES_EXTRA = new Map();
  const ORD_CAPAS = ["fondo", "terreno", "plataformas", "decoracion", "objetos",
                     "enemigos", "mecanismos", "iluminacion", "efectos"];

  // ---- FASE 2.10.1: extras de la PARTIDA (solo dibujo) ----
  // Se calculan UNA VEZ al cargar el nivel y sus sprites se pre-renderizan:
  // así el bucle de 60 fps solo hace `drawImage` y jamás llama a `M.crear`.
  let extrasJuego = { detras: [], encima: [] };   // listas ya ordenadas
  const sprPartida = new Map();                  // símbolo -> canvas (una vez)
  let oscuridadNivel = null;                     // FASE 2.10.2: capa (null = normal)

  // Cálculo COMÚN de la vista previa del editor y de la partida (sin
  // código duplicado): separa los EXTRAS (símbolo ≠ carácter de la celda)
  // en `detras` (orden < 0) y `encima` (orden ≥ 0), ordenados por `orden`
  // y después por capa. La base la pinta el motor de siempre, así que aquí
  // NUNCA entra: por eso no se dibuja dos veces el mismo objeto.
  // `oculta` es opcional: solo lo usa la vista previa (capas apagadas).
  function separarExtras(txt, objetos, ordenCap, oculta) {
    const res = { detras: [], encima: [] };
    if (!Array.isArray(objetos) || !objetos.length) return res;
    const NIVP = window.BOSQUE_NIVELES;
    const capaDe = (sym) => (NIVP && NIVP.capaDe ? NIVP.capaDe(sym) : "terreno");
    const capOrden = (ordenCap && ordenCap.length) ? ordenCap : ORD_CAPAS;
    for (const o of objetos) {
      if (!o || typeof o.simbolo !== "string" || o.simbolo.length !== 1) continue;
      if (typeof o.col !== "number" || typeof o.fila !== "number") continue;
      const fl = txt[o.fila];
      const ch = (fl && fl[o.col]) || ".";
      if (ch === "." || ch === o.simbolo) continue;            // base o vacía
      if (oculta && oculta(capaDe(o.simbolo))) continue;        // capa apagada (preview)
      ((o.orden || 0) < 0 ? res.detras : res.encima).push(o);
    }
    const iCap = (id) => { const i = capOrden.indexOf(id); return i < 0 ? 99 : i; };
    const cmp = (a, b) => ((a.orden || 0) - (b.orden || 0)) ||
                          (iCap(capaDe(a.simbolo)) - iCap(capaDe(b.simbolo)));
    res.detras.sort(cmp);
    res.encima.sort(cmp);
    return res;
  }

  // Prepara los extras y la capa de oscuridad del nivel que empieza a
  // jugarse. SOLO dibujo: ni física, ni colisiones, ni hitboxes, ni lógica.
  function prepararExtras(def) {
    extrasJuego = { detras: [], encima: [] };
    sprPartida.clear();
    // FASE 2.10.2: la capa de oscuridad (modelo independiente del mapa)
    const NIVP = window.BOSQUE_NIVELES;
    oscuridadNivel = (NIVP && NIVP.normalizarOscuridad)
      ? NIVP.normalizarOscuridad(def && def.oscuridad) : null;
    if (!def || !Array.isArray(def.objetos) || !def.objetos.length) return;
    const txt = Array.isArray(def.mapa) ? def.mapa.map(String)
                                       : String(def.mapa || "").split("\n");
    extrasJuego = separarExtras(txt, def.objetos, def.capas || null, null);
    for (const o of extrasJuego.detras.concat(extrasJuego.encima)) {
      if (!sprPartida.has(o.simbolo)) sprPartida.set(o.simbolo, spriteExtra(o.simbolo));
    }
  }

  // Dibuja una lista de extras en coordenadas de mundo (ya dentro del
  // translate). Recorta contra la ventana visible, como el terreno.
  function pintarExtrasMundo(g, lista, c0, c1, fA, fB) {
    for (const o of lista) {
      if (!(o.col >= 0) || !(o.fila >= 0)) continue;
      if (o.col < c0 - 1 || o.col > c1 + 1) continue;           // el sprite mide 1 celda
      if (o.fila < fA - 1 || o.fila > fB + 1) continue;         // y 3 de alto
      const cv = sprPartida.get(o.simbolo);
      if (!cv) continue;
      try { g.drawImage(cv, o.col * T, o.fila * T - T); } catch (e) { /* celda fuera */ }
    }
  }

  function spriteExtra(sym) {
    const N = window.BOSQUE_NIVELES;
    const modelo = !!(N && N.tipoDe && N.tipoDe(sym));
    if (!modelo && SPRITES_EXTRA.has(sym)) return SPRITES_EXTRA.get(sym);
    let cv = null;
    try {
      const el = document.createElement("canvas");
      el.width = T; el.height = 3 * T;                 // 1 celda × 3 (la del medio)
      const g2 = el.getContext("2d");
      if (g2) {
        g2.imageSmoothingEnabled = false;
        // sin fondo ni efectos: solo el símbolo (el halo de la
        // princesa tampoco, para que la oscuridad saliga entera)
        pintarPreview(g2, [".", sym, "."],
                      { cam: 0, capas: { orden: ORD_CAPAS,
                                         ocultas: { fondo: true, efectos: true } } });
        cv = el;
      }
    } catch (e) { cv = null; }
    if (!modelo) SPRITES_EXTRA.set(sym, cv);           // null: no reintenta
    return cv;
  }

  function pintarPreview(g, mapa, op) {
    op = op || {};
    const cap = op.capas || null;
    const oculta = (id) => !!(cap && cap.ocultas && cap.ocultas[id]);
    const guardado = s;
    try {
      const txt = Array.isArray(mapa) ? mapa.map(String) : String(mapa || "").split("\n");
      if (!capaCielo) crearCapas();                        // el editor puede abrir sin conectar
      s = M.crear({ mapa: txt, tema: op.tema || "", nombre: "Vista previa",
                    jefe: txt.some((fila) => fila.indexOf("J") >= 0),
                    // FASE 2.5: con el modelo se ve el subtipo de cada enemigo
                    objetos: Array.isArray(op.objetos) && op.objetos.length ? op.objetos : null });
      s.cam = op.cam || 0;
      s.tiempo = 60;                                       // pasado el destello inicial de la tormenta
      s.aviso = ""; s.avisoT = 0;
      for (const en of s.enemigos) en.visible = true;      // la sombra, para que se vea siempre
      const camX = Math.round(s.cam);
      const ancho = Math.max(VW, op.ancho || VW);
      g.imageSmoothingEnabled = false;

      // ---- FASE 2.9/2.10: EXTRAS apilados (solo dibujo) ----
      // Un objeto es EXTRA cuando su símbolo no es el carácter de su
      // celda (la base la pinta el motor de siempre). El `orden` negativo
      // va DELANTE del terreno y el ≥0 DESPUÉS de los enemigos y el jefe:
      // así una sombra puede tapar una moneda sin que deje de ser moneda.
      // El cálculo es COMÚN con la partida (separarExtras): sin duplicar.
      const ordenCap = (cap && cap.orden && cap.orden.length) ? cap.orden : ORD_CAPAS;
      const extras = separarExtras(txt, op.objetos, ordenCap, oculta);
      const pintarExtras = (gx, lista) => {
        for (const o of lista) {
          if (!(o.col >= 0) || !(o.fila >= 0)) continue;
          const cv = spriteExtra(o.simbolo);
          if (!cv) continue;
          try { gx.drawImage(cv, o.col * T, o.fila * T - T); } catch (e) { /* celda fuera */ }
        }
      };

      // fondo con el mismo paralaje que el juego (una copia por ventana).
      // ETAPA 9: también se tesela en vertical, por si el mapa es más alto.
      // ETAPA 10: la capa «Fondo» puede apagarlo (solo en la vista previa).
      if (!oculta("fondo")) {
        let f1 = -((Math.round(camX * 0.12)) % VW); if (f1 > 0) f1 -= VW;
        const alto = Math.max(VH, Math.min(s.filas, txt.length) * T);
        for (let y = 0; y < alto; y += VH) {
          for (let x = f1; x < ancho; x += VW) g.drawImage(capaCielo, x, y);
          let f2 = -((Math.round(camX * 0.35)) % VW); if (f2 > 0) f2 -= VW;
          for (let x = f2; x < ancho; x += VW) g.drawImage(capaColinas, x, y);
        }
      }

      g.save();
      g.translate(-camX, 0);

      pintarExtras(g, extras.detras);      // FASE 2.9: por DEBAJO del terreno

      if (!cap) {
        // ── camino de siempre (sin capas): idéntico a como se pintaba ──
        for (let f = 0; f < s.filas; f++) {
          for (let c = 0; c < s.cols; c++) {
            const t = s.mapa[f][c];
            if (t !== M.VACIO) dibujarCuadro(g, t, c, f);
          }
        }
        for (const d of s.decor) dibujarFlor(g, d);
        for (const r of s.rocas) dibujarRoca(g, r);
        dibujarColeccionables(g);
        // enemigos y jefe se recortan contra la ventana visible: uno por ventana
        for (let x = 0; x < ancho; x += VW) {
          dibujarEnemigos(g, camX + x);
          dibujarJefe(g, camX + x);
        }
      } else {
        // ── camino por capas: se pinta capa a capa en el orden pedido ──
        // (FASE 2.9: `ordenCap` ya está calculado arriba)
        for (const id of ordenCap) {
          if (id === "fondo" || id === "efectos" || id === "iluminacion") continue;  // aparte
          if (oculta(id)) continue;
          // celdas de esta capa (terreno, plataformas, mecanismos, oscuras…)
          for (let f = 0; f < s.filas; f++) {
            for (let c = 0; c < s.cols; c++) {
              const t = s.mapa[f][c];
              if (t !== M.VACIO && capaDeTipo(t) === id) dibujarCuadro(g, t, c, f);
            }
          }
          if (id === "decoracion") for (const d of s.decor) dibujarFlor(g, d);
          if (id === "objetos") {
            for (const r of s.rocas) dibujarRoca(g, r);
            dibujarColeccionables(g);
          }
          if (id === "enemigos") {
            for (let x = 0; x < ancho; x += VW) {     // recorte por ventana
              dibujarEnemigos(g, camX + x);
              dibujarJefe(g, camX + x);
            }
          }
        }
      }
      // FASE 2.9: por ENCIMA de todo lo anterior (pero debajo de
      // los personajes, igual que cualquier objeto del mapa)
      pintarExtras(g, extras.encima);

      // los personajes no son capa: siempre encima (igual que en el juego)
      const otro = M.personajeOtro(s), act = M.personajeActivo(s);
      dibujarPersonaje(g, s.activo === "h" ? "princesa" : "hombre", otro, false);
      dibujarPersonaje(g, s.activo === "h" ? "hombre" : "princesa", act, true);
      g.restore();

      // columnas oscuras («o») y aire del nivel: pintura de pantalla,
      // ventana a ventana para cubrir todo el ancho del editor.
      // ETAPA 10: la capa «Iluminación» las apaga y «Efectos» apaga
      // el halo de luz de la princesa (oscuridad sin agujero).
      if (!oculta("iluminacion") && s.oscurasCols && s.oscurasCols.size) {
        for (let x = 0; x < ancho; x += VW) {
          g.save(); g.translate(x, 0);
          dibujarOscuridad(g, camX + x, 0, { sinHalo: oculta("efectos") });
          g.restore();
        }
      }
      // el clima (tormenta…) también es un efecto de pantalla
      if (!oculta("efectos") && s.tema && s.tema !== "sendero") {
        for (let x = 0; x < ancho; x += VW) {
          g.save(); g.translate(x, 0);
          dibujarTema(g);
          g.restore();
        }
      }
    } catch (e) {
      /* mapa a medias mientras se pinta: el editor sigue vivo */
    } finally {
      s = guardado;
    }
    return s;
  }

  // ============================================================
  //  RELOJ DETERMINISTA PARA LAS PRUEBAS (FASE 2.7)
  // ============================================================
  // Avanza n pasos de simulación EN UN SOLO TURNO y repinta al final.
  // Como JavaScript es de un solo hilo, el bucle rAF no puede entrar
  // a mitad: las suites pueden medir el juego paso a paso sin
  // depender del reloj de pared. (Esperar milisegundos reales era
  // intermitente: una captura cuesta unos 20 pasos y una pausa de
  // más de 100 ms hace que el bucle descarte tiempo con "acum = 0",
  // así que la simulación avanzaba un número variable de pasos por
  // ventana y el muestreo salía fuera de fase.) Recoloca además el
  // ancla de tiempo para que el siguiente fotograma no cuente dos
  // veces este avance. Solo lo usan las suites de verificación.
  function avanzar(n) {
    if (!s || !ctx) return 0;
    n = Math.max(0, Math.min(600, n | 0));
    for (let i = 0; i < n; i++) { traducir(); M.paso(s, K); }
    acum = 0; ultimo = 0;                        // el bucle continúa de cero
    dibujar();
    return s.tiempo;
  }

  function empezar(n) {
    if (!ctx) return;
    if (typeof n === "number") {                   // nivel elegido: mapa nuevo
      nivelActual = n; avisado = false;
      pausado = false;                             // FASE 2.12.4: un nivel nuevo arranca
      const def = defEscena(n);
      prepararExtras(def);                         // FASE 2.10.1: extras (solo dibujo)
      s = M.crear(def);
      if (EF) { EF.vincular(s); EF.limpiar(); }    // FASE 2.7: efectos de niveles anteriores
    } else if (!s) {                               // primera vez
      const def = defEscena(nivelActual);
      prepararExtras(def);                         // FASE 2.10.1: extras (solo dibujo)
      s = M.crear(def);
      avisado = false;
      if (EF) EF.vincular(s);
    }
    if (pausado) return;                           // FASE 2.12.4: la pausa manda
    if (corriendo) return;
    soltarTodo();
    corriendo = true; ultimo = 0; acum = 0;
    ultimoChip = "";
    raf = requestAnimationFrame(bucle);
  }

  function parar() {
    corriendo = false;
    pausado = false;                               // FASE 2.12.4: salir deja de estar en pausa
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (AN) AN.reanudar();                         // la próxima partida empieza normal
    if (EF) EF.reanudar();
    soltarTodo();
  }

  /* ============================================================
     FASE 2.12.4 — PAUSA REAL DE LA PARTIDA
     ------------------------------------------------------------
     `pausar()` detiene el bucle (no se simula ni se pinta), congela
     las animaciones y los efectos y SUELTA todas las teclas (nada
     de «teclas fantasma» al reanudar). `reanudar()` arranca el
     bucle con el reloj a cero: el tiempo perdido NO se recupera de
     golpe, así que no hay saltos ni reanudaciones bruscas.
     ============================================================ */
  let pausado = false;

  function pausar() {
    if (!ctx || !s || pausado) return false;
    pausado = true;
    corriendo = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (AN) AN.pausar();                           // animaciones congeladas
    if (EF) EF.pausar();                           // partículas congeladas
    soltarTodo();                                  // sin teclas fantasma
    return true;
  }

  function reanudar() {
    if (!pausado) return false;
    pausado = false;
    if (AN) AN.reanudar();
    if (EF) EF.reanudar();
    soltarTodo();
    if (!corriendo) {
      corriendo = true; ultimo = 0; acum = 0;      // reloj a cero: sin saltos
      ultimoChip = "";
      raf = requestAnimationFrame(bucle);
    }
    return true;
  }

  // FASE 2.12.1: cuánto cuesta PINTAR (sin simular). Lo usan las
  // suites para comparar la capa de oscuridad con el nivel original.
  function medirDibujo(n) {
    if (!ctx || !s) return -1;
    n = Math.max(1, Math.min(600, n | 0));
    const t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    for (let i = 0; i < n; i++) dibujar();
    const t1 = (window.performance && performance.now) ? performance.now() : Date.now();
    return t1 - t0;
  }

  window.BOSQUE_JUEGO = {
    // ---- FASE 2.10.1: extras dibujados en la partida (SOLO pintura) ----
    extras: () => ({
      detras: extrasJuego.detras.map((o) => Object.assign({}, o)),
      encima: extrasJuego.encima.map((o) => Object.assign({}, o))
    }),
    spritesExtra: () => Array.from(sprPartida.keys()),
    // ---- FASE 2.10.2: capa de oscuridad del nivel en juego ----
    oscuridad: () => oscuridadNivel,
    // ---- FASE 2.12.1: diagnóstico de rendimiento de la capa ----
    infoOscuridad, medirDibujo,
    // ---- FASE 2.12.4: pausa real (botón/tecla del menú de pausa) ----
    pausar, reanudar, pausado: () => pausado,
    // ¿Hay progreso en la partida? (para pedir confirmación antes
    // de reiniciar o salir desde el menú de pausa)
    progreso() {
      if (!s) return false;
      const rec = s.recogidos || {};
      let cogidos = 0;
      for (const k in rec) cogidos += rec[k] || 0;
      return s.puntos > 0 || s.enemigosMuertos > 0 || s.muertes > 0 ||
             cogidos > 0 || (s.j && s.j.vida < 3) || (s.p && s.p.vida < 3) ||
             s.tiempo > 300;                        // ~5 s de partida
    },
    conectar, empezar, parar,
    reiniciar() { avisado = false;
                  const def = defEscena(nivelActual);
                  prepararExtras(def);             // FASE 2.10.1: extras (solo dibujo)
                  s = M.crear(def);
                  if (EF) { EF.vincular(s); EF.limpiar(); }   // FASE 2.7
                  return s; },
    estado: () => s,
    nivel: () => nivelActual,                       // ETAPA 6
    resultado,                                      // ETAPA 6
    teclas: TECLAS,                                // para las pruebas automáticas
    corriendo: () => corriendo,
    avanzar,                         // FASE 2.7: reloj determinista (pruebas)
    pintarPreview                                  // editor visual (?editor=1)
  };
})();
