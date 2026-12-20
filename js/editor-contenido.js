/* ============================================================
   EDITOR DE TEXTOS, FOTOS Y SORPRESAS — opción 1
   ------------------------------------------------------------
   Se abre en la propia página con:  index.html?editar=1
   (sin ese parámetro este archivo no toca absolutamente nada).

   Para qué sirve: cambiar con formulario lo que dice la página —
   títulos, frases, los mensajes de las sorpresas, el pie de las
   fotos, los textos de "Nuestro Bosque"… — sin abrir config.js.
   También permite añadir fotos (y recuerdos de la línea de tiempo).

   Cada cambio se aplica en el acto y se guarda en este navegador
   (clave ediciones-v1). Para que la web subida los lleve, usa
   «⬇ Exportar ediciones.js» y guarda el archivo en la carpeta
   (sustituye al ediciones.js que ya está ahí): js/aplicar-ediciones.js
   lo leerá antes de pintar nada.

   «✕ Salir y ver» recarga la página sin el parámetro para que
   veas el resultado con tus cambios.
   ============================================================ */
(function () {
  "use strict";

  // Sin ?editar=1 este archivo se retira sin crear nada.
  // Igual que el editor de niveles: se acepta en la consulta o dentro
  // del ancla (#seccion?editar=1) y también lo lleva el botón ✎.
  if (!/(?:\?|&|#)editar=1(?:&|#|$)/.test(location.search + "&" + location.hash)) return;

  const CFG = window.CONFIG;
  const ED = window.EDICIONES_APP;          // creado por js/aplicar-ediciones.js
  if (!CFG || !ED || !document.body) return;

  // Lo editado en este navegador: { "ruta.de.config": valor }
  // Para listas completas (fotos, historia…) se guarda la lista entera.
  let map = ED.leer();

  let panel, cuerpo, busca, cuadroExp, cuadroImp;

  // ------------------------------------------------------------
  // FASE 2.11.2 — EDITOR DE TEXTO AVANZADO
  // ------------------------------------------------------------
  // El VALOR de cada campo sigue siendo un texto plano (igual que
  // siempre); el formato (negrita, cursiva, subrayado, tamaño,
  // fuente, color, alineación e imágenes) vive en la clave lateral
  // `__formato` del mismo mapa, que es lo que se guarda, se
  // exporta y se importa. Nada de HTML: el motor lo pinta con
  // nodos reales (js/aplicar-ediciones.js → EDICIONES_APP.pintar).
  let barra, previa, emojisCaja, imgsCaja, ctrlsCaja, notaRico;
  let selTam, selFam, selCopia, selAssets, inColor, btnAsset;
  let activo = null;                  // { ruta, el } campo de texto en uso
  let sel = { d: 0, h: 0 };           // última selección conocida

  const EMOJIS = [
    "😀", "😁", "😂", "🥰", "😍", "😘", "😎", "🤩", "🥳", "😇",
    "🙂", "😉", "😊", "🤔", "😅", "😴", "🤗", "👍", "👏", "🙌",
    "💪", "🙏", "✌️", "👌", "❤️", "🧡", "💛", "💚", "💙", "💜",
    "🤍", "💖", "💕", "💞", "💓", "🌹", "🌸", "🍀", "🌞", "🌙",
    "⭐", "🌟", "✨", "🔥", "🎉", "🎁", "🎂", "🎵", "📸", "📖",
    "🏡", "🌈", "☁️", "⚡", "🧸", "🦋", "🐞", "🌷", "🌺", "💌"
  ];

  // ------------------------------------------------------------
  // Rutas y guardado
  // ------------------------------------------------------------
  function idDe(ruta) { return "ed-c-" + ruta.replace(/\./g, "_"); }

  /* "fotos.2.titulo" → "fotos" si esa ruta cae dentro de una lista */
  function raizDe(ruta) {
    const partes = ruta.split(".");
    for (let i = partes.length - 1; i > 0; i--) {
      const posible = partes.slice(0, i).join(".");
      if (Array.isArray(ED.obtener(posible))) return posible;
    }
    return null;
  }

  function guardar() { ED.guardar(map); }

  /* Guarda un cambio: lo aplica en config YA y lo anota para exportar */
  function cambiar(ruta, valor) {
    ED.poner(ruta, valor);
    const raiz = raizDe(ruta);
    if (raiz) {
      for (const k in map) if (k !== raiz && k.indexOf(raiz + ".") === 0) delete map[k];
      map[raiz] = ED.obtener(raiz);          // la lista entera, tal como está ahora
    } else {
      map[ruta] = valor;
    }
    guardar();
  }

  /* Tras añadir o quitar un elemento de una lista */
  function senalarLista(raiz) {
    for (const k in map) if (k !== raiz && k.indexOf(raiz + ".") === 0) delete map[k];
    map[raiz] = ED.obtener(raiz);
    guardar();
  }

  /* "true"/números/JSON → su tipo; el resto sigue siendo texto */
  function interpretar(t) {
    const s = String(t).trim();
    if (s === "true") return true;
    if (s === "false") return false;
    if ((s[0] === "[" && s[s.length - 1] === "]") || (s[0] === "{" && s[s.length - 1] === "}")) {
      try { return JSON.parse(s); } catch (e) { return t; }
    }
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    return t;
  }

  // ============================================================
  //  FASE 2.11.2 — formato: rangos con offsets + imágenes
  // ============================================================
  function valorDe(ruta) { const v = ED.obtener(ruta); return v == null ? "" : String(v); }

  /* Copia editable del formato de una ruta */
  function fmtDe(ruta) {
    const f = (map.__formato && map.__formato[ruta]) || {};
    const out = { rangos: [], imgs: [], alin: f.alin || "" };
    (f.rangos || []).forEach((r) => out.rangos.push(Object.assign({}, r)));
    (f.imgs || []).forEach((i) => out.imgs.push(Object.assign({}, i)));
    return out;
  }

  /* Guarda el formato en el MISMO mapa que el texto: así se
     conserva al guardar, al cargar, al exportar y al importar. */
  function guardarFmt(ruta, f) {
    if (!map.__formato) map.__formato = {};
    const hay = (f.rangos && f.rangos.length) || (f.imgs && f.imgs.length) || f.alin;
    if (hay) map.__formato[ruta] = f; else delete map.__formato[ruta];
    guardar();
    refrescar();
  }

  /* Selección actual: sin selección seleccionado = el texto entero */
  function rangoActual() {
    if (!activo) return null;
    const txt = valorDe(activo.ruta);
    let d = sel.d, h = sel.h;
    if (d > h) { const t = d; d = h; h = t; }
    if (d === h) { d = 0; h = txt.length; }
    if (h <= d || h > txt.length) return null;
    return { d: d, h: h };
  }

  function capturarSel() {
    if (!activo) return;
    try { sel = { d: activo.el.selectionStart || 0, h: activo.el.selectionEnd || 0 }; }
    catch (e) { sel = { d: 0, h: 0 }; }
  }

  function activar(ruta, elCampo) { activo = { ruta: ruta, el: elCampo }; capturarSel(); refrescar(); }

  function estilosEn(f, pos) {
    let out = null;
    f.rangos.forEach((r) => {
      if (pos >= r.d && pos < r.h) {
        if (!out) out = {};
        if (r.b) out.b = true;
        if (r.i) out.i = true;
        if (r.u) out.u = true;
        if (r.sz) out.sz = r.sz;
        if (r.fam) out.fam = r.fam;
        if (r.col) out.col = r.col;
      }
    });
    return out;
  }

  /* ¿Toda la selección tiene ya ese estilo? */
  function todoIgual(f, d, h, clave, valor) {
    const esBool = clave === "b" || clave === "i" || clave === "u";
    for (let p = d; p < h; p++) {
      const s = estilosEn(f, p);
      const v = s ? s[clave] : undefined;
      if (esBool) { if (!!v !== !!valor) return false; }
      else if (v !== valor) return false;
    }
    return true;
  }

  function todoActivo(clave) {
    const rg = rangoActual();
    if (!rg) return false;
    return todoIgual(fmtDe(activo.ruta), rg.d, rg.h, clave, true);
  }

  /* Aplica `cambios` a [d,h) troceando por los límites existentes:
     así cada trocito conserva SU estilo y solo cambia lo pedido. */
  function aplicarRango(f, d, h, cambios) {
    const cortes = [d, h];
    f.rangos.forEach((r) => {
      if (r.d > d && r.d < h) cortes.push(r.d);
      if (r.h > d && r.h < h) cortes.push(r.h);
    });
    const unicos = Array.from(new Set(cortes)).sort((a, b) => a - b);
    const nuevos = [];
    f.rangos.forEach((r) => {
      if (r.h <= d || r.d >= h) { nuevos.push(r); return; }
      if (r.d < d) nuevos.push(Object.assign({}, r, { h: d }));
      if (r.h > h) nuevos.push(Object.assign({}, r, { d: h }));
    });
    const limpia = (o) => {
      Object.keys(o).forEach((k) => {
        const v = o[k];
        if (v === null || v === undefined || v === "" || v === false) delete o[k];
      });
      return o;
    };
    for (let k = 0; k < unicos.length - 1; k++) {
      const a = unicos[k], b = unicos[k + 1];
      if (b <= a) continue;
      const base = {};
      f.rangos.forEach((r) => { if (a >= r.d && a < r.h) Object.assign(base, r); });
      delete base.d; delete base.h;
      limpia(base);
      Object.assign(base, cambios);
      if (Object.keys(limpia(base)).length) nuevos.push(Object.assign({ d: a, h: b }, base));
    }
    f.rangos = nuevos.filter((r) => r.h > r.d).slice(0, 200);
    return f;
  }

  /* Negrita / cursiva / subrayado / tamaño / fuente / color */
  function aplicar(clave, valor) {
    if (!activo) return false;
    const rg = rangoActual();
    if (!rg) return false;
    const f = fmtDe(activo.ruta);
    const esBool = clave === "b" || clave === "i" || clave === "u";
    let cambios;
    if (esBool) {
      if (todoIgual(f, rg.d, rg.h, clave, !!valor)) return false;
      cambios = {}; cambios[clave] = !!valor;
    } else if (!valor) {
      if (todoIgual(f, rg.d, rg.h, clave, undefined)) return false;
      cambios = {}; cambios[clave] = null;
    } else {
      if (todoIgual(f, rg.d, rg.h, clave, valor)) return false;
      cambios = {}; cambios[clave] = valor;
    }
    aplicarRango(f, rg.d, rg.h, cambios);
    guardarFmt(activo.ruta, f);
    return true;
  }

  /* Alineación del bloque (izquierda / centro / derecha) */
  function alinear(v) {
    if (!activo || !(v === "izq" || v === "cen" || v === "der")) return false;
    const f = fmtDe(activo.ruta);
    f.alin = f.alin === v ? "" : v;
    guardarFmt(activo.ruta, f);
    return true;
  }

  /* Inserta texto (emoji) en el cursor y recorre los rangos */
  function insertarTexto(t) {
    if (!activo || typeof t !== "string" || !t) return false;
    let d = sel.d, h = sel.h;
    if (d > h) { const x = d; d = h; h = x; }
    const ruta = activo.ruta;
    const el2 = activo.el;
    const antes = el2.value;
    if (h > antes.length) { d = h = antes.length; }
    const L = t.length;
    const desp = L - (h - d);
    const f = fmtDe(ruta);
    const rangos = [];
    f.rangos.forEach((r) => {
      if (r.h <= d) { rangos.push(r); return; }
      if (r.d >= h) { rangos.push(Object.assign({}, r, { d: r.d + desp, h: r.h + desp })); return; }
      if (r.d < d) rangos.push(Object.assign({}, r, { h: d }));
      if (r.h > h) rangos.push(Object.assign({}, r, { d: h + desp, h: r.h + desp }));
    });
    f.rangos = rangos.filter((r) => r.h > r.d);
    const nuevo = antes.slice(0, d) + t + antes.slice(h);
    el2.value = nuevo;
    cambiar(ruta, nuevo);
    sel = { d: d + L, h: d + L };
    try { el2.focus(); el2.setSelectionRange(d + L, d + L); } catch (e) { /* nada */ }
    guardarFmt(ruta, f);
    return true;
  }

  function insertarImagen(img) {
    if (!activo) return false;
    const limpio = ED.normalizarImagen(img);
    if (!limpio) return false;
    const f = fmtDe(activo.ruta);
    if (f.imgs.length >= 12) return false;
    f.imgs.push(limpio);
    guardarFmt(activo.ruta, f);
    return true;
  }

  function quitarImagen(i) {
    if (!activo) return false;
    const f = fmtDe(activo.ruta);
    if (i < 0 || i >= f.imgs.length) return false;
    f.imgs.splice(i, 1);
    guardarFmt(activo.ruta, f);
    return true;
  }

  /* Tamaño, alineación y posición de una imagen ya insertada */
  function ajustarImagen(i, k, v) {
    if (!activo) return false;
    const f = fmtDe(activo.ruta);
    if (i < 0 || i >= f.imgs.length) return false;
    const im = Object.assign({}, f.imgs[i]);
    im[k] = v;
    const limpio = ED.normalizarImagen(im);
    if (!limpio) return false;
    f.imgs[i] = limpio;
    guardarFmt(activo.ruta, f);
    return true;
  }

  /* ⧉ Copiar el formato de un texto a otro (conservarlo al duplicar) */
  function duplicarFormato(destino) {
    if (!activo || !destino || destino === activo.ruta) return false;
    const f = fmtDe(activo.ruta);
    const n = ED.normalizarFormato({ rangos: f.rangos, alin: f.alin, imgs: f.imgs },
                                   valorDe(destino).length);
    if (!map.__formato) map.__formato = {};
    if (n) map.__formato[destino] = n; else delete map.__formato[destino];
    guardar();
    refrescar();
    return true;
  }

  // ------------------------------------------------------------
  //  Refrescos de la barra, la vista previa y las imágenes
  // ------------------------------------------------------------
  function refrescarBarra() {
    if (!barra) return;
    barra.classList.toggle("sin-campo", !activo);
    const rg = activo ? rangoActual() : null;
    const f = activo ? fmtDe(activo.ruta) : null;
    [["b", "ed2-r-negrita"], ["i", "ed2-r-cursiva"], ["u", "ed2-r-subrayado"]].forEach((x) => {
      const btn = document.getElementById(x[1]);
      if (!btn) return;
      const on = !!(rg && todoIgual(f, rg.d, rg.h, x[0], true));
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (selTam) selTam.value = "";
    if (selFam) selFam.value = "";
    if (selAssets) refrescarAssets();
    if (notaRico) notaRico.textContent = activo
      ? "Editando el formato de: " + activo.ruta
      : "Elige un texto del listado para darle formato (se guarda con él).";
  }

  function refrescarPreview() {
    if (!previa) return;
    if (!activo) {
      previa.style.textAlign = "";
      previa.textContent = "Vista previa: elige un texto del listado.";
      return;
    }
    const EDA = window.EDICIONES_APP;
    const ok = EDA && EDA.pintar && EDA.pintar(previa, activo.ruta);
    if (!ok) { previa.style.textAlign = ""; previa.textContent = valorDe(activo.ruta); }
  }

  function campoNum(titulo, val, cb) {
    const n = document.createElement("input");
    n.type = "number"; n.className = "ed2-num";
    n.value = String(val); n.title = titulo;
    n.setAttribute("aria-label", titulo);
    n.addEventListener("change", () => cb(Number(n.value)));
    return n;
  }

  function refrescarImagenes() {
    if (!ctrlsCaja) return;
    ctrlsCaja.textContent = "";
    const f = activo ? fmtDe(activo.ruta) : null;
    if (!f || !f.imgs.length) { ctrlsCaja.hidden = true; return; }
    ctrlsCaja.hidden = false;
    f.imgs.forEach((im, i) => {
      const fila = document.createElement("div");
      fila.className = "ed2-img-fila";
      const thumb = document.createElement("img");
      thumb.className = "ed2-img-mini";
      thumb.alt = im.alt || "imagen insertada";
      if (im.src.slice(0, 11) === "data:image/") thumb.src = im.src;
      fila.appendChild(thumb);
      fila.appendChild(campoNum("Ancho (px)", im.w, (v) => ajustarImagen(i, "w", v)));
      fila.appendChild(campoNum("Alto (px)", im.h, (v) => ajustarImagen(i, "h", v)));
      const selA = document.createElement("select");
      selA.className = "ed2-sel";
      selA.title = "Alineación de la imagen";
      selA.setAttribute("aria-label", "Alineación de la imagen " + (i + 1));
      [["izq", "Izquierda"], ["cen", "Centro"], ["der", "Derecha"]].forEach((x) => {
        selA.appendChild(new Option(x[1], x[0]));
      });
      selA.value = im.alin;
      selA.addEventListener("change", () => ajustarImagen(i, "alin", selA.value));
      fila.appendChild(selA);
      fila.appendChild(campoNum("Desplazamiento horizontal (px)", im.x, (v) => ajustarImagen(i, "x", v)));
      fila.appendChild(campoNum("Desplazamiento vertical (px)", im.y, (v) => ajustarImagen(i, "y", v)));
      const quitar = document.createElement("button");
      quitar.type = "button";
      quitar.className = "ed2-mini rojo";
      quitar.textContent = "Quitar";
      quitar.title = "Quitar esta imagen";
      quitar.addEventListener("click", () => quitarImagen(i));
      fila.appendChild(quitar);
      ctrlsCaja.appendChild(fila);
    });
  }

  function refrescarRutas() {
    if (!selCopia || !cuerpo) return;
    const actual = selCopia.value;
    selCopia.textContent = "";
    selCopia.appendChild(new Option("Elegir texto…", ""));
    const vistas = new Set();
    cuerpo.querySelectorAll(".ed2-campo").forEach((c) => {
      const r = c.dataset.ruta;
      if (!r || vistas.has(r) || typeof ED.obtener(r) !== "string") return;
      vistas.add(r);
      selCopia.appendChild(new Option(r, r));
    });
    if (actual) selCopia.value = actual;
  }

  function refrescarAssets() {
    if (!selAssets) return;
    const A = window.BOSQUE_ASSETS;
    const lista = (A && typeof A.lista === "function") ? (A.lista() || []) : [];
    const actual = selAssets.value;
    selAssets.textContent = "";
    if (!lista.length) {
      selAssets.appendChild(new Option("Aún no hay recursos (importa uno)", ""));
      if (btnAsset) btnAsset.disabled = true;
    } else {
      lista.forEach((m) => selAssets.appendChild(new Option(m.nombre || m.id, m.id)));
      if (btnAsset) btnAsset.disabled = false;
      if (actual && lista.some((m) => m.id === actual)) selAssets.value = actual;
    }
  }

  function refrescar() {
    refrescarBarra();
    refrescarPreview();
    refrescarImagenes();
  }

  // ------------------------------------------------------------
  // Construcción del formulario
  // ------------------------------------------------------------
  function grupo(titulo) {
    const g = document.createElement("section");
    g.className = "ed2-grupo";
    const h = document.createElement("h3");
    h.textContent = titulo;
    g.appendChild(h);
    cuerpo.appendChild(g);
    return g;
  }

  function campo(padre, ruta, etiqueta, area) {
    const val = ED.obtener(ruta);
    const wrap = document.createElement("div");
    wrap.className = "ed2-campo";
    wrap.dataset.ruta = ruta;
    const lab = document.createElement("label");
    lab.htmlFor = idDe(ruta);
    lab.textContent = etiqueta;
    const inp = document.createElement(area ? "textarea" : "input");
    inp.id = idDe(ruta);
    if (!area) inp.type = "text";
    inp.value = val == null ? "" : String(val);
    inp.addEventListener("input", () => cambiar(ruta, inp.value));
    wrap.appendChild(lab);
    wrap.appendChild(inp);
    padre.appendChild(wrap);
    return wrap;
  }

  /* Una lista editable: un bloque por elemento con sus campos */
  function grupoLista(raiz, titulo, campos, nuevo) {
    const g = grupo(titulo);
    const lista = ED.obtener(raiz) || [];
    lista.forEach((it, i) => {
      const bloque = document.createElement("div");
      bloque.className = "ed2-item";
      const cab = document.createElement("div");
      cab.className = "ed2-item-cab";
      cab.textContent = it.titulo || it.nombre || it.archivo || (raiz + " #" + (i + 1));
      const quitar = document.createElement("button");
      quitar.type = "button";
      quitar.className = "ed2-mini rojo";
      quitar.textContent = "Quitar";
      quitar.title = "Quitar este elemento de la lista";
      quitar.addEventListener("click", () => {
        const arr = ED.obtener(raiz);
        if (Array.isArray(arr)) { arr.splice(i, 1); senalarLista(raiz); pintarTodo(); }
      });
      cab.appendChild(quitar);
      bloque.appendChild(cab);
      campos.forEach((c) => campo(bloque, raiz + "." + i + "." + c.r, c.n, c.area));
      g.appendChild(bloque);
    });
    if (nuevo) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ed2-mini";
      b.id = "ed2-anadir-" + raiz;                 // identificador estable para las pruebas
      b.textContent = nuevo.txt;
      b.addEventListener("click", () => {
        const arr = ED.obtener(raiz);
        if (Array.isArray(arr)) { arr.push(nuevo.item()); senalarLista(raiz); pintarTodo(); }
      });
      g.appendChild(b);
    }
    return g;
  }

  // Textos sueltos de config.js que se editan con formulario
  const GRUPOS = [
    { t: "Portada y frases", campos: [
      { r: "titulo", n: "Título de la página" },
      { r: "subtitulo", n: "Subtítulo" },
      { r: "frase", n: "Frase de la línea de tiempo", area: true },
      { r: "mensajeRompecabezas", n: "Mensaje al terminar el rompecabezas", area: true },
      { r: "mensajeFinal", n: "Mensaje del minijuego del mundo", area: true },
      { r: "mensajeSorpresaFinal", n: "Mensaje de sorpresas completadas", area: true }
    ] },
    { t: "Vosotros dos", campos: [
      { r: "personas.el.nombre", n: "Nombre de Él" },
      { r: "personas.ella.nombre", n: "Nombre de Ella" },
      { r: "personas.ella.apodo", n: "Apodo de Ella" }
    ] },
    { t: "Juntos de Aventura", campos: [
      { r: "bosque.textos.empezar", n: "Texto del botón de empezar" },
      { r: "bosque.textos.proximamente", n: "Nota de la lista (faltan niveles)", area: true },
      { r: "bosque.textos.jefeLibre", n: "Nota de la lista (jefe abierto)", area: true },
      { r: "bosque.textos.sinRecord", n: "Nota de la tabla sin récords", area: true }
    ] }
  ];

  function pintarTodo() {
    cuerpo.innerHTML = "";
    activo = null;                        // FASE 2.11.2: se reconstruye todo
    sel = { d: 0, h: 0 };

    GRUPOS.forEach((gr) => {
      const g = grupo(gr.t);
      gr.campos.forEach((c) => campo(g, c.r, c.n, c.area));
    });

    // Mensajes de las sorpresas: se pintan todas las claves que haya en config
    const st = CFG.sorpresasTextos || {};
    const gs = grupo("Sorpresas (lo que dicen)");
    Object.keys(st).forEach((k) => campo(gs, "sorpresasTextos." + k, k, false));
    // Recompensas: el premio de la vida real de cada logro (mismas claves).
    const sp = CFG.sorpresasPremios || {};
    const gsp = grupo("Recompensas (premio de la vida real)");
    Object.keys(sp).forEach((k) => campo(gsp, "sorpresasPremios." + k, k, false));

    // Fotos del álbum (añadir / quitar / editar pie)
    grupoLista("fotos", "Fotos del álbum", [
      { r: "archivo", n: "Archivo (nombre dentro de imagenes/fotos/)" },
      { r: "titulo", n: "Pie de foto" },
      { r: "alt", n: "Descripción para lectores de pantalla" }
    ], { txt: "＋ Añadir foto", item: () => ({
      archivo: "nueva-foto", w: 800, h: 800, titulo: "Nueva foto", fecha: "", descripcion: "", alt: ""
    }) });

    // Línea de tiempo
    grupoLista("historia", "Línea de tiempo", [
      { r: "fecha", n: "Fecha (AAAA-MM-DD)" },
      { r: "hora", n: "Hora" },
      { r: "titulo", n: "Título" },
      { r: "texto", n: "Texto", area: true }
    ], { txt: "＋ Añadir recuerdo", item: () => ({
      fecha: "", hora: "", titulo: "Nuevo recuerdo", texto: "", foto: ""
    }) });

    // Cartas (sin «añadir»: llevan código de desbloqueo, se tocan en config.js)
    const gc = grupoLista("cartas", "Cartas para ti", [
      { r: "titulo", n: "Título" },
      { r: "texto", n: "Texto", area: true }
    ], null);
    const notaC = document.createElement("p");
    notaC.className = "ed2-nota";
    notaC.textContent = "Para añadir cartas nuevas, toca config.js: cada una lleva su código de desbloqueo.";
    gc.appendChild(notaC);

    // Música
    grupoLista("canciones", "Música", [
      { r: "nombre", n: "Nombre" },
      { r: "autor", n: "Autor" },
      { r: "archivo", n: "Archivo (nombre dentro de musica/)" }
    ], { txt: "＋ Añadir canción", item: () => ({
      nombre: "Nueva canción", autor: "", archivo: "", enlace: ""
    }) });

    // Ruta libre: cualquier otro texto de config.js (quiz, tesoro, citas…)
    const gl = grupo("Ruta libre (lo que no esté arriba)");
    const fRuta = document.createElement("input");
    fRuta.type = "text"; fRuta.id = "ed2-libre-ruta"; fRuta.placeholder = "ruta, p. ej. quiz.titulo";
    const fVal = document.createElement("input");
    fVal.type = "text"; fVal.id = "ed2-libre-valor"; fVal.placeholder = "nuevo valor (acepta números y listas JSON)";
    const bApl = document.createElement("button");
    bApl.type = "button"; bApl.className = "ed2-mini"; bApl.id = "ed2-libre-aplicar"; bApl.textContent = "Aplicar";
    bApl.addEventListener("click", () => {
      const r = fRuta.value.trim();
      if (!r) return;
      const antes = ED.obtener(r);
      if (antes === undefined) {
        // ruta nueva: se anota igual (se aplica al cargar y en el export)
        ED.poner(r, interpretar(fVal.value));
        map[r] = ED.obtener(r); guardar();
      } else {
        cambiar(r, interpretar(fVal.value));
      }
      fVal.value = String(ED.obtener(r) == null ? "" : ED.obtener(r));
    });
    gl.appendChild(fRuta); gl.appendChild(fVal); gl.appendChild(bApl);

    filtrar();
    refrescarRutas();                     // FASE 2.11.2
    refrescar();
  }

  // ------------------------------------------------------------
  // Búsqueda (filtra los campos por texto o por ruta)
  // ------------------------------------------------------------
  function filtrar() {
    const q = (busca.value || "").toLowerCase().trim();
    cuerpo.querySelectorAll(".ed2-campo").forEach((c) => {
      const t = (c.textContent + " " + (c.dataset.ruta || "")).toLowerCase();
      c.style.display = !q || t.indexOf(q) >= 0 ? "" : "none";
    });
  }

  // ------------------------------------------------------------
  // Exportar / importar / restablecer / salir
  // ------------------------------------------------------------
  function contenidoExport() {
    // FASE 2.11.2: si un texto solo lleva formato (su valor no ha
    // cambiado), se le añade también su valor ACTUAL: así el
    // ediciones.js exportado es autocontenido (texto + formato).
    if (map.__formato) {
      Object.keys(map.__formato).forEach((r) => {
        if (!Object.prototype.hasOwnProperty.call(map, r)) {
          const v = ED.obtener(r);
          if (typeof v === "string") map[r] = v;
        }
      });
    }
    const limpio = JSON.parse(JSON.stringify(map));
    return "/* Generado por el editor de textos (?editar=1).\n" +
           "   Pega este contenido en ediciones.js de la carpeta y la web\n" +
           "   llevará tus textos sin tocar config.js. */\n" +
           "window.EDICIONES = " + JSON.stringify(limpio, null, 2) + ";\n";
  }

  function exportar() {
    const txt = contenidoExport();
    cuadroExp.hidden = false;
    cuadroExp.value = txt;
    cuadroExp.focus();
    cuadroExp.select();
    try { document.execCommand("copy"); } catch (e) { /* sin portapapeles */ }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).catch(() => {});    // puede fallar en file://
    }
    try {                                                   // y lo descarga por si acaso
      const blob = new Blob([txt], { type: "text/javascript" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "ediciones.js";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { /* queda el cuadro para copiarlo a mano */ }
  }

  /* Acepta JSON suelto o el archivo completo «window.EDICIONES = {…};» */
  function importarTxt(txt) {
    txt = (txt || "").trim();
    if (!txt) return false;
    const a = txt.indexOf("{"), b = txt.lastIndexOf("}");
    if (a >= 0 && b > a) txt = txt.slice(a, b + 1);
    let obj = null;
    try { obj = JSON.parse(txt); } catch (e) { return false; }
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
    map = {};
    for (const r in obj) {
      // FASE 2.11.2: "__formato" es lateral (no es un texto de config)
      if (String(r).slice(0, 2) !== "__") ED.poner(r, obj[r]);
      map[r] = obj[r];
    }
    ED.guardar(map);
    location.reload();
    return true;
  }

  function restablecer() {
    const seguro = window.confirm("¿Borrar TODAS las ediciones guardadas en este navegador y volver a config.js?");
    if (!seguro) return false;
    ED.borrar();
    location.reload();
    return true;
  }

  // ------------------------------------------------------------
  // DOM y estilos
  // ------------------------------------------------------------
  function estilos() {
    const s = document.createElement("style");
    s.id = "ed2-estilos";
    s.textContent = [
      ".ed2-panel{position:fixed;top:0;right:0;bottom:0;width:368px;z-index:900;background:rgba(14,16,26,.97);",
      "  border-left:1px solid #333a58;display:flex;flex-direction:column;color:#e8eaf2;",
      "  font-family:system-ui,Segoe UI,sans-serif;box-shadow:-8px 0 24px rgba(0,0,0,.45);}",
      ".ed2-cab{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid #333a58;}",
      ".ed2-tit{font-weight:800;color:#ffd23f;flex:1;}",
      ".ed2-busca{padding:8px 12px;border-bottom:1px solid #333a58;}",
      ".ed2-busca input{width:100%;box-sizing:border-box;padding:7px 9px;border-radius:8px;background:#1b1f33;",
      "  color:#eef;border:1px solid #454b6b;font:13px system-ui;}",
      ".ed2-cuerpo{flex:1;min-height:0;overflow-y:auto;padding:6px 12px 14px;}",
      ".ed2-grupo{margin:14px 0 4px;border-top:1px dashed #333a58;padding-top:10px;}",
      ".ed2-grupo:first-child{border-top:none;margin-top:4px;}",
      ".ed2-grupo h3{margin:0 0 8px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#9fe6a0;}",
      ".ed2-campo{margin:0 0 9px;}",
      ".ed2-campo label{display:block;font-size:11.5px;color:#8b93b8;margin-bottom:3px;}",
      ".ed2-campo input,.ed2-campo textarea{width:100%;box-sizing:border-box;padding:7px 9px;border-radius:8px;",
      "  background:#10121c;color:#eef;border:1px solid #454b6b;font:13px system-ui;}",
      ".ed2-campo textarea{min-height:64px;resize:vertical;line-height:1.4;}",
      ".ed2-item{border:1px solid #333a58;border-radius:10px;padding:9px;margin:0 0 10px;background:rgba(27,31,51,.55);}",
      ".ed2-item-cab{font:700 12.5px system-ui;color:#ffd23f;margin-bottom:7px;display:flex;align-items:center;",
      "  justify-content:space-between;gap:8px;}",
      ".ed2-mini{padding:5px 10px;border-radius:7px;border:1px solid #454b6b;background:#232a44;color:#eef;",
      "  font:700 12px system-ui;cursor:pointer;margin:4px 6px 2px 0;}",
      ".ed2-mini:hover{background:#2d3557;}",
      ".ed2-mini.rojo{border-color:#a03a52;background:#5b2333;font-size:11px;padding:3px 8px;margin:0;}",
      ".ed2-nota{font-size:11.5px;color:#8b93b8;margin:4px 0 0;line-height:1.45;}",
      ".ed2-pie{display:flex;gap:7px;flex-wrap:wrap;padding:9px 12px;border-top:1px solid #333a58;}",
      ".ed2-btn{padding:7px 11px;border-radius:8px;border:1px solid #454b6b;background:#232a44;color:#eef;",
      "  font:700 12.5px system-ui;cursor:pointer;}",
      ".ed2-btn:hover{background:#2d3557;}",
      ".ed2-btn.ok{background:#1f6a33;border-color:#2f9e4b;} .ed2-btn.ok:hover{background:#257f3d;}",
      ".ed2-btn.rojo{background:#5b2333;border-color:#a03a52;} .ed2-btn.rojo:hover{background:#74293f;}",
      "#ed2-ex,#ed2-im{margin:0 12px 8px;box-sizing:border-box;width:calc(100% - 24px);min-height:74px;background:#10121c;",
      "  color:#bfe6c0;border:1px solid #454b6b;border-radius:8px;padding:8px;font:11.5px/1.4 'Courier New',monospace;}",
      "#ed2-ex{max-height:130px;}",
      /* ---- FASE 2.11.2: barra de formato del editor de texto ---- */
      ".ed2-rico{padding:7px 12px 8px;border-bottom:1px solid #333a58;background:rgba(20,23,38,.92);}",
      ".ed2-rico.sin-campo{opacity:.75;}",
      ".ed2-rico-fila{display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin:3px 0;}",
      ".ed2-rico .ed2-mini{margin:0;padding:5px 9px;}",
      ".ed2-rico .ed2-mini.on{background:#3f6bd6;border-color:#6f9bff;}",
      ".ed2-sel,.ed2-num{padding:5px 6px;border-radius:7px;background:#10121c;color:#eef;border:1px solid #454b6b;font:12px system-ui;}",
      ".ed2-num{width:64px;}",
      ".ed2-col{width:36px;height:28px;padding:1px;border:1px solid #454b6b;border-radius:7px;background:#10121c;cursor:pointer;}",
      ".ed2-archivo{max-width:150px;font:11px system-ui;color:#8b93b8;}",
      ".ed2-emojis{display:flex;flex-wrap:wrap;gap:3px;max-height:104px;overflow-y:auto;}",
      ".ed2-emojis button{font-size:17px;line-height:1;padding:3px 5px;border-radius:6px;border:1px solid transparent;background:transparent;cursor:pointer;}",
      ".ed2-emojis button:hover{border-color:#454b6b;background:#232a44;}",
      ".ed2-previa{margin-top:6px;min-height:40px;max-height:150px;overflow-y:auto;box-sizing:border-box;width:100%;",
      "  padding:7px 9px;border:1px dashed #454b6b;border-radius:8px;background:#0d0f19;color:#eef;",
      "  font:13px/1.45 system-ui;overflow-wrap:anywhere;word-break:break-word;}",
      ".ed2-img-fila{display:flex;gap:4px;align-items:center;flex-wrap:wrap;padding:4px 0;border-top:1px dashed #333a58;}",
      ".ed2-img-mini{width:36px;height:28px;object-fit:contain;background:#0d0f19;border:1px solid #454b6b;border-radius:5px;}"
    ].join("\n");
    document.head.appendChild(s);
  }

  function construir() {
    estilos();
    const caja = document.createElement("div");
    caja.innerHTML =
      '<aside class="ed2-panel" id="ed-contenido">' +
      '  <div class="ed2-cab">' +
      '    <span class="ed2-tit">📝 EDITOR DE TEXTOS</span>' +
      '    <button type="button" id="ed2-salir" class="ed2-btn rojo">✕ Salir y ver</button>' +
      "  </div>" +
      '  <div class="ed2-busca"><input type="search" id="ed2-busca" placeholder="Buscar: foto, sorpresa, bosque…"></div>' +
      '  <div class="ed2-rico" id="ed2-rico" role="group" aria-label="Formato del texto seleccionado">' +
      '    <div class="ed2-rico-fila">' +
      '      <button type="button" class="ed2-mini" id="ed2-r-negrita" title="Negrita" aria-pressed="false"><b>B</b></button>' +
      '      <button type="button" class="ed2-mini" id="ed2-r-cursiva" title="Cursiva" aria-pressed="false"><i>I</i></button>' +
      '      <button type="button" class="ed2-mini" id="ed2-r-subrayado" title="Subrayado" aria-pressed="false"><u>S</u></button>' +
      '      <select class="ed2-sel" id="ed2-r-tam" aria-label="Tamaño de letra"></select>' +
      '      <select class="ed2-sel" id="ed2-r-fam" aria-label="Familia tipográfica"></select>' +
      '      <input type="color" class="ed2-col" id="ed2-r-col" value="#ffffff" title="Color del texto" aria-label="Color del texto">' +
      '      <button type="button" class="ed2-mini" id="ed2-r-sincolor" title="Quitar el color">↺</button>' +
      '    </div>' +
      '    <div class="ed2-rico-fila">' +
      '      <button type="button" class="ed2-mini" id="ed2-r-alin-izq" title="Alinear a la izquierda">⇤</button>' +
      '      <button type="button" class="ed2-mini" id="ed2-r-alin-cen" title="Centrar">↔</button>' +
      '      <button type="button" class="ed2-mini" id="ed2-r-alin-der" title="Alinear a la derecha">⇥</button>' +
      '      <button type="button" class="ed2-mini" id="ed2-r-emoji" title="Emoji" aria-expanded="false">😀</button>' +
      '      <button type="button" class="ed2-mini" id="ed2-r-img" title="Imagen" aria-expanded="false">🖼</button>' +
      '      <select class="ed2-sel" id="ed2-r-copia" aria-label="Texto destino del formato"></select>' +
      '      <button type="button" class="ed2-mini" id="ed2-r-duplicar" title="Duplicar el formato a ese texto">⧉ Duplicar</button>' +
      '    </div>' +
      '    <div class="ed2-rico-fila ed2-emojis" id="ed2-emojis" hidden></div>' +
      '    <div class="ed2-rico-fila" id="ed2-imgs" hidden>' +
      '      <select class="ed2-sel" id="ed2-r-assets" aria-label="Imágenes de BOSQUE_ASSETS"></select>' +
      '      <button type="button" class="ed2-mini" id="ed2-r-asset-insertar">Insertar</button>' +
      '      <input type="file" id="ed2-r-import" class="ed2-archivo" accept="image/png,image/jpeg,image/webp,image/gif" aria-label="Importar imagen desde el equipo">' +
      '    </div>' +
      '    <div id="ed2-img-ctrls" hidden></div>' +
      '    <div class="ed2-previa" id="ed2-previa" aria-live="polite" aria-label="Vista previa del texto"></div>' +
      '    <p class="ed2-nota" id="ed2-rico-nota">Elige un texto del listado para darle formato (se guarda con él).</p>' +
      '  </div>' +
      '  <div class="ed2-cuerpo" id="ed2-cuerpo"></div>' +
      '  <div class="ed2-pie">' +
      '    <button type="button" id="ed2-export" class="ed2-btn ok">⬇ Exportar ediciones.js</button>' +
      '    <button type="button" id="ed2-import" class="ed2-btn">⬆ Importar</button>' +
      '    <button type="button" id="ed2-reset" class="ed2-btn rojo">↺ Restablecer</button>' +
      "  </div>" +
      '  <textarea id="ed2-ex" hidden spellcheck="false" aria-label="Contenido exportado"></textarea>' +
      '  <textarea id="ed2-im" spellcheck="false" placeholder="Pega aquí un ediciones.js y pulsa «⬆ Importar»" aria-label="Contenido a importar"></textarea>' +
      '  <p class="ed2-nota" style="margin:0 12px 10px">Todo lo que escribas se guarda en este navegador al instante. ' +
      "«⬇ Exportar» te da el archivo para la web; «✕ Salir y ver» recarga la página con tus cambios.</p>" +
      "</aside>";
    document.body.appendChild(caja);

    panel = document.getElementById("ed-contenido");
    cuerpo = document.getElementById("ed2-cuerpo");
    busca = document.getElementById("ed2-busca");
    cuadroExp = document.getElementById("ed2-ex");
    cuadroImp = document.getElementById("ed2-im");

    busca.addEventListener("input", filtrar);
    document.getElementById("ed2-export").addEventListener("click", exportar);
    document.getElementById("ed2-import").addEventListener("click", () => importarTxt(cuadroImp.value));
    document.getElementById("ed2-reset").addEventListener("click", restablecer);
    document.getElementById("ed2-salir").addEventListener("click", () => { location.href = location.pathname; });

    // --------------------------------------------------------
    // FASE 2.11.2: barra de formato (sobre el campo activo)
    // --------------------------------------------------------
    barra = document.getElementById("ed2-rico");
    previa = document.getElementById("ed2-previa");
    emojisCaja = document.getElementById("ed2-emojis");
    imgsCaja = document.getElementById("ed2-imgs");
    ctrlsCaja = document.getElementById("ed2-img-ctrls");
    notaRico = document.getElementById("ed2-rico-nota");
    selTam = document.getElementById("ed2-r-tam");
    selFam = document.getElementById("ed2-r-fam");
    selCopia = document.getElementById("ed2-r-copia");
    selAssets = document.getElementById("ed2-r-assets");
    inColor = document.getElementById("ed2-r-col");
    btnAsset = document.getElementById("ed2-r-asset-insertar");

    selTam.appendChild(new Option("Tamaño", ""));
    ED.TAMANOS.forEach((n) => selTam.appendChild(new Option(n + " px", String(n))));
    ED.FUENTES.forEach((f) => selFam.appendChild(new Option(f.n, f.v)));
    EMOJIS.forEach((em) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = em; b.title = "Insertar " + em;
      b.addEventListener("click", () => insertarTexto(em));
      emojisCaja.appendChild(b);
    });

    document.getElementById("ed2-r-negrita").addEventListener("click", () => aplicar("b", !todoActivo("b")));
    document.getElementById("ed2-r-cursiva").addEventListener("click", () => aplicar("i", !todoActivo("i")));
    document.getElementById("ed2-r-subrayado").addEventListener("click", () => aplicar("u", !todoActivo("u")));
    selTam.addEventListener("change", () => { if (selTam.value) aplicar("sz", Number(selTam.value)); selTam.value = ""; refrescarBarra(); });
    selFam.addEventListener("change", () => { if (selFam.value) aplicar("fam", selFam.value); selFam.value = ""; refrescarBarra(); });
    inColor.addEventListener("input", () => aplicar("col", inColor.value));
    document.getElementById("ed2-r-sincolor").addEventListener("click", () => aplicar("col", ""));
    document.getElementById("ed2-r-alin-izq").addEventListener("click", () => alinear("izq"));
    document.getElementById("ed2-r-alin-cen").addEventListener("click", () => alinear("cen"));
    document.getElementById("ed2-r-alin-der").addEventListener("click", () => alinear("der"));
    document.getElementById("ed2-r-emoji").addEventListener("click", (e) => {
      emojisCaja.hidden = !emojisCaja.hidden;
      e.currentTarget.setAttribute("aria-expanded", emojisCaja.hidden ? "false" : "true");
      if (!emojisCaja.hidden) imgsCaja.hidden = true;
    });
    document.getElementById("ed2-r-img").addEventListener("click", (e) => {
      imgsCaja.hidden = !imgsCaja.hidden;
      e.currentTarget.setAttribute("aria-expanded", imgsCaja.hidden ? "false" : "true");
      if (!imgsCaja.hidden) { emojisCaja.hidden = true; refrescarAssets(); }
    });
    document.getElementById("ed2-r-duplicar").addEventListener("click", () => duplicarFormato(selCopia.value));
    btnAsset.addEventListener("click", () => {
      const id = selAssets.value;
      if (id) insertarImagen({ src: "asset:" + id, alt: id, w: 160, h: 120, alin: "cen", x: 0, y: 8 });
    });
    document.getElementById("ed2-r-import").addEventListener("change", (e) => {
      const arch = e.target.files && e.target.files[0];
      if (!arch) return;
      if (!/^image\/(png|jpeg|jpg|webp|gif)$/.test(arch.type)) {
        notaRico.textContent = "Ese archivo no es una imagen compatible (PNG, JPG, WEBP o GIF).";
        return;
      }
      if (arch.size > 300 * 1024) {
        notaRico.textContent = "La imagen pesa más de 300 KB: cópiala más pequeña para guardarla en el navegador.";
        return;
      }
      const fr = new FileReader();
      fr.onload = () => {
        insertarImagen({ src: String(fr.result), alt: arch.name.replace(/\.[^.]+$/, ""),
                         w: 160, h: 120, alin: "cen", x: 0, y: 8 });
        e.target.value = "";
      };
      fr.readAsDataURL(arch);
    });

    // campo activo = el último texto con foco
    cuerpo.addEventListener("focusin", (ev) => {
      const t = ev.target;
      if (!t || (t.tagName !== "INPUT" && t.tagName !== "TEXTAREA")) return;
      const c = t.closest ? t.closest(".ed2-campo") : null;
      if (c && c.dataset.ruta) activar(c.dataset.ruta, t);
    });
    ["keyup", "mouseup", "select"].forEach((ev) => {
      cuerpo.addEventListener(ev, () => { if (activo) { capturarSel(); refrescarBarra(); } });
    });
  }

  construir();
  pintarTodo();

  // ------------------------------------------------------------
  // API mínima para las pruebas automáticas (verificar-editores.js)
  // ------------------------------------------------------------
  window.ED_CONTENIDO = {
    abierto: () => !!panel && !panel.hidden,
    campos: () => document.querySelectorAll("#ed2-cuerpo .ed2-campo").length,
    ediciones: () => JSON.parse(JSON.stringify(map)),
    contenido: contenidoExport,
    importar: (txt) => importarTxt(txt),   // no se usa en la suite: recarga la página

    // ---- FASE 2.11.2: editor de texto avanzado ----
    barra: () => !!barra,
    seleccionar: (ruta, d, h) => {
      const inp = document.getElementById(idDe(ruta));
      if (!inp) return false;
      activo = { ruta: ruta, el: inp };
      try { inp.focus(); inp.setSelectionRange(d == null ? 0 : d, h == null ? 0 : h); }
      catch (e) { /* campo sin selección */ }
      capturarSel();
      refrescar();
      return true;
    },
    activo: () => (activo ? activo.ruta : null),
    formato: (ruta) => (map.__formato && map.__formato[ruta])
      ? JSON.parse(JSON.stringify(map.__formato[ruta])) : null,
    aplicar: (c, v) => aplicar(c, v),
    alinear: (v) => alinear(v),
    insertar: (t) => insertarTexto(t),
    insertarImagen: (i) => insertarImagen(i),
    quitarImagen: (i) => quitarImagen(i),
    ajustarImagen: (i, k, v) => ajustarImagen(i, k, v),
    imagenes: () => (activo ? fmtDe(activo.ruta).imgs : []),
    duplicarFormato: (r) => duplicarFormato(r),
    previa: () => (previa ? {
      texto: previa.textContent,
      imgs: previa.querySelectorAll("img").length,
      spans: previa.querySelectorAll("span").length,
      alin: previa.style.textAlign || "",
      html: previa.innerHTML
    } : null),
    fuentes: () => ED.FUENTES.slice(),
    tamano: () => ED.TAMANOS.slice(),
    emojis: () => EMOJIS.slice(),
    rutas: () => Array.from(cuerpo.querySelectorAll(".ed2-campo")).map((c) => c.dataset.ruta).filter(Boolean),
    assets: () => {
      refrescarAssets();
      const A = window.BOSQUE_ASSETS;
      return (A && typeof A.lista === "function") ? (A.lista() || []) : [];
    }
  };
})();
