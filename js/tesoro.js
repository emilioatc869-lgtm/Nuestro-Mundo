/* ============================================================
   BÚSQUEDA DEL TESORO — cinco llaves escondidas por la historia.
   Cada pista es un acertijo (CFG.tesoro.pistas en config.js).
   Al responder bien se abre su carta; el avance se guarda.
   Las respuestas se comparan sin mayúsculas ni tildes.
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$, el = APP.el;

  const T = CFG.tesoro || {};
  const PISTAS = Array.isArray(T.pistas) ? T.pistas : [];
  if (!PISTAS.length) return;

  // "10 de agosto" y "10 DE AGOSTO!" cuentan como lo mismo
  function normal(s) {
    return String(s || "").toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[¿?¡!.,;:"']/g, "")
      .replace(/\s+/g, " ").trim();
  }
  const resuelta = (n) => APP.tiene("tesoro:pista:" + n);
  const cuantasResueltas = () => PISTAS.filter((_, i) => resuelta(i)).length;
  const primeraPendiente = () => { for (let i = 0; i < PISTAS.length; i++) if (!resuelta(i)) return i; return -1; };

  // ---------- Carta (mismo papel que las cartas de la sección Cartas) ----------
  let papel = null, papelFoco = null;
  function abrirCarta(n) {
    const p = PISTAS[n];
    papelFoco = document.activeElement;
    if (papel) papel.remove();
    papel = el("div", { clase: "papel-fondo", role: "dialog", "aria-modal": "true", "aria-label": p.cartaTitulo || "Carta" }, [
      el("div", { clase: "papel" }, [
        el("h3", { texto: p.cartaTitulo || ("Llave " + (n + 1)) }),
        el("div", { clase: "texto", texto: p.cartaTexto || "" }),
        el("div", { clase: "fila-botones", style: "margin-bottom:0" }, [
          el("button", { type: "button", clase: "boton", id: "tesoro-cerrar", texto: "Seguir buscando", onclick: cerrarCarta })
        ])
      ])
    ]);
    papel.addEventListener("click", (e) => { if (e.target === papel) cerrarCarta(); });
    document.body.appendChild(papel);
    $("#tesoro-cerrar").focus();
  }
  function cerrarCarta() {
    if (papel) { papel.remove(); papel = null; }
    if (papelFoco && papelFoco.focus) papelFoco.focus();
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && papel) cerrarCarta(); });

  // ---------- Pintado ----------
  function pintar() {
    const c = $("#tesoro-caja"); c.textContent = "";
    const n = cuantasResueltas();

    c.appendChild(el("p", { clase: "progreso-sorpresas", texto: n + " de " + PISTAS.length + " llaves encontradas" }));

    if (n === PISTAS.length) {
      // ¡Tesoro completo!
      c.appendChild(el("div", { clase: "tarjeta" }, [
        el("h3", { texto: "¡Encontraste todas las llaves!" }),
        el("p", { clase: "mensaje-final", texto: T.mensajeFinal || "" }),
        el("div", { clase: "fila-botones", style: "margin-bottom:0" }, PISTAS.map((p, i) =>
          el("button", { type: "button", clase: "boton sec", texto: "Carta " + (i + 1), onclick: () => abrirCarta(i) })))
      ]));
      return;
    }

    // Lista de llaves: resueltas (botón para re-leer) y la que toca
    const lista = el("div", { clase: "tesoro-lista" });
    const actual = primeraPendiente();
    PISTAS.forEach((p, i) => {
      if (resuelta(i)) {
        lista.appendChild(el("button", { type: "button", clase: "llave ok", "aria-label": "Volver a leer la carta de " + p.titulo,
          onclick: () => abrirCarta(i) }, [
          el("img", { clase: "pix", src: window.PIXEL.icono("cofre"), alt: "" }),
          el("div", {}, [el("h3", { texto: p.titulo }), el("p", { texto: "Encontrada · toca para re-leer su carta" })])
        ]));
      } else if (i === actual) {
        const tarjeta = el("div", { clase: "llave activa" }, [
          el("img", { clase: "pix", src: window.PIXEL.icono("cofre"), alt: "" }),
          el("div", {}, [
            el("h3", { texto: p.titulo }),
            el("p", { clase: "acertijo", texto: p.texto || "" }),
            el("div", { clase: "tesoro-form" }, [
              el("input", { type: "text", id: "tesoro-respuesta", placeholder: "Tu respuesta…", "aria-label": "Respuesta a la pista " + (i + 1), autocomplete: "off" }),
              el("button", { type: "button", clase: "boton", texto: "Comprobar", onclick: () => comprobar(i) }),
              el("button", { type: "button", clase: "boton sec", id: "tesoro-ayuda", texto: "Pedir ayuda", onclick: (e) => mostrarAyuda(e.currentTarget, i) })
            ]),
            el("p", { clase: "tesoro-nota", id: "tesoro-nota", role: "status" })
          ])
        ]);
        lista.appendChild(tarjeta);
      } else {
        lista.appendChild(el("div", { clase: "llave pendiente" }, [
          el("img", { clase: "pix", src: window.PIXEL.icono("candado"), alt: "" }),
          el("div", {}, [el("h3", { texto: "Llave " + (i + 1) + " · aún escondida" }), el("p", { texto: "Se abre cuando encuentres la anterior." })])
        ]));
      }
    });
    c.appendChild(lista);
    const inp = $("#tesoro-respuesta"); if (inp) {
      inp.focus();
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") comprobar(actual); });
    }
  }

  function mostrarAyuda(boton, i) {
    const nota = $("#tesoro-nota");
    if (nota) nota.textContent = "Ayuda: " + (PISTAS[i].ayuda || "No tengo ayuda para esta… confía en ti.");
    boton.disabled = true;
  }

  function comprobar(i) {
    const inp = $("#tesoro-respuesta");
    const nota = $("#tesoro-nota");
    if (!inp || !inp.value.trim()) { if (nota) nota.textContent = "Escribe algo primero, monita."; return; }
    const v = normal(inp.value);
    const bien = (PISTAS[i].respuestas || []).some((r) => normal(r) === v);
    if (!bien) {
      if (nota) nota.textContent = "Hmm… esa no es. Piénsalo otra vez, casi la tienes.";
      inp.select();
      return;
    }
    APP.marca("tesoro:pista:" + i);
    inp.value = "";
    if (cuantasResueltas() === PISTAS.length) APP.marca("tesoro:completo");
    pintar();
    abrirCarta(i);
  }

  APP.registrar("tesoro", {
    iniciar() {
      const intro = $("#tesoro-intro");
      if (intro && T.intro) intro.textContent = T.intro;
      pintar();
    },
    mostrar() { pintar(); },
    ocultar(razon) { if (razon === "cambio") cerrarCarta(); }
  });

  window.TESORO = { cuantasResueltas, total: () => PISTAS.length };   // para pruebas
})();
