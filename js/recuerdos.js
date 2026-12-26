/* ============================================================
   NUESTROS RECUERDOS: álbum de fotos Polaroid con visor + rompecabezas (3x3, 4x4, 5x5)
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$, el = APP.el;
  const RUTA = "imagenes/fotos/";
  const fotos = (CFG.fotos || []).filter((f) => !!f.archivo); // solo las que ya tienen archivo puesto
  const P = CFG.pequenos || null;

  // ============================================================
  //  FASE 2.19.2 — FOTOS Y VÍDEOS AÑADIDOS POR EL USUARIO
  // ------------------------------------------------------------
  //  · Metadatos en localStorage («recuerdos-media-v1»); los bytes
  //    (Blob) viven en IndexedDB («recuerdos-media» / store «datos»)
  //    con respaldo en localStorage para piezas pequeñas.
  //  · Las fotos se comprimen a JPEG (lado mayor 1280 px) en un
  //    canvas; los vídeos se guardan tal cual (con tope de tamaño).
  //  · Las añadidas van AL FINAL de `fotos`, `visor` y `TODAS`
  //    (los vídeos no entran al rompecabezas). Se pueden editar
  //    (texto, giro, encuadre) y quitar desde el modo edición.
  //  · NUNCA se toca CONFIG.fotos ni los archivos originales.
  // ============================================================
  const CLAVE_MEDIA = "recuerdos-media-v1";
  const CLAVE_MEDIA_DATOS = "recuerdos-media-datos-v1";
  const BD_MEDIA = "recuerdos-media", STORE_MEDIA = "datos";
  const MAX_IMG_PESO = 40 * 1024 * 1024, MAX_VID_PESO = 120 * 1024 * 1024;
  const MAX_IMG_LADO = 1280;                       // lado mayor de la foto guardada
  const LIMITE_LOCAL_MEDIA = 2.6 * 1024 * 1024;    // respaldo si IndexedDB falla
  const SRC_NADA = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  let MEDIA = leerMediaMeta();
  MEDIA.forEach((m) => fotos.push(fotoDeMedia(m)));
  const URLS_MEDIA = new Map();                    // id → blob:/data: URL para pintar

  // Lista de imágenes para el visor: la composición de niños primero y luego las fotos
  const visor = [];
  if (P) visor.push({ archivo: P.composicion, titulo: P.titulo || "De pequeños", pie: P.texto || "", alt: P.alt });
  fotos.forEach((f, i) => visor.push({ archivo: f.archivo, titulo: f.titulo || "", pie: [f.fecha, f.descripcion].filter(Boolean).join(" · "), alt: f.alt,
                                       ruta: f.agregada ? null : ("fotos." + CFG.fotos.indexOf(f) + ".titulo"),
                                       tipo: f.tipo || "imagen", agregada: !!f.agregada }));

  // ============================================================
  //  FASE 2.19 (§1) — EDITOR DE FOTOS: texto + presentación
  // ------------------------------------------------------------
  //  · El TEXTO se guarda con el MISMO sistema del editor de
  //    contenidos (localStorage «ediciones-v1» vía EDICIONES_APP):
  //    una sola fuente de verdad para «fotos.N.titulo» y
  //    «fotos.N.descripcion», así el panel ?editar=1 sigue viendo
  //    lo mismo que se edita aquí. Dejar un campo vacío = foto SIN
  //    texto: se permite, se guarda y se respeta al pintar.
  //  · LA PRESENTACIÓN (vertical/horizontal + zoom + desplazamiento)
  //    vive en su propia clave «recuerdos-fotos-v1», identificada por
  //    el nombre del fichero: es compatible con las fotos ya
  //    guardadas, sobrevive a reordenar la lista y NUNCA toca el
  //    .jpg original (el encuadre es CSS puro, reversible, y se
  //    previsualiza antes de guardar).
  // ============================================================
  const CLAVE_PF = "recuerdos-fotos-v1";
  let PF = (function () {
    try {
      const t = window.localStorage.getItem(CLAVE_PF);
      const o = t ? JSON.parse(t) : null;
      return o && typeof o === "object" && !Array.isArray(o) ? o : {};
    } catch (e) { return {}; }
  })();
  function guardarPF() { try { window.localStorage.setItem(CLAVE_PF, JSON.stringify(PF)); return true; } catch (e) { return false; } }
  function num(v, min, max, porDef) { const n = Number(v); return isFinite(n) ? Math.max(min, Math.min(max, n)) : porDef; }
  // El desplazamiento máximo depende del zoom: así la imagen SIEMPRE
  // cubre el marco y no quedan huecos en los bordes.
  function limitar(c) {
    const m = Math.max(0, (c.zoom - 1) * 50);
    c.x = Math.max(-m, Math.min(m, c.x));
    c.y = Math.max(-m, Math.min(m, c.y));
    return c;
  }
  // FASE 2.19.1 (§4): el giro guardado SOLO puede ser múltiplo de 90°
  // (0 = sin girar). Vive en la MISMA clave «recuerdos-fotos-v1».
  function giroDe(v) { const g = Math.round(Number(v) || 0); return ((g % 360) + 360) % 360; }
  function confDe(archivo) {
    const e = PF[archivo];
    if (!e || typeof e !== "object") return { presentacion: "vertical", zoom: 1, x: 0, y: 0, giro: 0 };
    return limitar({ presentacion: e.presentacion === "horizontal" ? "horizontal" : "vertical",
                     zoom: num(e.zoom, 1, 4, 1), x: num(e.x, -100, 100, 0), y: num(e.y, -100, 100, 0),
                     giro: giroDe(e.giro) });
  }
  function esDefecto(c) { return c.presentacion === "vertical" && c.zoom === 1 && !c.x && !c.y && !c.giro; }
  function trDe(c) {
    if (!c) return "none";
    const g = giroDe(c.giro);
    const base = (c.zoom === 1 && !c.x && !c.y) ? ""
      : "translate(" + (+c.x).toFixed(2) + "%, " + (+c.y).toFixed(2) + "%) scale(" + (+c.zoom).toFixed(3) + ")";
    if (!g) return base || "none";
    // Al girar 90° o 270° el rectángulo queda tumbado y NO llenaría el
    // marco: se escala lo justo para que la foto siga cubriéndolo entero.
    return (base ? base + " " : "") + "rotate(" + g + "deg)" + (g % 180 ? " scale(1.3334)" : "");
  }
  function arDe(c) { return c.presentacion === "horizontal" ? "4 / 3" : "3 / 4"; }
  // Encuadre dentro del marco (tarjeta): solo estilo, el fichero no se toca.
  function pintarEncuadre(marco, img, c) {
    if (marco) marco.style.aspectRatio = arDe(c);
    if (img) { const t = trDe(c); img.style.transform = t === "none" ? "" : t; }
  }

  // ============================================================
  //  FASE 2.19.2 — ALMACÉN Y ALTAS DE FOTOS / VÍDEOS AÑADIDOS
  // ============================================================
  function leerMediaMeta() {
    try {
      const t = window.localStorage.getItem(CLAVE_MEDIA);
      const o = t ? JSON.parse(t) : null;
      if (Array.isArray(o)) return o.filter((m) => m && typeof m === "object" && m.id && (m.tipo === "imagen" || m.tipo === "video"));
    } catch (e) { /* sin almacenamiento */ }
    return [];
  }
  function guardarMediaMeta() {
    try { window.localStorage.setItem(CLAVE_MEDIA, JSON.stringify(MEDIA)); return true; } catch (e) { return false; }
  }
  function leerDatosMedia() {
    try { const t = window.localStorage.getItem(CLAVE_MEDIA_DATOS); const o = t ? JSON.parse(t) : null;
      return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
  }
  function fotoDeMedia(m) {
    const titulo = m.titulo || "";
    return { archivo: m.id, agregada: true, tipo: m.tipo === "video" ? "video" : "imagen", id: m.id,
             w: m.w || 0, h: m.h || 0, titulo: titulo, fecha: "", descripcion: m.descripcion || "",
             alt: titulo || (m.tipo === "video" ? "Vídeo añadido" : "Foto añadida"), nombre: m.nombre || "" };
  }
  function urlDe(f) {
    if (!f) return "";
    if (f.agregada) return URLS_MEDIA.get(f.id || f.archivo) || "";
    return RUTA + f.archivo + ".jpg";
  }
  function urlMiniDe(f) {
    if (!f) return "";
    if (f.agregada) return URLS_MEDIA.get(f.id || f.archivo) || "";
    return RUTA + "mini/" + f.archivo + ".jpg";
  }

  // ---------- IndexedDB (primario) con respaldo en localStorage ----------
  let dbMediaProm = null;
  function abrirIdbMedia() {
    if (!window.indexedDB) return Promise.reject(new Error("sin-indexeddb"));
    if (!dbMediaProm) {
      dbMediaProm = new Promise((res, rej) => {
        let p;
        try { p = window.indexedDB.open(BD_MEDIA, 1); } catch (e) { return rej(e); }
        p.onupgradeneeded = () => { try { if (!p.result.objectStoreNames.contains(STORE_MEDIA)) p.result.createObjectStore(STORE_MEDIA, { keyPath: "id" }); } catch (e) { /* nada */ } };
        p.onsuccess = () => { const db = p.result; db.onversionchange = () => { try { db.close(); } catch (e) { /* nada */ } dbMediaProm = null; }; res(db); };
        p.onerror = () => rej(p.error || new Error("idb"));
        p.onblocked = () => rej(new Error("idb-bloqueada"));
      }).catch((e) => { dbMediaProm = null; throw e; });
    }
    return dbMediaProm;
  }
  function idbMediaPoner(db, id, blob) {
    return new Promise((res, rej) => {
      let tx;
      try { tx = db.transaction(STORE_MEDIA, "readwrite"); tx.objectStore(STORE_MEDIA).put({ id: id, blob: blob }); }
      catch (e) { return rej(e); }
      tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error || new Error("tx")); tx.onabort = () => rej(tx.error || new Error("abort"));
    });
  }
  function idbMediaTraer(db, id) {
    return new Promise((res, rej) => {
      let tx, rq;
      try { tx = db.transaction(STORE_MEDIA, "readonly"); rq = tx.objectStore(STORE_MEDIA).get(id); } catch (e) { return rej(e); }
      rq.onsuccess = () => res(rq.result && rq.result.blob ? rq.result.blob : null);
      rq.onerror = () => rej(rq.error || new Error("get"));
    });
  }
  function idbMediaBorrar(db, id) {
    return new Promise((res, rej) => {
      let tx;
      try { tx = db.transaction(STORE_MEDIA, "readwrite"); tx.objectStore(STORE_MEDIA)["delete"](id); } catch (e) { return rej(e); }
      tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error || new Error("tx")); tx.onabort = () => rej(tx.error || new Error("abort"));
    });
  }
  function aDataURLMedia(blob) {
    return new Promise((res, rej) => {
      try { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(fr.error || new Error("lectura")); fr.readAsDataURL(blob); }
      catch (e) { rej(e); }
    });
  }
  async function guardarBytesMedia(id, blob) {
    try { const db = await abrirIdbMedia(); await idbMediaPoner(db, id, blob); return { ok: true, tipo: "idb" }; }
    catch (e) { /* respaldo en localStorage */ }
    try {
      const durl = await aDataURLMedia(blob);
      const d = leerDatosMedia(); let usado = 0;
      for (const k in d) usado += (d[k] || "").length;
      if (usado + durl.length > LIMITE_LOCAL_MEDIA) return { ok: false };
      d[id] = durl; window.localStorage.setItem(CLAVE_MEDIA_DATOS, JSON.stringify(d));
      URLS_MEDIA.set(id, durl);
      return { ok: true, tipo: "local" };
    } catch (e) { return { ok: false }; }
  }
  async function borrarBytesMedia(id) {
    try { const d = leerDatosMedia(); if (d[id]) { delete d[id]; window.localStorage.setItem(CLAVE_MEDIA_DATOS, JSON.stringify(d)); } } catch (e) { /* nada */ }
    try { const db = await abrirIdbMedia(); await idbMediaBorrar(db, id); } catch (e) { /* nada */ }
  }
  // Al arrancar: los bytes del respaldo local ya están listos; los de
  // IndexedDB se traen en segundo plano y, al terminar, se repinta.
  const MEDIA_LISTOS = (function () {
    let pendientes = [];
    try {
      const dloc = leerDatosMedia();
      MEDIA.forEach((m) => { if (dloc[m.id]) URLS_MEDIA.set(m.id, dloc[m.id]); else pendientes.push(m); });
    } catch (e) { pendientes = MEDIA.slice(); }
    if (!pendientes.length) return Promise.resolve(true);
    return abrirIdbMedia()
      .then((db) => Promise.all(pendientes.map((m) => idbMediaTraer(db, m.id).then((blob) => {
        if (blob) { URLS_MEDIA.set(m.id, window.URL.createObjectURL(blob)); return true; }
        return false;
      }).catch(() => false))))
      .then((rs) => {
        try { pintarPolaroids(); pintarRompeFotos(); if (vEl && !vEl.hidden) mostrarVisor(vIdx); } catch (e) { /* nada */ }
        return rs.every(Boolean);
      })
      .catch(() => false);
  })();

  // ---------- Lectura, compresión y validación de archivos ----------
  function tipoDeArchivo(file) {
    const mime = String((file && file.type) || "").toLowerCase();
    const nom = String((file && file.name) || "").toLowerCase();
    const ext = (nom.match(/\.([a-z0-9]+)$/) || [])[1] || "";
    if (mime.indexOf("image/") === 0 || ["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif", "heic", "heif"].indexOf(ext) >= 0) return "imagen";
    if (mime.indexOf("video/") === 0 || ["mp4", "m4v", "webm", "mov", "ogv", "3gp", "mkv"].indexOf(ext) >= 0) return "video";
    return "";
  }
  function limpiarTituloMedia(nombre, tipo) {
    const base = String(nombre || "").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
    return base.slice(0, 60) || (tipo === "video" ? "Vídeo añadido" : "Foto añadida");
  }
  function cargarImagenDeBlob(blob) {
    return new Promise((res, rej) => {
      const u = window.URL.createObjectURL(blob);
      const im = new Image();
      im.onload = () => { window.URL.revokeObjectURL(u); res(im); };
      im.onerror = () => { window.URL.revokeObjectURL(u); rej(new Error("imagen")); };
      im.src = u;
    });
  }
  async function procesarImagenMedia(file) {
    if (file.size > MAX_IMG_PESO) return { ok: false, msg: "La imagen «" + (file.name || "archivo") + "» pesa demasiado (máximo 40 MB)." };
    let im;
    try { im = await cargarImagenDeBlob(file); }
    catch (e) { return { ok: false, msg: "No se pudo leer la imagen «" + (file.name || "archivo") + "» (prueba con JPG, PNG o WEBP)." }; }
    const w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height;
    if (!w0 || !h0) return { ok: false, msg: "La imagen «" + (file.name || "archivo") + "» no tiene un tamaño válido." };
    const esc = Math.min(1, MAX_IMG_LADO / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * esc)), h = Math.max(1, Math.round(h0 * esc));
    let blob = null;
    try {
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      const g = cv.getContext("2d");
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
      g.drawImage(im, 0, 0, w, h);
      blob = await new Promise((res) => { try { cv.toBlob((b) => res(b), "image/jpeg", 0.86); } catch (e) { res(null); } });
    } catch (e) { blob = null; }
    if (!blob) return { ok: false, msg: "No se pudo preparar la imagen «" + (file.name || "archivo") + "»." };
    return { ok: true, blob: blob, mime: "image/jpeg", w: w, h: h, dur: 0 };
  }
  function leerMetaVideoMedia(blob) {
    return new Promise((res) => {
      let u = "";
      try { u = window.URL.createObjectURL(blob); } catch (e) { return res(null); }
      const v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.preload = "metadata";
      let fin = false;
      const acabar = (val) => {
        if (fin) return; fin = true; clearTimeout(t);
        try { v.removeAttribute("src"); v.load(); } catch (e) { /* nada */ }
        window.URL.revokeObjectURL(u); res(val);
      };
      const t = setTimeout(() => acabar(null), 8000);
      v.onloadedmetadata = () => acabar({ w: v.videoWidth || 0, h: v.videoHeight || 0, dur: isFinite(v.duration) ? +v.duration.toFixed(2) : 0 });
      v.onerror = () => acabar(null);
      try { v.src = u; v.load(); } catch (e) { acabar(null); }
    });
  }
  async function procesarVideoMedia(file) {
    if (file.size > MAX_VID_PESO) return { ok: false, msg: "El vídeo «" + (file.name || "archivo") + "» pesa demasiado (máximo 120 MB)." };
    if (!file.size) return { ok: false, msg: "El vídeo «" + (file.name || "archivo") + "» está vacío." };
    const meta = await leerMetaVideoMedia(file);
    if (!meta) return { ok: false, msg: "No se pudo leer el vídeo «" + (file.name || "archivo") + "» (prueba con MP4 o WEBM)." };
    return { ok: true, blob: file, mime: file.type || "video/mp4", w: meta.w, h: meta.h, dur: meta.dur };
  }
  let cuentaMedia = 0;
  function nuevoIdMedia() {
    let id;
    do { cuentaMedia++; id = "media-" + Date.now().toString(36) + "-" + cuentaMedia; } while (MEDIA.some((m) => m.id === id) || fotos.some((f) => f.archivo === id));
    return id;
  }
  function registrarMedia(m) {
    const f = fotoDeMedia(m);
    fotos.push(f);
    visor.push({ archivo: f.archivo, titulo: f.titulo || "", pie: [f.fecha, f.descripcion].filter(Boolean).join(" · "), alt: f.alt, tipo: f.tipo, agregada: true, ruta: null });
    if (f.tipo !== "video") TODAS.push({ archivo: f.archivo, w: f.w, h: f.h, nombre: f.titulo || "Recuerdo añadido", agregada: true });
    return f;
  }
  let anadiendoMedia = false;
  async function anadirArchivosMedia(lista) {
    const files = Array.from(lista || []);
    if (!files.length || anadiendoMedia) return { ok: true, n: 0, errores: [] };
    anadiendoMedia = true;
    const btn = $("#alb-anadir"); if (btn) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
    const nota = $("#alb-nota");
    const ponerNota = (t) => { if (nota) nota.textContent = t || ""; };
    ponerNota("");
    let n = 0; const errs = [];
    for (const file of files) {
      const tipo = tipoDeArchivo(file);
      if (!tipo) { errs.push("«" + (file.name || "archivo") + "»: formato no admitido (fotos JPG/PNG/WEBP/GIF o vídeos MP4/WEBM/MOV)."); continue; }
      let r;
      try { r = tipo === "video" ? await procesarVideoMedia(file) : await procesarImagenMedia(file); }
      catch (e) { r = { ok: false, msg: "No se pudo añadir «" + (file.name || "el archivo") + "»." }; }
      if (!r || !r.ok) { errs.push((r && r.msg) || ("No se pudo añadir «" + (file.name || "el archivo") + "».")); continue; }
      const id = nuevoIdMedia();
      const m = { id: id, tipo: tipo, nombre: String(file.name || ""), mime: r.mime, w: r.w || 0, h: r.h || 0, dur: r.dur || 0,
                  titulo: limpiarTituloMedia(file.name, tipo), descripcion: "", agregado: Date.now() };
      const almacen = await guardarBytesMedia(id, r.blob);
      if (!almacen.ok) { errs.push("No hay espacio para guardar «" + (file.name || "el archivo") + "» en este dispositivo."); continue; }
      if (almacen.tipo === "idb") { try { URLS_MEDIA.set(id, window.URL.createObjectURL(r.blob)); } catch (e) { /* nada */ } }
      if (!URLS_MEDIA.get(id)) { await borrarBytesMedia(id); errs.push("No se pudo preparar «" + (file.name || "el archivo") + "»."); continue; }
      MEDIA.push(m);
      if (!guardarMediaMeta()) { MEDIA.pop(); URLS_MEDIA.delete(id); await borrarBytesMedia(id); errs.push("No se pudo guardar la lista de recuerdos añadidos."); continue; }
      registrarMedia(m);
      n++;
    }
    anadiendoMedia = false;
    if (btn) { btn.disabled = false; btn.removeAttribute("aria-busy"); }
    pintarPolaroids(); pintarRompeFotos();
    if (vEl && !vEl.hidden) mostrarVisor(vIdx);
    if (n) APP.aviso(n === 1 ? "Recuerdo añadido al álbum ✓" : n + " recuerdos añadidos al álbum ✓");
    if (errs.length) { ponerNota(errs.join(" ")); APP.aviso(errs[0]); }
    else if (n) ponerNota(n === 1 ? "Añadido ✓ (guardado en este dispositivo)" : n + " añadidos ✓ (guardados en este dispositivo)");
    return { ok: errs.length === 0, n: n, errores: errs };
  }
  // Quita un recuerdo añadido (metadatos, bytes, tarjeta, visor y puzzle).
  async function quitarMedia(f, silencio) {
    if (!f || !f.agregada) return;
    const id = f.id || f.archivo;
    const im = MEDIA.findIndex((m) => m.id === id);
    if (im >= 0) MEDIA.splice(im, 1);
    guardarMediaMeta();
    for (let k = fotos.length - 1; k >= 0; k--) if (fotos[k].archivo === id) fotos.splice(k, 1);
    for (let k = visor.length - 1; k >= 0; k--) if (visor[k].archivo === id) visor.splice(k, 1);
    for (let k = TODAS.length - 1; k >= 0; k--) if (TODAS[k].archivo === id) TODAS.splice(k, 1);
    if (PF[id]) { delete PF[id]; guardarPF(); }
    if (R.foto && R.foto.archivo === id) { R.foto = null; R.sel = -1; R.listo = false; pararTiempo(); }
    const u = URLS_MEDIA.get(id);
    if (u) { if (u.indexOf("blob:") === 0) { try { window.URL.revokeObjectURL(u); } catch (e) { /* nada */ } } URLS_MEDIA.delete(id); }
    await borrarBytesMedia(id);
    pintarPolaroids(); pintarRompeFotos();
    if (!silencio) APP.aviso("Recuerdo quitado del álbum ✓");
  }
  // Vacía TODOS los recuerdos añadidos (se usa en pruebas y para reiniciar).
  async function vaciarMedia() {
    const copia = MEDIA.slice();
    for (const m of copia) {
      const f = fotos.find((x) => x.archivo === m.id);
      if (f) await quitarMedia(f, true);
      else { const i = MEDIA.indexOf(m); if (i >= 0) MEDIA.splice(i, 1); guardarMediaMeta(); await borrarBytesMedia(m.id); }
    }
    try { const d = leerDatosMedia(); let hubo = false; for (const k in d) { delete d[k]; hubo = true; } if (hubo) window.localStorage.setItem(CLAVE_MEDIA_DATOS, JSON.stringify(d)); } catch (e) { /* nada */ }
    try { const db = await abrirIdbMedia(); await new Promise((res, rej) => { let tx; try { tx = db.transaction(STORE_MEDIA, "readwrite"); tx.objectStore(STORE_MEDIA).clear(); } catch (e) { return rej(e); } tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); }); } catch (e) { /* nada */ }
    try { if (window.localStorage.getItem(CLAVE_MEDIA) === "[]") window.localStorage.removeItem(CLAVE_MEDIA); } catch (e) { /* nada */ }
    pintarPolaroids(); pintarRompeFotos();
  }

  // ---------- Álbum ----------
  function construirAlbum() {
    const pe = $("#pequenos");
    if (P) {
      pe.appendChild(el("h3", { texto: P.titulo || "De pequeños", style: "font-family:var(--serif);font-style:italic;font-size:1.4rem;color:var(--lavanda);margin:0" }));
      const img = el("img", { src: RUTA + P.composicion + ".jpg", alt: P.alt || "Las dos fotos de cuando éramos niños: él a la izquierda y ella a la derecha", width: 1600, height: 1000, tabindex: "0", role: "button", loading: "lazy" });
      img.addEventListener("click", () => abrirVisor(0));
      img.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirVisor(0); } });
      const txt = el("p", { texto: P.texto || "" });
      if (CFG.mostrarPendientes) txt.appendChild(APP.pend());
      pe.appendChild(img); pe.appendChild(txt);
    }
    pintarPolaroids();
  }

  // Repinta SOLO las tarjetas (se usa al guardar una edición de foto
  // y al entrar o salir del modo edición general — FASE 2.19.1 §4)
  function pintarPolaroids() {
    const cont = $("#polaroids");
    cont.textContent = "";
    // En modo edición también se enseñan, AL FINAL, las fotos
    // eliminadas (para poder restaurarlas); fuera del modo, no.
    const items = [];
    fotos.forEach((f, i) => { if (!esOculta(f.archivo)) items.push({ f: f, i: i, oculta: false }); });
    if (edModo) fotos.forEach((f, i) => { if (esOculta(f.archivo)) items.push({ f: f, i: i, oculta: true }); });
    items.forEach((it) => {
      const f = it.f, i = it.i, idx = i + (P ? 1 : 0);
      const esVideo = !!(f.agregada && f.tipo === "video");   // FASE 2.19.2
      // Nombre accesible = SOLO el pie de foto: mientras la foto está cerrada,
      // los lectores de pantalla leen el pie (y no «abrir recuerdo N»).
      // aria-haspopup avisa de que al activarlo se abre un diálogo.
      // En modo edición la tarjeta deja de ser <button> (dentro van
      // botones de verdad) y pasa a ser un recuadro activable: mismo
      // sitio, mismo tamaño, mismos atributos accesibles.
      const attrs = { clase: "polaroid", "data-archivo": f.archivo, "data-tipo": f.tipo || "imagen" };
      if (it.oculta) {
        attrs["aria-label"] = "Foto eliminada: " + (f.titulo || "Recuerdo " + (i + 1));
        attrs.clase = "polaroid polaroid-oculta";
      } else {
        attrs["aria-label"] = f.titulo || "Recuerdo " + (i + 1);
        attrs["aria-haspopup"] = "dialog";
        attrs.onclick = () => abrirVisor(idx);
        if (edModo) {
          attrs.role = "button"; attrs.tabindex = "0";
          attrs.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirVisor(idx); } };
        } else attrs.type = "button";
        if (f.agregada) attrs.clase += " polaroid-agregada" + (esVideo ? " polaroid-video" : "");
      }
      // FASE 2.19.2: las fotos añadidas usan su URL local (blob:) y los
      // vídeos se enseñan con <video> (sin controles dentro de la tarjeta).
      const alt = f.alt || "Recuerdo " + (i + 1);
      const uMini = f.agregada ? (urlMiniDe(f) || SRC_NADA) : RUTA + "mini/" + f.archivo + ".jpg";
      const medio = esVideo
        ? el("video", { muted: "", playsinline: "", preload: "metadata", "aria-label": alt, width: 260, height: 347, src: uMini })
        : el("img", { src: uMini, alt: alt, loading: "lazy", decoding: "async", width: 260, height: 347 });
      const marco = el("span", { clase: "marco" }, [medio]);
      if (esVideo) marco.appendChild(el("span", { clase: "video-badge", texto: "▶ Vídeo", "aria-hidden": "true" }));
      const fig = el(edModo ? "div" : "button", attrs, [
        el("span", { clase: "cinta" }),
        marco,
        el("span", { clase: "pie-foto", style: "display:block;padding:8px 2px 10px;font-family:var(--serif);font-style:italic;font-size:.9rem;color:var(--violeta);min-height:40px",
                     texto: it.oculta ? "Foto eliminada" : (f.titulo || ""),
                     ruta: it.oculta ? null : (f.agregada ? null : ("fotos." + CFG.fotos.indexOf(f) + ".titulo")) })
      ]);
      // FASE 2.19: presentación guardada (si la hay) sobre marco y foto
      if (PF[f.archivo]) pintarEncuadre(marco, marco.querySelector("img, video"), confDe(f.archivo));
      // FASE 2.19.1 (§4): controles discretos SUPERPUESTOS a la foto
      // (posición absoluta): la tarjeta no cambia de tamaño ni de sitio.
      if (edModo && !it.oculta) marco.appendChild(herramientas(i));
      if (it.oculta) marco.appendChild(el("div", { clase: "polaroid-herr" }, [
        el("button", { type: "button", clase: "ph", texto: "↺ Restaurar", "aria-label": "Restaurar la foto en el álbum",
                       onclick: (e) => { e.stopPropagation(); restaurarFoto(i); } })
      ]));
      cont.appendChild(fig);
    });
  }

  // ============================================================
  //  FASE 2.19.1 (§4) — MODO EDICIÓN GENERAL DEL ÁLBUM
  // ------------------------------------------------------------
  //  · La galería sigue LIMPIA: ningún botón permanente por foto.
  //    Un único botón discreto en la cabecera («✎ Editar») abre y
  //    cierra el modo edición; mientras dura, cada tarjeta enseña
  //    cuatro controles discretos sin cambiar tamaño ni distribución.
  //  · Acciones por foto: Girar (90° + restaurar), Texto, Encuadre
  //    (zoom + posición) y Más opciones (orientación, restaurar
  //    ajustes y ELIMINAR con confirmación). Las cuatro abren el
  //    MISMO editor, con vista previa y con Guardar y Cancelar.
  //  · Se reutilizan LOS MISMOS almacenes de siempre: el texto en
  //    «ediciones-v1» (EDICIONES_APP) y el resto en
  //    «recuerdos-fotos-v1». Nada toca el .jpg original: giro,
  //    encuadre y orientación son CSS, y «eliminar» solo OCULTA la
  //    foto del álbum (el fichero sigue en disco y se puede
  //    restaurar mientras dure el modo edición).
  // ============================================================
  let edModo = false;                     // modo edición general (cabecera)
  let aeEl = null, aeFoto = null, aeAccion = "", aeC = null, aeTxt = null, aeBorrar = false;

  function esOculta(archivo) { const e = PF[archivo]; return !!(e && typeof e === "object" && e.oculta); }
  function confTrabajo(archivo) {
    const c = confDe(archivo);
    return { presentacion: c.presentacion, zoom: c.zoom, x: c.x, y: c.y, giro: c.giro || 0 };
  }
  function tarjetaDe(f) {
    if (!f) return null;
    const cards = APP.$$("#polaroids .polaroid");
    for (const c of cards) if (c.getAttribute("data-archivo") === f.archivo) return c;
    return null;
  }
  function enfocarTras(i, accion) {
    const card = tarjetaDe(fotos[i]);
    const b = card && accion ? card.querySelector('[data-act="' + accion + '"]') : null;
    if (b) b.focus();
    else { const hb = $("#alb-editar"); if (hb) hb.focus(); }
  }

  // Los cuatro controles de cada tarjeta (discretos y siempre visibles
  // mientras dura el modo edición: NO dependen del hover).
  function herramientas(i) {
    const mk = (act, txt, tit) => el("button", { type: "button", clase: "ph", "data-act": act, "aria-label": tit, title: tit, texto: txt,
      onclick: (e) => { e.stopPropagation(); abrirEditor(i, act); } });
    return el("div", { clase: "polaroid-herr", role: "group", "aria-label": "Acciones de la foto" }, [
      mk("girar", "↻ Girar", "Girar 90 grados"),
      mk("texto", "Aa Texto", "Texto"),
      mk("encuadre", "⛶ Encuadre", "Encuadre"),
      mk("mas", "⋯ Más", "Más opciones")
    ]);
  }

  function restaurarFoto(i) {
    const f = fotos[i]; if (!f) return;
    const e = PF[f.archivo];
    if (e && typeof e === "object") { delete e.oculta; if (!Object.keys(e).length) delete PF[f.archivo]; }
    const ok = guardarPF();
    pintarPolaroids(); pintarRompeFotos();
    APP.aviso(ok ? "Foto restaurada en el álbum ✓" : "No se pudo guardar (solo en esta sesión)");
    const hb = $("#alb-editar"); if (hb) hb.focus();
  }

  // ---------- El botón de la cabecera: activa y desactiva el modo ----------
  function alternarEdicion() {
    edModo = !edModo;
    if (!edModo && aeEl && !aeEl.hidden) cerrarEditor();
    const b = $("#alb-editar");
    document.body.classList.toggle("ed-fotos", edModo);
    pintarPolaroids();
    // FASE 2.19.2: «＋ Añadir foto o vídeo» solo se enseña dentro del modo
    // edición; la cabecera tiene altura fija y la galería no se mueve.
    const an = $("#alb-anadir"), nota = $("#alb-nota");
    if (an) an.hidden = !edModo;
    if (nota) nota.textContent = "";
    if (b) {
      b.setAttribute("aria-pressed", String(edModo));
      b.classList.toggle("on", edModo);
      b.title = edModo ? "Terminar de editar" : "Editar las fotos del álbum";
      b.focus();
    }
    APP.aviso(edModo ? "Modo edición: usa los controles de cada foto o añade nuevas" : "Modo edición cerrado");
  }

  // ---------- Editor de una foto (vista previa + Guardar/Cancelar) ----------
  function construirEditor() {
    const d = el("div", { clase: "alb-ed", id: "alb-ed", hidden: true, role: "dialog", "aria-modal": "true",
                          "aria-label": "Editar foto", "aria-labelledby": "alb-ed-tit" }, [
      el("div", { clase: "alb-ed-caja" }, [
        el("h3", { id: "alb-ed-tit", texto: "Editar foto" }),
        el("div", { clase: "alb-ed-cuerpo" }, [
          el("div", { clase: "alb-ed-prev" }, [
            el("div", { clase: "marco", id: "ae-marco" }, [el("img", { id: "ae-img", alt: "Vista previa de la foto" }),
              el("video", { id: "ae-video", muted: "", playsinline: "", preload: "metadata", hidden: true })]),
            el("p", { clase: "ae-pie", id: "ae-pie" })
          ]),
          el("div", { clase: "foto-ed", id: "ae-form" })
        ]),
        el("div", { clase: "foto-ed-acciones" }, [
          el("button", { type: "button", clase: "boton", id: "alb-ed-guardar", texto: "Guardar", onclick: guardarEditor }),
          el("button", { type: "button", clase: "boton sec", id: "alb-ed-cancelar", texto: "Cancelar", onclick: cancelarEditor })
        ]),
        el("p", { clase: "foto-ed-aviso", id: "alb-ed-aviso", role: "status", "aria-live": "polite" })
      ])
    ]);
    // Arrastrar la foto dentro del marco para encuadrarla (ratón o dedo)
    const img = d.querySelector("#ae-img");
    let arr = null;
    img.addEventListener("pointerdown", (e) => {
      if (!aeC || aeAccion !== "encuadre") return;
      e.preventDefault();
      arr = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: aeC.x, cy: aeC.y };
      try { img.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
      img.classList.add("arrastrando");
    });
    img.addEventListener("pointermove", (e) => {
      if (!arr || e.pointerId !== arr.id || !aeC) return;
      const r = img.getBoundingClientRect();
      if (!r.width || !r.height) return;
      aeC.x = arr.cx + (e.clientX - arr.x) * 100 / r.width;
      aeC.y = arr.cy + (e.clientY - arr.y) * 100 / r.height;
      limitar(aeC); pintarAePrev();
    });
    const fin = (e) => { if (!arr || e.pointerId !== arr.id) return; arr = null; img.classList.remove("arrastrando"); };
    img.addEventListener("pointerup", fin);
    img.addEventListener("pointercancel", fin);
    d.addEventListener("click", (e) => { if (e.target === d) cancelarEditor(); });   // clic en el fondo = cancelar
    return d;
  }

  function abrirEditor(i, accion) {
    const f = fotos[i]; if (!f || esOculta(f.archivo)) return;
    if (!aeEl) { aeEl = construirEditor(); document.body.appendChild(aeEl); document.addEventListener("keydown", teclasEditor); }
    aeFoto = f; aeAccion = accion; aeBorrar = false;
    aeC = confTrabajo(f.archivo);
    aeTxt = { titulo: f.titulo || "", desc: f.descripcion || "" };
    // FASE 2.19.2: vista previa para fotos (blob: si son añadidas) y vídeos.
    const esVideo = !!(f.agregada && f.tipo === "video");
    const im = $("#ae-img"), vi = $("#ae-video");
    const uPrev = urlDe(f) || (esVideo ? "" : SRC_NADA);
    if (esVideo) {
      im.hidden = true; im.removeAttribute("src");
      vi.hidden = false; if (uPrev) vi.src = uPrev; try { vi.load(); } catch (e) { /* nada */ }
    } else {
      vi.hidden = true; try { vi.pause(); } catch (e) { /* nada */ } vi.removeAttribute("src");
      im.hidden = false; im.src = uPrev;
    }
    im.alt = f.alt || "Vista previa de la foto";
    aeEl.hidden = false;
    pintarEditor();
    const prim = aeEl.querySelector("#ae-form button, #ae-form input, #ae-form textarea") || $("#alb-ed-cancelar");
    if (prim) prim.focus();
  }

  function teclasEditor(e) {
    if (!aeEl || aeEl.hidden) return;
    if (e.key === "Escape") cancelarEditor();
  }

  function pintarAePrev() {
    if (!aeEl || !aeC || !aeFoto) return;
    const marco = $("#ae-marco");
    marco.style.aspectRatio = arDe(aeC);
    // El mismo encuadre (giro/zoom/posición) se aplica a la foto o al vídeo.
    const t = trDe(aeC); const tr = t === "none" ? "" : t;
    const im = $("#ae-img"), vi = $("#ae-video");
    if (im) im.style.transform = tr;
    if (vi) vi.style.transform = tr;
    const pie = $("#ae-pie");
    pie.textContent = "";
    pie.appendChild(el("span", { clase: "v-titulo", texto: aeTxt.titulo }));
    const msg = [aeFoto.fecha, aeTxt.desc].filter(Boolean).join(" · ");
    if (msg) pie.appendChild(el("span", { clase: "v-msg", texto: msg }));
  }

  function formDe() {
    const fila = (hijos) => el("div", { clase: "foto-ed-fila" }, hijos);
    const acc = (hijos) => el("div", { clase: "foto-ed-acciones" }, hijos);
    const pista = (t) => el("p", { clase: "foto-ed-pista", texto: t });

    const extra = !!(aeFoto && aeFoto.agregada);
    const extraVideo = !!(extra && aeFoto.tipo === "video");
    if (aeAccion === "girar") {
      return el("div", {}, [
        fila([el("span", { texto: "Giro actual: " + aeC.giro + "°" })]),
        acc([
          el("button", { type: "button", clase: "boton", id: "ae-girar", texto: "↻ Girar 90°",
                         onclick: () => { aeC.giro = (aeC.giro + 90) % 360; pintarEditor(); } }),
          el("button", { type: "button", clase: "boton sec", id: "ae-girar-rest", texto: "Restaurar giro",
                         onclick: () => { aeC.giro = 0; pintarEditor(); } })
        ]),
        pista(extraVideo
          ? "Cuatro giros vuelven a la posición original. El vídeo no se modifica: el giro es CSS."
          : "Cuatro giros vuelven a la posición original. La foto del disco no se modifica: el giro es CSS.")
      ]);
    }

    if (aeAccion === "texto") {
      return el("div", {}, [
        el("label", {}, [el("span", { texto: "Título de la tarjeta" }),
          el("input", { type: "text", id: "ae-titulo", maxlength: "140", autocomplete: "off", value: aeTxt.titulo })]),
        el("label", {}, [el("span", { texto: "Texto al abrir la foto (vacío = sin texto)" }),
          el("textarea", { id: "ae-desc", rows: "2", maxlength: "700" , texto: aeTxt.desc })]),
        acc([el("button", { type: "button", clase: "boton sec", id: "ae-quitar-texto", texto: "Quitar texto",
                            onclick: () => { aeTxt = { titulo: "", desc: "" }; pintarEditor(); } })]),
        pista(extra
          ? "El texto se guarda junto al recuerdo añadido, solo en este dispositivo."
          : "El texto se guarda en el mismo sitio que el editor de contenidos (?editar=1).")
      ]);
    }

    if (aeAccion === "encuadre") {
      return el("div", {}, [
        fila([
          el("label", { for: "ae-zoom", texto: "Zoom" }),
          el("input", { type: "range", id: "ae-zoom", min: "100", max: "300", step: "5", value: String(Math.round(aeC.zoom * 100)) }),
          el("span", { id: "ae-zoom-val", texto: Math.round(aeC.zoom * 100) + "%" })
        ]),
        pista(extraVideo
          ? "Ajusta el zoom del vídeo dentro del marco. Nada se guarda hasta pulsar «Guardar»."
          : "Arrastra la foto dentro del marco para encuadrarla. Nada se guarda hasta pulsar «Guardar»."),
        acc([el("button", { type: "button", clase: "boton sec", id: "ae-rest-encuadre", texto: "Restaurar encuadre",
                            onclick: () => { aeC.zoom = 1; aeC.x = 0; aeC.y = 0; pintarEditor(); } })])
      ]);
    }

    // Más opciones: orientación, restaurar ajustes y eliminar con confirmación
    if (aeBorrar) {
      return el("div", {}, [
        el("p", { texto: (extra ? "¿Quitar «" : "¿Eliminar «") + (aeTxt.titulo || (extra ? "este recuerdo" : "esta foto")) + "» del álbum?" }),
        pista(extra
          ? "Este recuerdo se añadió desde este dispositivo: al quitarlo se borra de aquí y del almacenamiento del navegador. No se puede restaurar."
          : "El archivo original NO se borra: solo se oculta la foto del álbum. Puedes restaurarla mientras dure el modo edición."),
        acc([
          el("button", { type: "button", clase: "boton", id: "ae-borrar-si", texto: extra ? "Sí, quitar" : "Sí, eliminar", onclick: confirmarBorrar }),
          el("button", { type: "button", clase: "boton sec", id: "ae-borrar-no", texto: "No, volver",
                         onclick: () => { aeBorrar = false; pintarEditor(); } })
        ])
      ]);
    }
    const v = aeC.presentacion === "vertical";
    return el("div", {}, [
      fila([
        el("span", { texto: "Orientación" }),
        el("button", { type: "button", clase: v ? "boton" : "boton sec", id: "ae-vertical", texto: "Vertical",
                       "aria-pressed": String(v), onclick: () => { aeC.presentacion = "vertical"; pintarEditor(); } }),
        el("button", { type: "button", clase: v ? "boton sec" : "boton", id: "ae-horizontal", texto: "Horizontal",
                       "aria-pressed": String(!v), onclick: () => { aeC.presentacion = "horizontal"; pintarEditor(); } })
      ]),
      acc([
        el("button", { type: "button", clase: "boton sec", id: "ae-restaurar", texto: "Restaurar ajustes",
                       onclick: () => { aeC = { presentacion: "vertical", zoom: 1, x: 0, y: 0, giro: 0 }; pintarEditor(); } }),
        el("button", { type: "button", clase: "boton sec", id: "ae-borrar", texto: extra ? "Quitar del álbum" : "Eliminar foto",
                       onclick: () => { aeBorrar = true; pintarEditor(); } })
      ]),
      pista(extra
        ? "«Restaurar ajustes» devuelve el recuerdo a como estaba (orientación, encuadre y giro). «Quitar» lo borra del álbum y de este dispositivo."
        : "«Restaurar ajustes» devuelve la foto a como estaba (orientación, encuadre y giro). «Eliminar» solo la oculta del álbum.")
    ]);
  }

  function pintarEditor() {
    if (!aeEl || !aeFoto || !aeC) return;
    $("#alb-ed-tit").textContent = "Editar: " + (aeTxt.titulo || aeFoto.titulo || "foto");
    $("#alb-ed-aviso").textContent = "";
    pintarAePrev();
    const form = $("#ae-form");
    form.textContent = "";
    form.appendChild(formDe());
    // Entradas con vista previa en vivo (se conectan en cada repintado:
    // así nunca quedan dos oyentes para el mismo nodo)
    const t = form.querySelector("#ae-titulo");
    if (t) t.addEventListener("input", () => { aeTxt.titulo = t.value; pintarAePrev(); });
    const ds = form.querySelector("#ae-desc");
    if (ds) ds.addEventListener("input", () => { aeTxt.desc = ds.value; pintarAePrev(); });
    const z = form.querySelector("#ae-zoom");
    if (z) z.addEventListener("input", () => {
      aeC.zoom = Math.max(1, Math.min(4, Number(z.value) / 100));
      limitar(aeC);
      const lv = form.querySelector("#ae-zoom-val"); if (lv) lv.textContent = Math.round(aeC.zoom * 100) + "%";
      pintarAePrev();
    });
  }

  function guardarEditor() {
    const f = aeFoto; if (!f || !aeC) return;
    const n = CFG.fotos.indexOf(f);
    const extra = !!f.agregada;
    if (aeAccion === "texto") {
      if (extra) {
        // FASE 2.19.2: el texto de un recuerdo añadido vive con sus metadatos
        // («recuerdos-media-v1»); nunca se toca CONFIG.fotos ni «ediciones-v1».
        const m = MEDIA.find((x) => x.id === f.id);
        if (m) { m.titulo = aeTxt.titulo; m.descripcion = aeTxt.desc; guardarMediaMeta(); }
        f.titulo = aeTxt.titulo; f.descripcion = aeTxt.desc;
        f.alt = aeTxt.titulo || f.alt;
        visor.forEach((v) => { if (v.archivo === f.archivo) { v.titulo = aeTxt.titulo; v.pie = [f.fecha, aeTxt.desc].filter(Boolean).join(" · "); } });
        TODAS.forEach((t) => { if (t.archivo === f.archivo) t.nombre = aeTxt.titulo || "Recuerdo añadido"; });
      } else {
        guardarCampo("fotos." + n + ".titulo", aeTxt.titulo);
        guardarCampo("fotos." + n + ".descripcion", aeTxt.desc);
        f.titulo = aeTxt.titulo; f.descripcion = aeTxt.desc;      // por si este navegador no deja guardar
        visor.forEach((v) => { if (v.ruta === "fotos." + n + ".titulo") { v.titulo = aeTxt.titulo; v.pie = [f.fecha, aeTxt.desc].filter(Boolean).join(" · "); } });
      }
    }
    const e = (PF[f.archivo] && typeof PF[f.archivo] === "object") ? PF[f.archivo] : {};
    if (esDefecto(aeC)) {
      if (e.oculta) { delete e.presentacion; delete e.zoom; delete e.x; delete e.y; delete e.giro; }
      else delete PF[f.archivo];
    } else {
      e.presentacion = aeC.presentacion; e.zoom = +aeC.zoom.toFixed(3);
      e.x = +aeC.x.toFixed(3); e.y = +aeC.y.toFixed(3); e.giro = giroDe(aeC.giro);
      PF[f.archivo] = e;
    }
    const ok = guardarPF();
    const accion = aeAccion;
    cerrarEditor();
    pintarPolaroids();
    if (extra) pintarRompeFotos();
    enfocarTras(extra ? fotos.indexOf(f) : n, accion);
    APP.aviso(ok ? "Foto guardada ✓" : "Guardado solo en esta sesión (sin almacenamiento)");
  }

  function cancelarEditor() {
    if (!aeEl || aeEl.hidden) return;
    const f = aeFoto, accion = aeAccion;
    cerrarEditor();
    if (f) enfocarTras(f.agregada ? fotos.indexOf(f) : CFG.fotos.indexOf(f), accion);   // la foto queda tal cual estaba
  }

  function confirmarBorrar() {
    const f = aeFoto; if (!f) return;
    // FASE 2.19.2: los recuerdos añadidos se borran de verdad (no hay
    // archivo original en disco que conservar); los de config se ocultan.
    if (f.agregada) {
      cerrarEditor();
      quitarMedia(f).then(() => { const hb = $("#alb-editar"); if (hb) hb.focus(); });
      return;
    }
    const e = (PF[f.archivo] && typeof PF[f.archivo] === "object") ? PF[f.archivo] : {};
    e.oculta = 1; PF[f.archivo] = e;
    const ok = guardarPF();
    const n = CFG.fotos.indexOf(f);
    cerrarEditor();
    pintarPolaroids(); pintarRompeFotos();
    enfocarTras(n, null);
    APP.aviso(ok ? "Foto eliminada del álbum ✓ (archivo original conservado)" : "No se pudo guardar el cambio");
  }

  function cerrarEditor() {
    if (aeEl) aeEl.hidden = true;
    aeFoto = null; aeAccion = ""; aeC = null; aeTxt = null; aeBorrar = false;
  }

  // ---------- Visor (lightbox) ----------
  let vEl = null, vIdx = 0, vPrevFoco = null;
  function abrirVisor(i) {
    vPrevFoco = document.activeElement;
    if (!vEl) {
      // aria-describedby: al abrir, el lector de pantalla anuncia también el pie
      // (título + mensaje); el figcaption lleva aria-live para que se anuncie
      // cada vez que se cambia de foto.
      vEl = el("div", { clase: "visor", role: "dialog", "aria-modal": "true", "aria-label": "Visor de fotos", "aria-describedby": "v-pie" }, [
        el("button", { type: "button", clase: "boton sec cerrar", id: "v-cerrar", texto: "Cerrar", onclick: cerrarVisor }),
        el("span", { id: "v-ed-prev", clase: "foto-prev", hidden: true, texto: "Vista previa — aún no se ha guardado" }),
        el("figure", {}, [el("img", { id: "v-img", alt: "" }),
          el("video", { id: "v-video", controls: "", playsinline: "", preload: "metadata", hidden: true }),
          el("figcaption", { id: "v-pie", "aria-live": "polite" })]),
        el("div", { clase: "controles" }, [
          el("button", { type: "button", clase: "boton", id: "v-ant", "aria-label": "Anterior", texto: "◀", onclick: () => mover(-1) }),
          el("span", { id: "v-cuenta", style: "min-width:70px;text-align:center;font-weight:700" }),
          el("button", { type: "button", clase: "boton", id: "v-sig", "aria-label": "Siguiente", texto: "▶", onclick: () => mover(1) }),
          el("button", { type: "button", clase: "boton sec", id: "v-editar", texto: "✏️ Editar", hidden: true, onclick: abrirEdicion })
        ]),
        construirPanelEd()
      ]);
      // deslizar con el dedo (NO mientras se está editando la foto)
      let x0 = null;
      vEl.addEventListener("pointerdown", (e) => { x0 = edI >= 0 ? null : e.clientX; });
      vEl.addEventListener("pointerup", (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 60) mover(e.clientX < x0 ? 1 : -1); x0 = null; });
      vEl.addEventListener("click", (e) => { if (e.target === vEl) cerrarVisor(); });
      document.body.appendChild(vEl);
      document.addEventListener("keydown", teclasVisor);
      conectarEditor();
    }
    vEl.hidden = false;
    mostrarVisor(i);
    $("#v-cerrar").focus();
  }
  function mostrarVisor(i) {
    vIdx = (i + visor.length) % visor.length;
    const it = visor[vIdx];
    const img = $("#v-img"), vid = $("#v-video");
    // FASE 2.19.2: las fotos y vídeos añadidos usan su URL local (blob:/data:);
    // los vídeos se ven con <video controls> y las fotos con <img>.
    const esVideo = !!(it && it.agregada && it.tipo === "video");
    const u = it.agregada ? urlDe(it) : (RUTA + it.archivo + ".jpg");
    if (esVideo) {
      img.hidden = true; img.removeAttribute("src");
      vid.hidden = false;
      if (u) {
        if (vid.getAttribute("src") !== u) vid.src = u;
        try { vid.load(); } catch (e) { /* nada */ }
      }
      vid.setAttribute("aria-label", (it.titulo || "Vídeo añadido") + " (vídeo)");
    } else {
      if (vid) {
        vid.hidden = true; try { vid.pause(); } catch (e) { /* nada */ }
        vid.removeAttribute("src"); try { vid.load(); } catch (e) { /* nada */ }
      }
      img.hidden = false;
      img.src = u || SRC_NADA;
      img.alt = it.alt || it.titulo;
    }
    // FASE 2.19: sin edición, el visor muestra la FOTO ORIGINAL tal como
    // está en disco (el encuadre vive en la tarjeta del álbum); mientras
    // se edita se queda la vista previa que está en el panel.
    if (edI < 0) {
      if (img) { img.style.aspectRatio = ""; img.style.objectFit = ""; img.style.transform = ""; }
      if (vid) { vid.style.aspectRatio = ""; vid.style.objectFit = ""; vid.style.transform = ""; }
    }
    const eb = $("#v-editar");
    if (eb) eb.hidden = edI >= 0 || !editable(vIdx);
    // Pie a dos líneas: título (siempre) + mensaje (la descripcion de config);
    // el aria-live del figcaption lo anuncia al abrir y al cambiar de foto.
    const pieEl = $("#v-pie");
    pieEl.textContent = "";
    pieEl.appendChild(el("span", { clase: "v-titulo", texto: it.titulo, ruta: it.ruta || null }));
    if (it.pie) pieEl.appendChild(el("span", { clase: "v-msg", texto: it.pie }));
    $("#v-cuenta").textContent = (vIdx + 1) + " / " + visor.length;
    APP.marca("foto:" + it.archivo);
    // Precarga la siguiente (solo fotos del álbum original; las añadidas ya están en memoria)
    const sig = visor[(vIdx + 1) % visor.length];
    if (sig && !sig.agregada) { const pre = new Image(); pre.src = RUTA + sig.archivo + ".jpg"; }
  }
  // FASE 2.19.1 (§4): al navegar se SALTAN las fotos eliminadas
  function visibleVisor(i) { const it = visor[i]; return !!it && !esOculta(it.archivo); }
  function saltarVisible(d) {
    let i = vIdx;
    for (let n = 0; n < visor.length; n++) { i = (i + d + visor.length) % visor.length; if (visibleVisor(i)) return i; }
    return vIdx;
  }
  const mover = (d) => { if (edI >= 0) cancelarEdicion(); const j = saltarVisible(d); if (j !== vIdx) mostrarVisor(j); };
  function cerrarVisor() {
    if (edI >= 0) cancelarEdicion();
    const vid = $("#v-video"); if (vid) { try { vid.pause(); } catch (e) { /* nada */ } }
    if (vEl) vEl.hidden = true;
    if (vPrevFoco && vPrevFoco.focus) vPrevFoco.focus();
  }
  function teclasVisor(e) {
    if (!vEl || vEl.hidden) return;
    if (e.key === "Escape") { if (edI >= 0) cancelarEdicion(); else cerrarVisor(); }
    else if (edI >= 0) return;                    // en edición no navega
    else if (e.key === "ArrowLeft") mover(-1);
    else if (e.key === "ArrowRight") mover(1);
  }

  // ============================================================
  //  FASE 2.19 (§1) — PANEL DE EDICIÓN DE LA FOTO ABIERTA
  // ------------------------------------------------------------
  //  Todo lo que se cambia aquí es una VISTA PREVIA: la tarjeta del
  //  álbum y los datos guardados no se tocan hasta «Guardar».
  // ============================================================
  let edI = -1, edC = null, edArr = null;   // foto en edición, presentación en curso, arrastre

  // FASE 2.19.2: también son editables (texto/encuadre) los recuerdos añadidos.
  function editable(i) { const it = visor[i]; return !!(it && (it.ruta || it.agregada)); }
  function edFoto() {
    const it = visor[edI];
    if (!it) return null;
    if (it.agregada) return fotos.find((f) => f.archivo === it.archivo) || null;
    if (!it.ruta) return null;
    const n = Number(String(it.ruta).split(".")[1]);
    return isFinite(n) ? CFG.fotos[n] : null;
  }

  function construirPanelEd() {
    return el("div", { clase: "foto-ed", id: "v-ed", hidden: true, "aria-label": "Editar foto" }, [
      el("h4", { texto: "✏️ Editar foto" }),
      el("label", {}, [el("span", { texto: "Título de la tarjeta" }),
        el("input", { type: "text", id: "v-ed-titulo", maxlength: "140", autocomplete: "off" })]),
      el("label", {}, [el("span", { texto: "Texto al abrir la foto (vacío = sin texto)" }),
        el("textarea", { id: "v-ed-desc", rows: "2", maxlength: "700" })]),
      el("div", { clase: "foto-ed-fila" }, [
        el("span", { texto: "Presentación" }),
        el("button", { type: "button", clase: "boton", id: "v-ed-vertical", texto: "Vertical", "aria-pressed": "true", onclick: () => ponPresentacion("vertical") }),
        el("button", { type: "button", clase: "boton sec", id: "v-ed-horizontal", texto: "Horizontal", "aria-pressed": "false", onclick: () => ponPresentacion("horizontal") })
      ]),
      el("div", { clase: "foto-ed-fila" }, [
        el("label", { for: "v-ed-zoom", texto: "Zoom" }),
        el("input", { type: "range", id: "v-ed-zoom", min: "100", max: "300", step: "5", value: "100" }),
        el("span", { id: "v-ed-zoom-val", texto: "100%" })
      ]),
      el("p", { clase: "foto-ed-pista", texto: "Arrastra la foto para encuadrarla dentro del marco. Nada se guarda hasta pulsar «Guardar»." }),
      el("div", { clase: "foto-ed-acciones" }, [
        el("button", { type: "button", clase: "boton", id: "v-ed-guardar", texto: "Guardar", onclick: guardarEdicion }),
        el("button", { type: "button", clase: "boton sec", id: "v-ed-cancelar", texto: "Cancelar", onclick: cancelarEdicion })
      ]),
      el("p", { clase: "foto-ed-aviso", id: "v-ed-aviso", role: "status", "aria-live": "polite" })
    ]);
  }

  // Texto: MISMO almacén que el editor de contenidos (?editar=1)
  function guardarCampo(ruta, valor) {
    const EA = window.EDICIONES_APP;
    if (!EA || !EA.leer || !EA.guardar) return false;
    const m = EA.leer();
    m[ruta] = valor;
    if (!EA.guardar(m)) return false;
    if (EA.poner) EA.poner(ruta, valor);
    return true;
  }

  // Medio visible ahora mismo en el visor: la foto o, si es un vídeo añadido, el vídeo.
  function medioVisor() {
    const vi = $("#v-video"), im = $("#v-img");
    return (vi && !vi.hidden) ? vi : im;
  }

  // Vista previa en vivo (foto + pie) SIN tocar el álbum
  function pintarPrev() {
    if (edI < 0 || !edC) return;
    const img = medioVisor();
    img.style.aspectRatio = arDe(edC);
    img.style.objectFit = "cover";
    img.style.transform = trDe(edC);
    const f = edFoto() || {};
    const pie = $("#v-pie");
    const t = pie.querySelector(".v-titulo");
    if (t) t.textContent = $("#v-ed-titulo").value;
    const msg = [f.fecha, $("#v-ed-desc").value].filter(Boolean).join(" · ");
    let m = pie.querySelector(".v-msg");
    if (msg) {
      if (!m) { m = el("span", { clase: "v-msg" }); pie.appendChild(m); }
      m.textContent = msg;
    } else if (m) { m.remove(); }
    $("#v-ed-zoom-val").textContent = Math.round(edC.zoom * 100) + "%";
  }

  function ponPresentacion(p) {
    if (edI < 0 || !edC) return;
    edC.presentacion = p === "horizontal" ? "horizontal" : "vertical";
    const v = edC.presentacion === "vertical";
    $("#v-ed-vertical").setAttribute("aria-pressed", String(v));
    $("#v-ed-vertical").classList.toggle("sec", !v);
    $("#v-ed-horizontal").setAttribute("aria-pressed", String(!v));
    $("#v-ed-horizontal").classList.toggle("sec", v);
    pintarPrev();
  }

  function abrirEdicion() {
    if (edI >= 0 || !editable(vIdx)) return;
    edI = vIdx;
    edC = confDe(visor[vIdx].archivo);
    const f = edFoto() || {};
    $("#v-ed-titulo").value = f.titulo || "";
    $("#v-ed-desc").value = f.descripcion || "";
    $("#v-ed-zoom").value = String(Math.round(edC.zoom * 100));
    $("#v-ed").hidden = false;
    $("#v-ed-prev").hidden = false;
    $("#v-editar").hidden = true;
    $("#v-ed-aviso").textContent = "";
    $("#v-pie").setAttribute("aria-live", "off");      // no anunciar cada tecla
    vEl.classList.add("editando");
    ponPresentacion(edC.presentacion);
    pintarPrev();
    $("#v-ed-titulo").focus();
  }

  function restaurarVisor() {
    const img = $("#v-img"), vid = $("#v-video");
    if (img) { img.style.aspectRatio = ""; img.style.objectFit = ""; img.style.transform = ""; }
    if (vid) { vid.style.aspectRatio = ""; vid.style.objectFit = ""; vid.style.transform = ""; }
    if (vEl) vEl.classList.remove("editando");
    $("#v-pie").setAttribute("aria-live", "polite");
  }

  function cerrarPanel() {
    $("#v-ed").hidden = true;
    $("#v-ed-prev").hidden = true;
    $("#v-ed-aviso").textContent = "";
    restaurarVisor();
  }

  function cancelarEdicion() {
    if (edI < 0) return;
    const i = edI;
    edI = -1; edC = null; edArr = null;
    cerrarPanel();
    mostrarVisor(i);                       // la foto original, tal cual estaba
    const ed = $("#v-editar");
    if (ed && !ed.hidden) ed.focus();
  }

  function guardarEdicion() {
    if (edI < 0) return;
    const i = edI, it = visor[i], f = edFoto();
    if (!f) { cancelarEdicion(); return; }
    const titulo = $("#v-ed-titulo").value;
    const desc = $("#v-ed-desc").value;
    if (f.agregada) {
      // FASE 2.19.2: el texto de un recuerdo añadido vive en «recuerdos-media-v1».
      const m = MEDIA.find((x) => x.id === f.id);
      if (m) { m.titulo = titulo; m.descripcion = desc; guardarMediaMeta(); }
      TODAS.forEach((t) => { if (t.archivo === f.archivo) t.nombre = titulo || "Recuerdo añadido"; });
    } else {
      const base = "fotos." + CFG.fotos.indexOf(f);
      guardarCampo(base + ".titulo", titulo);
      guardarCampo(base + ".descripcion", desc);
    }
    f.titulo = titulo;                      // por si este navegador no deja guardar
    f.descripcion = desc;
    if (f.agregada) f.alt = titulo || (f.tipo === "video" ? "Vídeo añadido" : "Foto añadida");
    if (esDefecto(edC)) delete PF[f.archivo];
    else PF[f.archivo] = { presentacion: edC.presentacion, zoom: +edC.zoom.toFixed(3), x: +edC.x.toFixed(3), y: +edC.y.toFixed(3) };
    const ok = guardarPF();
    it.titulo = titulo;
    it.alt = f.alt;
    it.pie = [f.fecha, desc].filter(Boolean).join(" · ");
    edI = -1; edC = null; edArr = null;
    cerrarPanel();
    mostrarVisor(i);
    pintarPolaroids();
    APP.aviso(ok ? "Foto guardada ✓" : "Guardado solo en esta sesión (sin almacenamiento)");
  }

  function conectarEditor() {
    // FASE 2.19.2: el arrastre sirve igual para la foto (<img>) y para el vídeo (<video>).
    const medios = [$("#v-img"), $("#v-video")].filter(Boolean);
    $("#v-ed-titulo").addEventListener("input", pintarPrev);
    $("#v-ed-desc").addEventListener("input", pintarPrev);
    $("#v-ed-zoom").addEventListener("input", (e) => {
      if (edI < 0 || !edC) return;
      edC.zoom = Math.max(1, Math.min(4, Number(e.target.value) / 100));
      limitar(edC);
      pintarPrev();
    });
    // Arrastrar la foto dentro del marco (ratón o dedo)
    medios.forEach((img) => {
      img.addEventListener("pointerdown", (e) => {
        if (edI < 0 || !edC) return;
        e.preventDefault();
        edArr = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: edC.x, cy: edC.y };
        try { img.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
        img.classList.add("arrastrando");
      });
      img.addEventListener("pointermove", (e) => {
        if (!edArr || e.pointerId !== edArr.id || edI < 0) return;
        const r = img.getBoundingClientRect();
        if (!r.width || !r.height) return;
        edC.x = edArr.cx + (e.clientX - edArr.x) * 100 / r.width;
        edC.y = edArr.cy + (e.clientY - edArr.y) * 100 / r.height;
        limitar(edC);
        pintarPrev();
      });
      const fin = (e) => {
        if (!edArr || e.pointerId !== edArr.id) return;
        edArr = null; img.classList.remove("arrastrando");
      };
      img.addEventListener("pointerup", fin);
      img.addEventListener("pointercancel", fin);
    });
  }

  // ---------- Rompecabezas ----------
  const TODAS = [];
  if (P) TODAS.push({ archivo: P.composicion, w: 1600, h: 1000, nombre: P.titulo || "De pequeños" });
  // FASE 2.19.2: las fotos añadidas también valen para el rompecabezas;
  // los vídeos añadidos NO (son piezas quietas, no se pueden recortar).
  fotos.forEach((f, i) => { if (f.tipo !== "video") TODAS.push({ archivo: f.archivo, w: f.w, h: f.h, nombre: f.titulo || "Recuerdo " + (i + 1), agregada: !!f.agregada }); });
  if (P && P.nino) TODAS.push({ archivo: P.nino.archivo, w: P.nino.w, h: P.nino.h, nombre: P.nino.pie });
  if (P && P.nina) TODAS.push({ archivo: P.nina.archivo, w: P.nina.w, h: P.nina.h, nombre: P.nina.pie });

  const R = { foto: TODAS[0], n: 3, orden: [], sel: -1, movs: 0, seg: 0, iniciado: false, listo: false, timer: null, celdas: [] };

  function formato(s) { return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + s % 60; }
  function pintarTiempo() { $("#rompe-tiempo").textContent = formato(R.seg); }
  function pararTiempo() { if (R.timer) { clearInterval(R.timer); R.timer = null; } }
  function seguirTiempo() {
    pararTiempo();
    if (R.iniciado && !R.listo && APP.actual() === "recuerdos" && !document.hidden) {
      R.timer = setInterval(() => { R.seg++; pintarTiempo(); }, 1000);
    }
  }

  function estiloPieza(div, id) {
    const n = R.n, c = id % n, f = Math.floor(id / n);
    div.style.backgroundImage = "url(" + urlDe(R.foto) + ")";
    div.style.backgroundSize = (n * 100) + "% " + (n * 100) + "%";
    div.style.backgroundPosition = (n > 1 ? c * 100 / (n - 1) : 0) + "% " + (n > 1 ? f * 100 / (n - 1) : 0) + "%";
  }

  function mezclar() {
    const t = R.n * R.n;
    const o = Array.from({ length: t }, (_, i) => i);
    // Mezcla aleatoria; se repite hasta que ninguna pieza quede en su sitio (cualquier orden se resuelve intercambiando)
    let aciertos = t;
    for (let intento = 0; intento < 200 && aciertos > 0; intento++) {
      for (let i = t - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = o[i]; o[i] = o[j]; o[j] = x; }
      aciertos = o.filter((v, i) => v === i).length;
    }
    return o;
  }

  function ajustarTablero() {
    const tab = $("#tablero");
    const wrap = tab.parentNode;
    const ratio = R.foto.w / R.foto.h;
    const maxAlto = Math.max(260, window.innerHeight * 0.72);
    const ancho = Math.min(wrap.clientWidth || 600, maxAlto * ratio, 760);
    tab.style.width = Math.floor(ancho) + "px";
    tab.style.aspectRatio = R.foto.w + " / " + R.foto.h;
  }

  function nuevoJuego() {
    pararTiempo();
    R.orden = mezclar(); R.sel = -1; R.movs = 0; R.seg = 0; R.iniciado = false; R.listo = false;
    $("#rompe-ok").hidden = true;
    $("#rompe-mov").textContent = "0 movimientos";
    pintarTiempo();
    $("#rompe-referencia").src = urlDe(R.foto);
    $("#rompe-referencia").alt = "Foto de referencia: " + R.foto.nombre;
    const tab = $("#tablero");
    tab.textContent = "";
    tab.style.gridTemplateColumns = "repeat(" + R.n + ", 1fr)";
    tab.style.gridTemplateRows = "repeat(" + R.n + ", 1fr)";
    ajustarTablero();
    R.celdas = [];
    R.orden.forEach((id, pos) => {
      const d = el("div", { clase: "pieza", "data-pos": pos, role: "button", tabindex: "0", "aria-label": "Pieza " + (pos + 1) });
      estiloPieza(d, id);
      R.celdas.push(d); tab.appendChild(d);
    });
    marcarCorrectas();
  }

  function marcarCorrectas() {
    R.celdas.forEach((d, pos) => d.classList.toggle("correcta", R.orden[pos] === pos));
  }

  function intercambiar(a, b) {
    if (a === b || R.listo) return;
    const x = R.orden[a]; R.orden[a] = R.orden[b]; R.orden[b] = x;
    estiloPieza(R.celdas[a], R.orden[a]);
    estiloPieza(R.celdas[b], R.orden[b]);
    R.movs++;
    $("#rompe-mov").textContent = R.movs + (R.movs === 1 ? " movimiento" : " movimientos");
    if (!R.iniciado) { R.iniciado = true; seguirTiempo(); }
    marcarCorrectas();
    if (R.orden.every((v, i) => v === i)) terminar();
  }

  function terminar() {
    R.listo = true; pararTiempo();
    const ok = $("#rompe-ok"); ok.hidden = false; ok.textContent = "";
    // FASE 2.11.2: el mensaje lleva su propio formato enriquecido
    const msgRom = document.createElement("span");
    ok.appendChild(msgRom);
    ok.appendChild(document.createTextNode(" "));
    msgRom.textContent = CFG.mensajeRompecabezas || "";
    if (window.EDICIONES_APP && window.EDICIONES_APP.pintar) window.EDICIONES_APP.pintar(msgRom, "mensajeRompecabezas");
    if (CFG.mostrarPendientes) ok.appendChild(APP.pend());
    ok.appendChild(el("br"));
    ok.appendChild(document.createTextNode("Tiempo " + formato(R.seg) + " · " + R.movs + " movimientos"));
    APP.marca("puzzle:" + R.n); APP.marca("puzzle:foto:" + R.foto.archivo); APP.marca("puzzle:any");
  }

  // Tocar dos piezas o arrastrar una sobre otra
  function conectarTablero() {
    const tab = $("#tablero");
    let arr = null;   // {pos, x0, y0, arrastra, fantasma}
    const posDe = (x, y) => { const e = document.elementFromPoint(x, y); const p = e && e.closest ? e.closest(".pieza") : null; return p ? +p.dataset.pos : -1; };
    function limpiarMarcas() { R.celdas.forEach((d) => d.classList.remove("destino", "arrastrando")); }

    tab.addEventListener("pointerdown", (e) => {
      if (R.listo) return;
      const pos = posDe(e.clientX, e.clientY);
      if (pos < 0) return;
      arr = { pos, x0: e.clientX, y0: e.clientY, arrastra: false, fantasma: null, id: e.pointerId };
      try { tab.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
    });
    tab.addEventListener("pointermove", (e) => {
      if (!arr || e.pointerId !== arr.id) return;
      if (!arr.arrastra && Math.hypot(e.clientX - arr.x0, e.clientY - arr.y0) > 9) {
        arr.arrastra = true;
        const orig = R.celdas[arr.pos], r = orig.getBoundingClientRect();
        const f = el("div", { clase: "fantasma" });
        f.style.width = r.width + "px"; f.style.height = r.height + "px";
        f.style.backgroundImage = orig.style.backgroundImage; f.style.backgroundSize = orig.style.backgroundSize; f.style.backgroundPosition = orig.style.backgroundPosition;
        document.body.appendChild(f); arr.fantasma = f; arr.ancho = r.width; arr.alto = r.height;
        orig.classList.add("arrastrando");
        if (R.sel >= 0) { R.celdas[R.sel].classList.remove("elegida"); R.sel = -1; }
      }
      if (arr.arrastra) {
        arr.fantasma.style.left = (e.clientX - arr.ancho / 2) + "px";
        arr.fantasma.style.top = (e.clientY - arr.alto / 2) + "px";
        R.celdas.forEach((d) => d.classList.remove("destino"));
        const t = posDe(e.clientX, e.clientY);
        if (t >= 0 && t !== arr.pos) R.celdas[t].classList.add("destino");
      }
    });
    function soltar(e) {
      if (!arr || e.pointerId !== arr.id) return;
      const a = arr; arr = null;
      if (a.fantasma) a.fantasma.remove();
      limpiarMarcas();
      if (a.arrastra) { const t = posDe(e.clientX, e.clientY); if (t >= 0) intercambiar(a.pos, t); return; }
      const pos = posDe(e.clientX, e.clientY);
      if (pos < 0) return;
      if (R.sel < 0) { R.sel = pos; R.celdas[pos].classList.add("elegida"); }
      else if (R.sel === pos) { R.celdas[pos].classList.remove("elegida"); R.sel = -1; }
      else { const s = R.sel; R.celdas[s].classList.remove("elegida"); R.sel = -1; intercambiar(s, pos); }
    }
    tab.addEventListener("pointerup", soltar);
    tab.addEventListener("pointercancel", (e) => { if (arr && arr.fantasma) arr.fantasma.remove(); arr = null; limpiarMarcas(); });
    // Con teclado: Enter/Espacio elige y cambia
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const p = e.target.closest ? e.target.closest(".pieza") : null; if (!p) return;
      e.preventDefault();
      const pos = +p.dataset.pos;
      if (R.sel < 0) { R.sel = pos; p.classList.add("elegida"); }
      else if (R.sel === pos) { p.classList.remove("elegida"); R.sel = -1; }
      else { const s = R.sel; R.celdas[s].classList.remove("elegida"); R.sel = -1; intercambiar(s, pos); }
    });
  }

  // FASE 2.19.1 (§4): la lista del rompecabezas se repinta para que una
  // foto eliminada deje de ofrecerse (el fichero sigue en disco).
  function pintarRompeFotos() {
    const fs = $("#rompe-fotos"); if (!fs) return;
    const lista = TODAS.filter((f) => !esOculta(f.archivo));
    fs.textContent = "";
    if (!lista.length) return;
    if (!R.foto || esOculta(R.foto.archivo)) { R.foto = lista[0]; if (R.celdas.length) nuevoJuego(); }
    lista.forEach((f) => {
      const b = el("button", { type: "button", "aria-label": "Foto: " + f.nombre, "aria-pressed": f === R.foto ? "true" : "false", onclick: () => {
        R.foto = f; APP.$$("#rompe-fotos button").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); nuevoJuego();
      } }, [el("img", { src: urlMiniDe(f), alt: "", loading: "lazy", width: 58, height: 58 })]);
      fs.appendChild(b);
    });
  }

  function construirRompe() {
    pintarRompeFotos();
    const tam = $("#rompe-tamanos");
    [3, 4, 5].forEach((n) => {
      const b = el("button", { type: "button", clase: "boton sec", "aria-pressed": n === R.n ? "true" : "false", texto: n + "×" + n, onclick: () => {
        R.n = n; APP.$$("#rompe-tamanos button").forEach((x) => { const on = x === b; x.setAttribute("aria-pressed", on ? "true" : "false"); x.classList.toggle("sec", !on); }); nuevoJuego();
      } });
      if (n === R.n) b.classList.remove("sec");
      tam.appendChild(b);
    });
    $("#rompe-reiniciar").addEventListener("click", nuevoJuego);
    $("#rompe-ref").addEventListener("click", (e) => {
      const r = $("#rompe-referencia"); r.hidden = !r.hidden;
      e.currentTarget.setAttribute("aria-pressed", String(!r.hidden));
      e.currentTarget.textContent = r.hidden ? "Ver foto de referencia" : "Ocultar referencia";
    });
    conectarTablero();
    let rz = null;
    window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (R.celdas.length) ajustarTablero(); }, 150); });
  }

  // ---------- Pestañas Álbum / Rompecabezas ----------
  function pestana(cual) {
    const a = cual === "album";
    $("#tab-album").setAttribute("aria-selected", String(a)); $("#tab-rompe").setAttribute("aria-selected", String(!a));
    $("#panel-album").hidden = !a; $("#panel-rompe").hidden = a;
    if (!a) { if (!R.celdas.length) nuevoJuego(); else ajustarTablero(); seguirTiempo(); } else pararTiempo();
  }

  APP.registrar("recuerdos", {
    iniciar() {
      construirAlbum(); construirRompe();
      $("#tab-album").addEventListener("click", () => pestana("album"));
      $("#tab-rompe").addEventListener("click", () => pestana("rompe"));
      // FASE 2.19.1 (§4): el ÚNICO botón de la cabecera del álbum abre y
      // cierra el modo edición general (la galería no lleva botones por foto).
      const albEd = $("#alb-editar");
      if (albEd) albEd.addEventListener("click", alternarEdicion);
      // FASE 2.19.2: «＋ Añadir foto o vídeo» abre el selector de archivos del
      // sistema (input file sin `capture`: en PC elige archivos; en el celular
      // abre la galería). Al elegir, las fotos/vídeos se añaden al final.
      const albAn = $("#alb-anadir"), albFile = $("#alb-file");
      if (albAn && albFile) {
        albAn.addEventListener("click", () => { try { albFile.click(); } catch (e) { /* nada */ } });
        albFile.addEventListener("change", () => {
          const lista = albFile.files ? Array.from(albFile.files) : [];
          albFile.value = "";
          if (lista.length) anadirArchivosMedia(lista);
        });
      }
      if (CFG.mostrarPendientes) {
        const h = $("#recuerdos h2"); h.appendChild(APP.pend("títulos y fechas pendientes"));
      }
    },
    mostrar() { if (!$("#panel-rompe").hidden) { if (!R.celdas.length) nuevoJuego(); ajustarTablero(); seguirTiempo(); } },
    ocultar(razon) { pararTiempo(); if (razon === "cambio" && vEl && !vEl.hidden) cerrarVisor(); }
  });
  // FASE 2.19 (§1): además de lo de siempre, la API expone el editor
  // de fotos para que las pruebas puedan leer la presentación guardada.
  // FASE 2.19.1 (§4): también el modo edición general del álbum.
  window.RECUERDOS = { visor, TODAS, abrirVisor, estado: R, intercambiar,
                       conf: confDe, claveFotos: CLAVE_PF,
                       edicion: () => edI, pintarAlbum: pintarPolaroids,
                       modoEdicion: () => edModo, esOculta: esOculta,
                       media: { clave: CLAVE_MEDIA, claveDatos: CLAVE_MEDIA_DATOS, bd: BD_MEDIA, store: STORE_MEDIA,
                                listos: MEDIA_LISTOS, anadir: anadirArchivosMedia, vaciar: vaciarMedia,
                                quitar: quitarMedia, meta: () => MEDIA.slice(),
                                urls: () => Array.from(URLS_MEDIA.keys()) } };
})();
