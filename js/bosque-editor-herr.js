/* ============================================================
   EDITOR 2.0 — HERRAMIENTAS DE EDICIÓN E HISTORIAL
   ------------------------------------------------------------
   Dos cosas, ambas SIN DOM (se prueban en Node):

   1) HISTORIAL DE COMANDOS: pila con deshacer Y rehacer. Cada
      comando guarda el documento antes/después, así que lo que
      deshace no es solo pintar celdas: mover un objeto, borrarlo,
      cambiarle una propiedad, añadir una fila o importar un mapa
      también se deshacen (y se rehacen).

   2) HERRAMIENTAS puras sobre el terreno (array de símbolos) y
      sobre la lista de objetos: relleno, línea, rectángulo,
      mover/duplicar/borrar/pegar objetos y selección rectangular.

   El editor (bosque-editor.js) es quien las llama y les pone el
   marco (límites, capas bloqueadas, comandos…).
   ============================================================ */
(function (root) {
  "use strict";

  // Nota: en Node (sin window) no se retira, para poder probarlo.
  const hayEditor = typeof location !== "undefined" &&
    /(?:\?|&|#)editor=1(?:&|#|$)/.test(location.search + "&" + location.hash);
  if (typeof window !== "undefined" && !hayEditor) return;

  /* ============================================================
     1. HISTORIAL DE COMANDOS (deshacer + rehacer)
     ============================================================
       sacar() → instantánea del documento
       poner(snap) → la restaura
     ============================================================ */
  function crearHistorial(opc) {
    const limite = opc.limite || 100;
    const pila = [];                       // comandos hechos
    const futuro = [];                     // comandos deshechos (rehacer)
    let trazo = null;                      // { txt, mientras dura un arrastre }

    function mismo(a, b) {
      try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; }
    }

    return {
      // Un trazo (arrastre del ratón) = UN comando
      empezar(txt) { if (trazo) return; trazo = { txt: txt || "edición", antes: opc.sacar() }; },
      cerrar() {
        if (!trazo) return false;
        const cmd = { txt: trazo.txt, antes: trazo.antes, despues: opc.sacar() };
        trazo = null;
        if (mismo(cmd.antes, cmd.despues)) return false;      // no cambió nada
        pila.push(cmd);
        if (pila.length > limite) pila.shift();
        futuro.length = 0;
        return true;
      },
      // Acción suelta: abre, ejecuta y cierra
      ejecutar(txt, fn) {
        this.empezar(txt);
        try { fn(); } finally { this.cerrar(); }
      },
      deshacer() {
        if (trazo) this.cerrar();
        const cmd = pila.pop();
        if (!cmd) return false;
        futuro.push(cmd);
        opc.poner(cmd.antes);
        return true;
      },
      rehacer() {
        const cmd = futuro.pop();
        if (!cmd) return false;
        pila.push(cmd);
        opc.poner(cmd.despues);
        return true;
      },
      puedeDeshacer: () => pila.length > 0 || !!trazo,
      puedeRehacer: () => futuro.length > 0,
      ultimo: () => (pila.length ? pila[pila.length - 1].txt : ""),
      cuantos: () => pila.length,
      limpiar() { pila.length = 0; futuro.length = 0; trazo = null; }
    };
  }

  /* ============================================================
     2. HERRAMIENTAS DE CÉLULA (mutan el terreno y devuelven
        la lista de celdas tocadas para aplicarlas en un comando)
     ============================================================ */

  function dentro(filas, c, f) {
    return f >= 0 && f < filas.length && c >= 0 && c < filas[f].length;
  }

  // Relleno por inundación: celdas del mismo símbolo que la origen.
  // `valida(c,f,ch)` devuelve false si la capa está oculta/bloqueada
  // (entonces esa celda no se pinta ni se atraviesa).
  function rellenar(filas, c, f, ch, valida) {
    if (!dentro(filas, c, f)) return [];
    const objetivo = filas[f][c] || ".";
    if (objetivo === ch) return [];
    const cambios = [], cola = [[c, f]], vistas = new Set();
    while (cola.length) {
      const p = cola.pop(), x = p[0], y = p[1];
      const k = x + "," + y;
      if (vistas.has(k)) continue;
      vistas.add(k);
      if (!dentro(filas, x, y)) continue;
      if ((filas[y][x] || ".") !== objetivo) continue;
      if (valida && !valida(x, y, ch)) continue;
      filas[y][x] = ch;
      cambios.push({ c: x, f: y });
      cola.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    return cambios;
  }

  // Línea de Bresenham entre dos celdas (con relleno opcional del
  // rectángulo que forman, para poder dibujar a la vez).
  function linea(filas, c1, f1, c2, f2, ch, valida) {
    const cambios = [];
    let x = c1, y = f1;
    const dx = Math.abs(c2 - c1), dy = Math.abs(f2 - f1);
    const sx = c1 < c2 ? 1 : -1, sy = f1 < f2 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      if (dentro(filas, x, y) && (!valida || valida(x, y, ch)) &&
          (filas[y][x] || ".") !== ch) {
        filas[y][x] = ch;
        cambios.push({ c: x, f: y });
      }
      if (x === c2 && y === f2) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
    return cambios;
  }

  // Rectángulo: solo el borde o relleno completo.
  function rectangulo(filas, c1, f1, c2, f2, ch, relleno, valida) {
    const a = Math.min(c1, c2), b = Math.max(c1, c2);
    const t = Math.min(f1, f2), u = Math.max(f1, f2);
    const cambios = [];
    function pon(x, y) {
      if (!dentro(filas, x, y)) return;
      if (valida && !valida(x, y, ch)) return;
      if ((filas[y][x] || ".") === ch) return;
      filas[y][x] = ch;
      cambios.push({ c: x, f: y });
    }
    for (let x = a; x <= b; x++) { pon(x, t); pon(x, u); }
    for (let y = t; y <= u; y++) { pon(a, y); pon(b, y); }
    if (relleno) for (let y = t + 1; y < u; y++) for (let x = a + 1; x < b; x++) pon(x, y);
    return cambios;
  }

  /* ============================================================
     3. OBJETOS: mover, borrar, duplicar, pegar, seleccionar
     ------------------------------------------------------------
     Ojo: estas funciones tocan el terreno Y la lista de objetos a
     la vez (la ID del objeto se conserva al mover). Después el
     editor llama a NIV.derivarObjetos para cuadrar el resto.
     ============================================================ */

  function celdaLibre(filas, c, f) {
    return dentro(filas, c, f) && (filas[f][c] || ".") === ".";
  }

  // Devuelve la primera celda libre en espiral alrededor de (c,f)
  function buscarLibre(filas, c, f, radio) {
    radio = radio || 6;
    if (celdaLibre(filas, c, f)) return { c, f };
    for (let r = 1; r <= radio; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;   // solo el borde
          if (celdaLibre(filas, c + dx, f + dy)) return { c: c + dx, f: f + dy };
        }
      }
    }
    return null;
  }

  /* --- FASE 2.9: apilado en celdas ocupadas --------------------
     Mover, duplicar o pegar en una celda que YA tiene objetos ya
     no falla: el objeto pasa a ser un EXTRA (con su ID propia y su
     `orden` visual encima de lo que había). El carácter de la celda
     no cambia, así que la lógica del sitio (colisión, recogida…)
     sigue mandando el de siempre. Si el que se va era la BASE de su
     celda, manda el extra de mayor orden (o "." si no queda nadie). */

  // El extra que debe mandar si la base se va (mayor `orden`)
  function promoverBase(filas, objetos, c, f, sin) {
    const resto = (objetos || []).filter((o) => o !== sin && o.col === c && o.fila === f);
    if (!resto.length) { filas[f][c] = "."; return; }
    const promo = resto.reduce((m, o) => ((o.orden || 0) > (m.orden || 0) ? o : m));
    filas[f][c] = promo.simbolo;
    if (resto.length === 1 && promo.orden !== undefined) delete promo.orden;
  }

  // ¿La base de la celda (c,f) es este objeto?
  function esBaseEn(filas, obj) {
    const fila = filas[obj.fila];
    return !!fila && (fila[obj.col] || ".") === obj.simbolo;
  }

  // Pone `obj` en (c,f) sin pisar a nadie: si la celda está libre
  // manda el carácter (como siempre); si está ocupada queda como extra.
  function colocarObjeto(filas, objetos, obj, c, f) {
    const libra = (filas[f][c] || ".") === ".";
    obj.col = c; obj.fila = f;                            // la ID sigue viva
    if (libra) {
      filas[f][c] = obj.simbolo;
      if (obj.orden !== undefined) delete obj.orden;      // celda de un solo objeto
      return;
    }
    const encima = (objetos || []).reduce((m, o) =>
      (o !== obj && o.col === c && o.fila === f) ? Math.max(m, o.orden || 0) : m, 0);
    obj.orden = encima + 1;                               // FASE 2.9: queda ENCIMA
  }

  function moverObjeto(filas, objetos, obj, c, f) {
    if (!obj || !dentro(filas, c, f)) return false;
    if (obj.col === c && obj.fila === f) return false;
    if (!dentro(filas, obj.col, obj.fila)) return false;
    const oc = obj.col, of = obj.fila;
    const eraBase = esBaseEn(filas, obj);
    if (eraBase) promoverBase(filas, objetos, oc, of, obj);   // la celda origen no se queda sin mando
    colocarObjeto(filas, objetos, obj, c, f);
    return true;
  }

  function borrarObjeto(filas, objetos, obj) {
    if (!obj || !dentro(filas, obj.col, obj.fila)) return false;
    const i = objetos.indexOf(obj);
    if (i < 0) return false;                             // no está en la lista
    const eraBase = esBaseEn(filas, obj);
    const c = obj.col, f = obj.fila;
    objetos.splice(i, 1);
    if (eraBase) promoverBase(filas, objetos, c, f);      // alguien sigue mandando (o ".")
    return true;
  }

  // Duplica en la primera celda libre alrededor (nueva ID). Con
  // destino explícito ya NO hace falta que esté libre: apila.
  function duplicarObjeto(filas, objetos, obj, c, f) {
    if (!obj) return null;
    const pos = (c === undefined) ? buscarLibre(filas, obj.col, obj.fila) : { c, f };
    if (!pos || !dentro(filas, pos.c, pos.f)) return null;
    const libre = celdaLibre(filas, pos.c, pos.f);
    if (c === undefined && !libre) return null;           // sin destino: solo hueco real
    const maxN = objetos.reduce((m, o) => {
      const mt = /^([a-z]+)-(\d+)$/.exec(o.id || "");
      return mt && mt[1] === obj.tipo ? Math.max(m, Number(mt[2])) : m;
    }, 0);
    const nuevo = {
      id: obj.tipo + "-" + String(maxN + 1).padStart(3, "0"),
      tipo: obj.tipo, simbolo: obj.simbolo, col: pos.c, fila: pos.f,
      propiedades: Object.assign({}, obj.propiedades || {})
    };
    objetos.push(nuevo);
    if (libre) {
      filas[pos.f][pos.c] = nuevo.simbolo;
      if (nuevo.orden !== undefined) delete nuevo.orden;
    } else {
      const encima = objetos.reduce((m, o) =>
        (o !== nuevo && o.col === pos.c && o.fila === pos.f) ? Math.max(m, o.orden || 0) : m, 0);
      nuevo.orden = encima + 1;                           // FASE 2.9: copia apilada
    }
    return nuevo;
  }

  // Pega una copia de portapapeles en (c,f): copias con IDs nuevas.
  // FASE 2.9: las celdas ocupadas ya no se saltan: se apilan.
  // FASE 2.17: `valida(nc,nf,obj)` opcional (p.ej. capa oculta/bloqueada).
  function pegarObjetos(filas, objetos, lista, c, f, valida) {
    if (!Array.isArray(lista) || !lista.length) return [];
    const puestos = [];
    for (let i = 0; i < lista.length; i++) {
      const o = lista[i];
      const dc = o.col - lista[0].col, df = o.fila - lista[0].fila;
      const nc = c + dc, nf = f + df;
      if (!dentro(filas, nc, nf)) continue;
      if (valida && !valida(nc, nf, o)) continue;
      const nuevo = duplicarObjeto(filas, objetos, o, nc, nf);
      if (nuevo) puestos.push(nuevo);
    }
    return puestos;
  }

  // Selección rectangular de objetos (para mover varios a la vez)
  function seleccionarRect(objetos, c1, f1, c2, f2) {
    const a = Math.min(c1, c2), b = Math.max(c1, c2);
    const t = Math.min(f1, f2), u = Math.max(f1, f2);
    return (objetos || []).filter((o) => o.col >= a && o.col <= b && o.fila >= t && o.fila <= u);
  }

  // Mueve varios a la vez (desplazamiento uniforme)
  function moverVarios(filas, objetos, lista, dc, df) {
    if (!lista.length || (!dc && !df)) return false;
    // ¿ cabe todo? (sin pisar celdas ocupadas por lo que NO se mueve )
    const moviendo = new Set(lista.map((o) => o.col + "," + o.fila));
    for (const o of lista) {
      const nc = o.col + dc, nf = o.fila + df;
      if (!dentro(filas, nc, nf)) return false;
      const ocupada = (filas[nf][nc] || ".") !== "." && !moviendo.has(nc + "," + nf);
      if (ocupada) return false;
    }
    // Primero limpiar, después poner (para no pisarse entre ellos)
    for (const o of lista) filas[o.fila][o.col] = ".";
    for (const o of lista) { o.col += dc; o.fila += df; filas[o.fila][o.col] = o.simbolo; }
    return true;
  }

  root.ED_HERR = {
    crearHistorial,
    dentro, celdaLibre, buscarLibre,
    rellenar, linea, rectangulo,
    moverObjeto, borrarObjeto, duplicarObjeto, pegarObjetos,
    seleccionarRect, moverVarios
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.ED_HERR;
})(typeof window !== "undefined" ? window : globalThis);
