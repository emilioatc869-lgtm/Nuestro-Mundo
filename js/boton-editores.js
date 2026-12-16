/* ============================================================
   BOTÓN DE EDITORES — abrir los editores desde la propia página
   ------------------------------------------------------------
   Abajo a la izquierda aparece un botón discreto (✎) con un menú
   de dos opciones:
     · 🗺️ Editar niveles  →  index.html?editor=1   (opción A)
     · ✏️ Editar textos   →  index.html?editar=1   (opción 1)
   Al pulsar, la página se recarga con el parámetro, así que no hace
   falta recordar ni escribir nada en la dirección: el editor "está
   en la página". Atajo: Ctrl+Mayús+E abre y cierra el mismo menú.

   Detalles:
     · El botón se oculta si la página ya lleva el parámetro (el
       editor está a pantalla completa y no estorba).
     · Solo monta el menú; quién pinta los editores sigue siendo
       js/bosque-editor.js y js/editor-contenido.js, como siempre.
   ============================================================ */
(function () {
  "use strict";
  if (!document.body) return;

  // ¿Ya hay algún editor abierto? Entonces este botón se retira.
  const conParametro = /(?:\?|&|#)(?:editor|editar)=1(?:&|#|$)/
    .test(location.search + "&" + location.hash);
  if (conParametro) return;

  let boton = null;
  let menu = null;

  /* Navega a esta MISMA página añadiéndole el parámetro indicado
     (se descartan lo que tenga antes de ? o #: anclas y parámetros). */
  function irA(param) {
    location.href = location.href.split(/[?#]/)[0] + "?" + param;
  }

  function menuAbierto() { return !!menu && !menu.hidden; }

  function cerrarMenu() { if (menu) menu.hidden = true; if (boton) boton.setAttribute("aria-expanded", "false"); }

  function alternarMenu() {
    if (!menu) return;
    menu.hidden = menuAbierto();               // si estaba cerrado → se abre
    boton.setAttribute("aria-expanded", menuAbierto() ? "true" : "false");
    if (menuAbierto()) {
      const primero = menu.querySelector("button");
      if (primero) primero.focus();
    }
  }

  function crear() {
    // Botón flotante (abajo a la izquierda; el reproductor está a la derecha)
    boton = document.createElement("button");
    boton.type = "button";
    boton.id = "btn-editores";
    boton.textContent = "✎";
    boton.title = "Editores de la página (atajo: Ctrl+Mayús+E)";
    boton.setAttribute("aria-label", "Abrir los editores de la página");
    boton.setAttribute("aria-expanded", "false");
    boton.setAttribute("aria-haspopup", "true");

    // Menú con las dos opciones
    menu = document.createElement("div");
    menu.id = "btn-editores-menu";
    menu.hidden = true;

    const niveles = document.createElement("button");
    niveles.type = "button";
    niveles.id = "btn-edit-niveles";
    niveles.textContent = "🗺️ Editar niveles";
    niveles.title = "Paleta de símbolos para pintar los mapas (opción A)";
    niveles.addEventListener("click", function () { irA("editor=1"); });

    const textos = document.createElement("button");
    textos.type = "button";
    textos.id = "btn-edit-textos";
    textos.textContent = "✏️ Editar textos";
    textos.title = "Formulario para cambiar frases, fotos y sorpresas (opción 1)";
    textos.addEventListener("click", function () { irA("editar=1"); });

    const cerrar = document.createElement("button");
    cerrar.type = "button";
    cerrar.id = "btn-edit-cerrar";
    cerrar.textContent = "✕ Cerrar";
    cerrar.title = "Cerrar este menú sin abrir nada";
    cerrar.addEventListener("click", function (ev) { ev.stopPropagation(); cerrarMenu(); boton.focus(); });

    menu.appendChild(niveles);
    menu.appendChild(textos);
    menu.appendChild(cerrar);

    boton.addEventListener("click", function (ev) { ev.stopPropagation(); alternarMenu(); });

    // Clic fuera del menú → se cierra
    document.addEventListener("click", function (ev) {
      if (!menuAbierto()) return;
      if (menu.contains(ev.target) || boton.contains(ev.target)) return;
      cerrarMenu();
    });

    // Escape también cierra; Ctrl+Mayús+E alterna
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && menuAbierto()) { cerrarMenu(); boton.focus(); return; }
      if (ev.ctrlKey && ev.shiftKey && !ev.altKey && ev.code === "KeyE") {
        ev.preventDefault();
        alternarMenu();
      }
    });

    document.body.appendChild(menu);
    document.body.appendChild(boton);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", crear);
  else crear();
})();
