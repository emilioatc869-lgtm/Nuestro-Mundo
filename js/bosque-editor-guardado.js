/* ============================================================
   EDITOR 2.0 — GUARDADO Y RECUPERACIÓN
   ------------------------------------------------------------
   · Borradores automáticos por nivel en localStorage: si cierras
     la pestaña sin exportar, al volver está todo (aviso con
     «Recuperar» / «Descartar», nunca un diálogo que bloquee).
   · Proyectos con nombre: se guardan, se listan, se borran y se
     exportan/importan como JSON (fuera del portapapeles).
   · Aviso de cambios sin exportar en la barra de estado.

   Claves nuevas (no pisan ninguna de las demás secciones):
     bosque-borrador-v2          → { "1": {fecha, mapa, objetos, …}, … }
     bosque-proyectos-v2         → { "Mi nivel": {fecha, mapa, …}, … }
     bosque-niveles-usuario-v2   → [ {n, nombre, mapa, …}, … ]   (FASE 2.11.1)

   Se retira sin ?editor=1 (igual que bosque-editor.js), SALVO la
   carga de niveles propios en CONFIG: esa sí corre siempre (§1 de
   la FASE 2.14) para poder jugarlos desde la selección.
   ============================================================ */
(function (root) {
  "use strict";

  // En Node (sin window) no se retira: el módulo es de utilidad pura.
  // FASE 2.14 (§1): la detección del editor se guarda y se aplica AL
  // FINAL (después de leer localStorage): así, en la página normal,
  // los niveles creados por el usuario SÍ se cargan en CONFIG (para
  // verlos en la selección y jugarlos) sin exponer ED_GUARDADO.
  const hayEditor = typeof location !== "undefined" &&
    /(?:\?|&|#)editor=1(?:&|#|$)/.test(location.search + "&" + location.hash);
  const enNavegador = typeof window !== "undefined";

  const CLAVE_BORRADOR = "bosque-borrador-v2";
  const CLAVE_PROYECTOS = "bosque-proyectos-v2";
  const CLAVE_NIVELES = "bosque-niveles-usuario-v2";   // FASE 2.11.1

  function leer(clave, porDefecto) {
    try {
      const t = window.localStorage.getItem(clave);
      return t ? JSON.parse(t) : porDefecto;
    } catch (e) { return porDefecto; }
  }
  function escribir(clave, valor) {
    try { window.localStorage.setItem(clave, JSON.stringify(valor)); return true; }
    catch (e) { return false; }                       // cuota llena: se sigue en memoria
  }

  /* ---------------- borradores ---------------- */
  function guardarBorrador(niv, datos) {
    const todos = leer(CLAVE_BORRADOR, {});
    todos[String(niv)] = Object.assign({ fecha: Date.now() }, datos);
    return escribir(CLAVE_BORRADOR, todos);
  }
  function leerBorrador(niv) {
    const todos = leer(CLAVE_BORRADOR, {});
    return todos[String(niv)] || null;
  }
  function borrarBorrador(niv) {
    const todos = leer(CLAVE_BORRADOR, {});
    delete todos[String(niv)];
    escribir(CLAVE_BORRADOR, todos);
  }
  function listarBorradores() {
    const todos = leer(CLAVE_BORRADOR, {});
    return Object.keys(todos).map((k) => ({
      n: Number(k), fecha: todos[k].fecha || 0,
      filas: Array.isArray(todos[k].mapa) ? todos[k].mapa.length : 0
    })).sort((a, b) => a.n - b.n);
  }
  function borrarTodosBorradores() {
    try { window.localStorage.removeItem(CLAVE_BORRADOR); } catch (e) { /* nada */ }
  }

  /* ---------------- proyectos con nombre ---------------- */
  function guardarProyecto(nombre, datos) {
    nombre = String(nombre || "").trim();
    if (!nombre) return false;
    const todos = leer(CLAVE_PROYECTOS, {});
    todos[nombre] = Object.assign({ fecha: Date.now() }, datos);
    return escribir(CLAVE_PROYECTOS, todos);
  }
  function leerProyecto(nombre) {
    const todos = leer(CLAVE_PROYECTOS, {});
    return todos[nombre] || null;
  }
  function nombresProyectos() {
    const todos = leer(CLAVE_PROYECTOS, {});
    return Object.keys(todos).sort((a, b) =>
      (todos[b].fecha || 0) - (todos[a].fecha || 0));
  }
  function borrarProyecto(nombre) {
    const todos = leer(CLAVE_PROYECTOS, {});
    delete todos[nombre];
    escribir(CLAVE_PROYECTOS, todos);
  }

  /* ---------------- niveles creados por el usuario (FASE 2.11.1) ----------------
     Lista COMPLETA de niveles propios del proyecto (n ≥ 7): cada nivel
     guarda por sí solo su mapa, objetos, capas, tema y capa de
     oscuridad. Los 6 niveles originales NO viven aquí: nunca se
     crean, duplican, renombran ni borran en su lugar. */
  function guardarNivelesUsuario(lista) {
    return escribir(CLAVE_NIVELES, Array.isArray(lista) ? lista : []);
  }
  function leerNivelesUsuario() {
    const v = leer(CLAVE_NIVELES, []);
    return Array.isArray(v) ? v : [];
  }
  function borrarNivelesUsuario() {
    try { window.localStorage.removeItem(CLAVE_NIVELES); } catch (e) { /* nada */ }
  }

  /* ---------------- exportar / importar JSON ---------------- */
  function exportarTexto(datos) {
    try { return JSON.stringify(datos, null, 2); } catch (e) { return null; }
  }
  function importarTexto(txt) {
    txt = (txt || "").trim();
    if (!txt) return null;
    try {
      const j = JSON.parse(txt);
      if (j && Array.isArray(j.mapa)) return j;
    } catch (e) { /* no era un proyecto */ }
    return null;
  }

  /* ---------------- FASE 2.14 (§1): niveles propios en la página normal ----------------
     Sin ?editor=1 NO se expone ED_GUARDADO (eso sigue siendo solo del
     editor), pero la lista de niveles creados SÍ se carga en CONFIG:
     así aparecen en la selección de niveles y se pueden jugar. */
  function cargarNivelesEnConfig() {
    if (!enNavegador) return;                        // Node: sin CONFIG
    try {
      const cfg = window.CONFIG;
      if (!cfg || !cfg.bosque) return;
      const actuales = cfg.bosque.nivelesUsuario;
      if (Array.isArray(actuales) && actuales.length) return;   // ya cargados
      const guardados = leer(CLAVE_NIVELES, []);
      if (Array.isArray(guardados) && guardados.length) {
        cfg.bosque.nivelesUsuario = guardados;
      }
    } catch (e) { /* sin almacenamiento: solo los oficiales */ }
  }
  cargarNivelesEnConfig();

  // Sin ?editor=1 el editor sigue retirado (contrato E1): aquí acaba.
  if (enNavegador && !hayEditor) return;

  root.ED_GUARDADO = {
    guardarBorrador, leerBorrador, borrarBorrador, listarBorradores, borrarTodosBorradores,
    guardarProyecto, leerProyecto, nombresProyectos, borrarProyecto,
    guardarNivelesUsuario, leerNivelesUsuario, borrarNivelesUsuario,   // FASE 2.11.1
    exportarTexto, importarTexto,
    CLAVE_BORRADOR, CLAVE_PROYECTOS, CLAVE_NIVELES
  };
})(typeof window !== "undefined" ? window : globalThis);
