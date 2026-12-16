/* ============================================================
   APLICAR EDICIONES — motor de datos del editor de textos
   (opción 1 del editor de contenidos: página con ?editar=1)
   ------------------------------------------------------------
   Se carga justo DESPUÉS de config.js y ANTES de cualquier otro
   módulo, de modo que los textos ya están cambiados cuando la
   página los pinta. Aplica dos fuentes, en este orden:
      1. window.EDICIONES → el archivo ediciones.js de la carpeta
         (lo genera el botón «Exportar ediciones.js» y sirve para
         que la web subida lleve tus textos sin tocar config.js);
      2. lo guardado en este navegador (clave ediciones-v1) → manda
         sobre el archivo, porque es lo último que tocaste aquí mismo.
   Al final publica window.EDICIONES_APP con las utilidades que usa
   el panel del editor (js/editor-contenido.js).

   ------------------------------------------------------------
   FASE 2.11.2 — FORMATO ENRIQUECIDO (editor de texto avanzado)
   ------------------------------------------------------------
   · El VALOR sigue siendo un string plano en config.js: los tests,
     las suites y el resto de la web lo leen exactamente igual.
   · El formato vive en una clave LATERAL del mismo mapa:
       map.__formato[ruta] = {
         rangos: [ { d, h, b, i, u, sz, fam, col } ],   // offsets
         alin:   "izq" | "cen" | "der",
         imgs:   [ { src, alt, w, h, alin, x, y } ]
       }
     Esa clave NUNCA se aplica a config.js (aplicar() la salta).
   · Al pintar se crean nodos con createTextNode y estilos de una
     lista blanca: el texto nunca pasa por innerHTML, así que un
     <script> o un <img onerror> del texto se ve como TEXTO.
   · Las imágenes solo admiten un asset local (asset:id) o un
     data:image (importado): nada de http:, javascript: ni rutas
     raras. Se limitan tamaño y posición para que NO desborden.
   ============================================================ */
