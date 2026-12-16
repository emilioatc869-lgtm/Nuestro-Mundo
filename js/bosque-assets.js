/* ============================================================
   NUESTRO BOSQUE — FASE 2.2: RECURSOS UNIVERSALES (BOSQUE_ASSETS)
   ------------------------------------------------------------
   Importa, almacena, organiza, consulta y previsualiza PNG y
   spritesheets SIN tocar la lógica del juego (IA, stats,
   física, hitbox) ni el dibujo Original de BOSQUE_SKINS.

   · Categorías: personajes, enemigos, jefes, efectos, biomas, otros.
   · El Blob PNG se guarda TAL CUAL: nunca se recodifica, así que
     transparencia y dimensiones originales quedan conservadas.
   · Almacenamiento:
       - metadatos SIEMPRE síncronos en localStorage["bosque-assets-v2"];
       - bytes en IndexedDB ("bosque-assets" / store "datos") como
         primario; si IndexedDB falla → localStorage con cuota propia
         de 3,5 MB; si eso también falla → memoria de sesión;
       - exportar()/importarRespaldo() para copias de seguridad.
   · Errores SIEMPRE como {ok:false, error, mensaje} en español:
       archivo | vacio | formato | danado | grande | sin-espacio |
       almacen | no-encontrado | hoja-invalida
     Un recurso faltante se dibuja con un fallback claro (caja con
     "?" y «RECURSO NO DISPONIBLE»): nunca excepciones ni mensajes
     en la consola.
   · _prueba: ganchos SOLO para las suites automáticas
     (verificar-fase2.js). No usar en producción.
   ============================================================ */
