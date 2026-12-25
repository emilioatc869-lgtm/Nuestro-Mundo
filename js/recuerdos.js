/* ============================================================
   NUESTROS RECUERDOS: álbum de fotos Polaroid con visor + rompecabezas (3x3, 4x4, 5x5)
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$, el = APP.el;
  const RUTA = "imagenes/fotos/";
  const fotos = (CFG.fotos || []).filter((f) => !!f.archivo); // solo las que ya tienen archivo puesto
  const P = CFG.pequenos || null;

  // Lista de imágenes para el visor: la composición de niños primero y luego las fotos
  const visor = [];
  if (P) visor.push({ archivo: P.composicion, titulo: P.titulo || "De pequeños", pie: P.texto || "", alt: P.alt });
  fotos.forEach((f, i) => visor.push({ archivo: f.archivo, titulo: f.titulo || "", pie: [f.fecha, f.descripcion].filter(Boolean).join(" · "), alt: f.alt,
                                       ruta: "fotos." + CFG.fotos.indexOf(f) + ".titulo" }));

  // ============================================================
  //  FASE 2.19 (§1) — EDITOR DE FOTOS: texto + presentación
  // ------------------------------------------------------------
  //  · El TEXTO se guarda con el MISMO sistema del editor de
  //    contenidos (localStorage «ediciones-v1» vía EDICIONES_APP):
  //    una sola fuente de verdad para «fotos.N.titulo» y
  //    «fotos.N.descripcion», así el panel ?editar=1 sigue viendo
  //    lo mismo que se edita aquí. Dejar un campo vacío = foto SIN
  //    texto: se permite, se guarda y se respeta al pintar.
  //  · LA PRESENTACIÓN (vertical/horizontal + zoom + desplazamiento)
  //    vive en su propia clave «recuerdos-fotos-v1», identificada por
  //    el nombre del fichero: es compatible con las fotos ya
  //    guardadas, sobrevive a reordenar la lista y NUNCA toca el
  //    .jpg original (el encuadre es CSS puro, reversible, y se
  //    previsualiza antes de guardar).
  // ============================================================
  const CLAVE_PF = "recuerdos-fotos-v1";
  let PF = (function () {
    try {
      const t = window.localStorage.getItem(CLAVE_PF);
      const o = t ? JSON.parse(t) : null;
      return o && typeof o === "object" && !Array.isArray(o) ? o : {};
    } catch (e) { return {}; }
  })();
  function guardarPF() { try { window.localStorage.setItem(CLAVE_PF, JSON.stringify(PF)); return true; } catch (e) { return false; } }
  function num(v, min, max, porDef) { const n = Number(v); return isFinite(n) ? Math.max(min, Math.min(max, n)) : porDef; }
  // El desplazamiento máximo depende del zoom: así la imagen SIEMPRE
  // cubre el marco y no quedan huecos en los bordes.
  function limitar(c) {
    const m = Math.max(0, (c.zoom - 1) * 50);
    c.x = Math.max(-m, Math.min(m, c.x));
    c.y = Math.max(-m, Math.min(m, c.y));
    return c;
  }
  // FASE 2.19.1 (§4): el giro guardado SOLO puede ser múltiplo de 90°
  // (0 = sin girar). Vive en la MISMA clave «recuerdos-fotos-v1».
  function giroDe(v) { const g = Math.round(Number(v) || 0); return ((g % 360) + 360) % 360; }
  function confDe(archivo) {
    const e = PF[archivo];
    if (!e || typeof e !== "object") return { presentacion: "vertical", zoom: 1, x: 0, y: 0, giro: 0 };
    return limitar({ presentacion: e.presentacion === "horizontal" ? "horizontal" : "vertical",
                     zoom: num(e.zoom, 1, 4, 1), x: num(e.x, -100, 100, 0), y: num(e.y, -100, 100, 0),
                     giro: giroDe(e.giro) });
  }
  function esDefecto(c) { return c.presentacion === "vertical" && c.zoom === 1 && !c.x && !c.y && !c.giro; }
  function trDe(c) {
    if (!c) return "none";
    const g = giroDe(c.giro);
    const base = (c.zoom === 1 && !c.x && !c.y) ? ""
      : "translate(" + (+c.x).toFixed(2) + "%, " + (+c.y).toFixed(2) + "%) scale(" + (+c.zoom).toFixed(3) + ")";
    if (!g) return base || "none";
    // Al girar 90° o 270° el rectángulo queda tumbado y NO llenaría el
    // marco: se escala lo justo para que la foto siga cubriéndolo entero.
    return (base ? base + " " : "") + "rotate(" + g + "deg)" + (g % 180 ? " scale(1.3334)" : "");
  }
  function arDe(c) { return c.presentacion === "horizontal" ? "4 / 3" : "3 / 4"; }
  // Encuadre dentro del marco (tarjeta): solo estilo, el fichero no se toca.
  function pintarEncuadre(marco, img, c) {
    if (marco) marco.style.aspectRatio = arDe(c);
    if (img) { const t = trDe(c); img.style.transform = t === "none" ? "" : t; }
  }

  // ---------- Álbum ----------
  function construirAlbum() {
    const pe = $("#pequenos");
    if (P) {
      pe.appendChild(el("h3", { texto: P.titulo || "De pequeños", style: "font-family:var(--serif);font-style:italic;font-size:1.4rem;color:var(--lavanda);margin:0" }));
      const img = el("img", { src: RUTA + P.composicion + ".jpg", alt: P.alt || "Las dos fotos de cuando éramos niños: él a la izquierda y ella a la derecha", width: 1600, height: 1000, tabindex: "0", role: "button", loading: "lazy" });
      img.addEventListener("click", () => abrirVisor(0));
      img.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirVisor(0); } });
      const txt = el("p", { texto: P.texto || "" });
      if (CFG.mostrarPendientes) txt.appendChild(APP.pend());
      pe.appendChild(img); pe.appendChild(txt);
    }
    pintarPolaroids();
  }

  // Repinta SOLO las tarjetas (se usa al guardar una edición de foto
  // y al entrar o salir del modo edición general — FASE 2.19.1 §4)
  function pintarPolaroids() {
    const cont = $("#polaroids");
    cont.textContent = "";
    // En modo edición también se enseñan, AL FINAL, las fotos
    // eliminadas (para poder restaurarlas); fuera del modo, no.
    const items = [];
    fotos.forEach((f, i) => { if (!esOculta(f.archivo)) items.push({ f: f, i: i, oculta: false }); });
    if (edModo) fotos.forEach((f, i) => { if (esOculta(f.archivo)) items.push({ f: f, i: i, oculta: true }); });
    items.forEach((it) => {
      const f = it.f, i = it.i, idx = i + (P ? 1 : 0);
      // Nombre accesible = SOLO el pie de foto: mientras la foto está cerrada,
      // los lectores de pantalla leen el pie (y no «abrir recuerdo N»).
      // aria-haspopup avisa de que al activarlo se abre un diálogo.
      // En modo edición la tarjeta deja de ser <button> (dentro van
      // botones de verdad) y pasa a ser un recuadro activable: mismo
      // sitio, mismo tamaño, mismos atributos accesibles.
      const attrs = { clase: "polaroid" };
      if (it.oculta) {
        attrs["aria-label"] = "Foto eliminada: " + (f.titulo || "Recuerdo " + (i + 1));
        attrs.clase = "polaroid polaroid-oculta";
      } else {
        attrs["aria-label"] = f.titulo || "Recuerdo " + (i + 1);
        attrs["aria-haspopup"] = "dialog";
        attrs.onclick = () => abrirVisor(idx);
        if (edModo) {
          attrs.role = "button"; attrs.tabindex = "0";
          attrs.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirVisor(idx); } };
        } else attrs.type = "button";
      }
      const marco = el("span", { clase: "marco" }, [
        el("img", { src: RUTA + "mini/" + f.archivo + ".jpg", alt: f.alt || "Recuerdo " + (i + 1), loading: "lazy", decoding: "async", width: 260, height: 347 })
      ]);
      const fig = el(edModo ? "div" : "button", attrs, [
        el("span", { clase: "cinta" }),
        marco,
        el("span", { clase: "pie-foto", style: "display:block;padding:8px 2px 10px;font-family:var(--serif);font-style:italic;font-size:.9rem;color:var(--violeta);min-height:40px",
                     texto: it.oculta ? "Foto eliminada" : (f.titulo || ""),
                     ruta: it.oculta ? null : ("fotos." + CFG.fotos.indexOf(f) + ".titulo") })
      ]);
      // FASE 2.19: presentación guardada (si la hay) sobre marco y foto
      if (PF[f.archivo]) pintarEncuadre(marco, marco.querySelector("img"), confDe(f.archivo));
      // FASE 2.19.1 (§4): controles discretos SUPERPUESTOS a la foto
      // (posición absoluta): la tarjeta no cambia de tamaño ni de sitio.
      if (edModo && !it.oculta) marco.appendChild(herramientas(i));
      if (it.oculta) marco.appendChild(el("div", { clase: "polaroid-herr" }, [
        el("button", { type: "button", clase: "ph", texto: "↺ Restaurar", "aria-label": "Restaurar la foto en el álbum",
                       onclick: (e) => { e.stopPropagation(); restaurarFoto(i); } })
      ]));
      cont.appendChild(fig);
    });
  }

  // ============================================================
  //  FASE 2.19.1 (§4) — MODO EDICIÓN GENERAL DEL ÁLBUM
  // ------------------------------------------------------------
  //  · La galería sigue LIMPIA: ningún botón permanente por foto.
  //    Un único botón discreto en la cabecera («✎ Editar») abre y
  //    cierra el modo edición; mientras dura, cada tarjeta enseña
  //    cuatro controles discretos sin cambiar tamaño ni distribución.
  //  · Acciones por foto: Girar (90° + restaurar), Texto, Encuadre
  //    (zoom + posición) y Más opciones (orientación, restaurar
  //    ajustes y ELIMINAR con confirmación). Las cuatro abren el
  //    MISMO editor, con vista previa y con Guardar y Cancelar.
  //  · Se reutilizan LOS MISMOS almacenes de siempre: el texto en
  //    «ediciones-v1» (EDICIONES_APP) y el resto en
  //    «recuerdos-fotos-v1». Nada toca el .jpg original: giro,
  //    encuadre y orientación son CSS, y «eliminar» solo OCULTA la
  //    foto del álbum (el fichero sigue en disco y se puede
  //    restaurar mientras dure el modo edición).
  // ============================================================
  let edModo = false;                     // modo edición general (cabecera)
  let aeEl = null, aeFoto = null, aeAccion = "", aeC = null, aeTxt = null, aeBorrar = false;

  function esOculta(archivo) { const e = PF[archivo]; return !!(e && typeof e === "object" && e.oculta); }
  function confTrabajo(archivo) {
    const c = confDe(archivo);
    return { presentacion: c.presentacion, zoom: c.zoom, x: c.x, y: c.y, giro: c.giro || 0 };
  }
  function tarjetaDe(f) {
    if (!f) return null;
    const imgs = APP.$$("#polaroids .polaroid img");
    for (const im of imgs) if ((im.getAttribute("src") || "").indexOf("mini/" + f.archivo + ".jpg") >= 0) return im.closest(".polaroid");
    return null;
  }
  function enfocarTras(i, accion) {
    const card = tarjetaDe(fotos[i]);
    const b = card && accion ? card.querySelector('[data-act="' + accion + '"]') : null;
    if (b) b.focus();
    else { const hb = $("#alb-editar"); if (hb) hb.focus(); }
  }

  // Los cuatro controles de cada tarjeta (discretos y siempre visibles
  // mientras dura el modo edición: NO dependen del hover).
  function herramientas(i) {
    const mk = (act, txt, tit) => el("button", { type: "button", clase: "ph", "data-act": act, "aria-label": tit, title: tit, texto: txt,
      onclick: (e) => { e.stopPropagation(); abrirEditor(i, act); } });
    return el("div", { clase: "polaroid-herr", role: "group", "aria-label": "Acciones de la foto" }, [
      mk("girar", "↻ Girar", "Girar 90 grados"),
      mk("texto", "Aa Texto", "Texto"),
      mk("encuadre", "⛶ Encuadre", "Encuadre"),
      mk("mas", "⋯ Más", "Más opciones")
    ]);
  }

  function restaurarFoto(i) {
    const f = fotos[i]; if (!f) return;
    const e = PF[f.archivo];
    if (e && typeof e === "object") { delete e.oculta; if (!Object.keys(e).length) delete PF[f.archivo]; }
    const ok = guardarPF();
    pintarPolaroids(); pintarRompeFotos();
    APP.aviso(ok ? "Foto restaurada en el álbum ✓" : "No se pudo guardar (solo en esta sesión)");
    const hb = $("#alb-editar"); if (hb) hb.focus();
  }

  // ---------- El botón de la cabecera: activa y desactiva el modo ----------
  function alternarEdicion() {
    edModo = !edModo;
    if (!edModo && aeEl && !aeEl.hidden) cerrarEditor();
    const b = $("#alb-editar");
    document.body.classList.toggle("ed-fotos", edModo);
    pintarPolaroids();
    if (b) {
      b.setAttribute("aria-pressed", String(edModo));
      b.classList.toggle("on", edModo);
      b.title = edModo ? "Terminar de editar" : "Editar las fotos del álbum";
      b.focus();
    }
    APP.aviso(edModo ? "Modo edición: usa los controles de cada foto" : "Modo edición cerrado");
  }

  // ---------- Editor de una foto (vista previa + Guardar/Cancelar) ----------
  function construirEditor() {
    const d = el("div", { clase: "alb-ed", id: "alb-ed", hidden: true, role: "dialog", "aria-modal": "true",
                          "aria-label": "Editar foto", "aria-labelledby": "alb-ed-tit" }, [
      el("div", { clase: "alb-ed-caja" }, [
        el("h3", { id: "alb-ed-tit", texto: "Editar foto" }),
        el("div", { clase: "alb-ed-cuerpo" }, [
          el("div", { clase: "alb-ed-prev" }, [
            el("div", { clase: "marco", id: "ae-marco" }, [el("img", { id: "ae-img", alt: "Vista previa de la foto" })]),
            el("p", { clase: "ae-pie", id: "ae-pie" })
          ]),
          el("div", { clase: "foto-ed", id: "ae-form" })
        ]),
        el("div", { clase: "foto-ed-acciones" }, [
          el("button", { type: "button", clase: "boton", id: "alb-ed-guardar", texto: "Guardar", onclick: guardarEditor }),
          el("button", { type: "button", clase: "boton sec", id: "alb-ed-cancelar", texto: "Cancelar", onclick: cancelarEditor })
        ]),
        el("p", { clase: "foto-ed-aviso", id: "alb-ed-aviso", role: "status", "aria-live": "polite" })
      ])
    ]);
    // Arrastrar la foto dentro del marco para encuadrarla (ratón o dedo)
    const img = d.querySelector("#ae-img");
    let arr = null;
    img.addEventListener("pointerdown", (e) => {
      if (!aeC || aeAccion !== "encuadre") return;
      e.preventDefault();
      arr = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: aeC.x, cy: aeC.y };
      try { img.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
      img.classList.add("arrastrando");
    });
    img.addEventListener("pointermove", (e) => {
      if (!arr || e.pointerId !== arr.id || !aeC) return;
      const r = img.getBoundingClientRect();
      if (!r.width || !r.height) return;
      aeC.x = arr.cx + (e.clientX - arr.x) * 100 / r.width;
      aeC.y = arr.cy + (e.clientY - arr.y) * 100 / r.height;
      limitar(aeC); pintarAePrev();
    });
    const fin = (e) => { if (!arr || e.pointerId !== arr.id) return; arr = null; img.classList.remove("arrastrando"); };
    img.addEventListener("pointerup", fin);
    img.addEventListener("pointercancel", fin);
    d.addEventListener("click", (e) => { if (e.target === d) cancelarEditor(); });   // clic en el fondo = cancelar
    return d;
  }

  function abrirEditor(i, accion) {
    const f = fotos[i]; if (!f || esOculta(f.archivo)) return;
    if (!aeEl) { aeEl = construirEditor(); document.body.appendChild(aeEl); document.addEventListener("keydown", teclasEditor); }
    aeFoto = f; aeAccion = accion; aeBorrar = false;
    aeC = confTrabajo(f.archivo);
    aeTxt = { titulo: f.titulo || "", desc: f.descripcion || "" };
    $("#ae-img").src = RUTA + f.archivo + ".jpg";
    $("#ae-img").alt = f.alt || "Vista previa de la foto";
    aeEl.hidden = false;
    pintarEditor();
    const prim = aeEl.querySelector("#ae-form button, #ae-form input, #ae-form textarea") || $("#alb-ed-cancelar");
    if (prim) prim.focus();
  }

  function teclasEditor(e) {
    if (!aeEl || aeEl.hidden) return;
    if (e.key === "Escape") cancelarEditor();
  }

  function pintarAePrev() {
    if (!aeEl || !aeC || !aeFoto) return;
    const marco = $("#ae-marco"), img = $("#ae-img");
    marco.style.aspectRatio = arDe(aeC);
    const t = trDe(aeC); img.style.transform = t === "none" ? "" : t;
    const pie = $("#ae-pie");
    pie.textContent = "";
    pie.appendChild(el("span", { clase: "v-titulo", texto: aeTxt.titulo }));
    const msg = [aeFoto.fecha, aeTxt.desc].filter(Boolean).join(" · ");
    if (msg) pie.appendChild(el("span", { clase: "v-msg", texto: msg }));
  }

  function formDe() {
    const fila = (hijos) => el("div", { clase: "foto-ed-fila" }, hijos);
    const acc = (hijos) => el("div", { clase: "foto-ed-acciones" }, hijos);
    const pista = (t) => el("p", { clase: "foto-ed-pista", texto: t });

    if (aeAccion === "girar") {
      return el("div", {}, [
        fila([el("span", { texto: "Giro actual: " + aeC.giro + "°" })]),
        acc([
          el("button", { type: "button", clase: "boton", id: "ae-girar", texto: "↻ Girar 90°",
                         onclick: () => { aeC.giro = (aeC.giro + 90) % 360; pintarEditor(); } }),
          el("button", { type: "button", clase: "boton sec", id: "ae-girar-rest", texto: "Restaurar giro",
                         onclick: () => { aeC.giro = 0; pintarEditor(); } })
        ]),
        pista("Cuatro giros vuelven a la posición original. La foto del disco no se modifica: el giro es CSS.")
      ]);
    }

    if (aeAccion === "texto") {
      return el("div", {}, [
        el("label", {}, [el("span", { texto: "Título de la tarjeta" }),
          el("input", { type: "text", id: "ae-titulo", maxlength: "140", autocomplete: "off", value: aeTxt.titulo })]),
        el("label", {}, [el("span", { texto: "Texto al abrir la foto (vacío = sin texto)" }),
          el("textarea", { id: "ae-desc", rows: "2", maxlength: "700" , texto: aeTxt.desc })]),
        acc([el("button", { type: "button", clase: "boton sec", id: "ae-quitar-texto", texto: "Quitar texto",
                            onclick: () => { aeTxt = { titulo: "", desc: "" }; pintarEditor(); } })]),
        pista("El texto se guarda en el mismo sitio que el editor de contenidos (?editar=1).")
      ]);
    }

    if (aeAccion === "encuadre") {
      return el("div", {}, [
        fila([
          el("label", { for: "ae-zoom", texto: "Zoom" }),
          el("input", { type: "range", id: "ae-zoom", min: "100", max: "300", step: "5", value: String(Math.round(aeC.zoom * 100)) }),
          el("span", { id: "ae-zoom-val", texto: Math.round(aeC.zoom * 100) + "%" })
        ]),
        pista("Arrastra la foto dentro del marco para encuadrarla. Nada se guarda hasta pulsar «Guardar»."),
        acc([el("button", { type: "button", clase: "boton sec", id: "ae-rest-encuadre", texto: "Restaurar encuadre",
                            onclick: () => { aeC.zoom = 1; aeC.x = 0; aeC.y = 0; pintarEditor(); } })])
      ]);
    }

    // Más opciones: orientación, restaurar ajustes y eliminar con confirmación
    if (aeBorrar) {
      return el("div", {}, [
        el("p", { texto: "¿Eliminar «" + (aeTxt.titulo || "esta foto") + "» del álbum?" }),
        pista("El archivo original NO se borra: solo se oculta la foto del álbum. Puedes restaurarla mientras dure el modo edición."),
        acc([
          el("button", { type: "button", clase: "boton", id: "ae-borrar-si", texto: "Sí, eliminar", onclick: confirmarBorrar }),
          el("button", { type: "button", clase: "boton sec", id: "ae-borrar-no", texto: "No, volver",
                         onclick: () => { aeBorrar = false; pintarEditor(); } })
        ])
      ]);
    }
    const v = aeC.presentacion === "vertical";
    return el("div", {}, [
      fila([
        el("span", { texto: "Orientación" }),
        el("button", { type: "button", clase: v ? "boton" : "boton sec", id: "ae-vertical", texto: "Vertical",
                       "aria-pressed": String(v), onclick: () => { aeC.presentacion = "vertical"; pintarEditor(); } }),
        el("button", { type: "button", clase: v ? "boton sec" : "boton", id: "ae-horizontal", texto: "Horizontal",
                       "aria-pressed": String(!v), onclick: () => { aeC.presentacion = "horizontal"; pintarEditor(); } })
      ]),
      acc([
        el("button", { type: "button", clase: "boton sec", id: "ae-restaurar", texto: "Restaurar ajustes",
                       onclick: () => { aeC = { presentacion: "vertical", zoom: 1, x: 0, y: 0, giro: 0 }; pintarEditor(); } }),
        el("button", { type: "button", clase: "boton sec", id: "ae-borrar", texto: "Eliminar foto",
                       onclick: () => { aeBorrar = true; pintarEditor(); } })
      ]),
      pista("«Restaurar ajustes» devuelve la foto a como estaba (orientación, encuadre y giro). «Eliminar» solo la oculta del álbum.")
    ]);
  }

  function pintarEditor() {
    if (!aeEl || !aeFoto || !aeC) return;
    $("#alb-ed-tit").textContent = "Editar: " + (aeTxt.titulo || aeFoto.titulo || "foto");
    $("#alb-ed-aviso").textContent = "";
    pintarAePrev();
    const form = $("#ae-form");
    form.textContent = "";
    form.appendChild(formDe());
    // Entradas con vista previa en vivo (se conectan en cada repintado:
    // así nunca quedan dos oyentes para el mismo nodo)
    const t = form.querySelector("#ae-titulo");
    if (t) t.addEventListener("input", () => { aeTxt.titulo = t.value; pintarAePrev(); });
    const ds = form.querySelector("#ae-desc");
    if (ds) ds.addEventListener("input", () => { aeTxt.desc = ds.value; pintarAePrev(); });
    const z = form.querySelector("#ae-zoom");
    if (z) z.addEventListener("input", () => {
      aeC.zoom = Math.max(1, Math.min(4, Number(z.value) / 100));
      limitar(aeC);
      const lv = form.querySelector("#ae-zoom-val"); if (lv) lv.textContent = Math.round(aeC.zoom * 100) + "%";
      pintarAePrev();
    });
  }

  function guardarEditor() {
    const f = aeFoto; if (!f || !aeC) return;
    const n = CFG.fotos.indexOf(f);
    if (aeAccion === "texto") {
      guardarCampo("fotos." + n + ".titulo", aeTxt.titulo);
      guardarCampo("fotos." + n + ".descripcion", aeTxt.desc);
      f.titulo = aeTxt.titulo; f.descripcion = aeTxt.desc;      // por si este navegador no deja guardar
      visor.forEach((v) => { if (v.ruta === "fotos." + n + ".titulo") { v.titulo = aeTxt.titulo; v.pie = [f.fecha, aeTxt.desc].filter(Boolean).join(" · "); } });
    }
    const e = (PF[f.archivo] && typeof PF[f.archivo] === "object") ? PF[f.archivo] : {};
    if (esDefecto(aeC)) {
      if (e.oculta) { delete e.presentacion; delete e.zoom; delete e.x; delete e.y; delete e.giro; }
      else delete PF[f.archivo];
    } else {
      e.presentacion = aeC.presentacion; e.zoom = +aeC.zoom.toFixed(3);
      e.x = +aeC.x.toFixed(3); e.y = +aeC.y.toFixed(3); e.giro = giroDe(aeC.giro);
      PF[f.archivo] = e;
    }
    const ok = guardarPF();
    const accion = aeAccion;
    cerrarEditor();
    pintarPolaroids();
    enfocarTras(n, accion);
    APP.aviso(ok ? "Foto guardada ✓" : "Guardado solo en esta sesión (sin almacenamiento)");
  }

  function cancelarEditor() {
    if (!aeEl || aeEl.hidden) return;
    const f = aeFoto, accion = aeAccion;
    cerrarEditor();
    if (f) enfocarTras(CFG.fotos.indexOf(f), accion);   // la foto queda tal cual estaba
  }

  function confirmarBorrar() {
    const f = aeFoto; if (!f) return;
    const e = (PF[f.archivo] && typeof PF[f.archivo] === "object") ? PF[f.archivo] : {};
    e.oculta = 1; PF[f.archivo] = e;
    const ok = guardarPF();
    const n = CFG.fotos.indexOf(f);
    cerrarEditor();
    pintarPolaroids(); pintarRompeFotos();
    enfocarTras(n, null);
    APP.aviso(ok ? "Foto eliminada del álbum ✓ (archivo original conservado)" : "No se pudo guardar el cambio");
  }

  function cerrarEditor() {
    if (aeEl) aeEl.hidden = true;
    aeFoto = null; aeAccion = ""; aeC = null; aeTxt = null; aeBorrar = false;
  }

  // ---------- Visor (lightbox) ----------
  let vEl = null, vIdx = 0, vPrevFoco = null;
  function abrirVisor(i) {
    vPrevFoco = document.activeElement;
    if (!vEl) {
      // aria-describedby: al abrir, el lector de pantalla anuncia también el pie
      // (título + mensaje); el figcaption lleva aria-live para que se anuncie
      // cada vez que se cambia de foto.
      vEl = el("div", { clase: "visor", role: "dialog", "aria-modal": "true", "aria-label": "Visor de fotos", "aria-describedby": "v-pie" }, [
        el("button", { type: "button", clase: "boton sec cerrar", id: "v-cerrar", texto: "Cerrar", onclick: cerrarVisor }),
        el("span", { id: "v-ed-prev", clase: "foto-prev", hidden: true, texto: "Vista previa — aún no se ha guardado" }),
        el("figure", {}, [el("img", { id: "v-img", alt: "" }), el("figcaption", { id: "v-pie", "aria-live": "polite" })]),
        el("div", { clase: "controles" }, [
          el("button", { type: "button", clase: "boton", id: "v-ant", "aria-label": "Anterior", texto: "◀", onclick: () => mover(-1) }),
          el("span", { id: "v-cuenta", style: "min-width:70px;text-align:center;font-weight:700" }),
          el("button", { type: "button", clase: "boton", id: "v-sig", "aria-label": "Siguiente", texto: "▶", onclick: () => mover(1) }),
          el("button", { type: "button", clase: "boton sec", id: "v-editar", texto: "✏️ Editar", hidden: true, onclick: abrirEdicion })
        ]),
        construirPanelEd()
      ]);
      // deslizar con el dedo (NO mientras se está editando la foto)
      let x0 = null;
      vEl.addEventListener("pointerdown", (e) => { x0 = edI >= 0 ? null : e.clientX; });
      vEl.addEventListener("pointerup", (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 60) mover(e.clientX < x0 ? 1 : -1); x0 = null; });
      vEl.addEventListener("click", (e) => { if (e.target === vEl) cerrarVisor(); });
      document.body.appendChild(vEl);
      document.addEventListener("keydown", teclasVisor);
      conectarEditor();
    }
    vEl.hidden = false;
    mostrarVisor(i);
    $("#v-cerrar").focus();
  }
  function mostrarVisor(i) {
    vIdx = (i + visor.length) % visor.length;
    const it = visor[vIdx];
    const img = $("#v-img");
    img.src = RUTA + it.archivo + ".jpg";
    img.alt = it.alt || it.titulo;
    // FASE 2.19: sin edición, el visor muestra la FOTO ORIGINAL tal como
    // está en disco (el encuadre vive en la tarjeta del álbum); mientras
    // se edita se queda la vista previa que está en el panel.
    if (edI < 0) { img.style.aspectRatio = ""; img.style.objectFit = ""; img.style.transform = ""; }
    const eb = $("#v-editar");
    if (eb) eb.hidden = edI >= 0 || !editable(vIdx);
    // Pie a dos líneas: título (siempre) + mensaje (la descripcion de config);
    // el aria-live del figcaption lo anuncia al abrir y al cambiar de foto.
    const pieEl = $("#v-pie");
    pieEl.textContent = "";
    pieEl.appendChild(el("span", { clase: "v-titulo", texto: it.titulo, ruta: it.ruta || null }));
    if (it.pie) pieEl.appendChild(el("span", { clase: "v-msg", texto: it.pie }));
    $("#v-cuenta").textContent = (vIdx + 1) + " / " + visor.length;
    APP.marca("foto:" + it.archivo);
    // Precarga la siguiente
    const sig = visor[(vIdx + 1) % visor.length];
    if (sig) { const pre = new Image(); pre.src = RUTA + sig.archivo + ".jpg"; }
  }
  // FASE 2.19.1 (§4): al navegar se SALTAN las fotos eliminadas
  function visibleVisor(i) { const it = visor[i]; return !!it && !esOculta(it.archivo); }
  function saltarVisible(d) {
    let i = vIdx;
    for (let n = 0; n < visor.length; n++) { i = (i + d + visor.length) % visor.length; if (visibleVisor(i)) return i; }
    return vIdx;
  }
  const mover = (d) => { if (edI >= 0) cancelarEdicion(); const j = saltarVisible(d); if (j !== vIdx) mostrarVisor(j); };
  function cerrarVisor() {
    if (edI >= 0) cancelarEdicion();
    if (vEl) vEl.hidden = true;
    if (vPrevFoco && vPrevFoco.focus) vPrevFoco.focus();
  }
  function teclasVisor(e) {
    if (!vEl || vEl.hidden) return;
    if (e.key === "Escape") { if (edI >= 0) cancelarEdicion(); else cerrarVisor(); }
    else if (edI >= 0) return;                    // en edición no navega
    else if (e.key === "ArrowLeft") mover(-1);
    else if (e.key === "ArrowRight") mover(1);
  }

  // ============================================================
  //  FASE 2.19 (§1) — PANEL DE EDICIÓN DE LA FOTO ABIERTA
  // ------------------------------------------------------------
  //  Todo lo que se cambia aquí es una VISTA PREVIA: la tarjeta del
  //  álbum y los datos guardados no se tocan hasta «Guardar».
  // ============================================================
  let edI = -1, edC = null, edArr = null;   // foto en edición, presentación en curso, arrastre

  function editable(i) { const it = visor[i]; return !!(it && it.ruta); }
  function edFoto() {
    const it = visor[edI];
    if (!it || !it.ruta) return null;
    const n = Number(String(it.ruta).split(".")[1]);
    return isFinite(n) ? CFG.fotos[n] : null;
  }

  function construirPanelEd() {
    return el("div", { clase: "foto-ed", id: "v-ed", hidden: true, "aria-label": "Editar foto" }, [
      el("h4", { texto: "✏️ Editar foto" }),
      el("label", {}, [el("span", { texto: "Título de la tarjeta" }),
        el("input", { type: "text", id: "v-ed-titulo", maxlength: "140", autocomplete: "off" })]),
      el("label", {}, [el("span", { texto: "Texto al abrir la foto (vacío = sin texto)" }),
        el("textarea", { id: "v-ed-desc", rows: "2", maxlength: "700" })]),
      el("div", { clase: "foto-ed-fila" }, [
        el("span", { texto: "Presentación" }),
        el("button", { type: "button", clase: "boton", id: "v-ed-vertical", texto: "Vertical", "aria-pressed": "true", onclick: () => ponPresentacion("vertical") }),
        el("button", { type: "button", clase: "boton sec", id: "v-ed-horizontal", texto: "Horizontal", "aria-pressed": "false", onclick: () => ponPresentacion("horizontal") })
      ]),
      el("div", { clase: "foto-ed-fila" }, [
        el("label", { for: "v-ed-zoom", texto: "Zoom" }),
        el("input", { type: "range", id: "v-ed-zoom", min: "100", max: "300", step: "5", value: "100" }),
        el("span", { id: "v-ed-zoom-val", texto: "100%" })
      ]),
      el("p", { clase: "foto-ed-pista", texto: "Arrastra la foto para encuadrarla dentro del marco. Nada se guarda hasta pulsar «Guardar»." }),
      el("div", { clase: "foto-ed-acciones" }, [
        el("button", { type: "button", clase: "boton", id: "v-ed-guardar", texto: "Guardar", onclick: guardarEdicion }),
        el("button", { type: "button", clase: "boton sec", id: "v-ed-cancelar", texto: "Cancelar", onclick: cancelarEdicion })
      ]),
      el("p", { clase: "foto-ed-aviso", id: "v-ed-aviso", role: "status", "aria-live": "polite" })
    ]);
  }

  // Texto: MISMO almacén que el editor de contenidos (?editar=1)
  function guardarCampo(ruta, valor) {
    const EA = window.EDICIONES_APP;
    if (!EA || !EA.leer || !EA.guardar) return false;
    const m = EA.leer();
    m[ruta] = valor;
    if (!EA.guardar(m)) return false;
    if (EA.poner) EA.poner(ruta, valor);
    return true;
  }

  // Vista previa en vivo (foto + pie) SIN tocar el álbum
  function pintarPrev() {
    if (edI < 0 || !edC) return;
    const img = $("#v-img");
    img.style.aspectRatio = arDe(edC);
    img.style.objectFit = "cover";
    img.style.transform = trDe(edC);
    const f = edFoto() || {};
    const pie = $("#v-pie");
    const t = pie.querySelector(".v-titulo");
    if (t) t.textContent = $("#v-ed-titulo").value;
    const msg = [f.fecha, $("#v-ed-desc").value].filter(Boolean).join(" · ");
    let m = pie.querySelector(".v-msg");
    if (msg) {
      if (!m) { m = el("span", { clase: "v-msg" }); pie.appendChild(m); }
      m.textContent = msg;
    } else if (m) { m.remove(); }
    $("#v-ed-zoom-val").textContent = Math.round(edC.zoom * 100) + "%";
  }

  function ponPresentacion(p) {
    if (edI < 0 || !edC) return;
    edC.presentacion = p === "horizontal" ? "horizontal" : "vertical";
    const v = edC.presentacion === "vertical";
    $("#v-ed-vertical").setAttribute("aria-pressed", String(v));
    $("#v-ed-vertical").classList.toggle("sec", !v);
    $("#v-ed-horizontal").setAttribute("aria-pressed", String(!v));
    $("#v-ed-horizontal").classList.toggle("sec", v);
    pintarPrev();
  }

  function abrirEdicion() {
    if (edI >= 0 || !editable(vIdx)) return;
    edI = vIdx;
    edC = confDe(visor[vIdx].archivo);
    const f = edFoto() || {};
    $("#v-ed-titulo").value = f.titulo || "";
    $("#v-ed-desc").value = f.descripcion || "";
    $("#v-ed-zoom").value = String(Math.round(edC.zoom * 100));
    $("#v-ed").hidden = false;
    $("#v-ed-prev").hidden = false;
    $("#v-editar").hidden = true;
    $("#v-ed-aviso").textContent = "";
    $("#v-pie").setAttribute("aria-live", "off");      // no anunciar cada tecla
    vEl.classList.add("editando");
    ponPresentacion(edC.presentacion);
    pintarPrev();
    $("#v-ed-titulo").focus();
  }

  function restaurarVisor() {
    const img = $("#v-img");
    if (img) { img.style.aspectRatio = ""; img.style.objectFit = ""; img.style.transform = ""; }
    if (vEl) vEl.classList.remove("editando");
    $("#v-pie").setAttribute("aria-live", "polite");
  }

  function cerrarPanel() {
    $("#v-ed").hidden = true;
    $("#v-ed-prev").hidden = true;
    $("#v-ed-aviso").textContent = "";
    restaurarVisor();
  }

  function cancelarEdicion() {
    if (edI < 0) return;
    const i = edI;
    edI = -1; edC = null; edArr = null;
    cerrarPanel();
    mostrarVisor(i);                       // la foto original, tal cual estaba
    const ed = $("#v-editar");
    if (ed && !ed.hidden) ed.focus();
  }

  function guardarEdicion() {
    if (edI < 0) return;
    const i = edI, it = visor[i], f = edFoto();
    if (!f) { cancelarEdicion(); return; }
    const titulo = $("#v-ed-titulo").value;
    const desc = $("#v-ed-desc").value;
    const base = "fotos." + CFG.fotos.indexOf(f);
    guardarCampo(base + ".titulo", titulo);
    guardarCampo(base + ".descripcion", desc);
    f.titulo = titulo;                      // por si este navegador no deja guardar
    f.descripcion = desc;
    if (esDefecto(edC)) delete PF[f.archivo];
    else PF[f.archivo] = { presentacion: edC.presentacion, zoom: +edC.zoom.toFixed(3), x: +edC.x.toFixed(3), y: +edC.y.toFixed(3) };
    const ok = guardarPF();
    it.titulo = titulo;
    it.pie = [f.fecha, desc].filter(Boolean).join(" · ");
    edI = -1; edC = null; edArr = null;
    cerrarPanel();
    mostrarVisor(i);
    pintarPolaroids();
    APP.aviso(ok ? "Foto guardada ✓" : "Guardado solo en esta sesión (sin almacenamiento)");
  }

  function conectarEditor() {
    const img = $("#v-img");
    $("#v-ed-titulo").addEventListener("input", pintarPrev);
    $("#v-ed-desc").addEventListener("input", pintarPrev);
    $("#v-ed-zoom").addEventListener("input", (e) => {
      if (edI < 0 || !edC) return;
      edC.zoom = Math.max(1, Math.min(4, Number(e.target.value) / 100));
      limitar(edC);
      pintarPrev();
    });
    // Arrastrar la foto dentro del marco (ratón o dedo)
    img.addEventListener("pointerdown", (e) => {
      if (edI < 0 || !edC) return;
      e.preventDefault();
      edArr = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: edC.x, cy: edC.y };
      try { img.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
      img.classList.add("arrastrando");
    });
    img.addEventListener("pointermove", (e) => {
      if (!edArr || e.pointerId !== edArr.id || edI < 0) return;
      const r = img.getBoundingClientRect();
      if (!r.width || !r.height) return;
      edC.x = edArr.cx + (e.clientX - edArr.x) * 100 / r.width;
      edC.y = edArr.cy + (e.clientY - edArr.y) * 100 / r.height;
      limitar(edC);
      pintarPrev();
    });
    const fin = (e) => {
      if (!edArr || e.pointerId !== edArr.id) return;
      edArr = null; img.classList.remove("arrastrando");
    };
    img.addEventListener("pointerup", fin);
    img.addEventListener("pointercancel", fin);
  }

  // ---------- Rompecabezas ----------
  const TODAS = [];
  if (P) TODAS.push({ archivo: P.composicion, w: 1600, h: 1000, nombre: P.titulo || "De pequeños" });
  fotos.forEach((f, i) => TODAS.push({ archivo: f.archivo, w: f.w, h: f.h, nombre: f.titulo || "Recuerdo " + (i + 1) }));
  if (P && P.nino) TODAS.push({ archivo: P.nino.archivo, w: P.nino.w, h: P.nino.h, nombre: P.nino.pie });
  if (P && P.nina) TODAS.push({ archivo: P.nina.archivo, w: P.nina.w, h: P.nina.h, nombre: P.nina.pie });

  const R = { foto: TODAS[0], n: 3, orden: [], sel: -1, movs: 0, seg: 0, iniciado: false, listo: false, timer: null, celdas: [] };

  function formato(s) { return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + s % 60; }
  function pintarTiempo() { $("#rompe-tiempo").textContent = formato(R.seg); }
  function pararTiempo() { if (R.timer) { clearInterval(R.timer); R.timer = null; } }
  function seguirTiempo() {
    pararTiempo();
    if (R.iniciado && !R.listo && APP.actual() === "recuerdos" && !document.hidden) {
      R.timer = setInterval(() => { R.seg++; pintarTiempo(); }, 1000);
    }
  }

  function estiloPieza(div, id) {
    const n = R.n, c = id % n, f = Math.floor(id / n);
    div.style.backgroundImage = "url(" + RUTA + R.foto.archivo + ".jpg)";
    div.style.backgroundSize = (n * 100) + "% " + (n * 100) + "%";
    div.style.backgroundPosition = (n > 1 ? c * 100 / (n - 1) : 0) + "% " + (n > 1 ? f * 100 / (n - 1) : 0) + "%";
  }

  function mezclar() {
    const t = R.n * R.n;
    const o = Array.from({ length: t }, (_, i) => i);
    // Mezcla aleatoria; se repite hasta que ninguna pieza quede en su sitio (cualquier orden se resuelve intercambiando)
    let aciertos = t;
    for (let intento = 0; intento < 200 && aciertos > 0; intento++) {
      for (let i = t - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = o[i]; o[i] = o[j]; o[j] = x; }
      aciertos = o.filter((v, i) => v === i).length;
    }
    return o;
  }

  function ajustarTablero() {
    const tab = $("#tablero");
    const wrap = tab.parentNode;
    const ratio = R.foto.w / R.foto.h;
    const maxAlto = Math.max(260, window.innerHeight * 0.72);
    const ancho = Math.min(wrap.clientWidth || 600, maxAlto * ratio, 760);
    tab.style.width = Math.floor(ancho) + "px";
    tab.style.aspectRatio = R.foto.w + " / " + R.foto.h;
  }

  function nuevoJuego() {
    pararTiempo();
    R.orden = mezclar(); R.sel = -1; R.movs = 0; R.seg = 0; R.iniciado = false; R.listo = false;
    $("#rompe-ok").hidden = true;
    $("#rompe-mov").textContent = "0 movimientos";
    pintarTiempo();
    $("#rompe-referencia").src = RUTA + R.foto.archivo + ".jpg";
    $("#rompe-referencia").alt = "Foto de referencia: " + R.foto.nombre;
    const tab = $("#tablero");
    tab.textContent = "";
    tab.style.gridTemplateColumns = "repeat(" + R.n + ", 1fr)";
    tab.style.gridTemplateRows = "repeat(" + R.n + ", 1fr)";
    ajustarTablero();
    R.celdas = [];
    R.orden.forEach((id, pos) => {
      const d = el("div", { clase: "pieza", "data-pos": pos, role: "button", tabindex: "0", "aria-label": "Pieza " + (pos + 1) });
      estiloPieza(d, id);
      R.celdas.push(d); tab.appendChild(d);
    });
    marcarCorrectas();
  }

  function marcarCorrectas() {
    R.celdas.forEach((d, pos) => d.classList.toggle("correcta", R.orden[pos] === pos));
  }

  function intercambiar(a, b) {
    if (a === b || R.listo) return;
    const x = R.orden[a]; R.orden[a] = R.orden[b]; R.orden[b] = x;
    estiloPieza(R.celdas[a], R.orden[a]);
    estiloPieza(R.celdas[b], R.orden[b]);
    R.movs++;
    $("#rompe-mov").textContent = R.movs + (R.movs === 1 ? " movimiento" : " movimientos");
    if (!R.iniciado) { R.iniciado = true; seguirTiempo(); }
    marcarCorrectas();
    if (R.orden.every((v, i) => v === i)) terminar();
  }

  function terminar() {
    R.listo = true; pararTiempo();
    const ok = $("#rompe-ok"); ok.hidden = false; ok.textContent = "";
    // FASE 2.11.2: el mensaje lleva su propio formato enriquecido
    const msgRom = document.createElement("span");
    ok.appendChild(msgRom);
    ok.appendChild(document.createTextNode(" "));
    msgRom.textContent = CFG.mensajeRompecabezas || "";
    if (window.EDICIONES_APP && window.EDICIONES_APP.pintar) window.EDICIONES_APP.pintar(msgRom, "mensajeRompecabezas");
    if (CFG.mostrarPendientes) ok.appendChild(APP.pend());
    ok.appendChild(el("br"));
    ok.appendChild(document.createTextNode("Tiempo " + formato(R.seg) + " · " + R.movs + " movimientos"));
    APP.marca("puzzle:" + R.n); APP.marca("puzzle:foto:" + R.foto.archivo); APP.marca("puzzle:any");
  }

  // Tocar dos piezas o arrastrar una sobre otra
  function conectarTablero() {
    const tab = $("#tablero");
    let arr = null;   // {pos, x0, y0, arrastra, fantasma}
    const posDe = (x, y) => { const e = document.elementFromPoint(x, y); const p = e && e.closest ? e.closest(".pieza") : null; return p ? +p.dataset.pos : -1; };
    function limpiarMarcas() { R.celdas.forEach((d) => d.classList.remove("destino", "arrastrando")); }

    tab.addEventListener("pointerdown", (e) => {
      if (R.listo) return;
      const pos = posDe(e.clientX, e.clientY);
      if (pos < 0) return;
      arr = { pos, x0: e.clientX, y0: e.clientY, arrastra: false, fantasma: null, id: e.pointerId };
      try { tab.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
    });
    tab.addEventListener("pointermove", (e) => {
      if (!arr || e.pointerId !== arr.id) return;
      if (!arr.arrastra && Math.hypot(e.clientX - arr.x0, e.clientY - arr.y0) > 9) {
        arr.arrastra = true;
        const orig = R.celdas[arr.pos], r = orig.getBoundingClientRect();
        const f = el("div", { clase: "fantasma" });
        f.style.width = r.width + "px"; f.style.height = r.height + "px";
        f.style.backgroundImage = orig.style.backgroundImage; f.style.backgroundSize = orig.style.backgroundSize; f.style.backgroundPosition = orig.style.backgroundPosition;
        document.body.appendChild(f); arr.fantasma = f; arr.ancho = r.width; arr.alto = r.height;
        orig.classList.add("arrastrando");
        if (R.sel >= 0) { R.celdas[R.sel].classList.remove("elegida"); R.sel = -1; }
      }
      if (arr.arrastra) {
        arr.fantasma.style.left = (e.clientX - arr.ancho / 2) + "px";
        arr.fantasma.style.top = (e.clientY - arr.alto / 2) + "px";
        R.celdas.forEach((d) => d.classList.remove("destino"));
        const t = posDe(e.clientX, e.clientY);
        if (t >= 0 && t !== arr.pos) R.celdas[t].classList.add("destino");
      }
    });
    function soltar(e) {
      if (!arr || e.pointerId !== arr.id) return;
      const a = arr; arr = null;
      if (a.fantasma) a.fantasma.remove();
      limpiarMarcas();
      if (a.arrastra) { const t = posDe(e.clientX, e.clientY); if (t >= 0) intercambiar(a.pos, t); return; }
      const pos = posDe(e.clientX, e.clientY);
      if (pos < 0) return;
      if (R.sel < 0) { R.sel = pos; R.celdas[pos].classList.add("elegida"); }
      else if (R.sel === pos) { R.celdas[pos].classList.remove("elegida"); R.sel = -1; }
      else { const s = R.sel; R.celdas[s].classList.remove("elegida"); R.sel = -1; intercambiar(s, pos); }
    }
    tab.addEventListener("pointerup", soltar);
    tab.addEventListener("pointercancel", (e) => { if (arr && arr.fantasma) arr.fantasma.remove(); arr = null; limpiarMarcas(); });
    // Con teclado: Enter/Espacio elige y cambia
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const p = e.target.closest ? e.target.closest(".pieza") : null; if (!p) return;
      e.preventDefault();
      const pos = +p.dataset.pos;
      if (R.sel < 0) { R.sel = pos; p.classList.add("elegida"); }
      else if (R.sel === pos) { p.classList.remove("elegida"); R.sel = -1; }
      else { const s = R.sel; R.celdas[s].classList.remove("elegida"); R.sel = -1; intercambiar(s, pos); }
    });
  }

  // FASE 2.19.1 (§4): la lista del rompecabezas se repinta para que una
  // foto eliminada deje de ofrecerse (el fichero sigue en disco).
  function pintarRompeFotos() {
    const fs = $("#rompe-fotos"); if (!fs) return;
    const lista = TODAS.filter((f) => !esOculta(f.archivo));
    fs.textContent = "";
    if (!lista.length) return;
    if (!R.foto || esOculta(R.foto.archivo)) { R.foto = lista[0]; if (R.celdas.length) nuevoJuego(); }
    lista.forEach((f) => {
      const b = el("button", { type: "button", "aria-label": "Foto: " + f.nombre, "aria-pressed": f === R.foto ? "true" : "false", onclick: () => {
        R.foto = f; APP.$$("#rompe-fotos button").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); nuevoJuego();
      } }, [el("img", { src: RUTA + "mini/" + f.archivo + ".jpg", alt: "", loading: "lazy", width: 58, height: 58 })]);
      fs.appendChild(b);
    });
  }

  function construirRompe() {
    pintarRompeFotos();
    const tam = $("#rompe-tamanos");
    [3, 4, 5].forEach((n) => {
      const b = el("button", { type: "button", clase: "boton sec", "aria-pressed": n === R.n ? "true" : "false", texto: n + "×" + n, onclick: () => {
        R.n = n; APP.$$("#rompe-tamanos button").forEach((x) => { const on = x === b; x.setAttribute("aria-pressed", on ? "true" : "false"); x.classList.toggle("sec", !on); }); nuevoJuego();
      } });
      if (n === R.n) b.classList.remove("sec");
      tam.appendChild(b);
    });
    $("#rompe-reiniciar").addEventListener("click", nuevoJuego);
    $("#rompe-ref").addEventListener("click", (e) => {
      const r = $("#rompe-referencia"); r.hidden = !r.hidden;
      e.currentTarget.setAttribute("aria-pressed", String(!r.hidden));
      e.currentTarget.textContent = r.hidden ? "Ver foto de referencia" : "Ocultar referencia";
    });
    conectarTablero();
    let rz = null;
    window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (R.celdas.length) ajustarTablero(); }, 150); });
  }

  // ---------- Pestañas Álbum / Rompecabezas ----------
  function pestana(cual) {
    const a = cual === "album";
    $("#tab-album").setAttribute("aria-selected", String(a)); $("#tab-rompe").setAttribute("aria-selected", String(!a));
    $("#panel-album").hidden = !a; $("#panel-rompe").hidden = a;
    if (!a) { if (!R.celdas.length) nuevoJuego(); else ajustarTablero(); seguirTiempo(); } else pararTiempo();
  }

  APP.registrar("recuerdos", {
    iniciar() {
      construirAlbum(); construirRompe();
      $("#tab-album").addEventListener("click", () => pestana("album"));
      $("#tab-rompe").addEventListener("click", () => pestana("rompe"));
      // FASE 2.19.1 (§4): el ÚNICO botón de la cabecera del álbum abre y
      // cierra el modo edición general (la galería no lleva botones por foto).
      const albEd = $("#alb-editar");
      if (albEd) albEd.addEventListener("click", alternarEdicion);
      if (CFG.mostrarPendientes) {
        const h = $("#recuerdos h2"); h.appendChild(APP.pend("títulos y fechas pendientes"));
      }
    },
    mostrar() { if (!$("#panel-rompe").hidden) { if (!R.celdas.length) nuevoJuego(); ajustarTablero(); seguirTiempo(); } },
    ocultar(razon) { pararTiempo(); if (razon === "cambio" && vEl && !vEl.hidden) cerrarVisor(); }
  });
  // FASE 2.19 (§1): además de lo de siempre, la API expone el editor
  // de fotos para que las pruebas puedan leer la presentación guardada.
  // FASE 2.19.1 (§4): también el modo edición general del álbum.
  window.RECUERDOS = { visor, TODAS, abrirVisor, estado: R, intercambiar,
                       conf: confDe, claveFotos: CLAVE_PF,
                       edicion: () => edI, pintarAlbum: pintarPolaroids,
                       modoEdicion: () => edModo, esOculta: esOculta };
})();
