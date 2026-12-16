/* Reproductor de música (opcional).
   Se configura en config.js:

     canciones: [
       { nombre: "Nuestra canción", autor: "", archivo: "assets/musica.mp3", enlace: "https://..." },
       { nombre: "Otra canción",    autor: "", archivo: "",                 enlace: "https://..." }
     ],
     cancionVolumen: 0.45

   - "enlace": YouTube → se muestra como botón que abre la canción DENTRO de la página,
     en un reproductor flotante con el vídeo embebido (iframe); si se pulsa otra vez se
     oculta (y por tanto se pausa). Cualquier otro enlace (Spotify, SoundCloud…)
     sigue abriéndose en otra pestaña, como hasta ahora.
   - "archivo": mp3/ogg dentro de assets/ → hay botón de play/pause (en bucle).
   - Si hay varias canciones aparece además el botón "⏭" para pasar de una a otra.
   - El mp3 local y el YouTube nunca suenan a la vez: para uno al arrancar el otro.
   - Spotify se ofrece aparte desde el reproductor global.
   (Compatibilidad: también entiende el bloque antiguo  cancion: { ... }  de una sola canción.) */
(function () {
  var CFG = window.CONFIG || {};

  // Lista de canciones (acepta el formato nuevo "canciones" o el antiguo "cancion")
  var lista = Array.isArray(CFG.canciones) ? CFG.canciones.slice() : [];
  if (!lista.length && CFG.cancion && (CFG.cancion.enlace || CFG.cancion.archivo)) lista = [CFG.cancion];
  lista = lista.filter(function (c) { return c && (c.enlace || c.archivo); });
  var volumen = typeof CFG.cancionVolumen === "number" ? CFG.cancionVolumen
    : (CFG.cancion && typeof CFG.cancion.volumen === "number" ? CFG.cancion.volumen : 0.45);

  var idx = 0;
  var audio = null;
  var sonando = false;

  // Estado del reproductor flotante de YouTube (Etapa 6)
  var ytCaja = null;          // el div #yt-reproductor
  var ytIframe = null;        // el iframe embebido
  var ytEnlace = null;        // el enlace pequeño "abrir en YouTube ↗"
  var ytTitulo = null;        // el título en la barra del flotante
  var ytVisible = false;      // ¿está abierto el flotante?
  var ytId = null;            // ID del vídeo que se está mostrando
  var ytMarco = null;         // el div #yt-marco (contiene el iframe)
  var ytAvisoCaja = null;     // el div #yt-aviso (aviso de seguridad)
  var ytAvisoTexto = null;    // el párrafo del aviso
  var ytAvisoDe = null;       // { id, cancion } mientras el aviso está abierto
  var ytTempoRota = null;     // temporizador "sigue viva tras 20 s"
  var ytApiPromise = null;
  var ytPlayer = null;
  var ytVolumenPendiente = null;

  /* ----------------------------------------------------------
     PROTECCIÓN CONTRA EL CRASH DEL REPRODUCTOR INCORPORADO
     ----------------------------------------------------------
     En equipos con pocos recursos, cargar un vídeo de YouTube
     dentro de la página puede romper la pestaña entera (el
     navegador la mata y sale "Algo salió mal"). Antes de crear
     el iframe se deja una marca en este navegador; si a los
     20 segundos la pestaña sigue viva, la marca se borra (todo
     fue bien). Si la marca está al volver —fue lo último que se
     hizo antes de que la pestaña muriera—, NO se vuelve a cargar
     el vídeo: aparece un aviso con la opción de reintentar o de
     abrirlo en otra pestaña. Así, como mucho, se arriesga una
     vez y a partir de ahí la página nunca más se rompe sola. */
  var CLAVE_VIDEO_ROTO = "musica-video-roto";

  function videoRoto() {
    try { return window.localStorage.getItem(CLAVE_VIDEO_ROTO) === "1"; } catch (e) { return false; }
  }
  function marcarVideoRoto() {
    try { window.localStorage.setItem(CLAVE_VIDEO_ROTO, "1"); } catch (e) { /* sin storage */ }
  }
  function desmarcarVideoRoto() {
    try { window.localStorage.removeItem(CLAVE_VIDEO_ROTO); } catch (e) { /* sin storage */ }
  }

  // ---------- Widgets ----------
  var caja = document.createElement("div");
  caja.id = "reproductor";
  caja.setAttribute("aria-label", "Música");

  var btnPlay = null;
  if (lista.some(function (c) { return !!c.archivo; })) {
    btnPlay = document.createElement("button");
    btnPlay.type = "button";
    btnPlay.id = "musica-btn";
    btnPlay.setAttribute("aria-pressed", "false");
    btnPlay.title = "Poner música";
    btnPlay.innerHTML = "♪";
    caja.appendChild(btnPlay);
  }

  var enlace = document.createElement("a");
  enlace.id = "musica-enlace";
  enlace.target = "_blank";
  enlace.rel = "noopener";
  enlace.hidden = true;
  caja.appendChild(enlace);

  var btnSig = null;
  if (lista.length > 1) {
    btnSig = document.createElement("button");
    btnSig.type = "button";
    btnSig.id = "musica-sig";
    btnSig.title = "Siguiente canción";
    btnSig.setAttribute("aria-label", "Siguiente canción");
    btnSig.textContent = "⏭";
    caja.appendChild(btnSig);
  }

  document.body.appendChild(caja);

  // ---------- Reproductor flotante de YouTube ----------
  /* Crea el panel fijo (abajo a la derecha, por encima de #reproductor) con:
     barra (título · "abrir en YouTube ↗" · ✕) + marco con el iframe del vídeo. */
  function crearReproductorYouTube() {
    var flotante = document.createElement("div");
    flotante.id = "yt-reproductor";
    flotante.hidden = true;
    flotante.setAttribute("aria-label", "Reproductor de YouTube");

    // Barra superior: título del vídeo, enlace a YouTube y botón de cerrar
    var barra = document.createElement("div");
    barra.className = "yt-barra";

    var titulo = document.createElement("span");
    titulo.id = "yt-titulo";
    barra.appendChild(titulo);

    var abrir = document.createElement("a");
    abrir.id = "yt-abrir";
    abrir.target = "_blank";
    abrir.rel = "noopener";
    abrir.textContent = "abrir en YouTube ↗";
    abrir.title = "Abrir la canción en YouTube (otra pestaña)";
    barra.appendChild(abrir);

    var cerrar = document.createElement("button");
    cerrar.type = "button";
    cerrar.id = "yt-cerrar";
    cerrar.textContent = "✕";
    cerrar.title = "Cerrar reproductor";
    cerrar.setAttribute("aria-label", "Cerrar reproductor");
    barra.appendChild(cerrar);

    // Marco del vídeo: el iframe se rellena (y se vacía) al abrir/cerrar
    var marco = document.createElement("div");
    marco.id = "yt-marco";
    var iframe = document.createElement("iframe");
    iframe.id = "yt-iframe";
    iframe.title = "Reproductor de YouTube";
    iframe.allow = "autoplay; encrypted-media; picture-in-picture";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.setAttribute("allowfullscreen", "");
    marco.appendChild(iframe);

    // Aviso de seguridad (solo aparece si el vídeo dentro ya rompió la
    // pestaña una vez): NO carga el vídeo; ofrece reintentar o abrirlo
    // en otra pestaña. Ver CLAVE_VIDEO_ROTO más arriba.
    var aviso = document.createElement("div");
    aviso.id = "yt-aviso";
    aviso.hidden = true;

    var avisoTexto = document.createElement("p");
    avisoTexto.id = "yt-aviso-texto";
    aviso.appendChild(avisoTexto);

    var avisoAyuda = document.createElement("p");
    avisoAyuda.id = "yt-aviso-ayuda";
    avisoAyuda.textContent = "Si arreglas la reproducción de vídeo de este equipo " +
      "(actualiza los gráficos de Intel y reinicia el ordenador), puedes volver a probar dentro.";
    aviso.appendChild(avisoAyuda);

    var avisoDentro = document.createElement("button");
    avisoDentro.type = "button";
    avisoDentro.id = "yt-reintentar";
    avisoDentro.textContent = "▶ Intentarlo dentro de la página";
    avisoDentro.title = "Vuelve a cargar el vídeo aquí (puede romper la pestaña si el equipo sigue fallando)";
    aviso.appendChild(avisoDentro);

    var avisoOtra = document.createElement("button");
    avisoOtra.type = "button";
    avisoOtra.id = "yt-otra-pestana";
    avisoOtra.textContent = "↗ Abrir en otra pestaña";
    avisoOtra.title = "Abre la canción en YouTube en una pestaña aparte";
    aviso.appendChild(avisoOtra);

    flotante.appendChild(barra);
    flotante.appendChild(marco);
    flotante.appendChild(aviso);
    document.body.appendChild(flotante);

    cerrar.addEventListener("click", ocultarYouTube);
    avisoDentro.addEventListener("click", reintentarDentro);
    avisoOtra.addEventListener("click", function () {
      if (ytAvisoDe && ytAvisoDe.cancion && ytAvisoDe.cancion.enlace) {
        window.open(ytAvisoDe.cancion.enlace, "_blank", "noopener");
      }
    });

    ytCaja = flotante;
    ytIframe = iframe;
    ytEnlace = abrir;
    ytTitulo = titulo;
    ytMarco = marco;
    ytAvisoCaja = aviso;
    ytAvisoTexto = avisoTexto;
  }

  /* Extrae el ID de un vídeo de YouTube de las formas habituales de enlace:
       https://www.youtube.com/watch?v=XXXX   ·   ...cualquier URL con &v=XXXX
       https://youtu.be/XXXX                  ·   https://www.youtube.com/shorts/XXXX
     Devuelve null si el enlace no es de YouTube (p. ej. Spotify). */
  function extraerIdYouTube(url) {
    if (!url) return null;
    var u = String(url);
    var m = u.match(/(?:^|[^a-z0-9-])youtu\.be\/([A-Za-z0-9_-]+)/i)   // youtu.be/XXXX
      || u.match(/[?&]v=([A-Za-z0-9_-]+)/i)                            // ?v=XXXX o &v=XXXX
      || u.match(/\/shorts\/([A-Za-z0-9_-]+)/i)                        // /shorts/XXXX
      || u.match(/\/(?:embed|live)\/([A-Za-z0-9_-]+)/i);               // /embed/XXXX (por si acaso)
    return m ? m[1] : null;
  }

  /* Muestra el vídeo embebido y para el mp3: uno de los dos suena, nunca los dos. */
  function asegurarApiYouTube() {
    if (window.YT && typeof window.YT.Player === "function") return Promise.resolve(window.YT);
    if (ytApiPromise) return ytApiPromise;
    ytApiPromise = new Promise(function (resolve, reject) {
      var anterior = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof anterior === "function") anterior();
        if (window.YT && typeof window.YT.Player === "function") resolve(window.YT);
        else reject(new Error("No se pudo inicializar la API de YouTube."));
      };
      var script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = function () { reject(new Error("No se pudo cargar la API de YouTube.")); };
      document.body.appendChild(script);
    });
    return ytApiPromise;
  }

  function sincronizarVolumenYouTube() {
    if (ytPlayer && typeof ytPlayer.setVolume === "function") {
      ytPlayer.setVolume(Math.round(Math.max(0, Math.min(1, volumen)) * 100));
    } else ytVolumenPendiente = volumen;
  }

  function mostrarErrorYouTube(mensaje) {
    if (ytTempoRota) { clearTimeout(ytTempoRota); ytTempoRota = null; }
    desmarcarVideoRoto();
    if (ytPlayer && typeof ytPlayer.stopVideo === "function") ytPlayer.stopVideo();
    if (ytIframe) ytIframe.removeAttribute("src");
    ytPlayer = null;
    if (ytAvisoTexto) ytAvisoTexto.textContent = mensaje;
    if (ytMarco) ytMarco.hidden = true;
    if (ytAvisoCaja) ytAvisoCaja.hidden = false;
    ytCaja.hidden = false;
    ytVisible = true;
    ytId = null;
    pintar();
  }

  function inicializarPlayerYouTube(id) {
    var origen = window.location && /^https?:$/.test(window.location.protocol) ? window.location.origin : "";
    if (ytPlayer && typeof ytPlayer.loadVideoById === "function") {
      ytPlayer.loadVideoById(id);
      sincronizarVolumenYouTube();
      return;
    }
    ytPlayer = new window.YT.Player(ytIframe, {
      videoId: id,
      playerVars: { autoplay: 1, enablejsapi: 1, origin: origen || undefined, playsinline: 1, rel: 0 },
      events: {
        onReady: function (evento) {
          ytPlayer = evento.target;
          sincronizarVolumenYouTube();
        },
        onError: function (evento) {
          var codigo = evento && evento.data;
          mostrarErrorYouTube("Este vídeo no se puede reproducir aquí" + (codigo ? " (código " + codigo + ")" : "") + ". Puedes abrirlo directamente en YouTube.");
        }
      }
    });
  }

  function mostrarYouTube(id, cancion) {
    if (!ytCaja) return;
    // PROTECCIÓN: si la última vez que se cargó un vídeo dentro la
    // pestaña se rompió, no se vuelve a arriesgar sin avisar.
    if (videoRoto()) { mostrarAviso(id, cancion); return; }
    ytId = id;                                  // se fija antes, para que pintar() no lo cierre
    ytAvisoDe = null;
    ocultarAviso();
    if (sonando) pausar();                      // el mp3 deja de sonar al arrancar YouTube
    ytTitulo.textContent = (cancion.nombre || "Nuestra canción")
      + (cancion.autor ? " · " + cancion.autor : "");
    ytEnlace.href = cancion.enlace;             // enlace original, por si se quiere abrir aparte
    marcarVideoRoto();                          // ANTES de cargar: si la pestaña muere, queda puesta
    var urlIncorporacion = new URL("https://www.youtube.com/embed/" + encodeURIComponent(id));
    urlIncorporacion.searchParams.set("autoplay", "1");
    urlIncorporacion.searchParams.set("enablejsapi", "1");
    urlIncorporacion.searchParams.set("rel", "0");
    urlIncorporacion.searchParams.set("playsinline", "1");
    if (window.location && /^https?:$/.test(window.location.protocol)) urlIncorporacion.searchParams.set("origin", window.location.origin);
    ytIframe.src = urlIncorporacion.toString();
    ytCaja.hidden = false;
    ytVisible = true;
    pintar();
    asegurarApiYouTube().then(function () {
      if (ytVisible && ytId === id) inicializarPlayerYouTube(id);
    }).catch(function () {
      // El iframe puede reproducir sin la API, pero se conserva el enlace alternativo.
      mostrarErrorYouTube("No se pudo preparar el control de volumen. Puedes abrir esta canción en YouTube.");
    });
    // Si a los 20 s la pestaña sigue viva, todo fue bien → se borra la marca
    if (ytTempoRota) clearTimeout(ytTempoRota);
    ytTempoRota = setTimeout(function () {
      ytTempoRota = null;
      if (ytVisible && ytId === id) desmarcarVideoRoto();
    }, 20000);
  }

  /* Aviso de seguridad: en lugar del iframe se ofrece reintentar
     (con permiso explícito) o abrirlo en otra pestaña. */
  function mostrarAviso(id, cancion) {
    if (!ytCaja) return;
    ytAvisoDe = { id: id, cancion: cancion };
    ytId = null;                                // no hay vídeo cargado
    if (ytTempoRota) { clearTimeout(ytTempoRota); ytTempoRota = null; }
    if (ytAvisoTexto) {
      ytAvisoTexto.textContent = "⚠️ «" + (cancion.nombre || "Nuestra canción")
        + "» se intentó abrir la última vez y rompió la pestaña en este equipo, "
        + "así que aquí no se vuelve a cargar sin tu permiso.";
    }
    if (ytEnlace && cancion.enlace) ytEnlace.href = cancion.enlace;
    if (ytMarco) ytMarco.hidden = true;         // se oculta el hueco del vídeo
    if (ytAvisoCaja) ytAvisoCaja.hidden = false;
    if (sonando) pausar();
    ytCaja.hidden = false;
    ytVisible = true;
    pintar();
  }

  function ocultarAviso() {
    if (ytAvisoCaja) ytAvisoCaja.hidden = true;
    if (ytMarco) ytMarco.hidden = false;
  }

  /* El usuario insiste: se borra la marca y se vuelve a cargar dentro. */
  function reintentarDentro() {
    if (!ytAvisoDe) return;
    var d = ytAvisoDe;
    ytAvisoDe = null;
    desmarcarVideoRoto();
    mostrarYouTube(d.id, d.cancion);
  }

  /* Detiene el iframe al cerrar; la instancia API se recrea en la próxima apertura. */
  function ocultarYouTube() {
    if (!ytCaja || !ytVisible) return;
    var habiaVideo = !!ytId;                    // el aviso no lleva vídeo (ytId = null)
    if (ytTempoRota) { clearTimeout(ytTempoRota); ytTempoRota = null; }
    if (habiaVideo) desmarcarVideoRoto();       // se cerró a mano → la pestaña estaba viva
    if (ytPlayer && typeof ytPlayer.stopVideo === "function") ytPlayer.stopVideo();
    ytPlayer = null;
    ytIframe.removeAttribute("src");            // sin src no queda nada sonando
    ocultarAviso();
    ytCaja.hidden = true;
    ytVisible = false;
    ytId = null;
    ytAvisoDe = null;
    pintar();
  }

  /* Alterna el flotante con el enlace YouTube de la canción actual.
     Devuelve true si el enlace era de YouTube; false = otro enlace (Spotify…). */
  function alternarYouTube() {
    if (window.EN_AJUSTES && typeof window.EN_AJUSTES.musicaActiva === "function" &&
        !window.EN_AJUSTES.musicaActiva()) return true;
    var cancion = actual();
    if (!cancion) return false;
    var id = extraerIdYouTube(cancion.enlace);
    if (!id) return false;
    if (ytAvisoDe && ytVisible) { ocultarYouTube(); return true; }  // cierra el aviso
    if (ytVisible && ytId === id) ocultarYouTube();   // segunda pulsación → se oculta
    else mostrarYouTube(id, cancion);
    return true;
  }

  // ---------- Lógica ----------
  function actual() { return lista[idx]; }

  function pintar() {
    var c = actual();
    if (!c) {
      enlace.hidden = true;
      if (btnPlay) btnPlay.hidden = true;
      if (btnSig) btnSig.hidden = true;
      return;
    }
    enlace.href = c.enlace || "#";
    enlace.hidden = !c.enlace;
    enlace.textContent = "♫ " + (c.nombre || "Nuestra canción") + (c.autor ? " · " + c.autor : "");
    enlace.title = (c.nombre || "Nuestra canción") + " — escuchar";

    // Si el flotante está mostrando un vídeo que ya no es la canción actual, se cierra
    // (el aviso tiene ytId = null: no se cierra por este motivo)
    if (ytVisible && ytId && extraerIdYouTube(c.enlace) !== ytId) ocultarYouTube();

    if (btnPlay) {
      if (c.archivo) {
        btnPlay.hidden = false;
        btnPlay.textContent = sonando ? "❚❚" : "♪";
        btnPlay.setAttribute("aria-pressed", sonando ? "true" : "false");
        btnPlay.title = sonando ? "Pausar música" : "Poner música";
      } else {
        btnPlay.hidden = true;         // esta canción no tiene archivo local
        btnPlay.setAttribute("aria-pressed", "false");
      }
    }
    if (btnSig) btnSig.hidden = lista.length < 2;
  }

  function prepararAudio() {
    var c = actual();
    if (!c.archivo) return null;
    if (!audio) { audio = new Audio(); audio.loop = true; }
    if (audio.getAttribute("data-cancion") !== String(idx)) {
      audio.src = c.archivo;
      audio.setAttribute("data-cancion", String(idx));
    }
    audio.volume = volumen;
    return audio;
  }

  // Pausa solo el mp3 (el flotante de YouTube no se toca desde aquí)
  function pausar() {
    if (audio) audio.pause();
    sonando = false;
    pintar();
  }

  function reproducir() {
    if (window.EN_AJUSTES && typeof window.EN_AJUSTES.musicaActiva === "function" &&
        !window.EN_AJUSTES.musicaActiva()) return;
    var c = actual();
    if (!c.archivo) { // sin mp3 local: YouTube se abre dentro de la página; el resto, en otra pestaña
      if (alternarYouTube()) return;
      if (c.enlace) window.open(c.enlace, "_blank", "noopener");
      return;
    }
    if (ytVisible) ocultarYouTube();   // para uno al arrancar el otro (mp3 vs. YouTube)
    var a = prepararAudio();
    if (!a) return;
    a.play().then(function () { sonando = true; pintar(); })
      .catch(function () { btnPlay && (btnPlay.title = "No se pudo reproducir (¿falta el archivo?)"); });
  }

  if (btnPlay) btnPlay.addEventListener("click", function () { sonando ? pausar() : reproducir(); });
  if (btnSig) btnSig.addEventListener("click", function () {
    var estaba = sonando;
    pausar();
    idx = (idx + 1) % lista.length;
    pintar();
    if (estaba) reproducir();          // si estaba sonando, sigue con la siguiente
  });

  // El enlace de la canción: YouTube → se reproduce dentro de la página (y se puede cerrar);
  // cualquier otro enlace → se abre en otra pestaña, como siempre.
  enlace.addEventListener("click", function (ev) {
    if (alternarYouTube()) ev.preventDefault();
  });

  crearReproductorYouTube();
  pintar();

  // Pausa la música mientras se juega (la llama js/juego.js)
  window.MUSICA = {
    pausar: function () {
      ocultarYouTube();                              // también detiene el reproductor de YouTube
      var musicaLocalSonando = sonando;
      var spotifySonando = window.SPOTIFY && typeof window.SPOTIFY.sonando === "function" && window.SPOTIFY.sonando();
      if (sonando) pausar();
      if (window.SPOTIFY && typeof window.SPOTIFY.pausar === "function") window.SPOTIFY.pausar();
      if (musicaLocalSonando || spotifySonando) {
        window.MUSICA._pausada = true;
        window.MUSICA._pausadaLocal = musicaLocalSonando;
        window.MUSICA._pausadaSpotify = !!spotifySonando;
      }
    },
    reanudar: function () {
      // Solo reanuda el mp3; el YouTube pausado/ocultado no vuelve a sonar solo.
      if (window.EN_AJUSTES && typeof window.EN_AJUSTES.musicaActiva === "function" &&
          !window.EN_AJUSTES.musicaActiva()) return;
      if (window.MUSICA._pausada || window.MUSICA._pausadaSpotify || window.MUSICA._pausadaLocal) {
        window.MUSICA._pausada = false;
        if (window.MUSICA._pausadaSpotify && window.SPOTIFY && typeof window.SPOTIFY.reanudar === "function") window.SPOTIFY.reanudar();
        if (window.MUSICA._pausadaLocal && actual() && actual().archivo) reproducir();
        window.MUSICA._pausadaSpotify = false;
        window.MUSICA._pausadaLocal = false;
      }
    },
    // FASE 2.12.4: volumen en caliente (0..1) desde el menú de pausa
    volumen: function (v) {
      if (typeof v !== "number" || !isFinite(v)) return volumen;
      volumen = Math.max(0, Math.min(1, v));
      if (audio) audio.volume = volumen;
      sincronizarVolumenYouTube();
      if (window.SPOTIFY && typeof window.SPOTIFY.volumen === "function") window.SPOTIFY.volumen(volumen);
      return volumen;
    },
    tieneAudioLocal: function () { return lista.some(function (c) { return !!c.archivo; }); },
    tieneControlVolumen: function () { return true; },
    alEntrarBosque: function () {
      if (ytVisible) ocultarYouTube();
      if (window.SPOTIFY && typeof window.SPOTIFY.cerrarDialogo === "function") window.SPOTIFY.cerrarDialogo();
      // No se pausa audio local ni Spotify: solo se retira el vídeo embebido.
    },
    // FASE 2.12.4: ¿está sonando ahora mismo?
    sonando: function () { return sonando; }
  };
})();
