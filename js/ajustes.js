/* ============================================================
   AJUSTES GENERALES — preferencias separadas del progreso y temas.
   Controla audio y movimiento de la interfaz general; excluye Bosque.
   ============================================================ */
(function () {
  "use strict";

  var CLAVE = "entre-nosotros-ajustes-v1";
  var raiz = document.documentElement;
  var dialogo = document.getElementById("en-ajustes-dialog");
  var abrir = document.getElementById("en-ajustes-abrir");
  var cerrar = document.getElementById("en-ajustes-cerrar");
  var estado = document.getElementById("en-ajustes-estado");
  var rangoGeneral = document.getElementById("en-ajustes-volumen-general");
  var rangoMusica = document.getElementById("en-ajustes-volumen-musica");
  var rangoEfectos = document.getElementById("en-ajustes-volumen-efectos");
  var musicaActiva = document.getElementById("en-ajustes-musica-activa");
  var efectosActivos = document.getElementById("en-ajustes-efectos-activos");
  var reducirMovimiento = document.getElementById("en-ajustes-movimiento");
  var ayudaMusica = document.getElementById("en-ajustes-musica-ayuda");

  if (!dialogo || !abrir || !cerrar || !rangoGeneral || !rangoMusica || !rangoEfectos ||
      !musicaActiva || !efectosActivos || !reducirMovimiento) return;

  function limitar(valor) {
    var n = Number(valor);
    if (!isFinite(n)) return 0;
    return Math.max(0, Math.min(100, Math.round(n / 5) * 5));
  }

  function volumenMusicalInicial() {
    if (window.MUSICA && typeof window.MUSICA.volumen === "function") {
      return limitar(window.MUSICA.volumen() * 100);
    }
    var cfg = window.CONFIG || {};
    var volumen = typeof cfg.cancionVolumen === "number" ? cfg.cancionVolumen
      : (cfg.cancion && typeof cfg.cancion.volumen === "number" ? cfg.cancion.volumen : 0.45);
    return limitar(volumen * 100);
  }

  function inicial() {
    var media = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    return {
      version: 1,
      volumenGeneral: 100,
      volumenMusica: volumenMusicalInicial(),
      volumenEfectos: 100,
      musica: true,
      efectos: true,
      reducirMovimiento: !!(media && media.matches)
    };
  }

  var preferencias = inicial();
  var almacenamientoDisponible = true;

  function leer() {
    try {
      var texto = window.localStorage.getItem(CLAVE);
      if (!texto) return preferencias;
      var guardado = JSON.parse(texto);
      if (!guardado || guardado.version !== 1) return preferencias;
      return {
        version: 1,
        volumenGeneral: limitar(guardado.volumenGeneral),
        volumenMusica: limitar(guardado.volumenMusica),
        volumenEfectos: limitar(guardado.volumenEfectos),
        musica: guardado.musica !== false,
        efectos: guardado.efectos !== false,
        reducirMovimiento: guardado.reducirMovimiento === true
      };
    } catch (e) {
      almacenamientoDisponible = false;
      return preferencias;
    }
  }

  preferencias = leer();
  rangoMusica.disabled = !(window.MUSICA && typeof window.MUSICA.volumen === "function");
  if (ayudaMusica) ayudaMusica.textContent = "Controla el volumen de YouTube, Spotify y música local.";

  function volumenEfectosEfectivo() {
    if (!preferencias.efectos) return 0;
    return (preferencias.volumenGeneral / 100) * (preferencias.volumenEfectos / 100);
  }

  window.EN_AJUSTES = {
    musicaActiva: function () { return preferencias.musica; },
    volumenEfectos: volumenEfectosEfectivo,
    obtener: function () { return Object.assign({}, preferencias); }
  };

  function aplicarMovimiento() {
    if (preferencias.reducirMovimiento) raiz.dataset.enReducirMovimiento = "1";
    else delete raiz.dataset.enReducirMovimiento;
  }

  function aplicarVolumenMusica() {
    if (!window.MUSICA || typeof window.MUSICA.volumen !== "function") return;
    var efectivo = (preferencias.volumenGeneral / 100) * (preferencias.volumenMusica / 100);
    window.MUSICA.volumen(efectivo);
  }

  function guardar() {
    try {
      window.localStorage.setItem(CLAVE, JSON.stringify(preferencias));
      almacenamientoDisponible = true;
    } catch (e) {
      almacenamientoDisponible = false;
    }
    if (estado) {
      estado.dataset.error = almacenamientoDisponible ? "0" : "1";
      estado.textContent = almacenamientoDisponible
        ? "Los cambios se guardan automáticamente en este dispositivo."
        : "Los ajustes funcionan durante esta visita, pero el navegador no permitió guardarlos.";
    }
  }

  function pintarValores() {
    rangoGeneral.value = preferencias.volumenGeneral;
    rangoMusica.value = preferencias.volumenMusica;
    rangoEfectos.value = preferencias.volumenEfectos;
    document.getElementById("en-ajustes-volumen-general-valor").textContent = preferencias.volumenGeneral + "%";
    document.getElementById("en-ajustes-volumen-musica-valor").textContent = preferencias.volumenMusica + "%";
    document.getElementById("en-ajustes-volumen-efectos-valor").textContent = preferencias.volumenEfectos + "%";
    musicaActiva.checked = preferencias.musica;
    efectosActivos.checked = preferencias.efectos;
    reducirMovimiento.checked = preferencias.reducirMovimiento;
  }

  function guardarYAplicar() {
    aplicarMovimiento();
    aplicarVolumenMusica();
    guardar();
  }

  function alCambiarRango(control, propiedad, salidaId, aplicar) {
    control.addEventListener("input", function () {
      preferencias[propiedad] = limitar(control.value);
      control.value = preferencias[propiedad];
      document.getElementById(salidaId).textContent = preferencias[propiedad] + "%";
      if (aplicar) aplicar();
      guardar();
    });
  }

  alCambiarRango(rangoGeneral, "volumenGeneral", "en-ajustes-volumen-general-valor", aplicarVolumenMusica);
  alCambiarRango(rangoMusica, "volumenMusica", "en-ajustes-volumen-musica-valor", aplicarVolumenMusica);
  alCambiarRango(rangoEfectos, "volumenEfectos", "en-ajustes-volumen-efectos-valor");

  musicaActiva.addEventListener("change", function () {
    preferencias.musica = musicaActiva.checked;
    if (window.MUSICA) {
      if (preferencias.musica && typeof window.MUSICA.reanudar === "function") {
        aplicarVolumenMusica();
        window.MUSICA.reanudar();
      }
      else if (!preferencias.musica && typeof window.MUSICA.pausar === "function") window.MUSICA.pausar();
    }
    guardarYAplicar();
  });

  efectosActivos.addEventListener("change", function () {
    preferencias.efectos = efectosActivos.checked;
    guardar();
  });

  reducirMovimiento.addEventListener("change", function () {
    preferencias.reducirMovimiento = reducirMovimiento.checked;
    guardarYAplicar();
  });

  function cerrarDialogo() {
    if (typeof dialogo.close === "function" && dialogo.open) dialogo.close();
    else dialogo.removeAttribute("open");
    if (document.documentElement.dataset.enSeccion !== "bosque" &&
        document.documentElement.dataset.enEditorBosque !== "1") abrir.focus();
  }

  abrir.addEventListener("click", function () {
    if (typeof dialogo.showModal === "function") dialogo.showModal();
    else {
      dialogo.setAttribute("open", "");
      dialogo.setAttribute("role", "dialog");
      dialogo.setAttribute("aria-modal", "true");
    }
    var foco = dialogo.querySelector("#en-tema-selector");
    if (foco) foco.focus();
  });
  cerrar.addEventListener("click", cerrarDialogo);
  dialogo.addEventListener("click", function (evento) {
    if (evento.target === dialogo) cerrarDialogo();
  });
  dialogo.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape" && typeof dialogo.showModal !== "function") cerrarDialogo();
  });

  var observador = new MutationObserver(function () {
    if ((raiz.dataset.enSeccion === "bosque" || raiz.dataset.enEditorBosque === "1") && dialogo.open) {
      if (typeof dialogo.close === "function") dialogo.close();
      else dialogo.removeAttribute("open");
    }
  });
  observador.observe(raiz, { attributes: true, attributeFilter: ["data-en-seccion", "data-en-editor-bosque"] });

  pintarValores();
  aplicarMovimiento();
  aplicarVolumenMusica();
  if (!preferencias.musica && window.MUSICA && typeof window.MUSICA.pausar === "function") window.MUSICA.pausar();
  if (estado) {
    estado.dataset.error = almacenamientoDisponible ? "0" : "1";
    estado.textContent = almacenamientoDisponible
      ? "Los cambios se guardan automáticamente en este dispositivo."
      : "Los ajustes funcionan durante esta visita, pero el navegador no permitió guardarlos.";
  }
})();
