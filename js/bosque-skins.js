/* ============================================================
   NUESTRO BOSQUE — FASE 2.1: SISTEMA UNIVERSAL DE SKINS
   ------------------------------------------------------------
   Separa la APARIENCIA de la LÓGICA:
     · La lógica (IA, vida, daño, hitbox, fases) sigue en
       bosque-enemigos.js / bosque-jefe.js / bosque-motor.js.
     · Aquí vive SOLO el dibujo de enemigos y jefe + el catálogo
       de skins (crear, duplicar, editar, eliminar, elegir,
       predeterminada y previsualizar).
   FASE 2.4: además, catálogo de FÁBRICA con 25 skins oficiales
   (5 por cada uno de los 5 enemigos) definidas en VARIANTES y
   sembradas por sembrar(); solo cambian el dibujo.
   Reglas (FASE 2, aprobadas):
     · La skin «original» es PERMANENTE: no se edita ni se borra
       y es siempre la predeterminada de cada personaje.
     · Una skin solo admite campos VISUALES (lista blanca):
       jamás puede cambiar vida, daño, velocidad, IA ni hitbox.
     · Los dibujos de aquí salen de bosque-juego.js tal cual
       (verificado con el hash dorado de verificar-fase2.js);
       mientras una skin no tenga dibujo propio se pinta la
       original (fallback automático).
     · El reloj de animación lo inyecta bosque-juego.js con el
       tiempo REAL del estado: la animación nunca miente.
   ============================================================ */