(function (root) {
  "use strict";

  // ---------- Constantes ----------
  const VERSION = "2.2";
  const CATEGORIAS = ["personajes", "enemigos", "jefes", "efectos", "biomas", "otros"];
  const CLAVE_LS = "bosque-assets-v2";             // metadatos (sincrónos)
  const CLAVE_LS_DATOS = "bosque-assets-datos-v2"; // bytes en localStorage (fallback)
  const BD = "bosque-assets";
  const STORE = "datos";
  const LIMITE_ARCHIVO = 8 * 1024 * 1024;            // 8 MB por archivo
  const LIMITE_LOCAL = Math.round(3.5 * 1024 * 1024); // cuota propia conservadora (≈3,5 MB)
  const TOPE_HOJA = 4096;                            // tope sanitario de fotogramas
  const MAGIA = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const MSJ = {
    archivo: "No se recibió ningún archivo válido para importar.",
    vacio: "El archivo está vacío (0 bytes).",
    formato: "El archivo no es un PNG válido.",
    danado: "El PNG está dañado: no se pudo decodificar.",
    grande: "El archivo supera el límite de 8 MB.",
    "sin-espacio": "No hay espacio suficiente para guardar el recurso.",
    almacen: "No se pudo acceder al almacenamiento del navegador.",
    "no-encontrado": "Recurso no encontrado.",
    "hoja-invalida": "Configuración de spritesheet inválida."
  };

  // ---------- Estado en memoria ----------
  let metas = { version: 2, recursos: [] }; // metadatos sincrónicos
  let modoAct = "idb";                      // "idb" | "local" | "memoria"
  const idsIdb = new Set();                 // ids con bytes en IndexedDB
  let listoIdb = false;                     // escaneo inicial terminado
  const memoria = new Map();                // id → Blob (último recurso)
  const urls = new Map();                   // id → objectURL (caché de sesión)
  let falloIdb = false;                     // gancho: simula fallo de escritura IDB
  let falloCuota = false;                   // gancho: simula cuota agotada
  let cuenta = 0;
  let dbProm = null;

  function fallo(codigo) {
    return { ok: false, error: codigo, mensaje: MSJ[codigo] || codigo };
  }

  // ============================================================
  //  METADATOS (localStorage síncrono)
  // ============================================================
  function cargarMetas() {
    try {
      const t = root.localStorage.getItem(CLAVE_LS);
      const d = t ? JSON.parse(t) : null;
      if (d && d.version === 2 && Array.isArray(d.recursos)) metas = d;
      else metas = { version: 2, recursos: [] };
    } catch (e) { metas = { version: 2, recursos: [] }; }
  }
  function guardarMetas() {
    try { root.localStorage.setItem(CLAVE_LS, JSON.stringify(metas)); return true; }
    catch (e) { return false; }
  }
  function buscar(id) {
    if (!id) return null;
    for (let i = 0; i < metas.recursos.length; i++)
      if (metas.recursos[i].id === id) return metas.recursos[i];
    return null;
  }
  function copia(m) {
    if (!m) return null;
    const c = {};
    for (const k in m) c[k] = (k === "hoja" && m.hoja) ? Object.assign({}, m.hoja) : m[k];
    return c;
  }
  function nuevoId() {
    let id;
    do { cuenta++; id = "a" + Date.now().toString(36) + "-" + cuenta; } while (buscar(id));
    return id;
  }
  function categoriaDe(c) { return CATEGORIAS.indexOf(c) >= 0 ? c : "otros"; }

  // ============================================================
  //  INDEXEDDB (primario) — nunca deja excepciones escapar
  // ============================================================
  function abrirIdb() {
    if (falloIdb) return Promise.reject(new Error("idb-desactivada"));
    if (!root.indexedDB) return Promise.reject(new Error("sin-indexeddb"));
    if (!dbProm) {
      dbProm = new Promise((res, rej) => {
        let p;
        try { p = root.indexedDB.open(BD, 1); } catch (e) { return rej(e); }
        p.onupgradeneeded = () => {
          try {
            if (!p.result.objectStoreNames.contains(STORE))
              p.result.createObjectStore(STORE, { keyPath: "id" });
          } catch (e) { /* nada */ }
        };
        p.onsuccess = () => res(p.result);
        p.onerror = () => rej(p.error || new Error("idb"));
        p.onblocked = () => rej(new Error("idb-bloqueada"));
        p.onversionchange = () => { try { p.result.close(); } catch (e) {} dbProm = null; };
      }).catch((e) => { dbProm = null; throw e; });
    }
    return dbProm;
  }
  function idbPoner(db, id, blob) {
    return new Promise((res, rej) => {
      let tx;
      try { tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE).put({ id: id, blob: blob }); }
      catch (e) { return rej(e); }
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error || new Error("tx"));
      tx.onabort = () => rej(tx.error || new Error("abort"));
    });
  }
  function idbTraer(db, id) {
    return new Promise((res, rej) => {
      let tx, rq;
      try { tx = db.transaction(STORE, "readonly"); rq = tx.objectStore(STORE).get(id); }
      catch (e) { return rej(e); }
      rq.onsuccess = () => res(rq.result && rq.result.blob ? rq.result.blob : null);
      rq.onerror = () => rej(rq.error || new Error("get"));
    });
  }
  function idbClaves(db) {
    return new Promise((res, rej) => {
      let tx, rq;
      try { tx = db.transaction(STORE, "readonly"); rq = tx.objectStore(STORE).getAllKeys(); }
      catch (e) { return rej(e); }
      rq.onsuccess = () => res(rq.result || []);
      rq.onerror = () => rej(rq.error || new Error("keys"));
    });
  }
  function idbBorrar(db, id) {
    return new Promise((res, rej) => {
      let tx;
      try { tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE)["delete"](id); }
      catch (e) { return rej(e); }
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error || new Error("tx"));
      tx.onabort = () => rej(tx.error || new Error("abort"));
    });
  }
  function idbVaciar(db) {
    return new Promise((res, rej) => {
      let tx;
      try { tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE).clear(); }
      catch (e) { return rej(e); }
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error || new Error("tx"));
      tx.onabort = () => rej(tx.error || new Error("abort"));
    });
  }

  // Escaneo inicial: metadatos síncronos + claves de IDB (async).
  const cargaProm = (function () {
    cargarMetas();
    return abrirIdb()
      .then((db) => idbClaves(db))
      .then((ks) => { for (const k of ks) idsIdb.add(String(k)); listoIdb = true; })
      .catch(() => { if (!falloIdb && modoAct === "idb") modoAct = "local"; listoIdb = true; });
  })();
  function carga() { return cargaProm; }

  // ============================================================
  //  BYTES (IndexedDB → localStorage → memoria)
  // ============================================================
  function aDataURL(blob) {
    return new Promise((res, rej) => {
      try {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result));
        fr.onerror = () => rej(fr.error || new Error("lectura"));
        fr.readAsDataURL(blob);
      } catch (e) { rej(e); }
    });
  }
  function deDataURL(d) {
    const i = String(d).indexOf(",");
    if (i < 0) throw new Error("dataURL inválida");
    const cab = String(d).slice(0, i), datos = String(d).slice(i + 1);
    let u8;
    if (cab.indexOf(";base64") >= 0) {
      const bin = atob(datos);
      u8 = new Uint8Array(bin.length);
      for (let i2 = 0; i2 < bin.length; i2++) u8[i2] = bin.charCodeAt(i2);
    } else {
      const dec = decodeURIComponent(datos);
      u8 = new Uint8Array(dec.length);
      for (let i2 = 0; i2 < dec.length; i2++) u8[i2] = dec.charCodeAt(i2);
    }
    return new Blob([u8], { type: "image/png" });
  }
  function leerDatosLocal() {
    try {
      const t = root.localStorage.getItem(CLAVE_LS_DATOS);
      const d = t ? JSON.parse(t) : null;
      return (d && typeof d === "object") ? d : {};
    } catch (e) { return {}; }
  }
  function escribirDatosLocal(d) { root.localStorage.setItem(CLAVE_LS_DATOS, JSON.stringify(d)); }

  // Escribe los bytes del Blob original (nunca recodificado).
  // Orden: IndexedDB → localStorage (cuota ≈3,5 MB) → memoria.
  async function ponBytes(id, blob) {
    if (falloCuota) return fallo("sin-espacio");     // gancho de prueba
    if (!falloIdb) {
      try {
        const db = await abrirIdb();
        await idbPoner(db, id, blob);
        idsIdb.add(id);
        modoAct = "idb";
        return { ok: true };
      } catch (e) { /* se degrada a localStorage */ }
    }
    try {
      const durl = await aDataURL(blob);             // ≈ bytes*4/3 en base64
      const d = leerDatosLocal();
      let usado = 0;
      for (const k in d) usado += (d[k] || "").length;
      if (usado + durl.length > LIMITE_LOCAL) return fallo("sin-espacio");
      d[id] = durl;
      escribirDatosLocal(d);                         // puede lanzar QuotaExceededError
      modoAct = "local";
      return { ok: true };
    } catch (e) {
      if (e && (e.name === "QuotaExceededError" || e.code === 22)) return fallo("sin-espacio");
      try { memoria.set(id, blob); modoAct = "memoria"; return { ok: true }; }
      catch (e2) { return fallo("almacen"); }
    }
  }

  async function obBytes(id) {
    if (memoria.has(id)) return memoria.get(id);
    const d = leerDatosLocal();
    if (d[id]) { try { return deDataURL(d[id]); } catch (e) { /* seguir */ } }
    if (idsIdb.has(id)) {
      try {
        const db = await abrirIdb();
        const b = await idbTraer(db, id);
        if (!b) { idsIdb.delete(id); return null; }   // auto-sanear
        return b;
      } catch (e) { return null; }
    }
    return null;
  }

  function revocar(id) {
    const u = urls.get(id);
    if (u) { urls.delete(id); try { root.URL.revokeObjectURL(u); } catch (e) { /* nada */ } }
  }
  // Borra SOLO los bytes (deja la meta) → simulación de referencia rota.
  async function borrarBytes(id) {
    memoria.delete(id);
    revocar(id);
    try {
      const d = leerDatosLocal();
      if (d[id]) { delete d[id]; escribirDatosLocal(d); }
    } catch (e) { /* nada */ }
    idsIdb.delete(id);
    try { const db = await abrirIdb(); await idbBorrar(db, id); } catch (e) { /* nada */ }
  }

  // ============================================================
  //  PNG: magic bytes + tipo/extensión + decodificación
  // ============================================================
  function esPNG(buf, arch) {
    if (!buf || buf.length < 8) return false;
    for (let i = 0; i < 8; i++) if (buf[i] !== MAGIA[i]) return false;
    const tipo = arch && arch.type ? String(arch.type).toLowerCase() : "";
    if (tipo && tipo !== "image/png") return false;
    const nom = arch && arch.name ? String(arch.name).toLowerCase() : "";
    const p = nom.lastIndexOf(".");
    if (p >= 0 && nom.slice(p) !== ".png") return false;
    return true;
  }
  // Image + objectURL: onerror → danado; naturalWidth/Height 0 → danado.
  function decodificar(blob) {
    return new Promise((res) => {
      let u;
      try { u = root.URL.createObjectURL(blob); } catch (e) { return res(null); }
      let fin = false, t = 0;
      const cierre = (v) => {
        if (fin) return;
        fin = true;
        try { clearTimeout(t); root.URL.revokeObjectURL(u); } catch (e) { /* nada */ }
        res(v);
      };
      const im = new Image();
      im.onload = () => cierre((im.naturalWidth > 0 && im.naturalHeight > 0) ?
        { w: im.naturalWidth, h: im.naturalHeight } : null);
      im.onerror = () => cierre(null);
      t = setTimeout(() => cierre(null), 5000);
      im.src = u;
    });
  }

  // Importa un PNG: valida SIN decodificar lo que no toca decodificar
  // (vacío y >8 MB se rechazan antes) y guarda el Blob original.
  async function importar(archivo, categoria) {
    if (!archivo || typeof archivo.arrayBuffer !== "function") return fallo("archivo");
    let buf;
    try { buf = new Uint8Array(await archivo.arrayBuffer()); }
    catch (e) { return fallo("archivo"); }
    if (!buf.length) return fallo("vacio");
    if (buf.length > LIMITE_ARCHIVO) return fallo("grande");
    if (!esPNG(buf, archivo)) return fallo("formato");
    const dim = await decodificar(archivo);
    if (!dim) return fallo("danado");
    const id = nuevoId();
    const res = await ponBytes(id, archivo);          // los bytes originales, intactos
    if (!res.ok) return res;                          // sin meta huérfana
    metas.recursos.push({
      id: id,
      nombre: archivo.name || "recurso.png",
      categoria: categoriaDe(categoria),
      mime: "image/png",
      ancho: dim.w,
      alto: dim.h,
      fecha: Date.now(),
      bytes: buf.length
    });
    guardarMetas();
    return { ok: true, id: id };
  }

  // ============================================================
  //  CONSULTA Y CRUD
  // ============================================================
  function consultar(id) { return copia(buscar(id)); }
  function lista(categoria) {
    const out = [];
    for (const m of metas.recursos)
      if (typeof categoria === "undefined" || categoria === null || m.categoria === categoria) out.push(copia(m));
    return out;
  }
  function renombrar(id, nombre) {
    const m = buscar(id);
    if (!m || typeof nombre !== "string" || !nombre.trim()) return null;
    m.nombre = nombre.trim();
    guardarMetas();
    return copia(m);
  }
  async function duplicar(id) {
    const m = buscar(id);
    if (!m) return null;
    const b = await obBytes(id);
    if (!b) return null;                              // sin bytes no hay copia
    const nid = nuevoId();
    const res = await ponBytes(nid, b);
    if (!res.ok) return null;
    const c = copia(m);
    c.id = nid;
    c.nombre = m.nombre + " (copia)";
    c.fecha = Date.now();
    metas.recursos.push(c);
    guardarMetas();
    return copia(c);
  }
  async function eliminar(id) {
    const i = metas.recursos.findIndex((m) => m.id === id);
    if (i < 0) return false;
    await borrarBytes(id);
    metas.recursos.splice(i, 1);
    guardarMetas();
    return true;
  }
  // "ok" | "faltante" (meta sin bytes) | "no-encontrado": nunca excepción.
  function estado(id) {
    if (!buscar(id)) return "no-encontrado";
    if (memoria.has(id)) return "ok";
    try { const d = leerDatosLocal(); if (d[id]) return "ok"; } catch (e) { /* nada */ }
    if (idsIdb.has(id)) return "ok";
    if (!listoIdb && modoAct === "idb") return "ok";  // escaneo aún en curso
    return "faltante";
  }

  // ============================================================
  //  SPRITESHEETS (hojas de fotogramas)
  // ============================================================
  function entero(v, dflt) {
    if (typeof v === "undefined" || v === null) return dflt;
    return Number.isInteger(v) ? v : NaN;
  }
  function hojaSana(h) {
    return !!(h && Number.isInteger(h.filas) && h.filas >= 1 &&
      Number.isInteger(h.columnas) && h.columnas >= 1 &&
      Number.isInteger(h.total) && h.total === h.filas * h.columnas && h.total <= TOPE_HOJA &&
      Number.isInteger(h.anchoFrame) && h.anchoFrame >= 1 &&
      Number.isInteger(h.altoFrame) && h.altoFrame >= 1 &&
      Number.isInteger(h.margenX) && h.margenX >= 0 &&
      Number.isInteger(h.margenY) && h.margenY >= 0 &&
      Number.isInteger(h.sepX) && h.sepX >= 0 &&
      Number.isInteger(h.sepY) && h.sepY >= 0);
  }
  function configurarHoja(id, cfg) {
    const m = buscar(id);
    if (!m) return fallo("no-encontrado");
    if (!cfg || typeof cfg !== "object") return fallo("hoja-invalida");
    const filas = cfg.filas, columnas = cfg.columnas;
    if (!Number.isInteger(filas) || filas < 1 ||
        !Number.isInteger(columnas) || columnas < 1) return fallo("hoja-invalida");
    const total = filas * columnas;
    if (total > TOPE_HOJA) return fallo("hoja-invalida");
    const mx = entero(cfg.margenX, 0), my = entero(cfg.margenY, 0),
          sx = entero(cfg.sepX, 0), sy = entero(cfg.sepY, 0);
    if (!(mx >= 0) || !(my >= 0) || !(sx >= 0) || !(sy >= 0)) return fallo("hoja-invalida");
    const fw = (m.ancho - 2 * mx - sx * (columnas - 1)) / columnas;
    const fh = (m.alto - 2 * my - sy * (filas - 1)) / filas;
    if (!Number.isInteger(fw) || fw < 1 || !Number.isInteger(fh) || fh < 1) return fallo("hoja-invalida");
    const vel = (Number.isFinite(cfg.velocidad) && cfg.velocidad >= 1) ? Math.round(cfg.velocidad) : 120;
    const bucle = cfg.bucle !== false;
    m.hoja = {
      filas: filas, columnas: columnas, total: total,
      margenX: mx, margenY: my, sepX: sx, sepY: sy,
      velocidad: vel, bucle: bucle, anchoFrame: fw, altoFrame: fh
    };
    guardarMetas();
    return { ok: true, hoja: Object.assign({}, m.hoja) };
  }
  function fotogramas(id) {
    const m = buscar(id);
    if (!m || !m.hoja) return null;
    const h = m.hoja;
    return { filas: h.filas, columnas: h.columnas, total: h.total,
             anchoFrame: h.anchoFrame, altoFrame: h.altoFrame };
  }
  function rectFotograma(id, i) {
    const m = buscar(id);
    if (!m || !m.hoja) return null;
    if (!Number.isInteger(i) || i < 0 || i >= m.hoja.total) return null;
    const h = m.hoja;
    return {
      x: h.margenX + (i % h.columnas) * (h.anchoFrame + h.sepX),
      y: h.margenY + Math.floor(i / h.columnas) * (h.altoFrame + h.sepY),
      w: h.anchoFrame,
      h: h.altoFrame
    };
  }

  // ============================================================
  //  RECUPERACIÓN Y PREVISUALIZACIÓN (nunca lanza ni ensucia consola)
  // ============================================================
  async function url(id) {
    if (!buscar(id)) return null;
    if (urls.has(id)) return urls.get(id);
    const b = await obBytes(id);
    if (!b) return null;
    try {
      const u = root.URL.createObjectURL(b);
      urls.set(id, u);
      return u;
    } catch (e) { return null; }
  }
  function imagen(id) {
    return url(id).then((u) => {
      if (!u) return null;
      return new Promise((res) => {
        let fin = false;
        const cierre = (v) => { if (!fin) { fin = true; res(v); } };
        const im = new Image();
        im.onload = () => cierre(im);
        im.onerror = () => cierre(null);
        im.src = u;
      });
    });
  }
  // Dibuja el fallback SIEMPRE identificable: caja + "?" + aviso.
  function dibujarFallback(lienzo, texto) {
    if (!lienzo || typeof lienzo.getContext !== "function") return false;
    const g = lienzo.getContext("2d");
    if (!g) return false;
    const w = lienzo.width, h = lienzo.height;
    const t = (typeof texto === "string" && texto) ? texto : "RECURSO NO DISPONIBLE";
    g.save();
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#141a30";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#ff5a5a";
    g.lineWidth = Math.max(1, Math.round(Math.min(w, h) / 20));
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
    g.fillStyle = "#ff5a5a";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const f1 = Math.max(8, Math.round(Math.min(w, h) / 4));
    g.font = "bold " + f1 + "px monospace";
    g.fillText("?", w / 2, h / 2 - f1 * 0.4);
    const f2 = Math.max(7, Math.round(Math.min(w, h) / 9));
    g.font = "bold " + f2 + "px monospace";
    g.fillText(t, w / 2, h / 2 + f1 * 0.9);
    g.restore();
    return true;
  }
  // Dibuja el PNG completo o un fotograma; si falta → fallback y false.
  async function previsualizar(id, lienzo, opts) {
    if (!lienzo || typeof lienzo.getContext !== "function") return false;
    const g = lienzo.getContext("2d");
    if (!g) return false;
    const img = await imagen(id);
    if (!img) { dibujarFallback(lienzo, "RECURSO NO DISPONIBLE"); return false; }
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (opts && Number.isInteger(opts.fotograma)) {
      const r = rectFotograma(id, opts.fotograma);
      if (r) { sx = r.x; sy = r.y; sw = r.w; sh = r.h; }
    }
    if (!(sw > 0) || !(sh > 0)) { dibujarFallback(lienzo, "RECURSO NO DISPONIBLE"); return false; }
    const cw = lienzo.width, ch = lienzo.height;
    g.save();
    g.clearRect(0, 0, cw, ch);
    g.imageSmoothingEnabled = false;
    const esc = Math.min(cw / sw, ch / sh);
    const dw = Math.max(1, Math.round(sw * esc)), dh = Math.max(1, Math.round(sh * esc));
    g.drawImage(img, sx, sy, sw, sh, Math.round((cw - dw) / 2), Math.round((ch - dh) / 2), dw, dh);
    g.restore();
    return true;
  }

  // ============================================================
  //  RESPALDOS (exportar / importar)
  // ============================================================
  async function exportar(id) {
    const lista = (typeof id === "undefined" || id === null) ?
      metas.recursos.slice() : [buscar(id)].filter(Boolean);
    const recursos = [];
    for (const m of lista) {
      const b = await obBytes(m.id);
      if (!b) continue;                               // sin bytes no hay respaldo
      let durl;
      try { durl = await aDataURL(b); } catch (e) { continue; }
      const c = copia(m);
      c.dataURL = durl;
      recursos.push(c);
    }
    return { version: 2, recursos: recursos };
  }
  async function importarRespaldo(dato) {
    let obj = dato;
    if (typeof dato === "string") {
      try { obj = JSON.parse(dato); } catch (e) { return fallo("archivo"); }
    }
    if (!obj || obj.version !== 2 || !Array.isArray(obj.recursos)) return fallo("archivo");
    let n = 0;
    for (const r of obj.recursos) {
      if (!r || !r.id || !r.dataURL) continue;
      let b;
      try { b = deDataURL(r.dataURL); } catch (e) { continue; }
      let buf;
      try { buf = new Uint8Array(await b.arrayBuffer()); } catch (e) { continue; }
      if (!buf.length || buf.length > LIMITE_ARCHIVO) continue;
      if (!esPNG(buf, { name: r.nombre || "respaldo.png", type: "image/png" })) continue;
      const dim = await decodificar(b);
      if (!dim) continue;
      if (buscar(r.id)) await eliminar(r.id);         // reemplazo seguro
      const res = await ponBytes(r.id, b);
      if (!res.ok) return { ok: false, error: res.error, mensaje: res.mensaje, n: n };
      const nuevo = {
        id: r.id, nombre: r.nombre || "respaldo.png", categoria: categoriaDe(r.categoria),
        mime: "image/png", ancho: dim.w, alto: dim.h,
        fecha: Number.isFinite(r.fecha) ? r.fecha : Date.now(), bytes: buf.length
      };
      if (hojaSana(r.hoja)) nuevo.hoja = Object.assign({}, r.hoja);
      metas.recursos.push(nuevo);
      n++;
    }
    guardarMetas();
    return { ok: true, n: n };
  }

  // ============================================================
  //  MODOS E INFORME
  // ============================================================
  function modo() { return modoAct; }
  function informe() {
    if (modoAct === "idb") return "";
    if (modoAct === "local")
      return "Almacenamiento degradado: los recursos se guardan en este navegador " +
             "(localStorage, hasta 3,5 MB) porque IndexedDB no está disponible. " +
             "Exporta un respaldo con BOSQUE_ASSETS.exportar() antes de borrar datos del navegador.";
    return "Almacenamiento degradado: no hay espacio persistente; los recursos viven " +
           "solo en esta sesión. Exporta un respaldo con BOSQUE_ASSETS.exportar() para conservarlos.";
  }
  function resumen() {
    const porCat = {};
    for (const c of CATEGORIAS) porCat[c] = 0;
    let bytes = 0;
    for (const m of metas.recursos) {
      porCat[m.categoria] = (porCat[m.categoria] || 0) + 1;
      bytes += m.bytes || 0;
    }
    return { total: metas.recursos.length, categorias: porCat, bytes: bytes, modo: modoAct };
  }

  // ============================================================
  //  GANCHOS DE PRUEBA (solo suites automáticas; nada de producción)
  // ============================================================
  async function romper(id) {                          // meta sin bytes
    if (!buscar(id)) return false;
    await borrarBytes(id);
    return true;
  }
  async function vaciar() {                            // limpieza total
    metas = { version: 2, recursos: [] };
    memoria.clear();
    idsIdb.clear();
    for (const id of Array.from(urls.keys())) revocar(id);
    try { root.localStorage.removeItem(CLAVE_LS); } catch (e) { /* nada */ }
    try { root.localStorage.removeItem(CLAVE_LS_DATOS); } catch (e) { /* nada */ }
    try { const db = await abrirIdb(); await idbVaciar(db); } catch (e) { /* nada */ }
    return true;
  }
  const _prueba = {
    falloIdb: function (v) { falloIdb = !!v; return falloIdb; },
    falloCuota: function (v) { falloCuota = !!v; return falloCuota; },
    romper: romper,
    vaciar: vaciar
  };

  // ============================================================
  //  API PÚBLICA
  // ============================================================
  root.BOSQUE_ASSETS = {
    VERSION: VERSION, CATEGORIAS: CATEGORIAS,
    LIMITE_ARCHIVO: LIMITE_ARCHIVO, LIMITE_LOCAL: LIMITE_LOCAL,
    CLAVE_LS: CLAVE_LS, CLAVE_LS_DATOS: CLAVE_LS_DATOS,
    modo: modo, informe: informe, carga: carga, resumen: resumen,
    importar: importar, consultar: consultar, lista: lista,
    renombrar: renombrar, duplicar: duplicar, eliminar: eliminar, estado: estado,
    configurarHoja: configurarHoja, fotogramas: fotogramas, rectFotograma: rectFotograma,
    url: url, imagen: imagen, previsualizar: previsualizar, dibujarFallback: dibujarFallback,
    exportar: exportar, importarRespaldo: importarRespaldo,
    _prueba: _prueba
  };
})(typeof window !== "undefined" ? window : globalThis);