(function () {
  "use strict";
  const CFG = window.CONFIG;
  const CLAVE = "ediciones-v1";
  if (!CFG) return;                       // sin config no hay nada que editar

  /* "ruta.con.puntos" → CFG.ruta.con.puntos
     (también acepta índices de lista: fotos.0.titulo) */
  function poner(ruta, valor) {
    const partes = String(ruta).split(".").filter((p) => p !== "");
    if (!partes.length) return false;
    let o = CFG;
    for (let i = 0; i < partes.length - 1; i++) {
      if (o == null || typeof o !== "object") return false;
      o = o[partes[i]];
    }
    if (o == null || typeof o !== "object") return false;
    o[partes[partes.length - 1]] = valor;
    return true;
  }

  /* Lee el valor actual de una ruta en config.js */
  function obtener(ruta) {
    const partes = String(ruta).split(".").filter((p) => p !== "");
    let o = CFG;
    for (let i = 0; i < partes.length && o != null; i++) o = o[partes[i]];
    return o;
  }

  /* Todo lo editado en este navegador, como objeto {ruta: valor} */
  function leer() {
    try {
      const t = window.localStorage.getItem(CLAVE);
      return t ? JSON.parse(t) : {};
    } catch (e) { return {}; }
  }

  function guardar(map) {
    cacheFmt = null;                      // el mapa cambió: la caché de formato ya no sirve
    try { window.localStorage.setItem(CLAVE, JSON.stringify(map || {})); return true; }
    catch (e) { return false; }
  }

  /* Borra todas las ediciones de este navegador (Restablecer) */
  function borrar() {
    cacheFmt = null;
    try { window.localStorage.removeItem(CLAVE); } catch (e) { /* ignorar */ }
  }

  /* Aplica un mapa {ruta: valor} sobre config.js.
     FASE 2.11.2: las claves que empiezan por "__" son laterales
     (formato) y NO son textos: no se llevan a config.js. */
  function aplicar(map) {
    if (!map || typeof map !== "object") return;
    for (const ruta in map) {
      if (String(ruta).slice(0, 2) === "__") continue;
      poner(ruta, map[ruta]);
    }
  }

  aplicar(window.EDICIONES);   // 1) el archivo de la carpeta
  aplicar(leer());             // 2) lo de este navegador (manda)

  // ============================================================
  //  FASE 2.11.2 — FORMATO ENRIQUECIDO
  // ============================================================
  const CLAVE_FMT = "__formato";          // clave lateral dentro del mismo mapa

  // Familias tipográficas LOCALES (sistema): sin descargas, sin
  // CDNs, la página sigue funcionando sin conexión (file://).
  const FUENTES = [
    { v: "", n: "Predeterminada" },
    { v: "system-ui, Segoe UI, sans-serif", n: "Sistema" },
    { v: "Georgia, 'Times New Roman', serif", n: "Georgia" },
    { v: "'Times New Roman', Times, serif", n: "Times" },
    { v: "'Courier New', Courier, monospace", n: "Courier" },
    { v: "'Segoe UI', Tahoma, sans-serif", n: "Segoe" },
    { v: "Verdana, Geneva, sans-serif", n: "Verdana" },
    { v: "'Trebuchet MS', sans-serif", n: "Trebuchet" }
  ];
  const TAMANOS = [12, 14, 16, 18, 22, 28, 36, 48];
  const ALIN = { izq: "left", cen: "center", der: "right" };

  let cacheFmt = null;                    // {ruta: formato} tal como está en el navegador

  function mapaFormatos() {
    if (cacheFmt) return cacheFmt;
    const m = leer();
    const f = (m && typeof m === "object" && m[CLAVE_FMT] && typeof m[CLAVE_FMT] === "object")
      ? m[CLAVE_FMT] : {};
    cacheFmt = f;
    return f;
  }

  function clampInt(v, min, max, porDef) {
    const n = Math.round(Number(v));
    if (!isFinite(n)) return porDef;
    return Math.max(min, Math.min(max, n));
  }
  function seguroColor(c) {
    const s = String(c || "");
    return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) ? s.toLowerCase() : null;
  }
  function seguroFuente(f) {
    const s = String(f || "");
    return FUENTES.some((x) => x.v === s && x.v !== "") ? s : null;
  }
  function seguroTam(v) {
    const n = Math.round(Number(v));
    return isFinite(n) && n >= 8 && n <= 72 ? n : null;
  }
  /* Solo un asset local o un data:image: jamás http:, //, blob:
     aleatorio, javascript: ni data:text/html. */
  function seguroSrc(s) {
    const t = String(s || "");
    if (/^asset:[A-Za-z0-9_-]{1,64}$/.test(t)) return t;
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]{1,600000}$/.test(t)) return t;
    return null;
  }

  function normalizarRangos(rangos, largo) {
    if (!Array.isArray(rangos)) return [];
    const out = [];
    for (const r of rangos) {
      if (!r || typeof r !== "object") continue;
      let d = Math.floor(Number(r.d)), h = Math.floor(Number(r.h));
      if (!isFinite(d) || !isFinite(h)) continue;
      d = Math.max(0, Math.min(largo, d));
      h = Math.max(0, Math.min(largo, h));
      if (h <= d) continue;
      const o = { d: d, h: h };
      if (r.b) o.b = true;
      if (r.i) o.i = true;
      if (r.u) o.u = true;
      const sz = seguroTam(r.sz); if (sz) o.sz = sz;
      const fam = seguroFuente(r.fam); if (fam) o.fam = fam;
      const col = seguroColor(r.col); if (col) o.col = col;
      if (Object.keys(o).length > 2) out.push(o);
      if (out.length >= 200) break;
    }
    return out;
  }

  function normalizarImagen(img) {
    if (!img || typeof img !== "object") return null;
    const src = seguroSrc(img.src);
    if (!src) return null;
    let alt = String(img.alt == null ? "" : img.alt).replace(/[\u0000-\u001f]/g, "");
    if (alt.length > 140) alt = alt.slice(0, 140);
    const alin = (img.alin === "izq" || img.alin === "der") ? img.alin : "cen";
    return {
      src: src,
      alt: alt,
      w: clampInt(img.w, 8, 640, 160),
      h: clampInt(img.h, 8, 640, 120),
      alin: alin,
      x: clampInt(img.x, -320, 320, 0),
      y: clampInt(img.y, -200, 400, 8)
    };
  }

  /* Devuelve el formato ya saneado (o null si no queda nada).
     Aquí es donde se garantiza que no entra ni HTML ni scripts. */
  function normalizarFormato(f, largo) {
    if (!f || typeof f !== "object") return null;
    const out = {};
    const rangos = normalizarRangos(f.rangos, Math.max(0, Math.floor(Number(largo) || 0)));
    if (rangos.length) out.rangos = rangos;
    if (f.alin && Object.prototype.hasOwnProperty.call(ALIN, f.alin)) out.alin = f.alin;
    const imgs = Array.isArray(f.imgs)
      ? f.imgs.map(normalizarImagen).filter(Boolean).slice(0, 12) : [];
    if (imgs.length) out.imgs = imgs;
    return (out.rangos || out.alin || out.imgs) ? out : null;
  }

  function largoDe(ruta) {
    const v = obtener(ruta);
    if (v == null) return 0;
    if (typeof v === "string") return v.length;
    if (typeof v === "number" || typeof v === "boolean") return String(v).length;
    return -1;                            // no es texto: no se formatea
  }

  /* Formato saneado de una ruta (copia: el llamante puede tocarla) */
  function formato(ruta) {
    const largo = largoDe(ruta);
    if (largo < 0) return null;
    const f = mapaFormatos()[String(ruta)];
    const n = normalizarFormato(f, largo);
    return n ? JSON.parse(JSON.stringify(n)) : null;
  }

  /* Imagen saneada lista para guardar (null si el origen no vale) */
  function normalizarImagenSegura(img) { return normalizarImagen(img); }

  // ------------------------------------------------------------
  //  PINTAR: DOM real, jamás innerHTML
  // ------------------------------------------------------------
  function nodoImagen(im) {
    const img = document.createElement("img");
    img.alt = im.alt || "";
    img.loading = "lazy";
    img.style.display = "block";
    img.style.width = im.w + "px";
    img.style.height = im.h + "px";
    img.style.maxWidth = "100%";          // nunca desborda el contenedor
    img.style.maxHeight = "420px";
    img.style.objectFit = "contain";
    img.style.marginTop = im.y + "px";
    img.style.marginBottom = "8px";
    if (im.alin === "izq") {
      img.style.marginLeft = Math.max(0, im.x) + "px";
      img.style.marginRight = "auto";
    } else if (im.alin === "der") {
      img.style.marginRight = Math.max(0, im.x) + "px";
      img.style.marginLeft = "auto";
    } else {
      img.style.marginLeft = "auto";
      img.style.marginRight = "auto";
      if (im.x) { img.style.position = "relative"; img.style.left = im.x + "px"; }
    }
    if (im.src.slice(0, 6) === "asset:") {
      const id = im.src.slice(6);
      const A = window.BOSQUE_ASSETS;
      if (A && typeof A.url === "function") {
        A.url(id).then((u) => { if (u) img.src = u; }).catch(() => { /* sin recurso */ });
      }
    } else {
      img.src = im.src;
    }
    return img;
  }

  /* Pinta el texto de `ruta` dentro de `el` con su formato.
     · Si NO hay formato, el elemento se toca Y NO SE TOCA: se
       queda con lo que el llamante ya hubiera puesto (así el
       comportamiento de la web sin ediciones es idéntico).
     · Si hay formato, se reconstruye el contenido con nodos. */
  function pintar(el, ruta) {
    if (!el || typeof el !== "object") return false;
    const val = obtener(ruta);
    if (val != null && typeof val !== "string" && typeof val !== "number") return false;
    const f = formato(ruta);
    if (!f) return false;                 // sin formato: nada que hacer

    const txt = val == null ? "" : String(val);
    const rangos = f.rangos || [];

    el.textContent = "";
    if (el.style) el.style.textAlign = f.alin ? ALIN[f.alin] : "";

    const cortes = [0, txt.length];
    rangos.forEach((r) => {
      if (r.d > 0 && r.d < txt.length) cortes.push(r.d);
      if (r.h > 0 && r.h < txt.length) cortes.push(r.h);
    });
    const unicos = Array.from(new Set(cortes)).sort((a, b) => a - b);
    for (let k = 0; k < unicos.length - 1; k++) {
      const a = unicos[k], b = unicos[k + 1];
      if (b <= a) continue;
      const trozo = txt.slice(a, b);
      const est = {};
      rangos.forEach((r) => {
        if (a < r.d || a >= r.h) return;
        if (r.b) est.b = true;
        if (r.i) est.i = true;
        if (r.u) est.u = true;
        if (r.sz) est.sz = r.sz;
        if (r.fam) est.fam = r.fam;
        if (r.col) est.col = r.col;
      });
      const hayEstilo = est.b || est.i || est.u || est.sz || est.fam || est.col;
      if (hayEstilo) {
        const span = document.createElement("span");
        if (est.b) span.style.fontWeight = "bold";
        if (est.i) span.style.fontStyle = "italic";
        if (est.u) span.style.textDecoration = "underline";
        if (est.sz) span.style.fontSize = est.sz + "px";
        if (est.fam) span.style.fontFamily = est.fam;
        if (est.col) span.style.color = est.col;
        span.textContent = trozo;         // texto plano: el HTML se ve como texto
        el.appendChild(span);
      } else {
        el.appendChild(document.createTextNode(trozo));
      }
    }
    (f.imgs || []).forEach((im) => el.appendChild(nodoImagen(im)));
    return true;
  }

  window.EDICIONES_APP = {
    CLAVE, CLAVE_FMT, poner, obtener, leer, guardar, borrar, aplicar,
    FUENTES, TAMANOS, ALIN,
    formato, normalizarFormato, normalizarImagen: normalizarImagenSegura, pintar
  };
})();
