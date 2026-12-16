/* ============================================================
   NUESTRO TIEMPO: contador (años, meses, días, horas, minutos, segundos),
   mesversarios (mismo día de cada mes), aniversarios (mismo día de agosto) y cuenta atrás a la próxima fecha.
   Todo se calcula con "hora de Colombia" (UTC-5) usando los métodos UTC de Date,
   así da lo mismo en el PC o el celular de cualquier zona horaria.
   ============================================================ */
(function () {
  "use strict";
  const APP = window.APP, CFG = window.CONFIG, $ = APP.$;
  const I = CFG.inicio, ZONA = (CFG.zonaHoraria === undefined ? -5 : CFG.zonaHoraria) * 3600000;
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  // Reloj "de Colombia": un Date cuyos getters UTC dan la hora de pared allá
  const ahoraCol = () => new Date(Date.now() + ZONA);
  const inicioCol = new Date(Date.UTC(I.anio, I.mes - 1, I.dia, I.hora, I.minuto, 0));
  const diasMes = (anio, mes0) => new Date(Date.UTC(anio, mes0 + 1, 0)).getUTCDate();

  // Diferencia de calendario a → b (a <= b)
  function diferencia(a, b) {
    let anios = b.getUTCFullYear() - a.getUTCFullYear();
    let meses = b.getUTCMonth() - a.getUTCMonth();
    let dias = b.getUTCDate() - a.getUTCDate();
    let horas = b.getUTCHours() - a.getUTCHours();
    let min = b.getUTCMinutes() - a.getUTCMinutes();
    let seg = b.getUTCSeconds() - a.getUTCSeconds();
    if (seg < 0) { seg += 60; min--; }
    if (min < 0) { min += 60; horas--; }
    if (horas < 0) { horas += 24; dias--; }
    if (dias < 0) {
      const m = b.getUTCMonth() - 1;
      dias += diasMes(m < 0 ? b.getUTCFullYear() - 1 : b.getUTCFullYear(), (m + 12) % 12);
      meses--;
    }
    if (meses < 0) { meses += 12; anios--; }
    return { anios, meses, dias, horas, min, seg };
  }

  const fechaTxt = (d) => d.getUTCDate() + " de " + MESES[d.getUTCMonth()] + " de " + d.getUTCFullYear();
  const horaTxt = (d) => { let h = d.getUTCHours(); const m = d.getUTCMinutes(); const ap = h >= 12 ? "pm" : "am"; h = h % 12 || 12; return h + ":" + (m < 10 ? "0" : "") + m + " " + ap; };
  const plural = (n, s, p) => n + " " + (n === 1 ? s : p);

  // Cantidad de meses completos entre el inicio y un momento
  function mesesEntre(d) { return (d.getUTCFullYear() - inicioCol.getUTCFullYear()) * 12 + d.getUTCMonth() - inicioCol.getUTCMonth(); }

  // Días especiales por cantidad de días
  const HITOS_DIAS = [100, 200, 300, 500, 750, 1000, 1500, 2000, 3000];
  const momentoDia = (n) => new Date(inicioCol.getTime() + n * 86400000);

  // Todas las fechas especiales futuras (mesversarios y días redondos), la más cercana primero
  function proximas(ahora, cuantas) {
    const lista = [];
    let y = ahora.getUTCFullYear(), m = ahora.getUTCMonth();
    for (let i = 0; i < 26; i++) {
      const t = new Date(Date.UTC(y, m, I.dia, I.hora, I.minuto, 0));
      if (t > ahora) {
        const n = mesesEntre(t);
        const anual = n % 12 === 0;
        lista.push({
          cuando: t,
          titulo: anual ? "Aniversario número " + (n / 12) : "Mesversario " + n,
          detalle: anual ? plural(n / 12, "año", "años") + " juntos" : plural(n, "mes", "meses") + " juntos",
          anual
        });
      }
      m++; if (m > 11) { m = 0; y++; }
    }
    HITOS_DIAS.forEach((n) => { const t = momentoDia(n); if (t > ahora) lista.push({ cuando: t, titulo: "Nuestro día " + n, detalle: n + " días juntos", anual: false }); });
  proximosCumpleanos(ahora).forEach((c) => lista.push(c));
    lista.sort((a, b) => a.cuando - b.cuando);
    return lista.slice(0, cuantas || 1);
  }

  // ---------- Cumpleaños (config.cumpleanos: [{ quien: "ella"|"el", nombre, mes, dia }]) ----------
  const textoCumple = (c) => c.nombre ? "Cumpleaños de " + c.nombre : (c.quien === "el" ? "Mi cumpleaños" : "Tu cumpleaños");
  function proximosCumpleanos(ahora) {
    return (CFG.cumpleanos || [])
      .filter((c) => c && c.mes >= 1 && c.mes <= 12 && c.dia >= 1 && c.dia <= 31)
      .map((c) => {
        const y = ahora.getUTCFullYear();
        let t = new Date(Date.UTC(y, c.mes - 1, c.dia, I.hora, I.minuto, 0));
        if (t <= ahora) t = new Date(Date.UTC(y + 1, c.mes - 1, c.dia, I.hora, I.minuto, 0));
        return { cuando: t, titulo: textoCumple(c), detalle: "¡Que los cumplas!", cumple: true };
      });
  }
  function avisoCumple(c) {
    if (c.nombre) return "¡Hoy es el cumpleaños de " + c.nombre + "! ¡Que lo cumplas feliz!";
    return c.quien === "el" ? "¡Hoy es mi cumpleaños! ¡Que lo cumpla feliz!" : "¡Hoy es tu cumpleaños! ¡Que la cumplas feliz!";
  }

  let timer = null;
  let ultimo = {};
  function poner(id, valor) {
    if (ultimo[id] === valor) return;           // solo toca el HTML si cambió el número
    ultimo[id] = valor;
    const el = document.getElementById(id);
    if (el) el.textContent = valor;
  }

  function pintar() {
    const ahora = ahoraCol();
    if (ahora < inicioCol) { poner("t-segundos", "0"); return; }
    const d = diferencia(inicioCol, ahora);
    poner("t-anios", d.anios); poner("t-meses", d.meses); poner("t-dias", d.dias);
    poner("t-horas", d.horas); poner("t-minutos", d.min); poner("t-segundos", d.seg);

    // Cuenta atrás
    const p = proximas(ahora, 1)[0];
    const falta = p.cuando - ahora;
    const dd = Math.floor(falta / 86400000), hh = Math.floor(falta / 3600000) % 24, mm = Math.floor(falta / 60000) % 60, ss = Math.floor(falta / 1000) % 60;
    if (ultimo.prox !== p.titulo) {
      ultimo.prox = p.titulo;
      $("#prox-titulo").textContent = p.titulo + " · " + p.detalle;
      $("#prox-fecha").textContent = fechaTxt(p.cuando) + ", " + horaTxt(p.cuando);
      const cont = $("#prox-cuenta"); cont.textContent = "";
      [["d", "días"], ["h", "horas"], ["m", "min"], ["s", "seg"]].forEach((x) => {
        const b = document.createElement("b"); b.id = "c-" + x[0]; b.textContent = "0";
        const s = document.createElement("span"); s.textContent = x[1];
        const caja = document.createElement("div"); caja.appendChild(b); caja.appendChild(s); cont.appendChild(caja);
      });
    }
    poner("c-d", dd); poner("c-h", hh); poner("c-m", mm); poner("c-s", ss);
  }

  function pintarFijo() {
    const ahora = ahoraCol();
    $("#desde").textContent = "Desde el " + fechaTxt(inicioCol) + ", " + horaTxt(inicioCol) + " (hora de Colombia)";
    const frase = $("#frase");
    frase.textContent = CFG.frase || "";
    // FASE 2.11.2: formato enriquecido de la frase (si lo tiene)
    if (window.EDICIONES_APP && window.EDICIONES_APP.pintar) window.EDICIONES_APP.pintar(frase, "frase");
    if (CFG.fraseEsProvisional && CFG.mostrarPendientes) frase.appendChild(APP.pend());

    // Hoy es el día del mesversario (o de un cumpleaños: eso tiene prioridad)
    const hoy = $("#hoy-especial");
    const cumpleHoy = (CFG.cumpleanos || []).find((c) => c && ahora.getUTCDate() === c.dia && ahora.getUTCMonth() === c.mes - 1);
    if (cumpleHoy) {
      hoy.hidden = false;
      hoy.textContent = avisoCumple(cumpleHoy);
      APP.marca("cumpleanos");
    } else if (ahora >= inicioCol && ahora.getUTCDate() === I.dia && !(ahora.getUTCFullYear() === I.anio && ahora.getUTCMonth() === I.mes - 1)) {
      const n = mesesEntre(ahora);
      hoy.hidden = false;
      hoy.textContent = n % 12 === 0 ? "Hoy cumplimos " + plural(n / 12, "año", "años") + " juntos. ¡Feliz aniversario!" : "Hoy cumplimos " + plural(n, "mes", "meses") + " juntos. ¡Feliz mesversario!";
      APP.marca("mesversario");
    } else hoy.hidden = true;

    // Días que cuentan
    const ul = $("#hitos"); ul.textContent = "";
    const total = Math.floor((ahora - inicioCol) / 86400000);
    const items = [{ n: 100 }, { n: 365 }, { n: 500 }, { n: 730 }, { n: 1000 }];
    items.forEach((it) => {
      const t = momentoDia(it.n);
      const li = document.createElement("li");
      const izq = document.createElement("div");
      const tit = document.createElement("b"); tit.textContent = it.n === 365 ? "1 año (365 días)" : it.n === 730 ? "2 años (730 días)" : "Día " + it.n;
      const sm = document.createElement("small"); sm.textContent = fechaTxt(t);
      izq.appendChild(tit); izq.appendChild(sm);
      const der = document.createElement("span");
      if (total >= it.n) { der.className = "ok"; der.textContent = "¡Cumplido!"; }
      else der.textContent = "faltan " + (it.n - total) + " días";
      li.appendChild(izq); li.appendChild(der); ul.appendChild(li);
    });
  }

  function parar() { if (timer) { clearInterval(timer); timer = null; } }
  function arrancar() {
    parar();
    pintarFijo(); ultimo = {}; pintar();
    timer = setInterval(pintar, 1000);          // un solo temporizador, solo mientras esta sección se ve
  }

  APP.registrar("tiempo", { mostrar: arrancar, ocultar: parar });
  window.TIEMPO = { diferencia, inicioCol, ahoraCol, proximas, mesesEntre };   // para pruebas
})();
