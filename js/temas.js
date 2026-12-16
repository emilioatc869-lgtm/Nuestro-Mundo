/* ============================================================
   TEMAS VISUALES — FASE 3
   Solo cambia variables de presentación; no recrea secciones,
   juegos ni datos. Preferencias y visita usan claves separadas.
   ============================================================ */
(function () {
  "use strict";

  const RAIZ = document.documentElement;
  const TEMAS = ["clasico", "pastel", "estelar", "pixel"];
  const NOMBRES = {
    clasico: "Clásico elegante",
    pastel: "Romántico pastel",
    estelar: "Universo estelar",
    pixel: "Pixel fantasy"
  };
  const COLOR_META = {
    clasico: "#302536",
    pastel: "#f7edf6",
    estelar: "#181225",
    pixel: "#17182d"
  };
  const CLAVE_PREFERENCIAS = "entre-nosotros-temas-v1";
  const CLAVE_VISITA = "entre-nosotros-tema-visita-v1";
  const POR_DEFECTO = "estelar";
  const ES_EDITOR_BOSQUE = /(?:\?|&|#)editor=1(?:&|#|$)/.test(location.search + "&" + location.hash);

  if (ES_EDITOR_BOSQUE) RAIZ.dataset.enEditorBosque = "1";
  const hashInicial = (location.hash || "").replace(/^#/, "").split("?")[0];
  RAIZ.dataset.enSeccion = (ES_EDITOR_BOSQUE || hashInicial === "bosque") ? "bosque" : "general";

  function temaValido(tema) {
    return TEMAS.indexOf(tema) >= 0;
  }

  function inicial() {
    return {
      version: 1,
      rotacion: true,
      manual: POR_DEFECTO,
      orden: [],
      indice: 0,
      ultimo: null
    };
  }

  let almacenamientoLocal = true;
  let almacenamientoSesion = true;
  let visitaEnMemoria = null;

  function leerPreferencias() {
    try {
      const texto = window.localStorage.getItem(CLAVE_PREFERENCIAS);
      if (!texto) return inicial();
      const guardado = JSON.parse(texto);
      if (!guardado || guardado.version !== 1) return inicial();
      const orden = Array.isArray(guardado.orden) &&
        guardado.orden.length === TEMAS.length &&
        new Set(guardado.orden).size === TEMAS.length &&
        guardado.orden.every(temaValido) ? guardado.orden.slice() : [];
      const indice = Number.isInteger(guardado.indice) &&
        guardado.indice >= 0 && guardado.indice <= TEMAS.length ? guardado.indice : 0;
      return {
        version: 1,
        rotacion: guardado.rotacion !== false,
        manual: temaValido(guardado.manual) ? guardado.manual : POR_DEFECTO,
        orden: orden,
        indice: indice,
        ultimo: temaValido(guardado.ultimo) ? guardado.ultimo : null
      };
    } catch (e) {
      almacenamientoLocal = false;
      return inicial();
    }
  }

  let preferencias = leerPreferencias();

  function guardarPreferencias() {
    try {
      window.localStorage.setItem(CLAVE_PREFERENCIAS, JSON.stringify(preferencias));
    } catch (e) {
      almacenamientoLocal = false;
    }
  }

  function leerVisita() {
    try {
      const tema = window.sessionStorage.getItem(CLAVE_VISITA);
      return temaValido(tema) ? tema : null;
    } catch (e) {
      almacenamientoSesion = false;
      return visitaEnMemoria;
    }
  }

  function guardarVisita(tema) {
    visitaEnMemoria = tema;
    try {
      window.sessionStorage.setItem(CLAVE_VISITA, tema);
    } catch (e) {
      almacenamientoSesion = false;
    }
  }

  function mezclar(lista) {
    const resultado = lista.slice();
    for (let i = resultado.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = resultado[i];
      resultado[i] = resultado[j];
      resultado[j] = temp;
    }
    return resultado;
  }

  function nuevoOrden(ultimo) {
    const orden = mezclar(TEMAS);
    if (ultimo && orden[0] === ultimo) {
      const temp = orden[0];
      orden[0] = orden[1];
      orden[1] = temp;
    }
    return orden;
  }

  function prepararCicloDespuesDe(tema) {
    preferencias.orden = [tema].concat(mezclar(TEMAS.filter((item) => item !== tema)));
    preferencias.indice = 1;
    preferencias.ultimo = tema;
  }

  function siguienteTema() {
    const ordenCorrecto = preferencias.orden.length === TEMAS.length &&
      new Set(preferencias.orden).size === TEMAS.length &&
      preferencias.orden.every(temaValido);
    if (!ordenCorrecto || preferencias.indice >= TEMAS.length) {
      preferencias.orden = nuevoOrden(preferencias.ultimo);
      preferencias.indice = 0;
    }
    const tema = preferencias.orden[preferencias.indice];
    preferencias.indice += 1;
    preferencias.ultimo = tema;
    return tema;
  }

  function esRecargaDeVisita() {
    try {
      const navegacion = window.performance.getEntriesByType("navigation")[0];
      return !!navegacion && (navegacion.type === "reload" || navegacion.type === "back_forward");
    } catch (e) {
      return false;
    }
  }

  let temaActual = leerVisita();
  // sessionStorage se clona al duplicar una pestaña o al abrirla desde otra;
  // solo una recarga/restauración en el mismo contexto conserva la visita.
  if (temaActual && !esRecargaDeVisita()) temaActual = null;
  if (!temaActual) {
    temaActual = preferencias.rotacion ? siguienteTema() : preferencias.manual;
    guardarVisita(temaActual);
    guardarPreferencias();
  }

  function aplicar(tema) {
    if (!temaValido(tema)) return;
    temaActual = tema;
    RAIZ.dataset.enTema = tema;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", COLOR_META[tema]);
    const selector = document.getElementById("en-tema-selector");
    if (selector) selector.value = tema;
  }

  function iniciarControles() {
    const selector = document.getElementById("en-tema-selector");
    const rotacion = document.getElementById("en-tema-rotacion");
    const estado = document.getElementById("en-tema-estado");
    if (!selector || !rotacion || !estado) return;

    selector.value = temaActual;
    rotacion.checked = preferencias.rotacion;
    estado.textContent = (almacenamientoLocal && almacenamientoSesion)
      ? "Tema de esta visita: " + NOMBRES[temaActual] + "."
      : "El tema funciona, pero el navegador no permitió guardar toda la preferencia.";

    selector.addEventListener("change", function () {
      if (!temaValido(selector.value)) return;
      preferencias.rotacion = false;
      preferencias.manual = selector.value;
      prepararCicloDespuesDe(selector.value);
      guardarPreferencias();
      guardarVisita(selector.value);
      aplicar(selector.value);
      rotacion.checked = false;
      estado.textContent = NOMBRES[temaActual] + " aplicado. La rotación queda desactivada hasta que la actives.";
      if (!almacenamientoLocal || !almacenamientoSesion) {
        estado.textContent += " No se pudo guardar la preferencia en este navegador.";
      }
    });

    rotacion.addEventListener("change", function () {
      preferencias.rotacion = rotacion.checked;
      preferencias.manual = temaActual;
      prepararCicloDespuesDe(temaActual);
      guardarPreferencias();
      guardarVisita(temaActual);
      estado.textContent = preferencias.rotacion
        ? "Rotación activada. El siguiente tema se asignará en una nueva visita."
        : "Rotación desactivada. " + NOMBRES[temaActual] + " se conservará en las próximas visitas.";
      if (!almacenamientoLocal || !almacenamientoSesion) {
        estado.textContent += " No se pudo guardar la preferencia en este navegador.";
      }
    });
  }

  aplicar(temaActual);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarControles, { once: true });
  } else {
    iniciarControles();
  }
})();
