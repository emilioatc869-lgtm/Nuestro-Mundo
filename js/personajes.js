/* ============================================================
   PERSONAJES — carga y dibujo de las skins (MÓDULO COMPARTIDO)

   Antes este código vivía dentro de juego.js ("Nuestro mundo")
   y corazónes.js tenía otra copia. Ahora está aquí para que
   "Nuestro mundo" y "Nuestro Bosque" usen EXACTAMENTE lo mismo:

   - Carga las skins de Él y de Ella desde CFG.skinsJugador /
     CFG.skinsPrincesa. Una skin puede ser:
       · set completo  -> imagenes/personajes/<prefijo>_<pose>.png
       · una sola imagen -> imagenes/personajes/<ruta>.png
   - Recuerda la elección del jugador en localStorage con las
     mismas claves de siempre (skinJ / skinP), así quien eligió
     una skin en "Nuestro mundo" la lleva al Bosque.
   - Dibuja a un personaje con pose, volteo y animación.

   No toca el DOM salvo para crear las imágenes.
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG;
  if (!APP || !CFG) return;

  const RUTA_P = "imagenes/personajes/";
  const POSES = ["idle", "caminar", "saltar", "agachar", "correr", "disparar"];

  // alto en pantalla del sprite en reposo y altura de referencia del archivo
  const ALTO = { hombre: 60, princesa: 62 };
  const BASE = { hombre: 121, princesa: 134 };
  const CLAVE = { hombre: "skinJ", princesa: "skinP" };

  function img(src) {
    const o = { img: new Image(), ok: false };
    o.img.onload = () => { o.ok = true; };
    o.img.src = src;
    return o;
  }

  function crearSkin(def, prefijoBase, altoSimple) {
    const a = def.archivo || "";
    const nombre = def.nombre;
    if (a === "" || a.indexOf(".png") < 0) {          // set completo (todas las poses)
      const pre = a === "" ? prefijoBase : a;
      const set = { simple: false };
      POSES.forEach((p) => { set[p] = img(RUTA_P + pre + "_" + p + ".png"); });
      return { nombre, set, retrato: RUTA_P + pre + "_retrato.png", mini: RUTA_P + pre + "_idle.png" };
    }
    const o = img(RUTA_P + a);                        // skin de una sola imagen
    const set = { simple: true, alto: altoSimple };
    POSES.forEach((p) => { set[p] = o; });
    return { nombre, set, retrato: RUTA_P + a, mini: RUTA_P + a };
  }

  const LISTAS = {
    hombre: (CFG.skinsJugador || [{ nombre: "Clásico", archivo: "" }]).map((d) => crearSkin(d, CFG.jugador || "el", ALTO.hombre)),
    princesa: (CFG.skinsPrincesa || [{ nombre: "Lila", archivo: "" }]).map((d) => crearSkin(d, CFG.princesa || "ella", ALTO.princesa))
  };

  // ---------- selección ----------
  function lista(tipo) { return LISTAS[tipo] || LISTAS.hombre; }
  // FASE 2.19 (§3): por defecto la PRIMERA variante femenina («Lila», el set
  // completo de 7 poses con tono de piel uniforme en todas). La 2.ª («Verde»)
  // se retiró de CFG.skinsPrincesa: quien la tenía guardada (skinP = 1)
  // vuelve a la primera, y quien tenía la «Azul» (antes índice 2) pasa a la 1.
  // `skinPv` deja constancia de que la migración ya se hizo, para no volver a
  // tocar un valor ya corregido. Los efectos de magia (chispas, orbe y estela)
  // NO dependen de la skin: siguen saliendo en bosque-juego igual que antes.
  function migrarSkinP() {
    if (APP.dato("skinPv", false)) return;
    const v = APP.dato("skinP", 0);
    if (v === 1) APP.ponerDato("skinP", 0);          // «Verde» retirada → 1.ª
    else if (v > 1) APP.ponerDato("skinP", v - 1);   // «Azul» (2) → 1
    APP.ponerDato("skinPv", true);
  }
  function indice(tipo) {
    const l = lista(tipo);
    const def = 0;
    if (tipo === "princesa") migrarSkinP();
    return Math.min(APP.dato(CLAVE[tipo] || "skinJ", def), l.length - 1);
  }
  function elegir(tipo, i) { APP.ponerDato(CLAVE[tipo] || "skinJ", i); }
  function actual(tipo) { const l = lista(tipo), i = indice(tipo); return { i, sk: l[i] }; }

  // Escala de los sets completos: se calcula con la altura real del PNG cargado,
  // así el juego se ve igual aunque se reescale el sprite (p. ej. mejorado con IA).
  function escalaSet(set, alto, base) {
    const h = set.idle && set.idle.img && set.idle.img.height ? set.idle.img.height : base;
    return alto / h;
  }

  // ---------- dibujo ----------
  // g: contexto 2d | set: la skin | pose: POSES | x,y,w,h: caja de colisión
  // escala, voltear, extra: empuje extra de salto | tiempo: anima skins simples
  function dibujar(g, set, pose, x, y, w, h, escala, voltear, extra, tiempo) {
    const sp = set[pose];
    if (!sp || !sp.ok) {                             // mientras carga: recadro de relleno
      g.fillStyle = "#C8A2E8";
      g.fillRect(Math.round(x), Math.round(y), w, h);
      return;
    }
    const t = tiempo || 0;
    const esc = set.simple ? set.alto / sp.img.height : escala;
    let dw = sp.img.width * esc, dh = sp.img.height * esc, giro = 0, salto = extra || 0;

    if (!set.simple && pose === "correr") salto -= Math.abs(Math.sin(t / 6)) * 2;
    // Las skins completas antes se quedaban quietas al andar: ahora cabecean
    // (rebote) y balancean un poco el cuerpo, como las de una sola imagen.
    if (!set.simple && pose === "caminar") {
      salto -= Math.abs(Math.sin(t / 5)) * 3;
      giro = Math.sin(t / 5) * 0.035;
    }
    if (set.simple) {                                // las skins de una sola imagen se animan estirando y rebotando
      if (pose === "caminar" || pose === "correr") {
        salto -= Math.abs(Math.sin(t / (pose === "correr" ? 3 : 5))) * 3;
        giro = pose === "correr" ? 0.1 : 0.04;
      } else if (pose === "saltar") { dh *= 1.06; dw *= 0.95; }
      else if (pose === "agachar") { dh *= 0.72; dw *= 1.08; }
      else if (pose === "disparar") giro = 0.06;
    }

    g.save();
    g.imageSmoothingEnabled = true;
    g.translate(Math.round(x + w / 2), Math.round(y + h + salto));
    g.scale(voltear ? -1 : 1, 1);
    g.rotate(giro);
    g.drawImage(sp.img, -dw / 2, -dh, dw, dh);
    g.restore();
    g.imageSmoothingEnabled = false;
  }

  // Pose por defecto según lo que hace el personaje ahora mismo.
  function poseDe(p) {
    if (!p) return "idle";
    if (!p.suelo) return "saltar";
    if (Math.abs(p.vx) > 0.3) return "caminar";
    return "idle";
  }

  window.PERSONAJES = {
    RUTA: RUTA_P, POSES, ALTO, BASE,
    lista, indice, elegir, actual, escalaSet, dibujar, poseDe
  };
})();
