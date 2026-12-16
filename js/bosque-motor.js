/* ============================================================
   NUESTRO BOSQUE — ETAPA 4-5: MOTOR DEL JUEGO (física, reglas y puntos)
   Calcula el mundo, LOS DOS personajes, las habilidades, los
   ENEMIGOS, la VIDA y la cámara. NO toca el DOM: el dibujo está
   en bosque-juego.js y las pantallas en bosque.js. Así se puede
   probar en Node (module.exports) y no hay bucles duplicados.

   ETAPA 2 (sigue intacta): mapa en texto de 13 filas, gravedad,
   salto, colisiones, coyote time, búfer de salto y cámara.

   ETAPA 3 (sigue intacta):
   - Segundo personaje (la princesa) con su propia física.
   - Cambio de control con TAB. El que no controla SÍGUE al otro
     de forma sencilla (caminar + saltar + no tirarse al vacío).
   - Habilidades del hombre: J = ataque con espada, K = defensa,
     y la FUERZA: solo él empuja las rocas.
   - Habilidades de la princesa:Ñ = proyectil mágico, K = magia
     natural (activa plantas y mecanismos de cerca) y la LUZ,
     su aura que alumbra las zonas oscuras.
   - Cooperación: roca + mecanismo (él), planta → plataforma,
     puerta mágica (ella), zona oscura (su luz) y meta.

   ETAPA 4 (nuevo):
   - VIDA: 3 corazones por personaje (pliego §10). Al recibir
     daño pierde un corazón, parpadea unos frames de invulnerabi-
     lidad y retrocede. A cero queda INCAPACITADO en el suelo.
   - REVIVIR: el otro se acerca y mantiene K → vuelve con 3
     corazones. Si caen LOS DOS, reaparecéis en el punto de
     avance (s.muertes cuenta las caídas totales).
   - ENEMIGOS: los cinco del pliego (bosque-enemigos.js), con su
     IA, su daño por contacto y su muerte.
   - COMBATE: la espada de él (J) y el proyectil de ella (Ñ)
     hacen daño; el escudo de él bloquea lo que viene de frente.
     Daño visible con chispas y números flotantes.
   - RECOMPENSA: al morir, el enemigo suelta una esencia que
     restaura un corazón (solo si a alguno le falta).

   ETAPA 5 (nuevo):
   - COLECCIONABLES: monedas, cristales, flores y corazones
     repartidos por el mapa (m, c, v, h). Al tocarlos suman
     puntos y, si es un corazón, devuelven un corazón si falta.
   - PUNTOS: marcador en pantalla (s.puntos) con el valor de
     cada objeto y 100 por enemigo derrotado.
   - COMBOS: si derrotas a otro enemigo antes de que pasen 5
     segundos, el combo sube (COMBO x2, x3…) y multiplica los
     puntos de esa muerte (pliego §12).
   - POLVO: al andar salen motas bajo los pies, para que se
     vea que caminan de verdad.

   SÍMBOLOS DEL MAPA
     .  vacío            #  suelo           B  bloque de tierra
     P  piedra           *  decoración      @  inicio del hombre
     &  inicio de la princesa               R  roca (solo él la mueve)
     X  placa (circuito 1)                  G  compuerta del circuito 1
     f  planta mágica (solo ella)           =  plataforma (aparece con f)
     D  puerta mágica (su proyectil)        o  celda oscura (aire)
     Z  meta            m  moneda           c  cristal
     v  flor            h  corazón
     1  espíritu        2  hongo           3  lobo mágico
     4  sombra          5  guardián

   ETAPA 9 (nuevo): MÁS BLOQUES Y MÁS MAPA
   - AGUA (a): se nada dentro (gravedad mínima y W para flotar).
   - CÉSPED (y): bloque sólido con hierba, para plataformas verdes.
   - RAMPAS (t sube ↗ / T baja ↘): cuñas a 45° que se SUBEN
     andando y se BAJAN; no son "sólidos" a secas: cada cuadro
     calcula la altura de su superficie (superficieRampa).
   - PLATAFORMA SEMISÓLIDA (u): solo te frena al CAER desde
     arriba; saltando desde abajo la atraviesas (como en Mario).
   - CIRCUITOS: la placa X abre las compuertas G y las puertas D
     de su circuito (1); la placa x abre g y d (2). Así dos
     puzles de placas conviven en un mapa sin pisarse.
   - OSCURIDAD POR CELDA: la 'o' oscurece SOLO su celda (antes
     era la columna entera) y la 'O' es suelo oscuro (sólido y
     oscuro, para suelos y paredes de las cuevas).
   - MAPA AMPLIABLE: s.filas vale como mínimo 13 (FILAS) y crece
     si el mapa trae más filas (cuevas hacia arriba o abajo).
     La cámara nueva s.camY sigue al activo también en vertical.
   - TECLA Q: el que controla manda al compañero "espera ahí" o
     "ven conmigo" (s.esperando); mientras espera no te sigue.

   SÍMBOLOS NUEVOS: a y t T u · x d g · O
   ============================================================ */