(function (root) {
  "use strict";

  // ---------- Reloj de animación (estado real, inyectado) ----------
  let reloj = function () { return 0; };
  function tiempo() { return reloj(); }
  function fijarReloj(fn) { if (typeof fn === "function") reloj = fn; }

  // ---------- Disco de píxeles (idéntico al del juego) ----------
  function disc(g, cx, cy, r) {                    // disco de píxeles (círculos nítidos)
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    for (let y = -r; y <= r; y++) {
      const ancho = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
      g.fillRect(cx - ancho, cy + y, ancho * 2 + 1, 1);
    }
  }

  // ============================================================
  //  DIBUJO DE LOS ENEMIGOS (PINTA): los 5 originales
  //  (copiados línea a línea desde bosque-juego.js, sin cambios)
  //  + los 10 de la FASE 2.5 (dibujados aquí por primera vez).
  // ============================================================
  // Pinta de un enemigo según su tipo (pixeles sueltos, como el resto)
  const PINTA = {
    espiritu(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      g.fillStyle = "rgba(159,232,255,.16)"; disc(g, cx, y + 12, 15);   // resplandor
      g.fillStyle = "rgba(159,232,255,.92)"; disc(g, cx, y + 10, 9);
      for (let i = 0; i < 3; i++) {                                      // cola ondulante
        g.fillStyle = "rgba(159,232,255," + (0.7 - i * 0.2).toFixed(2) + ")";
        const dx = Math.round(Math.sin(tiempo() / 6 + e.fase + i) * 3);
        g.fillRect(x + 4 + dx, y + 16 + i * 4, e.w - 8, 4);
      }
      g.fillStyle = "#0a0e24";
      g.fillRect(x + 5, y + 7, 3, 5); g.fillRect(x + e.w - 8, y + 7, 3, 5);
      g.fillStyle = "#e8fbff";
      g.fillRect(x + 6, y + 8, 1, 2); g.fillRect(x + e.w - 7, y + 8, 1, 2);
    },

    hongo(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const aire = !e.suelo;
      g.fillStyle = "#f6e2c0"; g.fillRect(cx - 5, y + 14, 10, 12);        // pie
      g.fillStyle = "#d8b98f"; g.fillRect(cx - 5, y + 22, 10, 4);
      g.fillStyle = "#a32f3f"; disc(g, cx, y + 12, 12);                   // sombrero
      g.fillStyle = "#e05464"; disc(g, cx - 2, y + 9, 9);
      g.fillStyle = "#fff1f1";
      g.fillRect(cx - 8, y + 6, 4, 4); g.fillRect(cx + 2, y + 3, 5, 4);
      g.fillRect(cx + 6, y + 12, 4, 3);
      g.fillStyle = "#2b1b2e";                                            // cara
      g.fillRect(cx - 5, y + 17, 3, 3); g.fillRect(cx + 2, y + 17, 3, 3);
      if (aire) {                                                          // ceño en el salto
        g.fillRect(cx - 6, y + 15, 4, 1); g.fillRect(cx + 2, y + 15, 4, 1);
      }
    },

    lobo(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y);
      const paso = e.vx !== 0 ? Math.round(Math.sin(tiempo() / 4) * 2) : 0;
      g.fillStyle = "#5f678f"; g.fillRect(x + 1, y + 8, 6, 5);            // cola
      g.fillStyle = "#7b84ad"; g.fillRect(x + 5, y + 8, 22, 12);          // cuerpo
      g.fillStyle = "#9aa3c7"; g.fillRect(x + 7, y + 9, 17, 5);
      g.fillStyle = "#5f678f";                                            // patas
      g.fillRect(x + 7, y + 18, 5, 8 + paso);
      g.fillRect(x + 19, y + 18, 5, 8 - paso);
      g.fillStyle = "#7b84ad";                                            // cabeza
      g.fillRect(x + 23, y + 3, 12, 12);
      g.fillRect(x + 26, y + 0, 4, 5);
      g.fillStyle = "#9aa3c7"; g.fillRect(x + 30, y + 8, 5, 5);           // hocico
      g.fillStyle = "#2b2b44"; g.fillRect(x + 34, y + 9, 2, 3);           // nariz
      g.fillStyle = "#ffffff"; g.fillRect(x + 30, y + 13, 4, 2);          // colmillo
      g.fillStyle = "#ff5a5a"; g.fillRect(x + 26, y + 6, 3, 3);           // ojo
    },

    sombra(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const brillo = (0.7 + 0.3 * Math.sin(tiempo() / 10 + e.fase)).toFixed(2);
      g.fillStyle = "rgba(18,9,36,.96)"; disc(g, cx, y + 11, 11);
      for (let i = 0; i < 3; i++) {                                        // falda ondulada
        const dx = Math.round(Math.sin(tiempo() / 7 + i * 1.4) * 3);
        g.fillRect(x + 3 + dx, y + 17 + i * 5, e.w - 6, 5);
      }
      g.fillStyle = "#2a1b4d"; g.fillRect(x + 4, y + 5, e.w - 8, 13);
      g.fillStyle = "rgba(255,210,63," + brillo + ")";                     // ojos
      g.fillRect(x + 5, y + 8, 5, 4); g.fillRect(x + e.w - 10, y + 8, 5, 4);
      g.fillStyle = "#2a1348";
      g.fillRect(x + 7, y + 9, 2, 3); g.fillRect(x + e.w - 8, y + 9, 2, 3);
    },

    guardian(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y);
      const r = Math.round(Math.sin(tiempo() / 16));                      // respira
      g.fillStyle = "#6d7a63";                                             // brazos
      g.fillRect(x, y + 18 + r, 6, 20); g.fillRect(x + e.w - 6, y + 18 - r, 6, 20);
      g.fillStyle = "#7d8a74"; g.fillRect(x + 4, y + 16, e.w - 8, 30);    // cuerpo
      g.fillStyle = "#8fa37a"; g.fillRect(x + 7, y + 19, e.w - 14, 12);
      g.fillStyle = "#7d8a74"; g.fillRect(x + 7, y + 2 + r, e.w - 14, 15); // cabeza
      g.fillStyle = "#6d7a63"; g.fillRect(x + 7, y + 14 + r, e.w - 14, 3);
      g.fillStyle = "#4f9b5f";                                             // musgo
      g.fillRect(x + 9, y + 2 + r, 8, 3); g.fillRect(x + 5, y + 21, 6, 4);
      g.fillStyle = "#ffd23f";                                             // ojos
      g.fillRect(x + 11, y + 7 + r, 4, 4); g.fillRect(x + e.w - 15, y + 7 + r, 4, 4);
      g.fillStyle = "#a86b00";
      g.fillRect(x + 13, y + 9 + r, 2, 2); g.fillRect(x + e.w - 13, y + 9 + r, 2, 2);
      g.fillStyle = "#5b6455";                                             // grietas y boca
      g.fillRect(x + 16, y + 25, 2, 9); g.fillRect(x + 12, y + 32, 6, 2);
      g.fillRect(x + 20, y + 36, 5, 2); g.fillRect(x + 12, y + 41, 10, 2);
    },

    /* ---------- FASE 2.5: los 10 enemigos nuevos ----------
       Mismo estilo (píxeles sueltos, con el reloj de animación)
       y dibujo PROPIO para cada uno: no comparten silueta ni
       paleta con los cinco originales ni entre sí. Solo cambia
       el dibujo: vida, daño, hitbox e IA son del catálogo. */
    arana(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const paso = e.vx !== 0 ? Math.round(Math.sin(tiempo() / 3) * 2) : 0;
      g.fillStyle = "#3d2a1c";                                // patas
      for (let i = 0; i < 3; i++) {
        g.fillRect(x + 1, y + 3 + i * 4 + paso, 7, 2);
        g.fillRect(x + e.w - 8, y + 3 + i * 4 - paso, 7, 2);
      }
      g.fillStyle = "#6b4a2f";                                // cuerpo
      disc(g, cx, y + 9, 8);
      g.fillStyle = "#8a6238";
      disc(g, cx - 2, y + 7, 5);
      g.fillStyle = "#ff5a5a";                                // ojos
      g.fillRect(cx - 5, y + 5, 3, 3); g.fillRect(cx + 2, y + 5, 3, 3);
      g.fillStyle = "#2b1b12";                                // fauces
      g.fillRect(cx - 2, y + 11, 4, 3);
    },

    murcielago(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const ale = Math.round(Math.sin(tiempo() / 4) * 3);      // aleteo
      g.fillStyle = "#5b3fa8";                                // alas
      g.fillRect(x, y + 3 - ale, 7, 7 + ale);
      g.fillRect(x + e.w - 7, y + 3 + ale, 7, 7 - ale);
      g.fillStyle = "#7b4fa8";                                // cuerpo
      disc(g, cx, y + 9, 6);
      g.fillStyle = "#3d2a72";                                // orejas
      g.fillRect(cx - 4, y + 2, 3, 4); g.fillRect(cx + 1, y + 2, 3, 4);
      g.fillStyle = "#ffd23f";                                // ojos
      g.fillRect(cx - 3, y + 8, 2, 2); g.fillRect(cx + 1, y + 8, 2, 2);
      g.fillStyle = "#ffffff";                                // colmillos
      g.fillRect(cx - 2, y + 12, 1, 2); g.fillRect(cx + 1, y + 12, 1, 2);
    },

    erizo(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const r = Math.round(Math.sin(tiempo() / 6));            // respira
      g.fillStyle = "#8a6b3f";                                // púas
      for (let i = 0; i < 5; i++)
        g.fillRect(x + 2 + i * 5, y + 2 + ((i % 2) ? r : -r), 3, 6);
      g.fillStyle = "#c9a06a";                                // cuerpo
      disc(g, cx, y + 13, 9);
      g.fillStyle = "#e0c090";                                // hocico
      g.fillRect(cx - 3, y + 17, 8, 5);
      g.fillStyle = "#2b1b12";                                // ojos y nariz
      g.fillRect(cx - 1, y + 12, 2, 2);
      g.fillRect(cx + 2, y + 18, 2, 2); g.fillRect(cx + 6, y + 19, 2, 2);
    },

    ballestero(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const r = Math.round(Math.sin(tiempo() / 8));
      g.fillStyle = "#5b4632";                                // capa
      g.fillRect(x + 3, y + 10, e.w - 6, e.h - 10);
      g.fillStyle = "#8a6b3f";                                // túnica
      g.fillRect(cx - 5, y + 12, 10, e.h - 14);
      g.fillStyle = "#3d2f22";                                // capucha
      disc(g, cx, y + 8, 7);
      g.fillStyle = "#1b1410";
      g.fillRect(cx - 4, y + 7, 8, 4);
      g.fillStyle = "#ffd23f";                                // ojos
      g.fillRect(cx - 3, y + 8, 2, 2); g.fillRect(cx + 1, y + 8, 2, 2);
      g.fillStyle = "#6b4a2f";                                // ballesta
      g.fillRect(x + 1, y + 16 + r, e.w - 2, 3);
      g.fillRect(cx - 1, y + 13 + r, 3, 9);
      g.fillStyle = "#d9d2c0";                                // virote
      g.fillRect(cx + 4, y + 17 + r, 6, 1);
    },

    espectro(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const onda = Math.round(Math.sin(tiempo() / 7 + e.fase) * 3);
      g.fillStyle = "rgba(191,233,255,.22)";                   // resplandor
      disc(g, cx, y + 12, 13);
      g.fillStyle = "rgba(150,220,255,.92)";                   // cabeza
      disc(g, cx, y + 9, 8);
      for (let i = 0; i < 3; i++) {                            // cola ondulada
        g.fillStyle = "rgba(150,220,255," + (0.7 - i * 0.2).toFixed(2) + ")";
        g.fillRect(cx - 5 + (i === 1 ? onda : 0), y + 15 + i * 5, 10, 5);
      }
      g.fillStyle = "#0a0e24";                                // ojos
      g.fillRect(cx - 5, y + 7, 3, 4); g.fillRect(cx + 2, y + 7, 3, 4);
      g.fillStyle = "#e8fbff";
      g.fillRect(cx - 4, y + 8, 1, 2); g.fillRect(cx + 3, y + 8, 1, 2);
    },

    cangrejo(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const pinza = Math.round(Math.sin(tiempo() / 5) * 2);
      g.fillStyle = "#a33b30";                                // patas
      for (let i = 0; i < 3; i++) {
        g.fillRect(x + 4 + i * 5, y + e.h - 6, 3, 6);
        g.fillRect(x + e.w - 7 - i * 5, y + e.h - 6, 3, 6);
      }
      g.fillStyle = "#d4574a";                                // caparazón
      disc(g, cx, y + 10, 10);
      g.fillStyle = "#e8836f";
      g.fillRect(cx - 7, y + 5, 14, 4);
      g.fillStyle = "#a33b30";                                // pinzas
      g.fillRect(x - 1, y + 4 - pinza, 6, 6);
      g.fillRect(x + e.w - 5, y + 4 + pinza, 6, 6);
      g.fillStyle = "#2b1b2e";                                // ojos
      g.fillRect(cx - 4, y + 8, 3, 3); g.fillRect(cx + 1, y + 8, 3, 3);
    },

    avispa(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const ale = Math.round(Math.sin(tiempo() / 3) * 3);
      g.fillStyle = "rgba(255,255,255,.68)";                   // alas
      g.fillRect(cx - 8, y + 1 - ale, 7, 5);
      g.fillRect(cx + 1, y + 1 + ale, 7, 5);
      g.fillStyle = "#f2c53d";                                // abdomen
      g.fillRect(cx - 5, y + 7, 10, 9);
      g.fillStyle = "#2b2b44";                                // rayas
      g.fillRect(cx - 5, y + 9, 10, 2); g.fillRect(cx - 5, y + 13, 10, 2);
      g.fillStyle = "#f2c53d";                                // tórax
      disc(g, cx, y + 5, 5);
      g.fillStyle = "#2b2b44";
      g.fillRect(cx - 4, y + 4, 8, 2);
      g.fillStyle = "#ff5a5a";                                // ojos
      g.fillRect(cx - 3, y + 3, 2, 2); g.fillRect(cx + 1, y + 3, 2, 2);
      g.fillStyle = "#8a6b3f";                                // aguijón
      g.fillRect(cx - 1, y + 16, 2, 2);
    },

    toro(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y);
      const paso = e.vx !== 0 ? Math.round(Math.sin(tiempo() / 4) * 2) : 0;
      g.fillStyle = "#6b4128";                                // patas
      g.fillRect(x + 6, y + e.h - 10, 6, 10 + paso);
      g.fillRect(x + e.w - 14, y + e.h - 10, 6, 10 - paso);
      g.fillStyle = "#8c5a3c";                                // cuerpo
      g.fillRect(x + 4, y + 8, e.w - 10, 14);
      g.fillStyle = "#a5714d";
      g.fillRect(x + 7, y + 10, e.w - 18, 5);
      g.fillStyle = "#6b4128";                                // cabeza
      g.fillRect(x + e.w - 14, y + 2, 14, 14);
      g.fillStyle = "#e8dcc8";                                // cuernos
      g.fillRect(x + e.w - 16, y, 5, 4); g.fillRect(x + e.w - 2, y, 4, 4);
      g.fillStyle = "#d9b48f";                                // hocico
      g.fillRect(x + e.w - 10, y + 10, 9, 6);
      g.fillStyle = "#2b1b12";
      g.fillRect(x + e.w - 8, y + 12, 2, 2); g.fillRect(x + e.w - 3, y + 12, 2, 2);
      g.fillStyle = "#ff5a5a";                                // ojo
      g.fillRect(x + e.w - 12, y + 5, 3, 3);
    },

    anima(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const late = Math.round(Math.sin(tiempo() / 9) * 2);
      g.fillStyle = "rgba(207,216,255,.2)";                    // aura
      disc(g, cx, y + 11, 12);
      g.fillStyle = "rgba(207,216,255,.95)";                   // núcleo
      disc(g, cx, y + 11 + late, 7);
      g.fillStyle = "rgba(207,216,255,.7)";                    // halo
      g.fillRect(cx - 8, y + 1 + late, 16, 2);
      g.fillStyle = "#ffffff";                                 // brillo
      g.fillRect(cx - 2, y + 6 + late, 3, 3);
      g.fillStyle = "#2a3566";                                 // ojos
      g.fillRect(cx - 4, y + 10 + late, 2, 3); g.fillRect(cx + 2, y + 10 + late, 2, 3);
      g.fillStyle = "rgba(207,216,255,.55)";                   // rastro
      g.fillRect(cx - 3, y + 19, 6, 4); g.fillRect(cx - 2, y + 23, 4, 3);
    },

    seta(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
      const r = Math.round(Math.sin(tiempo() / 10));           // respira
      g.fillStyle = "#e8e0c8";                                // pie
      g.fillRect(cx - 5, y + 12 + r, 10, e.h - 12 - r);
      g.fillStyle = "#c9c0a4";                                // base
      g.fillRect(cx - 6, y + e.h - 5, 12, 5);
      g.fillStyle = "#3f9b5f";                                // sombrero
      disc(g, cx, y + 7 + r, 9);
      g.fillStyle = "#57c07a";
      disc(g, cx - 3, y + 5 + r, 6);
      g.fillStyle = "#e8fff0";                                // manchas
      g.fillRect(cx - 6, y + 3 + r, 4, 3); g.fillRect(cx + 1, y + 1 + r, 4, 3);
      g.fillRect(cx + 3, y + 8 + r, 4, 3);
      g.fillStyle = "#2b3b2b";                                // cara
      g.fillRect(cx - 4, y + 16, 3, 3); g.fillRect(cx + 1, y + 16, 3, 3);
      g.fillRect(cx - 2, y + 21, 4, 2);                       // boca
    },

    /* ---- FASE 2.12.3: CINCO ENEMIGOS NUEVOS (dibujo propio) ----
       Ninguno es un recoloreo: tienen silueta y animación propias.
       `e.variante` (0-3) cambia sus marcas: es la «apariencia»
       configurable desde el catálogo de enemigos.               */

    grillo(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y);
      const v = e.variante || 0;
      const salto = e.suelo ? 0 : -2;
      g.fillStyle = "#3f7d2a";                                // patas traseras
      g.fillRect(x + 3, y + 10 + salto, 3, 6); g.fillRect(x + e.w - 6, y + 10 + salto, 3, 6);
      g.fillRect(x + 1, y + 13 + salto, 5, 2); g.fillRect(x + e.w - 6, y + 13 + salto, 5, 2);
      g.fillStyle = "#5fa63c";                                // cuerpo
      g.fillRect(x + 4, y + 5 + salto, e.w - 8, 9);
      g.fillStyle = "#7ec850";
      g.fillRect(x + 6, y + 4 + salto, e.w - 12, 5);
      g.fillStyle = "#2f5d20";                                // línea del élitro
      g.fillRect(x + 7, y + 9 + salto, e.w - 14, 2);
      g.fillStyle = v === 1 ? "#ffd23f" : v === 2 ? "#ff8fa3" : "#dff5c0";   // marcas
      g.fillRect(x + 9, y + 5 + salto, 3, 3);
      if (v >= 2) g.fillRect(x + e.w - 12, y + 5 + salto, 3, 3);
      g.fillStyle = "#1f3a17";                                // ojo
      g.fillRect(x + e.w - 7, y + 5 + salto, 3, 3);
      g.fillStyle = "#9ad46a";                                // antenas
      g.fillRect(x + e.w - 4, y + 1 + salto, 4, 1);
      g.fillRect(x + e.w - 2, y + 0 + salto, 2, 1);
    },

    espora(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y);
      const cx = x + e.w / 2, cy = y + e.h / 2;
      const v = e.variante || 0;
      const late = Math.round(Math.sin(tiempo() / 8) * 1.5);  // respira
      const picos = v === 3 ? 10 : 8;
      g.fillStyle = v === 2 ? "#8ec7ff" : "#8f6bd8";          // púas
      for (let i = 0; i < picos; i++) {
        const a = (i / picos) * Math.PI * 2 + tiempo() / 60;
        g.fillRect(Math.round(cx + Math.cos(a) * 10) - 1,
                   Math.round(cy + Math.sin(a) * 10) - 1, 3, 3);
      }
      g.fillStyle = v === 1 ? "#d9b6ff" : "#b48cff";          // cuerpo
      disc(g, cx, cy, 9 + late);
      g.fillStyle = "#e9dcff";
      g.fillRect(cx - 5, cy - 5, 4, 4); g.fillRect(cx + 2, cy - 2, 3, 3);
      g.fillStyle = "#3a2a63";                                // ojos
      g.fillRect(cx - 4, cy + 1, 3, 3); g.fillRect(cx + 2, cy + 1, 3, 3);
      g.fillStyle = "#2a1d4a";                                // boca
      g.fillRect(cx - 2, cy + 6, 4, 1);
    },

    boyano(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y);
      const v = e.variante || 0;
      const respira = Math.round(Math.sin(tiempo() / 12));
      g.fillStyle = "#41573a";                                // brazos
      g.fillRect(x, y + 12 + respira, 6, 16); g.fillRect(x + e.w - 6, y + 12 - respira, 6, 16);
      g.fillStyle = "#5f7d4a";                                // cuerpo
      g.fillRect(x + 4, y + 6, e.w - 8, e.h - 8);
      g.fillStyle = "#749560";                                // pecho
      g.fillRect(x + 9, y + 14, e.w - 18, 12);
      g.fillStyle = v === 1 ? "#8effa1" : v === 2 ? "#c9a06a" : "#4f9b5f";   // musgo
      g.fillRect(x + 6, y + 5, 8, 4); g.fillRect(x + e.w - 14, y + 8, 7, 4);
      g.fillRect(x + 7, y + e.h - 8, 6, 3);
      g.fillStyle = "#ffd23f";                                // ojos
      g.fillRect(x + 11, y + 10, 4, 3); g.fillRect(x + e.w - 15, y + 10, 4, 3);
      g.fillStyle = "#2b3b2b";
      g.fillRect(x + 12, y + 11, 2, 2); g.fillRect(x + e.w - 14, y + 11, 2, 2);
      g.fillStyle = "#31432c";                                // boca
      g.fillRect(x + 14, y + 19, e.w - 28, 2);
    },

    culebra(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y);
      const v = e.variante || 0;
      const on = Math.round(Math.sin(tiempo() / 6) * 2);
      g.fillStyle = v === 1 ? "#7fe3ff" : v === 3 ? "#c9a06a" : "#4fa86b";   // cuerpo ondulado
      for (let i = 0; i < 6; i++) {
        const dy = Math.round(Math.sin(tiempo() / 7 + i * 0.9) * 2.5);
        g.fillRect(x + i * 6, y + 8 + dy, 7, 7);
      }
      g.fillStyle = "#2f7a4a";                                // dibujo del dorso
      for (let i = 0; i < 5; i++) {
        const dy = Math.round(Math.sin(tiempo() / 7 + i * 0.9) * 2.5);
        g.fillRect(x + i * 6 + 2, y + 9 + dy, 3, 2);
      }
      const hd = e.dir >= 0 ? x + e.w - 10 : x + 2;           // cabeza
      g.fillStyle = "#5fbf7c";
      g.fillRect(hd, y + 6 + on, 9, 10);
      g.fillStyle = "#1f3a26";                                // ojo
      g.fillRect(hd + (e.dir >= 0 ? 5 : 2), y + 8 + on, 2, 2);
      g.fillStyle = "#ff6b6b";                                // lengua
      g.fillRect(e.dir >= 0 ? hd + 9 : hd - 3, y + 11 + on, 3, 1);
    },

    lechuza(g, e) {
      const x = Math.round(e.x), y = Math.round(e.y);
      const cx = x + e.w / 2;
      const v = e.variante || 0;
      const ala = Math.round(Math.sin(tiempo() / 5) * 3);     // bate las alas
      g.fillStyle = v === 1 ? "#8f7ad8" : v === 3 ? "#c9b89a" : "#7a6bb0";
      g.fillRect(x, y + 6 + ala, 7, 10 - ala); g.fillRect(x + e.w - 7, y + 6 - ala, 7, 10 + ala);
      g.fillStyle = "#9a8fd8";                                // cuerpo
      g.fillRect(cx - 7, y + 4, 14, e.h - 6);
      g.fillStyle = "#c9c1ff";                                // pecho
      g.fillRect(cx - 5, y + 12, 10, 8);
      g.fillStyle = "#e9e4ff";                                // cara
      g.fillRect(cx - 6, y + 4, 12, 8);
      g.fillStyle = "#ffd23f";                                // ojos grandes
      g.fillRect(cx - 5, y + 5, 4, 4); g.fillRect(cx + 1, y + 5, 4, 4);
      g.fillStyle = "#1f1b33";
      g.fillRect(cx - 4, y + 6, 2, 2); g.fillRect(cx + 2, y + 6, 2, 2);
      g.fillStyle = "#ff9f4a";                                // pico
      g.fillRect(cx - 1, y + 9, 2, 3);
      g.fillStyle = "#5b5091";                                // garras
      g.fillRect(cx - 5, y + e.h - 2, 4, 2); g.fillRect(cx + 1, y + e.h - 2, 4, 2);
    }
  };

  // ============================================================
  //  FASE 2.4: 25 SKINS OFICIALES (5 por cada uno de los 5 enemigos)
  // ------------------------------------------------------------
  // Catálogo de FÁBRICA: mismo dibujo base pero con paleta,
  // accesorios y silueta propios, para que cada variante se
  // reconozca de un vistazo y siga siendo del mismo enemigo.
  // Solo cambia el DIBUJO: ninguna toca vida, daño, velocidad,
  // IA, físicas, colisiones ni hitbox (lo comprueba la sección H
  // de verificar-fase2.js). Se siembran con sembrar().
  // ============================================================
  const VARIANTES = {
    enemigo: {

      // ---------- ESPÍRITU (Original: cian flotante) ----------
      espiritu: [
        { id: "ambar", nombre: "Ámbar", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          g.fillStyle = "rgba(255,150,40,.16)"; disc(g, cx, y + 12, 15);
          g.fillStyle = "rgba(255,166,58,.94)"; disc(g, cx, y + 10, 9);
          g.fillStyle = "#ffd98a";                                   // llama
          g.fillRect(cx - 3, y + 2, 6, 5); g.fillRect(cx - 1, y - 3, 2, 5);
          for (let i = 0; i < 3; i++) {                              // cola de fuego
            g.fillStyle = "rgba(255,116,36," + (0.72 - i * 0.2).toFixed(2) + ")";
            const dx = Math.round(Math.sin(tiempo() / 5 + e.fase + i) * 3);
            g.fillRect(x + 4 + dx, y + 16 + i * 4, e.w - 8, 4);
          }
          g.fillStyle = "#4a1400";                                   // ojos
          g.fillRect(x + 5, y + 7, 3, 5); g.fillRect(x + e.w - 8, y + 7, 3, 5);
          g.fillStyle = "#fff3d0";
          g.fillRect(x + 6, y + 8, 1, 2); g.fillRect(x + e.w - 7, y + 8, 1, 2);
        } },
        { id: "violeta", nombre: "Violeta", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          g.fillStyle = "rgba(170,110,255,.16)"; disc(g, cx, y + 12, 15);
          g.fillStyle = "rgba(158,96,250,.94)"; disc(g, cx, y + 10, 9);
          g.fillStyle = "#e9dcff";                                   // corona
          g.fillRect(cx - 7, y + 3, 3, 3); g.fillRect(cx + 4, y + 3, 3, 3);
          g.fillRect(cx - 2, y - 3, 4, 5);
          for (let i = 0; i < 3; i++) {                              // cola en espiral
            g.fillStyle = "rgba(122,64,232," + (0.75 - i * 0.2).toFixed(2) + ")";
            const dx = Math.round(Math.sin(tiempo() / 7 + e.fase + i * 2) * 4);
            g.fillRect(x + 3 + dx, y + 16 + i * 4, e.w - 6, 4);
          }
          g.fillStyle = "#ffffff";                                   // ojos claros
          g.fillRect(x + 5, y + 7, 3, 5); g.fillRect(x + e.w - 8, y + 7, 3, 5);
          g.fillStyle = "#3a1a6a";
          g.fillRect(x + 6, y + 9, 1, 2); g.fillRect(x + e.w - 7, y + 9, 1, 2);
        } },
        { id: "lugubre", nombre: "Lúgubre", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          g.fillStyle = "rgba(94,255,178,.14)"; disc(g, cx, y + 12, 16);
          g.fillStyle = "rgba(74,232,158,.92)"; disc(g, cx, y + 10, 9);
          g.fillStyle = "#06251a";                                   // antifaz
          g.fillRect(x + 3, y + 6, e.w - 6, 7);
          g.fillStyle = "#d6ffe9";                                   // ojos
          g.fillRect(x + 5, y + 8, 3, 3); g.fillRect(x + e.w - 8, y + 8, 3, 3);
          for (let i = 0; i < 3; i++) {
            g.fillStyle = "rgba(38,168,110," + (0.7 - i * 0.2).toFixed(2) + ")";
            const dx = Math.round(Math.sin(tiempo() / 6 + e.fase + i) * 3);
            g.fillRect(x + 4 + dx, y + 16 + i * 4, e.w - 8, 4);
          }
          g.fillStyle = "#9dffcf";                                   // chispas
          g.fillRect(cx - 9, y + 4, 2, 2); g.fillRect(cx + 7, y + 13, 2, 2);
        } },
        { id: "carmesi", nombre: "Carmesí", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          g.fillStyle = "rgba(255,64,96,.16)"; disc(g, cx, y + 12, 15);
          g.fillStyle = "rgba(255,74,112,.93)"; disc(g, cx, y + 10, 9);
          g.fillStyle = "#8f0030";                                   // cresta
          g.fillRect(cx - 4, y + 0, 8, 4); g.fillRect(cx - 2, y - 4, 4, 4);
          for (let i = 0; i < 3; i++) {
            g.fillStyle = "rgba(214,26,72," + (0.72 - i * 0.2).toFixed(2) + ")";
            const dx = Math.round(Math.sin(tiempo() / 6 + e.fase + i) * 3);
            g.fillRect(x + 5 + dx, y + 16 + i * 4, e.w - 10, 4);
          }
          g.fillStyle = "#3d0016";
          g.fillRect(x + 5, y + 7, 3, 5); g.fillRect(x + e.w - 8, y + 7, 3, 5);
          g.fillStyle = "#ffffff";
          g.fillRect(x + 6, y + 8, 1, 2); g.fillRect(x + e.w - 7, y + 8, 1, 2);
        } },
        { id: "umbria", nombre: "Umbria", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          g.fillStyle = "rgba(46,64,150,.20)"; disc(g, cx, y + 12, 16);
          g.fillStyle = "rgba(30,40,96,.95)"; disc(g, cx, y + 10, 9);
          g.fillStyle = "rgba(206,224,255,.9)";                      // estrellas
          g.fillRect(cx - 4, y + 5, 2, 2); g.fillRect(cx + 3, y + 11, 2, 2);
          for (let i = 0; i < 3; i++) {
            g.fillStyle = "rgba(58,74,168," + (0.75 - i * 0.2).toFixed(2) + ")";
            const dx = Math.round(Math.sin(tiempo() / 8 + e.fase + i) * 3);
            g.fillRect(x + 4 + dx, y + 16 + i * 4, e.w - 8, 4);
          }
          g.fillStyle = "#ffd23f";                                   // ojos dorados
          g.fillRect(x + 5, y + 7, 3, 4); g.fillRect(x + e.w - 8, y + 7, 3, 4);
          g.fillStyle = "#5a3f00";
          g.fillRect(x + 6, y + 8, 1, 2); g.fillRect(x + e.w - 7, y + 8, 1, 2);
        } }
      ],

      // ---------- HONGO (Original: sombrero rojo con manchas) ----------
      hongo: [
        { id: "veneno", nombre: "Veneno", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          const aire = !e.suelo;
          g.fillStyle = "#7a4f9b"; g.fillRect(cx - 5, y + 14, 10, 12);   // tallo
          g.fillStyle = "#5b3a7a"; g.fillRect(cx - 5, y + 22, 10, 4);
          g.fillStyle = "#2f8f4f"; disc(g, cx, y + 12, 12);              // sombrero
          g.fillStyle = "#57c06a"; disc(g, cx - 2, y + 9, 9);
          g.fillStyle = "#e8e14c";                                       // manchas
          g.fillRect(cx - 8, y + 6, 4, 4); g.fillRect(cx + 2, y + 3, 5, 4);
          g.fillRect(cx + 6, y + 12, 4, 3);
          g.fillStyle = "#1f5f2f"; g.fillRect(cx - 1, y + 25, 2, 3);     // gota
          g.fillStyle = "#17231a";                                       // cara
          g.fillRect(cx - 5, y + 17, 3, 3); g.fillRect(cx + 2, y + 17, 3, 3);
          if (aire) {
            g.fillRect(cx - 6, y + 15, 4, 1); g.fillRect(cx + 2, y + 15, 4, 1);
          }
        } },
        { id: "hielo", nombre: "Hielo", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          const aire = !e.suelo;
          g.fillStyle = "#9fc3f0"; g.fillRect(cx - 5, y + 14, 10, 12);
          g.fillStyle = "#7fa8dd"; g.fillRect(cx - 5, y + 22, 10, 4);
          g.fillStyle = "#3f6fc0"; disc(g, cx, y + 12, 12);
          g.fillStyle = "#6fa0ea"; disc(g, cx - 2, y + 9, 9);
          g.fillStyle = "#ffffff";
          g.fillRect(cx - 8, y + 6, 4, 4); g.fillRect(cx + 2, y + 3, 5, 4);
          g.fillRect(cx + 6, y + 12, 4, 3);
          g.fillStyle = "#cfe8ff";                                       // hielos
          g.fillRect(cx - 10, y + 17, 2, 5); g.fillRect(cx + 8, y + 17, 2, 4);
          g.fillStyle = "#1b2b44";
          g.fillRect(cx - 5, y + 17, 3, 3); g.fillRect(cx + 2, y + 17, 3, 3);
          if (aire) {
            g.fillRect(cx - 6, y + 15, 4, 1); g.fillRect(cx + 2, y + 15, 4, 1);
          }
        } },
        { id: "noche", nombre: "Noche", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          const aire = !e.suelo;
          g.fillStyle = "#2f1b4a"; g.fillRect(cx - 5, y + 14, 10, 12);
          g.fillStyle = "#241338"; g.fillRect(cx - 5, y + 22, 10, 4);
          g.fillStyle = "#4a2278"; disc(g, cx, y + 12, 12);
          g.fillStyle = "#6a3aa8"; disc(g, cx - 2, y + 9, 9);
          g.fillStyle = "#d8b6ff";
          g.fillRect(cx - 8, y + 6, 4, 4); g.fillRect(cx + 2, y + 3, 5, 4);
          g.fillRect(cx + 6, y + 12, 4, 3);
          g.fillStyle = "#c8a0ff";                                       // ojos
          g.fillRect(cx - 5, y + 17, 3, 3); g.fillRect(cx + 2, y + 17, 3, 3);
          if (aire) {
            g.fillRect(cx - 6, y + 15, 4, 1); g.fillRect(cx + 2, y + 15, 4, 1);
          }
        } },
        { id: "dorado", nombre: "Dorado", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          const aire = !e.suelo;
          g.fillStyle = "#c9a35f"; g.fillRect(cx - 5, y + 14, 10, 12);
          g.fillStyle = "#a8853f"; g.fillRect(cx - 5, y + 22, 10, 4);
          g.fillStyle = "#b8761f"; disc(g, cx, y + 12, 12);
          g.fillStyle = "#e8a83f"; disc(g, cx - 2, y + 9, 9);
          g.fillStyle = "#7a4a12";
          g.fillRect(cx - 8, y + 6, 4, 4); g.fillRect(cx + 2, y + 3, 5, 4);
          g.fillRect(cx + 6, y + 12, 4, 3);
          g.fillStyle = "#ffe98a";                                       // brillo
          g.fillRect(cx - 3, y + 4, 2, 2);
          g.fillStyle = "#2b1b2e";
          g.fillRect(cx - 5, y + 17, 3, 3); g.fillRect(cx + 2, y + 17, 3, 3);
          if (aire) {
            g.fillRect(cx - 6, y + 15, 4, 1); g.fillRect(cx + 2, y + 15, 4, 1);
          }
        } },
        { id: "oseo", nombre: "Óseo", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          const aire = !e.suelo;
          g.fillStyle = "#cfc7b4"; g.fillRect(cx - 5, y + 14, 10, 12);
          g.fillStyle = "#a8a08f"; g.fillRect(cx - 5, y + 22, 10, 4);
          g.fillStyle = "#b0a893"; disc(g, cx, y + 12, 12);
          g.fillStyle = "#ded6c2"; disc(g, cx - 2, y + 9, 9);
          g.fillStyle = "#8a8272";
          g.fillRect(cx - 8, y + 6, 4, 4); g.fillRect(cx + 2, y + 3, 5, 4);
          g.fillRect(cx + 6, y + 12, 4, 3);
          g.fillStyle = "#1b1b1b";                                       // calavera
          g.fillRect(cx - 6, y + 15, 4, 4); g.fillRect(cx + 2, y + 15, 4, 4);
          g.fillRect(cx - 1, y + 20, 2, 2);
          g.fillRect(cx - 3, y + 23, 1, 2); g.fillRect(cx + 2, y + 23, 1, 2);
          if (aire) {
            g.fillRect(cx - 6, y + 13, 4, 1); g.fillRect(cx + 2, y + 13, 4, 1);
          }
        } }
      ],

      // ---------- LOBO (Original: azul grisáceo) ----------
      lobo: [
        { id: "carmesi", nombre: "Carmesí", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y);
          const paso = e.vx !== 0 ? Math.round(Math.sin(tiempo() / 4) * 2) : 0;
          g.fillStyle = "#6a332b"; g.fillRect(x + 1, y + 8, 6, 5);        // cola
          g.fillStyle = "#8f4a3f"; g.fillRect(x + 5, y + 8, 22, 12);      // cuerpo
          g.fillStyle = "#b06a55"; g.fillRect(x + 7, y + 9, 17, 5);
          g.fillStyle = "#5a2a22";                                       // manchas
          g.fillRect(x + 9, y + 12, 5, 4); g.fillRect(x + 17, y + 10, 4, 3);
          g.fillStyle = "#6a332b";                                       // patas
          g.fillRect(x + 7, y + 18, 5, 8 + paso);
          g.fillRect(x + 19, y + 18, 5, 8 - paso);
          g.fillStyle = "#8f4a3f";                                       // cabeza
          g.fillRect(x + 23, y + 3, 12, 12);
          g.fillRect(x + 26, y + 0, 4, 5);
          g.fillStyle = "#b06a55"; g.fillRect(x + 30, y + 8, 5, 5);      // hocico
          g.fillStyle = "#2b1b1b"; g.fillRect(x + 34, y + 9, 2, 3);      // nariz
          g.fillStyle = "#ffffff"; g.fillRect(x + 30, y + 13, 4, 2);     // colmillo
          g.fillStyle = "#ffd23f"; g.fillRect(x + 26, y + 6, 3, 3);      // ojo
          g.fillStyle = "#3d1a14"; g.fillRect(x + 24, y + 3, 1, 7);      // cicatriz
        } },
        { id: "artico", nombre: "Ártico", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y);
          const paso = e.vx !== 0 ? Math.round(Math.sin(tiempo() / 4) * 2) : 0;
          g.fillStyle = "#b9c6dd"; g.fillRect(x + 1, y + 8, 6, 5);
          g.fillStyle = "#e8ecf5"; g.fillRect(x + 5, y + 8, 22, 12);
          g.fillStyle = "#ffffff"; g.fillRect(x + 7, y + 9, 17, 5);
          g.fillStyle = "#8fc3f0";                                       // cristales
          g.fillRect(x + 10, y + 5, 3, 4); g.fillRect(x + 16, y + 4, 3, 5);
          g.fillStyle = "#b9c6dd";
          g.fillRect(x + 7, y + 18, 5, 8 + paso);
          g.fillRect(x + 19, y + 18, 5, 8 - paso);
          g.fillStyle = "#e8ecf5";
          g.fillRect(x + 23, y + 3, 12, 12);
          g.fillRect(x + 26, y + 0, 4, 5);
          g.fillStyle = "#cfd8e8"; g.fillRect(x + 30, y + 8, 5, 5);
          g.fillStyle = "#2b2b44"; g.fillRect(x + 34, y + 9, 2, 3);
          g.fillStyle = "#ffffff"; g.fillRect(x + 30, y + 13, 4, 2);
          g.fillStyle = "#3fa9ff"; g.fillRect(x + 26, y + 6, 3, 3);
        } },
        { id: "obsidiana", nombre: "Obsidiana", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y);
          const paso = e.vx !== 0 ? Math.round(Math.sin(tiempo() / 4) * 2) : 0;
          g.fillStyle = "#1a1a2b"; g.fillRect(x + 1, y + 8, 6, 5);
          g.fillStyle = "#2b2b40"; g.fillRect(x + 5, y + 8, 22, 12);
          g.fillStyle = "#45455f"; g.fillRect(x + 7, y + 9, 17, 5);
          g.fillStyle = "#6a4fd8";                                       // brillo
          g.fillRect(x + 8, y + 9, 14, 2);
          g.fillStyle = "#1a1a2b";
          g.fillRect(x + 7, y + 18, 5, 8 + paso);
          g.fillRect(x + 19, y + 18, 5, 8 - paso);
          g.fillStyle = "#2b2b40";
          g.fillRect(x + 23, y + 3, 12, 12);
          g.fillRect(x + 26, y + 0, 4, 5);
          g.fillStyle = "#45455f"; g.fillRect(x + 30, y + 8, 5, 5);
          g.fillStyle = "#0d0d18"; g.fillRect(x + 34, y + 9, 2, 3);
          g.fillStyle = "#e8e8ff"; g.fillRect(x + 30, y + 13, 4, 2);
          g.fillStyle = "#7dffb0"; g.fillRect(x + 26, y + 6, 3, 3);
        } },
        { id: "arena", nombre: "Arena", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y);
          const paso = e.vx !== 0 ? Math.round(Math.sin(tiempo() / 4) * 2) : 0;
          g.fillStyle = "#8f6f3f"; g.fillRect(x + 1, y + 8, 6, 5);
          g.fillStyle = "#c9a86a"; g.fillRect(x + 5, y + 8, 22, 12);
          g.fillStyle = "#e0c68f"; g.fillRect(x + 7, y + 9, 17, 5);
          g.fillStyle = "#8f6f3f";                                       // rayas
          g.fillRect(x + 11, y + 9, 2, 6); g.fillRect(x + 18, y + 9, 2, 6);
          g.fillStyle = "#8f6f3f";
          g.fillRect(x + 7, y + 18, 5, 8 + paso);
          g.fillRect(x + 19, y + 18, 5, 8 - paso);
          g.fillStyle = "#c9a86a";
          g.fillRect(x + 23, y + 3, 12, 12);
          g.fillRect(x + 26, y + 0, 4, 5);
          g.fillStyle = "#e0c68f"; g.fillRect(x + 30, y + 8, 5, 5);
          g.fillStyle = "#2b2b44"; g.fillRect(x + 34, y + 9, 2, 3);
          g.fillStyle = "#ffffff"; g.fillRect(x + 30, y + 13, 4, 2);
          g.fillStyle = "#2b2b44"; g.fillRect(x + 26, y + 6, 3, 3);
          g.fillStyle = "#e8d9a8"; g.fillRect(x + 26, y - 2, 5, 2);      // penacho
        } },
        { id: "esmeralda", nombre: "Esmeralda", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y);
          const paso = e.vx !== 0 ? Math.round(Math.sin(tiempo() / 4) * 2) : 0;
          g.fillStyle = "#2f5f3f"; g.fillRect(x + 1, y + 8, 6, 5);
          g.fillStyle = "#4f8f5f"; g.fillRect(x + 5, y + 8, 22, 12);
          g.fillStyle = "#7bb88a"; g.fillRect(x + 7, y + 9, 17, 5);
          g.fillStyle = "#2f5f3f";                                       // manchas
          g.fillRect(x + 12, y + 11, 4, 4); g.fillRect(x + 19, y + 9, 3, 3);
          g.fillStyle = "#a8e8b8"; g.fillRect(x + 13, y + 6, 2, 2);
          g.fillStyle = "#2f5f3f";
          g.fillRect(x + 7, y + 18, 5, 8 + paso);
          g.fillRect(x + 19, y + 18, 5, 8 - paso);
          g.fillStyle = "#4f8f5f";
          g.fillRect(x + 23, y + 3, 12, 12);
          g.fillRect(x + 26, y + 0, 4, 5);
          g.fillStyle = "#7bb88a"; g.fillRect(x + 30, y + 8, 5, 5);
          g.fillStyle = "#1f3f2a"; g.fillRect(x + 34, y + 9, 2, 3);
          g.fillStyle = "#ffffff"; g.fillRect(x + 30, y + 13, 4, 2);
          g.fillStyle = "#ffd23f"; g.fillRect(x + 26, y + 6, 3, 3);
        } }
      ],

      // ---------- SOMBRA (Original: masa casi negra, ojos ámbar) ----------
      sombra: [
        { id: "sangre", nombre: "Sangre", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          const brillo = (0.7 + 0.3 * Math.sin(tiempo() / 10 + e.fase)).toFixed(2);
          g.fillStyle = "rgba(255,60,80,.18)"; disc(g, cx, y + 11, 15);   // halo
          g.fillStyle = "rgba(63,10,24,.96)"; disc(g, cx, y + 11, 11);
          for (let i = 0; i < 3; i++) {
            const dx = Math.round(Math.sin(tiempo() / 7 + i * 1.4) * 3);
            g.fillRect(x + 3 + dx, y + 17 + i * 5, e.w - 6, 5);
          }
          g.fillStyle = "#4d0f1b"; g.fillRect(x + 4, y + 5, e.w - 8, 13);
          g.fillStyle = "rgba(255,90,90," + brillo + ")";
          g.fillRect(x + 5, y + 8, 5, 4); g.fillRect(x + e.w - 10, y + 8, 5, 4);
          g.fillStyle = "#3d0016";
          g.fillRect(x + 7, y + 9, 2, 3); g.fillRect(x + e.w - 8, y + 9, 2, 3);
        } },
        { id: "abismo", nombre: "Abismo", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          const brillo = (0.7 + 0.3 * Math.sin(tiempo() / 10 + e.fase)).toFixed(2);
          g.fillStyle = "rgba(96,60,200,.18)"; disc(g, cx, y + 11, 15);
          g.fillStyle = "rgba(31,15,63,.96)"; disc(g, cx, y + 11, 11);
          for (let i = 0; i < 3; i++) {
            const dx = Math.round(Math.sin(tiempo() / 7 + i * 1.4) * 3);
            g.fillRect(x + 3 + dx, y + 17 + i * 5, e.w - 6, 5);
          }
          g.fillStyle = "#2b1b5d"; g.fillRect(x + 4, y + 5, e.w - 8, 13);
          g.fillStyle = "#0b0518";                                       // vacío
          g.fillRect(cx - 3, y + 13, 6, 5);
          g.fillStyle = "rgba(192,139,254," + brillo + ")";
          g.fillRect(x + 5, y + 8, 5, 4); g.fillRect(x + e.w - 10, y + 8, 5, 4);
          g.fillStyle = "#1f0f3f";
          g.fillRect(x + 7, y + 9, 2, 3); g.fillRect(x + e.w - 8, y + 9, 2, 3);
        } },
        { id: "vapor", nombre: "Vapor", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          const brillo = (0.7 + 0.3 * Math.sin(tiempo() / 10 + e.fase)).toFixed(2);
          g.fillStyle = "rgba(150,158,176,.20)"; disc(g, cx, y + 11, 15);
          g.fillStyle = "rgba(95,100,114,.92)"; disc(g, cx, y + 11, 11);
          for (let i = 0; i < 3; i++) {
            const dx = Math.round(Math.sin(tiempo() / 7 + i * 1.4) * 3);
            g.fillRect(x + 3 + dx, y + 17 + i * 5, e.w - 6, 5);
          }
          g.fillStyle = "#3f4452"; g.fillRect(x + 4, y + 5, e.w - 8, 13);
          g.fillStyle = "rgba(210,216,230,.85)";                         // humito
          g.fillRect(x - 4, y + 14, 3, 3); g.fillRect(x - 7, y + 9, 2, 2);
          g.fillStyle = "rgba(255,255,255," + brillo + ")";
          g.fillRect(x + 5, y + 8, 5, 4); g.fillRect(x + e.w - 10, y + 8, 5, 4);
          g.fillStyle = "#6f7686";
          g.fillRect(x + 7, y + 9, 2, 3); g.fillRect(x + e.w - 8, y + 9, 2, 3);
        } },
        { id: "pantano", nombre: "Pantano", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          const brillo = (0.7 + 0.3 * Math.sin(tiempo() / 10 + e.fase)).toFixed(2);
          g.fillStyle = "rgba(40,90,50,.20)"; disc(g, cx, y + 11, 15);
          g.fillStyle = "rgba(15,47,31,.96)"; disc(g, cx, y + 11, 11);
          for (let i = 0; i < 3; i++) {
            const dx = Math.round(Math.sin(tiempo() / 7 + i * 1.4) * 3);
            g.fillRect(x + 3 + dx, y + 17 + i * 5, e.w - 6, 5);
          }
          g.fillStyle = "#123f26"; g.fillRect(x + 4, y + 5, e.w - 8, 13);
          g.fillStyle = "#2f8f5f";                                       // goteo
          g.fillRect(cx - 4, y + 30, 2, 4); g.fillRect(cx + 3, y + 32, 2, 3);
          g.fillStyle = "rgba(125,255,176," + brillo + ")";
          g.fillRect(x + 5, y + 8, 5, 4); g.fillRect(x + e.w - 10, y + 8, 5, 4);
          g.fillStyle = "#0a2418";
          g.fillRect(x + 7, y + 9, 2, 3); g.fillRect(x + e.w - 8, y + 9, 2, 3);
        } },
        { id: "brasa", nombre: "Brasa", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y), cx = x + e.w / 2;
          const brillo = (0.7 + 0.3 * Math.sin(tiempo() / 10 + e.fase)).toFixed(2);
          g.fillStyle = "rgba(255,120,40,.18)"; disc(g, cx, y + 11, 15);
          g.fillStyle = "rgba(47,31,15,.96)"; disc(g, cx, y + 11, 11);
          for (let i = 0; i < 3; i++) {
            const dx = Math.round(Math.sin(tiempo() / 7 + i * 1.4) * 3);
            g.fillRect(x + 3 + dx, y + 17 + i * 5, e.w - 6, 5);
          }
          g.fillStyle = "#4a2f12"; g.fillRect(x + 4, y + 5, e.w - 8, 13);
          g.fillStyle = "rgba(255,160,60,.95)";                          // brasas
          g.fillRect(x + 1, y + 2, 2, 2); g.fillRect(x + e.w - 3, y + 5, 2, 2);
          g.fillStyle = "rgba(255,143,63," + brillo + ")";
          g.fillRect(x + 5, y + 8, 5, 4); g.fillRect(x + e.w - 10, y + 8, 5, 4);
          g.fillStyle = "#3d1f08";
          g.fillRect(x + 7, y + 9, 2, 3); g.fillRect(x + e.w - 8, y + 9, 2, 3);
        } }
      ],

      // ---------- GUARDIÁN (Original: roca musgosa, ojos dorados) ----------
      guardian: [
        { id: "lava", nombre: "Lava", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y);
          const r = Math.round(Math.sin(tiempo() / 16));
          g.fillStyle = "#5a2f26";
          g.fillRect(x, y + 18 + r, 6, 20); g.fillRect(x + e.w - 6, y + 18 - r, 6, 20);
          g.fillStyle = "#7a4a3f"; g.fillRect(x + 4, y + 16, e.w - 8, 30);
          g.fillStyle = "#96604f"; g.fillRect(x + 7, y + 19, e.w - 14, 12);
          g.fillStyle = "#7a4a3f"; g.fillRect(x + 7, y + 2 + r, e.w - 14, 15);
          g.fillStyle = "#5a2f26"; g.fillRect(x + 7, y + 14 + r, e.w - 14, 3);
          g.fillStyle = "#ff7a3f";                                       // lava
          g.fillRect(x + 9, y + 2 + r, 8, 3); g.fillRect(x + 5, y + 21, 6, 4);
          g.fillRect(x + 17, y + 30, 3, 6); g.fillRect(x + 24, y + 37, 2, 5);
          g.fillStyle = "#ffb066";
          g.fillRect(x + 11, y + 7 + r, 4, 4); g.fillRect(x + e.w - 15, y + 7 + r, 4, 4);
          g.fillStyle = "#5a1f0a";
          g.fillRect(x + 13, y + 9 + r, 2, 2); g.fillRect(x + e.w - 13, y + 9 + r, 2, 2);
          g.fillStyle = "#3d1a14";                                       // grietas y boca
          g.fillRect(x + 16, y + 25, 2, 9); g.fillRect(x + 12, y + 32, 6, 2);
          g.fillRect(x + 20, y + 36, 5, 2); g.fillRect(x + 12, y + 41, 10, 2);
        } },
        { id: "hielo", nombre: "Hielo", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y);
          const r = Math.round(Math.sin(tiempo() / 16));
          g.fillStyle = "#5b768c";
          g.fillRect(x, y + 18 + r, 6, 20); g.fillRect(x + e.w - 6, y + 18 - r, 6, 20);
          g.fillStyle = "#6f8fa8"; g.fillRect(x + 4, y + 16, e.w - 8, 30);
          g.fillStyle = "#88a6bd"; g.fillRect(x + 7, y + 19, e.w - 14, 12);
          g.fillStyle = "#6f8fa8"; g.fillRect(x + 7, y + 2 + r, e.w - 14, 15);
          g.fillStyle = "#5b768c"; g.fillRect(x + 7, y + 14 + r, e.w - 14, 3);
          g.fillStyle = "#bfe8ff";                                       // hielo
          g.fillRect(x + 9, y + 2 + r, 8, 3); g.fillRect(x + 5, y + 21, 6, 4);
          g.fillRect(x + 1, y + 11, 4, 7); g.fillRect(x + e.w - 5, y + 11, 4, 7);
          g.fillStyle = "#dff3ff";
          g.fillRect(x + 11, y + 7 + r, 4, 4); g.fillRect(x + e.w - 15, y + 7 + r, 4, 4);
          g.fillStyle = "#2f5f8f";
          g.fillRect(x + 13, y + 9 + r, 2, 2); g.fillRect(x + e.w - 13, y + 9 + r, 2, 2);
          g.fillStyle = "#4f6f8f";                                       // grietas y boca
          g.fillRect(x + 16, y + 25, 2, 9); g.fillRect(x + 12, y + 32, 6, 2);
          g.fillRect(x + 20, y + 36, 5, 2); g.fillRect(x + 12, y + 41, 10, 2);
        } },
        { id: "florido", nombre: "Florido", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y);
          const r = Math.round(Math.sin(tiempo() / 16));
          g.fillStyle = "#4f6f45";
          g.fillRect(x, y + 18 + r, 6, 20); g.fillRect(x + e.w - 6, y + 18 - r, 6, 20);
          g.fillStyle = "#5f7a4f"; g.fillRect(x + 4, y + 16, e.w - 8, 30);
          g.fillStyle = "#7a9a68"; g.fillRect(x + 7, y + 19, e.w - 14, 12);
          g.fillStyle = "#5f7a4f"; g.fillRect(x + 7, y + 2 + r, e.w - 14, 15);
          g.fillStyle = "#4f6f45"; g.fillRect(x + 7, y + 14 + r, e.w - 14, 3);
          g.fillStyle = "#4f9b5f";                                       // musgo
          g.fillRect(x + 9, y + 2 + r, 8, 3); g.fillRect(x + 5, y + 21, 6, 4);
          g.fillStyle = "#ff9fc4";                                       // flores
          g.fillRect(x + 22, y + 3 + r, 4, 4); g.fillRect(x + 4, y + 24, 4, 4);
          g.fillStyle = "#ffe98a";
          g.fillRect(x + 23, y + 4 + r, 2, 2); g.fillRect(x + 5, y + 25, 2, 2);
          g.fillStyle = "#ffd23f";
          g.fillRect(x + 11, y + 7 + r, 4, 4); g.fillRect(x + e.w - 15, y + 7 + r, 4, 4);
          g.fillStyle = "#a86b00";
          g.fillRect(x + 13, y + 9 + r, 2, 2); g.fillRect(x + e.w - 13, y + 9 + r, 2, 2);
          g.fillStyle = "#3f5f3a";                                       // grietas y boca
          g.fillRect(x + 16, y + 25, 2, 9); g.fillRect(x + 12, y + 32, 6, 2);
          g.fillRect(x + 20, y + 36, 5, 2); g.fillRect(x + 12, y + 41, 10, 2);
        } },
        { id: "caliza", nombre: "Caliza", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y);
          const r = Math.round(Math.sin(tiempo() / 16));
          g.fillStyle = "#8f887a";
          g.fillRect(x, y + 18 + r, 6, 20); g.fillRect(x + e.w - 6, y + 18 - r, 6, 20);
          g.fillStyle = "#b8b09a"; g.fillRect(x + 4, y + 16, e.w - 8, 30);
          g.fillStyle = "#cfc7b2"; g.fillRect(x + 7, y + 19, e.w - 14, 12);
          g.fillStyle = "#b8b09a"; g.fillRect(x + 7, y + 2 + r, e.w - 14, 15);
          g.fillStyle = "#8f887a"; g.fillRect(x + 7, y + 14 + r, e.w - 14, 3);
          g.fillStyle = "#6f6a58";                                       // líquen seco
          g.fillRect(x + 9, y + 2 + r, 8, 3); g.fillRect(x + 5, y + 21, 6, 4);
          g.fillStyle = "#2b2b2b";                                       // ojos
          g.fillRect(x + 11, y + 7 + r, 4, 4); g.fillRect(x + e.w - 15, y + 7 + r, 4, 4);
          g.fillStyle = "#8f887a";
          g.fillRect(x + 13, y + 9 + r, 2, 2); g.fillRect(x + e.w - 13, y + 9 + r, 2, 2);
          g.fillStyle = "#6f6a58";                                       // grietas y boca
          g.fillRect(x + 16, y + 25, 2, 9); g.fillRect(x + 12, y + 32, 6, 2);
          g.fillRect(x + 20, y + 36, 5, 2); g.fillRect(x + 12, y + 41, 10, 2);
        } },
        { id: "ancestral", nombre: "Ancestral", dib(g, e) {
          const x = Math.round(e.x), y = Math.round(e.y);
          const r = Math.round(Math.sin(tiempo() / 16));
          g.fillStyle = "#4a3a2c";
          g.fillRect(x, y + 18 + r, 6, 20); g.fillRect(x + e.w - 6, y + 18 - r, 6, 20);
          g.fillStyle = "#5b4a3f"; g.fillRect(x + 4, y + 16, e.w - 8, 30);
          g.fillStyle = "#6d5a4a"; g.fillRect(x + 7, y + 19, e.w - 14, 12);
          g.fillStyle = "#5b4a3f"; g.fillRect(x + 7, y + 2 + r, e.w - 14, 15);
          g.fillStyle = "#4a3a2c"; g.fillRect(x + 7, y + 14 + r, e.w - 14, 3);
          g.fillStyle = "#2f5d33";                                       // corteza
          g.fillRect(x + 9, y + 2 + r, 8, 3); g.fillRect(x + 5, y + 21, 6, 4);
          g.fillStyle = "#4f9b5f";                                       // enredaderas
          g.fillRect(x + 1, y + 30, 4, 12); g.fillRect(x + e.w - 5, y + 28, 4, 14);
          g.fillRect(x + 3, y + 40, 6, 3);
          g.fillStyle = "#ffd23f";
          g.fillRect(x + 11, y + 7 + r, 4, 4); g.fillRect(x + e.w - 15, y + 7 + r, 4, 4);
          g.fillStyle = "#a86b00";
          g.fillRect(x + 13, y + 9 + r, 2, 2); g.fillRect(x + e.w - 13, y + 9 + r, 2, 2);
          g.fillStyle = "#3d3128";                                       // grietas y boca
          g.fillRect(x + 16, y + 25, 2, 9); g.fillRect(x + 12, y + 32, 6, 2);
          g.fillRect(x + 20, y + 36, 5, 2); g.fillRect(x + 12, y + 41, 10, 2);
        } }
      ]
    }
  };

  // ============================================================
  // Voltea el sprite cuando el enemigo mira a la izquierda
  function girar(g, e) {
    if (e.dir >= 0) return;
    const cx = Math.round(e.x + e.w / 2);
    g.translate(cx, 0); g.scale(-1, 1); g.translate(-cx, 0);
  }

  // Pinta un enemigo: muerte, volteo, skin elegida y destello.
  // (antes vivía en bosque-juego.js; mismo código, otro archivo)
  function pintarEnemigo(g, en) {
    const cx = Math.round(en.x + en.w / 2), cy = Math.round(en.y + en.h / 2);
    g.save();
    if (!en.vivo) {                                   // muerte: encoge y se desvanece
      const k = Math.max(0, en.muriendo / 26);
      g.globalAlpha = k;
      const esc = 0.45 + 0.55 * k;
      g.translate(cx, cy); g.scale(esc, esc); g.translate(-cx, -cy);
    }
    girar(g, en);
    const pinta = dibujoDe("enemigo", en.tipo, en.skin ||
                 seleccion("enemigo", en.tipo)) || PINTA[en.tipo];
    if (pinta) pinta(g, en);
    g.restore();

    // destello de impacto (parpadea)
    if (en.vivo && en.golpe > 0 && en.golpe % 2 === 1) {
      g.fillStyle = "rgba(255,255,255,.7)";
      g.fillRect(Math.round(en.x) - 1, Math.round(en.y) - 1, en.w + 2, en.h + 2);
    }
  }

  // ============================================================
  //  DIBUJO ORIGINAL DEL JEFE (el Guardián del Corazón)
  //  Cuerpo de dibujarJefe() sin el recorte de cámara (ese se
  //  queda en bosque-juego.js). Copiado sin cambios.
  // ============================================================
  function cuerpoJefe(g, b) {
    const x = Math.round(b.x), y = Math.round(b.y);
    const late = Math.round(Math.sin(tiempo() / 10) * 2);   // el corazón late
    const rojo = b.fase >= 3;
    const flash = b.vivo && b.golpe > 0 && b.golpe % 4 < 2; // destello de impacto
    const pinta = (c) => (flash ? "#ffffff" : c);

    g.save();
    // aura roja desde la fase 3 (§17: "se vuelve más rápido")
    if (b.vivo && rojo) {
      g.globalAlpha = 0.22 + Math.sin(tiempo() / 6) * 0.08;
      g.fillStyle = "#ff4d6d";
      g.fillRect(x - 6, y - 6, b.w + 12, b.h + 12);
      g.globalAlpha = 1;
    }
    // raíces-piernas
    g.fillStyle = pinta("#4a3524");
    g.fillRect(x + 4, y + b.h - 26, 16, 26);
    g.fillRect(x + b.w - 20, y + b.h - 26, 16, 26);
    // tronco y corteza
    g.fillStyle = pinta("#6b4a2f");
    g.fillRect(x + 6, y + 22, b.w - 12, b.h - 30);
    g.fillStyle = pinta("#573b23");
    for (let i = 0; i < 4; i++) g.fillRect(x + 12 + i * 13, y + 30, 4, b.h - 46);
    // brazos de raíz
    g.fillStyle = pinta("#4a3524");
    g.fillRect(x - 8, y + 34, 14, 10);
    g.fillRect(x + b.w - 6, y + 34, 14, 10);
    g.fillRect(x - 12, y + 44, 8, 24);
    g.fillRect(x + b.w + 4, y + 44, 8, 24);
    // copa / cabeza
    g.fillStyle = pinta("#2f5d33");
    g.fillRect(x + 2, y + 6, b.w - 4, 22);
    g.fillStyle = pinta("#3d7a42");
    g.fillRect(x + 8, y, b.w - 16, 12);
    // ojos: dorados al principio, rojos cuando se acelera
    g.fillStyle = flash ? "#ffffff" : (rojo ? "#ff5b6e" : "#ffd23f");
    g.fillRect(x + 16, y + 14, 8, 6);
    g.fillRect(x + b.w - 24, y + 14, 8, 6);
    // EL CORAZÓN del bosque (late en el pecho)
    const cx = Math.round(x + b.w / 2), cy = Math.round(y + 46 + late);
    g.fillStyle = pinta("#ff4d6d");
    g.fillRect(cx - 9, cy - 7, 18, 14);
    g.fillRect(cx - 6, cy - 10, 12, 20);
    g.fillStyle = pinta("#ff9fb2");
    g.fillRect(cx - 3, cy - 4, 6, 6);
    g.restore();

    // al caer: se desvanece en oro
    if (!b.vivo && b.muriendo > 0) {
      g.globalAlpha = Math.max(0, b.muriendo / 90);
      g.fillStyle = "#ffe98a";
      g.fillRect(x, y, b.w, b.h);
      g.globalAlpha = 1;
    }
  }

  function pintarJefe(g, b) {
    if (!b) return;
    // FASE 2.6: cada jefe tiene su clave (el Guardián sigue en "guardian",
    // así las skins de usuario de siempre no se mueven).
    const clave = b.tipo === "jefe" ? (b.jefeId || "guardian") : (b.tipo || "guardian");
    // 1) skin/animación propia del usuario (si la hay): manda siempre
    const dib = dibujoDe("jefe", clave, b.skin || seleccion("jefe", clave));
    if (dib) { dib(g, b); return; }
    // 2) dibujo que registró el jefe en la arquitectura universal
    const JB = root.BOSQUE_JEFE;
    if (b.tipo === "jefe" && JB && typeof JB.dib === "function" && JB.dib(g, b)) return;
    // 3) el cuerpo original (Guardián intacto)
    cuerpoJefe(g, b);
  }

  // ============================================================
  //  CATÁLOGO DE SKINS (persistente, versionado)
  // ============================================================
  const CLAVE_LS = "bosque-skins-v2";
  const CAMPOS_VISUALES = ["paleta", "accesorios", "escala", "brillo",
                           "tono", "marco", "estela"];
  const CATALOGO = {};          // familia -> clave -> { seleccion, skins }
  const DIBUJOS = {};           // "familia/clave/id" -> función (variantes 2.4)
  let contador = 0;

  function nodo(familia, clave, crear) {
    if (!familia || !clave) return null;
    let fam = CATALOGO[familia];
    if (!fam) { if (!crear) return null; fam = CATALOGO[familia] = {}; }
    let n = fam[clave];
    if (!n) { if (!crear) return null; n = fam[clave] = { seleccion: "original", skins: {} }; }
    return n;
  }

  // Lista blanca: de un def de skin SOLO se guardan campos visuales.
  function sanitizar(def) {
    const v = {};
    if (def) for (const k of CAMPOS_VISUALES) if (def[k] !== undefined) v[k] = def[k];
    return v;
  }

  function nuevoId(n) {
    let i = contador;
    do { i++; } while (n.skins["skin-" + i]);
    contador = i;
    return "skin-" + i;
  }

  function guardar() {
    try {
      const datos = { version: 2, familias: {} };
      for (const f in CATALOGO) {
        for (const c in CATALOGO[f]) {
          const n = CATALOGO[f][c];
          // FASE 2.4: las oficiales las aporta el código, no el almacén
          const skins = {};
          for (const id in n.skins) if (!n.skins[id].oficial) skins[id] = n.skins[id];
          if (!Object.keys(skins).length && n.seleccion === "original") continue;
          datos.familias[f] = datos.familias[f] || {};
          datos.familias[f][c] = { seleccion: n.seleccion, skins };
        }
      }
      root.localStorage.setItem(CLAVE_LS, JSON.stringify(datos));
      return true;
    } catch (e) { return false; }
  }

  function cargar() {
    try {
      const t = root.localStorage.getItem(CLAVE_LS);
      if (!t) return false;
      const d = JSON.parse(t);
      if (!d || d.version !== 2 || typeof d.familias !== "object") return false;
      for (const f in d.familias) {
        for (const c in d.familias[f]) {
          const src = d.familias[f][c];
          if (!src || typeof src !== "object") continue;
          const n = nodo(f, c, true);
          if (src.skins && typeof src.skins === "object") {
            for (const id in src.skins) {
              const sk = src.skins[id];
              // una oficial nunca se pisa con lo que haya en el almacén
              if (id !== "original" && sk && typeof sk === "object" &&
                  !(n.skins[id] && n.skins[id].oficial))
                n.skins[id] = { nombre: String(sk.nombre || id).slice(0, 40),
                                base: sk.base ? String(sk.base) : "original",
                                visual: sanitizar(sk.visual) };
            }
          }
          if (typeof src.seleccion === "string" &&
              (src.seleccion === "original" || n.skins[src.seleccion]))
            n.seleccion = src.seleccion;
        }
      }
      return true;
    } catch (e) { return false; }
  }

  function lista(familia, clave) {
    const out = [{ id: "original", nombre: "Original", oficial: true, base: null, visual: {} }];
    const n = nodo(familia, clave, false);
    if (n) for (const id in n.skins) {
      const s = n.skins[id];
      out.push({ id, nombre: s.nombre, oficial: !!s.oficial,
                 base: s.base || "original", visual: Object.assign({}, s.visual) });
    }
    return out;
  }

  function obtener(familia, clave, id) {
    if (!id || id === "original")
      return { id: "original", nombre: "Original", oficial: true, base: null, visual: {} };
    const n = nodo(familia, clave, false);
    const s = n && n.skins[id];
    if (!s) return null;
    return { id, nombre: s.nombre, oficial: !!s.oficial,
             base: s.base || "original", visual: Object.assign({}, s.visual) };
  }

  function crear(familia, clave, def) {
    if (!familia || !clave || !def || typeof def !== "object") return null;
    const n = nodo(familia, clave, true);
    const id = (typeof def.id === "string" && def.id && def.id !== "original" &&
                !n.skins[def.id]) ? def.id : nuevoId(n);
    n.skins[id] = {
      nombre: String(def.nombre || ("Skin " + id)).slice(0, 40),
      base: (def.base && (def.base === "original" || n.skins[def.base])) ? def.base : "original",
      visual: sanitizar(def)
    };
    guardar();
    return obtener(familia, clave, id);
  }

  function duplicar(familia, clave, id) {
    const n = nodo(familia, clave, false);
    if (!n) return null;
    const src = (!id || id === "original") ? null : n.skins[id];
    if (id && id !== "original" && !src) return null;
    const nid = nuevoId(n);
    n.skins[nid] = { nombre: src ? ("Copia de " + src.nombre) : "Copia de Original",
                     base: id || "original",
                     visual: src ? Object.assign({}, src.visual) : {} };
    guardar();
    return obtener(familia, clave, nid);
  }

  function editar(familia, clave, id, cambios) {
    if (!id || id === "original") return null;         // la original, nunca
    const n = nodo(familia, clave, false);
    const s = n && n.skins[id];
    if (!s || s.oficial || !cambios || typeof cambios !== "object") return null;
    if (typeof cambios.nombre === "string" && cambios.nombre)
      s.nombre = cambios.nombre.slice(0, 40);
    s.visual = sanitizar(Object.assign({}, s.visual, cambios));
    guardar();
    return obtener(familia, clave, id);
  }

  function eliminar(familia, clave, id) {
    if (!id || id === "original") return false;        // protegida
    const n = nodo(familia, clave, false);
    if (!n || !n.skins[id] || n.skins[id].oficial) return false;
    delete n.skins[id];
    if (n.seleccion === id) n.seleccion = "original";  // nunca sin selección
    guardar();
    return true;
  }

  function esOriginal(id) { return !id || id === "original"; }
  function puedeEliminar(familia, clave, id) {
    if (esOriginal(id)) return false;
    const n = nodo(familia, clave, false);
    return !!(n && n.skins[id] && !n.skins[id].oficial);
  }
  function predeterminada() { return "original"; }

  function seleccionar(familia, clave, id) {
    const n = nodo(familia, clave, true);
    if (esOriginal(id)) { n.seleccion = "original"; guardar(); return true; }
    if (!n.skins[id]) return false;
    n.seleccion = id;
    guardar();
    return true;
  }
  function seleccion(familia, clave) {
    const n = nodo(familia, clave, false);
    return (n && n.seleccion) ? n.seleccion : "original";
  }

  function registrarDibujo(familia, clave, id, fn) {
    if (!familia || !clave || !id || esOriginal(id) || typeof fn !== "function") return false;
    DIBUJOS[familia + "/" + clave + "/" + id] = fn;
    return true;
  }
  function dibujoDe(familia, clave, id) {
    return DIBUJOS[familia + "/" + clave + "/" + id] || null;
  }

  function reiniciar() {
    for (const f in CATALOGO) for (const c in CATALOGO[f]) {
      CATALOGO[f][c].skins = {};
      CATALOGO[f][c].seleccion = "original";
    }
    try { root.localStorage.removeItem(CLAVE_LS); } catch (e) { /* nada */ }
    return true;
  }

  function resumen() {
    let claves = 0, custom = 0, oficiales = 0;
    for (const f in CATALOGO) for (const c in CATALOGO[f]) {
      claves++;
      for (const id in CATALOGO[f][c].skins) {
        if (CATALOGO[f][c].skins[id].oficial) oficiales++; else custom++;
      }
    }
    return { familias: Object.keys(CATALOGO).length, claves, custom, oficiales };
  }

  // ============================================================
  //  FASE 2.4: siembra del catálogo de fábrica (25 skins)
  // ------------------------------------------------------------
  // Se ejecuta ANTES de cargar(): así una selección guardada de
  // una oficial ya se puede validar. Las oficiales se listan, se
  // eligen y se previsualizan como cualquier otra skin, pero son
  // inmutables (no se editan ni se eliminan) y no viajan al
  // almacén: las aporta el código en cada carga.
  // ============================================================
  function sembrar() {
    let n = 0;
    for (const fam in VARIANTES) {
      for (const clave in VARIANTES[fam]) {
        const nd = nodo(fam, clave, true);
        for (const v of VARIANTES[fam][clave]) {
          if (!nd.skins[v.id]) {
            nd.skins[v.id] = { nombre: v.nombre, base: "original",
                               visual: {}, oficial: true };
            n++;
          } else {
            nd.skins[v.id].oficial = true;          // reparar por si acaso
          }
          DIBUJOS[fam + "/" + clave + "/" + v.id] = v.dib;
        }
      }
    }
    return n;
  }

  // Dibuja una skin en un canvas (previsualización del editor).
  function previsualizar(familia, clave, id, lienzo) {
    if (!lienzo || typeof lienzo.getContext !== "function") return false;
    const skin = obtener(familia, clave, id);
    if (!skin) return false;
    const g = lienzo.getContext("2d");
    if (!g) return false;
    g.save();
    g.clearRect(0, 0, lienzo.width, lienzo.height);
    g.imageSmoothingEnabled = false;
    if (familia === "enemigo") {
      const t = (root.BOSQUE_ENEMIGOS && root.BOSQUE_ENEMIGOS.TIPOS) ?
                root.BOSQUE_ENEMIGOS.TIPOS[clave] : null;
      const w = t ? t.w : 32, h = t ? t.h : 32;
      const en = { tipo: clave, x: Math.round((lienzo.width - w) / 2),
                   y: Math.round((lienzo.height - h) / 2), w, h, dir: 1,
                   vivo: true, golpe: 0, muriendo: 0, suelo: true, vx: 0,
                   fase: 0, skin: id || "original" };
      pintarEnemigo(g, en);
    } else if (familia === "jefe") {
      // FASE 2.15: la vista previa DIBUJA AL JEFE ELEGIDO (antes
      // faltaba `jefeId` y salía siempre el Guardián) y con SU
      // tamaño: los 4 nuevos miden lo que dice su ficha `stats`.
      // `obtener(..., "original")` no crea nodos de skin, así que
      // el contrato de 25 skins / familias:1 sigue intacto.
      const JB = root.BOSQUE_JEFE;
      const def = (JB && JB.JEFES && JB.JEFES[clave]) || null;
      const t = (def && (def.stats || def.TIPO)) || (JB && JB.TIPO) || null;
      const w = (t && t.w) || 64, h = (t && t.h) || 80;
      const b = { tipo: "jefe", jefeId: (def && def.id) || "guardian",
                  x: Math.round((lienzo.width - w) / 2),
                  y: Math.round((lienzo.height - h) / 2), w, h, dir: -1,
                  vivo: true, golpe: 0, muriendo: 0, fase: 1,
                  skin: id || "original" };
      pintarJefe(g, b);
    } else { g.restore(); return false; }
    g.restore();
    return true;
  }

  root.BOSQUE_SKINS = {
    VERSION: "2.1", CAMPOS_VISUALES, CLAVE_LS,
    fijarReloj, disc,
    lista, obtener, crear, duplicar, editar, eliminar,
    esOriginal, puedeEliminar, predeterminada,
    seleccionar, seleccion, registrarDibujo, dibujoDe,
    pintarEnemigo, pintarJefe, previsualizar,
    guardar, cargar, reiniciar, sembrar, resumen
  };

  sembrar();                 // FASE 2.4: catálogo de fábrica (25 oficiales)
  cargar();                  // restaura personalizaciones guardadas
})(typeof window !== "undefined" ? window : globalThis);
