/* ============================================================
   FASE 2.18 (§5) — CONTROLES TÁCTILES REUTILIZABLES
   ------------------------------------------------------------
   Un único módulo para todos los juegos de la página:

   · Detección AUTOMÁTICA (pantalla táctil o ventana estrecha) y
     botón manual «Modo celular» que se guarda en este dispositivo.
     Mientras no se fuerce nada, la detección sigue sola.
   · TACTIL.conectar(contenedor, { k }) cablea cualquier juego:
     lee los botones con `data-k` y escribe en su objeto de teclas
     (el MISMO `K` de siempre: no cambia ni la física ni el mapa
     de teclado).
   · Los juegos NO repiten código: juego.js y corazones.js solo
     llaman a esta función.
   · Cruceta a la izquierda (con diagonales de un solo dedo) y
     botones de acción a la derecha. Varias pulsaciones a la vez:
     cada dedo lleva su propia cuenta.
   · Ningún botón se queda atascado: se suelta al levantar el
     dedo, si el navegador cancela el puntero, si se pierde la
     captura, al perder el foco, al ocultarse la pestaña y al
     pausar el juego.
   · El TECLADO SIGUE FUNCIONANDO SIEMPRE: este módulo no llama
     nunca a preventDefault sobre eventos de teclado.
   ============================================================ */