(function (root) {
  "use strict";

  const T = 32;                       // tamaño de cada cuadro del mapa (px)
  const FILAS = 13;
  const VW = 800;                     // ancho visible
  const VH = FILAS * T;               // alto visible (416)

  // ---------- Tipos de cuadro ----------
  const VACIO = 0, SUELO = 1, BLOQUE = 2, PIEDRA = 3,
        PLATAFORMA = 4, PLATACT = 5, PUERTA = 6, COMPUERTA = 7,
        OSCURA = 8, PLANTA = 9, PLACA = 10, META = 11;
  // ---------- ETAPA 9: bloques nuevos (nunca se renumeran los de arriba) ----------
  const AGUA = 12, CESPED = 13, RAMPA_S = 14, RAMPA_B = 15,
        PLATA_UNI = 16, PUERTA2 = 17, COMPUERTA2 = 18, PLACA2 = 19;

  /* ============================================================
     FASE 2.13: BLOQUES NUEVOS DEL CATÁLOGO (10 tipos de cuadro)
     ------------------------------------------------------------
     Nunca se renumeran los de arriba. Son OBJETOS INDEPENDIENTES
     con ID propia (bosque-niveles.js) y con símbolo FUERA de la
     paleta de 35. Dos bloques usan DOS cuadros: uno para su
     estado «sólido» y otro para su estado «abierto / hundido»,
     así la física no necesita mirar nada más que el mapa.
       20 _  unidireccional      21 >  impulsor
       22 %  efímera (sólida)    23 %  efímera (oculta, fantasma)
       24 ~  cinta               25 S  señal (sólida)
       26 S  señal (abierta)     27 H  hielo
       28 ^  rebote              29 !  peligro
     ============================================================ */
  const B_UNI = 20, B_IMPUL = 21, B_EFI = 22, B_EFI_OC = 23, B_CINTA = 24,
        B_SENAL = 25, B_SENAL_ABI = 26, B_HIELO = 27, B_REBOTE = 28, B_PELIGRO = 29;

  // símbolo → cuadro (los ocho del catálogo nuevo)
  const BLOQUE_CUADRO = {
    "_": B_UNI, ">": B_IMPUL, "%": B_EFI, "~": B_CINTA,
    "S": B_SENAL, "H": B_HIELO, "^": B_REBOTE, "!": B_PELIGRO
  };
  // cuadro → clave de tipo (para mirar sus propiedades guardadas)
  const CUADRO_TIPO = {
    [B_UNI]: "uni", [B_IMPUL]: "impul", [B_EFI]: "efimera", [B_EFI_OC]: "efimera",
    [B_CINTA]: "cinta", [B_SENAL]: "senal", [B_SENAL_ABI]: "senal",
    [B_HIELO]: "hielo", [B_REBOTE]: "rebote", [B_PELIGRO]: "peligro"
  };
  // las ocho claves de tipo, en un conjunto para consultarlas rápido
  const CUADRO_TIPO_VAL = Object.create(null);
  Object.keys(CUADRO_TIPO).forEach((k) => { CUADRO_TIPO_VAL[CUADRO_TIPO[k]] = true; });
  // Valores por defecto (bosque-niveles.js manda en los LÍMITES;
  // aquí están los defectos para que el motor funcione solo).
  const BLOQUE_DEF = {
    uni: { muros: 1 },
    impul: { dir: 0, fuerza: 12 },
    efimera: { carga: 10, dur: 90 },
    cinta: { vel: 2, dir: 1 },
    senal: { circ: 1, modo: 0 },
    hielo: { rozamiento: 88, acel: 45 },
    rebote: { fuerza: 13, recarga: 0 },
    peligro: { danio: 1, retroceso: 4 }
  };
  const BLOQUE_DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // 0 arriba, 1 der, 2 abajo, 3 izq

  // ---------- Física (mismos valores probados en la Etapa 2) ----------
  const GRAV = 0.5, SALTO = -11, VEL = 3.0, ACEL = 0.55, ROZAMIENTO = 0.78;
  const VMAX = 13;
  const ANCHO = 22, ALTO = 46;        // caja de colisión de los personajes
  const ROCA_T = 32;                  // la roca ocupa un cuadro exacto

  // ---------- ETAPA 9: rampas y agua ----------
  const PASO_RAMPA = 5;               // px que se "sube" de golpe al pisar la cuña
  const GRAG_AGUA = 0.9, DRAG_AGUA = 0.18, VMAX_AGUA = 1.8, NADO = -3.6;

  // ---------- Etapa 3 ----------
  const VEL_SEGUIR = 2.3, DIST_SEGUIR = 24;   // acompañante
  const VEL_PROY = 4.6, CAD_PROY = 20, VIDA_PROY = 190;
  const DUR_ATAQUE = 14, RECARGA_ATAQUE = 22;
  const ALCANCE_NATURAL = 78;                 // magia natural (K de ella)
  const ALCANCE_LUZ = 118;                    // su aura de luz
  const MSJ = {
    rocaElla: "La roca es cosa de él: pulsa TAB",
    plantaEl: "Esta planta responde a la magia de ella: TAB",
    plantaOk: "¡La planta ha respondido!",
    compuertaOk: "¡El mecanismo ha cedido!",
    puertaOk: "¡La puerta mágica se abre!",
    puertaCircOk: "¡La placa ha abierto la puerta!",
    metaOk: "¡Lo habéis conseguido los dos!"
  };

  // ---------- Etapa 4: vida, daño y muerte ----------
  const VIDAMAX = 3;                         // corazones por personaje (§10)
  const INV_DUR = 90;                        // frames de invulnerabilidad tras un golpe
  const ALCANCE_ESPADA = 46;                 // alcance del golpe de él
  const DUR_REVIVIR = 50;                    // frames con K para levantar al compañero
  const ALCANCE_REVIVIR = 54;                // distancia a la que se puede ayudar
  const VIDA_ESSENCIA = 600;                 // duración de la recompensa en el suelo
  const SIMBOLOS_ENEMIGO = { "1": "espiritu", "2": "hongo", "3": "lobo",
                             "4": "sombra", "5": "guardian" };

  // ---------- Etapa 6: puntuación oficial (§13 y §14 del pliego) ----------
  const PTS = { moneda: 25, flor: 50, cristal: 100, corazon: 250, estrella: 500 };
  const PTS_ENEMIGO = 50;                    // base por derrotar a un enemigo (§14)
  const COMBO_VENTANA = 300;                  // frames (5 s) para encadenar el combo (§12)
  const SIMBOLOS_PUNTO = { m: "moneda", c: "cristal", v: "flor", h: "corazon", s: "estrella" };
  const NOMBRE_PUNTO = { moneda: "Moneda +25", flor: "Flor +50",
                         cristal: "Cristal +100", corazon: "¡Corazón! +250",
                         estrella: "Estrella +500" };
  const COLOR_PUNTO = { moneda: "#ffd23f", cristal: "#9be8ff", flor: "#ff9ecb",
                        corazon: "#ff8fa3", estrella: "#ffe9a3" };
  const PAR_TIEMPO = 120;                    // segundos: bonus por "terminar rápido" (§14)

  // ============================================================
  //  1. UTILIDADES
  // ============================================================
  function solido(s, c, f) {
    if (f < 0 || f >= s.filas) return false;
    if (c < 0 || c >= s.cols) return true;        // fuera del mapa: muros
    const t = s.mapa[f][c];
    return t === SUELO || t === BLOQUE || t === PIEDRA ||
           t === PLATACT || t === PUERTA || t === COMPUERTA ||
           t === PUERTA2 || t === COMPUERTA2 ||    // ETAPA 9: circuito 2
           t === CESPED || t === OSCURA ||         // ETAPA 9: césped y suelo oscuro
           // ---- FASE 2.13: los 8 bloques nuevos ----
           // (la efímera hundida, la señal abierta Y EL PELIGRO no
           //  son sólidos: los dos primeros son OTRO cuadro y el
           //  peligro se atraviesa — daña por solape, sin colisión)
           t === B_UNI || t === B_IMPUL || t === B_EFI || t === B_CINTA ||
           t === B_SENAL || t === B_HIELO || t === B_REBOTE;
  }

  // ¿Se puede SUBIR a través de este cuadro? (FASE 2.13)
  // La plataforma unidireccional se atraviesa desde ABAJO: por eso
  // su cuadro no bloquea al personaje que sube, aunque sí al que
  // baja o al que camina en horizontal.
  function solidoAlSubir(s, c, f) {
    if (f < 0 || f >= s.filas) return false;
    if (c < 0 || c >= s.cols) return true;
    return s.mapa[f][c] !== B_UNI && solido(s, c, f);
  }

  /* ============================================================
     FASE 2.13 — AYUDANTES DE LOS 8 BLOQUES NUEVOS
     ============================================================ */
  // Ficha del bloque nuevo que ocupa la celda (o null). El índice
  // se construye una vez en crear(): los mapas oficiales no tienen
  // ninguno y ni se mira.
  function bloqueEn(s, c, f) {
    return (s.bloquesIdx && s.bloquesIdx.get(c + "," + f)) || null;
  }

  // Valor de una propiedad de un bloque nuevo, ya con su defecto.
  // (El recorte a límites lo hace aplicarObjetos al cargar el nivel;
  // aquí se respalda por si el mapa viene sin modelo.)
  function propB(b, k) {
    if (!b) return 0;
    const d = BLOQUE_DEF[b.tipo] || {};
    const v = b.props ? b.props[k] : undefined;
    return typeof v === "number" && isFinite(v) ? v
         : (d[k] !== undefined ? d[k] : 0);
  }

  // El bloque del TIPO dado bajo los pies del personaje (o null).
  // Requiere apoyo: en el aire no se pisa nada.
  function pieBloque(s, e, tipo) {
    if (!e.suelo) return null;
    const c = Math.floor((e.x + e.w / 2) / T);
    const f = Math.floor((e.y + e.h + 0.5) / T);
    if (!s.mapa[f] || s.mapa[f][c] !== tipo) return null;
    return bloqueEn(s, c, f);
  }

  // ¿Bloquea el paso HORIZONTAL? La plataforma unidireccional solo
  // bloquea por los lados si su prop «muros» está activa (defecto).
  function solidoLateral(s, c, f) {
    if (f < 0 || f >= s.filas || c < 0 || c >= s.cols) return solido(s, c, f);
    if (s.mapa[f][c] === B_UNI) return propB(bloqueEn(s, c, f), "muros") !== 0;
    return solido(s, c, f);
  }

  // Señal DEL CIRCUITO n en este fotograma. Se LEE lo que ya
  // existe (placa activada y compuertas/puertas abiertas): no se
  // toca la lógica de los puzles, solo se observa.
  function senalCircuito(s, n) {    if (n === 2) {
      if (s.placa2Activa) return true;
      return (s.puertas || []).some((g) => g.abierta && g.tipo === PUERTA2) ||
             (s.compuertas || []).some((g) => g.abierta && g.tipo === COMPUERTA2);
    }
    if (s.placaActiva) return true;
    return (s.puertas || []).some((g) => g.abierta && g.tipo === PUERTA) ||
           (s.compuertas || []).some((g) => g.abierta && g.tipo === COMPUERTA);
  }

  // FASE 2.13: un paso de movimiento SOBRE HIELO. Mismo sentido
  // = acelera despacio (acel%); sentido contrario = casi no frena
  // (cuesta girar); el tope sigue siendo VEL.
  function resbalarHielo(v0, dir, hi) {
    const ac = propB(hi, "acel") / 100;
    const mismo = v0 === 0 || (v0 > 0) === (dir > 0);
    const v = v0 + dir * VEL * ac * (mismo ? 0.4 : 0.12);
    return Math.max(-VEL, Math.min(VEL, v));
  }

  // ---------- ETAPA 9: rampas, semisólidas, agua y altura de apoyo ----------
  function esRampa(t) { return t === RAMPA_S || t === RAMPA_B; }

  // Altura (y) de la superficie de la rampa del cuadro (c,f) en la
  // posición x (en coordenadas de mundo). RAMPA_S sube hacia la
  // derecha (cuña ↗): en la izquierda está al fondo; RAMPA_B baja
  // (cuña ↘): en la izquierda está arriba.
  function superficieRampa(t, c, f, x) {
    const xl = Math.min(Math.max(x - c * T, 0), T - 0.001);   // x dentro del cuadro
    return t === RAMPA_S ? (f + 1) * T - xl : f * T + xl;
  }

  // El borde MÁS ALTO de la rampa bajo el cuerpo: es donde se apoya
  // un objeto rígido (el polígono de la rampa le toca primero ahí).
  function superficieBajo(s, e, c, f) {
    const t = s.mapa[f][c];
    return Math.min(superficieRampa(t, c, f, e.x),
                    superficieRampa(t, c, f, e.x + e.w - 0.001));
  }

  // ¿Se puede PISAR ahí? (sólido, plataforma semisólida o rampa)
  function pisable(s, c, f) {
    if (f < 0 || f >= s.filas) return false;
    if (c < 0 || c >= s.cols) return true;
    const t = s.mapa[f][c];
    return solido(s, c, f) || t === PLATA_UNI || esRampa(t);
  }

  // y en la que se apoya un personaje SI PISA el cuadro (c,f):
  // el suelo/rampa, la superficie; la semisólida, la arista superior.
  function alturaPiso(s, c, f) {
    if (f < 0 || f >= s.filas) return f * T;
    const t = s.mapa[f][c];
    if (esRampa(t)) return superficieRampa(t, c, f, c * T + T / 2);
    if (t === PLATA_UNI) return f * T;
    return f * T;                                  // cualquier sólido: la arista de arriba
  }

  // ¿Está el centro del cuerpo dentro del agua? (para nadar)
  function enAgua(s, e) {
    const c = Math.floor((e.x + e.w / 2) / T);
    const f = Math.floor((e.y + e.h * 0.45) / T);
    return !!(s.mapa[f] && s.mapa[f][c] === AGUA);
  }

  // Devuelve: 0 = libre (o no hay rampa en el borde), -1 = la cara
  // vertical de la cuña bloquea el paso, >0 = px que hay que SUBIR
  // para seguir andando por encima (sube suave).
  function pasoRampaX(s, e, c, f, nx, signo) {
    if (f < 0 || f >= s.filas || c < 0 || c >= s.cols) return 0;
    const t = s.mapa[f][c];
    if (!esRampa(t)) return 0;
    const borde = Math.floor((signo > 0 ? nx + e.w - 0.001 : nx) / T);
    if (borde !== c) return 0;                    // la rampa no está en el borde que avanza
    const pies = e.y + e.h;
    if (pies > (f + 1) * T + 4) return 0;         // rampa flotante por encima: no molesta
    const sup = superficieRampa(t, c, f, signo > 0 ? nx + e.w - 0.001 : nx);
    if (pies <= sup) return 0;                    // ya está por encima de la superficie
    const dif = pies - sup;
    return dif > PASO_RAMPA ? -1 : dif;          // cara alta = muro
  }

  function solapa(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function aviso(s, txt) { s.aviso = txt; s.avisoT = 170; }

  // ============================================================
  //  2. MOVIMIENTO (mapa) — con paso de 1 px para no atravesar muros
  // ============================================================
  function moverDx(s, e, dx) {
    const signo = dx > 0 ? 1 : -1;
    let quedan = Math.abs(dx);
    while (quedan > 0) {
      const d = Math.min(1, quedan), nx = e.x + signo * d;
      const c0 = Math.floor(nx / T), c1 = Math.floor((nx + e.w - 0.01) / T);
      const f0 = Math.floor(e.y / T), f1 = Math.floor((e.y + e.h - 0.01) / T);
      let choca = false, subir = 0;
      for (let f = f0; f <= f1 && !choca; f++)
        for (let c = c0; c <= c1; c++) {
          // FASE 2.13: la unidireccional solo bloquea por los lados
          // si su prop «muros» está activa (por defecto lo está).
          if (solidoLateral(s, c, f)) {
            // ETAPA 9: escalón CORTO (≤ PASO_RAMPA px por encima de los
            // pies): se sube en vez de frenar. Pasa al cruzar el borde de
            // una cuesta de celdas, donde el rellón de debajo queda casi a
            // la misma altura que la cuña (fracciones de píxel).
            const paso = (e.y + e.h) - f * T;
            if (e.suelo && paso > 0 && paso <= PASO_RAMPA) {
              if (paso > subir) subir = paso;
              continue;
            }
            choca = true; break;
          }
          // ETAPA 9: la rampa deja subir (la cara vertical de la cuña sí bloquea)
          const r = pasoRampaX(s, e, c, f, nx, signo);
          if (r < 0) { choca = true; break; }
          if (r > subir) subir = r;
        }
      if (choca) break;
      if (subir > 0) {
        // hay que levantarse: solo si encima queda aire (no hay techo)
        const ny = e.y - subir;
        const cb = Math.floor((signo > 0 ? nx + e.w - 0.001 : nx) / T);
        if (ny < 0 || solido(s, cb, Math.floor(ny / T))) break;
        e.y = ny;
      }
      e.x = nx; quedan -= d;
    }
  }

  function moverDy(s, e, dy) {
    const signo = dy > 0 ? 1 : -1;
    let quedan = Math.abs(dy);
    if (signo > 0) e.suelo = false;
    while (quedan > 0) {
      const d = Math.min(1, quedan), ny = e.y + signo * d;
      const c0 = Math.floor(e.x / T), c1 = Math.floor((e.x + e.w - 0.01) / T);
      const f0 = Math.floor(ny / T), f1 = Math.floor((ny + e.h - 0.01) / T);
      let choca = false;
      for (let f = f0; f <= f1 && !choca; f++)
        for (let c = c0; c <= c1; c++)
          // FASE 2.13: subiendo, la plataforma unidireccional se atraviesa
          if (signo > 0 ? solido(s, c, f) : solidoAlSubir(s, c, f)) { choca = true; break; }
      if (choca) {
        if (signo > 0) { e.suelo = true; e.y = Math.floor((ny + e.h) / T) * T - e.h; }
        else e.y = Math.ceil(ny / T) * T;
        e.vy = 0;
        return;
      }
      // ETAPA 9: al CAER se aterriza en la rampa (borde más alto) o en
      // la plataforma semisólida (solo si veníamos de encima; saltando
      // desde abajo se atraviesa). Subiendo no se comprueba nada.
      if (signo > 0) {
        const piesV = ny + e.h, piesA = e.y + e.h;
        let apoyo = -1, yApoyo = 0;
        // ETAPA 9: se mira UNA fila más abajo: al bajar por una cuesta de
        // celdas la cuña siguiente está por debajo de los pies y su
        // superficie también (si no, el personaje flota unos píxel).
        for (let f = f0; f <= Math.min(f1 + 1, s.filas - 1) && apoyo < 0; f++) {
          if (f < 0 || f >= s.filas) continue;
          for (let c = c0; c <= c1; c++) {
            const t = s.mapa[f][c];
            if (esRampa(t)) {
              if (piesV > (f + 1) * T + 4) continue;         // cuña flotante por encima
              const sup = superficieBajo(s, e, c, f);
              if (piesV > sup && piesA <= sup + 0.5) { apoyo = f; yApoyo = sup; break; }
              // ETAPA 9: al BAJAR por la cuesta la superficie baja más
              // rápido que la gravedad: se pega a ella (máx. 8 px)
              if (sup >= piesA && sup <= piesA + 8) { apoyo = f; yApoyo = sup; break; }
            } else if (t === PLATA_UNI) {
              const arista = f * T;
              if (piesV > arista && piesA <= arista + 0.01) { apoyo = f; yApoyo = arista; break; }
            }
          }
        }
        if (apoyo >= 0) {
          e.suelo = true; e.y = yApoyo - e.h; e.vy = 0;
          return;
        }
      }
      e.y = ny; quedan -= d;
    }
  }

  // ============================================================
  //  3. ROCAS (solo el hombre empujadas las mueve)
  // ============================================================
  function rocaMapa(s, r, nx, ny) {
    const c0 = Math.floor(nx / T), c1 = Math.floor((nx + r.w - 0.01) / T);
    const f0 = Math.floor(ny / T), f1 = Math.floor((ny + r.h - 0.01) / T);
    if (c0 < 0 || c1 >= s.cols) return true;
    for (let f = Math.max(0, f0); f <= Math.min(s.filas - 1, f1); f++)
      for (let c = c0; c <= c1; c++) {
        if (solido(s, c, f)) return true;
        if (s.mapa[f][c] === PLATA_UNI) return true;   // ETAPA 9: la roca se apoya en la semisólida
      }
    return false;
  }

  function rocaOtras(s, r, nx, ny) {
    for (const o of s.rocas) {
      if (o === r) continue;
      if (nx < o.x + o.w && nx + r.w > o.x && ny < o.y + o.h && ny + r.h > o.y) return true;
    }
    return false;
  }

  function moverRoca(s, r, dx, excepto) {
    if (!dx || !r.suelo) return false;            // flotando no se empuja
    const nx = r.x + dx;
    if (rocaMapa(s, r, nx, r.y) || rocaOtras(s, r, nx, r.y)) return false;
    for (const q of [s.j, s.p]) {
      if (!q || q === excepto) continue;
      if (nx < q.x + q.w && nx + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y) return false;
    }
    r.x = nx;
    return true;
  }

  // Empuje lateral: `empuja` solo lo tiene el hombre bajo tu control.
  function chocanRocasX(s, e, empuja) {
    for (const r of s.rocas) {
      if (!solapa(e, r)) continue;
      if (empuja && e.vx > 0 && moverRoca(s, r, e.x + e.w - r.x, e)) continue;
      if (empuja && e.vx < 0 && moverRoca(s, r, e.x - (r.x + r.w), e)) continue;
      const der = (e.x + e.w) - r.x, izq = (r.x + r.w) - e.x;
      e.x = der < izq ? r.x - e.w : r.x + r.w;
      e.vx = 0;
    }
  }

  function chocanRocasY(s, e) {
    for (const r of s.rocas) {
      if (!solapa(e, r)) continue;
      if (e.vy > 0) { e.y = r.y - e.h; e.suelo = true; }
      else if (e.vy < 0) { e.y = r.y + r.h; }
      else { e.y = (e.y + e.h - r.y) < (r.y + r.h - e.y) ? r.y - e.h : r.y + r.h; e.suelo = e.y === r.y - e.h; }
      e.vy = 0;
    }
  }

  function moverX(s, e, empuja) {
    moverDx(s, e, e.vx);
    chocanRocasX(s, e, empuja);
  }

  function moverY(s, e) {
    const agua = enAgua(s, e);                     // ETAPA 9: ¿está nadando?
    moverDy(s, e, e.vy);
    // ETAPA 9: dentro del agua casi no hay gravedad y el hundimiento
    // llega a una velocidad terminal muy baja (se "flota").
    e.vy = agua ? Math.min(e.vy * GRAG_AGUA + DRAG_AGUA, VMAX_AGUA)
                : Math.min(e.vy + GRAV, VMAX);
    chocanRocasY(s, e);
  }

  function caerRocas(s) {
    for (const r of s.rocas) {
      r.suelo = false;
      const signo = r.vy > 0 ? 1 : -1, total = Math.abs(r.vy);
      let quedan = total;
      while (quedan > 0) {
        const d = Math.min(1, quedan), ny = r.y + signo * d;
        if (rocaMapa(s, r, r.x, ny) || rocaOtras(s, r, r.x, ny)) {
          r.vy = 0; r.suelo = signo > 0; break;
        }
        r.y = ny; quedan -= d;
      }
      if (r.y > s.filas * T + 80) { r.x = r.x0; r.y = r.y0; r.vy = 0; r.suelo = true; }
      r.vy = Math.min(r.vy + GRAV, VMAX);
    }
  }

  // ============================================================
  //  FASE 2.12.2: ROCAS CON PATRULLA (PLATAFORMAS MÓVILES)
  // ------------------------------------------------------------
  // Si el inspector de la roca tiene «Patrulla» > 0, la roca
  // se desplaza SOLA dentro de su recorrido y, si alguien pise
  // encima, viaja con ella (es la plataforma móvil real del
  // catálogo). Sin la propiedad no se toca NADA: las rocas de
  // siempre siguen quietas hasta que las empuja Él.
  // ============================================================
  function patrullarRocas(s) {
    for (const r of s.rocas) {
      if (!(r.patrulla > 0)) continue;
      const ini = r.x0, fin = r.x0 + r.patrulla;
      const dentro = r.x >= ini && r.x <= fin;
      if (!dentro) r.dirPat = r.x < ini ? 1 : -1;          // la empujó fuera
      else if (!r.dirPat) r.dirPat = 1;
      const v = (typeof r.velPat === "number" && r.velPat > 0) ? r.velPat : 0.7;
      const nx = r.x + v * r.dirPat;
      if (dentro && (nx < ini || nx > fin)) { r.dirPat *= -1; continue; }
      if (rocaMapa(s, r, nx, r.y) || rocaOtras(s, r, nx, r.y)) {
        if (dentro) r.dirPat *= -1;                        // choque: rebota
        continue;
      }
      const dx = nx - r.x;
      for (const q of [s.j, s.p]) {                        // quien pise encima
        if (!q) continue;
        if (Math.abs((q.y + q.h) - r.y) <= 3 &&
            q.x + q.w > r.x + 1 && q.x < r.x + r.w - 1) {
          q.x = Math.max(0, Math.min(s.cols * T - q.w, q.x + dx));
        }
      }
      r.x = nx;
    }
  }

  // ============================================================
  //  4. HABILIDADES
  // ============================================================
  function personajeActivo(s) { return s.activo === "h" ? s.j : s.p; }
  function personajeOtro(s) { return s.activo === "h" ? s.p : s.j; }

  function tilesEnAlcance(s, e, alcance) {
    const x0 = e.dir > 0 ? e.x : e.x - alcance;
    const x1 = e.dir > 0 ? e.x + e.w + alcance : e.x + e.w;
    const y0 = e.y - 10, y1 = e.y + e.h + 10;
    const res = [];
    const c0 = Math.max(0, Math.floor(x0 / T)), c1 = Math.min(s.cols - 1, Math.floor((x1 - 0.01) / T));
    const f0 = Math.max(0, Math.floor(y0 / T)), f1 = Math.min(s.filas - 1, Math.floor((y1 - 0.01) / T));
    for (let f = f0; f <= f1; f++) for (let c = c0; c <= c1; c++) res.push([c, f]);
    return res;
  }

  function activarPlanta(s, p) {
    if (p.activada) return false;
    p.activada = true;
    for (const pl of p.plataformas) { s.mapa[pl.f][pl.c] = PLATACT; pl.activa = true; }
    aviso(s, MSJ.plantaOk);
    return true;
  }

  function abrir(s, lista, cuadro, mensaje) {
    let n = 0;
    for (const o of lista) {
      if (o.abierta) continue;
      // ETAPA 9: cada circuito tiene SU tipo (G/D → 1, g/d → 2); los
      // grupos se guardan en la misma lista, así que se filtra aquí.
      if (o.tipo && o.tipo !== cuadro) continue;
      o.abierta = true; n++;
      for (const k of o.celdas) if (s.mapa[k[1]][k[0]] === cuadro) s.mapa[k[1]][k[0]] = VACIO;
    }
    if (n) aviso(s, mensaje);
    return n > 0;
  }

  // FASE 2.12.2: la compuerta «Se rompe a golpes» se RUOMPE de
  // verdad: se retira SOLO esa celda (no toda la del circuito),
  // suelta chispas y desaparece del mapa para siempre en esta
  // partida. Los mapas sin esa propiedad no entran aquí.
  function romperCompuerta(s, o) {
    if (!o || o.abierta) return false;
    o.abierta = true;
    for (const k of o.celdas) if (s.mapa[k[1]][k[0]] === o.tipo) s.mapa[k[1]][k[0]] = VACIO;
    chispa(s, o.c * T + T / 2, o.f * T + T / 2, "#ffe9a8", 16);
    chispa(s, o.c * T + T / 2, o.f * T + T / 2, "#ffffff", 8);
    aviso(s, "¡La compuerta se ha roto!");
    return true;
  }

  // K de la princesa: magia natural, activa lo que tenga delante
  function magiaNatural(s) {
    if (s.naturalCd > 0) return false;
    const e = s.p;
    let hecho = false;
    for (const [c, f] of tilesEnAlcance(s, e, ALCANCE_NATURAL)) {
      if (s.mapa[f][c] === PLANTA) {
        const pl = s.plantas.find((x) => x.c === c && x.f === f);
        if (pl && activarPlanta(s, pl)) hecho = true;
      } else if (s.mapa[f][c] === PUERTA || s.mapa[f][c] === PUERTA2) {
        // ETAPA 9: su magia abre las puertas de los DOS circuitos
        if (abrir(s, s.puertas, s.mapa[f][c], MSJ.puertaOk)) hecho = true;
      }
    }
    if (hecho) {
      s.naturalCd = 26;
      // ETAPA 6: su sprite no tiene pose de ataque, así que la "acción" de
      // ella se ve con un estallido de luz en las manos al usar la magia.
      chispa(s, e.x + e.w / 2, e.y + 16, "#e9e0ff", 14);
      chispa(s, e.x + e.w / 2, e.y + 16, "#ffffff", 6);
    }
    return hecho;
  }

  function lanzarProyectil(s) {
    if (s.magiaCd > 0) return;
    const e = s.p;
    s.magiaCd = CAD_PROY;
    const hx = e.dir > 0 ? e.x + e.w - 2 : e.x - 10;
    s.proy.push({
      x: hx,
      y: e.y + 14, w: 12, h: 12,
      vx: e.dir * VEL_PROY, vy: 0, vida: VIDA_PROY, t: 0
    });
    // ETAPA 6: "acción" de la princesa — destello al salir el proyectil
    chispa(s, hx + 6, e.y + 20, "#cfe4ff", 9);
  }

  function actualizarProyectiles(s) {
    const EN = root.BOSQUE_ENEMIGOS;
    for (const b of s.proy) {
      b.x += b.vx; b.t++; b.vida--;
      // ETAPA 6: estela de chispas mientras vuela (acción visible de ella)
      if (b.t % 3 === 0) chispa(s, b.x + b.w / 2, b.y + b.h / 2, "#b9a6ff", 1);
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const c = Math.floor(cx / T), f = Math.floor(cy / T);
      if (c < 0 || c >= s.cols || f < 0 || f >= s.filas) { b.vida = 0; continue; }

      // ETAPA 4: el proyectil también hace daño a los enemigos
      if (EN) {
        for (const en of s.enemigos) {
          if (!en.vivo || !en.visible) continue;
          if (solapa(b, en)) { EN.danar(s, en, 1, b.vx > 0 ? 1 : -1); b.vida = 0; break; }
        }
        if (b.vida <= 0) continue;
      }

      // ETAPA 7: la magia de Ella también da al jefe (y a sus raíces, en su módulo)
      const JB = root.BOSQUE_JEFE;
      if (JB && s.jefe && s.jefe.vivo && solapa(b, s.jefe)) {
        JB.proyectil(s, b);
        b.vida = 0;
        continue;
      }

      const t = s.mapa[f][c];
      if (t === PUERTA || t === PUERTA2) {        // ETAPA 9: los dos circuitos
        abrir(s, s.puertas, t, MSJ.puertaOk);
        b.vida = 0;
      } else if (t === PLANTA) {
        const pl = s.plantas.find((x) => x.c === c && x.f === f);
        if (pl) activarPlanta(s, pl);
        b.vida = 0;
      } else if (t === COMPUERTA || t === COMPUERTA2) {
        // FASE 2.12.2: si esa compuerta es rompible, la magia la
        // ROMPE (y si no, sigue pasando lo de siempre: el
        // proyectil se estrella sin tocar nada).
        const cp = (s.compuertas || []).find((q) => q.c === c && q.f === f);
        if (cp && cp.rompible) romperCompuerta(s, cp);
        b.vida = 0;
      } else if (t === SUELO || t === BLOQUE || t === PIEDRA || t === PLATACT ||
                 t === CESPED || t === OSCURA) {
        b.vida = 0;
      }
      for (const r of s.rocas) if (solapa(b, r)) { b.vida = 0; break; }
    }
    s.proy = s.proy.filter((b) => b.vida > 0);
  }

  // ============================================================
  //  5. ETAPA 4: VIDA, DAÑO Y MUERTE
  // ============================================================
  // Chispas y números flotantes (los dibuja bosque-juego.js)
  function chispa(s, x, y, color, n) {
    n = n || 6;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 0.5 + Math.random() * 1.8;
      s.particulas.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.9,
        vida: (26 + Math.random() * 16) | 0, color, t: 0
      });
    }
  }

  function texto(s, x, y, txt, color) {
    s.textos.push({ x, y, txt, color: color || "#ffffff", vida: 52, vy: -0.7 });
  }

  function actualizarEfectos(s) {
    for (const p of s.particulas) { p.x += p.vx; p.y += p.vy; p.vy += 0.14; p.t++; p.vida--; }
    s.particulas = s.particulas.filter((p) => p.vida > 0);
    for (const t of s.textos) { t.y += t.vy; t.vida--; }
    s.textos = s.textos.filter((t) => t.vida > 0);
  }

  // Golpe de un enemigo a un personaje (pliego §10:3 corazones)
  // Devuelve true si lo deja incapacitado.
  function danarJugador(s, e, en) {
    if (s.ganado || e.inv > 0 || e.incapacitado) return false;
    const centro = e.x + e.w / 2, origen = en.x + en.w / 2;
    const quien = e === s.j ? "Él" : "Ella";

    // El escudo de él bloquea lo que llega de frente (pliego §6)
    if (e === s.j && s.defendiendo && (origen - centro) * e.dir > 0) {
      e.inv = 26;
      chispa(s, centro + e.dir * 16, e.y + 20, "#9fc3ff", 7);
      texto(s, centro, e.y - 8, "¡Bloqueado!", "#9fc3ff");
      return false;
    }

    e.vida = Math.max(0, e.vida - (en.danio || 1));
    e.inv = INV_DUR;
    s.danios++;                                    // ETAPA 6: bonus por no recibir daño (§14)
    e.vx = (origen < centro ? 1 : -1) * 4.4;          // retroceso
    e.vy = -4;
    chispa(s, centro, e.y + 16, "#ff6b6b", 9);
    texto(s, centro, e.y - 10, e.vida > 0 ? "-1" : "¡CAÍDO!",
          e.vida > 0 ? "#ff8b8b" : "#ff4d4d");

    if (e.vida > 0) {
      aviso(s, "¡" + quien + " ha perdido un corazón!");
      return false;
    }

    // ---- a cero: queda en el suelo (pliego §10) ----
    e.incapacitado = true;
    e.vx = 0; e.vy = 0;
    aviso(s, "¡" + quien + " ha caído! Acércate y pulsa K para levantarle");
    if (e === personajeActivo(s) && !personajeOtro(s).incapacitado) {
      s.activo = s.activo === "h" ? "p" : "h";        // el mando pasa al que está sano
    }
    if (s.j.incapacitado && s.p.incapacitado) caidaTotal(s);
    return true;
  }

  // Si caen LOS DOS, los dos vuelven al punto de avance (pliego §12: muerte)
  function caidaTotal(s) {
    s.muertes++;
    for (const e of [s.j, s.p]) {
      e.vida = VIDAMAX; e.incapacitado = false; e.inv = 110; e.reviviendo = 0;
      e.x = s.punto.x; e.y = s.punto.y;
      e.vx = 0; e.vy = 0; e.suelo = true;
    }
    s.activo = "h";
    s.reviviendo = 0;
    aviso(s, "¡Habéis caído los dos! Volvéis al último punto de avance");
  }

  // El que está sano mantiene K junto al caído para levantarlo.
  // Devuelve true mientras dura la ayuda (K no sirve para otra cosa).
  function pasoRevivir(s, k) {
    const e = personajeActivo(s), o = personajeOtro(s);
    s.reviviendo = 0;
    if (!o.incapacitado || e.incapacitado || s.ganado) return false;
    const cerca = Math.abs((e.x + e.w / 2) - (o.x + o.w / 2)) <= ALCANCE_REVIVIR &&
                  Math.abs(e.y - o.y) <= 50;
    if (!cerca || !k.accion2) { o.reviviendo = Math.max(0, o.reviviendo - 2); return false; }

    o.reviviendo++;
    s.reviviendo = Math.min(1, o.reviviendo / DUR_REVIVIR);
    if (o.reviviendo < DUR_REVIVIR) return true;

    o.reviviendo = 0; o.incapacitado = false; o.vida = VIDAMAX; o.inv = 70;
    s.reviviendo = 0;
    chispa(s, o.x + o.w / 2, o.y + o.h / 2, "#ffd23f", 18);
    aviso(s, "¡Le habéis levantado! Otra vez con 3 corazones");
    return false;
  }

  // Él: ataque cuerpo a cuerpo con espada (solo cuando él manda)
  function golpearEspada(s) {
    const EN = root.BOSQUE_ENEMIGOS;
    if (!EN || s.ataque <= 0 || s.activo !== "h" || s.j.incapacitado) return;
    const e = s.j;
    const caja = { x: e.dir > 0 ? e.x + e.w - 8 : e.x - ALCANCE_ESPADA + 8,
                   y: e.y - 8, w: ALCANCE_ESPADA, h: e.h + 16 };
    for (const en of s.enemigos) {
      if (!en.vivo || !en.visible || en.golpeCd > 0) continue;
      if (solapa(caja, en)) { en.golpeCd = 22; EN.danar(s, en, 1, e.dir); }
    }
    // ETAPA 7: la espada también alcanza al jefe (§17: fase 1 y par espada+magia)
    const JB = root.BOSQUE_JEFE;
    if (JB && s.jefe && s.jefe.vivo && s.jefe.combinado === 0 && s.jefe.golpeCd <= 0 &&
        solapa(caja, s.jefe)) {
      s.jefe.golpeCd = 22;
      JB.danar(s, 1, e.dir, "espada");
    }
  }

  // El roce con un enemigo hace daño a los dos personajes vivos
  function contactoEnemigos(s) {
    const EN = root.BOSQUE_ENEMIGOS;
    if (!EN) return;
    for (const en of s.enemigos) {
      if (!en.vivo || !en.visible) continue;
      if (solapa(s.j, en)) danarJugador(s, s.j, en);
      if (solapa(s.p, en)) danarJugador(s, s.p, en);
    }
  }

  // Pequeña recompensa del enemigo (pliego §11): un corazón
  // restaurado, solo si a alguno de los dos le falta.
  function necesitaCorazones(s) {
    for (const e of [s.j, s.p])
      if (e && !e.incapacitado && e.vida > 0 && e.vida < VIDAMAX) return true;
    return false;
  }

  function soltarRecompensa(s, x, y) {
    if (!necesitaCorazones(s)) return;
    s.esencias.push({ x: x - 6, y: y - 6, w: 12, h: 12,
                      vx: 0, vy: -2.2, t: 0, vida: VIDA_ESSENCIA });
  }

  function actualizarEsencias(s) {
    for (const es of s.esencias) {
      es.t++; es.vida--;
      es.vy = Math.min(es.vy + 0.2, 6);
      moverDy(s, es, es.vy);                         // cae hasta el suelo
      es.x += Math.sin(es.t / 12) * 0.35;            // y flota un poco
      if (es.y > s.filas * T + 40) es.vida = 0;
      for (const q of [s.j, s.p]) {
        if (!q || q.incapacitado || q.vida <= 0 || q.vida >= VIDAMAX) continue;
        if (!solapa(es, q)) continue;
        q.vida++; es.vida = 0;
        chispa(s, es.x + 6, es.y + 6, "#ff8fa3", 10);
        aviso(s, (q === s.j ? "Él" : "Ella") + " recupera un corazón");
        break;
      }
    }
    s.esencias = s.esencias.filter((es) => es.vida > 0);
  }

  /* ============================================================
     ETAPA 5: PUNTOS, COMBOS Y COLECCIONABLES (§13 y §12)
     ============================================================ */
  // Suma puntos y, si se pasa de x/y, deja el número flotando
  function puntos(s, n, x, y, color) {
    s.puntos += n;
    if (x !== undefined) texto(s, x, y, "+" + n, color || "#ffd23f");
  }

  // Un enemigo derrotado: sube el combo si encadenas (pliego §12)
  function abatido(s, e) {
    s.combo = (s.tiempo - s.ultimoAbatido <= COMBO_VENTANA) ? s.combo + 1 : 1;
    s.ultimoAbatido = s.tiempo;
    if (s.combo > s.comboMax) s.comboMax = s.combo;      // ETAPA 6: mejor combo
    const ganados = PTS_ENEMIGO * s.combo;
    puntos(s, ganados, e.x + e.w / 2, e.y - 20);
    if (s.combo > 1) {                              // COMBO x2, x3, x4…
      const txt = "COMBO x" + s.combo;
      texto(s, e.x + e.w / 2, e.y - 46, txt, "#ff8fa3");
      aviso(s, txt + " · +" + ganados + " puntos");
    }
  }

  // Recoger lo que haya en el suelo: puntos y, si es un corazón, un corazón
  function actualizarColeccionables(s) {
    let alguno = false;
    for (const it of s.coleccionables) {
      if (it.tomado) continue;
      it.t++;
      for (const q of [s.j, s.p]) {
        if (!q || q.incapacitado || q.vida <= 0) continue;
        if (!solapa(it, q)) continue;
        const falta = it.tipo === "corazon" && q.vida < VIDAMAX;
        if (falta) q.vida++;
        it.tomado = true;
        alguno = true;
        if (s.recogidos) s.recogidos[it.tipo] = (s.recogidos[it.tipo] || 0) + 1;   // ETAPA 6
        // ETAPA 10: los puntos pueden venir por objeto (editor 2.0);
        // sin `it.puntos` se sigue usando el valor de siempre (PTS).
        const val = numProp(it.puntos) ? it.puntos : PTS[it.tipo];
        puntos(s, val, it.x + it.w / 2, it.y - 6,
               it.tipo === "corazon" ? "#ff8fa3" : "#ffd23f");
        chispa(s, it.x + it.w / 2, it.y + it.h / 2, COLOR_PUNTO[it.tipo] || "#ffd23f", 8);
        if (it.tipo === "corazon") aviso(s, "¡Corazón! " + (falta ? "+1 vida · " : "") + "+" + val + " puntos");
        else if (it.tipo === "estrella") aviso(s, "¡Estrella! +" + val + " puntos");
        break;
      }
    }
    if (alguno) s.coleccionables = s.coleccionables.filter((i) => !i.tomado);
  }

  // Polvo bajo los pies al andar: se ve que caminan de verdad
  function polvoCamino(s, q) {
    if (!q.suelo || q.incapacitado || Math.abs(q.vx) < 0.9) return;
    if (s.tiempo % 7 !== (q === s.j ? 0 : 3)) return;
    chispa(s, q.x + q.w / 2 - q.dir * 5, q.y + q.h - 2, "#cbb89a", 1);
  }

  // ¿Hay un enemigo vivo muy cerca por delante? (para el acompañante)
  function hayEnemigoCerca(s, e, dir, alcance) {    for (const en of s.enemigos) {
      if (!en.vivo || !en.visible) continue;
      const dx = (en.x + en.w / 2) - (e.x + e.w / 2);
      const dy = Math.abs((en.y + en.h / 2) - (e.y + e.h / 2));
      if (dy > 46 || Math.abs(dx) > alcance) continue;
      if ((dx > 0) === (dir > 0)) return true;
    }
    return false;
  }

  // ============================================================
  //  6. CONTROL: teclas del activo y del acompañante
  // ============================================================
  function fisica(s, e, empuja) {
    moverX(s, e, empuja);
    moverY(s, e);
  }

  // ETAPA 6: ¿hay un hueco corto (1-3 columnas) con suelo al otro lado?
  // Mira desde el borde de los pies hacia delante; el propio borde puede
  // estar ya sobre el hueco, así que se cuent también esa casilla.
  function huecoSaltable(s, e, dir) {
    const f = Math.floor((e.y + e.h + 4) / T);
    const c0 = Math.floor((e.x + (dir > 0 ? e.w : 0)) / T);
    let hueco = pisable(s, c0, f) ? 0 : 1;
    for (let d = 1; d <= 5; d++) {
      if (pisable(s, c0 + dir * d, f)) return hueco > 0 && hueco <= 3;
      hueco++;
    }
    return false;                                  // demasiado largo: no se tira
  }

  function perseguir(s, e, meta) {
    const dx = (meta.x + meta.w / 2) - (e.x + e.w / 2);
    const dist = Math.abs(dx);
    e.vx = 0;
    if (e.suelo) e.vueloHueco = 0;                 // ETAPA 6: vuelo de hueco acabado
    if (e.retenido) return;                        // ETAPA 7: una raíz lo retiene
    // ETAPA 9: si está en el agua, nada hacia ti (o se deja flotar)
    if (enAgua(s, e)) e.vy = meta.y + meta.h < e.y + 8 ? NADO : Math.max(e.vy, 0.4);
    if (dist < DIST_SEGUIR) { if (meta.x > e.x) e.dir = 1; else if (meta.x < e.x) e.dir = -1; return; }

    const dir = dx > 0 ? 1 : -1;

    // ETAPA 6: en pleno vuelo sobre un hueco sigue avanzando hasta aterrizar
    // (si no, perdería el impulso en el aire y caería al vacío)
    if (!e.suelo && e.vueloHueco > 0) {
      e.dir = dir; e.vx = dir * VEL_SEGUIR; e.vueloHueco--;
      return;
    }

    // no se lucha solo: si hay un enemigo delante, espera a que lo dejes paso
    if (hayEnemigoCerca(s, e, dir, 54)) { e.dir = dir; return; }
    // ¿hay suelo un poco más adelante? si no, no se tira al vacío…
    const cAdelante = Math.floor((e.x + (dir > 0 ? e.w + 4 : -4)) / T);
    const fDebajo = Math.floor((e.y + e.h + 4) / T);
    if (!pisable(s, cAdelante, fDebajo)) {
      // …salvo que el hueco sea corto (≤3 columnas) y haya suelo al otro
      // lado: así te sigue por los cinco niveles sin quedarse en la orilla.
      if (e.suelo && huecoSaltable(s, e, dir)) {
        e.dir = dir; e.vx = dir * VEL_SEGUIR;
        e.vy = SALTO; e.suelo = false; e.coyote = 0;
        e.vueloHueco = 50;                          // frames de impulso en el aire
      }
      return;
    }

    e.dir = dir;
    e.vx = dir * VEL_SEGUIR;
    if (e.suelo) {
      const muro = solido(s, Math.floor((e.x + (dir > 0 ? e.w + 3 : -3)) / T),
                             Math.floor((e.y + e.h - 8) / T));
      const otroArriba = meta.y + meta.h < e.y - 20 && dist < 150;
      if (muro || otroArriba) e.vy = SALTO * 0.92;
    }
  }

  function controlActivo(s, k, ayudando) {
    const e = personajeActivo(s);
    const esHombre = s.activo === "h";

    // caído: no se mueve ni usa habilidades (TAB sigue funcionando)
    if (e.incapacitado) { e.vx = 0; s.defendiendo = false; return; }

    const accion2 = ayudando ? false : k.accion2;     // mientras ayuda, K es "revivir"

    // defensa (K de él): aguanta quieto con el escudo levantado
    s.defendiendo = esHombre && !!accion2;
    // FASE 2.13: BLOQUE DE HIELO — mientras se pise, el impulso
    // previo se conserva (rozamiento), acelerar es despacio (acel)
    // y cambiar de sentido cuesta: se resbala de verdad.
    const vx0 = e.vx;
    const hi = pieBloque(s, e, B_HIELO);
    e.vx = 0;

    if (!s.defendiendo) {
      // ETAPA 7: una raíz del jefe lo retiene (no se mueve; sí puede atacar)
      if (k.izq && !e.retenido) { e.vx = hi ? resbalarHielo(vx0, -1, hi) : -VEL; e.dir = -1; }
      else if (k.der && !e.retenido) { e.vx = hi ? resbalarHielo(vx0, 1, hi) : VEL; e.dir = 1; }
      else if (hi) e.vx = vx0 * (propB(hi, "rozamiento") / 100);   // sin tecla: resbala
    }

    // salto con coyote time, búfer de salto y altura variable
    // ETAPA 9: dentro del agua no se "salta" (se nada con W/↑)
    const nado = enAgua(s, e);
    e.bufer = (k.salto && !e.saltoPrev && !e.retenido && !nado) ? 10 : Math.max(0, e.bufer - 1);
    if (e.suelo && !nado) e.coyote = 8; else e.coyote = Math.max(0, e.coyote - 1);
    if (e.bufer > 0 && e.coyote > 0) {
      e.vy = SALTO; e.suelo = false; e.bufer = 0; e.coyote = 0;
      s.saltos++;
    }
    // FASE 2.13: el impulso del REBOTE o del BLOQUE IMPULSOR no es
    // un salto del jugador: el corte de salto variable no le toca
    // (se apaga solo cuando la gravedad lo ha frenado ya).
    if (!k.salto && e.vy < -3 && !(e.botando > 0)) e.vy = Math.max(e.vy + 1.1, -3);
    e.saltoPrev = !!k.salto;
    // ETAPA 9: brazada: mantener W/↑ sube (mínimo la velocidad de nado)
    // y el agua frena el paso.
    if (nado) {
      if (k.salto) e.vy = Math.min(e.vy, NADO);
      e.vx *= 0.8;
    }

    // habilidades
    if (esHombre) {
      if (k.accion1 && s.ataque <= 0 && s.recarga <= 0) {
        s.ataque = DUR_ATAQUE; s.recarga = RECARGA_ATAQUE;
      }
    } else {
      if (k.accion1) lanzarProyectil(s);
      if (accion2) magiaNatural(s);
    }
  }

  // ============================================================
  //  7. REAPARICIÓN Y PUNTOS DE CONTROL
  // ============================================================
  function guardarPunto(s, e) {
    if (!e.suelo) return;
    const c = Math.floor((e.x + e.w / 2) / T);
    const f = Math.floor((e.y + e.h - 1) / T);      // fila en la que se pisa (el aire)
    if (c < 0 || c >= s.cols || f < 0 || f + 1 >= s.filas) return;
    // hace falta dónde apoyarse: el suelo de debajo o, si no, la
    // propia rampa/plataforma en la que está de pie (ETAPA 9)
    let fy = f + 1;
    if (!pisable(s, c, fy)) {
      if (!pisable(s, c, f)) return;
      fy = f;
    }
    const px = c * T + (T - e.w) / 2;
    if (px < s.punto.x + 140) return;               // solo avanza, no retrocede
    s.punto = { x: px, y: alturaPiso(s, c, fy) - e.h };
  }

  function reaparecer(s, e) {
    s.caidas++;
    e.x = s.punto.x; e.y = s.punto.y;
    e.vx = 0; e.vy = 0; e.suelo = true;
  }

  // ============================================================
  //  8. UN PASO DE JUEGO (60 por segundo)
  // ============================================================
  /* ============================================================
     FASE 2.13 — UN PASO DE LOS BLOQUES NUEVOS
     ------------------------------------------------------------
     Se llama DESPUÉS de la física y del roce con enemigos: así
     el suelo de este fotograma ya está calculado (suelo, pies) y
     el daño entra en el mismo orden que el de los enemigos.
     En los mapas oficiales s.bloques está vacío y esta función
     no hace absolutamente nada (ni un solo pase por los arrays).
     ============================================================ */
  function pasoBloques(s) {
    if (!s.bloques || !s.bloques.length) return;

    // ---- 1) interruptor: el bloque S alterna su cuadro ----
    for (const b of s.bloques) {
      if (b.tipo !== "senal") continue;
      const act = senalCircuito(s, propB(b, "circ") === 2 ? 2 : 1);
      const modo = propB(b, "modo") !== 0;
      const debe = modo ? act : !act;               // ¿debe estar SÓLIDO?
      const abierto = s.mapa[b.f][b.c] === B_SENAL_ABI;
      if (abierto === debe) s.mapa[b.f][b.c] = debe ? B_SENAL : B_SENAL_ABI;
    }

    // ---- 2) efímeras: temporizador por celda (se hunde y vuelve) ----
    const ef = s.efimeras || (s.efimeras = Object.create(null));
    for (const k of Object.keys(ef)) {
      const st = ef[k];
      st.t--;
      const c = Number(k.split(",")[0]), f = Number(k.split(",")[1]);
      if (st.fase === 1 && st.t <= 0) {
        st.fase = 2; st.t = st.dur;
        if (s.mapa[f][c] === B_EFI) s.mapa[f][c] = B_EFI_OC;
      } else if (st.fase === 2 && st.t <= 0) {
        delete ef[k];
        if (s.mapa[f][c] === B_EFI_OC) s.mapa[f][c] = B_EFI;
      }
    }

    // ---- por personaje ----
    for (const ch of [s.j, s.p]) {
      if (!ch || ch.incapacitado) continue;         // el caído no pisa nada
      if (ch.impCd > 0) ch.impCd--;
      if (ch.reboteCd > 0) ch.reboteCd--;
      if (ch.botando > 0) ch.botando--;

      // ---- 3) cinta: desplaza a quien esté encima ----
      const cin = pieBloque(s, ch, B_CINTA);
      if (cin) {
        const v = propB(cin, "vel") * (propB(cin, "dir") < 0 ? -1 : 1);
        if (v) moverDx(s, ch, v);
      }

      // ---- 4) impulso horizontal sostenido (14 fotogramas) ----
      if (ch.impT > 0) {
        moverDx(s, ch, ch.impDir * ch.impV * 0.25);
        ch.impT--;
        if (ch.impT <= 0) ch.impCd = 20;
      }

      // ---- 5) rebote al aterrizar encima ----
      if (ch.suelo && (ch.reboteCd || 0) <= 0) {
        const rb = pieBloque(s, ch, B_REBOTE);
        if (rb) {
          ch.vy = -propB(rb, "fuerza");
          ch.suelo = false;
          ch.botando = 40;                          // el corte de salto no le toca
          ch.reboteCd = propB(rb, "recarga");
        }
      }

      // ---- 6) efímera: empieza a hundirse al pisarla ----
      if (ch.suelo) {
        const c = Math.floor((ch.x + ch.w / 2) / T);
        const f = Math.floor((ch.y + ch.h + 0.5) / T);
        if (s.mapa[f] && s.mapa[f][c] === B_EFI && !ef[c + "," + f]) {
          const b = bloqueEn(s, c, f);
          const carg = Math.max(0, Math.round(propB(b, "carga")));
          ef[c + "," + f] = { fase: 1, t: carg, carga: carg,
                              dur: Math.max(1, Math.round(propB(b, "dur"))) };
        }
      }

      // ---- 7) peligro: daño por solape (NO tiene colisión) ----
      for (const b of s.bloques) {
        if (b.tipo !== "peligro") continue;
        if (!solapa(ch, { x: b.c * T, y: b.f * T, w: T, h: T })) continue;
        const vida = ch.vida;
        danarJugador(s, ch, { x: b.c * T, w: T,
                              danio: Math.max(1, Math.round(propB(b, "danio"))) });
        if (ch.vida < vida) {                        // le ha entrado de verdad
          const retro = propB(b, "retroceso");
          if (retro > 0 && !ch.incapacitado)
            ch.vx = ((ch.x + ch.w / 2) < (b.c * T + T / 2) ? -1 : 1) * retro;
        }
      }

      // ---- 8) impulsor: apoyo encima o contacto lateral ----
      for (const b of s.bloques) {
        if (b.tipo !== "impul" || (ch.impCd || 0) > 0 || ch.impT > 0) continue;
        const dir = Math.max(0, Math.min(3, Math.round(propB(b, "dir"))));
        const fuerza = propB(b, "fuerza");
        if (dir === 0 || dir === 2) {
          if (dir === 0) {
            // arriba: solo apoyado sobre EL BLOQUE → salta hacia arriba
            if (!ch.suelo) continue;
            const pc = Math.floor((ch.x + ch.w / 2) / T);
            const pf = Math.floor((ch.y + ch.h + 0.5) / T);
            if (pc !== b.c || pf !== b.f) continue;
            ch.vy = -fuerza;
            ch.suelo = false;
            ch.botando = 40;
          } else {
            // abajo: rozando SU CARA INFERIOR → te prensa hacia abajo
            const cercaY = Math.abs(ch.y - ((b.f + 1) * T)) <= 4;
            const cercaX = ch.x < (b.c + 1) * T && ch.x + ch.w > b.c * T;
            if (!cercaY || !cercaX) continue;
            ch.vy = fuerza * 0.7;
            ch.suelo = false;
          }
          ch.impCd = 18;
        } else {
          // izquierda/derecha: rozar su lateral (±4 px), sin pisarlo
          const cercaX = dir === 1
            ? Math.abs(ch.x - ((b.c + 1) * T)) <= 4
            : Math.abs((ch.x + ch.w) - b.c * T) <= 4;
          const cercaY = ch.y < (b.f + 1) * T && ch.y + ch.h > b.f * T;
          if (!cercaX || !cercaY) continue;
          ch.impT = 14; ch.impDir = dir === 1 ? 1 : -1; ch.impV = fuerza;
          ch.impCd = 18;
        }
      }
    }
  }

  function paso(s, k) {
    s.tiempo++;
    if (s.avisoT > 0) s.avisoT--;
    if (s.magiaCd > 0) s.magiaCd--;
    if (s.naturalCd > 0) s.naturalCd--;
    if (s.recarga > 0) s.recarga--;
    if (s.ataque > 0) s.ataque--;
    if (s.naturalT > 0) s.naturalT--;
    for (const q of [s.j, s.p]) if (q.inv > 0) q.inv--;   // ETAPA 4: invulnerabilidad

    // TAB: cambio de personaje (a borde de pulsación)
    if (k.cambio && !s.cambioPrev) {
      s.activo = s.activo === "h" ? "p" : "h";
      aviso(s, s.activo === "h" ? "Manda él: A/D mover · W saltar · J ataque · K defensa"
                                : "Manda ella: ←/→ mover · ↑ saltar · Ñ magia · K activar");
    }
    s.cambioPrev = !!k.cambio;

    // ETAPA 9: Q — manda al compañero "espera ahí" / "ven conmigo"
    if (k.orden && !s.ordenPrev && !s.ganado) {
      s.esperando = !s.esperando;
      aviso(s, s.esperando ? "Espera ahí (Q: mandarle que venga)"
                           : "¡Ven conmigo! (Q: que espere)");
    }
    s.ordenPrev = !!k.orden;

    const e = personajeActivo(s);
    const o = personajeOtro(s);
    const esHombre = s.activo === "h";

    // ETAPA 4: si el compañero está en el suelo, la K lo levanta
    const ayudando = pasoRevivir(s, k);

    // --- el que controlas ---
    controlActivo(s, k, ayudando);
    fisica(s, e, esHombre);                       // solo él empuja rocas
    if (!e.incapacitado) guardarPunto(s, e);

    // --- el que acompaña (ETAPA 9: si le has mandado esperar, se queda) ---
    if (!o.incapacitado && !s.esperando) perseguir(s, o, e);
    fisica(s, o, false);

    // ETAPA 5: polvo al andar (para que se vea que caminan)
    polvoCamino(s, e); polvoCamino(s, o);

    // --- ETAPA 4: enemigos, combate y daño ---
    const EN = root.BOSQUE_ENEMIGOS;
    if (EN) for (const en of s.enemigos) EN.paso(s, en);
    const JB = root.BOSQUE_JEFE;
    if (JB && s.jefe) JB.paso(s);                 // ETAPA 7: jefe, raíces y disparos
    golpearEspada(s);
    contactoEnemigos(s);
    pasoBloques(s);                                // FASE 2.13: 8 bloques nuevos
    actualizarEsencias(s);
    actualizarColeccionables(s);                  // ETAPA 5: puntos al recoger
    actualizarEfectos(s);

    // --- mundo ---
    caerRocas(s);
    patrullarRocas(s);                        // FASE 2.12.2: plataformas móviles
    actualizarProyectiles(s);

    // placa: la roca encima acciona el circuito AL QUE PERTENECE.
    // ETAPA 9: dos circuitos — X abre G y D (1), x abre g y d (2).
    for (const pl of s.placas) {
      const circ2 = pl.circ === 2;             // X → circuito 1, x → circuito 2
      if (circ2 ? s.placa2Activa : s.placaActiva) continue;
      for (const r of s.rocas) {
        if (r.x < (pl.c + 1) * T && r.x + r.w > pl.c * T &&
            r.y < (pl.f + 1) * T && r.y + r.h > pl.f * T) {
          if (circ2) s.placa2Activa = true; else s.placaActiva = true;
          abrir(s, s.compuertas, circ2 ? COMPUERTA2 : COMPUERTA, MSJ.compuertaOk);
          abrir(s, s.puertas, circ2 ? PUERTA2 : PUERTA, MSJ.puertaCircOk);
          break;
        }
      }
    }

    // caída al vacío (ETAPA 9: el suelo del mundo son s.filas filas)
    if (e.y > s.filas * T + 60) reaparecer(s, e);
    if (o.y > s.filas * T + 60) reaparecer(s, o);

    // meta
    if (!s.ganado && s.meta) {
      const m = { x: s.meta.c * T, y: s.meta.f * T, w: T, h: T };
      if (solapa(e, m) || solapa(o, m)) { s.ganado = true; aviso(s, MSJ.metaOk); }
    }

    // cámara suave hacia el activo (ETAPA 9: también en vertical)
    const obj = e.x + e.w / 2 - VW / 2;
    s.cam += (obj - s.cam) * 0.1;
    if (s.cam < 0) s.cam = 0;
    if (s.cam > Math.max(0, s.cols * T - VW)) s.cam = Math.max(0, s.cols * T - VW);
    const camYMax = Math.max(0, s.filas * T - VH);
    const objY = e.y + e.h / 2 - VH / 2;
    s.camY += (objY - s.camY) * 0.12;
    if (s.camY < 0) s.camY = 0;
    if (s.camY > camYMax) s.camY = camYMax;   // mapas de 13 filas: camY = 0 exacto
  }

  // ============================================================
  //  9. CREAR LA ESCENA
  // ============================================================
  function crear(def) {
    def = def || {};
    const mapaTexto = def.mapa || [];
    const cols = mapaTexto.reduce((mx, f) => Math.max(mx, f.length), 0);
    // ETAPA 9: el mapa puede tener MÁS de 13 filas (cuevas que se
    // amplían hacia arriba o hacia abajo); FILAS sigue siendo el mínimo.
    const filas = Math.max(FILAS, mapaTexto.length);
    const mapa = Array.from({ length: filas }, () => new Array(cols).fill(VACIO));
    const decor = [], rocas = [], plantas = [], puertas = [],
          compuertas = [], placas = [], oscuras = [], enemigos = [],
          coleccionables = [],                   // ETAPA 5: monedas, cristales…
          bloques = [];                          // FASE 2.13: los 8 nuevos
    // ETAPA 6: cuántos había de cada tipo y cuántos llevas (pantalla §20)
    const totales = { moneda: 0, cristal: 0, flor: 0, corazon: 0, estrella: 0 };
    const recogidos = { moneda: 0, cristal: 0, flor: 0, corazon: 0, estrella: 0 };
    const plataformas = [];
    let inicio = null, inicioP = null, meta = null, jefePos = null;   // jefePos: ETAPA 7
    const oscurasCols = new Set();               // columnas con alguna celda oscura
    const EN = root.BOSQUE_ENEMIGOS;             // ETAPA 4 (se carga antes que este archivo)

    function fila(f, c, tipo) { if (f >= 0 && f < filas && c >= 0 && c < cols) mapa[f][c] = tipo; }

    for (let f = 0; f < filas; f++) {
      const linea = mapaTexto[f] || "";
      for (let c = 0; c < cols; c++) {
        const ch = linea[c] || ".";
        if (ch === "#") fila(f, c, SUELO);
        else if (ch === "B") fila(f, c, BLOQUE);
        else if (ch === "P") fila(f, c, PIEDRA);
        else if (ch === "*") decor.push({ x: c * T, y: (f + 1) * T, v: (c * 7 + f * 13) % 3 });
        else if (ch === "@") inicio = { c, f };
        else if (ch === "&") inicioP = { c, f };
        else if (ch === "Z") { fila(f, c, META); meta = { c, f }; }
        else if (ch === "R") {
          const r = { x: c * T, y: f * T, w: ROCA_T, h: ROCA_T, x0: c * T, y0: f * T, vx: 0, vy: 0, suelo: true };
          rocas.push(r);
        }
        else if (ch === "X") { fila(f, c, PLACA); placas.push({ c, f, circ: 1 }); }
        else if (ch === "G") { fila(f, c, COMPUERTA); compuertas.push({ c, f, tipo: COMPUERTA, abierta: false, celdas: [[c, f]] }); }
        else if (ch === "f") { fila(f, c, PLANTA); plantas.push({ c, f, activada: false, plataformas: [] }); }
        else if (ch === "=") { fila(f, c, PLATAFORMA); plataformas.push({ c, f, activa: false }); }
        else if (ch === "D") { fila(f, c, PUERTA); puertas.push({ c, f, tipo: PUERTA, abierta: false, celdas: [[c, f]] }); }
        // ---- ETAPA 9: circuito 2 (placa x → compuertas g y puertas d) ----
        else if (ch === "x") { fila(f, c, PLACA2); placas.push({ c, f, circ: 2 }); }
        else if (ch === "g") { fila(f, c, COMPUERTA2); compuertas.push({ c, f, tipo: COMPUERTA2, abierta: false, celdas: [[c, f]] }); }
        else if (ch === "d") { fila(f, c, PUERTA2); puertas.push({ c, f, tipo: PUERTA2, abierta: false, celdas: [[c, f]] }); }
        // ---- ETAPA 9: bloques nuevos ----
        else if (ch === "a") fila(f, c, AGUA);
        else if (ch === "y") fila(f, c, CESPED);
        else if (ch === "t") fila(f, c, RAMPA_S);
        else if (ch === "T") fila(f, c, RAMPA_B);
        else if (ch === "u") fila(f, c, PLATA_UNI);
        // ---- FASE 2.13: los 8 bloques nuevos del catálogo ----
        // (símbolos FUERA de la paleta; ninguno choca con los 35)
        else if (BLOQUE_CUADRO[ch]) {
          const cuadro = BLOQUE_CUADRO[ch], clave = CUADRO_TIPO[cuadro];
          fila(f, c, cuadro);
          bloques.push({ c, f, tipo: clave, props: Object.assign({}, BLOQUE_DEF[clave]) });
        }
        // ---- ETAPA 9: oscuridad POR CELDA (antes era la columna entera) ----
        else if (ch === "o") { oscuras.push([c, f]); oscurasCols.add(c); }
        else if (ch === "O") { fila(f, c, OSCURA); oscuras.push([c, f]); oscurasCols.add(c); }
        // ETAPA 7: el jefe final (§17) — una sola J por nivel
        else if (ch === "J") jefePos = { c, f };
        // ETAPA 4: enemigos (1 espíritu, 2 hongo, 3 lobo, 4 sombra, 5 guardián)
        else if (EN && SIMBOLOS_ENEMIGO[ch]) enemigos.push(EN.crear(SIMBOLOS_ENEMIGO[ch], c, f));
        // ETAPA 5: coleccionables (m moneda, c cristal, v flor, h corazón, s estrella)
        else if (SIMBOLOS_PUNTO[ch]) {
          const tipo = SIMBOLOS_PUNTO[ch], tam = 14;
          totales[tipo]++;
          coleccionables.push({ tipo, c, f, w: tam, h: tam,
                                x: c * T + (T - tam) / 2, y: f * T + (T - tam) / 2,
                                t: (c * 5 + f * 11) % 60, tomado: false });
        }
      }
    }

    // Agrupar las compuertas/puertas que forman un mismo tabique.
    // ETAPA 9: los dos circuitos se agrupan aparte (un grupo no puede
    // mezclar casillas G con g, o se abriría el circuito equivocado).
    function agrupar(lista) {
      const grupos = [];
      lista.forEach((o) => {
        const g = grupos.find((x) => x.tipo === o.tipo && Math.abs(x.c - o.c) <= 1 &&
                                     x.celdas.some((e2) => Math.abs(e2[1] - o.f) <= 1));
        if (g) { g.celdas.push([o.c, o.f]); g.c = Math.round(g.celdas.reduce((a, b) => a + b[0], 0) / g.celdas.length); }
        else grupos.push({ c: o.c, f: o.f, tipo: o.tipo, abierta: false, celdas: [[o.c, o.f]] });
      });
      return grupos;
    }

    // Cada planta manda sobre las plataformas que tiene a su izquierda
    // (la más cercana): así varios puzzles conviven en el mismo mapa.
    plantas.forEach((p) => { p.plataformas = []; });
    plataformas.forEach((pl) => {
      let dueno = null;
      for (const p of plantas) if (p.c <= pl.c && (!dueno || p.c > dueno.c)) dueno = p;
      if (dueno) dueno.plataformas.push(pl);
      else if (plantas.length) plantas[0].plataformas.push(pl);
    });

    const s = {
      nombre: def.nombre || "Escena de prueba",
      tema: def.tema || "",                 // ETAPA 6: aire visual del nivel (§16)
      cols, filas, mapa, decor, rocas, plantas, placas,
      puertas: agrupar(puertas), compuertas: agrupar(compuertas),
      oscuras, oscurasCols, meta,            // ETAPA 9: oscuras = celdas [c,f]
      j: null, p: null, activo: "h",
      punto: null,
      proy: [],
      ataque: 0, recarga: 0, defendiendo: false,
      magiaCd: 0, naturalCd: 0, naturalT: 0,
      cambioPrev: false,
      aviso: "", avisoT: 0,
      cam: 0, camY: 0, tiempo: 0, caidas: 0, saltos: 0,
      placaActiva: false, placa2Activa: false, ganado: false,
      esperando: false, ordenPrev: false,     // ETAPA 9: tecla Q (espera/llama)
      // ---- ETAPA 7: el jefe final (§17) ----
      jefe: null,                 // el Guardián del Corazón (solo en su nivel)
      proyJefe: [],               // sus bolas de oscuridad
      raices: [],                 // las raíces que crea en la fase 2
      // ---- ETAPA 4 ----
      enemigos,                     // los del mapa (con su IA)
      esencias: [],                 // recompensa que sueltan al morir
      particulas: [], textos: [],    // chispas y números de daño
      muertes: 0,                   // veces que habéis caído los dos
      enemigosMuertos: 0,
      reviviendo: 0,                // 0..1: barra de ayuda al compañero
      // ---- ETAPA 5 ----
      coleccionables,               // monedas, cristales, flores y corazones del mapa
      puntos: 0,                    // marcador de la partida
      combo: 0,                     // enemigos seguidos sin que se acabe la ventana
      ultimoAbatido: -9999,         // cuándo cayó el último (para el combo)
      // ---- ETAPA 6: estadísticas para la pantalla de nivel completado (§20) ----
      comboMax: 0,                  // mejor combo de la partida
      danios: 0,                    // corazones perdidos (bonus §14: no recibir daño)
      totales,                      // cuántos coleccionables había en el mapa
      recogidos                     // cuántos llevas de cada tipo
    };

    // ---- FASE 2.13: índice de los bloques nuevos y su estado ----
    // (efímeras = temporadores de hundimiento por celda; vacío en
    //  los mapas oficiales, que no llevan ninguno)
    s.bloques = bloques;
    s.bloquesIdx = new Map();
    for (const b of bloques) s.bloquesIdx.set(b.c + "," + b.f, b);
    s.efimeras = Object.create(null);

    const cero = inicio || { c: 2, f: 10 };
    const ceroP = inicioP || { c: 4, f: 10 };
    // vida, invulnerabilidad e incapacidad (ETAPA 4) junto a la física
    const corazon = { vida: VIDAMAX, inv: 0, incapacitado: false, reviviendo: 0 };
    s.j = Object.assign({ x: cero.c * T + (T - ANCHO) / 2, y: (cero.f + 1) * T - ALTO,
            w: ANCHO, h: ALTO, vx: 0, vy: 0, suelo: true, dir: 1,
            coyote: 0, bufer: 0, saltoPrev: false, vueloHueco: 0 }, corazon);
    s.p = Object.assign({ x: ceroP.c * T + (T - ANCHO) / 2, y: (ceroP.f + 1) * T - ALTO,
            w: ANCHO, h: ALTO, vx: 0, vy: 0, suelo: true, dir: 1,
            coyote: 0, bufer: 0, saltoPrev: false, vueloHueco: 0 }, corazon);
    s.punto = { x: s.j.x, y: s.j.y };

    // ETAPA 7: el jefe final aparece en su nivel (símbolo J, §17)
    const JB = root.BOSQUE_JEFE;
    if (JB && def.jefe && jefePos) s.jefe = JB.crear(jefePos.c, jefePos.f);

    aviso(s, def.jefe
      ? "¡EL GUARDIÁN DEL CORAZÓN! Él ataca con J y ella con Ñ: usadlos juntos"
      : "TAB cambia · Q: espera/llama al compañero · 3 corazones: si uno cae, K para levantarle");

    // ETAPA 10: propiedades guardadas por objeto (modelo formato 2).
    // Es OPCIONAL: un mapa sin `def.objetos` sale exactamente igual
    // que siempre, así que la compatibilidad no se toca.
    // FASE 2.9: solo se aplican las BASES (cuyo símbolo es el
    // carácter de su celda); los EXTRAS son de dibujo y aquí no
    // manda nadie más que el mapa.
    if (Array.isArray(def.objetos) && def.objetos.length)
      aplicarObjetos(s, def.objetos, mapaTexto);
    return s;
  }

  /* ============================================================
     ADAPTADOR DEL MODELO DE NIVELES (formato 2 — Etapa 10)
     ------------------------------------------------------------
     Aplica sobre el estado recién creado las propiedades que el
     editor guarda por objeto (id + vida, daño, velocidad, puntos…).
     Solo pisa lo que venga explícito en `propiedades`; el resto
     sigue mandando el catálogo de siempre.
     ============================================================ */
  function numProp(v) { return typeof v === "number" && isFinite(v); }

  function aplicarObjetos(s, objetos, mapa) {
    if (!s || !Array.isArray(objetos) || !objetos.length) return s;
    const EN = root.BOSQUE_ENEMIGOS;
    for (const o of objetos) {
      const p = o && o.propiedades;
      if (!p || !o.tipo) continue;
      // ---- FASE 2.9: ¿es la BASE de su celda? ----
      // Un EXTRA (su símbolo no es el carácter de la celda) no
      // toca la lógica: ni vida, ni subtipo, ni puntos. Si la
      // fila o la columna no existe en el mapa, se aplica igual
      // (un objeto sin celda no es un extra).
      if (typeof o.simbolo === "string" && o.simbolo.length === 1 &&
          Array.isArray(mapa) && typeof o.fila === "number" &&
          typeof o.col === "number") {
        const linea = mapa[o.fila];
        if (linea && typeof linea[o.col] === "string" && linea[o.col] !== o.simbolo) continue;
      }
      if (o.tipo === "enemigo") {
        // Se busca por la celda en la que está (el centro de la ficha)
        const idx = (s.enemigos || []).findIndex((e) =>
          Math.floor((e.x + e.w / 2) / T) === o.col &&
          Math.floor((e.y + e.h - 1) / T) === o.fila);
        if (idx < 0) continue;
        let en = s.enemigos[idx];
        // FASE 2.5: tipo de enemigo elegido en el editor. Si el
        // subtipo es válido y distinto, se rehace la ficha con sus
        // stats, su hitbox y su IA (EN.crear la coloca en la misma
        // celda). Si no lo es, se ignora y manda el símbolo.
        const sub = typeof p.subtipo === "string" ? p.subtipo : "";
        if (EN && sub && EN.TIPOS[sub] && en.tipo !== sub) {
          const nuevo = EN.crear(sub, o.col, o.fila);
          if (nuevo) { s.enemigos[idx] = nuevo; en = nuevo; }
        }
        if (numProp(p.vida)) en.vida = en.vidaMax = Math.max(1, Math.round(p.vida));
        if (numProp(p.danio)) en.danio = Math.max(0, Math.round(p.danio));
        if (numProp(p.vel)) en.vel = Math.max(0, p.vel);
        if (numProp(p.alcance)) en.alcance = Math.max(0, p.alcance);
        // FASE 2.12.3: parámetros avanzados CON LÍMITE (ataque,
        // recuperación, patrullaje, reacción y apariencia); los
        // recorta el propio módulo y solo si el objeto los trae.
        const N2 = root.BOSQUE_ENEMIGOS_212;
        if (N2 && typeof N2.aplicar === "function") N2.aplicar(en, p);
      } else if (o.tipo === "roca") {
        // FASE 2.12.2: roca con «Patrulla» → plataforma móvil.
        const rq = (s.rocas || []).find((q) =>
          Math.round(q.x0 / T) === o.col && Math.round(q.y0 / T) === o.fila);
        if (rq && numProp(p.patrulla)) {
          rq.patrulla = Math.max(0, Math.min(400, p.patrulla));
          rq.dirPat = 1;
        }
      } else if (o.tipo === "compuerta") {
        // FASE 2.12.2: compuerta «Se rompe a golpes» (0/1).
        const cp = (s.compuertas || []).find((q) => q.c === o.col && q.f === o.fila);
        if (cp && numProp(p.rompible)) cp.rompible = !!p.rompible;
      } else if (o.tipo === "jefe" && s.jefe) {
        // FASE 2.6: tipo de jefe elegido en el editor (misma propiedad
        // «subtipo» de los enemigos, sin símbolo nuevo). Si el subtipo
        // es válido y distinto, se rehace la ficha en la misma celda
        // (JB.crear valida: un subtipo desconocido devuelve al Guardián
        // y por eso se compara jefeId). Si no, manda el símbolo J.
        const JB = root.BOSQUE_JEFE;
        const sub = typeof p.subtipo === "string" ? p.subtipo : "";
        if (JB && sub && s.jefe.jefeId !== sub) {
          const nuevo = JB.crear(o.col, o.fila, sub);
          if (nuevo && nuevo.jefeId === sub) {
            s.jefe = nuevo;
            aviso(s, "¡" + (nuevo.nombre || "Un jefe despierta") + "!");
          }
        }
        if (numProp(p.vida)) s.jefe.vida = s.jefe.vidaMax = Math.max(1, Math.round(p.vida));
      } else if (o.tipo === "coleccionable" && numProp(p.puntos)) {
        const it = (s.coleccionables || []).find((c) =>
          Math.floor(c.x / T) === o.col &&
          Math.floor((c.y + c.h - 1) / T) === o.fila);
        if (it) it.puntos = Math.max(0, Math.round(p.puntos));
      } else if (s.bloquesIdx && CUADRO_TIPO_VAL[o.tipo]) {
        // ---- FASE 2.13: propiedades de un bloque nuevo ----
        // Se copian SOLO las que vengan numéricas y se recortan a
        // sus límites (los fija bosque-niveles.js, el mismo que
        // pinta el inspector). El defecto ya estaba al crear().
        const b = s.bloquesIdx.get(o.col + "," + o.fila);
        if (b && b.tipo === o.tipo) {
          const NL = root.BOSQUE_NIVELES;
          const lim = (NL && NL.BLOQUE_PROPS && NL.BLOQUE_PROPS[o.tipo]) || null;
          if (lim) for (const d of lim) {
            if (numProp(p[d.k]))
              b.props[d.k] = Math.max(d.min, Math.min(d.max, p[d.k]));
          }
        }
      }
    }
    return s;
  }

  root.BOSQUE_MOTOR = {
    T, FILAS, VW, VH, ANCHO, ALTO,
    VACIO, SUELO, BLOQUE, PIEDRA, PLATAFORMA, PLATACT,
    PUERTA, COMPUERTA, OSCURA, PLANTA, PLACA, META,
    // ---- ETAPA 9: bloques nuevos y circuitos ----
    AGUA, CESPED, RAMPA_S, RAMPA_B, PLATA_UNI, PUERTA2, COMPUERTA2, PLACA2,
    // ---- FASE 2.13: los 8 bloques nuevos (cuadros 20..29) ----
    B_UNI, B_IMPUL, B_EFI, B_EFI_OC, B_CINTA, B_SENAL, B_SENAL_ABI,
    B_HIELO, B_REBOTE, B_PELIGRO, BLOQUE_DEF, BLOQUE_CUADRO,
    esRampa, superficieRampa, superficieBajo, alturaPiso, pisable, enAgua,
    ALCANCE_LUZ, DUR_ATAQUE, MSJ,
    COMBO_VENTANA, PTS, PTS_ENEMIGO, PAR_TIEMPO,     // ETAPA 5-6
    NOMBRE_PUNTO, COLOR_PUNTO, SIMBOLOS_PUNTO,        // ETAPA 6
    solido, solapa, crear, paso, perseguir, aviso,
    aplicarObjetos,                                 // ETAPA 10: propiedades por objeto
    patrullarRocas, romperCompuerta,                // FASE 2.12.2: bloques con comportamiento
    personajeActivo, personajeOtro,
    abatido, puntos,                               // ETAPA 5
    moverX, moverY, moverDx, moverDy, fisica,
    activarPlanta, lanzarProyectil, magiaNatural,
    // ---- ETAPA 4 (vida, daño, muerte y combate) ----
    VIDAMAX, INV_DUR, ALCANCE_ESPADA, DUR_REVIVIR, ALCANCE_REVIVIR,
    SIMBOLOS_ENEMIGO, chispa, texto, soltarRecompensa,
    danarJugador, caidaTotal, actualizarProyectiles, actualizarEsencias
  };
})(typeof window !== "undefined" ? window : globalThis);
