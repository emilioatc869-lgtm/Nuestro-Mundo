/* ============================================================
   NUESTRO LIBRO — libro digital de la sección #libro
   ------------------------------------------------------------
   · Las páginas nacen de config.js → libro (portada + capítulos).
   · Con «✏️ Editar» se escribe directamente sobre cada hoja y se
     añaden fotos: todo se guarda en este navegador
     (localStorage "libro-paginas-v1") y manda sobre el config;
     «↺ Reiniciar» vuelve al texto original.
   · Geometría del volteo:
       - PC (doble página): cada .hoja ocupa la mitad derecha del
         libro y gira sobre el lomo central (transform-origin a la
         izquierda). Cara frontal = página derecha al abrir; cara
         trasera (rotada 180°) = página izquierda al pasarla.
       - Móvil (una sola página): la hoja ocupa todo el libro y
         gira sobre su borde izquierdo; las hojas ya pasadas se
         ocultan al terminar el giro (quedan fuera del lienzo).
   · Giro: botones ◀ ▶, teclas ← → y clic en la mitad del libro.
   ============================================================ */
(function () {
  "use strict";

  const CFG = (window.CONFIG && window.CONFIG.libro) || {};
  const CLAVE = "libro-paginas-v1";
  const MQ_MOVIL = "(max-width: 759px)";
  const AYUDA_LECTURA = "Pulsa ▶ o toca la mitad derecha del libro para pasar la hoja; ◀ o la mitad izquierda " +
    "para volver. Con ✏️ escribes el texto y añades fotos en cada página.";
  const AYUDA_EDICION = "Escribe directamente sobre cada hoja. «+ Página» añade una al final y «− Página» " +
    "borra la última; las fotos van con «🖼 Añadir foto». Todo se guarda solo.";

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // ---------- modelo de páginas ----------
  function copia(p) {
    p = p || {};
    return {
      titulo: typeof p.titulo === "string" ? p.titulo : "",
      texto: typeof p.texto === "string" ? p.texto : "",
      imagen: typeof p.imagen === "string" ? p.imagen : ""
    };
  }
  function base() {
    const portada = { titulo: CFG.titulo || "Nuestro libro", texto: CFG.subtitulo || "" };
    const lista = Array.isArray(CFG.paginas) ? CFG.paginas.map(copia) : [];
    return [portada].concat(lista);
  }

  let paginas = [];
  function cargar() {
    let guardado = null;
    try { guardado = JSON.parse(window.localStorage.getItem(CLAVE) || "null"); } catch (e) { guardado = null; }
    paginas = (Array.isArray(guardado) && guardado.length) ? guardado.map(copia) : base();
    if (!paginas.length) paginas = base();
  }

  // ---------- guardado (con rebote y aviso «✓ Guardado») ----------
  let tempoGuardado = null, tempoAviso = null;
  function guardar(ahora) {
    if (tempoGuardado) { clearTimeout(tempoGuardado); tempoGuardado = null; }
    const hace = () => {
      tempoGuardado = null;
      try {
        window.localStorage.setItem(CLAVE, JSON.stringify(paginas));
        avisoGuardado();
        return true;
      } catch (e) {
        APP.aviso("No se pudo guardar: el navegador está lleno (¿demasiadas fotos?). Prueba a quitar alguna.");
        return false;
      }
    };
    if (ahora) return hace();
    tempoGuardado = setTimeout(hace, 500);
    return true;
  }
  function avisoGuardado() {
    if (!bGuardado) return;
    bGuardado.hidden = false;
    if (tempoAviso) clearTimeout(tempoAviso);
    tempoAviso = setTimeout(() => { bGuardado.hidden = true; }, 1600);
  }

  // ---------- estado de la vista ----------
  let libro = null, pPag = null, bAnt = null, bSig = null, bEditar = null;
  let bNueva = null, bBorrar = null, bDescargar = null, bCargar = null, bReiniciar = null;
  let bGuardado = null, ayuda = null, inputJson = null;
  let editando = false, girando = false, arrancado = false;
  let voladas = 0;          // hojas ya pasadas (lo que llevas leído)
  let movil = false;        // una sola página por hoja
  let porCara = 2;          // páginas que caben en cada hoja (2 en PC, 1 en móvil)
  let giroToken = 0;        // para ignorar los avisos de giros antiguos

  const esMovil = () => window.matchMedia(MQ_MOVIL).matches;
  const totalHojas = () => Math.ceil(paginas.length / porCara);

  // Última hoja que se puede pasar sin dejar el libro en blanco:
  // en móvil (y en PC si el número de páginas es impar) la última
  // hoja es solo cara frontal: pasarla escondería su única página.
  function maxVoladas() {
    const total = totalHojas();
    const ultimaSoloFrente = movil || paginas.length % 2 === 1;
    return ultimaSoloFrente ? Math.max(0, total - 1) : total;
  }

  // Índices (0-based) de las páginas que se ven ahora mismo
  function visibles() {
    const v = [];
    if (movil) {
      if (voladas < paginas.length) v.push(voladas);
    } else {
      if (voladas > 0) v.push(2 * voladas - 1);
      if (2 * voladas < paginas.length) v.push(2 * voladas);
    }
    return v;
  }

  function actualizarControles() {
    if (!pPag) return;
    const nums = visibles().map((i) => i + 1);
    pPag.textContent = (nums.length > 1 ? nums[0] + "–" + nums[1] : String(nums[0] || 1)) +
      " de " + paginas.length;
    bAnt.disabled = voladas <= 0;
    bSig.disabled = voladas >= maxVoladas();
  }

  // ---------- construcción de una página (cara del libro) ----------
  function crearPagina(indice) {
    const p = paginas[indice] || { titulo: "", texto: "", imagen: "" };
    const esPortada = indice === 0;
    const cara = APP.el("div", {
      clase: "cara" + (esPortada ? " cara-portada" : ""),
      "data-pagina": indice
    });
    const caja = APP.el("div", { clase: "pagina" + (esPortada ? " pagina-portada" : "") });

    // foto (modo lectura)
    const foto = APP.el("div", { clase: "pagina-foto" });
    const fotoImg = APP.el("img", { alt: "Foto de la página " + (indice + 1), draggable: "false" });
    if (p.imagen) fotoImg.src = p.imagen; else foto.hidden = true;
    foto.appendChild(fotoImg);

    // título y texto (modo lectura)
    const titulo = APP.el("h4", { clase: "pagina-titulo", texto: p.titulo || "" });
    if (!p.titulo) titulo.hidden = true;
    const vista = APP.el("div", { clase: "pagina-vista", texto: p.texto || "" });
    const vacio = APP.el("p", { clase: "pagina-vacia", texto: "Página en blanco · pulsa ✏️ para escribir" });

    const estaVacia = () => {
      const q = paginas[indice];
      return !!q && !q.titulo && !q.texto && !q.imagen;
    };
    const refrescarVacio = () => { vacio.hidden = esPortada || !estaVacia(); };
    refrescarVacio();

    // campos de edición
    const inpT = APP.el("input", { clase: "pagina-inp-titulo", type: "text", placeholder: "Título (opcional)" });
    inpT.value = p.titulo || "";
    const inpX = APP.el("textarea", { clase: "pagina-inp-texto", rows: "3", placeholder: "Escribe aquí el texto de esta página…" });
    inpX.value = p.texto || "";

    const ctl = APP.el("div", { clase: "pagina-foto-ctl" });
    const bFoto = APP.el("button", { type: "button", clase: "pagina-boton pagina-boton-foto", texto: p.imagen ? "🖼 Cambiar foto" : "🖼 Añadir foto" });
    const bQuitar = APP.el("button", { type: "button", clase: "pagina-boton pagina-quitar", texto: "✕ Quitar foto" });
    if (!p.imagen) bQuitar.hidden = true;
    // Un input de imagen POR PÁGINA: así el cambio sabe en qué hoja caer
    const inputFoto = APP.el("input", {
      type: "file", accept: "image/*", clase: "solo-lectores pagina-foto-input",
      "data-pagina": indice, "aria-label": "Elegir foto de la página " + (indice + 1)
    });
    ctl.appendChild(bFoto);
    ctl.appendChild(bQuitar);

    const refrescarLectura = () => {
      const q = paginas[indice];
      titulo.textContent = q.titulo;
      titulo.hidden = !q.titulo;
      vista.textContent = q.texto;
      refrescarVacio();
    };

    inpT.addEventListener("input", () => { paginas[indice].titulo = inpT.value; refrescarLectura(); guardar(); });
    inpX.addEventListener("input", () => { paginas[indice].texto = inpX.value; refrescarLectura(); guardar(); });

    bFoto.addEventListener("click", () => { inputFoto.value = ""; inputFoto.click(); });
    inputFoto.addEventListener("change", () => {
      const f = inputFoto.files && inputFoto.files[0];
      inputFoto.value = "";
      if (!f) return;
      reducirImagen(f, (dataUrl) => {
        if (!dataUrl) { APP.aviso("No se pudo leer la imagen."); return; }
        const anterior = paginas[indice].imagen;
        paginas[indice].imagen = dataUrl;
        if (!guardar(true)) { paginas[indice].imagen = anterior; return; }
        fotoImg.src = dataUrl;
        foto.hidden = false;
        bQuitar.hidden = false;
        bFoto.textContent = "🖼 Cambiar foto";
        refrescarVacio();
        APP.aviso("Foto puesta en la página " + (indice + 1));
      });
    });
    bQuitar.addEventListener("click", () => {
      paginas[indice].imagen = "";
      guardar(true);
      fotoImg.removeAttribute("src");
      foto.hidden = true;
      bQuitar.hidden = true;
      bFoto.textContent = "🖼 Añadir foto";
      refrescarVacio();
    });

    caja.appendChild(foto);
    caja.appendChild(titulo);
    caja.appendChild(vista);
    caja.appendChild(vacio);
    caja.appendChild(inpT);
    caja.appendChild(inpX);
    caja.appendChild(ctl);
    cara.appendChild(caja);
    return cara;
  }

  // Reduce la foto a como mucho 1000 px y la convierte en JPEG ligero
  function reducirImagen(archivo, cb) {
    const lector = new FileReader();
    lector.onerror = () => cb("");
    lector.onload = () => {
      const im = new Image();
      im.onerror = () => cb("");
      im.onload = () => {
        try {
          const MAX = 1000;
          let w = im.width, h = im.height;
          if (w > MAX || h > MAX) {
            const r = Math.min(MAX / w, MAX / h);
            w = Math.round(w * r); h = Math.round(h * r);
          }
          const c = document.createElement("canvas");
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(im, 0, 0, w, h);
          cb(c.toDataURL("image/jpeg", 0.82));
        } catch (e) { cb(""); }
      };
      im.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  }

  // ---------- montaje de las hojas ----------
  function construir() {
    if (!libro) return;
    movil = esMovil();
    porCara = movil ? 1 : 2;
    if (voladas > maxVoladas()) voladas = maxVoladas();
    if (voladas < 0) voladas = 0;

    $$(".hoja", libro).forEach((h) => h.remove());
    for (let k = 0; k < totalHojas(); k++) {
      const hoja = APP.el("div", { clase: "hoja" });
      const frente = crearPagina(k * porCara);
      frente.classList.add("cara-frente");
      hoja.appendChild(frente);
      if (!movil) {
        const detras = k * porCara + 1;
        let caraDetras;
        if (detras < paginas.length) {
          caraDetras = crearPagina(detras);
          caraDetras.classList.add("cara-atras");
        } else {
          caraDetras = APP.el("div", { clase: "cara cara-atras cara-vacia", "aria-hidden": "true" });
        }
        hoja.appendChild(caraDetras);
      }
      libro.appendChild(hoja);
    }
    aplicar();
  }

  // Aplica transformaciones, órdenes de capas y visibilidad a todas las hojas
  function aplicar(moviente) {
    $$(".hoja", libro).forEach((h, k) => {
      const pasada = k < voladas;
      h.style.transform = pasada ? "rotateY(-180deg)" : "rotateY(0deg)";
      // apilado: las pasadas se ven por encima de las anteriores (de izquierda a
      // derecha); las sin pasar, la primera en el tope; la que gira, siempre encima
      h.style.zIndex = (k === moviente) ? 9000 : (pasada ? 1000 + k : 2000 - k);
      h.classList.toggle("pasada", pasada);
      // en móvil, las hojas ya pasadas quedan fuera del lienzo: se ocultan
      // al terminar la animación (la que está girando sigue visible)
      h.style.visibility = (movil && pasada && k !== moviente) ? "hidden" : "visible";
      const frente = h.querySelector(".cara-frente");
      const detras = h.querySelector(".cara-atras");
      if (frente) frente.setAttribute("aria-hidden", pasada ? "true" : "false");
      if (detras) detras.setAttribute("aria-hidden", pasada ? "false" : "true");
    });
    actualizarControles();
  }

  // Gira una hoja (o varias, con signo) con bloqueo mientras anima
  function girar(pasos) {
    const destino = Math.max(0, Math.min(maxVoladas(), voladas + pasos));
    if (destino === voladas || girando) return false;
    const moviente = pasos > 0 ? voladas : voladas - 1;
    voladas = destino;
    girando = true;
    const mio = ++giroToken;
    aplicar(moviente);

    const hoja = $$(".hoja", libro)[moviente];
    const sinMov = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const alAcabar = () => {
      if (mio !== giroToken) return;         // ya hubo otro giro: este aviso no vale
      girando = false;
      aplicar();                             // ahora la hoja vuelve a su sitio en las capas
    };
    if (hoja && !sinMov) hoja.addEventListener("transitionend", alAcabar, { once: true });
    setTimeout(alAcabar, sinMov ? 60 : 950);
    return true;
  }

  // ---------- clic en el libro: mitad derecha pasa, izquierda vuelve ----------
  function alClicarZona(e) {
    if (editando || girando) return;
    if (e.target.closest("button, a, input, textarea, label")) return;
    const r = libro.getBoundingClientRect();
    if (!r.width) return;
    const rel = (e.clientX - r.left) / r.width;
    if (rel < 0.45) girar(-1);
    else if (rel > 0.55) girar(1);
  }

  // ---------- teclado: ← y → solo en modo lectura (en edición se mueve el cursor) ----------
  function alTeclado(e) {
    if (APP.actual() !== "libro" || editando || girando) return;
    const t = document.activeElement;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.key === "ArrowLeft") { girar(-1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { girar(1); e.preventDefault(); }
  }

  // ---------- modo edición ----------
  function alternarEdicion() {
    editando = !editando;
    libro.classList.toggle("libro--editando", editando);
    bEditar.textContent = editando ? "✓ Terminar" : "✏️ Editar";
    $$(".libro-solo-edit").forEach((b) => { b.hidden = !editando; });
    ayuda.textContent = editando ? AYUDA_EDICION : AYUDA_LECTURA;
    if (!editando) guardar(true);
  }

  // ---------- botones del modo edición ----------
  function añadirPagina() {
    paginas.push({ titulo: "", texto: "", imagen: "" });
    const nueva = paginas.length - 1;
    guardar(true);
    const hojaNueva = Math.floor(nueva / porCara);
    // que la página nueva quede a la vista (derecha si es cara frontal, izquierda si es trasera)
    voladas = (nueva % porCara === 0) ? hojaNueva : hojaNueva + 1;
    voladas = Math.max(0, Math.min(maxVoladas(), voladas));
    construir();
    const inp = $(".cara[data-pagina='" + nueva + "'] .pagina-inp-texto", libro);
    if (inp) inp.focus();
  }

  function borrarUltimaPagina() {
    if (paginas.length <= 2) {
      APP.aviso("El libro se queda como mínimo con la portada y una página.");
      return;
    }
    if (!window.confirm("¿Borrar la última página del libro? Esto no se puede deshacer.")) return;
    paginas.pop();
    guardar(true);
    construir();
    APP.aviso("Última página borrada");
  }

  function reiniciarLibro() {
    if (!window.confirm("¿Volver al libro original de config.js? Se pierde lo escrito en este navegador.")) return;
    try { window.localStorage.removeItem(CLAVE); } catch (e) { /* sin storage */ }
    paginas = base();
    voladas = 0;
    construir();
    APP.aviso("Libro reiniciado al texto original");
  }

  function descargarLibro() {
    try {
      const texto = JSON.stringify(paginas, null, 2);
      const url = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "libro-nuestra-historia.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      APP.aviso("Libro guardado en un archivo .json: guárdalo donde quieras.");
    } catch (e) { APP.aviso("No se pudo generar el archivo."); }
  }

  function cargarLibroDeArchivo() {
    const f = inputJson.files && inputJson.files[0];
    inputJson.value = "";
    if (!f) return;
    const lector = new FileReader();
    lector.onerror = () => APP.aviso("No se pudo leer el archivo.");
    lector.onload = () => {
      try {
        const datos = JSON.parse(String(lector.result));
        const lista = Array.isArray(datos) ? datos : (datos && Array.isArray(datos.paginas) ? datos.paginas : null);
        if (!lista || !lista.length) throw new Error("vacío");
        if (!window.confirm("¿Cargar este libro? Reemplaza lo que haya ahora.")) return;
        paginas = lista.map(copia);
        voladas = 0;
        guardar(true);
        construir();
        APP.aviso("Libro cargado (" + paginas.length + " páginas).");
      } catch (e) { APP.aviso("Ese archivo no parece un libro válido."); }
    };
    lector.readAsText(f);
  }

  // ---------- arranque del módulo ----------
  function arrancar() {
    if (arrancado) { construir(); return; }
    arrancado = true;

    libro = document.getElementById("libro-3d");
    pPag = document.getElementById("libro-pag");
    bAnt = document.getElementById("libro-ant");
    bSig = document.getElementById("libro-sig");
    bEditar = document.getElementById("libro-editar");
    bNueva = document.getElementById("libro-nueva");
    bBorrar = document.getElementById("libro-borrar");
    bDescargar = document.getElementById("libro-descargar");
    bCargar = document.getElementById("libro-cargar");
    bReiniciar = document.getElementById("libro-reiniciar");
    bGuardado = document.getElementById("libro-guardado");
    ayuda = document.getElementById("libro-ayuda");
    inputJson = document.getElementById("libro-json-input");
    if (!libro) return;

    cargar();
    ayuda.textContent = AYUDA_LECTURA;
    const intro = document.getElementById("libro-intro");
    if (intro && CFG.intro) intro.textContent = CFG.intro;
    construir();

    bSig.addEventListener("click", () => girar(1));
    bAnt.addEventListener("click", () => girar(-1));
    libro.addEventListener("click", alClicarZona);
    document.addEventListener("keydown", alTeclado);

    bEditar.addEventListener("click", alternarEdicion);
    bNueva.addEventListener("click", añadirPagina);
    bBorrar.addEventListener("click", borrarUltimaPagina);
    bReiniciar.addEventListener("click", reiniciarLibro);
    bDescargar.addEventListener("click", descargarLibro);
    bCargar.addEventListener("click", () => inputJson.click());
    inputJson.addEventListener("change", cargarLibroDeArchivo);

    // si la pantalla cruza entre móvil y PC se rehace el montaje (1 o 2 páginas por hoja)
    const mq = window.matchMedia(MQ_MOVIL);
    const alCambiar = () => construir();
    if (mq.addEventListener) mq.addEventListener("change", alCambiar);
    else if (mq.addListener) mq.addListener(alCambiar);
  }

  APP.registrar("libro", { iniciar: arrancar, mostrar: actualizarControles });

  // Pequeña API para las pruebas (verificar-libro.js)
  window.LIBRO = {
    paginas: () => paginas.length,
    voladas: () => voladas,
    hojas: () => totalHojas(),
    maxVoladas: () => maxVoladas(),
    editando: () => editando,
    texto: (i) => (paginas[i] ? paginas[i].texto : ""),
    titulo: (i) => (paginas[i] ? paginas[i].titulo : "")
  };
})();