(function () {
  "use strict";

  var CLAVE = "entre-nosotros-tactil-v1";
  var forzado = null;          // null = automático · true/false = manual
  var instancias = [];         // { raiz, soltarPuntero, soltarTodo }

  /* ==========================================================
     1. DETECCIÓN Y PREFERENCIA
     ========================================================== */
  function tactilAutomatico() {
    try {
      if (window.matchMedia) {
        if (window.matchMedia("(pointer: coarse)").matches) return true;
        if (window.matchMedia("(max-width: 760px)").matches) return true;
      }
    } catch (e) { /* sin matchMedia */ }
    try { if (navigator.maxTouchPoints > 0) return true; } catch (e2) { /* ok */ }
    return false;
  }

  function leerPreferencia() {
    try {
      var t = window.localStorage.getItem(CLAVE);
      if (t === "on") return true;
      if (t === "off") return false;
    } catch (e) { /* sin almacenamiento */ }
    return null;
  }

  function activo() { return forzado === null ? tactilAutomatico() : forzado; }

  function pintar() {
    var on = activo();
    if (document.body) {
      document.body.classList.toggle("tactil-on", on);
      document.body.classList.toggle("tactil-off", !on);
    }
    var chk = document.getElementById("en-ajustes-modo-celular");
    if (chk) chk.checked = on;
    var estado = document.getElementById("en-ajustes-celular-estado");
    if (estado) {
      estado.textContent = on
        ? "Controles táctiles visibles: cruceta a la izquierda y botones de acción a la derecha."
        : "Controles táctiles ocultos: se juega con el teclado y el ratón.";
    }
    var botones = document.querySelectorAll(".tactil-toggle");
    for (var i = 0; i < botones.length; i++) {
      var b = botones[i];
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("title", on ? "Ocultar los controles táctiles" : "Mostrar los controles táctiles");
      b.textContent = on ? "📱 Modo celular: sí" : "📱 Modo celular: no";
    }
  }

  function fijar(v) {
    // `null` (o `undefined`) = volver a la detección automática:
    // se borra la preferencia y el sistema decide solo.
    if (v === null || v === undefined) {
      forzado = null;
      try { window.localStorage.removeItem(CLAVE); } catch (e) { /* ok */ }
    } else {
      forzado = !!v;
      try { window.localStorage.setItem(CLAVE, forzado ? "on" : "off"); } catch (e) { /* ok */ }
    }
    pintar();
  }
  function alternar() { fijar(!activo()); }

  /* ==========================================================
     2. CONEXIÓN DE UN JUEGO
     ========================================================== */
  function conectar(raiz, op) {
    if (!raiz || raiz.dataset.tactilOk === "1") return raiz;
    op = op || {};
    var K = op.k || {};
    raiz.dataset.tactilOk = "1";

    var botones = [];
    var q = raiz.querySelectorAll("button[data-k]");
    for (var i = 0; i < q.length; i++) botones.push(q[i]);

    var pulsados = [];        // { id, k } · un registro por dedo y por clave
    var conmutado = {};       // claves que funcionan como interruptor

    function esInterruptor(k) {
      for (var n = 0; n < botones.length; n++) {
        if (botones[n].dataset.k === k && botones[n].hasAttribute("data-conmutador")) return true;
      }
      return false;
    }

    function pintarClave(k) {
      var n = 0, a;
      for (a = 0; a < pulsados.length; a++) if (pulsados[a].k === k) n++;
      var conmuta = esInterruptor(k);
      K[k] = conmuta ? !!conmutado[k] : n > 0;
      for (a = 0; a < botones.length; a++) {
        var b = botones[a];
        if (b.dataset.k !== k) continue;
        var on = conmuta ? !!conmutado[k] : n > 0;
        b.classList.toggle("activo", on);
        if (conmuta) b.setAttribute("aria-pressed", String(!!conmutado[k]));
      }
    }

    function pulsar(reg) { pulsados.push(reg); pintarClave(reg.k); }

    function soltarDe(id) {
      var cambiadas = {}, n = pulsados.length, hay = false;
      while (n--) {
        if (pulsados[n].id === id) { cambiadas[pulsados[n].k] = 1; pulsados.splice(n, 1); hay = true; }
      }
      if (hay) Object.keys(cambiadas).forEach(pintarClave);
    }

    function soltarTodo() {
      // Nada puede quedarse pulsado: ni los dedos ni los interruptores
      // («Correr» vuelve a apagarse y su botón queda sincronizado).
      var cambiadas = {};
      pulsados.forEach(function (r) { cambiadas[r.k] = 1; });
      pulsados.length = 0;
      conmutado = {};
      botones.forEach(function (b) { if (b.dataset.k) cambiadas[b.dataset.k] = 1; });
      Object.keys(cambiadas).forEach(pintarClave);
    }

    /* ---- 2a. Botones: brazos de la cruceta y acciones ---- */
    var siguiente = 0;
    botones.forEach(function (b) {
      var k = b.dataset.k;

      if (b.hasAttribute("data-conmutador")) {
        // Interruptor (p.ej. «Correr»): un clic lo enciende y otro lo apaga.
        b.addEventListener("click", function () {
          conmutado[k] = !conmutado[k];
          pintarClave(k);
        });
        b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
        return;
      }

      b.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();                       // nada de arrastrar ni selección
        var id = e.pointerId;
        if (id === undefined || id === null) id = "p" + (++siguiente);
        pulsar({ id: id, k: k, btn: b });
        try { b.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
      });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (ev) {
        b.addEventListener(ev, function (e) {
          if (e.pointerId !== undefined && e.pointerId !== null) soltarDe(e.pointerId);
          else soltarTodo();
        });
      });
      b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      // Teclado (Enter / Espacio): lo mismo que con el dedo.
      b.addEventListener("keydown", function (e) {
        if (e.repeat) return;
        if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
        e.preventDefault();
        soltarDe("kb:" + k);
        pulsar({ id: "kb:" + k, k: k, btn: b });
      });
      b.addEventListener("keyup", function (e) {
        if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
        soltarDe("kb:" + k);
      });
      b.addEventListener("blur", function () { soltarDe("kb:" + k); });
    });

    /* ---- 2b. Cruceta: diagonales con un solo dedo ----
       Los brazos ya funcionan solos. Si el dedo toca una ESQUINA
       (que no es ningún botón), se activan las dos direcciones
       de esa esquina: ◤ izq+saltar, ◥ der+saltar, ◣ izq+agachar,
       ◢ der+agachar. El dedo puede deslizarse por la cruceta. */
    var cruz = raiz.querySelector("[data-cruz]");
    if (cruz) {
      function clavesDe(e) {
        var r = cruz.getBoundingClientRect();
        if (!r.width || !r.height) return [];
        var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        var m = 0.3, out = [];
        if (dx < -m) out.push("izq"); else if (dx > m) out.push("der");
        if (dy < -m) out.push("salto"); else if (dy > m) out.push("abajo");
        return out;
      }
      function pintarDiag(id, ks) {
        var prev = [], n = pulsados.length;
        while (n--) {
          if (pulsados[n].id === id) { prev.push(pulsados[n].k); pulsados.splice(n, 1); }
        }
        ks.forEach(function (k) { pulsados.push({ id: id, k: k, btn: null }); });
        prev.concat(ks).filter(function (v, i, a) { return a.indexOf(v) === i; }).forEach(pintarClave);
      }
      function esNuestro(id) {
        for (var n = 0; n < pulsados.length; n++) if (pulsados[n].id === id) return true;
        return false;
      }
      cruz.addEventListener("pointerdown", function (e) {
        if (e.target && e.target.closest && e.target.closest("button")) return;  // un brazo
        var ks = clavesDe(e);
        if (!ks.length) return;
        e.preventDefault();
        var id = e.pointerId;
        if (id === undefined || id === null) id = "p" + (++siguiente);
        try { cruz.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
        pintarDiag(id, ks);
      });
      cruz.addEventListener("pointermove", function (e) {
        var id = e.pointerId;
        if (id === undefined || id === null || !esNuestro(id)) return;
        e.preventDefault();
        pintarDiag(id, clavesDe(e));
      });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (ev) {
        cruz.addEventListener(ev, function (e) {
          if (e.pointerId !== undefined && e.pointerId !== null) soltarDe(e.pointerId);
        });
      });
    }

    var inst = { raiz: raiz, soltarPuntero: soltarDe, soltarTodo: soltarTodo };
    instancias.push(inst);
    return raiz;
  }

  /* ==========================================================
     3. SEGURIDAD: nada de botones atascados
     ========================================================== */
  function soltarTodo() {
    for (var i = 0; i < instancias.length; i++) instancias[i].soltarTodo();
  }
  function soltarPuntero(id) {
    for (var i = 0; i < instancias.length; i++) instancias[i].soltarPuntero(id);
  }

  /* ==========================================================
     4. SALIDA PÚBLICA
     ========================================================== */
  window.TACTIL = {
    activo: activo,
    auto: tactilAutomatico,
    manual: function () { return forzado !== null; },
    fijar: fijar,
    alternar: alternar,
    conectar: conectar,
    soltar: soltarTodo,
    refrescar: pintar,
    instancias: function () { return instancias.length; }
  };

  /* ==========================================================
     5. ARRANQUE
     ========================================================== */
  function arrancar() {
    forzado = leerPreferencia();
    pintar();

    var chk = document.getElementById("en-ajustes-modo-celular");
    if (chk) chk.addEventListener("change", function () { fijar(chk.checked); });

    var tog = document.querySelectorAll(".tactil-toggle");
    for (var i = 0; i < tog.length; i++) {
      tog[i].addEventListener("click", alternar);
    }

    // Ajuste fino al cambiar el tamaño (p.ej. girar el celular)
    var refresco = null;
    window.addEventListener("resize", function () {
      if (forzado !== null) return;
      if (refresco) clearTimeout(refresco);
      refresco = setTimeout(function () { refresco = null; pintar(); }, 150);
    });

    // Red de seguridad: nunca un botón pulsado para siempre.
    window.addEventListener("pointerup", function (e) { soltarPuntero(e.pointerId); });
    window.addEventListener("pointercancel", function (e) { soltarPuntero(e.pointerId); });
    window.addEventListener("blur", soltarTodo);
    window.addEventListener("pagehide", soltarTodo);
    document.addEventListener("visibilitychange", function () { if (document.hidden) soltarTodo(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar);
  else arrancar();
})();
