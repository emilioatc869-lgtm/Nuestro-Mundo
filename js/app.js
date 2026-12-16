/* ============================================================
   NÚCLEO: menú, navegación entre secciones, progreso guardado (localStorage)
   y pausa de cada sección cuando no se ve (así nada corre "por debajo").
   ============================================================ */
(function () {
  "use strict";
  const CFG = window.CONFIG;
  const CLAVE = "nuestra-historia-v1";
  const EDITOR_BOSQUE = document.documentElement.dataset.enEditorBosque === "1";

  const SECCIONES = [
    { id: "tiempo",     nombre: "Nuestro tiempo",    corto: "Tiempo",    icono: "reloj" },
    { id: "recuerdos",  nombre: "Nuestros recuerdos", corto: "Recuerdos", icono: "camara" },
    { id: "cartas",     nombre: "Cartas para ti",    corto: "Cartas",    icono: "sobre" },
    { id: "libro",      nombre: "Nuestro libro",     corto: "Libro",     icono: "libroAbierto" },
    { id: "mundo",      nombre: "Nuestro mundo",     corto: "Mundo",     icono: "mando" },
    { id: "bosque",     nombre: "Nuestro Bosque",    corto: "Bosque",    icono: "hoja" },
    { id: "corazones",  nombre: "Atrapar corazones", corto: "Corazones", icono: "corazon" },
    { id: "quiz",       nombre: "¿Cuánto me conoces?", corto: "Quiz",    icono: "pregunta" },
    { id: "tesoro",     nombre: "Búsqueda del tesoro", corto: "Tesoro",  icono: "cofre" },
    { id: "citas",      nombre: "Citas en pixel art", corto: "Citas",   icono: "luna" },
    { id: "sorpresas",  nombre: "Recompensas",        corto: "Premios",  icono: "regalo" }
  ];

  // ---------- almacenamiento seguro (si el navegador no deja guardar, sigue funcionando en memoria) ----------
  let memoria = { marcas: [], datos: {} };
  function cargar() {
    try {
      const t = window.localStorage.getItem(CLAVE);
      if (t) { const o = JSON.parse(t); if (o && Array.isArray(o.marcas)) memoria = { marcas: o.marcas, datos: o.datos || {} }; }
    } catch (e) { /* sin almacenamiento */ }
  }
  function guardar() {
    try { window.localStorage.setItem(CLAVE, JSON.stringify(memoria)); } catch (e) { /* ignorar */ }
  }

  const escuchas = [];
  const modulos = {};
  let actual = null;

  const APP = {
    SECCIONES,
    cfg: CFG,
    $: (s, r) => (r || document).querySelector(s),
    $$: (s, r) => Array.from((r || document).querySelectorAll(s)),
    el(tag, attrs, hijos) {
      const e = document.createElement(tag);
      if (attrs) for (const k in attrs) {
        if (k === "texto") e.textContent = attrs[k];
        else if (k === "html") e.innerHTML = attrs[k];
        else if (k === "clase") e.className = attrs[k];
        // FASE 2.11.2: "ruta" = texto de config con formato enriquecido.
        // No es un atributo HTML: se pinta AL FINAL (abajo) y solo si
        // ese texto tiene formato guardado; sin formato no se toca nada.
        else if (k === "ruta") { /* resuelto tras el bucle */ }
        else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]);
      }
      (hijos || []).forEach((h) => { if (h) e.appendChild(typeof h === "string" ? document.createTextNode(h) : h); });
      if (attrs && attrs.ruta && window.EDICIONES_APP && window.EDICIONES_APP.pintar) {
        window.EDICIONES_APP.pintar(e, attrs.ruta);
      }
      return e;
    },
    // Icono pixel art como <img>
    icono(nombre, clase) {
      return APP.el("img", { src: window.PIXEL.icono(nombre), alt: "", clase: "pix" + (clase ? " " + clase : ""), draggable: "false" });
    },
    pend(texto) { return APP.el("span", { clase: "pend", texto: texto || "texto provisional" }); },

    // ---- marcas de progreso (cada cosa que desbloquea sorpresas) ----
    tiene(id) { return memoria.marcas.indexOf(id) >= 0; },
    marca(id) {
      if (APP.tiene(id)) return false;
      memoria.marcas.push(id); guardar();
      escuchas.forEach((f) => f(id));
      return true;
    },
    alMarcar(f) { escuchas.push(f); },
    dato(k, def) { return k in memoria.datos ? memoria.datos[k] : def; },
    ponerDato(k, v) { memoria.datos[k] = v; guardar(); },

    // ---- avisos breves ----
    aviso(texto) {
      const viejo = document.getElementById("aviso-logro");
      if (viejo) viejo.remove();
      const a = APP.el("div", { id: "aviso-logro", clase: "aviso-logro", role: "status", texto });
      document.body.appendChild(a);
      setTimeout(() => { if (a.parentNode) a.remove(); }, 3500);
    },

    // ---- módulos: cada sección registra qué hacer al mostrarse / ocultarse ----
    registrar(id, mod) { modulos[id] = mod; },
    actual() { return actual; },
    visible() { return !document.hidden; },

    ir(id) {
      if (!SECCIONES.some((s) => s.id === id)) id = "tiempo";
      if (id === actual) return;
      document.documentElement.dataset.enSeccion = EDITOR_BOSQUE ? "bosque" : id;
      if (EDITOR_BOSQUE || id === "bosque") {
        document.body.style.removeProperty("--en-mosaico-estrellas");
      }
      if (actual && modulos[actual] && modulos[actual].ocultar) modulos[actual].ocultar("cambio");
      actual = id;
      if (id === "bosque" && window.MUSICA && typeof window.MUSICA.alEntrarBosque === "function") {
        window.MUSICA.alEntrarBosque();
      }
      SECCIONES.forEach((s) => {
        const sec = document.getElementById(s.id);
        if (sec) sec.hidden = s.id !== id;
      });
      APP.$$("#menu button").forEach((b) => {
        if (b.dataset.id === id) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
      });
      if (modulos[id] && modulos[id].mostrar) modulos[id].mostrar();
      APP.marca("seccion:" + id);
      window.scrollTo(0, 0);
      try { if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id); } catch (e) { /* file:// sin historial */ }
    },

    iniciar() {
      cargar();
      document.title = CFG.titulo || "Entre Nosotros";
      const tTit = APP.$("#titulo"), tSub = APP.$("#subtitulo");
      tTit.textContent = CFG.titulo;
      tSub.textContent = CFG.subtitulo || "";
      // FASE 2.11.2: si el título/subtítulo llevan formato enriquecido,
      // se pinta con él (sin formato, el elemento no se toca).
      if (window.EDICIONES_APP && window.EDICIONES_APP.pintar) {
        window.EDICIONES_APP.pintar(tTit, "titulo");
        window.EDICIONES_APP.pintar(tSub, "subtitulo");
      }
      if (!CFG.mostrarPendientes) document.body.classList.add("sin-pend");

      const adorno = APP.$("#adorno");
      ["corazon", "estrella", "corazon"].forEach((n) => adorno.appendChild(APP.icono(n)));

      const menu = APP.$("#menu");
      SECCIONES.forEach((s) => {
        const b = APP.el("button", { type: "button", "data-id": s.id, "aria-label": s.nombre, onclick: () => APP.ir(s.id) },
          [APP.icono(s.icono), APP.el("span", { texto: s.corto })]);
        menu.appendChild(b);
      });

      const pie = APP.$("#pie");
      const P = CFG.personas || {};
      const piePorDefecto = (P.el && P.ella && P.el.nombre && P.ella.nombre)
        ? "Hecho con cariño por " + P.el.nombre + " para " + P.ella.nombre
        : "Hecho con cariño";
      pie.textContent = CFG.mostrarPendientes ? "Versión de prueba: los textos marcados como «provisional» se cambian en config.js" : piePorDefecto;

      Object.keys(modulos).forEach((id) => { if (modulos[id].iniciar) modulos[id].iniciar(); });

      // Al esconder la pestaña se pausa todo lo que corre; al volver se reanuda
      document.addEventListener("visibilitychange", () => {
        const m = modulos[actual];
        if (!m) return;
        if (document.hidden) { if (m.ocultar) m.ocultar("oculta"); } else if (m.mostrar) m.mostrar();
      });

      const ini = (location.hash || "").replace("#", "");
      APP.ir(SECCIONES.some((s) => s.id === ini) ? ini : "tiempo");
      window.addEventListener("hashchange", () => APP.ir((location.hash || "").replace("#", "")));
      // Si la página se abre con "#seccion" en la dirección (o se recarga), el navegador
      // intenta llevar esa sección al tope y el menú fijo le tapa el título: volvemos arriba.
      window.addEventListener("load", () => window.scrollTo(0, 0));
    }
  };
  window.APP = APP;
})();
