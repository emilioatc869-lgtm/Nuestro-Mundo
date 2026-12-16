/* ============================================================
   PIXEL ART HECHO CON CÓDIGO (sin imágenes externas)
   Cada sprite es una cuadrícula de 16x16 "píxeles". Cada letra es un
   color de la paleta y el punto (.) es transparente.
   Todo se dibuja UNA sola vez al cargar la página: nada se redibuja
   en cada fotograma, así el juego y la página van ligeros.
   ============================================================ */
(function (root) {
  "use strict";

  // ---------- utilidades ----------
  function vacio(w, h) {
    return Array.from({ length: h }, () => Array(w).fill(null));
  }
  function texto(filas, pal) {
    return filas.map((f) => Array.from(f).map((ch) => (ch === "." ? null : pal[ch] || "#ff00ff")));
  }
  function aCanvas(grid, escala) {
    const e = escala || 1;
    const c = document.createElement("canvas");
    c.width = grid[0].length * e;
    c.height = grid.length * e;
    const g = c.getContext("2d");
    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < grid[y].length; x++) {
        if (grid[y][x]) { g.fillStyle = grid[y][x]; g.fillRect(x * e, y * e, e, e); }
      }
    }
    return c;
  }
  function lienzo(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return [c, g];
  }

  // ============================================================
  //  TEMAS: colores de cada escenario (la paleta lila va en todos)
  // ============================================================
  const TEMAS = {
    // Nivel 1: día soleado con detalles lilas
    dia: {
      cielo: ["#5fb3ff", "#6fbcff", "#86c6ff", "#a2d0ff", "#c2d6ff", "#dccfff", "#f0cfee"],
      lejos: "#b79be3", lejosLuz: "#cdb6f0", cerca: "#6ccf9a", cercaLuz: "#8fe0b4",
      nube: "#ffffff", nubeSombra: "#dccdf5",
      estrellas: false, luna: false,
      suelo: { G: "#58d05a", g: "#2f9e44", D: "#b9722f", d: "#8c4f1c", L: "#d9904a" },
      ladrillo: { junta: "#7d3416", luz: "#e98a4d", base: "#d2622b", sombra: "#b24d20" },
      piedra: { junta: "#6f6a94", luz: "#c8c3e6", base: "#a8a2c8", sombra: "#8e88b0" },
      castillo: { piedra: "#b3add4", sombra: "#8f88b5", luz: "#d2cdeb", puerta: "#4a2c5e", techo: "#6a3d91", bandera: "#f4b6d2" },
      color: "#C8A2E8"
    },
    // Nivel 2: atardecer rosado y violeta
    tarde: {
      cielo: ["#3f2a78", "#5a3589", "#7b3f95", "#a14b9a", "#cc5f93", "#ee8a85", "#fbb98a"],
      lejos: "#7a4aa6", lejosLuz: "#9361bd", cerca: "#53408f", cercaLuz: "#6c58ad",
      nube: "#ffb6d0", nubeSombra: "#d889b4",
      estrellas: "pocas", luna: false,
      suelo: { G: "#8fd36d", g: "#4f9c58", D: "#a1553c", d: "#783b2e", L: "#cf7e60" },
      ladrillo: { junta: "#6e2a3a", luz: "#f0a0a8", base: "#c8586a", sombra: "#a04458" },
      piedra: { junta: "#5f4a86", luz: "#bba6e0", base: "#9884c4", sombra: "#7c68ab" },
      castillo: { piedra: "#a595cf", sombra: "#7f6eab", luz: "#c9bce8", puerta: "#3b2352", techo: "#6a3d91", bandera: "#f4b6d2" },
      color: "#F4B6D2"
    },
    // Nivel 3: noche con luna y castillo
    noche: {
      cielo: ["#120a22", "#1a1030", "#241640", "#2d1b52", "#3a2266", "#4b2a7c", "#633a96"],
      lejos: "#3d2a63", lejosLuz: "#523a80", cerca: "#2a1c47", cercaLuz: "#3a2860",
      nube: "#6a4a9c", nubeSombra: "#4b3375",
      estrellas: true, luna: true,
      suelo: { G: "#b58ae0", g: "#7d54b3", D: "#4b3566", d: "#35224d", L: "#6a4b8c" },
      ladrillo: { junta: "#2a1840", luz: "#9a76cc", base: "#62428f", sombra: "#4a3070" },
      piedra: { junta: "#3a2a5a", luz: "#8f7bbd", base: "#6d5a9c", sombra: "#554485" },
      castillo: { piedra: "#8d7bc0", sombra: "#6a5a9c", luz: "#b2a2dc", puerta: "#241238", techo: "#4b2a7c", bandera: "#f4b6d2" },
      color: "#6A3D91"
    }
  };

  // ============================================================
  //  Sprites que dependen del tema (suelo, ladrillo, piedra)
  // ============================================================
  const FILAS_PASTO = [
    "GGGGGGGGGGGGGGGG", "GGgGGGGGgGGGGgGG", "gggGggggggGgggGg", "DgDDDgDDDDgDDDgD",
    "DDDDLDDDDDDDLDDD", "DdDDDDDdDDDDDDdD", "DDDDDDDDDDLDDDDD", "DDLDDDDDDDDDDDDD",
    "DDDDDDdDDDDDdDDD", "DDDDDDDDDLDDDDDD", "DdDDLDDDDDDDDDDd", "DDDDDDDDDdDDDLDD",
    "DDDdDDDDDDDDDDDD", "DDDDDDDLDDDdDDDD", "dDDDDDDDDDDDDDdD", "DDDDdDDDDDDDDDDD"
  ];
  const FILAS_TIERRA = [
    "DDDDDDDDDDDDDDDD", "DdDDDDDdDDDDDDdD", "DDDDLDDDDDDDLDDD", "DDDDDDDDDDLDDDDD",
    "DDLDDDDDDDDDDDDD", "DDDDDDdDDDDDdDDD", "DDDDDDDDDLDDDDDD", "DdDDLDDDDDDDDDDd",
    "DDDDDDDDDdDDDLDD", "DDDdDDDDDDDDDDDD", "DDDDDDDLDDDdDDDD", "dDDDDDDDDDDDDDdD",
    "DDDDdDDDDDDDDDDD", "DDLDDDDDDDDDDDDD", "DDDDDDDDLDDDDdDD", "DDdDDDDDDDDDDDDD"
  ];

  function ladrillo(p) {
    const g = vacio(16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const curso = Math.floor(y / 4);
        const juntaV = curso % 2 === 0 ? x % 8 === 7 : x % 8 === 3;
        let c = p.base;
        if (y % 4 === 0 || juntaV) c = p.junta;
        else if (y % 4 === 1) c = p.luz;
        else if (y % 4 === 3) c = p.sombra;
        g[y][x] = c;
      }
    }
    return g;
  }

  function piedra(p) {
    const g = vacio(16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const curso = Math.floor(y / 8);
        const juntaV = curso === 0 ? x % 8 === 7 : x % 8 === 3;
        let c = p.base;
        if (y % 8 === 0 || juntaV) c = p.junta;
        else if (y % 8 === 1) c = p.luz;
        else if (y % 8 === 7) c = p.sombra;
        g[y][x] = c;
      }
    }
    return g;
  }

  // Caja de regalo (rosa con cinta dorada y moño lila): igual en todos los temas
  function regalo() {
    const g = vacio(16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const borde = x === 0 || x === 15 || y === 0 || y === 15;
        const borde2 = x === 1 || x === 14 || y === 1 || y === 14;
        const cintaV = x === 7 || x === 8;
        const cintaH = y === 7 || y === 8;
        let c = "#f4b6d2";
        if (borde) c = "#5b2d7d";
        else if (borde2) c = "#c98ad8";
        else if (cintaV || cintaH) c = x === 8 || y === 8 ? "#e0a800" : "#ffd23f";
        else if ((x >= 2 && x <= 3 && y >= 2 && y <= 5) || (y >= 2 && y <= 3 && x >= 2 && x <= 5)) c = "#fff0f7";
        g[y][x] = c;
      }
    }
    g[7][7] = g[7][8] = g[8][7] = g[8][8] = "#8b4fc0";
    return g;
  }

  // Hoja del bosque (verde con nervadura y tallo): icono del apartado "Nuestro Bosque"
  function hoja() {
    const g = vacio(16, 16);
    for (let y = 1; y <= 12; y++) {
      const t = (y - 1) / 11;                       // 0 arriba … 1 abajo
      const w = Math.round(6 * Math.sin(Math.PI * t)); // perfil: puntiaguda, ancha al centro
      for (let x = 8 - w; x <= 8 + w; x++) {
        const borde = x === 8 - w || x === 8 + w || y === 1 || y === 12;
        let c = borde ? "#1b5e33" : "#57c26a";
        if (!borde && x < 8 - Math.round(w / 2)) c = "#8fe0a0";  // brillo por la izquierda
        if (!borde && x === 8) c = "#2f8a4a";                     // nervadura central
        g[y][x] = c;
      }
    }
    g[13][8] = g[14][8] = g[15][8] = "#7a5230";     // tallo
    g[13][7] = g[14][7] = "#8a6b3f";
    return g;
  }

  function regaloUsado() {
    const g = vacio(16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const borde = x === 0 || x === 15 || y === 0 || y === 15;
        const borde2 = x === 1 || x === 14 || y === 1 || y === 14;
        let c = "#8c89a3";
        if (borde) c = "#4b4863";
        else if (borde2) c = "#a9a6bd";
        else if ((x === 4 || x === 11) && (y === 4 || y === 11)) c = "#6f6c88";
        g[y][x] = c;
      }
    }
    return g;
  }

  // Pinchos: dos puntas plateadas con sombra lila
  function pincho() {
    const pal = { K: "#3a1c5c", W: "#f3eaff", S: "#b9a3d6" };
    const punta = [
      "...KK...", "...KK...", "..KWSK..", "..KWSK..", ".KWWSSK.",
      ".KWWSSK.", "KWWWSSSK", "KWWWSSSK", "KWWWSSSK", "KKKKKKKK"
    ];
    const filas = Array(6).fill("................").concat(punta.map((f) => f + f));
    return texto(filas, pal);
  }

  // ---------- objetos y enemigos (iguales en todos los temas) ----------
  const FIJOS = {};

  FIJOS.moneda = (function () {
    const g = vacio(16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const dx = x - 7.5, dy = y - 7.5;
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r > 7.2) continue;
        let c = "#ffd23f";
        if (r > 6) c = "#a85f00";
        else if (r > 4.8) c = "#f0a800";
        else if (dx < -0.5 && dy < -0.5 && r < 4) c = "#fff2a0";
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 3.5) c = "#e69500";
        g[y][x] = c;
      }
    }
    return g;
  })();

  FIJOS.corazon = texto([
    "................", "..KKKK....KKKK..", ".KRRRRK..KRRRRK.", "KRRWWRRKKRRRRRRK",
    "KRWWRRRRRRRRRRRK", "KRWRRRRRRRRRRRRK", "KRRRRRRRRRRRRRRK", ".KRRRRRRRRRRRRK.",
    "..KRRRRRRRRRRK..", "...KRRRRRRRRK...", "....KRDRRRRK....", ".....KRDDRK.....",
    "......KRRK......", ".......KK.......", "................", "................"
  ], { K: "#7a1230", R: "#ff3d6e", W: "#ffc2d4", D: "#d92456" });

  // Corazón rosa pastel (decoración de la página)
  FIJOS.corazonRosa = texto([
    "................", "..KKKK....KKKK..", ".KRRRRK..KRRRRK.", "KRWWRRRKKRRRRRRK",
    "KRWRRRRRRRRRRRRK", "KRRRRRRRRRRRRRRK", ".KRRRRRRRRRRRRK.", "..KRRRRRRRRRRK..",
    "...KRRRRRRRRK...", "....KRRRRRRK....", ".....KRRRRK.....", "......KRRK......",
    ".......KK.......", "................", "................", "................"
  ], { K: "#6a3d91", R: "#f4b6d2", W: "#fff9fd" });

  // Corazón negro (hace daño en «Atrapar corazones»)
  FIJOS.corazonNegro = texto([
    "................", "..KKKK....KKKK..", ".KNNNNK..KNNNNK.", "KNNBBNNKKNNNNNNK",
    "KNBBNNNNNNNNNNNK", "KNBNNNNNNNNNNNNK", "KNNNNNNNNNNNNNNK", ".KNNNNNNNNNNNNK.",
    "..KNNNNNNNNNNK..", "...KNNNNNNNNK...", "....KNDNNNNK....", ".....KNDDNK.....",
    "......KNNK......", ".......KK.......", "................", "................"
  ], { K: "#000000", N: "#2a2634", B: "#6e6782", D: "#171420" });

  // Corazón lila (el bueno de «Atrapar corazones»)
  FIJOS.corazonLila = texto([
    "................", "..KKKK....KKKK..", ".KLLLLK..KLLLLK.", "KLWWLLLKKLLLLLLK",
    "KLWWLLLLLLLLLLLK", "KLWLLLLLLLLLLLLK", "KLLLLLLLLLLLLLLK", ".KLLLLLLLLLLLLK.",
    "..KLLLLLLLLLLK..", "...KLLLLLLLLK...", "....KLDLLLLK....", ".....KLDDLK.....",
    "......KLLK......", ".......KK.......", "................", "................"
  ], { K: "#4a2468", L: "#c8a2e8", W: "#fff9fd", D: "#a67bd6" });

  FIJOS.estrella = texto([
    "................", ".......KK.......", "......KYYK......", "......KYYK......",
    ".KKKKKKYYKKKKKK.", "KYYYYYYYYYYYYYYK", ".KYYYYYWYYYYYYK.", "..KYYYYYYYYYYK..",
    "...KYYYYYYYYK...", "...KYYYYYYYYK...", "..KYYYYKKYYYYK..", "..KYYYK..KYYYK..",
    ".KYYYK....KYYYK.", ".KYYK......KYYK.", ".KKK........KKK.", "................"
  ], { K: "#c26a00", Y: "#ffd93b", W: "#fff8c4" });

  // Estrella lila (decoración de la página)
  FIJOS.estrellaLila = texto([
    "................", ".......KK.......", "......KLLK......", "......KLLK......",
    ".KKKKKKLLKKKKKK.", "KLLLLLLLLLLLLLLK", ".KLLLLLWLLLLLLK.", "..KLLLLLLLLLLK..",
    "...KLLLLLLLLK...", "...KLLLLLLLLK...", "..KLLLLKKLLLLK..", "..KLLLK..KLLLK..",
    ".KLLLK....KLLLK.", ".KLLK......KLLK.", ".KKK........KKK.", "................"
  ], { K: "#6a3d91", L: "#c8a2e8", W: "#fff9fd" });

  // Rosa lila (coleccionable: como las rosas del ramo de graduación)
  FIJOS.rosa = texto([
    "................", "......KKKK......", ".....KLLWMK.....", "....KLWLMMMK....",
    "...KLLMMMMMMK...", "...KLMMKKMMMK...", "...KMMKLLKMMK...", "....KMMMMMMK....",
    ".....KKMMKK.....", ".......TT.......", "....GG..TT.GG...", "...GGGG.TTGGGG..",
    "....GGGGTGGGG...", ".....GGGTGGG....", ".......TT.......", ".......TT......."
  ], { K: "#4a2468", L: "#d8b9f0", W: "#ffffff", M: "#a67bd6", T: "#2d8f40", G: "#3fb454" });

  // Sobre (cartas) y otros iconos de la página
  FIJOS.sobre = texto([
    "................", "................", ".KKKKKKKKKKKKKK.", ".KLWWWWWWWWWWLK.",
    ".KLLWWWWWWWWLLK.", ".KLLLWWKKWWLLLK.", ".KLLLLKWWKLLLLK.", ".KLLLKLLLLKLLLK.",
    ".KLLKLLLLLLKLLK.", ".KLKLLLLLLLLKLK.", ".KKLLLLLLLLLLKK.", ".KLLLLLLLLLLLLK.",
    ".KKKKKKKKKKKKKK.", "................", "................", "................"
  ], { K: "#6a3d91", L: "#c8a2e8", W: "#fff9fd" });

  FIJOS.reloj = texto([
    "................", "....KKKKKKKK....", "..KKLLLLLLLLKK..", ".KLLLLLWWLLLLLK.",
    ".KLLLLLWWLLLLLK.", "KLLLLLLWWLLLLLLK", "KLLLLLLWWLLLLLLK", "KLLLLLLWWWWWLLLK",
    "KLLLLLLLLLLLLLLK", "KLLLLLLLLLLLLLLK", ".KLLLLLLLLLLLLK.", ".KLLLLLLLLLLLLK.",
    "..KKLLLLLLLLKK..", "....KKKKKKKK....", "................", "................"
  ], { K: "#6a3d91", L: "#e6d7f2", W: "#6a3d91" });

  FIJOS.camara = texto([
    "................", "................", "......KKKK......", "..KKKKKLLKKKKK..",
    ".KLLLLLLLLLLLLK.", ".KLLLKKKKKKLLLK.", ".KLLKWWWWWWKLLK.", ".KLLKWKKKKWKLLK.",
    ".KLLKWKWWKWKLLK.", ".KLLKWKKKKWKLLK.", ".KLLKWWWWWWKLLK.", ".KLLLKKKKKKLLLK.",
    ".KLLLLLLLLLLLLK.", "..KKKKKKKKKKKK..", "................", "................"
  ], { K: "#6a3d91", L: "#c8a2e8", W: "#e6d7f2" });

  FIJOS.libro = texto([
    "................", "..KKKKKKKKKKKK..", ".KLLLLKKLLLLLLK.", ".KLWWLKKLWWWWLK.",
    ".KLLLLKKLLLLLLK.", ".KLWWLKKLWWWWLK.", ".KLLLLKKLLLLLLK.", ".KLWWLKKLWWWWLK.",
    ".KLLLLKKLLLLLLK.", ".KLWWLKKLWWLLLK.", ".KLLLLKKLLLLLLK.", "..KKKKKKKKKKKK..",
    "................", "................", "................", "................"
  ], { K: "#6a3d91", L: "#c8a2e8", W: "#fff9fd" });

  // Libro ABIERTO (para la sección «Nuestro libro»): dos hojas con líneas
  // de texto, lomo en el centro y la portada por debajo.
  FIJOS.libroAbierto = texto([
    "................", "..KKKKKKKKKKKK..", ".KWWWWKKKKWWWWK.", ".KWWWWKKKKWWWWK.",
    ".KLLLLKKKKLLLLK.", ".KWWWWKKKKWWWWK.", ".KLLLLKKKKLLLLK.", ".KWWWWKKKKWWWWK.",
    ".KLLLLKKKKLLLLK.", ".KWWWWKKKKWWWWK.", ".KLLLLKKKKLLLLK.", ".KKKKKKKKKKKKKK.",
    ".KLLLLLLLLLLLLK.", "..KKKKKKKKKKKK..", "................", "................"
  ], { K: "#6a3d91", L: "#c8a2e8", W: "#fff9fd" });

  FIJOS.mando = texto([
    "................", "................", "................", "...KKKKKKKKKKKK.",
    "..KLLLLLLLLLLLLK", ".KLLKLLLLLLLRLLK", ".KLKKKLLLLLLLRLK", ".KLLKLLLLLLRLLLK",
    ".KLLLLLLLLLLLLLK", "..KLLLLLLLLLLLK.", "...KKLLLLLLKKK..", "......KKKKKK....",
    "................", "................", "................", "................"
  ], { K: "#6a3d91", L: "#c8a2e8", R: "#f4b6d2" });

  FIJOS.candado = texto([
    "................", "......KKKK......", ".....KLLLLK.....", ".....KL..LK.....",
    ".....KL..LK.....", "...KKKKKKKKKK...", "..KMMMMMMMMMMK..", "..KMMMMKKMMMMK..",
    "..KMMMMKKMMMMK..", "..KMMMMMKMMMMK..", "..KMMMMMMMMMMK..", "...KKKKKKKKKK...",
    "................", "................", "................", "................"
  ], { K: "#291a35", L: "#c8a2e8", M: "#8b5fb8" });

  // Signo de interrogación en una burbuja (para el quiz)
  FIJOS.pregunta = texto([
    "................", "..KKKKKKKKKKKK..", ".KWWWWWWWWWWWWK.", "KWWWKKKKKKKKWWWK",
    "KWWKKKKWWKKKKWWK", "KWWKKKKWWKKKKWWK", "KWWWKKKKWWKKWWWK", "KWWWWWKKWWWWWWWK",
    "KWWWWWWKKWWWWWWK", "KWWWWWWKKWWWWWWK", "KWWWWWWWKWWWWWWK", "KWWWWWWWWWWWWWWK",
    "KWWWWWWKKWWWWWWK", ".KWWWWWWWWWWWWK.", "..KKKKKKKKKKKK..", "................"
  ], { K: "#6a3d91", W: "#fff9fd" });

  // Cofre del tesoro (madera, banda lila y cerradura dorada)
  FIJOS.cofre = texto([
    "................", "................", "...KKKKKKKKKK...", "..KBBBBBBBBBBK..",
    "..KBBBBBBBBBBK..", "..KLLLLLLLLLLK..", "..KKKKKKKKKKKK..", "..KBBBBBBBBBBK..",
    "..KBBYYYYYYBBK..", "..KBBYYYYYYBBK..", "..KBBBBBBBBBBK..", "..KDDDDDDDDDDK..",
    "..KKKKKKKKKKKK..", "................", "................", "................"
  ], { K: "#291a35", B: "#b9722f", D: "#8c4f1c", L: "#c8a2e8", Y: "#ffd23f" });

  // Luna creciente con destellos (para las citas de noche)
  FIJOS.luna = texto([
    "................", "....KKKK........", "..KKLLLLKK......", ".KLLLLLLLKK.....",
    ".KLLLLLLLLK.....", "KLLLLLLLLLK.....", "KLLLLLLLLK......", "KLLLLLLLLK......",
    "KLLLLLLLLK......", "KLLLLLLLLLK.....", ".KLLLLLLLLK.....", ".KLLLLLLLKK.....",
    "..KKLLLLKK......", "....KKKK........", "..S........S....", "................"
  ], { K: "#6a3d91", L: "#e6d7f2", S: "#f4b6d2" });

  // ---------- Enemigos ----------
  const palSlime = { K: "#14506a", T: "#46d6c9", D: "#2a9d9a", L: "#b8fff5", W: "#ffffff" };
  FIJOS.gelatinaA = texto([
    "................", "................", "................", "................", "................",
    ".....KKKKKK.....", "...KKTTTTTTKK...", "..KTTLLTTTTTTK..", ".KTTLLTTTTTTTTK.",
    ".KTTTTTTTTTTTTK.", "KTTTWWTTTTWWTTTK", "KTTTWKTTTTWKTTTK", "KTTTTTTTTTTTTTTK",
    "KTTTTTTTTTTTTTTK", ".KDDDDDDDDDDDDK.", "..KKKKKKKKKKKK.."
  ], palSlime);
  FIJOS.gelatinaB = texto([
    "................", "................", "................", "................", "................",
    "................", "................", "....KKKKKKKK....", "..KKTTTTTTTTKK..",
    ".KTTLLTTTTTTTTK.", "KTTLLTTTTTTTTTTK", "KTTTWWTTTTWWTTTK", "KTTTWKTTTTWKTTTK",
    "KTTTTTTTTTTTTTTK", "KDDDDDDDDDDDDDDK", ".KKKKKKKKKKKKKK."
  ], palSlime);
  FIJOS.gelatinaPlana = texto([
    "................", "................", "................", "................", "................",
    "................", "................", "................", "................", "................",
    "................", "................", "....KKKKKKKK....", ".KKTTWKTTWKTTKK.",
    "KTTTTTTTTTTTTTTK", ".KKKKKKKKKKKKKK."
  ], palSlime);

  const palBat = { K: "#1b0f33", P: "#b794f4", E: "#ff4d6d" };
  FIJOS.murcielagoA = texto([
    "................", "................", "KK............KK", "KPK....KK....KPK",
    "KPPK..KPPK..KPPK", "KPPPKKKPPKKKPPPK", ".KPPPPPPPPPPPPK.", "..KKPPPPPPPPKK..",
    "....KPEPPEPK....", "....KPPPPPPK....", ".....KPPPPK.....", "......KKKK......",
    "................", "................", "................", "................"
  ], palBat);
  FIJOS.murcielagoB = texto([
    "................", "................", "................", "................", "................",
    "....KKKKKKKK....", "..KKPPPPPPPPKK..", ".KPPPPPPPPPPPPK.", "KPPPKPEPPEPKPPPK",
    "KPPK.KPPPPK.KPPK", "KPK...KPPK...KPK", "KK.....KK.....KK", "................",
    "................", "................", "................"
  ], palBat);

  const palErizo = { K: "#4a1f12", S: "#d9503a", B: "#a0653a", F: "#f2c6a0", E: "#222222" };
  FIJOS.erizoA = texto([
    "................", "................", "..K...K...K.....", ".KSK.KSK.KSK....",
    "KSSSKSSSKSSSK...", "KSSSSSSSSSSSSK..", "KSSSSSSSSSSSSKK.", ".KSSSSSSSSSSKFFK",
    ".KSSSSSSSSSSKFEK", ".KBBBBBBBBBBKFFK", "..KBBBBBBBBBBFK.", "...KBBBBBBBBBK..",
    "....KFFK.KFFK...", "....KKKK.KKKK...", "................", "................"
  ], palErizo);
  FIJOS.erizoB = texto([
    "................", "................", "..K...K...K.....", ".KSK.KSK.KSK....",
    "KSSSKSSSKSSSK...", "KSSSSSSSSSSSSK..", "KSSSSSSSSSSSSKK.", ".KSSSSSSSSSSKFFK",
    ".KSSSSSSSSSSKFEK", ".KBBBBBBBBBBKFFK", "..KBBBBBBBBBBFK.", "...KBBBBBBBBBK..",
    "...KFFK...KFFK..", "...KKKK...KKKK..", "................", "................"
  ], palErizo);

  // ---------- Decoración del escenario ----------
  const DECOR = {};
  DECOR.arbusto = texto([
    "................", "................", "................", "................",
    "......KKKK......", "....KKGGGGKK....", "..KKGGGLGGGGKK..", ".KGGGGGGGGGGGGK.",
    ".KGGLGGGGGGLGGK.", "KGGGGGGGGGGGGGGK", "KGGGGLGGGGGGGGGK", ".KKKKKKKKKKKKKK.",
    "................", "................", "................", "................"
  ], { K: "#1f6b34", G: "#3fb454", L: "#7de08a" });
  DECOR.flores = texto([
    "................", "................", "................", "................",
    "....L.....P.....", "...LWL...PWP....", "....L.....P.....", ".....T....T.....",
    ".....T..M.T.....", "..G..T.MWM.G....", "..GG.T..M.GG....", "...GGTT.TTGG....",
    "....GGTTTGG.....", "................", "................", "................"
  ], { L: "#c8a2e8", P: "#f4b6d2", W: "#fff9fd", M: "#a67bd6", T: "#2d8f40", G: "#3fb454" });
  DECOR.arbol = texto([
    "......KKKK......", "....KKGGGGKK....", "...KGGGLGGGGK...", "..KGGGGGGGGGGK..",
    "..KGLGGGGGLGGK..", "..KGGGGGGGGGGK..", "...KGGGGGGGGK...", "....KKGGGGKK....",
    "......KTTK......", "......KTDK......", "......KTDK......", "......KTDK......",
    "......KTDK......", ".....KKTDKK.....", "................", "................"
  ], { K: "#1f6b34", G: "#3fb454", L: "#7de08a", T: "#9a6232", D: "#6f4222" });

  // Follaje de tarde y noche. Antes se recoloreaba a VIOLETAS y en el suelo
  // parecía una bolsa azul (error marcado por el usuario): ahora van en VERDES
  // de hoja, más oscuros que el pasto, para que se lean como arbusto/árbol.
  function recolorar(grid, mapa) {
    return grid.map((f) => f.map((c) => (c && mapa[c]) || c));
  }
  // Deja solo las filas con dibujo: el pie de cada decoración toca así el suelo
  // al colocarla (antes flotaba unos píxeles por las filas vacías del lienzo).
  function recortarFilas(grid) {
    let f0 = 0, f1 = grid.length - 1;
    while (f0 < f1 && !grid[f0].some((c) => !!c)) f0++;
    while (f1 > f0 && !grid[f1].some((c) => !!c)) f1--;
    return grid.slice(f0, f1 + 1);
  }
  const FOLIAJE_TARDE = { "#1f6b34": "#1f3d2b", "#3fb454": "#3d7a55", "#7de08a": "#7cc08a" };
  const FOLIAJE_NOCHE = { "#1f6b34": "#14281c", "#3fb454": "#2b5540", "#7de08a": "#4f8f66" };
  const DECOR_NOCHE = {
    arbusto: recolorar(DECOR.arbusto, FOLIAJE_NOCHE),
    flores: DECOR.flores,
    arbol: recolorar(DECOR.arbol, Object.assign({}, FOLIAJE_NOCHE, { "#9a6232": "#42352a", "#6f4222": "#2e231b" }))
  };
  const DECOR_TARDE = {
    arbusto: recolorar(DECOR.arbusto, FOLIAJE_TARDE),
    flores: DECOR.flores,
    arbol: recolorar(DECOR.arbol, Object.assign({}, FOLIAJE_TARDE, { "#9a6232": "#7a5238", "#6f4222": "#5a3a26" }))
  };

  // ============================================================
  //  Constructores que usa el juego
  // ============================================================
  function tilesDeTema(tema) {
    const t = TEMAS[tema];
    const S = {
      pasto: aCanvas(texto(FILAS_PASTO, t.suelo)),
      tierra: aCanvas(texto(FILAS_TIERRA, t.suelo)),
      ladrillo: aCanvas(ladrillo(t.ladrillo)),
      piedra: aCanvas(piedra(t.piedra)),
      regalo: aCanvas(regalo()),
      regaloUsado: aCanvas(regaloUsado()),
      pincho: aCanvas(pincho())
    };
    const dec = tema === "noche" ? DECOR_NOCHE : tema === "tarde" ? DECOR_TARDE : DECOR;
    // Filas recortadas: el pie de la decoración queda al ras del suelo.
    S.decor = [aCanvas(recortarFilas(dec.arbusto)), aCanvas(recortarFilas(dec.flores)), aCanvas(recortarFilas(dec.arbol))];
    return S;
  }

  function fijos() {
    const S = {};
    for (const k in FIJOS) S[k] = aCanvas(FIJOS[k]);
    return S;
  }

  // Plataforma móvil: tapa lila, cuerpo violeta, remaches claros
  function plataforma(ancho) {
    const [c, g] = lienzo(ancho, 14);
    g.fillStyle = "#3b2352"; g.fillRect(0, 0, ancho, 14);
    g.fillStyle = "#6a3d91"; g.fillRect(0, 4, ancho, 8);
    g.fillStyle = "#c8a2e8"; g.fillRect(0, 0, ancho, 4);
    g.fillStyle = "#e6d7f2"; g.fillRect(0, 0, ancho, 2);
    g.fillStyle = "#291a35"; g.fillRect(0, 12, ancho, 2);
    g.fillStyle = "#e6d7f2";
    for (let x = 8; x < ancho - 4; x += 16) g.fillRect(x, 7, 3, 3);
    g.fillStyle = "#291a35"; g.fillRect(0, 0, 1, 14); g.fillRect(ancho - 1, 0, 1, 14);
    return c;
  }

  // Castillo en pixel art (160 x 192)
  function castillo(tema) {
    const p = TEMAS[tema].castillo;
    const w = 160, h = 192;
    const [c, g] = lienzo(w, h);
    const base = h;
    const top = 0;
    g.fillStyle = p.piedra;
    g.fillRect(0, base - 128, w, 128);                    // cuerpo
    g.fillRect(0, top + 16, 48, h - 16);                   // torre izquierda
    g.fillRect(w - 48, top + 16, 48, h - 16);              // torre derecha
    g.fillStyle = p.sombra;                                // ladrillos
    for (let y = top + 32; y < base; y += 16) g.fillRect(0, y, w, 2);
    for (let y = top + 32, k = 0; y < base; y += 16, k++) {
      for (let x = k % 2 ? 0 : 16; x < w; x += 32) g.fillRect(x, y, 2, 16);
    }
    g.fillStyle = p.luz; g.fillRect(0, top + 16, 4, h - 16); g.fillRect(w - 48, top + 16, 4, h - 16);
    g.fillStyle = p.piedra;                                // almenas
    for (let x = 0; x < 48; x += 16) g.fillRect(x, top + 4, 8, 12);
    for (let x = w - 48; x < w; x += 16) g.fillRect(x, top + 4, 8, 12);
    for (let x = 48; x < w - 48; x += 16) g.fillRect(x, base - 140, 8, 12);
    g.fillStyle = p.puerta;                                // puerta
    g.fillRect(64, base - 52, 32, 52);
    g.fillRect(68, base - 60, 24, 8);
    g.fillRect(76, base - 66, 8, 6);
    g.drawImage(aCanvas(FIJOS.corazonRosa), 0, 0, 16, 16, 64, base - 112, 32, 32);   // ventana de corazón
    g.fillStyle = "#555"; g.fillRect(22, top - 0, 4, 12);                           // asta
    // bandera sobre la torre izquierda
    g.fillStyle = p.techo; g.fillRect(0, 0, 0, 0);
    g.fillStyle = p.bandera; g.fillRect(26, 0, 22, 6); g.fillRect(26, 6, 14, 6);
    return c;
  }

  // Nubes en pixel art (se dibujan una vez en una tira ancha)
  function nube(tema, variante) {
    const t = TEMAS[tema];
    const defs = [
      [[7, 8, 5], [13, 6, 6], [18, 8, 5]],
      [[6, 8, 4], [11, 6, 5], [16, 8, 4]],
      [[8, 9, 6], [15, 6, 7], [22, 9, 6], [14, 10, 6]]
    ];
    const circulos = defs[variante % defs.length];
    let maxx = 0;
    circulos.forEach(([cx, , r]) => { maxx = Math.max(maxx, cx + r); });
    const W = Math.ceil(maxx) + 1, H = 14;
    const [c, g] = lienzo(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dentro = circulos.some(([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r);
        if (!dentro || y > 12) continue;
        g.fillStyle = y >= 10 ? t.nubeSombra : t.nube;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // ============================================================
  //  Iconos para la página (se convierten una vez en imágenes)
  // ============================================================
  const ICONOS = {
    corazon: FIJOS.corazonRosa, estrella: FIJOS.estrellaLila, sobre: FIJOS.sobre, reloj: FIJOS.reloj,
    camara: FIJOS.camara, libro: FIJOS.libro, mando: FIJOS.mando, regalo: regalo(), rosa: FIJOS.rosa,
    candado: FIJOS.candado, moneda: FIJOS.moneda, corazonRojo: FIJOS.corazon,
    pregunta: FIJOS.pregunta, cofre: FIJOS.cofre, luna: FIJOS.luna, hoja: hoja(),
    libroAbierto: FIJOS.libroAbierto
  };
  const cacheIconos = {};
  function icono(nombre) {
    if (!cacheIconos[nombre] && ICONOS[nombre]) cacheIconos[nombre] = aCanvas(ICONOS[nombre], 4).toDataURL("image/png");
    return cacheIconos[nombre] || "";
  }

  // Mosaico de estrellitas para el fondo de la página (una imagen, estática)
  function mosaicoEstrellas() {
    const [c, g] = lienzo(240, 240);
    const pts = [[14, 20, 4], [88, 52, 4], [170, 18, 4], [212, 96, 4], [46, 120, 4], [130, 150, 8], [200, 200, 4], [24, 206, 4], [100, 224, 4], [160, 96, 4]];
    pts.forEach(([x, y, s], i) => {
      g.fillStyle = i % 3 === 0 ? "rgba(244,182,210,0.55)" : "rgba(200,162,232,0.45)";
      g.fillRect(x, y, s, s);
      if (s === 8) { g.fillRect(x - 4, y + 2, 4, 4); g.fillRect(x + 8, y + 2, 4, 4); g.fillRect(x + 2, y - 4, 4, 4); g.fillRect(x + 2, y + 8, 4, 4); }
    });
    return c.toDataURL("image/png");
  }

  root.PIXEL = { TEMAS, tilesDeTema, fijos, plataforma, castillo, nube, icono, mosaicoEstrellas, aCanvas };
})(typeof window !== "undefined" ? window : globalThis);
