/* ============================================================
   QUIZ "¿CUÁNTO ME CONOCES?" — preguntas y respuestas en config.js.
   Las preguntas se muestran una a una; al elegir opción se marca
   la correcta y la equivocada, se explica y se pasa a la siguiente.
   Mejor puntuación guardada en el navegador.
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$, el = APP.el;

  const Q = CFG.quiz || {};
  const PREGUNTAS = Array.isArray(Q.preguntas) ? Q.preguntas : [];
  if (!PREGUNTAS.length) return;

  let i = 0, aciertos = 0, respondida = false;

  function caja() { return $("#quiz-caja"); }

  function mejor() { return APP.dato("mejor:quiz", 0); }
  function pintarMejor() { $("#quiz-mejor").textContent = mejor() + " de " + PREGUNTAS.length; }

  function reiniciar() { i = 0; aciertos = 0; mostrarPregunta(); }

  // ---------- Pantallas ----------
  function mostrarIntro() {
    const c = caja(); c.textContent = "";
    c.appendChild(el("div", { clase: "tarjeta oscura" }, [
      el("h3", { texto: "¿Cuánto me conoces?" }),
      el("p", { texto: "Te haré " + PREGUNTAS.length + " preguntas sobre nosotros. No hay trampa: todas tienen respuesta." }),
      el("p", { texto: "Tu mejor marca: " + mejor() + " de " + PREGUNTAS.length }),
      el("div", { clase: "fila-botones", style: "margin-bottom:0" }, [
        el("button", { type: "button", clase: "boton", texto: "¡Empezar!", onclick: reiniciar })
      ])
    ]));
  }

  function mostrarPregunta() {
    respondida = false;
    const p = PREGUNTAS[i];
    const c = caja(); c.textContent = "";
    const opciones = el("div", { clase: "quiz-opciones" });
    const tarjeta = el("div", { clase: "tarjeta" }, [
      el("p", { clase: "quiz-progreso", texto: "Pregunta " + (i + 1) + " de " + PREGUNTAS.length + " · llevas " + aciertos + " correctas" }),
      el("h3", { clase: "quiz-pregunta", texto: p.pregunta }),
      opciones
    ]);
    (p.opciones || []).forEach((txt, k) => {
      opciones.appendChild(el("button", {
        type: "button", clase: "quiz-op", texto: txt,
        onclick: () => responder(k, tarjeta)
      }));
    });
    c.appendChild(tarjeta);
    const foco = opciones.querySelector("button"); if (foco) foco.focus();
  }

  function responder(k, tarjeta) {
    if (respondida) return;
    respondida = true;
    const p = PREGUNTAS[i];
    const bien = k === Number(p.correcta);
    if (bien) aciertos++;
    APP.$$(".quiz-op", tarjeta).forEach((b, n) => {
      b.disabled = true;
      if (n === Number(p.correcta)) b.classList.add("correcta");
      else if (n === k) b.classList.add("erronea");
    });
    const nota = el("div", { clase: "quiz-nota " + (bien ? "ok" : "mal") }, [
      el("p", { texto: (bien ? "¡Correcta! " : "Casi… la buena era la " + (Number(p.correcta) + 1) + ". ") + (p.explicacion || "") })
    ]);
    tarjeta.appendChild(nota);
    nota.appendChild(el("div", { clase: "fila-botones", style: "margin-bottom:0" }, [
      el("button", { type: "button", clase: "boton", texto: i + 1 < PREGUNTAS.length ? "Siguiente" : "Ver resultado", onclick: siguiente })
    ]));
    nota.querySelector("button").focus();
  }

  function siguiente() {
    i++;
    if (i < PREGUNTAS.length) mostrarPregunta();
    else mostrarFinal();
  }

  function mostrarFinal() {
    const total = PREGUNTAS.length;
    const perfecto = aciertos === total;
    if (aciertos > mejor()) { APP.ponerDato("mejor:quiz", aciertos); }
    APP.marca("quiz:completado");
    if (perfecto) APP.marca("quiz:perfecto");
    const c = caja(); c.textContent = "";
    c.appendChild(el("div", { clase: "tarjeta" }, [
      el("h3", { texto: perfecto ? "¡Todas correctas!" : "¡Terminaste el quiz!" }),
      el("p", { clase: "quiz-progreso", texto: "Acertaste " + aciertos + " de " + total }),
      el("p", { clase: "mensaje-final", texto: perfecto ? (Q.mensajePerfecto || "") : (Q.mensajeNormal || "") }),
      el("div", { clase: "fila-botones", style: "margin-bottom:0" }, [
        el("button", { type: "button", clase: "boton", texto: "Jugar otra vez", onclick: reiniciar }),
        el("button", { type: "button", clase: "boton sec", texto: "Inicio del quiz", onclick: mostrarIntro })
      ])
    ]));
    pintarMejor();
  }

  APP.registrar("quiz", {
    iniciar() { pintarMejor(); mostrarIntro(); },
    mostrar() { if (!caja().childNodes.length) mostrarIntro(); }
  });

  window.QUIZ = { reiniciar, total: () => PREGUNTAS.length };   // para pruebas
})();
