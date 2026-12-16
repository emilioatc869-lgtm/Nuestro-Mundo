/* ============================================================
   NUESTRO BOSQUE — FASE 2.3: SISTEMA UNIVERSAL DE ANIMACIONES
   ------------------------------------------------------------
   Deriva SIEMPRE el estado animado de los datos REALES de la
   entidad (cero animaciones "fantasma") y reproduce fotogramas
   de BOSQUE_ASSETS cuando hay hoja configurada; si no, no dibuja
   nada y manda el dibujo original (fallback seguro).

   · 12 estados: idle, walk, run, jump, fall, swim, attack, hurt,
     death, appear, disappear, special.
   · Natación: usa M.enAgua(s, e) — la señal real del motor
     (celda AGUA) — y TIENE PRIORIDAD sobre walk/run/jump/fall
     mientras dure. No toca física, flotabilidad ni colisiones.
   · Reproducción: bucle para estados continuos; one-shot (se
     queda en el último fotograma y NO se reinicia mientras el
     estado persista) para attack/hurt/death/appear/disappear.
   · Reloj: inyectado igual que en BOSQUE_SKINS (fijarReloj con
     el tiempo REAL del motor); en pruebas se inyecta uno
     determinista. Pausar/reanudar congelan el avance.
   · Entidades sin configurar → se conserva su dibujo original.
   · NO muta las entidades: el seguimiento vive en un WeakMap
     (stats, hitbox, IA y físicas intactas por construcción).
   ============================================================ */
