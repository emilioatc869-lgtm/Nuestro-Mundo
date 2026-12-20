/* ============================================================
   FASE 2.18 (§6) — PANTALLA COMPLETA REUTILIZABLE
   ------------------------------------------------------------
   Un único módulo para todos los juegos compatibles:

   · Botón visible en PC y en móvil (`.fila-botones` de cada
     juego) con `data-pantalla="#objetivo"`.
   · La entrada y la salida son SIEMPRE por interacción del
     usuario: nunca se entra solo ni se fuerza nada.
   · Se escuchan `fullscreenchange` (y el prefijo webkit) para
     que el botón refleje lo que pasa de verdad, incluida la
     salida con <Esc> del navegador.
   · Si el navegador no permite pantalla completa (o deniega la
     petición), se ofrece la alternativa «vista ampliada»
     (`body.pc-ampliado`): se ocultan cabecera, menú y pie y el
     juego ocupa toda la ventana. <Esc> también sale de ella.
   · El lienzo no se deforma: mantiene su proporción 800×416 y
     se encoge hacia el alto disponible; al orientar o redimensionar
     se vuelve a calcular. Los controles táctiles siguen visibles
     (dependen de `body.tactil-on`, que este módulo no toca).
   ============================================================ */
(function () {
  "use strict";

  var CLASE = "pc-ampliado";
  var btnAmpliado = null;            // botón que activó la vista ampliada

  function fsEl() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }
  function apiDe(el) {
    if (!el) return null;
    return el.requestFullscreen || el.webkitRequestFullscreen || null;
  }
  function hayAPI() { return !!apiDe(document.documentElement); }
  function ampliado() { return !!(document.body && document.body.classList.contains(CLASE)); }
  function activo() { return !!fsEl() || ampliado(); }
  function disponible() { return hayAPI(); }

  /* ---------- Estado de todos los botones ---------- */
  function refrescar() {
    var fs = fsEl();
    var lista = document.querySelectorAll("[data-pantalla]");
    for (var i = 0; i < lista.length; i++) {
      var b = lista[i];
      var obj = document.querySelector(b.getAttribute("data-pantalla"));
      var on = (!!fs && obj && fs === obj) || (ampliado() && b === btnAmpliado);
      b.setAttribute("aria-pressed", String(on));
      var txt = on ? "Salir de pantalla completa" : "Pantalla completa";
      b.setAttribute("aria-label", txt);
      b.setAttribute("title", txt);
      b.textContent = on ? "⛶ Salir de pantalla" : "⛶ Pantalla completa";
    }
  }

  /* ---------- Vista ampliada (alternativa sin Fullscreen API) ---------- */
  function entrarAmpliado(btn) {
    if (!document.body) return;
    btnAmpliado = btn || null;
    document.body.classList.add(CLASE);
    refrescar();
  }
  function salirAmpliado() {
    btnAmpliado = null;
    if (document.body) document.body.classList.remove(CLASE);
    refrescar();
  }

  /* ---------- Entrada / salida ---------- */
  function entrar(btn) {
    var obj = document.querySelector(btn.getAttribute("data-pantalla"));
    if (!obj) return;
    var ped = apiDe(obj);
    if (!ped) { entrarAmpliado(btn); return; }        // sin API → vista ampliada
    var r = null;
    try { r = ped.call(obj); } catch (e) { entrarAmpliado(btn); return; }
    if (r && typeof r.then === "function") {
      r.then(function () { btnAmpliado = null; refrescar(); })
       .catch(function () { entrarAmpliado(btn); });  // denegado → vista ampliada
    } else refrescar();
  }

  function salir() {
    salirAmpliado();
    var fs = fsEl();
    if (fs) {
      try {
        var s = document.exitFullscreen || document.webkitExitFullscreen;
        if (s) {
          var r = s.call(document);
          if (r && typeof r.then === "function") r.catch(function () { /* sin permiso */ });
        }
      } catch (e) { /* sin permiso */ }
    }
    refrescar();
  }

  function alternar(btn) {
    var obj = document.querySelector(btn.getAttribute("data-pantalla"));
    if ((fsEl() && fsEl() === obj) || (ampliado() && btnAmpliado === btn)) { salir(); return; }
    salirAmpliado();                                  // solo uno a la vez
    entrar(btn);
  }

  /* ---------- Escucha de cambios reales ---------- */
  ["fullscreenchange", "webkitfullscreenchange"].forEach(function (ev) {
    document.addEventListener(ev, refrescar);
  });

  // <Esc> en la vista ampliada (en pantalla completa real ya sale el navegador)
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !ampliado()) return;
    // Si hay un diálogo, un menú o un papel abierto, la <Esc> es SUYA:
    // aquí no se hace nada (así no se cierran dos cosas de golpe).
    if (document.querySelector(".modal-fondo, .papel-fondo, dialog[open], #btn-editores-menu:not([hidden])")) return;
    e.stopImmediatePropagation();                     // que no pause el juego además
    salirAmpliado();
  });

  // Si algo cambia de sección con la vista ampliada puesta, se retira:
  // no puede quedarse una ventana «a medias» sin menú.
  var raiz = document.documentElement;
  if (window.MutationObserver) {
    new MutationObserver(function () { if (ampliado()) salirAmpliado(); })
      .observe(raiz, { attributes: true, attributeFilter: ["data-en-seccion"] });
  }

  window.PANTALLA = {
    activo: activo,
    ampliado: ampliado,
    disponible: disponible,
    entrar: entrar,
    salir: salir,
    alternar: alternar,
    refrescar: refrescar
  };

  /* ---------- Conexión automática de todos los botones ---------- */
  function arrancar() {
    var lista = document.querySelectorAll("[data-pantalla]");
    for (var i = 0; i < lista.length; i++) {
      (function (b) { b.addEventListener("click", function () { alternar(b); }); })(lista[i]);
    }
    refrescar();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar);
  else arrancar();
})();