(function (root) {
  "use strict";

  const VERSION = "2.3";
  const ESTADOS = ["idle", "walk", "run", "jump", "fall", "swim",
                   "attack", "hurt", "death", "appear", "disappear", "special"];
  const NOMBRES = {
    idle: "Quieto", walk: "Caminar", run: "Correr", jump: "Saltar",
    fall: "Caer", swim: "Nadar", attack: "Atacar", hurt: "Herido",
    death: "Morir", appear: "Aparecer", disappear: "Desaparecer",
    special: "Especial"
  };
  const UMBRAL_CAMINA = 0.3;                 // umbral real ya usado en poseDe

  // Resolución perezosa: estos módulos se cargan en otro orden.
  function motor() { return root.BOSQUE_MOTOR || null; }
  function assets() { return root.BOSQUE_ASSETS || null; }

  // ---------- Estado interno (NO toca las entidades) ----------
  let MEM = new WeakMap();     // entidad → seguimiento de reproducción
  const REG = Object.create(null);   // "clave/estado" → configuración
  const IMGS = new Map();        // id de recurso → Image precargada
  let relojFn = function () { return 0; };
  let pausado = false;

  function fijarReloj(fn) { if (typeof fn === "function") relojFn = fn; }
  function reloj() { try { return relojFn() || 0; } catch (e) { return 0; } }

  function esJugador(e) { return e && typeof e.inv === "number"; }

  // ============================================================
  //  DETECCIÓN — estado real de la entidad (solo lectura)
  //  Orden: muerte > daño > aparecer/desaparecer > ataque >
  //         especial > NADO > salto/caída > correr/caminar > quieto
  // ============================================================
  function detectar(e, s) {
    if (!e) return "idle";
    const M = motor();

    // 1) Muerte: enemigos/jefe `vivo:false`; personajes `incapacitado`.
    if (e.incapacitado === true || e.vivo === false) return "death";

    // 2) Daño: enemigos/jefe `golpe>0`; personajes `inv>0` (invulnerabilidad).
    if ((typeof e.golpe === "number" && e.golpe > 0) ||
        (esJugador(e) && e.inv > 0)) return "hurt";

    // 3) Aparecer/desaparecer: transición REAL de `visible`
    //    (así se materializa la sombra en bosque-enemigos.js).
    const m = MEM.get(e);
    if (m && typeof e.visible === "boolean" && m.visible0 !== e.visible) {
      return e.visible ? "appear" : "disappear";
    }

    // 4) Ataque — señales reales de cada entidad:
    //    · él: tajo con espada (s.ataque>0 activo);
    //    · ella: proyectil (s.magiaCd>10);
    //    · enemigos: embestida aérea (espera 0→>0 con el cuerpo EN EL AIRE);
    //      el choque contra un muro (espera con los pies en el suelo) NO es ataque;
    //    · jefe: acaba de lanzar sus bolas (proyJefe en vuelo).
    if (esJugador(e)) {
      if (s && s.activo === "h" && s.ataque > 0) return "attack";
      if (s && s.activo === "p" && s.magiaCd > 10) return "attack";
    } else if (m && typeof e.espera === "number" && m.espera0 <= 0 &&
               e.espera > 0 && !e.suelo) {
      return "attack";
    } else if (e.tipo === "jefe" && s && Array.isArray(s.proyJefe) && s.proyJefe.length) {
      return "attack";
    }

    // 5) Especial — habilidades reales: magia natural de ella (aura)
    //    y el escudo defensivo de él.
    if (esJugador(e) && s) {
      if (s.activo === "p" && s.naturalCd > 16) return "special";
      if (s.defendiendo === true) return "special";
    }

    // 6) NADO: señal REAL del motor (celda AGUA bajo el centro del cuerpo).
    //    Prioridad sobre walk/run/jump/fall, por debajo de las acciones.
    if (M && s && s.mapa && typeof M.enAgua === "function") {
      try { if (M.enAgua(s, e)) return "swim"; } catch (err) { /* sin mapa válido */ }
    }

    // 7) Aire: saltando (vy<0) o cayendo (vy>=0).
    if (!e.suelo) return e.vy < 0 ? "jump" : "fall";

    // 8) Suelo: correr si supera la velocidad normal de caminar (M.VEL),
    //    caminar si se mueve, quieto en caso contrario.
    const vx = Math.abs(e.vx || 0);
    const run = (M && typeof M.VEL === "number") ? M.VEL : 3.0;
    if (vx > run) return "run";
    if (vx > UMBRAL_CAMINA) return "walk";
    return "idle";
  }

  // ============================================================
  //  REPRODUCCIÓN (por entidad, sin mutarla)
  // ============================================================
  function cfgDe(clave, estado) {
    if (!clave || !estado) return null;
    return REG[clave + "/" + estado] || null;
  }

  // Detecta + avanza + devuelve el fotograma a representar.
  //   · cambio de estado → reinicia el fotograma (transición limpia);
  //   · mismo estado → el avance sigue (un one-shot NUNCA se reinicia);
  //   · reloj retroceso (cambio de nivel) → animación fresca;
  //   · en pausa el tiempo no avanza.
  function paso(e, s, clave) {
    if (!e) return null;
    const k = clave || (typeof e.tipo === "string" ? e.tipo : "generico");
    const estado = detectar(e, s);
    const t = reloj();
    let m = MEM.get(e);
    let transicion = false;
    if (!m) {
      m = { estado: estado, tEstado: 0, completado: false, transicion: false,
            visible0: e.visible, espera0: e.espera, relojPrev: t };
      MEM.set(e, m);                     // primera vista: sin transición fantasma
    } else {
      let dt = t - m.relojPrev;
      m.relojPrev = t;
      if (dt < 0) { m.tEstado = 0; m.completado = false; dt = 0; }  // nivel nuevo
      if (estado !== m.estado) {
        m.estado = estado; m.tEstado = 0; m.completado = false;
        transicion = true;               // el nuevo estado empieza en su fotograma inicial
      }
      if (!pausado) m.tEstado += dt;
      m.transicion = transicion;
    }
    m.visible0 = e.visible;
    m.espera0 = e.espera;

    // Fotograma según la configuración de este estado (si la hay).
    const cfg = cfgDe(k, estado);
    let fot = null, recurso = null, bucle = true, vel = 0;
    if (cfg) {
      recurso = cfg.recurso;
      bucle = cfg.bucle;
      const AS = assets();
      const hoja = (recurso && AS) ? AS.fotogramas(recurso) : null;
      if (hoja && hoja.total > 0) {
        const i0 = Math.max(0, Math.min(cfg.inicio, hoja.total - 1));
        const i1 = Math.max(i0, Math.min(cfg.fin, hoja.total - 1));
        const n = i1 - i0 + 1;
        vel = cfg.velocidad;
        const q = Math.floor(m.tEstado / vel);
        if (cfg.bucle) fot = i0 + (((q % n) + n) % n);
        else { fot = i0 + Math.min(q, n - 1); if (q >= n) m.completado = true; }
      }
    }
    m.fotograma = fot;
    return {
      estado: estado, previo: null, transicion: transicion,
      fotograma: fot, recurso: recurso, bucle: bucle,
      dir: (typeof e.dir === "number" && e.dir < 0) ? -1 : 1,
      completado: !!m.completado, clave: k, enPausa: pausado
    };
  }

  // ============================================================
  //  DIBUJO — solo con hoja configurada y cargada; si falta,
  //  NO toca el lienzo y devuelve false (dibuja el original)
  // ============================================================
  function dibujar(g, e, s, clave) {
    if (!g || !e) return false;
    const info = paso(e, s, clave);
    if (!info || info.fotograma === null || !info.recurso) return false;
    const AS = assets();
    if (!AS) return false;
    const rect = AS.rectFotograma(info.recurso, info.fotograma);
    const img = IMGS.get(info.recurso);
    if (!rect || !img) return false;                 // hoja ausente o aún sin cargar
    const cw = e.w, ch = e.h;
    if (!(cw > 0) || !(ch > 0)) return false;
    const suave = g.imageSmoothingEnabled;
    g.save();
    g.imageSmoothingEnabled = false;
    if (info.dir < 0) {                              // espejo según dirección real
      g.translate(Math.round(e.x + cw), Math.round(e.y));
      g.scale(-1, 1);
      g.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, cw, ch);
    } else {
      g.drawImage(img, rect.x, rect.y, rect.w, rect.h,
                  Math.round(e.x), Math.round(e.y), cw, ch);
    }
    g.restore();
    g.imageSmoothingEnabled = suave;
    return true;
  }

  // ============================================================
  //  CONFIGURACIÓN Y PRECARGA
  // ============================================================
  function configurar(clave, estado, cfg) {
    if (!clave || ESTADOS.indexOf(estado) < 0 || !cfg || typeof cfg !== "object") return null;
    const c = {
      recurso: (typeof cfg.recurso === "string" && cfg.recurso) ? cfg.recurso : null,
      velocidad: (Number.isFinite(cfg.velocidad) && cfg.velocidad > 0) ? cfg.velocidad : 8,
      inicio: (Number.isInteger(cfg.inicio) && cfg.inicio >= 0) ? cfg.inicio : 0,
      fin: (Number.isInteger(cfg.fin) && cfg.fin >= 0) ? cfg.fin : 0,
      bucle: cfg.bucle !== false                        // por defecto, en bucle
    };
    if (c.fin < c.inicio) c.fin = c.inicio;
    REG[clave + "/" + estado] = c;
    if (c.recurso) prepararRecurso(c.recurso);          // precarga silenciosa
    return Object.assign({}, c);
  }
  function de(clave, estado) {
    const c = cfgDe(clave, estado);
    return c ? Object.assign({}, c) : null;
  }
  // Fotogramas consultados a BOSQUE_ASSETS (la fuente de verdad de las hojas).
  function fotogramas(clave, estado) {
    const c = cfgDe(clave, estado);
    if (!c || !c.recurso) return null;
    const AS = assets();
    const h = AS ? AS.fotogramas(c.recurso) : null;
    if (!h) return null;
    return { recurso: c.recurso, filas: h.filas, columnas: h.columnas, total: h.total,
             anchoFrame: h.anchoFrame, altoFrame: h.altoFrame,
             inicio: c.inicio, fin: Math.min(c.fin, h.total - 1),
             velocidad: c.velocidad, bucle: c.bucle };
  }
  function prepararRecurso(id) {
    const AS = assets();
    if (!AS || !id) return Promise.resolve(false);
    return AS.imagen(id).then(function (img) {
      if (img) IMGS.set(id, img);
      return !!img;
    }).catch(function () { return false; });            // nunca revienta
  }
  function preparar(clave) {
    const ids = [];
    for (const k in REG) {
      const c = REG[k];
      if (c.recurso && IMGS.has(c.recurso)) continue;
      if (c.recurso && (!clave || k.indexOf(clave + "/") === 0) && ids.indexOf(c.recurso) < 0)
        ids.push(c.recurso);
    }
    return Promise.all(ids.map(prepararRecurso)).then(function (v) { return v; });
  }

  // ============================================================
  //  RELOJ, PAUSA Y LIMPIEZA
  // ============================================================
  function pausar() { pausado = true; return pausado; }
  function reanudar() { pausado = false; return pausado; }
  function enPausa() { return pausado; }
  function reiniciar() {
    // WeakMap no tiene clear(): se sustituye por uno nuevo.
    // (las entidades viejas quedan fuera de la memoria sin mutar nada)
    MEM = new WeakMap();
    for (const k in REG) delete REG[k];
    IMGS.clear();
    pausado = false;
    return true;
  }
  function resumen() {
    let configuradas = 0;
    for (const k in REG) configuradas++;
    return { estados: ESTADOS.length, configuradas: configuradas,
             imagenes: IMGS.size, pausado: pausado, version: VERSION };
  }

  // ============================================================
  //  API PÚBLICA
  // ============================================================
  root.BOSQUE_ANIM = {
    VERSION: VERSION, ESTADOS: ESTADOS, NOMBRES: NOMBRES,
    detectar: detectar, paso: paso, dibujar: dibujar,
    configurar: configurar, de: de, fotogramas: fotogramas, preparar: preparar,
    fijarReloj: fijarReloj, pausar: pausar, reanudar: reanudar, enPausa: enPausa,
    reiniciar: reiniciar, resumen: resumen
  };
})(typeof window !== "undefined" ? window : globalThis);
